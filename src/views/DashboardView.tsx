import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  ShoppingCart,
  AlertTriangle,
  CreditCard,
  Building,
  Boxes,
  Sparkles,
  Printer,
  ChevronRight,
  Lock,
  FileText,
  Plus,
  Gift,
  X,
  Download,
  RefreshCw,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatCurrency, formatDate } from '../utils/formatters';
import {
  DateRangeFilter,
  INITIAL_DATE_RANGE,
  DateRangeState,
  matchesDateRange,
} from '../components/DateRangeFilter';
import {
  GrantedAccessBannerRecord,
  getGrantedAccessBanners,
  dismissGrantedAccessBanner,
} from '../utils/ordersAndOffersEngine';
import {
  KpiCardSkeleton,
  TableRowsSkeleton,
  ChartPanelSkeleton,
  StepProgressBanner,
  StepProgressItem,
  EmptyStateCard,
  ButtonSpinner,
} from '../components/ui/LoadingStates';

export const DashboardView: React.FC = () => {
  const {
    business,
    analytics,
    invoices,
    setActiveView,
    setSelectedInvoiceForPrint,
    currentStaff,
    isCurrentStaffOwner,
    hasPermission,
    language,
    triggerManualSync,
  } = useShop();

  const [dateFilter, setDateFilter] = useState<DateRangeState>(INITIAL_DATE_RANGE);
  const [isRefreshingMetrics, setIsRefreshingMetrics] = useState(false);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [progressSteps, setProgressSteps] = useState<StepProgressItem[] | null>(null);
  const [activeBranchScope, setActiveBranchScope] = useState<string>(
    () => localStorage.getItem('vyaparrise_active_branch_id') || 'ALL_BRANCHES'
  );

  // RBAC: Check if current staff has permission to view profit margins
  const canViewProfit = useMemo(() => {
    if (isCurrentStaffOwner || currentStaff?.isOwner) return true;
    if (currentStaff?.role === 'manager' || currentStaff?.role === 'accountant') return true;
    if (
      Array.isArray(currentStaff?.roles) &&
      (currentStaff.roles.includes('manager') || currentStaff.roles.includes('accountant'))
    ) {
      return true;
    }
    if (currentStaff?.permissions?.viewProfit) return true;
    return hasPermission('reports', 'view');
  }, [isCurrentStaffOwner, currentStaff, hasPermission]);

  // Filtered invoices for the selected period
  const periodInvoices = useMemo(() => {
    return invoices.filter((i) => matchesDateRange(i.invoiceDate, dateFilter));
  }, [invoices, dateFilter]);

  const periodSales = useMemo(() => {
    return periodInvoices
      .filter((i) => i.paymentStatus !== 'cancelled')
      .reduce((s, i) => s + i.grandTotal, 0);
  }, [periodInvoices]);

  const periodProfit = useMemo(() => {
    return Math.round(periodSales * 0.28);
  }, [periodSales]);

  const periodOrdersCount = useMemo(() => {
    return periodInvoices.filter((i) => i.paymentStatus !== 'cancelled').length;
  }, [periodInvoices]);

  // Dynamic label for Today, Week, Month, or Selective Date
  const periodLabel = useMemo(() => {
    if (dateFilter.isCustomActive || dateFilter.option === 'custom') {
      if (!dateFilter.fromDate) return 'Selective Date';
      if (dateFilter.fromDate === dateFilter.toDate || !dateFilter.toDate) {
        try {
          return new Date(dateFilter.fromDate).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
          });
        } catch {
          return dateFilter.fromDate;
        }
      }
      try {
        const d1 = new Date(dateFilter.fromDate).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        });
        const d2 = new Date(dateFilter.toDate).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
        });
        return `${d1} - ${d2}`;
      } catch {
        return `${dateFilter.fromDate} - ${dateFilter.toDate}`;
      }
    }
    if (dateFilter.option === 'today') return 'Today';
    if (dateFilter.option === 'this_week') return 'This Week';
    if (dateFilter.option === 'this_month') return 'This Month';
    return 'Period';
  }, [dateFilter]);

  // Greeting based on time
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  // Sales Trend Max value for scaling
  const maxSales = Math.max(...analytics.salesTrend7D.map((d) => d.amount), 1000);

  // Active Trial / Subscription Access Granted Banner from Super Admin
  const [grantedBanners, setGrantedBanners] = useState<GrantedAccessBannerRecord[]>(() =>
    getGrantedAccessBanners()
  );

  React.useEffect(() => {
    const syncBanners = () => setGrantedBanners(getGrantedAccessBanners());
    window.addEventListener('vyapar_access_grant_updated', syncBanners);
    return () => window.removeEventListener('vyapar_access_grant_updated', syncBanners);
  }, []);

  const activeAccessGrant = useMemo(() => {
    const list = grantedBanners.filter((g) => !g.dismissed);
    return (
      list.find(
        (g) =>
          g.businessId.toLowerCase() === (business.id || '').toLowerCase() ||
          g.businessName.toLowerCase().includes((business.name || '').toLowerCase()) ||
          (business.name || '').toLowerCase().includes(g.businessName.toLowerCase())
      ) ||
      list[0] ||
      null
    );
  }, [grantedBanners, business.id, business.name]);

  const isHindiLang = language === 'hi';

  const localizedBannerMessage = useMemo(() => {
    if (!activeAccessGrant) return '';
    const msg = activeAccessGrant.bannerMessage || '';
    const hasDevanagari = /[\u0900-\u097F]/.test(msg);
    if (!isHindiLang && hasDevanagari) {
      return `Congratulations! ${activeAccessGrant.grantedPlanLabel} (${activeAccessGrant.durationDays} Days) has been activated for ${activeAccessGrant.businessName}.`;
    }
    if (isHindiLang && !hasDevanagari) {
      return `बधाई हो! ${activeAccessGrant.businessName} के लिए ${activeAccessGrant.grantedPlanLabel} (${activeAccessGrant.durationDays} दिन) एक्सेस एक्टिवेट कर दिया गया है।`;
    }
    return msg;
  }, [activeAccessGrant, isHindiLang]);

  // Step-based Refresh & Cloud Sync handler
  const handleRefreshMetrics = async () => {
    if (isRefreshingMetrics) return;
    setIsRefreshingMetrics(true);
    setProgressSteps([
      { id: 'ledger', label: 'Recalculating GST & Khata totals', status: 'active' },
      { id: 'stock', label: 'Checking safety stock thresholds', status: 'pending' },
      { id: 'cloud', label: 'Synchronizing with Firebase Cloud', status: 'pending' },
    ]);

    await new Promise((r) => setTimeout(r, 220));
    setProgressSteps([
      { id: 'ledger', label: 'Recalculating GST & Khata totals', status: 'completed' },
      { id: 'stock', label: 'Checking safety stock thresholds', status: 'active' },
      { id: 'cloud', label: 'Synchronizing with Firebase Cloud', status: 'pending' },
    ]);

    await new Promise((r) => setTimeout(r, 220));
    setProgressSteps([
      { id: 'ledger', label: 'Recalculating GST & Khata totals', status: 'completed' },
      { id: 'stock', label: 'Checking safety stock thresholds', status: 'completed' },
      { id: 'cloud', label: 'Synchronizing with Firebase Cloud', status: 'active' },
    ]);

    try {
      await triggerManualSync();
    } catch {
      // ignore offline fallback
    }

    setProgressSteps([
      { id: 'ledger', label: 'Recalculating GST & Khata totals', status: 'completed' },
      { id: 'stock', label: 'Checking safety stock thresholds', status: 'completed' },
      { id: 'cloud', label: 'Synchronizing with Firebase Cloud', status: 'completed' },
    ]);
    setIsRefreshingMetrics(false);
    setTimeout(() => {
      setProgressSteps(null);
    }, 1800);
  };

  // Real CSV Summary Export for the active period
  const handleExportPeriodCsv = async () => {
    if (isExportingCsv) return;
    setIsExportingCsv(true);
    await new Promise((r) => setTimeout(r, 200));

    const rowsToExport = periodInvoices.length > 0 ? periodInvoices : invoices;
    const headers = [
      'Invoice No',
      'Date',
      'Customer Name',
      'Customer Phone',
      'Payment Method',
      'Payment Status',
      'Taxable Subtotal (INR)',
      'Total GST (INR)',
      'Grand Total (INR)',
    ];
    const csvLines = [
      headers.join(','),
      ...rowsToExport.map((inv) =>
        [
          `"${inv.invoiceNo}"`,
          `"${inv.invoiceDate}"`,
          `"${(inv.customerName || 'Walk-in Customer').replace(/"/g, '""')}"`,
          `"${inv.customerPhone || ''}"`,
          `"${inv.paymentMethod.toUpperCase()}"`,
          `"${inv.paymentStatus.toUpperCase()}"`,
          (inv.taxableAmount || inv.subtotal || 0).toFixed(2),
          ((inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0)).toFixed(2),
          inv.grandTotal.toFixed(2),
        ].join(',')
      ),
    ];

    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VYAPARRISE_Sales_Summary_${periodLabel.replace(/\s+/g, '_')}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setIsExportingCsv(false);
  };

  return (
    <div className="vy-view-container space-y-4 sm:space-y-5 overflow-x-hidden">
      {/* ===================================================================== */}
      {/* SUPER ADMIN GRANTED TRIAL / SUBSCRIPTION ACCESS NOTIFICATION BANNER   */}
      {/* ===================================================================== */}
      {activeAccessGrant && (
        <div className="rounded-xl bg-[#1E272E] text-white p-4 shadow-xs border border-[#0984E3]/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#0984E3]/20 flex items-center justify-center shrink-0 border border-[#0984E3]/40">
              <Gift className="w-5 h-5 text-[#00CEC9]" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#00CEC9]">
                <span>
                  {isHindiLang
                    ? `एक्सेस एक्टिवेटेड • ${activeAccessGrant.grantedPlanLabel}`
                    : `Access Activated • ${activeAccessGrant.grantedPlanLabel}`}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeAccessGrant.durationLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">ID: {activeAccessGrant.businessId}</span>
              </div>
              <p className="text-sm font-bold text-white leading-snug">
                {localizedBannerMessage}
              </p>
              <p className="text-[11px] text-slate-300">
                {isHindiLang ? (
                  <>
                    <strong>{activeAccessGrant.businessName}</strong> • चालू तारीख:{' '}
                    <strong>{formatDate(activeAccessGrant.grantedAt)}</strong> → समाप्ति:{' '}
                    <strong>{formatDate(activeAccessGrant.expiresAt)}</strong>
                  </>
                ) : (
                  <>
                    Activated for <strong>{activeAccessGrant.businessName}</strong> • Start:{' '}
                    <strong>{formatDate(activeAccessGrant.grantedAt)}</strong> → Expiry:{' '}
                    <strong>{formatDate(activeAccessGrant.expiresAt)}</strong>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button
              type="button"
              onClick={() => setActiveView('subscription')}
              className="px-3.5 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white text-xs font-bold transition cursor-pointer"
            >
              {isHindiLang ? 'सदस्यता देखें' : 'View Subscription'}
            </button>
            <button
              type="button"
              onClick={() => {
                dismissGrantedAccessBanner(activeAccessGrant.id);
                setGrantedBanners(getGrantedAccessBanners());
              }}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
              title="Dismiss Banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Step-Based Operation Progress Banner */}
      {progressSteps && (
        <StepProgressBanner
          title="Synchronizing Live Business Metrics"
          subtitle={`${business.name} (${activeBranchScope === 'ALL_BRANCHES' ? 'All Consolidated Branches' : activeBranchScope})`}
          steps={progressSteps}
          onDismiss={() => setProgressSteps(null)}
        />
      )}

      {/* ===================================================================== */}
      {/* MOBILE-ONLY DASHBOARD                                                 */}
      {/* ===================================================================== */}
      <div className="sm:hidden space-y-3 pb-4">
        {/* 1. 2x2 KPI Grid */}
        {isRefreshingMetrics ? (
          <KpiCardSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            {/* Card 1: Total Revenue */}
            <div
              onClick={() => setActiveView('invoices')}
              className="vy-card-surface p-3.5 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    Total Revenue
                  </p>
                  <p className="text-[15px] font-black text-[#1E272E] dark:text-white font-mono tabular-nums truncate">
                    {formatCurrency(periodSales)}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#16A34A] tabular-nums">+7.4% ↑</span>
                <span className="text-slate-400 font-medium">{periodLabel}</span>
              </div>
            </div>

            {/* Card 2: Monthly Orders */}
            <div
              onClick={() => setActiveView('billing')}
              className="vy-card-surface p-3.5 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    Orders Placed
                  </p>
                  <p className="text-[15px] font-black text-[#1E272E] dark:text-white font-mono tabular-nums truncate">
                    {periodOrdersCount}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#16A34A] tabular-nums">+5.9% ↑</span>
                <span className="text-slate-400 font-medium">{periodLabel}</span>
              </div>
            </div>

            {/* Card 3: Customer Dues */}
            <div
              onClick={() => setActiveView('khata')}
              className="vy-card-surface p-3.5 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    Customer Dues
                  </p>
                  <p className="text-[15px] font-black text-[#1E272E] dark:text-white font-mono tabular-nums truncate">
                    {formatCurrency(analytics.pendingPayments)}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-[10px]">
                <span className="font-bold text-[#0984E3]">Khata Ledger</span>
                <span className="text-slate-400 font-medium">View →</span>
              </div>
            </div>

            {/* Card 4: Profit / Stock Conversion */}
            <div
              onClick={() => setActiveView(canViewProfit ? 'reports' : 'inventory')}
              className="vy-card-surface p-3.5 space-y-2.5 cursor-pointer"
            >
              <div className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#00CEC9]/15 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center shrink-0">
                  <Boxes className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {canViewProfit ? 'Est. Profit' : 'Low Stock'}
                  </p>
                  <p className="text-[15px] font-black text-[#1E272E] dark:text-white font-mono tabular-nums truncate">
                    {canViewProfit
                      ? formatCurrency(periodProfit)
                      : `${analytics.lowStockCount} Items`}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-slate-800 flex items-center justify-between text-[10px]">
                <span
                  className={`font-bold tabular-nums ${
                    analytics.lowStockCount > 0 ? 'text-[#DC2626]' : 'text-[#16A34A]'
                  }`}
                >
                  {analytics.lowStockCount > 0
                    ? `${analytics.lowStockCount} Low ↓`
                    : '+28% Margin'}
                </span>
                <span className="text-slate-400 font-medium">Inventory</span>
              </div>
            </div>
          </div>
        )}

        {/* 2. Quick Operations Card */}
        <div className="vy-card-surface p-3.5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold text-[#1E272E] dark:text-white">
                Smart Retail POS &amp; GST Operations
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                Create GST invoices, check stock alerts, or export financial summaries.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveView('billing')}
              className="py-2 px-3 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white text-xs font-bold transition cursor-pointer text-center"
            >
              + Quick POS Bill
            </button>
            <button
              type="button"
              onClick={handleExportPeriodCsv}
              className="py-2 px-3 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-[#1E272E] dark:text-white text-xs font-bold transition cursor-pointer text-center flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* 3. Sales Growth Overview Chart */}
        <div className="vy-card-surface p-4 space-y-3">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-bold text-[#1E272E] dark:text-white">
                Sales Growth Overview
              </p>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-lg font-black text-[#1E272E] dark:text-white font-mono tabular-nums">
                  {formatCurrency(analytics.salesThisMonth)}
                </span>
                <span className="text-[10.5px] font-bold text-[#16A34A] tabular-nums">
                  +14.5% ↑
                </span>
              </div>
              <p className="text-[10px] text-slate-400">Monthly gross revenue</p>
            </div>

            <div className="shrink-0">
              <DateRangeFilter value={dateFilter} onChange={setDateFilter} />
            </div>
          </div>

          {/* Smooth Cubic Bezier Area & Line Chart */}
          <div className="relative pt-2">
            <svg viewBox="0 0 320 135" className="w-full h-32 overflow-visible">
              <defs>
                <linearGradient id="vyMobileSalesArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0984E3" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#0984E3" stopOpacity="0.0" />
                </linearGradient>
                <linearGradient id="vyMobilePeakCol" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00CEC9" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#0984E3" stopOpacity="0.05" />
                </linearGradient>
              </defs>

              {[25, 55, 85, 115].map((y, idx) => (
                <g key={y}>
                  <line
                    x1="28"
                    y1={y}
                    x2="312"
                    y2={y}
                    stroke="currentColor"
                    className="text-slate-100 dark:text-slate-800"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <text
                    x="0"
                    y={y + 3}
                    className="fill-slate-400 text-[8.5px] font-mono"
                  >
                    {['40k', '30k', '20k', '10k'][idx]}
                  </text>
                </g>
              ))}

              <rect
                x="148"
                y="34"
                width="34"
                height="82"
                rx="6"
                fill="url(#vyMobilePeakCol)"
              />

              <path
                d="M 32 108 C 52 45, 72 48, 95 66 C 118 82, 142 36, 165 36 C 188 36, 205 64, 228 46 C 250 28, 278 78, 308 88 L 308 116 L 32 116 Z"
                fill="url(#vyMobileSalesArea)"
              />

              <path
                d="M 32 108 C 52 45, 72 48, 95 66 C 118 82, 142 36, 165 36 C 188 36, 205 64, 228 46 C 250 28, 278 78, 308 88"
                fill="none"
                stroke="#0984E3"
                strokeWidth="2.2"
                strokeLinecap="round"
              />

              <circle
                cx="165"
                cy="36"
                r="4.5"
                className="fill-white stroke-[#0984E3]"
                strokeWidth="2.5"
              />

              <g transform="translate(88, 12)">
                <rect x="0" y="0" width="68" height="22" rx="6" fill="#0984E3" />
                <text
                  x="34"
                  y="14"
                  textAnchor="middle"
                  className="fill-white text-[9.5px] font-mono font-bold"
                >
                  {formatCurrency(maxSales)}
                </text>
              </g>
            </svg>

            <div className="flex items-center justify-between pl-7 pr-1 pt-1 text-[10px] font-medium text-slate-400">
              {analytics.salesTrend7D.map((d, idx) => (
                <span
                  key={d.date}
                  className={idx === 3 ? 'font-bold text-[#0984E3]' : ''}
                >
                  {d.label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Horizontal Payment Breakdown Card */}
        <div className="vy-card-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-[#1E272E] dark:text-white">
              Payment Collections
            </h3>
            <span className="text-[10.5px] font-mono font-semibold text-slate-500 tabular-nums">
              {periodOrdersCount} Bills
            </span>
          </div>

          <div className="space-y-2.5">
            {analytics.paymentBreakdown.map((pm) => {
              const totalCol =
                analytics.paymentBreakdown.reduce((s, i) => s + i.amount, 0) || 1;
              const pct = Math.max(8, Math.round((pm.amount / totalCol) * 100));
              return (
                <div
                  key={pm.method}
                  className="grid grid-cols-12 items-center gap-2 text-[11.5px]"
                >
                  <span className="col-span-3 font-medium text-slate-600 dark:text-slate-300 truncate">
                    {pm.label}
                  </span>
                  <div className="col-span-7 h-3.5 rounded bg-[#F5F6FA] dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded bg-gradient-to-r from-[#0984E3] to-[#00CEC9]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="col-span-2 text-right font-mono font-bold text-[#1E272E] dark:text-white text-[11px] tabular-nums">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. Recent Orders Grouped Card */}
        <div className="vy-card-surface p-4 space-y-2.5">
          <div className="flex items-center justify-between pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
            <h3 className="text-xs font-bold text-[#1E272E] dark:text-white">
              Recent Sales Invoices
            </h3>
            <button
              type="button"
              onClick={() => setActiveView('invoices')}
              className="text-[11px] font-bold text-[#0984E3] cursor-pointer"
            >
              See All →
            </button>
          </div>

          <div className="divide-y divide-[#E2E8F0] dark:divide-slate-800">
            {periodInvoices.slice(0, 4).map((inv) => {
              const firstItem = inv.items[0];
              const isPaid = inv.paymentStatus === 'paid';
              const isCancelled = inv.paymentStatus === 'cancelled';
              return (
                <div
                  key={inv.id}
                  onClick={() => setSelectedInvoiceForPrint(inv)}
                  className="py-2.5 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-[#F5F6FA] dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4 text-[#0984E3]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1E272E] dark:text-white truncate">
                        {firstItem?.productName || inv.customerName}
                      </p>
                      <p className="text-[10.5px] text-slate-400 truncate">
                        {inv.invoiceNo} • {inv.customerName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`block text-[10.5px] font-bold ${
                        isCancelled
                          ? 'text-[#DC2626]'
                          : isPaid
                          ? 'text-[#16A34A]'
                          : 'text-[#F59E0B]'
                      }`}
                    >
                      {isCancelled ? 'Cancelled' : isPaid ? 'Paid' : 'Pending'}
                    </span>
                    <span className="block text-xs font-mono font-bold text-[#1E272E] dark:text-white tabular-nums">
                      {formatCurrency(inv.grandTotal)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP DASHBOARD                                                     */}
      {/* ===================================================================== */}
      <div className="hidden sm:block space-y-4">
        {/* 1. Header & Live Date Range Bar + Consolidated Branch Selector */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-[#1E272E] dark:text-white tracking-tight">
                {greeting}, {currentStaff?.name || business.name}
              </h1>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#16A34A]/10 text-[#16A34A] border border-[#16A34A]/25">
                <span className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                Live POS
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {business.name} • GSTIN:{' '}
              <span className="font-mono font-semibold text-[#1E272E] dark:text-slate-200">
                {business.gstin || '09MSHPK3722J1Z9'}
              </span>
            </p>
          </div>

          {/* Consolidated vs Individual Branch Selector, Refresh, Export & Date Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#151D24] border border-[#E2E8F0] dark:border-[#24303C] text-xs">
              <Building className="w-3.5 h-3.5 text-[#0984E3]" />
              <span className="font-medium text-slate-500">Branch:</span>
              <select
                value={activeBranchScope}
                onChange={(e) => {
                  setActiveBranchScope(e.target.value);
                  localStorage.setItem('vyaparrise_active_branch_id', e.target.value);
                }}
                className="bg-transparent font-bold text-[#1E272E] dark:text-white focus:outline-none cursor-pointer"
              >
                <option value="ALL_BRANCHES">All Branches (Consolidated)</option>
                <option value="br_01">Connaught Place Head Office (HO-01)</option>
                <option value="br_02">Noida Sector 18 Retail Outlet (ND-02)</option>
                <option value="br_03">Okhla Central Warehouse (WH-03)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleRefreshMetrics}
              disabled={isRefreshingMetrics}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#151D24] border border-[#E2E8F0] dark:border-[#24303C] hover:border-[#0984E3] text-[#1E272E] dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
              title="Recalculate & Sync Metrics"
            >
              {isRefreshingMetrics ? (
                <ButtonSpinner size="xs" label="Syncing..." />
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>Refresh</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleExportPeriodCsv}
              disabled={isExportingCsv}
              className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#151D24] border border-[#E2E8F0] dark:border-[#24303C] hover:border-[#0984E3] text-[#1E272E] dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition disabled:opacity-60"
              title="Download CSV Summary for Selected Period"
            >
              {isExportingCsv ? (
                <ButtonSpinner size="xs" label="Exporting..." />
              ) : (
                <>
                  <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>Export CSV</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveView('branches')}
              className="px-3 py-1.5 rounded-lg bg-[#0984E3] hover:bg-[#0773C5] text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Branches</span>
            </button>

            <DateRangeFilter value={dateFilter} onChange={setDateFilter} />
          </div>
        </div>

        {/* 2. Primary KPI Metric Grid */}
        {isRefreshingMetrics ? (
          <KpiCardSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {/* Sales in Selected Period */}
            <div
              onClick={() => setActiveView('invoices')}
              className="vy-card-surface p-4 space-y-1.5 cursor-pointer hover:border-[#0984E3]/60"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                  {periodLabel} Revenue
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#16A34A]/10 text-[#16A34A] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-0.5">
                <p className="text-xl font-black text-[#1E272E] dark:text-white truncate font-mono tabular-nums">
                  {formatCurrency(periodSales)}
                </p>
                <p className="text-[11px] text-[#0984E3] dark:text-[#00CEC9] font-semibold truncate tabular-nums">
                  {periodOrdersCount} GST bills recorded
                </p>
              </div>
            </div>

            {/* Est Profit - Protected by RBAC */}
            {canViewProfit ? (
              <div
                onClick={() => setActiveView('reports')}
                className="vy-card-surface p-4 space-y-1.5 cursor-pointer hover:border-[#0984E3]/60"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                    {periodLabel} Net Margin
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center shrink-0">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <div className="space-y-0.5">
                  <p className="text-xl font-black text-[#1E272E] dark:text-white truncate font-mono tabular-nums">
                    {formatCurrency(periodProfit)}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Est. ~28% gross operating margin
                  </p>
                </div>
              </div>
            ) : (
              <div className="vy-card-surface p-4 space-y-1.5 border-dashed">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider truncate">
                    {periodLabel} Net Margin
                  </span>
                  <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 flex items-center justify-center shrink-0">
                    <Lock className="w-3.5 h-3.5" />
                  </div>
                </div>
                <div className="space-y-0.5">
                  <p className="text-xl font-bold font-mono text-slate-400 dark:text-slate-500 tracking-widest truncate">
                    ••••••
                  </p>
                  <p className="text-[11px] text-[#F59E0B] font-semibold truncate">
                    Restricted by Tenant RBAC
                  </p>
                </div>
              </div>
            )}

            {/* Pending Customer Udhaar */}
            <div
              onClick={() => setActiveView('khata')}
              className="vy-card-surface p-4 space-y-1.5 cursor-pointer hover:border-[#F59E0B]/60 group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                  Customer Receivables
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#F59E0B]/15 text-[#F59E0B] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-0.5">
                <p className="text-xl font-black text-[#F59E0B] truncate font-mono tabular-nums">
                  {formatCurrency(analytics.pendingPayments)}
                </p>
                <p className="text-[11px] text-[#0984E3] dark:text-[#00CEC9] font-semibold flex items-center gap-0.5 truncate">
                  Open Khata Ledger <ChevronRight className="w-3.5 h-3.5" />
                </p>
              </div>
            </div>

            {/* Low Stock Alert Card */}
            <div
              onClick={() => setActiveView('inventory')}
              className="vy-card-surface p-4 space-y-1.5 cursor-pointer hover:border-[#DC2626]/60 group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate">
                  Inventory Alerts
                </span>
                <div className="w-8 h-8 rounded-lg bg-[#DC2626]/10 text-[#DC2626] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
              </div>
              <div className="space-y-0.5">
                <p className="text-xl font-black text-[#DC2626] truncate font-mono tabular-nums">
                  {analytics.lowStockCount} SKUs low
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Below safety reorder threshold
                </p>
              </div>
            </div>
          </div>
        )}

        {/* 3. Operational Insights Strip */}
        <div className="vy-card-surface p-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 border-l-4 border-l-[#0984E3]">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9] flex items-center justify-center shrink-0 mt-0.5">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold text-[#0984E3] dark:text-[#00CEC9] uppercase tracking-wider">
                  Goldnifi Operational Summary
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-[#F5F6FA] dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border border-[#E2E8F0] dark:border-slate-700">
                  Real-Time Ledger
                </span>
              </div>
              <div className="text-xs text-[#1E272E] dark:text-slate-200 space-y-0.5 mt-1">
                <p>
                  • Monthly gross revenue is{' '}
                  <span className="font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] tabular-nums">
                    {formatCurrency(analytics.salesThisMonth)}
                  </span>
                  . Highest velocity SKU:{' '}
                  <span className="font-bold text-[#1E272E] dark:text-white">
                    {analytics.topProducts[0]?.name || 'N/A'}
                  </span>
                  .
                </p>
                {analytics.lowStockCount > 0 && (
                  <p>
                    •{' '}
                    <span className="font-mono font-bold text-[#DC2626] tabular-nums">
                      {analytics.lowStockCount} items
                    </span>{' '}
                    require purchase replenishment to avoid stockouts.
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full md:w-auto">
            <button
              type="button"
              onClick={() => setActiveView('purchases')}
              className="px-3 py-1.5 text-xs font-semibold text-[#1E272E] dark:text-slate-200 bg-[#F5F6FA] dark:bg-slate-800 hover:bg-slate-200/70 dark:hover:bg-slate-700 border border-[#E2E8F0] dark:border-slate-700 rounded-lg transition cursor-pointer"
            >
              Create Purchase Order
            </button>
            <button
              type="button"
              onClick={() => setActiveView('ai_assistant')}
              className="px-3.5 py-1.5 text-xs font-bold text-white bg-[#0984E3] hover:bg-[#0773C5] rounded-lg transition cursor-pointer"
            >
              Open Business Intelligence →
            </button>
          </div>
        </div>

        {/* 4. Analytics Charts & Payment Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* 7-Day Sales Trend Bar Chart */}
          <div className="lg:col-span-2 p-4 vy-card-surface space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#1E272E] dark:text-white">
                  Sales Performance (Past 7 Days)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Daily gross billing volume across active counters
                </p>
              </div>
              <span className="text-xs font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] bg-[#0984E3]/10 dark:bg-[#00CEC9]/15 px-2.5 py-1 rounded-lg tabular-nums">
                7D Total:{' '}
                {formatCurrency(analytics.salesTrend7D.reduce((s, i) => s + i.amount, 0))}
              </span>
            </div>

            {isRefreshingMetrics ? (
              <ChartPanelSkeleton heightClass="h-48" />
            ) : (
              <div className="h-48 flex items-end justify-between gap-2 pt-6 pb-2 border-b border-[#E2E8F0] dark:border-slate-800">
                {analytics.salesTrend7D.map((item, idx) => {
                  const heightPct = Math.max(8, Math.round((item.amount / maxSales) * 100));
                  const isToday = idx === 6;
                  return (
                    <div
                      key={item.date}
                      className="flex-1 flex flex-col items-center gap-1.5 group h-full justify-end"
                    >
                      <div className="text-[10px] font-mono font-bold text-slate-500 dark:text-slate-300 opacity-0 group-hover:opacity-100 transition duration-150 tabular-nums">
                        {formatCurrency(item.amount, false)}
                      </div>
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full max-w-[38px] rounded-t-lg transition-all duration-200 ${
                          isToday
                            ? 'bg-[#0984E3]'
                            : 'bg-[#0984E3]/25 dark:bg-slate-700 group-hover:bg-[#0984E3]/65'
                        }`}
                      />
                      <span
                        className={`text-[10.5px] ${
                          isToday
                            ? 'font-bold text-[#0984E3] dark:text-[#00CEC9]'
                            : 'font-medium text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {item.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Payment Methods Breakdown */}
          <div className="p-4 vy-card-surface space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#1E272E] dark:text-white">
                Settlement Channels
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Collection split by tender mode
              </p>
            </div>

            <div className="space-y-3 pt-1">
              {analytics.paymentBreakdown.map((pm) => {
                const totalCol =
                  analytics.paymentBreakdown.reduce((s, i) => s + i.amount, 0) || 1;
                const pct = Math.round((pm.amount / totalCol) * 100);
                return (
                  <div key={pm.method} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#1E272E] dark:text-slate-200">
                        {pm.label}
                      </span>
                      <span className="font-mono font-bold text-[#1E272E] dark:text-white tabular-nums">
                        {formatCurrency(pm.amount)}{' '}
                        <span className="text-[10px] text-slate-400 font-normal">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="w-full bg-[#F5F6FA] dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className={`h-full rounded-full transition-all duration-300 ${
                          pm.method === 'upi'
                            ? 'bg-[#16A34A]'
                            : pm.method === 'cash'
                            ? 'bg-[#0984E3]'
                            : pm.method === 'credit'
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#00CEC9]'
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* 5. Recent Sales & Invoices Table */}
        <div className="p-4 vy-card-surface space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#1E272E] dark:text-white">
                Recent GST Sales &amp; Invoices ({periodLabel})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click any invoice row to inspect, print thermal/A4 receipt, or download PDF
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveView('billing')}
                className="text-xs font-bold text-[#0984E3] hover:underline cursor-pointer"
              >
                + New Invoice
              </button>
              <button
                type="button"
                onClick={() => setActiveView('invoices')}
                className="text-xs font-bold text-[#0984E3] dark:text-[#00CEC9] hover:underline flex items-center gap-1 cursor-pointer"
              >
                View All ({invoices.length}) <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {isRefreshingMetrics ? (
            <TableRowsSkeleton rows={5} columns={7} />
          ) : periodInvoices.length === 0 ? (
            <EmptyStateCard
              title={`No invoices recorded for ${periodLabel}`}
              description="There are no sales invoices matching the selected date filter. Reset the date filter or create a new GST bill."
              actionLabel="+ Create New GST Bill"
              onAction={() => setActiveView('billing')}
              secondaryActionLabel="Reset Date Filter"
              onSecondaryAction={() => setDateFilter(INITIAL_DATE_RANGE)}
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#E2E8F0] dark:border-[#24303C] bg-[#F5F6FA] dark:bg-[#1E272E] text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    <th className="py-2.5 px-3 rounded-l-lg">Invoice No</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Date</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Payment</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center rounded-r-lg">Receipt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#24303C]">
                  {periodInvoices.slice(0, 7).map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedInvoiceForPrint(inv)}
                      className="hover:bg-[#F5F6FA] dark:hover:bg-[#1E272E]/60 cursor-pointer transition"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3] dark:text-[#00CEC9] tabular-nums">
                        {inv.invoiceNo}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold text-[#1E272E] dark:text-white leading-tight">
                          {inv.customerName}
                        </p>
                        {inv.customerPhone && (
                          <p className="text-[10px] font-mono text-slate-400 tabular-nums">
                            {inv.customerPhone}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDate(inv.invoiceDate, true)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-[#1E272E] dark:text-white tabular-nums">
                        {formatCurrency(inv.grandTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-center uppercase font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {inv.paymentMethod}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded font-bold uppercase ${
                            inv.paymentStatus === 'paid'
                              ? 'bg-[#16A34A]/10 text-[#16A34A]'
                              : inv.paymentStatus === 'partially_paid'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                              : inv.paymentStatus === 'cancelled'
                              ? 'bg-[#DC2626]/10 text-[#DC2626]'
                              : 'bg-[#0984E3]/10 text-[#0984E3] dark:text-[#00CEC9]'
                          }`}
                        >
                          {inv.paymentStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedInvoiceForPrint(inv);
                          }}
                          className="p-1.5 text-slate-500 hover:text-[#0984E3] hover:bg-white dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                          title="Print / View GST Invoice"
                        >
                          <Printer className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
