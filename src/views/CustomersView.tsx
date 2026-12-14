import React, { useState, useMemo } from 'react';
import {
  Users,
  Plus,
  Search,
  MapPin,
  Edit2,
  MessageSquare,
  Calendar,
  Receipt,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Mail,
  Phone,
  Package,
  CreditCard,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Customer } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { celebrateTaskCompletion } from '../utils/motion';
import {
  WhatsAppCommunicationModal,
  WhatsAppModalInitialPayload,
} from '../components/WhatsAppCommunicationModal';
import {
  buildDueReminderCandidates,
  loadPartyDueDates,
} from '../utils/whatsappService';
import { validateCustomerInput, cleanPhone } from '../shared/validation';

export const CustomersView: React.FC = () => {
  const {
    customers,
    suppliers,
    invoices,
    purchases,
    business,
    setActiveView,
    addCustomer,
    updateCustomer,
  } = useShop();

  const [searchTerm, setSearchTerm] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [mobileProfileCustomer, setMobileProfileCustomer] = useState<Customer | null>(null);

  // WhatsApp Modal State
  const [whatsAppModalPayload, setWhatsAppModalPayload] =
    useState<WhatsAppModalInitialPayload | null>(null);
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [address, setAddress] = useState('');
  const [creditLimit, setCreditLimit] = useState<number | ''>(15000);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const customDueDates = useMemo(() => loadPartyDueDates(), [isWhatsAppModalOpen]);
  const dueCandidates = useMemo(() => {
    return buildDueReminderCandidates({
      customers,
      suppliers,
      invoices,
      purchases,
      customDueDates,
    });
  }, [customers, suppliers, invoices, purchases, customDueDates]);

  const filteredCustomers = customers.filter(
    (c) =>
      !searchTerm ||
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.phone.includes(searchTerm) ||
      (c.gstin && c.gstin.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleOpenAdd = () => {
    setEditingCustomer(null);
    setName('');
    setPhone('');
    setEmail('');
    setGstin('');
    setAddress('');
    setCreditLimit(15000);
    setNotes('');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (c: Customer) => {
    setEditingCustomer(c);
    setName(c.name);
    setPhone(c.phone);
    setEmail(c.email || '');
    setGstin(c.gstin || '');
    setAddress(c.address || '');
    setCreditLimit(c.creditLimit);
    setNotes(c.notes || '');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateCustomerInput({
      name,
      phone,
      email,
      gstin,
      creditLimit,
    });
    if (!validation.valid) {
      setFormError(validation.firstError || 'Please check the customer details.');
      return;
    }
    setFormError(null);
    const normalizedPhone = cleanPhone(phone);

    if (editingCustomer) {
      updateCustomer(editingCustomer.id, {
        name: name.trim(),
        phone: normalizedPhone,
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        address: address.trim(),
        creditLimit: Number(creditLimit) || 10000,
        notes,
      });
    } else {
      addCustomer({
        name: name.trim(),
        phone: normalizedPhone,
        email: email.trim(),
        gstin: gstin.trim().toUpperCase(),
        address: address.trim(),
        creditLimit: Number(creditLimit) || 10000,
        outstandingBalance: 0,
        totalPurchases: 0,
        totalOrdersCount: 0,
        notes,
      });
    }

    celebrateTaskCompletion(editingCustomer ? 'Customer updated!' : 'New customer added!');
    setIsAddModalOpen(false);
  };

  const handleOpenCustomerReminder = (c: Customer) => {
    const candidate = dueCandidates.find(
      (dc) => dc.partyType === 'customer' && dc.id === c.id
    );
    setWhatsAppModalPayload({
      tab: 'composer',
      category: 'customer_reminder',
      recipientType: 'customer',
      recipientId: c.id,
      recipientName: c.name,
      recipientPhone: c.phone,
      recipientGstin: c.gstin,
      outstandingAmount: c.outstandingBalance,
      dueDate:
        candidate?.dueDate ||
        new Date(Date.now() + 7 * 86400000).toISOString().substring(0, 10),
      referenceNo: candidate?.referenceInvoiceNo || 'Khata Balance',
    });
    setIsWhatsAppModalOpen(true);
  };

  const handleOpenCustomerReceipt = (c: Customer) => {
    setWhatsAppModalPayload({
      tab: 'composer',
      category: 'payment_receipt_pdf',
      recipientType: 'customer',
      recipientId: c.id,
      recipientName: c.name,
      recipientPhone: c.phone,
      recipientGstin: c.gstin,
      outstandingAmount: c.totalPurchases || c.outstandingBalance || 1000,
      dueDate: new Date().toISOString().substring(0, 10),
      referenceNo: `RCPT-${c.id.slice(-4).toUpperCase()}`,
      receiptData: {
        receiptNo: `RCPT-${Date.now().toString().slice(-5)}`,
        receiptDate: new Date().toISOString(),
        partyType: 'customer',
        partyName: c.name,
        partyPhone: c.phone,
        partyGstin: c.gstin,
        partyAddress: c.address,
        amountPaid: c.totalPurchases > 0 ? Math.min(5000, c.totalPurchases) : 1000,
        paymentMethod: 'upi',
        referenceNo: 'Customer Account Statement',
        previousBalance: c.outstandingBalance + 1000,
        balanceAfter: c.outstandingBalance,
        notes: 'Thank you for your payment!',
      },
    });
    setIsWhatsAppModalOpen(true);
  };

  const profileCustomerInvoices = useMemo(() => {
    if (!mobileProfileCustomer) return [];
    return invoices.filter(
      (inv) =>
        inv.customerId === mobileProfileCustomer.id ||
        inv.customerPhone === mobileProfileCustomer.phone ||
        inv.customerName.toLowerCase() === mobileProfileCustomer.name.toLowerCase()
    );
  }, [invoices, mobileProfileCustomer]);

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">

      {/* ===================================================================== */}
      {/* MOBILE-ONLY CUSTOMER DIRECTORY & CUSTOMER PROFILE (Reference Image 2) */}
      {/* ===================================================================== */}
      <div className="sm:hidden pb-4">
        {mobileProfileCustomer ? (
          /* MOBILE CUSTOMER PROFILE SCREEN (Reference Image 2 Right) */
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between pt-0.5">
              <button
                type="button"
                onClick={() => setMobileProfileCustomer(null)}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold text-[#0F172A] dark:text-white cursor-pointer"
              >
                <span className="w-8 h-8 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 flex items-center justify-center shadow-xs">
                  <ChevronLeft className="w-4 h-4" />
                </span>
                <span>Back to Customers</span>
              </button>
              <button
                type="button"
                onClick={() => handleOpenEdit(mobileProfileCustomer)}
                className="px-3 py-1.5 rounded-full bg-white dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-700 text-[11px] font-bold text-[#2563EB] shadow-xs cursor-pointer"
              >
                Edit Profile
              </button>
            </div>

            {/* Overlapping Circular Avatar + White Identity Card */}
            <div className="relative pt-9">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-[#DCEBFE] to-[#93C5FD] dark:from-blue-900 dark:to-indigo-900 border-4 border-white dark:border-[#1E293B] shadow-md flex items-center justify-center mx-auto -mb-10 relative z-10 text-2xl font-black text-[#1E3A8A] dark:text-white">
                {mobileProfileCustomer.name.charAt(0).toUpperCase()}
              </div>
              <div className="bg-white dark:bg-[#162032] rounded-[22px] pt-12 pb-4 px-4 text-center shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80">
                <h3 className="text-[17px] font-extrabold text-[#0F172A] dark:text-white tracking-tight">
                  {mobileProfileCustomer.name}
                </h3>
                <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                  {mobileProfileCustomer.email || `${mobileProfileCustomer.phone}@vyaparrise.in`}
                </p>
                <div className="mt-3 flex items-center justify-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 text-[10.5px] font-bold">
                    Purchases: {formatCurrency(mobileProfileCustomer.totalPurchases)}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                      mobileProfileCustomer.outstandingBalance > 0
                        ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400'
                        : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    Due: {formatCurrency(mobileProfileCustomer.outstandingBalance)}
                  </span>
                </div>
              </div>
            </div>

            {/* Personal Details Card */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-4 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80 space-y-2.5">
              <h4 className="text-[13px] font-bold text-[#0F172A] dark:text-white">
                Personal Details
              </h4>

              <div className="divide-y divide-slate-100 dark:divide-slate-800/80 text-[12px]">
                <div
                  onClick={() => handleOpenEdit(mobileProfileCustomer)}
                  className="py-2.5 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-[#0F172A] dark:text-white">
                      {mobileProfileCustomer.name}
                    </p>
                    <p className="text-[11.5px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-[#94A3B8]" />
                      <span>+91 {mobileProfileCustomer.phone}</span>
                    </p>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                </div>

                <div className="py-2.5 flex items-center gap-2.5 text-[#475569] dark:text-slate-300">
                  <Mail className="w-4 h-4 text-[#94A3B8] shrink-0" />
                  <span className="truncate">
                    {mobileProfileCustomer.email || 'No email address added'}
                  </span>
                </div>

                <div
                  onClick={() => handleOpenEdit(mobileProfileCustomer)}
                  className="py-2.5 flex items-center justify-between gap-2.5 text-[#475569] dark:text-slate-300 cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-[#94A3B8] shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-[11.5px] text-[#475569] dark:text-slate-300 leading-snug">
                        {mobileProfileCustomer.address || 'Local Retail Walk-in Customer'}
                      </p>
                      {mobileProfileCustomer.gstin && (
                        <p className="text-[10px] font-mono text-[#2563EB] mt-0.5">
                          GSTIN: {mobileProfileCustomer.gstin}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                </div>
              </div>
            </div>

            {/* Product Details Card (Reference Image 2 Right bottom) */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-4 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-[13px] font-bold text-[#0F172A] dark:text-white">
                  Product Details
                </h4>
                <span className="text-[10.5px] font-semibold text-[#64748B]">
                  {profileCustomerInvoices.length} Orders
                </span>
              </div>

              {profileCustomerInvoices.length === 0 ? (
                <p className="text-[11.5px] text-[#64748B] py-3 text-center">
                  No orders recorded for this customer yet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {profileCustomerInvoices.slice(0, 3).map((inv) => {
                    const firstItem = inv.items[0];
                    const totalQty = inv.items.reduce((s, i) => s + i.quantity, 0);
                    return (
                      <div
                        key={inv.id}
                        className="p-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-2"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 flex items-center justify-center shrink-0">
                            <Package className="w-5 h-5 text-[#2563EB]" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <p className="text-[12.5px] font-bold text-[#0F172A] dark:text-white truncate">
                                {firstItem?.productName || inv.invoiceNo}
                              </p>
                              <span className="text-[10px] font-bold text-[#2563EB] shrink-0">
                                #{inv.invoiceNo}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-[#94A3B8] font-mono">
                              {formatDate(inv.invoiceDate)}
                            </p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-amber-950/60 text-[#D97706] dark:text-amber-300 text-[10px] font-bold">
                                Quantity: {totalQty}
                              </span>
                              <span className="text-[13px] font-extrabold text-[#0F172A] dark:text-white">
                                {formatCurrency(inv.grandTotal)}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-[11px] text-[#64748B]">
                          <span className="inline-flex items-center gap-1.5 font-medium capitalize">
                            <CreditCard className="w-3.5 h-3.5 text-[#94A3B8]" />
                            Paid via {inv.paymentMethod}
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Bottom Pill Action Buttons */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenCustomerReminder(mobileProfileCustomer)}
                  className="py-2.5 px-3 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[#0F172A] dark:text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                  <span>WhatsApp Due</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveView('khata')}
                  className="py-2.5 px-3 rounded-full bg-[#2563EB] text-white text-[11.5px] font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5" />
                  <span>Open Khata</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* MOBILE CUSTOMERS DIRECTORY LIST */
          <div className="space-y-3">
            {/* Search Pill + Add Customer Circle Button */}
            <div className="flex items-center gap-2">
              <div className="vy-mobile-search-pill flex-1">
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search customers by name, phone..."
                />
                <button type="button" className="vy-search-circle" aria-label="Search">
                  <Search className="w-4 h-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="w-11 h-11 rounded-full bg-[#2563EB] text-white flex items-center justify-center shadow-sm shrink-0 cursor-pointer active:scale-95 transition"
                title="Add Customer"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>

            {/* Grouped White Card List */}
            <div className="bg-white dark:bg-[#162032] rounded-[22px] p-3.5 shadow-[0_8px_26px_rgba(15,23,42,0.05)] border border-white/90 dark:border-slate-800/80">
              <div className="flex items-center justify-between pb-2 mb-1 border-b border-slate-100 dark:border-slate-800/80">
                <span className="text-[12px] font-bold text-[#0F172A] dark:text-white">
                  All Clients ({filteredCustomers.length})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveView('khata')}
                  className="text-[11px] font-bold text-[#2563EB] cursor-pointer"
                >
                  Khata Ledger →
                </button>
              </div>

              {filteredCustomers.length === 0 ? (
                <p className="text-xs text-[#64748B] text-center py-8">
                  No customers found. Tap + to add a new customer.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredCustomers.map((c) => (
                    <div
                      key={c.id}
                      onClick={() => setMobileProfileCustomer(c)}
                      className="py-2.5 flex items-center justify-between gap-3 cursor-pointer active:bg-slate-50/80 dark:active:bg-slate-800/40 rounded-xl px-1 transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[#EFF6FF] dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 font-extrabold text-sm flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-900/50">
                          {c.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-bold text-[#0F172A] dark:text-white truncate">
                            {c.name}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                            +91 {c.phone} • {c.totalOrdersCount} orders
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0 flex items-center gap-2">
                        <div>
                          <span
                            className={`block text-[11.5px] font-extrabold ${
                              c.outstandingBalance > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {c.outstandingBalance > 0
                              ? `${formatCurrency(c.outstandingBalance)} Due`
                              : 'Settled'}
                          </span>
                          <span className="block text-[10px] text-[#94A3B8]">
                            Total: {formatCurrency(c.totalPurchases)}
                          </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#94A3B8]" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Top Header */}
      <div className="hidden sm:flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-5 sm:w-6 h-5 sm:h-6 text-[#0984E3]" />
            Customer Directory
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Manage customer GSTINs, credit limits, and outstanding balances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <button
            type="button"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 h-10 px-4 bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs sm:text-sm font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add New Customer
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="hidden sm:flex p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs items-center justify-between">
        <div className="relative w-full max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by customer name, phone, or GSTIN..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>
        <span className="text-xs text-slate-400 hidden sm:inline">
          {filteredCustomers.length} registered parties
        </span>
      </div>

      {/* Customer Grid Cards (Desktop) */}
      <div className="hidden sm:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.map((c) => {
          const candidate = dueCandidates.find(
            (dc) => dc.partyType === 'customer' && dc.id === c.id
          );

          return (
            <div
              key={c.id}
              className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-3 flex flex-col justify-between hover:border-[#0984E3]/50 transition"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-bold text-sm flex items-center justify-center">
                      {c.name.substring(0, 1)}
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-slate-900 dark:text-white leading-tight">
                        {c.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 font-mono">{c.phone}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenEdit(c)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 pt-1">
                  {c.gstin && (
                    <p className="font-mono">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        GSTIN:
                      </span>{' '}
                      {c.gstin}
                    </p>
                  )}
                  {c.address && (
                    <p className="truncate flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" /> {c.address}
                    </p>
                  )}
                  {c.outstandingBalance > 0 && candidate && (
                    <p className="flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold pt-0.5">
                      <Calendar className="w-3 h-3 shrink-0" />
                      <span>Due Date: {formatDate(candidate.dueDate)}</span>
                    </p>
                  )}
                </div>

                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-xs tabular-nums">
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Total Purchases
                    </span>
                    <p className="font-bold font-mono text-slate-900 dark:text-white">
                      {formatCurrency(c.totalPurchases)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 uppercase font-semibold">
                      Outstanding Due
                    </span>
                    <p
                      className={`font-black font-mono ${
                        c.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
                      }`}
                    >
                      {formatCurrency(c.outstandingBalance)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveView('billing')}
                  className="flex-1 py-1.5 px-2 bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold rounded-lg transition text-center cursor-pointer"
                >
                  Create Bill
                </button>

                <button
                  type="button"
                  onClick={() => setActiveView('khata')}
                  className="flex-1 py-1.5 px-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-300 text-[11px] font-bold rounded-lg transition text-center cursor-pointer"
                >
                  View Khata
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add / Edit Customer Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
            </h3>

            {formError && (
              <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Customer / Business Name *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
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
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                >
                  Save Customer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* WhatsApp Communication & Reminder Modal */}
      <WhatsAppCommunicationModal
        isOpen={isWhatsAppModalOpen}
        onClose={() => setIsWhatsAppModalOpen(false)}
        business={business}
        customers={customers}
        suppliers={suppliers}
        invoices={invoices}
        purchases={purchases}
        initialPayload={whatsAppModalPayload}
      />
    </div>
  );
};
