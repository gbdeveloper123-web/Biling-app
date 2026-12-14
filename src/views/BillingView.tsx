import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  User,
  ShoppingBag,
  CreditCard,
  CheckCircle,
  AlertCircle,
  Plus,
  Trash2,
  ScanLine,
  Search,
  Check,
  ChevronRight,
  ChevronLeft,
  Printer,
  Share2,
  QrCode,
  DollarSign,
  Sparkles,
  Layers,
  ArrowRight,
  RotateCcw,
  Percent,
  X,
  Phone,
  Mail,
  MapPin,
  Building,
  Store,
  Tag,
  IndianRupee,
  UtensilsCrossed,
  Barcode,
  FileSpreadsheet,
  UserPlus,
  ArrowLeft,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  BusinessType,
  DiscountMode,
  InvoiceItem,
  InvoiceType,
  PaymentMethod,
  PaymentStatus,
  Product,
  Customer,
} from '../types';
import {
  formatCurrency,
  INDIAN_STATES,
} from '../utils/formatters';
import { validateInvoiceInput } from '../shared/validation';
import {
  calculateBill,
  computeLineItem,
  validateDiscount,
  roundMoney,
} from '../utils/billingCalculator';
import { BillSummary } from '../components/BillSummary';
import { DiscountModeSelector } from '../components/DiscountModeSelector';
import {
  MultiBarcodeScannerPage,
  ScannedCartTransferItem,
} from '../components/MultiBarcodeScannerPage';
import {
  evaluateGstTransactionEligibility,
  getStateNameFromCode,
  GstRegistrationType,
} from '../shared/gstComplianceEngine';
import { InterstateSupplyRestrictionModal } from '../components/InterstateSupplyRestrictionModal';
import {
  celebrateTaskCompletion,
  playClickSound,
  playBarcodeSuccessSound,
  playBarcodeErrorSound,
  playSuccessStampSound,
  triggerHaptic,
} from '../utils/motion';

type BillingStep = 1 | 2 | 3 | 4;

export const BillingView: React.FC = () => {
  const {
    business,
    updateBusiness,
    products,
    customers,
    quotations,
    createInvoice,
    createQuotation,
    setSelectedInvoiceForPrint,
    setActiveView,
    addCustomer,
    addProduct,
    barcodeScannerEnabled,
    currentStaff,
    t,
  } = useShop();

  // Active Billing Step
  const [currentStep, setCurrentStep] = useState<BillingStep>(1);

  // Step 1: Business Type Selection State (Retail Shop, Restaurant, etc.)
  const [selectedBusinessType, setSelectedBusinessType] = useState<BusinessType>(
    () => business.businessType || 'retailer'
  );

  // Invoice Meta
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('tax_invoice');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().split('T')[0]);

  // Step 1: Customer Selection State
  // mode: 'walk_in' | 'existing' | 'new'
  const [customerMode, setCustomerMode] = useState<'walk_in' | 'existing' | 'new'>('walk_in');
  const [customerFlowPage, setCustomerFlowPage] = useState<'select_type' | 'details'>('select_type');
  const [customerFormError, setCustomerFormError] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [customerSearchQuery, setCustomerSearchQuery] = useState('');
  
  // New Customer Form Fields
  const [newCustName, setNewCustName] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustAddress, setNewCustAddress] = useState('');
  const [newCustGstin, setNewCustGstin] = useState('');
  const [newCustCreditLimit, setNewCustCreditLimit] = useState<number | ''>(5000);
  const [newCustStateCode, setNewCustStateCode] = useState(business.stateCode || '27');

  // Step 2: Products & Cart State
  const [productSearchQuery, setProductSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [items, setItems] = useState<InvoiceItem[]>([]);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isNewProductModalOpen, setIsNewProductModalOpen] = useState(false);
  const [barcodeFeedback, setBarcodeFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  // Mobile Compact View State (Eliminates excessive phone scrolling)
  const [mobileBillingTab, setMobileBillingTab] = useState<'catalog' | 'cart'>('catalog');
  const [mobileStep3Tab, setMobileStep3Tab] = useState<'payment' | 'discounts'>('payment');

  // Quick New Product state if not found
  const [quickProdName, setQuickProdName] = useState('');
  const [quickProdPrice, setQuickProdPrice] = useState<number | ''>('');
  const [quickProdStock, setQuickProdStock] = useState<number | ''>(10);
  const [quickProdGst, setQuickProdGst] = useState<number>(18);
  const [quickProdUnit, setQuickProdUnit] = useState('PCS');

  // Step 3: Payment & Summary State
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [amountPaidCustom, setAmountPaidCustom] = useState<number | ''>('');
  const [billDiscountMode, setBillDiscountMode] = useState<DiscountMode>('percentage');
  const [billDiscountValue, setBillDiscountValue] = useState<number | ''>(0);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState<number>(0);
  const [otherCharges, setOtherCharges] = useState<number | ''>(0);
  const [roundOffEnabled, setRoundOffEnabled] = useState<boolean>(() => business.invoiceSettings?.roundOffEnabled ?? false);
  const [discountValidationMsg, setDiscountValidationMsg] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [deliveryThrough, setDeliveryThrough] = useState('');

  // Print After Saving Toggle State (persisted in localStorage and defaults to true)
  const [printAfterSaving, setPrintAfterSaving] = useState<boolean>(() => {
    const saved = localStorage.getItem('vyaparise_print_after_saving') ?? localStorage.getItem('vyaprix_print_after_saving');
    if (saved !== null) {
      return saved === 'true';
    }
    return business.invoiceSettings?.printAfterSaving ?? true;
  });

  const togglePrintAfterSaving = () => {
    setPrintAfterSaving((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vyaparise_print_after_saving', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  // Step 4 & Success Screen State
  const [isSuccessModal, setIsSuccessModal] = useState(false);
  const [lastCreatedInvoice, setLastCreatedInvoice] = useState<any>(null);

  // Active customer object
  const activeCustomer = useMemo(() => {
    if (customerMode === 'walk_in') {
      return {
        id: '',
        name: 'Walk-in Customer (Cash Sale)',
        phone: '',
        email: '',
        gstin: '',
        stateCode: business.stateCode,
        outstandingBalance: 0,
      };
    }
    if (customerMode === 'existing') {
      const found = customers.find((c) => c.id === selectedCustomerId);
      if (found) return found;
      return null;
    }
    return {
      id: 'new_temp',
      name: newCustName || 'New Customer',
      phone: newCustPhone,
      email: newCustEmail,
      gstin: newCustGstin,
      stateCode: newCustStateCode,
      outstandingBalance: 0,
    };
  }, [customerMode, selectedCustomerId, customers, newCustName, newCustPhone, newCustEmail, newCustGstin, newCustStateCode, business.stateCode]);

  // Active GST Registration Profile
  const activeRegType: GstRegistrationType = useMemo(() => {
    if (business.gstRegistrationType) return business.gstRegistrationType;
    return business.gstin && business.gstin.trim().length === 15 ? 'regular' : 'unregistered';
  }, [business.gstRegistrationType, business.gstin]);

  // Delivery / Place of Supply State override for Walk-in or Interstate Delivery check
  const [deliveryStateOverride, setDeliveryStateOverride] = useState<string>('');
  const [isRestrictionModalOpen, setIsRestrictionModalOpen] = useState<boolean>(false);

  // Tax Inter-State check
  const effectiveStateCode =
    deliveryStateOverride || activeCustomer?.stateCode || business.stateCode || '27';
  const isInterState = effectiveStateCode !== (business.stateCode || '27');

  // Live Rule-Based GST & Interstate Eligibility Evaluation
  const gstEligibility = useMemo(() => {
    const evalItems =
      items.length > 0
        ? items.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            hsn: i.hsn,
            gstRate: i.gstRate,
            supplyNature: i.supplyNature,
            taxCategory: i.taxCategory,
            taxableValue: i.taxableAmount,
          }))
        : [
            {
              productName: 'Standard Taxable Item',
              gstRate: 18,
              supplyNature: 'goods' as const,
              taxCategory: 'taxable' as const,
            },
          ];

    return evaluateGstTransactionEligibility({
      transactionDirection: 'outward_sale',
      sellerRegistrationType: activeRegType,
      sellerStateCode: business.stateCode || '27',
      sellerGstin: business.gstin,
      buyerStateCode: effectiveStateCode,
      buyerGstin: activeCustomer?.gstin,
      items: evalItems,
    });
  }, [activeRegType, business.stateCode, business.gstin, effectiveStateCode, activeCustomer?.gstin, items]);

  // Automatically sync InvoiceType with business's GST registration & transaction eligibility
  useEffect(() => {
    setInvoiceType(gstEligibility.recommendedInvoiceType);
  }, [gstEligibility.recommendedInvoiceType]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['all', ...Array.from(set)];
  }, [products]);

  // Cart operations using unified billing calculation engine
  const addItemToCart = (product: Product) => {
    playClickSound();
    triggerHaptic('light');
    const existingIndex = items.findIndex((i) => i.productId === product.id);
    if (existingIndex >= 0) {
      const currentQty = items[existingIndex].quantity;
      if (product.stock > 0 && currentQty + 1 > product.stock) {
        alert(`Cannot add more than available stock (${product.stock} ${product.unit}).`);
        return;
      }
      updateItemQty(existingIndex, currentQty + 1);
    } else {
      if (product.stock <= 0) {
        const proceed = confirm(`Product "${product.name}" is currently out of stock. Proceed anyway?`);
        if (!proceed) return;
      }
      const calc = computeLineItem({
        unitPrice: product.sellingPrice,
        quantity: 1,
        discountMode: 'percentage',
        discountValue: 0,
        gstRate: product.gstRate,
        supplyNature: product.supplyNature,
        taxCategory: product.taxCategory,
        isInterState,
        taxMode: business.invoiceSettings?.taxMode || 'exclusive',
        gstRegistrationType: activeRegType,
      });
      const newItem: InvoiceItem = {
        id: 'item_' + Date.now() + Math.random().toString().slice(2, 6),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        hsn: product.hsnCode,
        supplyNature: product.supplyNature,
        taxCategory: product.taxCategory,
        quantity: 1,
        unit: product.unit,
        price: product.sellingPrice,
        mrp: product.mrp,
        grossAmount: calc.grossAmount,
        discountMode: 'percentage',
        discountPercent: 0,
        discountValue: 0,
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        gstRate: calc.gstRate,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        total: calc.total,
      };
      setItems((prev) => [...prev, newItem]);
    }
  };

  // Live Auto-Implementation Handler: Immediately adds/updates scanned product in the active POS bill cart
  const handleAutoImplementScannedProduct = useCallback(
    (product: Product, deltaQty: number) => {
      if (deltaQty === 0) return;
      setItems((prev) => {
        const updatedCart = [...prev];
        const existingIdx = updatedCart.findIndex((i) => i.productId === product.id);
        if (existingIdx >= 0) {
          const cur = updatedCart[existingIdx];
          const nextQty = cur.quantity + deltaQty;
          if (nextQty <= 0) {
            return updatedCart.filter((_, i) => i !== existingIdx);
          }
          const calc = computeLineItem({
            unitPrice: cur.price,
            quantity: nextQty,
            discountMode: cur.discountMode || 'percentage',
            discountValue: cur.discountValue ?? cur.discountPercent ?? 0,
            gstRate: cur.gstRate,
            isInterState,
            taxMode: business.invoiceSettings?.taxMode || 'exclusive',
          });
          updatedCart[existingIdx] = {
            ...cur,
            quantity: nextQty,
            grossAmount: calc.grossAmount,
            discountAmount: calc.discountAmount,
            taxableAmount: calc.taxableAmount,
            cgstAmount: calc.cgstAmount,
            sgstAmount: calc.sgstAmount,
            igstAmount: calc.igstAmount,
            total: calc.total,
          };
          return updatedCart;
        } else if (deltaQty > 0) {
          const calc = computeLineItem({
            unitPrice: product.sellingPrice,
            quantity: deltaQty,
            discountMode: 'percentage',
            discountValue: 0,
            gstRate: product.gstRate,
            isInterState,
            taxMode: business.invoiceSettings?.taxMode || 'exclusive',
          });
          updatedCart.push({
            id: 'item_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
            productId: product.id,
            productName: product.name,
            sku: product.sku,
            hsn: product.hsnCode,
            quantity: deltaQty,
            unit: product.unit,
            price: product.sellingPrice,
            mrp: product.mrp,
            grossAmount: calc.grossAmount,
            discountMode: 'percentage',
            discountPercent: 0,
            discountValue: 0,
            discountAmount: calc.discountAmount,
            taxableAmount: calc.taxableAmount,
            gstRate: product.gstRate,
            cgstAmount: calc.cgstAmount,
            sgstAmount: calc.sgstAmount,
            igstAmount: calc.igstAmount,
            total: calc.total,
          });
          return updatedCart;
        }
        return updatedCart;
      });
    },
    [isInterState, business.invoiceSettings?.taxMode]
  );

  // Batch receive any remaining scanned items from Dedicated Multi-Barcode Scanner Page
  const handleReceiveMultiScannedProducts = (scannedItems: ScannedCartTransferItem[]) => {
    if (scannedItems && scannedItems.length > 0) {
      for (const { product, quantity } of scannedItems) {
        handleAutoImplementScannedProduct(product, quantity);
      }
    }
    setIsScannerOpen(false);
    setCurrentStep(2);
    setBarcodeFeedback({
      text: `✓ Scanned products automatically implemented in your bill!`,
      isError: false,
    });
    setTimeout(() => setBarcodeFeedback(null), 3500);
  };

  // Global USB / Bluetooth Barcode Gun Auto-Scan & Auto-Implement on Billing Screen
  const billingWedgeBufferRef = useRef<string>('');
  const billingWedgeLastKeyRef = useRef<number>(0);

  useEffect(() => {
    if (isScannerOpen || isNewProductModalOpen) return;

    let autoTimer: any = null;

    const executeDirectBarcodeScan = (rawCode: string) => {
      const code = rawCode.trim();
      if (!code) return;
      const matched = products.find(
        (p) =>
          p.barcodeStatus !== 'inactive' &&
          (p.barcode.trim().toLowerCase() === code.toLowerCase() ||
            p.sku.trim().toLowerCase() === code.toLowerCase())
      );
      if (matched) {
        handleAutoImplementScannedProduct(matched, 1);
        playBarcodeSuccessSound();
        triggerHaptic('success');
        setCurrentStep((prev) => (prev === 1 ? 2 : prev));
        setBarcodeFeedback({
          text: `✓ Auto-Scanned & Added to Bill: ${matched.name} (${formatCurrency(matched.sellingPrice)})`,
          isError: false,
        });
        setTimeout(() => setBarcodeFeedback(null), 3500);
      } else {
        playBarcodeErrorSound();
        setCurrentStep((prev) => (prev === 1 ? 2 : prev));
        setBarcodeFeedback({
          text: `अजीब साउंड 🔊 — बारकोड "${code}" इन्वेंटरी में नहीं मिला!`,
          isError: true,
        });
        setTimeout(() => setBarcodeFeedback(null), 4000);
      }
    };

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');
      if (isInput) return;

      const now = Date.now();
      const elapsed = now - billingWedgeLastKeyRef.current;

      if (e.key === 'Enter') {
        if (autoTimer) clearTimeout(autoTimer);
        if (billingWedgeBufferRef.current.length >= 4) {
          e.preventDefault();
          const scanned = billingWedgeBufferRef.current;
          billingWedgeBufferRef.current = '';
          executeDirectBarcodeScan(scanned);
        } else {
          billingWedgeBufferRef.current = '';
        }
        return;
      }

      if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (elapsed > 100) {
          billingWedgeBufferRef.current = e.key;
        } else {
          billingWedgeBufferRef.current += e.key;
        }
        billingWedgeLastKeyRef.current = now;

        if (autoTimer) clearTimeout(autoTimer);
        if (billingWedgeBufferRef.current.length >= 6 && elapsed < 60) {
          autoTimer = setTimeout(() => {
            if (billingWedgeBufferRef.current.length >= 6) {
              const scanned = billingWedgeBufferRef.current;
              billingWedgeBufferRef.current = '';
              executeDirectBarcodeScan(scanned);
            }
          }, 130);
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => {
      if (autoTimer) clearTimeout(autoTimer);
      window.removeEventListener('keydown', handleGlobalKeyDown);
    };
  }, [isScannerOpen, isNewProductModalOpen, products, handleAutoImplementScannedProduct]);

  // Search / Barcode Input Change Handler: Auto-scans & adds immediately when a barcode matches!
  const handleProductSearchChange = (val: string) => {
    setProductSearchQuery(val);
    if (barcodeFeedback) setBarcodeFeedback(null);

    const trimmed = val.trim();
    if (trimmed.length >= 4) {
      // If the input exact-matches an active product's barcode, auto-add immediately without requiring Enter!
      const exactBarcodeMatch = products.find(
        (p) =>
          p.barcodeStatus !== 'inactive' &&
          p.barcode.trim().length >= 4 &&
          p.barcode.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (exactBarcodeMatch) {
        handleAutoImplementScannedProduct(exactBarcodeMatch, 1);
        playBarcodeSuccessSound();
        triggerHaptic('success');
        setProductSearchQuery('');
        setBarcodeFeedback({
          text: `✓ Auto-Scanned & Added to Bill: ${exactBarcodeMatch.name} (${formatCurrency(exactBarcodeMatch.sellingPrice)})`,
          isError: false,
        });
        setTimeout(() => setBarcodeFeedback(null), 3500);
      }
    }
  };

  // Fast Barcode Scanner or keyboard Enter handler
  const handleProductSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const query = productSearchQuery.trim();
      if (!query) return;

      // Match by exact barcode or SKU
      const matched = products.find(
        (p) => p.barcode.toLowerCase() === query.toLowerCase() || p.sku.toLowerCase() === query.toLowerCase()
      );

      if (matched) {
        handleAutoImplementScannedProduct(matched, 1);
        playBarcodeSuccessSound();
        setBarcodeFeedback({ text: `✓ Barcode Matched & Added: ${matched.name}`, isError: false });
        setProductSearchQuery('');
        setTimeout(() => setBarcodeFeedback(null), 3500);
      } else {
        // Unrecognized barcode or SKU - trigger quirky/weird error buzzer!
        playBarcodeErrorSound();
        setBarcodeFeedback({
          text: `अजीब साउंड 🔊 — बारकोड "${query}" नहीं मिला! इन्वेंटरी में यह आइटम नहीं है।`,
          isError: true,
        });
        setTimeout(() => setBarcodeFeedback(null), 4500);
      }
    }
  };

  const updateItemQty = (index: number, newQty: number) => {
    if (newQty <= 0) {
      removeItem(index);
      return;
    }
    const item = items[index];
    const prod = products.find((p) => p.id === item.productId);
    if (prod && prod.stock > 0 && newQty > prod.stock) {
      alert(`Warning: Requested quantity (${newQty}) exceeds current stock (${prod.stock}).`);
    }

    setItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const calc = computeLineItem({
        unitPrice: cur.price,
        quantity: newQty,
        discountMode: cur.discountMode || 'percentage',
        discountValue: cur.discountValue ?? cur.discountPercent ?? 0,
        gstRate: cur.gstRate,
        isInterState,
        taxMode: business.invoiceSettings?.taxMode || 'exclusive',
      });
      copy[index] = {
        ...cur,
        quantity: newQty,
        grossAmount: calc.grossAmount,
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        total: calc.total,
      };
      return copy;
    });
  };

  const updateItemDiscountMode = (index: number, newMode: DiscountMode) => {
    setItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const lineGross = cur.price * cur.quantity;
      let newVal = cur.discountValue ?? 0;
      if (newMode === 'percentage' && newVal > 100) {
        newVal = 10;
      }
      if (newMode === 'fixed' && newVal > lineGross) {
        newVal = lineGross;
      }
      const calc = computeLineItem({
        unitPrice: cur.price,
        quantity: cur.quantity,
        discountMode: newMode,
        discountValue: newVal,
        gstRate: cur.gstRate,
        isInterState,
        taxMode: business.invoiceSettings?.taxMode || 'exclusive',
      });
      copy[index] = {
        ...cur,
        discountMode: newMode,
        discountValue: newVal,
        discountPercent: newMode === 'percentage' ? newVal : roundMoney((calc.discountAmount / (lineGross || 1)) * 100),
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        total: calc.total,
      };
      return copy;
    });
  };

  const updateItemDiscountValue = (index: number, val: number) => {
    setItems((prev) => {
      const copy = [...prev];
      const cur = copy[index];
      const mode = cur.discountMode || 'percentage';
      const cleanVal = Math.max(0, val);
      const calc = computeLineItem({
        unitPrice: cur.price,
        quantity: cur.quantity,
        discountMode: mode,
        discountValue: cleanVal,
        gstRate: cur.gstRate,
        isInterState,
        taxMode: business.invoiceSettings?.taxMode || 'exclusive',
      });
      copy[index] = {
        ...cur,
        discountValue: cleanVal,
        discountPercent: mode === 'percentage' ? cleanVal : roundMoney((calc.discountAmount / ((cur.price * cur.quantity) || 1)) * 100),
        discountAmount: calc.discountAmount,
        taxableAmount: calc.taxableAmount,
        cgstAmount: calc.cgstAmount,
        sgstAmount: calc.sgstAmount,
        igstAmount: calc.igstAmount,
        total: calc.total,
      };
      return copy;
    });
  };

  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Unified Bill Calculation Engine Hook
  const calculation = useMemo(() => {
    return calculateBill({
      items: items.map((i) => ({
        id: i.id,
        productId: i.productId,
        productName: i.productName,
        sku: i.sku,
        hsn: i.hsn,
        supplyNature: i.supplyNature,
        taxCategory: i.taxCategory,
        unitPrice: i.price,
        quantity: i.quantity,
        discountMode: i.discountMode || 'percentage',
        discountValue: i.discountValue ?? i.discountPercent ?? 0,
        gstRate: i.gstRate,
      })),
      billDiscountMode,
      billDiscountValue: Number(billDiscountValue) || 0,
      couponCode,
      couponDiscount,
      otherCharges: Number(otherCharges) || 0,
      isInterState,
      taxMode: business.invoiceSettings?.taxMode || 'exclusive',
      gstRegistrationType: activeRegType,
      roundOffEnabled: roundOffEnabled,
      amountPaid: amountPaidCustom,
      paymentMethod,
    });
  }, [
    items,
    billDiscountMode,
    billDiscountValue,
    couponCode,
    couponDiscount,
    otherCharges,
    isInterState,
    business.invoiceSettings?.taxMode,
    activeRegType,
    roundOffEnabled,
    amountPaidCustom,
    paymentMethod,
  ]);

  // Quick Customer Creation
  const handleCreateCustomerInline = () => {
    if (!newCustName.trim() || !newCustPhone.trim()) {
      alert('Please enter customer name and phone number.');
      return;
    }
    const created = addCustomer({
      name: newCustName.trim(),
      phone: newCustPhone.trim(),
      email: newCustEmail.trim() || undefined,
      address: newCustAddress.trim() || undefined,
      gstin: newCustGstin.trim().toUpperCase() || undefined,
      creditLimit: Number(newCustCreditLimit) || 5000,
      outstandingBalance: 0,
      totalPurchases: 0,
      totalOrdersCount: 0,
      stateCode: newCustStateCode,
    });
    setSelectedCustomerId(created.id);
    setCustomerMode('existing');
  };

  // Quick Product Creation
  const handleCreateProductInline = () => {
    if (!quickProdName.trim() || !quickProdPrice) {
      alert('Please provide product name and selling price.');
      return;
    }
    const priceNum = Number(quickProdPrice);
    const stockNum = Number(quickProdStock) || 0;
    const newP = addProduct({
      name: quickProdName.trim(),
      sku: 'SKU-' + Date.now().toString().slice(-4),
      barcode: '890' + Date.now().toString().slice(-9),
      category: 'General',
      unit: quickProdUnit,
      purchasePrice: Math.round(priceNum * 0.7),
      sellingPrice: priceNum,
      mrp: Math.round(priceNum * 1.2),
      stock: stockNum,
      openingStock: stockNum,
      minStockLevel: 5,
      gstRate: quickProdGst,
      hsnCode: '9983',
      images: [],
      status: stockNum > 0 ? 'in_stock' : 'out_of_stock',
    });
    addItemToCart(newP);
    setIsNewProductModalOpen(false);
    setQuickProdName('');
    setQuickProdPrice('');
  };

  // Step Validation & Navigation
  const handleProceedToProducts = () => {
    setCustomerFormError(null);
    if (customerMode === 'new') {
      if (!newCustName.trim() || !newCustPhone.trim()) {
        setCustomerFormError('Please enter Customer Name and 10-digit Mobile Number to continue.');
        return;
      }
      handleCreateCustomerInline();
    } else if (customerMode === 'existing') {
      if (!selectedCustomerId) {
        setCustomerFormError('Please tap a Registered Customer from the list below to continue.');
        return;
      }
    }

    // Persist selected business type with the setup/session
    if (selectedBusinessType !== business.businessType) {
      updateBusiness({ businessType: selectedBusinessType });
    }
    try {
      sessionStorage.setItem('vyaparrise_active_business_type', selectedBusinessType);
    } catch {}

    setCurrentStep(2);
  };

  const handleProceedToSummary = () => {
    if (items.length === 0) {
      alert('Please add at least one product to the bill.');
      return;
    }
    if (!gstEligibility.allowed) {
      setIsRestrictionModalOpen(true);
      return;
    }
    setCurrentStep(3);
  };

  const handleProceedToReview = () => {
    if (!gstEligibility.allowed) {
      setIsRestrictionModalOpen(true);
      return;
    }
    setCurrentStep(4);
  };

  // Final Invoice Generation
  const handleGenerateInvoice = () => {
    if (items.length === 0) {
      alert('Cart is empty. Please add products.');
      return;
    }

    if (!gstEligibility.allowed) {
      setIsRestrictionModalOpen(true);
      return;
    }

    let customerId = '';
    let customerName = 'Walk-in Customer';
    let customerPhone = '';
    let customerGstin = '';
    let customerAddress = '';
    let customerStateCode = effectiveStateCode;

    if (customerMode === 'walk_in') {
      customerId = '';
      customerName = 'Walk-in Customer';
    } else if (activeCustomer) {
      customerId = activeCustomer.id;
      customerName = activeCustomer.name;
      customerPhone = activeCustomer.phone || '';
      customerGstin = activeCustomer.gstin || '';
      customerAddress = (activeCustomer as any).address || '';
      customerStateCode = deliveryStateOverride || (activeCustomer as any).stateCode || business.stateCode;
    }

    // Generate safe sequential invoice number
    const prefix = business.invoiceSettings?.invoicePrefix || 'VY-2026-';
    const nextNum = (business.invoiceSettings?.startingNumber || 100) + 1;
    const invoiceNo = `${prefix}${String(nextNum).padStart(6, '0')}`;

    const invoiceValidation = validateInvoiceInput({
      customerName,
      customerPhone,
      customerGstin,
      items: calculation.computedItems,
      grandTotal: calculation.grandTotal,
      amountPaid: calculation.amountPaid,
    });
    if (!invoiceValidation.valid) {
      setDiscountValidationMsg(invoiceValidation.firstError || 'Invalid invoice fields.');
      return;
    }

    try {
      const stockDeductions = calculation.computedItems
        .filter((item) => item.supplyNature !== 'services')
        .map((item) => {
          const prod = products.find((p) => p.id === item.productId);
          const stockBefore = Number(prod?.stock) || 0;
          const quantityDeducted = Number(item.quantity) || 0;
          return {
            productId: item.productId,
            productName: item.productName,
            unit: item.unit || prod?.unit || 'PCS',
            stockBefore,
            quantityDeducted,
            stockAfter: Math.max(0, stockBefore - quantityDeducted),
          };
        });

      const created = createInvoice({
        invoiceNo,
        invoiceType,
        invoiceDate,
        dueDate,
        customerId,
        customerName,
        customerPhone,
        customerGstin,
        customerAddress,
        customerStateCode,
        items: calculation.computedItems,
        subtotal: calculation.grossSubtotal,
        itemDiscountTotal: calculation.itemDiscountsTotal,
        billDiscountMode,
        billDiscountValue: Number(billDiscountValue) || 0,
        billDiscountAmount: calculation.billDiscountAmount,
        ...(couponCode.trim() ? { couponCode: couponCode.trim() } : {}),
        ...(calculation.couponDiscountAmount > 0 ? { couponDiscount: calculation.couponDiscountAmount } : {}),
        otherCharges: calculation.otherCharges,
        discount: calculation.totalDiscount,
        taxableAmount: calculation.taxableAmount,
        isInterState,
        cgstAmount: calculation.cgstAmount,
        sgstAmount: calculation.sgstAmount,
        igstAmount: calculation.igstAmount,
        roundOff: calculation.roundOff,
        grandTotal: calculation.grandTotal,
        paymentStatus: calculation.paymentStatus,
        paymentMethod,
        amountPaid: calculation.amountPaid,
        balanceDue: calculation.balanceDue,
        notes,
        ...(deliveryThrough.trim() ? { deliveryThrough: deliveryThrough.trim() } : {}),
        taxBreakdownByRate: calculation.taxBreakdownByRate,
      });

      setLastCreatedInvoice({ ...(created as any), stockDeductions });
      setIsSuccessModal(true);
      playSuccessStampSound();
      celebrateTaskCompletion(`Invoice #${created.invoiceNo} generated & stock automatically updated!`);

      // Immediately display the generated invoice in full-size 4-corner single-screen view on both Desktop & Mobile
      setSelectedInvoiceForPrint(created);
    } catch (err: any) {
      alert('Failed to generate invoice: ' + (err.message || 'Unknown error'));
    }
  };

  // Save current POS Cart directly as a Quotation / Estimate (without deducting stock)
  const handleSaveCartAsQuotation = () => {
    if (items.length === 0) return;
    playClickSound();

    let customerId = '';
    let customerName = 'Walk-in Customer';
    let customerPhone = '';
    let customerGstin = '';
    let customerAddress = '';
    let customerStateCode = business.stateCode;

    if (customerMode !== 'walk_in' && activeCustomer) {
      customerId = activeCustomer.id === 'new_temp' ? '' : activeCustomer.id;
      customerName = activeCustomer.name || 'Prospective Customer';
      customerPhone = activeCustomer.phone || '';
      customerGstin = activeCustomer.gstin || '';
      customerAddress = (activeCustomer as any).address || '';
      customerStateCode = (activeCustomer as any).stateCode || business.stateCode;
    }

    const qNo = `QTN-2026-${101 + quotations.length}`;
    const nowIso = new Date().toISOString();
    const validIso = new Date(Date.now() + 15 * 86400000).toISOString();

    const createdQtn = createQuotation({
      quotationNo: qNo,
      documentType: 'quotation',
      quotationDate: nowIso,
      validUntil: validIso,
      validityDays: 15,
      customerId,
      customerName,
      customerPhone: customerPhone || undefined,
      customerGstin: customerGstin || undefined,
      customerAddress: customerAddress || undefined,
      customerStateCode,
      subject: `POS Quotation (${items.length} items)`,
      items: calculation.computedItems,
      subtotal: calculation.grossSubtotal,
      itemDiscountTotal: calculation.itemDiscountsTotal,
      billDiscountMode,
      billDiscountValue: Number(billDiscountValue) || 0,
      billDiscountAmount: calculation.billDiscountAmount,
      otherCharges: calculation.otherCharges,
      discount: calculation.totalDiscount,
      taxableAmount: calculation.taxableAmount,
      isInterState,
      cgstAmount: calculation.cgstAmount,
      sgstAmount: calculation.sgstAmount,
      igstAmount: calculation.igstAmount,
      roundOff: calculation.roundOff,
      grandTotal: calculation.grandTotal,
      status: 'sent',
      notes: notes || 'Saved as Quotation from Quick Billing POS.',
      terms:
        '1. Prices valid for 15 days from quotation date.\n2. Stock subject to availability at the time of final billing.',
    });

    celebrateTaskCompletion(
      `Saved Cart as Quotation #${createdQtn.quotationNo} (${formatCurrency(createdQtn.grandTotal)})!`
    );
    handleStartNewBill();
    setActiveView('quotations');
  };

  // Reset for New Bill and return to Quick Billing 1st Page (Step 1)
  const handleStartNewBill = () => {
    setItems([]);
    setCustomerMode('walk_in');
    setCustomerFlowPage('select_type');
    setCustomerFormError(null);
    setSelectedCustomerId('');
    setNewCustName('');
    setNewCustPhone('');
    setAmountPaidCustom('');
    setBillDiscountMode('percentage');
    setBillDiscountValue(0);
    setCouponCode('');
    setCouponDiscount(0);
    setOtherCharges(0);
    setDiscountValidationMsg(null);
    setNotes('');
    setMobileBillingTab('catalog');
    setMobileStep3Tab('payment');
    setCurrentStep(1);
    setIsSuccessModal(false);
    setLastCreatedInvoice(null);
    setSelectedInvoiceForPrint(null);
  };

  // WhatsApp Share Helper
  const handleShareWhatsApp = () => {
    if (!lastCreatedInvoice) return;
    const phone = lastCreatedInvoice.customerPhone?.replace(/\D/g, '') || '';
    const text = encodeURIComponent(
      `Hello ${lastCreatedInvoice.customerName}!\nThank you for shopping at ${business.name}.\nYour Invoice #${lastCreatedInvoice.invoiceNo} for ${formatCurrency(
        lastCreatedInvoice.grandTotal
      )} has been generated.\nPayment: ${lastCreatedInvoice.paymentMethod.toUpperCase()} (${lastCreatedInvoice.paymentStatus.toUpperCase()})\nHave a wonderful day!`
    );
    window.open(`https://wa.me/${phone ? '91' + phone : ''}?text=${text}`, '_blank');
  };

  // Filtered Products for Step 2
  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const q = productSearchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q);
      const matchesCategory = selectedCategory === 'all' || p.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [products, productSearchQuery, selectedCategory]);

  // Stepper Items
  const stepsConfig = [
    { num: 1, label: 'Customer', icon: User },
    { num: 2, label: 'Select Products', icon: ShoppingBag },
    { num: 3, label: 'Summary & Taxes', icon: CreditCard },
    { num: 4, label: 'Final Review', icon: CheckCircle },
  ];

  return (
    <div className="vy-view-container space-y-1.5 sm:space-y-6">
      {/* Top Header Banner - Ultra-Compact & Boxless on Mobile */}
      <div className="flex flex-row sm:flex-row items-center justify-between gap-1.5 sm:gap-3 py-0.5 px-1 sm:p-5 sm:vy-card-surface border-0 sm:border rounded-none sm:rounded-3xl bg-transparent sm:bg-white sm:dark:bg-[#1A2634] shadow-none sm:shadow-xs">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="w-5.5 h-5.5 sm:w-8 sm:h-8 rounded-lg sm:rounded-xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-xs shrink-0">
              <Store className="w-3 h-3 sm:w-4 sm:h-4" />
            </div>
            <h1 className="text-xs sm:text-xl font-black text-[#1E272E] dark:text-white truncate">
              Quick Billing / POS
            </h1>
          </div>
          <p className="hidden sm:block text-xs text-[#636E72] dark:text-[#B2BEC3] mt-1">
            Step-by-step professional GST POS billing designed for Indian shopkeepers.
          </p>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <span className="hidden md:inline text-[11px] font-bold text-[#636E72] dark:text-[#B2BEC3]">
            {business.name} • GSTIN: <span className="font-mono text-[#1E272E] dark:text-white">{business.gstin || 'None'}</span>
          </span>

          <button
            type="button"
            onClick={() => setActiveView('quotations')}
            className="flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/70 dark:bg-blue-950/40 text-[#0984E3] dark:text-[#00CEC9] text-[10px] sm:text-xs font-bold hover:bg-blue-100/70 transition cursor-pointer"
            title="Open Quotations, Estimates & Proforma Invoices"
          >
            <FileSpreadsheet className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>Quotes ({quotations.length})</span>
          </button>

          {/* Print After Saving Toggle */}
          <button
            type="button"
            onClick={togglePrintAfterSaving}
            className={`flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-bold transition shadow-xs cursor-pointer ${
              printAfterSaving
                ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                : 'bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
            }`}
            title="Automatically open print modal when saving a sale"
          >
            <Printer className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${printAfterSaving ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
            <span className="hidden xs:inline sm:inline">Print</span>
            <div
              className={`relative inline-flex h-3 w-5 sm:h-4 sm:w-7 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out ${
                printAfterSaving ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-600'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-2 w-2 sm:h-3 sm:w-3 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                  printAfterSaving ? 'translate-x-2 sm:translate-x-3' : 'translate-x-0'
                }`}
              />
            </div>
          </button>
        </div>
      </div>

      {/* GST Registration Profile & Place of Supply Live Bar */}
      <div className="px-3 py-2.5 rounded-2xl bg-slate-50 dark:bg-[#182026] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-300">
          <span className="font-bold text-slate-900 dark:text-white">
            Tax Profile:{' '}
            <span className="text-[#0984E3] dark:text-[#00CEC9]">
              {activeRegType === 'regular'
                ? 'Regular GST'
                : activeRegType === 'composition'
                ? 'Composition Scheme'
                : 'Unregistered / Non-GST'}
            </span>
          </span>
          <span>·</span>
          <span>
            Document: <strong className="font-mono">{gstEligibility.invoiceTitle}</strong>
          </span>
          <span>·</span>
          <span>
            Seller State: <strong>{getStateNameFromCode(business.stateCode)} ({business.stateCode})</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
            Delivery State (Place of Supply):
          </label>
          <select
            value={effectiveStateCode}
            onChange={(e) => {
              const nextCode = e.target.value;
              setDeliveryStateOverride(nextCode);
              if (customerMode === 'new') {
                setNewCustStateCode(nextCode);
              }
            }}
            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-900 dark:text-white"
          >
            {INDIAN_STATES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name} ({s.code})
              </option>
            ))}
          </select>

          {!gstEligibility.allowed ? (
            <button
              type="button"
              onClick={() => setIsRestrictionModalOpen(true)}
              className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30 font-bold text-[11px] cursor-pointer"
            >
              Interstate Restricted — View Details
            </button>
          ) : (
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              {isInterState ? 'Inter-State Eligible' : 'Intra-State Supply'}
            </span>
          )}
        </div>
      </div>

      {/* HORIZONTAL ANIMATED PROGRESS STEPPER (Steps 1 to 4) - Ultra-Small & Boxless on Mobile */}
      <div className="py-0.5 px-1 sm:p-4 bg-transparent sm:vy-card-surface border-0 sm:border rounded-none sm:rounded-3xl shadow-none sm:shadow-xs">
        <div className="grid grid-cols-4 items-center relative">
          {/* Background Connecting Line */}
          <div className="absolute left-[12.5%] right-[12.5%] top-2.5 sm:top-1/2 sm:-translate-y-1/2 h-0.5 sm:h-1 bg-slate-200 dark:bg-slate-800 -z-0" />
          
          {/* Active Animated Connecting Progress Line */}
          <div
            className="absolute left-[12.5%] top-2.5 sm:top-1/2 sm:-translate-y-1/2 h-0.5 sm:h-1 bg-blue-600 dark:bg-blue-500 transition-all duration-300 ease-in-out -z-0"
            style={{
              width:
                currentStep === 1
                  ? '0%'
                  : currentStep === 2
                  ? '25%'
                  : currentStep === 3
                  ? '50%'
                  : '75%',
            }}
          />

          {stepsConfig.map((s) => {
            const isCompleted = currentStep > s.num;
            const isCurrent = currentStep === s.num;
            const Icon = s.icon;

            return (
              <div
                key={s.num}
                onClick={() => {
                  if (s.num < currentStep) setCurrentStep(s.num as BillingStep);
                }}
                className={`flex flex-col items-center relative z-10 transition-all duration-300 ${
                  s.num < currentStep ? 'cursor-pointer' : ''
                }`}
              >
                <div
                  className={`w-5 h-5 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-[10px] sm:text-sm transition-all duration-300 ${
                    isCompleted
                      ? 'bg-emerald-600 text-white shadow-xs shadow-emerald-500/20'
                      : isCurrent
                      ? 'bg-blue-600 text-white ring-1 sm:ring-4 ring-blue-100 dark:ring-blue-900/40 shadow-xs shadow-blue-500/20'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {isCompleted ? <Check className="w-2.5 h-2.5 sm:w-5 sm:h-5 stroke-[2.5]" /> : <Icon className="w-2.5 h-2.5 sm:w-4 sm:h-4" />}
                </div>

                <span
                  className={`text-[8px] sm:text-xs font-bold mt-0.5 sm:mt-1.5 leading-tight transition-colors text-center ${
                    isCurrent
                      ? 'text-blue-600 dark:text-blue-400 font-extrabold'
                      : isCompleted
                      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {s.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* STEP CONTENT CONTAINER (Fast smooth transition) */}
      <div className="transition-all duration-250 ease-out">
        {/* ========================================================================= */}
        {/* STEP 1: FULL-PAGE OPEN & EASY 2-STAGE CUSTOMER SELECTION                  */}
        {/* ========================================================================= */}
        {currentStep === 1 && (
          <div className="w-full min-h-[calc(100vh-150px)] flex flex-col justify-between bg-transparent space-y-4 pb-6">
            {customerFlowPage === 'select_type' ? (
              /* ===================================================================== */
              /* STAGE 1: SELECT CUSTOMER TYPE FIRST (FULL PAGE, OPEN & SIMPLE)        */
              /* ===================================================================== */
              <div className="w-full space-y-4 sm:space-y-6">
                {/* Clean Open Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 pb-2 border-b border-slate-200/80 dark:border-slate-800">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                      <User className="w-3.5 h-3.5" />
                      Step 1 of 4 • Customer Selection
                    </span>
                    <h2 className="text-lg sm:text-2xl font-black text-slate-900 dark:text-white mt-0.5">
                      Select Customer Type
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      First choose how you want to bill this customer to open the next screen.
                    </p>
                  </div>

                  {activeCustomer && (
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white dark:bg-[#1A2634] border border-slate-200 dark:border-slate-700 text-xs self-start sm:self-auto">
                      <span className="text-slate-400 font-semibold">Current:</span>
                      <span className="font-bold text-slate-900 dark:text-white truncate max-w-[180px]">
                        {activeCustomer.name}
                      </span>
                    </div>
                  )}
                </div>

                {/* 3 Large, Open, Easy-to-Tap Customer Type Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 sm:gap-5">
                  {/* Option 1: Select Registered Customer */}
                  <div
                    onClick={() => {
                      playClickSound();
                      setCustomerFormError(null);
                      setCustomerMode('existing');
                      setCustomerFlowPage('details');
                    }}
                    className={`group relative p-5 sm:p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[160px] sm:min-h-[210px] ${
                      customerMode === 'existing'
                        ? 'border-blue-600 bg-white dark:bg-[#16202C] shadow-md shadow-blue-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16202C] hover:border-blue-500'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                          <User className="w-6 h-6" />
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-xs">
                          {customers.length} Saved
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white group-hover:text-blue-600 transition-colors">
                          1. Select Registered Customer
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          Choose from your existing customer list or Khata ledger by name or phone number.
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-extrabold text-blue-600 dark:text-blue-400">
                      <span>Open Customer List</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>

                  {/* Option 2: Add New Customer */}
                  <div
                    onClick={() => {
                      playClickSound();
                      setCustomerFormError(null);
                      setCustomerMode('new');
                      setCustomerFlowPage('details');
                    }}
                    className={`group relative p-5 sm:p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[160px] sm:min-h-[210px] ${
                      customerMode === 'new'
                        ? 'border-emerald-600 bg-white dark:bg-[#16202C] shadow-md shadow-emerald-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16202C] hover:border-emerald-500'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                          <UserPlus className="w-6 h-6" />
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                          New Party
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white group-hover:text-emerald-600 transition-colors">
                          2. Add New Customer
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          Register a new customer with Name, Mobile Number, GSTIN &amp; Address on the next page.
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs sm:text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                      <span>Open New Customer Form</span>
                      <ChevronRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>

                  {/* Option 3: Walk-in Customer */}
                  <div
                    onClick={() => {
                      playClickSound();
                      setCustomerFormError(null);
                      setCustomerMode('walk_in');
                      setCustomerFlowPage('details');
                    }}
                    className={`group relative p-5 sm:p-6 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between min-h-[160px] sm:min-h-[210px] ${
                      customerMode === 'walk_in'
                        ? 'border-indigo-600 bg-white dark:bg-[#16202C] shadow-md shadow-indigo-500/10'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16202C] hover:border-indigo-500'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                          <Store className="w-6 h-6" />
                        </div>
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold text-xs">
                          Fast Counter Bill
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white group-hover:text-indigo-600 transition-colors">
                          3. Walk-in Customer
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                          Instant retail counter cash/UPI sale without saving customer details.
                        </p>
                      </div>
                    </div>

                    <div className="pt-4 mt-4 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                        Select Walk-in
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playClickSound();
                          setCustomerMode('walk_in');
                          setCurrentStep(2);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1 shadow-xs cursor-pointer"
                      >
                        <span>Direct Bill</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* ===================================================================== */
              /* STAGE 2: DEDICATED FULL-PAGE VIEW FOR SELECTED CUSTOMER TYPE          */
              /* ===================================================================== */
              <div className="w-full space-y-4 sm:space-y-5">
                {/* Top Navigation Bar to Switch/Go Back to Customer Type Selection */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setCustomerFormError(null);
                        setCustomerFlowPage('select_type');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-[#1A2634] border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shadow-2xs"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      <span>Change Customer Type</span>
                    </button>

                    <div>
                      <h2 className="text-base sm:text-xl font-black text-slate-900 dark:text-white">
                        {customerMode === 'existing'
                          ? 'Select Registered Customer'
                          : customerMode === 'new'
                          ? 'Add New Customer'
                          : 'Walk-in Customer Selected'}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-500">
                        {customerMode === 'existing'
                          ? 'Tap any customer below to select and proceed to billing'
                          : customerMode === 'new'
                          ? 'Enter new customer details below to save and proceed'
                          : 'Quick counter cash/UPI sale without customer registration'}
                      </p>
                    </div>
                  </div>

                  {/* Quick Switch Pills on Desktop/Mobile */}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerFormError(null);
                        setCustomerMode('existing');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        customerMode === 'existing'
                          ? 'bg-blue-600 text-white'
                          : 'bg-white dark:bg-[#1A2634] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Registered
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerFormError(null);
                        setCustomerMode('new');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        customerMode === 'new'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white dark:bg-[#1A2634] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      + New Customer
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomerFormError(null);
                        setCustomerMode('walk_in');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                        customerMode === 'walk_in'
                          ? 'bg-indigo-600 text-white'
                          : 'bg-white dark:bg-[#1A2634] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Walk-in
                    </button>
                  </div>
                </div>

                {customerFormError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-bold flex items-center justify-between">
                    <span>{customerFormError}</span>
                    <button
                      type="button"
                      onClick={() => setCustomerFormError(null)}
                      className="text-rose-500 hover:text-rose-700 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* 1. REGISTERED CUSTOMER FULL-PAGE DIRECTORY */}
                {customerMode === 'existing' && (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <div className="relative flex-1">
                        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={customerSearchQuery}
                          onChange={(e) => setCustomerSearchQuery(e.target.value)}
                          placeholder="Search registered customer by Name, Mobile Number, or GSTIN..."
                          className="w-full pl-10 pr-4 h-11 sm:h-12 bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 shadow-2xs"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerFormError(null);
                          setCustomerMode('new');
                        }}
                        className="h-11 sm:h-12 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-xs"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>+ Add New Customer</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {customers
                        .filter((c) => {
                          const q = customerSearchQuery.toLowerCase();
                          return (
                            !q ||
                            c.name.toLowerCase().includes(q) ||
                            c.phone.includes(q) ||
                            (c.gstin && c.gstin.toLowerCase().includes(q)) ||
                            c.id.toLowerCase().includes(q)
                          );
                        })
                        .map((cust) => {
                          const isSelected = selectedCustomerId === cust.id;
                          return (
                            <div
                              key={cust.id}
                              onClick={() => {
                                playClickSound();
                                setSelectedCustomerId(cust.id);
                                setCustomerFormError(null);
                              }}
                              className={`p-4 rounded-2xl border-2 transition cursor-pointer flex flex-col justify-between gap-3 ${
                                isSelected
                                  ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 shadow-sm'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#16202C] hover:border-blue-400'
                              }`}
                            >
                              <div className="space-y-1.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex items-center gap-2.5 min-w-0">
                                    <div
                                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm shrink-0 ${
                                        isSelected
                                          ? 'bg-blue-600 text-white'
                                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                                      }`}
                                    >
                                      {cust.name.charAt(0).toUpperCase()}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                        {cust.name}
                                      </p>
                                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                                        {cust.phone}
                                      </p>
                                    </div>
                                  </div>

                                  {cust.outstandingBalance > 0 ? (
                                    <span className="px-2 py-0.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold text-[11px] shrink-0">
                                      Due: ₹{cust.outstandingBalance}
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold text-[11px] shrink-0">
                                      Clear
                                    </span>
                                  )}
                                </div>

                                {(cust.gstin || cust.address) && (
                                  <div className="pt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {cust.gstin ? `GSTIN: ${cust.gstin}` : cust.address}
                                  </div>
                                )}
                              </div>

                              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                                <span
                                  className={`text-xs font-bold ${
                                    isSelected
                                      ? 'text-blue-600 dark:text-blue-400'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {isSelected ? '✓ Selected' : 'Tap to select'}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    playClickSound();
                                    setSelectedCustomerId(cust.id);
                                    setCustomerFormError(null);
                                    setCurrentStep(2);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                                >
                                  <span>Select &amp; Bill</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* 2. ADD NEW CUSTOMER FULL-PAGE SIMPLE FORM */}
                {customerMode === 'new' && (
                  <div className="p-4 sm:p-6 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm">
                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          Customer / Party Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={newCustName}
                          onChange={(e) => setNewCustName(e.target.value)}
                          placeholder="Enter full name (e.g. Ramesh Kumar)"
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          Mobile Number (10 Digits) *
                        </label>
                        <input
                          type="tel"
                          required
                          value={newCustPhone}
                          onChange={(e) => setNewCustPhone(e.target.value)}
                          placeholder="e.g. 9876543210"
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          GSTIN (Optional)
                        </label>
                        <input
                          type="text"
                          value={newCustGstin}
                          onChange={(e) => setNewCustGstin(e.target.value.toUpperCase())}
                          placeholder="15-digit GSTIN (Optional)"
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono uppercase focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          State / Supply Location
                        </label>
                        <select
                          value={newCustStateCode}
                          onChange={(e) => setNewCustStateCode(e.target.value)}
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        >
                          {INDIAN_STATES.map((s) => (
                            <option key={s.code} value={s.code}>
                              {s.name} ({s.code})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          Billing Address (Optional)
                        </label>
                        <input
                          type="text"
                          value={newCustAddress}
                          onChange={(e) => setNewCustAddress(e.target.value)}
                          placeholder="Shop/House No, Street, City"
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
                        />
                      </div>

                      <div>
                        <label className="block text-slate-700 dark:text-slate-300 font-bold mb-1.5">
                          Khata Credit Limit (₹)
                        </label>
                        <input
                          type="number"
                          value={newCustCreditLimit}
                          onChange={(e) => setNewCustCreditLimit(Number(e.target.value))}
                          placeholder="5000"
                          className="w-full px-3.5 h-11 bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white font-mono focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* 3. WALK-IN CUSTOMER FULL-PAGE SIMPLE VIEW */}
                {customerMode === 'walk_in' && (
                  <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-md shadow-indigo-500/20">
                        <Store className="w-7 h-7" />
                      </div>
                      <div>
                        <span className="px-2.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-xs">
                          Instant Counter Mode
                        </span>
                        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mt-1">
                          Walk-in Customer (Cash / Counter Sale)
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                          Ready for immediate product selection and fast billing.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleProceedToProducts}
                      className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 cursor-pointer shrink-0"
                    >
                      <span>Proceed to Select Products</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}

                {/* Bottom Selected Bar & Continue CTA */}
                <div className="p-4 rounded-2xl bg-white dark:bg-[#16202C] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
                      <User className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Selected Customer for Bill:
                      </p>
                      <p className="font-black text-sm sm:text-base text-slate-900 dark:text-white truncate">
                        {activeCustomer?.name || 'Please select a customer above'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleProceedToProducts}
                    className="px-6 py-3 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer"
                  >
                    <span>
                      {customerMode === 'new'
                        ? 'Save Customer & Select Products'
                        : 'Continue to Select Products'}
                    </span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 2: SELECT PRODUCTS (WITH COMPACT BARCODE SCANNER ACTION)             */}
        {/* ========================================================================= */}
        {currentStep === 2 && (
          <div className="space-y-4">
            {/* Step 2 Header & Compact Toolbar: Title "Select Products", Search, Category Filters, Compact Barcode Scanner Button, Selected Count */}
            <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-[#0984E3]" />
                  <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    Select Products
                  </h2>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-bold uppercase">
                    {selectedBusinessType === 'restaurant' ? 'Restaurant Mode' : 'Retail Shop Mode'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {/* Selected Product Count Badge */}
                  <div className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs font-bold text-[#0984E3] dark:text-[#00CEC9] flex items-center gap-1.5">
                    <span>Selected Products:</span>
                    <span className="font-mono font-black">
                      {items.length} ({items.reduce((sum, i) => sum + i.quantity, 0)} Qty)
                    </span>
                  </div>

                  {/* Compact, Clearly Visible Barcode Scanner Action Button */}
                  <button
                    type="button"
                    onClick={() => setIsScannerOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition"
                    title="Open Dedicated Multi-Barcode Scanner Page"
                  >
                    <ScanLine className="w-4 h-4" />
                    <span>Barcode Scanner</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsNewProductModalOpen(true)}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 hover:bg-slate-800 cursor-pointer shadow-xs transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">New Item</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col md:flex-row items-center gap-3">
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={productSearchQuery}
                    onChange={(e) => handleProductSearchChange(e.target.value)}
                    onKeyDown={handleProductSearchKeyDown}
                    placeholder="Search products by name, SKU, or scan barcode (auto-adds to bill)..."
                    className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                  />
                </div>

                {/* Category Pills */}
                <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0 text-xs">
                  {categories.slice(0, 6).map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl font-semibold transition shrink-0 cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#0984E3] text-white shadow-xs'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                      }`}
                    >
                      {cat === 'all' ? 'All Categories' : cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Barcode Scan Audio Feedback Banner */}
            {barcodeFeedback && (
              <div
                className={`p-3 rounded-xl border flex items-center justify-between text-xs font-medium animate-in fade-in duration-200 ${
                  barcodeFeedback.isError
                    ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-base">{barcodeFeedback.isError ? '🔊' : '✓'}</span>
                  <span>{barcodeFeedback.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setBarcodeFeedback(null)}
                  className="text-[11px] underline opacity-70 hover:opacity-100"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Mobile Segmented View Switcher: Catalog vs Cart (Zero Excessive Scrolling) */}
            <div className="flex lg:hidden items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl">
              <button
                type="button"
                onClick={() => setMobileBillingTab('catalog')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  mobileBillingTab === 'catalog'
                    ? 'bg-white dark:bg-[#1E272E] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>📦 Catalog</span>
                <span className="text-[10px] opacity-75">({filteredProducts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileBillingTab('cart')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1 relative ${
                  mobileBillingTab === 'cart'
                    ? 'bg-white dark:bg-[#1E272E] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>🛒 Cart ({items.length})</span>
                {items.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full text-[10px] bg-blue-600 text-white font-black">
                    {formatCurrency(calculation.grandTotal)}
                  </span>
                )}
              </button>
            </div>

            {/* 2-Column Split: Catalog on Left, Live Cart Table on Right */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Product Catalog Cards (Left 6 or 7 cols) */}
              <div className={`lg:col-span-7 vy-card-surface p-2.5 sm:p-4 rounded-xl sm:rounded-2xl space-y-2 sm:space-y-3 ${
                mobileBillingTab === 'catalog' ? 'block' : 'hidden lg:block'
              }`}>
                <div className="flex items-center justify-between text-[11px] sm:text-xs text-slate-500">
                  <span className="font-bold">Catalog Items ({filteredProducts.length})</span>
                  <span>Tap to add</span>
                </div>

                <div className="flex flex-col sm:grid sm:grid-cols-3 gap-1.5 sm:gap-2 max-h-[360px] sm:max-h-[460px] overflow-y-auto pr-0.5 sm:pr-1">
                  {filteredProducts.map((p) => {
                    const inCartItem = items.find((i) => i.productId === p.id);
                    return (
                      <div
                        key={p.id}
                        onClick={() => addItemToCart(p)}
                        className={`px-2.5 py-1.5 sm:p-2.5 rounded-lg sm:rounded-xl border transition text-left cursor-pointer flex flex-row sm:flex-col items-center sm:items-stretch justify-between gap-2 sm:gap-0 relative group shadow-2xs ${
                          inCartItem
                            ? 'border-blue-500 bg-blue-50/50 dark:bg-blue-950/20'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#12181F] hover:border-blue-400'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-[11px] sm:text-[11.5px] text-slate-900 dark:text-white truncate sm:line-clamp-2 leading-tight">
                              {p.name}
                            </p>
                            {inCartItem && (
                              <span className="sm:hidden shrink-0 px-1.5 py-0.2 rounded-full bg-blue-600 text-white font-bold text-[9px]">
                                ×{inCartItem.quantity}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[8.5px] sm:text-[9px] text-slate-400 font-mono mt-0.5">
                            <span className="truncate">SKU: {p.sku}</span>
                            {p.barcode && <span className="opacity-75 truncate">| {p.barcode}</span>}
                          </div>
                        </div>

                        {inCartItem && (
                          <span className="hidden sm:flex absolute top-1.5 right-1.5 w-4.5 h-4.5 rounded-full bg-blue-600 text-white font-bold text-[9px] items-center justify-center shadow-xs">
                            {inCartItem.quantity}
                          </span>
                        )}

                        <div className="shrink-0 sm:mt-1.5 sm:pt-1.5 sm:border-t border-slate-100 dark:border-slate-800 flex items-center gap-1.5 sm:justify-between">
                          <span className="font-extrabold text-xs sm:text-sm text-slate-900 dark:text-white font-mono">
                            ₹{p.sellingPrice}
                          </span>
                          <span
                            className={`text-[8.5px] sm:text-[9px] font-semibold px-1.5 py-0.5 rounded ${
                              p.stock > 0
                                ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'bg-rose-500/10 text-rose-500'
                            }`}
                          >
                            {p.stock > 0 ? `${p.stock} ${p.unit}` : 'Out'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Cart Line Items Table (Right 5 cols) */}
              <div id="billing-cart-section" className={`lg:col-span-5 vy-card-surface p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between space-y-3 ${
                mobileBillingTab === 'cart' ? 'block' : 'hidden lg:flex'
              }`}>
                {/* Mobile back to catalog button */}
                <div className="lg:hidden pb-1 border-b border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => setMobileBillingTab('catalog')}
                    className="text-xs text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 hover:underline cursor-pointer py-0.5"
                  >
                    ← Add More Items from Catalog
                  </button>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
                    <span className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <ShoppingBag className="w-4 h-4 text-blue-600" />
                      Current Cart ({items.length})
                    </span>
                    {items.length > 0 && (
                      <button
                        onClick={() => setItems([])}
                        className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                      >
                        Clear Cart
                      </button>
                    )}
                  </div>

                  {/* Cart Items List */}
                  {items.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs">
                      <ShoppingBag className="w-8 h-8 mx-auto mb-2 opacity-30" />
                      <p>No products added to the bill yet.</p>
                      <p className="text-[11px] text-slate-500 mt-1">Select from the catalog or scan barcode.</p>
                    </div>
                  ) : (
                    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                      {items.map((item, idx) => {
                        const lineGross = roundMoney(item.price * item.quantity);
                        const discMode = item.discountMode || 'percentage';
                        const discVal = item.discountValue ?? (discMode === 'percentage' ? (item.discountPercent || 0) : (item.discountAmount || 0));
                        
                        return (
                          <div
                            key={item.id}
                            className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 text-xs space-y-2.5 transition-all"
                          >
                            {/* Product Info & Line Total */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 dark:text-white leading-tight truncate">
                                  {item.productName}
                                </p>
                                <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                                  Rate: {formatCurrency(item.price)} • GST: {item.gstRate}% {item.hsn ? `• HSN: ${item.hsn}` : ''}
                                </p>
                              </div>

                              <div className="text-right shrink-0">
                                <span className="font-black text-sm text-slate-900 dark:text-white font-mono">
                                  {formatCurrency(item.total)}
                                </span>
                                <span className="text-[10px] text-slate-400 block font-mono">
                                  Taxable: {formatCurrency(item.taxableAmount)}
                                </span>
                              </div>
                            </div>

                            {/* Quantity and Line Rate Controls */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-800">
                              {/* Quantity Stepper */}
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => updateItemQty(idx, item.quantity - 1)}
                                  className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition cursor-pointer"
                                  title="Decrease quantity"
                                >
                                  -
                                </button>
                                <input
                                  type="number"
                                  min={1}
                                  value={item.quantity}
                                  onChange={(e) => updateItemQty(idx, Math.max(1, Number(e.target.value)))}
                                  className="w-12 text-center font-bold text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg py-1 text-slate-900 dark:text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateItemQty(idx, item.quantity + 1)}
                                  className="w-7 h-7 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-300 dark:hover:bg-slate-600 transition cursor-pointer"
                                  title="Increase quantity"
                                >
                                  +
                                </button>
                                <span className="text-[10px] text-slate-400 ml-1 font-semibold">{item.unit || 'PCS'}</span>
                              </div>

                              {/* Gross Line Amount */}
                              <span className="text-[11px] text-slate-500 font-mono">
                                Gross: {formatCurrency(lineGross)}
                              </span>

                              {/* Remove Item Button */}
                              <button
                                type="button"
                                onClick={() => removeItem(idx)}
                                className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition cursor-pointer ml-auto"
                                title="Remove item from cart"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>

                            {/* Item-Level Discount Selector & Input (Section 2 & 3.A) */}
                            <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-lg bg-white dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                                  Item Discount:
                                </span>
                                <DiscountModeSelector
                                  mode={discMode}
                                  onChange={(newMode) => updateItemDiscountMode(idx, newMode)}
                                  size="sm"
                                />
                              </div>

                              <div className="flex items-center gap-1.5">
                                <div className="relative">
                                  <input
                                    type="number"
                                    min={0}
                                    max={discMode === 'percentage' ? 100 : lineGross}
                                    step="0.01"
                                    value={discVal || ''}
                                    onChange={(e) => updateItemDiscountValue(idx, Number(e.target.value) || 0)}
                                    placeholder="0"
                                    className="w-20 px-2 py-1 text-right text-xs font-mono font-bold bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                                  />
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] text-slate-400 font-bold">
                                    {discMode === 'percentage' ? '%' : '₹'}
                                  </span>
                                </div>

                                {item.discountAmount > 0 && (
                                  <span className="text-[11px] font-bold font-mono text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800">
                                    −{formatCurrency(item.discountAmount)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Subtotal Banner & Navigation */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center justify-between text-slate-500">
                      <span>Gross Subtotal:</span>
                      <span className="font-mono font-semibold">{formatCurrency(calculation.grossSubtotal)}</span>
                    </div>
                    {calculation.itemDiscountsTotal > 0 && (
                      <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                        <span>Item Discounts:</span>
                        <span className="font-mono">−{formatCurrency(calculation.itemDiscountsTotal)}</span>
                      </div>
                    )}
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 dark:border-slate-800">
                      <span className="font-bold text-slate-700 dark:text-slate-300">
                        Net Eligible Base ({items.length} items):
                      </span>
                      <span className="text-lg font-black font-mono text-blue-600 dark:text-blue-400">
                        {formatCurrency(calculation.eligibleBaseForBillDiscount)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setCurrentStep(1)}
                      className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 hover:bg-slate-200 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span>Back</span>
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={togglePrintAfterSaving}
                        className={`hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                          printAfterSaving
                            ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                        }`}
                        title="Toggle automatic print modal when saving invoice"
                      >
                        <Printer className={`w-3.5 h-3.5 ${printAfterSaving ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                        <span>Print: {printAfterSaving ? 'ON' : 'OFF'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleSaveCartAsQuotation}
                        disabled={items.length === 0}
                        className="px-3.5 py-2.5 rounded-xl border border-blue-300 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-[#0984E3] dark:text-[#00CEC9] font-bold text-xs flex items-center gap-1.5 transition disabled:opacity-40 cursor-pointer"
                        title="Save current cart as a Quotation / Price Estimate without deducting stock"
                      >
                        <FileSpreadsheet className="w-4 h-4" />
                        <span>Save as Quote</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleGenerateInvoice}
                        disabled={items.length === 0}
                        className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition active:scale-95 disabled:opacity-40 cursor-pointer"
                        title="Generate invoice directly without extra payment steps"
                      >
                        <CheckCircle className="w-4 h-4" />
                        <span>⚡ Direct Bill ({formatCurrency(calculation.grandTotal)})</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleProceedToSummary}
                        disabled={items.length === 0}
                        className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition disabled:opacity-40 cursor-pointer"
                      >
                        <span>Summary & Taxes</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Mobile Floating Cart Bar in Step 2 */}
            {items.length > 0 && (
              <div className="lg:hidden fixed bottom-16 inset-x-3 z-30 animate-in slide-in-from-bottom duration-200">
                <div className="bg-slate-900/95 dark:bg-[#1E272E]/95 backdrop-blur-md text-white px-3.5 py-2.5 rounded-2xl shadow-2xl border border-white/10 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0">
                      <ShoppingBag className="w-4 h-4" />
                    </div>
                    <div className="truncate">
                      <p className="text-[11px] font-bold text-slate-300 truncate">
                        {items.length} {items.length === 1 ? 'item' : 'items'} in bill
                      </p>
                      <p className="text-sm font-black text-emerald-400 font-mono">
                        {formatCurrency(calculation.grandTotal)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setMobileBillingTab('cart');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      View Cart
                    </button>
                    <button
                      type="button"
                      onClick={handleProceedToSummary}
                      className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center gap-1 shadow-xs transition active:scale-95 cursor-pointer"
                    >
                      <span>Pay →</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 3: BILL SUMMARY & TAXES */}
        {/* ========================================================================= */}
        {currentStep === 3 && (
          <div className="vy-card-surface p-3.5 sm:p-4.5 rounded-2xl space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  <span>Step 3: Bill Summary, Taxes & Payment Method</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Configure additional discounts, review CGST/SGST/IGST breakdown, and record settlement.
                </p>
              </div>
            </div>

            {/* Mobile Step 3 View Switcher: Payment vs Discounts & Taxes */}
            <div className="flex lg:hidden items-center p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl mb-4">
              <button
                type="button"
                onClick={() => setMobileStep3Tab('payment')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  mobileStep3Tab === 'payment'
                    ? 'bg-white dark:bg-[#1E272E] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>💳 Payment Mode</span>
                <span className="text-[10px] font-black text-emerald-600 dark:text-emerald-400">
                  ({formatCurrency(calculation.grandTotal)})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setMobileStep3Tab('discounts')}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition cursor-pointer flex items-center justify-center gap-1 ${
                  mobileStep3Tab === 'discounts'
                    ? 'bg-white dark:bg-[#1E272E] text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                }`}
              >
                <span>🏷️ Discounts & Taxes</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column (7 cols): Additional Bill Discount, Coupons, Other Charges & Full BillSummary */}
              <div className={`lg:col-span-7 space-y-4 ${
                mobileStep3Tab === 'discounts' ? 'block' : 'hidden lg:block'
              }`}>
                {/* Mobile back to payment shortcut */}
                <div className="lg:hidden pb-1">
                  <button
                    type="button"
                    onClick={() => setMobileStep3Tab('payment')}
                    className="text-xs text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 hover:underline cursor-pointer py-1"
                  >
                    ← Back to Payment ({formatCurrency(calculation.grandTotal)})
                  </button>
                </div>

                {/* Additional Bill-Level Discount Card (Section 2 & 3.B) */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider block">
                        Additional Bill Discount
                      </span>
                      <span className="text-[11px] text-slate-500">
                        Base Amount: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatCurrency(calculation.eligibleBaseForBillDiscount)}</span>
                      </span>
                    </div>

                    <DiscountModeSelector
                      mode={billDiscountMode}
                      onChange={(newMode) => {
                        setBillDiscountMode(newMode);
                        const val = Number(billDiscountValue) || 0;
                        const validation = validateDiscount(newMode, val, calculation.eligibleBaseForBillDiscount, currentStaff?.permissions);
                        setDiscountValidationMsg(validation.isValid ? null : validation.message || null);
                      }}
                      size="sm"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                    <div className="flex-1">
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        {billDiscountMode === 'fixed' ? 'Discount Amount (₹)' : 'Discount Rate (%)'}
                      </label>
                      <div className="relative">
                        <input
                          type="number"
                          min={0}
                          max={billDiscountMode === 'percentage' ? 100 : calculation.eligibleBaseForBillDiscount}
                          step="0.01"
                          value={billDiscountValue === 0 ? '' : billDiscountValue}
                          onChange={(e) => {
                            const val = e.target.value === '' ? 0 : Number(e.target.value);
                            setBillDiscountValue(val);
                            const validation = validateDiscount(billDiscountMode, val, calculation.eligibleBaseForBillDiscount, currentStaff?.permissions);
                            setDiscountValidationMsg(validation.isValid ? null : validation.message || null);
                          }}
                          placeholder="0"
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                        />
                        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          {billDiscountMode === 'fixed' ? '₹' : '%'}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 pt-0 sm:pt-4">
                      <span className="text-[11px] text-slate-500 block">Deduction:</span>
                      <span className="text-sm font-black font-mono text-emerald-600 dark:text-emerald-400">
                        −{formatCurrency(calculation.billDiscountAmount)}
                      </span>
                    </div>
                  </div>

                  {discountValidationMsg && (
                    <div className="p-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] text-rose-600 flex items-center gap-1.5 font-medium">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{discountValidationMsg}</span>
                    </div>
                  )}
                </div>

                {/* Optional Coupon, Charges & Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  {/* Coupon Code Input */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <label className="font-semibold text-slate-600 dark:text-slate-400 block text-[11px]">
                      Coupon Code (Optional)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="e.g. FESTIVE50"
                        className="flex-1 px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-bold uppercase text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (couponCode.trim() === 'FESTIVE50' || couponCode.trim() === 'WELCOME10') {
                            setCouponDiscount(50);
                          } else if (couponCode.trim()) {
                            setCouponDiscount(25);
                          } else {
                            setCouponDiscount(0);
                          }
                        }}
                        className="px-2 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg transition text-[10px] cursor-pointer"
                      >
                        Apply
                      </button>
                    </div>
                    {couponDiscount > 0 && (
                      <span className="text-[10px] text-emerald-600 font-bold block">
                        ✓ Applied −{formatCurrency(couponDiscount)}
                      </span>
                    )}
                  </div>

                  {/* Delivery / Additional Charges */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-1.5">
                    <label className="font-semibold text-slate-600 dark:text-slate-400 block text-[11px]">
                      Other Charges (Delivery/Pack)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={otherCharges === 0 ? '' : otherCharges}
                        onChange={(e) => setOtherCharges(e.target.value === '' ? 0 : Number(e.target.value))}
                        placeholder="0.00"
                        className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-white"
                      />
                      <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                        ₹
                      </span>
                    </div>
                  </div>

                  {/* Auto Round Off Toggle */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 block text-[11px]">
                        Round Off Total
                      </span>
                      <button
                        type="button"
                        onClick={() => setRoundOffEnabled(!roundOffEnabled)}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          roundOffEnabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            roundOffEnabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {roundOffEnabled ? (
                        <span className="text-blue-600 dark:text-blue-400 font-medium">Active (nearest ₹1)</span>
                      ) : (
                        <span>Exact decimals (no round-off)</span>
                      )}
                    </span>
                  </div>

                  {/* Print After Saving Toggle */}
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 text-[11px]">
                        <Printer className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span>Print After Saving</span>
                      </span>
                      <button
                        type="button"
                        onClick={togglePrintAfterSaving}
                        className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          printAfterSaving ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            printAfterSaving ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {printAfterSaving ? (
                        <span className="text-indigo-600 dark:text-indigo-400 font-medium">Auto-triggers print dialog</span>
                      ) : (
                        <span>Manual print only</span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Professional Reusable Bill Summary Component (Section 4 & 6) */}
                <BillSummary
                  calculation={calculation}
                  title="Live Bill Summary & GST Breakdown"
                  showAmountInWords={true}
                />
              </div>

              {/* Right Column (5 cols): Payment Method, Received Amount, Khata & Notes */}
              <div className={`lg:col-span-5 space-y-4 ${
                mobileStep3Tab === 'payment' ? 'block' : 'hidden lg:block'
              }`}>
                {/* Mobile shortcut to open discounts and tax details */}
                <div className="lg:hidden pb-1">
                  <button
                    type="button"
                    onClick={() => setMobileStep3Tab('discounts')}
                    className="text-xs text-blue-600 dark:text-blue-400 font-bold flex items-center gap-1 hover:underline cursor-pointer py-0.5"
                  >
                    🏷️ Add extra bill discount or review full GST breakdown →
                  </button>
                </div>

                <div className="p-4 rounded-2xl bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4 text-xs">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800 pb-2">
                    Payment Method & Terms
                  </h3>

                  {/* Payment Mode Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'upi', label: 'UPI / QR', icon: QrCode },
                      { id: 'cash', label: 'Cash', icon: DollarSign },
                      { id: 'card', label: 'Card / POS', icon: CreditCard },
                      { id: 'bank_transfer', label: 'NetBanking', icon: Building },
                      { id: 'credit', label: 'Khata / Credit', icon: User },
                      { id: 'split', label: 'Partial Pay', icon: Percent },
                    ].map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPaymentMethod(pm.id as PaymentMethod)}
                        className={`p-3 rounded-xl border text-center transition flex flex-col items-center gap-1 cursor-pointer ${
                          paymentMethod === pm.id
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-900 dark:text-white font-bold ring-1 ring-blue-600'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E272E] text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <pm.icon className="w-4 h-4 text-blue-600" />
                        <span className="text-[11px]">{pm.label}</span>
                      </button>
                    ))}
                  </div>

                  {/* Payment Amount Input */}
                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="font-bold text-slate-700 dark:text-slate-300">
                        Amount Received Now:
                      </label>
                      <div className="relative w-36">
                        <input
                          type="number"
                          min={0}
                          max={calculation.grandTotal}
                          step="0.01"
                          value={amountPaidCustom === '' ? calculation.amountPaid : amountPaidCustom}
                          onChange={(e) => setAmountPaidCustom(e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={String(calculation.grandTotal)}
                          className="w-full pl-6 pr-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-mono font-bold text-right focus:outline-none focus:border-[#0984E3]"
                        />
                        <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                          ₹
                        </span>
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-slate-600 dark:text-slate-400 pt-1.5 border-t border-slate-200/60 dark:border-slate-800">
                      <span>Balance Due:</span>
                      <span className={`font-mono font-bold ${calculation.balanceDue > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                        {formatCurrency(calculation.balanceDue)}
                      </span>
                    </div>

                    {calculation.balanceDue > 0 && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 italic">
                        Balance due will be posted to customer's Khata ledger.
                      </p>
                    )}
                  </div>

                  {/* Delivery Through Field (Saved on record; invoice display controlled by Settings -> Invoice Settings) */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                        Delivery Through (Courier / Transport / Mode)
                      </label>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          business.invoiceSettings?.showDeliveryThrough !== false
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                        title="Configure display in Settings -> Invoice Settings"
                      >
                        {business.invoiceSettings?.showDeliveryThrough !== false
                          ? 'Shown on Invoice/PDF'
                          : 'Hidden on Invoice (Saved in Record)'}
                      </span>
                    </div>
                    <input
                      type="text"
                      value={deliveryThrough}
                      onChange={(e) => setDeliveryThrough(e.target.value)}
                      placeholder="e.g. Hand Delivery, DTDC Courier, Transport Lorry, Self Pickup..."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {['Hand Delivery', 'Self Pickup', 'Courier / Speed Post', 'Transport / Lorry', 'Local Rider'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setDeliveryThrough(opt)}
                          className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                            deliveryThrough === opt
                              ? 'bg-[#0984E3] text-white border-[#0984E3]'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Additional Notes */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                      Invoice Notes / Terms
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Thanks for your business! Goods once sold can be exchanged within 7 days."
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Navigation Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 hover:bg-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to Products</span>
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleGenerateInvoice}
                  className="w-full sm:w-auto justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-emerald-600/20 transition active:scale-95 cursor-pointer"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>⚡ Direct Generate Invoice</span>
                </button>

                <button
                  type="button"
                  onClick={handleProceedToReview}
                  className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-md shadow-blue-600/20 transition cursor-pointer"
                >
                  <span>Final Review</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* STEP 4: FINAL REVIEW & CONFIRMATION */}
        {/* ========================================================================= */}
        {currentStep === 4 && (
          <div className="vy-card-surface p-3.5 sm:p-4.5 rounded-2xl space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                  <span>Step 4: Final Review & Issue Invoice</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Please review the complete bill details before finalizing and updating store stock.
                </p>
              </div>

              <div className="text-right">
                <span className="text-[10px] text-slate-400 font-mono block">Estimated Invoice No:</span>
                <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                  {business.invoiceSettings?.invoicePrefix || 'VY-2026-'}
                  {String((business.invoiceSettings?.startingNumber || 100) + 1).padStart(6, '0')}
                </span>
              </div>
            </div>

            {/* Review Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 font-semibold block mb-1">Customer Details</span>
                <p className="font-bold text-slate-900 dark:text-white text-sm">{activeCustomer?.name}</p>
                <p className="text-slate-500 font-mono mt-0.5">
                  {activeCustomer?.phone || 'Counter Walk-in'}
                </p>
                {activeCustomer?.gstin && (
                  <p className="text-slate-500 font-mono text-[10px]">GSTIN: {activeCustomer.gstin}</p>
                )}
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 font-semibold block mb-1">Billing Summary</span>
                <p className="font-bold text-slate-900 dark:text-white text-sm">
                  {items.length} Line Items
                </p>
                <p className="text-slate-500 mt-0.5 font-mono">
                  Taxable: {formatCurrency(calculation.taxableAmount)} • GST: {formatCurrency(calculation.totalGst)}
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                <span className="text-slate-500 font-semibold block mb-1">Payment & Settlement</span>
                <p className="font-bold text-emerald-600 dark:text-emerald-400 text-sm uppercase">
                  {paymentMethod.toUpperCase()} ({formatCurrency(calculation.amountPaid)})
                </p>
                {calculation.balanceDue > 0 ? (
                  <p className="text-amber-600 font-semibold mt-0.5 font-mono">
                    Balance Due: {formatCurrency(calculation.balanceDue)} (Added to Khata)
                  </p>
                ) : (
                  <p className="text-slate-500 mt-0.5">Fully Settled</p>
                )}
              </div>
            </div>

            {/* Line Items Confirmation Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-semibold border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3 text-right">Qty Sold</th>
                    <th className="py-2.5 px-3 text-center">Stock Impact (Auto −Stock)</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">Item Disc</th>
                    <th className="py-2.5 px-3 text-right">Taxable</th>
                    <th className="py-2.5 px-3 text-right">GST</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                  {calculation.computedItems.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const curStock = Number(prod?.stock) || 0;
                    const remStock = Math.max(0, curStock - (Number(item.quantity) || 0));
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3 font-semibold">
                          <div>
                            <span>{item.productName}</span>
                            {item.hsn && <span className="block text-[10px] text-slate-400 font-mono">HSN: {item.hsn}</span>}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                          −{item.quantity} {item.unit || 'PCS'}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-[11px]">
                          {item.supplyNature === 'services' ? (
                            <span className="text-[10px] text-slate-400">Service (N/A)</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50 font-bold">
                              {curStock} → {remStock} {item.unit || 'PCS'}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.price)}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-600 font-mono">
                          {item.discountAmount > 0 ? (
                            <span>
                              −{formatCurrency(item.discountAmount)}
                              <span className="block text-[9px] text-slate-400">
                                ({item.discountMode === 'fixed' ? 'Fixed' : `${item.discountValue || item.discountPercent}%`})
                              </span>
                            </span>
                          ) : '-'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono">{formatCurrency(item.taxableAmount)}</td>
                        <td className="py-2.5 px-3 text-right text-slate-500 font-mono">
                          {item.gstRate}%
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold font-mono text-slate-900 dark:text-white">
                          {formatCurrency(item.total)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Final Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCurrentStep(3)}
                className="w-full sm:w-auto justify-center px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1 hover:bg-slate-200 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back to Summary</span>
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={togglePrintAfterSaving}
                  className={`w-full sm:w-auto justify-center flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    printAfterSaving
                      ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Toggle automatic print popup upon invoice finalization"
                >
                  <Printer className={`w-4 h-4 ${printAfterSaving ? 'text-indigo-600 dark:text-indigo-400' : 'text-slate-400'}`} />
                  <span>Print after saving</span>
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-black ${
                    printAfterSaving ? 'bg-indigo-600 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}>
                    {printAfterSaving ? 'ON' : 'OFF'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleGenerateInvoice}
                  className="w-full sm:w-auto justify-center px-6 py-3.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm sm:text-base flex items-center gap-2 shadow-lg shadow-emerald-600/30 transition transform active:scale-98 cursor-pointer"
                >
                  <CheckCircle className="w-5 h-5" />
                  <span>Generate Invoice ({formatCurrency(calculation.grandTotal)})</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* INVOICE CREATED SUCCESS MODAL (Mobile matches Reference Image 2 Left)    */}
      {/* ========================================================================= */}
      {isSuccessModal && lastCreatedInvoice && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
          <div className="relative bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-[24px] sm:rounded-3xl p-4 sm:p-8 max-w-md w-full shadow-2xl space-y-4 sm:space-y-5 text-center text-xs animate-modal-pop max-h-[90vh] overflow-y-auto">
            {/* Top-right Close / Cut Button -> Returns to Quick Billing Step 1 */}
            <button
              type="button"
              onClick={handleStartNewBill}
              aria-label="Close and return to Step 1"
              title="Close & Return to Quick Billing Step 1"
              className="absolute top-3.5 right-3.5 w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/90 sm:bg-slate-100 dark:bg-slate-800 hover:bg-rose-100 dark:hover:bg-rose-950/60 text-slate-600 dark:text-slate-300 hover:text-rose-600 flex items-center justify-center transition-all shadow-xs active:scale-95 cursor-pointer z-10"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
            </button>

            {/* MOBILE-ONLY "YOUR PAYMENT IS COMPLETE" HERO BANNER (Reference Image 2 Left) */}
            <div className="sm:hidden text-left space-y-3">
              <div className="w-full h-36 rounded-[18px] bg-gradient-to-br from-[#BAE6FD] via-[#DBEAFE] to-[#EFF6FF] dark:from-blue-950 dark:via-indigo-950 dark:to-slate-900 p-4 flex flex-col justify-between relative overflow-hidden border border-blue-200/60 dark:border-blue-800/50">
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 text-[#2563EB] text-[10px] font-extrabold uppercase tracking-wider shadow-2xs">
                    PAYMENT CONFIRMED
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#1E3A8A] dark:text-blue-300">
                    {lastCreatedInvoice.invoiceNo}
                  </span>
                </div>
                <div className="my-auto flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#1E3A8A] text-white flex items-center justify-center shadow-md shrink-0">
                    <Check className="w-7 h-7 stroke-[3]" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold text-[#1E3A8A]/80 dark:text-blue-200 uppercase">
                      Amount Recorded
                    </p>
                    <p className="text-2xl font-black text-[#0F172A] dark:text-white tracking-tight">
                      ₹{lastCreatedInvoice.grandTotal.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-[10.5px] font-semibold text-[#1E3A8A] dark:text-blue-300">
                  <span>Customer: {lastCreatedInvoice.customerName}</span>
                  <span className="uppercase">{lastCreatedInvoice.paymentMethod}</span>
                </div>
              </div>

              <div className="space-y-1.5 px-0.5">
                <h3 className="text-[16px] font-extrabold text-[#0F172A] dark:text-white">
                  Your Payment &amp; Invoice Is Complete
                </h3>
                <p className="text-[11.5px] text-[#475569] dark:text-slate-300 leading-relaxed">
                  Your transaction has been processed and recorded in your store ledger. Inventory stock and GST registers have been updated automatically.
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-slate-400 leading-relaxed">
                  You can print the thermal/A4 invoice, share the digital bill on WhatsApp, or start a new customer bill immediately.
                </p>
              </div>
            </div>

            {/* DESKTOP ICON & HEADING */}
            <div className="hidden sm:flex w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto items-center justify-center animate-checkmark-pop shadow-md shadow-emerald-500/20">
              <Check className="w-9 h-9 stroke-[3]" />
            </div>

            <div className="hidden sm:block space-y-1">
              <h3 className="text-xl font-black text-slate-900 dark:text-white">
                ✓ Invoice Created Successfully
              </h3>
              <p className="text-slate-500">
                Stock updated, payment recorded, and audit trail logged.
              </p>
            </div>

            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2 text-left">
              <div className="flex justify-between">
                <span className="text-slate-500">Invoice Number:</span>
                <span className="font-mono font-bold text-slate-900 dark:text-white">
                  {lastCreatedInvoice.invoiceNo}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Customer:</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {lastCreatedInvoice.customerName}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <span className="text-slate-900 dark:text-white">Total Amount:</span>
                <span className="text-emerald-600 dark:text-emerald-400">
                  ₹{lastCreatedInvoice.grandTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {Array.isArray((lastCreatedInvoice as any).stockDeductions) &&
              (lastCreatedInvoice as any).stockDeductions.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 text-left space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-amber-300">
                      Automatic Inventory Stock Decrease (−Stock)
                    </span>
                    <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-amber-400">
                      {(lastCreatedInvoice as any).stockDeductions.length} Item(s)
                    </span>
                  </div>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {(lastCreatedInvoice as any).stockDeductions.map((sd: any, idx: number) => (
                      <div
                        key={`${sd.productId}_${idx}`}
                        className="flex items-center justify-between text-[11px] bg-white dark:bg-[#182026] px-2.5 py-1.5 rounded-lg border border-amber-200/60 dark:border-amber-800/40"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate mr-2">
                          {sd.productName}
                        </span>
                        <span className="font-mono font-bold text-rose-600 dark:text-rose-400 shrink-0">
                          {sd.stockBefore} − {sd.quantityDeducted} = {sd.stockAfter} {sd.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {printAfterSaving && (
              <div className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[11px] text-indigo-700 dark:text-indigo-300 flex items-center justify-center gap-1.5 font-medium">
                <Printer className="w-3.5 h-3.5 shrink-0" />
                <span>Invoice print dialog opened automatically</span>
              </div>
            )}

            {/* Success Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  setSelectedInvoiceForPrint(lastCreatedInvoice);
                }}
                className="py-2.5 px-3 rounded-full sm:rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Invoice</span>
              </button>

              <button
                onClick={handleShareWhatsApp}
                className="py-2.5 px-3 rounded-full sm:rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                <span>WhatsApp Bill</span>
              </button>
            </div>

            <button
              onClick={handleStartNewBill}
              className="w-full py-2.5 px-4 rounded-full sm:rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-bold transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Bill</span>
            </button>
          </div>
        </div>
      )}

      {/* Inline Quick Add Product Modal */}
      {isNewProductModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-3.5 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <span className="font-bold text-sm text-slate-900 dark:text-white">Quick Add Product</span>
              <button onClick={() => setIsNewProductModalOpen(false)} className="text-slate-400">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={quickProdName}
                  onChange={(e) => setQuickProdName(e.target.value)}
                  placeholder="e.g. 65W GaN Type-C Adapter"
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    value={quickProdPrice}
                    onChange={(e) => setQuickProdPrice(Number(e.target.value))}
                    placeholder="199"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Initial Stock
                  </label>
                  <input
                    type="number"
                    value={quickProdStock}
                    onChange={(e) => setQuickProdStock(Number(e.target.value))}
                    placeholder="10"
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsNewProductModalOpen(false)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateProductInline}
                className="px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold"
              >
                Add & Add to Cart
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dedicated Full-Screen Multi-Barcode Scanner Page (Step 3 -> Step 5) */}
      {isScannerOpen && (
        <MultiBarcodeScannerPage
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          onSendProductDetails={handleReceiveMultiScannedProducts}
          onAutoImplementProduct={handleAutoImplementScannedProduct}
        />
      )}

      {/* Professional Interstate Supply Restriction Modal */}
      <InterstateSupplyRestrictionModal
        isOpen={isRestrictionModalOpen}
        validationResult={gstEligibility}
        onCancelTransaction={() => {
          setIsRestrictionModalOpen(false);
          setDeliveryStateOverride(business.stateCode || '27');
        }}
        onReviewGstProfile={() => {
          setIsRestrictionModalOpen(false);
          try {
            localStorage.setItem('vyaparise_open_settings_tab', 'tax_legal');
          } catch {}
          setActiveView('settings');
        }}
      />
    </div>
  );
};
