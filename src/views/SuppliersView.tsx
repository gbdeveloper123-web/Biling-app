import React, { useState, useMemo } from 'react';
import {
  Building2,
  Plus,
  Search,
  Phone,
  Mail,
  Edit2,
  DollarSign,
  ShoppingCart,
  Clock,
  ArrowRight,
  MessageSquare,
  Calendar,
  FileCheck,
  BellRing,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Supplier } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { celebrateTaskCompletion } from '../utils/motion';
import {
  WhatsAppCommunicationModal,
  WhatsAppModalInitialPayload,
} from '../components/WhatsAppCommunicationModal';
import { buildDueReminderCandidates, loadPartyDueDates } from '../utils/whatsappService';
import { validateSupplierInput, validatePaymentInput, cleanPhone } from '../shared/validation';

export const SuppliersView: React.FC = () => {
  const {
    suppliers,
    customers,
    invoices,
    purchases,
    business,
    addSupplier,
    updateSupplier,
    setActiveView,
    recordKhataEntry,
  } = useShop();

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);

  // WhatsApp Communication Modal State
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [whatsAppPayload, setWhatsAppPayload] = useState<WhatsAppModalInitialPayload | null>(null);

  // Payment Recording
  const [payingSupplier, setPayingSupplier] = useState<Supplier | null>(null);
  const [payAmount, setPayAmount] = useState<number | ''>('');
  const [payMethod, setPayMethod] = useState<'bank_transfer' | 'upi' | 'cash'>('bank_transfer');
  const [sendReceiptOnWhatsApp, setSendReceiptOnWhatsApp] = useState(true);

  // Form State
  const [bizName, setBizName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [paymentTerms, setPaymentTerms] = useState('15 Days');
  const [formError, setFormError] = useState<string | null>(null);

  // Compute due dates for suppliers
  const dueCandidatesMap = useMemo(() => {
    const customDueDates = loadPartyDueDates();
    const candidates = buildDueReminderCandidates({
      customers,
      suppliers,
      invoices,
      purchases,
      customDueDates,
    });
    const map: Record<string, { dueDate: string; referenceNo: string; isOverdue: boolean }> = {};
    candidates
      .filter((c) => c.partyType === 'supplier')
      .forEach((c) => {
        map[c.id] = {
          dueDate: c.dueDate,
          referenceNo: c.referenceInvoiceNo || 'Supplier Ledger',
          isOverdue: c.status === 'overdue',
        };
      });
    return map;
  }, [customers, suppliers, invoices, purchases, isWhatsAppModalOpen]);

  const filteredSuppliers = suppliers.filter(
    (s) =>
      !searchTerm ||
      s.businessName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.phone.includes(searchTerm) ||
      (s.gstin && s.gstin.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleOpenAdd = () => {
    setEditingSupplier(null);
    setBizName('');
    setOwnerName('');
    setPhone('');
    setEmail('');
    setGstin('');
    setAddress('');
    setPaymentTerms('15 Days');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (s: Supplier) => {
    setEditingSupplier(s);
    setBizName(s.businessName);
    setOwnerName(s.ownerName || '');
    setPhone(s.phone);
    setEmail(s.email || '');
    setGstin(s.gstin || '');
    setAddress(s.address || '');
    setPaymentTerms(s.paymentTerms || '15 Days');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateSupplierInput({
      name: bizName,
      phone,
      email,
      gstin,
    });
    if (!validation.valid) {
      setFormError(validation.firstError || 'Please check supplier details.');
      return;
    }
    setFormError(null);
    const normalizedPhone = cleanPhone(phone);

    if (editingSupplier) {
      updateSupplier(editingSupplier.id, {
        businessName: bizName.trim(),
        ownerName: ownerName.trim(),
        phone: normalizedPhone,
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        address: address.trim(),
        paymentTerms,
      });
    } else {
      addSupplier({
        businessName: bizName.trim(),
        ownerName: ownerName.trim(),
        phone: normalizedPhone,
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        address: address.trim(),
        paymentTerms,
        outstandingBalance: 0,
        totalPurchases: 0,
      });
    }

    celebrateTaskCompletion(editingSupplier ? 'Supplier updated!' : 'New supplier added!');
    setIsAddModalOpen(false);
  };

  const handleOpenSupplierReminder = (s: Supplier) => {
    const info = dueCandidatesMap[s.id];
    setWhatsAppPayload({
      tab: 'composer',
      category: 'supplier_reminder',
      recipientType: 'supplier',
      recipientId: s.id,
      recipientName: s.businessName,
      recipientPhone: s.phone,
      recipientGstin: s.gstin,
      outstandingAmount: s.outstandingBalance,
      dueDate: info?.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      referenceNo: info?.referenceNo || 'PUR-DUE',
    });
    setIsWhatsAppModalOpen(true);
  };

  const handleOpenSupplierReceipt = (s: Supplier, paidAmt?: number, mode?: string) => {
    const amountVal = paidAmt || (s.totalPurchases > 0 ? Math.min(25000, s.totalPurchases) : 5000);
    const balanceAfter = paidAmt !== undefined
      ? Math.max(0, s.outstandingBalance - paidAmt)
      : s.outstandingBalance;
    const rcptNo = `PV-${Date.now().toString().slice(-6)}`;

    setWhatsAppPayload({
      tab: 'composer',
      category: 'payment_receipt_pdf',
      recipientType: 'supplier',
      recipientId: s.id,
      recipientName: s.businessName,
      recipientPhone: s.phone,
      recipientGstin: s.gstin,
      outstandingAmount: amountVal,
      referenceNo: rcptNo,
      receiptData: {
        receiptNo: rcptNo,
        receiptDate: new Date().toISOString(),
        partyName: s.businessName,
        partyPhone: s.phone,
        partyGstin: s.gstin,
        partyAddress: s.address,
        partyType: 'supplier',
        amountPaid: amountVal,
        paymentMethod: mode || 'bank_transfer',
        referenceNo: dueCandidatesMap[s.id]?.referenceNo || 'Account Settlement',
        previousBalance: s.outstandingBalance,
        balanceAfter,
        notes: `Supplier payment voucher issued by ${business.name}`,
      },
    });
    setIsWhatsAppModalOpen(true);
  };

  const handlePaySupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingSupplier) return;
    const payVal = validatePaymentInput({
      supplierId: payingSupplier.id,
      amount: payAmount,
    });
    if (!payVal.valid) {
      setFormError(payVal.firstError || 'Enter a valid payment amount.');
      return;
    }
    setFormError(null);
    const amt = Number(payAmount);
    const targetSupplier = payingSupplier;
    const chosenMode = payMethod;

    recordKhataEntry({
      partyType: 'supplier',
      partyId: targetSupplier.id,
      partyName: targetSupplier.businessName,
      partyPhone: targetSupplier.phone,
      date: new Date().toISOString(),
      type: 'payment_out',
      amount: amt,
      balanceAfter: Math.max(0, targetSupplier.outstandingBalance - amt),
      referenceType: 'manual_payment',
      notes: `Supplier payment of ₹${amt} made via ${chosenMode.toUpperCase()}`,
    });

    celebrateTaskCompletion(`Payment of ₹${amt} to supplier recorded!`);
    setPayingSupplier(null);
    setPayAmount('');

    if (sendReceiptOnWhatsApp) {
      handleOpenSupplierReceipt(targetSupplier, amt, chosenMode);
    }
  };

  const [mobileProfileSupplier, setMobileProfileSupplier] = useState<Supplier | null>(null);

  // Purchases belonging to selected mobile profile supplier
  const profileSupplierPurchases = useMemo(() => {
    if (!mobileProfileSupplier) return [];
    return purchases.filter(
      (p) =>
        p.supplierId === mobileProfileSupplier.id ||
        p.supplierName.toLowerCase() === mobileProfileSupplier.businessName.toLowerCase()
    );
  }, [purchases, mobileProfileSupplier]);

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">
      {/* ===================================================================== */}
      {/* MOBILE-ONLY SUPPLIER DIRECTORY & SUPPLIER PROFILE                     */}
      {/* ===================================================================== */}
      <div className="sm:hidden pb-4">
        {mobileProfileSupplier ? (
          /* MOBILE SUPPLIER PROFILE SCREEN */
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => setMobileProfileSupplier(null)}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#0F172A] dark:text-white cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shadow-xs">
                  ‹
                </span>
                <span>Back to Suppliers</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenEdit(mobileProfileSupplier)}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-[#2563EB] shadow-xs cursor-pointer"
              >
                Edit Details
              </button>
            </div>

            {/* Overlapping Circular Avatar + White Identity Card */}
            <div className="relative pt-9">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#E0E7FF] to-[#C7D2FE] dark:from-indigo-900 dark:to-purple-900 border-4 border-white dark:border-[#1E293B] shadow-md flex items-center justify-center mx-auto -mb-10 relative z-10 text-2xl font-black text-[#3730A3] dark:text-white">
                {mobileProfileSupplier.businessName.charAt(0).toUpperCase()}
              </div>
              <div className="bg-white dark:bg-[#162032] rounded-[22px] pt-12 pb-4 px-4 text-center shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80">
                <h3 className="text-[17px] font-extrabold text-[#0F172A] dark:text-white tracking-tight">
                  {mobileProfileSupplier.businessName}
                </h3>
                <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  Contact: {mobileProfileSupplier.ownerName || 'Authorized Distributor'} • {mobileProfileSupplier.phone}
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 text-[10.5px] font-bold">
                    Purchases: {formatCurrency(mobileProfileSupplier.totalPurchases)}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                      mobileProfileSupplier.outstandingBalance > 0
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    Owed: {formatCurrency(mobileProfileSupplier.outstandingBalance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Vendor Details Card */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-4 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80 space-y-2.5 text-[12px]">
              <h4 className="text-[13px] font-bold text-[#0F172A] dark:text-white">
                Vendor Contact &amp; Terms
              </h4>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                <div className="py-2 flex items-center justify-between">
                  <span className="text-slate-500">Phone Number:</span>
                  <span className="font-mono font-bold text-[#0F172A] dark:text-white">
                    +91 {mobileProfileSupplier.phone}
                  </span>
                </div>
                {mobileProfileSupplier.gstin && (
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-slate-500">GSTIN:</span>
                    <span className="font-mono font-bold text-[#2563EB]">
                      {mobileProfileSupplier.gstin}
                    </span>
                  </div>
                )}
                {mobileProfileSupplier.address && (
                  <div className="py-2 flex items-center justify-between">
                    <span className="text-slate-500">Warehouse Address:</span>
                    <span className="text-right text-[#0F172A] dark:text-white max-w-[200px] truncate">
                      {mobileProfileSupplier.address}
                    </span>
                  </div>
                )}
                <div className="py-2 flex items-center justify-between">
                  <span className="text-slate-500">Payment Terms:</span>
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    {mobileProfileSupplier.paymentTerms || '15 Days Credit'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => handleOpenSupplierReminder(mobileProfileSupplier)}
                  className="py-2.5 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp Terms</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPayingSupplier(mobileProfileSupplier);
                    setPayAmount(mobileProfileSupplier.outstandingBalance);
                  }}
                  disabled={mobileProfileSupplier.outstandingBalance <= 0}
                  className="py-2.5 px-3 rounded-full bg-emerald-600 disabled:opacity-50 text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Record Pay</span>
                </button>
              </div>
            </div>

            {/* Inward Purchase Invoices Card */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-4 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-[13px] font-bold text-[#0F172A] dark:text-white">
                  Purchase History ({profileSupplierPurchases.length})
                </h4>
                <button
                  type="button"
                  onClick={() => setActiveView('purchases')}
                  className="text-[11px] font-bold text-[#2563EB] cursor-pointer"
                >
                  + Add Inward Bill
                </button>
              </div>

              {profileSupplierPurchases.length === 0 ? (
                <p className="text-[11.5px] text-[#64748B] py-3 text-center">
                  No inward purchase bills recorded for this vendor yet.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/70 text-xs">
                  {profileSupplierPurchases.slice(0, 3).map((pur) => (
                    <div key={pur.id} className="py-2 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-[#0F172A] dark:text-white font-mono">
                          {pur.purchaseNo}
                        </p>
                        <p className="text-[10px] text-[#94A3B8] font-mono">
                          {formatDate(pur.purchaseDate || pur.date)} • {pur.items.length} Items
                        </p>
                      </div>
                      <span className="font-bold font-mono text-[#0F172A] dark:text-white">
                        {formatCurrency(pur.grandTotal)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* MOBILE SUPPLIERS DIRECTORY LIST */
          <div className="space-y-3">
            {/* Search Pill + Add Supplier Circle Button */}
            <div className="flex items-center gap-2">
              <div className="vy-mobile-search-pill flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search supplier business, contact..."
                />
                <button type="button" className="vy-search-circle" aria-label="Search">
                  <Search className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="w-11 h-11 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm shrink-0 cursor-pointer active:scale-95 transition"
                title="Add Supplier"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {/* Grouped White Card List */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-3.5 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80">
              <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-[12px] font-bold text-[#0F172A] dark:text-white">
                  All Vendors ({filteredSuppliers.length})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveView('purchases')}
                  className="text-[11px] font-bold text-[#2563EB] cursor-pointer"
                >
                  Purchases →
                </button>
              </div>

              {filteredSuppliers.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-8">
                  No suppliers found. Tap + to add a vendor.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredSuppliers.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => setMobileProfileSupplier(s)}
                      className="py-2.5 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50/80 dark:active:bg-slate-800/40 rounded-xl px-1 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#EEF2FF] dark:bg-indigo-950/60 text-[#4F46E5] dark:text-indigo-400 font-extrabold text-sm flex items-center justify-center shrink-0 border border-indigo-100 dark:border-indigo-900/50">
                          {s.businessName.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#0F172A] dark:text-white truncate">
                            {s.businessName}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            {s.ownerName ? `${s.ownerName} • ` : ''}+91 {s.phone}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <div>
                          <span
                            className={`block text-[11.5px] font-extrabold ${
                              s.outstandingBalance > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {s.outstandingBalance > 0
                              ? `₹${s.outstandingBalance} Owed`
                              : 'Settled'}
                          </span>
                          <span className="block text-[10px] text-[#94A3B8]">
                            Total: {formatCurrency(s.totalPurchases)}
                          </span>
                        </div>
                        <span className="text-[#94A3B8] font-bold text-sm">›</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP VIEW (100% UNCHANGED)                                         */}
      {/* ===================================================================== */}
      <div className="hidden sm:block space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-5 sm:w-6 h-5 sm:h-6 text-[#0984E3]" />
            Supplier Directory & Vendors
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Wholesale distributors, vendor GSTINs, purchases, and supplier balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">

          <button
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 h-10 px-4 bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs flex items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search supplier business name, contact, GSTIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-10 pl-9 pr-3.5 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <span className="text-xs text-slate-400 hidden sm:inline">
          {filteredSuppliers.length} active suppliers
        </span>
      </div>

      {/* Supplier Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSuppliers.map((s) => {
          const dueInfo = dueCandidatesMap[s.id];
          return (
            <div
              key={s.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3 flex flex-col justify-between hover:border-violet-300 dark:hover:border-violet-800 transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-tight">
                      {s.businessName}
                    </h4>
                    {s.ownerName && (
                      <p className="text-[11px] text-slate-500">Contact: {s.ownerName}</p>
                    )}
                    <p className="text-[11px] text-slate-500 font-mono">{s.phone}</p>
                  </div>

                  <button
                    onClick={() => handleOpenEdit(s)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] text-slate-500 space-y-0.5 pt-1">
                  {s.gstin && (
                    <p className="font-mono">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">GSTIN:</span>{' '}
                      {s.gstin}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    {s.paymentTerms && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3 text-slate-400" /> Terms: {s.paymentTerms}
                      </span>
                    )}
                    {s.outstandingBalance > 0 && dueInfo && (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold ${
                          dueInfo.isOverdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                            : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                        }`}
                      >
                        <Calendar className="w-3 h-3" />
                        Due: {formatDate(dueInfo.dueDate)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Total Purchases
                    </span>
                    <p className="font-bold font-mono text-slate-900 dark:text-white">
                      {formatCurrency(s.totalPurchases)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      We Owe Supplier
                    </span>
                    <p
                      className={`font-black font-mono ${
                        s.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {formatCurrency(s.outstandingBalance)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setActiveView('purchases')}
                    className="flex-1 py-1.5 px-2 bg-violet-50 dark:bg-violet-950/40 hover:bg-violet-100 text-violet-700 dark:text-violet-300 text-[11px] font-bold rounded-lg transition text-center cursor-pointer"
                  >
                    Inward Purchase
                  </button>

                  {s.outstandingBalance > 0 && (
                    <button
                      onClick={() => {
                        setPayingSupplier(s);
                        setPayAmount(s.outstandingBalance);
                      }}
                      className="flex-1 py-1.5 px-2 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition text-center cursor-pointer"
                    >
                      Pay Due
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      </div>

      {/* Add / Edit Supplier Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-modal-pop">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingSupplier ? 'Edit Supplier' : 'Add New Supplier'}
            </h3>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Business / Trading Name *
                </label>
                <input
                  type="text"
                  required
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Contact Person Name
                  </label>
                  <input
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    GSTIN
                  </label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono uppercase rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 15 Days / Immediate"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                >
                  Save Supplier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pay Supplier Modal */}
      {payingSupplier && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-modal-pop">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Record Payment to {payingSupplier.businessName}
            </h3>
            <p className="text-xs text-slate-500">
              Outstanding Payable: <span className="font-bold font-mono text-rose-600">{formatCurrency(payingSupplier.outstandingBalance)}</span>
            </p>

            <form onSubmit={handlePaySupplier} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Amount Paid (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 text-xs font-bold font-mono rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Mode
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="bank_transfer">Net Banking / NEFT / IMPS</option>
                  <option value="upi">UPI / QR</option>
                  <option value="cash">Cash</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPayingSupplier(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                >
                  Confirm Supplier Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Communication & Automation Modal */}
      <WhatsAppCommunicationModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        business={business}
        customers={customers}
        suppliers={suppliers}
        invoices={invoices}
        purchases={purchases}
        initialPayload={whatsAppPayload}
      />
    </div>
  );
};

