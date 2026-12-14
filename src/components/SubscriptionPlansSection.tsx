import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  X as XIcon,
  Sparkles,
  Crown,
  ShoppingCart,
  ArrowRight,
  Users,
  Package,
  Plus,
  Minus,
  Activity,
  History,
  Gift,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  MessageSquare,
  Layers,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate } from '../utils/formatters';
import { launchCashfreePayment } from '../services/cashfreeService';

interface Props {
  showUsageDashboard?: boolean;
  showAddOnsStore?: boolean;
  showComparisonMatrix?: boolean;
  showPaymentHistory?: boolean;
  compactHeader?: boolean;
}

const PLAN_COMPARISON_ROWS = [
  { feature: 'Monthly Price (Excl. 18% GST)', starter: '₹120 / month', pro: '₹299 / month', business: '₹499 / month', category: 'Pricing' },
  { feature: 'Company Included', starter: '1 Company', pro: '1 Company', business: '1 Company', category: 'Company' },
  { feature: 'Owner & Included Staff', starter: '1 Owner + 0 Staff', pro: '1 Owner + 2 Staff', business: '1 Owner + 9 Staff', category: 'Users & RBAC' },
  { feature: 'Products Limit', starter: '600 Products', pro: '1,500 Products', business: '4,000 Products', category: 'Capacity' },
  { feature: 'Sales Invoices / Month', starter: '200 / month', pro: '300 / month', business: '2,500 / month', category: 'Billing Quota' },
  { feature: 'Extra 100 Invoices Add-on', starter: '₹50 / 100 Invoices', pro: '₹50 / 100 Invoices', business: '₹50 / 100 Invoices', category: 'Add-on' },
  { feature: 'Purchase Entries / Month', starter: '200 / month', pro: '300 / month', business: '2,500 / month', category: 'Purchases' },
  { feature: 'Customers & Suppliers', starter: 'Unlimited', pro: 'Unlimited', business: 'Unlimited', category: 'Parties' },
  { feature: 'Primary Main Branch', starter: '1 Included Free', pro: '1 Included Free', business: '1 Included Free', category: 'Branches' },
  { feature: 'Free Additional Branches', starter: '0 Free (₹159/mo)', pro: '3 Free Branches', business: '5 Free Branches', category: 'Branches' },
  { feature: 'Inter-Branch Stock Transfers', starter: 'Add-on Branch', pro: 'Yes (Included)', business: 'Yes (Included)', category: 'Inventory' },
  { feature: 'GST Billing, POS & Thermal Print', starter: 'Yes', pro: 'Yes', business: 'Yes', category: 'Core Billing' },
  { feature: 'Barcode Scanner, Generator & PDF Labels', starter: 'Yes', pro: 'Yes', business: 'Yes', category: 'Barcode' },
  { feature: 'Khata / Udhaar Ledger', starter: 'Yes', pro: 'Yes', business: 'Yes', category: 'Parties' },
  { feature: 'Accounting & Financial Reports', starter: 'Basic', pro: 'Advanced', business: 'Advanced + Consolidated', category: 'Accounting' },
  { feature: 'Party-wise P&L & Tally Export', starter: 'No', pro: 'Yes', business: 'Yes', category: 'Accounting' },
  { feature: 'Bulk Product Updates & Extended Restore', starter: 'No', pro: 'Yes', business: 'Yes', category: 'Inventory' },
  { feature: 'AI Assistant', starter: 'Add-on', pro: '100 req / month', business: 'Fair-use Unlimited*', category: 'AI & Automation' },
  { feature: 'Automatic WhatsApp Messaging', starter: 'No (Manual Free)', pro: '10 msgs / day', business: 'Fair-use Unlimited*', category: 'AI & Automation' },
  { feature: 'Combined Orders / Delivery Challans', starter: 'No', pro: 'No', business: 'Yes', category: 'Enterprise' },
  { feature: 'Multi-device Cloud Sync', starter: 'Yes', pro: 'Yes', business: 'Yes', category: 'Platform' },
];

export const SubscriptionPlansSection: React.FC<Props> = ({
  showAddOnsStore = true,
  showComparisonMatrix = true,
}) => {
  const {
    business,
    staff,
    addToCart,
    isInCart,
    setActiveView,
    refreshSubscriptionSummary,
    updateActiveAddOnQuantity,
    cancelActiveAddOn,
    subscriptionLifecycle,
  } = useShop();

  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [activeSubSection, setActiveSubSection] = useState<
    'all' | 'plans' | 'compare' | 'my_subscription' | 'addons'
  >('all');
  const [prodUnits, setProdUnits] = useState<number>(1);
  const [invoiceAddonPacks, setInvoiceAddonPacks] = useState<number>(1);
  const [aiUnits, setAiUnits] = useState<number>(1);
  const [staffUnits, setStaffUnits] = useState<number>(1);
  const [whatsappUnits, setWhatsappUnits] = useState<number>(1);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Sync summary on mount
  useEffect(() => {
    refreshSubscriptionSummary();
  }, [business.id]);

  // Confirmed Company Subscription Plans (Exclusive of 18% GST) — Single Company + Multi-Branch
  const plans = useMemo(
    () => [
      {
        id: 'starter',
        name: 'Starter',
        tagline: 'Essential GST billing, POS & digital khata for 1 Company (Main Store).',
        badge: 'STARTER PLAN',
        monthlyPrice: 120,
        yearlyPrice: 1200, // ₹120 × 10 = ₹1,200 (12 months validity)
        yearlyOriginal: 1440,
        yearlySave: 240,
        limits: [
          { label: 'Company', value: '1 Company' },
          { label: 'Owner Account', value: '1 Owner (0 Staff)' },
          { label: 'Products Limit', value: '600 Products' },
          { label: 'Sales Invoices / Month', value: '200 Invoices / mo' },
          { label: 'Purchase Entries / Month', value: '200 Purchases / mo' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Branches Included', value: '1 Main Branch (0 Extra Free)' },
          { label: '+100 Invoices Add-on', value: '₹50 / 100 Invoices' },
          { label: 'GST Billing & Barcode POS', value: 'Included' },
          { label: 'AI Assistant', value: 'Add-on Available' },
          { label: 'WhatsApp Automation', value: 'No (Manual Free)' },
        ],
        isRecommended: false,
        isPremium: false,
      },
      {
        id: 'pro',
        name: 'Professional',
        tagline: 'Growing retail & wholesale business with 1 Company & 3 Free Extra Branches.',
        badge: 'MOST POPULAR',
        monthlyPrice: 299,
        yearlyPrice: 2990, // ₹299 × 10 = ₹2,990 (12 months validity)
        yearlyOriginal: 3588,
        yearlySave: 598,
        limits: [
          { label: 'Company', value: '1 Company' },
          { label: 'Owner & Staff', value: '1 Owner + 2 Staff' },
          { label: 'Products Limit', value: '1,500 Products' },
          { label: 'Sales Invoices / Month', value: '300 Invoices / mo' },
          { label: 'Purchase Entries / Month', value: '300 Purchases / mo' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Branches Included', value: '1 Main + 3 Free Branches' },
          { label: '+100 Invoices Add-on', value: '₹50 / 100 Invoices' },
          { label: 'Party-wise P&L & Tally', value: 'Included + Bulk Edit' },
          { label: 'AI Assistant', value: '100 req / month' },
          { label: 'WhatsApp Automation', value: '10 Auto Msgs / day' },
        ],
        isRecommended: true,
        isPremium: false,
      },
      {
        id: 'business',
        name: 'Business',
        tagline: 'Multi-branch enterprise scale for 1 Company with 5 Free Extra Branches.',
        badge: 'PREMIUM PLAN',
        monthlyPrice: 499,
        yearlyPrice: 4990, // ₹499 × 10 = ₹4,990 (12 months validity)
        yearlyOriginal: 5988,
        yearlySave: 998,
        limits: [
          { label: 'Company', value: '1 Company' },
          { label: 'Owner & Staff', value: '1 Owner + 9 Staff' },
          { label: 'Products Limit', value: '4,000 Products' },
          { label: 'Sales Invoices / Month', value: '2,500 Invoices / mo' },
          { label: 'Purchase Entries / Month', value: '2,500 Purchases / mo' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Branches Included', value: '1 Main + 5 Free Branches' },
          { label: '+100 Invoices Add-on', value: '₹50 / 100 Invoices' },
          { label: 'Combined Orders/Challans', value: 'Included + Priority' },
          { label: 'AI Assistant', value: 'Fair-use Unlimited*' },
          { label: 'WhatsApp Automation', value: 'Fair-use Unlimited*' },
        ],
        isRecommended: false,
        isPremium: true,
      },
    ],
    []
  );

  const currentPlanId =
    business.plan === 'pro'
      ? 'pro'
      : business.plan === 'business'
      ? 'business'
      : 'starter';
  const currentPlanObj = plans.find((p) => p.id === currentPlanId) || plans[0];

  // Preview Start Date & Ending Date (30 days for Monthly, 365 days for Yearly)
  const previewStartDate = useMemo(() => new Date().toISOString(), []);
  const previewRenewalDate = useMemo(() => {
    const days = billingPeriod === 'yearly' ? 365 : 30;
    return new Date(Date.now() + days * 86400000).toISOString();
  }, [billingPeriod]);

  // Actual subscription Start Date & Ending / Expiry Date
  const effectiveExpiryIso = useMemo(() => {
    if (business.isFreeTrial && business.trialEndDate) return business.trialEndDate;
    if (business.subscriptionRenewsAt) return business.subscriptionRenewsAt;
    return new Date(Date.now() + 30 * 86400000).toISOString();
  }, [business.isFreeTrial, business.trialEndDate, business.subscriptionRenewsAt]);

  const effectiveStartIso = useMemo(() => {
    if (business.subscriptionStartedAt) return business.subscriptionStartedAt;
    if (business.trialStartDate) return business.trialStartDate;
    const cycleDays = business.billingCycle === 'yearly' ? 365 : 30;
    const endMs = new Date(effectiveExpiryIso).getTime();
    return new Date(endMs - cycleDays * 86400000).toISOString();
  }, [business.subscriptionStartedAt, business.trialStartDate, business.billingCycle, effectiveExpiryIso]);

  // Countdown days remaining
  const daysUntilRenewal = useMemo(() => {
    if (business.isFreeTrial && typeof business.trialDaysRemaining === 'number') {
      return Math.max(0, business.trialDaysRemaining);
    }
    const diffMs = new Date(effectiveExpiryIso).getTime() - Date.now();
    return Math.max(0, Math.ceil(diffMs / 86400000));
  }, [business.isFreeTrial, business.trialDaysRemaining, effectiveExpiryIso]);

  // Active add-ons list
  const activeAddOns = useMemo(
    () => (business.activeAddOns || []).filter((a) => a.status === 'active'),
    [business.activeAddOns]
  );

  // Staff breakdown
  const nonOwnerStaffCount = staff.filter((s) => !(s.isOwner || s.role === 'owner')).length;
  const includedStaffInPlan =
    currentPlanId === 'business' ? 9 : currentPlanId === 'pro' ? 2 : 0;
  const extraPaidStaffSeats =
    business.additionalPaidStaffCount || business.additionalStaffSeats || 0;

  const handleSelectPlan = async (plan: (typeof plans)[0], goToCheckout: boolean) => {
    const isYearly = billingPeriod === 'yearly';
    const price = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
    const originalPrice = isYearly ? plan.yearlyOriginal : plan.monthlyPrice;
    const discountAmount = isYearly ? plan.yearlySave : 0;

    await addToCart({
      itemId: plan.id,
      itemType: 'subscription_plan',
      name: `${plan.name} Plan`,
      description: isYearly
        ? `${plan.tagline} (Yearly 10+2 Offer: Start Date ${formatDate(previewStartDate)} → Ending Date ${formatDate(previewRenewalDate)})`
        : `${plan.tagline} (Monthly Plan: Start Date ${formatDate(previewStartDate)} → Ending Date ${formatDate(previewRenewalDate)})`,
      billingPeriod,
      quantity: 1,
      unitPrice: price,
      price,
      originalPrice,
      discountAmount,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isYearly
        ? `₹${price}/year for 12 months. Starts ${formatDate(previewStartDate)} • Ends ${formatDate(
            previewRenewalDate
          )}.`
        : `₹${price}/month for 30 days. Starts ${formatDate(previewStartDate)} • Ends ${formatDate(
            previewRenewalDate
          )}.`,
      nextRenewalDate: previewRenewalDate,
    });

    if (goToCheckout) {
      setActiveView('cart');
    }
  };

  const handleAddAddonToCart = async (
    addonType: 'products_addon' | 'ai_addon' | 'staff_addon' | 'whatsapp_addon',
    qty: number,
    goToCheckout: boolean
  ) => {
    const safeQty = Math.max(1, Math.min(100, Math.floor(Number(qty) || 1)));
    const isProductsAddon = addonType === 'products_addon';
    const isYearly = !isProductsAddon && billingPeriod === 'yearly';

    const configMap = {
      products_addon: {
        itemId: 'additional_products_addon',
        name: 'Additional Products Add-on',
        monthlyUnit: 50,
        perUnit: 2000,
        unitLabel: 'additional products',
      },
      ai_addon: {
        itemId: 'ai_assistant_addon',
        name: 'AI Assistant Add-on',
        monthlyUnit: 50,
        perUnit: 200,
        unitLabel: 'additional AI requests/month',
      },
      staff_addon: {
        itemId: 'additional_staff_addon',
        name: 'Additional Staff Add-on',
        monthlyUnit: 79,
        perUnit: 1,
        unitLabel: 'additional staff',
      },
      whatsapp_addon: {
        itemId: 'whatsapp_messaging_addon',
        name: 'Automatic WhatsApp Messaging Add-on',
        monthlyUnit: 99,
        perUnit: 300,
        unitLabel: 'automatic WhatsApp messages/month',
      },
    }[addonType];

    const unitPrice = isYearly ? configMap.monthlyUnit * 10 : configMap.monthlyUnit;
    const totalPrice = safeQty * unitPrice;
    const originalPrice = isYearly ? safeQty * configMap.monthlyUnit * 12 : totalPrice;
    const discountAmount = Math.max(0, originalPrice - totalPrice);
    const totalEnt = safeQty * configMap.perUnit;

    await addToCart({
      itemId: configMap.itemId,
      itemType: addonType,
      name: configMap.name,
      description: isProductsAddon
        ? `${safeQty} ${safeQty === 1 ? 'pack' : 'packs'} (+${totalEnt.toLocaleString(
            'en-IN'
          )} ${configMap.unitLabel} @ ₹50 on 2,000 products)`
        : `${safeQty} ${safeQty === 1 ? 'unit' : 'units'} (+${totalEnt.toLocaleString(
            'en-IN'
          )} ${configMap.unitLabel})`,
      billingPeriod: isProductsAddon ? 'monthly' : billingPeriod,
      quantity: safeQty,
      unitPrice,
      price: totalPrice,
      originalPrice,
      discountAmount,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isProductsAddon
        ? `₹${totalPrice} on ${totalEnt.toLocaleString('en-IN')} additional products.`
        : isYearly
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year (Starts ${formatDate(previewStartDate)} • Ends ${formatDate(
            previewRenewalDate
          )}).`
        : `Recurring ₹${totalPrice}/month (Starts ${formatDate(previewStartDate)} • Ends ${formatDate(
            previewRenewalDate
          )}).`,
      nextRenewalDate: previewRenewalDate,
      metadata: {
        entitlementPerUnit: configMap.perUnit,
        totalEntitlement: totalEnt,
        entitlementUnitLabel: configMap.unitLabel,
      },
    });

    if (goToCheckout) {
      setActiveView('cart');
    }
  };

  const renderComparisonCell = (val: string, highlightColor?: 'blue' | 'gold') => {
    if (val === 'Yes') {
      return (
        <span className="inline-flex items-center gap-1 font-extrabold text-emerald-600 dark:text-emerald-400">
          <Check className="w-4 h-4 stroke-[2.5]" />
          <span>Yes</span>
        </span>
      );
    }
    if (val === 'No') {
      return (
        <span className="inline-flex items-center gap-1 font-semibold text-slate-400 dark:text-slate-500">
          <XIcon className="w-3.5 h-3.5" />
          <span>No</span>
        </span>
      );
    }
    return (
      <span
        className={`font-extrabold ${
          highlightColor === 'blue'
            ? 'text-[#0984E3] dark:text-[#00CEC9]'
            : highlightColor === 'gold'
            ? 'text-[#9A7B1C] dark:text-[#D4AF37]'
            : 'text-slate-800 dark:text-slate-200'
        }`}
      >
        {val}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* 1. COMPACT TOP HEADER & SUBSCRIPTION HUB NAVIGATION (Section 12) */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 shadow-2xs space-y-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Subscription Plans &amp; Entitlements
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-wider bg-[#0984E3]/10 text-[#0984E3]">
              Instant Activation
            </span>
            {(business.trialStatus === 'active' || business.isFreeTrial) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <Gift className="w-3 h-3 text-emerald-600" />
                Free Trial: {daysUntilRenewal}d left ({formatDate(effectiveStartIso)} → {formatDate(effectiveExpiryIso)})
              </span>
            )}
            {business.trialStatus === 'expired' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <AlertCircle className="w-3 h-3 text-amber-600" />
                Free Trial Ended
              </span>
            )}
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSelectPlan(currentPlanObj, true)}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-[#0984E3]/10 hover:bg-[#0984E3]/15 text-[#0984E3] border border-[#0984E3]/25 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Renew {currentPlanObj.name}
            </button>
            <button
              type="button"
              onClick={() => setActiveView('cart')}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold bg-[#0984E3] hover:bg-blue-600 text-white transition inline-flex items-center gap-1 cursor-pointer"
            >
              <ShoppingCart className="w-3 h-3" />
              View Cart
            </button>
          </div>
        </div>

        {/* 7-Item Sub-Navigation Strip (Section 12 Requirement) */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 pt-1 border-t border-slate-100 dark:border-slate-800 no-scrollbar">
          {[
            { id: 'all', label: 'All Sections' },
            { id: 'plans', label: '1. Available Plans' },
            { id: 'compare', label: '2. Compare Plans (21 Features)' },
            { id: 'my_subscription', label: '3. My Subscription' },
            { id: 'usage_limits', label: '4. My Usage & Limits', isExternal: true, view: 'usage_limits' },
            { id: 'addons', label: '5. Add-ons Store' },
            { id: 'payment_history', label: '6. Payment History', isExternal: true, view: 'payment_history' },
            { id: 'orders', label: '7. Orders & Deals', isExternal: true, view: 'orders' },
          ].map((tab) => {
            const isActive = activeSubSection === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.isExternal && tab.view) {
                    setActiveView(tab.view as any);
                  } else {
                    setActiveSubSection(tab.id as any);
                  }
                }}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold whitespace-nowrap transition cursor-pointer ${
                  isActive
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'bg-slate-50 dark:bg-slate-800/70 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* My Subscription Telemetry Strip & Interactive Timeline Visualizer (Start Date -> Ending Date + Remaining Cycle Days) */}
        {(activeSubSection === 'all' || activeSubSection === 'my_subscription') && (() => {
          const totalCycleDays = business.billingCycle === 'yearly' ? 365 : 30;
          const startMs = new Date(effectiveStartIso).getTime();
          const endMs = new Date(effectiveExpiryIso).getTime();
          const totalDurationMs = Math.max(86400000, endMs - startMs);
          const elapsedMs = Math.max(0, Math.min(totalDurationMs, Date.now() - startMs));
          const progressPct = Math.min(100, Math.max(4, Math.round((elapsedMs / totalDurationMs) * 100)));
          const elapsedDays = Math.max(0, totalCycleDays - daysUntilRenewal);

          return (
            <div className="space-y-2.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Current Plan
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {currentPlanObj.name}
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Status
                  </div>
                  <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 uppercase flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    {business.isFreeTrial ? 'Free Trial' : business.subscriptionStatus || 'Active'}
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Billing Cycle
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white uppercase">
                    {business.billingCycle === 'yearly' ? 'Yearly (365 Days)' : 'Monthly (30 Days)'}
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                    Start Date
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 dark:text-white font-mono">
                    {formatDate(effectiveStartIso)}
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/50 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-[#0984E3]">
                    Ending Date
                  </div>
                  <div className="text-xs font-extrabold text-[#0984E3] font-mono">
                    {formatDate(effectiveExpiryIso)}
                  </div>
                </div>

                <div className="px-2.5 py-1.5 rounded-lg bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 col-span-2 sm:col-span-1 flex items-center justify-between sm:block">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Remaining Cycle Days
                  </div>
                  <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 font-mono">
                    {daysUntilRenewal} Days Left ({activeAddOns.length} Add-on{activeAddOns.length === 1 ? '' : 's'})
                  </div>
                </div>
              </div>

              {/* SUBSCRIPTION TIMELINE VISUALIZER */}
              <div className="rounded-xl bg-gradient-to-r from-[#F4FAFF] via-white to-[#F0FDFA] dark:from-slate-800/90 dark:via-slate-900 dark:to-slate-800/90 border border-[#0984E3]/25 p-3 shadow-2xs">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#0984E3] text-white text-[10px] font-black uppercase tracking-wider">
                      Subscription Timeline Visualizer
                    </span>
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      {currentPlanObj.name} ({business.billingCycle === 'yearly' ? 'Annual 365-Day Cycle' : 'Monthly 30-Day Cycle'})
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] font-bold">
                    <span className="text-slate-500">
                      Elapsed: <strong className="font-mono text-slate-800 dark:text-slate-200">{elapsedDays}d</strong>
                    </span>
                    <span className="text-slate-300">•</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-300 font-mono font-black">
                      {daysUntilRenewal} Cycle Days Remaining
                    </span>
                  </div>
                </div>

                {/* Progress Track */}
                <div className="relative w-full h-3 rounded-full bg-slate-200/80 dark:bg-slate-700 overflow-hidden my-1.5">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9] transition-all duration-500"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>

                {/* Start -> Current -> End Milestones */}
                <div className="flex items-center justify-between text-[11px] pt-1">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0984E3] inline-block" />
                    <div>
                      <span className="text-slate-400 font-bold uppercase text-[9.5px] block">Cycle Start Date</span>
                      <span className="font-mono font-black text-slate-900 dark:text-white">{formatDate(effectiveStartIso)}</span>
                    </div>
                  </div>

                  <div className="text-center hidden sm:block">
                    <span className="text-[10px] font-extrabold text-[#0984E3] bg-[#0984E3]/10 px-2.5 py-0.5 rounded-full">
                      {progressPct}% of Billing Cycle Completed • {daysUntilRenewal} Days Remaining
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-right">
                    <div>
                      <span className="text-[#0984E3] font-bold uppercase text-[9.5px] block">Cycle Ending Date</span>
                      <span className="font-mono font-black text-[#0984E3]">{formatDate(effectiveExpiryIso)}</span>
                    </div>
                    <span className="w-2.5 h-2.5 rounded-full bg-[#00CEC9] inline-block" />
                  </div>
                </div>
              </div>

              {/* SUBSCRIPTION EXPIRY (1-WEEK / 7-DAY GRACE PERIOD) & ACCOUNT DELETION (30-DAY NO-LOGIN) POLICY STRIP */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex flex-col items-center justify-center shrink-0 mt-0.5 text-[10px] font-black leading-none">
                    <span>1W</span>
                    <span className="text-[8px] opacity-90">7D</span>
                  </div>
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[9px] font-black uppercase">
                          Subscription Expiry Rule
                        </span>
                        <span className="text-[11px] font-black text-slate-900 dark:text-white">
                          1 Week (7 Days) Grace Period After Plan Expiry
                        </span>
                      </div>
                      {subscriptionLifecycle.isPaidPlan ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9.5px] font-black">
                          Paid Plan Active • Expiry Banner Hidden
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 text-[9.5px] font-black">
                          {subscriptionLifecycle.readOnlyDaysRemaining} Days Left (of 7 Days)
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      After a subscription plan expires, you get <strong>1 Week (7 Days) of Grace / Read-Only Access</strong> (Until{' '}
                      <strong className="font-mono">
                        {formatDate(new Date(endMs + 7 * 86400000).toISOString())}
                      </strong>
                      ) with a live <strong>Days Left</strong> countdown. If your subscription is paid and active, the expiry banner is automatically hidden.
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <button
                        type="button"
                        onClick={() => subscriptionLifecycle.simulatePostExpiryGrace(null)}
                        className={`px-2 py-1 rounded-md text-[10px] font-extrabold transition cursor-pointer ${
                          subscriptionLifecycle.simulatedGraceDays === null
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        ✓ Paid Plan Active (Banner Hidden)
                      </button>
                      <button
                        type="button"
                        onClick={() => subscriptionLifecycle.simulatePostExpiryGrace(7)}
                        className={`px-2 py-1 rounded-md text-[10px] font-extrabold transition cursor-pointer ${
                          subscriptionLifecycle.simulatedGraceDays === 7
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Preview 7 Days Left (1 Week)
                      </button>
                      <button
                        type="button"
                        onClick={() => subscriptionLifecycle.simulatePostExpiryGrace(3)}
                        className={`px-2 py-1 rounded-md text-[10px] font-extrabold transition cursor-pointer ${
                          subscriptionLifecycle.simulatedGraceDays === 3
                            ? 'bg-amber-600 text-white'
                            : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        Preview 3 Days Left
                      </button>
                      {!subscriptionLifecycle.isPaidPlan && (
                        <button
                          type="button"
                          onClick={() =>
                            subscriptionLifecycle.isBannerDismissed
                              ? subscriptionLifecycle.restoreExpiryBanner()
                              : subscriptionLifecycle.dismissExpiryBanner()
                          }
                          className="px-2 py-1 rounded-md text-[10px] font-extrabold bg-slate-800 text-white hover:bg-slate-700 transition cursor-pointer"
                        >
                          {subscriptionLifecycle.isBannerDismissed ? 'Show Top Banner' : 'Hide Top Banner'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-800/60 flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0 mt-0.5 text-xs font-black">
                    30D
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9px] font-black uppercase">
                        Account Delete Rule
                      </span>
                      <span className="text-[11px] font-black text-slate-900 dark:text-white">
                        30 Days No-Login Permanent Deletion
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      When you request <strong>Delete Account</strong> in Settings, your account is retained for <strong>30 days</strong>. If you <strong>do not log in within 30 days</strong>, your account and all store data are permanently deleted.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
      </div>

      {/* 2. COMPACT MONTHLY / YEARLY TOGGLE BAR WITH START DATE -> ENDING DATE */}
      {(activeSubSection === 'all' || activeSubSection === 'plans' || activeSubSection === 'addons') && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setBillingPeriod('monthly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black tracking-wide transition cursor-pointer ${
                  billingPeriod === 'monthly'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                MONTHLY
              </button>
              <button
                type="button"
                onClick={() => setBillingPeriod('yearly')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-black tracking-wide transition flex items-center gap-1.5 cursor-pointer ${
                  billingPeriod === 'yearly'
                    ? 'bg-[#0984E3] text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                }`}
              >
                <span>YEARLY</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[9px] font-black uppercase ${
                    billingPeriod === 'yearly'
                      ? 'bg-white text-[#0984E3]'
                      : 'bg-[#0984E3]/15 text-[#0984E3]'
                  }`}
                >
                  2 MONTHS FREE
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <span className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-semibold">
                Starts From: <strong className="font-mono text-slate-900 dark:text-white">{formatDate(previewStartDate)}</strong>
              </span>
              <span>→</span>
              <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 font-semibold text-[#0984E3]">
                Ending Date: <strong className="font-mono">{formatDate(previewRenewalDate)}</strong> ({billingPeriod === 'yearly' ? '12 Months' : '30 Days'})
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setBillingPeriod(billingPeriod === 'yearly' ? 'monthly' : 'yearly')}
            className="cursor-pointer rounded-lg px-3 py-1.5 border border-[#0984E3]/25 bg-[#F4FAFF] dark:bg-slate-800 text-[#0984E3] text-[11px] font-black tracking-wide flex items-center gap-1.5 hover:border-[#0984E3]/50 transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#00CEC9] shrink-0" />
            <span>PAY FOR 10 MONTHS, GET 2 MONTHS FREE!</span>
          </button>
        </div>
      )}

      {/* 3. THREE ALIGNED SUBSCRIPTION PLAN CARDS */}
      {(activeSubSection === 'all' || activeSubSection === 'plans' || activeSubSection === 'my_subscription') && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch pt-1">
          {plans.map((plan) => {
            const isCurrent = currentPlanId === plan.id && !business.isFreeTrial;
            const isYearly = billingPeriod === 'yearly';
            const displayPrice = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
            const effectiveMonthly = isYearly
              ? Math.round(plan.yearlyPrice / 12)
              : plan.monthlyPrice;
            const inCart = isInCart(plan.id, billingPeriod);

            const cardWrapperClasses = plan.isRecommended
              ? 'bg-white dark:bg-slate-900 border-2 border-[#0984E3] shadow-[0_14px_34px_-10px_rgba(9,132,227,0.24)] ring-1 ring-[#0984E3]/20 lg:-translate-y-1.5'
              : plan.isPremium
              ? 'bg-white dark:bg-slate-900 border-2 border-[#D4AF37] shadow-[0_14px_34px_-10px_rgba(212,175,55,0.25)] ring-1 ring-[#D4AF37]/25'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs';

            return (
              <div
                key={plan.id}
                className={`rounded-2xl transition-all duration-200 flex flex-col justify-between p-4 sm:p-5 relative ${cardWrapperClasses}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black tracking-tight text-slate-900 dark:text-white">
                        {plan.name}
                      </h2>
                      {isCurrent && (
                        <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                          Current
                        </span>
                      )}
                    </div>

                    {plan.isRecommended && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#0984E3] text-white shadow-2xs shrink-0">
                        MOST POPULAR
                      </span>
                    )}
                    {plan.isPremium && (
                      <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#FAF3DD] dark:bg-amber-950/50 text-[#9A7B1C] dark:text-[#D4AF37] border border-[#D4AF37] flex items-center gap-1 shrink-0">
                        <Crown className="w-3 h-3 text-[#D4AF37]" />
                        PREMIUM PLAN
                      </span>
                    )}
                  </div>

                  {/* Price Box with Explicit Start Date & Ending Date */}
                  <div
                    className={`p-3.5 rounded-xl border mb-3.5 ${
                      plan.isRecommended
                        ? 'bg-[#F4FAFF] dark:bg-slate-800/70 border-[#0984E3]/25'
                        : plan.isPremium
                        ? 'bg-[#FFFCF5] dark:bg-slate-800/70 border-[#D4AF37]/40'
                        : 'bg-slate-50/80 dark:bg-slate-800/50 border-slate-200/70 dark:border-slate-700/60'
                    }`}
                  >
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-2xl sm:text-3xl font-black font-mono tracking-tight ${
                          plan.isRecommended
                            ? 'text-[#0984E3]'
                            : plan.isPremium
                            ? 'text-[#9A7B1C] dark:text-[#D4AF37]'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        ₹{displayPrice.toLocaleString('en-IN')}
                      </span>
                      <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                        /{isYearly ? 'year (12 months)' : 'month (30 days)'}
                      </span>
                    </div>

                    {isYearly ? (
                      <div className="mt-1.5 space-y-0.5 text-[11px]">
                        <div className="flex flex-wrap items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                          <span className="line-through text-slate-400 font-normal">
                            ₹{plan.yearlyOriginal.toLocaleString('en-IN')}/yr
                          </span>
                          <span>• Save ₹{plan.yearlySave} (2 Months FREE!)</span>
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          Effective ~₹{effectiveMonthly}/mo
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                        <span>
                          Yearly: <strong>₹{plan.yearlyPrice.toLocaleString('en-IN')}/yr</strong>
                        </span>
                        <span
                          className={`font-bold ${
                            plan.isPremium
                              ? 'text-[#9A7B1C] dark:text-[#D4AF37]'
                              : 'text-[#0984E3]'
                          }`}
                        >
                          10M Pay + 2M FREE
                        </span>
                      </div>
                    )}

                    {/* Start Date -> Ending Date Validity Box */}
                    <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-slate-700/60 grid grid-cols-2 gap-2 text-[10.5px]">
                      <div>
                        <span className="text-slate-400 block font-bold uppercase text-[9px]">
                          Starts On (चालू होगा)
                        </span>
                        <span className="font-mono font-extrabold text-slate-800 dark:text-slate-200">
                          {formatDate(isCurrent ? effectiveStartIso : previewStartDate)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[#0984E3] block font-bold uppercase text-[9px]">
                          Ending Date (एंडिंग डेट)
                        </span>
                        <span className="font-mono font-extrabold text-[#0984E3]">
                          {formatDate(isCurrent ? effectiveExpiryIso : previewRenewalDate)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Plan Features / Limits List */}
                  <div className="space-y-1.5 mb-4">
                    {plan.limits.map((lim, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs py-1 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                      >
                        <span className="text-slate-600 dark:text-slate-400 flex items-center gap-2">
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                              plan.isRecommended
                                ? 'bg-[#0984E3]/15 text-[#0984E3]'
                                : plan.isPremium
                                ? 'bg-[#D4AF37]/20 text-[#9A7B1C] dark:text-[#D4AF37]'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                            }`}
                          >
                            <Check className="w-2.5 h-2.5" />
                          </span>
                          {lim.label}
                        </span>
                        <span
                          className={`font-bold text-right ${
                            plan.isRecommended &&
                            (lim.label === 'Included Staff' ||
                              lim.label === 'Products Limit' ||
                              lim.label === 'Companies / Stores' ||
                              lim.label === 'AI Assistant' ||
                              lim.label === 'WhatsApp Automation')
                              ? 'text-[#0984E3]'
                              : plan.isPremium &&
                                (lim.label === 'Included Staff' ||
                                  lim.label === 'Products Limit' ||
                                  lim.label === 'Companies / Stores' ||
                                  lim.label === 'AI Assistant' ||
                                  lim.label === 'WhatsApp Automation' ||
                                  lim.label === 'Combined Orders/Challans')
                              ? 'text-[#9A7B1C] dark:text-[#D4AF37]'
                              : 'text-slate-900 dark:text-white'
                          }`}
                        >
                          {lim.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(plan, false)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      inCart
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 text-emerald-700 dark:text-emerald-300'
                        : plan.isPremium
                        ? 'border-[#D4AF37]/60 text-[#9A7B1C] dark:text-[#D4AF37] hover:bg-[#FFFCF5] dark:hover:bg-slate-800'
                        : plan.isRecommended
                        ? 'border-[#0984E3]/40 text-[#0984E3] hover:bg-[#F4FAFF] dark:hover:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    {inCart ? 'In Cart' : 'Add to Cart'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectPlan(plan, true)}
                    className={`py-2 px-3 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 cursor-pointer ${
                      plan.isRecommended
                        ? 'bg-[#0984E3] hover:bg-blue-600 text-white shadow-sm shadow-[#0984E3]/25'
                        : plan.isPremium
                        ? 'bg-[#D4AF37] hover:bg-[#C5A028] text-slate-950 shadow-sm shadow-[#D4AF37]/25'
                        : 'bg-slate-800 hover:bg-slate-900 text-white dark:bg-slate-700 dark:hover:bg-slate-600'
                    }`}
                  >
                    <span>
                      {isCurrent
                        ? `Renew ${isYearly ? 'Yearly' : 'Now'}`
                        : `Buy ${isYearly ? 'Yearly' : 'Now'}`}
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 4. COMPLETE 21-ROW PLAN COMPARISON TABLE (Section 2 Requirement) */}
      {showComparisonMatrix && (activeSubSection === 'all' || activeSubSection === 'compare') && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                Complete Feature Matrix
              </span>
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white">
                Compare VYAPARRISE Subscription Plans
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Side-by-side comparison of included features, quotas, WhatsApp automation, and enterprise capabilities.
              </p>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-bold text-slate-500">
              <ShieldCheck className="w-4 h-4 text-[#0984E3]" />
              <span>Backend-Enforced Plan Entitlements</span>
            </div>
          </div>

          {/* Desktop 21-Row Comparison Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b-2 border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50">
                  <th className="py-3.5 px-4 font-black text-slate-900 dark:text-white w-[34%]">
                    Features (21 Capabilities)
                  </th>
                  <th className="py-3.5 px-4 text-center font-black text-slate-800 dark:text-slate-200 w-[22%]">
                    <div>Starter</div>
                    <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                      ₹120/mo • ₹1,200/yr
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-center font-black text-[#0984E3] bg-[#0984E3]/5 dark:bg-[#0984E3]/10 w-[22%] rounded-t-xl">
                    <div>Professional</div>
                    <div className="text-[11px] font-mono text-[#0984E3] mt-0.5">
                      ₹299/mo • ₹2,990/yr
                    </div>
                  </th>
                  <th className="py-3.5 px-4 text-center font-black text-[#9A7B1C] dark:text-[#D4AF37] bg-[#FAF3DD]/35 dark:bg-amber-950/20 w-[22%] rounded-t-xl">
                    <div>Business</div>
                    <div className="text-[11px] font-mono text-[#9A7B1C] dark:text-[#D4AF37] mt-0.5">
                      ₹499/mo • ₹4,990/yr
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {PLAN_COMPARISON_ROWS.map((row, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition"
                  >
                    <td className="py-2.5 px-4 font-bold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                      <span>{row.feature}</span>
                      <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-400">
                        {row.category}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      {renderComparisonCell(row.starter)}
                    </td>
                    <td className="py-2.5 px-4 text-center bg-[#0984E3]/[0.03] dark:bg-[#0984E3]/[0.07]">
                      {renderComparisonCell(row.pro, 'blue')}
                    </td>
                    <td className="py-2.5 px-4 text-center bg-[#FAF3DD]/20 dark:bg-amber-950/10">
                      {renderComparisonCell(row.business, 'gold')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Compact Comparison Cards */}
          <div className="md:hidden grid grid-cols-1 gap-2.5">
            {PLAN_COMPARISON_ROWS.map((row, idx) => (
              <div
                key={idx}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                    {row.feature}
                  </span>
                  <span className="text-[9.5px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-500">
                    {row.category}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-[11px] pt-1 border-t border-slate-200/60 dark:border-slate-800">
                  <div className="p-1.5 rounded-lg bg-white dark:bg-slate-800">
                    <div className="text-[9px] uppercase font-bold text-slate-400 mb-0.5">
                      Starter
                    </div>
                    {renderComparisonCell(row.starter)}
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#0984E3]/10 border border-[#0984E3]/25">
                    <div className="text-[9px] uppercase font-bold text-[#0984E3] mb-0.5">
                      Pro
                    </div>
                    {renderComparisonCell(row.pro, 'blue')}
                  </div>
                  <div className="p-1.5 rounded-lg bg-[#FAF3DD]/60 dark:bg-amber-950/30 border border-[#D4AF37]/40">
                    <div className="text-[9px] uppercase font-bold text-[#9A7B1C] dark:text-[#D4AF37] mb-0.5">
                      Business
                    </div>
                    {renderComparisonCell(row.business, 'gold')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. APPROVED ADD-ONS: +100 INVOICES (₹50), ADDITIONAL BRANCH (₹159/MO) & CAPACITY ADD-ONS */}
      {showAddOnsStore && (activeSubSection === 'all' || activeSubSection === 'addons' || activeSubSection === 'my_subscription') && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                Approved Add-ons — +100 Invoices (₹50), Additional Branch (₹159/mo) &amp; Capacity Packs
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Expand monthly invoice quota (+100 invoices @ ₹50), add new branches beyond your free plan branch slots, or stack extra capacity.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveView('branches' as any)}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-700 text-xs font-bold hover:bg-emerald-500/20 cursor-pointer"
              >
                Branch Management →
              </button>
            </div>
          </div>

          {/* Highlighted Row: +100 Invoices (₹50) & Additional Branch (₹159/mo) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* +100 Invoices for ₹50 Add-on */}
            <div className="rounded-2xl border-2 border-[#0984E3] bg-[#F4FAFF] dark:bg-slate-800/70 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-black uppercase">
                    INVOICE BOOSTER ADD-ON
                  </span>
                  <span className="text-xs font-bold text-[#0984E3]">+18% GST at Checkout</span>
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  +100 Sales Invoices Add-on
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-black text-[#0984E3] font-mono">₹50</span>
                  <span className="text-xs font-semibold text-slate-600">per 100 sales invoices</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Instantly adds <strong>+{invoiceAddonPacks * 100} monthly sales invoices</strong> to your company&apos;s shared invoice allowance across all branches.
                </p>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-bold text-slate-700">Packs (100 Inv / pack):</span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setInvoiceAddonPacks(q => Math.max(1, q - 1))}
                      className="w-6 h-6 rounded bg-white border border-slate-300 flex items-center justify-center font-bold"
                    >
                      -
                    </button>
                    <span className="text-xs font-black px-2">{invoiceAddonPacks}</span>
                    <button
                      type="button"
                      onClick={() => setInvoiceAddonPacks(q => Math.min(50, q + 1))}
                      className="w-6 h-6 rounded bg-white border border-slate-300 flex items-center justify-center font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const totalInclGst = Number((invoiceAddonPacks * 50 * 1.18).toFixed(2));
                  const cfResult = await launchCashfreePayment({
                    amount: totalInclGst,
                    customerId: business.id || 'biz_01',
                    customerName: business.ownerName || business.name || 'VYAPARRISE User',
                    customerPhone: business.phone || '9876543210',
                    customerEmail: business.email || 'owner@vyaparise.in',
                    orderNote: `+${invoiceAddonPacks * 100} Sales Invoices Add-on Pack`,
                  });
                  if (!cfResult.paid) {
                    setStatusMsg({
                      type: 'error',
                      text:
                        cfResult.error || 'Payment was not completed on Cashfree Payment Gateway.',
                    });
                    return;
                  }
                  const res = await fetch('/api/company-branch/addons/invoices-100', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      companyId: business.id || 'biz_01',
                      packsCount: invoiceAddonPacks,
                      paymentMethod: cfResult.paymentMethod || 'CASHFREE',
                      idempotencyKey: `inv100_${cfResult.orderId}`,
                    }),
                  });
                  const data = await res.json();
                  if (data.success) {
                    setStatusMsg({
                      type: 'success',
                      text: `Activated +${invoiceAddonPacks * 100} Sales Invoices Add-on (Paid ₹${data.paymentRecord.totalAmount} via Cashfree: ${cfResult.transactionRef})!`,
                    });
                  }
                }}
                className="w-full py-2 px-3 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-extrabold cursor-pointer transition"
              >
                Buy +{invoiceAddonPacks * 100} Invoices (₹{invoiceAddonPacks * 50} + GST)
              </button>
            </div>

            {/* Additional Branch Add-on (₹159/month + GST) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 text-[10px] font-black uppercase">
                    BRANCH ADD-ON
                  </span>
                  <span className="text-xs font-bold text-emerald-600">Pro: 3 Free • Biz: 5 Free</span>
                </div>
                <h3 className="text-sm font-black text-slate-900 dark:text-white">
                  Additional Branch Add-on
                </h3>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">₹159</span>
                  <span className="text-xs font-semibold text-slate-500">/month + 18% GST (₹187.62/mo)</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  1 Main Branch is always free. Professional includes 3 free extra branches and Business includes 5 free extra branches. Beyond your free slots, add extra branches at ₹159/mo + GST.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('branches' as any)}
                className="w-full py-2 px-3 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-600 hover:text-white text-xs font-extrabold cursor-pointer transition"
              >
                Open Branch Management (+ Add Branch) →
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
            {/* Add-on 1: Automatic WhatsApp Messaging Add-on (NEW - Section 5 Highlight) */}
            <div className="group rounded-3xl border-2 border-emerald-500/40 dark:border-emerald-700/60 p-4 sm:p-5 flex flex-col justify-between space-y-3.5 bg-gradient-to-b from-white via-white to-emerald-50/40 dark:from-[#1E272E] dark:via-[#1E272E] dark:to-slate-900 shadow-[0_4px_20px_rgba(16,185,129,0.08)] hover:shadow-md transition">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-2xs">
                      <MessageSquare className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                        WhatsApp Connect Pack
                      </span>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                        Automatic WhatsApp Messaging Add-on
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/80 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                      {billingPeriod === 'yearly' ? '₹990' : '₹99'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 ml-1">
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'} per pack
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60">
                    300 Msgs/Mo
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Send invoices, quotations, payment reminders and supported business messages automatically through your connected WhatsApp Business account.
                </p>

                <div className="flex items-center justify-between pt-1">
                  <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs p-0.5">
                    <button
                      type="button"
                      onClick={() => setWhatsappUnits((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={whatsappUnits}
                      onChange={(e) =>
                        setWhatsappUnits(
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="w-9 text-center text-xs font-black bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setWhatsappUnits((q) => Math.min(100, q + 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white font-mono">
                      +{((whatsappUnits || 1) * 300).toLocaleString('en-IN')} Auto Msgs/mo
                    </div>
                    <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                      Total: ₹
                      {(
                        (whatsappUnits || 1) * (billingPeriod === 'yearly' ? 990 : 99)
                      ).toLocaleString('en-IN')}
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('whatsapp_addon', whatsappUnits, false)}
                  className="py-2 px-3 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition active:scale-95 cursor-pointer shadow-2xs"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('whatsapp_addon', whatsappUnits, true)}
                  className="py-2 px-3 rounded-full text-xs font-extrabold bg-gradient-to-r from-emerald-600 to-teal-500 text-white hover:brightness-105 shadow-md shadow-emerald-600/20 transition active:scale-95 cursor-pointer"
                >
                  Buy Add-on
                </button>
              </div>
            </div>

            {/* Add-on 2: Additional Products (₹50 on 2,000 products) */}
            <div className="group rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between space-y-3.5 bg-gradient-to-b from-white via-white to-sky-50/40 dark:from-[#1E272E] dark:via-[#1E272E] dark:to-slate-900 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-md transition">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0 shadow-2xs">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[#0984E3]">
                        Capacity Pack
                      </span>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                        Additional Products
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/80 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                      ₹50
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 ml-1">on 2,000 products</span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                    Stackable
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Expands store inventory by +2,000 products whenever base limit is reached.
                </p>

                <div className="flex items-center justify-between pt-1">
                  <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs p-0.5">
                    <button
                      type="button"
                      onClick={() => setProdUnits((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={prodUnits}
                      onChange={(e) =>
                        setProdUnits(
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="w-9 text-center text-xs font-black bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setProdUnits((q) => Math.min(100, q + 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white font-mono">
                      +{((prodUnits || 1) * 2000).toLocaleString('en-IN')} Products
                    </div>
                    <div className="text-[11px] font-bold text-[#0984E3] font-mono">
                      Total: ₹{((prodUnits || 1) * 50).toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('products_addon', prodUnits, false)}
                  className="py-2 px-3 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition active:scale-95 cursor-pointer shadow-2xs"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('products_addon', prodUnits, true)}
                  className="py-2 px-3 rounded-full text-xs font-extrabold bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white hover:brightness-105 shadow-md shadow-[#0984E3]/20 transition active:scale-95 cursor-pointer"
                >
                  Buy Add-on
                </button>
              </div>
            </div>

            {/* Add-on 3: AI Assistant Requests */}
            <div className="group rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between space-y-3.5 bg-gradient-to-b from-white via-white to-cyan-50/40 dark:from-[#1E272E] dark:via-[#1E272E] dark:to-slate-900 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-md transition">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-[#00CEC9]/15 text-[#00CEC9] flex items-center justify-center shrink-0 shadow-2xs">
                      <Sparkles className="w-5 h-5 text-teal-600 dark:text-[#00CEC9]" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-teal-600 dark:text-[#00CEC9]">
                        Intelligence Pack
                      </span>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                        AI Assistant Pack
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/80 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                      {billingPeriod === 'yearly' ? '₹500' : '₹50'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 ml-1">
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'} per unit
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/40 text-teal-600 dark:text-[#00CEC9] border border-teal-200/60 dark:border-teal-800/40">
                    High Speed
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  +200 smart business intelligence queries, insights, and AI voice invoice commands.
                </p>

                <div className="flex items-center justify-between pt-1">
                  <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs p-0.5">
                    <button
                      type="button"
                      onClick={() => setAiUnits((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={aiUnits}
                      onChange={(e) =>
                        setAiUnits(
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="w-9 text-center text-xs font-black bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setAiUnits((q) => Math.min(100, q + 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white font-mono">
                      +{((aiUnits || 1) * 200).toLocaleString('en-IN')} AI Req/mo
                    </div>
                    <div className="text-[11px] font-bold text-[#0984E3] font-mono">
                      Total: ₹
                      {(
                        (aiUnits || 1) * (billingPeriod === 'yearly' ? 500 : 50)
                      ).toLocaleString('en-IN')}
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('ai_addon', aiUnits, false)}
                  className="py-2 px-3 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition active:scale-95 cursor-pointer shadow-2xs"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('ai_addon', aiUnits, true)}
                  className="py-2 px-3 rounded-full text-xs font-extrabold bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white hover:brightness-105 shadow-md shadow-[#0984E3]/20 transition active:scale-95 cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Add-on 4: Additional Staff */}
            <div className="group rounded-3xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between space-y-3.5 bg-gradient-to-b from-white via-white to-blue-50/40 dark:from-[#1E272E] dark:via-[#1E272E] dark:to-slate-900 shadow-[0_4px_20px_rgba(0,0,0,0.03)] hover:shadow-md transition">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 shadow-2xs">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Team Expansion
                      </span>
                      <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                        Additional Staff
                      </h3>
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-slate-50/80 dark:bg-slate-900/70 border border-slate-200/60 dark:border-slate-800/80 flex items-baseline justify-between">
                  <div>
                    <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white font-mono tracking-tight">
                      {billingPeriod === 'yearly' ? '₹790' : '₹79'}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 ml-1">
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'} per staff
                    </span>
                  </div>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/40">
                    Owner Free
                  </span>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  +1 staff seat per unit with granular Role-Based Access Control (RBAC).
                </p>

                <div className="flex items-center justify-between pt-1">
                  <div className="inline-flex items-center rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xs p-0.5">
                    <button
                      type="button"
                      onClick={() => setStaffUnits((q) => Math.max(1, q - 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Minus className="w-3 h-3" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={staffUnits}
                      onChange={(e) =>
                        setStaffUnits(
                          Math.max(1, Math.min(100, parseInt(e.target.value, 10) || 1))
                        )
                      }
                      className="w-9 text-center text-xs font-black bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setStaffUnits((q) => Math.min(100, q + 1))}
                      className="w-7 h-7 rounded-full flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-xs font-black text-slate-900 dark:text-white font-mono">
                      +{staffUnits || 1} Staff {staffUnits === 1 ? 'Seat' : 'Seats'}
                    </div>
                    <div className="text-[11px] font-bold text-[#0984E3] font-mono">
                      Total: ₹
                      {(
                        (staffUnits || 1) * (billingPeriod === 'yearly' ? 790 : 79)
                      ).toLocaleString('en-IN')}
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('staff_addon', staffUnits, false)}
                  className="py-2 px-3 rounded-full text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition active:scale-95 cursor-pointer shadow-2xs"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('staff_addon', staffUnits, true)}
                  className="py-2 px-3 rounded-full text-xs font-extrabold bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white hover:brightness-105 shadow-md shadow-[#0984E3]/20 transition active:scale-95 cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>

          {/* Active Add-ons Management & Base-Plan Dependency Notice */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                Your Active &amp; Tracked Add-ons ({(business.activeAddOns || []).length})
              </div>
              <span className="text-[10.5px] text-slate-500">
                Rule: Add-ons require an active base subscription. If your base plan expires, remaining add-on quota is safely preserved and restored on renewal.
              </span>
            </div>

            {statusMsg && (
              <div
                className={`text-xs px-3 py-1.5 rounded-lg border ${
                  statusMsg.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                    : 'bg-rose-50 border-rose-200 text-rose-700'
                }`}
              >
                {statusMsg.text}
              </div>
            )}

            {(business.activeAddOns || []).length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {(business.activeAddOns || []).map((addon) => (
                  <div
                    key={addon.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900 flex flex-col justify-between gap-2 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-slate-900 dark:text-white">
                          {addon.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-black uppercase ${
                            addon.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : addon.status === 'expired'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {addon.pausedDueToBasePlanExpiry ? 'Paused (Base Expired)' : addon.status}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {addon.quantity} {addon.quantity === 1 ? 'unit' : 'units'} • ₹
                        {addon.totalPrice}/{addon.billingPeriod === 'yearly' ? 'yr' : 'mo'}
                      </div>
                      <div className="text-[10.5px] text-slate-500 flex items-center justify-between pt-1">
                        <span>Activated: {formatDate(addon.activatedAt)}</span>
                        <span>Expires: {formatDate(addon.renewsAt)}</span>
                      </div>
                      <div className="text-[11px] font-bold text-[#0984E3] pt-0.5">
                        Remaining Quota:{' '}
                        {(addon.remainingEntitlement ?? addon.totalEntitlement).toLocaleString('en-IN')}{' '}
                        {addon.entitlementUnitLabel}
                      </div>
                    </div>

                    {addon.status === 'active' && (
                      <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await updateActiveAddOnQuantity(
                              addon.id,
                              addon.quantity + 1,
                              true
                            );
                            setStatusMsg({
                              type: res.success ? 'success' : 'error',
                              text: res.message,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[10.5px] font-bold hover:bg-slate-50 cursor-pointer"
                        >
                          +1 Unit / Renew
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await cancelActiveAddOn(addon.id);
                            setStatusMsg({
                              type: res.success ? 'success' : 'error',
                              text: res.message,
                            });
                          }}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 text-rose-600 text-[10.5px] font-bold hover:bg-rose-50 cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-2">
                No active add-ons yet. Select any add-on pack above to boost your plan capacity or enable automatic WhatsApp Business messaging.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionPlansSection;
