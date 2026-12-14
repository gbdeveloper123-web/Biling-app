import React, { useState, useMemo } from 'react';
import {
  BookOpen,
  Plus,
  Share2,
  DollarSign,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  User,
  Clock,
  ChevronRight,
  Filter,
  CreditCard,
  MessageSquare,
  ArrowLeft,
  Download,
  Printer,
  CheckCircle,
  AlertCircle,
  Phone,
  FileSpreadsheet,
  FileCheck,
  BellRing,
  Calendar,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Customer, KhataEntry } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { celebrateTaskCompletion, playCoinSound } from '../utils/motion';
import { VyapariseText } from '../components/VyapariseLogo';
import {
  WhatsAppCommunicationModal,
  WhatsAppModalInitialPayload,
} from '../components/WhatsAppCommunicationModal';
import { InvoiceDetailDrawer } from '../components/InvoiceDetailDrawer';
import { buildInvoiceReturnSummary } from '../shared/salesReturnEngine';
import { buildDueReminderCandidates, loadPartyDueDates } from '../utils/whatsappService';
import { validatePaymentInput } from '../shared/validation';

export const KhataView: React.FC = () => {
  const { customers, suppliers, invoices, salesReturns, purchases, khata, business, recordKhataEntry } = useShop();

  const [searchTerm, setSearchTerm] = useState('');
  const [filterDueOnly, setFilterDueOnly] = useState(false);

  // Page toggle: null = Main Customers List; string = Dedicated Customer Statement Page
  const [selectedCustomerIdForStatement, setSelectedCustomerIdForStatement] = useState<string | null>(null);

  // Right-Side Invoice Detail Drawer state (preserves Ledger filters & scroll position)
  const [drawerInvoiceId, setDrawerInvoiceId] = useState<string | null>(null);
  const [ledgerMainTab, setLedgerMainTab] = useState<'customers' | 'invoices'>('customers');

  // WhatsApp Communication Modal State
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [whatsAppPayload, setWhatsAppPayload] = useState<WhatsAppModalInitialPayload | null>(null);

  // Modals
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [isCreditModalOpen, setIsCreditModalOpen] = useState(false);

  // Forms
  const [actionAmount, setActionAmount] = useState<number | ''>('');
  const [actionNotes, setActionNotes] = useState('');
  const [actionMethod, setActionMethod] = useState<'cash' | 'upi' | 'bank_transfer'>('upi');
  const [sendReceiptOnWhatsApp, setSendReceiptOnWhatsApp] = useState(true);
  const [khataFormError, setKhataFormError] = useState<string | null>(null);

  // Compute due dates for customers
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
      .filter((c) => c.partyType === 'customer')
      .forEach((c) => {
        map[c.id] = {
          dueDate: c.dueDate,
          referenceNo: c.referenceInvoiceNo || 'Khata Balance',
          isOverdue: c.status === 'overdue',
        };
      });
    return map;
  }, [customers, suppliers, invoices, purchases, isWhatsAppModalOpen]);

  // Filtered customer list
  const filteredCustomers = useMemo(() => {
    return customers.filter((c) => {
      const q = searchTerm.toLowerCase();
      const matchSearch = !q || c.name.toLowerCase().includes(q) || c.phone.includes(q);
      const matchDue = !filterDueOnly || c.outstandingBalance > 0;
      return matchSearch && matchDue;
    });
  }, [customers, searchTerm, filterDueOnly]);

  // Active customer for statement page
  const activeCustomer = useMemo(() => {
    if (!selectedCustomerIdForStatement) return null;
    return customers.find((c) => c.id === selectedCustomerIdForStatement) || null;
  }, [customers, selectedCustomerIdForStatement]);

  // Active customer ledger sorted chronologically
  const customerEntries = useMemo(() => {
    if (!activeCustomer) return [];
    return khata
      .filter((k) => k.partyType === 'customer' && k.partyId === activeCustomer.id)
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [khata, activeCustomer]);

  // Active customer's sales invoices (clickable to open Right-Side Invoice Detail Drawer)
  const customerInvoices = useMemo(() => {
    if (!activeCustomer) return [];
    return invoices
      .filter(
        (inv) =>
          inv.customerId === activeCustomer.id ||
          (activeCustomer.phone && inv.customerPhone === activeCustomer.phone)
      )
      .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
  }, [invoices, activeCustomer]);

  // All sales invoices filtered by Ledger search term (for top-level Sales Invoices tab)
  const ledgerFilteredInvoices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...invoices]
      .filter((inv) => {
        const matchQuery =
          !q ||
          inv.invoiceNo.toLowerCase().includes(q) ||
          inv.customerName.toLowerCase().includes(q) ||
          (inv.customerPhone && inv.customerPhone.includes(q));
        const matchDue = !filterDueOnly || inv.balanceDue > 0;
        return matchQuery && matchDue;
      })
      .sort((a, b) => new Date(b.invoiceDate).getTime() - new Date(a.invoiceDate).getTime());
  }, [invoices, searchTerm, filterDueOnly]);

  // Helper to resolve a KhataEntry to an Invoice ID (supports invoice entries & return entries)
  const resolveInvoiceIdForKhataEntry = (entry: KhataEntry): string | null => {
    if (entry.referenceType === 'invoice' && entry.referenceId) {
      const matched = invoices.find(
        (inv) => inv.id === entry.referenceId || inv.invoiceNo === entry.referenceId
      );
      if (matched) return matched.id;
    }
    if (entry.referenceType === 'return' && entry.referenceId) {
      const matchedRet = salesReturns.find(
        (r) => r.returnNumber === entry.referenceId || r.id === entry.referenceId
      );
      if (matchedRet) return matchedRet.invoiceId;
    }
    if (entry.notes) {
      const matchedByNote = invoices.find((inv) => entry.notes?.includes(inv.invoiceNo));
      if (matchedByNote) return matchedByNote.id;
    }
    return null;
  };

  // Summary numbers
  const totalDuesAll = customers.reduce((s, c) => s + (c.outstandingBalance || 0), 0);
  const customersWithDues = customers.filter((c) => c.outstandingBalance > 0);

  // Statement totals for active customer
  const statementStats = useMemo(() => {
    if (!customerEntries.length) {
      return { totalGiven: 0, totalReceived: 0 };
    }
    let totalGiven = 0;
    let totalReceived = 0;

    customerEntries.forEach((entry) => {
      if (entry.type === 'credit') {
        totalGiven += entry.amount;
      } else {
        totalReceived += entry.amount;
      }
    });

    return { totalGiven, totalReceived };
  }, [customerEntries]);

  // Open Customizable WhatsApp Reminder for a customer
  const handleOpenCustomerReminder = (c: Customer) => {
    const dueInfo = dueCandidatesMap[c.id];
    setWhatsAppPayload({
      tab: 'composer',
      category: 'customer_reminder',
      recipientType: 'customer',
      recipientId: c.id,
      recipientName: c.name,
      recipientPhone: c.phone,
      recipientGstin: c.gstin,
      outstandingAmount: c.outstandingBalance,
      dueDate: dueInfo?.dueDate || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      referenceNo: dueInfo?.referenceNo || 'KHATA-DUE',
    });
    setIsWhatsAppModalOpen(true);
  };

  // Open WhatsApp Payment Receipt PDF for a ledger entry or newly recorded payment
  const handleOpenEntryReceiptPdf = (c: Customer, amountPaid: number, balanceAfter: number, dateIso: string, notes?: string) => {
    const rcptNo = `RCPT-${Date.now().toString().slice(-6)}`;
    setWhatsAppPayload({
      tab: 'composer',
      category: 'payment_receipt_pdf',
      recipientType: 'customer',
      recipientId: c.id,
      recipientName: c.name,
      recipientPhone: c.phone,
      recipientGstin: c.gstin,
      outstandingAmount: amountPaid,
      referenceNo: rcptNo,
      receiptData: {
        receiptNo: rcptNo,
        receiptDate: dateIso,
        partyName: c.name,
        partyPhone: c.phone,
        partyGstin: c.gstin,
        partyAddress: c.address,
        partyType: 'customer',
        amountPaid,
        paymentMethod: actionMethod || 'upi',
        referenceNo: dueCandidatesMap[c.id]?.referenceNo || 'Khata Account',
        previousBalance: balanceAfter + amountPaid,
        balanceAfter,
        notes: notes || `Payment received by ${business.name}`,
      },
    });
    setIsWhatsAppModalOpen(true);
  };

  // Handle Receive Payment (Paisa Aaya)
  const handleReceivePayment = (e: React.FormEvent) => {
    e.preventDefault();
    setKhataFormError(null);
    if (!activeCustomer) return;

    const amt = Number(actionAmount);
    const check = validatePaymentInput({
      partyId: activeCustomer.id,
      partyType: 'customer',
      amount: amt,
      type: 'payment_in',
      notes: actionNotes,
    });
    if (!check.valid) {
      setKhataFormError(Object.values(check.errors)[0] || 'Please enter a valid payment amount.');
      return;
    }

    const newBal = Math.max(0, activeCustomer.outstandingBalance - amt);
    const nowIso = new Date().toISOString();
    const noteText = actionNotes || `Payment received via ${actionMethod.toUpperCase()}`;

    recordKhataEntry({
      partyType: 'customer',
      partyId: activeCustomer.id,
      partyName: activeCustomer.name,
      partyPhone: activeCustomer.phone,
      date: nowIso,
      type: 'payment_in',
      amount: amt,
      balanceAfter: newBal,
      referenceType: 'manual_payment',
      notes: noteText,
    });

    playCoinSound();
    celebrateTaskCompletion(`Payment of ₹${amt.toLocaleString('en-IN')} received from ${activeCustomer.name}!`);
    setActionAmount('');
    setActionNotes('');
    setIsPaymentModalOpen(false);

    if (sendReceiptOnWhatsApp) {
      handleOpenEntryReceiptPdf(activeCustomer, amt, newBal, nowIso, noteText);
    }
  };

  // Handle Give Udhaar (Paisa Gaya / Credit)
  const handleGiveCredit = (e: React.FormEvent) => {
    e.preventDefault();
    setKhataFormError(null);
    if (!activeCustomer) return;

    const amt = Number(actionAmount);
    const check = validatePaymentInput({
      partyId: activeCustomer.id,
      partyType: 'customer',
      amount: amt,
      type: 'credit',
      notes: actionNotes,
    });
    if (!check.valid) {
      setKhataFormError(Object.values(check.errors)[0] || 'Please enter a valid credit amount.');
      return;
    }

    const newBal = activeCustomer.outstandingBalance + amt;

    recordKhataEntry({
      partyType: 'customer',
      partyId: activeCustomer.id,
      partyName: activeCustomer.name,
      partyPhone: activeCustomer.phone,
      date: new Date().toISOString(),
      type: 'credit',
      amount: amt,
      balanceAfter: newBal,
      referenceType: 'manual_credit',
      notes: actionNotes || 'Manual udhaar / credit entry',
    });

    celebrateTaskCompletion('Credit recorded in Khata ledger!');
    setActionAmount('');
    setActionNotes('');
    setIsCreditModalOpen(false);
  };

  // Format accurate date & time
  const formatDateTime = (isoDate: string) => {
    try {
      const d = new Date(isoDate);
      return d.toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });
    } catch {
      return formatDate(isoDate);
    }
  };

  // Download statement as CSV
  const handleDownloadCsvStatement = () => {
    if (!activeCustomer) return;
    let csv = `Customer Statement - ${activeCustomer.name}\n`;
    csv += `Phone: ${activeCustomer.phone}\n`;
    csv += `Business: ${business.name}\n`;
    csv += `Current Outstanding Balance: INR ${activeCustomer.outstandingBalance}\n\n`;
    csv += 'Date & Time,Type,Amount (INR),Balance After,Details / Notes\n';

    customerEntries.forEach((entry) => {
      const typeStr = entry.type === 'payment_in' ? 'Payment In (Received)' : 'Credit Given (Udhaar)';
      csv += `"${formatDateTime(entry.date)}","${typeStr}",${entry.amount.toFixed(2)},${entry.balanceAfter.toFixed(2)},"${entry.notes || ''}"\n`;
    });

    csv += `\nGenerated by VYAPARRISE and powered by GOLDEN BAZAAR\n`;

    const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Statement_${activeCustomer.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Print Statement
  const handlePrintStatement = () => {
    window.print();
  };

  // ==============================================================
  // VIEW 2: DEDICATED CUSTOMER STATEMENT PAGE
  // ==============================================================
  if (selectedCustomerIdForStatement && activeCustomer) {
    const activeDueInfo = dueCandidatesMap[activeCustomer.id];
    return (
      <div className="p-3 sm:p-6 lg:p-8 max-w-5xl mx-auto space-y-6 animate-in fade-in duration-150">
        {/* Top Navigation & Back Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-4 print:hidden">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSelectedCustomerIdForStatement(null)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-[#202B33] dark:hover:bg-[#2A3642] text-slate-800 dark:text-white text-xs font-bold transition shadow-2xs active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 text-[#0984E3] dark:text-[#00CEC9]" />
              <span>Back to Customers</span>
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Customer Ledger Statement
              </h2>
              <p className="text-xs text-slate-500 font-mono">
                {activeCustomer.name} • {activeCustomer.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadCsvStatement}
              className="flex items-center gap-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
            >
              <Download className="w-3.5 h-3.5" /> Download CSV
            </button>
            <button
              onClick={handlePrintStatement}
              className="flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white dark:bg-slate-700 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" /> Print
            </button>
          </div>
        </div>

        {/* Customer Profile & Balance Overview Card */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white dark:bg-[#182026] border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-5">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 text-[#0984E3] dark:text-[#00CEC9] font-black text-xl flex items-center justify-center shrink-0">
                {activeCustomer.name.substring(0, 1).toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-white flex flex-wrap items-center gap-2">
                  <span>{activeCustomer.name}</span>
                  {activeCustomer.outstandingBalance > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                      Udhaar Due
                    </span>
                  )}
                  {activeCustomer.outstandingBalance > 0 && activeDueInfo && (
                    <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Due: {formatDate(activeDueInfo.dueDate)}
                    </span>
                  )}
                </h3>
                <p className="text-xs text-slate-500 font-mono mt-0.5">
                  Phone: {activeCustomer.phone} {activeCustomer.gstin ? `| GSTIN: ${activeCustomer.gstin}` : ''}
                </p>
              </div>
            </div>

            {/* Current Net Balance */}
            <div className="text-left md:text-right bg-slate-50 dark:bg-[#202B33] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 shrink-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Net Outstanding Udhaar
              </span>
              <p className={`text-2xl font-black font-mono ${
                activeCustomer.outstandingBalance > 0 ? 'text-rose-600' : 'text-emerald-600'
              }`}>
                {formatCurrency(activeCustomer.outstandingBalance)}
              </p>
            </div>
          </div>

          {/* Quick Metrics Bar: Total Given vs Total Received */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40">
              <span className="text-[11px] font-bold text-rose-700 dark:text-rose-400 uppercase tracking-wider block">
                Total Credit Given (Udhaar)
              </span>
              <p className="text-xl font-black text-rose-700 dark:text-rose-300 mt-1 font-mono">
                {formatCurrency(statementStats.totalGiven || activeCustomer.totalPurchases)}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/40">
              <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400 uppercase tracking-wider block">
                Total Payment Received
              </span>
              <p className="text-xl font-black text-emerald-700 dark:text-emerald-300 mt-1 font-mono">
                {formatCurrency(statementStats.totalReceived)}
              </p>
            </div>
          </div>

          {/* Action Buttons Bar */}
          <div className="flex flex-wrap items-center gap-2.5 pt-2 print:hidden">
            <button
              onClick={() => {
                setActionAmount('');
                setActionNotes('');
                setIsPaymentModalOpen(true);
              }}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
            >
              <ArrowDownLeft className="w-4 h-4" /> Record Payment
            </button>

            <button
              onClick={() => {
                setActionAmount('');
                setActionNotes('');
                setIsCreditModalOpen(true);
              }}
              className="flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-2.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold shadow-xs active:scale-95 transition cursor-pointer"
            >
              <ArrowUpRight className="w-4 h-4" /> Give Udhaar
            </button>
          </div>
        </div>

        {/* Customer Sales Invoices Section — Click any invoice to open Right-Side Detail Drawer */}
        <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm p-4 sm:p-6 space-y-3 print:hidden">
          <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0984E3]" />
                Sales Invoices ({customerInvoices.length})
              </h4>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click any invoice to view full items, GST breakdown, PDF download, or process a product-wise Sales Return.
              </p>
            </div>
          </div>

          {customerInvoices.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">
              No sales invoices linked to this customer yet.
            </div>
          ) : (
            <div className="overflow-x-auto -mx-1 sm:mx-0">
              <table className="w-full text-xs text-left min-w-[600px]">
                <thead>
                  <tr className="border-b border-[#DFE6E9] dark:border-[#2A3642] text-[10.5px] font-bold text-slate-400 uppercase bg-slate-50 dark:bg-[#202B33]">
                    <th className="py-2.5 px-3">Invoice #</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-center">Items</th>
                    <th className="py-2.5 px-3 text-right">Grand Total</th>
                    <th className="py-2.5 px-3 text-right">Returned</th>
                    <th className="py-2.5 px-3 text-right">Balance Due</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {customerInvoices.map((inv) => {
                    const summary = buildInvoiceReturnSummary(inv, salesReturns);
                    return (
                      <tr
                        key={inv.id}
                        onClick={() => setDrawerInvoiceId(inv.id)}
                        className="hover:bg-[#0984E3]/[0.05] dark:hover:bg-[#0984E3]/10 cursor-pointer transition group"
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3] group-hover:underline">
                          {inv.invoiceNo}
                        </td>
                        <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-mono">
                          {formatDate(inv.invoiceDate)}
                        </td>
                        <td className="py-2.5 px-3 text-center text-slate-500">
                          {inv.items.length} ({summary.totalSoldQty} qty)
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(inv.grandTotal)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono text-amber-600 font-semibold">
                          {summary.totalReturnedAmount > 0
                            ? `-${formatCurrency(summary.totalReturnedAmount)}`
                            : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                          {summary.currentOutstandingBalance > 0.01
                            ? formatCurrency(summary.currentOutstandingBalance)
                            : formatCurrency(0)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              summary.computedInvoiceStatus === 'Paid'
                                ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                                : summary.computedInvoiceStatus === 'Partially Returned'
                                ? 'bg-[#0984E3]/12 text-[#0984E3]'
                                : summary.computedInvoiceStatus === 'Fully Returned'
                                ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                : summary.computedInvoiceStatus === 'Partially Paid'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                            }`}
                          >
                            {summary.computedInvoiceStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Ledger Statement Timeline Table */}
        <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#0984E3]" />
              Detailed Transaction History
            </h4>
            <span className="text-xs font-mono text-slate-400">
              {customerEntries.length} Transactions
            </span>
          </div>

          {/* Mobile Statement Transactions List (md:hidden) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {customerEntries.length === 0 ? (
              <div className="py-10 text-center text-slate-400 text-xs">
                No khata entries recorded for this customer yet.
              </div>
            ) : (
              customerEntries.map((entry) => {
                const isCredit = entry.type === 'credit';
                const isReturnEntry = entry.referenceType === 'return';
                const linkedInvoiceId = resolveInvoiceIdForKhataEntry(entry);
                return (
                  <div
                    key={entry.id}
                    onClick={() => {
                      if (linkedInvoiceId) setDrawerInvoiceId(linkedInvoiceId);
                    }}
                    className={`py-3 px-1 space-y-2 ${
                      linkedInvoiceId ? 'cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/40' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      {isReturnEntry ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#0984E3]/12 text-[#0984E3]">
                          <RotateCcw className="w-3.5 h-3.5" />
                          Sales Return / Credit Note
                        </span>
                      ) : isCredit ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                          <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
                          {entry.referenceType === 'invoice' ? 'Sales Invoice Due' : 'Credit Given'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                          Payment Received
                        </span>
                      )}
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        {formatDateTime(entry.date)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between bg-slate-50 dark:bg-[#202B33] p-2.5 rounded-xl">
                      <div>
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Amount</span>
                        <span
                          className={`font-black font-mono text-base ${
                            isReturnEntry
                              ? 'text-[#0984E3]'
                              : isCredit
                              ? 'text-rose-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {isCredit ? '+' : '-'}{formatCurrency(entry.amount)}
                        </span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-semibold block">Balance After</span>
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-white">
                          {formatCurrency(entry.balanceAfter)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {entry.notes ? (
                        <p className="text-[11px] text-slate-500 italic px-1 truncate">
                          Note: {entry.notes}
                        </p>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                        {linkedInvoiceId && (
                          <button
                            type="button"
                            onClick={() => setDrawerInvoiceId(linkedInvoiceId)}
                            className="px-2.5 py-1 rounded-lg bg-[#0984E3]/10 text-[#0984E3] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" /> View Invoice
                          </button>
                        )}
                        {!isCredit && !isReturnEntry && (
                          <button
                            onClick={() =>
                              handleOpenEntryReceiptPdf(
                                activeCustomer,
                                entry.amount,
                                entry.balanceAfter,
                                entry.date,
                                entry.notes
                              )
                            }
                            className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <FileCheck className="w-3 h-3" /> Receipt PDF
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table (hidden md:block) */}
          <div className="hidden md:block overflow-x-auto -mx-1 sm:mx-0">
            <table className="w-full text-xs text-left min-w-[680px]">
              <thead>
                <tr className="border-b border-[#DFE6E9] dark:border-[#2A3642] text-[11px] font-bold text-slate-400 uppercase bg-slate-50 dark:bg-[#202B33]">
                  <th className="py-2.5 px-3">Date &amp; Time</th>
                  <th className="py-2.5 px-3">Transaction Type</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-3 text-right">Balance After</th>
                  <th className="py-2.5 px-3">Details / Notes</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {customerEntries.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-400">
                      No khata entries recorded for this customer yet.
                    </td>
                  </tr>
                ) : (
                  customerEntries.map((entry) => {
                    const isCredit = entry.type === 'credit';
                    const isReturnEntry = entry.referenceType === 'return';
                    const linkedInvoiceId = resolveInvoiceIdForKhataEntry(entry);
                    return (
                      <tr
                        key={entry.id}
                        onClick={() => {
                          if (linkedInvoiceId) setDrawerInvoiceId(linkedInvoiceId);
                        }}
                        className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition ${
                          linkedInvoiceId ? 'cursor-pointer' : ''
                        }`}
                      >
                        {/* Accurate Date & Time */}
                        <td className="py-2 px-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                          {formatDateTime(entry.date)}
                        </td>

                        {/* Transaction Type Badge */}
                        <td className="py-2 px-3">
                          {isReturnEntry ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-[#0984E3]/12 text-[#0984E3]">
                              <RotateCcw className="w-3.5 h-3.5" />
                              Sales Return ({entry.referenceId || 'CN'})
                            </span>
                          ) : isCredit ? (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                              <ArrowUpRight className="w-3.5 h-3.5 text-rose-600" />
                              {entry.referenceType === 'invoice'
                                ? `Invoice Due (${entry.referenceId || 'Bill'})`
                                : 'Credit Given (Udhaar)'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                              <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                              Payment Received
                            </span>
                          )}
                        </td>

                        {/* Amount */}
                        <td
                          className={`py-2 px-3 text-right font-black font-mono text-xs sm:text-sm ${
                            isReturnEntry
                              ? 'text-[#0984E3]'
                              : isCredit
                              ? 'text-rose-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {isCredit ? '+' : '-'}{formatCurrency(entry.amount)}
                        </td>

                        {/* Balance After */}
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatCurrency(entry.balanceAfter)}
                        </td>

                        {/* Notes */}
                        <td className="py-3 px-3 text-slate-500 max-w-[220px] truncate" title={entry.notes || ''}>
                          {entry.notes || '-'}
                        </td>

                        {/* Action */}
                        <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="inline-flex items-center gap-1.5">
                            {linkedInvoiceId && (
                              <button
                                type="button"
                                onClick={() => setDrawerInvoiceId(linkedInvoiceId)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0984E3]/10 hover:bg-[#0984E3]/20 text-[#0984E3] text-[10px] font-bold transition cursor-pointer"
                                title="Open Invoice Detail & Sales Return Drawer"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Invoice Details</span>
                              </button>
                            )}
                            {!isCredit && !isReturnEntry && (
                              <button
                                onClick={() =>
                                  handleOpenEntryReceiptPdf(
                                    activeCustomer,
                                    entry.amount,
                                    entry.balanceAfter,
                                    entry.date,
                                    entry.notes
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold transition cursor-pointer"
                                title="Send Payment Receipt PDF via WhatsApp"
                              >
                                <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                                <span>Receipt PDF</span>
                              </button>
                            )}
                            {!linkedInvoiceId && isCredit && (
                              <span className="text-[10px] text-slate-300 dark:text-slate-700">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Statement Footer Branding */}
          <div className="pt-6 mt-6 border-t border-[#DFE6E9] dark:border-[#2A3642] text-center">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest">
              <span>Generated by</span>
              <VyapariseText size="xs" />
              <span>and powered by <span className="text-[#E17055] font-black">GOLDEN BAZAAR</span></span>
            </div>
            <p className="text-[10px] text-slate-400 mt-0.5">
              Accurate verified business record • {business.name}
            </p>
          </div>
        </div>

        {/* Modal: Receive Payment */}
        {isPaymentModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl p-6 w-full max-w-md animate-modal-pop">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                Record Payment
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Record payment received from {activeCustomer.name}
              </p>

              <form onSubmit={handleReceivePayment} className="space-y-4">
                <div>
                  {khataFormError && (
                    <div className="mb-3 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-semibold text-rose-700 dark:text-rose-300">
                      {khataFormError}
                    </div>
                  )}
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Amount Received (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={actionAmount}
                    onChange={(e) => setActionAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                    placeholder="Enter amount..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['upi', 'cash', 'bank_transfer'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setActionMethod(m)}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition uppercase cursor-pointer ${
                          actionMethod === m
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Notes / Remarks
                  </label>
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder="e.g. Cleared GPay #12938"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsPaymentModalOpen(false)}
                    className="w-1/2 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2 text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 rounded-xl cursor-pointer"
                  >
                    Save Payment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Give Credit (Udhaar) */}
        {isCreditModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
            <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-2xl p-6 w-full max-w-md animate-modal-pop">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1 flex items-center gap-1.5">
                <ArrowUpRight className="w-4 h-4 text-rose-600" />
                Give Udhaar (Credit Entry)
              </h3>
              <p className="text-xs text-slate-400 mb-4">
                Add new credit entry for {activeCustomer.name}
              </p>

              <form onSubmit={handleGiveCredit} className="space-y-4">
                {khataFormError && (
                  <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-semibold text-rose-700 dark:text-rose-300">
                    {khataFormError}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Credit Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={actionAmount}
                    onChange={(e) => setActionAmount(e.target.value ? Number(e.target.value) : '')}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                    placeholder="Enter amount..."
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Reason / Item Details
                  </label>
                  <input
                    type="text"
                    value={actionNotes}
                    onChange={(e) => setActionNotes(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    placeholder="e.g. 2 Shirts and 1 Jeans on credit"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreditModalOpen(false)}
                    className="w-1/2 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="w-1/2 py-2 text-xs font-bold bg-rose-600 text-white hover:bg-rose-700 rounded-xl cursor-pointer"
                  >
                    Save Udhaar
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* WhatsApp Communication & PDF Modal */}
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

        {/* Right-Side Invoice Detail & Product-Wise Sales Return Drawer */}
        <InvoiceDetailDrawer
          invoiceId={drawerInvoiceId}
          onClose={() => setDrawerInvoiceId(null)}
        />
      </div>
    );
  }

  // ==============================================================
  // VIEW 1: MAIN CUSTOMER DIRECTORY (CUSTOMER LIST ONLY)
  // ==============================================================
  return (
    <div className="vy-view-container space-y-3.5 sm:space-y-4.5">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 vy-card-surface p-3.5 sm:p-4 rounded-2xl">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-600" />
            <span>Digital Khata / Udhaar Register</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click on any customer to view their ledger statement, credit entries, and payment history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Global Summary Badge */}
          <div className="flex items-center gap-3 p-2 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-900/60">
            <div>
              <span className="text-[9.5px] font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider block">
                Total Customer Udhaar
              </span>
              <p className="text-sm sm:text-base font-bold text-amber-700 dark:text-amber-300 font-mono">
                {formatCurrency(totalDuesAll)}
              </p>
            </div>
            <span className="text-xs px-2 py-0.5 bg-amber-200/80 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 rounded-lg font-bold">
              {customersWithDues.length} Due
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 vy-card-surface p-3 rounded-2xl">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search customer by name or mobile number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3.5 py-1.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-[#0984E3]"
          />
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilterDueOnly(!filterDueOnly)}
            className={`px-3 py-1.5 text-xs font-bold rounded-xl transition flex items-center gap-1.5 cursor-pointer ${
              filterDueOnly
                ? 'bg-rose-600 text-white shadow-xs'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            {filterDueOnly ? 'Showing Dues Only' : 'Show Only Dues'}
          </button>
        </div>
      </div>

      {/* Customer Grid Cards - Clean, modern, responsive */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredCustomers.length === 0 ? (
          <div className="col-span-full py-16 text-center text-slate-400 bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642]">
            <User className="w-8 h-8 mx-auto mb-2 text-slate-300 opacity-60" />
            <p className="text-xs font-medium">No customers found matching your search.</p>
          </div>
        ) : (
          filteredCustomers.map((c) => {
            const hasDue = c.outstandingBalance > 0;
            const dueInfo = dueCandidatesMap[c.id];
            return (
              <div
                key={c.id}
                onClick={() => setSelectedCustomerIdForStatement(c.id)}
                className="p-3 sm:p-4 rounded-xl sm:rounded-2xl vy-card-surface hover:shadow-md hover:border-[#0984E3] dark:hover:border-[#00CEC9] transition cursor-pointer flex flex-col justify-between group active:scale-[0.99]"
              >
                <div>
                  <div className="flex items-start justify-between gap-2.5 mb-1.5 sm:mb-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8.5 h-8.5 sm:w-10 sm:h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] dark:bg-[#00CEC9]/15 dark:text-[#00CEC9] font-bold text-xs sm:text-sm flex items-center justify-center shrink-0">
                        {c.name.substring(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white group-hover:text-[#0984E3] dark:group-hover:text-[#00CEC9] transition line-clamp-1">
                          {c.name}
                        </h4>
                        <p className="text-[10px] sm:text-[11px] text-slate-500 font-mono flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-slate-400" /> {c.phone}
                        </p>
                      </div>
                    </div>

                    {hasDue ? (
                      <div className="flex flex-col items-end gap-0.5">
                        <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300">
                          Due
                        </span>
                        {dueInfo && (
                          <span className="text-[8.5px] font-mono text-slate-500">
                            Due: {formatDate(dueInfo.dueDate)}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Clear
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-2 sm:pt-3 mt-2 sm:mt-3 border-t border-[#DFE6E9] dark:border-[#2A3642] flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-slate-400 block">
                      Balance Udhaar
                    </span>
                    <p className={`text-sm sm:text-base font-black font-mono ${hasDue ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {formatCurrency(c.outstandingBalance)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => setSelectedCustomerIdForStatement(c.id)}
                      className="text-xs font-bold text-[#0984E3] dark:text-[#00CEC9] flex items-center gap-0.5 group-hover:translate-x-0.5 transition cursor-pointer"
                    >
                      <span>Statement</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Main Ledger Sales Invoices Switchable Section (Quick Access right from Ledger home) */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#DFE6E9] dark:border-[#2A3642] shadow-sm p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFE6E9] dark:border-[#2A3642] pb-3">
          <div>
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0984E3]" />
              Sales Invoices Ledger ({ledgerFilteredInvoices.length})
            </h3>
            <p className="text-[11px] text-slate-500">
              Click any Sales Invoice row to inspect complete invoice details, PDF download, or process a product-wise Sales Return.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setLedgerMainTab(ledgerMainTab === 'invoices' ? 'customers' : 'invoices')}
              className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#0984E3]/10 text-[#0984E3] hover:bg-[#0984E3]/20 transition cursor-pointer"
            >
              {ledgerMainTab === 'invoices' ? 'Show Compact (Top 8)' : `Show All (${ledgerFilteredInvoices.length})`}
            </button>
          </div>
        </div>

        {ledgerFilteredInvoices.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No sales invoices match the current filter.
          </div>
        ) : (
          <div className="overflow-x-auto -mx-1 sm:mx-0">
            <table className="w-full text-xs text-left min-w-[640px]">
              <thead>
                <tr className="border-b border-[#DFE6E9] dark:border-[#2A3642] text-[10.5px] font-bold text-slate-400 uppercase bg-slate-50 dark:bg-[#202B33]">
                  <th className="py-2.5 px-3">Invoice #</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-right">Grand Total</th>
                  <th className="py-2.5 px-3 text-right">Returned</th>
                  <th className="py-2.5 px-3 text-right">Due Balance</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {(ledgerMainTab === 'invoices'
                  ? ledgerFilteredInvoices
                  : ledgerFilteredInvoices.slice(0, 8)
                ).map((inv) => {
                  const summary = buildInvoiceReturnSummary(inv, salesReturns);
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setDrawerInvoiceId(inv.id)}
                      className="hover:bg-[#0984E3]/[0.05] dark:hover:bg-[#0984E3]/10 cursor-pointer transition group"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3] group-hover:underline">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {inv.customerName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono">
                        {formatDate(inv.invoiceDate)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-600 font-semibold">
                        {summary.totalReturnedAmount > 0
                          ? `-${formatCurrency(summary.totalReturnedAmount)}`
                          : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                        {summary.currentOutstandingBalance > 0.01
                          ? formatCurrency(summary.currentOutstandingBalance)
                          : formatCurrency(0)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                            summary.computedInvoiceStatus === 'Paid'
                              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                              : summary.computedInvoiceStatus === 'Partially Returned'
                              ? 'bg-[#0984E3]/12 text-[#0984E3]'
                              : summary.computedInvoiceStatus === 'Fully Returned'
                              ? 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                              : summary.computedInvoiceStatus === 'Partially Paid'
                              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : 'bg-rose-500/12 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {summary.computedInvoiceStatus}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Footer Branding on Main page as well */}
      <div className="pt-6 border-t border-[#DFE6E9] dark:border-[#2A3642] text-center">
        <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-slate-400 uppercase tracking-widest">
          <span>Generated by</span>
          <VyapariseText size="xs" />
          <span>and powered by <span className="text-[#E17055] font-black">GOLDEN BAZAAR</span></span>
        </div>
      </div>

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

      {/* Right-Side Invoice Detail & Product-Wise Sales Return Drawer */}
      <InvoiceDetailDrawer
        invoiceId={drawerInvoiceId}
        onClose={() => setDrawerInvoiceId(null)}
      />
    </div>
  );
};

