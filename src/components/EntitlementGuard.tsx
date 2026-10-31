import React, { useState, useEffect } from 'react';
import {
  Lock,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  CheckCircle2,
  FileCheck2,
  GitBranch,
  TrendingUp,
  ScanLine,
  MessageSquare,
  Palette,
  Users,
} from 'lucide-react';
import { EntitlementFeature, FEATURE_METADATA } from '../types/entitlement';
import { checkClientEntitlement, syncUserCustomClaims } from '../services/entitlementClient';
import { useShop } from '../context/ShopContext';

interface EntitlementGuardProps {
  feature: EntitlementFeature;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onUpgradeClick?: () => void;
}

export const EntitlementGuard: React.FC<EntitlementGuardProps> = ({
  feature,
  children,
  fallback,
  onUpgradeClick,
}) => {
  const { business, setActiveView } = useShop();
  const [entitled, setEntitled] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);

  const meta = FEATURE_METADATA[feature];

  useEffect(() => {
    // Check local client entitlement immediately
    const check = checkClientEntitlement(feature, null, business.plan);
    setEntitled(check.allowed);

    // Optionally re-sync claims from server in the background
    syncUserCustomClaims().then((claims) => {
      if (claims) {
        const syncedCheck = checkClientEntitlement(feature, claims, business.plan);
        setEntitled(syncedCheck.allowed);
      }
    });
  }, [feature, business.plan]);

  if (entitled) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  const handleUpgrade = () => {
    if (onUpgradeClick) {
      onUpgradeClick();
    } else {
      setActiveView('settings');
    }
  };

  const getFeatureIcon = () => {
    switch (feature) {
      case 'ai_usage':
        return <Sparkles className="w-8 h-8 text-[#0984E3]" />;
      case 'gst_filing':
        return <FileCheck2 className="w-8 h-8 text-[#0984E3]" />;
      case 'multi_branch':
        return <GitBranch className="w-8 h-8 text-[#0984E3]" />;
      case 'advanced_reports':
        return <TrendingUp className="w-8 h-8 text-[#0984E3]" />;
      case 'barcode_scan':
        return <ScanLine className="w-8 h-8 text-[#0984E3]" />;
      case 'whatsapp_reminders':
        return <MessageSquare className="w-8 h-8 text-[#0984E3]" />;
      case 'custom_branding':
        return <Palette className="w-8 h-8 text-[#0984E3]" />;
      case 'multi_user_rbac':
        return <Users className="w-8 h-8 text-[#0984E3]" />;
      default:
        return <Lock className="w-8 h-8 text-[#0984E3]" />;
    }
  };

  const planDisplayName = {
    starter: 'Starter Retail',
    business: 'Business Pro',
    pro: 'Enterprise Scale',
    enterprise: 'Custom Enterprise',
    free: 'Free Starter',
  }[meta?.minPlan || 'starter'];

  return (
    <div className="w-full max-w-3xl mx-auto my-8 p-8 bg-white dark:bg-[#182026] border border-slate-200 dark:border-slate-800 rounded-3xl shadow-xl text-center flex flex-col items-center">
      {/* Icon Badge */}
      <div className="w-16 h-16 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-100 dark:border-blue-900/50 flex items-center justify-center mb-5 shadow-xs">
        {getFeatureIcon()}
      </div>

      {/* Plan Tag */}
      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/60 text-[#0984E3] dark:text-[#00CEC9] text-xs font-bold tracking-wide uppercase mb-3">
        <Lock className="w-3.5 h-3.5" />
        <span>Included in {planDisplayName} Plan</span>
      </div>

      {/* Feature Title & Description */}
      <h2 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight mb-2">
        {meta?.title || 'Advanced SaaS Feature'}
      </h2>
      <p className="text-sm text-slate-600 dark:text-slate-400 max-w-xl leading-relaxed mb-6">
        {meta?.description || 'Upgrade your subscription tier to unlock this professional capability and accelerate your business growth.'}
      </p>

      {/* Feature Perks Checklist */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full max-w-lg mb-8 text-left text-xs font-medium text-slate-700 dark:text-slate-300">
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Priority server processing</span>
        </div>
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>GST compliance & audit trail</span>
        </div>
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Multi-device real-time sync</span>
        </div>
        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
          <span>Dedicated priority support</span>
        </div>
      </div>

      {/* Action CTA */}
      <button
        onClick={handleUpgrade}
        className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#0984E3] to-[#0770C2] hover:from-[#0770C2] hover:to-[#055b9e] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-blue-500/25 active:scale-95 transition"
      >
        <span>Upgrade to {planDisplayName}</span>
        <ArrowRight className="w-4 h-4" />
      </button>
      <span className="text-[11px] text-slate-500 mt-2">
        Instant activation • 14-day risk-free money back guarantee
      </span>
    </div>
  );
};

/**
 * Inline alert banner for section-level locking
 */
export const EntitlementBanner: React.FC<{
  feature: EntitlementFeature;
  compact?: boolean;
}> = ({ feature, compact = false }) => {
  const { business, setActiveView } = useShop();
  const [entitled, setEntitled] = useState<boolean>(true);

  useEffect(() => {
    const check = checkClientEntitlement(feature, null, business.plan);
    setEntitled(check.allowed);
  }, [feature, business.plan]);

  if (entitled) return null;

  const meta = FEATURE_METADATA[feature];
  const planDisplayName = {
    starter: 'Starter Retail',
    business: 'Business Pro',
    pro: 'Enterprise Scale',
    enterprise: 'Custom Enterprise',
    free: 'Free Starter',
  }[meta?.minPlan || 'starter'];

  if (compact) {
    return (
      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800/50 flex items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <Lock className="w-4 h-4 text-[#0984E3] shrink-0" />
          <span className="text-slate-700 dark:text-slate-300">
            <strong>{meta?.title}</strong> requires <strong>{planDisplayName}</strong>.
          </span>
        </div>
        <button
          onClick={() => setActiveView('settings')}
          className="text-xs font-bold text-[#0984E3] hover:underline shrink-0"
        >
          Upgrade Plan →
        </button>
      </div>
    );
  }

  return (
    <div className="my-4 p-4 rounded-2xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900/50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/60 text-[#0984E3]">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>{meta?.title}</span>
            <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-900/80 text-blue-700 dark:text-blue-300">
              {planDisplayName}
            </span>
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            {meta?.description}
          </p>
        </div>
      </div>
      <button
        onClick={() => setActiveView('settings')}
        className="px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold shrink-0 transition"
      >
        View Pricing & Upgrade
      </button>
    </div>
  );
};
