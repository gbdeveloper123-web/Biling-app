import React from 'react';
import {
  Activity,
  Package,
  Users,
  FileText,
  ShoppingBag,
  Building2,
  Sparkles,
  Infinity as InfinityIcon,
  HardDrive,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  CheckCircle2,
  Crown,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate } from '../utils/formatters';

export const UsageLimitsView: React.FC = () => {
  const {
    business,
    products,
    staff,
    invoices,
    purchases,
    customers,
    suppliers,
    setActiveView,
  } = useShop();

  const currentPlanId =
    business.plan === 'pro'
      ? 'pro'
      : business.plan === 'business'
      ? 'business'
      : 'starter';

  const planMeta = {
    starter: {
      name: 'Starter Plan',
      priceLabel: '₹120/mo • ₹1,200/yr (10+2 Offer)',
      includedStaff: 0,
      baseProducts: 1200,
      monthlyInvoices: 1000,
      monthlyPurchases: 1000,
      branches: 1,
      baseAiRequests: 0,
      aiUnlimited: false,
    },
    pro: {
      name: 'Professional Plan',
      priceLabel: '₹299/mo • ₹2,990/yr (10+2 Offer)',
      includedStaff: 2,
      baseProducts: 2500,
      monthlyInvoices: 5000,
      monthlyPurchases: 5000,
      branches: 1,
      baseAiRequests: 100,
      aiUnlimited: false,
    },
    business: {
      name: 'Business Plan',
      priceLabel: '₹499/mo • ₹4,990/yr (10+2 Offer)',
      includedStaff: 9,
      baseProducts: 10000,
      monthlyInvoices: 25000,
      monthlyPurchases: 10000,
      branches: 3,
      baseAiRequests: -1,
      aiUnlimited: true,
    },
  }[currentPlanId];

  // Current month key for monthly counters
  const monthPrefix = new Date().toISOString().slice(0, 7);

  // 1. Products
  const usedProducts = products.length;
  const addonProducts = business.additionalProductsLimit || (business.additionalProductUnits || 0) * 2000;
  const totalProductsAllowed = planMeta.baseProducts + addonProducts;
  const remainingProducts = Math.max(0, totalProductsAllowed - usedProducts);
  const productsPct = Math.min(100, Math.round((usedProducts / Math.max(1, totalProductsAllowed)) * 100));

  // 2. Staff (Owner is 1 separate account; Staff counts non-owner employees)
  const employeeStaff = staff.filter((s) => !(s.isOwner || s.role === 'owner'));
  const usedStaff = employeeStaff.length;
  const activePaidStaffAddon = business.additionalPaidStaffCount || business.additionalStaffSeats || 0;
  const totalStaffAllowed = planMeta.includedStaff + activePaidStaffAddon;
  const remainingStaff = Math.max(0, totalStaffAllowed - usedStaff);
  const staffPct =
    totalStaffAllowed > 0
      ? Math.min(100, Math.round((usedStaff / totalStaffAllowed) * 100))
      : usedStaff > 0
      ? 100
      : 0;

  // 3. Sales Invoices (Monthly)
  const usedInvoicesThisMonth = invoices.filter(
    (inv) => inv.paymentStatus !== 'cancelled' && inv.invoiceDate.startsWith(monthPrefix)
  ).length;
  const totalInvoicesAllowed = planMeta.monthlyInvoices;
  const remainingInvoices = Math.max(0, totalInvoicesAllowed - usedInvoicesThisMonth);
  const invoicesPct = Math.min(
    100,
    Math.round((usedInvoicesThisMonth / Math.max(1, totalInvoicesAllowed)) * 100)
  );

  // 4. Purchase Entries (Monthly)
  const usedPurchasesThisMonth = purchases.filter((p) => p.date.startsWith(monthPrefix)).length;
  const totalPurchasesAllowed = planMeta.monthlyPurchases;
  const remainingPurchases = Math.max(0, totalPurchasesAllowed - usedPurchasesThisMonth);
  const purchasesPct = Math.min(
    100,
    Math.round((usedPurchasesThisMonth / Math.max(1, totalPurchasesAllowed)) * 100)
  );

  // 5. Branches
  const usedBranches = business.branchesCount || 1;
  const totalBranchesAllowed = planMeta.branches;
  const remainingBranches = Math.max(0, totalBranchesAllowed - usedBranches);
  const branchesPct = Math.min(100, Math.round((usedBranches / Math.max(1, totalBranchesAllowed)) * 100));

  // 6. AI Assistant Requests (Monthly)
  const usedAiRequests = business.aiRequestsUsedThisMonth || 0;
  const addonAiRequests = business.additionalAiRequestsLimit || (business.additionalAiAddonUnits || 0) * 200;
  const isAiUnlimited = planMeta.aiUnlimited;
  const totalAiAllowed = isAiUnlimited ? -1 : planMeta.baseAiRequests + addonAiRequests;
  const remainingAiRequests = isAiUnlimited ? -1 : Math.max(0, totalAiAllowed - usedAiRequests);
  const aiPct = isAiUnlimited
    ? 18
    : totalAiAllowed > 0
    ? Math.min(100, Math.round((usedAiRequests / totalAiAllowed) * 100))
    : 0;

  const getBarColor = (pct: number) => {
    if (pct >= 90) return 'bg-rose-500';
    if (pct >= 75) return 'bg-amber-500';
    return 'bg-[#0984E3]';
  };

  return (
    <div className="vy-view-container space-y-4">
      {/* Compact Header */}
      <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-center text-[#0984E3] shrink-0">
            <Activity className="w-4.5 h-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
                My Usage &amp; Limits
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] border border-blue-200 dark:border-blue-800">
                {planMeta.name}
              </span>
              {business.isFreeTrial && business.trialStatus === 'active' && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200">
                  1-Month Free Trial Active ({business.trialDaysRemaining ?? 30}d left)
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Real-time resource utilization across your plan entitlements and active add-ons.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveView('addons')}
            className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5 text-[#0984E3]" />
            Buy Add-ons
          </button>
          <button
            onClick={() => setActiveView('subscription')}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#0984E3] hover:bg-blue-600 text-white transition inline-flex items-center gap-1.5 shadow-2xs"
          >
            <Crown className="w-3.5 h-3.5" />
            Upgrade Plan
          </button>
        </div>
      </div>

      {/* Compact Plan Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Current Plan</div>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5">{planMeta.name}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">{planMeta.priceLabel}</div>
        </div>
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Owner Account</div>
          <div className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-0.5">1 Included (Free)</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Full Unrestricted Access</div>
        </div>
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Billing Cycle</div>
          <div className="text-sm font-black text-slate-900 dark:text-white mt-0.5 uppercase">
            {business.billingCycle || 'Monthly'}
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            Renews: {business.subscriptionRenewsAt ? formatDate(business.subscriptionRenewsAt) : 'Active'}
          </div>
        </div>
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Active Add-ons</div>
          <div className="text-sm font-black text-[#0984E3] mt-0.5">
            {(business.activeAddOns || []).filter((a) => a.status === 'active').length} Active
          </div>
          <div className="text-[11px] text-slate-500 mt-0.5">
            +{addonProducts.toLocaleString('en-IN')} Prods • +{activePaidStaffAddon} Staff
          </div>
        </div>
      </div>

      {/* Main 6 metered usage cards with compact progress bars */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {/* 1. Products */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] flex items-center justify-center">
                <Package className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Products Catalog</h3>
                <p className="text-[10px] text-slate-500">
                  Plan: {planMeta.baseProducts.toLocaleString('en-IN')}
                  {addonProducts > 0 ? ` + Add-on: ${addonProducts.toLocaleString('en-IN')}` : ''}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {productsPct}%
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBarColor(productsPct)}`}
              style={{ width: `${productsPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {usedProducts.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalProductsAllowed.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {remainingProducts.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Staff Accounts */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 flex items-center justify-center">
                <Users className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Staff Accounts</h3>
                <p className="text-[10px] text-slate-500">
                  Included: {planMeta.includedStaff} + Extra Paid: {activePaidStaffAddon} (Owner Free)
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {usedStaff}/{totalStaffAllowed}
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBarColor(staffPct)}`}
              style={{ width: `${staffPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{usedStaff}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{totalStaffAllowed}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {remainingStaff}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Sales Invoices (Monthly) */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Sales Invoices (Monthly)</h3>
                <p className="text-[10px] text-slate-500">Resets on the 1st of every month</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {invoicesPct}%
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBarColor(invoicesPct)}`}
              style={{ width: `${invoicesPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {usedInvoicesThisMonth.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalInvoicesAllowed.toLocaleString('en-IN')}/mo
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {remainingInvoices.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* 4. Purchase Entries (Monthly) */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 flex items-center justify-center">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Purchase Entries (Monthly)</h3>
                <p className="text-[10px] text-slate-500">Supplier bills &amp; inward GST entries</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {purchasesPct}%
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBarColor(purchasesPct)}`}
              style={{ width: `${purchasesPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {usedPurchasesThisMonth.toLocaleString('en-IN')}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {totalPurchasesAllowed.toLocaleString('en-IN')}/mo
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {remainingPurchases.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Branches */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">Store Branches</h3>
                <p className="text-[10px] text-slate-500">Multi-location store management</p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300">
              {usedBranches}/{totalBranchesAllowed}
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${getBarColor(branchesPct)}`}
              style={{ width: `${branchesPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{usedBranches}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{totalBranchesAllowed}</span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {remainingBranches}
              </span>
            </div>
          </div>
        </div>

        {/* 6. AI Assistant Requests */}
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">AI Assistant Requests</h3>
                <p className="text-[10px] text-slate-500">
                  {isAiUnlimited
                    ? 'Unlimited* Included in Business Plan'
                    : `Plan: ${planMeta.baseAiRequests} + Add-on: ${addonAiRequests}`}
                </p>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-purple-600 dark:text-purple-400">
              {isAiUnlimited ? 'Unlimited*' : `${aiPct}%`}
            </span>
          </div>

          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all bg-purple-600"
              style={{ width: `${aiPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/80 text-[11px]">
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Used</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">{usedAiRequests}</span>
            </div>
            <div>
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Allowed</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {isAiUnlimited ? 'Unlimited*' : totalAiAllowed}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-400 block text-[9.5px] uppercase font-bold">Remaining</span>
              <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                {isAiUnlimited ? 'Unlimited*' : remainingAiRequests}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Unmetered & Unlimited Resources Strip (Customers, Suppliers, Storage) */}
      <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5">
        <div className="text-xs font-extrabold text-slate-900 dark:text-white mb-2.5 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          Always Unlimited &amp; Unmetered in Every Plan
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Customers Directory</div>
              <div className="text-[10px] text-slate-500">Active Records: {customers.length}</div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold border border-emerald-200 dark:border-emerald-800">
              <InfinityIcon className="w-3 h-3" /> Unlimited
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Suppliers &amp; Vendors</div>
              <div className="text-[10px] text-slate-500">Active Records: {suppliers.length}</div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold border border-emerald-200 dark:border-emerald-800">
              <InfinityIcon className="w-3 h-3" /> Unlimited
            </span>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
                <HardDrive className="w-3 h-3 text-[#0984E3]" /> Cloud Data Storage
              </div>
              <div className="text-[10px] text-slate-500">No fixed customer-facing limit</div>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-[#0984E3] text-[10px] font-extrabold border border-blue-200 dark:border-blue-800">
              <CheckCircle2 className="w-3 h-3" /> Protected
            </span>
          </div>
        </div>
      </div>

      {/* Need More Capacity Quick Action Bar */}
      <div className="bg-slate-50 dark:bg-slate-900/60 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div className="text-slate-600 dark:text-slate-300">
          Need extra Products (+2,000 @ ₹50/mo), AI Requests (+200 @ ₹50/mo), or Staff Seats (+1 @ ₹79/mo)? Yearly 10+2 Offer available!
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveView('staff')}
            className="text-[#0984E3] font-bold hover:underline inline-flex items-center gap-1"
          >
            Manage Staff <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <span className="text-slate-300">|</span>
          <button
            onClick={() => setActiveView('payment_history')}
            className="text-[#0984E3] font-bold hover:underline inline-flex items-center gap-1"
          >
            Payment History <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default UsageLimitsView;
