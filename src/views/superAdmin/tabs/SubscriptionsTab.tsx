import React, { useState } from 'react';
import {
  CreditCard,
  CheckCircle,
  Calendar,
  X,
  Gift,
  Sparkles,
  Trash2,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { TenantBusiness } from '../../../types/superAdmin';
import {
  GrantedAccessBannerRecord,
  getGrantedAccessBanners,
  saveGrantedAccessBanner,
  dismissGrantedAccessBanner,
} from '../../../utils/ordersAndOffersEngine';

interface SubscriptionsTabProps {
  businesses: TenantBusiness[];
  onExtendTrial?: (bizId: string, days: number) => void;
}

const formatDisplayDate = (iso?: string) => {
  if (!iso) return 'N/A';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return 'N/A';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const getPlanPriceSummary = (plan: string, cycle: 'monthly' | 'yearly') => {
  const isYearly = cycle === 'yearly';
  if (plan === 'pro') {
    return isYearly ? '₹2,990 / yr' : '₹299 / mo';
  }
  if (plan === 'business' || plan === 'enterprise') {
    return isYearly ? '₹4,990 / yr' : '₹499 / mo';
  }
  if (plan === 'starter') {
    return isYearly ? '₹1,200 / yr' : '₹120 / mo';
  }
  return 'Free Trial';
};

export const SubscriptionsTab: React.FC<SubscriptionsTabProps> = ({
  businesses,
  onExtendTrial,
}) => {
  const [search, setSearch] = useState('');
  const [extendModalBiz, setExtendModalBiz] = useState<TenantBusiness | null>(null);
  const [extendDays, setExtendDays] = useState(14);

  // Direct Grant Trial / Subscription Access by Business Name or ID
  const [targetIdentifier, setTargetIdentifier] = useState('');
  const [selectedPlanTier, setSelectedPlanTier] = useState<'trial' | 'starter' | 'pro' | 'business'>('business');
  const [durationDays, setDurationDays] = useState<number>(30);
  const [customBannerText, setCustomBannerText] = useState(
    'Congratulations! Complimentary Trial / Subscription Access has been activated for your business account by VYAPARRISE Admin.'
  );
  const [grantFeedback, setGrantFeedback] = useState<string | null>(null);
  const [grantedBanners, setGrantedBanners] = useState<GrantedAccessBannerRecord[]>(() =>
    getGrantedAccessBanners()
  );

  const filtered = businesses.filter(
    (b) =>
      b.name.toLowerCase().includes(search.toLowerCase()) ||
      b.id.toLowerCase().includes(search.toLowerCase()) ||
      b.ownerName.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelectBizForGrant = (id: string, name: string) => {
    setTargetIdentifier(id);
    setGrantFeedback(`Selected "${name}" (${id}) in the Direct Access Grant form above.`);
    setTimeout(() => setGrantFeedback(null), 3000);
  };

  const handleGrantTrialOrAccess = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = targetIdentifier.trim();
    if (!raw) return;

    const matchedBiz = businesses.find(
      (b) =>
        b.id.toLowerCase() === raw.toLowerCase() ||
        b.name.toLowerCase().includes(raw.toLowerCase())
    );

    const bizId = matchedBiz ? matchedBiz.id : raw;
    const bizName = matchedBiz ? matchedBiz.name : raw;

    const planLabels: Record<'trial' | 'starter' | 'pro' | 'business', string> = {
      trial: 'VIP Free Trial Access',
      starter: 'Starter Plan Access',
      pro: 'Professional (Growth) Plan Access',
      business: 'Business Pro Plan Access',
    };

    const startIso = new Date().toISOString();
    const endIso = new Date(Date.now() + durationDays * 86400000).toISOString();

    const newRecord: GrantedAccessBannerRecord = {
      id: `grant_${Date.now()}`,
      businessId: bizId,
      businessName: bizName,
      grantedPlan: selectedPlanTier,
      grantedPlanLabel: planLabels[selectedPlanTier],
      durationDays,
      durationLabel: `${durationDays} Days Access (${formatDisplayDate(startIso)} → ${formatDisplayDate(endIso)})`,
      bannerMessage:
        customBannerText.trim() ||
        `Congratulations! ${planLabels[selectedPlanTier]} (${durationDays} Days) has been activated for ${bizName} from ${formatDisplayDate(startIso)} to ${formatDisplayDate(endIso)}.`,
      grantedBy: 'Super Admin',
      grantedAt: startIso,
      expiresAt: endIso,
      dismissed: false,
    };

    const updated = saveGrantedAccessBanner(newRecord);
    setGrantedBanners(updated);
    if (onExtendTrial && matchedBiz) {
      onExtendTrial(matchedBiz.id, durationDays);
    }
    setGrantFeedback(
      `Access granted to "${bizName}" (${bizId}) — ${planLabels[selectedPlanTier]} valid from ${formatDisplayDate(startIso)} to ${formatDisplayDate(endIso)}.`
    );
    setTimeout(() => setGrantFeedback(null), 5000);
  };

  const handleConfirmExtend = () => {
    if (extendModalBiz) {
      const startIso = new Date().toISOString();
      const endIso = new Date(Date.now() + extendDays * 86400000).toISOString();
      const newRecord: GrantedAccessBannerRecord = {
        id: `grant_${Date.now()}`,
        businessId: extendModalBiz.id,
        businessName: extendModalBiz.name,
        grantedPlan: 'trial',
        grantedPlanLabel: 'Extended Free Trial Access',
        durationDays: extendDays,
        durationLabel: `+${extendDays} Days Trial (${formatDisplayDate(startIso)} → ${formatDisplayDate(endIso)})`,
        bannerMessage: `Congratulations! Free Trial Access for ${extendModalBiz.name} has been extended for +${extendDays} days (Valid till ${formatDisplayDate(endIso)}).`,
        grantedBy: 'Super Admin',
        grantedAt: startIso,
        expiresAt: endIso,
        dismissed: false,
      };
      const updated = saveGrantedAccessBanner(newRecord);
      setGrantedBanners(updated);
      if (onExtendTrial) onExtendTrial(extendModalBiz.id, extendDays);
      setExtendModalBiz(null);
      setGrantFeedback(
        `Trial extended for ${extendModalBiz.name} (+${extendDays} days: ${formatDisplayDate(startIso)} → ${formatDisplayDate(endIso)}) & Dashboard Banner pushed!`
      );
      setTimeout(() => setGrantFeedback(null), 4000);
    }
  };

  const handleRemoveBannerGrant = (id: string) => {
    dismissGrantedAccessBanner(id);
    setGrantedBanners(getGrantedAccessBanners());
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#0984E3]" />
            <span>Customer Subscriptions, Billing Cycles &amp; Direct Access Control</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track each customer&apos;s plan, billing cycle, exact start date &amp; ending date, usage activity, and grant direct trial or plan access.
          </p>
        </div>

        <div className="text-xs font-bold text-slate-600 bg-slate-100 px-3.5 py-2 rounded-xl border border-slate-200">
          Total Subscriptions: <span className="text-slate-900 font-black">{businesses.length}</span>
        </div>
      </div>

      {/* GRANT TRIAL / SUBSCRIPTION ACCESS BY BUSINESS NAME OR ID */}
      <div className="bg-white p-5 rounded-2xl border border-blue-200 shadow-2xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-[#0984E3] flex items-center justify-center border border-blue-200">
              <Gift className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                Grant Trial / Plan Access by Business Name or Business ID
              </h2>
              <p className="text-xs text-slate-500">
                Enter or select any customer&apos;s Business Name or ID to activate access. The customer will see an English notification banner on their Dashboard with exact Start &amp; Ending dates.
              </p>
            </div>
          </div>
        </div>

        {grantFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{grantFeedback}</span>
          </div>
        )}

        <form onSubmit={handleGrantTrialOrAccess} className="grid grid-cols-1 md:grid-cols-12 gap-3 text-xs">
          <div className="md:col-span-4">
            <label className="block font-bold text-slate-700 mb-1">
              Business Name or Business ID *
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                required
                value={targetIdentifier}
                onChange={(e) => setTargetIdentifier(e.target.value)}
                placeholder="e.g. biz_01 or Golden Bazaar Superstore"
                className="flex-1 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:border-[#0984E3]"
              />
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value) setTargetIdentifier(e.target.value);
                }}
                className="px-2.5 py-2 rounded-xl bg-slate-100 border border-slate-300 text-slate-700 font-bold max-w-[135px]"
                title="Quick Pick Business"
              >
                <option value="">Select Store...</option>
                {businesses.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="md:col-span-3">
            <label className="block font-bold text-slate-700 mb-1">
              Access / Plan Tier
            </label>
            <select
              value={selectedPlanTier}
              onChange={(e) => setSelectedPlanTier(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold"
            >
              <option value="trial">VIP Free Trial Access</option>
              <option value="starter">Starter Plan Access (₹120/mo)</option>
              <option value="pro">Professional Plan Access (₹299/mo)</option>
              <option value="business">Business Plan Access (₹499/mo)</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block font-bold text-slate-700 mb-1">
              Validity Duration
            </label>
            <select
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold"
            >
              <option value={7}>7 Days Trial</option>
              <option value={14}>14 Days Trial</option>
              <option value={30}>30 Days (1 Month)</option>
              <option value={90}>90 Days (3 Months)</option>
              <option value={365}>365 Days (1 Year)</option>
            </select>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              className="w-full py-2.5 px-4 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-black text-xs shadow-sm transition cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Gift className="w-4 h-4" />
              <span>Grant Access &amp; Push Banner</span>
            </button>
          </div>

          <div className="md:col-span-12">
            <label className="block font-bold text-slate-700 mb-1">
              Customer Dashboard Notification Banner Message (English / Customer Selected Language)
            </label>
            <input
              type="text"
              value={customBannerText}
              onChange={(e) => setCustomBannerText(e.target.value)}
              placeholder="Congratulations! Complimentary Trial / Subscription Access has been activated for your business account."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900"
            />
          </div>
        </form>

        {/* Active Customer Dashboard Access Banners */}
        {grantedBanners.filter((g) => !g.dismissed).length > 0 && (
          <div className="pt-3 border-t border-slate-100 space-y-2">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block">
              Active Access Banners Currently Live on Customer Dashboards
            </span>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {grantedBanners
                .filter((g) => !g.dismissed)
                .map((g) => (
                  <div
                    key={g.id}
                    className="p-3 rounded-xl bg-blue-50/70 border border-blue-200 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-3.5 h-3.5 text-[#0984E3] shrink-0" />
                        <span className="font-black text-slate-900 truncate">
                          {g.businessName}
                        </span>
                        <span className="font-mono text-[10px] text-slate-500">
                          ({g.businessId})
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-[#0984E3] mt-0.5">
                        {g.grantedPlanLabel} • {g.durationLabel}
                      </p>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {g.bannerMessage}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveBannerGrant(g.id)}
                      className="p-1.5 rounded-lg bg-white hover:bg-rose-50 text-slate-400 hover:text-rose-600 border border-slate-200 transition cursor-pointer shrink-0"
                      title="Remove Banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Search Input */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter by business name, ID, or owner..."
          className="w-full px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#0984E3]"
        />
      </div>

      {/* Complete Customer Subscriptions, Billing Cycle (Start -> End Date) & Usage Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase font-bold tracking-wider text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5">Customer &amp; Business</th>
                <th className="py-3 px-3.5">Plan &amp; Price</th>
                <th className="py-3 px-3.5">Billing Cycle</th>
                <th className="py-3 px-3.5">Billing Period (Start Date → Ending Date)</th>
                <th className="py-3 px-3.5">Customer Usage &amp; Activity</th>
                <th className="py-3 px-3.5">Status</th>
                <th className="py-3 px-3.5 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {filtered.map((b) => {
                const endMs = b.subscriptionRenewsAt
                  ? new Date(b.subscriptionRenewsAt).getTime()
                  : Date.now() + 30 * 86400000;
                const cycleDays = b.billingCycle === 'yearly' ? 365 : 30;
                const computedStartIso =
                  b.subscriptionStartedAt ||
                  new Date(endMs - cycleDays * 86400000).toISOString();
                const computedEndIso =
                  b.subscriptionRenewsAt ||
                  new Date(Date.now() + cycleDays * 86400000).toISOString();
                const daysLeft = Math.max(
                  0,
                  Math.ceil((new Date(computedEndIso).getTime() - Date.now()) / 86400000)
                );

                const startMs = new Date(computedStartIso).getTime();
                const totalCycleMs = Math.max(86400000, new Date(computedEndIso).getTime() - startMs);
                const elapsedMs = Math.max(0, Math.min(totalCycleMs, Date.now() - startMs));
                const cycleProgressPct = Math.min(
                  100,
                  Math.max(5, Math.round((elapsedMs / totalCycleMs) * 100))
                );

                return (
                  <tr key={b.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-3.5">
                      <div className="font-black text-slate-900">{b.name}</div>
                      <div className="text-[11px] text-slate-600 font-semibold mt-0.5">
                        Owner: {b.ownerName} • {b.phone}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-[10.5px] text-slate-500 font-mono">ID: {b.id}</span>
                        <button
                          type="button"
                          onClick={() => handleSelectBizForGrant(b.id, b.name)}
                          className="text-[10px] font-bold text-[#0984E3] hover:underline cursor-pointer"
                        >
                          Select Store
                        </button>
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <span className="font-black uppercase text-[#0984E3] px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[10px] inline-block">
                        {b.plan}
                      </span>
                      <div className="text-xs font-extrabold text-slate-900 font-mono mt-1">
                        {getPlanPriceSummary(b.plan, b.billingCycle)}
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          b.billingCycle === 'yearly'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {b.billingCycle === 'yearly' ? 'Yearly (365D)' : 'Monthly (30D)'}
                      </span>
                      <div className="text-[10.5px] text-emerald-600 font-black font-mono mt-1">
                        {daysLeft} Cycle Days Left
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5 min-w-[240px]">
                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-[11px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-semibold">Start Date:</span>
                          <span className="font-mono font-black text-slate-900">
                            {formatDisplayDate(computedStartIso)}
                          </span>
                        </div>

                        {/* Visual Billing Cycle Timeline Bar */}
                        <div className="space-y-1">
                          <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9]"
                              style={{ width: `${cycleProgressPct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-[10px]">
                            <span className="text-slate-500 font-bold">{cycleProgressPct}% Elapsed</span>
                            <span className="font-mono font-extrabold text-emerald-700">
                              {daysLeft}d remaining
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 border-t border-slate-200/60 pt-1">
                          <span className="text-slate-500 font-semibold">Ending Date:</span>
                          <span className="font-mono font-black text-[#0984E3]">
                            {formatDisplayDate(computedEndIso)}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      <div className="space-y-0.5 text-[11px]">
                        <div>
                          Invoices: <strong className="font-mono text-slate-900">{b.stats.invoicesCount}</strong> •{' '}
                          Products: <strong className="font-mono text-slate-900">{b.stats.productsCount}</strong>
                        </div>
                        <div className="text-slate-500">
                          Staff: <strong>{b.stats.staffCount}</strong> • Branches:{' '}
                          <strong>{b.stats.branchesCount || 1}</strong>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3.5">
                      {b.status === 'active' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                          <CheckCircle className="w-3.5 h-3.5" /> Active
                        </span>
                      )}
                      {b.status === 'trial' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                          Trial ({b.trialStatus})
                        </span>
                      )}
                      {b.status === 'past_due' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600">
                          Past Due
                        </span>
                      )}
                      {b.status === 'suspended' && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600">
                          Suspended
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-3.5 text-center">
                      <button
                        onClick={() => setExtendModalBiz(b)}
                        className="px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0984E3] border border-blue-200 text-[11px] font-bold transition inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Calendar className="w-3 h-3" />
                        <span>Extend / Grant</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Extend Trial Modal */}
      {extendModalBiz && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Extend Subscription / Trial Access</h3>
              <button
                onClick={() => setExtendModalBiz(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Extend access period for{' '}
              <span className="font-bold text-slate-900">{extendModalBiz.name}</span> (
              <span className="font-mono">{extendModalBiz.id}</span>) and show an English notification banner on their Dashboard.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Days to Grant:
              </label>
              <select
                value={extendDays}
                onChange={(e) => setExtendDays(Number(e.target.value))}
                className="w-full py-2 px-3 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 font-bold"
              >
                <option value={7}>+7 Days</option>
                <option value={14}>+14 Days (Standard)</option>
                <option value={30}>+30 Days (1 Month)</option>
              </select>
            </div>

            <div className="p-2.5 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-slate-700 flex items-center justify-between">
              <span>New Validity:</span>
              <span className="font-mono font-black text-[#0984E3] flex items-center gap-1">
                {formatDisplayDate(new Date().toISOString())} <ArrowRight className="w-3 h-3" />{' '}
                {formatDisplayDate(new Date(Date.now() + extendDays * 86400000).toISOString())}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                onClick={() => setExtendModalBiz(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmExtend}
                className="px-4 py-1.5 rounded-lg bg-[#0984E3] hover:bg-blue-600 text-xs font-bold text-white"
              >
                Grant Access &amp; Notify
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
