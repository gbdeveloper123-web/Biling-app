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
import { playBarcodeSuccessSound, playBarcodeErrorSound, playClickSound, celebrateTaskCompletion } from '../utils/motion';
import {
  downloadBarcodeSvg,
  downloadBarcodePng,
  downloadAllBarcodesZip,
  downloadBarcodeListCsv,
  downloadDesignedStickerPng,
  downloadA4BarcodeSheetPng,
  downloadA4BarcodeSheetPdf,
  BarcodeVisualTheme,
  BarcodeBorderStyle,
  A4SheetPreset,
  BarcodeLabelDesignConfig,
} from '../utils/barcodeDownloadHelper';

type BarcodeTab = 'generate' | 'download' | 'info' | 'print' | 'history';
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
  const [isZippingBarcodes, setIsZippingBarcodes] = useState(false);
  const [zipProgressPercent, setZipProgressPercent] = useState(0);
  const [downloadSearchQuery, setDownloadSearchQuery] = useState('');
  const [downloadFormatFilter, setDownloadFormatFilter] = useState<'all' | BarcodeFormat>('all');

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

  // --- TAB 5: BARCODE HISTORY FILTERS STATE ---
  const [historyProductSearch, setHistoryProductSearch] = useState('');
  const [historyUserFilter, setHistoryUserFilter] = useState('all');
  const [historyActionFilter, setHistoryActionFilter] = useState('all');
  const [historyDateFilter, setHistoryDateFilter] = useState('');

  // --- TAB 3: PRINT BARCODE LABELS & A4 DESIGN STUDIO STATE ---
  const [labelTemplate, setLabelTemplate] = useState<LabelTemplateSize>('standard');
  const [paperMode, setPaperMode] = useState<PrintPaperMode>('a4_sheet');
  const [customWidthMm, setCustomWidthMm] = useState<number>(50);
  const [customHeightMm, setCustomHeightMm] = useState<number>(30);
  const [visualTheme, setVisualTheme] = useState<BarcodeVisualTheme>('classic');
  const [accentColor, setAccentColor] = useState<string>('#0984E3');
  const [borderStyle, setBorderStyle] = useState<BarcodeBorderStyle>('dashed');
  const [a4Preset, setA4Preset] = useState<A4SheetPreset>('40_per_a4');
  const [barHeightPx, setBarHeightPx] = useState<number>(36);
  const [customFooterText, setCustomFooterText] = useState<string>('');
  const [customNamePrefix, setCustomNamePrefix] = useState<string>('');
  const [customSkuPrefix, setCustomSkuPrefix] = useState<string>('SKU:');
  const [customPriceLabel, setCustomPriceLabel] = useState<string>('Price:');
  const [customExtraField, setCustomExtraField] = useState<string>('');
  const [showBusinessName, setShowBusinessName] = useState(true);
  const [showProductName, setShowProductName] = useState(true);
  const [showBarcodeGraphic, setShowBarcodeGraphic] = useState(true);
  const [showHumanReadable, setShowHumanReadable] = useState(true);
  const [showMrp, setShowMrp] = useState(true);
  const [showSellingPrice, setShowSellingPrice] = useState(true);
  const [showDiscountBadge, setShowDiscountBadge] = useState(true);
  const [showSku, setShowSku] = useState(true);
  const [isDownloadingA4Sheet, setIsDownloadingA4Sheet] = useState(false);

  const currentDesignConfig: BarcodeLabelDesignConfig = useMemo(
    () => ({
      theme: visualTheme,
      accentColor,
      borderStyle,
      a4Preset,
      barHeight: barHeightPx,
      customFooterText,
      customNamePrefix,
      customSkuPrefix,
      customPriceLabel,
      customExtraField,
      showBusinessName,
      showProductName,
      showBarcodeGraphic,
      showHumanReadable,
      showMrp,
      showSellingPrice,
      showDiscountBadge,
      showSku,
    }),
    [
      visualTheme,
      accentColor,
      borderStyle,
      a4Preset,
      barHeightPx,
      customFooterText,
      customNamePrefix,
      customSkuPrefix,
      customPriceLabel,
      customExtraField,
      showBusinessName,
      showProductName,
      showBarcodeGraphic,
      showHumanReadable,
      showMrp,
      showSellingPrice,
      showDiscountBadge,
      showSku,
    ]
  );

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
        message: `✓ Barcode "${result.product.barcode}" (${selectedFormat}) linked to "${result.product.name}" and added to Batch Print Queue.`,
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

  // Bulk Generate Handler (Also queues generated barcodes for batch printing)
  const handleBulkGenerate = (alsoQueueForBatchPrint = true) => {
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

    if (alsoQueueForBatchPrint && targetIds.length > 0) {
      setPrintQueue((prev) => {
        const existingMap = new Set(prev.map((q) => q.productId));
        const newItems: PrintQueueItem[] = targetIds
          .filter((id) => !existingMap.has(id))
          .map((id) => ({ productId: id, quantity: 4, selected: true }));
        return [...newItems, ...prev];
      });
    }

    setGenFeedback({
      type: 'success',
      message: `✓ Bulk Generated ${res.generatedCount} unique ${bulkFormat} barcodes and queued them for Batch Printing (${res.skippedCount} existing manufacturer barcodes protected).`,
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

  // Export Excel-Compatible Spreadsheet (.xlsx / .xls XML table)
  const handleExportExcelXlsx = () => {
    playClickSound();
    const headers = [
      'Product Name',
      'SKU',
      'Barcode Number',
      'Barcode Format',
      'Category',
      'MRP',
      'Selling Price',
      'Status',
    ];
    const tableRows = filteredInfoProducts
      .map(
        (p) =>
          `<tr><td>${p.name}</td><td>${p.sku}</td><td style="mso-number-format:'\\@'">${
            p.barcode || ''
          }</td><td>${
            p.barcode ? p.barcodeFormat || detectBarcodeFormat(p.barcode) : 'NONE'
          }</td><td>${p.category}</td><td>${p.mrp}</td><td>${p.sellingPrice}</td><td>${
            p.barcode ? p.barcodeStatus || 'active' : 'missing'
          }</td></tr>`
      )
      .join('');
    const excelHtml = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="UTF-8"></head><body><table border="1"><thead><tr>${headers
      .map((h) => `<th>${h}</th>`)
      .join('')}</tr></thead><tbody>${tableRows}</tbody></table></body></html>`;
    const blob = new Blob([excelHtml], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VYAPARRISE_Barcode_Catalogue_${new Date().toISOString().split('T')[0]}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    celebrateTaskCompletion('Exported Excel-compatible Barcode Spreadsheet!');
  };

  // 1-Click ZIP Download for All Active Product Barcodes
  const handleDownloadAllBarcodesZip = async () => {
    setIsZippingBarcodes(true);
    setZipProgressPercent(0);
    playClickSound();
    try {
      const count = await downloadAllBarcodesZip(products, business, (pct) => {
        setZipProgressPercent(pct);
      });
      celebrateTaskCompletion(`Downloaded ${count} barcode SVGs in ZIP archive!`);
    } catch (err: any) {
      alert(err.message || 'Failed to generate barcode ZIP.');
    } finally {
      setIsZippingBarcodes(false);
    }
  };

  // Download Single Product SVG
  const handleDownloadSingleSvg = (prod: Product) => {
    try {
      playClickSound();
      downloadBarcodeSvg(prod, business.name);
      celebrateTaskCompletion(`Saved ${prod.name} barcode as SVG!`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Download Single Product PNG
  const handleDownloadSinglePng = async (prod: Product) => {
    try {
      playClickSound();
      await downloadBarcodePng(prod, business.name);
      celebrateTaskCompletion(`Saved ${prod.name} barcode as high-res PNG!`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  // Batch Print Queue Helpers
  const handleAddProductToPrintQueue = (prodId: string, addCopies = 2) => {
    playClickSound();
    setPrintQueue((prev) => {
      const exists = prev.find((i) => i.productId === prodId);
      if (exists) {
        return prev.map((i) =>
          i.productId === prodId ? { ...i, selected: true, quantity: i.quantity + addCopies } : i
        );
      }
      return [{ productId: prodId, quantity: Math.max(1, addCopies), selected: true }, ...prev];
    });
  };

  const handleBulkQueueProducts = (prodIds: string[], defaultCopies = 4) => {
    playClickSound();
    setPrintQueue((prev) => {
      const existingMap = new Map<string, PrintQueueItem>(prev.map((i) => [i.productId, i]));
      prodIds.forEach((id) => {
        const current = existingMap.get(id);
        if (current) {
          existingMap.set(id, { ...current, selected: true });
        } else {
          existingMap.set(id, { productId: id, quantity: defaultCopies, selected: true });
        }
      });
      return Array.from(existingMap.values());
    });
    celebrateTaskCompletion(`Added ${prodIds.length} products to Batch Print Queue!`);
  };

  const handleMatchStockQuantities = () => {
    playClickSound();
    setPrintQueue((prev) =>
      prev.map((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const stockQty = prod ? Math.max(1, Math.min(100, prod.stock || 1)) : item.quantity;
        return { ...item, quantity: stockQty, selected: true };
      })
    );
    celebrateTaskCompletion('Batch Print Queue quantities matched to current inventory stock!');
  };

  const handleSetAllQueueCopies = (copies: number) => {
    playClickSound();
    const safeCopies = Math.max(1, Math.min(200, copies));
    setPrintQueue((prev) =>
      prev.map((item) => (item.selected ? { ...item, quantity: safeCopies } : item))
    );
  };

  const handleTriggerPrintLabels = (onlySelected: boolean) => {
    const itemsToPrint = printQueue.filter((item) => (onlySelected ? item.selected : true));
    if (itemsToPrint.length === 0) return;

    const expandedProducts: Product[] = [];
    itemsToPrint.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod && prod.barcode) {
        const count = Math.min(100, Math.max(1, item.quantity));
        for (let i = 0; i < count; i++) {
          expandedProducts.push(prod);
        }
        recordBarcodeHistory({
          productId: prod.id,
          productName: prod.name,
          sku: prod.sku,
          barcodeValue: prod.barcode,
          barcodeFormat: prod.barcodeFormat || detectBarcodeFormat(prod.barcode),
          action: 'printed',
          notes: `Batch Print Job: Printed ${item.quantity} labels (${a4Preset.replace(/_/g, ' ').toUpperCase()} / ${paperMode === 'a4_sheet' ? 'A4 Sheet' : 'Thermal Roll'})`,
        });
      }
    });

    if (expandedProducts.length === 0) return;

    // Trigger dedicated A4 / Batch Print iframe so bulk print works cleanly from any tab
    downloadA4BarcodeSheetPdf(expandedProducts, business.name, currentDesignConfig, true);
    celebrateTaskCompletion(
      `Bulk Print Job launched (${itemsToPrint.length} products • ${expandedProducts.length} barcode labels)!`
    );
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

  const downloadableProducts = useMemo(() => {
    return products.filter((p) => {
      if (!p.barcode || !p.barcode.trim() || p.barcodeStatus === 'inactive') return false;
      const fmt = p.barcodeFormat || detectBarcodeFormat(p.barcode);
      if (downloadFormatFilter !== 'all' && fmt !== downloadFormatFilter) return false;
      if (downloadSearchQuery.trim()) {
        const q = downloadSearchQuery.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [products, downloadFormatFilter, downloadSearchQuery]);

  return (
    <div className="vy-view-container space-y-5">
      {/* ===================================================================== */}
      {/* 1. REDESIGNED FIRST SCREEN HEADER & PRIMARY CTA (Non-Print)           */}
      {/* ===================================================================== */}
      <section className="print:hidden bg-white dark:bg-[#182026] p-4 sm:p-6 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {business.name}
              </span>
              <span aria-hidden="true">·</span>
              <span>Code 128 &amp; GS1 EAN-13 Standards</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {summaryStats.totalBarcodesGenerated} of {summaryStats.totalProducts} products barcoded
              </span>
            </div>

            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight text-balance">
              Product Barcode Generator, Label Studio &amp; Download Center
            </h1>

            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Generate unique store or GS1 barcodes for your inventory, download 300-DPI PNG stickers or vector SVG archives in bulk, and print A4 or thermal roll labels.
            </p>
          </div>

          {/* Primary CTA + Quiet Secondary Actions */}
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              disabled={isZippingBarcodes || summaryStats.totalBarcodesGenerated === 0}
              onClick={async () => {
                setIsZippingBarcodes(true);
                setZipProgressPercent(0);
                try {
                  await downloadAllBarcodesZip(products, business, (percent: number) => {
                    setZipProgressPercent(Math.round(percent));
                  });
                } finally {
                  setIsZippingBarcodes(false);
                }
              }}
              className="px-4 py-2.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-50 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4" />
              <span>
                {isZippingBarcodes
                  ? `Creating ZIP (${zipProgressPercent}%)`
                  : `Download All Barcodes (${summaryStats.totalBarcodesGenerated} ZIP)`}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('print')}
              className="px-3.5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-2xs"
            >
              <Sliders className="w-4 h-4" />
              <span>Label Designer (A4 PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('download')}
              className="px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#0984E3] text-slate-800 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Open Download Section</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#0984E3] dark:hover:text-[#00CEC9] hover:underline transition-colors cursor-pointer whitespace-nowrap"
            >
              Export CSV
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. UNIFIED 4-COLUMN BARCODE TELEMETRY STRIP (Non-Print)               */}
      {/* ===================================================================== */}
      <section className="print:hidden bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-3.5 sm:p-4 space-y-0.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Total Inventory Items
          </span>
          <span className="text-lg sm:text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums block">
            {summaryStats.totalProducts}
          </span>
          <span className="text-[11px] text-slate-500">Master catalogue</span>
        </div>

        <div className="p-3.5 sm:p-4 space-y-0.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Active Barcodes Ready
          </span>
          <span className="text-lg sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono tabular-nums block">
            {summaryStats.totalBarcodesGenerated}
          </span>
          <span className="text-[11px] text-slate-500">Scannable &amp; downloadable</span>
        </div>

        <div className="p-3.5 sm:p-4 space-y-0.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Missing Barcodes
          </span>
          <span className="text-lg sm:text-2xl font-bold text-amber-600 dark:text-amber-400 font-mono tabular-nums block">
            {summaryStats.productsWithoutBarcode}
          </span>
          <span className="text-[11px] text-slate-500">Ready for 1-click generation</span>
        </div>

        <div className="p-3.5 sm:p-4 space-y-0.5">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Duplicate Conflicts
          </span>
          <span
            className={`text-lg sm:text-2xl font-bold font-mono tabular-nums block ${
              summaryStats.duplicateWarningsCount > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {summaryStats.duplicateWarningsCount}
          </span>
          <span className="text-[11px] text-slate-500">
            {summaryStats.duplicateWarningsCount === 0 ? 'Zero conflicts' : 'Needs review'}
          </span>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. FIVE MAIN TABS NAVIGATION (Mobile Dropdown + Desktop Segmented Bar)*/}
      {/* ===================================================================== */}
      <div className="print:hidden space-y-2">
        {/* Mobile Dropdown Selector */}
        <div className="sm:hidden bg-white dark:bg-[#182026] p-2.5 rounded-xl border border-slate-200 dark:border-slate-800">
          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-400 mb-1">
            Barcode Management Section
          </label>
          <select
            value={activeTab}
            onChange={(e) => {
              playClickSound();
              setActiveTab(e.target.value as BarcodeTab);
            }}
            className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-extrabold text-slate-900 dark:text-white"
          >
            <option value="generate">01. Generate Barcodes</option>
            <option value="download">
              02. Download Barcodes ({summaryStats.totalBarcodesGenerated})
            </option>
            <option value="info">03. Barcode Information</option>
            <option value="print">
              04. Print Barcode Labels ({expandedLabelsToRender.length})
            </option>
            <option value="history">05. Barcode History</option>
          </select>
        </div>

        {/* Desktop 5-Tab Bar */}
        <div className="hidden sm:flex bg-slate-100 dark:bg-[#182026] p-1 rounded-xl border border-slate-200 dark:border-slate-800 flex-wrap gap-1">
          {[
            { id: 'generate', label: '01. Generate Barcodes' },
            {
              id: 'download',
              label: `02. Download Barcodes (${summaryStats.totalBarcodesGenerated})`,
            },
            { id: 'info', label: '03. Barcode Information' },
            {
              id: 'print',
              label: `04. Print Barcode Labels (${expandedLabelsToRender.length})`,
            },
            { id: 'history', label: '05. Barcode History' },
          ].map((tab) => {
            const isCurrent = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setActiveTab(tab.id as BarcodeTab);
                }}
                className={`flex-1 min-w-[140px] py-2 px-3 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap ${
                  isCurrent
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PERSISTENT BATCH PRINT JOB QUEUE BAR (Visible across all tabs)        */}
      {/* ===================================================================== */}
      {expandedLabelsToRender.length > 0 && (
        <div className="print:hidden bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white px-4 py-3 rounded-xl border border-indigo-500/30 shadow-md flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center shrink-0">
              <Printer className="w-4 h-4 text-indigo-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black tracking-wide uppercase text-indigo-200">
                  Active Batch Print Queue
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-bold">
                  {printQueue.filter((q) => q.selected).length} Products • {expandedLabelsToRender.length} Labels Queued
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Queue multiple generated barcode labels across your inventory and execute a single bulk A4 or thermal print job.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleTriggerPrintLabels(true)}
              className="px-3.5 py-2 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-black flex items-center gap-1.5 shadow-xs transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Execute Bulk Print ({expandedLabelsToRender.length} Labels)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                downloadA4BarcodeSheetPdf(
                  expandedLabelsToRender.map((item) => item.product),
                  business.name,
                  currentDesignConfig,
                  false
                );
                celebrateTaskCompletion(
                  `Batch A4 PDF (${expandedLabelsToRender.length} labels) downloaded!`
                );
              }}
              className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Batch A4 PDF</span>
            </button>

            {activeTab !== 'print' && (
              <button
                type="button"
                onClick={() => setActiveTab('print')}
                className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition cursor-pointer"
              >
                Configure Queue &amp; Layout
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                playClickSound();
                setPrintQueue([]);
              }}
              className="px-2.5 py-2 rounded-lg text-slate-300 hover:text-rose-300 hover:bg-rose-500/10 text-xs font-semibold transition cursor-pointer"
              title="Clear Batch Print Queue"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2 (NEW): DEDICATED BARCODE DOWNLOAD & EXPORT STUDIO               */}
      {/* ===================================================================== */}
      {activeTab === 'download' && (
        <section className="print:hidden space-y-4">
          {/* Batch Export Packages */}
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3.5">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Bulk Barcode Download Packages
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Download your complete barcode library as vector SVG files, high-resolution PNG stickers, or an Excel-compatible CSV sheet.
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {summaryStats.totalBarcodesGenerated} active barcodes ready
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Option 1: Complete ZIP Archive */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>ZIP ARCHIVE (SVG + CSV)</span>
                    <span>{summaryStats.totalBarcodesGenerated} files</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Complete Barcode ZIP Bundle
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Includes individual vector SVG barcode graphics for every product, a master CSV catalogue, and thermal printing instructions.
                  </p>
                </div>

                <button
                  type="button"
                  disabled={isZippingBarcodes || summaryStats.totalBarcodesGenerated === 0}
                  onClick={async () => {
                    setIsZippingBarcodes(true);
                    setZipProgressPercent(0);
                    try {
                      await downloadAllBarcodesZip(products, business, (percent: number) => {
                        setZipProgressPercent(Math.round(percent));
                      });
                    } finally {
                      setIsZippingBarcodes(false);
                    }
                  }}
                  className="w-full py-2.5 px-3.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {isZippingBarcodes
                      ? `Packaging ZIP (${zipProgressPercent}%)...`
                      : `Download All (${summaryStats.totalBarcodesGenerated} Barcodes ZIP)`}
                  </span>
                </button>
              </div>

              {/* Option 2: Master CSV / Excel Catalogue */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>SPREADSHEET (UTF-8 CSV)</span>
                    <span>{summaryStats.totalProducts} rows</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Master Barcode &amp; SKU Sheet
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Export all product names, barcode numbers, formats, SKUs, MRP, selling prices, and stock counts for Excel or Zebra Designer.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="py-2.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#0984E3] bg-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Export CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportExcelXlsx}
                    className="py-2.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Excel XLSX</span>
                  </button>
                </div>
              </div>

              {/* Option 3: Printable A4 / Thermal Sticker Sheet */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 flex flex-col justify-between space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-mono">
                    <span>BATCH PRINT &amp; A4 PDF</span>
                    <span>{expandedLabelsToRender.length} stickers</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Batch Print &amp; A4 Label Studio
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Queue multiple products for a single bulk print job, customize fields (SKU, Price, Name), and export A4 PDF sheets.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('print')}
                  className="w-full py-2.5 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#0984E3] bg-white dark:bg-[#182026] text-slate-800 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-[#0984E3]" />
                  <span>Open Label Print Studio</span>
                </button>
              </div>
            </div>
          </div>

          {/* Individual Product Barcode Download Gallery */}
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                  Individual Product Barcode Downloads ({downloadableProducts.length})
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Preview any product's barcode below, download PNG/SVG, or queue multiple items for a bulk print job.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {downloadableProducts.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      handleBulkQueueProducts(
                        downloadableProducts.map((p) => p.id),
                        4
                      )
                    }
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Queue All ({downloadableProducts.length}) for Batch Print</span>
                  </button>
                )}

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={downloadSearchQuery}
                    onChange={(e) => setDownloadSearchQuery(e.target.value)}
                    placeholder="Search product, SKU, barcode..."
                    className="vy-input-field pl-8 w-56"
                  />
                </div>

                <select
                  value={downloadFormatFilter}
                  onChange={(e) => setDownloadFormatFilter(e.target.value as any)}
                  className="vy-input-field font-medium"
                >
                  <option value="all">All Formats</option>
                  <option value="CODE128">Code 128</option>
                  <option value="EAN13">EAN-13</option>
                  <option value="EAN8">EAN-8</option>
                  <option value="UPCA">UPC-A</option>
                  <option value="CODE39">Code 39</option>
                </select>
              </div>
            </div>

            {downloadableProducts.length === 0 ? (
              <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl space-y-2">
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  No active barcodes match your filter.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('generate')}
                  className="px-3.5 py-2 rounded-lg bg-[#0984E3] text-white text-xs font-semibold cursor-pointer"
                >
                  Generate Barcodes Now
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {downloadableProducts.map((prod) => {
                  const fmt = prod.barcodeFormat || detectBarcodeFormat(prod.barcode);
                  const queuedItem = printQueue.find((q) => q.productId === prod.id && q.selected);
                  return (
                    <div
                      key={prod.id}
                      className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#182026] flex flex-col justify-between space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                            {prod.name}
                          </h3>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            SKU: {prod.sku} · {fmt} · {formatCurrency(prod.sellingPrice)}
                          </p>
                        </div>
                        {queuedItem && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-[10px] font-bold shrink-0">
                            Queued ×{queuedItem.quantity}
                          </span>
                        )}
                      </div>

                      <div className="py-2.5 px-2 rounded-lg bg-slate-50 dark:bg-[#12181F] border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden">
                        <BarcodeSvg
                          value={prod.barcode}
                          format={fmt}
                          height={40}
                          moduleWidth={1.45}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => downloadBarcodePng(prod, business.name)}
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          title="Download High-Resolution PNG"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            downloadDesignedStickerPng(
                              prod,
                              business.name,
                              currentDesignConfig
                            )
                          }
                          className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          title="Download Designed Retail Sticker PNG"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Sticker PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => downloadBarcodeSvg(prod, business.name)}
                          className="py-1.5 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-[#0984E3] text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
                          title="Download Crisp Vector SVG"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>SVG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            handleAddProductToPrintQueue(prod.id, 4);
                          }}
                          className={`py-1.5 px-2.5 rounded-lg border text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer ${
                            queuedItem
                              ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:border-indigo-700 dark:text-indigo-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-indigo-500 hover:text-indigo-600'
                          }`}
                          title="Add 4 copies to Batch Print Queue"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>{queuedItem ? '+4' : '+Queue'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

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

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {/* Quick Download & A4 Design Actions right inside Generate Tab */}
              {selectedProduct && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const prodWithPreview = {
                        ...selectedProduct,
                        barcode: manualCodeInput.trim() || selectedProduct.barcode || 'VY26000101',
                        barcodeFormat: selectedFormat,
                      };
                      downloadBarcodePng(prodWithPreview, business.name);
                      celebrateTaskCompletion('Barcode PNG downloaded!');
                    }}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download PNG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const prodWithPreview = {
                        ...selectedProduct,
                        barcode: manualCodeInput.trim() || selectedProduct.barcode || 'VY26000101',
                        barcodeFormat: selectedFormat,
                      };
                      downloadBarcodeSvg(prodWithPreview, business.name);
                      celebrateTaskCompletion('Barcode SVG downloaded!');
                    }}
                    className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-[#0984E3] text-slate-700 dark:text-slate-200 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download SVG</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleSaveSingleBarcode();
                      handleAddProductToPrintQueue(selectedProduct.id, 4);
                    }}
                    className="px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                    title="Save barcode and add 4 copies to the Batch Print Queue"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>+ Queue Batch Print (4)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleSaveSingleBarcode();
                      handleAddProductToPrintQueue(selectedProduct.id, 4);
                      setActiveTab('print');
                    }}
                    className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Label Designer &amp; A4</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveSingleBarcode}
                className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black text-xs sm:text-sm flex items-center gap-2 shadow-md shadow-blue-600/20 transition cursor-pointer ml-auto"
              >
                <Check className="w-4 h-4" />
                <span>Save &amp; Link Barcode</span>
              </button>
            </div>
          </div>

          {/* Right 5 Cols: Bulk Barcode Generator */}
          <div className="lg:col-span-5 bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
                <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#00CEC9]" />
                  <span>Bulk Barcode Generator &amp; Batch Queue</span>
                </h2>
                <p className="text-xs text-slate-500">
                  Generate unique barcodes for multiple products in one click and automatically queue them for a single bulk print job.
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
                  <div className="p-6 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 text-center space-y-2">
                    <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                    <p className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                      100% Barcode Coverage Achieved!
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-400">
                      Every product in your inventory has an active scannable barcode.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const allBarcodedIds = products
                          .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
                          .map((p) => p.id);
                        handleBulkQueueProducts(allBarcodedIds, 4);
                        setActiveTab('print');
                      }}
                      className="mt-1 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Queue All {summaryStats.totalBarcodesGenerated} Products for Batch Print</span>
                    </button>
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

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleBulkGenerate(true)}
                disabled={productsWithoutBarcodesList.length === 0}
                className="w-full py-2.5 px-4 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>
                  Generate &amp; Queue{' '}
                  {bulkSelectedIds.length > 0
                    ? `${bulkSelectedIds.length} Selected`
                    : `All ${productsWithoutBarcodesList.length} Missing`}{' '}
                  for Batch Print
                </span>
              </button>
            </div>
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
                onClick={() => {
                  const activeFilteredIds = filteredInfoProducts
                    .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
                    .map((p) => p.id);
                  if (activeFilteredIds.length > 0) {
                    handleBulkQueueProducts(activeFilteredIds, 4);
                  }
                }}
                className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Queue Filtered for Batch Print</span>
              </button>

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
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                        {hasCode ? (
                          <span>{p.barcode}</span>
                        ) : (
                          <span className="text-amber-600 text-[11px] font-sans">Not Assigned</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                        {fmt}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-mono font-semibold text-slate-700 dark:text-slate-300">
                          {p.sku}
                        </p>
                        <p className="text-[10px] text-slate-500">{p.category}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-500">
                        {formatCurrency(p.mrp)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {formatCurrency(p.sellingPrice)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {p.stock} {p.unit}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">{p.gstRate}%</td>
                      <td className="py-2.5 px-3 text-[11px] font-mono tabular-nums text-slate-500">
                        {formatDate(p.barcodeCreatedAt || p.createdAt)}
                      </td>
                      <td className="py-2.5 px-3">
                        {status === 'active' && (
                          <span className="text-emerald-600 dark:text-emerald-400 text-xs font-semibold">
                            Active
                          </span>
                        )}
                        {status === 'missing' && (
                          <span className="text-amber-600 text-xs font-semibold">
                            No Barcode
                          </span>
                        )}
                        {status === 'inactive' && (
                          <span className="text-rose-500 text-xs font-semibold">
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

                          {/* Download Individual PNG */}
                          {hasCode && (
                            <button
                              type="button"
                              onClick={() => downloadBarcodePng(p, business.name)}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-indigo-600 cursor-pointer"
                              title="Download Barcode PNG"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Queue for Batch Print */}
                          {hasCode && (
                            <button
                              type="button"
                              onClick={() => {
                                handleAddProductToPrintQueue(p.id, 4);
                              }}
                              className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Add 4 labels to Batch Print Queue"
                            >
                              <Printer className="w-3 h-3" />
                              <span>
                                {printQueue.some((q) => q.productId === p.id && q.selected)
                                  ? `Queued (${printQueue.find((q) => q.productId === p.id)?.quantity})`
                                  : '+ Queue'}
                              </span>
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
      {/* TAB 3: BARCODE LABEL DESIGN STUDIO & A4 SHEET DOWNLOAD/PRINT          */}
      {/* ===================================================================== */}
      {activeTab === 'print' && (
        <div className="space-y-5">
          {/* Controls Panel (Hidden when printing) */}
          <div className="print:hidden grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left 5 Cols: Barcode Design Studio & A4 Sheet Configuration */}
            <div className="lg:col-span-5 bg-white dark:bg-[#1E272E] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4 text-xs">
              <div className="border-b border-slate-100 dark:border-slate-800 pb-2.5 flex items-center justify-between">
                <span className="font-black text-sm text-slate-900 dark:text-white flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-[#0984E3]" />
                  <span>Label Designer &amp; A4 PDF Sheet Studio</span>
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] text-[10px] font-bold">
                  A4 PDF Designer
                </span>
              </div>

              {/* 1. A4 Sheet Grid Presets */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  1. Pick A4 Sheet Layout &amp; Sticker Size
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: '65_per_a4', t: 'small', label: '65 Stickers / A4', sub: '5 × 13 Grid (38×21mm)' },
                    { id: '40_per_a4', t: 'standard', label: '40 Stickers / A4', sub: '4 × 10 Grid (50×25mm)' },
                    { id: '24_per_a4', t: 'large', label: '24 Stickers / A4', sub: '3 × 8 Grid (70×35mm)' },
                    { id: '12_per_a4', t: 'custom', label: '12 Large Tags / A4', sub: '2 × 6 Grid (95×42mm)' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setA4Preset(item.id as A4SheetPreset);
                        setLabelTemplate(item.t as LabelTemplateSize);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                        a4Preset === item.id
                          ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-[#0984E3]'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="font-bold text-slate-900 dark:text-white">{item.label}</p>
                      <p className="text-[10px] text-slate-500">{item.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Barcode Visual Theme */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  2. Barcode Sticker Design Style
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'classic', label: 'Classic Retail', sub: 'Clean standard store sticker' },
                    { id: 'modern_accent', label: 'Modern Header Band', sub: 'Colored top brand banner' },
                    { id: 'discount_tag', label: 'Discount Price Tag', sub: 'Highlights MRP vs Save ₹' },
                    { id: 'boutique', label: 'Boutique Minimal', sub: 'Apparel & gift tag look' },
                  ].map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setVisualTheme(th.id as BarcodeVisualTheme)}
                      className={`p-2 rounded-xl border text-left transition cursor-pointer ${
                        visualTheme === th.id
                          ? 'border-[#0984E3] bg-blue-50/70 dark:bg-blue-950/40 font-bold ring-1 ring-[#0984E3]'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-slate-900 dark:text-white font-bold">{th.label}</p>
                      <p className="text-[10px] text-slate-500 font-normal">{th.sub}</p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Accent Color, Border Style & Bar Height */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Brand / Price Color
                  </label>
                  <div className="flex items-center gap-1.5">
                    {['#0984E3', '#0F172A', '#059669', '#E11D48', '#7C3AED'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setAccentColor(col)}
                        style={{ backgroundColor: col }}
                        className={`w-6 h-6 rounded-full cursor-pointer transition ${
                          accentColor === col ? 'ring-2 ring-offset-2 ring-[#0984E3] scale-110' : 'opacity-80'
                        }`}
                        title={`Select ${col}`}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Sticker Border Style
                  </label>
                  <select
                    value={borderStyle}
                    onChange={(e) => setBorderStyle(e.target.value as BarcodeBorderStyle)}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="dashed">Dashed Cut Line</option>
                    <option value="solid">Solid Frame</option>
                    <option value="rounded">Rounded Tag</option>
                    <option value="none">Borderless</option>
                  </select>
                </div>
              </div>

              {/* 4. Custom Fields Configuration (Name, SKU, Price, Custom Tagline) */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2.5">
                <label className="block font-bold text-slate-800 dark:text-slate-200">
                  3. Custom Fields (Name, SKU, Price &amp; Tagline)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      Name Prefix (Optional)
                    </label>
                    <input
                      type="text"
                      value={customNamePrefix}
                      onChange={(e) => setCustomNamePrefix(e.target.value)}
                      placeholder="e.g. [NEW] or Brand"
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      SKU Field Label
                    </label>
                    <input
                      type="text"
                      value={customSkuPrefix}
                      onChange={(e) => setCustomSkuPrefix(e.target.value)}
                      placeholder="SKU:"
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      Price Field Label
                    </label>
                    <input
                      type="text"
                      value={customPriceLabel}
                      onChange={(e) => setCustomPriceLabel(e.target.value)}
                      placeholder="Price: or Offer:"
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      Custom Extra Field
                    </label>
                    <input
                      type="text"
                      value={customExtraField}
                      onChange={(e) => setCustomExtraField(e.target.value)}
                      placeholder="e.g. Batch #A1 / Mfg 2026"
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      Footer Note / Tagline
                    </label>
                    <input
                      type="text"
                      value={customFooterText}
                      onChange={(e) => setCustomFooterText(e.target.value)}
                      placeholder="e.g. Best Quality • Fixed Price"
                      className="w-full px-2 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-0.5">
                      Paper Mode
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPaperMode('a4_sheet')}
                        className={`py-1 px-2 rounded-lg border text-center font-bold cursor-pointer ${
                          paperMode === 'a4_sheet'
                            ? 'border-[#0984E3] bg-blue-50 dark:bg-blue-950/40 text-[#0984E3]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        A4 Sheet
                      </button>
                      <button
                        type="button"
                        onClick={() => setPaperMode('thermal_roll')}
                        className={`py-1 px-2 rounded-lg border text-center font-bold cursor-pointer ${
                          paperMode === 'thermal_roll'
                            ? 'border-[#0984E3] bg-blue-50 dark:bg-blue-950/40 text-[#0984E3]'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        Thermal Roll
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Configurable Label Fields */}
              <div className="space-y-1.5 pt-1">
                <label className="block font-bold text-slate-700 dark:text-slate-300">
                  4. Toggle Label Fields (Name, SKU, Price, Barcode)
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { label: 'Shop Name', state: showBusinessName, setter: setShowBusinessName },
                    { label: 'Product Name', state: showProductName, setter: setShowProductName },
                    { label: 'Barcode Bars', state: showBarcodeGraphic, setter: setShowBarcodeGraphic },
                    { label: 'Barcode Digits', state: showHumanReadable, setter: setShowHumanReadable },
                    { label: 'MRP Price', state: showMrp, setter: setShowMrp },
                    { label: 'Selling Price', state: showSellingPrice, setter: setShowSellingPrice },
                    { label: 'Save ₹ Badge', state: showDiscountBadge, setter: setShowDiscountBadge },
                    { label: 'SKU Code', state: showSku, setter: setShowSku },
                  ].map((field) => (
                    <label
                      key={field.label}
                      className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 cursor-pointer"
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

            {/* Right 7 Cols: Batch Print Job Queue, Quantities & Direct A4 Sheet Downloads */}
            <div className="lg:col-span-7 bg-white dark:bg-[#1E272E] p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs flex flex-col justify-between space-y-4 text-xs">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <span>Batch Print Job Queue ({printQueue.filter((q) => q.selected).length} Products)</span>
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Queue multiple generated barcode labels, adjust copy counts, and run a single bulk print job.
                    </p>
                  </div>

                  {/* Quick Batch Queue Presets */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const allBarcodedIds = products
                          .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
                          .map((p) => p.id);
                        handleBulkQueueProducts(allBarcodedIds, 4);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold text-[11px] cursor-pointer"
                    >
                      + Queue All Products
                    </button>

                    <button
                      type="button"
                      onClick={handleMatchStockQuantities}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[11px] cursor-pointer"
                      title="Set each product's label count equal to its inventory stock"
                    >
                      Match Stock Qty
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const targetTotal =
                          a4Preset === '65_per_a4'
                            ? 65
                            : a4Preset === '40_per_a4'
                            ? 40
                            : a4Preset === '24_per_a4'
                            ? 24
                            : 12;
                        const selectedCount = printQueue.filter((q) => q.selected).length || 1;
                        const perItem = Math.max(1, Math.floor(targetTotal / selectedCount));
                        setPrintQueue((prev) =>
                          prev.map((q) => (q.selected ? { ...q, quantity: perItem } : q))
                        );
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] border border-blue-200 dark:border-blue-800 font-bold text-[11px] cursor-pointer"
                    >
                      Auto-Fill Full A4 Page
                    </button>
                  </div>
                </div>

                {/* Secondary Batch Controls Strip: Add Single Product, Bulk Copy Setters, Select/Clear */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-[#12181F] p-2 rounded-xl border border-slate-200 dark:border-slate-800">
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAddProductToPrintQueue(e.target.value, 4);
                        e.target.value = '';
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold text-slate-800 dark:text-slate-200 text-xs"
                  >
                    <option value="">+ Add Product to Batch Queue...</option>
                    {products
                      .filter((p) => p.barcode && p.barcodeStatus !== 'inactive')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.barcode}) — Stock: {p.stock}
                        </option>
                      ))}
                  </select>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500 font-semibold">Set Copies:</span>
                    {[1, 4, 10].map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => handleSetAllQueueCopies(cnt)}
                        className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-bold hover:border-[#0984E3] cursor-pointer"
                      >
                        ×{cnt}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setPrintQueue([])}
                      className="px-2 py-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 font-bold cursor-pointer ml-1"
                    >
                      Clear Queue
                    </button>
                  </div>
                </div>

                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl">
                  {printQueue.map((item) => {
                    const prod = products.find((p) => p.id === item.productId);
                    if (!prod) return null;
                    return (
                      <div
                        key={item.productId}
                        className="p-2.5 sm:p-3 flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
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
                            <p className="text-[10px] font-mono text-slate-500 truncate">
                              {prod.barcode} • SKU: {prod.sku} • ₹{prod.sellingPrice}
                            </p>
                          </div>
                        </label>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              downloadDesignedStickerPng(prod, business.name, currentDesignConfig);
                              celebrateTaskCompletion(`Downloaded designed sticker for ${prod.name}!`);
                            }}
                            className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                            title="Download Single Designed Sticker PNG"
                          >
                            <Download className="w-3 h-3" />
                            <span className="hidden sm:inline">PNG</span>
                          </button>

                          <span className="text-[10px] text-slate-500">Qty:</span>
                          <input
                            type="number"
                            min={1}
                            max={200}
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
                            className="w-14 px-1.5 py-1 text-center font-mono font-bold rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPrintQueue((prev) =>
                                prev.filter((q) => q.productId !== item.productId)
                              )
                            }
                            className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* A4 Sheet Download & Print Action Bar */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-[#12181F] border border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Total Designed Stickers on A4 Sheet:{' '}
                    <span className="text-[#0984E3] font-mono font-black">
                      {expandedLabelsToRender.length} Stickers
                    </span>
                  </span>
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                    Standard A4 (210mm × 297mm) High-Res Ready
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {/* 1. Generate & Download A4 PDF Sheet (.pdf) */}
                  <button
                    type="button"
                    disabled={expandedLabelsToRender.length === 0}
                    onClick={() => {
                      downloadA4BarcodeSheetPdf(
                        expandedLabelsToRender.map((item) => item.product),
                        business.name,
                        currentDesignConfig,
                        false
                      );
                      celebrateTaskCompletion(
                        `A4 Barcode PDF Sheet (${expandedLabelsToRender.length} stickers) downloaded!`
                      );
                    }}
                    className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>Download A4 PDF Sheet</span>
                  </button>

                  {/* 2. Download Full A4 Sheet High-Res PNG */}
                  <button
                    type="button"
                    disabled={expandedLabelsToRender.length === 0 || isDownloadingA4Sheet}
                    onClick={async () => {
                      setIsDownloadingA4Sheet(true);
                      try {
                        await downloadA4BarcodeSheetPng(
                          expandedLabelsToRender.map((item) => item.product),
                          business.name,
                          currentDesignConfig
                        );
                        celebrateTaskCompletion(
                          `A4 Barcode Sheet (${expandedLabelsToRender.length} stickers) PNG downloaded!`
                        );
                      } finally {
                        setIsDownloadingA4Sheet(false);
                      }
                    }}
                    className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                    <span>
                      {isDownloadingA4Sheet
                        ? 'Generating A4...'
                        : `Download A4 Sheet (PNG)`}
                    </span>
                  </button>

                  {/* 3. Direct Print A4 Sheet */}
                  <button
                    type="button"
                    onClick={() => handleTriggerPrintLabels(true)}
                    disabled={expandedLabelsToRender.length === 0}
                    className="py-2.5 px-3 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    <span>Print A4 Sheet ({expandedLabelsToRender.length})</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* LIVE DESIGNED A4 SHEET PREVIEW & PRINTABLE CANVAS */}
          <div className="bg-white text-black p-4 sm:p-6 rounded-2xl border border-slate-200 shadow-xs print:border-0 print:p-0 print:shadow-none">
            <div className="print:hidden flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  Live Label Designer — {paperMode === 'a4_sheet' ? 'A4 Barcode Sheet (210mm × 297mm)' : 'Thermal Roll'} Preview
                </h3>
                <p className="text-xs text-slate-500">
                  Theme: <strong className="uppercase">{visualTheme.replace('_', ' ')}</strong> • Layout:{' '}
                  <strong>{a4Preset.replace(/_/g, ' ').toUpperCase()}</strong> • {expandedLabelsToRender.length} Stickers
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadA4BarcodeSheetPdf(
                      expandedLabelsToRender.map((item) => item.product),
                      business.name,
                      currentDesignConfig,
                      false
                    );
                    celebrateTaskCompletion(
                      `A4 Barcode PDF Sheet (${expandedLabelsToRender.length} stickers) downloaded!`
                    );
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download A4 PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadA4BarcodeSheetPng(
                      expandedLabelsToRender.map((item) => item.product),
                      business.name,
                      currentDesignConfig
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download A4 PNG</span>
                </button>
              </div>
            </div>

            <div
              className={
                paperMode === 'thermal_roll'
                  ? 'flex flex-col items-center gap-3'
                  : `grid gap-2.5 ${
                      a4Preset === '65_per_a4'
                        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-5'
                        : a4Preset === '40_per_a4'
                        ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
                        : a4Preset === '12_per_a4'
                        ? 'grid-cols-1 sm:grid-cols-2'
                        : 'grid-cols-2 sm:grid-cols-3'
                    }`
              }
            >
              {expandedLabelsToRender.map(({ key, product }) => {
                const savings = Math.max(0, (product.mrp || 0) - (product.sellingPrice || 0));
                return (
                  <div
                    key={key}
                    style={{
                      ...(paperMode === 'thermal_roll' ? getLabelDimensionsStyle() : {}),
                      borderColor:
                        borderStyle === 'none'
                          ? 'transparent'
                          : visualTheme === 'modern_accent'
                          ? accentColor
                          : '#CBD5E1',
                      borderStyle: borderStyle === 'none' ? 'none' : borderStyle === 'solid' ? 'solid' : 'dashed',
                      borderWidth: borderStyle === 'none' ? 0 : borderStyle === 'solid' ? '1.5px' : '1px',
                      borderRadius: borderStyle === 'rounded' ? '12px' : '6px',
                    }}
                    className="p-2 bg-white text-black flex flex-col items-center justify-between text-center break-inside-avoid overflow-hidden"
                  >
                    {showBusinessName && (
                      <div
                        style={
                          visualTheme === 'modern_accent'
                            ? { backgroundColor: accentColor, color: '#FFFFFF' }
                            : { color: visualTheme === 'boutique' ? accentColor : '#334155' }
                        }
                        className="w-full py-0.5 px-1.5 rounded-xs text-[9px] font-black uppercase tracking-wider truncate mb-0.5"
                      >
                        {business.name}
                      </div>
                    )}

                    {showProductName && (
                      <p className="text-[11px] font-extrabold text-black leading-tight line-clamp-1 w-full">
                        {customNamePrefix.trim() ? `${customNamePrefix.trim()} ` : ''}
                        {product.name}
                      </p>
                    )}

                    {showBarcodeGraphic && (
                      <div className="my-0.5 max-w-full overflow-hidden">
                        <BarcodeSvg
                          value={product.barcode}
                          format={product.barcodeFormat || detectBarcodeFormat(product.barcode)}
                          height={a4Preset === '65_per_a4' ? 26 : a4Preset === '12_per_a4' ? 46 : 34}
                          moduleWidth={a4Preset === '65_per_a4' ? 1.15 : 1.4}
                          showText={showHumanReadable}
                          quietZoneModules={7}
                        />
                      </div>
                    )}

                    {!showBarcodeGraphic && showHumanReadable && (
                      <p className="font-mono text-xs font-bold tracking-widest my-1">
                        {product.barcode}
                      </p>
                    )}

                    {(showMrp || showSellingPrice) && (
                      <div className="w-full flex flex-wrap items-center justify-center gap-1.5 text-[10px] font-bold border-t border-slate-200 pt-1 mt-0.5">
                        {showMrp && (
                          <span className="text-slate-500 line-through">
                            MRP: ₹{product.mrp}
                          </span>
                        )}
                        {showSellingPrice && (
                          <span
                            style={{
                              color: visualTheme === 'discount_tag' ? '#E11D48' : accentColor,
                            }}
                            className="font-black text-[11px]"
                          >
                            {customPriceLabel.trim() ? `${customPriceLabel.trim()} ` : ''}₹{product.sellingPrice}
                          </span>
                        )}
                        {showDiscountBadge && savings > 0 && (
                          <span className="px-1 py-0.2 rounded bg-rose-100 text-rose-700 text-[8.5px] font-extrabold">
                            Save ₹{savings}
                          </span>
                        )}
                      </div>
                    )}

                    {(showSku || customExtraField.trim() || customFooterText.trim()) && (
                      <p className="text-[8.5px] font-mono text-slate-500 leading-none mt-0.5 truncate w-full">
                        {[
                          showSku ? `${customSkuPrefix.trim() ? `${customSkuPrefix.trim()} ` : ''}${product.sku}` : '',
                          customExtraField.trim(),
                          customFooterText.trim(),
                        ]
                          .filter(Boolean)
                          .join(' • ')}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: BARCODE HISTORY LOG (WITH DATE, USER, PRODUCT & ACTION FILTERS)*/}
      {/* ===================================================================== */}
      {activeTab === 'history' && (
        <div className="print:hidden bg-white dark:bg-[#1E272E] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                <History className="w-4 h-4 text-[#0984E3]" />
                <span>Barcode History &amp; Audit Trail ({barcodeHistory.length})</span>
              </h2>
              <p className="text-xs text-slate-500">
                Immutable chronological audit log of generated, edited, replaced, deactivated, downloaded, and printed barcodes.
              </p>
            </div>
          </div>

          {/* Audit Filters: Product, Action, User, Date */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historyProductSearch}
                onChange={(e) => setHistoryProductSearch(e.target.value)}
                placeholder="Filter by Product, SKU, or Barcode..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
            </div>

            <select
              value={historyActionFilter}
              onChange={(e) => setHistoryActionFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
            >
              <option value="all">All Actions</option>
              <option value="generated">Barcode Generated</option>
              <option value="assigned">Barcode Assigned / Edited</option>
              <option value="regenerated">Barcode Replaced</option>
              <option value="deactivated">Barcode Deactivated</option>
              <option value="printed">Barcode Labels Printed</option>
            </select>

            <input
              type="text"
              value={historyUserFilter === 'all' ? '' : historyUserFilter}
              onChange={(e) => setHistoryUserFilter(e.target.value || 'all')}
              placeholder="Filter by User / Staff..."
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />

            <input
              type="date"
              value={historyDateFilter}
              onChange={(e) => setHistoryDateFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 dark:bg-[#12181F] text-slate-500 uppercase text-[10px] font-bold border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">User / Staff</th>
                  <th className="py-2.5 px-3">Product &amp; SKU</th>
                  <th className="py-2.5 px-3">New Barcode</th>
                  <th className="py-2.5 px-3">Format</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Related Operation / Qty</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {barcodeHistory
                  .filter((h) => {
                    if (
                      historyActionFilter !== 'all' &&
                      h.action !== historyActionFilter
                    ) {
                      return false;
                    }
                    if (
                      historyUserFilter !== 'all' &&
                      !h.createdBy
                        .toLowerCase()
                        .includes(historyUserFilter.toLowerCase())
                    ) {
                      return false;
                    }
                    if (
                      historyDateFilter &&
                      !h.createdAt.startsWith(historyDateFilter)
                    ) {
                      return false;
                    }
                    if (historyProductSearch.trim()) {
                      const q = historyProductSearch.toLowerCase();
                      return (
                        h.productName.toLowerCase().includes(q) ||
                        h.sku.toLowerCase().includes(q) ||
                        h.barcodeValue.toLowerCase().includes(q)
                      );
                    }
                    return true;
                  })
                  .map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-500 whitespace-nowrap">
                        {new Date(h.createdAt).toLocaleString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                        {h.createdBy}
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

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => downloadBarcodeSvg(viewingProduct, business.name)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>SVG</span>
              </button>
              <button
                type="button"
                onClick={() => downloadBarcodePng(viewingProduct, business.name)}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>PNG Sticker</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddProductToPrintQueue(viewingProduct.id);
                  setViewingProduct(null);
                  setActiveTab('print');
                }}
                className="px-3.5 py-2 rounded-xl bg-[#0984E3] text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </button>
              <button
                type="button"
                onClick={() => setViewingProduct(null)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 font-bold cursor-pointer"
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
