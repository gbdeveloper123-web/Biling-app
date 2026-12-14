import React, { useState, useEffect, useMemo } from 'react';
import {
  RotateCcw,
  Plus,
  Search,
  CheckCircle2,
  AlertCircle,
  FileText,
  Boxes,
  Truck,
  Users,
  ArrowRight,
  ArrowLeft,
  Check,
  Printer,
  X,
  Wallet,
  CreditCard,
  Banknote,
  BookOpen,
  Sparkles,
  ShieldCheck,
  Minus,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import { roundMoney } from '../utils/billingCalculator';
import {
  celebrateTaskCompletion,
  playClickSound,
  playSuccessStampSound,
  triggerHaptic,
} from '../utils/motion';
import { SalesReturn, PurchaseReturn } from '../types';
import { VyaparisePdfFooter, generateReturnNotePdfHtml } from '../utils/pdfBranding';
import { exportHtmlDocumentAsPdf } from '../utils/whatsappService';

const COMMON_RETURN_REASONS = [
  {
    id: 'Defective / Damaged Product',
    labelEn: 'Defective / Damaged Product',
    labelHi: 'Defective / Damaged Product (खराब या टूटा हुआ सामान)',
  },
  {
    id: 'Size / Fit Mismatch',
    labelEn: 'Size / Fit Mismatch',
    labelHi: 'Size / Fit Mismatch (साइज़ या फिटिंग की समस्या)',
  },
  {
    id: 'Wrong Item Delivered',
    labelEn: 'Wrong Item Delivered',
    labelHi: 'Wrong Item Delivered (गलत प्रोडक्ट चला गया)',
  },
  {
    id: 'Quality Not Satisfactory',
    labelEn: 'Quality Not Satisfactory',
    labelHi: 'Quality Not Satisfactory (क्वालिटी पसंद नहीं आई)',
  },
  {
    id: 'Expired / Near Expiry Stock',
    labelEn: 'Expired / Near Expiry Stock',
    labelHi: 'Expired / Near Expiry Stock (एक्सपायरी डेट की समस्या)',
  },
  {
    id: 'Customer Changed Mind',
    labelEn: 'Customer Changed Mind',
    labelHi: 'Customer Changed Mind (ग्राहक का मन बदल गया)',
  },
  {
    id: 'other',
    labelEn: 'Other (Specify Custom Reason)',
    labelHi: 'Other (अदर / अन्य कारण - खुद लिखें)',
  },
];

export const ReturnsView: React.FC = () => {
  const {
    business,
    language,
    invoices,
    purchases,
    salesReturns,
    purchaseReturns,
    processSalesReturn,
    processPurchaseReturn,
  } = useShop();
  const isHi = language === 'hi';

  // Top-most Switcher: 'sales' (Customer Sales Return) | 'purchases' (Supplier Sales Return)
  const [activeTab, setActiveTab] = useState<'sales' | 'purchases'>('sales');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState<'form' | 'review'>('form');

  // Selected Credit/Debit Note for viewing/printing
  const [viewingNote, setViewingNote] = useState<{
    type: 'sales' | 'purchase';
    data: SalesReturn | PurchaseReturn;
  } | null>(null);

  // =========================================================================
  // CUSTOMER SALES RETURN FORM STATE
  // =========================================================================
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>(invoices[0]?.id || '');
  const [invoiceSearchTerm, setInvoiceSearchTerm] = useState('');
  // Map of productId -> { selected: boolean, returnQty: number }
  const [selectedSalesItems, setSelectedSalesItems] = useState<
    Record<string, { selected: boolean; returnQty: number }>
  >({});
  const [refundMethod, setRefundMethod] = useState<'upi' | 'cash' | 'store_credit' | 'original'>(
    'upi'
  );
  const [reasonCategory, setReasonCategory] = useState<string>(COMMON_RETURN_REASONS[0].id);
  const [customReasonText, setCustomReasonText] = useState<string>('');

  // =========================================================================
  // SUPPLIER SALES / PURCHASE RETURN FORM STATE
  // =========================================================================
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string>(purchases[0]?.id || '');
  const [selectedPurchaseItems, setSelectedPurchaseItems] = useState<
    Record<string, { selected: boolean; returnQty: number }>
  >({});
  const [supplierRefundMode, setSupplierRefundMode] = useState<
    'khata_debit' | 'upi' | 'cash' | 'bank_transfer'
  >('khata_debit');

  // Listen to global Quick Add event to open Create Return directly
  useEffect(() => {
    const handleOpenFromQuickAdd = () => {
      openCreateReturnModal(activeTab);
    };
    window.addEventListener('vyaparise_open_create_return', handleOpenFromQuickAdd);
    return () => window.removeEventListener('vyaparise_open_create_return', handleOpenFromQuickAdd);
  }, [activeTab, invoices, purchases]);

  // Active Customer Invoice
  const activeInvoice = useMemo(
    () => invoices.find((i) => i.id === selectedInvoiceId) || invoices[0],
    [invoices, selectedInvoiceId]
  );

  // Initialize item selection when activeInvoice changes
  useEffect(() => {
    if (!activeInvoice) return;
    const initialMap: Record<string, { selected: boolean; returnQty: number }> = {};
    activeInvoice.items.forEach((item, idx) => {
      const key = item.productId || item.id || String(idx);
      initialMap[key] = {
        selected: idx === 0, // Select first product by default for quick return
        returnQty: 1,
      };
    });
    setSelectedSalesItems(initialMap);
  }, [activeInvoice?.id]);

  // Active Supplier Purchase Bill
  const activePurchase = useMemo(
    () => purchases.find((p) => p.id === selectedPurchaseId) || purchases[0],
    [purchases, selectedPurchaseId]
  );

  useEffect(() => {
    if (!activePurchase) return;
    const initialMap: Record<string, { selected: boolean; returnQty: number }> = {};
    activePurchase.items.forEach((item, idx) => {
      const key = item.productId || item.id || String(idx);
      initialMap[key] = {
        selected: idx === 0,
        returnQty: 1,
      };
    });
    setSelectedPurchaseItems(initialMap);
  }, [activePurchase?.id]);

  // Open Create Return Modal
  const openCreateReturnModal = (mode: 'sales' | 'purchases' = activeTab) => {
    playClickSound();
    triggerHaptic('light');
    setWizardStep('form');
    if (mode === 'sales' && invoices.length > 0 && !selectedInvoiceId) {
      setSelectedInvoiceId(invoices[0].id);
    }
    if (mode === 'purchases' && purchases.length > 0 && !selectedPurchaseId) {
      setSelectedPurchaseId(purchases[0].id);
    }
    setReasonCategory(COMMON_RETURN_REASONS[0].id);
    setCustomReasonText('');
    setIsCreateModalOpen(true);
  };

  // Computed Customer Return Summary
  const customerReturnCalculation = useMemo(() => {
    if (!activeInvoice) {
      return { items: [], totalQty: 0, taxableRefund: 0, taxRefund: 0, totalRefund: 0 };
    }
    const chosenItems: {
      productId: string;
      productName: string;
      billedQty: number;
      returnQty: number;
      unitPrice: number;
      taxRate: number;
      taxablePart: number;
      taxPart: number;
      total: number;
    }[] = [];

    activeInvoice.items.forEach((item, idx) => {
      const key = item.productId || item.id || String(idx);
      const state = selectedSalesItems[key];
      if (state?.selected && state.returnQty > 0) {
        const safeQty = Math.min(Math.max(1, state.returnQty), item.quantity);
        const effectiveUnitTotal =
          item.quantity > 0 ? roundMoney(item.total / item.quantity) : item.price;
        const effectiveUnitTaxable =
          item.quantity > 0
            ? roundMoney(item.taxableAmount / item.quantity)
            : roundMoney(effectiveUnitTotal / (1 + (item.gstRate || 0) / 100));
        const lineTotal = roundMoney(effectiveUnitTotal * safeQty);
        const lineTaxable = roundMoney(effectiveUnitTaxable * safeQty);
        const lineTax = roundMoney(Math.max(0, lineTotal - lineTaxable));

        chosenItems.push({
          productId: item.productId,
          productName: item.productName,
          billedQty: item.quantity,
          returnQty: safeQty,
          unitPrice: effectiveUnitTotal,
          taxRate: item.gstRate || 0,
          taxablePart: lineTaxable,
          taxPart: lineTax,
          total: lineTotal,
        });
      }
    });

    const totalQty = chosenItems.reduce((acc, i) => acc + i.returnQty, 0);
    const taxableRefund = roundMoney(chosenItems.reduce((acc, i) => acc + i.taxablePart, 0));
    const taxRefund = roundMoney(chosenItems.reduce((acc, i) => acc + i.taxPart, 0));
    const totalRefund = roundMoney(chosenItems.reduce((acc, i) => acc + i.total, 0));

    return { items: chosenItems, totalQty, taxableRefund, taxRefund, totalRefund };
  }, [activeInvoice, selectedSalesItems]);

  // Computed Supplier Return Summary
  const supplierReturnCalculation = useMemo(() => {
    if (!activePurchase) {
      return { items: [], totalQty: 0, totalRefund: 0 };
    }
    const chosenItems: {
      productId: string;
      productName: string;
      billedQty: number;
      returnQty: number;
      purchasePrice: number;
      total: number;
    }[] = [];

    activePurchase.items.forEach((item, idx) => {
      const key = item.productId || item.id || String(idx);
      const state = selectedPurchaseItems[key];
      if (state?.selected && state.returnQty > 0) {
        const safeQty = Math.min(Math.max(1, state.returnQty), item.quantity);
        const effectiveUnit =
          item.quantity > 0 ? roundMoney(item.total / item.quantity) : item.purchasePrice;
        const lineTotal = roundMoney(effectiveUnit * safeQty);

        chosenItems.push({
          productId: item.productId,
          productName: item.productName,
          billedQty: item.quantity,
          returnQty: safeQty,
          purchasePrice: effectiveUnit,
          total: lineTotal,
        });
      }
    });

    const totalQty = chosenItems.reduce((acc, i) => acc + i.returnQty, 0);
    const totalRefund = roundMoney(chosenItems.reduce((acc, i) => acc + i.total, 0));
    return { items: chosenItems, totalQty, totalRefund };
  }, [activePurchase, selectedPurchaseItems]);

  const resolvedReason =
    reasonCategory === 'other'
      ? customReasonText.trim() || 'Other (Custom Reason)'
      : reasonCategory;

  // Proceed to Return Handler (Customer Sales Return)
  const handleConfirmCustomerReturn = () => {
    if (!activeInvoice || customerReturnCalculation.items.length === 0) return;

    const createdReturn = processSalesReturn({
      invoiceId: activeInvoice.id,
      invoiceNo: activeInvoice.invoiceNo,
      customerId: activeInvoice.customerId,
      customerName: activeInvoice.customerName,
      date: new Date().toISOString(),
      items: customerReturnCalculation.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        returnQty: i.returnQty,
        unitPrice: i.unitPrice,
        taxRate: i.taxRate,
        total: i.total,
      })),
      totalRefund: customerReturnCalculation.totalRefund,
      refundMethod,
      reason: resolvedReason,
    });

    playSuccessStampSound();
    celebrateTaskCompletion(
      `Credit Note Created! ₹${customerReturnCalculation.totalRefund} refunded & +${customerReturnCalculation.totalQty} units restored.`
    );
    setIsCreateModalOpen(false);
    setViewingNote({ type: 'sales', data: createdReturn });
  };

  // Proceed to Return Handler (Supplier Sales Return)
  const handleConfirmSupplierReturn = () => {
    if (!activePurchase || supplierReturnCalculation.items.length === 0) return;

    const createdReturn = processPurchaseReturn({
      purchaseId: activePurchase.id,
      purchaseNo: activePurchase.purchaseNo,
      supplierId: activePurchase.supplierId,
      supplierName: activePurchase.supplierName,
      date: new Date().toISOString(),
      items: supplierReturnCalculation.items.map((i) => ({
        productId: i.productId,
        productName: i.productName,
        returnQty: i.returnQty,
        purchasePrice: i.purchasePrice,
        total: i.total,
      })),
      totalRefund: supplierReturnCalculation.totalRefund,
      reason: `${resolvedReason} [Mode: ${supplierRefundMode.toUpperCase().replace('_', ' ')}]`,
    });

    playSuccessStampSound();
    celebrateTaskCompletion(
      `Supplier Debit Note Created! ₹${supplierReturnCalculation.totalRefund} adjusted.`
    );
    setIsCreateModalOpen(false);
    setViewingNote({ type: 'purchase', data: createdReturn });
  };

  // Filtered Invoices for selector
  const filteredInvoicesList = useMemo(() => {
    if (!invoiceSearchTerm.trim()) return invoices;
    const q = invoiceSearchTerm.toLowerCase();
    return invoices.filter(
      (inv) =>
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone && inv.customerPhone.includes(q))
    );
  }, [invoices, invoiceSearchTerm]);

  // Filtered Returns History
  const filteredSalesReturns = useMemo(() => {
    if (!searchQuery.trim()) return salesReturns;
    const q = searchQuery.toLowerCase();
    return salesReturns.filter(
      (r) =>
        r.invoiceNo.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  }, [salesReturns, searchQuery]);

  const filteredPurchaseReturns = useMemo(() => {
    if (!searchQuery.trim()) return purchaseReturns;
    const q = searchQuery.toLowerCase();
    return purchaseReturns.filter(
      (r) =>
        r.purchaseNo.toLowerCase().includes(q) ||
        r.supplierName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.items.some((i) => i.productName.toLowerCase().includes(q))
    );
  }, [purchaseReturns, searchQuery]);

  // Totals for KPI Cards
  const totalSalesRefundAmount = salesReturns.reduce((s, r) => s + r.totalRefund, 0);
  const totalUnitsRestored = salesReturns.reduce(
    (s, r) => s + r.items.reduce((acc, i) => acc + i.returnQty, 0),
    0
  );
  const totalSupplierDebitAmount = purchaseReturns.reduce((s, r) => s + r.totalRefund, 0);

  return (
    <div className="vy-view-container space-y-5 sm:space-y-6 pb-16">
      {/* =====================================================================
          1. TOP-MOST SWITCHER: CUSTOMER SALES RETURN vs SUPPLIER SALES RETURN
      ===================================================================== */}
      <div className="p-2 sm:p-2.5 rounded-2xl bg-slate-100 dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shadow-2xs">
        <div className="grid grid-cols-2 gap-2 flex-1">
          <button
            type="button"
            onClick={() => {
              playClickSound();
              setActiveTab('sales');
            }}
            className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
              activeTab === 'sales'
                ? 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white shadow-md shadow-blue-500/20'
                : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800'
            }`}
          >
            <Users className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="text-left">
              <span className="block leading-tight">Customer Sales Return</span>
              <span
                className={`text-[10px] font-semibold block ${
                  activeTab === 'sales' ? 'text-blue-50' : 'text-slate-400'
                }`}
              >
                {isHi
                  ? `कस्टमर सेल्स रिटर्न • Credit Notes (${salesReturns.length})`
                  : `Customer Refunds & Credit Notes (${salesReturns.length})`}
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              playClickSound();
              setActiveTab('purchases');
            }}
            className={`flex items-center justify-center gap-2.5 py-3 px-4 rounded-xl text-xs sm:text-sm font-black transition cursor-pointer ${
              activeTab === 'purchases'
                ? 'bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white shadow-md shadow-blue-500/20'
                : 'bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200/70 dark:border-slate-800'
            }`}
          >
            <Truck className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            <div className="text-left">
              <span className="block leading-tight">Supplier Sales Return</span>
              <span
                className={`text-[10px] font-semibold block ${
                  activeTab === 'purchases' ? 'text-blue-50' : 'text-slate-400'
                }`}
              >
                {isHi
                  ? `सप्लायर सेल्स रिटर्न • Debit Notes (${purchaseReturns.length})`
                  : `Supplier Adjustments & Debit Notes (${purchaseReturns.length})`}
              </span>
            </div>
          </button>
        </div>
      </div>

      {/* =====================================================================
          2. PAGE HEADER & PRIMARY 'CREATE RETURN' ACTION BUTTON
      ===================================================================== */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#182026] p-5 rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#0984E3] dark:text-[#00CEC9]">
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {activeTab === 'sales'
                ? 'Customer Sales Return & Credit Note Portal'
                : 'Supplier Return & Debit Note Portal'}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
            {activeTab === 'sales'
              ? isHi
                ? 'Customer Sales Returns & Credit Notes (कस्टमर रिटर्न)'
                : 'Customer Sales Returns & Credit Notes'
              : isHi
              ? 'Supplier Sales Returns & Debit Notes (सप्लायर रिटर्न)'
              : 'Supplier Sales Returns & Debit Notes'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {activeTab === 'sales'
              ? 'Select an invoice, choose returned products & quantity, pick refund mode & reason, review and issue instant GST Credit Notes.'
              : 'Return defective or excess purchase stock to suppliers, automatically adjust inventory, and generate official Debit Notes.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openCreateReturnModal(activeTab)}
          className="flex items-center justify-center gap-2 px-5 py-3 bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:from-[#0770C2] hover:to-[#00B5B0] text-white text-xs sm:text-sm font-black rounded-2xl shadow-lg shadow-blue-500/25 transition active:scale-95 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
          <span>
            {activeTab === 'sales'
              ? isHi
                ? 'Create Return (क्रिएट रिटर्न)'
                : 'Create Return'
              : isHi
              ? 'Create Supplier Return (सप्लायर रिटर्न बनाएं)'
              : 'Create Supplier Return'}
          </span>
        </button>
      </div>

      {/* =====================================================================
          3. KPI SUMMARY CARDS
      ===================================================================== */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Customer Credit Notes Issued
            </p>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-1 font-mono">
              {formatCurrency(totalSalesRefundAmount)}
            </p>
            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
              {salesReturns.length} Customer Returns Processed
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-500/10 text-[#0984E3] flex items-center justify-center">
            <FileText className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Inventory Stock Restored
            </p>
            <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1 font-mono">
              +{totalUnitsRestored} Units
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Automatically added back to stock
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
            <Boxes className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-[#2A3642] flex items-center justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Supplier Debit Notes
            </p>
            <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 font-mono">
              {formatCurrency(totalSupplierDebitAmount)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {purchaseReturns.length} Supplier Returns Recorded
            </p>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
            <Truck className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. SEARCH & RETURNS REGISTER TABLE
      ===================================================================== */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-slate-200 dark:border-[#2A3642] shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
            {activeTab === 'sales' ? (
              <>
                <FileText className="w-4 h-4 text-[#0984E3]" />
                <span>Customer Sales Returns &amp; Credit Notes Register</span>
              </>
            ) : (
              <>
                <Truck className="w-4 h-4 text-[#0984E3]" />
                <span>Supplier Sales Returns &amp; Debit Notes Register</span>
              </>
            )}
          </h3>

          <div className="flex items-center gap-2.5">
            <div className="relative flex-1 sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search invoice, party, item..."
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white"
              />
            </div>

            <button
              type="button"
              onClick={() => openCreateReturnModal(activeTab)}
              className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Return</span>
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {activeTab === 'sales' ? (
            filteredSalesReturns.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-[#0984E3] flex items-center justify-center mx-auto">
                  <RotateCcw className="w-7 h-7" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                    No Customer Sales Returns Recorded Yet
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Click &ldquo;Create Return&rdquo; to select an invoice, choose products &amp; return quantity, pick refund mode, and generate a GST Credit Note.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openCreateReturnModal('sales')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-xs font-black shadow-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isHi ? 'Create Return (क्रिएट रिटर्न)' : 'Create Return'}</span>
                </button>
              </div>
            ) : (
              <>
                {/* Mobile Sales Returns List (sm:hidden) */}
                <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800 p-2 space-y-2">
                  {filteredSalesReturns.map((ret) => {
                    const totalUnits = ret.items.reduce((s, i) => s + i.returnQty, 0);
                    return (
                      <div key={ret.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                              CN-{ret.id.slice(-6).toUpperCase()}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Inv: {ret.invoiceNo} • {formatDate(ret.date)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-black text-sm text-rose-600 block">
                              {formatCurrency(ret.totalRefund)}
                            </span>
                            <span className="text-[10px] text-emerald-600 font-bold">
                              +{totalUnits} returned
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 dark:border-slate-800 text-[11px]">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                            {ret.customerName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewingNote({ type: 'sales', data: ret })}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-[#0984E3] font-bold text-[10.5px] cursor-pointer"
                          >
                            Credit Note →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Sales Returns Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-4">Credit Note / Date</th>
                        <th className="py-3 px-4">Invoice #</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4">Returned Products</th>
                        <th className="py-3 px-4 text-center">Return Qty</th>
                        <th className="py-3 px-4 text-right">Refund Amount</th>
                        <th className="py-3 px-4 text-center">Refund Mode</th>
                        <th className="py-3 px-4">Reason</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredSalesReturns.map((ret) => {
                        const totalUnits = ret.items.reduce((s, i) => s + i.returnQty, 0);
                        return (
                          <tr
                            key={ret.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition"
                          >
                            <td className="py-3 px-4">
                              <span className="font-mono font-bold text-slate-900 dark:text-white block">
                                CN-{ret.id.slice(-6).toUpperCase()}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {formatDate(ret.date)}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-[#0984E3]">
                              {ret.invoiceNo}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                              {ret.customerName}
                            </td>
                            <td className="py-3 px-4">
                              <div className="space-y-0.5">
                                {ret.items.map((item, idx) => (
                                  <p key={idx} className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                    {item.productName}{' '}
                                    <span className="text-[10px] text-slate-400">
                                      (x{item.returnQty})
                                    </span>
                                  </p>
                                ))}
                              </div>
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-emerald-600">
                              +{totalUnits} units
                            </td>
                            <td className="py-3 px-4 text-right font-black text-rose-600 font-mono">
                              {formatCurrency(ret.totalRefund)}
                            </td>
                            <td className="py-3 px-4 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                                {ret.refundMethod.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400 max-w-[180px] truncate">
                              {ret.reason}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setViewingNote({ type: 'sales', data: ret })}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#0984E3] hover:text-white text-slate-700 dark:text-slate-300 font-bold text-[11px] transition cursor-pointer"
                              >
                                Credit Note
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )
          ) : filteredPurchaseReturns.length === 0 ? (
            <div className="py-14 text-center space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center mx-auto">
                <Truck className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  No Supplier Sales / Purchase Returns Recorded
                </p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Select a supplier purchase bill to return damaged, expired, or excess stock and issue a Supplier Debit Note.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCreateReturnModal('purchases')}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-xs font-black shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isHi ? 'Create Supplier Return (सप्लायर रिटर्न बनाएं)' : 'Create Supplier Return'}</span>
              </button>
            </div>
          ) : (
              <>
                {/* Mobile Purchase Returns List (sm:hidden) */}
                <div className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800 p-2 space-y-2">
                  {filteredPurchaseReturns.map((ret) => {
                    const totalUnits = ret.items.reduce((s, i) => s + i.returnQty, 0);
                    return (
                      <div key={ret.id} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-800 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono font-bold text-xs text-slate-900 dark:text-white">
                              DN-{ret.id.slice(-6).toUpperCase()}
                            </span>
                            <span className="text-[10px] text-slate-400 block font-mono">
                              Bill: {ret.purchaseNo} • {formatDate(ret.date)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="font-mono font-black text-sm text-emerald-600 block">
                              {formatCurrency(ret.totalRefund)}
                            </span>
                            <span className="text-[10px] text-amber-600 font-bold">
                              -{totalUnits} returned
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-200/60 dark:border-slate-800 text-[11px]">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                            {ret.supplierName}
                          </span>
                          <button
                            type="button"
                            onClick={() => setViewingNote({ type: 'purchase', data: ret })}
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 font-bold text-[10.5px] cursor-pointer"
                          >
                            Debit Note →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Purchase Returns Table */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="py-3 px-4">Debit Note / Date</th>
                        <th className="py-3 px-4">Purchase Bill #</th>
                        <th className="py-3 px-4">Supplier</th>
                        <th className="py-3 px-4">Returned Products</th>
                        <th className="py-3 px-4 text-center">Return Qty</th>
                        <th className="py-3 px-4 text-right">Debit Amount</th>
                        <th className="py-3 px-4">Reason &amp; Mode</th>
                        <th className="py-3 px-4 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {filteredPurchaseReturns.map((ret) => {
                        const totalUnits = ret.items.reduce((s, i) => s + i.returnQty, 0);
                        return (
                          <tr
                            key={ret.id}
                            className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition"
                          >
                            <td className="py-3 px-4">
                              <span className="font-mono font-bold text-slate-900 dark:text-white block">
                                DN-{ret.id.slice(-6).toUpperCase()}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                {formatDate(ret.date)}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-[#0984E3]">
                              {ret.purchaseNo}
                            </td>
                            <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                              {ret.supplierName}
                            </td>
                            <td className="py-3 px-4">
                              {ret.items.map((item, idx) => (
                                <p key={idx} className="text-xs font-medium text-slate-700 dark:text-slate-300">
                                  {item.productName} (x{item.returnQty})
                                </p>
                              ))}
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-amber-600">
                              -{totalUnits} units
                            </td>
                            <td className="py-3 px-4 text-right font-black text-emerald-600 font-mono">
                              {formatCurrency(ret.totalRefund)}
                            </td>
                            <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                              {ret.reason}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setViewingNote({ type: 'purchase', data: ret })}
                                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-[#0984E3] hover:text-white text-slate-700 dark:text-slate-300 font-bold text-[11px] transition cursor-pointer"
                              >
                                Debit Note
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
          )}
        </div>
      </div>

      {/* =====================================================================
          5. CREATE RETURN MODAL (STEP 1: CONFIGURE -> STEP 2: FINAL REVIEW -> PROCEED TO RETURN)
      ===================================================================== */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-2xl bg-white dark:bg-[#182026] rounded-3xl shadow-2xl border border-slate-200 dark:border-[#2A3642] overflow-hidden flex flex-col max-h-[92vh] animate-modal-pop">
            {/* Modal Header */}
            <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-[#0984E3]/10 via-[#00CEC9]/10 to-transparent border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-sm">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                    {activeTab === 'sales'
                      ? isHi
                        ? 'Create Customer Sales Return (कस्टमर रिटर्न बनाएं)'
                        : 'Create Customer Sales Return'
                      : isHi
                      ? 'Create Supplier Sales Return (सप्लायर रिटर्न बनाएं)'
                      : 'Create Supplier Sales Return'}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {wizardStep === 'form'
                      ? 'Step 1 of 2: Select Invoice, Products, Return Quantity, Refund Mode & Reason'
                      : 'Step 2 of 2: Final Review & Proceed to Return'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Step Indicator Bar */}
            <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3 text-xs font-bold">
              <button
                type="button"
                onClick={() => setWizardStep('form')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition cursor-pointer ${
                  wizardStep === 'form'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                  1
                </span>
                <span>{isHi ? 'Return Details (विवरण चुनें)' : 'Return Details'}</span>
              </button>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                disabled={
                  activeTab === 'sales'
                    ? customerReturnCalculation.items.length === 0
                    : supplierReturnCalculation.items.length === 0
                }
                onClick={() => setWizardStep('review')}
                className={`flex items-center gap-1.5 px-3 py-1 rounded-xl transition cursor-pointer disabled:opacity-40 ${
                  wizardStep === 'review'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-slate-500 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                }`}
              >
                <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                  2
                </span>
                <span>{isHi ? 'Final Review (फाइनल रिव्यू)' : 'Final Review'}</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5 flex-1">
              {activeTab === 'sales' ? (
                wizardStep === 'form' ? (
                  <>
                    {/* 1. SELECT INVOICE */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {isHi ? '1. Select Invoice (सेलेक्ट इनवॉइस) *' : '1. Select Invoice *'}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div className="relative sm:col-span-1">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={invoiceSearchTerm}
                            onChange={(e) => setInvoiceSearchTerm(e.target.value)}
                            placeholder="Filter invoice # or name..."
                            className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                          />
                        </div>
                        <select
                          value={selectedInvoiceId}
                          onChange={(e) => setSelectedInvoiceId(e.target.value)}
                          className="sm:col-span-2 w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                        >
                          {filteredInvoicesList.map((inv) => (
                            <option key={inv.id} value={inv.id}>
                              {inv.invoiceNo} — {inv.customerName} ({formatCurrency(inv.grandTotal)} •{' '}
                              {formatDate(inv.invoiceDate)})
                            </option>
                          ))}
                        </select>
                      </div>

                      {activeInvoice && (
                        <div className="p-3 rounded-xl bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-900/50 flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div>
                            <span className="text-slate-500">Customer:</span>{' '}
                            <strong className="text-slate-900 dark:text-white">
                              {activeInvoice.customerName}
                            </strong>{' '}
                            {activeInvoice.customerPhone && (
                              <span className="text-slate-500">({activeInvoice.customerPhone})</span>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span>
                              <span className="text-slate-500">Invoice Total:</span>{' '}
                              <strong className="font-mono text-[#0984E3]">
                                {formatCurrency(activeInvoice.grandTotal)}
                              </strong>
                            </span>
                            <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-bold uppercase">
                              {activeInvoice.paymentMethod}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 2. SELECT PRODUCTS & 3. RETURN QUANTITY (सेलेक्ट प्रोडक्ट्स और रिटर्न क्वांटिटी) */}
                    {activeInvoice && (
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between">
                          <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                            {isHi
                              ? '2. Select Products & 3. Return Quantity (सेलेक्ट प्रोडक्ट्स व रिटर्न क्वांटिटी) *'
                              : '2. Select Products & 3. Return Quantity *'}
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              const allSelected = activeInvoice.items.every((item, idx) => {
                                const k = item.productId || item.id || String(idx);
                                return selectedSalesItems[k]?.selected;
                              });
                              const next: Record<string, { selected: boolean; returnQty: number }> =
                                {};
                              activeInvoice.items.forEach((item, idx) => {
                                const k = item.productId || item.id || String(idx);
                                next[k] = {
                                  selected: !allSelected,
                                  returnQty: selectedSalesItems[k]?.returnQty || 1,
                                };
                              });
                              setSelectedSalesItems(next);
                            }}
                            className="text-[11px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                          >
                            Select / Deselect All
                          </button>
                        </div>

                        <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                          {activeInvoice.items.map((item, idx) => {
                            const key = item.productId || item.id || String(idx);
                            const itemState = selectedSalesItems[key] || {
                              selected: false,
                              returnQty: 1,
                            };
                            const netUnit =
                              item.quantity > 0
                                ? roundMoney(item.total / item.quantity)
                                : item.price;
                            const lineRefund = roundMoney(netUnit * itemState.returnQty);

                            return (
                              <div
                                key={key}
                                className={`p-3 rounded-2xl border transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                  itemState.selected
                                    ? 'border-[#0984E3] bg-blue-50/30 dark:bg-blue-950/20'
                                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 opacity-75'
                                }`}
                              >
                                <label className="flex items-start gap-3 cursor-pointer flex-1">
                                  <input
                                    type="checkbox"
                                    checked={itemState.selected}
                                    onChange={(e) =>
                                      setSelectedSalesItems((prev) => ({
                                        ...prev,
                                        [key]: {
                                          selected: e.target.checked,
                                          returnQty: prev[key]?.returnQty || 1,
                                        },
                                      }))
                                    }
                                    className="mt-1 w-4 h-4 rounded text-[#0984E3] focus:ring-[#0984E3]"
                                  />
                                  <div className="space-y-0.5">
                                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                                      {item.productName}
                                    </p>
                                    <p className="text-[11px] text-slate-500">
                                      Billed Qty: <strong>{item.quantity} {item.unit || 'PCS'}</strong> • Net Rate:{' '}
                                      <strong className="text-emerald-600 dark:text-emerald-400">
                                        {formatCurrency(netUnit)}
                                      </strong>{' '}
                                      (GST {item.gstRate}%)
                                    </p>
                                  </div>
                                </label>

                                {/* Return Quantity Stepper */}
                                {itemState.selected && (
                                  <div className="flex items-center justify-between sm:justify-end gap-3 pl-7 sm:pl-0">
                                    <div className="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl p-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedSalesItems((prev) => ({
                                            ...prev,
                                            [key]: {
                                              ...itemState,
                                              returnQty: Math.max(1, itemState.returnQty - 1),
                                            },
                                          }))
                                        }
                                        className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                                      >
                                        <Minus className="w-3 h-3" />
                                      </button>
                                      <input
                                        type="number"
                                        min={1}
                                        max={item.quantity}
                                        value={itemState.returnQty}
                                        onChange={(e) => {
                                          const val = Math.min(
                                            item.quantity,
                                            Math.max(1, Number(e.target.value) || 1)
                                          );
                                          setSelectedSalesItems((prev) => ({
                                            ...prev,
                                            [key]: { ...itemState, returnQty: val },
                                          }));
                                        }}
                                        className="w-10 text-center text-xs font-black bg-transparent text-slate-900 dark:text-white focus:outline-hidden"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setSelectedSalesItems((prev) => ({
                                            ...prev,
                                            [key]: {
                                              ...itemState,
                                              returnQty: Math.min(
                                                item.quantity,
                                                itemState.returnQty + 1
                                              ),
                                            },
                                          }))
                                        }
                                        className="w-6 h-6 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    </div>

                                    <div className="text-right min-w-[76px]">
                                      <span className="text-[10px] text-slate-400 block">
                                        Refund
                                      </span>
                                      <span className="text-xs font-black font-mono text-rose-600 dark:text-rose-400">
                                        {formatCurrency(lineRefund)}
                                      </span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 4. REFUND MODE */}
                    <div className="space-y-2">
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {isHi ? '4. Select Refund Mode (रिफंड मोड चुनें) *' : '4. Select Refund Mode *'}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {[
                          {
                            id: 'upi',
                            label: 'UPI Refund',
                            sub: isHi ? 'यूपीआई ट्रांसफर' : 'Instant UPI transfer',
                            icon: CreditCard,
                          },
                          {
                            id: 'cash',
                            label: 'Cash Refund',
                            sub: isHi ? 'नकद रिफंड' : 'Counter cash payout',
                            icon: Banknote,
                          },
                          {
                            id: 'store_credit',
                            label: 'Store Credit / Khata',
                            sub: isHi ? 'खाता में एडजस्ट' : 'Adjust customer ledger',
                            icon: BookOpen,
                          },
                          {
                            id: 'original',
                            label: 'Original Mode',
                            sub: isHi ? 'मूल पेमेंट मोड' : 'Same as invoice mode',
                            icon: Wallet,
                          },
                        ].map((mode) => {
                          const Icon = mode.icon;
                          const isSelected = refundMethod === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => setRefundMethod(mode.id as any)}
                              className={`p-3 rounded-2xl border text-left transition flex flex-col justify-between gap-1.5 cursor-pointer ${
                                isSelected
                                  ? 'border-[#0984E3] bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] shadow-2xs'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <Icon className="w-4 h-4" />
                                {isSelected && <CheckCircle2 className="w-4 h-4 text-[#0984E3]" />}
                              </div>
                              <div>
                                <p className="text-xs font-bold leading-tight">{mode.label}</p>
                                <p className="text-[10px] text-slate-400">{mode.sub}</p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 5. REASON FOR RETURN */}
                    <div className="space-y-2.5">
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {isHi ? '5. Reason for Return (रीजन फॉर रिटर्न) *' : '5. Reason for Return *'}
                      </label>
                      <select
                        value={reasonCategory}
                        onChange={(e) => setReasonCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        {COMMON_RETURN_REASONS.map((r) => (
                          <option key={r.id} value={r.id}>
                            {isHi ? r.labelHi : r.labelEn}
                          </option>
                        ))}
                      </select>

                      {/* Quick Select Reason Chips including 'Other' */}
                      <div className="flex flex-wrap gap-1.5">
                        {COMMON_RETURN_REASONS.map((r) => {
                          const active = reasonCategory === r.id;
                          return (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => setReasonCategory(r.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                                active
                                  ? 'bg-[#0984E3] text-white'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                              }`}
                            >
                              {r.id === 'other' ? (isHi ? 'Other (अदर)' : 'Other') : r.id}
                            </button>
                          );
                        })}
                      </div>

                      {reasonCategory === 'other' && (
                        <div className="pt-1 animate-in fade-in">
                          <label className="block text-[11px] font-bold text-[#0984E3] mb-1">
                            {isHi ? 'Specify Other Reason (अन्य कारण यहाँ लिखें) *' : 'Specify Other Reason *'}
                          </label>
                          <input
                            type="text"
                            required
                            value={customReasonText}
                            onChange={(e) => setCustomReasonText(e.target.value)}
                            placeholder="Type specific reason for return..."
                            className="w-full px-3.5 py-2 text-xs rounded-xl border-2 border-[#0984E3] bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"
                          />
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* STEP 2: FINAL REVIEW FOR CUSTOMER SALES RETURN */
                  <div className="space-y-4 animate-in fade-in">
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-500/10 via-cyan-500/10 to-emerald-500/10 border border-[#0984E3]/30 flex items-center justify-between">
                      <div className="space-y-0.5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-[#0984E3] dark:text-[#00CEC9]">
                          {isHi ? 'FINAL REVIEW • फाइनल रिव्यू' : 'FINAL REVIEW'}
                        </span>
                        <h4 className="text-base font-black text-slate-900 dark:text-white">
                          Invoice #{activeInvoice?.invoiceNo} — {activeInvoice?.customerName}
                        </h4>
                        <p className="text-xs text-slate-500">
                          Verify returned items, quantities, and refund mode before clicking Proceed to Return.
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-bold uppercase text-slate-400 block">
                          Total Credit Note Refund
                        </span>
                        <span className="text-2xl font-black font-mono text-rose-600 dark:text-rose-400">
                          {formatCurrency(customerReturnCalculation.totalRefund)}
                        </span>
                      </div>
                    </div>

                    {/* Selected Products Review Table */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-500">
                          <tr>
                            <th className="py-2.5 px-3">Product</th>
                            <th className="py-2.5 px-3 text-center">Return Qty</th>
                            <th className="py-2.5 px-3 text-right">Net Unit Rate</th>
                            <th className="py-2.5 px-3 text-right">Total Refund</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {customerReturnCalculation.items.map((item, i) => (
                            <tr key={i}>
                              <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                                {item.productName}
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-emerald-600">
                                +{item.returnQty} Restored
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono">
                                {formatCurrency(item.unitPrice)}
                              </td>
                              <td className="py-2.5 px-3 text-right font-black font-mono text-slate-900 dark:text-white">
                                {formatCurrency(item.total)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Summary Details Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Taxable Reversal
                        </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatCurrency(customerReturnCalculation.taxableRefund)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          GST Tax Reversal
                        </span>
                        <span className="font-mono font-bold text-slate-800 dark:text-slate-200">
                          {formatCurrency(customerReturnCalculation.taxRefund)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Refund Mode
                        </span>
                        <span className="font-bold uppercase text-[#0984E3]">
                          {refundMethod.replace('_', ' ')}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Return Reason
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200 truncate block">
                          {resolvedReason}
                        </span>
                      </div>
                    </div>
                  </div>
                )
              ) : /* SUPPLIER SALES / PURCHASE RETURN FLOW */
              wizardStep === 'form' ? (
                <>
                  {/* 1. SELECT PURCHASE BILL */}
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {isHi ? '1. Select Supplier Purchase Bill (सप्लायर बिल चुनें) *' : '1. Select Supplier Purchase Bill *'}
                    </label>
                    <select
                      value={selectedPurchaseId}
                      onChange={(e) => setSelectedPurchaseId(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      {purchases.map((pur) => (
                        <option key={pur.id} value={pur.id}>
                          {pur.purchaseNo} — {pur.supplierName} ({formatCurrency(pur.grandTotal)})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* 2. SELECT PRODUCTS & 3. RETURN QUANTITY */}
                  {activePurchase && (
                    <div className="space-y-2">
                      <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        {isHi ? '2. Select Products & 3. Return Quantity (प्रोडक्ट्स और क्वांटिटी) *' : '2. Select Products & 3. Return Quantity *'}
                      </label>
                      <div className="space-y-2 max-h-52 overflow-y-auto">
                        {activePurchase.items.map((item, idx) => {
                          const key = item.productId || item.id || String(idx);
                          const itemState = selectedPurchaseItems[key] || {
                            selected: false,
                            returnQty: 1,
                          };
                          const unitRate =
                            item.quantity > 0
                              ? roundMoney(item.total / item.quantity)
                              : item.purchasePrice;

                          return (
                            <div
                              key={key}
                              className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                                itemState.selected
                                  ? 'border-[#0984E3] bg-blue-50/30 dark:bg-blue-950/20'
                                  : 'border-slate-200 dark:border-slate-800 opacity-75'
                              }`}
                            >
                              <label className="flex items-center gap-3 cursor-pointer flex-1">
                                <input
                                  type="checkbox"
                                  checked={itemState.selected}
                                  onChange={(e) =>
                                    setSelectedPurchaseItems((prev) => ({
                                      ...prev,
                                      [key]: {
                                        selected: e.target.checked,
                                        returnQty: prev[key]?.returnQty || 1,
                                      },
                                    }))
                                  }
                                  className="w-4 h-4 rounded text-[#0984E3]"
                                />
                                <div>
                                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                                    {item.productName}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    Purchased Qty: {item.quantity} • Rate: {formatCurrency(unitRate)}
                                  </p>
                                </div>
                              </label>

                              {itemState.selected && (
                                <input
                                  type="number"
                                  min={1}
                                  max={item.quantity}
                                  value={itemState.returnQty}
                                  onChange={(e) =>
                                    setSelectedPurchaseItems((prev) => ({
                                      ...prev,
                                      [key]: {
                                        ...itemState,
                                        returnQty: Math.min(
                                          item.quantity,
                                          Math.max(1, Number(e.target.value) || 1)
                                        ),
                                      },
                                    }))
                                  }
                                  className="w-16 px-2 py-1 text-center text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 4. REFUND / ADJUSTMENT MODE */}
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {isHi ? '4. Refund / Adjustment Mode (रिफंड मोड) *' : '4. Refund / Adjustment Mode *'}
                    </label>
                    <select
                      value={supplierRefundMode}
                      onChange={(e) => setSupplierRefundMode(e.target.value as any)}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="khata_debit">Adjust Supplier Ledger / Khata Balance</option>
                      <option value="upi">UPI Refund from Supplier</option>
                      <option value="bank_transfer">Bank Transfer / NEFT</option>
                      <option value="cash">Cash Settlement</option>
                    </select>
                  </div>

                  {/* 5. REASON FOR RETURN */}
                  <div className="space-y-2">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                      {isHi ? '5. Reason for Return (रीजन फॉर रिटर्न) *' : '5. Reason for Return *'}
                    </label>
                    <select
                      value={reasonCategory}
                      onChange={(e) => setReasonCategory(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      {COMMON_RETURN_REASONS.map((r) => (
                        <option key={r.id} value={r.id}>
                          {isHi ? r.labelHi : r.labelEn}
                        </option>
                      ))}
                    </select>
                    {reasonCategory === 'other' && (
                      <input
                        type="text"
                        required
                        value={customReasonText}
                        onChange={(e) => setCustomReasonText(e.target.value)}
                        placeholder="Specify custom supplier return reason..."
                        className="w-full px-3.5 py-2 text-xs rounded-xl border-2 border-[#0984E3] bg-white dark:bg-slate-800"
                      />
                    )}
                  </div>
                </>
              ) : (
                /* STEP 2: FINAL REVIEW FOR SUPPLIER RETURN */
                <div className="space-y-4 animate-in fade-in">
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-widest text-amber-600">
                        {isHi ? 'FINAL REVIEW • सप्लायर रिटर्न फाइनल रिव्यू' : 'FINAL REVIEW'}
                      </span>
                      <h4 className="text-base font-black text-slate-900 dark:text-white">
                        Bill #{activePurchase?.purchaseNo} — {activePurchase?.supplierName}
                      </h4>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-bold uppercase text-slate-400 block">
                        Total Debit Note Value
                      </span>
                      <span className="text-2xl font-black font-mono text-emerald-600">
                        {formatCurrency(supplierReturnCalculation.totalRefund)}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="py-2.5 px-3">Product</th>
                          <th className="py-2.5 px-3 text-center">Return Qty</th>
                          <th className="py-2.5 px-3 text-right">Purchase Rate</th>
                          <th className="py-2.5 px-3 text-right">Total Debit</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {supplierReturnCalculation.items.map((item, i) => (
                          <tr key={i}>
                            <td className="py-2.5 px-3 font-bold">{item.productName}</td>
                            <td className="py-2.5 px-3 text-center font-bold text-amber-600">
                              -{item.returnQty} units
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono">
                              {formatCurrency(item.purchasePrice)}
                            </td>
                            <td className="py-2.5 px-3 text-right font-black font-mono">
                              {formatCurrency(item.total)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer: Live Summary + Final Review / Proceed to Return CTA */}
            <div className="px-5 sm:px-6 py-4 bg-slate-50 dark:bg-slate-900/90 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <span className="text-slate-500">Selected Return Value:</span>{' '}
                <strong className="text-base font-black font-mono text-[#0984E3] dark:text-[#00CEC9]">
                  {formatCurrency(
                    activeTab === 'sales'
                      ? customerReturnCalculation.totalRefund
                      : supplierReturnCalculation.totalRefund
                  )}
                </strong>{' '}
                <span className="text-[11px] text-slate-400">
                  (
                  {activeTab === 'sales'
                    ? `${customerReturnCalculation.totalQty} units`
                    : `${supplierReturnCalculation.totalQty} units`}
                  )
                </span>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                {wizardStep === 'review' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setWizardStep('form')}
                      className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Edit Details</span>
                    </button>
                    <button
                      type="button"
                      onClick={
                        activeTab === 'sales'
                          ? handleConfirmCustomerReturn
                          : handleConfirmSupplierReturn
                      }
                      className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:from-[#0770C2] hover:to-[#00B5B0] text-white text-xs sm:text-sm font-black shadow-lg shadow-blue-500/25 flex items-center gap-2 transition active:scale-95 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isHi ? 'Proceed to Return (प्रोसीड टू रिटर्न)' : 'Proceed to Return'}</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsCreateModalOpen(false)}
                      className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={
                        (activeTab === 'sales'
                          ? customerReturnCalculation.items.length === 0
                          : supplierReturnCalculation.items.length === 0) ||
                        (reasonCategory === 'other' && !customReasonText.trim())
                      }
                      onClick={() => {
                        playClickSound();
                        setWizardStep('review');
                      }}
                      className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] disabled:opacity-40 text-white text-xs sm:text-sm font-black shadow-md flex items-center gap-2 transition active:scale-95 cursor-pointer"
                    >
                      <span>{isHi ? 'Final Review (फाइनल रिव्यू देखें)' : 'Final Review'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          6. PRINTABLE CREDIT NOTE / DEBIT NOTE VOUCHER MODAL
      ===================================================================== */}
      {viewingNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-xs animate-in fade-in">
          <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0984E3]" />
                <span className="text-sm font-black text-slate-900 dark:text-white">
                  {viewingNote.type === 'sales'
                    ? 'Official GST Credit Note'
                    : 'Official Supplier Debit Note'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const noteNo = `${viewingNote.type === 'sales' ? 'CN' : 'DN'}-${viewingNote.data.id.slice(-6).toUpperCase()}`;
                    const partyName =
                      viewingNote.type === 'sales'
                        ? (viewingNote.data as SalesReturn).customerName
                        : (viewingNote.data as PurchaseReturn).supplierName;
                    const refNo =
                      viewingNote.type === 'sales'
                        ? (viewingNote.data as SalesReturn).invoiceNo
                        : (viewingNote.data as PurchaseReturn).purchaseNo;
                    const html = generateReturnNotePdfHtml(
                      {
                        id: viewingNote.data.id,
                        type: viewingNote.type,
                        noteNo,
                        date: viewingNote.data.date,
                        partyName,
                        referenceNo: refNo,
                        reason: viewingNote.data.reason,
                        items: viewingNote.data.items,
                        totalRefund: viewingNote.data.totalRefund,
                      },
                      business
                    );
                    exportHtmlDocumentAsPdf(html, `${noteNo}_VYAPARRISE`);
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Download PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingNote(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4 text-xs text-slate-800 dark:text-slate-200">
              <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-black uppercase text-slate-900 dark:text-white">
                    {business.name}
                  </h3>
                  <p className="text-slate-500">{business.address}, {business.city}</p>
                  {business.gstin && (
                    <p className="font-mono font-bold text-[11px] mt-0.5">
                      GSTIN: {business.gstin}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <span className="px-2.5 py-1 rounded-lg bg-[#0984E3] text-white font-black text-[11px] uppercase">
                    {viewingNote.type === 'sales' ? 'CREDIT NOTE' : 'DEBIT NOTE'}
                  </span>
                  <p className="font-mono font-bold mt-1.5">
                    #{viewingNote.type === 'sales' ? 'CN' : 'DN'}-
                    {viewingNote.data.id.slice(-6).toUpperCase()}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Date: {formatDate(viewingNote.data.date)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Party Name
                  </span>
                  <strong className="text-sm text-slate-900 dark:text-white">
                    {viewingNote.type === 'sales'
                      ? (viewingNote.data as SalesReturn).customerName
                      : (viewingNote.data as PurchaseReturn).supplierName}
                  </strong>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase font-bold text-slate-400 block">
                    Original Reference
                  </span>
                  <strong className="font-mono text-sm text-[#0984E3]">
                    {viewingNote.type === 'sales'
                      ? (viewingNote.data as SalesReturn).invoiceNo
                      : (viewingNote.data as PurchaseReturn).purchaseNo}
                  </strong>
                </div>
              </div>

              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700 text-[10px] uppercase text-slate-400">
                    <th className="py-2">Product</th>
                    <th className="py-2 text-center">Return Qty</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {viewingNote.data.items.map((item, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 font-bold">{item.productName}</td>
                      <td className="py-2.5 text-center font-bold">{item.returnQty}</td>
                      <td className="py-2.5 text-right font-mono font-bold">
                        {formatCurrency(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Reason
                  </span>
                  <span className="font-semibold">{viewingNote.data.reason}</span>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">
                    Total Note Value
                  </span>
                  <span className="text-xl font-black font-mono text-[#0984E3]">
                    {formatCurrency(viewingNote.data.totalRefund)}
                  </span>
                </div>
              </div>

              <VyaparisePdfFooter />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
