import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Bot,
  Users,
  FileText,
  Plus,
  Minus,
  ShoppingCart,
  CheckCircle2,
  Sparkles,
  Calendar,
  ArrowRight,
  Lock,
  Unlock,
  Eye,
  ShieldCheck,
  Info,
  Layers,
  Zap,
  Crown,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  INVOICE_TEMPLATES,
  InvoiceTemplateId,
  InvoiceTemplateMeta,
  getBusinessTemplateEntitlement,
  VyapariseWatermarkOverlay,
} from '../components/InvoicePrintModal';
import { playClickSound, playCoinSound, triggerHaptic, triggerConfetti } from '../utils/motion';
import { launchCashfreePayment } from '../services/cashfreeService';

interface AddOnStoreProps {
  embedded?: boolean;
}

export const AddOnsView: React.FC<AddOnStoreProps> = ({ embedded = false }) => {
  const {
    business,
    products,
    staff,
    cartCount,
    addToCart,
    isInCart,
    setActiveView,
    updateBusiness,
  } = useShop();

  // Quantity selectors (strictly integer >= 1, max 100)
  const [prodQty, setProdQty] = useState<number>(1);
  const [aiQty, setAiQty] = useState<number>(1);
  const [staffQty, setStaffQty] = useState<number>(1);
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');

  // Live server add-ons config
  const [addOnsConfig, setAddOnsConfig] = useState({
    additionalProductsAddon: {
      monthlyPrice: 50,
      productsIncluded: 2000,
      active: true,
    },
    aiAssistantAddon: {
      monthlyPrice: 50,
      requestsIncluded: 200,
      active: true,
    },
    additionalStaffAddon: {
      monthlyPricePerStaff: 79,
      active: true,
    },
    invoiceTemplateCollections: {
      freeCount: 3,
      professionalPrice: 8,
      executivePrice: 15,
      luxuryPrice: 30,
    },
  });

  // Template gallery filter & preview
  const [templateFilter, setTemplateFilter] = useState<'all' | 'free' | '8' | '15' | '30' | 'unlocked'>('all');
  const [previewTemplate, setPreviewTemplate] = useState<InvoiceTemplateMeta | null>(null);
  const [templatesList, setTemplatesList] = useState<InvoiceTemplateMeta[]>(INVOICE_TEMPLATES);

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (data?.addOnsConfig) {
          setAddOnsConfig(data.addOnsConfig);
        }
      })
      .catch(() => {});

    fetch('/api/templates/pricing')
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data?.templates) && data.templates.length > 0) {
          setTemplatesList((prev) =>
            prev.map((t) => {
              const srv = data.templates.find((s: any) => s.id === t.id);
              return srv
                ? {
                    ...t,
                    name: srv.name || t.name,
                    subtitle: srv.subtitle || t.subtitle,
                    monthlyPrice: srv.monthlyPrice ?? t.monthlyPrice,
                    isFree: srv.isFree ?? t.isFree,
                  }
                : t;
            })
          );
        }
      })
      .catch(() => {});
  }, []);

  const sanitizeQuantity = (val: string | number): number => {
    const parsed = Math.floor(Number(val));
    if (isNaN(parsed) || parsed < 1) return 1;
    if (parsed > 100) return 100;
    return parsed;
  };

  // Current base plan limits (Starter = 600, Pro = 1,500, Business = 4,000)
  const currentPlanId = business.plan === 'free' ? 'starter' : business.plan;
  const baseProductLimit =
    currentPlanId === 'starter' ? 600 : currentPlanId === 'pro' ? 1500 : 4000;
  const includedStaffLimit =
    currentPlanId === 'starter' ? 0 : currentPlanId === 'pro' ? 2 : 9;
  const baseAiRequests =
    currentPlanId === 'starter' ? 0 : currentPlanId === 'pro' ? 100 : 0;
  const isAiUnlimitedInPlan = currentPlanId === 'business';
  const [invoicePacksQty, setInvoicePacksQty] = useState<number>(1);
  const [invoiceAddonToast, setInvoiceAddonToast] = useState<string | null>(null);

  // Active add-on entitlements already on the business
  const activeAddOns = (business.activeAddOns || []).filter((a) => a.status === 'active');
  const existingProductUnits =
    business.additionalProductUnits ??
    activeAddOns
      .filter((a) => a.addonType === 'products_addon')
      .reduce((s, a) => s + a.quantity, 0);
  const existingAdditionalProducts =
    business.additionalProductsLimit ??
    existingProductUnits * addOnsConfig.additionalProductsAddon.productsIncluded;

  const existingAiUnits =
    business.additionalAiAddonUnits ??
    activeAddOns.filter((a) => a.addonType === 'ai_addon').reduce((s, a) => s + a.quantity, 0);
  const existingAdditionalAiRequests =
    business.additionalAiRequestsLimit ??
    existingAiUnits * addOnsConfig.aiAssistantAddon.requestsIncluded;

  const existingPaidStaff =
    business.additionalPaidStaffCount ??
    activeAddOns.filter((a) => a.addonType === 'staff_addon').reduce((s, a) => s + a.quantity, 0);

  const nonOwnerStaffCount = useMemo(
    () => staff.filter((s) => !s.isOwner && s.role !== 'owner' && s.status !== 'removed').length,
    [staff]
  );

  const isYearly = billingPeriod === 'yearly';
  const renewalDays = isYearly ? 365 : 30;
  const nextRenewalDateIso = new Date(Date.now() + renewalDays * 86400000).toISOString();
  const nextRenewalDateFormatted = new Date(nextRenewalDateIso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // Add-on 1: Additional Products calculation (Flat ₹50 on 2,000 products when limit reached)
  const prodUnitCost = addOnsConfig.additionalProductsAddon.monthlyPrice || 50;
  const prodUnitAllowance = addOnsConfig.additionalProductsAddon.productsIncluded || 2000;
  const prodLiveEntitlement = prodQty * prodUnitAllowance;
  const prodLivePrice = prodQty * prodUnitCost;
  const prodOriginalPrice = prodLivePrice;

  // Add-on 2: AI Assistant calculation
  const aiMonthlyUnitCost = addOnsConfig.aiAssistantAddon.monthlyPrice;
  const aiUnitCost = aiMonthlyUnitCost;
  const aiUnitAllowance = addOnsConfig.aiAssistantAddon.requestsIncluded;
  const aiLiveEntitlement = aiQty * aiUnitAllowance;
  const aiLivePrice = aiQty * aiUnitCost;
  const aiOriginalPrice = aiLivePrice;

  // Add-on 3: Additional Staff calculation
  const staffMonthlyUnitCost = addOnsConfig.additionalStaffAddon.monthlyPricePerStaff;
  const staffUnitCost = staffMonthlyUnitCost;
  const staffLiveEntitlement = staffQty * 1;
  const staffLivePrice = staffQty * staffUnitCost;
  const staffOriginalPrice = staffLivePrice;

  const handleAddProductsAddonToCart = async () => {
    playCoinSound();
    triggerHaptic('success');
    triggerConfetti({ x: 0.3, y: 0.4 });
    await addToCart({
      itemId: 'additional_products_addon',
      itemType: 'products_addon',
      name: `Additional Products Add-on (${prodQty} × ${prodUnitAllowance.toLocaleString('en-IN')} Products)`,
      description: `+${prodLiveEntitlement.toLocaleString('en-IN')} additional products capacity (${prodQty} pack${prodQty > 1 ? 's' : ''} × ₹${prodUnitCost} on ${prodUnitAllowance.toLocaleString('en-IN')} products)`,
      billingPeriod: 'monthly',
      quantity: prodQty,
      unitPrice: prodUnitCost,
      price: prodLivePrice,
      originalPrice: prodOriginalPrice,
      discountAmount: 0,
      renewalTerms: `₹${prodLivePrice} for +${prodLiveEntitlement.toLocaleString('en-IN')} products capacity`,
      nextRenewalDate: nextRenewalDateIso,
      metadata: {
        entitlementPerUnit: prodUnitAllowance,
        totalEntitlement: prodLiveEntitlement,
        entitlementUnitLabel: 'products',
        nextRenewalDate: nextRenewalDateIso,
      },
    });
  };

  const handleAddAiAddonToCart = async () => {
    playCoinSound();
    triggerHaptic('success');
    triggerConfetti({ x: 0.5, y: 0.4 });
    await addToCart({
      itemId: 'ai_assistant_addon',
      itemType: 'ai_addon',
      name: `AI Assistant Add-on (${aiQty} × ${aiUnitAllowance} Requests/mo)`,
      description: `+${aiLiveEntitlement.toLocaleString('en-IN')} monthly AI requests (${aiQty} unit${aiQty > 1 ? 's' : ''} × ₹${aiUnitCost}/mo)`,
      billingPeriod: 'monthly',
      quantity: aiQty,
      unitPrice: aiUnitCost,
      price: aiLivePrice,
      originalPrice: aiOriginalPrice,
      discountAmount: 0,
      nextRenewalDate: nextRenewalDateIso,
      metadata: {
        aiQueriesCount: aiLiveEntitlement,
        entitlementPerUnit: aiUnitAllowance,
        totalEntitlement: aiLiveEntitlement,
        entitlementUnitLabel: 'AI requests/month',
        nextRenewalDate: nextRenewalDateIso,
      },
    });
  };

  const handleAddStaffAddonToCart = async () => {
    playCoinSound();
    triggerHaptic('success');
    triggerConfetti({ x: 0.7, y: 0.4 });
    await addToCart({
      itemId: 'additional_staff_addon',
      itemType: 'staff_addon',
      name: `Additional Staff Add-on (${staffQty} Staff Member${staffQty > 1 ? 's' : ''})`,
      description: `+${staffLiveEntitlement} additional staff account${staffLiveEntitlement > 1 ? 's' : ''} (${staffQty} × ₹${staffUnitCost}/mo)`,
      billingPeriod: 'monthly',
      quantity: staffQty,
      unitPrice: staffUnitCost,
      price: staffLivePrice,
      originalPrice: staffOriginalPrice,
      discountAmount: 0,
      nextRenewalDate: nextRenewalDateIso,
      metadata: {
        staffSeatsCount: staffLiveEntitlement,
        entitlementPerUnit: 1,
        totalEntitlement: staffLiveEntitlement,
        entitlementUnitLabel: 'staff members',
        nextRenewalDate: nextRenewalDateIso,
      },
    });
  };

  const handleAddTemplateToCart = async (tmpl: InvoiceTemplateMeta) => {
    playCoinSound();
    triggerHaptic('success');
    const unitCost = tmpl.monthlyPrice;
    const origCost = tmpl.monthlyPrice;
    await addToCart({
      itemId: tmpl.id,
      itemType: 'invoice_template',
      name: `${tmpl.name} Invoice Template`,
      description: `${tmpl.subtitle} — Watermark-free A4 & Thermal GST Invoice Layout`,
      billingPeriod: 'monthly',
      quantity: 1,
      unitPrice: unitCost,
      price: unitCost,
      originalPrice: origCost,
      discountAmount: 0,
      nextRenewalDate: nextRenewalDateIso,
      metadata: {
        templateStyle: tmpl.collectionTier,
        accentColor: tmpl.accentColor,
        entitlementPerUnit: 1,
        totalEntitlement: 1,
        entitlementUnitLabel: 'template license',
      },
    });
  };

  const handleApplyFreeOrUnlockedTemplate = (templateId: InvoiceTemplateId) => {
    playClickSound();
    updateBusiness({
      invoiceSettings: {
        ...business.invoiceSettings,
        template: templateId,
      },
    });
  };

  const filteredTemplates = useMemo(() => {
    return templatesList.filter((tmpl) => {
      const ent = getBusinessTemplateEntitlement(business, tmpl.id);
      if (templateFilter === 'free') return tmpl.isFree;
      if (templateFilter === '8') return !tmpl.isFree && tmpl.monthlyPrice === 8;
      if (templateFilter === '15') return !tmpl.isFree && tmpl.monthlyPrice === 15;
      if (templateFilter === '30') return !tmpl.isFree && tmpl.monthlyPrice === 30;
      if (templateFilter === 'unlocked') return ent.unlocked;
      return true;
    });
  }, [templatesList, templateFilter, business]);

  return (
    <div className={embedded ? 'w-full space-y-8' : 'vy-view-container w-full max-w-none mx-auto p-4 sm:p-6 lg:p-8 space-y-8 pb-24'}>
      {invoiceAddonToast && (
        <div className="p-4 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center justify-between shadow-lg">
          <span>{invoiceAddonToast}</span>
          <button onClick={() => setInvoiceAddonToast(null)} className="underline ml-4">Dismiss</button>
        </div>
      )}

      {/* =====================================================================
          APPROVED MULTI-BRANCH & +100 INVOICES (₹50) ADD-ONS
      ===================================================================== */}
      <div className="bg-white dark:bg-[#182026] rounded-3xl border border-[#E2E8F0] dark:border-slate-800 p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-md bg-[#0984E3]/10 text-[#0984E3]">
              Official VYAPARRISE Add-ons
            </span>
            <h2 className="text-lg font-black text-[#1E272E] dark:text-white mt-1">
              Branch Expansion &amp; +100 Invoices (₹50) Add-ons
            </h2>
            <p className="text-xs text-slate-500">
              All prices are exclusive of 18% GST. Free branch allowances from your active plan (Pro: 3 Free, Business: 5 Free) are applied automatically before charging any add-on fee.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('branches' as any)}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              Manage Branches (+ Add Branch)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* A. Additional Branch Add-on */}
          <div className="rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-5 flex flex-col justify-between space-y-4 bg-[#F5F6FA]/60 dark:bg-slate-900/50">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase">
                  A. Additional Branch
                </span>
                <span className="text-[11px] font-bold text-emerald-700">
                  Pro: 3 Free • Business: 5 Free
                </span>
              </div>
              <h3 className="text-base font-bold text-[#1E272E] dark:text-white">
                Additional Branch Monthly Add-on
              </h3>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-[#E2E8F0] flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-black text-[#1E272E] dark:text-white font-mono">₹159</span>
                  <span className="text-xs text-slate-500 ml-1">/month + 18% GST</span>
                </div>
                <span className="text-xs font-bold text-emerald-700">₹187.62/mo incl. GST</span>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <li>• 1 Main Branch for your company is always included free</li>
                <li>• Free Extra Branches included: Starter = 0, Pro = 3, Business = 5</li>
                <li>• Inherits your company&apos;s plan features automatically</li>
                <li>• Independent branch stock &amp; easy branch-to-branch stock transfers</li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('branches' as any)}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>+ Add New Branch</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* B. +100 Sales Invoices for ₹50 Add-on */}
          <div className="rounded-2xl border-2 border-[#0984E3] p-5 flex flex-col justify-between space-y-4 bg-blue-50/30 dark:bg-slate-900">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-bold uppercase">
                  B. +100 Invoices Booster
                </span>
                <span className="text-[11px] font-bold text-[#0984E3]">
                  Instant Quota Top-up
                </span>
              </div>
              <h3 className="text-base font-bold text-[#1E272E] dark:text-white">
                +100 Sales Invoices Add-on
              </h3>
              <div className="p-3 rounded-xl bg-white dark:bg-slate-800 border border-[#0984E3]/30 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-black text-[#0984E3] font-mono">₹50</span>
                  <span className="text-xs text-slate-500 ml-1">per 100 invoices + 18% GST</span>
                </div>
                <span className="text-xs font-bold text-[#0984E3]">₹59.00 incl. GST</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Need more than your plan&apos;s monthly sales invoice limit (Starter: 200, Pro: 300, Business: 2,500)? Add <strong>+100 Invoices for ₹50</strong> anytime.
              </p>
              <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-2.5 rounded-xl border border-[#E2E8F0]">
                <span className="text-xs font-bold">Select Packs (+100 Inv/pack):</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setInvoicePacksQty(q => Math.max(1, q - 1))}
                    className="w-7 h-7 rounded-lg border border-slate-300 flex items-center justify-center font-bold"
                  >
                    -
                  </button>
                  <span className="text-xs font-black font-mono">{invoicePacksQty}</span>
                  <button
                    type="button"
                    onClick={() => setInvoicePacksQty(q => Math.min(50, q + 1))}
                    className="w-7 h-7 rounded-lg border border-slate-300 flex items-center justify-center font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={async () => {
                const totalInclGst = Number((invoicePacksQty * 50 * 1.18).toFixed(2));
                const cfResult = await launchCashfreePayment({
                  amount: totalInclGst,
                  customerId: business.id || 'biz_01',
                  customerName: business.ownerName || business.name || 'VYAPARRISE User',
                  customerPhone: business.phone || '9876543210',
                  customerEmail: business.email || 'owner@vyaparise.in',
                  orderNote: `+${invoicePacksQty * 100} Sales Invoices Add-on Pack`,
                });
                if (!cfResult.paid) {
                  setInvoiceAddonToast(
                    cfResult.error || 'Payment was not completed on Cashfree Payment Gateway.'
                  );
                  return;
                }
                const res = await fetch('/api/company-branch/addons/invoices-100', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    companyId: business.id || 'biz_01',
                    packsCount: invoicePacksQty,
                    paymentMethod: cfResult.paymentMethod || 'CASHFREE',
                    idempotencyKey: `inv100_${cfResult.orderId}`,
                  }),
                });
                const data = await res.json();
                if (data.success) {
                  setInvoiceAddonToast(
                    `Successfully added +${invoicePacksQty * 100} Sales Invoices to ${data.company.tradeName} (Paid ₹${data.paymentRecord.totalAmount} via Cashfree: ${cfResult.transactionRef})!`
                  );
                }
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0873c7] text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Activate +{invoicePacksQty * 100} Invoices (₹{invoicePacksQty * 50} + GST)</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* =====================================================================
          3 CORE QUANTITY-MULTIPLIER ADD-ONS GRID
      ===================================================================== */}
      <div className="space-y-4">
        <div className="bg-white dark:bg-[#1E272E] rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4.5 h-4.5 text-[#0984E3]" />
              <span>Capacity &amp; Feature Add-ons</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Expand your store capacity with extra products, AI Assistant requests, or additional staff accounts.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {/* -----------------------------------------------------------------
              ADD-ON 1: ADDITIONAL PRODUCTS ADD-ON (₹50 on 2,000 products)
          ----------------------------------------------------------------- */}
          <div className="rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      On Limit Reached • Add Product
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                      Additional Products Add-on
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                    ₹{prodUnitCost}
                  </span>
                  <span className="text-xs font-semibold text-slate-500"> on 2,000 products</span>
                </div>
                <span className="text-xs font-extrabold text-blue-600 dark:text-cyan-400">
                  +{prodUnitAllowance.toLocaleString('en-IN')} Products
                </span>
              </div>

              {/* Current Business Product Entitlement Breakdown */}
              <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2 text-xs bg-slate-50/40 dark:bg-slate-900/30">
                <p className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                  Your Current Product Capacity:
                </p>
                <div className="flex justify-between">
                  <span className="text-slate-500">Base plan product limit:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {baseProductLimit.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Products currently used:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {products.length.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Active add-on units ({existingProductUnits}):</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{existingAdditionalProducts.toLocaleString('en-IN')} products
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Combined Total Limit:</span>
                  <span className="font-black text-blue-600 dark:text-cyan-400">
                    {(baseProductLimit + existingAdditionalProducts).toLocaleString('en-IN')} products
                  </span>
                </div>
              </div>

              {/* Multiplier Quantity Selector */}
              <div className="p-4 rounded-2xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/70 dark:border-blue-900/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    Select Packs (2,000 Products / Pack):
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setProdQty((q) => Math.max(1, q - 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      value={prodQty}
                      onChange={(e) => setProdQty(sanitizeQuantity(e.target.value))}
                      className="w-14 h-8 text-center rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setProdQty((q) => Math.min(100, q + 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-blue-200/60 dark:border-blue-900/40 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Live Entitlement Added:</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      +{prodLiveEntitlement.toLocaleString('en-IN')} additional products
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">New Total Product Limit:</span>
                    <span className="font-black text-slate-900 dark:text-white">
                      {(baseProductLimit + existingAdditionalProducts + prodLiveEntitlement).toLocaleString('en-IN')} products
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Add-on Amount:</span>
                    <span className="font-black text-[#0984E3] dark:text-[#00CEC9] text-sm font-mono">
                      ₹{prodLivePrice.toLocaleString('en-IN')} ({prodLiveEntitlement.toLocaleString('en-IN')} products)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAddProductsAddonToCart}
                  className="py-3 px-3 rounded-2xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-[#0984E3]" />
                  <span>{isInCart('additional_products_addon') ? 'Update in Cart' : 'Add to Cart'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAddProductsAddonToCart();
                    setActiveView('cart');
                  }}
                  className="py-3 px-3 rounded-2xl text-xs font-extrabold text-white bg-gradient-to-r from-[#0984E3] to-[#00CEC9] hover:from-[#0770C2] hover:to-[#00B4B0] shadow-md flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
                >
                  <span>Please Add On (₹{prodLivePrice})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 text-center">
                ₹50 on 2,000 products • Automatically shown in Add Product when product limit is reached
              </p>
            </div>
          </div>

          {/* -----------------------------------------------------------------
              ADD-ON 2: AI ASSISTANT ADD-ON (₹50/mo per 200 requests)
          ----------------------------------------------------------------- */}
          <div className="rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                    <Bot className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-purple-500/10 text-purple-600 dark:text-purple-400">
                      Smart Intelligence
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                      AI Assistant Add-on
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                    ₹{aiUnitCost}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">/month per unit</span>
                </div>
                <span className="text-xs font-extrabold text-purple-600 dark:text-purple-400">
                  +{aiUnitAllowance} AI Requests / unit
                </span>
              </div>

              {/* Business Plan Unlimited* Clear Disclosure (Never Contradictory) */}
              {isAiUnlimitedInPlan ? (
                <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center gap-1.5 font-black text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Unlimited* AI Included in Your Business Plan</span>
                  </div>
                  <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80 leading-relaxed">
                    Your active Business (₹499/mo) plan already includes <strong>Unlimited* AI Assistant requests</strong>. You do not need to purchase this add-on unless you switch to Starter or Professional, or want dedicated priority burst packs.
                  </p>
                </div>
              ) : (
                <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2 text-xs bg-slate-50/40 dark:bg-slate-900/30">
                  <p className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                    Your Current AI Allowance:
                  </p>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Included in {currentPlanId.toUpperCase()} plan:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {baseAiRequests > 0 ? `${baseAiRequests} requests/mo` : 'Not included (0)'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Active AI add-on ({existingAiUnits} units):</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      +{existingAdditionalAiRequests} requests/mo
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Used this month:</span>
                    <span className="font-bold text-slate-800 dark:text-slate-200">
                      {business.aiRequestsUsedThisMonth || 4} requests
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-bold text-slate-700 dark:text-slate-300">Remaining Requests:</span>
                    <span className="font-black text-purple-600 dark:text-purple-400">
                      {Math.max(
                        0,
                        baseAiRequests + existingAdditionalAiRequests - (business.aiRequestsUsedThisMonth || 4)
                      )}{' '}
                      requests
                    </span>
                  </div>
                </div>
              )}

              {/* 6 Included AI Features */}
              <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                {[
                  'Smart Business Q&A',
                  'Sales Summary Insights',
                  'Low-Stock Suggestions',
                  'Expense & Profit Insights',
                  'Payment Follow-up Drafts',
                  'GST & Report Explanations',
                ].map((feat, i) => (
                  <div key={i} className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                    <span className="truncate">{feat}</span>
                  </div>
                ))}
              </div>

              {/* Multiplier Quantity Selector */}
              <div className="p-4 rounded-2xl bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/70 dark:border-purple-900/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    Select Quantity (Units):
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setAiQty((q) => Math.max(1, q - 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      value={aiQty}
                      onChange={(e) => setAiQty(sanitizeQuantity(e.target.value))}
                      className="w-14 h-8 text-center rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setAiQty((q) => Math.min(100, q + 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-purple-200/60 dark:border-purple-900/40 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Live AI Requests Added:</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      +{aiLiveEntitlement.toLocaleString('en-IN')} requests/month
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Recurring Monthly Charge:</span>
                    <span className="font-black text-purple-600 dark:text-purple-400 text-sm font-mono">
                      ₹{aiLivePrice.toLocaleString('en-IN')}/month
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAddAiAddonToCart}
                  className="py-3 px-3 rounded-2xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-purple-600" />
                  <span>{isInCart('ai_assistant_addon') ? 'Update in Cart' : 'Add to Cart'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAddAiAddonToCart();
                    setActiveView('cart');
                  }}
                  className="py-3 px-3 rounded-2xl text-xs font-extrabold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 shadow-md flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
                >
                  <span>Buy Now (₹{aiLivePrice})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 text-center">
                Renews monthly on {nextRenewalDateFormatted} • Unlocks AI even on Starter plan
              </p>
            </div>
          </div>

          {/* -----------------------------------------------------------------
              ADD-ON 3: ADDITIONAL STAFF ADD-ON (₹79/mo per staff member)
          ----------------------------------------------------------------- */}
          <div className="rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 p-6 shadow-md flex flex-col justify-between space-y-5">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                    <Users className="w-6 h-6" />
                  </div>
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                      Team & RBAC Expansion
                    </span>
                    <h3 className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                      Additional Staff Add-on
                    </h3>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex items-baseline justify-between">
                <div>
                  <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                    ₹{staffUnitCost}
                  </span>
                  <span className="text-xs font-semibold text-slate-500">/month per staff</span>
                </div>
                <span className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400">
                  Owner (1) Always Free
                </span>
              </div>

              {/* Current Business Staff Entitlement Breakdown */}
              <div className="rounded-2xl border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2 text-xs bg-slate-50/40 dark:bg-slate-900/30">
                <div className="flex items-center justify-between">
                  <p className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider text-[10px]">
                    Your Current Staff Capacity:
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playClickSound();
                      setActiveView('staff');
                    }}
                    className="text-[11px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                  >
                    Manage Staff →
                  </button>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Included staff in plan:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {includedStaffLimit} staff (Owner is free)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Active staff members:</span>
                  <span className="font-bold text-slate-800 dark:text-slate-200">
                    {nonOwnerStaffCount} staff
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Additional paid staff seats:</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    +{existingPaidStaff} staff (₹{existingPaidStaff * staffUnitCost}/mo)
                  </span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-slate-200 dark:border-slate-800">
                  <span className="font-bold text-slate-700 dark:text-slate-300">Total Staff Entitlement:</span>
                  <span className="font-black text-emerald-600 dark:text-emerald-400">
                    {includedStaffLimit + existingPaidStaff} staff members
                  </span>
                </div>
              </div>

              {/* Multiplier Quantity Selector */}
              <div className="p-4 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200/70 dark:border-emerald-900/50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                    Select Staff Quantity:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setStaffQty((q) => Math.max(1, q - 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      step={1}
                      value={staffQty}
                      onChange={(e) => setStaffQty(sanitizeQuantity(e.target.value))}
                      className="w-14 h-8 text-center rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-black text-slate-900 dark:text-white font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playClickSound();
                        setStaffQty((q) => Math.min(100, q + 1));
                      }}
                      className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 active:scale-95 transition cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1 pt-2 border-t border-emerald-200/60 dark:border-emerald-900/40 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Additional Staff Seats:</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400">
                      +{staffLiveEntitlement} staff member{staffLiveEntitlement > 1 ? 's' : ''}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">New Total Staff Limit:</span>
                    <span className="font-black text-slate-900 dark:text-white">
                      {includedStaffLimit + existingPaidStaff + staffLiveEntitlement} staff members
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600 dark:text-slate-400">Recurring Monthly Charge:</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 text-sm font-mono">
                      ₹{staffLivePrice.toLocaleString('en-IN')}/month
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAddStaffAddonToCart}
                  className="py-3 px-3 rounded-2xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-800 dark:text-slate-200 flex items-center justify-center gap-1.5 transition active:scale-95 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isInCart('additional_staff_addon') ? 'Update in Cart' : 'Add to Cart'}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await handleAddStaffAddonToCart();
                    setActiveView('cart');
                  }}
                  className="py-3 px-3 rounded-2xl text-xs font-extrabold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-md flex items-center justify-center gap-1 transition active:scale-95 cursor-pointer"
                >
                  <span>Buy Now (₹{staffLivePrice})</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[10px] text-slate-400 text-center">
                Renews monthly on {nextRenewalDateFormatted} • Assign Manager, Cashier or Accountant roles
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          ADD-ON 4: PREMIUM INVOICE TEMPLATES STORE (3 FREE + ₹8 / ₹15 / ₹30)
      ===================================================================== */}
      <div className="rounded-3xl bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-md space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-5">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0984E3] dark:text-[#00CEC9]">
              <FileText className="w-4 h-4" />
              <span>21 GST Invoice Templates Collection</span>
            </div>
            <h2 className="text-xl font-black text-slate-900 dark:text-white">
              Premium Invoice Templates & Watermark-Free Licensing
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              <strong>3 Free Templates</strong> (Watermark-Free forever) •{' '}
              <strong>₹{addOnsConfig.invoiceTemplateCollections.professionalPrice}/mo</strong> Professional •{' '}
              <strong>₹{addOnsConfig.invoiceTemplateCollections.executivePrice}/mo</strong> Executive •{' '}
              <strong>₹{addOnsConfig.invoiceTemplateCollections.luxuryPrice}/mo</strong> Luxury. Free & unlocked templates have NO watermark; locked unpaid templates display a preview watermark.
            </p>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'all', label: 'All (21)' },
              { id: 'free', label: 'Free (3)' },
              { id: '8', label: `₹${addOnsConfig.invoiceTemplateCollections.professionalPrice}/mo` },
              { id: '15', label: `₹${addOnsConfig.invoiceTemplateCollections.executivePrice}/mo` },
              { id: '30', label: `₹${addOnsConfig.invoiceTemplateCollections.luxuryPrice}/mo` },
              { id: 'unlocked', label: 'Unlocked ✓' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  playClickSound();
                  setTemplateFilter(tab.id as any);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  templateFilter === tab.id
                    ? 'bg-[#0984E3] text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredTemplates.map((tmpl) => {
            const ent = getBusinessTemplateEntitlement(business, tmpl.id);
            const isUnlocked = ent.unlocked;
            const isActiveSelected = business.invoiceSettings?.template === tmpl.id;
            const inCart = isInCart(tmpl.id);

            return (
              <div
                key={tmpl.id}
                className={`rounded-2xl border p-4 flex flex-col justify-between transition ${
                  isActiveSelected
                    ? 'border-2 border-[#0984E3] bg-blue-50/30 dark:bg-blue-950/20 shadow-md'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 hover:border-slate-300'
                }`}
              >
                <div className="space-y-3">
                  {/* Visual Mini Preview Box */}
                  <div
                    className="relative h-28 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden p-3 flex flex-col justify-between cursor-pointer group"
                    onClick={() => setPreviewTemplate(tmpl)}
                  >
                    <div
                      className="h-2.5 w-2/3 rounded-sm"
                      style={{ backgroundColor: tmpl.accentColor }}
                    />
                    <div className="space-y-1">
                      <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-700 rounded-xs" />
                      <div className="h-1.5 w-5/6 bg-slate-100 dark:bg-slate-800 rounded-xs" />
                      <div className="h-1.5 w-4/6 bg-slate-100 dark:bg-slate-800 rounded-xs" />
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                      <span className="text-[9px] font-bold text-slate-400 uppercase">
                        {tmpl.collectionTier}
                      </span>
                      <span className="text-[10px] font-bold text-[#0984E3] flex items-center gap-0.5 group-hover:underline">
                        <Eye className="w-3 h-3" /> Preview
                      </span>
                    </div>

                    {/* Watermark indicator ONLY on locked paid templates */}
                    {!isUnlocked && !tmpl.isFree && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none bg-slate-900/5">
                        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400/70 -rotate-12 border border-slate-300/60 px-2 py-0.5 rounded-sm bg-white/80 dark:bg-slate-900/80">
                          LOCKED • WATERMARK
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Template Meta */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-black text-slate-900 dark:text-white truncate">
                        {tmpl.name}
                      </h4>
                      {tmpl.isFree ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase">
                          FREE
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-cyan-400 text-[10px] font-black font-mono">
                          ₹{tmpl.monthlyPrice}/mo
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                      {tmpl.subtitle}
                    </p>
                  </div>

                  {/* Lock / Watermark Status Badge */}
                  <div className="flex items-center justify-between text-[11px]">
                    {isUnlocked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-bold">
                        <Unlock className="w-3.5 h-3.5" />
                        <span>Unlocked • No Watermark</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-bold">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Locked • Shows Watermark</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Action Button */}
                <div className="pt-3 mt-3 border-t border-slate-200/70 dark:border-slate-800">
                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => handleApplyFreeOrUnlockedTemplate(tmpl.id)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition cursor-pointer ${
                        isActiveSelected
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                      }`}
                    >
                      {isActiveSelected ? 'Active Default Template ✓' : 'Use Template'}
                    </button>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={inCart}
                        onClick={() => handleAddTemplateToCart(tmpl)}
                        className="py-2 px-2 rounded-xl text-[11px] font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition cursor-pointer disabled:opacity-60"
                      >
                        {inCart ? 'In Cart ✓' : '+ Add to Cart'}
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!inCart) await handleAddTemplateToCart(tmpl);
                          setActiveView('cart');
                        }}
                        className="py-2 px-2 rounded-xl text-[11px] font-extrabold bg-[#0984E3] text-white hover:bg-[#0770C2] transition cursor-pointer"
                      >
                        Unlock ₹{tmpl.monthlyPrice}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* TEMPLATE LIVE PREVIEW MODAL */}
      {previewTemplate && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 rounded-3xl max-w-lg w-full p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-blue-500/10 text-blue-600 dark:text-cyan-400">
                  {previewTemplate.isFree ? 'FREE FOREVER' : `PREMIUM • ₹${previewTemplate.monthlyPrice}/MONTH`}
                </span>
                <h3 className="text-xl font-black text-slate-900 dark:text-white mt-1">
                  {previewTemplate.name}
                </h3>
                <p className="text-xs text-slate-500">{previewTemplate.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>

            {/* Simulated Invoice Sheet with or without Watermark */}
            {(() => {
              const ent = getBusinessTemplateEntitlement(business, previewTemplate.id);
              const showWatermark = !previewTemplate.isFree && !ent.unlocked;
              return (
                <div className="relative rounded-2xl border border-slate-200 dark:border-slate-700 bg-white text-slate-900 p-5 overflow-hidden shadow-inner space-y-4">
                  {showWatermark && <VyapariseWatermarkOverlay />}
                  <div
                    className="flex items-center justify-between pb-3 border-b-2"
                    style={{ borderColor: previewTemplate.accentColor }}
                  >
                    <div>
                      <p className="text-sm font-black" style={{ color: previewTemplate.accentColor }}>
                        {business.name}
                      </p>
                      <p className="text-[10px] text-slate-500">GSTIN: {business.gstin || '27AABCA1234D1Z2'}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs font-black uppercase">TAX INVOICE</p>
                      <p className="text-[10px] text-slate-500">#VY-2026-125</p>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    <div className="flex justify-between font-bold border-b border-slate-200 pb-1">
                      <span>Item Description</span>
                      <span>Total</span>
                    </div>
                    <div className="flex justify-between">
                      <span>1. Cotton Formal Shirt (HSN 6205) × 2</span>
                      <span className="font-mono">₹1,798.00</span>
                    </div>
                    <div className="flex justify-between">
                      <span>2. Wireless Earbuds Pro (HSN 8518) × 1</span>
                      <span className="font-mono">₹2,499.00</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-500">
                      {showWatermark
                        ? 'Preview Mode: Locked paid template shows VYAPARISE watermark'
                        : 'Verified Unlocked: Clean watermark-free customer invoice'}
                    </span>
                    <span className="text-sm font-black font-mono" style={{ color: previewTemplate.accentColor }}>
                      ₹4,297.00
                    </span>
                  </div>
                </div>
              );
            })()}

            <div className="flex items-center justify-end gap-2 pt-2">
              {getBusinessTemplateEntitlement(business, previewTemplate.id).unlocked ? (
                <button
                  type="button"
                  onClick={() => {
                    handleApplyFreeOrUnlockedTemplate(previewTemplate.id);
                    setPreviewTemplate(null);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs font-black cursor-pointer"
                >
                  Apply as Active Invoice Template
                </button>
              ) : (
                <button
                  type="button"
                  onClick={async () => {
                    await handleAddTemplateToCart(previewTemplate);
                    setPreviewTemplate(null);
                    setActiveView('cart');
                  }}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#0984E3] to-[#00CEC9] text-white text-xs font-black cursor-pointer"
                >
                  Add to Cart & Unlock (₹{previewTemplate.monthlyPrice}/mo)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
