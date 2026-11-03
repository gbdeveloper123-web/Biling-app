import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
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
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate } from '../utils/formatters';

interface Props {
  showUsageDashboard?: boolean;
  showAddOnsStore?: boolean;
  showComparisonMatrix?: boolean;
  showPaymentHistory?: boolean;
  compactHeader?: boolean;
}

export const SubscriptionPlansSection: React.FC<Props> = ({
  showAddOnsStore = true,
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
  } = useShop();

  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [prodUnits, setProdUnits] = useState<number>(1);
  const [aiUnits, setAiUnits] = useState<number>(1);
  const [staffUnits, setStaffUnits] = useState<number>(1);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Sync summary on mount
  useEffect(() => {
    refreshSubscriptionSummary();
  }, [business.id]);

  // Exact Final Plans with 10+2 Yearly Offer (Pay 10 Months, Get 2 Months FREE = 12 Months Validity)
  const plans = useMemo(
    () => [
      {
        id: 'starter',
        name: 'Starter',
        tagline: 'Essential GST billing, POS & digital khata for single stores.',
        badge: '',
        monthlyPrice: 120,
        yearlyPrice: 1200, // ₹120 × 10 = ₹1,200 (12 months validity)
        yearlyOriginal: 1440,
        yearlySave: 240,
        limits: [
          { label: 'Owner Account', value: '1 (Free)' },
          { label: 'Included Staff', value: '0 Included' },
          { label: 'Products Limit', value: '1,200 Products' },
          { label: 'Sales Invoices', value: '1,000 / month' },
          { label: 'Purchase Entries', value: '1,000 / month' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Storage', value: 'No fixed limit' },
          { label: 'Branches', value: '1 Store' },
          { label: 'AI Assistant', value: 'Not included' },
        ],
        isRecommended: false,
        isPremium: false,
      },
      {
        id: 'pro',
        name: 'Professional',
        tagline: 'Growing retail & wholesale teams with 2 staff & AI insights.',
        badge: 'MOST POPULAR',
        monthlyPrice: 299,
        yearlyPrice: 2990, // ₹299 × 10 = ₹2,990 (12 months validity)
        yearlyOriginal: 3588,
        yearlySave: 598,
        limits: [
          { label: 'Owner Account', value: '1 (Free)' },
          { label: 'Included Staff', value: '2 Included' },
          { label: 'Products Limit', value: '2,500 Products' },
          { label: 'Sales Invoices', value: '5,000 / month' },
          { label: 'Purchase Entries', value: '5,000 / month' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Storage', value: 'No fixed limit' },
          { label: 'Branches', value: '1 Store' },
          { label: 'AI Assistant', value: '100 req / month' },
        ],
        isRecommended: true,
        isPremium: false,
      },
      {
        id: 'business',
        name: 'Business',
        tagline: 'Multi-branch scale with 9 staff, 10,000 products & Unlimited* AI.',
        badge: 'PREMIUM PLAN',
        monthlyPrice: 499,
        yearlyPrice: 4990, // ₹499 × 10 = ₹4,990 (12 months validity)
        yearlyOriginal: 5988,
        yearlySave: 998,
        limits: [
          { label: 'Owner Account', value: '1 (Free)' },
          { label: 'Included Staff', value: '9 Included' },
          { label: 'Products Limit', value: '10,000 Products' },
          { label: 'Sales Invoices', value: '25,000 / month' },
          { label: 'Purchase Entries', value: '10,000 / month' },
          { label: 'Customers & Suppliers', value: 'Unlimited' },
          { label: 'Storage', value: 'No fixed limit' },
          { label: 'Branches', value: '3 Branches' },
          { label: 'AI Assistant', value: 'Unlimited*' },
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

  // Next renewal date calculation (12 months for yearly, 1 month for monthly)
  const previewRenewalDate = useMemo(() => {
    const days = billingPeriod === 'yearly' ? 365 : 30;
    return new Date(Date.now() + days * 86400000).toISOString();
  }, [billingPeriod]);

  // Actual subscription renewal / expiry date
  const effectiveExpiryIso = useMemo(() => {
    if (business.isFreeTrial && business.trialEndDate) return business.trialEndDate;
    if (business.subscriptionRenewsAt) return business.subscriptionRenewsAt;
    return new Date(Date.now() + 30 * 86400000).toISOString();
  }, [business.isFreeTrial, business.trialEndDate, business.subscriptionRenewsAt]);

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
        ? `${plan.tagline} (Yearly 10+2 Offer: Pay 10 Months, Get 2 Months FREE — 12 Months Validity)`
        : `${plan.tagline} (Monthly Billing)`,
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
        ? `₹${price}/year for full 12-month subscription validity. Next renewal on ${formatDate(
            previewRenewalDate
          )}.`
        : `₹${price}/month. Next renewal on ${formatDate(previewRenewalDate)}.`,
      nextRenewalDate: previewRenewalDate,
    });

    if (goToCheckout) {
      setActiveView('cart');
    }
  };

  const handleAddAddonToCart = async (
    addonType: 'products_addon' | 'ai_addon' | 'staff_addon',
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
        monthlyUnit: 49,
        perUnit: 1,
        unitLabel: 'additional staff',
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
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year for full 12-month validity (Renews ${formatDate(
            previewRenewalDate
          )}).`
        : `Recurring ₹${totalPrice}/month (Renews ${formatDate(previewRenewalDate)}).`,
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

  return (
    <div className="space-y-4">
      {/* 1. COMPACT TOP HEADER & SUBSCRIPTION STATUS BAR */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 shadow-2xs space-y-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Buy Your Plan
            </h1>
            <span className="px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase tracking-wider bg-[#0984E3]/10 text-[#0984E3]">
              Instant Activation
            </span>
            {(business.trialStatus === 'active' || business.isFreeTrial) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                <Gift className="w-3 h-3 text-emerald-600" />
                Free Trial: {daysUntilRenewal}d left (Exp: {formatDate(effectiveExpiryIso)})
              </span>
            )}
            {business.trialStatus === 'expired' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <AlertCircle className="w-3 h-3 text-amber-600" />
                Free Trial Ended
              </span>
            )}
          </div>

          {/* Compact Quick Actions */}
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
              onClick={() => setActiveView('usage_limits')}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0984E3]/50 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <Activity className="w-3 h-3 text-[#0984E3]" />
              My Usage &amp; Limits
            </button>
            <button
              type="button"
              onClick={() => setActiveView('payment_history')}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#0984E3]/50 transition inline-flex items-center gap-1 cursor-pointer"
            >
              <History className="w-3 h-3 text-[#00CEC9]" />
              Payment History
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

        {/* Compact Single-Row Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800">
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
              {business.billingCycle === 'yearly' ? 'Yearly (10+2)' : 'Monthly'}
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 flex items-center justify-between sm:block">
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Renewal / Expiry
            </div>
            <div className="text-xs font-extrabold text-slate-900 dark:text-white">
              {formatDate(effectiveExpiryIso)}
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-slate-50/80 dark:bg-slate-800/50 col-span-2 sm:col-span-1 flex items-center justify-between sm:block">
            <div className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
              Active Add-ons
            </div>
            <div className="text-xs font-extrabold text-[#0984E3]">
              {daysUntilRenewal}d left • {activeAddOns.length} Add-on{activeAddOns.length === 1 ? '' : 's'}
            </div>
          </div>
        </div>
      </div>

      {/* 2. COMPACT MONTHLY / YEARLY TOGGLE BAR */}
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

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Duration:{' '}
            <strong className="text-slate-800 dark:text-slate-200">
              {billingPeriod === 'yearly' ? '12 Full Months' : '1 Month (30 Days)'}
            </strong>{' '}
            • Renews <strong className="text-[#0984E3]">{formatDate(previewRenewalDate)}</strong>
          </span>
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

      {/* 3. THREE ALIGNED SUBSCRIPTION PLAN CARDS (Starter = Simple White, Professional = Electric Blue #0984E3, Business = Luxury Gold #D4AF37) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch pt-1">
        {plans.map((plan) => {
          const isCurrent = currentPlanId === plan.id && !business.isFreeTrial;
          const isYearly = billingPeriod === 'yearly';
          const displayPrice = isYearly ? plan.yearlyPrice : plan.monthlyPrice;
          const effectiveMonthly = isYearly
            ? Math.round(plan.yearlyPrice / 12)
            : plan.monthlyPrice;
          const inCart = isInCart(plan.id, billingPeriod);

          // Card-specific styling rules:
          // Card 1 (Starter): Simple white card, normal light grey border, soft subtle shadow, no glow, no special badge
          // Card 2 (Professional): Electric Blue (#0984E3) border, subtle blue outer glow, slightly elevated, MOST POPULAR blue badge
          // Card 3 (Business): Luxury metallic Gold (#D4AF37) border, subtle golden outer glow, PREMIUM PLAN gold badge, elegant gold details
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
                {/* Plan Title & Badge Row (Subtitle paragraph removed as requested) */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <h2
                      className={`text-lg font-black tracking-tight ${
                        plan.isPremium
                          ? 'text-slate-900 dark:text-white'
                          : 'text-slate-900 dark:text-white'
                      }`}
                    >
                      {plan.name}
                    </h2>
                    {isCurrent && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
                        Current
                      </span>
                    )}
                  </div>

                  {/* Starter has no special badge; Professional has MOST POPULAR blue badge; Business has PREMIUM PLAN gold badge */}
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

                {/* Price Box */}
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
                      /{isYearly ? 'year (12 months)' : 'month'}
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
                        Effective ~₹{effectiveMonthly}/mo • Renews {formatDate(previewRenewalDate)}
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
                            lim.label === 'AI Assistant')
                            ? 'text-[#0984E3]'
                            : plan.isPremium &&
                              (lim.label === 'Included Staff' ||
                                lim.label === 'Products Limit' ||
                                lim.label === 'Branches' ||
                                lim.label === 'AI Assistant')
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

      {/* 4. CAPACITY & FEATURE ADD-ONS */}
      {showAddOnsStore && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white">
                Capacity &amp; Feature Add-ons
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Stack extra Products (₹50 on 2,000 products when limit reached), AI Assistant requests, or Staff seats onto any plan.
              </p>
            </div>
            <div className="text-[11px] font-semibold text-slate-500">
              Staff Seats: <strong className="text-slate-900 dark:text-white">{includedStaffInPlan} Included</strong> •{' '}
              <strong className="text-[#0984E3]">{extraPaidStaffSeats} Extra Paid</strong> •{' '}
              <strong>{nonOwnerStaffCount} Used</strong>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Add-on 1: Additional Products (₹50 on 2,000 products) */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between space-y-2.5 bg-slate-50/40 dark:bg-slate-800/30">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-[#0984E3]" />
                    Additional Products Add-on
                  </span>
                  <span className="text-xs font-mono font-black text-[#0984E3]">
                    ₹50 on 2,000 products
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  +2,000 products capacity per pack.
                </p>

                <div className="flex items-center justify-between pt-1.5">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setProdUnits((q) => Math.max(1, q - 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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
                      className="w-10 text-center text-xs font-bold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setProdUnits((q) => Math.min(100, q + 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('products_addon', prodUnits, false)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 transition cursor-pointer"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('products_addon', prodUnits, true)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold bg-[#0984E3] text-white hover:bg-blue-600 transition cursor-pointer"
                >
                  Please Add On
                </button>
              </div>
            </div>

            {/* Add-on 2: AI Assistant Requests */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between space-y-2.5 bg-slate-50/40 dark:bg-slate-800/30">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#00CEC9]" />
                    AI Assistant Pack
                  </span>
                  <span className="text-xs font-mono font-black text-[#0984E3]">
                    {billingPeriod === 'yearly' ? '₹500/yr' : '₹50/mo'} per unit
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  +200 AI requests/mo per unit.
                </p>

                <div className="flex items-center justify-between pt-1.5">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setAiUnits((q) => Math.max(1, q - 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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
                      className="w-10 text-center text-xs font-bold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setAiUnits((q) => Math.min(100, q + 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('ai_addon', aiUnits, false)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 transition cursor-pointer"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('ai_addon', aiUnits, true)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold bg-[#0984E3] text-white hover:bg-blue-600 transition cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>

            {/* Add-on 3: Additional Staff */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-col justify-between space-y-2.5 bg-slate-50/40 dark:bg-slate-800/30">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-[#0984E3]" />
                    Additional Staff
                  </span>
                  <span className="text-xs font-mono font-black text-[#0984E3]">
                    {billingPeriod === 'yearly' ? '₹490/yr' : '₹49/mo'} per staff
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  +1 staff seat per unit (Owner Free).
                </p>

                <div className="flex items-center justify-between pt-1.5">
                  <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setStaffUnits((q) => Math.max(1, q - 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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
                      className="w-10 text-center text-xs font-bold bg-transparent focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setStaffUnits((q) => Math.min(100, q + 1))}
                      className="p-1.5 text-slate-600 hover:text-slate-900 cursor-pointer"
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
                        (staffUnits || 1) * (billingPeriod === 'yearly' ? 490 : 49)
                      ).toLocaleString('en-IN')}
                      /{billingPeriod === 'yearly' ? 'yr' : 'mo'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('staff_addon', staffUnits, false)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 transition cursor-pointer"
                >
                  + Add to Cart
                </button>
                <button
                  type="button"
                  onClick={() => handleAddAddonToCart('staff_addon', staffUnits, true)}
                  className="py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold bg-[#0984E3] text-white hover:bg-blue-600 transition cursor-pointer"
                >
                  Buy Now
                </button>
              </div>
            </div>
          </div>

          {/* Active Add-ons Management Strip */}
          {activeAddOns.length > 0 && (
            <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-xs font-extrabold text-slate-700 dark:text-slate-300">
                Your Active Recurring Add-ons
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {activeAddOns.map((addon) => (
                  <div
                    key={addon.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{addon.name}</div>
                      <div className="text-[10.5px] text-slate-500">
                        {addon.quantity} {addon.quantity === 1 ? 'unit' : 'units'} • ₹
                        {addon.totalPrice}/{addon.billingPeriod === 'yearly' ? 'yr' : 'mo'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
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
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-50 cursor-pointer"
                      >
                        +1 Unit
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
                        className="px-2 py-1 rounded border border-rose-200 text-rose-600 text-[10px] font-bold hover:bg-rose-50 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SubscriptionPlansSection;


