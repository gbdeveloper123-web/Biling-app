import React, { useState, useEffect, useRef } from 'react';
import { Camera, X, ScanLine, Volume2, Printer, Check, Search, AlertCircle, AlertTriangle, Download, Palette, Grid, FileText } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product } from '../types';
import { formatCurrency } from '../utils/formatters';
import { playBarcodeSuccessSound, playBarcodeErrorSound } from '../utils/motion';
import {
  downloadDesignedStickerPng,
  downloadA4BarcodeSheetPng,
  downloadA4BarcodeSheetPdf,
  BarcodeLabelDesignConfig,
  BarcodeVisualTheme,
  A4SheetPreset,
  DEFAULT_BARCODE_DESIGN_CONFIG,
} from '../utils/barcodeDownloadHelper';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onProductScanned: (product: Product) => void;
}

export const BarcodeScannerModal: React.FC<Props> = ({ isOpen, onClose, onProductScanned }) => {
  const { products, business } = useShop();
  const [manualCode, setManualCode] = useState('');
  const [scannedProduct, setScannedProduct] = useState<Product | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [mode, setMode] = useState<'scan' | 'generate'>('scan');
  const [selectedForBarcode, setSelectedForBarcode] = useState<Product | null>(products[0] || null);
  const [a4Copies, setA4Copies] = useState<number>(24);
  const [designConfig, setDesignConfig] = useState<BarcodeLabelDesignConfig>({
    ...DEFAULT_BARCODE_DESIGN_CONFIG,
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const barcodeCanvasRef = useRef<HTMLCanvasElement>(null);

  const [isMobileDevice, setIsMobileDevice] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1024 : false
  );

  useEffect(() => {
    const checkViewport = () => setIsMobileDevice(window.innerWidth < 1024);
    checkViewport();
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Start camera ONLY on mobile devices (< 1024px)
  const startCamera = async () => {
    if (!isMobileDevice) return;
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setCameraActive(true);
      }
    } catch (err: any) {
      console.warn('Camera access error:', err);
      setCameraError('Camera access denied or unavailable on this device. You can scan below.');
      setCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (isOpen && mode === 'scan' && isMobileDevice) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isOpen, mode, isMobileDevice]);

  // Handle barcode match
  const handleBarcodeEntered = (code: string) => {
    const trimmed = code.trim();
    if (!trimmed) return;

    const found = products.find(
      (p) => p.barcode.toLowerCase() === trimmed.toLowerCase() || p.sku.toLowerCase() === trimmed.toLowerCase()
    );

    if (found) {
      // Crisp POS retail scanner beep on success!
      playBarcodeSuccessSound();
      setScannedProduct(found);
      setScanError(null);
      onProductScanned(found);
    } else {
      // Dissonant weird/quirky buzzer sound on failure ("thoda sa azeeb bazega")!
      playBarcodeErrorSound();
      setScannedProduct(null);
      setScanError(`बारकोड नहीं मिला / Barcode not found: "${trimmed}"`);
    }
  };

  // Render barcode canvas for printing
  useEffect(() => {
    if (selectedForBarcode && barcodeCanvasRef.current) {
      const canvas = barcodeCanvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);

      // Draw stylized bars
      ctx.fillStyle = '#000000';
      const code = selectedForBarcode.barcode || selectedForBarcode.sku || '890123456000';
      let x = 20;
      for (let i = 0; i < code.length; i++) {
        const charCode = code.charCodeAt(i);
        const barWidth = (charCode % 4) + 2;
        const gap = ((charCode * 3) % 4) + 2;
        ctx.fillRect(x, 15, barWidth, 60);
        x += barWidth + gap;
        if (x > w - 30) break;
      }

      // Draw text
      ctx.font = '12px JetBrains Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(code, w / 2, 90);
    }
  }, [selectedForBarcode]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh] animate-modal-pop">
        {/* Header Tabs */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setMode('scan')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === 'scan'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <ScanLine className="w-4 h-4" /> Barcode Scanner
            </button>
            <button
              onClick={() => setMode('generate')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === 'generate'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              <Printer className="w-4 h-4" /> Generate Barcode Label
            </button>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {mode === 'scan' ? (
            <>
              {/* Camera Video Feed — Strictly Mobile Only (< 1024px) */}
              {isMobileDevice && (
                <div className="lg:hidden relative w-full h-56 bg-black rounded-xl overflow-hidden flex items-center justify-center">
                  <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />

                  {/* Modern borderless laser animation overlay */}
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <div className="w-52 h-28 relative">
                      <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-[#00CEC9] rounded-tl-md" />
                      <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-[#00CEC9] rounded-tr-md" />
                      <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-[#00CEC9] rounded-bl-md" />
                      <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-[#00CEC9] rounded-br-md" />
                      <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#00CEC9] to-transparent shadow-[0_0_8px_#00CEC9] animate-pulse top-1/2" />
                    </div>
                    <p className="text-[10px] text-white/90 bg-black/60 px-2.5 py-0.5 rounded-full mt-2 backdrop-blur-md border border-white/10 font-medium">
                      Align barcode in scanner
                    </p>
                  </div>

                  {!cameraActive && cameraError && (
                    <div className="absolute inset-0 bg-slate-900/90 p-4 flex flex-col items-center justify-center text-center">
                      <AlertCircle className="w-8 h-8 text-amber-400 mb-2" />
                      <p className="text-xs text-slate-300 max-w-xs">{cameraError}</p>
                    </div>
                  )}
                </div>
              )}

              {/* Manual Barcode & USB Scanner Input (Primary on Desktop & Mobile) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5">
                  Manual Barcode & USB Scanner Input (Auto-Scans on Match):
                </label>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleBarcodeEntered(manualCode);
                    setManualCode('');
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    placeholder="Scan with USB scanner or enter barcode / SKU..."
                    value={manualCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setManualCode(val);
                      if (scanError) setScanError(null);
                      const trimmed = val.trim();
                      if (trimmed.length >= 4) {
                        const exact = products.find(
                          (p) =>
                            p.barcode.toLowerCase() === trimmed.toLowerCase() ||
                            p.sku.toLowerCase() === trimmed.toLowerCase()
                        );
                        if (exact) {
                          handleBarcodeEntered(trimmed);
                          setManualCode('');
                        }
                      }
                    }}
                    className="flex-1 px-3.5 py-2.5 text-xs font-mono font-bold rounded-xl border-2 border-indigo-500/50 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                  >
                    Scan / Find
                  </button>
                </form>
              </div>

              {/* Fast Simulated Barcode Buttons (For quick testing & desktop POS) */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Quick Click Barcodes (Simulate Scan):
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {products.slice(0, 5).map((p) => (
                    <button
                      key={p.id}
                      onClick={() => handleBarcodeEntered(p.barcode)}
                      className="p-2 text-left bg-slate-50 dark:bg-slate-800/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 border border-slate-200 dark:border-slate-700 rounded-lg transition active:scale-95 group"
                    >
                      <p className="text-xs font-semibold text-slate-900 dark:text-white truncate group-hover:text-indigo-600">
                        {p.name}
                      </p>
                      <p className="text-[10px] text-slate-500 font-mono">
                        {p.barcode} • {formatCurrency(p.sellingPrice)}
                      </p>
                    </button>
                  ))}
                  {/* Test invalid scan button to experience the quirky error sound */}
                  <button
                    onClick={() => handleBarcodeEntered('INVALID_999999')}
                    className="p-2 text-left bg-rose-50/70 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 border border-rose-200 dark:border-rose-900/60 rounded-lg transition active:scale-95 group"
                    title="Click to test the quirky failure buzzer sound"
                  >
                    <p className="text-xs font-bold text-rose-700 dark:text-rose-300 truncate group-hover:text-rose-800">
                      🧪 Test Invalid Scan
                    </p>
                    <p className="text-[10px] text-rose-500 font-medium">
                      Azeeb Buzzer Sound 🔊
                    </p>
                  </button>
                </div>
              </div>

              {/* Error Banner when barcode scan fails */}
              {scanError && (
                <div className="p-3 bg-rose-50 dark:bg-rose-950/40 border-2 border-rose-300 dark:border-rose-800 rounded-xl flex items-center justify-between text-rose-800 dark:text-rose-200 animate-in fade-in zoom-in-95 duration-200 shadow-sm">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold leading-tight">
                        {scanError}
                      </p>
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-0.5">
                        🔊 अजीब साउंड बजा — यह बारकोड इन्वेंटरी में रजिस्टर्ड नहीं है।
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setScanError(null)}
                    className="text-xs px-2 py-1 rounded bg-rose-200/60 dark:bg-rose-900 text-rose-800 dark:text-rose-200 font-semibold hover:bg-rose-200"
                  >
                    Dismiss
                  </button>
                </div>
              )}

              {/* Last Scanned Feedback */}
              {scannedProduct && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-300 dark:border-emerald-800 rounded-xl flex items-center justify-between animate-in fade-in zoom-in-95 duration-200">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 flex items-center justify-center shrink-0">
                      <Check className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        Added to Bill: {scannedProduct.name}
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        Price: {formatCurrency(scannedProduct.sellingPrice)} | Stock: {scannedProduct.stock} | 🔊 Success Beep Played
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 bg-emerald-600 text-white rounded-lg shadow-xs">
                    +1 Qty
                  </span>
                </div>
              )}
            </>
          ) : (
            /* Barcode Generator, Custom Sticker Designer & A4 Sheet Downloader */
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Select Product for Barcode Sticker & A4 Sheet:
                </label>
                <select
                  className="w-full px-3 py-2 text-xs font-semibold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  onChange={(e) => {
                    const found = products.find((p) => p.id === e.target.value);
                    setSelectedForBarcode(found || null);
                  }}
                  value={selectedForBarcode?.id || ''}
                >
                  <option value="">-- Choose a product --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) - {p.barcode || 'No barcode'}
                    </option>
                  ))}
                </select>
              </div>

              {selectedForBarcode && (
                <>
                  {/* Barcode Custom Design Controls */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5" /> Customize Barcode Design & A4 Sheet
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Sticker Theme</label>
                        <select
                          value={designConfig.theme}
                          onChange={(e) => setDesignConfig((prev) => ({ ...prev, theme: e.target.value as BarcodeVisualTheme }))}
                          className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                        >
                          <option value="classic">Classic Retail</option>
                          <option value="modern_accent">Modern Banner</option>
                          <option value="discount_tag">Price Highlight</option>
                          <option value="boutique">Minimal Boutique</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">A4 Sheet Layout</label>
                        <select
                          value={designConfig.a4Preset}
                          onChange={(e) => {
                            const preset = e.target.value as A4SheetPreset;
                            const defaultCount = preset === '65_per_a4' ? 65 : preset === '40_per_a4' ? 40 : preset === '24_per_a4' ? 24 : 12;
                            setDesignConfig((prev) => ({ ...prev, a4Preset: preset }));
                            setA4Copies(defaultCount);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                        >
                          <option value="65_per_a4">65 Stickers / A4 (5x13)</option>
                          <option value="40_per_a4">40 Stickers / A4 (4x10)</option>
                          <option value="24_per_a4">24 Stickers / A4 (3x8)</option>
                          <option value="12_per_a4">12 Large / A4 (2x6)</option>
                        </select>
                      </div>

                      <div className="col-span-2 sm:col-span-1">
                        <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Stickers on A4</label>
                        <input
                          type="number"
                          min={1}
                          max={130}
                          value={a4Copies}
                          onChange={(e) => setA4Copies(Math.max(1, Math.min(130, Number(e.target.value) || 1)))}
                          className="w-full px-2.5 py-1.5 text-xs font-bold rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800"
                        />
                      </div>
                    </div>

                    {/* Brand Accent Color & Toggles */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Color:</span>
                        {['#0984E3', '#1E272E', '#00B894', '#6C5CE7', '#D63031'].map((hex) => (
                          <button
                            key={hex}
                            type="button"
                            onClick={() => setDesignConfig((prev) => ({ ...prev, accentColor: hex }))}
                            className={`w-5 h-5 rounded-full border-2 transition ${
                              designConfig.accentColor === hex ? 'border-slate-900 scale-110' : 'border-transparent opacity-75'
                            }`}
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={designConfig.showBusinessName}
                            onChange={(e) => setDesignConfig((prev) => ({ ...prev, showBusinessName: e.target.checked }))}
                            className="rounded text-indigo-600"
                          />
                          Shop
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={designConfig.showMrp}
                            onChange={(e) => setDesignConfig((prev) => ({ ...prev, showMrp: e.target.checked }))}
                            className="rounded text-indigo-600"
                          />
                          MRP
                        </label>
                        <label className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={designConfig.showSellingPrice}
                            onChange={(e) => setDesignConfig((prev) => ({ ...prev, showSellingPrice: e.target.checked }))}
                            className="rounded text-indigo-600"
                          />
                          Price
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Live Designed Sticker Preview Card */}
                  <div className="p-4 bg-slate-100 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 flex flex-col items-center text-center space-y-3">
                    <div
                      className="w-full max-w-[270px] bg-white text-slate-900 rounded-lg shadow-sm overflow-hidden border-2 p-2.5 flex flex-col items-center"
                      style={{
                        borderColor: designConfig.borderStyle === 'none' ? 'transparent' : designConfig.accentColor,
                        borderStyle: designConfig.borderStyle === 'dashed' ? 'dashed' : 'solid',
                      }}
                    >
                      {designConfig.showBusinessName && (
                        <div
                          className="w-full py-0.5 px-2 text-[10px] font-extrabold uppercase tracking-wider mb-1 rounded-xs"
                          style={{
                            backgroundColor: designConfig.theme === 'modern_accent' ? designConfig.accentColor : 'transparent',
                            color: designConfig.theme === 'modern_accent' ? '#ffffff' : designConfig.accentColor,
                          }}
                        >
                          {business?.name || 'VYAPARRISE STORE'}
                        </div>
                      )}
                      <h4 className="font-bold text-slate-900 text-xs truncate max-w-full">
                        {selectedForBarcode.name}
                      </h4>
                      <canvas
                        ref={barcodeCanvasRef}
                        width={240}
                        height={82}
                        className="my-1 bg-white max-w-full"
                      />
                      <div className="flex items-center justify-center gap-2 text-[11px] font-bold">
                        {designConfig.showMrp && (
                          <span className="text-slate-500 line-through">
                            MRP: {formatCurrency(selectedForBarcode.mrp)}
                          </span>
                        )}
                        {designConfig.showSellingPrice && (
                          <span
                            className="px-2 py-0.5 rounded font-black"
                            style={{
                              backgroundColor: designConfig.theme === 'discount_tag' ? designConfig.accentColor : '#EEF2FF',
                              color: designConfig.theme === 'discount_tag' ? '#ffffff' : designConfig.accentColor,
                            }}
                          >
                            Sale: {formatCurrency(selectedForBarcode.sellingPrice)}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Action Buttons: Single Sticker Download, A4 Sheet PNG, A4 Sheet Print/PDF */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDesignedStickerPng(
                            selectedForBarcode,
                            business?.name || 'VYAPARRISE STORE',
                            designConfig
                          )
                        }
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" /> Sticker PNG
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadA4BarcodeSheetPng(
                            Array.from({ length: a4Copies }, () => selectedForBarcode),
                            business?.name || 'VYAPARRISE STORE',
                            designConfig
                          )
                        }
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition cursor-pointer shadow-xs"
                      >
                        <Grid className="w-3.5 h-3.5" /> A4 Sheet PNG
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadA4BarcodeSheetPdf(
                            Array.from({ length: a4Copies }, () => selectedForBarcode),
                            business?.name || 'VYAPARRISE STORE',
                            designConfig,
                            false
                          )
                        }
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold text-slate-800 dark:text-white bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 hover:bg-slate-100 rounded-xl transition cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> A4 Sheet File
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          downloadA4BarcodeSheetPdf(
                            Array.from({ length: a4Copies }, () => selectedForBarcode),
                            business?.name || 'VYAPARRISE STORE',
                            designConfig,
                            true
                          )
                        }
                        className="flex items-center justify-center gap-1.5 px-3 py-2 text-[11px] font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> Print A4 ({a4Copies})
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
