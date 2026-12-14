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
  ShieldCheck,
  Printer,
  Eye,
  Building2,
  Crown,
  Layers,
  Gift,
  FileText,
  Mail,
  X,
  AlertCircle,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { SubscriptionPaymentEntry } from '../types';
import { formatCurrency, formatDate } from '../utils/formatters';
import { exportHtmlDocumentAsPdf } from '../utils/whatsappService';
import {
  GOLDEN_BAZAAR_ISSUER_DETAILS,
  calculateGoldenBazaarGstBreakdown,
  generateSubscriptionPaymentReceiptPdfHtml,
} from '../utils/pdfBranding';
import { getGrantedAccessBanners } from '../utils/ordersAndOffersEngine';

type SubInvoiceTab =
  | 'subscription_invoices'
  | 'addon_invoices'
  | 'price_breakdown'
  | 'payment_history';

export const PaymentHistoryView: React.FC = () => {
  const { business, setActiveView } = useShop();
  const [activeSubTab, setActiveSubTab] = useState<SubInvoiceTab>('subscription_invoices');
  const [serverRecords, setServerRecords] = useState<SubscriptionPaymentEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [selectedInvoiceModal, setSelectedInvoiceModal] =
    useState<SubscriptionPaymentEntry | null>(null);
  const [noticeBanner, setNoticeBanner] = useState<{
    type: 'info' | 'error' | 'success';
    text: string;
  } | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [cycleFilter, setCycleFilter] = useState<string>('all');
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [breakdownBillingPeriod, setBreakdownBillingPeriod] = useState<'monthly' | 'yearly'>(
    'monthly'
  );

  const fetchPaymentHistory = async () => {
    setLoading(true);
    try {
      const token =
        localStorage.getItem('vyaprix_auth_token') ||
        sessionStorage.getItem('vyaprix_auth_token');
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
    } catch {
      // Fallback to business.subscriptionPaymentHistory
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPaymentHistory();
  }, [business.id]);

  // Combine backend verified records with local business.subscriptionPaymentHistory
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

  const isAddonRecord = (rec: SubscriptionPaymentEntry) => {
    const recType = (rec.itemType || rec.type || '').toLowerCase();
    const desc = (rec.description || rec.itemName || '').toLowerCase();
    return (
      recType.includes('addon') ||
      desc.includes('add-on') ||
      desc.includes('addon') ||
      desc.includes('branch') ||
      desc.includes('invoice pack') ||
      desc.includes('additional company')
    );
  };

  const filteredRecords = useMemo(() => {
    return allRecords.filter((rec) => {
      const normStatus = normalizeStatus(rec.status);
      if (statusFilter !== 'all' && normStatus !== statusFilter) return false;

      if (activeSubTab === 'subscription_invoices' && isAddonRecord(rec)) {
        return false;
      }
      if (activeSubTab === 'addon_invoices' && !isAddonRecord(rec)) {
        return false;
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
  }, [
    allRecords,
    statusFilter,
    activeSubTab,
    cycleFilter,
    fromDate,
    toDate,
    searchQuery,
  ]);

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

  const getTaxBreakdownForRecord = (rec: SubscriptionPaymentEntry) => {
    const gross = Number(rec.totalAmount || rec.totalPaid || rec.amount || 0);
    const taxable = Math.round((gross / 1.18) * 100) / 100;
    const gstBreakdown = calculateGoldenBazaarGstBreakdown(
      taxable,
      business.stateCode,
      business.state
    );
    return {
      taxable,
      gstAmount: gstBreakdown.totalGst,
      total: gross,
      isIntraStateUp: gstBreakdown.isIntraStateUp,
      cgst: gstBreakdown.cgstAmount,
      sgst: gstBreakdown.sgstAmount,
      igst: gstBreakdown.igstAmount,
    };
  };

  const handleDownloadOrPrintInvoice = (
    rec: SubscriptionPaymentEntry,
    autoPrint = false
  ) => {
    const normStatus = normalizeStatus(rec.status);
    if (normStatus !== 'successful') {
      setNoticeBanner({
        type: 'error',
        text: 'GOLDEN BAZAAR Paid GST Tax Invoice is generated only after verified payment. Pending or failed payments cannot generate a paid Tax Invoice.',
      });
      return;
    }
    const normalizedForPdf: SubscriptionPaymentEntry = {
      ...rec,
      invoiceRef: rec.invoiceNumber || rec.invoiceRef || rec.orderNumber || rec.id,
      transactionId: rec.transactionRef || rec.transactionId || rec.id,
      itemName: rec.description || rec.itemName || 'VYAPARRISE Subscription / Add-on',
      type: rec.itemType || rec.type || 'subscription_plan',
      date: rec.paidAt || rec.date || new Date().toISOString(),
      amount: rec.totalAmount || rec.totalPaid || rec.amount,
      status: 'paid',
    };

    const html = generateSubscriptionPaymentReceiptPdfHtml(normalizedForPdf, business);
    exportHtmlDocumentAsPdf(
      html,
      `GOLDEN_BAZAAR_GST_Invoice_${normalizedForPdf.invoiceRef}`,
      autoPrint
    );
  };

  const handleEmailInvoice = async (rec: SubscriptionPaymentEntry) => {
    const normStatus = normalizeStatus(rec.status);
    if (normStatus !== 'successful') {
      setNoticeBanner({
        type: 'error',
        text: 'Only verified paid transactions can dispatch a GOLDEN BAZAAR GST Tax Invoice.',
      });
      return;
    }
    const invNo = rec.invoiceNumber || rec.invoiceRef || rec.orderNumber || rec.id;
    const totalAmt = rec.totalAmount || rec.totalPaid || rec.amount || 0;
    try {
      const res = await fetch('/api/subscription/email-golden-bazaar-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          toEmail: business.email || 'owner@vyaparrise.in',
          invoiceNumber: invNo,
          orderNumber: rec.orderNumber || rec.id,
          customerBusinessName: business.name,
          totalPaidAmount: totalAmt,
          paymentStatus: 'paid',
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setNoticeBanner({
          type: 'success',
          text:
            data.message ||
            `GOLDEN BAZAAR GST Tax Invoice (${invNo}) emailed to ${business.email}.`,
        });
      }
    } catch {
      setNoticeBanner({
        type: 'info',
        text: `Invoice ${invNo} prepared for ${business.email}.`,
      });
    }
  };

  // Configured Subscription Plans & Approved Add-ons for Price Breakdown tab
  const configuredPlans = useMemo(() => {
    const plans = [
      {
        id: 'starter',
        name: 'Starter Plan',
        monthlyBase: 120,
        yearlyBase: 1200, // 10 months pay + 2 months free
        yearlyOriginal: 1440,
        features: '1 Owner • 600 Products • 500 Invoices/mo • 1 Branch',
      },
      {
        id: 'pro',
        name: 'Professional Plan',
        monthlyBase: 299,
        yearlyBase: 2990,
        yearlyOriginal: 3588,
        features: 'Up to 3 Staff • 2,500 Products • 2,000 Invoices/mo • GST & POS',
      },
      {
        id: 'business',
        name: 'Business Pro Plan',
        monthlyBase: 499,
        yearlyBase: 4990,
        yearlyOriginal: 5988,
        features: 'Up to 10 Staff • Unlimited Products & Invoices • Multi-Branch',
      },
    ];
    return plans.map((p) => {
      const isYearly = breakdownBillingPeriod === 'yearly';
      const basePrice = isYearly ? p.yearlyOriginal : p.monthlyBase;
      const discount = isYearly ? p.yearlyOriginal - p.yearlyBase : 0;
      const taxable = isYearly ? p.yearlyBase : p.monthlyBase;
      const gst = calculateGoldenBazaarGstBreakdown(
        taxable,
        business.stateCode,
        business.state
      );
      return {
        ...p,
        billingPeriodLabel: isYearly ? 'Yearly (10+2 Offer)' : 'Monthly',
        basePrice,
        discount,
        taxable,
        gstRate: '18%',
        gstAmount: gst.totalGst,
        finalPayable: gst.grandTotal,
        isIntraStateUp: gst.isIntraStateUp,
      };
    });
  }, [breakdownBillingPeriod, business.stateCode, business.state]);

  const configuredAddons = useMemo(() => {
    const items = [
      {
        id: 'addon_company',
        name: 'Additional Company',
        quantity: 1,
        unitPrice: 299,
        billingType: 'One-Time',
      },
      {
        id: 'addon_branch',
        name: 'Additional Branch',
        quantity: 1,
        unitPrice: 159,
        billingType: 'Monthly (₹159/mo)',
      },
      {
        id: 'addon_invoice_pack',
        name: 'Extra Invoice Pack (+100 Invoices)',
        quantity: 1,
        unitPrice: 50,
        billingType: 'Per 100 Additional Invoices',
      },
    ];
    return items.map((item) => {
      const taxable = item.unitPrice * item.quantity;
      const gst = calculateGoldenBazaarGstBreakdown(
        taxable,
        business.stateCode,
        business.state
      );
      return {
        ...item,
        taxable,
        gstAmount: gst.totalGst,
        total: gst.grandTotal,
      };
    });
  }, [business.stateCode, business.state]);

  const promotionalEntitlements = useMemo(() => {
    const grants = getGrantedAccessBanners();
    return grants.filter(
      (g) =>
        g.businessId.toLowerCase() === (business.id || '').toLowerCase() ||
        g.businessName.toLowerCase().includes((business.name || '').toLowerCase()) ||
        grants.length > 0
    );
  }, [business.id, business.name]);

  return (
    <div className="vy-view-container space-y-5">
      {/* Top Page Header: Separate from Merchant Retail Sales Invoices */}
      <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#0984E3] to-[#00CEC9] flex items-center justify-center text-white shadow-md shadow-[#0984E3]/20 shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                  Subscription &amp; Add-on Invoices
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] border border-blue-200 dark:border-blue-800">
                  Issuer: {GOLDEN_BAZAAR_ISSUER_DETAILS.legalTradeName}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  GSTIN: {GOLDEN_BAZAAR_ISSUER_DETAILS.gstin}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official VYAPARRISE SaaS &amp; Add-on GST Tax Invoices issued by{' '}
                <strong>GOLDEN BAZAAR</strong> (Uttar Pradesh - 09 • SAC{' '}
                {GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}). Completely separate from your store&apos;s
                retail customer sales invoices.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={fetchPaymentHistory}
              className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-[#0984E3]' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('addons')}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-white transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5 text-[#0984E3]" />
              <span>Add-ons Store</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('subscription')}
              className="px-4 py-2 rounded-xl text-xs font-extrabold bg-[#0984E3] hover:bg-[#0770C2] text-white shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Subscription Plans</span>
            </button>
          </div>
        </div>

        {/* Sub-Navigation Tabs */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          {[
            {
              id: 'subscription_invoices' as SubInvoiceTab,
              label: 'Subscription Invoices',
              icon: Crown,
            },
            {
              id: 'addon_invoices' as SubInvoiceTab,
              label: 'Add-on Invoices',
              icon: Layers,
            },
            {
              id: 'price_breakdown' as SubInvoiceTab,
              label: 'Plan & Add-on GST Breakdown',
              icon: Building2,
            },
            {
              id: 'payment_history' as SubInvoiceTab,
              label: 'All Payment History',
              icon: FileText,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  active
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {noticeBanner && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-bold ${
            noticeBanner.type === 'error'
              ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
              : noticeBanner.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800 text-[#0984E3]'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{noticeBanner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNoticeBanner(null)}
            className="p-1 rounded-lg hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* KPI Status Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'successful' ? 'all' : 'successful')}
          className={`text-left rounded-2xl border p-3.5 transition cursor-pointer ${
            statusFilter === 'successful'
              ? 'border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-emerald-600">
            <span>Paid Tax Invoices</span>
            <CheckCircle2 className="w-4 h-4" />
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.successfulCount} ({formatCurrency(stats.successfulTotal)})
          </div>
          <div className="text-[11px] text-slate-500">Verified GOLDEN BAZAAR GST Invoices</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'pending' ? 'all' : 'pending')}
          className={`text-left rounded-2xl border p-3.5 transition cursor-pointer ${
            statusFilter === 'pending'
              ? 'border-amber-500 bg-amber-50/40 dark:bg-amber-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-amber-600">
            <span>Pending Verification</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.pendingCount}
          </div>
          <div className="text-[11px] text-slate-500">No Tax Invoice until settled</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'failed' ? 'all' : 'failed')}
          className={`text-left rounded-2xl border p-3.5 transition cursor-pointer ${
            statusFilter === 'failed'
              ? 'border-rose-500 bg-rose-50/40 dark:bg-rose-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-rose-600">
            <span>Failed Attempts</span>
            <XCircle className="w-4 h-4" />
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.failedCount}
          </div>
          <div className="text-[11px] text-slate-500">No charge / not activated</div>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === 'refunded' ? 'all' : 'refunded')}
          className={`text-left rounded-2xl border p-3.5 transition cursor-pointer ${
            statusFilter === 'refunded'
              ? 'border-sky-500 bg-sky-50/40 dark:bg-sky-950/30'
              : 'bg-white dark:bg-[#1E272E] border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-sky-600">
            <span>Refunded</span>
            <RotateCcw className="w-4 h-4" />
          </div>
          <div className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1 font-mono">
            {stats.refundedCount}
          </div>
          <div className="text-[11px] text-slate-500">Reversed to source account</div>
        </button>
      </div>

      {/* TAB 3: SUBSCRIPTION PLAN & ADD-ON PRICE BREAKDOWN */}
      {activeSubTab === 'price_breakdown' ? (
        <div className="space-y-5">
          {/* Subscription Plan Price Breakdown */}
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                  B. VYAPARRISE Subscription Plan Price &amp; GST Breakdown
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Configured plan prices issued by {GOLDEN_BAZAAR_ISSUER_DETAILS.legalTradeName} (GSTIN:{' '}
                  {GOLDEN_BAZAAR_ISSUER_DETAILS.gstin} • SAC {GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}{' '}
                  • 18% GST)
                </p>
              </div>
              <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => setBreakdownBillingPeriod('monthly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    breakdownBillingPeriod === 'monthly'
                      ? 'bg-[#0984E3] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBreakdownBillingPeriod('yearly')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    breakdownBillingPeriod === 'yearly'
                      ? 'bg-[#0984E3] text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Yearly (10+2 Months)
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Subscription Plan</th>
                    <th className="py-2.5 px-3">Billing Period</th>
                    <th className="py-2.5 px-3 text-right">Base Price</th>
                    <th className="py-2.5 px-3 text-right">Discount</th>
                    <th className="py-2.5 px-3 text-right">Taxable Value</th>
                    <th className="py-2.5 px-3 text-right">GST (18%)</th>
                    <th className="py-2.5 px-3 text-right">Final Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                  {configuredPlans.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3">
                        <div className="font-extrabold text-slate-900 dark:text-white">
                          {p.name}
                        </div>
                        <div className="text-[11px] text-slate-500">{p.features}</div>
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-700 dark:text-slate-300">
                        {p.billingPeriodLabel}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold">
                        {formatCurrency(p.basePrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-emerald-600">
                        {p.discount > 0 ? `- ${formatCurrency(p.discount)}` : '₹0'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatCurrency(p.taxable)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                        <div>{formatCurrency(p.gstAmount)}</div>
                        <div className="text-[10px] text-slate-400">
                          {p.isIntraStateUp ? 'CGST 9% + SGST 9%' : 'IGST 18%'}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-[#0984E3] text-sm">
                        {formatCurrency(p.finalPayable)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Add-on Invoice Breakdown */}
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 space-y-4">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                C. Approved Add-on Invoice Breakdown
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Official add-on pricing for Additional Company, Additional Branch, and Extra Invoice
                Packs (+18% GST).
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-2.5 px-3">Add-on Name</th>
                    <th className="py-2.5 px-3">Quantity</th>
                    <th className="py-2.5 px-3">Billing Type</th>
                    <th className="py-2.5 px-3 text-right">Unit Price</th>
                    <th className="py-2.5 px-3 text-right">Taxable Amount</th>
                    <th className="py-2.5 px-3 text-right">GST (18%)</th>
                    <th className="py-2.5 px-3 text-right">Total Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                  {configuredAddons.map((addon) => (
                    <tr key={addon.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3 font-extrabold text-slate-900 dark:text-white">
                        {addon.name}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold">{addon.quantity}</td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                        {addon.billingType}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {formatCurrency(addon.unitPrice)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold">
                        {formatCurrency(addon.taxable)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono">
                        {formatCurrency(addon.gstAmount)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-black text-[#0984E3]">
                        {formatCurrency(addon.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Free / Promotional Entitlements Section */}
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                  <Gift className="w-4 h-4" />
                  <span>Free / Promotional Entitlements (No Paid Tax Invoice Issued)</span>
                </h3>
                <span className="text-[10px] font-bold text-slate-500">Amount Charged: ₹0</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {promotionalEntitlements.map((grant) => (
                  <div
                    key={grant.id}
                    className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/80 flex items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-black uppercase">
                          Free / Promotional
                        </span>
                        <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                          {grant.grantedPlanLabel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Duration: <strong>{grant.durationLabel}</strong> • Granted:{' '}
                        {formatDate(grant.grantedAt)} • Expires: {formatDate(grant.expiresAt)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono font-black text-emerald-700 dark:text-emerald-300">
                        ₹0
                      </div>
                      <div className="text-[10px] font-bold text-slate-500">Promotional Grant</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Filters Bar */}
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
              <div className="relative lg:col-span-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search Invoice No, Plan, Add-on, UTR..."
                  className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-[#0984E3]"
                />
              </div>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200 font-bold"
              >
                <option value="all">All Statuses</option>
                <option value="successful">Paid (Verified Tax Invoice)</option>
                <option value="pending">Pending</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>

              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                title="From Date"
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
              />

              <div className="flex items-center gap-1.5">
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  title="To Date"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-xs text-slate-800 dark:text-slate-200"
                />
                {(statusFilter !== 'all' ||
                  cycleFilter !== 'all' ||
                  fromDate ||
                  toDate ||
                  searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setCycleFilter('all');
                      setFromDate('');
                      setToDate('');
                      setSearchQuery('');
                    }}
                    className="px-2.5 py-2 rounded-xl text-xs font-bold text-rose-600 hover:bg-rose-50 shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Subscription & Add-on Invoices Table / Mobile Cards */}
          <div className="bg-white dark:bg-[#1E272E] rounded-2xl border border-slate-200/80 dark:border-slate-800 overflow-hidden shadow-2xs">
            {filteredRecords.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
                  <Receipt className="w-6 h-6" />
                </div>
                <div className="text-sm font-black text-slate-800 dark:text-slate-200">
                  No subscription or add-on invoice records found
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  When you purchase a VYAPARRISE Subscription Plan or Add-on, your official GOLDEN
                  BAZAAR GST Tax Invoice will appear here.
                </p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setActiveSubTab('price_breakdown')}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    View Plan &amp; Add-on Price Breakdown
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('subscription')}
                    className="px-3.5 py-2 rounded-xl bg-[#0984E3] text-white text-xs font-bold cursor-pointer"
                  >
                    Explore Plans
                  </button>
                </div>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-500">
                        <th className="py-3 px-4">Invoice Number</th>
                        <th className="py-3 px-3">Invoice Date</th>
                        <th className="py-3 px-3">Subscription Plan / Add-on</th>
                        <th className="py-3 px-3">Billing Period</th>
                        <th className="py-3 px-3 text-right">Taxable Amount</th>
                        <th className="py-3 px-3 text-right">GST (18%)</th>
                        <th className="py-3 px-3 text-right">Total Amount</th>
                        <th className="py-3 px-3">Payment Status</th>
                        <th className="py-3 px-4 text-right">Invoice Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800 text-xs">
                      {filteredRecords.map((rec) => {
                        const normStatus = normalizeStatus(rec.status);
                        const tax = getTaxBreakdownForRecord(rec);
                        const invNum =
                          rec.invoiceNumber ||
                          rec.invoiceRef ||
                          rec.orderNumber ||
                          `GB/VY/${rec.id.slice(-6).toUpperCase()}`;

                        return (
                          <tr
                            key={rec.id}
                            className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                          >
                            <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-white">
                              <div>{invNum}</div>
                              <div className="text-[10px] text-slate-400">
                                SAC: {GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {formatDate(rec.paidAt || rec.date)}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-extrabold text-slate-900 dark:text-white">
                                {rec.description || rec.itemName || 'VYAPARRISE Subscription'}
                              </div>
                              <div className="text-[10px] text-slate-500 font-mono">
                                Ref: {rec.transactionRef || rec.transactionId || rec.id}
                              </div>
                            </td>
                            <td className="py-3 px-3 capitalize font-semibold text-slate-700 dark:text-slate-300">
                              {rec.billingPeriod || 'Monthly'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                              {formatCurrency(tax.taxable)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-slate-600 dark:text-slate-300">
                              <div>{formatCurrency(tax.gstAmount)}</div>
                              <div className="text-[10px] text-slate-400">
                                {tax.isIntraStateUp ? 'CGST+SGST' : 'IGST 18%'}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-right font-mono font-black text-slate-900 dark:text-white">
                              {formatCurrency(tax.total)}
                            </td>
                            <td className="py-3 px-3">
                              {normStatus === 'successful' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" /> PAID
                                </span>
                              )}
                              {normStatus === 'pending' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                                  <Clock className="w-3 h-3" /> PENDING
                                </span>
                              )}
                              {normStatus === 'failed' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                                  <XCircle className="w-3 h-3" /> FAILED
                                </span>
                              )}
                              {normStatus === 'refunded' && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800">
                                  <RotateCcw className="w-3 h-3" /> REFUNDED
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setSelectedInvoiceModal(rec)}
                                  className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  title="View Invoice & Plan Details"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>View</span>
                                </button>
                                {normStatus === 'successful' ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadOrPrintInvoice(rec, false)}
                                      className="px-2.5 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                      title="Download GOLDEN BAZAAR GST Tax Invoice PDF"
                                    >
                                      <Download className="w-3.5 h-3.5" />
                                      <span>PDF</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDownloadOrPrintInvoice(rec, true)}
                                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-slate-700 dark:text-slate-200 cursor-pointer"
                                      title="Print GST Tax Invoice"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                ) : (
                                  <span className="text-[10px] font-semibold text-slate-400 italic px-1">
                                    Unpaid
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Responsive Cards */}
                <div className="md:hidden divide-y divide-slate-200/70 dark:divide-slate-800">
                  {filteredRecords.map((rec) => {
                    const normStatus = normalizeStatus(rec.status);
                    const tax = getTaxBreakdownForRecord(rec);
                    const invNum =
                      rec.invoiceNumber ||
                      rec.invoiceRef ||
                      rec.orderNumber ||
                      `GB/VY/${rec.id.slice(-6).toUpperCase()}`;

                    return (
                      <div key={rec.id} className="p-4 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="text-xs font-mono font-black text-[#0984E3]">
                              {invNum}
                            </span>
                            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
                              {rec.description || rec.itemName || 'VYAPARRISE Subscription'}
                            </h3>
                            <p className="text-[11px] text-slate-500">
                              {formatDate(rec.paidAt || rec.date)} • {rec.billingPeriod || 'Monthly'}
                            </p>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              normStatus === 'successful'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : normStatus === 'pending'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-rose-50 text-rose-700 border border-rose-200'
                            }`}
                          >
                            {normStatus === 'successful' ? 'Paid' : normStatus}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-[11px]">
                          <div>
                            <span className="text-slate-400 block text-[10px]">Taxable</span>
                            <span className="font-mono font-bold">
                              {formatCurrency(tax.taxable)}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px]">GST (18%)</span>
                            <span className="font-mono font-bold">
                              {formatCurrency(tax.gstAmount)}
                            </span>
                          </div>
                          <div className="text-right">
                            <span className="text-slate-400 block text-[10px]">Total</span>
                            <span className="font-mono font-black text-[#0984E3]">
                              {formatCurrency(tax.total)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceModal(rec)}
                            className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Details</span>
                          </button>
                          {normStatus === 'successful' && (
                            <button
                              type="button"
                              onClick={() => handleDownloadOrPrintInvoice(rec, false)}
                              className="px-3 py-1.5 rounded-xl bg-[#0984E3] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download GST PDF</span>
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
        </>
      )}

      {/* Invoice & Plan/Add-on Details Modal */}
      {selectedInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-[#1E272E] rounded-3xl border border-slate-200 dark:border-slate-700 max-w-2xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0984E3] text-[10px] font-black uppercase">
                  VYAPARRISE Platform Tax Invoice
                </span>
                <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white mt-1">
                  {selectedInvoiceModal.invoiceNumber ||
                    selectedInvoiceModal.invoiceRef ||
                    selectedInvoiceModal.id}
                </h3>
                <p className="text-xs text-slate-500">
                  Issued by {GOLDEN_BAZAAR_ISSUER_DETAILS.legalTradeName} • GSTIN:{' '}
                  {GOLDEN_BAZAAR_ISSUER_DETAILS.gstin}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoiceModal(null)}
                className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {(() => {
              const tax = getTaxBreakdownForRecord(selectedInvoiceModal);
              const normStatus = normalizeStatus(selectedInvoiceModal.status);
              return (
                <div className="space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700">
                    <div>
                      <div className="text-[10px] font-black uppercase text-slate-400">
                        Supplier (Issuer)
                      </div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5">
                        {GOLDEN_BAZAAR_ISSUER_DETAILS.legalTradeName}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        GSTIN: {GOLDEN_BAZAAR_ISSUER_DETAILS.gstin}
                      </div>
                      <div className="text-slate-500">
                        State: {GOLDEN_BAZAAR_ISSUER_DETAILS.state} (Code:{' '}
                        {GOLDEN_BAZAAR_ISSUER_DETAILS.stateCode})
                      </div>
                      <div className="text-slate-500">
                        SAC: {GOLDEN_BAZAAR_ISSUER_DETAILS.sacCode} (SaaS / Software Licensing)
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-black uppercase text-slate-400">
                        Billed To (Customer Business)
                      </div>
                      <div className="font-black text-slate-900 dark:text-white mt-0.5">
                        {business.name}
                      </div>
                      <div className="text-slate-600 dark:text-slate-300">
                        GSTIN: {business.gstin || 'Unregistered / B2C'}
                      </div>
                      <div className="text-slate-500">
                        Place of Supply: {business.state || 'India'} (Code:{' '}
                        {business.stateCode || '27'})
                      </div>
                      <div className="text-slate-500">
                        Payment Ref:{' '}
                        {selectedInvoiceModal.transactionRef ||
                          selectedInvoiceModal.transactionId ||
                          selectedInvoiceModal.id}
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex justify-between font-bold text-slate-900 dark:text-white">
                      <span>
                        {selectedInvoiceModal.description ||
                          selectedInvoiceModal.itemName ||
                          'VYAPARRISE Subscription / Add-on'}
                      </span>
                      <span className="font-mono">{formatCurrency(tax.taxable)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Billing Period</span>
                      <span className="capitalize font-semibold">
                        {selectedInvoiceModal.billingPeriod || 'Monthly'}
                      </span>
                    </div>
                    {tax.isIntraStateUp ? (
                      <>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>CGST (9% Intra-State UP)</span>
                          <span className="font-mono">{formatCurrency(tax.cgst)}</span>
                        </div>
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                          <span>SGST (9% Intra-State UP)</span>
                          <span className="font-mono">{formatCurrency(tax.sgst)}</span>
                        </div>
                      </>
                    ) : (
                      <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>IGST (18% Inter-State)</span>
                        <span className="font-mono">{formatCurrency(tax.igst)}</span>
                      </div>
                    )}
                    <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between text-sm font-black text-[#0984E3]">
                      <span>Total Invoice Amount</span>
                      <span className="font-mono">{formatCurrency(tax.total)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    {normStatus === 'successful' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => handleEmailInvoice(selectedInvoiceModal)}
                          className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadOrPrintInvoice(selectedInvoiceModal, true)}
                          className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          <span>Print Invoice</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadOrPrintInvoice(selectedInvoiceModal, false)}
                          className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download PDF</span>
                        </button>
                      </>
                    ) : (
                      <div className="w-full p-3 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold text-center">
                        This payment is currently <strong>{normStatus.toUpperCase()}</strong>. Paid
                        GST Tax Invoices are generated only after verified payment settlement.
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
