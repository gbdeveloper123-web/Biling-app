import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Camera,
  RefreshCw,
  Flashlight,
  ScanLine,
  Plus,
  Minus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  PackagePlus,
  Send,
  Keyboard,
  Volume2,
  ShieldAlert,
  Image as ImageIcon,
  Check,
  X,
  Sparkles,
  Box,
  Zap,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product, BarcodeFormat } from '../types';
import { formatCurrency } from '../utils/formatters';
import { detectBarcodeFormat, validateBarcodeValue } from '../utils/barcodeEngine';
import {
  playBarcodeSuccessSound,
  playBarcodeErrorSound,
  playClickSound,
  triggerHaptic,
} from '../utils/motion';

export interface ScannedCartTransferItem {
  product: Product;
  quantity: number;
}

interface UnknownProductDraft {
  name: string;
  barcode: string;
  sku: string;
  category: string;
  mrp: string;
  sellingPrice: string;
  purchasePrice: string;
  hsnCode: string;
  gstRate: string;
  openingStock: string;
  unit: string;
  imageUrl: string;
  isComplete: boolean;
  validationError?: string;
}

interface ScannedSessionEntry {
  id: string;
  barcode: string;
  format: BarcodeFormat;
  quantity: number;
  status: 'matched' | 'unknown_incomplete' | 'unknown_ready';
  matchedProduct?: Product;
  draft?: UnknownProductDraft;
  lastScannedAt: number;
}

interface MultiBarcodeScannerPageProps {
  isOpen: boolean;
  onClose: () => void;
  onSendProductDetails: (items: ScannedCartTransferItem[]) => void;
  onAutoImplementProduct?: (product: Product, deltaQty: number) => void;
}

const SUPPORTED_UNITS = ['PCS', 'KG', 'PKT', 'BOX', 'LTR', 'PLT', 'MTR', 'SET'];
const GST_RATES = [0, 3, 5, 12, 18, 28];

export const MultiBarcodeScannerPage: React.FC<MultiBarcodeScannerPageProps> = ({
  isOpen,
  onClose,
  onSendProductDetails,
  onAutoImplementProduct,
}) => {
  const { products, addProduct } = useShop();

  // Scanned items list (persisted while scanner page is open)
  const [scannedList, setScannedList] = useState<ScannedSessionEntry[]>([]);
  const [manualBarcodeInput, setManualBarcodeInput] = useState('');
  const [editingEntryId, setEditingEntryId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [scanFlash, setScanFlash] = useState<{
    type: 'success' | 'unknown' | 'cooldown';
    message: string;
    barcode: string;
  } | null>(null);

  // Detect whether current viewport is Mobile/Phone (< 1024px)
  // Camera & Optical Scanner is strictly enabled ONLY on Mobile devices.
  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const checkViewport = () => {
      setIsMobileDevice(window.innerWidth < 1024);
    };
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Camera & Torch State (Mobile Only)
  const [cameraActive, setCameraActive] = useState(true);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [hasMultipleCameras, setHasMultipleCameras] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [nativeDetectorSupported, setNativeDetectorSupported] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const manualInputRef = useRef<HTMLInputElement | null>(null);
  const lastCameraScanRef = useRef<{ barcode: string; timestamp: number }>({
    barcode: '',
    timestamp: 0,
  });

  // Track which entries have already been auto-implemented into the active POS cart
  const autoImplementedMapRef = useRef<Record<string, number>>({});

  // Hardware USB / Bluetooth keyboard-wedge scanner buffer & input burst tracker
  const wedgeBufferRef = useRef<string>('');
  const wedgeLastKeyTimeRef = useRef<number>(0);
  const inputBurstTimerRef = useRef<any>(null);
  const lastInputKeyTimeRef = useRef<number>(0);
  const rapidStrokeCountRef = useRef<number>(0);

  // Auto-focus manual/USB barcode input on desktop & mobile when opened
  useEffect(() => {
    if (isOpen && !editingEntryId) {
      const timer = setTimeout(() => {
        manualInputRef.current?.focus();
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [isOpen, editingEntryId]);

  // Core barcode registration + automatic POS bill implementation handler
  const processScannedBarcode = useCallback(
    (rawCode: string, source: 'camera' | 'manual' | 'hardware' | 'quick_test') => {
      const code = rawCode.trim();
      if (!code) return;

      const now = Date.now();
      // Duplicate-scan cooldown interval (1500ms) for continuous camera frame detection
      if (
        source === 'camera' &&
        lastCameraScanRef.current.barcode.toLowerCase() === code.toLowerCase() &&
        now - lastCameraScanRef.current.timestamp < 1500
      ) {
        return;
      }
      lastCameraScanRef.current = { barcode: code, timestamp: now };
      setGlobalError(null);

      // Lookup product in existing inventory by barcode or SKU
      const existingProduct = products.find(
        (p) =>
          p.barcodeStatus !== 'inactive' &&
          (p.barcode.trim().toLowerCase() === code.toLowerCase() ||
            p.sku.trim().toLowerCase() === code.toLowerCase())
      );

      const detectedFmt = detectBarcodeFormat(code);

      setScannedList((prev) => {
        const existingIdx = prev.findIndex(
          (entry) =>
            entry.barcode.toLowerCase() === code.toLowerCase() ||
            (existingProduct &&
              entry.matchedProduct &&
              entry.matchedProduct.id === existingProduct.id)
        );

        if (existingIdx >= 0) {
          // Product already in scanned list -> increment quantity
          const copy = [...prev];
          const currentEntry = copy[existingIdx];
          copy[existingIdx] = {
            ...currentEntry,
            quantity: currentEntry.quantity + 1,
            lastScannedAt: now,
          };
          return copy;
        }

        if (existingProduct) {
          const newEntry: ScannedSessionEntry = {
            id: 'scan_' + now + '_' + Math.random().toString(36).substring(2, 6),
            barcode: existingProduct.barcode || code,
            format: existingProduct.barcodeFormat || detectedFmt,
            quantity: 1,
            status: 'matched',
            matchedProduct: existingProduct,
            lastScannedAt: now,
          };
          return [newEntry, ...prev];
        } else {
          // Unknown Product -> Do NOT invent MRP, selling price, HSN, GST rate, or stock!
          const newId = 'scan_unk_' + now + '_' + Math.random().toString(36).substring(2, 6);
          const emptyDraft: UnknownProductDraft = {
            name: '',
            barcode: code,
            sku: `SKU-${code.slice(-5).toUpperCase()}`,
            category: '',
            mrp: '',
            sellingPrice: '',
            purchasePrice: '',
            hsnCode: '',
            gstRate: '',
            openingStock: '',
            unit: 'PCS',
            imageUrl: '',
            isComplete: false,
          };
          const newEntry: ScannedSessionEntry = {
            id: newId,
            barcode: code,
            format: detectedFmt,
            quantity: 1,
            status: 'unknown_incomplete',
            draft: emptyDraft,
            lastScannedAt: now,
          };
          setEditingEntryId(newId);
          return [newEntry, ...prev];
        }
      });

      if (existingProduct) {
        // Automatically implement (add/increment) into the active POS Bill immediately!
        if (onAutoImplementProduct) {
          onAutoImplementProduct(existingProduct, 1);
          autoImplementedMapRef.current[existingProduct.id] =
            (autoImplementedMapRef.current[existingProduct.id] || 0) + 1;
        }

        playBarcodeSuccessSound();
        triggerHaptic('success');
        setScanFlash({
          type: 'success',
          barcode: existingProduct.barcode || code,
          message: `✓ Auto-Scanned & Added to Bill: ${existingProduct.name} (${formatCurrency(existingProduct.sellingPrice)})`,
        });
      } else {
        playBarcodeErrorSound();
        triggerHaptic('warning');
        setScanFlash({
          type: 'unknown',
          barcode: code,
          message: `Product Not Found (${code}) — Please Add Product Details Below`,
        });
      }

      setTimeout(() => {
        setScanFlash((cur) => (cur?.barcode === (existingProduct?.barcode || code) ? null : cur));
      }, 2800);
    },
    [products, onAutoImplementProduct]
  );

  // Camera initialization & native BarcodeDetector loop — STRICTLY MOBILE ONLY (< 1024px)
  useEffect(() => {
    if (!isOpen || !isMobileDevice || !cameraActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    let isMounted = true;
    let detectorInterval: any = null;

    const startCamera = async () => {
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }

        if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          if (isMounted) setHasMultipleCameras(videoInputs.length > 1);
        }

        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const mediaStream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode,
              width: { ideal: 1280 },
              height: { ideal: 720 },
            },
          });

          if (!isMounted) {
            mediaStream.getTracks().forEach((t) => t.stop());
            return;
          }

          streamRef.current = mediaStream;
          if (videoRef.current) {
            videoRef.current.srcObject = mediaStream;
          }
          setCameraError(null);

          // Check torch capability
          const track = mediaStream.getVideoTracks()[0];
          if (track && typeof track.getCapabilities === 'function') {
            const caps = track.getCapabilities() as any;
            setTorchSupported(!!caps.torch);
          } else {
            setTorchSupported(false);
          }

          // Check native BarcodeDetector API support
          const BarcodeDetectorClass = (window as any).BarcodeDetector;
          if (BarcodeDetectorClass) {
            setNativeDetectorSupported(true);
            const detector = new BarcodeDetectorClass({
              formats: [
                'ean_13',
                'ean_8',
                'upc_a',
                'upc_e',
                'code_128',
                'code_39',
                'qr_code',
              ],
            });

            detectorInterval = setInterval(async () => {
              if (!videoRef.current || videoRef.current.readyState < 2) return;
              try {
                const barcodes = await detector.detect(videoRef.current);
                if (barcodes && barcodes.length > 0) {
                  const firstVal = barcodes[0].rawValue;
                  if (firstVal) {
                    processScannedBarcode(firstVal, 'camera');
                  }
                }
              } catch {
                // frame detection error ignored
              }
            }, 300);
          }
        } else {
          setCameraError('Camera API unavailable in this browser. Use USB/Bluetooth scanner or manual input.');
        }
      } catch {
        if (isMounted) {
          setCameraError(
            'Camera feed unavailable or permission denied. Manual & USB/Bluetooth barcode entry are active.'
          );
        }
      }
    };

    startCamera();

    return () => {
      isMounted = false;
      if (detectorInterval) clearInterval(detectorInterval);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isOpen, isMobileDevice, cameraActive, facingMode, processScannedBarcode]);

  // Toggle Torch / Flashlight
  const handleToggleTorch = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    if (!track) return;
    try {
      const nextState = !torchOn;
      await track.applyConstraints({
        advanced: [{ torch: nextState } as any],
      });
      setTorchOn(nextState);
    } catch {
      // Torch not supported on this track
    }
  };

  // Switch Camera (Front / Rear)
  const handleSwitchCamera = () => {
    setTorchOn(false);
    setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'));
  };

  // Global USB / Bluetooth Keyboard-Wedge Rapid Input Listener (works even when input is not focused)
  useEffect(() => {
    if (!isOpen) return;

    let wedgeAutoTimer: any = null;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInputFocused =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (isInputFocused) return;

      const now = Date.now();
      const elapsed = now - wedgeLastKeyTimeRef.current;

      if (e.key === 'Enter') {
        if (wedgeAutoTimer) clearTimeout(wedgeAutoTimer);
        if (wedgeBufferRef.current.length >= 3) {
          e.preventDefault();
          const scannedCode = wedgeBufferRef.current;
          wedgeBufferRef.current = '';
          processScannedBarcode(scannedCode, 'hardware');
        } else {
          wedgeBufferRef.current = '';
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (elapsed > 120) {
          wedgeBufferRef.current = e.key;
        } else {
          wedgeBufferRef.current += e.key;
        }
        wedgeLastKeyTimeRef.current = now;

        // Auto-trigger if hardware scanner doesn't send Enter after rapid burst (>= 4 chars)
        if (wedgeAutoTimer) clearTimeout(wedgeAutoTimer);
        if (wedgeBufferRef.current.length >= 4 && elapsed < 70) {
          wedgeAutoTimer = setTimeout(() => {
            if (wedgeBufferRef.current.length >= 4) {
              const codeToScan = wedgeBufferRef.current;
              wedgeBufferRef.current = '';
              processScannedBarcode(codeToScan, 'hardware');
            }
          }, 140);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (wedgeAutoTimer) clearTimeout(wedgeAutoTimer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, processScannedBarcode]);

  if (!isOpen) return null;

  // Handle Manual / USB Input Change with Instant Auto-Scan Detection
  const handleManualInputChange = (val: string) => {
    setManualBarcodeInput(val);
    const trimmed = val.trim();
    if (!trimmed) {
      rapidStrokeCountRef.current = 0;
      return;
    }

    const now = Date.now();
    const delta = now - lastInputKeyTimeRef.current;
    lastInputKeyTimeRef.current = now;

    if (delta < 65) {
      rapidStrokeCountRef.current += 1;
    } else {
      rapidStrokeCountRef.current = 1;
    }

    if (inputBurstTimerRef.current) {
      clearTimeout(inputBurstTimerRef.current);
    }

    // 1. Instant Auto-Scan if input exact-matches an existing product barcode or SKU (length >= 4)
    const exactMatch = products.find(
      (p) =>
        p.barcodeStatus !== 'inactive' &&
        trimmed.length >= 4 &&
        (p.barcode.trim().toLowerCase() === trimmed.toLowerCase() ||
          p.sku.trim().toLowerCase() === trimmed.toLowerCase())
    );

    if (exactMatch) {
      inputBurstTimerRef.current = setTimeout(() => {
        processScannedBarcode(trimmed, 'manual');
        setManualBarcodeInput('');
        rapidStrokeCountRef.current = 0;
      }, 90);
      return;
    }

    // 2. If entered via rapid USB barcode scanner burst (>= 4 rapid keystrokes) even for an unknown barcode, auto-scan after 150ms pause
    if (rapidStrokeCountRef.current >= 4 && trimmed.length >= 4) {
      inputBurstTimerRef.current = setTimeout(() => {
        processScannedBarcode(trimmed, 'hardware');
        setManualBarcodeInput('');
        rapidStrokeCountRef.current = 0;
      }, 150);
    }
  };

  // Manual Entry Submit (Enter key or button click)
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (inputBurstTimerRef.current) {
      clearTimeout(inputBurstTimerRef.current);
    }
    if (!manualBarcodeInput.trim()) return;
    processScannedBarcode(manualBarcodeInput.trim(), 'manual');
    setManualBarcodeInput('');
    rapidStrokeCountRef.current = 0;
  };

  // Update quantity of a scanned item & sync live with POS cart
  const handleUpdateQty = (entryId: string, delta: number) => {
    playClickSound();
    const targetEntry = scannedList.find((e) => e.id === entryId);
    if (targetEntry && targetEntry.matchedProduct && onAutoImplementProduct) {
      const nextQty = targetEntry.quantity + delta;
      if (nextQty > 0) {
        onAutoImplementProduct(targetEntry.matchedProduct, delta);
        autoImplementedMapRef.current[targetEntry.matchedProduct.id] =
          (autoImplementedMapRef.current[targetEntry.matchedProduct.id] || 0) + delta;
      } else {
        onAutoImplementProduct(targetEntry.matchedProduct, -targetEntry.quantity);
        delete autoImplementedMapRef.current[targetEntry.matchedProduct.id];
      }
    }

    setScannedList((prev) =>
      prev
        .map((item) => {
          if (item.id !== entryId) return item;
          const nextQty = item.quantity + delta;
          return nextQty > 0 ? { ...item, quantity: nextQty } : null;
        })
        .filter(Boolean) as ScannedSessionEntry[]
    );
  };

  const handleSetDirectQty = (entryId: string, qty: number) => {
    const cleanQty = Math.max(1, Math.round(qty) || 1);
    const targetEntry = scannedList.find((e) => e.id === entryId);
    if (targetEntry && targetEntry.matchedProduct && onAutoImplementProduct) {
      const diff = cleanQty - targetEntry.quantity;
      if (diff !== 0) {
        onAutoImplementProduct(targetEntry.matchedProduct, diff);
        autoImplementedMapRef.current[targetEntry.matchedProduct.id] =
          (autoImplementedMapRef.current[targetEntry.matchedProduct.id] || 0) + diff;
      }
    }
    setScannedList((prev) =>
      prev.map((item) => (item.id === entryId ? { ...item, quantity: cleanQty } : item))
    );
  };

  const handleRemoveEntry = (entryId: string) => {
    playClickSound();
    const targetEntry = scannedList.find((e) => e.id === entryId);
    if (targetEntry && targetEntry.matchedProduct && onAutoImplementProduct) {
      onAutoImplementProduct(targetEntry.matchedProduct, -targetEntry.quantity);
      delete autoImplementedMapRef.current[targetEntry.matchedProduct.id];
    }
    setScannedList((prev) => prev.filter((item) => item.id !== entryId));
    if (editingEntryId === entryId) setEditingEntryId(null);
  };

  // Update Unknown Product Draft Fields
  const handleUpdateDraftField = (
    entryId: string,
    field: keyof UnknownProductDraft,
    value: string
  ) => {
    setScannedList((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId || !entry.draft) return entry;
        const updatedDraft: UnknownProductDraft = {
          ...entry.draft,
          [field]: value,
          validationError: undefined,
        };
        return {
          ...entry,
          draft: updatedDraft,
        };
      })
    );
  };

  // Validate and Save Unknown Product Draft Inline & Auto-Implement Immediately
  const handleValidateAndMarkReady = (entryId: string) => {
    const entry = scannedList.find((e) => e.id === entryId);
    if (!entry || !entry.draft) return;

    const d = entry.draft;
    const missingFields: string[] = [];
    if (!d.name.trim()) missingFields.push('Product Name');
    if (!d.barcode.trim()) missingFields.push('Barcode');
    if (!d.sku.trim()) missingFields.push('SKU');
    if (!d.category.trim()) missingFields.push('Category');
    if (d.mrp === '' || isNaN(Number(d.mrp)) || Number(d.mrp) <= 0) missingFields.push('MRP');
    if (
      d.sellingPrice === '' ||
      isNaN(Number(d.sellingPrice)) ||
      Number(d.sellingPrice) <= 0
    ) {
      missingFields.push('Selling Price');
    }
    if (!d.hsnCode.trim()) missingFields.push('HSN Code');
    if (d.gstRate === '' || isNaN(Number(d.gstRate))) missingFields.push('GST Rate');
    if (
      d.openingStock === '' ||
      isNaN(Number(d.openingStock)) ||
      Number(d.openingStock) < 0
    ) {
      missingFields.push('Opening Stock');
    }

    if (missingFields.length > 0) {
      setScannedList((prev) =>
        prev.map((item) =>
          item.id === entryId && item.draft
            ? {
                ...item,
                status: 'unknown_incomplete',
                draft: {
                  ...item.draft,
                  isComplete: false,
                  validationError: `Required fields missing: ${missingFields.join(', ')}`,
                },
              }
            : item
        )
      );
      return;
    }

    // Check barcode uniqueness against inventory
    const barcodeValidation = validateBarcodeValue(
      d.barcode.trim(),
      detectBarcodeFormat(d.barcode.trim()),
      products
    );
    if (!barcodeValidation.valid) {
      setScannedList((prev) =>
        prev.map((item) =>
          item.id === entryId && item.draft
            ? {
                ...item,
                status: 'unknown_incomplete',
                draft: {
                  ...item.draft,
                  isComplete: false,
                  validationError: barcodeValidation.error,
                },
              }
            : item
        )
      );
      return;
    }

    // Create product immediately in inventory and auto-implement into the active POS Bill
    const mrpNum = Number(d.mrp);
    const sellNum = Number(d.sellingPrice);
    const purchNum = d.purchasePrice !== '' ? Number(d.purchasePrice) : Math.round(sellNum * 0.75);
    const stockNum = Number(d.openingStock);
    const gstNum = Number(d.gstRate);

    const createdProduct = addProduct({
      name: d.name.trim(),
      sku: d.sku.trim(),
      barcode: barcodeValidation.normalizedValue,
      barcodeFormat: detectBarcodeFormat(barcodeValidation.normalizedValue),
      barcodeStatus: 'active',
      isInternalBarcode: false,
      category: d.category.trim(),
      unit: d.unit || 'PCS',
      mrp: mrpNum,
      sellingPrice: sellNum,
      purchasePrice: purchNum,
      stock: stockNum,
      openingStock: stockNum,
      minStockLevel: 5,
      gstRate: gstNum,
      hsnCode: d.hsnCode.trim(),
      images: d.imageUrl.trim() ? [d.imageUrl.trim()] : [],
      status: stockNum > 0 ? 'in_stock' : 'out_of_stock',
    });

    if (onAutoImplementProduct) {
      onAutoImplementProduct(createdProduct, entry.quantity);
      autoImplementedMapRef.current[createdProduct.id] =
        (autoImplementedMapRef.current[createdProduct.id] || 0) + entry.quantity;
    }

    playBarcodeSuccessSound();
    setScannedList((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? {
              ...item,
              barcode: barcodeValidation.normalizedValue,
              status: 'matched',
              matchedProduct: createdProduct,
              draft: undefined,
            }
          : item
      )
    );
    setEditingEntryId(null);
    manualInputRef.current?.focus();
  };

  // STEP 5: SEND PRODUCT DETAILS / DONE
  const handleSendProductDetails = () => {
    setGlobalError(null);

    if (scannedList.length === 0) {
      onClose();
      return;
    }

    // Check if any unknown product is incomplete
    const incompleteEntry = scannedList.find((e) => e.status === 'unknown_incomplete');
    if (incompleteEntry) {
      setEditingEntryId(incompleteEntry.id);
      setGlobalError(
        `Barcode "${incompleteEntry.barcode}" is not in inventory. Please complete all required product details (Name, MRP, Selling Price, HSN, GST Rate, Stock) before continuing.`
      );
      playBarcodeErrorSound();
      return;
    }

    // Only transfer items that haven't already been auto-implemented in real time
    const remainingTransferItems: ScannedCartTransferItem[] = [];

    for (const entry of scannedList) {
      if (entry.status === 'matched' && entry.matchedProduct) {
        const alreadyAdded = autoImplementedMapRef.current[entry.matchedProduct.id] || 0;
        const remainingQty = entry.quantity - alreadyAdded;
        if (remainingQty > 0) {
          remainingTransferItems.push({
            product: entry.matchedProduct,
            quantity: remainingQty,
          });
        }
      }
    }

    playBarcodeSuccessSound();
    triggerHaptic('success');
    onSendProductDetails(remainingTransferItems);
  };

  // Summary metrics
  const totalUniqueProducts = scannedList.length;
  const totalScannedUnits = scannedList.reduce((sum, item) => sum + item.quantity, 0);
  const incompleteCount = scannedList.filter((e) => e.status === 'unknown_incomplete').length;
  const estimatedTotalValue = scannedList.reduce((sum, item) => {
    const unitPrice =
      item.matchedProduct?.sellingPrice ??
      (item.draft?.sellingPrice ? Number(item.draft.sellingPrice) : 0);
    return sum + unitPrice * item.quantity;
  }, 0);

  return (
    <div className="fixed inset-0 z-50 bg-[#F8FAFC] dark:bg-[#12181F] text-[#2D3436] dark:text-[#F5F6FA] flex flex-col overflow-hidden animate-in fade-in duration-150">
      {/* ===================================================================== */}
      {/* TOP HEADER BAR                                                        */}
      {/* ===================================================================== */}
      <header className="bg-white dark:bg-[#1E272E] border-b border-slate-200 dark:border-[#2A3642] px-4 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-2xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div>
            <div className="flex items-center gap-2">
              <ScanLine className="w-5 h-5 text-[#0984E3]" />
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Multi Barcode Scanner
              </h1>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-extrabold border border-emerald-500/20">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                AUTO-SCAN & AUTO-ADD
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:block">
              Scan via USB/Bluetooth Barcode Gun or Manual Input — every scan automatically adds to your bill!
            </p>
          </div>
        </div>

        {/* Scan Counters & Clear All */}
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">Auto-Added:</span>
            <span className="font-black text-[#0984E3] dark:text-[#00CEC9] font-mono">
              {totalScannedUnits} Qty ({totalUniqueProducts} Items)
            </span>
          </div>

          {scannedList.length > 0 && (
            <>
              {!confirmClearAll ? (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear All</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5 bg-rose-100 dark:bg-rose-950/80 px-2.5 py-1 rounded-xl border border-rose-300 dark:border-rose-700 text-xs">
                  <span className="text-rose-800 dark:text-rose-200 font-bold text-[11px]">
                    Clear all {totalUniqueProducts}?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onAutoImplementProduct) {
                        for (const item of scannedList) {
                          if (item.matchedProduct) {
                            onAutoImplementProduct(item.matchedProduct, -item.quantity);
                          }
                        }
                      }
                      autoImplementedMapRef.current = {};
                      setScannedList([]);
                      setConfirmClearAll(false);
                      setEditingEntryId(null);
                    }}
                    className="px-2 py-0.5 rounded bg-rose-600 text-white font-bold text-[11px] cursor-pointer"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-[11px] cursor-pointer"
                  >
                    No
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </header>

      {/* ===================================================================== */}
      {/* MAIN 2-COLUMN BODY (Scanner Input Left, Scanned Product List Right)   */}
      {/* ===================================================================== */}
      <div className="flex-1 overflow-y-auto p-3 sm:p-5">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          {/* LEFT PANEL (5 cols): MOBILE-ONLY CAMERA + DESKTOP/MOBILE MANUAL & USB INPUT */}
          <div className="lg:col-span-5 space-y-4">
            <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200 dark:border-[#2A3642] overflow-hidden shadow-xs">
              {/* =============================================================== */}
              {/* CAMERA & OPTICAL SCANNER — STRICTLY MOBILE/PHONE ONLY (lg:hidden)*/}
              {/* =============================================================== */}
              {isMobileDevice && (
                <div className="lg:hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
                      <Camera className="w-4 h-4 text-[#0984E3]" />
                      <span>Phone Camera Scanner</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {torchSupported && (
                        <button
                          type="button"
                          onClick={handleToggleTorch}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 transition cursor-pointer ${
                            torchOn
                              ? 'bg-amber-400 text-slate-950 border-amber-500'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                          title="Toggle Flashlight / Torch"
                        >
                          <Flashlight className="w-3.5 h-3.5" />
                          <span>{torchOn ? 'Torch ON' : 'Torch'}</span>
                        </button>
                      )}

                      {hasMultipleCameras && (
                        <button
                          type="button"
                          onClick={handleSwitchCamera}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[11px] font-bold flex items-center gap-1 transition cursor-pointer"
                          title="Switch Front/Rear Camera"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>Switch</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setCameraActive((prev) => !prev)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition ${
                          cameraActive
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                        }`}
                      >
                        {cameraActive ? 'Camera Active' : 'Paused'}
                      </button>
                    </div>
                  </div>

                  {/* Mobile Video Area */}
                  <div className="relative h-48 sm:h-56 bg-slate-950 flex items-center justify-center overflow-hidden">
                    {cameraActive && !cameraError ? (
                      <>
                        <video
                          ref={videoRef}
                          autoPlay
                          playsInline
                          muted
                          className="w-full h-full object-cover opacity-90"
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <div className="w-60 h-32 border-2 border-[#00CEC9]/80 rounded-2xl relative shadow-[0_0_30px_rgba(0,206,201,0.25)]">
                            <div className="absolute -top-0.5 -left-0.5 w-5 h-5 border-t-4 border-l-4 border-[#00CEC9] rounded-tl-lg" />
                            <div className="absolute -top-0.5 -right-0.5 w-5 h-5 border-t-4 border-r-4 border-[#00CEC9] rounded-tr-lg" />
                            <div className="absolute -bottom-0.5 -left-0.5 w-5 h-5 border-b-4 border-l-4 border-[#00CEC9] rounded-bl-lg" />
                            <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 border-b-4 border-r-4 border-[#00CEC9] rounded-br-lg" />
                            <div className="w-full h-0.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent absolute top-1/2 -translate-y-1/2 shadow-[0_0_10px_#f43f5e] animate-pulse" />
                          </div>
                        </div>

                        <div className="absolute bottom-2 inset-x-3 flex items-center justify-between text-[10px] text-white/90 bg-black/60 backdrop-blur-xs px-3 py-1 rounded-lg">
                          <span>Point phone camera at barcode</span>
                          <span className="font-mono text-[#00CEC9]">
                            {nativeDetectorSupported ? 'Auto-Scan ON' : 'Ready'}
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="p-5 text-center space-y-1.5 max-w-xs">
                        <Camera className="w-7 h-7 text-slate-500 mx-auto" />
                        <p className="text-xs font-semibold text-slate-300">
                          {cameraError || 'Camera preview is paused'}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* MANUAL BARCODE & USB SCANNER INPUT (PRIMARY ON DESKTOP & MOBILE)*/}
              {/* =============================================================== */}
              <div className="p-4 sm:p-5 space-y-4 bg-white dark:bg-[#1E272E]">
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] flex items-center justify-center">
                      <Keyboard className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                        Manual Barcode & USB Scanner Input
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Scan with USB gun or type barcode — auto-detects & implements into bill
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                    <Zap className="w-3 h-3" />
                    <span>USB Ready</span>
                  </span>
                </div>

                {/* Live Visual Flash Banner */}
                {scanFlash && (
                  <div
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 shadow-sm animate-in fade-in duration-150 ${
                      scanFlash.type === 'success'
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-amber-500 border-amber-400 text-slate-950'
                    }`}
                  >
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span className="truncate">{scanFlash.message}</span>
                  </div>
                )}

                <form onSubmit={handleManualSubmit} className="space-y-2">
                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center justify-between">
                    <span>Barcode / SKU Number</span>
                    <span className="text-[10px] text-[#0984E3] dark:text-[#00CEC9] font-semibold">
                      Auto-scans on match or USB trigger
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      ref={manualInputRef}
                      type="text"
                      value={manualBarcodeInput}
                      onChange={(e) => handleManualInputChange(e.target.value)}
                      placeholder="Scan with USB scanner or enter barcode..."
                      autoFocus
                      className="flex-1 px-3.5 py-2.5 bg-slate-50 dark:bg-[#12181F] border-2 border-[#0984E3]/50 focus:border-[#0984E3] rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-[#0984E3]/20"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Scan</span>
                    </button>
                  </div>
                </form>

                {/* Instant Multi-Scan Simulation Bar for Testing */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-bold">Quick Counter Scan Test (Click to Auto-Scan):</span>
                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Auto-Implements</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {products.slice(0, 5).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => processScannedBarcode(p.barcode || p.sku, 'quick_test')}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 hover:text-[#0984E3] border border-slate-200 dark:border-slate-700 text-[11px] font-semibold transition cursor-pointer flex items-center gap-1"
                      >
                        <ScanLine className="w-3 h-3 text-[#0984E3]" />
                        <span className="truncate max-w-[120px]">{p.name}</span>
                        <span className="font-mono text-[10px] opacity-70">({p.barcode})</span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => {
                        const randomUnk = '890999' + Math.floor(1000000 + Math.random() * 8999999);
                        processScannedBarcode(randomUnk, 'quick_test');
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold transition cursor-pointer flex items-center gap-1"
                    >
                      <PackagePlus className="w-3.5 h-3.5" />
                      <span>+ Test Unknown Barcode</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANEL (7 cols): SCANNED PRODUCT LIST & INLINE UNKNOWN PRODUCT SETUP */}
          <div className="lg:col-span-7 flex flex-col space-y-4">
            {/* Global Validation Alert */}
            {globalError && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-semibold flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>{globalError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setGlobalError(null)}
                  className="text-rose-500 hover:text-rose-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex-1 flex flex-col overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-[#0984E3]" />
                  <h2 className="text-sm font-black text-slate-900 dark:text-white">
                    Scanned & Auto-Implemented Products ({scannedList.length})
                  </h2>
                </div>
                {incompleteCount > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                    {incompleteCount} Unknown {incompleteCount === 1 ? 'Product Needs' : 'Products Need'} Details
                  </span>
                )}
              </div>

              {scannedList.length === 0 ? (
                <div className="p-12 text-center space-y-2 text-slate-400">
                  <ScanLine className="w-10 h-10 mx-auto opacity-30 text-[#0984E3]" />
                  <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                    Ready for USB Scanner or Manual Barcode
                  </p>
                  <p className="text-xs max-w-md mx-auto">
                    Scan any barcode with your USB barcode scanner or type it on the left. Matched items are automatically added to your bill immediately!
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
                  {scannedList.map((entry) => {
                    const isMatched = entry.status === 'matched' && entry.matchedProduct;
                    const prod = entry.matchedProduct;
                    const draft = entry.draft;
                    const isEditing = editingEntryId === entry.id;

                    return (
                      <div key={entry.id} className="p-4 space-y-3 hover:bg-slate-50/50 dark:hover:bg-slate-800/20 transition">
                        {/* Top Row: Product Identity, Status Badge, Quantity Stepper */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {/* Product Image or Placeholder */}
                            <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                              {prod?.images?.[0] || draft?.imageUrl ? (
                                <img
                                  src={prod?.images?.[0] || draft?.imageUrl}
                                  alt={prod?.name || draft?.name || 'Product'}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              ) : (
                                <ImageIcon className="w-5 h-5 text-slate-400" />
                              )}
                            </div>

                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {isMatched && prod
                                    ? prod.name
                                    : draft?.name?.trim()
                                    ? draft.name
                                    : 'Product Not Found — Add Product Details'}
                                </span>

                                {entry.status === 'matched' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                                    <CheckCircle2 className="w-3 h-3" />
                                    Added to Bill ✓
                                  </span>
                                )}

                                {entry.status === 'unknown_incomplete' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                                    <AlertTriangle className="w-3 h-3" />
                                    Product Not Found — Add Product Details
                                  </span>
                                )}

                                {entry.status === 'unknown_ready' && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-500/15 text-[#0984E3] dark:text-[#00CEC9] text-[10px] font-bold">
                                    <Sparkles className="w-3 h-3" />
                                    New Product — Ready to Save
                                  </span>
                                )}
                              </div>

                              {/* Barcode & Pricing Metadata */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                                  Barcode: {entry.barcode} ({entry.format})
                                </span>
                                {isMatched && prod && (
                                  <>
                                    <span>MRP: {formatCurrency(prod.mrp)}</span>
                                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                                      Selling Price: {formatCurrency(prod.sellingPrice)}
                                    </span>
                                    <span>
                                      Stock: {prod.stock} {prod.unit}
                                    </span>
                                    <span>GST: {prod.gstRate}%</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Quantity Controls & Actions */}
                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            {entry.status !== 'matched' && (
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingEntryId(isEditing ? null : entry.id)
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px] font-bold cursor-pointer"
                              >
                                {isEditing ? 'Hide Form' : 'Edit Details'}
                              </button>
                            )}

                            <div className="flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-1 border border-slate-200 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(entry.id, -1)}
                                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-50 flex items-center justify-center text-slate-700 dark:text-white font-bold shadow-2xs cursor-pointer"
                                title="Decrease Quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <input
                                type="number"
                                min={1}
                                value={entry.quantity}
                                onChange={(e) =>
                                  handleSetDirectQty(entry.id, Number(e.target.value))
                                }
                                className="w-11 text-center font-mono font-black text-xs bg-transparent text-slate-900 dark:text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleUpdateQty(entry.id, 1)}
                                className="w-7 h-7 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-50 flex items-center justify-center text-slate-700 dark:text-white font-bold shadow-2xs cursor-pointer"
                                title="Increase Quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => handleRemoveEntry(entry.id)}
                              className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition cursor-pointer"
                              title="Remove Scanned Item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {/* INLINE UNKNOWN PRODUCT FORM (STEP 4) */}
                        {entry.status !== 'matched' && draft && (isEditing || entry.status === 'unknown_incomplete') && (
                          <div className="mt-3 p-4 rounded-2xl bg-amber-50/60 dark:bg-slate-900/90 border border-amber-200 dark:border-amber-800/60 space-y-3 text-xs">
                            <div className="flex items-center justify-between border-b border-amber-200/60 dark:border-slate-800 pb-2">
                              <span className="font-black text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                                <PackagePlus className="w-4 h-4" />
                                <span>Product Not Found — Add Product Details (Required)</span>
                              </span>
                              <span className="text-[11px] text-slate-500">
                                All fields marked * are required
                              </span>
                            </div>

                            {draft.validationError && (
                              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-[11px] font-bold">
                                {draft.validationError}
                              </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Product Name *
                                </label>
                                <input
                                  type="text"
                                  value={draft.name}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'name', e.target.value)
                                  }
                                  placeholder="e.g. Basmati Rice 5 KG"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Barcode *
                                </label>
                                <input
                                  type="text"
                                  value={draft.barcode}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'barcode', e.target.value)
                                  }
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  SKU *
                                </label>
                                <input
                                  type="text"
                                  value={draft.sku}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'sku', e.target.value)
                                  }
                                  placeholder="e.g. RICE-5KG"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Category *
                                </label>
                                <input
                                  type="text"
                                  value={draft.category}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'category', e.target.value)
                                  }
                                  placeholder="e.g. Groceries / Restaurant"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  MRP (₹) *
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={draft.mrp}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'mrp', e.target.value)
                                  }
                                  placeholder="Enter MRP"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Selling Price (₹) *
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={draft.sellingPrice}
                                  onChange={(e) =>
                                    handleUpdateDraftField(
                                      entry.id,
                                      'sellingPrice',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Enter Selling Price"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Purchase Price (₹)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="0.01"
                                  value={draft.purchasePrice}
                                  onChange={(e) =>
                                    handleUpdateDraftField(
                                      entry.id,
                                      'purchasePrice',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Optional cost price"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  HSN Code *
                                </label>
                                <input
                                  type="text"
                                  value={draft.hsnCode}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'hsnCode', e.target.value)
                                  }
                                  placeholder="e.g. 1006"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  GST Rate (%) *
                                </label>
                                <select
                                  value={draft.gstRate}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'gstRate', e.target.value)
                                  }
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                                >
                                  <option value="">Select GST %</option>
                                  {GST_RATES.map((r) => (
                                    <option key={r} value={String(r)}>
                                      {r}% GST
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Opening Stock *
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  value={draft.openingStock}
                                  onChange={(e) =>
                                    handleUpdateDraftField(
                                      entry.id,
                                      'openingStock',
                                      e.target.value
                                    )
                                  }
                                  placeholder="e.g. 25"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                                />
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Unit of Measurement *
                                </label>
                                <select
                                  value={draft.unit}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'unit', e.target.value)
                                  }
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                                >
                                  {SUPPORTED_UNITS.map((u) => (
                                    <option key={u} value={u}>
                                      {u}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                                  Product Image URL
                                </label>
                                <input
                                  type="url"
                                  value={draft.imageUrl}
                                  onChange={(e) =>
                                    handleUpdateDraftField(entry.id, 'imageUrl', e.target.value)
                                  }
                                  placeholder="https://... (Optional)"
                                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#1E272E] border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white"
                                />
                              </div>
                            </div>

                            <div className="flex justify-end pt-2">
                              <button
                                type="button"
                                onClick={() => handleValidateAndMarkReady(entry.id)}
                                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition cursor-pointer"
                              >
                                <Check className="w-4 h-4" />
                                <span>Save & Auto-Add to Bill</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* STICKY BOTTOM BAR — STEP 5: SEND PRODUCT DETAILS                      */}
      {/* ===================================================================== */}
      <footer className="bg-white dark:bg-[#1E272E] border-t border-slate-200 dark:border-[#2A3642] px-4 sm:px-6 py-3.5 shrink-0 shadow-lg">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-slate-500 dark:text-slate-400">Unique Products: </span>
              <span className="font-black text-slate-900 dark:text-white font-mono">
                {totalUniqueProducts}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Total Units: </span>
              <span className="font-black text-slate-900 dark:text-white font-mono">
                {totalScannedUnits}
              </span>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400">Estimated Total: </span>
              <span className="font-black text-emerald-600 dark:text-emerald-400 font-mono text-sm">
                {formatCurrency(estimatedTotalValue)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 font-bold text-xs cursor-pointer transition"
            >
              Close
            </button>

            <button
              type="button"
              onClick={handleSendProductDetails}
              className="flex-1 sm:flex-initial justify-center px-6 py-3 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black text-xs sm:text-sm tracking-wide flex items-center gap-2 shadow-lg shadow-blue-600/25 transition active:scale-98 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>DONE / CONTINUE TO BILL ({totalScannedUnits})</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
