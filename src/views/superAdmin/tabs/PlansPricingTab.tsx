import React, { useState, useEffect } from 'react';
import {
  Layers,
  Edit3,
  CheckCircle,
  X,
  Sparkles,
  Zap,
  Shield,
  ToggleLeft,
  ToggleRight,
  LayoutTemplate,
  Lock,
  Check,
  Crown,
  Award,
  Search,
  ShieldAlert,
  Gift,
  AlertTriangle,
  Key,
  RefreshCw,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { PlanPricingConfig } from '../../../types/superAdmin';
import { DEFAULT_INVOICE_TEMPLATES } from '../../../services/invoiceTemplateService';

interface PlansPricingTabProps {
  plans: PlanPricingConfig[];
  onUpdatePlan: (planId: string, updates: Partial<PlanPricingConfig>) => void;
}

export const PlansPricingTab: React.FC<PlansPricingTabProps> = ({ plans, onUpdatePlan }) => {
  const [editingPlan, setEditingPlan] = useState<PlanPricingConfig | null>(null);
  const [monthlyPrice, setMonthlyPrice] = useState(0);
  const [yearlyPrice, setYearlyPrice] = useState(0);
  const [yearlyConfigured, setYearlyConfigured] = useState(false);
  const [yearlyDiscountPercent, setYearlyDiscountPercent] = useState(0);
  const [isPopular, setIsPopular] = useState(false);
  const [isPremium, setIsPremium] = useState(false);
  const [planDescription, setPlanDescription] = useState('');
  const [planBadge, setPlanBadge] = useState('');
  const [includedStaff, setIncludedStaff] = useState(0);
  const [productLimit, setProductLimit] = useState(1200);
  const [invoiceLimit, setInvoiceLimit] = useState(1000);
  const [purchaseLimit, setPurchaseLimit] = useState(1000);
  const [branchLimit, setBranchLimit] = useState(1);
  const [userLimit, setUserLimit] = useState(1);
  const [aiLimit, setAiLimit] = useState(0);
  const [aiUnlimited, setAiUnlimited] = useState(false);

  // Platform Add-ons Configuration State
  const [addonsProdPrice, setAddonsProdPrice] = useState(50);
  const [addonsProdAllowance, setAddonsProdAllowance] = useState(2000);
  const [addonsAiPrice, setAddonsAiPrice] = useState(50);
  const [addonsAiAllowance, setAddonsAiAllowance] = useState(200);
  const [addonsStaffPrice, setAddonsStaffPrice] = useState(79);
  const [addonsSaveSuccess, setAddonsSaveSuccess] = useState(false);

  // Template pricing state
  const [templates, setTemplates] = useState<any[]>(DEFAULT_INVOICE_TEMPLATES);
  const [templateTierFilter, setTemplateTierFilter] = useState<'all' | 'free' | 'professional' | 'executive' | 'luxury'>('all');
  const [templateSearchQuery, setTemplateSearchQuery] = useState('');
  const [editingTemplate, setEditingTemplate] = useState<any | null>(null);
  const [templateMonthlyPrice, setTemplateMonthlyPrice] = useState(0);
  const [templateIsFree, setTemplateIsFree] = useState(false);
  const [templateActive, setTemplateActive] = useState(true);
  const [templateSaveSuccess, setTemplateSaveSuccess] = useState(false);

  // Verified Entitlements & Fraud Review Sub-Navigation
  const [activeSection, setActiveSection] = useState<'catalog' | 'purchases' | 'security'>('catalog');
  const [purchases, setPurchases] = useState<any[]>([]);
  const [suspiciousAttempts, setSuspiciousAttempts] = useState<any[]>([]);
  const [loadingEntitlements, setLoadingEntitlements] = useState<boolean>(false);

  // Promotional Grant Modal State
  const [promoModalOpen, setPromoModalOpen] = useState(false);
  const [promoBizId, setPromoBizId] = useState('biz_01');
  const [promoTemplateId, setPromoTemplateId] = useState('template_6');
  const [promoDays, setPromoDays] = useState(30);
  const [promoReason, setPromoReason] = useState('');
  const [promoSubmitting, setPromoSubmitting] = useState(false);
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);

  // Fetch live template configs & add-on configs from server
  useEffect(() => {
    fetch('/api/templates/pricing')
      .then((r) => r.json())
      .then((data) => {
        if (data.templates) setTemplates(data.templates);
      })
      .catch((err) => console.warn('Could not fetch templates from server', err));

    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (data?.addOnsConfig) {
          setAddonsProdPrice(data.addOnsConfig.additionalProductsAddon?.monthlyPrice ?? 50);
          setAddonsProdAllowance(data.addOnsConfig.additionalProductsAddon?.productsIncluded ?? 2000);
          setAddonsAiPrice(data.addOnsConfig.aiAssistantAddon?.monthlyPrice ?? 50);
          setAddonsAiAllowance(data.addOnsConfig.aiAssistantAddon?.requestsIncluded ?? 200);
          setAddonsStaffPrice(data.addOnsConfig.additionalStaffAddon?.monthlyPricePerStaff ?? 79);
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveAddOnsConfig = async () => {
    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');
    try {
      const res = await fetch('/api/super-admin/addons/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          additionalProductsAddon: {
            monthlyPrice: addonsProdPrice,
            productsIncluded: addonsProdAllowance,
          },
          aiAssistantAddon: {
            monthlyPrice: addonsAiPrice,
            requestsIncluded: addonsAiAllowance,
          },
          additionalStaffAddon: {
            monthlyPricePerStaff: addonsStaffPrice,
          },
        }),
      });
      if (res.ok) {
        setAddonsSaveSuccess(true);
        setTimeout(() => setAddonsSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.warn('Could not save add-ons config:', err);
    }
  };

  // Fetch verified purchases and suspicious attempts
  const loadEntitlementsData = async () => {
    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');
    if (!token) return;
    setLoadingEntitlements(true);

    try {
      const [resPurchases, resAttempts] = await Promise.all([
        fetch('/api/super-admin/templates/purchases', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/super-admin/templates/suspicious-attempts', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);

      if (resPurchases.ok) {
        const pData = await resPurchases.json();
        if (pData.entitlements) setPurchases(pData.entitlements);
      }
      if (resAttempts.ok) {
        const aData = await resAttempts.json();
        if (aData.attempts) setSuspiciousAttempts(aData.attempts);
      }
    } catch (err) {
      console.warn('Failed to load entitlements audit data:', err);
    } finally {
      setLoadingEntitlements(false);
    }
  };

  useEffect(() => {
    loadEntitlementsData();
  }, [activeSection]);

  const handleGrantPromo = async () => {
    if (!promoReason.trim()) {
      alert('A valid reason is required for Super Admin audit compliance.');
      return;
    }
    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');
    setPromoSubmitting(true);

    try {
      const res = await fetch('/api/super-admin/templates/promotional-grant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          businessId: promoBizId,
          templateId: promoTemplateId,
          durationDays: promoDays,
          reason: promoReason.trim(),
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setPromoFeedback(`Promotional unlock granted for ${promoTemplateId}!`);
        setPromoReason('');
        loadEntitlementsData();
        setTimeout(() => {
          setPromoFeedback(null);
          setPromoModalOpen(false);
        }, 1800);
      } else {
        alert(data.error || 'Failed to grant promotional access');
      }
    } catch (err) {
      alert('Network request failed');
    } finally {
      setPromoSubmitting(false);
    }
  };

  const handleRevoke = async (businessId: string, templateId: string) => {
    const reason = window.prompt(`Please enter the audit reason for revoking template ${templateId} from ${businessId}:`);
    if (!reason || !reason.trim()) return;

    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');
    try {
      const res = await fetch('/api/super-admin/templates/promotional-revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          businessId,
          templateId,
          reason: reason.trim(),
        }),
      });

      if (res.ok) {
        alert('Template entitlement successfully revoked.');
        loadEntitlementsData();
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to revoke entitlement');
      }
    } catch (err) {
      alert('Network request failed');
    }
  };

  const openEditTemplateModal = (tmpl: any) => {
    setEditingTemplate(tmpl);
    setTemplateMonthlyPrice(tmpl.monthlyPrice);
    setTemplateIsFree(tmpl.isFree);
    setTemplateActive(tmpl.active);
  };

  const handleSaveTemplate = async () => {
    if (!editingTemplate) return;
    const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');

    try {
      const res = await fetch('/api/super-admin/templates/update', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          templateId: editingTemplate.id,
          monthlyPrice: templateMonthlyPrice,
          isFree: templateIsFree,
          active: templateActive,
        }),
      });

      if (res.ok) {
        setTemplates((prev) =>
          prev.map((t) =>
            t.id === editingTemplate.id
              ? { ...t, monthlyPrice: templateMonthlyPrice, isFree: templateIsFree, active: templateActive }
              : t
          )
        );
        setEditingTemplate(null);
        setTemplateSaveSuccess(true);
        setTimeout(() => setTemplateSaveSuccess(false), 3000);
      }
    } catch (err) {
      console.error('Failed to update template pricing', err);
    }
  };

  const openEditModal = (p: PlanPricingConfig) => {
    setEditingPlan(p);
    setMonthlyPrice(p.monthlyPrice);
    setYearlyPrice(p.yearlyPrice || 0);
    setYearlyConfigured(Boolean(p.yearlyConfigured && p.yearlyPrice > 0));
    setYearlyDiscountPercent(p.yearlyDiscountPercent || 0);
    setIsPopular(Boolean(p.isPopular));
    setIsPremium(Boolean(p.isPremium));
    setPlanDescription(p.description || '');
    setPlanBadge(p.badge || '');
    setIncludedStaff(p.includedStaff ?? Math.max(0, (p.userLimit || 1) - 1));
    setProductLimit(p.productLimit ?? 1200);
    setInvoiceLimit(p.invoiceLimitPerMonth);
    setPurchaseLimit(p.purchaseLimitPerMonth ?? p.invoiceLimitPerMonth);
    setBranchLimit(p.branchLimit || 1);
    setUserLimit(p.userLimit);
    setAiLimit(p.aiRequestsLimitPerMonth);
    setAiUnlimited(Boolean(p.aiUnlimited));
  };

  const handleSave = async () => {
    if (editingPlan) {
      const updates: Partial<PlanPricingConfig> = {
        monthlyPrice,
        yearlyPrice: yearlyConfigured ? yearlyPrice : 0,
        yearlyConfigured: yearlyConfigured && yearlyPrice > 0,
        yearlyDiscountPercent: yearlyConfigured ? yearlyDiscountPercent : 0,
        isPopular,
        isPremium,
        badge: planBadge,
        description: planDescription,
        includedStaff,
        productLimit,
        invoiceLimitPerMonth: invoiceLimit,
        purchaseLimitPerMonth: purchaseLimit,
        branchLimit,
        userLimit: 1 + includedStaff,
        aiRequestsLimitPerMonth: aiUnlimited ? 0 : aiLimit,
        aiUnlimited,
      };

      onUpdatePlan(editingPlan.id, updates);

      // Cloud persistent save
      try {
        const token = localStorage.getItem('vyaprix_sa_token') || sessionStorage.getItem('vyaprix_sa_token');
        await fetch('/api/super-admin/plans/update', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            planId: editingPlan.id,
            ...updates,
          }),
        });
      } catch (e) {
        console.warn('Could not sync plan updates to server:', e);
      }

      setEditingPlan(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-400" />
            <span>SaaS Pricing Plans, Add-ons & Exact Entitlement Limits</span>
          </h1>
          <p className="text-xs text-slate-400">
            Configure Starter (₹120/mo), Professional (₹299/mo), Business (₹499/mo), Annual Pricing, and Multiplier Add-ons.
          </p>
        </div>
      </div>

      {/* Grid of Plans */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {plans.map((p) => (
          <div
            key={p.id}
            className={`p-5 rounded-2xl border flex flex-col justify-between space-y-4 transition ${
              p.isPopular
                ? 'bg-blue-950/20 border-blue-500/50 shadow-lg shadow-blue-500/10'
                : p.isPremium
                ? 'bg-amber-950/20 border-amber-500/50 shadow-lg shadow-amber-500/10'
                : 'bg-[#16202A] border-slate-800'
            }`}
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-1">
                <span className="font-black text-base text-white">{p.name}</span>
                {p.badge && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/20 text-sky-400 border border-blue-500/30">
                    {p.badge}
                  </span>
                )}
              </div>

              <div>
                <p className="text-2xl font-black text-white font-mono">
                  {p.monthlyPrice === 0 ? 'Free' : `₹${p.monthlyPrice}`}
                  {p.monthlyPrice > 0 && (
                    <span className="text-xs text-slate-400 font-normal"> /mo</span>
                  )}
                </p>
                <p className="text-[11px] text-slate-400">
                  {p.yearlyConfigured && p.yearlyPrice > 0
                    ? `₹${p.yearlyPrice}/yr (${p.yearlyDiscountPercent || 0}% off)`
                    : 'Yearly: Not configured'}
                </p>
              </div>

              {/* Exact Limits Summary */}
              <div className="space-y-1.5 pt-2 border-t border-slate-800/80 text-xs">
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Owner / Staff:</span>
                  <span className="font-bold text-white">
                    1 Owner + {p.includedStaff ?? Math.max(0, p.userLimit - 1)} Staff
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Products:</span>
                  <span className="font-bold text-white">
                    {(p.productLimit || 1200).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Sales Inv/mo:</span>
                  <span className="font-bold text-white">
                    {p.invoiceLimitPerMonth === 0 ? 'Unlimited' : p.invoiceLimitPerMonth.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Purchases/mo:</span>
                  <span className="font-bold text-white">
                    {(p.purchaseLimitPerMonth || p.invoiceLimitPerMonth || 1000).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">Branches:</span>
                  <span className="font-bold text-white">{p.branchLimit} Branch</span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span className="text-slate-400">AI Assistant:</span>
                  <span className="font-bold text-purple-400">
                    {p.aiUnlimited ? 'Unlimited*' : p.aiRequestsLimitPerMonth > 0 ? `${p.aiRequestsLimitPerMonth}/mo` : 'Not included'}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => openEditModal(p)}
              className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1.5 transition cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Configure Plan</span>
            </button>
          </div>
        ))}
      </div>

      {/* =========================================================================
          PLATFORM QUANTITY ADD-ONS CONFIGURATION (SUPER ADMIN)
         ========================================================================= */}
      <div className="p-6 rounded-2xl bg-[#16202A] border border-slate-800 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-black text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-amber-400" />
              <span>Multiplier Add-ons Pricing & Allowance Configuration</span>
            </h2>
            <p className="text-xs text-slate-400">
              Configure unit pricing and allowance per unit for Additional Products, AI Assistant, and Additional Staff add-ons.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {addonsSaveSuccess && (
              <span className="px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-400 text-xs font-bold">
                Add-ons Saved & Versioned!
              </span>
            )}
            <button
              type="button"
              onClick={handleSaveAddOnsConfig}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer"
            >
              Save Add-ons Configuration
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {/* Additional Products Add-on */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
            <p className="font-bold text-white">1. Additional Products Add-on</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Price/Month (₹)</label>
                <input
                  type="number"
                  value={addonsProdPrice}
                  onChange={(e) => setAddonsProdPrice(Math.max(0, Number(e.target.value)))}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Products / Unit</label>
                <input
                  type="number"
                  value={addonsProdAllowance}
                  onChange={(e) => setAddonsProdAllowance(Math.max(100, Number(e.target.value)))}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* AI Assistant Add-on */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
            <p className="font-bold text-white">2. AI Assistant Add-on</p>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">Price/Month (₹)</label>
                <input
                  type="number"
                  value={addonsAiPrice}
                  onChange={(e) => setAddonsAiPrice(Math.max(0, Number(e.target.value)))}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400 mb-1">AI Requests / Unit</label>
                <input
                  type="number"
                  value={addonsAiAllowance}
                  onChange={(e) => setAddonsAiAllowance(Math.max(10, Number(e.target.value)))}
                  className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
                />
              </div>
            </div>
          </div>

          {/* Additional Staff Add-on */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
            <p className="font-bold text-white">3. Additional Staff Add-on</p>
            <div>
              <label className="block text-[10px] text-slate-400 mb-1">
                Monthly Price per Additional Staff Member (₹)
              </label>
              <input
                type="number"
                value={addonsStaffPrice}
                onChange={(e) => setAddonsStaffPrice(Math.max(0, Number(e.target.value)))}
                className="w-full p-2 bg-slate-950 border border-slate-700 rounded-lg text-white font-mono"
              />
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          PREMIUM INVOICE TEMPLATE MONETIZATION & PRICING CONTROL (SUPER ADMIN)
         ========================================================================= */}
      <div className="p-6 rounded-2xl bg-[#16202A] border border-slate-800 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <LayoutTemplate className="w-5 h-5 text-indigo-400" />
              <span>Premium Invoice Template Monetization & Security</span>
            </h2>
            <p className="text-xs text-slate-400">
              Control template pricing, manage verified store subscriptions, grant promotional unlocks, and monitor fraud attempts.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setPromoModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-500 hover:to-purple-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>Grant Promotional Unlock</span>
            </button>

            <button
              onClick={loadEntitlementsData}
              title="Refresh Entitlements & Security Logs"
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingEntitlements ? 'animate-spin text-blue-400' : ''}`} />
            </button>
          </div>

          {templateSaveSuccess && (
            <div className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold flex items-center gap-1.5 animate-in fade-in">
              <Check className="w-3.5 h-3.5" /> Template Pricing Updated!
            </div>
          )}
        </div>

        {/* SECTION SUB-NAVIGATION */}
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2 text-xs">
          <button
            onClick={() => setActiveSection('catalog')}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeSection === 'catalog'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <LayoutTemplate className="w-3.5 h-3.5" />
            <span>Catalog & Pricing (21)</span>
          </button>

          <button
            onClick={() => setActiveSection('purchases')}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeSection === 'purchases'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span>Verified Store Entitlements ({purchases.length})</span>
          </button>

          <button
            onClick={() => setActiveSection('security')}
            className={`px-3 py-1.5 rounded-xl font-bold flex items-center gap-1.5 transition cursor-pointer ${
              activeSection === 'security'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
            <span>Security & Fraud Alerts ({suspiciousAttempts.length})</span>
          </button>
        </div>

        {activeSection === 'catalog' && (
          <div className="space-y-5">

        {/* METRICS SUMMARY CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <p className="text-[10px] uppercase font-bold text-slate-400">Total Designs</p>
            <p className="text-xl font-black text-white mt-0.5">{templates.length}</p>
            <p className="text-[10px] text-slate-500">3 Free • 18 Paid Monthly</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <p className="text-[10px] uppercase font-bold text-slate-400">Active Paid Unlocks</p>
            <p className="text-xl font-black text-sky-400 mt-0.5">
              {templates.filter((t) => !t.isFree).reduce((acc, t) => acc + (t.subscribersCount || 0), 0)}
            </p>
            <p className="text-[10px] text-slate-500">Active merchant stores</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <p className="text-[10px] uppercase font-bold text-slate-400">Monthly Template MRR</p>
            <p className="text-xl font-black text-emerald-400 mt-0.5 font-mono">
              ₹{templates
                .filter((t) => !t.isFree)
                .reduce((acc, t) => acc + (t.monthlyRevenue || (t.subscribersCount || 0) * t.monthlyPrice), 0)
                .toLocaleString('en-IN')}
            </p>
            <p className="text-[10px] text-slate-500">From ₹8, ₹15, ₹30/mo tiers</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
            <p className="text-[10px] uppercase font-bold text-slate-400">Avg Template ARPPU</p>
            <p className="text-xl font-black text-amber-400 mt-0.5 font-mono">₹14.80</p>
            <p className="text-[10px] text-slate-500">Per subscriber / month</p>
          </div>
        </div>

        {/* TIER FILTER TABS & SEARCH BAR */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2">
          {/* Collection Tier Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { id: 'all', label: `All (${templates.length})` },
              { id: 'free', label: 'Free Tier (3)' },
              { id: 'professional', label: 'Professional ₹8 (6)' },
              { id: 'executive', label: 'Executive ₹15 (6)' },
              { id: 'luxury', label: 'Luxury Flagship ₹30 (6)' },
            ].map((tab) => {
              const isActive = templateTierFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTemplateTierFilter(tab.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search 21 templates..."
              value={templateSearchQuery}
              onChange={(e) => setTemplateSearchQuery(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs rounded-xl border border-slate-700 bg-slate-900 text-white placeholder:text-slate-500 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
            {templateSearchQuery && (
              <button
                type="button"
                onClick={() => setTemplateSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Template Table */}
        {(() => {
          const filtered = templates.filter((tmpl) => {
            if (templateTierFilter !== 'all') {
              const tier = tmpl.collectionTier || (tmpl.isFree ? 'free' : tmpl.monthlyPrice === 8 ? 'professional' : tmpl.monthlyPrice === 15 ? 'executive' : 'luxury');
              if (tier !== templateTierFilter) return false;
            }
            if (templateSearchQuery.trim()) {
              const q = templateSearchQuery.toLowerCase();
              const matchName = tmpl.name?.toLowerCase().includes(q);
              const matchSub = tmpl.subtitle?.toLowerCase().includes(q);
              const matchId = tmpl.id?.toLowerCase().includes(q);
              if (!matchName && !matchSub && !matchId) return false;
            }
            return true;
          });

          return (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-3">Template</th>
                    <th className="py-2.5 px-3">Collection Tier</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3 text-right">Monthly Fee</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center">Active Stores</th>
                    <th className="py-2.5 px-3 text-right">Est. MRR</th>
                    <th className="py-2.5 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filtered.map((tmpl) => {
                    const tier = tmpl.collectionTier || (tmpl.isFree ? 'free' : tmpl.monthlyPrice === 8 ? 'professional' : tmpl.monthlyPrice === 15 ? 'executive' : 'luxury');

                    return (
                      <tr key={tmpl.id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                              style={{ backgroundColor: tmpl.accentColor }}
                            />
                            <div>
                              <p className="font-bold text-white text-xs">{tmpl.name}</p>
                              <p className="text-[10px] text-slate-400">{tmpl.subtitle}</p>
                            </div>
                          </div>
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              tier === 'free'
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                : tier === 'professional'
                                ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20'
                                : tier === 'executive'
                                ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                                : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                            }`}
                          >
                            {tier === 'free'
                              ? 'Free'
                              : tier === 'professional'
                              ? 'Pro (₹8/mo)'
                              : tier === 'executive'
                              ? 'Executive (₹15/mo)'
                              : 'Luxury (₹30/mo)'}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          {tmpl.isFree ? (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                              FREE TIER
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center gap-1 w-fit">
                              <Lock className="w-2.5 h-2.5" /> PAID MONTHLY
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-white text-xs">
                          {tmpl.isFree ? '₹0' : `₹${tmpl.monthlyPrice}`}
                          {!tmpl.isFree && <span className="text-[10px] text-slate-400 font-normal"> /mo</span>}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              tmpl.active
                                ? 'bg-blue-500/20 text-sky-400 border border-blue-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {tmpl.active ? 'ACTIVE' : 'DISABLED'}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-center font-mono text-slate-300">
                          {tmpl.subscribersCount || (tmpl.isFree ? 650 : 120)}
                        </td>

                        <td className="py-3 px-3 text-right font-mono font-bold text-emerald-400">
                          {tmpl.isFree
                            ? '₹0'
                            : `₹${(tmpl.monthlyRevenue || (tmpl.subscribersCount || 100) * tmpl.monthlyPrice).toLocaleString('en-IN')}`}
                        </td>

                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={() => openEditTemplateModal(tmpl)}
                            className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-bold text-slate-200 border border-slate-700 flex items-center gap-1 mx-auto transition"
                          >
                            <Edit3 className="w-3 h-3 text-indigo-400" />
                            <span>Edit</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          );
        })()}
          </div>
        )}

        {/* =========================================================================
            SECTION 2: VERIFIED PURCHASES & ACTIVE STORE ENTITLEMENTS (AUDIT TRAIL)
           ========================================================================= */}
        {activeSection === 'purchases' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Verified Multi-Tenant Template Entitlements</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Real-time list of all cryptographically verified and active template subscriptions across all merchant stores.
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-bold font-mono">
                {purchases.filter((p) => p.status === 'active').length} Active Unlocks
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900/80 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Merchant Store</th>
                    <th className="py-3 px-3">Template Unlocked</th>
                    <th className="py-3 px-3">Grant Type</th>
                    <th className="py-3 px-3">Gateway / TXN ID</th>
                    <th className="py-3 px-3 text-center">Status</th>
                    <th className="py-3 px-3">Valid Until</th>
                    <th className="py-3 px-3 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {purchases.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-500">
                        No verified purchases found.
                      </td>
                    </tr>
                  ) : (
                    purchases.map((ent: any) => (
                      <tr key={ent.id} className="hover:bg-slate-900/40 transition">
                        <td className="py-3 px-4">
                          <p className="font-bold text-white">{ent.businessName || ent.businessId}</p>
                          <p className="text-[10px] text-slate-400 font-mono">{ent.businessId}</p>
                        </td>

                        <td className="py-3 px-3">
                          <p className="font-bold text-slate-200">{ent.templateName || ent.templateId}</p>
                          <p className="text-[10px] text-slate-400 font-mono">
                            {ent.pricePaid > 0 ? `₹${ent.pricePaid}/mo` : 'Free / Promotional'}
                          </p>
                        </td>

                        <td className="py-3 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              ent.grantType === 'promotional'
                                ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                                : ent.grantType === 'admin_override'
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                            }`}
                          >
                            {ent.grantType || 'purchase'}
                          </span>
                        </td>

                        <td className="py-3 px-3">
                          <p className="text-slate-300 font-mono text-[11px]">{ent.paymentGateway || 'Gateway'}</p>
                          <p className="text-[10px] text-slate-500 font-mono truncate max-w-[140px]">
                            {ent.paymentTransactionId || 'N/A'}
                          </p>
                        </td>

                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              ent.status === 'active'
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                                : ent.status === 'expired'
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                            }`}
                          >
                            {ent.status}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-slate-300 font-mono text-[11px]">
                          {ent.expiresAt ? new Date(ent.expiresAt).toLocaleDateString('en-IN') : 'Permanent'}
                        </td>

                        <td className="py-3 px-3 text-center">
                          {ent.status === 'active' && (
                            <button
                              onClick={() => handleRevoke(ent.businessId, ent.templateId)}
                              className="px-2 py-1 rounded bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[10px] font-bold transition cursor-pointer"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* =========================================================================
            SECTION 3: SECURITY & FRAUD ALERT LOGS (TAMPER DETECTION REVIEW)
           ========================================================================= */}
        {activeSection === 'security' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <span>Tamper Detection & Suspicious Unlock Attempts</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Audit trail of unauthorized template access attempts, counterfeit signatures, or cross-tenant inspection queries.
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30 font-bold font-mono">
                {suspiciousAttempts.length} Flagged Events
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-900/80 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-3">Business ID</th>
                    <th className="py-3 px-3">Target Template</th>
                    <th className="py-3 px-4">Action & Security Reason</th>
                    <th className="py-3 px-3">Origin IP</th>
                    <th className="py-3 px-3 text-center">Severity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {suspiciousAttempts.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No suspicious attempts logged. System running securely.
                      </td>
                    </tr>
                  ) : (
                    suspiciousAttempts.map((att: any) => (
                      <tr key={att.id} className="hover:bg-slate-900/40 transition">
                        <td className="py-3 px-4 font-mono text-slate-400 text-[11px]">
                          {att.timestamp ? new Date(att.timestamp).toLocaleString('en-IN') : 'Recent'}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-white">{att.businessId}</td>
                        <td className="py-3 px-3 font-mono text-indigo-400">{att.templateId}</td>
                        <td className="py-3 px-4">
                          <p className="font-bold text-slate-200">{att.attemptedAction}</p>
                          <p className="text-[11px] text-slate-400">{att.reason}</p>
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-400 text-[11px]">{att.ipAddress || 'Internal'}</td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-black uppercase ${
                              att.severity === 'critical'
                                ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                : att.severity === 'high'
                                ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                                : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            }`}
                          >
                            {att.severity || 'high'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Template Edit Modal */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#18222D] border border-slate-700 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: editingTemplate.accentColor }}
                />
                Edit Pricing: {editingTemplate.name}
              </h3>
              <button
                onClick={() => setEditingTemplate(null)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Monthly Subscription Price (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={templateMonthlyPrice}
                  onChange={(e) => setTemplateMonthlyPrice(Math.max(0, Number(e.target.value)))}
                  className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono font-bold"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Collection Tiers: Free (₹0), Professional (₹8/mo), Executive (₹15/mo), Luxury Flagship (₹30/mo).
                </p>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <div>
                  <p className="font-bold text-white text-xs">Free / Paid Status</p>
                  <p className="text-[11px] text-slate-400">
                    {templateIsFree ? 'Free for all merchants' : 'Requires monthly paid unlock'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateIsFree(!templateIsFree)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    templateIsFree ? 'bg-emerald-600 text-white' : 'bg-amber-600 text-white'
                  }`}
                >
                  {templateIsFree ? 'Mark Paid' : 'Mark Free'}
                </button>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <div>
                  <p className="font-bold text-white text-xs">Template Availability</p>
                  <p className="text-[11px] text-slate-400">
                    {templateActive ? 'Available in merchant settings' : 'Hidden from store catalog'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTemplateActive(!templateActive)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    templateActive ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {templateActive ? 'Active' : 'Disabled'}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setEditingTemplate(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveTemplate}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold text-white shadow-lg"
              >
                Save Template Pricing
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Promotional Grant Modal */}
      {promoModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#18222D] border border-slate-700 rounded-2xl p-6 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-purple-400" />
                <span>Grant Promotional Template Unlock</span>
              </h3>
              <button
                onClick={() => setPromoModalOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {promoFeedback ? (
              <div className="p-4 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 text-xs font-bold flex items-center gap-2">
                <Check className="w-4 h-4" />
                <span>{promoFeedback}</span>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Target Business ID</label>
                  <select
                    value={promoBizId}
                    onChange={(e) => setPromoBizId(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  >
                    <option value="biz_01">biz_01 - Golden Bazaar Superstore</option>
                    <option value="biz_02">biz_02 - Sharma Electronics & Appliances</option>
                    <option value="biz_03">biz_03 - Bangalore Organic Farms & Grocery</option>
                    <option value="biz_04">biz_04 - Jaipur Heritage Silks & Textiles</option>
                    <option value="biz_05">biz_05 - Patel Hardware & Sanitary Mart</option>
                    <option value="biz_06">biz_06 - Chennai Spice Hub & Roasters</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Invoice Template to Unlock</label>
                  <select
                    value={promoTemplateId}
                    onChange={(e) => setPromoTemplateId(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  >
                    {templates
                      .filter((t) => !t.isFree)
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} (Tier: {t.collectionTier} • ₹{t.monthlyPrice}/mo)
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Duration (Days)</label>
                    <select
                      value={promoDays}
                      onChange={(e) => setPromoDays(Number(e.target.value))}
                      className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                    >
                      <option value={7}>7 Days (Trial)</option>
                      <option value={14}>14 Days (Standard)</option>
                      <option value={30}>30 Days (1 Month)</option>
                      <option value={90}>90 Days (Quarterly)</option>
                      <option value={365}>365 Days (1 Year)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">Watermark Removal</label>
                    <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400 font-bold text-center">
                      Auto-Removed
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Super Admin Audit Reason <span className="text-rose-400">*</span>
                  </label>
                  <textarea
                    rows={2}
                    placeholder="e.g. VIP onboarding gift, partner pilot program, goodwill extension..."
                    value={promoReason}
                    onChange={(e) => setPromoReason(e.target.value)}
                    className="w-full p-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    Logged permanently in system audit logs with your Super Admin signature.
                  </p>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                  <button
                    onClick={() => setPromoModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 hover:bg-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleGrantPromo}
                    disabled={promoSubmitting}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-xs font-bold text-white shadow-lg cursor-pointer"
                  >
                    {promoSubmitting ? 'Granting...' : 'Confirm & Unlock Template'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Edit Plan Modal */}
      {editingPlan && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#18222D] border border-slate-700 rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Edit {editingPlan.name} Plan Limits & Pricing</h3>
              <button
                onClick={() => setEditingPlan(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs max-h-[70vh] overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Monthly Price (₹)
                  </label>
                  <input
                    type="number"
                    value={monthlyPrice}
                    onChange={(e) => setMonthlyPrice(Number(e.target.value))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Plan Badge Text
                  </label>
                  <input
                    type="text"
                    value={planBadge}
                    onChange={(e) => setPlanBadge(e.target.value)}
                    placeholder="e.g. RECOMMENDED or PREMIUM PLAN"
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                  />
                </div>
              </div>

              {/* Enable Yearly Pricing Toggle */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-white">Enable Annual (Yearly) Pricing</p>
                    <p className="text-[11px] text-slate-400">
                      Only show annual price & savings on the subscription page when configured
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={yearlyConfigured}
                    onChange={(e) => setYearlyConfigured(e.target.checked)}
                    className="w-4 h-4 rounded"
                  />
                </div>
                {yearlyConfigured && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Yearly Price (₹/year)
                      </label>
                      <input
                        type="number"
                        value={yearlyPrice}
                        onChange={(e) => setYearlyPrice(Number(e.target.value))}
                        className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">
                        Annual Discount (%)
                      </label>
                      <input
                        type="number"
                        value={yearlyDiscountPercent}
                        onChange={(e) => setYearlyDiscountPercent(Number(e.target.value))}
                        className="w-full p-2 bg-slate-950 border border-slate-700 rounded-xl text-white font-mono"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Exact Limits Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Included Staff (Owner = 1 Free)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={includedStaff}
                    onChange={(e) => setIncludedStaff(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Base Products Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={productLimit}
                    onChange={(e) => setProductLimit(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Sales Invoices / Month
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={invoiceLimit}
                    onChange={(e) => setInvoiceLimit(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Purchase Entries / Month
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={purchaseLimit}
                    onChange={(e) => setPurchaseLimit(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    Branches Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={branchLimit}
                    onChange={(e) => setBranchLimit(Math.max(1, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    AI Requests / Month
                  </label>
                  <input
                    type="number"
                    min={0}
                    disabled={aiUnlimited}
                    value={aiLimit}
                    onChange={(e) => setAiLimit(Math.max(0, Number(e.target.value)))}
                    className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aiUnlimited}
                    onChange={(e) => setAiUnlimited(e.target.checked)}
                  />
                  <span className="font-bold text-white">Unlimited* AI</span>
                </label>
                <label className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPopular}
                    onChange={(e) => setIsPopular(e.target.checked)}
                  />
                  <span className="font-bold text-white">RECOMMENDED</span>
                </label>
                <label className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-700 flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPremium}
                    onChange={(e) => setIsPremium(e.target.checked)}
                  />
                  <span className="font-bold text-white">PREMIUM</span>
                </label>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Plan Description
                </label>
                <textarea
                  rows={2}
                  value={planDescription}
                  onChange={(e) => setPlanDescription(e.target.value)}
                  className="w-full p-2 bg-slate-900 border border-slate-700 rounded-xl text-white"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setEditingPlan(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-bold text-white shadow-lg shadow-blue-600/30 cursor-pointer"
              >
                Save Changes to Cloud
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
