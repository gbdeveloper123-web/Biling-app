import React, { useState } from 'react';
import {
  TicketPercent,
  Plus,
  X,
  Gift,
  Tag,
  Trash2,
  Power,
  Eye,
  Edit3,
  Archive,
  MousePointerClick,
  Image as ImageIcon,
  Upload,
  Download,
  Save,
  CheckCircle2,
  Users,
  Calendar,
} from 'lucide-react';
import { CouponOffer } from '../../../types/superAdmin';
import { FileUploadDropzone } from '../../../components/FileUploadDropzone';

interface CouponsOffersTabProps {
  coupons: CouponOffer[];
  onCreateCoupon: (coupon: any) => void;
  onToggleCoupon?: (id: string, active: boolean) => void;
  onDeleteCoupon?: (id: string) => void;
}

export const CouponsOffersTab: React.FC<CouponsOffersTabProps> = ({
  coupons,
  onCreateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Form fields (Section 9 & 10 Specification)
  const [code, setCode] = useState('');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [badgeText, setBadgeText] = useState('ADMIN SPECIAL DEAL');
  const [bannerImageUrl, setBannerImageUrl] = useState(
    'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1000&q=80'
  );
  const [mobileBannerImageUrl, setMobileBannerImageUrl] = useState('');
  const [ctaButtonText, setCtaButtonText] = useState('Apply Coupon Now');
  const [destinationPage, setDestinationPage] = useState<'cart' | 'subscription' | 'orders' | 'addons'>('cart');
  const [applicableItem, setApplicableItem] = useState('all');
  const [targetAudience, setTargetAudience] = useState<
    'all' | 'starter' | 'pro' | 'business' | 'new_users' | 'existing_users' | 'expired_users'
  >('all');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState(25);
  const [minAmount, setMinAmount] = useState(99);
  const [maxDiscount, setMaxDiscount] = useState(1000);
  const [totalIssued, setTotalIssued] = useState(500);
  const [startDate, setStartDate] = useState('2026-01-01');
  const [expiryDate, setExpiryDate] = useState('2026-12-31');

  const openCreateModal = () => {
    setEditingId(null);
    setCode('');
    setBannerTitle('');
    setBannerSubtitle('');
    setBadgeText('ADMIN TOP DEAL');
    setBannerImageUrl(
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1000&q=80'
    );
    setMobileBannerImageUrl('');
    setCtaButtonText('Apply Coupon Now');
    setDestinationPage('cart');
    setApplicableItem('all');
    setTargetAudience('all');
    setDiscountType('percentage');
    setDiscountValue(25);
    setMinAmount(99);
    setMaxDiscount(1000);
    setTotalIssued(500);
    setStartDate(new Date().toISOString().split('T')[0]);
    setExpiryDate('2026-12-31');
    setModalOpen(true);
  };

  const openEditModal = (c: CouponOffer) => {
    setEditingId(c.id);
    setCode(c.code);
    setBannerTitle(c.bannerTitle || '');
    setBannerSubtitle(c.bannerSubtitle || '');
    setBadgeText(c.badgeText || 'ADMIN OFFER');
    setBannerImageUrl(c.bannerImageUrl || '');
    setMobileBannerImageUrl(c.mobileBannerImageUrl || '');
    setCtaButtonText(c.ctaButtonText || 'Apply Coupon Now');
    setDestinationPage(c.destinationPage || 'cart');
    setApplicableItem(c.applicableItem || c.targetPlan || 'all');
    setTargetAudience(c.targetAudience || 'all');
    setDiscountType(c.discountType);
    setDiscountValue(c.discountValue);
    setMinAmount(c.minAmount || 0);
    setMaxDiscount(c.maxDiscount || 1000);
    setTotalIssued(c.totalIssued || 500);
    setStartDate(c.startDate || '2026-01-01');
    setExpiryDate(c.expiryDate || '2026-12-31');
    setModalOpen(true);
  };

  const [bannerSavedNotice, setBannerSavedNotice] = useState<string | null>(null);

  const handleSaveBannerImageFile = (imgUrl: string, couponCode: string) => {
    if (!imgUrl) return;
    const a = document.createElement('a');
    a.href = imgUrl;
    a.download = `VYAPARRISE_Order_Banner_${couponCode || 'DEAL'}.png`;
    a.target = '_blank';
    a.click();
    setBannerSavedNotice(`Banner file saved for coupon ${couponCode || 'DEAL'}!`);
    setTimeout(() => setBannerSavedNotice(null), 3500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    const cleanCode = code.toUpperCase().trim();
    onCreateCoupon({
      id: editingId || undefined,
      code: cleanCode,
      bannerTitle:
        bannerTitle.trim() ||
        `${cleanCode} Mega Deal — ${
          discountType === 'percentage' ? `${discountValue}% OFF` : `₹${discountValue} OFF`
        }`,
      bannerSubtitle:
        bannerSubtitle.trim() ||
        `Apply promo code ${cleanCode} on the Cart & Orders page for instant discount on Plans, Add-ons & Templates!`,
      badgeText: badgeText.trim() || 'ADMIN OFFER',
      bannerImageUrl: bannerImageUrl.trim(),
      mobileBannerImageUrl: mobileBannerImageUrl.trim() || bannerImageUrl.trim(),
      ctaButtonText: ctaButtonText.trim() || 'Apply Coupon Now',
      destinationPage,
      applicableItem,
      targetPlan: applicableItem,
      targetAudience,
      discountType,
      discountValue: Number(discountValue),
      minAmount: Number(minAmount) || 0,
      maxDiscount: Number(maxDiscount) || undefined,
      totalIssued: Number(totalIssued) || 100,
      startDate,
      expiryDate,
    });
    setModalOpen(false);
  };

  const handleArchiveToggle = async (c: CouponOffer) => {
    try {
      await fetch('/api/super-admin/coupons/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: c.id,
          archived: !c.archived,
          active: c.archived ? true : false,
        }),
      });
    } catch {
      // ignore
    }
    if (onToggleCoupon) {
      onToggleCoupon(c.id, !!c.archived);
    }
  };

  const visibleCoupons = coupons.filter((c) => (showArchived ? !!c.archived : !c.archived));
  const activeBannerCoupon = coupons.find((c) => c.active && !c.archived) || coupons[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <h1 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <TicketPercent className="w-5 h-5 text-[#0984E3]" />
            <span>Promotional Banners, Coupons &amp; Offer Deals Management</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Create, edit, preview, schedule, and target promotional banners &amp; coupons across the merchant <strong>Orders &amp; Deals</strong> and <strong>Cart &amp; Plans</strong> pages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowArchived((prev) => !prev)}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition cursor-pointer ${
              showArchived
                ? 'bg-slate-800 text-white border-slate-800'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            <span>{showArchived ? 'Showing Archived' : 'View Archived'}</span>
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white font-bold text-xs shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Promotional Banner &amp; Offer</span>
          </button>
        </div>
      </div>

      {/* =================================================================== */}
      {/* DEDICATED ORDER PAGE BANNER & COUPON SECTION (Rounded-Rectangle)    */}
      {/* =================================================================== */}
      {activeBannerCoupon && (
        <div className="bg-white p-5 rounded-3xl border border-blue-200 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#0984E3]">
                <Eye className="w-4 h-4" />
                Dedicated Customer Order Page Banner Section (Rounded-Rectangle Banner + Coupon Details)
              </span>
              <p className="text-xs text-slate-500 mt-0.5">
                Compact promotional banner strip displayed inside the customer&apos;s Order Details page with coupon code, discount type (Fixed ₹ or Percentage %), and direct cart application.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleSaveBannerImageFile(
                    activeBannerCoupon.bannerImageUrl || '',
                    activeBannerCoupon.code
                  )
                }
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#0984E3]" />
                <span>Save Banner File</span>
              </button>
              <button
                type="button"
                onClick={() => openEditModal(activeBannerCoupon)}
                className="px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Order Banner</span>
              </button>
            </div>
          </div>

          {bannerSavedNotice && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{bannerSavedNotice}</span>
            </div>
          )}

          {/* Compact Rounded-Rectangle Banner Preview */}
          <div className="rounded-[24px] bg-gradient-to-r from-[#1E272E] via-[#0B2545] to-[#0984E3] text-white border border-cyan-400/30 p-3.5 sm:p-4 shadow-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3.5">
            <div className="flex items-center gap-3.5 min-w-0 flex-1">
              {activeBannerCoupon.bannerImageUrl && (
                <img
                  src={activeBannerCoupon.bannerImageUrl}
                  alt={activeBannerCoupon.code}
                  className="w-24 h-14 sm:w-28 sm:h-16 rounded-2xl object-cover shrink-0 border-2 border-white/25 shadow-xs"
                />
              )}
              <div className="min-w-0 space-y-1">
                <p className="text-xs sm:text-sm font-black text-white truncate">
                  {activeBannerCoupon.bannerTitle || `${activeBannerCoupon.code} Special Offer`}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-cyan-200 font-semibold">
                  <span>
                    {activeBannerCoupon.discountType === 'fixed'
                      ? `Fixed Discount: Flat ₹${activeBannerCoupon.discountValue} OFF`
                      : `Percentage Discount: ${activeBannerCoupon.discountValue}% OFF`}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Min Order: ₹{activeBannerCoupon.minAmount || 0}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-black/35 border border-amber-400/40">
                <span className="font-mono text-xs font-black tracking-wider text-amber-300">
                  {activeBannerCoupon.code}
                </span>
              </div>
              <span className="px-3.5 py-2 rounded-2xl bg-[#00CEC9] text-slate-950 text-xs font-black">
                Apply Coupon in Cart
              </span>
            </div>
          </div>

          {/* Detailed Coupon Breakdown (Fixed vs Percentage) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Coupon Code
              </span>
              <span className="font-mono font-black text-sm text-[#0984E3] mt-0.5 block">
                {activeBannerCoupon.code}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Discount Type
              </span>
              <span className="font-black text-slate-900 mt-0.5 block">
                {activeBannerCoupon.discountType === 'fixed'
                  ? 'Fixed Amount (Flat ₹ OFF)'
                  : 'Percentage (% OFF)'}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
              <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                Discount Value
              </span>
              <span className="font-black text-sm text-emerald-700 mt-0.5 block">
                {activeBannerCoupon.discountType === 'fixed'
                  ? `Flat ₹${activeBannerCoupon.discountValue} OFF`
                  : `${activeBannerCoupon.discountValue}% OFF${
                      activeBannerCoupon.maxDiscount
                        ? ` (Up to ₹${activeBannerCoupon.maxDiscount})`
                        : ''
                    }`}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase text-slate-400 block">
                Min Order &amp; Expiry
              </span>
              <span className="font-bold text-slate-800 mt-0.5 block">
                Min ₹{activeBannerCoupon.minAmount || 0} • Exp: {activeBannerCoupon.expiryDate}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Coupons & Promotional Banners Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {visibleCoupons.map((c) => (
          <div
            key={c.id}
            className="rounded-2xl bg-white border border-slate-200 shadow-2xs overflow-hidden flex flex-col justify-between"
          >
            <div>
              {c.bannerImageUrl && (
                <div className="h-32 w-full relative bg-slate-900">
                  <img
                    src={c.bannerImageUrl}
                    alt={c.bannerTitle}
                    className="w-full h-full object-cover opacity-85"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase bg-[#0984E3] text-white">
                    {c.badgeText || 'PROMO BANNER'}
                  </span>
                  <span
                    className={`absolute top-2.5 right-2.5 text-[10px] font-extrabold px-2.5 py-0.5 rounded-md border ${
                      c.active
                        ? 'bg-emerald-500 text-white border-emerald-400'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {c.active ? 'Published' : 'Paused'}
                  </span>
                </div>
              )}

              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-black text-[#0984E3] bg-blue-50 px-3 py-1 rounded-lg border border-blue-200 tracking-wider">
                    {c.code}
                  </span>
                  <span className="text-xl font-black text-slate-900">
                    {c.discountType === 'percentage'
                      ? `${c.discountValue}% OFF`
                      : `₹${c.discountValue} OFF`}
                  </span>
                </div>

                <div className="space-y-1">
                  <p className="text-xs sm:text-sm font-black text-slate-900 line-clamp-1">
                    {c.bannerTitle || `${c.code} Promotional Offer`}
                  </p>
                  <p className="text-slate-500 text-[11px] line-clamp-2 leading-relaxed">
                    {c.bannerSubtitle || 'Valid on Subscription Plans, Add-ons & Invoice Templates'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div className="flex items-center gap-1 text-slate-600">
                    <Users className="w-3.5 h-3.5 text-[#0984E3]" />
                    <span className="truncate capitalize">
                      Audience: <strong>{c.targetAudience || 'All'}</strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-slate-600">
                    <MousePointerClick className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      Clicks: <strong>{c.clicksCount || 0}</strong>
                    </span>
                  </div>
                  <div className="text-slate-500">
                    Min Order: <strong className="text-slate-800">₹{c.minAmount || 0}</strong>
                  </div>
                  <div className="text-slate-500">
                    Used: <strong className="text-slate-800">{c.usedCount}/{c.totalIssued}</strong>
                  </div>
                </div>

                <div className="flex items-center justify-between text-[10.5px] text-slate-500 pt-1">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {c.startDate || '2026-01-01'} → {c.expiryDate}
                  </span>
                  <span className="font-bold text-[#0984E3] uppercase">
                    CTA: {c.ctaButtonText || 'Apply'}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 pb-4 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
              <button
                type="button"
                onClick={() => openEditModal(c)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#0984E3]" />
                Edit
              </button>

              {onToggleCoupon && (
                <button
                  type="button"
                  onClick={() => onToggleCoupon(c.id, !c.active)}
                  className={`flex-1 py-1.5 px-2.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1 transition cursor-pointer ${
                    c.active
                      ? 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{c.active ? 'Deactivate' : 'Activate'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleArchiveToggle(c)}
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition cursor-pointer"
                title={c.archived ? 'Restore Banner' : 'Archive Banner'}
              >
                <Archive className="w-4 h-4" />
              </button>

              {onDeleteCoupon && (
                <button
                  type="button"
                  onClick={() => onDeleteCoupon(c.id)}
                  className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                  title="Delete Offer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Create / Edit Promotional Banner & Coupon Modal with Live Preview */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-black text-slate-900">
                  {editingId
                    ? 'Edit Promotional Banner & Coupon'
                    : 'Create Promotional Banner & Coupon'}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure banner image, target audience, CTA destination, validity dates, and live preview
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live Preview Inside Modal before Publishing */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Order Reference Compact Banner Preview (Photo + 1-Line Text + Coupon Code)
              </span>
              <div className="rounded-xl bg-slate-900 text-white border border-slate-200 overflow-hidden flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-2.5 sm:pr-4">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {bannerImageUrl && (
                    <img
                      src={bannerImageUrl}
                      alt="Preview"
                      className="w-20 h-11 rounded-lg object-cover shrink-0 border border-white/15"
                    />
                  )}
                  <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                    {bannerTitle || `${code || 'PROMO25'} Special Offer`}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-lg bg-white/10 border border-amber-400/40 font-mono text-xs font-black text-amber-300">
                    {code || 'PROMO25'}
                  </span>
                  <span className="px-3 py-1 rounded-lg bg-[#00CEC9] text-slate-950 text-[11px] font-black">
                    Apply
                  </span>
                </div>
              </div>
            </div>

            <form onSubmit={handleSave} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Coupon Code *</label>
                  <input
                    type="text"
                    required
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="DIWALI50, WA20"
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    1-Line Banner Message (Shown Inside Order Reference) *
                  </label>
                  <input
                    type="text"
                    required
                    value={bannerTitle}
                    onChange={(e) => setBannerTitle(e.target.value)}
                    placeholder="e.g. Flat 25% OFF on Next Renewal!"
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  />
                </div>
              </div>

              {/* DRAG & DROP + FILE SAVE PHOTO BANNER STUDIO (DESKTOP & MOBILE) */}
              <div className="space-y-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#0984E3]" />
                    Banner Upload Studio (Desktop &amp; Mobile Aspect Ratios)
                  </span>
                  {bannerImageUrl && (
                    <button
                      type="button"
                      onClick={() => handleSaveBannerImageFile(bannerImageUrl, code || 'BANNER')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3 h-3" />
                      <span>Save Campaign Image</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <FileUploadDropzone
                    label="Desktop Banner Image (16:5 Wide Strip)"
                    helperText="Drag & drop or choose file (JPG, PNG, WEBP up to 5MB)"
                    value={bannerImageUrl}
                    onChange={(dataUrl) => setBannerImageUrl(dataUrl)}
                    maxSizeMb={5}
                    aspectRatioHint="Desktop 16:5"
                    compact={true}
                  />

                  <FileUploadDropzone
                    label="Mobile Banner Image (Optional Compact Strip)"
                    helperText="Drag & drop mobile banner or leave blank to auto-fit"
                    value={mobileBannerImageUrl}
                    onChange={(dataUrl) => setMobileBannerImageUrl(dataUrl)}
                    maxSizeMb={5}
                    aspectRatioHint="Mobile 3:1"
                    compact={true}
                  />
                </div>

                <input
                  type="text"
                  value={bannerImageUrl}
                  onChange={(e) => setBannerImageUrl(e.target.value)}
                  placeholder="Or paste Desktop Banner Image URL..."
                  className="w-full p-2 bg-white border border-slate-300 rounded-xl text-slate-900 font-mono text-[11px]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Target Audience</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  >
                    <option value="all">All Users</option>
                    <option value="starter">Starter Plan Users</option>
                    <option value="pro">Professional Plan Users</option>
                    <option value="business">Business Plan Users</option>
                    <option value="new_users">New Users</option>
                    <option value="existing_users">Existing Users</option>
                    <option value="expired_users">Expired Users</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Applicable Plan / Add-on</label>
                  <select
                    value={applicableItem}
                    onChange={(e) => setApplicableItem(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  >
                    <option value="all">All Plans &amp; Add-ons</option>
                    <option value="starter">Starter Plan</option>
                    <option value="pro">Professional Plan</option>
                    <option value="business">Business Plan</option>
                    <option value="annual_plans">Annual Plans (10+2)</option>
                    <option value="whatsapp_addon">Automatic WhatsApp Add-on</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Destination Page</label>
                  <select
                    value={destinationPage}
                    onChange={(e) => setDestinationPage(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  >
                    <option value="cart">Cart &amp; Checkout</option>
                    <option value="subscription">Subscription Plans &amp; Add-ons</option>
                    <option value="orders">Orders &amp; Deals</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-semibold"
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Flat Rupee (₹)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Discount Value</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={minAmount}
                    onChange={(e) => setMinAmount(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">Max Usage Limit</label>
                  <input
                    type="number"
                    min={1}
                    value={totalIssued}
                    onChange={(e) => setTotalIssued(Number(e.target.value))}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">Start Date</label>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">End / Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-xs font-black text-white shadow-sm cursor-pointer"
                >
                  {editingId ? 'Save Changes & Publish' : 'Publish Banner & Coupon'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
export default CouponsOffersTab;
