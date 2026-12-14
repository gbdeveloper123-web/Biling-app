import { CouponOffer } from '../types/superAdmin';
import { CartItem } from '../types';

export interface PlatformOrderRecord {
  orderId: string;
  invoiceNumber: string;
  businessId: string;
  businessName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerGstin?: string;
  billingAddress?: string;
  createdAt: string;
  expiryDate?: string;
  status:
    | 'Processing'
    | 'Confirmed'
    | 'Packed'
    | 'Shipped'
    | 'Out for Delivery'
    | 'Delivered'
    | 'Completed'
    | 'Cancelled'
    | 'Returned'
    | 'Refunded';
  paymentStatus: 'Paid' | 'Pending' | 'Failed' | 'Refunded';
  paymentMethod: string;
  transactionRef: string;
  subtotal: number;
  gstAmount: number;
  originalGrandTotal: number;
  couponCode?: string;
  couponDiscount: number;
  grandTotal: number;
  items: CartItem[];
  activatedSubscriptions?: any[];
  activatedAddOns?: any[];
  unlockedTemplates?: string[];
  timeline: {
    step: string;
    description: string;
    timestamp: string;
    completed: boolean;
  }[];
}

export const COUPONS_STORAGE_KEY = 'vyaprix_platform_coupons_v1';
export const ORDERS_STORAGE_KEY_PREFIX = 'vyaprix_orders_history_';
export const SELECTED_ORDER_ID_KEY = 'vyaprix_selected_order_id';
export const AUTO_APPLY_COUPON_KEY = 'vyaprix_auto_apply_coupon';

export const DEFAULT_PLATFORM_COUPONS: CouponOffer[] = [
  {
    id: 'cpn_welcome30',
    code: 'WELCOME30',
    bannerTitle: 'Mega Business Upgrade Deal — Flat 30% OFF',
    bannerSubtitle:
      'Unlock Professional or Business Plan, Automatic WhatsApp Add-on & Premium Templates at 30% instant discount!',
    badgeText: 'ADMIN TOP DEAL',
    bannerImageUrl:
      'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1000&q=80',
    ctaButtonText: 'Claim 30% OFF Deal',
    destinationPage: 'cart',
    applicableItem: 'all',
    targetAudience: 'all',
    startDate: '2026-01-01',
    discountType: 'percentage',
    discountValue: 30,
    targetPlan: 'all',
    minAmount: 99,
    maxDiscount: 1500,
    totalIssued: 500,
    usedCount: 142,
    remainingCount: 358,
    clicksCount: 418,
    expiryDate: '2026-12-31',
    active: true,
    archived: false,
    firstPaymentOnly: false,
    revenueImpact: 42600,
  },
  {
    id: 'cpn_fest500',
    code: 'VYAPAR200',
    bannerTitle: 'Special Annual Plan Cashback — ₹200 Instant OFF',
    bannerSubtitle:
      'Save flat ₹200 on any Annual Subscription (10M Pay + 2M FREE) or Multi-Unit Add-on bundle above ₹499.',
    badgeText: 'FESTIVE OFFER',
    bannerImageUrl:
      'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=1000&q=80',
    ctaButtonText: 'Apply ₹200 OFF',
    destinationPage: 'subscription',
    applicableItem: 'annual_plans',
    targetAudience: 'all',
    startDate: '2026-01-01',
    discountType: 'fixed',
    discountValue: 200,
    targetPlan: 'all',
    minAmount: 499,
    totalIssued: 300,
    usedCount: 89,
    remainingCount: 211,
    clicksCount: 265,
    expiryDate: '2026-12-31',
    active: true,
    archived: false,
    firstPaymentOnly: false,
    revenueImpact: 17800,
  },
  {
    id: 'cpn_whatsapp20',
    code: 'WA20',
    bannerTitle: 'WhatsApp Connect Booster — 20% OFF Automation Add-on',
    bannerSubtitle:
      'Automate 300+ monthly GST invoice & payment reminder messages via VYAPARRISE Official WhatsApp API.',
    badgeText: 'WHATSAPP DEAL',
    bannerImageUrl:
      'https://images.unsplash.com/photo-1611746872915-64382b5c76da?auto=format&fit=crop&w=1000&q=80',
    ctaButtonText: 'Get WhatsApp Add-on',
    destinationPage: 'subscription',
    applicableItem: 'whatsapp_addon',
    targetAudience: 'all',
    startDate: '2026-01-01',
    discountType: 'percentage',
    discountValue: 20,
    targetPlan: 'all',
    minAmount: 50,
    maxDiscount: 300,
    totalIssued: 500,
    usedCount: 64,
    remainingCount: 436,
    clicksCount: 190,
    expiryDate: '2026-12-31',
    active: true,
    archived: false,
    firstPaymentOnly: false,
    revenueImpact: 6336,
  },
  {
    id: 'cpn_pro15',
    code: 'PRO15',
    bannerTitle: 'Starter & Pro Booster — 15% Instant Savings',
    bannerSubtitle:
      'Applicable on all Monthly Plans, Extra Staff Seats, Product Packs & AI Assistant Credits.',
    badgeText: 'INSTANT SAVE',
    bannerImageUrl:
      'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1000&q=80',
    ctaButtonText: 'Apply 15% OFF',
    destinationPage: 'cart',
    applicableItem: 'all',
    targetAudience: 'all',
    startDate: '2026-01-01',
    discountType: 'percentage',
    discountValue: 15,
    targetPlan: 'all',
    minAmount: 8,
    maxDiscount: 500,
    totalIssued: 1000,
    usedCount: 310,
    remainingCount: 690,
    clicksCount: 512,
    expiryDate: '2026-12-31',
    active: true,
    archived: false,
    firstPaymentOnly: false,
    revenueImpact: 19450,
  },
];

export function getStoredPlatformCoupons(): CouponOffer[] {
  try {
    const raw = localStorage.getItem(COUPONS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_PLATFORM_COUPONS;
}

export function saveStoredPlatformCoupons(coupons: CouponOffer[]): void {
  try {
    localStorage.setItem(COUPONS_STORAGE_KEY, JSON.stringify(coupons));
    window.dispatchEvent(new CustomEvent('vyapar_coupons_updated', { detail: coupons }));
  } catch {
    // ignore storage errors
  }
}

export async function fetchLivePlatformCoupons(plan?: string): Promise<CouponOffer[]> {
  const localCoupons = getStoredPlatformCoupons();
  try {
    const query = plan ? `?plan=${encodeURIComponent(plan)}` : '';
    const res = await fetch(`/api/coupons/active${query}`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.allCoupons) && data.allCoupons.length > 0) {
        const mergedMap = new Map<string, CouponOffer>();
        for (const c of localCoupons) {
          mergedMap.set(c.code.toUpperCase(), c);
        }
        for (const s of data.allCoupons) {
          const existing = mergedMap.get(String(s.code).toUpperCase());
          mergedMap.set(String(s.code).toUpperCase(), {
            ...existing,
            ...s,
            bannerTitle:
              s.bannerTitle ||
              existing?.bannerTitle ||
              `${s.code} — ${
                s.discountType === 'percentage' ? `${s.discountValue}% OFF` : `₹${s.discountValue} OFF`
              } Special Offer`,
            bannerSubtitle:
              s.bannerSubtitle ||
              existing?.bannerSubtitle ||
              `Use code ${s.code} on Cart & Plans checkout for instant discount!`,
            badgeText: s.badgeText || existing?.badgeText || 'ADMIN OFFER',
          });
        }
        const merged = Array.from(mergedMap.values());
        saveStoredPlatformCoupons(merged);
        return merged;
      }
    }
  } catch {
    // fallback to local
  }
  return localCoupons;
}

export async function recordPromoBannerClick(couponId: string): Promise<void> {
  try {
    await fetch('/api/coupons/click', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: couponId }),
    });
  } catch {
    // ignore
  }
}

export async function recordPromoBannerImpression(couponId: string): Promise<void> {
  if (!couponId) return;
  try {
    await fetch('/api/coupons/impression', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: couponId }),
    });
  } catch {
    // ignore
  }
}

export function calculateCouponDiscount(
  coupon: CouponOffer | null,
  subtotal: number
): { valid: boolean; discountAmount: number; reason?: string } {
  if (!coupon) {
    return { valid: false, discountAmount: 0 };
  }
  if (!coupon.active) {
    return { valid: false, discountAmount: 0, reason: 'This coupon is currently inactive.' };
  }
  if (coupon.remainingCount <= 0) {
    return { valid: false, discountAmount: 0, reason: 'This coupon has reached its redemption limit.' };
  }
  if (subtotal < (coupon.minAmount || 0)) {
    return {
      valid: false,
      discountAmount: 0,
      reason: `Minimum order value of ₹${coupon.minAmount} required for ${coupon.code}.`,
    };
  }

  let discount = 0;
  if (coupon.discountType === 'percentage') {
    discount = Math.round((subtotal * coupon.discountValue) / 100);
    if (coupon.maxDiscount && discount > coupon.maxDiscount) {
      discount = coupon.maxDiscount;
    }
  } else {
    discount = coupon.discountValue;
  }

  discount = Math.min(subtotal, Math.max(0, discount));
  return { valid: true, discountAmount: discount };
}

export function getStoredOrders(businessId: string, businessName = 'My Store'): PlatformOrderRecord[] {
  const key = `${ORDERS_STORAGE_KEY_PREFIX}${businessId || 'default'}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveOrderToHistory(
  businessId: string,
  order: PlatformOrderRecord
): PlatformOrderRecord[] {
  const key = `${ORDERS_STORAGE_KEY_PREFIX}${businessId || 'default'}`;
  const current = getStoredOrders(businessId);
  const filtered = current.filter((o) => o.orderId !== order.orderId);
  const updated = [order, ...filtered];
  try {
    localStorage.setItem(key, JSON.stringify(updated));
    localStorage.setItem(SELECTED_ORDER_ID_KEY, order.orderId);
    window.dispatchEvent(new CustomEvent('vyapar_orders_updated', { detail: updated }));
  } catch {
    // ignore
  }
  return updated;
}

export function setSelectedOrderForView(orderId: string | null): void {
  try {
    if (orderId) {
      localStorage.setItem(SELECTED_ORDER_ID_KEY, orderId);
    } else {
      localStorage.removeItem(SELECTED_ORDER_ID_KEY);
    }
  } catch {
    // ignore
  }
}

export function getSelectedOrderForView(): string | null {
  try {
    return localStorage.getItem(SELECTED_ORDER_ID_KEY);
  } catch {
    return null;
  }
}

// ============================================================================
// SUPER ADMIN TRIAL / SUBSCRIPTION ACCESS GRANT -> CUSTOMER DASHBOARD BANNER
// ============================================================================
export interface GrantedAccessBannerRecord {
  id: string;
  businessId: string;
  businessName: string;
  grantedPlan: 'starter' | 'pro' | 'business' | 'trial';
  grantedPlanLabel: string;
  durationDays: number;
  durationLabel: string;
  bannerMessage: string;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
  dismissed?: boolean;
}

export const GRANTED_ACCESS_BANNERS_KEY = 'vyaprix_granted_access_banners_v1';

export function getGrantedAccessBanners(): GrantedAccessBannerRecord[] {
  try {
    const raw = localStorage.getItem(GRANTED_ACCESS_BANNERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'grant_welcome_01',
      businessId: 'biz_01',
      businessName: 'Golden Bazaar Superstore',
      grantedPlan: 'business',
      grantedPlanLabel: 'Business Pro Plan (VIP Trial Access)',
      durationDays: 14,
      durationLabel: '14 Days Free Access',
      bannerMessage:
        'Congratulations! Complimentary VIP Trial & Subscription Access has been activated for your business account by VYAPARRISE Admin.',
      grantedBy: 'Super Admin',
      grantedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
      dismissed: false,
    },
  ];
}

export function saveGrantedAccessBanner(record: GrantedAccessBannerRecord): GrantedAccessBannerRecord[] {
  const existing = getGrantedAccessBanners().filter((r) => r.id !== record.id);
  const updated = [record, ...existing];
  try {
    localStorage.setItem(GRANTED_ACCESS_BANNERS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('vyapar_access_grant_updated', { detail: updated }));
  } catch {
    // ignore
  }
  return updated;
}

export function dismissGrantedAccessBanner(id: string): void {
  const updated = getGrantedAccessBanners().map((r) =>
    r.id === id ? { ...r, dismissed: true } : r
  );
  try {
    localStorage.setItem(GRANTED_ACCESS_BANNERS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('vyapar_access_grant_updated', { detail: updated }));
  } catch {
    // ignore
  }
}

// ============================================================================
// CUSTOMER REFERRAL PROGRAM (2% NEW USER DISCOUNT + NEXT MONTH/YEAR REWARD)
// ============================================================================
export type ReferralBusinessStatus =
  | 'Registered'
  | 'Trial Active'
  | 'Subscription Purchased'
  | 'Reward Qualified'
  | 'Duplicate / Ineligible'
  | 'Refunded / Reversed';

export type ReferralRewardLedgerStatus =
  | 'Pending'
  | 'Qualified'
  | 'Credited'
  | 'Applied'
  | 'Reversed'
  | 'Rejected';

export interface ReferredBusinessRecord {
  id: string;
  businessName: string;
  ownerName: string;
  phone: string;
  registrationDate: string;
  referralStatus: ReferralBusinessStatus;
  purchasedPlan: string;
  firstEligiblePurchaseDate: string;
  firstPurchaseAmount: number;
  newUserDiscountStatus: string; // e.g. "2% Instant Discount Applied (₹60)"
  referrerRewardStatus: ReferralRewardLedgerStatus;
  rewardContributionPercent: number; // 10 for 1st, 5 for subsequent
}

export interface ReferralRewardHistoryEntry {
  rewardId: string;
  referralBusinessName: string;
  referredPlanName: string;
  referralSequenceNumber: number;
  rewardPercentage: number; // 10% for 1st, +5% for subsequent, capped at 30%
  cumulativeRenewalDiscountPercent: number; // up to 30%
  estimatedRewardValue: number;
  status: ReferralRewardLedgerStatus;
  eligibleRenewalCycle: string;
  qualifiedDate: string;
  appliedDate?: string;
  calculationExplanation: string;
}

export interface ReferralProgramState {
  referralCode: string;
  businessId: string;
  businessName: string;
  referralStatus: 'Active' | 'Paused' | 'Under Review';
  successfulReferralsCount: number;
  pendingReferralsCount: number;
  nextCycleDiscountPercent: number; // 10% first + 5% each additional, max 30%
  totalRewardsEarnedValue: number;
  eligibleCycleLabel: string; // "Next Monthly or Yearly Renewal"
  referredBusinesses: ReferredBusinessRecord[];
  rewardHistory: ReferralRewardHistoryEntry[];
  referredStores: {
    id: string;
    storeName: string;
    date: string;
    newUserDiscountGiven: string;
    referrerReward: string;
  }[];
}

export const REFERRAL_PROGRAM_STORAGE_KEY = 'vyaprix_referral_program_v2';
export const APPLIED_REFERRAL_CODE_KEY = 'vyaprix_applied_referral_code';

export function calculateReferralRenewalDiscountPercent(qualifiedCount: number): number {
  if (qualifiedCount <= 0) return 0;
  return Math.min(30, 10 + (qualifiedCount - 1) * 5);
}

export function generateMerchantReferralCode(businessId: string, businessName: string): string {
  const cleanName = (businessName || 'VYAPAR')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4)
    .padEnd(4, 'X');
  const cleanId = (businessId || '01')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase()
    .slice(-2)
    .padStart(2, '0');
  return `VYREF-${cleanName}${cleanId}`;
}

export function getMerchantReferralState(
  businessId: string,
  businessName: string
): ReferralProgramState {
  const code = generateMerchantReferralCode(businessId, businessName);
  try {
    const raw = localStorage.getItem(`${REFERRAL_PROGRAM_STORAGE_KEY}_${businessId}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.referralCode && Array.isArray(parsed.referredBusinesses)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  const defaultReferredBusinesses: ReferredBusinessRecord[] = [
    {
      id: 'ref_biz_101',
      businessName: 'Sharma Electronics & Appliances',
      ownerName: 'Vikram Sharma',
      phone: '+91 98111 22334',
      registrationDate: '2026-01-12',
      referralStatus: 'Reward Qualified',
      purchasedPlan: 'Professional Yearly (₹2,990)',
      firstEligiblePurchaseDate: '2026-01-14',
      firstPurchaseAmount: 2990,
      newUserDiscountStatus: '2% Instant Discount Applied (₹60)',
      referrerRewardStatus: 'Credited',
      rewardContributionPercent: 10,
    },
    {
      id: 'ref_biz_102',
      businessName: 'Vardhman Textiles & Sarees',
      ownerName: 'Rajesh Vardhman',
      phone: '+91 98250 88990',
      registrationDate: '2026-02-03',
      referralStatus: 'Reward Qualified',
      purchasedPlan: 'Business Yearly (₹4,990)',
      firstEligiblePurchaseDate: '2026-02-05',
      firstPurchaseAmount: 4990,
      newUserDiscountStatus: '2% Instant Discount Applied (₹100)',
      referrerRewardStatus: 'Qualified',
      rewardContributionPercent: 5,
    },
    {
      id: 'ref_biz_103',
      businessName: 'Gupta Kirana & Provision Store',
      ownerName: 'Suresh Gupta',
      phone: '+91 98390 44556',
      registrationDate: '2026-02-19',
      referralStatus: 'Trial Active',
      purchasedPlan: 'Starter Plan (Trial)',
      firstEligiblePurchaseDate: 'Pending First Paid Checkout',
      firstPurchaseAmount: 0,
      newUserDiscountStatus: '2% Instant Discount Reserved on Checkout',
      referrerRewardStatus: 'Pending',
      rewardContributionPercent: 5,
    },
  ];

  const defaultRewardHistory: ReferralRewardHistoryEntry[] = [
    {
      rewardId: 'RWD-2026-001',
      referralBusinessName: 'Sharma Electronics & Appliances',
      referredPlanName: 'Professional Yearly Plan',
      referralSequenceNumber: 1,
      rewardPercentage: 10,
      cumulativeRenewalDiscountPercent: 10,
      estimatedRewardValue: 499,
      status: 'Credited',
      eligibleRenewalCycle: 'Next Monthly or Yearly Plan Renewal',
      qualifiedDate: '2026-01-14',
      appliedDate: 'Ready for Next Renewal',
      calculationExplanation:
        '1st Qualified Referral: Unlocked 10% base renewal discount on your next subscription renewal.',
    },
    {
      rewardId: 'RWD-2026-002',
      referralBusinessName: 'Vardhman Textiles & Sarees',
      referredPlanName: 'Business Yearly Plan',
      referralSequenceNumber: 2,
      rewardPercentage: 5,
      cumulativeRenewalDiscountPercent: 15,
      estimatedRewardValue: 250,
      status: 'Qualified',
      eligibleRenewalCycle: 'Next Monthly or Yearly Plan Renewal',
      qualifiedDate: '2026-02-05',
      appliedDate: 'Ready for Next Renewal',
      calculationExplanation:
        '2nd Qualified Referral: Added +5% bonus renewal discount (Total 15% active renewal discount, max cap 30%).',
    },
    {
      rewardId: 'RWD-2026-003',
      referralBusinessName: 'Gupta Kirana & Provision Store',
      referredPlanName: 'Starter Plan (Trial)',
      referralSequenceNumber: 3,
      rewardPercentage: 5,
      cumulativeRenewalDiscountPercent: 20,
      estimatedRewardValue: 250,
      status: 'Pending',
      eligibleRenewalCycle: 'Unlocks after First Verified Paid Subscription',
      qualifiedDate: 'Pending Payment Verification',
      calculationExplanation:
        '3rd Referral (Pending): Will add +5% renewal discount once referred store completes first paid plan purchase.',
    },
  ];

  const qualifiedCount = defaultReferredBusinesses.filter(
    (b) => b.referralStatus === 'Reward Qualified' || b.referralStatus === 'Subscription Purchased'
  ).length;
  const pendingCount = defaultReferredBusinesses.filter(
    (b) => b.referralStatus === 'Registered' || b.referralStatus === 'Trial Active'
  ).length;
  const activeDiscountPct = calculateReferralRenewalDiscountPercent(qualifiedCount);

  return {
    referralCode: code,
    businessId,
    businessName,
    referralStatus: 'Active',
    successfulReferralsCount: qualifiedCount,
    pendingReferralsCount: pendingCount,
    nextCycleDiscountPercent: activeDiscountPct,
    totalRewardsEarnedValue: 749,
    eligibleCycleLabel: 'Next Month or Yearly Renewal Discount Active',
    referredBusinesses: defaultReferredBusinesses,
    rewardHistory: defaultRewardHistory,
    referredStores: defaultReferredBusinesses.map((b) => ({
      id: b.id,
      storeName: b.businessName,
      date: b.registrationDate,
      newUserDiscountGiven: b.newUserDiscountStatus,
      referrerReward: `${b.rewardContributionPercent}% Renewal Discount (${b.referrerRewardStatus})`,
    })),
  };
}

export function recordNewReferralRedemption(
  businessId: string,
  businessName: string,
  newUserStoreName: string,
  purchasedPlan = 'Professional Yearly (₹2,990)',
  purchaseAmount = 2990
): ReferralProgramState {
  const current = getMerchantReferralState(businessId, businessName);
  const nextQualifiedCount = current.successfulReferralsCount + 1;
  const newCumulativePct = calculateReferralRenewalDiscountPercent(nextQualifiedCount);
  const previousPct = calculateReferralRenewalDiscountPercent(current.successfulReferralsCount);
  const addedPct = Math.max(0, newCumulativePct - previousPct);
  const today = new Date().toISOString().split('T')[0];
  const twoPctSaved = Math.max(1, Math.round((purchaseAmount * 2) / 100));
  const estRewardVal = Math.round((4990 * (addedPct || 5)) / 100);

  const newReferredBiz: ReferredBusinessRecord = {
    id: `ref_biz_${Date.now()}`,
    businessName: newUserStoreName || 'New Verified Merchant Store',
    ownerName: 'Verified Business Owner',
    phone: '+91 98990 11223',
    registrationDate: today,
    referralStatus: 'Reward Qualified',
    purchasedPlan,
    firstEligiblePurchaseDate: today,
    firstPurchaseAmount: purchaseAmount,
    newUserDiscountStatus: `2% Instant Discount Applied (₹${twoPctSaved})`,
    referrerRewardStatus: 'Credited',
    rewardContributionPercent: nextQualifiedCount === 1 ? 10 : 5,
  };

  const newRewardEntry: ReferralRewardHistoryEntry = {
    rewardId: `RWD-${new Date().getFullYear()}-${String(current.rewardHistory.length + 1).padStart(3, '0')}`,
    referralBusinessName: newReferredBiz.businessName,
    referredPlanName: purchasedPlan,
    referralSequenceNumber: nextQualifiedCount,
    rewardPercentage: nextQualifiedCount === 1 ? 10 : 5,
    cumulativeRenewalDiscountPercent: newCumulativePct,
    estimatedRewardValue: estRewardVal,
    status: 'Credited',
    eligibleRenewalCycle: 'Next Monthly or Yearly Plan Renewal',
    qualifiedDate: today,
    appliedDate: 'Ready for Next Renewal',
    calculationExplanation:
      nextQualifiedCount === 1
        ? '1st Qualified Referral: Unlocked 10% renewal discount on your next subscription renewal.'
        : nextQualifiedCount <= 5
        ? `${nextQualifiedCount}th Qualified Referral: Added +5% renewal discount (Total ${newCumulativePct}% active, max cap 30%).`
        : `${nextQualifiedCount}th Qualified Referral: Maximum 30% renewal discount cap reached for current cycle.`,
  };

  const updatedBusinesses = [newReferredBiz, ...current.referredBusinesses];
  const updatedHistory = [newRewardEntry, ...current.rewardHistory];

  const updated: ReferralProgramState = {
    ...current,
    successfulReferralsCount: nextQualifiedCount,
    nextCycleDiscountPercent: newCumulativePct,
    totalRewardsEarnedValue: current.totalRewardsEarnedValue + estRewardVal,
    referredBusinesses: updatedBusinesses,
    rewardHistory: updatedHistory,
    referredStores: updatedBusinesses.map((b) => ({
      id: b.id,
      storeName: b.businessName,
      date: b.registrationDate,
      newUserDiscountGiven: b.newUserDiscountStatus,
      referrerReward: `${b.rewardContributionPercent}% Renewal Discount (${b.referrerRewardStatus})`,
    })),
  };

  try {
    localStorage.setItem(`${REFERRAL_PROGRAM_STORAGE_KEY}_${businessId}`, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent('vyapar_referral_updated', { detail: updated }));
  } catch {
    // ignore
  }
  return updated;
}

export function validateReferralCodeForTwoPercentDiscount(
  enteredCode: string,
  subtotal: number,
  ownReferralCode?: string
): { valid: boolean; discountAmount: number; code: string; message: string } {
  const clean = (enteredCode || '').trim().toUpperCase();
  if (!clean || clean.length < 6 || !clean.startsWith('VYREF-')) {
    return {
      valid: false,
      discountAmount: 0,
      code: clean,
      message: 'Please enter a valid VYAPARRISE Referral Code starting with VYREF- (e.g. VYREF-GOLD01).',
    };
  }
  if (ownReferralCode && clean === ownReferralCode.trim().toUpperCase()) {
    return {
      valid: false,
      discountAmount: 0,
      code: clean,
      message: 'Self-referral is not permitted. Please enter a referral code shared by another business.',
    };
  }
  const discountAmount = Math.max(1, Math.round((subtotal * 2) / 100));
  return {
    valid: true,
    discountAmount,
    code: clean,
    message: `Referral code "${clean}" verified! You receive an instant 2% (₹${discountAmount}) new-user discount on your first eligible purchase, and the referring business qualifies for their renewal reward after payment confirmation.`,
  };
}


