import React, { useState, useMemo } from 'react';
import {
  Barcode,
  Sparkles,
  Printer,
  History,
  Table2,
  Search,
  AlertTriangle,
  CheckCircle2,
  Plus,
  Download,
  RefreshCw,
  Ban,
  Eye,
  Edit3,
  Check,
  X,
  Layers,
  Boxes,
  FileSpreadsheet,
  Sliders,
  ShieldCheck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { BarcodeFormat, Product } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  detectBarcodeFormat,
  findDuplicateBarcodes,
  generateInternalBarcode,
  validateBarcodeValue,
  calculateGs1CheckDigit,
} from '../utils/barcodeEngine';
import { BarcodeSvg } from '../components/BarcodeSvg';
import { playBarcodeSuccessSound, playBarcodeErrorSound, playClickSound } from '../utils/motion';

type BarcodeTab = 'generate' | 'info' | 'print' | 'history';
type LabelTemplateSize = 'small' | 'standard' | 'large' | 'custom';
type PrintPaperMode = 'a4_sheet' | 'thermal_roll';

interface PrintQueueItem {
  productId: string;
  quantity: number;
  selected: boolean;
}

export const BarcodeManagementView: React.FC = () => {
  const {
    business,
    products,
    barcodeHistory,
    assignProductBarcode,
    bulkGenerateBarcodes,
    deactivateProductBarcode,
    recordBarcodeHistory,
    updateProduct,
  } = useShop();

  const [activeTab, setActiveTab] = useState<BarcodeTab>('generate');

  // --- TAB 1: GENERATE BARCODE STATE ---
  const [selectedProductId, setSelectedProductId] = useState<string>(() => {
    const withoutCode = products.find((p) => !p.barcode || !p.barcode.trim());
    return withoutCode?.id || products[0]?.id || '';
  });
  const [selectedFormat, setSelectedFormat] = useState<BarcodeFormat>('CODE128');
  const [manualCodeInput, setManualCodeInput] = useState<string>('');
  const [gs1PrefixInput, setGs1PrefixInput] = useState<string>('200');
  const [allowSafeRegenerate, setAllowSafeRegenerate] = useState<boolean>(false);
  const [genFeedback, setGenFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<string[]>([]);
  const [bulkFormat, setBulkFormat] = useState<BarcodeFormat>('CODE128');

  // --- TAB 2: BARCODE INFORMATION TABLE STATE ---
  const [infoSearchQuery, setInfoSearchQuery] = useState('');
  const [infoCategoryFilter, setInfoCategoryFilter] = useState('all');
  const [infoStatusFilter, setInfoStatusFilter] = useState<'all' | 'with_barcode' | 'without_barcode' | 'inactive'>('all');
  const [infoPage, setInfoPage] = useState(1);
  const PAGE_SIZE = 10;
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editBarcodeValue, setEditBarcodeValue] = useState('');
  const [editBarcodeFormat, setEditBarcodeFormat] = useState<BarcodeFormat>('CODE128');
  const [editSkuValue, setEditSkuValue] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  // --- TAB 3: PRINT BARCODE LABELS STATE ---
  const [labelTemplate, setLabelTemplate] = useState<LabelTemplateSize>('standard');
  const [paperMode, setPaperMode] = useState<PrintPaperMode>('a4_sheet');
  const [customWidthMm, setCustomWidthMm] = useState<number>(50);
  const [customHeightMm, setCustomHeightMm] = useState<number>(30);
  const [showBusinessName, setShowBusinessName] = useState(true);
  const [showProductName, setShowProductName] = useState(true);
  const [showBarcodeGraphic, setShowBarcodeGraphic] = useState(true);
  const [showHumanReadable, setShowHumanReadable] = useState(true);
  const [showMrp, setShowMrp] = useState(true);
  const [showSellingPrice, setShowSellingPrice] = useState(true);
  const [showSku, setShowSku] = useState(true);

  const [printQueue, setPrintQueue] = useState<PrintQueueItem[]>(() =>
    products
      .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
      .slice(0, 6)
      .map((p) => ({
        productId: p.id,
        quantity: 4,
        selected: true,
      }))
  );

  // --- COMPUTED SUMMARY METRICS ---
  const summaryStats = useMemo(() => {
    const totalProducts = products.length;
    const withActiveBarcode = products.filter(
      (p) => p.barcode && p.barcode.trim().length > 0 && p.barcodeStatus !== 'inactive'
    ).length;
    const withoutBarcode = products.filter(
      (p) => !p.barcode || !p.barcode.trim() || p.barcodeStatus === 'inactive'
    ).length;
    const duplicates = findDuplicateBarcodes(products);

    return {
      totalProducts,
      totalBarcodesGenerated: withActiveBarcode,
      productsWithoutBarcode: withoutBarcode,
      duplicateWarningsCount: duplicates.length,
      duplicates,
    };
  }, [products]);

  const categories = useMemo(() => {
    const set = new Set(products.map((p) => p.category));
    return ['all', ...Array.from(set)];
  }, [products]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) || null,
    [products, selectedProductId]
  );

  const productsWithoutBarcodesList = useMemo(
    () =>
      products.filter(
        (p) => !p.barcode || !p.barcode.trim() || p.barcodeStatus === 'inactive'
      ),
    [products]
  );

  // Handle Auto-Generate Preview Value for Single Product
  const handlePreviewAutoCode = () => {
    if (!selectedProduct) return;
    playClickSound();
    const generated = generateInternalBarcode(
      selectedProduct.id,
      products,
      selectedFormat,
      gs1PrefixInput
    );
    setManualCodeInput(generated.barcodeValue);
    setGenFeedback(null);
  };

  // Save / Assign Single Product Barcode
  const handleSaveSingleBarcode = () => {
    if (!selectedProduct) return;
    const codeToAssign =
      manualCodeInput.trim() ||
      generateInternalBarcode(selectedProduct.id, products, selectedFormat, gs1PrefixInput)
        .barcodeValue;

    const result = assignProductBarcode(
      selectedProduct.id,
      codeToAssign,
      selectedFormat,
      true,
      allowSafeRegenerate,
      `Generated via Barcode Management (${selectedFormat})`
    );

    if (result.success && result.product) {
      playBarcodeSuccessSound();
      setManualCodeInput(result.product.barcode);
      setGenFeedback({
        type: 'success',
        message: `✓ Barcode "${result.product.barcode}" (${selectedFormat}) linked to "${result.product.name}".`,
      });
      // Also ensure it is in the print queue
      setPrintQueue((prev) => {
        if (prev.some((i) => i.productId === result.product!.id)) return prev;
        return [{ productId: result.product!.id, quantity: 4, selected: true }, ...prev];
      });
    } else {
      playBarcodeErrorSound();
      setGenFeedback({
        type: 'error',
        message: result.error || 'Failed to assign barcode.',
      });
    }
  };

  // Bulk Generate Handler
  const handleBulkGenerate = () => {
    const targetIds =
      bulkSelectedIds.length > 0
        ? bulkSelectedIds
        : productsWithoutBarcodesList.map((p) => p.id);

    if (targetIds.length === 0) {
      setGenFeedback({
        type: 'error',
        message: 'All products already have active barcodes. Select specific products or use safe regeneration.',
      });
      return;
    }

    const res = bulkGenerateBarcodes(targetIds, bulkFormat);
    playBarcodeSuccessSound();
    setGenFeedback({
      type: 'success',
      message: `✓ Bulk Generated ${res.generatedCount} unique ${bulkFormat} barcodes (${res.skippedCount} existing manufacturer barcodes protected).`,
    });
    setBulkSelectedIds([]);
  };

  // Filtered Products for Barcode Information Table
  const filteredInfoProducts = useMemo(() => {
    return products.filter((p) => {
      const q = infoSearchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q);

      const matchesCat = infoCategoryFilter === 'all' || p.category === infoCategoryFilter;

      const hasCode = !!(p.barcode && p.barcode.trim());
      const isInactive = p.barcodeStatus === 'inactive';
      const matchesStatus =
        infoStatusFilter === 'all'
          ? true
          : infoStatusFilter === 'with_barcode'
          ? hasCode && !isInactive
          : infoStatusFilter === 'without_barcode'
          ? !hasCode
          : isInactive;

      return matchesSearch && matchesCat && matchesStatus;
    });
  }, [products, infoSearchQuery, infoCategoryFilter, infoStatusFilter]);

  const totalInfoPages = Math.max(1, Math.ceil(filteredInfoProducts.length / PAGE_SIZE));
  const paginatedInfoProducts = useMemo(() => {
    const start = (infoPage - 1) * PAGE_SIZE;
    return filteredInfoProducts.slice(start, start + PAGE_SIZE);
  }, [filteredInfoProducts, infoPage]);

  // Export Barcode Information Table to CSV / Excel
  const handleExportCsv = () => {
    playClickSound();
    const headers = [
      'Product ID',
      'Product Name',
      'Barcode Number',
      'Barcode Format',
      'SKU',
      'Category',
      'MRP',
      'Selling Price',
      'Stock',
      'Unit',
      'GST Rate (%)',
      'HSN Code',
      'Created Date',
      'Barcode Status',
    ];

    const rows = filteredInfoProducts.map((p) => [
      p.id,
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.barcode || ''}"`,
      p.barcode ? p.barcodeFormat || detectBarcodeFormat(p.barcode) : 'NONE',
      p.sku,
      `"${p.category}"`,
      p.mrp,
      p.sellingPrice,
      p.stock,
      p.unit,
      p.gstRate,
      p.hsnCode,
      p.barcodeCreatedAt || p.createdAt,
      p.barcode ? p.barcodeStatus || 'active' : 'missing',
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `VYAPARRISE_Barcode_Registry_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Queue Helpers
  const handleAddProductToPrintQueue = (prodId: string) => {
    setPrintQueue((prev) => {
      const exists = prev.find((i) => i.productId === prodId);
      if (exists) {
        return prev.map((i) =>
          i.productId === prodId ? { ...i, selected: true, quantity: i.quantity + 2 } : i
        );
      }
      return [{ productId: prodId, quantity: 4, selected: true }, ...prev];
    });
  };

  const handleTriggerPrintLabels = (onlySelected: boolean) => {
    const itemsToPrint = printQueue.filter((item) => (onlySelected ? item.selected : true));
    if (itemsToPrint.length === 0) return;

    itemsToPrint.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod && prod.barcode) {
        recordBarcodeHistory({
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          barcodeValue: prod.barcode,
          barcodeFormat: prod.barcodeFormat || detectBarcodeFormat(prod.barcode),
          action: 'printed',
          notes: `Printed ${item.quantity} labels (${labelTemplate.toUpperCase()} / ${paperMode === 'a4_sheet' ? 'A4 Sheet' : 'Thermal Roll'})`,
        });
      }
    });

    window.print();
  };

  // Expanded Label List for Live Preview & Print Sheet
  const expandedLabelsToRender = useMemo(() => {
    const list: Array<{ key: string; product: Product }> = [];
    printQueue
      .filter((item) => item.selected)
      .forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        if (!prod || !prod.barcode) return;
        const count = Math.min(100, Math.max(1, item.quantity));
        for (let i = 0; i < count; i++) {
          list.push({ key: `${prod.id}_${i}`, product: prod });
        }
      });
    return list;
  }, [printQueue, products]);

  // Label Dimensions Styling
  const getLabelDimensionsStyle = (): React.CSSProperties => {
    if (labelTemplate === 'small') {
      return { width: '144px', minHeight: '96px' }; // ~38x25mm
    }
    if (labelTemplate === 'standard') {
      return { width: '190px', minHeight: '104px' }; // ~50x25mm
    }
    if (labelTemplate === 'large') {
      return { width: '260px', minHeight: '165px' }; // ~75x50mm
    }
    return {
      width: `${Math.max(120, Math.min(420, Math.round(customWidthMm * 3.78)))}px`,
      minHeight: `${Math.max(80, Math.min(320, Math.round(customHeightMm * 3.78)))}px`,
    };
  };

  return (
    <div className="vy-view-container space-y-5">
      {/* ===================================================================== */}
      {/* TOP HEADER & MODULE TITLE (Non-Print)                                 */}
      {/* ===================================================================== */}
      <div className="print:hidden flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-[#1E272E] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center">
              <Barcode className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                GENERATE BARCODE & BARCODE INFO
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Standards-compliant Code 128 & GS1 EAN-13 Generator, Product Barcode Registry & Thermal/A4 Label Studio
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Export CSV / Excel</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('print')}
            className="px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Labels ({expandedLabelsToRender.length})</span>
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PART 3 — TOP SUMMARY KPI CARDS (Non-Print)                            */}
      {/* ===================================================================== */}
      <div className="print:hidden grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Products
            </span>
            <span className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1 block">
              {summaryStats.totalProducts}
            </span>
            <span className="text-[11px] text-slate-500">In master inventory</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Barcodes Generated
            </span>
            <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1 block">
              {summaryStats.totalBarcodesGenerated}
            </span>
            <span className="text-[11px] text-slate-500">Active & POS scannable</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Products Without Barcode
            </span>
            <span className="text-2xl font-black text-amber-600 dark:text-amber-400 font-mono mt-1 block">
              {summaryStats.productsWithoutBarcode}
            </span>
            <span className="text-[11px] text-slate-500">Ready for generation</span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white dark:bg-[#1E272E] p-4 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Duplicate Barcode Warnings
            </span>
            <span
              className={`text-2xl font-black font-mono mt-1 block ${
                summaryStats.duplicateWarningsCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {summaryStats.duplicateWarningsCount}
            </span>
            <span className="text-[11px] text-slate-500">
              {summaryStats.duplicateWarningsCount === 0
                ? 'Zero conflicts detected'
                : 'Needs resolution'}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* 4 MODULE TABS NAVIGATION (Non-Print)                                  */}
      {/* ===================================================================== */}
      <div className="print:hidden bg-white dark:bg-[#1E272E] p-1.5 rounded-2xl border border-slate-200 dark:border-[#2A3642] flex flex-wrap gap-1.5 shadow-2xs">
        {[
          { id: 'generate', label: '1. Generate Barcode', icon: Sparkles },
          { id: 'info', label: '2. Barcode Information', icon: Table2 },
          { id: 'print', label: '3. Print Barcode Labels', icon: Printer },
          { id: 'history', label: '4. Barcode History', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isCurrent = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                playClickSound();
                setActiveTab(tab.id as BarcodeTab);
              }}
              className={`flex-1 min-w-[160px] py-2.5 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                isCurrent
                  ? 'bg-[#0984E3] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: GENERATE BARCODE (SINGLE & BULK)                               */}
      {/* ===================================================================== */}
      {activeTab === 'generate' && (
        <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 Cols: Single Product Barcode Generator */}
          <div className="lg:col-span-7 bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4">
            <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-[#0984E3]" />
                  <span>Single Product Barcode Generator</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Assign an internal Code 128 identifier or validated GS1 EAN-13 barcode to any inventory item.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] dark:text-[#00CEC9] text-[10px] font-bold">
                Policy: VY26XXXXXX (Code 128)
              </span>
            </div>

            {genFeedback && (
              <div
                className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-between ${
                  genFeedback.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
                }`}
              >
                <span>{genFeedback.message}</span>
                <button
                  type="button"
                  onClick={() => setGenFeedback(null)}
                  className="text-xs underline ml-2"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              {/* Select Product */}
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Select Product *
                </label>
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedProductId(nextId);
                    const found = products.find((p) => p.id === nextId);
                    setManualCodeInput(found?.barcode || '');
                    setAllowSafeRegenerate(false);
                    setGenFeedback(null);
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (SKU: {p.sku}) —{' '}
                      {p.barcode ? `Barcode: ${p.barcode}` : '⚠️ NO BARCODE'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Barcode Format Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Barcode Format *
                </label>
                <select
                  value={selectedFormat}
                  onChange={(e) => {
                    setSelectedFormat(e.target.value as BarcodeFormat);
                    setGenFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                >
                  <option value="CODE128">Code 128 (Recommended Internal Identifier)</option>
                  <option value="EAN13">EAN-13 (GS1 Prefix + Modulo-10 Check Digit)</option>
                  <option value="EAN8">EAN-8 (8-Digit Small Package)</option>
                  <option value="UPCA">UPC-A (12-Digit Retail)</option>
                  <option value="CODE39">Code 39 (Alphanumeric Industrial)</option>
                </select>
              </div>

              {/* GS1 Prefix Input when EAN-13 is selected */}
              {selectedFormat === 'EAN13' ? (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned GS1 / Store Prefix (200–299 for In-Store)
                  </label>
                  <input
                    type="text"
                    maxLength={9}
                    value={gs1PrefixInput}
                    onChange={(e) => setGs1PrefixInput(e.target.value.replace(/\D/g, ''))}
                    placeholder="200 (GS1 Restricted In-Store)"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 font-mono text-slate-900 dark:text-white"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Uses GS1 in-store prefix 200 by default or your assigned GS1 Company Prefix.
                  </span>
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Linked SKU & GST Rate
                  </label>
                  <div className="px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-mono text-slate-700 dark:text-slate-300">
                    SKU: {selectedProduct?.sku || '-'} • GST: {selectedProduct?.gstRate ?? 0}% • MRP:{' '}
                    {formatCurrency(selectedProduct?.mrp || 0)}
                  </div>
                </div>
              )}

              {/* Barcode Value Input + Auto Generate */}
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Barcode Number (Enter Manually or Click Auto-Generate)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={manualCodeInput}
                    onChange={(e) => setManualCodeInput(e.target.value)}
                    placeholder={
                      selectedFormat === 'EAN13'
                        ? 'Enter 12 digits (auto check-digit) or 13-digit EAN-13'
                        : 'e.g. VY26000105'
                    }
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 font-mono font-bold text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={handlePreviewAutoCode}
                    className="px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-slate-200 font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
                  >
                    <RefreshCw className="w-4 h-4 text-[#0984E3]" />
                    <span>Auto-Generate Unique</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Manufacturer Barcode Overwrite Protection Notice */}
            {selectedProduct &&
              selectedProduct.barcode &&
              selectedProduct.barcodeStatus !== 'inactive' &&
              !selectedProduct.isInternalBarcode && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-start justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <p className="font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>Existing Manufacturer Barcode Protected ({selectedProduct.barcode})</span>
                    </p>
                    <p className="text-[11px] text-amber-800 dark:text-amber-400">
                      To prevent accidental overwrite of official manufacturer EAN/UPC codes, replacement is locked by default.
                    </p>
                  </div>
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-amber-900 dark:text-amber-200 shrink-0 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allowSafeRegenerate}
                      onChange={(e) => setAllowSafeRegenerate(e.target.checked)}
                      className="rounded border-amber-400"
                    />
                    <span>Allow Override</span>
                  </label>
                </div>
              )}

            {/* Live Vector Barcode Graphic Preview */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-2">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Live Scannable Barcode Preview ({selectedFormat})
              </span>
              <BarcodeSvg
                value={manualCodeInput.trim() || selectedProduct?.barcode || 'VY26000101'}
                format={selectedFormat}
                height={54}
                moduleWidth={1.8}
              />
              {selectedProduct && (
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {selectedProduct.name} • MRP: {formatCurrency(selectedProduct.mrp)} • Sale:{' '}
                  {formatCurrency(selectedProduct.sellingPrice)}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={handleSaveSingleBarcode}
                className="px-6 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Save & Link Barcode to Product</span>
              </button>
            </div>
          </div>

          {/* Right 5 Cols: Bulk Barcode Generator */}
          <div className="lg:col-span-5 bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#00CEC9]" />
                  <span>Bulk Barcode Generator</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Generate unique barcodes for multiple products without barcodes in a single click. Existing manufacturer barcodes are never overwritten.
                </p>
              </div>

              <div className="space-y-2 text-xs">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Bulk Generation Format
                </label>
                <select
                  value={bulkFormat}
                  onChange={(e) => setBulkFormat(e.target.value as BarcodeFormat)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                >
                  <option value="CODE128">Code 128 Internal Store Policy (VY26XXXXXX)</option>
                  <option value="EAN13">EAN-13 In-Store Restricted Prefix (200XXXXXXXXX)</option>
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Products Missing Barcodes ({productsWithoutBarcodesList.length})
                  </span>
                  {productsWithoutBarcodesList.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        if (bulkSelectedIds.length === productsWithoutBarcodesList.length) {
                          setBulkSelectedIds([]);
                        } else {
                          setBulkSelectedIds(productsWithoutBarcodesList.map((p) => p.id));
                        }
                      }}
                      className="text-[11px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                    >
                      {bulkSelectedIds.length === productsWithoutBarcodesList.length
                        ? 'Deselect All'
                        : 'Select All'}
                    </button>
                  )}
                </div>

                {productsWithoutBarcodesList.length === 0 ? (
                  <div className="p-6 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 text-center space-y-1.5">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                    <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      100% Barcode Coverage Achieved!
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Every product in your inventory has an active scannable barcode.
                    </p>
                  </div>
                ) : (
                  <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                    {productsWithoutBarcodesList.map((p) => {
                      const checked = bulkSelectedIds.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex items-center justify-between p-2.5 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setBulkSelectedIds((prev) => [...prev, p.id]);
                                } else {
                                  setBulkSelectedIds((prev) => prev.filter((id) => id !== p.id));
                                }
                              }}
                              className="rounded border-slate-300"
                            />
                            <div className="truncate">
                              <p className="font-bold text-slate-800 dark:text-slate-200 truncate">
                                {p.name}
                              </p>
                              <p className="text-[10px] text-slate-500 font-mono">
                                SKU: {p.sku} • {formatCurrency(p.sellingPrice)}
                              </p>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-amber-500/10 text-amber-600">
                            Missing
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleBulkGenerate}
              disabled={productsWithoutBarcodesList.length === 0}
              className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:opacity-95 disabled:opacity-40 text-white font-black text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>
                Generate Barcodes for{' '}
                {bulkSelectedIds.length > 0
                  ? `${bulkSelectedIds.length} Selected`
                  : `All ${productsWithoutBarcodesList.length} Missing`}{' '}
                Products
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: BARCODE INFORMATION TABLE (PART 6)                             */}
      {/* ===================================================================== */}
      {activeTab === 'info' && (
        <div className="print:hidden bg-white dark:bg-[#1E272E] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4">
          {/* Filters Toolbar */}
          <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={infoSearchQuery}
                onChange={(e) => {
                  setInfoSearchQuery(e.target.value);
                  setInfoPage(1);
                }}
                placeholder="Search by Product Name, Barcode Number, SKU, or Product ID..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={infoCategoryFilter}
                onChange={(e) => {
                  setInfoCategoryFilter(e.target.value);
                  setInfoPage(1);
                }}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
              >
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === 'all' ? 'All Categories' : cat}
                  </option>
                ))}
              </select>

              <select
                value={infoStatusFilter}
                onChange={(e) => {
                  setInfoStatusFilter(e.target.value as any);
                  setInfoPage(1);
                }}
                className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold"
              >
                <option value="all">All Statuses</option>
                <option value="with_barcode">Active Barcode</option>
                <option value="without_barcode">Missing Barcode</option>
                <option value="inactive">Deactivated Barcode</option>
              </select>

              <button
                type="button"
                onClick={handleExportCsv}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Searchable Barcode Information Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 px-3">Product Name & ID</th>
                  <th className="py-3 px-3">Barcode Number</th>
                  <th className="py-3 px-3">Format</th>
                  <th className="py-3 px-3">SKU & Category</th>
                  <th className="py-3 px-3 text-right">MRP</th>
                  <th className="py-3 px-3 text-right">Selling Price</th>
                  <th className="py-3 px-3 text-right">Stock</th>
                  <th className="py-3 px-3 text-right">GST</th>
                  <th className="py-3 px-3">Created Date</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {paginatedInfoProducts.map((p) => {
                  const hasCode = !!(p.barcode && p.barcode.trim());
                  const fmt = hasCode ? p.barcodeFormat || detectBarcodeFormat(p.barcode) : '-';
                  const status = !hasCode
                    ? 'missing'
                    : p.barcodeStatus === 'inactive'
                    ? 'inactive'
                    : 'active';

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition"
                    >
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-slate-900 dark:text-white">{p.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">ID: {p.id}</p>
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                        {hasCode ? (
                          <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                            {p.barcode}
                          </span>
                        ) : (
                          <span className="text-amber-600 text-[11px] italic">Not Assigned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] dark:text-[#00CEC9] font-mono text-[10px] font-bold">
                          {fmt}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {p.sku}
                        </p>
                        <p className="text-[10px] text-slate-500">{p.category}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                        {formatCurrency(p.mrp)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(p.sellingPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {p.stock} {p.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{p.gstRate}%</td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-500">
                        {formatDate(p.barcodeCreatedAt || p.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        {status === 'active' && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                            Active
                          </span>
                        )}
                        {status === 'missing' && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600 text-[10px] font-bold">
                            No Barcode
                          </span>
                        )}
                        {status === 'inactive' && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-500 text-[10px] font-bold">
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {/* View Barcode Modal */}
                          <button
                            type="button"
                            onClick={() => setViewingProduct(p)}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            title="View Barcode Graphic"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {/* Edit Barcode / SKU */}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setEditBarcodeValue(p.barcode || '');
                              setEditBarcodeFormat(
                                p.barcode ? p.barcodeFormat || detectBarcodeFormat(p.barcode) : 'CODE128'
                              );
                              setEditSkuValue(p.sku);
                              setEditError(null);
                            }}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 cursor-pointer"
                            title="Edit Barcode / SKU"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>

                          {/* Generate or Safe Regenerate */}
                          {(!hasCode || p.isInternalBarcode || p.barcodeStatus === 'inactive') && (
                            <button
                              type="button"
                              onClick={() => {
                                const gen = generateInternalBarcode(p.id, products, 'CODE128');
                                assignProductBarcode(
                                  p.id,
                                  gen.barcodeValue,
                                  gen.format,
                                  true,
                                  true,
                                  hasCode ? 'Safe regeneration of internal barcode' : 'Generated barcode'
                                );
                                playBarcodeSuccessSound();
                              }}
                              className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] text-[10px] font-bold hover:bg-blue-100 cursor-pointer"
                              title={hasCode ? 'Regenerate Internal Barcode' : 'Generate Barcode'}
                            >
                              {hasCode ? 'Regenerate' : 'Generate'}
                            </button>
                          )}

                          {/* Print Label */}
                          {hasCode && (
                            <button
                              type="button"
                              onClick={() => {
                                handleAddProductToPrintQueue(p.id);
                                setActiveTab('print');
                              }}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 cursor-pointer"
                              title="Print Barcode Labels"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Deactivate */}
                          {hasCode && p.barcodeStatus !== 'inactive' && (
                            <button
                              type="button"
                              onClick={() => deactivateProductBarcode(p.id, 'Deactivated from Barcode Info table')}
                              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-500 cursor-pointer"
                              title="Deactivate Barcode"
                            >
                              <Ban className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="flex items-center justify-between text-xs text-slate-500 pt-2">
            <span>
              Showing {paginatedInfoProducts.length} of {filteredInfoProducts.length} products
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={infoPage <= 1}
                onClick={() => setInfoPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-bold cursor-pointer"
              >
                Prev
              </button>
              <span className="px-2 font-bold">
                Page {infoPage} / {totalInfoPages}
              </span>
              <button
                type="button"
                disabled={infoPage >= totalInfoPages}
                onClick={() => setInfoPage((p) => Math.min(totalInfoPages, p + 1))}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-bold cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: BARCODE LABEL DESIGN & PRINTING (PART 5)                       */}
      {/* ===================================================================== */}
      {activeTab === 'print' && (
        <div className="space-y-5">
          {/* Controls Panel (Hidden when printing) */}
          <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 5 Cols: Template & Field Configuration */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4 text-xs">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between">
                <span className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0984E3]" />
                  <span>Label Template & Fields</span>
                </span>
              </div>

              {/* Template Size Selector */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Select Label Size Template
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'small', label: 'Small Label', sub: '38 × 25 mm (65/A4)' },
                    { id: 'standard', label: 'Standard Label', sub: '50 × 25 mm (40/A4)' },
                    { id: 'large', label: 'Large Retail Tag', sub: '75 × 50 mm (24/A4)' },
                    { id: 'custom', label: 'Custom Dimensions', sub: `${customWidthMm} × ${customHeightMm} mm` },
                  ].map((tItem) => (
                    <button
                      key={tItem.id}
                      type="button"
                      onClick={() => setLabelTemplate(tItem.id as LabelTemplateSize)}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        labelTemplate === tItem.id
                          ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-[#0984E3]'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-bold text-slate-900 dark:text-white">{tItem.label}</p>
                      <p className="text-[10px] text-slate-500">{tItem.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {labelTemplate === 'custom' && (
                <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800">
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Width (mm)
                    </label>
                    <input
                      type="number"
                      min={25}
                      max={110}
                      value={customWidthMm}
                      onChange={(e) => setCustomWidthMm(Number(e.target.value) || 50)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-600 dark:text-slate-400 mb-1">
                      Height (mm)
                    </label>
                    <input
                      type="number"
                      min={18}
                      max={90}
                      value={customHeightMm}
                      onChange={(e) => setCustomHeightMm(Number(e.target.value) || 30)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Sheet / Printer Layout Mode */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Printer Output Layout
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaperMode('a4_sheet')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                      paperMode === 'a4_sheet'
                        ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40 font-bold'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <p className="text-slate-900 dark:text-white">A4 Sticker Sheet</p>
                    <p className="text-[10px] text-slate-500">Multi-column grid sheet</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaperMode('thermal_roll')}
                    className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                      paperMode === 'thermal_roll'
                        ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40 font-bold'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <p className="text-slate-900 dark:text-white">Thermal Barcode Roll</p>
                    <p className="text-[10px] text-slate-500">TSC / Zebra / POS label roll</p>
                  </button>
                </div>
              </div>

              {/* Configurable Label Fields */}
              <div className="space-y-2 pt-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  Configurable Label Fields
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { label: 'Business Name', state: showBusinessName, setter: setShowBusinessName },
                    { label: 'Product Name', state: showProductName, setter: setShowProductName },
                    { label: 'Barcode Graphic', state: showBarcodeGraphic, setter: setShowBarcodeGraphic },
                    { label: 'Barcode Number', state: showHumanReadable, setter: setShowHumanReadable },
                    { label: 'MRP', state: showMrp, setter: setShowMrp },
                    { label: 'Selling Price', state: showSellingPrice, setter: setShowSellingPrice },
                    { label: 'SKU Code', state: showSku, setter: setShowSku },
                  ].map((field) => (
                    <label
                      key={field.label}
                      className="flex items-center gap-2 p-2 rounded-lg bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={field.state}
                        onChange={(e) => field.setter(e.target.checked)}
                        className="rounded border-slate-300"
                      />
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {field.label}
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* Right 7 Cols: Label Print Queue & Quantities */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col justify-between space-y-4 text-xs">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">
                      Product Label Queue & Quantities
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Select products and set how many barcode stickers to print for each item.
                    </p>
                  </div>

                  {/* Quick Add Product to Print Queue */}
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddProductToPrintQueue(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <option value="">+ Add Product to Print Queue...</option>
                    {products
                      .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.barcode})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {printQueue.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    if (!prod) return null;
                    return (
                      <div
                        key={item.productId}
                        className="p-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <label className="flex items-center gap-2.5 min-w-0 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.selected}
                            onChange={(e) =>
                              setPrintQueue((prev) =>
                                prev.map((q) =>
                                  q.productId === item.productId
                                    ? { ...q, selected: e.target.checked }
                                    : q
                                )
                              )
                            }
                            className="rounded border-slate-300"
                          />
                          <div className="truncate">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {prod.name}
                            </p>
                            <p className="text-[10px] font-mono text-slate-500">
                              Barcode: {prod.barcode} • SKU: {prod.sku} • Sale:{' '}
                              {formatCurrency(prod.sellingPrice)}
                            </p>
                          </div>
                        </label>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-slate-500">Copies:</span>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            value={item.quantity}
                            onChange={(e) =>
                              setPrintQueue((prev) =>
                                prev.map((q) =>
                                  q.productId === item.productId
                                    ? { ...q, quantity: Math.max(1, Number(e.target.value) || 1) }
                                    : q
                                )
                              )
                            }
                            className="w-16 px-2 py-1 text-center font-mono font-bold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPrintQueue((prev) =>
                                prev.filter((q) => q.productId !== item.productId)
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  Total Stickers Ready: <span className="text-[#0984E3] font-mono">{expandedLabelsToRender.length}</span>
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleTriggerPrintLabels(true)}
                    disabled={expandedLabelsToRender.length === 0}
                    className="px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print Selected Labels ({expandedLabelsToRender.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTriggerPrintLabels(false)}
                    disabled={printQueue.length === 0}
                    className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print All in Queue</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* LIVE PRINT SHEET PREVIEW & PRINTABLE CANVAS */}
          <div className="bg-white text-black p-6 rounded-2xl border border-slate-200 shadow-xs print:border-0 print:p-0 print:shadow-none">
            <div className="print:hidden flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Live Label Sheet Preview ({paperMode === 'a4_sheet' ? 'A4 Sticker Grid' : 'Thermal Roll Layout'})
                </h3>
                <p className="text-xs text-slate-500">
                  High-contrast vector bars with proper quiet zones for optical & laser POS scanners.
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-slate-600">
                {expandedLabelsToRender.length} Labels
              </span>
            </div>

            <div
              className={`flex flex-wrap gap-3 ${
                paperMode === 'thermal_roll' ? 'flex-col items-center' : 'justify-start'
              }`}
            >
              {expandedLabelsToRender.map(({ key, product }) => (
                <div
                  key={key}
                  style={getLabelDimensionsStyle()}
                  className="border border-dashed border-slate-300 print:border-slate-400 rounded-lg p-2 bg-white text-black flex flex-col items-center justify-between text-center break-inside-avoid"
                >
                  {showBusinessName && (
                    <p className="text-[9px] font-black uppercase tracking-wider text-slate-700 truncate w-full">
                      {business.name}
                    </p>
                  )}

                  {showProductName && (
                    <p className="text-[11px] font-extrabold text-black leading-tight line-clamp-1 w-full">
                      {product.name}
                    </p>
                  )}

                  {showBarcodeGraphic && (
                    <div className="my-0.5">
                      <BarcodeSvg
                        value={product.barcode}
                        format={product.barcodeFormat || detectBarcodeFormat(product.barcode)}
                        height={labelTemplate === 'small' ? 28 : labelTemplate === 'large' ? 46 : 36}
                        moduleWidth={labelTemplate === 'small' ? 1.2 : 1.45}
                        showText={showHumanReadable}
                        quietZoneModules={8}
                      />
                    </div>
                  )}

                  {!showBarcodeGraphic && showHumanReadable && (
                    <p className="font-mono text-xs font-bold tracking-widest my-1">
                      {product.barcode}
                    </p>
                  )}

                  <div className="w-full flex items-center justify-around text-[10px] font-bold border-t border-slate-200 pt-1 mt-0.5">
                    {showMrp && (
                      <span className="text-slate-600 line-through">
                        MRP: ₹{product.mrp}
                      </span>
                    )}
                    {showSellingPrice && (
                      <span className="font-black text-black text-[11px]">
                        ₹{product.sellingPrice}
                      </span>
                    )}
                  </div>

                  {showSku && (
                    <p className="text-[8.5px] font-mono text-slate-500 leading-none mt-0.5">
                      SKU: {product.sku}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: BARCODE HISTORY & AUDIT TRAIL                                  */}
      {/* ===================================================================== */}
      {activeTab === 'history' && (
        <div className="print:hidden bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#0984E3]" />
                <span>Barcode Generation & Print Audit Log ({barcodeHistory.length})</span>
              </h2>
              <p className="text-xs text-slate-500">
                Complete chronological record of generated, manually assigned, regenerated, deactivated, and printed barcodes synced with Firebase.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">Product Name & SKU</th>
                  <th className="py-2.5 px-3">Barcode Value</th>
                  <th className="py-2.5 px-3">Format</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Created By</th>
                  <th className="py-2.5 px-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {barcodeHistory.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500">
                      {new Date(h.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900 dark:text-white">{h.productName}</p>
                      <p className="text-[10px] font-mono text-slate-400">SKU: {h.sku}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white">
                      {h.barcodeValue}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[10px] font-bold text-[#0984E3]">
                      {h.barcodeFormat}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          h.action === 'generated' || h.action === 'assigned'
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : h.action === 'printed'
                            ? 'bg-blue-500/10 text-[#0984E3]'
                            : h.action === 'deactivated'
                            ? 'bg-rose-500/10 text-rose-500'
                            : 'bg-amber-500/10 text-amber-600'
                        }`}
                      >
                        {h.action}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                      {h.createdBy}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">{h.notes || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: VIEW BARCODE GRAPHIC                                           */}
      {/* ===================================================================== */}
      {viewingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  {viewingProduct.name}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  SKU: {viewingProduct.sku} • ID: {viewingProduct.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 rounded-2xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center space-y-2">
              <BarcodeSvg
                value={viewingProduct.barcode}
                format={
                  viewingProduct.barcodeFormat || detectBarcodeFormat(viewingProduct.barcode)
                }
                height={64}
                moduleWidth={2}
              />
              <span className="text-[11px] text-slate-500">
                MRP: {formatCurrency(viewingProduct.mrp)} • Selling Price:{' '}
                {formatCurrency(viewingProduct.sellingPrice)} • GST: {viewingProduct.gstRate}%
              </span>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  handleAddProductToPrintQueue(viewingProduct.id);
                  setViewingProduct(null);
                  setActiveTab('print');
                }}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>Print Label</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingProduct(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDIT BARCODE / SKU                                             */}
      {/* ===================================================================== */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E272E] border border-slate-200 dark:border-[#2A3642] rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-black text-slate-900 dark:text-white">
                Edit Barcode & SKU — {editingProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editError && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-600 font-bold">
                {editError}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  SKU Code
                </label>
                <input
                  type="text"
                  value={editSkuValue}
                  onChange={(e) => setEditSkuValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Barcode Format
                </label>
                <select
                  value={editBarcodeFormat}
                  onChange={(e) => setEditBarcodeFormat(e.target.value as BarcodeFormat)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 font-semibold"
                >
                  <option value="CODE128">Code 128</option>
                  <option value="EAN13">EAN-13</option>
                  <option value="EAN8">EAN-8</option>
                  <option value="UPCA">UPC-A</option>
                  <option value="CODE39">Code 39</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Barcode Value
                </label>
                <input
                  type="text"
                  value={editBarcodeValue}
                  onChange={(e) => setEditBarcodeValue(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-300 dark:border-slate-700 font-mono font-bold"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = assignProductBarcode(
                    editingProduct.id,
                    editBarcodeValue,
                    editBarcodeFormat,
                    editingProduct.isInternalBarcode ?? false,
                    true,
                    'Updated via Barcode Information Edit Modal'
                  );
                  if (!res.success) {
                    setEditError(res.error || 'Invalid barcode');
                    return;
                  }
                  if (editSkuValue.trim() && editSkuValue.trim() !== editingProduct.sku) {
                    updateProduct(editingProduct.id, { sku: editSkuValue.trim() });
                  }
                  playBarcodeSuccessSound();
                  setEditingProduct(null);
                }}
                className="px-4 py-2 rounded-xl bg-[#0984E3] text-white font-bold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
