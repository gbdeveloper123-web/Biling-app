import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Gift,
  Copy,
  Check,
  Share2,
  Users,
  Award,
  Clock,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  Wallet,
  Info,
  Search,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatDate } from '../utils/formatters';
import {
  REFERRAL_COMMISSION_STATUS_LABELS,
  ReferralCommissionStatus,
  calculateOneTimeReferralReward,
} from '../shared/referralEngine';

interface UserReferralHistoryItem {
  referralId: string;
  referredUserName: string;
  referredBusinessName: string;
  referredContactMasked: string;
  registrationDate: string;
  referralStatus: ReferralCommissionStatus;
  subscriptionStatus: string;
  firstPurchaseDate: string | null;
  subscriptionPlan: string | null;
  eligibleAmount: number | null;
  commissionPercentage: number;
  percentageCommission: number;
  fixedBonus: number;
  manualBonus: number;
  manualAdjustment: number;
  totalCommission: number;
  payoutStatus: string;
  payoutReference?: string;
  payoutDate?: string;
}

interface UserReferralDashboardPayload {
  referralCode: string;
  programEnabled: boolean;
  activeTerms: {
    commissionPercentage: number;
    fixedBonusAmount: number;
    minimumEligibleSubscriptionAmount: number;
    eligibleSubscriptionPlans: string[];
    eligibilityRules: string;
    oneTimeOnly: boolean;
  };
  stats: {
    totalReferrals: number;
    registeredReferrals: number;
    firstPaidSubscriptionsCompleted: number;
    pendingCommission: number;
    approvedCommission: number;
    paidCommission: number;
    totalReferralEarnings: number;
  };
  history: UserReferralHistoryItem[];
}

const fmtInr = (val: number) =>
  `₹${(Number.isFinite(val) ? val : 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

export const ReferralsView: React.FC = () => {
  const { business, currentStaff, language = 'en' } = useShop();

  const tr = useCallback(
    (en: string, hi: string, hinglish?: string) => {
      if (language === 'hi') return hi;
      if (language === 'hinglish') return hinglish || en;
      return en;
    },
    [language]
  );

  const [dashboard, setDashboard] = useState<UserReferralDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const token =
        localStorage.getItem('vyaprix_auth_token') ||
        sessionStorage.getItem('vyaprix_auth_token') ||
        '';
      const params = new URLSearchParams({
        businessId: business.id || 'biz_01',
        businessName: business.name || 'VYAPARRISE Business',
        ownerName: currentStaff?.name || business.ownerName || 'Business Owner',
      });
      if (currentStaff?.id) {
        params.set('userId', currentStaff.id);
      }

      const res = await fetch(`/api/referrals/my-dashboard?${params.toString()}`, {
        headers: {
          'x-business-id': business.id || 'biz_01',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Unable to load referral dashboard.');
      }
      setDashboard(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load referral data from server.');
    } finally {
      setLoading(false);
    }
  }, [business.id, business.name, business.ownerName, currentStaff?.name, currentStaff?.id]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const referralCode = dashboard?.referralCode || '';

  const referralLink = useMemo(() => {
    if (!referralCode) return '';
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://vyaparrise.in';
    return `${origin}/?ref=${encodeURIComponent(referralCode)}`;
  }, [referralCode]);

  const shareMessage = useMemo(() => {
    if (!referralCode) return '';
    return tr(
      `Join VYAPARRISE for GST Billing, POS & Inventory Management! Register with my Referral Code ${referralCode} using this link: ${referralLink}`,
      `GST बिलिंग, POS और इन्वेंटरी मैनेजमेंट के लिए VYAPARRISE से जुड़ें! इस लिंक और मेरे रेफरल कोड ${referralCode} से रजिस्टर करें: ${referralLink}`,
      `GST Billing, POS aur Inventory Management ke liye VYAPARRISE join karein! Mere Referral Code ${referralCode} se register karein: ${referralLink}`
    );
  }, [referralCode, referralLink, tr]);

  const exampleReward = useMemo(() => {
    const pct = dashboard?.activeTerms.commissionPercentage ?? 10;
    const fixed = dashboard?.activeTerms.fixedBonusAmount ?? 100;
    return calculateOneTimeReferralReward(499, pct, fixed);
  }, [dashboard]);

  const filteredHistory = useMemo(() => {
    const rows = dashboard?.history || [];
    return rows.filter((row) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        row.referredUserName.toLowerCase().includes(q) ||
        row.referredBusinessName.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || row.referralStatus === statusFilter;
      return matchesQuery && matchesStatus;
    });
  }, [dashboard?.history, searchQuery, statusFilter]);

  const handleCopyCode = async () => {
    if (!referralCode) return;
    await navigator.clipboard.writeText(referralCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = async () => {
    if (!referralLink) return;
    await navigator.clipboard.writeText(referralLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleNativeShare = async () => {
    if (!referralLink) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join VYAPARRISE',
          text: shareMessage,
          url: referralLink,
        });
        setShareNote('Referral link shared!');
        setTimeout(() => setShareNote(null), 2500);
        return;
      } catch {
        // User cancelled or share unavailable — fallback to copy
      }
    }
    await handleCopyLink();
    setShareNote('Referral link copied to clipboard.');
    setTimeout(() => setShareNote(null), 2500);
  };

  const handleStandardWhatsAppShare = () => {
    if (!shareMessage) return;
    const waUrl = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    const link = document.createElement('a');
    link.href = waUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const renderStatusBadge = (status: ReferralCommissionStatus) => {
    const label = REFERRAL_COMMISSION_STATUS_LABELS[status] || status;
    const classes: Record<string, string> = {
      paid: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      approved: 'bg-blue-50 text-[#0984E3] border-blue-200 dark:bg-blue-950/50 dark:text-sky-300 dark:border-blue-800',
      payout_pending: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
      commission_generated: 'bg-sky-50 text-sky-700 border-sky-200',
      pending_verification: 'bg-amber-50 text-amber-700 border-amber-200',
      under_review: 'bg-orange-50 text-orange-700 border-orange-200',
      awaiting_first_purchase: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
      rejected: 'bg-rose-50 text-rose-700 border-rose-200',
      reversed_adjusted: 'bg-purple-50 text-purple-700 border-purple-200',
    };
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${
          classes[status] || classes.awaiting_first_purchase
        }`}
      >
        {label}
      </span>
    );
  };

  return (
    <div className="vy-view-container space-y-5 pb-10">
      {/* Header */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-[#2A3642] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
              <Gift className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-[#1E272E] dark:text-white tracking-tight">
                {tr(
                  'VYAPARRISE Referral Program (One-Time Commission)',
                  'VYAPARRISE रेफरल प्रोग्राम (वन-टाइम कमीशन)',
                  'VYAPARRISE Referral Program (One-Time Commission)'
                )}
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {tr(
                  `Invite new businesses to VYAPARRISE and earn ${
                    dashboard?.activeTerms.commissionPercentage ?? 10
                  }% commission + ₹${
                    dashboard?.activeTerms.fixedBonusAmount ?? 100
                  } fixed bonus on their first verified paid subscription.`,
                  `नए व्यापारियों को आमंत्रित करें और उनकी पहली सत्यापित पेड सब्सक्रिप्शन पर ${
                    dashboard?.activeTerms.commissionPercentage ?? 10
                  }% कमीशन + ₹${
                    dashboard?.activeTerms.fixedBonusAmount ?? 100
                  } फिक्स्ड बोनस कमाएं।`
                )}
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchDashboard}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-bold text-slate-700 dark:text-slate-200 self-start lg:self-auto cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{tr('Refresh Stats', 'अपडेट करें', 'Refresh Stats')}</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* My Referral Code & Link Card + One-Time Formula Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-[#2A3642] p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold text-[#1E272E] dark:text-white uppercase tracking-wider">
              {tr('Your Unique Referral Code & Link', 'आपका यूनिक रेफरल कोड और लिंक')}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-md text-[11px] font-bold border ${
                dashboard?.programEnabled !== false
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-amber-50 text-amber-700 border-amber-200'
              }`}
            >
              {dashboard?.programEnabled !== false ? 'Program Active' : 'Program Paused'}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border-2 border-dashed border-[#0984E3] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                My Referral Code
              </span>
              <div className="text-2xl sm:text-3xl font-mono font-black text-[#0984E3] tracking-wider mt-0.5">
                {referralCode || 'Loading...'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              disabled={!referralCode}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-extrabold shadow-xs cursor-pointer"
            >
              {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedCode ? 'Code Copied' : 'Copy Code'}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              My Referral Link
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={referralLink}
                className="flex-1 px-3 py-2.5 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#E2E8F0] dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!referralLink}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-[#0984E3] text-xs font-bold text-slate-800 dark:text-white cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-[#16A34A]" /> : <ExternalLink className="w-4 h-4" />}
                <span>{copiedLink ? 'Link Copied' : 'Copy Link'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleNativeShare}
              disabled={!referralLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E272E] hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>Share Link</span>
            </button>
            <button
              type="button"
              onClick={handleStandardWhatsAppShare}
              disabled={!referralLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-green-700 text-white text-xs font-extrabold cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Share via WhatsApp</span>
            </button>
            {shareNote && (
              <span className="text-xs font-bold text-[#16A34A]">{shareNote}</span>
            )}
          </div>
        </div>

        {/* Formula & Strict One-Time Policy Card */}
        <div className="lg:col-span-5 bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-[#2A3642] p-5 shadow-xs space-y-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0984E3]" />
            <h2 className="text-sm font-extrabold text-[#1E272E] dark:text-white">
              How Your One-Time Reward Works
            </h2>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 space-y-1.5 text-xs">
            <p className="font-extrabold text-[#1E272E] dark:text-white">
              Example Calculation (First Paid Subscription = ₹499 Excl. GST)
            </p>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Percentage Commission ({exampleReward.commissionPercentage}%):</span>
              <span className="font-bold tabular-nums">{fmtInr(exampleReward.percentageCommission)}</span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-300">
              <span>Fixed Referral Bonus:</span>
              <span className="font-bold tabular-nums">{fmtInr(exampleReward.fixedBonusAmount)}</span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-blue-200 dark:border-blue-800 text-sm font-black text-[#16A34A]">
              <span>Total One-Time Earning:</span>
              <span className="tabular-nums">{fmtInr(exampleReward.totalReward)}</span>
            </div>
          </div>

          <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] mt-0.5 shrink-0" />
              <span>
                <strong>Strictly One-Time Reward:</strong> Earned once on your referred user’s first verified paid subscription purchase (excluding GST &amp; gateway charges).
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Info className="w-3.5 h-3.5 text-[#0984E3] mt-0.5 shrink-0" />
              <span>
                <strong>No Recurring Commissions:</strong> Future renewals, plan upgrades, or add-on orders do not generate repeat commissions.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#0984E3] mt-0.5 shrink-0" />
              <span>
                <strong>Locked at Signup:</strong> Referral codes are validated and permanently locked when a new user registers. Self-referrals are blocked automatically.
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* 7 Required KPI Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {[
          {
            label: 'Total Referrals',
            value: String(dashboard?.stats.totalReferrals ?? 0),
            icon: Users,
            tone: 'text-[#1E272E] dark:text-white',
          },
          {
            label: 'Registered',
            value: String(dashboard?.stats.registeredReferrals ?? 0),
            icon: CheckCircle2,
            tone: 'text-[#0984E3]',
          },
          {
            label: 'First Paid Done',
            value: String(dashboard?.stats.firstPaidSubscriptionsCompleted ?? 0),
            icon: Award,
            tone: 'text-[#16A34A]',
          },
          {
            label: 'Pending Comm.',
            value: fmtInr(dashboard?.stats.pendingCommission ?? 0),
            icon: Clock,
            tone: 'text-[#F59E0B]',
          },
          {
            label: 'Approved Comm.',
            value: fmtInr(dashboard?.stats.approvedCommission ?? 0),
            icon: ShieldCheck,
            tone: 'text-[#0984E3]',
          },
          {
            label: 'Paid Comm.',
            value: fmtInr(dashboard?.stats.paidCommission ?? 0),
            icon: Wallet,
            tone: 'text-[#16A34A]',
          },
          {
            label: 'Total Earnings',
            value: fmtInr(dashboard?.stats.totalReferralEarnings ?? 0),
            icon: Gift,
            tone: 'text-emerald-700 dark:text-emerald-400',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white dark:bg-[#182026] rounded-xl border border-[#E2E8F0] dark:border-[#2A3642] p-3.5 shadow-2xs"
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
                  {card.label}
                </span>
                <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </div>
              <p className={`text-base sm:text-lg font-black mt-1 tabular-nums ${card.tone}`}>
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Privacy-Safe Referral History Table */}
      <div className="bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-[#2A3642] shadow-xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-[#E2E8F0] dark:border-[#2A3642] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-[#1E272E] dark:text-white">
              Referral History &amp; Commission Ledger
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Privacy-protected view showing registration, first paid plan milestone, commission breakdown, and payout status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search referred user..."
                className="pl-8 pr-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#E2E8F0] dark:border-slate-700 text-xs"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#F5F6FA] dark:bg-[#202B33] border border-[#E2E8F0] dark:border-slate-700 text-xs font-bold"
            >
              <option value="all">All Statuses</option>
              {(Object.keys(REFERRAL_COMMISSION_STATUS_LABELS) as ReferralCommissionStatus[]).map((st) => (
                <option key={st} value={st}>
                  {REFERRAL_COMMISSION_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-[#F5F6FA] dark:bg-[#202B33] text-slate-600 dark:text-slate-300 border-b border-[#E2E8F0] dark:border-[#2A3642]">
              <tr>
                <th className="py-3 px-4 font-bold">Referred User</th>
                <th className="py-3 px-3 font-bold">Registration Date</th>
                <th className="py-3 px-3 font-bold">Subscription Status</th>
                <th className="py-3 px-3 font-bold">First Purchase Date</th>
                <th className="py-3 px-3 font-bold text-right">Commission %</th>
                <th className="py-3 px-3 font-bold text-right">Fixed Bonus</th>
                <th className="py-3 px-3 font-bold text-right">Total Commission</th>
                <th className="py-3 px-4 font-bold">Status &amp; Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-400">
                    {loading
                      ? 'Loading referral history...'
                      : 'No referrals recorded yet. Share your unique referral code or link to start earning one-time commissions.'}
                  </td>
                </tr>
              ) : (
                filteredHistory.map((row) => (
                  <tr key={row.referralId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="font-bold text-[#1E272E] dark:text-white">
                        {row.referredUserName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.referredBusinessName} • <span className="font-mono">{row.referredContactMasked}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {formatDate(row.registrationDate)}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {row.subscriptionStatus}
                      </span>
                      {row.subscriptionPlan && (
                        <span className="block text-[10px] text-slate-400 uppercase font-mono">
                          Plan: {row.subscriptionPlan}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {row.firstPurchaseDate ? formatDate(row.firstPurchaseDate) : '—'}
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums">
                      <span className="font-bold">{row.commissionPercentage}%</span>
                      <span className="block text-[10px] text-slate-400">
                        {fmtInr(row.percentageCommission)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold tabular-nums">
                      {fmtInr(row.fixedBonus)}
                    </td>
                    <td className="py-3 px-3 text-right font-extrabold text-[#16A34A] tabular-nums">
                      {fmtInr(row.totalCommission)}
                    </td>
                    <td className="py-3 px-4 space-y-1">
                      {renderStatusBadge(row.referralStatus)}
                      {row.payoutReference && (
                        <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-400">
                          Paid • Ref: {row.payoutReference}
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
    </div>
  );
};
