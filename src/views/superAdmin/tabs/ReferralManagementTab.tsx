import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Share2,
  Sliders,
  CheckCircle2,
  XCircle,
  PauseCircle,
  Wallet,
  History,
  Download,
  RefreshCw,
  Edit3,
  AlertTriangle,
  ShieldCheck,
  Search,
  RotateCcw,
  ArrowRight,
  Info,
  X,
} from 'lucide-react';
import {
  REFERRAL_COMMISSION_STATUS_LABELS,
  ReferralAnalyticsSummary,
  ReferralAuditLog,
  ReferralCommissionStatus,
  ReferralConfiguration,
  ReferralRelationship,
  ReferralReward,
  calculateOneTimeReferralReward,
  calculateOverrideDiff,
} from '../../../shared/referralEngine';

interface ReferralManagementTabProps {
  authToken: string | null;
}

type SubTab = 'ledger' | 'config' | 'payouts' | 'audit';

const STATUS_BADGE_CLASSES: Record<ReferralCommissionStatus, string> = {
  awaiting_first_purchase: 'bg-slate-100 text-slate-700 border-slate-200',
  pending_verification: 'bg-amber-50 text-amber-800 border-amber-200',
  commission_generated: 'bg-sky-50 text-sky-800 border-sky-200',
  under_review: 'bg-orange-50 text-orange-800 border-orange-200',
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  payout_pending: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  paid: 'bg-green-100 text-green-800 border-green-300',
  reversed_adjusted: 'bg-purple-50 text-purple-800 border-purple-200',
};

const ALL_PLANS = [
  { id: 'starter', label: 'Starter Retail' },
  { id: 'business', label: 'Business Pro' },
  { id: 'pro', label: 'Enterprise Scale' },
  { id: 'enterprise', label: 'Custom Enterprise' },
];

const fmtInr = (val: number) =>
  `₹${(Number.isFinite(val) ? val : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const ReferralManagementTab: React.FC<ReferralManagementTabProps> = ({ authToken }) => {
  const [subTab, setSubTab] = useState<SubTab>('ledger');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [config, setConfig] = useState<ReferralConfiguration | null>(null);
  const [configDraft, setConfigDraft] = useState<ReferralConfiguration | null>(null);
  const [configReason, setConfigReason] = useState('');
  const [analytics, setAnalytics] = useState<ReferralAnalyticsSummary | null>(null);
  const [relationships, setRelationships] = useState<ReferralRelationship[]>([]);
  const [rewards, setRewards] = useState<ReferralReward[]>([]);
  const [payoutHistory, setPayoutHistory] = useState<ReferralReward[]>([]);
  const [auditLogs, setAuditLogs] = useState<ReferralAuditLog[]>([]);

  // Filters
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [referralCodeFilter, setReferralCodeFilter] = useState('');
  const [referrerFilter, setReferrerFilter] = useState('');
  const [referredFilter, setReferredFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');

  // Override Modal State
  const [overrideTarget, setOverrideTarget] = useState<ReferralReward | null>(null);
  const [ovPercentage, setOvPercentage] = useState('');
  const [ovFixedBonus, setOvFixedBonus] = useState('');
  const [ovManualBonus, setOvManualBonus] = useState('');
  const [ovManualAdjustment, setOvManualAdjustment] = useState('');
  const [ovReason, setOvReason] = useState('');

  // Status Action Modal State (Reject / Hold / Refund Reversal)
  const [actionModal, setActionModal] = useState<{
    reward: ReferralReward;
    action: 'reject' | 'hold' | 'reverse_refund';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [refundAmountInput, setRefundAmountInput] = useState('');

  // Manual Payout Modal State
  const [payoutTarget, setPayoutTarget] = useState<ReferralReward | null>(null);
  const [payoutReference, setPayoutReference] = useState('');
  const [payoutDate, setPayoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payoutMethod, setPayoutMethod] = useState('UPI Transfer (Manual)');
  const [payoutNotes, setPayoutNotes] = useState('');

  const buildQueryParams = useCallback(() => {
    const params = new URLSearchParams();
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (referralCodeFilter.trim()) params.set('referralCode', referralCodeFilter.trim());
    if (referrerFilter.trim()) params.set('referrerQuery', referrerFilter.trim());
    if (referredFilter.trim()) params.set('referredQuery', referredFilter.trim());
    if (statusFilter !== 'all') params.set('commissionStatus', statusFilter);
    if (planFilter !== 'all') params.set('subscriptionPlan', planFilter);
    return params.toString();
  }, [dateFrom, dateTo, referralCodeFilter, referrerFilter, referredFilter, statusFilter, planFilter]);

  const fetchOverview = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    try {
      const qs = buildQueryParams();
      const res = await fetch(`/api/super-admin/referrals/overview${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load referral management data.');
      }
      setConfig(data.config);
      setConfigDraft(data.config);
      setAnalytics(data.analytics);
      setRelationships(data.relationships || []);
      setRewards(data.rewards || []);
      setPayoutHistory(data.payoutHistory || []);
      setAuditLogs(data.auditLogs || []);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Unable to fetch referral data.' });
    } finally {
      setLoading(false);
    }
  }, [authToken, buildQueryParams]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const livePreviewCalc = useMemo(() => {
    if (!configDraft) return null;
    return calculateOneTimeReferralReward(
      499,
      configDraft.commissionPercentage,
      configDraft.fixedBonusAmount
    );
  }, [configDraft]);

  const overrideDiff = useMemo(() => {
    if (!overrideTarget) return null;
    return calculateOverrideDiff(overrideTarget, {
      commissionPercentage: ovPercentage === '' ? undefined : Number(ovPercentage),
      fixedBonusAmount: ovFixedBonus === '' ? undefined : Number(ovFixedBonus),
      manualBonus: ovManualBonus === '' ? undefined : Number(ovManualBonus),
      manualAdjustment: ovManualAdjustment === '' ? undefined : Number(ovManualAdjustment),
      reason: ovReason,
    });
  }, [overrideTarget, ovPercentage, ovFixedBonus, ovManualBonus, ovManualAdjustment, ovReason]);

  const openOverrideModal = (rw: ReferralReward) => {
    setOverrideTarget(rw);
    setOvPercentage(String(rw.currentCommissionPercentage));
    setOvFixedBonus(String(rw.currentFixedBonus));
    setOvManualBonus(String(rw.manualBonus));
    setOvManualAdjustment(String(rw.manualAdjustment));
    setOvReason('');
  };

  const handleSaveGlobalConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configDraft || !authToken) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch('/api/super-admin/referrals/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          ...configDraft,
          reason: configReason.trim() || 'Super Admin updated global referral configuration.',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save referral configuration.');
      }
      setConfigReason('');
      setBanner({
        type: 'success',
        text: `Global referral configuration saved (v${data.config.version}). Existing approved and paid commissions remain untouched.`,
      });
      await fetchOverview();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Could not update configuration.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveOverride = async () => {
    if (!overrideTarget || !overrideDiff?.valid || !authToken) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/super-admin/referrals/rewards/${encodeURIComponent(overrideTarget.rewardId)}/override`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            commissionPercentage: Number(ovPercentage),
            fixedBonusAmount: Number(ovFixedBonus),
            manualBonus: Number(ovManualBonus),
            manualAdjustment: Number(ovManualAdjustment),
            reason: ovReason.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Override failed.');
      }
      setOverrideTarget(null);
      setBanner({
        type: 'success',
        text: `Commission override saved for ${overrideTarget.referrerName} (New total: ${fmtInr(
          data.reward.finalCommissionAmount
        )}) and recorded in Audit Log.`,
      });
      await fetchOverview();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Override failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (
    reward: ReferralReward,
    action: 'approve' | 'payout_pending',
    reason: string
  ) => {
    if (!authToken) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/super-admin/referrals/rewards/${encodeURIComponent(reward.rewardId)}/status`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({ action, reason }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Status transition failed.');
      }
      setBanner({
        type: 'success',
        text: `Updated ${reward.rewardId} status to "${
          REFERRAL_COMMISSION_STATUS_LABELS[data.reward.commissionStatus as ReferralCommissionStatus]
        }".`,
      });
      await fetchOverview();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Status update failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitActionModal = async () => {
    if (!actionModal || !authToken) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/super-admin/referrals/rewards/${encodeURIComponent(actionModal.reward.rewardId)}/status`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            action: actionModal.action,
            reason: actionReason.trim(),
            refundedEligibleAmount:
              actionModal.action === 'reverse_refund' && refundAmountInput
                ? Number(refundAmountInput)
                : undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Action failed.');
      }
      setActionModal(null);
      setActionReason('');
      setRefundAmountInput('');
      setBanner({
        type: 'success',
        text: `Updated reward ${data.reward.rewardId} (${REFERRAL_COMMISSION_STATUS_LABELS[data.reward.commissionStatus as ReferralCommissionStatus]}). Audit log entry recorded.`,
      });
      await fetchOverview();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Action failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleRecordManualPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutTarget || !authToken) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/super-admin/referrals/rewards/${encodeURIComponent(payoutTarget.rewardId)}/payout`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            payoutReference: payoutReference.trim(),
            payoutDate,
            payoutMethod,
            payoutNotes: payoutNotes.trim(),
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to record manual payout.');
      }
      setPayoutTarget(null);
      setPayoutReference('');
      setPayoutNotes('');
      setBanner({
        type: 'success',
        text: `Manual payout recorded for ${payoutTarget.referrerName} (${fmtInr(
          data.reward.finalCommissionAmount
        )}, Ref: ${data.reward.payoutReference}).`,
      });
      await fetchOverview();
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Payout recording failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleExportCsv = async () => {
    if (!authToken) return;
    try {
      const qs = buildQueryParams();
      const res = await fetch(`/api/super-admin/referrals/export${qs ? `?${qs}` : ''}`, {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error('CSV export failed.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vyaparrise_referrals_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: any) {
      setBanner({ type: 'error', text: err.message || 'Failed to export CSV.' });
    }
  };

  return (
    <div className="space-y-5 font-sans">
      {/* Top Header */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center">
              <Share2 className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-[#1E272E] tracking-tight">
                One-Time Referral &amp; Commission Management
              </h2>
              <p className="text-xs text-slate-500">
                Strictly ONE-TIME commission on first verified paid subscription (excl. GST). Default:{' '}
                <strong className="text-[#0984E3]">
                  {config?.commissionPercentage ?? 10}% + ₹{config?.fixedBonusAmount ?? 100} Fixed Bonus
                </strong>
                . Renewals never trigger repeat payouts.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV Report
          </button>
        </div>
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs font-bold ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="p-1 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 11-Metric Analytics KPI Grid */}
      {analytics && (
        <div className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3">
          {[
            { label: 'Total Referrers', value: String(analytics.totalReferrers), tone: 'text-[#1E272E]' },
            { label: 'Referred Signups', value: String(analytics.totalReferredRegistrations), tone: 'text-[#0984E3]' },
            {
              label: 'First Paid Conversions',
              value: `${analytics.totalFirstPaidConversions} (${analytics.conversionRatePercent}%)`,
              tone: 'text-[#16A34A]',
            },
            { label: 'Percentage Comm.', value: fmtInr(analytics.totalPercentageCommission), tone: 'text-[#1E272E]' },
            { label: 'Fixed Bonuses', value: fmtInr(analytics.totalFixedBonuses), tone: 'text-[#1E272E]' },
            { label: 'Manual Adjustments', value: fmtInr(analytics.totalManualAdjustments), tone: 'text-indigo-700' },
            { label: 'Pending Liability', value: fmtInr(analytics.pendingLiabilityAmount), tone: 'text-[#F59E0B]' },
            { label: 'Approved Ready', value: fmtInr(analytics.approvedCommissionAmount), tone: 'text-[#0984E3]' },
            { label: 'Total Paid Out', value: fmtInr(analytics.totalPaidCommissionAmount), tone: 'text-[#16A34A]' },
            { label: 'Reversed / Adjusted', value: fmtInr(analytics.reversedCommissionAmount), tone: 'text-[#DC2626]' },
            {
              label: 'Program Status',
              value: config?.programEnabled ? 'ACTIVE' : 'PAUSED',
              tone: config?.programEnabled ? 'text-[#16A34A]' : 'text-[#DC2626]',
            },
            {
              label: 'Active Formula',
              value: `${config?.commissionPercentage ?? 10}% + ₹${config?.fixedBonusAmount ?? 100}`,
              tone: 'text-[#0984E3]',
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 shadow-2xs"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                {kpi.label}
              </p>
              <p className={`text-base font-extrabold mt-1 tabular-nums ${kpi.tone}`}>{kpi.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Sub-Navigation */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E2E8F0] pb-2">
        {[
          { id: 'ledger' as SubTab, label: `Commissions & Overrides (${rewards.length})`, icon: ShieldCheck },
          { id: 'config' as SubTab, label: 'Global Referral Configuration', icon: Sliders },
          { id: 'payouts' as SubTab, label: `Payout History (${payoutHistory.length})`, icon: Wallet },
          { id: 'audit' as SubTab, label: `Immutable Audit Log (${auditLogs.length})`, icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                active
                  ? 'bg-[#0984E3] text-white shadow-xs'
                  : 'bg-white border border-[#E2E8F0] text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================================================================= */}
      {/* TAB 1: COMMISSIONS LEDGER & OVERRIDES                             */}
      {/* ================================================================= */}
      {subTab === 'ledger' && (
        <div className="space-y-4">
          {/* Filters Bar */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7 gap-2.5 text-xs">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA] text-slate-800"
              title="From Date"
            />
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA] text-slate-800"
              title="To Date"
            />
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={referralCodeFilter}
                onChange={(e) => setReferralCodeFilter(e.target.value)}
                placeholder="Referral Code..."
                className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA]"
              />
            </div>
            <input
              type="text"
              value={referrerFilter}
              onChange={(e) => setReferrerFilter(e.target.value)}
              placeholder="Referrer name / biz..."
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA]"
            />
            <input
              type="text"
              value={referredFilter}
              onChange={(e) => setReferredFilter(e.target.value)}
              placeholder="Referred user / biz..."
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA]"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA] font-semibold"
            >
              <option value="all">All Commission Statuses</option>
              {(Object.keys(REFERRAL_COMMISSION_STATUS_LABELS) as ReferralCommissionStatus[]).map((st) => (
                <option key={st} value={st}>
                  {REFERRAL_COMMISSION_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-2.5 py-2 rounded-lg border border-[#E2E8F0] bg-[#F5F6FA] font-semibold"
            >
              <option value="all">All Plans</option>
              {ALL_PLANS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Rewards Table */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#1E272E]">
                One-Time Referral Rewards &amp; Overrides
              </h3>
              <span className="text-[11px] font-semibold text-slate-500">
                Showing {rewards.length} commission record(s) • {relationships.length} tracked registration(s)
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F5F6FA] text-slate-600 border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">Referrer / Code</th>
                    <th className="py-2.5 px-3 font-bold">Referred User &amp; Plan</th>
                    <th className="py-2.5 px-3 font-bold text-right">Eligible Amt (Excl. GST)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Breakdown (% + Fixed + Adj)</th>
                    <th className="py-2.5 px-3 font-bold text-right">Final Reward</th>
                    <th className="py-2.5 px-3 font-bold">Status &amp; Payout</th>
                    <th className="py-2.5 px-3 font-bold text-right">Super Admin Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rewards.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        No referral commission records match the current filters.
                      </td>
                    </tr>
                  ) : (
                    rewards.map((rw) => (
                      <tr key={rw.rewardId} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#1E272E]">{rw.referrerName}</div>
                          <div className="text-[11px] text-slate-500">{rw.referrerBusinessName}</div>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded bg-blue-50 text-[#0984E3] font-mono text-[10px] font-bold border border-blue-100">
                            {rw.referralCode}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-[#1E272E]">{rw.referredDisplayName}</div>
                          <div className="text-[11px] text-slate-500">{rw.referredBusinessName}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5 font-mono">
                            Plan: {rw.subscriptionPlan.toUpperCase()} ({rw.billingCycle}) • {rw.eligiblePaymentId}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="font-bold text-[#1E272E]">
                            {fmtInr(rw.eligibleSubscriptionAmount)}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            GST excl: {fmtInr(rw.gstAmountExcluded)}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div>
                            {rw.currentCommissionPercentage}% ={' '}
                            <span className="font-semibold">{fmtInr(rw.percentageCommission)}</span>
                          </div>
                          <div>
                            Fixed Bonus: <span className="font-semibold">{fmtInr(rw.currentFixedBonus)}</span>
                          </div>
                          {(rw.manualBonus !== 0 || rw.manualAdjustment !== 0) && (
                            <div className="text-[10px] text-indigo-700 font-bold">
                              Manual: {fmtInr(rw.manualBonus + rw.manualAdjustment)}
                            </div>
                          )}
                          {rw.isOverridden && (
                            <div className="text-[10px] text-amber-700 font-semibold mt-0.5">
                              Orig: {fmtInr(rw.originalCalculatedTotal)} (Overridden)
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right tabular-nums">
                          <div className="text-sm font-extrabold text-[#16A34A]">
                            {fmtInr(rw.finalCommissionAmount)}
                          </div>
                          <div className="text-[10px] text-slate-400">One-Time Only</div>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                              STATUS_BADGE_CLASSES[rw.commissionStatus]
                            }`}
                          >
                            {REFERRAL_COMMISSION_STATUS_LABELS[rw.commissionStatus]}
                          </span>
                          {rw.payoutReference && (
                            <div className="text-[10px] font-mono text-emerald-700">
                              Ref: {rw.payoutReference}
                            </div>
                          )}
                          {rw.rejectionReason && (
                            <div className="text-[10px] text-rose-600 max-w-[180px]">
                              Reason: {rw.rejectionReason}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {rw.commissionStatus !== 'paid' && (
                              <button
                                type="button"
                                onClick={() => openOverrideModal(rw)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold cursor-pointer"
                                title="Edit Percentage, Fixed Bonus, or Manual Adjustment"
                              >
                                <Edit3 className="w-3 h-3" />
                                Override
                              </button>
                            )}

                            {(rw.commissionStatus === 'commission_generated' ||
                              rw.commissionStatus === 'pending_verification' ||
                              rw.commissionStatus === 'under_review') && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  handleQuickStatus(rw, 'approve', 'Verified eligible first paid subscription.')
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                Approve
                              </button>
                            )}

                            {rw.commissionStatus === 'approved' && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() =>
                                  handleQuickStatus(rw, 'payout_pending', 'Queued for manual payout settlement.')
                                }
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer"
                              >
                                Payout Pending
                              </button>
                            )}

                            {(rw.commissionStatus === 'approved' ||
                              rw.commissionStatus === 'payout_pending') && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayoutTarget(rw);
                                  setPayoutReference('');
                                  setPayoutNotes('');
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Wallet className="w-3 h-3" />
                                Record Payout
                              </button>
                            )}

                            {rw.commissionStatus !== 'paid' && rw.commissionStatus !== 'rejected' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModal({ reward: rw, action: 'hold' });
                                    setActionReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                                >
                                  <PauseCircle className="w-3 h-3" />
                                  Hold
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModal({ reward: rw, action: 'reject' });
                                    setActionReason('');
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
                                >
                                  <XCircle className="w-3 h-3" />
                                  Reject
                                </button>
                              </>
                            )}

                            {rw.commissionStatus !== 'reversed_adjusted' &&
                              rw.commissionStatus !== 'rejected' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModal({ reward: rw, action: 'reverse_refund' });
                                    setActionReason('');
                                    setRefundAmountInput(String(rw.eligibleSubscriptionAmount));
                                  }}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-bold cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  Refund Adj.
                                </button>
                              )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending / Awaiting First Purchase Registrations */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-3">
            <h3 className="text-sm font-extrabold text-[#1E272E]">
              Locked Referral Registrations ({relationships.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-[#F5F6FA] text-slate-600 border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2 px-3 font-bold">Referral Code</th>
                    <th className="py-2 px-3 font-bold">Referrer</th>
                    <th className="py-2 px-3 font-bold">Referred User</th>
                    <th className="py-2 px-3 font-bold">Registered On</th>
                    <th className="py-2 px-3 font-bold">One-Time Lock</th>
                    <th className="py-2 px-3 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {relationships.map((rel) => (
                    <tr key={rel.referralId}>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">{rel.referralCode}</td>
                      <td className="py-2.5 px-3 font-semibold text-[#1E272E]">
                        {rel.referrerName}{' '}
                        <span className="text-slate-400 font-normal">({rel.referrerBusinessName})</span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-[#1E272E]">
                        {rel.referredDisplayName}{' '}
                        <span className="text-slate-400 font-normal">({rel.referredBusinessName})</span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">
                        {new Date(rel.registrationDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {rel.commissionGenerated ? '1x Reward Issued (Locked)' : 'Locked — Eligible for 1st Paid Plan'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-md border text-[10px] font-bold ${
                            STATUS_BADGE_CLASSES[rel.referralStatus]
                          }`}
                        >
                          {REFERRAL_COMMISSION_STATUS_LABELS[rel.referralStatus]}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: GLOBAL REFERRAL CONFIGURATION                              */}
      {/* ================================================================= */}
      {subTab === 'config' && configDraft && (
        <form
          onSubmit={handleSaveGlobalConfig}
          className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#E2E8F0] pb-4">
            <div>
              <h3 className="text-base font-extrabold text-[#1E272E]">
                Global One-Time Referral Commission Settings (v{configDraft.version})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Changes apply to future referrals. Already approved and paid commissions are NEVER silently altered.
              </p>
            </div>
            <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F5F6FA] cursor-pointer">
              <input
                type="checkbox"
                checked={configDraft.programEnabled}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, programEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#0984E3]"
              />
              <span className="text-xs font-extrabold text-[#1E272E]">
                {configDraft.programEnabled ? 'Program Enabled' : 'Program Paused'}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Commission Percentage (%)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="100"
                value={configDraft.commissionPercentage}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    commissionPercentage: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-bold text-[#1E272E]"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default: 10% on eligible first plan amount</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Fixed Referral Bonus (₹ INR)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                max="100000"
                value={configDraft.fixedBonusAmount}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    fixedBonusAmount: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-bold text-[#1E272E]"
              />
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {[100, 200, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setConfigDraft({ ...configDraft, fixedBonusAmount: preset })}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border cursor-pointer ${
                      configDraft.fixedBonusAmount === preset
                        ? 'bg-[#0984E3] text-white border-[#0984E3]'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    ₹{preset}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Min. Eligible Subscription Amount (₹ Excl. GST)
              </label>
              <input
                type="number"
                step="1"
                min="0"
                value={configDraft.minimumEligibleSubscriptionAmount}
                onChange={(e) =>
                  setConfigDraft({
                    ...configDraft,
                    minimumEligibleSubscriptionAmount: Number(e.target.value),
                  })
                }
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-bold text-[#1E272E]"
              />
              <p className="text-[11px] text-slate-400 mt-1">Orders below this taxable amount are ineligible</p>
            </div>
          </div>

          {/* Live Formula Preview Box */}
          {livePreviewCalc && (
            <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Info className="w-4 h-4 text-[#0984E3] mt-0.5 shrink-0" />
                <div className="text-xs text-slate-700">
                  <p className="font-extrabold text-[#1E272E]">
                    Live Example Preview (First Paid Plan = ₹499.00 Excl. GST)
                  </p>
                  <p className="mt-0.5">
                    Percentage ({livePreviewCalc.commissionPercentage}%):{' '}
                    <strong>{fmtInr(livePreviewCalc.percentageCommission)}</strong> + Fixed Bonus:{' '}
                    <strong>{fmtInr(livePreviewCalc.fixedBonusAmount)}</strong> ={' '}
                    <strong className="text-[#16A34A] text-sm">{fmtInr(livePreviewCalc.totalReward)}</strong>{' '}
                    (One-Time Only)
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Eligible Plans + Rules */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Eligible First-Subscription Plans
              </label>
              <div className="grid grid-cols-2 gap-2">
                {ALL_PLANS.map((plan) => {
                  const checked = configDraft.eligibleSubscriptionPlans.includes(plan.id);
                  return (
                    <label
                      key={plan.id}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        checked
                          ? 'bg-blue-50/60 border-[#0984E3] text-[#1E272E]'
                          : 'bg-white border-[#E2E8F0] text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...configDraft.eligibleSubscriptionPlans, plan.id]
                            : configDraft.eligibleSubscriptionPlans.filter((id) => id !== plan.id);
                          setConfigDraft({ ...configDraft, eligibleSubscriptionPlans: next });
                        }}
                        className="accent-[#0984E3]"
                      />
                      <span>{plan.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Commission Approval Mode
                </label>
                <select
                  value={configDraft.commissionApprovalMode}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      commissionApprovalMode: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  <option value="manual_approval">Super Admin Manual Approval (Recommended)</option>
                  <option value="auto_approve_verified">Auto-Approve Verified Paid Subscriptions</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Policy for Pending Referrals on Config Edit
                </label>
                <select
                  value={configDraft.pendingReferralPolicyOnConfigChange}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      pendingReferralPolicyOnConfigChange: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  <option value="preserve_snapshot">Preserve Original Snapshot (Safest)</option>
                  <option value="apply_new_to_pending_only">Apply New Terms to Unapproved Pending Only</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Partial Refund Commission Policy
                </label>
                <select
                  value={configDraft.partialRefundPolicy}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      partialRefundPolicy: e.target.value as any,
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold"
                >
                  <option value="recalculate_proportionally">Recalculate Proportionally</option>
                  <option value="reverse_percentage_only">Reverse Percentage Only</option>
                  <option value="full_reversal">Full Commission Reversal</option>
                  <option value="manual_review">Flag for Super Admin Manual Review</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Min. Payout Threshold (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={configDraft.payoutSettings.minimumPayoutThreshold}
                  onChange={(e) =>
                    setConfigDraft({
                      ...configDraft,
                      payoutSettings: {
                        ...configDraft.payoutSettings,
                        minimumPayoutThreshold: Number(e.target.value),
                      },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold"
                />
              </div>
            </div>
          </div>

          {/* Campaign Dates & Reason */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Campaign Start Date (Optional)
              </label>
              <input
                type="date"
                value={configDraft.campaignStartDate || ''}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, campaignStartDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Campaign End Date (Optional)
              </label>
              <input
                type="date"
                value={configDraft.campaignEndDate || ''}
                onChange={(e) =>
                  setConfigDraft({ ...configDraft, campaignEndDate: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Audit Reason for Config Change
              </label>
              <input
                type="text"
                value={configReason}
                onChange={(e) => setConfigReason(e.target.value)}
                placeholder="e.g. Festive bonus increase to ₹200"
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => config && setConfigDraft(config)}
              className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Reset Changes
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving Configuration...' : 'Save Global Referral Configuration'}
            </button>
          </div>
        </form>
      )}

      {/* ================================================================= */}
      {/* TAB 3: PAYOUT HISTORY                                             */}
      {/* ================================================================= */}
      {subTab === 'payouts' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-[#E2E8F0]">
            <h3 className="text-sm font-extrabold text-[#1E272E]">
              Verified Manual Payout Settlement History
            </h3>
            <p className="text-[11px] text-slate-500">
              All payouts are verified and recorded manually by Super Admin with UTR / bank reference traceability.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#F5F6FA] text-slate-600 border-b border-[#E2E8F0]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">Reward ID</th>
                  <th className="py-2.5 px-3 font-bold">Referrer</th>
                  <th className="py-2.5 px-3 font-bold text-right">Paid Amount</th>
                  <th className="py-2.5 px-3 font-bold">Payout Reference / UTR</th>
                  <th className="py-2.5 px-3 font-bold">Method &amp; Date</th>
                  <th className="py-2.5 px-3 font-bold">Recorded By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payoutHistory.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No payouts recorded yet.
                    </td>
                  </tr>
                ) : (
                  payoutHistory.map((p) => (
                    <tr key={p.rewardId}>
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{p.rewardId}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-[#1E272E]">{p.referrerName}</div>
                        <div className="text-[11px] text-slate-500">{p.referrerBusinessName}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-[#16A34A] tabular-nums">
                        {fmtInr(p.finalCommissionAmount)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0984E3]">
                        {p.payoutReference || '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">{p.payoutMethod || 'Manual'}</div>
                        <div className="text-[11px] text-slate-500">{p.payoutDate || '—'}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-700">{p.payoutRecordedBy || 'Super Admin'}</div>
                        {p.payoutNotes && (
                          <div className="text-[10px] text-slate-400 max-w-[220px] truncate">
                            {p.payoutNotes}
                          </div>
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

      {/* ================================================================= */}
      {/* TAB 4: IMMUTABLE AUDIT LOG                                        */}
      {/* ================================================================= */}
      {subTab === 'audit' && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-[#E2E8F0]">
            <h3 className="text-sm font-extrabold text-[#1E272E]">
              Referral Commission &amp; Configuration Audit Log (Append-Only)
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.map((log) => (
              <div key={log.auditId} className="p-4 text-xs space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px] font-bold uppercase">
                      {log.actionType.replace(/_/g, ' ')}
                    </span>
                    <span className="font-bold text-[#1E272E]">{log.adminName}</span>
                    <span className="text-slate-400">({log.adminEmail})</span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500">
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-slate-700 font-semibold">Reason: {log.reason}</p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1 text-[11px] font-mono">
                  <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 overflow-x-auto">
                    <span className="text-slate-400 block font-sans font-bold text-[10px] mb-0.5">
                      PREVIOUS VALUES
                    </span>
                    {JSON.stringify(log.previousValues)}
                  </div>
                  <div className="p-2 rounded-lg bg-blue-50/60 border border-blue-200 overflow-x-auto">
                    <span className="text-[#0984E3] block font-sans font-bold text-[10px] mb-0.5">
                      UPDATED VALUES
                    </span>
                    {JSON.stringify(log.updatedValues)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 1: INDIVIDUAL COMMISSION OVERRIDE WITH EXPLICIT DIFF        */}
      {/* ================================================================= */}
      {overrideTarget && overrideDiff && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1E272E]">
                  Individual Referral Commission Override
                </h3>
                <p className="text-xs text-slate-500">
                  {overrideTarget.referrerName} ({overrideTarget.referralCode}) →{' '}
                  {overrideTarget.referredDisplayName} • Eligible Amount:{' '}
                  <strong>{fmtInr(overrideTarget.eligibleSubscriptionAmount)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Commission %</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={ovPercentage}
                  onChange={(e) => setOvPercentage(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Fixed Bonus (₹)</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={ovFixedBonus}
                  onChange={(e) => setOvFixedBonus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Manual Bonus (₹)</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={ovManualBonus}
                  onChange={(e) => setOvManualBonus(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-bold"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Manual Adj. (±₹)</label>
                <input
                  type="number"
                  step="1"
                  value={ovManualAdjustment}
                  onChange={(e) => setOvManualAdjustment(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Mandatory Admin Reason (Recorded in Immutable Audit Log) *
              </label>
              <input
                type="text"
                value={ovReason}
                onChange={(e) => setOvReason(e.target.value)}
                placeholder="e.g. Top partner bonus increased to ₹500 for enterprise referral"
                className="w-full px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-xs"
              />
            </div>

            {/* Explicit Before / After Diff Preview */}
            <div className="p-4 rounded-xl bg-[#F5F6FA] border border-[#E2E8F0] space-y-2 text-xs">
              <div className="font-extrabold text-[#1E272E] flex items-center justify-between">
                <span>Override Diff Preview (Original Snapshot Preserved)</span>
                <span className="text-[11px] text-slate-500">
                  Original Calculated Total: <strong>{fmtInr(overrideDiff.originalCommission)}</strong>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400">COMMISSION %</div>
                  <div className="font-bold flex items-center gap-1.5 mt-0.5">
                    <span>{overrideDiff.previousPercentage}%</span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className="text-[#0984E3]">{overrideDiff.newPercentage}%</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    = {fmtInr(overrideDiff.newPercentageCommission)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400">FIXED BONUS</div>
                  <div className="font-bold flex items-center gap-1.5 mt-0.5">
                    <span>{fmtInr(overrideDiff.previousFixedBonus)}</span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className="text-[#0984E3]">{fmtInr(overrideDiff.newFixedBonus)}</span>
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Orig: {fmtInr(overrideDiff.originalFixedBonus)}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-white border border-slate-200">
                  <div className="text-[10px] font-bold text-slate-400">TOTAL COMMISSION</div>
                  <div className="font-extrabold flex items-center gap-1.5 mt-0.5">
                    <span>{fmtInr(overrideDiff.previousTotal)}</span>
                    <ArrowRight className="w-3 h-3 text-slate-400" />
                    <span className="text-[#16A34A]">{fmtInr(overrideDiff.newTotal)}</span>
                  </div>
                  <div
                    className={`text-[10px] font-bold ${
                      overrideDiff.netDelta >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    Delta: {overrideDiff.netDelta >= 0 ? '+' : ''}
                    {fmtInr(overrideDiff.netDelta)}
                  </div>
                </div>
              </div>
              {overrideDiff.error && (
                <p className="text-rose-600 font-bold text-[11px]">{overrideDiff.error}</p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setOverrideTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!overrideDiff.valid || saving}
                onClick={handleSaveOverride}
                className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Applying Override...' : 'Confirm & Save Override'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 2: MANUAL PAYOUT RECORDING                                  */}
      {/* ================================================================= */}
      {payoutTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleRecordManualPayout}
            className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-md p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-base font-extrabold text-[#1E272E]">Record Manual Payout</h3>
                <p className="text-xs text-slate-500">
                  Payable to <strong>{payoutTarget.referrerName}</strong>:{' '}
                  <strong className="text-[#16A34A]">{fmtInr(payoutTarget.finalCommissionAmount)}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayoutTarget(null)}
                className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Payout Reference / Bank UTR / Transaction ID *
                </label>
                <input
                  type="text"
                  required
                  value={payoutReference}
                  onChange={(e) => setPayoutReference(e.target.value)}
                  placeholder="e.g. UPI-UTR-612098441209"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-mono font-bold"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payout Date *</label>
                  <input
                    type="date"
                    required
                    value={payoutDate}
                    onChange={(e) => setPayoutDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Payout Mode</label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => setPayoutMethod(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                  >
                    {(config?.payoutSettings.supportedModes || ['UPI Transfer (Manual)', 'NEFT / IMPS Bank Transfer']).map(
                      (mode) => (
                        <option key={mode} value={mode}>
                          {mode}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Settlement Notes</label>
                <input
                  type="text"
                  value={payoutNotes}
                  onChange={(e) => setPayoutNotes(e.target.value)}
                  placeholder="Optional bank verification notes"
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setPayoutTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Recording...' : 'Mark Commission Paid'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL 3: REJECT / HOLD / REFUND REVERSAL                          */}
      {/* ================================================================= */}
      {actionModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <h3 className="text-base font-extrabold text-[#1E272E]">
                {actionModal.action === 'reject'
                  ? 'Reject Referral Commission'
                  : actionModal.action === 'hold'
                  ? 'Hold Commission for Review'
                  : 'Apply Refund Reversal / Adjustment'}
              </h3>
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="p-1 rounded hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {actionModal.action === 'reverse_refund' && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Refunded Eligible Subscription Amount (₹, Max {actionModal.reward.eligibleSubscriptionAmount})
                </label>
                <input
                  type="number"
                  min="0"
                  max={actionModal.reward.eligibleSubscriptionAmount}
                  step="0.01"
                  value={refundAmountInput}
                  onChange={(e) => setRefundAmountInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] font-bold"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Active policy: <strong>{config?.partialRefundPolicy}</strong>
                </p>
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Admin Reason (Required for Audit Trail) *
              </label>
              <textarea
                rows={3}
                value={actionReason}
                onChange={(e) => setActionReason(e.target.value)}
                placeholder="Provide clear verification or policy reason..."
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving || actionReason.trim().length < 4}
                onClick={handleSubmitActionModal}
                className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Updating...' : 'Confirm Action'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
