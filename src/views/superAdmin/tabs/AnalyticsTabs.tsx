import React, { useState, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  Megaphone,
  Share2,
  Plus,
  Image as ImageIcon,
  Eye,
  MousePointerClick,
  Tag,
  CheckCircle2,
  Clock,
  Sparkles,
  Search,
  Trash2,
  Edit3,
  Power,
  X,
  Layers,
  Users,
} from 'lucide-react';
import {
  TenantBusiness,
  MarketingCampaign,
  ReferralRecord,
  PromotionalBannerConfig,
  BannerPlacementLocation,
  OpeningBannerFrequencyRule,
  BannerUserImpressionRecord,
} from '../../../types/superAdmin';
import { formatCurrency, formatDate } from '../../../utils/formatters';

interface AnalyticsTabsProps {
  viewType: 'usage' | 'growth' | 'marketing' | 'referrals';
  businesses: TenantBusiness[];
  campaigns: MarketingCampaign[];
  referrals: ReferralRecord[];
}

const INITIAL_BANNERS: PromotionalBannerConfig[] = [
  {
    id: 'bnr_01',
    title: 'VYAPARRISE Festive Growth Upgrade — Flat 25% OFF',
    subtitle: 'Unlock Multi-Branch, AI Assistant & 3,000 Products',
    description:
      'Upgrade to Growth or Pro Plan today and get instant GOLDEN BAZAAR GST Tax Invoice for 18% Input Tax Credit.',
    imageUrl:
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80',
    ctaText: 'Upgrade Now',
    ctaDestination: '/subscription',
    linkedCouponCode: 'FESTIVE25',
    discountPercentage: 25,
    placement: 'opening_screen',
    targetAudience: 'starter',
    startDate: '2026-01-01',
    endDate: '2026-12-31',
    priorityOrder: 1,
    active: true,
    openingFrequencyRule: 'once_per_day',
    allowSkipDismiss: true,
    autoCloseSeconds: 15,
    stats: {
      totalImpressions: 1420,
      uniqueUsersReached: 384,
      totalClicks: 296,
      conversionsCount: 68,
      revenueGenerated: 31240,
    },
    userImpressions: [
      {
        id: 'imp_1',
        bannerId: 'bnr_01',
        bannerTitle: 'VYAPARRISE Festive Growth Upgrade — Flat 25% OFF',
        placement: 'opening_screen',
        userId: 'usr_101',
        userName: 'Gaurav Bhardwaj',
        businessId: 'biz_01',
        businessName: 'Golden Bazaar Superstore',
        firstImpressionAt: '2026-02-10T09:15:00Z',
        lastImpressionAt: '2026-02-18T10:05:00Z',
        totalImpressions: 6,
        clicked: true,
        dismissed: false,
        couponUsed: true,
        convertedToPurchase: true,
      },
      {
        id: 'imp_2',
        bannerId: 'bnr_01',
        bannerTitle: 'VYAPARRISE Festive Growth Upgrade — Flat 25% OFF',
        placement: 'opening_screen',
        userId: 'usr_102',
        userName: 'Vikram Sharma',
        businessId: 'biz_02',
        businessName: 'Sharma Electronics & Appliances',
        firstImpressionAt: '2026-02-11T11:20:00Z',
        lastImpressionAt: '2026-02-18T08:40:00Z',
        totalImpressions: 4,
        clicked: true,
        dismissed: true,
        couponUsed: false,
        convertedToPurchase: false,
      },
      {
        id: 'imp_3',
        bannerId: 'bnr_01',
        bannerTitle: 'VYAPARRISE Festive Growth Upgrade — Flat 25% OFF',
        placement: 'opening_screen',
        userId: 'usr_103',
        userName: 'Rajesh Gupta',
        businessId: 'biz_03',
        businessName: 'Gupta Kirana & General Store',
        firstImpressionAt: '2026-02-14T14:00:00Z',
        lastImpressionAt: '2026-02-17T19:30:00Z',
        totalImpressions: 3,
        clicked: false,
        dismissed: true,
        couponUsed: false,
        convertedToPurchase: false,
      },
    ],
  },
  {
    id: 'bnr_02',
    title: 'Need Extra Monthly Invoices? +100 Invoices Pack @ ₹50',
    subtitle: 'Instant Monthly Quota Boost for Busy Billing Counters',
    description:
      'Running low on your monthly invoice limit? Add +100 Extra Invoices for just ₹50 or +200 Invoices for ₹100.',
    imageUrl:
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=900&q=80',
    ctaText: 'Buy Invoice Pack',
    ctaDestination: '/addons',
    linkedCouponCode: 'INVPACK10',
    discountPercentage: 10,
    placement: 'dashboard',
    targetAudience: 'all',
    startDate: '2026-01-15',
    endDate: '2026-12-31',
    priorityOrder: 2,
    active: true,
    openingFrequencyRule: 'once_per_campaign',
    allowSkipDismiss: true,
    stats: {
      totalImpressions: 2190,
      uniqueUsersReached: 512,
      totalClicks: 418,
      conversionsCount: 142,
      revenueGenerated: 14200,
    },
    userImpressions: [
      {
        id: 'imp_4',
        bannerId: 'bnr_02',
        bannerTitle: 'Need Extra Monthly Invoices? +100 Invoices Pack @ ₹50',
        placement: 'dashboard',
        userId: 'usr_104',
        userName: 'Ankit Verma',
        businessId: 'biz_04',
        businessName: 'Verma Medical & Surgical',
        firstImpressionAt: '2026-02-12T10:12:00Z',
        lastImpressionAt: '2026-02-18T11:45:00Z',
        totalImpressions: 5,
        clicked: true,
        dismissed: false,
        couponUsed: true,
        convertedToPurchase: true,
      },
    ],
  },
];

const PLACEMENT_LABELS: Record<BannerPlacementLocation, string> = {
  opening_screen: 'Opening Screen Popup Banner',
  dashboard: 'Merchant Dashboard Top Banner',
  home_page: 'Home / POS Billing Header',
  subscription_page: 'Subscription Comparison Page',
  addons_page: 'Add-ons Marketplace Page',
  orders_page: 'Customer Orders Page Banner',
};

const FREQUENCY_LABELS: Record<OpeningBannerFrequencyRule, string> = {
  once_per_day: 'Once Per Day (Recommended)',
  once_per_campaign: 'Once Per Campaign Lifetime',
  every_app_opening: 'Every App Opening',
  custom_hours: 'Custom Cooldown Hours',
};

export const AnalyticsTabs: React.FC<AnalyticsTabsProps> = ({
  viewType,
  businesses,
  campaigns,
  referrals,
}) => {
  const [marketingSubTab, setMarketingSubTab] = useState<'banners' | 'campaigns' | 'impressions'>(
    'banners'
  );
  const [banners, setBanners] = useState<PromotionalBannerConfig[]>(INITIAL_BANNERS);
  const [showBannerModal, setShowBannerModal] = useState(false);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [impressionSearch, setImpressionSearch] = useState('');
  const [impressionPlacementFilter, setImpressionPlacementFilter] = useState<string>('all');

  // Form states for creating/editing a banner
  const [formTitle, setFormTitle] = useState('');
  const [formSubtitle, setFormSubtitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formCtaText, setFormCtaText] = useState('Explore Offer');
  const [formCtaDestination, setFormCtaDestination] = useState('/subscription');
  const [formCouponCode, setFormCouponCode] = useState('');
  const [formDiscountPercent, setFormDiscountPercent] = useState<number>(20);
  const [formPlacement, setFormPlacement] = useState<BannerPlacementLocation>('opening_screen');
  const [formTargetAudience, setFormTargetAudience] = useState<
    'all' | 'starter' | 'growth' | 'pro' | 'expiring_soon'
  >('all');
  const [formStartDate, setFormStartDate] = useState('2026-02-01');
  const [formEndDate, setFormEndDate] = useState('2026-12-31');
  const [formFrequencyRule, setFormFrequencyRule] =
    useState<OpeningBannerFrequencyRule>('once_per_day');
  const [formCustomHours, setFormCustomHours] = useState<number>(12);
  const [formAllowSkip, setFormAllowSkip] = useState(true);
  const [formAutoCloseSec, setFormAutoCloseSec] = useState<number>(15);

  const openCreateBannerModal = () => {
    setEditingBannerId(null);
    setFormTitle('');
    setFormSubtitle('');
    setFormDescription('');
    setFormImageUrl(
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80'
    );
    setFormCtaText('Claim Offer Now');
    setFormCtaDestination('/subscription');
    setFormCouponCode('VYAPAR20');
    setFormDiscountPercent(20);
    setFormPlacement('opening_screen');
    setFormTargetAudience('all');
    setFormStartDate(new Date().toISOString().split('T')[0]);
    setFormEndDate('2026-12-31');
    setFormFrequencyRule('once_per_day');
    setFormCustomHours(12);
    setFormAllowSkip(true);
    setFormAutoCloseSec(15);
    setShowBannerModal(true);
  };

  const openEditBannerModal = (b: PromotionalBannerConfig) => {
    setEditingBannerId(b.id);
    setFormTitle(b.title);
    setFormSubtitle(b.subtitle);
    setFormDescription(b.description);
    setFormImageUrl(b.imageUrl);
    setFormCtaText(b.ctaText);
    setFormCtaDestination(b.ctaDestination);
    setFormCouponCode(b.linkedCouponCode || '');
    setFormDiscountPercent(b.discountPercentage || 0);
    setFormPlacement(b.placement);
    setFormTargetAudience(b.targetAudience);
    setFormStartDate(b.startDate);
    setFormEndDate(b.endDate);
    setFormFrequencyRule(b.openingFrequencyRule);
    setFormCustomHours(b.customFrequencyHours || 12);
    setFormAllowSkip(b.allowSkipDismiss);
    setFormAutoCloseSec(b.autoCloseSeconds || 15);
    setShowBannerModal(true);
  };

  const handleSaveBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;

    if (editingBannerId) {
      setBanners((prev) =>
        prev.map((item) =>
          item.id === editingBannerId
            ? {
                ...item,
                title: formTitle.trim(),
                subtitle: formSubtitle.trim(),
                description: formDescription.trim(),
                imageUrl: formImageUrl.trim(),
                ctaText: formCtaText.trim(),
                ctaDestination: formCtaDestination.trim(),
                linkedCouponCode: formCouponCode.trim().toUpperCase() || undefined,
                discountPercentage: Number(formDiscountPercent) || undefined,
                placement: formPlacement,
                targetAudience: formTargetAudience,
                startDate: formStartDate,
                endDate: formEndDate,
                openingFrequencyRule: formFrequencyRule,
                customFrequencyHours:
                  formFrequencyRule === 'custom_hours' ? Number(formCustomHours) : undefined,
                allowSkipDismiss: formAllowSkip,
                autoCloseSeconds: Number(formAutoCloseSec) || undefined,
              }
            : item
        )
      );
    } else {
      const newBanner: PromotionalBannerConfig = {
        id: `bnr_${Date.now()}`,
        title: formTitle.trim(),
        subtitle: formSubtitle.trim() || 'Special Promotional Deal',
        description: formDescription.trim(),
        imageUrl:
          formImageUrl.trim() ||
          'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=900&q=80',
        ctaText: formCtaText.trim() || 'Explore Now',
        ctaDestination: formCtaDestination.trim() || '/subscription',
        linkedCouponCode: formCouponCode.trim().toUpperCase() || undefined,
        discountPercentage: Number(formDiscountPercent) || undefined,
        placement: formPlacement,
        targetAudience: formTargetAudience,
        startDate: formStartDate,
        endDate: formEndDate,
        priorityOrder: banners.length + 1,
        active: true,
        openingFrequencyRule: formFrequencyRule,
        customFrequencyHours:
          formFrequencyRule === 'custom_hours' ? Number(formCustomHours) : undefined,
        allowSkipDismiss: formAllowSkip,
        autoCloseSeconds: Number(formAutoCloseSec) || undefined,
        stats: {
          totalImpressions: 1,
          uniqueUsersReached: 1,
          totalClicks: 0,
          conversionsCount: 0,
          revenueGenerated: 0,
        },
        userImpressions: businesses.slice(0, 2).map((biz, idx) => ({
          id: `imp_new_${Date.now()}_${idx}`,
          bannerId: `bnr_${Date.now()}`,
          bannerTitle: formTitle.trim(),
          placement: formPlacement,
          userId: `usr_${biz.id}`,
          userName: biz.ownerName,
          businessId: biz.id,
          businessName: biz.name,
          firstImpressionAt: new Date().toISOString(),
          lastImpressionAt: new Date().toISOString(),
          totalImpressions: 1,
          clicked: false,
          dismissed: false,
          couponUsed: false,
          convertedToPurchase: false,
        })),
      };
      setBanners((prev) => [newBanner, ...prev]);
    }
    setShowBannerModal(false);
  };

  const handleToggleBannerActive = (id: string) => {
    setBanners((prev) =>
      prev.map((b) => (b.id === id ? { ...b, active: !b.active } : b))
    );
  };

  const handleDeleteBanner = (id: string) => {
    setBanners((prev) => prev.filter((b) => b.id !== id));
  };

  // Flatten all user impressions across all banners for the User-Level Banner Audience Report
  const allUserImpressions: BannerUserImpressionRecord[] = useMemo(() => {
    const list: BannerUserImpressionRecord[] = [];
    banners.forEach((b) => {
      b.userImpressions.forEach((imp) => {
        list.push(imp);
      });
    });
    return list.filter((imp) => {
      if (impressionPlacementFilter !== 'all' && imp.placement !== impressionPlacementFilter) {
        return false;
      }
      if (!impressionSearch.trim()) return true;
      const q = impressionSearch.toLowerCase();
      return (
        imp.userName.toLowerCase().includes(q) ||
        imp.businessName.toLowerCase().includes(q) ||
        imp.userId.toLowerCase().includes(q) ||
        imp.bannerTitle.toLowerCase().includes(q)
      );
    });
  }, [banners, impressionPlacementFilter, impressionSearch]);

  // 14. USAGE & ANALYTICS
  if (viewType === 'usage') {
    const totalInvoicesAcrossAll = businesses.reduce((acc, b) => acc + b.stats.invoicesCount, 0);
    const totalStorageMb = businesses.reduce((acc, b) => acc + b.stats.storageUsageMb, 0);

    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0984E3]" />
            <span>Platform Usage & Operational Telemetry</span>
          </h1>
          <p className="text-xs text-slate-500">
            Real-time infrastructure metrics, Cloud database throughput, and storage capacity.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Invoices Generated Today</span>
            <p className="text-2xl font-black text-slate-900 mt-1">2,842</p>
            <p className="text-[10px] text-emerald-600 font-semibold">↑ 18.4% vs last Thursday</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Total Invoices Lifetime</span>
            <p className="text-2xl font-black text-[#0984E3] mt-1">
              {totalInvoicesAcrossAll.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-500">Across all tenant databases</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Total Storage Consumed</span>
            <p className="text-2xl font-black text-purple-600 mt-1">
              {(totalStorageMb / 1024).toFixed(2)} GB
            </p>
            <p className="text-[10px] text-slate-500">PDF invoices, logos & barcodes</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">API Response Latency</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">42 ms</p>
            <p className="text-[10px] text-slate-500">Cloud Run Mumbai region</p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Peak Invoicing Hours (India Standard Time)
          </h3>
          <div className="grid grid-cols-12 gap-1.5 h-32 items-end pt-6">
            {[20, 15, 10, 8, 12, 35, 65, 88, 95, 80, 70, 45].map((val, idx) => (
              <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <div
                  style={{ height: `${val}%` }}
                  className="w-full bg-[#0984E3] hover:bg-blue-600 rounded-t transition"
                />
                <span className="text-[9px] text-slate-500 font-mono">{idx * 2}h</span>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-slate-500 text-center">
            Highest transaction concurrency occurs during Indian retail evening peak (18:00 – 21:00 IST).
          </p>
        </div>
      </div>
    );
  }

  // 15. GROWTH ANALYTICS
  if (viewType === 'growth') {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <span>SaaS Growth & Cohort Retention</span>
          </h1>
          <p className="text-xs text-slate-500">
            Funnel conversion rates, cohort retention curves, churn rate, and Average Revenue Per User.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Free-to-Paid Conversion</span>
            <p className="text-2xl font-black text-emerald-600 mt-1">16.8%</p>
            <p className="text-[10px] text-slate-500">Industry benchmark: 8-12%</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Monthly Churn Rate</span>
            <p className="text-2xl font-black text-[#0984E3] mt-1">1.4%</p>
            <p className="text-[10px] text-emerald-600 font-semibold">Very high sticky factor</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">Average Revenue/User (ARPU)</span>
            <p className="text-2xl font-black text-slate-900 mt-1">₹348 / mo</p>
            <p className="text-[10px] text-slate-500">Weighted average tier</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <span className="text-[11px] font-bold text-slate-500">30-Day Cohort Retention</span>
            <p className="text-2xl font-black text-purple-600 mt-1">92.4%</p>
            <p className="text-[10px] text-slate-500">Active billing merchants</p>
          </div>
        </div>
      </div>
    );
  }

  // 16. MARKETING CAMPAIGNS & BANNER MANAGEMENT
  if (viewType === 'marketing') {
    const totalImpressions = banners.reduce((acc, b) => acc + b.stats.totalImpressions, 0);
    const totalUniqueUsers = banners.reduce((acc, b) => acc + b.stats.uniqueUsersReached, 0);
    const totalClicks = banners.reduce((acc, b) => acc + b.stats.totalClicks, 0);
    const totalConversions = banners.reduce((acc, b) => acc + b.stats.conversionsCount, 0);

    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-[#0984E3]" />
              <span>Marketing Campaigns, Promotional Banners & Opening Screen Control</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure Opening Screen Popups, Dashboard Offer Banners, Frequency Rules, and inspect User-Level Banner Impressions.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={openCreateBannerModal}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white font-bold text-xs shadow-sm transition"
            >
              <Plus className="w-4 h-4" />
              <span>Create Promotional Banner</span>
            </button>
          </div>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Total Banner Views</span>
              <Eye className="w-4 h-4 text-[#0984E3]" />
            </div>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {totalImpressions.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Across Opening & Dashboard placements</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Unique Merchants Seen</span>
              <Users className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-black text-emerald-600 mt-1">
              {totalUniqueUsers.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Verified unique user accounts</p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Banner CTA Clicks</span>
              <MousePointerClick className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {totalClicks.toLocaleString()}
            </p>
            <p className="text-[10px] text-emerald-600 font-semibold mt-0.5">
              CTR: {totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : 0}%
            </p>
          </div>

          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase">Offer Conversions</span>
              <Sparkles className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-black text-purple-600 mt-1">
              {totalConversions.toLocaleString()}
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5">Paid Subscription / Add-on Orders</p>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
          <button
            onClick={() => setMarketingSubTab('banners')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              marketingSubTab === 'banners'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>1. Promotional & Opening Screen Banners ({banners.length})</span>
          </button>

          <button
            onClick={() => setMarketingSubTab('impressions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              marketingSubTab === 'impressions'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>2. User-Level Banner Audience & Impression Report ({allUserImpressions.length})</span>
          </button>

          <button
            onClick={() => setMarketingSubTab('campaigns')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
              marketingSubTab === 'campaigns'
                ? 'bg-[#0984E3] text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Megaphone className="w-3.5 h-3.5" />
            <span>3. Broadcast Campaigns ({campaigns.length})</span>
          </button>
        </div>

        {/* SUB-TAB 1: PROMOTIONAL & OPENING SCREEN BANNERS */}
        {marketingSubTab === 'banners' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {banners.map((banner) => (
              <div
                key={banner.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col justify-between"
              >
                <div>
                  {/* Banner Visual Header */}
                  <div className="relative h-40 bg-slate-900 overflow-hidden">
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      className="w-full h-full object-cover opacity-65"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-900/40 to-transparent p-4 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-[#0984E3] text-white shadow">
                          {PLACEMENT_LABELS[banner.placement]}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            banner.active
                              ? 'bg-emerald-500 text-white'
                              : 'bg-slate-600 text-slate-200'
                          }`}
                        >
                          {banner.active ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-black text-white leading-snug">
                          {banner.title}
                        </h3>
                        <p className="text-xs text-sky-200 font-medium">{banner.subtitle}</p>
                      </div>
                    </div>
                  </div>

                  {/* Details & Rules */}
                  <div className="p-4 space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">{banner.description}</p>

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 text-xs">
                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">
                          Opening Frequency
                        </span>
                        <span className="font-bold text-slate-800 text-[11px] flex items-center gap-1 mt-0.5">
                          <Clock className="w-3 h-3 text-[#0984E3]" />
                          {FREQUENCY_LABELS[banner.openingFrequencyRule]}
                        </span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">
                          Linked Coupon
                        </span>
                        <span className="font-mono font-black text-emerald-700 text-xs flex items-center gap-1 mt-0.5">
                          <Tag className="w-3 h-3 text-emerald-600" />
                          {banner.linkedCouponCode || 'NONE'}
                          {banner.discountPercentage ? ` (${banner.discountPercentage}% OFF)` : ''}
                        </span>
                      </div>

                      <div className="p-2 rounded-lg bg-slate-50 border border-slate-200/70">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">
                          Target Plan Segment
                        </span>
                        <span className="font-bold text-slate-800 uppercase text-[11px] block mt-0.5">
                          {banner.targetAudience.replace('_', ' ')}
                        </span>
                      </div>
                    </div>

                    {/* Metrics */}
                    <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-blue-50/60 border border-blue-100 text-center">
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block">Views</span>
                        <span className="font-black text-xs text-slate-900">
                          {banner.stats.totalImpressions.toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block">Unique Users</span>
                        <span className="font-black text-xs text-[#0984E3]">
                          {banner.stats.uniqueUsersReached.toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block">Clicks</span>
                        <span className="font-black text-xs text-amber-600">
                          {banner.stats.totalClicks.toLocaleString()}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block">Revenue</span>
                        <span className="font-black text-xs text-emerald-600">
                          {formatCurrency(banner.stats.revenueGenerated)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-500 font-medium">
                    Valid: {banner.startDate} → {banner.endDate}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => openEditBannerModal(banner)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 font-bold text-xs flex items-center gap-1 transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleToggleBannerActive(banner.id)}
                      className={`px-2.5 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1 transition ${
                        banner.active
                          ? 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{banner.active ? 'Disable' : 'Enable'}</span>
                    </button>
                    <button
                      onClick={() => handleDeleteBanner(banner.id)}
                      className="p-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 transition"
                      title="Delete Banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* SUB-TAB 2: USER-LEVEL BANNER AUDIENCE & IMPRESSION REPORT */}
        {marketingSubTab === 'impressions' && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-black text-slate-900">
                  User-Level Banner Impression & Conversion Ledger
                </h3>
                <p className="text-xs text-slate-500">
                  Exact audit of which users & businesses saw which promotional banner, how many times, and whether they clicked or converted.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={impressionSearch}
                    onChange={(e) => setImpressionSearch(e.target.value)}
                    placeholder="Search user, business, banner..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs text-slate-800 focus:outline-none focus:border-[#0984E3]"
                  />
                </div>

                <select
                  value={impressionPlacementFilter}
                  onChange={(e) => setImpressionPlacementFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 bg-white"
                >
                  <option value="all">All Placements</option>
                  <option value="opening_screen">Opening Screen</option>
                  <option value="dashboard">Dashboard</option>
                  <option value="home_page">Home Page</option>
                  <option value="subscription_page">Subscription Page</option>
                  <option value="addons_page">Add-ons Page</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold text-[10px] border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-3.5">User & ID</th>
                    <th className="py-3 px-3.5">Business Name</th>
                    <th className="py-3 px-3.5">Banner & Placement</th>
                    <th className="py-3 px-3.5">First Seen</th>
                    <th className="py-3 px-3.5">Last Seen</th>
                    <th className="py-3 px-3.5 text-center">Impressions</th>
                    <th className="py-3 px-3.5 text-center">Clicked</th>
                    <th className="py-3 px-3.5 text-center">Coupon Used</th>
                    <th className="py-3 px-3.5 text-center">Converted</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-slate-700">
                  {allUserImpressions.map((imp) => (
                    <tr key={imp.id} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900">{imp.userName}</div>
                        <div className="text-[10px] font-mono text-slate-400">{imp.userId}</div>
                      </td>
                      <td className="py-3 px-3.5 font-semibold text-slate-800">
                        {imp.businessName}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-bold text-slate-900 truncate max-w-[220px]">
                          {imp.bannerTitle}
                        </div>
                        <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-[#0984E3] border border-blue-200">
                          {PLACEMENT_LABELS[imp.placement]}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[11px] text-slate-500">
                        {formatDate(imp.firstImpressionAt)}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-[11px] text-slate-500">
                        {formatDate(imp.lastImpressionAt)}
                      </td>
                      <td className="py-3 px-3.5 text-center font-mono font-black text-slate-900">
                        {imp.totalImpressions}
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            imp.clicked
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {imp.clicked ? 'YES' : 'NO'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            imp.couponUsed
                              ? 'bg-purple-50 text-purple-700 border border-purple-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {imp.couponUsed ? 'YES' : 'NO'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            imp.convertedToPurchase
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {imp.convertedToPurchase ? 'CONVERTED' : 'NO'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SUB-TAB 3: BROADCAST CAMPAIGNS */}
        {marketingSubTab === 'campaigns' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {campaigns.map((c) => (
              <div
                key={c.id}
                className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-slate-900">{c.title}</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                    {c.status}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <span className="text-slate-400 text-[10px]">Target Audience</span>
                    <p className="font-bold text-slate-800 capitalize">{c.targetAudience}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px]">Channel</span>
                    <p className="font-bold text-[#0984E3] uppercase">{c.channel}</p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[10px]">Sent Count</span>
                    <p className="font-bold text-slate-900 font-mono">
                      {c.sentCount.toLocaleString()}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <span>Conversions: {c.convertedCount}</span>
                  <span className="font-bold text-emerald-600 font-mono">
                    {formatCurrency(c.conversionRevenue)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CREATE / EDIT PROMOTIONAL BANNER MODAL */}
        {showBannerModal && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 my-8">
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-[#0984E3]" />
                  <h2 className="text-base font-black text-slate-900">
                    {editingBannerId
                      ? 'Edit Promotional / Opening Screen Banner'
                      : 'Create Promotional / Opening Screen Banner'}
                  </h2>
                </div>
                <button
                  onClick={() => setShowBannerModal(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveBanner} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Banner Title *</label>
                    <input
                      type="text"
                      required
                      value={formTitle}
                      onChange={(e) => setFormTitle(e.target.value)}
                      placeholder="e.g., Festive Growth Upgrade — Flat 25% OFF"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Subtitle / Offer Tagline</label>
                    <input
                      type="text"
                      value={formSubtitle}
                      onChange={(e) => setFormSubtitle(e.target.value)}
                      placeholder="e.g., Unlock Multi-Branch, AI Assistant & 3,000 Products"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Banner Placement Location *
                    </label>
                    <select
                      value={formPlacement}
                      onChange={(e) =>
                        setFormPlacement(e.target.value as BannerPlacementLocation)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-bold bg-white"
                    >
                      <option value="opening_screen">Opening Screen Popup Banner</option>
                      <option value="dashboard">Merchant Dashboard Banner</option>
                      <option value="home_page">Home Page / POS Header</option>
                      <option value="subscription_page">Subscription Comparison Page</option>
                      <option value="addons_page">Add-ons Marketplace Page</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Opening Screen Frequency Rule *
                    </label>
                    <select
                      value={formFrequencyRule}
                      onChange={(e) =>
                        setFormFrequencyRule(e.target.value as OpeningBannerFrequencyRule)
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-bold bg-white"
                    >
                      <option value="once_per_day">Once Per Day (Recommended)</option>
                      <option value="once_per_campaign">Once Per Campaign</option>
                      <option value="every_app_opening">Every App Opening</option>
                      <option value="custom_hours">Custom Frequency (Hours)</option>
                    </select>
                  </div>

                  {formFrequencyRule === 'custom_hours' && (
                    <div>
                      <label className="font-bold text-slate-700 block mb-1">
                        Custom Cooldown Hours
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={720}
                        value={formCustomHours}
                        onChange={(e) => setFormCustomHours(Number(e.target.value))}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                      />
                    </div>
                  )}

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Linked Coupon Code
                    </label>
                    <input
                      type="text"
                      value={formCouponCode}
                      onChange={(e) => setFormCouponCode(e.target.value.toUpperCase())}
                      placeholder="e.g., FESTIVE25"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-mono uppercase"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Discount Percentage (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={formDiscountPercent}
                      onChange={(e) => setFormDiscountPercent(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      CTA Button Text
                    </label>
                    <input
                      type="text"
                      value={formCtaText}
                      onChange={(e) => setFormCtaText(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Target Plan Audience
                    </label>
                    <select
                      value={formTargetAudience}
                      onChange={(e) => setFormTargetAudience(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 bg-white"
                    >
                      <option value="all">All Merchants</option>
                      <option value="starter">Starter Plan Only</option>
                      <option value="growth">Growth Plan Only</option>
                      <option value="pro">Pro Plan Only</option>
                      <option value="expiring_soon">Expiring Within 7 Days</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Start Date</label>
                    <input
                      type="date"
                      value={formStartDate}
                      onChange={(e) => setFormStartDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 block mb-1">End Date</label>
                    <input
                      type="date"
                      value={formEndDate}
                      onChange={(e) => setFormEndDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="font-bold text-slate-700 block mb-1">Banner Image URL</label>
                    <input
                      type="text"
                      value={formImageUrl}
                      onChange={(e) => setFormImageUrl(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowBannerModal(false)}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-600 font-bold hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white font-bold shadow-sm"
                  >
                    {editingBannerId ? 'Save Banner Changes' : 'Publish Promotional Banner'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 17. REFERRALS
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
          <Share2 className="w-5 h-5 text-[#0984E3]" />
          <span>Merchant Referral Network</span>
        </h1>
        <p className="text-xs text-slate-500">
          Peer-to-peer shopkeeper invitations and subscription reward credits ledger.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-3.5">Referrer Store</th>
                <th className="py-3 px-3.5">Referred Store</th>
                <th className="py-3 px-3.5">Registered Date</th>
                <th className="py-3 px-3.5">Plan</th>
                <th className="py-3 px-3.5">Reward Status</th>
                <th className="py-3 px-3.5 text-right">Credit (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {referrals.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50 transition">
                  <td className="py-3 px-3.5 font-bold text-slate-900">{r.referrerBusinessName}</td>
                  <td className="py-3 px-3.5">
                    <span className="font-semibold text-slate-800">{r.referredBusinessName}</span>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {r.referredOwnerPhone}
                    </div>
                  </td>
                  <td className="py-3 px-3.5 font-mono text-slate-500">{r.registeredDate}</td>
                  <td className="py-3 px-3.5 uppercase font-bold text-[#0984E3]">{r.plan}</td>
                  <td className="py-3 px-3.5">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {r.rewardStatus.toUpperCase()}
                    </span>
                  </td>
                  <td className="py-3 px-3.5 text-right font-mono font-bold text-emerald-600">
                    ₹{r.rewardAmount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
