import React, { useState, useEffect, useMemo } from 'react';
import {
  Receipt,
  Download,
  Search,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  RefreshCw,
  CreditCard,
  ShieldCheck,
  Calendar,
  Filter,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SubscriptionPaymentEntry } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { exportHtmlDocumentAsPdf } from '../utils/whatsappService';
import { generateSubscriptionPaymentReceiptPdfHtml } from '../utils/pdfBranding';

export const PaymentHistoryView: React.FC = () => {
  const { business, setActiveView } = useShop();
  const [serverRecords, setServerRecords] = useState<SubscriptionPaymentEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [cycleFilter, setCycleFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');

  const fetchPaymentHistory = async () => {
    setLoading(true);
    try {
      const token =
        localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch(
        `/api/subscription/payment-history?businessId=${encodeURIComponent(business.id)}`,
        {
          headers: {
            'x-business-id': business.id,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.records)) {
          setServerRecords(data.records);
        }
      }
    } catch (e) {
      // Fallback to business.subscriptionPaymentHistory
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentHistory();
  }, [business.id]);

  // Combine backend verified records with any local business.subscriptionPaymentHistory
  const allRecords = useMemo(() => {
    const base =
      serverRecords.length > 0 ? serverRecords : business.subscriptionPaymentHistory || [];
    const seen = new Set<string>();
    const merged: SubscriptionPaymentEntry[] = [];
    for (const r of base) {
      const key = r.id || r.transactionRef || `${r.description}_${r.date}`;
      if (!seen.has(key)) {
        seen.add(key);
        merged.push(r);
      }
    }
    return merged.sort(
      (a, b) =>
        new Date(b.paidAt || b.date || 0).getTime() -
        new Date(a.paidAt || a.date || 0).getTime()
    );
  }, [serverRecords, business.subscriptionPaymentHistory]);

  const normalizeStatus = (
    status: SubscriptionPaymentEntry['status']
  ): 'successful' | 'pending' | 'failed' | 'refunded' => {
    if (status === 'successful' || status === 'success' || status === 'paid') return 'successful';
    if (status === 'refunded') return 'refunded';
    if (status === 'pending') return 'pending';
    return 'failed';
  };

  const filteredRecords = useMemo(() => {
    return allRecords.filter((rec) => {
      const normStatus = normalizeStatus(rec.status);
      if (statusFilter !== 'all' && normStatus !== statusFilter) return false;

      if (typeFilter !== 'all') {
        const recType = rec.itemType || rec.type || '';
        if (typeFilter === 'plan' && recType !== 'subscription_plan' && recType !== 'plan') {
          return false;
        }
        if (
          typeFilter === 'addon' &&
          !['products_addon', 'ai_addon', 'staff_addon', 'addon'].includes(recType)
        ) {
          return false;
        }
        if (typeFilter === 'template' && recType !== 'invoice_template') {
          return false;
        }
      }

      if (cycleFilter !== 'all' && rec.billingPeriod !== cycleFilter) return false;

      const recDateStr = (rec.paidAt || rec.date || '').slice(0, 10);
      if (fromDate && recDateStr && recDateStr < fromDate) return false;
      if (toDate && recDateStr && recDateStr > toDate) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const match =
          (rec.transactionRef || rec.transactionId || '').toLowerCase().includes(q) ||
          (rec.orderNumber || '').toLowerCase().includes(q) ||
          (rec.invoiceNumber || rec.invoiceRef || '').toLowerCase().includes(q) ||
          (rec.description || rec.itemName || '').toLowerCase().includes(q) ||
          (rec.paymentMethod || '').toLowerCase().includes(q);
        if (!match) return false;
      }

      return true;
    });
  }, [allRecords, statusFilter, typeFilter, cycleFilter, fromDate, toDate, searchQuery]);

  const stats = useMemo(() => {
    let successfulCount = 0;
    let successfulTotal = 0;
    let pendingCount = 0;
    let failedCount = 0;
    let refundedCount = 0;

    allRecords.forEach((r) => {
      const st = normalizeStatus(r.status);
      const amt = r.totalAmount || r.totalPaid || r.amount || 0;
      if (st === 'successful') {
        successfulCount += 1;
        successfulTotal += amt;
      } else if (st === 'pending') {
        pendingCount += 1;
      } else if (st === 'refunded') {
        refundedCount += 1;
      } else {
        failedCount += 1;
      }
    });

    return { successfulCount, successfulTotal, pendingCount, failedCount, refundedCount };
  }, [allRecords]);

  const handleDownloadReceipt = (rec: SubscriptionPaymentEntry) => {
    const normStatus = normalizeStatus(rec.status);
    const normalizedForPdf: SubscriptionPaymentEntry = {
      ...rec,
      invoiceRef: rec.invoiceNumber || rec.invoiceRef || rec.orderNumber || rec.id,
      transactionId: rec.transactionRef || rec.transactionId || rec.id,
      itemName: rec.description || rec.itemName || 'Subscription / Add-on Order',
      type: rec.itemType || rec.type || 'subscription_plan',
      date: rec.paidAt || rec.date || new Date().toISOString(),
      amount: rec.totalAmount || rec.totalPaid || rec.amount,
      status: normStatus === 'successful' ? 'paid' : normStatus,
    };

    const html = generateSubscriptionPaymentReceiptPdfHtml(normalizedForPdf, business);
    exportHtmlDocumentAsPdf(
      html,
      `VYAPARRISE_Receipt_${normalizedForPdf.invoiceRef}`,
      false
    );
  };

  return (
    <div className="vy-view-container space-y-4">
      {/* Compact Top Header */}
      <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 flex items-center justify-center text-[#0984E3] shrink-0">
            <Receipt className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                Payment History
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" /> Backend Verified
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              All subscription plans, add-ons, and template transactions with official GST receipt downloads.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={fetchPaymentHistory}
            className="px-2.5 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-1"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0984E3]' : ''}`} />
            Refresh
          </button>
          <button
            onClick={() => setActiveView('subscription')}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0984E3] hover:bg-blue-600 text-white transition"
          >
            Buy Your Plan
          </button>
        </div>
      </div>

      {/* Status Summary Cards (Successful, Pending, Failed, Refunded) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <button
          onClick={() => setStatusFilter(statusFilter === 'successful' ? 'all' : 'successful')}
          className={`text-left rounded-xl border p-3 transition ${
            statusFilter === 'successful'
              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-emerald-600">
            <span>Successful (Verified)</span>
            <CheckCircle2 className="w-3.5 h-3.5" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono">
            {stats.successfulCount} ({formatCurrency(stats.successfulTotal)})
          </div>
          <div className="text-[10px] text-slate-500">Active entitlements granted</div>
        </button>

        <button
          onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
          className={`text-left rounded-xl border p-3 transition ${
            statusFilter === 'pending'
              ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-amber-600">
            <span>Pending Verification</span>
            <Clock className="w-3.5 h-3.5" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono">
            {stats.pendingCount}
          </div>
          <div className="text-[10px] text-slate-500">Awaiting bank settlement</div>
        </button>

        <button
          onClick={() => setStatusFilter(statusFilter === 'failed' ? 'all' : 'failed')}
          className={`text-left rounded-xl border p-3 transition ${
            statusFilter === 'failed'
              ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-rose-600">
            <span>Failed Attempts</span>
            <XCircle className="w-3.5 h-3.5" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono">
            {stats.failedCount}
          </div>
          <div className="text-[10px] text-slate-500">No charge / not activated</div>
        </button>

        <button
          onClick={() => setStatusFilter(statusFilter === 'refunded' ? 'all' : 'refunded')}
          className={`text-left rounded-xl border p-3 transition ${
            statusFilter === 'refunded'
              ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-sky-600">
            <span>Refunded</span>
            <RotateCcw className="w-3.5 h-3.5" />
          </div>
          <div className="text-base font-black text-slate-900 dark:text-white mt-0.5 font-mono">
            {stats.refundedCount}
          </div>
          <div className="text-[10px] text-slate-500">Reversed to source account</div>
        </button>
      </div>

      {/* Compact Filters Bar */}
      <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Transaction ID, Plan, Add-on..."
              className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200 font-medium"
          >
            <option value="all">All Statuses</option>
            <option value="successful">Successful / Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200 font-medium"
          >
            <option value="all">All Plans &amp; Add-ons</option>
            <option value="plan">Subscription Plans</option>
            <option value="addon">Capacity Add-ons</option>
            <option value="template">Invoice Templates</option>
          </select>

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            title="From Date"
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
          />

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              title="To Date"
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
            />
            {(statusFilter !== 'all' ||
              typeFilter !== 'all' ||
              cycleFilter !== 'all' ||
              fromDate ||
              toDate ||
              searchQuery) && (
              <button
                onClick={() => {
                  setStatusFilter('all');
                  setTypeFilter('all');
                  setCycleFilter('all');
                  setFromDate('');
                  setToDate('');
                  setSearchQuery('');
                }}
                className="px-2 py-1.5 rounded-lg text-[11px] font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 shrink-0"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Compact Transactions Table */}
      <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-3">Transaction ID</th>
                <th className="py-2.5 px-3">Payment Date</th>
                <th className="py-2.5 px-3">Plan / Add-on Name</th>
                <th className="py-2.5 px-3 text-center">Billing Cycle</th>
                <th className="py-2.5 px-3 text-right">Amount Paid</th>
                <th className="py-2.5 px-3">Payment Method</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-right">Receipt PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                    No payment transactions match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((rec) => {
                  const st = normalizeStatus(rec.status);
                  const totalAmt = rec.totalAmount || rec.totalPaid || rec.amount || 0;
                  const txnId = rec.transactionRef || rec.transactionId || rec.id;
                  const invNo = rec.invoiceNumber || rec.invoiceRef || rec.orderNumber || rec.id;

                  const badgeStyle =
                    st === 'successful'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                      : st === 'pending'
                      ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : st === 'refunded'
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800';

                  return (
                    <tr
                      key={rec.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900 dark:text-white text-[11px]">
                          {txnId}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">Ref: {invNo}</div>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {formatDate(rec.paidAt || rec.date || new Date().toISOString(), true)}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">
                          {rec.description || rec.itemName}
                        </div>
                        {rec.renewsAt && st === 'successful' && (
                          <div className="text-[10px] text-slate-400">
                            Valid until: {formatDate(rec.renewsAt)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {rec.billingPeriod === 'yearly' ? 'Yearly (10+2)' : 'Monthly'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                        {formatCurrency(totalAmt)}
                        {rec.taxAmount > 0 && (
                          <div className="text-[9.5px] font-normal text-slate-400">
                            incl. GST {formatCurrency(rec.taxAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                          <CreditCard className="w-3 h-3 text-slate-400" />
                          {rec.paymentMethod}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border text-[10px] font-extrabold uppercase ${badgeStyle}`}
                        >
                          {st === 'successful' ? 'Successful' : st}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => handleDownloadReceipt(rec)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-[#0984E3] text-[#0984E3] font-bold text-[11px] inline-flex items-center gap-1 transition"
                          title="Download Official Branded PDF Receipt"
                        >
                          <Download className="w-3 h-3" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PaymentHistoryView;
