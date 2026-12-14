import React, { useState, useMemo } from 'react';
import {
  FileText,
  Search,
  Printer,
  Share2,
  Trash2,
  Filter,
  DollarSign,
  Plus,
  RotateCcw,
  CheckCircle,
  Copy,
  MessageSquare,
  FileCheck,
  BellRing,
  FileSpreadsheet,
  Download,
  Archive,
  Loader2,
  ChevronRight,
  ArrowLeft,
  CreditCard,
  Truck,
  Package,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { downloadFilesAsZip, FileToZip } from '../utils/zipDownloader';
import { Invoice } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { celebrateTaskCompletion } from '../utils/motion';
import {
  DateRangeFilter,
  INITIAL_DATE_RANGE,
  DateRangeState,
  matchesDateRange,
} from '../components/DateRangeFilter';
import {
  WhatsAppCommunicationModal,
  WhatsAppModalInitialPayload,
} from '../components/WhatsAppCommunicationModal';
import { WhatsAppSendModal } from '../components/WhatsAppSendModal';
import { InvoiceDetailDrawer } from '../components/InvoiceDetailDrawer';
import { buildInvoiceReturnSummary } from '../shared/salesReturnEngine';

export const InvoicesView: React.FC = () => {
  const {
    invoices,
    salesReturns,
    quotations,
    customers,
    suppliers,
    purchases,
    business,
    setActiveView,
    setSelectedInvoiceForPrint,
    cancelInvoice,
    createInvoice,
    recordKhataEntry,
  } = useShop();

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [drawerInvoiceId, setDrawerInvoiceId] = useState<string | null>(null);
  const [dateFilter, setDateFilter] = useState<DateRangeState>(INITIAL_DATE_RANGE);

  // WhatsApp Communication Modal State
  const [isWhatsAppModalOpen, setIsWhatsAppModalOpen] = useState(false);
  const [whatsAppPayload, setWhatsAppPayload] = useState<WhatsAppModalInitialPayload | null>(null);
  const [selectedInvoiceForWhatsApp, setSelectedInvoiceForWhatsApp] = useState<Invoice | null>(null);

  // Cancel dialog state
  const [cancelModalInvoice, setCancelModalInvoice] = useState<Invoice | null>(null);
  const [cancelReason, setCancelReason] = useState('Customer returned items');

  // Payment Recording state
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [paymentAmount, setPaymentAmount] = useState<number | ''>('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer'>('upi');
  const [sendReceiptAfterPayment, setSendReceiptAfterPayment] = useState(true);

  // Mobile Reference Order Details View State
  const [mobileDetailInvoice, setMobileDetailInvoice] = useState<Invoice | null>(null);

  // Filtered invoices
  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      // Search
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        !q ||
        inv.invoiceNo.toLowerCase().includes(q) ||
        inv.customerName.toLowerCase().includes(q) ||
        (inv.customerPhone && inv.customerPhone.includes(q));

      // Status
      const matchesStatus = statusFilter === 'all' || inv.paymentStatus === statusFilter;

      // Date filter
      const matchesDate = matchesDateRange(inv.invoiceDate, dateFilter);

      return matchesSearch && matchesStatus && matchesDate;
    });
  }, [invoices, searchTerm, statusFilter, dateFilter]);

  // Aggregate stats
  const totalBilled = filteredInvoices
    .filter((i) => i.paymentStatus !== 'cancelled')
    .reduce((s, i) => s + i.grandTotal, 0);

  const totalCollected = filteredInvoices
    .filter((i) => i.paymentStatus !== 'cancelled')
    .reduce((s, i) => s + i.amountPaid, 0);

  const totalOutstanding = filteredInvoices
    .filter((i) => i.paymentStatus !== 'cancelled')
    .reduce((s, i) => s + i.balanceDue, 0);

  // Duplicate Invoice
  const handleDuplicate = (inv: Invoice) => {
    const nextNumber = business.invoiceSettings.startingNumber + 1;
    const newInvoice = createInvoice({
      ...inv,
      invoiceNo: `${business.invoiceSettings.invoicePrefix}${nextNumber}`,
      invoiceDate: new Date().toISOString(),
      dueDate: new Date().toISOString(),
      paymentStatus: 'paid',
      amountPaid: inv.grandTotal,
      balanceDue: 0,
      notes: `Duplicated from ${inv.invoiceNo}`,
    });
    setSelectedInvoiceForPrint(newInvoice);
  };

  // Submit Cancel
  const handleConfirmCancel = () => {
    if (!cancelModalInvoice) return;
    cancelInvoice(cancelModalInvoice.id, cancelReason);
    celebrateTaskCompletion(`Invoice #${cancelModalInvoice.invoiceNo} cancelled.`);
    setCancelModalInvoice(null);
  };

  // One-Click Download All Invoices as ZIP
  const [isDownloadingAll, setIsDownloadingAll] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);

  const handleDownloadAllZip = async () => {
    if (filteredInvoices.length === 0) {
      alert('No invoices available in current selection to download.');
      return;
    }
    try {
      setIsDownloadingAll(true);
      setDownloadProgress(5);

      // 1. Build comprehensive CSV register
      let csv = 'Invoice No,Date,Customer Name,Phone,GSTIN,Payment Status,Payment Method,Subtotal,Discount,Taxable,CGST,SGST,IGST,Grand Total,Amount Paid,Balance Due\n';
      filteredInvoices.forEach((inv) => {
        csv += `"${inv.invoiceNo}","${inv.invoiceDate}","${(inv.customerName || '').replace(/"/g, '""')}","${inv.customerPhone || ''}","${inv.customerGstin || ''}","${inv.paymentStatus}","${inv.paymentMethod}",${inv.subtotal},${inv.discount},${inv.taxableAmount},${inv.cgstAmount},${inv.sgstAmount},${inv.igstAmount},${inv.grandTotal},${inv.amountPaid},${inv.balanceDue}\n`;
      });

      const files: FileToZip[] = [
        {
          filename: 'Invoices_Register_Summary.csv',
          content: csv,
        },
      ];

      // 2. Individual invoice receipts
      filteredInvoices.forEach((inv) => {
        const itemLines = inv.items
          .map(
            (it, idx) =>
              `${idx + 1}. ${it.productName} | Qty: ${it.quantity} | Rate: ₹${it.price} | Tax: ${it.gstRate || 0}% | Total: ₹${it.total}`
          )
          .join('\n');

        const invText = `=====================================================
${business.name}
GSTIN: ${business.gstin || 'Unregistered'}
Address: ${business.address || ''}, ${business.city || ''}
Phone: ${business.phone || ''} | Email: ${business.email || ''}
=====================================================
TAX INVOICE: ${inv.invoiceNo}
Date: ${formatDate(inv.invoiceDate, true)}
Payment Mode: ${inv.paymentMethod.toUpperCase()} | Status: ${inv.paymentStatus.toUpperCase()}

CUSTOMER DETAILS:
Name: ${inv.customerName || 'Walk-in Customer'}
Phone: ${inv.customerPhone || 'N/A'}
GSTIN: ${inv.customerGstin || 'N/A'}
Address: ${inv.customerAddress || 'N/A'}
-----------------------------------------------------
ITEMS:
${itemLines}
-----------------------------------------------------
Subtotal: ₹${inv.subtotal.toFixed(2)}
Discount: ₹${inv.discount.toFixed(2)}
Taxable: ₹${inv.taxableAmount.toFixed(2)}
CGST: ₹${inv.cgstAmount.toFixed(2)}
SGST: ₹${inv.sgstAmount.toFixed(2)}
IGST: ₹${inv.igstAmount.toFixed(2)}
GRAND TOTAL: ₹${inv.grandTotal.toFixed(2)}
Amount Paid: ₹${inv.amountPaid.toFixed(2)}
Balance Due: ₹${inv.balanceDue.toFixed(2)}
=====================================================
Thank you for your business!
Generated by VYAPARRISE
=====================================================`;

        files.push({
          filename: `invoices/${inv.invoiceNo.replace(/[/\\?%*:|"<>]/g, '_')}.txt`,
          content: invText,
        });
      });

      const dateStr = new Date().toISOString().split('T')[0];
      await downloadFilesAsZip(`VYAPARRISE_Invoices_${dateStr}.zip`, files, (pct) => {
        setDownloadProgress(pct);
      });

      celebrateTaskCompletion(`All ${filteredInvoices.length} invoices downloaded as ZIP archive!`);
    } catch (err: any) {
      alert(`Failed to create ZIP download: ${err.message || err}`);
    } finally {
      setIsDownloadingAll(false);
      setDownloadProgress(null);
    }
  };

  // Open Two-Method WhatsApp Connect Send Modal
  const handleSendInvoicePdfOnWhatsApp = (inv: Invoice) => {
    setSelectedInvoiceForWhatsApp(inv);
  };

  // Open WhatsApp Payment Receipt PDF Composer
  const handleSendPaymentReceiptOnWhatsApp = (inv: Invoice, customAmount?: number, customMethod?: string) => {
    const amt = customAmount || inv.amountPaid || inv.grandTotal;
    const balAfter = customAmount !== undefined ? Math.max(0, inv.balanceDue - customAmount) : inv.balanceDue;
    const rcptNo = `RCPT-${inv.invoiceNo}-${Date.now().toString().slice(-4)}`;
    setWhatsAppPayload({
      tab: 'composer',
      category: 'payment_receipt_pdf',
      recipientType: 'customer',
      recipientId: inv.customerId,
      recipientName: inv.customerName,
      recipientPhone: inv.customerPhone || '',
      recipientGstin: inv.customerGstin,
      outstandingAmount: amt,
      dueDate: inv.dueDate ? inv.dueDate.split('T')[0] : inv.invoiceDate.split('T')[0],
      referenceNo: rcptNo,
      invoice: inv,
      receiptData: {
        receiptNo: rcptNo,
        receiptDate: new Date().toISOString(),
        partyName: inv.customerName,
        partyPhone: inv.customerPhone || '',
        partyGstin: inv.customerGstin,
        partyAddress: inv.customerAddress,
        partyType: 'customer',
        amountPaid: amt,
        paymentMethod: customMethod || inv.paymentMethod || 'upi',
        referenceNo: inv.invoiceNo,
        previousBalance: inv.balanceDue + amt,
        balanceAfter: balAfter,
        notes: `Official payment receipt against Invoice #${inv.invoiceNo}`,
      },
    });
    setIsWhatsAppModalOpen(true);
  };

  // Open WhatsApp Due Reminder Composer for pending/partially_paid invoice
  const handleSendDueReminderOnWhatsApp = (inv: Invoice) => {
    setWhatsAppPayload({
      tab: 'composer',
      category: 'customer_reminder',
      recipientType: 'customer',
      recipientId: inv.customerId,
      recipientName: inv.customerName,
      recipientPhone: inv.customerPhone || '',
      recipientGstin: inv.customerGstin,
      outstandingAmount: inv.balanceDue > 0 ? inv.balanceDue : inv.grandTotal,
      dueDate: inv.dueDate ? inv.dueDate.split('T')[0] : new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      referenceNo: inv.invoiceNo,
      invoice: inv,
    });
    setIsWhatsAppModalOpen(true);
  };

  // Submit Payment Record
  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalInvoice || !paymentAmount) return;
    const pAmt = Number(paymentAmount);
    const targetInv = paymentModalInvoice;
    const chosenMode = paymentMethod;

    if (targetInv.customerId) {
      recordKhataEntry({
        partyType: 'customer',
        partyId: targetInv.customerId,
        partyName: targetInv.customerName,
        partyPhone: targetInv.customerPhone || '',
        date: new Date().toISOString(),
        type: 'payment_in',
        amount: pAmt,
        balanceAfter: Math.max(0, targetInv.balanceDue - pAmt),
        referenceType: 'invoice',
        referenceId: targetInv.invoiceNo,
        notes: `Payment of ₹${pAmt} received via ${chosenMode.toUpperCase()}`,
      });
    }

    setPaymentModalInvoice(null);
    setPaymentAmount('');
    celebrateTaskCompletion(`Payment of ₹${pAmt.toLocaleString('en-IN')} recorded against #${targetInv.invoiceNo}!`);

    if (sendReceiptAfterPayment) {
      handleSendPaymentReceiptOnWhatsApp(targetInv, pAmt, chosenMode);
    }
  };

  return (
    <div className="vy-view-container space-y-4 sm:space-y-6">
      {/* ===================================================================== */}
      {/* MOBILE-ONLY REFERENCE ORDERS LIST & ORDER DETAILS (< 640px)           */}
      {/* Matches Uploaded Screenshot 1 (2/6: Orders List & Order Details)      */}
      {/* ===================================================================== */}
      <div className="sm:hidden space-y-3.5 pb-4">
        {mobileDetailInvoice ? (
          /* MOBILE ORDER DETAILS SCREEN (Matches Image 1 Right 'Order Details') */
          <div className="space-y-3.5 animate-in fade-in duration-150">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setMobileDetailInvoice(null)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#172231] text-slate-800 dark:text-white text-xs font-bold shadow-xs border border-white dark:border-slate-700 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Orders List</span>
              </button>
              <span className="text-xs font-mono font-bold text-[#2563EB] dark:text-blue-400">
                #{mobileDetailInvoice.invoiceNo}
              </span>
            </div>

            {/* Card 1: Order Header & Status Banner */}
            <div className="bg-white dark:bg-[#172231] rounded-[22px] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.045)] border border-white dark:border-slate-800 space-y-3">
              <h3 className="text-[15px] font-extrabold text-slate-900 dark:text-white">
                Order #{mobileDetailInvoice.invoiceNo}
              </h3>

              <div className="px-3 py-2 rounded-xl bg-[#EFF6FF] dark:bg-blue-950/50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0" />
                  <span className="text-xs font-bold text-[#2563EB] dark:text-blue-400 capitalize">
                    {mobileDetailInvoice.paymentStatus === 'paid'
                      ? 'Confirmed & Paid'
                      : mobileDetailInvoice.paymentStatus.replace('_', ' ')}
                  </span>
                </div>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  {formatDate(mobileDetailInvoice.invoiceDate, true)}
                </span>
              </div>

              <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2.5">
                    <CreditCard className="w-4 h-4 text-slate-400" />
                    <span>Paid via {mobileDetailInvoice.paymentMethod.toUpperCase()}</span>
                  </div>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {formatCurrency(mobileDetailInvoice.amountPaid)}
                  </span>
                </div>

                <div className="py-2.5 flex items-center justify-between text-slate-600 dark:text-slate-300">
                  <div className="flex items-center gap-2.5">
                    <Truck className="w-4 h-4 text-slate-400" />
                    <span>Customer: {mobileDetailInvoice.customerName || 'Walk-in'}</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400">
                    {mobileDetailInvoice.customerPhone || 'Counter POS'}
                  </span>
                </div>
              </div>
            </div>

            {/* Card 2: Product Details */}
            <div className="bg-white dark:bg-[#172231] rounded-[22px] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.045)] border border-white dark:border-slate-800 space-y-3">
              <h4 className="text-[14px] font-extrabold text-slate-900 dark:text-white">
                Product Details ({mobileDetailInvoice.items.length})
              </h4>

              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {mobileDetailInvoice.items.map((item, idx) => (
                  <div key={idx} className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-12 h-12 rounded-2xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0">
                        <Package className="w-5 h-5 text-[#2563EB] dark:text-blue-400" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                          {item.productName}
                        </p>
                        <p className="text-[10.5px] font-mono text-slate-400 mt-0.5">
                          {item.sku || `HSN: ${item.hsn || '9983'}`} • GST {item.gstRate}%
                        </p>
                        <span className="inline-block mt-1 px-2 py-0.5 rounded-md bg-[#FEF3C7] dark:bg-amber-950/60 text-[#D97706] dark:text-amber-300 text-[10px] font-bold">
                          Quantity: {item.quantity}
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[11px] font-bold text-[#2563EB] dark:text-blue-400 block">
                        GST {item.gstRate}%
                      </span>
                      <span className="text-[14px] font-extrabold text-slate-900 dark:text-white font-mono mt-1 block">
                        {formatCurrency(item.total)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">
                  Taxable: {formatCurrency(mobileDetailInvoice.taxableAmount)} • Tax:{' '}
                  {formatCurrency(
                    mobileDetailInvoice.cgstAmount +
                      mobileDetailInvoice.sgstAmount +
                      mobileDetailInvoice.igstAmount
                  )}
                </span>
                <span className="text-sm font-black font-mono text-slate-900 dark:text-white">
                  {formatCurrency(mobileDetailInvoice.grandTotal)}
                </span>
              </div>
            </div>

            {/* Card 3: Order Timeline */}
            <div className="bg-white dark:bg-[#172231] rounded-[22px] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.045)] border border-white dark:border-slate-800 space-y-3">
              <h4 className="text-[14px] font-extrabold text-slate-900 dark:text-white">
                Order Timeline
              </h4>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-[#2563EB]" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Order Placed</span>
                  </div>
                  <span className="text-[11px] text-slate-400">
                    {formatDate(mobileDetailInvoice.invoiceDate, true)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-[#2563EB]" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Payment ({mobileDetailInvoice.paymentStatus.replace('_', ' ')})
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {formatCurrency(mobileDetailInvoice.amountPaid)}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-[#2563EB]" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Inventory Stock Deducted
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">Verified</span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle className="w-4 h-4 text-[#2563EB]" />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      GST Invoice Issued
                    </span>
                  </div>
                  <span className="text-[11px] text-slate-400">#{mobileDetailInvoice.invoiceNo}</span>
                </div>
              </div>
            </div>

            {/* Bottom Dual Pill Action Buttons (Matches Image 1 Right Bottom Bar) */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => handleSendInvoicePdfOnWhatsApp(mobileDetailInvoice)}
                className="py-3 px-4 rounded-full bg-white dark:bg-[#172231] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 active:scale-98 transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Share WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setSelectedInvoiceForPrint(mobileDetailInvoice)}
                className="py-3 px-4 rounded-full bg-white dark:bg-[#172231] border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white text-xs font-bold shadow-xs flex items-center justify-center gap-1.5 active:scale-98 transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#2563EB]" />
                <span>Download Invoice</span>
              </button>
            </div>

            {mobileDetailInvoice.balanceDue > 0 && mobileDetailInvoice.paymentStatus !== 'cancelled' && (
              <button
                type="button"
                onClick={() => {
                  setPaymentModalInvoice(mobileDetailInvoice);
                  setPaymentAmount(mobileDetailInvoice.balanceDue);
                }}
                className="w-full py-3 rounded-full bg-[#2563EB] text-white text-xs font-bold shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <DollarSign className="w-4 h-4" />
                <span>Record Balance Due ({formatCurrency(mobileDetailInvoice.balanceDue)})</span>
              </button>
            )}
          </div>
        ) : (
          /* MOBILE ORDERS LIST SCREEN (Matches Image 1 Left 'Orders List') */
          <>
            {/* Pill Search Bar with Dark Charcoal Search Button */}
            <div className="vy-mobile-search-pill">
              <input
                type="text"
                placeholder="Search orders or clients..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="flex-1 bg-transparent text-xs text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
              />
              <button
                type="button"
                className="w-9 h-9 rounded-full bg-[#181C24] dark:bg-[#2563EB] text-white flex items-center justify-center shrink-0 shadow-xs"
                aria-label="Search"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Status Filter & Actions Strip */}
            <div className="flex items-center justify-between gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: `All (${filteredInvoices.length})` },
                    { id: 'paid', label: 'Confirmed' },
                    { id: 'partially_paid', label: 'Partial' },
                    { id: 'pending', label: 'Pending' },
                    { id: 'cancelled', label: 'Cancel' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold whitespace-nowrap transition cursor-pointer ${
                      statusFilter === st.id
                        ? 'bg-[#181C24] dark:bg-[#2563EB] text-white shadow-xs'
                        : 'bg-white dark:bg-[#172231] text-slate-600 dark:text-slate-300 border border-white dark:border-slate-800'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleDownloadAllZip}
                disabled={isDownloadingAll || filteredInvoices.length === 0}
                className="px-2.5 py-1.5 rounded-full bg-emerald-600 text-white text-[10.5px] font-bold whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <Archive className="w-3 h-3" />
                <span>ZIP</span>
              </button>
            </div>

            {/* Compact 3-Metric Strip */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white dark:bg-[#172231] rounded-2xl p-2.5 shadow-2xs border border-white dark:border-slate-800">
                <span className="text-[10px] text-slate-400 block">Total Sales</span>
                <span className="text-xs font-extrabold font-mono text-slate-900 dark:text-white truncate block mt-0.5">
                  {formatCurrency(totalBilled)}
                </span>
              </div>
              <div className="bg-white dark:bg-[#172231] rounded-2xl p-2.5 shadow-2xs border border-white dark:border-slate-800">
                <span className="text-[10px] text-emerald-600 block">Collected</span>
                <span className="text-xs font-extrabold font-mono text-emerald-600 truncate block mt-0.5">
                  {formatCurrency(totalCollected)}
                </span>
              </div>
              <div className="bg-white dark:bg-[#172231] rounded-2xl p-2.5 shadow-2xs border border-white dark:border-slate-800">
                <span className="text-[10px] text-rose-500 block">Udhaar Due</span>
                <span className="text-xs font-extrabold font-mono text-rose-500 truncate block mt-0.5">
                  {formatCurrency(totalOutstanding)}
                </span>
              </div>
            </div>

            {/* Orders List Grouped White Card (Matches Image 1 Left) */}
            <div className="bg-white dark:bg-[#172231] rounded-[22px] p-4 shadow-[0_6px_24px_rgba(15,23,42,0.045)] border border-white dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between pb-1">
                <span className="text-[13px] font-extrabold text-slate-900 dark:text-white">
                  Orders List ({filteredInvoices.length})
                </span>
                <button
                  type="button"
                  onClick={() => setActiveView('billing')}
                  className="text-[11px] font-bold text-[#2563EB] dark:text-blue-400 flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Bill</span>
                </button>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="py-10 text-center text-slate-400 text-xs">
                  No orders found matching your filter.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredInvoices.map((inv) => {
                    const primaryTitle =
                      inv.customerName && inv.customerName !== 'Walk-in Customer'
                        ? inv.customerName
                        : inv.items[0]?.productName || 'Walk-in Customer';
                    const statusColor =
                      inv.paymentStatus === 'paid'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : inv.paymentStatus === 'partially_paid'
                        ? 'text-amber-600 dark:text-amber-400'
                        : inv.paymentStatus === 'cancelled'
                        ? 'text-rose-500'
                        : 'text-[#2563EB] dark:text-blue-400';
                    const statusLabel =
                      inv.paymentStatus === 'paid'
                        ? 'Confirmed'
                        : inv.paymentStatus === 'partially_paid'
                        ? 'Shipped / Partial'
                        : inv.paymentStatus === 'cancelled'
                        ? 'Cancel'
                        : 'Pending';

                    return (
                      <div
                        key={inv.id}
                        onClick={() => setMobileDetailInvoice(inv)}
                        className="py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-3 active:opacity-75 transition cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-100 dark:border-slate-700 flex items-center justify-center shrink-0">
                            <Package className="w-4.5 h-4.5 text-slate-700 dark:text-slate-200" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                              {primaryTitle}
                            </p>
                            <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                              {inv.items.length} {inv.items.length === 1 ? 'Item' : 'Items'} •{' '}
                              {formatCurrency(inv.grandTotal)} • {formatDate(inv.invoiceDate, true)}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className={`text-[11px] font-bold block ${statusColor}`}>
                            {statusLabel}
                          </span>
                          <span className="text-[10.5px] font-mono text-slate-400 dark:text-slate-500 block mt-0.5">
                            #{inv.invoiceNo}
                          </span>
                          <span
                            className={`text-[9.5px] font-semibold block mt-0.5 ${
                              inv.cloudSyncStatus === 'local_only' || inv.cloudSyncStatus === 'pending'
                                ? 'text-amber-600 dark:text-amber-400'
                                : inv.cloudSyncStatus === 'conflict'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {inv.cloudSyncStatus === 'local_only'
                              ? 'Saved on Device'
                              : inv.cloudSyncStatus === 'pending'
                              ? 'Waiting to Sync'
                              : inv.cloudSyncStatus === 'conflict'
                              ? 'Sync Review Needed'
                              : 'Cloud Synced'}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP / TABLET INVOICES VIEW (>= 640px) — 100% UNCHANGED            */}
      {/* ===================================================================== */}
      <div className="hidden sm:block space-y-6">
      {/* Header */}
      <div className="vy-card-surface p-4 sm:p-5 rounded-3xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-[#0984E3] to-[#00CEC9] text-white flex items-center justify-center shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1E272E] dark:text-white">
              Invoices & Sales Register
            </h2>
          </div>
          <p className="text-xs text-[#636E72] dark:text-[#B2BEC3] mt-1">
            View, filter, and print GST Invoices &amp; Sales Records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* One-Click Download All Invoices ZIP Button */}
          <button
            onClick={handleDownloadAllZip}
            disabled={isDownloadingAll || filteredInvoices.length === 0}
            className="flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] sm:text-xs font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50 shrink-0"
            title="Download All Invoices in selection as ZIP archive"
          >
            {isDownloadingAll ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{downloadProgress ? `${downloadProgress}%` : 'Zipping...'}</span>
              </>
            ) : (
              <>
                <Archive className="w-3.5 h-3.5" />
                <span>Download All (ZIP)</span>
              </>
            )}
          </button>

          <button
            onClick={() => setActiveView('quotations')}
            className="flex items-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3.5 bg-white/60 dark:bg-white/5 hover:bg-white text-[#1E272E] dark:text-[#F5F6FA] border border-black/5 dark:border-white/10 text-[11px] sm:text-xs font-semibold rounded-xl shadow-2xs transition active:scale-95 cursor-pointer"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Quotations &amp; Estimates</span>
            <span className="sm:hidden">Quotes</span> ({quotations.length})
          </button>

          <button
            onClick={() => setActiveView('billing')}
            className="flex items-center gap-1.5 h-8 sm:h-9 px-3 sm:px-4 bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-[11px] sm:text-xs font-semibold rounded-xl shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Bill</span>
          </button>
        </div>
      </div>

      {/* Aggregate Mini-Metrics — Compact 3-Column Grid on Mobile */}
      <div className="grid grid-cols-3 gap-1.5 sm:gap-4">
        <div className="p-2 sm:p-4 rounded-xl sm:rounded-2xl vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-[#636E72] dark:text-[#B2BEC3] uppercase tracking-wider block truncate">
            Total Sales
          </span>
          <p className="text-xs sm:text-2xl font-bold font-mono text-[#1E272E] dark:text-white mt-0.5 truncate">
            {formatCurrency(totalBilled)}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[#636E72] dark:text-[#B2BEC3] hidden sm:block">{filteredInvoices.length} invoices</p>
        </div>

        <div className="p-2 sm:p-4 rounded-xl sm:rounded-2xl vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider block truncate">
            Collected
          </span>
          <p className="text-xs sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5 truncate">
            {formatCurrency(totalCollected)}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[#636E72] dark:text-[#B2BEC3] hidden sm:block">Received payments</p>
        </div>

        <div className="p-2 sm:p-4 rounded-xl sm:rounded-2xl vy-card-surface">
          <span className="text-[9px] sm:text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider block truncate">
            Udhaar Due
          </span>
          <p className="text-xs sm:text-2xl font-bold font-mono text-rose-600 dark:text-rose-400 mt-0.5 truncate">
            {formatCurrency(totalOutstanding)}
          </p>
          <p className="text-[9px] sm:text-[10px] text-[#636E72] dark:text-[#B2BEC3] hidden sm:block">Balance customer dues</p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="p-2.5 sm:p-4 rounded-xl sm:rounded-2xl vy-card-surface flex flex-col md:flex-row gap-2 items-stretch md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search invoice #, customer name, phone..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full h-8.5 sm:h-10 pl-9 pr-3 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 px-3 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
          </select>

          {/* Date Filter */}
          <DateRangeFilter value={dateFilter} onChange={setDateFilter} />
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="vy-card-surface rounded-3xl overflow-hidden">
        {filteredInvoices.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <FileText className="w-12 h-12 mx-auto text-slate-300 dark:text-slate-700 mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No Invoices Found
            </p>
            <p className="text-xs mt-1">Try adjusting your search or filters.</p>
          </div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="overflow-x-auto -mx-1 sm:mx-0 hidden md:block">
              <table className="w-full text-xs text-left min-w-[780px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Invoice #</th>
                    <th className="py-3 px-4">Customer</th>
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4 text-right">Taxable</th>
                    <th className="py-3 px-4 text-right">Grand Total</th>
                    <th className="py-3 px-4 text-center">Payment</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredInvoices.map((inv) => {
                    const summary = buildInvoiceReturnSummary(inv, salesReturns);
                    return (
                      <tr
                        key={inv.id}
                        onClick={() => setDrawerInvoiceId(inv.id)}
                        className="hover:bg-[#0984E3]/[0.05] dark:hover:bg-slate-800/50 cursor-pointer transition"
                      >
                        <td className="py-3.5 px-4 font-mono font-bold text-[#0984E3] dark:text-blue-400">
                          <div>{inv.invoiceNo}</div>
                          <div
                            className={`text-[10px] font-sans font-semibold mt-0.5 ${
                              inv.cloudSyncStatus === 'local_only' || inv.cloudSyncStatus === 'pending'
                                ? 'text-amber-600 dark:text-amber-400'
                                : inv.cloudSyncStatus === 'conflict'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {inv.cloudSyncStatus === 'local_only'
                              ? 'Saved on Device'
                              : inv.cloudSyncStatus === 'pending'
                              ? 'Waiting to Sync'
                              : inv.cloudSyncStatus === 'conflict'
                              ? 'Sync Review Needed'
                              : 'Cloud Synced'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-slate-900 dark:text-white">
                            {inv.customerName}
                          </p>
                          {inv.customerPhone && (
                            <p className="text-[10px] text-slate-400 font-mono">{inv.customerPhone}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500">
                          <p>{formatDate(inv.invoiceDate, true)}</p>
                          {summary.currentOutstandingBalance > 0.01 && inv.dueDate && (
                            <p className="text-[10px] font-mono text-rose-600 dark:text-rose-400">
                              Due: {formatDate(inv.dueDate, true)}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-medium text-slate-600 dark:text-slate-300">
                          {formatCurrency(inv.taxableAmount)}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono font-black text-slate-900 dark:text-white">
                          <span>{formatCurrency(inv.grandTotal)}</span>
                          {summary.totalReturnedAmount > 0 && (
                            <span className="block text-[10px] font-semibold text-amber-600">
                              Ret: -{formatCurrency(summary.totalReturnedAmount)}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center uppercase font-mono text-[10px] text-slate-500">
                          {inv.paymentMethod}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <span
                            className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase ${
                              summary.computedInvoiceStatus === 'Paid'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : summary.computedInvoiceStatus === 'Partially Returned'
                                ? 'bg-[#0984E3]/15 text-[#0984E3] dark:bg-blue-950/60 dark:text-blue-300'
                                : summary.computedInvoiceStatus === 'Fully Returned'
                                ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                                : summary.computedInvoiceStatus === 'Partially Paid'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                : summary.computedInvoiceStatus === 'Cancelled'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                            }`}
                          >
                            {summary.computedInvoiceStatus}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div
                            className="flex items-center justify-end gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              onClick={() => setSelectedInvoiceForPrint(inv)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                              title="Print / A4 Preview"
                            >
                              <Printer className="w-4 h-4" />
                            </button>

                            {inv.balanceDue > 0 && inv.paymentStatus !== 'cancelled' && (
                              <button
                                onClick={() => {
                                  setPaymentModalInvoice(inv);
                                  setPaymentAmount(inv.balanceDue);
                                }}
                                className="p-1.5 text-slate-400 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition cursor-pointer"
                                title="Record Due Payment"
                              >
                                <DollarSign className="w-4 h-4" />
                              </button>
                            )}

                            <button
                              onClick={() => handleDuplicate(inv)}
                              className="p-1.5 text-slate-400 hover:text-blue-600 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-950/50 transition cursor-pointer"
                              title="Duplicate Bill"
                            >
                              <Copy className="w-4 h-4" />
                            </button>

                            {inv.paymentStatus !== 'cancelled' && (
                              <button
                                onClick={() => setCancelModalInvoice(inv)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                                title="Cancel / Revert Invoice"
                              >
                                <RotateCcw className="w-4 h-4" />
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

            {/* Mobile Compact Invoice Cards (Zero Horizontal Overflow) */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {filteredInvoices.map((inv) => {
                const summary = buildInvoiceReturnSummary(inv, salesReturns);
                return (
                  <div
                    key={inv.id}
                    onClick={() => setDrawerInvoiceId(inv.id)}
                    className="p-2.5 space-y-1.5 active:bg-slate-50 dark:active:bg-slate-800/60 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs text-blue-600 dark:text-blue-400">
                          {inv.invoiceNo}
                        </span>
                        <span className="text-[10px] text-slate-400 font-medium">
                          {formatDate(inv.invoiceDate, true)}
                        </span>
                      </div>
                      <span
                        className={`text-[9.5px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          summary.computedInvoiceStatus === 'Paid'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : summary.computedInvoiceStatus === 'Partially Returned'
                            ? 'bg-[#0984E3]/15 text-[#0984E3]'
                            : summary.computedInvoiceStatus === 'Fully Returned'
                            ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                            : summary.computedInvoiceStatus === 'Partially Paid'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                            : summary.computedInvoiceStatus === 'Cancelled'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                        }`}
                      >
                        {summary.computedInvoiceStatus}
                      </span>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900 dark:text-white truncate max-w-[190px]">
                          {inv.customerName}
                        </p>
                        {inv.customerPhone && (
                          <p className="text-[10px] text-slate-400 font-mono mt-0.5">{inv.customerPhone}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <span className="font-black text-sm text-slate-900 dark:text-white font-mono block">
                          {formatCurrency(inv.grandTotal)}
                        </span>
                        <span className="text-[9.5px] uppercase font-mono text-slate-400">
                          {inv.paymentMethod}
                        </span>
                      </div>
                    </div>

                    {/* Mobile Card Actions Row */}
                    <div
                      className="flex flex-wrap items-center justify-end gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => setSelectedInvoiceForPrint(inv)}
                        className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10.5px] font-bold flex items-center gap-1 active:scale-95 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        <span>Print</span>
                      </button>

                      <button
                        onClick={() => handleDuplicate(inv)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 active:scale-95 cursor-pointer"
                        title="Duplicate Bill"
                      >
                        <Copy className="w-4 h-4" />
                      </button>

                      {inv.paymentStatus !== 'cancelled' && (
                        <button
                          onClick={() => setCancelModalInvoice(inv)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 active:scale-95 cursor-pointer"
                          title="Cancel Invoice"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
      </div>

      {/* Cancel Invoice Modal */}
      {cancelModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-rose-600 dark:text-rose-400">
              Cancel Invoice #{cancelModalInvoice.invoiceNo}?
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Cancelling this invoice will automatically restore product inventory stock and adjust
              customer khata dues without destroying the audit record.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Reason for cancellation:
              </label>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setCancelModalInvoice(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                Keep Active
              </button>
              <button
                onClick={handleConfirmCancel}
                className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition cursor-pointer"
              >
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Record Payment Modal */}
      {paymentModalInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Record Due Payment: #{paymentModalInvoice.invoiceNo}
            </h3>
            <p className="text-xs text-slate-500">
              Customer: <span className="font-semibold">{paymentModalInvoice.customerName}</span> | Total Due:{' '}
              <span className="font-bold font-mono text-rose-600">{formatCurrency(paymentModalInvoice.balanceDue)}</span>
            </p>

            <form onSubmit={handleRecordPayment} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={paymentModalInvoice.balanceDue}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-3 py-2 text-xs font-bold font-mono text-slate-900 dark:text-white rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="upi">UPI / QR</option>
                  <option value="cash">Cash</option>
                  <option value="bank_transfer">Bank Transfer / IMPS</option>
                  <option value="card">Card / POS</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalInvoice(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition cursor-pointer"
                >
                  Record Payment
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

      {/* Two-Method WhatsApp Connect Send Modal with Message Preview */}
      {selectedInvoiceForWhatsApp && (
        <WhatsAppSendModal
          isOpen={!!selectedInvoiceForWhatsApp}
          onClose={() => setSelectedInvoiceForWhatsApp(null)}
          payload={{
            recipientPhone: selectedInvoiceForWhatsApp.customerPhone || '',
            recipientName: selectedInvoiceForWhatsApp.customerName || 'Valued Customer',
            documentType: 'invoice',
            documentNumber: selectedInvoiceForWhatsApp.invoiceNo,
            amount: selectedInvoiceForWhatsApp.grandTotal,
            balanceDue: selectedInvoiceForWhatsApp.balanceDue,
            pdfIncluded: true,
          }}
        />
      )}

      {/* Right-Side Invoice Detail & Product-Wise Sales Return Drawer */}
      <InvoiceDetailDrawer
        invoiceId={drawerInvoiceId}
        onClose={() => setDrawerInvoiceId(null)}
      />
    </div>
  );
};

