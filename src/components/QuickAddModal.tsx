import React, { useState } from 'react';
import {
  X,
  FilePlus,
  PackagePlus,
  UserPlus,
  Truck,
  Receipt,
  Wallet,
  ShoppingCart,
  Boxes,
  RotateCcw,
  FileSpreadsheet,
  ArrowRight,
  Plus,
  Trash2,
  LifeBuoy,
} from 'lucide-react';
import { useShop, AppView } from '../context/ShopContext';
import { INDIAN_STATES, formatCurrency } from '../utils/formatters';
import { computeLineItem } from '../utils/billingCalculator';
import { celebrateTaskCompletion, playClickSound } from '../utils/motion';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onOpenAddProduct?: () => void;
}

export const QuickAddModal: React.FC<Props> = ({ isOpen, onClose, onOpenAddProduct }) => {
  const {
    setActiveView,
    addCustomer,
    addSupplier,
    addExpense,
    adjustStock,
    createQuotation,
    products,
    customers,
    quotations,
    business,
  } = useShop();

  // Sub-modal states
  const [modalType, setModalType] = useState<
    'menu' | 'quotation' | 'customer' | 'supplier' | 'expense' | 'stock_adj'
  >('menu');

  // Quick Quotation form state
  const [qtnDocType, setQtnDocType] = useState<'quotation' | 'estimate' | 'proforma'>('quotation');
  const [qtnCustId, setQtnCustId] = useState('');
  const [qtnWalkInName, setQtnWalkInName] = useState('');
  const [qtnWalkInPhone, setQtnWalkInPhone] = useState('');
  const [qtnValidityDays, setQtnValidityDays] = useState(15);
  const [qtnSubject, setQtnSubject] = useState('');
  const [qtnProductId, setQtnProductId] = useState('');
  const [qtnQty, setQtnQty] = useState<number>(1);
  const [qtnDiscountPct, setQtnDiscountPct] = useState<number>(0);
  const [qtnNotes, setQtnNotes] = useState('');

  // Customer form
  const [custName, setCustName] = useState('');
  const [custPhone, setCustPhone] = useState('');
  const [custGstin, setCustGstin] = useState('');
  const [custAddress, setCustAddress] = useState('');
  const [custCreditLimit, setCustCreditLimit] = useState(10000);

  // Supplier form
  const [supBizName, setSupBizName] = useState('');
  const [supOwnerName, setSupOwnerName] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supGstin, setSupGstin] = useState('');
  const [supCity, setSupCity] = useState('');

  // Expense form
  const [expTitle, setExpTitle] = useState('');
  const [expAmount, setExpAmount] = useState<number | ''>('');
  const [expCategory, setExpCategory] = useState<any>('Other');
  const [expMethod, setExpMethod] = useState<any>('upi');

  // Stock Adjustment form
  const [adjProductId, setAdjProductId] = useState('');
  const [adjQty, setAdjQty] = useState<number | ''>('');
  const [adjType, setAdjType] = useState<any>('adjustment');
  const [adjReason, setAdjReason] = useState('');

  if (!isOpen) return null;

  const handleResetAndClose = () => {
    setModalType('menu');
    onClose();
  };

  const handleCreateCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!custName || !custPhone) return;
    addCustomer({
      name: custName,
      phone: custPhone,
      gstin: custGstin,
      address: custAddress,
      creditLimit: Number(custCreditLimit) || 10000,
      outstandingBalance: 0,
      totalPurchases: 0,
      totalOrdersCount: 0,
    });
    celebrateTaskCompletion('Customer added successfully!');
    setCustName('');
    setCustPhone('');
    setCustGstin('');
    handleResetAndClose();
  };

  const handleCreateSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supBizName || !supPhone) return;
    addSupplier({
      businessName: supBizName,
      ownerName: supOwnerName,
      phone: supPhone,
      gstin: supGstin,
      city: supCity,
      outstandingBalance: 0,
      totalPurchases: 0,
    });
    celebrateTaskCompletion('Supplier registered!');
    setSupBizName('');
    setSupPhone('');
    handleResetAndClose();
  };

  const handleCreateExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!expTitle || !expAmount) return;
    addExpense({
      title: expTitle,
      amount: Number(expAmount),
      category: expCategory,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: expMethod,
    });
    celebrateTaskCompletion('Expense recorded!');
    setExpTitle('');
    setExpAmount('');
    handleResetAndClose();
  };

  const handleStockAdj = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjProductId || !adjQty) return;
    const qtyNum = Number(adjQty);
    const multiplier = adjType === 'damaged' || adjType === 'expired' ? -1 : 1;
    adjustStock(adjProductId, qtyNum * multiplier, adjType, adjReason || 'Quick Adjustment');
    celebrateTaskCompletion('Stock updated!');
    setAdjProductId('');
    setAdjQty('');
    setAdjReason('');
    handleResetAndClose();
  };

  const handleCreateQuickQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    const prod = products.find((p) => p.id === qtnProductId) || products[0];
    if (!prod) return;

    const existingCust = customers.find((c) => c.id === qtnCustId);
    const customerName = existingCust ? existingCust.name : qtnWalkInName.trim() || 'Walk-in Inquiry';
    const customerPhone = existingCust ? existingCust.phone : qtnWalkInPhone.trim();
    const customerGstin = existingCust?.gstin;
    const customerStateCode = existingCust?.stateCode || business.stateCode || '27';
    const isInterState = customerStateCode !== (business.stateCode || '27');

    const qtyNum = Math.max(1, Number(qtnQty) || 1);
    const discPct = Math.min(100, Math.max(0, Number(qtnDiscountPct) || 0));

    const computed = computeLineItem({
      unitPrice: prod.sellingPrice,
      quantity: qtyNum,
      discountMode: 'percentage',
      discountValue: discPct,
      gstRate: prod.gstRate,
      isInterState,
    });

    const lineItem = {
      id: 'qi_quick_' + Date.now(),
      productId: prod.id,
      productName: prod.name,
      sku: prod.sku,
      hsn: prod.hsnCode || '9983',
      quantity: qtyNum,
      unit: prod.unit || 'PCS',
      price: prod.sellingPrice,
      mrp: prod.mrp || prod.sellingPrice,
      discountMode: computed.discountMode,
      discountPercent: discPct,
      discountValue: computed.discountValue,
      discountAmount: computed.discountAmount,
      taxableAmount: computed.taxableAmount,
      gstRate: prod.gstRate,
      cgstAmount: computed.cgstAmount,
      sgstAmount: computed.sgstAmount,
      igstAmount: computed.igstAmount,
      total: computed.total,
    };

    const prefix =
      qtnDocType === 'estimate'
        ? 'EST-2026-'
        : qtnDocType === 'proforma'
        ? 'PI-2026-'
        : 'QTN-2026-';
    const qNo = `${prefix}${101 + quotations.length}`;
    const nowIso = new Date().toISOString();
    const validIso = new Date(Date.now() + qtnValidityDays * 86400000).toISOString();
    const roundedGrandTotal = Math.round(lineItem.total);
    const roundOffVal = Number((roundedGrandTotal - lineItem.total).toFixed(2));

    const created = createQuotation({
      quotationNo: qNo,
      documentType: qtnDocType,
      quotationDate: nowIso,
      validUntil: validIso,
      validityDays: qtnValidityDays,
      customerId: existingCust?.id || '',
      customerName,
      customerPhone: customerPhone || undefined,
      customerGstin,
      customerStateCode,
      subject: qtnSubject.trim() || `Quotation for ${prod.name}`,
      items: [lineItem],
      subtotal: (prod.sellingPrice || 0) * qtyNum,
      itemDiscountTotal: lineItem.discountAmount,
      discount: lineItem.discountAmount,
      taxableAmount: lineItem.taxableAmount,
      isInterState,
      cgstAmount: lineItem.cgstAmount,
      sgstAmount: lineItem.sgstAmount,
      igstAmount: lineItem.igstAmount,
      roundOff: roundOffVal,
      grandTotal: roundedGrandTotal,
      status: 'sent',
      notes: qtnNotes.trim() || 'Quick quotation generated from Quick Action menu.',
      terms: '1. Prices valid until the validity date mentioned above.\n2. Stock subject to availability at billing.',
    });

    celebrateTaskCompletion(`${qtnDocType.toUpperCase()} #${created.quotationNo} created!`);
    setQtnSubject('');
    setQtnWalkInName('');
    setQtnWalkInPhone('');
    setQtnDiscountPct(0);
    setQtnQty(1);
    handleResetAndClose();
    setActiveView('quotations');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col animate-modal-pop">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <h3 className="font-bold text-slate-900 dark:text-white text-base">
            {modalType === 'menu' && 'Quick Add / Action'}
            {modalType === 'quotation' && 'Quick Quotation / Estimate'}
            {modalType === 'customer' && 'Add New Customer'}
            {modalType === 'supplier' && 'Add New Supplier'}
            {modalType === 'expense' && 'Record Business Expense'}
            {modalType === 'stock_adj' && 'Quick Stock Adjustment'}
          </h3>
          <button
            onClick={handleResetAndClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {modalType === 'menu' && (
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setActiveView('billing');
                  onClose();
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/50 dark:bg-indigo-950/30 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 text-left transition group active:scale-95 cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-indigo-600 text-white shadow-sm">
                  <FilePlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-indigo-600">
                    New Invoice
                  </p>
                  <p className="text-[11px] text-slate-500">GST or Retail bill</p>
                </div>
              </button>

              <button
                onClick={() => {
                  playClickSound();
                  if (!qtnProductId && products[0]) setQtnProductId(products[0].id);
                  setModalType('quotation');
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 text-left transition group active:scale-95 cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-[#0984E3] text-white shadow-sm">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0984E3]">
                    New Quotation
                  </p>
                  <p className="text-[11px] text-slate-500">Estimate &amp; Proforma</p>
                </div>
              </button>

              <button
                onClick={() => {
                  if (onOpenAddProduct) onOpenAddProduct();
                  else setActiveView('inventory');
                  onClose();
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95"
              >
                <div className="p-2.5 rounded-lg bg-emerald-600 text-white shadow-sm">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600">
                    Add Product
                  </p>
                  <p className="text-[11px] text-slate-500">With AI suggestions</p>
                </div>
              </button>

              <button
                onClick={() => setModalType('customer')}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95"
              >
                <div className="p-2.5 rounded-lg bg-blue-600 text-white shadow-sm">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-blue-600">
                    Add Customer
                  </p>
                  <p className="text-[11px] text-slate-500">Party directory</p>
                </div>
              </button>

              <button
                onClick={() => setModalType('supplier')}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95"
              >
                <div className="p-2.5 rounded-lg bg-violet-600 text-white shadow-sm">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-violet-600">
                    Add Supplier
                  </p>
                  <p className="text-[11px] text-slate-500">Wholesale vendor</p>
                </div>
              </button>

              <button
                onClick={() => setModalType('expense')}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95"
              >
                <div className="p-2.5 rounded-lg bg-amber-600 text-white shadow-sm">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-amber-600">
                    Record Expense
                  </p>
                  <p className="text-[11px] text-slate-500">Rent, bills & petty</p>
                </div>
              </button>

              <button
                onClick={() => {
                  setActiveView('purchases');
                  onClose();
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95"
              >
                <div className="p-2.5 rounded-lg bg-rose-600 text-white shadow-sm">
                  <ShoppingCart className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-rose-600">
                    Add Purchase
                  </p>
                  <p className="text-[11px] text-slate-500">Supplier inventory</p>
                </div>
              </button>

              <button
                onClick={() => {
                  playClickSound();
                  setActiveView('returns');
                  onClose();
                  setTimeout(() => {
                    window.dispatchEvent(new CustomEvent('vyaparise_open_create_return'));
                  }, 80);
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-cyan-200 dark:border-cyan-900/60 bg-cyan-50/50 dark:bg-cyan-950/30 hover:bg-cyan-100/70 dark:hover:bg-cyan-900/40 text-left transition group active:scale-95 cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white shadow-sm">
                  <RotateCcw className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0984E3]">
                    Returns &amp; Credit Notes
                  </p>
                  <p className="text-[11px] text-slate-500">Customer &amp; Supplier Return</p>
                </div>
              </button>

              <button
                onClick={() => setModalType('stock_adj')}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-indigo-300 bg-slate-50 dark:bg-slate-800/60 hover:bg-indigo-50/30 text-left transition group active:scale-95 cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-teal-600 text-white shadow-sm">
                  <Boxes className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-teal-600">
                    Stock Adjustment
                  </p>
                  <p className="text-[11px] text-slate-500">Damaged or physical count</p>
                </div>
              </button>

              <button
                onClick={() => {
                  playClickSound();
                  setActiveView('support');
                  onClose();
                }}
                className="flex items-center gap-3 p-3.5 rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-900/40 text-left transition group active:scale-95 cursor-pointer"
              >
                <div className="p-2.5 rounded-lg bg-[#0984E3] text-white shadow-sm">
                  <LifeBuoy className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-[#0984E3]">
                    Support &amp; Raise Ticket
                  </p>
                  <p className="text-[11px] text-slate-500">24×7 Help Desk &amp; Alerts</p>
                </div>
              </button>
            </div>
          )}

          {/* Quick Quotation Sub-form */}
          {modalType === 'quotation' && (
            <form onSubmit={handleCreateQuickQuotation} className="space-y-3.5">
              {/* Top shortcut to Full Multi-Item Quotation Builder */}
              <div className="p-3 rounded-xl bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Need multi-item Quotation, PDF Print &amp; WhatsApp?
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Open the full Quotation &amp; Estimate studio with 1-click Invoice conversion.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playClickSound();
                    handleResetAndClose();
                    setActiveView('quotations');
                    setTimeout(() => {
                      window.dispatchEvent(new CustomEvent('vyaparise_open_create_quotation'));
                    }, 80);
                  }}
                  className="px-3 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold whitespace-nowrap flex items-center gap-1 shadow-xs cursor-pointer"
                >
                  <span>Full Builder</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Document Type
                  </label>
                  <select
                    value={qtnDocType}
                    onChange={(e) => setQtnDocType(e.target.value as any)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value="quotation">Formal Quotation (QTN)</option>
                    <option value="estimate">Price Estimate (EST)</option>
                    <option value="proforma">Proforma Invoice (PI)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Validity Period
                  </label>
                  <select
                    value={qtnValidityDays}
                    onChange={(e) => setQtnValidityDays(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold"
                  >
                    <option value={7}>Valid for 7 Days</option>
                    <option value={15}>Valid for 15 Days</option>
                    <option value={30}>Valid for 30 Days</option>
                    <option value={45}>Valid for 45 Days</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Existing Customer (or leave blank for Walk-in)
                </label>
                <select
                  value={qtnCustId}
                  onChange={(e) => setQtnCustId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">-- Walk-in / New Prospect Inquiry --</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.phone})
                    </option>
                  ))}
                </select>
              </div>

              {!qtnCustId && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Prospect / Customer Name *
                    </label>
                    <input
                      type="text"
                      required={!qtnCustId}
                      placeholder="e.g. Suresh Sharma"
                      value={qtnWalkInName}
                      onChange={(e) => setQtnWalkInName(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      WhatsApp Phone
                    </label>
                    <input
                      type="tel"
                      placeholder="98XXXXXXXX"
                      value={qtnWalkInPhone}
                      onChange={(e) => setQtnWalkInPhone(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Product to Quote *
                </label>
                <select
                  required
                  value={qtnProductId}
                  onChange={(e) => setQtnProductId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatCurrency(p.sellingPrice)} (+{p.gstRate}% GST)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={qtnQty}
                    onChange={(e) => setQtnQty(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Special Discount (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={qtnDiscountPct}
                    onChange={(e) => setQtnDiscountPct(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalType('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#0984E3] hover:bg-[#0770C2] rounded-xl shadow-sm cursor-pointer"
                >
                  Create &amp; View Quotation
                </button>
              </div>
            </form>
          )}

          {/* Customer Sub-form */}
          {modalType === 'customer' && (
            <form onSubmit={handleCreateCustomer} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Customer Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Patil or Ramesh Enterprises"
                  value={custName}
                  onChange={(e) => setCustName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="98XXXXXXXX"
                    value={custPhone}
                    onChange={(e) => setCustPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GSTIN (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="27ABCDE1234F1Z5"
                    value={custGstin}
                    onChange={(e) => setCustGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs uppercase font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  placeholder="Shop or Residence address, City"
                  value={custAddress}
                  onChange={(e) => setCustAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalType('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Save Customer
                </button>
              </div>
            </form>
          )}

          {/* Supplier Sub-form */}
          {modalType === 'supplier' && (
            <form onSubmit={handleCreateSupplier} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Business / Company Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Reliance Wholesalers"
                  value={supBizName}
                  onChange={(e) => setSupBizName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Contact Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    placeholder="98XXXXXXXX"
                    value={supPhone}
                    onChange={(e) => setSupPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GSTIN
                  </label>
                  <input
                    type="text"
                    placeholder="27AABCS1234D1Z2"
                    value={supGstin}
                    onChange={(e) => setSupGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs uppercase font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalType('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          )}

          {/* Expense Sub-form */}
          {modalType === 'expense' && (
            <form onSubmit={handleCreateExpense} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expense Description *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Shop Cleaning & Tea Snacks"
                  value={expTitle}
                  onChange={(e) => setExpTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="500"
                    value={expAmount}
                    onChange={(e) => setExpAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    value={expCategory}
                    onChange={(e) => setExpCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {[
                      'Rent',
                      'Electricity',
                      'Internet',
                      'Salary',
                      'Transport',
                      'Packaging',
                      'Marketing',
                      'Maintenance',
                      'Other',
                    ].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Method
                </label>
                <select
                  value={expMethod}
                  onChange={(e) => setExpMethod(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="upi">UPI / QR</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalType('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Record Expense
                </button>
              </div>
            </form>
          )}

          {/* Stock Adjustment Sub-form */}
          {modalType === 'stock_adj' && (
            <form onSubmit={handleStockAdj} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Select Product *
                </label>
                <select
                  required
                  value={adjProductId}
                  onChange={(e) => setAdjProductId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">-- Choose item --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (Current: {p.stock} {p.unit})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Quantity *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    placeholder="e.g. 5"
                    value={adjQty}
                    onChange={(e) => setAdjQty(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Action Type
                  </label>
                  <select
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="adjustment">Stock In (Add)</option>
                    <option value="damaged">Damaged / Broken (Reduce)</option>
                    <option value="expired">Expired Stock (Reduce)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reason / Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Physical inventory count correction"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalType('menu')}
                  className="px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-sm"
                >
                  Apply Adjustment
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
