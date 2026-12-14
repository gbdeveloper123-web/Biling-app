// ============================================================================
// VYAPARRISE — ONE-TIME REFERRAL COMMISSION ENGINE (Shared Client + Server)
// ============================================================================
// Strictly ONE-TIME referral commission on a referred user's FIRST verified
// paid subscription purchase (excluding GST & non-commissionable charges).
// Default formula: 10% of eligible subscription amount + ₹100 fixed bonus.
// Renewals, subsequent upgrades, and add-ons NEVER generate repeat commissions.
// ============================================================================

export type ReferralCommissionStatus =
  | 'awaiting_first_purchase'
  | 'pending_verification'
  | 'commission_generated'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'payout_pending'
  | 'paid'
  | 'reversed_adjusted';

export const REFERRAL_COMMISSION_STATUS_LABELS: Record<ReferralCommissionStatus, string> = {
  awaiting_first_purchase: 'Awaiting First Purchase',
  pending_verification: 'Pending Verification',
  commission_generated: 'Commission Generated',
  under_review: 'Under Review',
  approved: 'Approved',
  rejected: 'Rejected',
  payout_pending: 'Payout Pending',
  paid: 'Paid',
  reversed_adjusted: 'Reversed / Adjusted',
};

export type ReferralApprovalMode = 'manual_approval' | 'auto_approve_verified';

export type PendingConfigChangePolicy =
  | 'preserve_snapshot'
  | 'apply_new_to_pending_only';

export type PartialRefundPolicy =
  | 'recalculate_proportionally'
  | 'reverse_percentage_only'
  | 'full_reversal'
  | 'manual_review';

export interface ReferralPayoutSettings {
  minimumPayoutThreshold: number;
  supportedModes: string[];
  requirePayoutReference: boolean;
  settlementNote: string;
}

export interface ReferralConfiguration {
  configId: string;
  version: number;
  programEnabled: boolean;
  commissionPercentage: number; // Default: 10
  fixedBonusAmount: number; // Default: 100 (INR)
  minimumEligibleSubscriptionAmount: number; // Default: 199 (INR excl. GST)
  eligibleSubscriptionPlans: string[]; // e.g. ['starter', 'business', 'pro', 'enterprise']
  eligibilityRules: string;
  commissionApprovalMode: ReferralApprovalMode;
  pendingReferralPolicyOnConfigChange: PendingConfigChangePolicy;
  partialRefundPolicy: PartialRefundPolicy;
  payoutSettings: ReferralPayoutSettings;
  campaignStartDate?: string; // ISO date YYYY-MM-DD
  campaignEndDate?: string; // ISO date YYYY-MM-DD
  updatedBy: string;
  updatedAt: string;
}

export interface ReferralRelationship {
  referralId: string;
  referralCode: string;
  referrerUserId: string;
  referrerName: string;
  referrerBusinessId: string;
  referrerBusinessName: string;
  referredUserId: string;
  referredDisplayName: string;
  referredBusinessId: string;
  referredBusinessName: string;
  referredContactMasked: string;
  registrationDate: string;
  referralStatus: ReferralCommissionStatus;
  lockedAfterRegistration: true;
  firstEligiblePaymentId?: string;
  firstPurchaseDate?: string;
  firstSubscriptionPlan?: string;
  commissionGenerated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralReward {
  rewardId: string;
  referralId: string;
  referralCode: string;
  referrerUserId: string;
  referrerName: string;
  referrerBusinessId: string;
  referrerBusinessName: string;
  referredUserId: string;
  referredDisplayName: string;
  referredBusinessName: string;
  referredContactMasked: string;
  eligiblePaymentId: string;
  idempotencyKey: string;
  subscriptionPlan: string;
  billingCycle: 'monthly' | 'yearly';
  grossPaymentAmount: number;
  gstAmountExcluded: number;
  eligibleSubscriptionAmount: number; // Excl. GST and non-commissionable charges
  // Immutable Original Calculation Snapshot
  commissionPercentageSnapshot: number;
  originalPercentageCommission: number;
  fixedBonusSnapshot: number;
  originalCalculatedTotal: number;
  // Current / Active Values (may include Super Admin overrides)
  currentCommissionPercentage: number;
  percentageCommission: number;
  currentFixedBonus: number;
  manualBonus: number;
  manualAdjustment: number; // Positive or negative permitted adjustment
  finalCommissionAmount: number;
  commissionStatus: ReferralCommissionStatus;
  payoutStatus: 'not_eligible' | 'pending' | 'payout_pending' | 'paid' | 'reversed';
  payoutReference?: string;
  payoutDate?: string;
  payoutMethod?: string;
  payoutNotes?: string;
  payoutRecordedBy?: string;
  rejectionReason?: string;
  holdReason?: string;
  lastOverrideReason?: string;
  isOverridden: boolean;
  configVersionSnapshot: number;
  createdAt: string;
  approvedAt?: string;
  paidAt?: string;
  updatedAt: string;
}

export interface ReferralAuditLog {
  auditId: string;
  adminId: string;
  adminEmail: string;
  adminName: string;
  actionType:
    | 'global_config_updated'
    | 'reward_override'
    | 'status_approved'
    | 'status_rejected'
    | 'status_held'
    | 'status_payout_pending'
    | 'manual_payout_recorded'
    | 'refund_reversed_adjusted'
    | 'reward_generated';
  targetReferralId?: string;
  targetRewardId?: string;
  previousValues: Record<string, unknown>;
  updatedValues: Record<string, unknown>;
  reason: string;
  timestamp: string;
}

export interface ReferralOverrideInput {
  commissionPercentage?: number;
  fixedBonusAmount?: number;
  manualBonus?: number;
  manualAdjustment?: number;
  reason: string;
}

export interface ReferralOverrideDiffPreview {
  valid: boolean;
  error?: string;
  originalCommission: number;
  originalPercentage: number;
  originalFixedBonus: number;
  previousPercentage: number;
  newPercentage: number;
  previousFixedBonus: number;
  newFixedBonus: number;
  previousManualBonus: number;
  newManualBonus: number;
  previousManualAdjustment: number;
  newManualAdjustment: number;
  newPercentageCommission: number;
  previousTotal: number;
  newTotal: number;
  netDelta: number;
}

export interface ReferralAnalyticsSummary {
  totalReferrers: number;
  totalReferredRegistrations: number;
  totalFirstPaidConversions: number;
  conversionRatePercent: number;
  totalPercentageCommission: number;
  totalFixedBonuses: number;
  totalManualAdjustments: number;
  pendingLiabilityAmount: number;
  approvedCommissionAmount: number;
  totalPaidCommissionAmount: number;
  reversedCommissionAmount: number;
}

export const DEFAULT_REFERRAL_CONFIG: ReferralConfiguration = {
  configId: 'default_referral_config',
  version: 1,
  programEnabled: true,
  commissionPercentage: 10,
  fixedBonusAmount: 100,
  minimumEligibleSubscriptionAmount: 199,
  eligibleSubscriptionPlans: ['starter', 'business', 'pro', 'enterprise'],
  eligibilityRules:
    'One-time referral reward applies ONLY on a newly registered referred user’s first verified paid subscription purchase (excluding GST & payment gateway charges). Renewals, upgrades, and add-on purchases never trigger repeat commissions.',
  commissionApprovalMode: 'manual_approval',
  pendingReferralPolicyOnConfigChange: 'preserve_snapshot',
  partialRefundPolicy: 'recalculate_proportionally',
  payoutSettings: {
    minimumPayoutThreshold: 100,
    supportedModes: ['UPI Transfer (Manual)', 'NEFT / IMPS Bank Transfer', 'Subscription Credit Adjustment'],
    requirePayoutReference: true,
    settlementNote: 'Super Admin verifies eligibility and records manual payout reference upon settlement.',
  },
  campaignStartDate: '2025-01-01',
  campaignEndDate: '',
  updatedBy: 'Super Admin',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

// Exact integer-paise rounding to prevent IEEE-754 floating-point drift
export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Pure one-time referral reward calculation.
 * Formula:
 *   Percentage Commission = Eligible Subscription Amount × Commission Percentage / 100
 *   Total Referral Reward = Percentage Commission + Fixed Referral Bonus
 * Example: ₹499 × 10% = ₹49.90 + ₹100 = ₹149.90
 */
export function calculateOneTimeReferralReward(
  eligibleSubscriptionAmountExclGst: number,
  commissionPercentage: number,
  fixedBonusAmount: number
): {
  eligibleAmount: number;
  commissionPercentage: number;
  percentageCommission: number;
  fixedBonusAmount: number;
  totalReward: number;
} {
  const safeEligible = Math.max(0, roundCurrency(eligibleSubscriptionAmountExclGst));
  const safePct = Math.max(0, Math.min(100, roundCurrency(commissionPercentage)));
  const safeBonus = Math.max(0, roundCurrency(fixedBonusAmount));

  // Integer-paise exact math: paise * basisPoints / 10000
  const eligiblePaise = Math.round(safeEligible * 100);
  const pctBasisPoints = Math.round(safePct * 100);
  const percentageCommissionPaise = Math.round((eligiblePaise * pctBasisPoints) / 10000);
  const percentageCommission = percentageCommissionPaise / 100;
  const totalReward = roundCurrency(percentageCommission + safeBonus);

  return {
    eligibleAmount: safeEligible,
    commissionPercentage: safePct,
    percentageCommission,
    fixedBonusAmount: safeBonus,
    totalReward,
  };
}

/**
 * Compute explicit diff preview before a Super Admin saves an individual
 * commission override. Preserves original calculation snapshot immutably.
 */
export function calculateOverrideDiff(
  reward: ReferralReward,
  input: ReferralOverrideInput
): ReferralOverrideDiffPreview {
  const nextPct =
    input.commissionPercentage !== undefined
      ? roundCurrency(Number(input.commissionPercentage))
      : reward.currentCommissionPercentage;
  const nextFixed =
    input.fixedBonusAmount !== undefined
      ? roundCurrency(Number(input.fixedBonusAmount))
      : reward.currentFixedBonus;
  const nextManualBonus =
    input.manualBonus !== undefined
      ? roundCurrency(Number(input.manualBonus))
      : reward.manualBonus;
  const nextManualAdjustment =
    input.manualAdjustment !== undefined
      ? roundCurrency(Number(input.manualAdjustment))
      : reward.manualAdjustment;

  let error: string | undefined;
  if (!Number.isFinite(nextPct) || nextPct < 0 || nextPct > 100) {
    error = 'Commission percentage must be between 0% and 100%.';
  } else if (!Number.isFinite(nextFixed) || nextFixed < 0 || nextFixed > 100000) {
    error = 'Fixed referral bonus must be between ₹0 and ₹1,00,000.';
  } else if (!Number.isFinite(nextManualBonus) || nextManualBonus < 0 || nextManualBonus > 100000) {
    error = 'Manual bonus must be a non-negative amount up to ₹1,00,000.';
  } else if (!Number.isFinite(nextManualAdjustment) || Math.abs(nextManualAdjustment) > 100000) {
    error = 'Manual adjustment must be a valid amount within ±₹1,00,000.';
  } else if (!input.reason || input.reason.trim().length < 4) {
    error = 'An explicit admin reason (at least 4 characters) is required for every override.';
  }

  const calc = calculateOneTimeReferralReward(reward.eligibleSubscriptionAmount, nextPct, nextFixed);
  const rawTotal = roundCurrency(calc.totalReward + nextManualBonus + nextManualAdjustment);
  const newTotal = Math.max(0, rawTotal);
  if (!error && rawTotal < 0) {
    error = 'Final commission total cannot be negative.';
  }

  return {
    valid: !error,
    error,
    originalCommission: reward.originalCalculatedTotal,
    originalPercentage: reward.commissionPercentageSnapshot,
    originalFixedBonus: reward.fixedBonusSnapshot,
    previousPercentage: reward.currentCommissionPercentage,
    newPercentage: nextPct,
    previousFixedBonus: reward.currentFixedBonus,
    newFixedBonus: nextFixed,
    previousManualBonus: reward.manualBonus,
    newManualBonus: nextManualBonus,
    previousManualAdjustment: reward.manualAdjustment,
    newManualAdjustment: nextManualAdjustment,
    newPercentageCommission: calc.percentageCommission,
    previousTotal: reward.finalCommissionAmount,
    newTotal,
    netDelta: roundCurrency(newTotal - reward.finalCommissionAmount),
  };
}

/**
 * Partial or full refund commission adjustment calculator according to configured policy.
 */
export function calculateRefundAdjustment(
  reward: ReferralReward,
  refundedEligibleAmount: number,
  policy: PartialRefundPolicy
): {
  nextStatus: ReferralCommissionStatus;
  newFinalAmount: number;
  adjustmentDelta: number;
  explanation: string;
} {
  const safeRefund = Math.max(0, Math.min(reward.eligibleSubscriptionAmount, roundCurrency(refundedEligibleAmount)));
  const isFullRefund = safeRefund >= reward.eligibleSubscriptionAmount;

  if (isFullRefund || policy === 'full_reversal') {
    return {
      nextStatus: 'reversed_adjusted',
      newFinalAmount: 0,
      adjustmentDelta: roundCurrency(-reward.finalCommissionAmount),
      explanation: isFullRefund
        ? 'Full subscription refund verified — full referral commission reversed.'
        : 'Partial refund policy set to Full Reversal — referral commission reversed.',
    };
  }

  if (policy === 'manual_review') {
    return {
      nextStatus: 'under_review',
      newFinalAmount: reward.finalCommissionAmount,
      adjustmentDelta: 0,
      explanation: `Partial refund of ₹${safeRefund.toFixed(2)} flagged for Super Admin manual review.`,
    };
  }

  const remainingEligible = Math.max(0, roundCurrency(reward.eligibleSubscriptionAmount - safeRefund));
  const recalculated = calculateOneTimeReferralReward(
    remainingEligible,
    reward.currentCommissionPercentage,
    policy === 'reverse_percentage_only'
      ? reward.currentFixedBonus
      : roundCurrency((reward.currentFixedBonus * remainingEligible) / Math.max(1, reward.eligibleSubscriptionAmount))
  );

  const newTotal = Math.max(
    0,
    roundCurrency(recalculated.totalReward + reward.manualBonus + reward.manualAdjustment)
  );

  return {
    nextStatus: 'reversed_adjusted',
    newFinalAmount: newTotal,
    adjustmentDelta: roundCurrency(newTotal - reward.finalCommissionAmount),
    explanation: `Partial refund of ₹${safeRefund.toFixed(2)} applied (${policy}). Remaining eligible amount: ₹${remainingEligible.toFixed(2)}.`,
  };
}

/**
 * Normalize and validate referral code format.
 */
export function normalizeReferralCode(code: string): string {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '');
}

export function isValidReferralCodeFormat(code: string): boolean {
  const normalized = normalizeReferralCode(code);
  return /^[A-Z0-9][A-Z0-9_-]{4,23}$/.test(normalized);
}

/**
 * Deterministic unique referral code generator per user/business.
 */
export function generateDeterministicReferralCode(businessName: string, userId: string): string {
  const cleanName = (businessName || 'VYAPAR')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4)
    .padEnd(4, 'V');
  let hash = 0;
  const seed = `${userId || 'usr'}::${businessName || 'biz'}`;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  const suffix = String((hash % 9000) + 1000);
  return `VR-${cleanName}-${suffix}`;
}

/**
 * Detect direct or transitive referral cycles (e.g., A refers B and B refers A,
 * or A -> B -> C -> A).
 */
export function detectReferralCycle(
  referrerUserId: string,
  referredUserId: string,
  existingRelationships: Pick<ReferralRelationship, 'referrerUserId' | 'referredUserId'>[]
): boolean {
  if (!referrerUserId || !referredUserId) return false;
  if (referrerUserId === referredUserId) return true; // Self-referral

  // Traverse ancestors of referrerUserId; if referredUserId is already an ancestor, cycle exists
  const parentByChild = new Map<string, string>();
  for (const rel of existingRelationships) {
    parentByChild.set(rel.referredUserId, rel.referrerUserId);
  }

  let cursor: string | undefined = referrerUserId;
  const visited = new Set<string>();
  while (cursor && !visited.has(cursor)) {
    if (cursor === referredUserId) return true;
    visited.add(cursor);
    cursor = parentByChild.get(cursor);
  }
  return false;
}

/**
 * Mask private contact information before returning referred user rows to referrers.
 */
export function maskContactInfo(contact?: string): string {
  if (!contact) return 'Verified User';
  const trimmed = contact.trim();
  if (trimmed.includes('@')) {
    const [local, domain] = trimmed.split('@');
    if (!domain) return '***';
    const prefix = local.slice(0, 2);
    return `${prefix}***@${domain}`;
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 10) {
    return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
  }
  return `${trimmed.slice(0, 2)}****`;
}

/**
 * Check if a date (ISO string or Date) falls within optional campaign bounds.
 */
export function isWithinCampaignWindow(
  config: Pick<ReferralConfiguration, 'campaignStartDate' | 'campaignEndDate'>,
  atDate: Date = new Date()
): { valid: boolean; reason?: string } {
  const ts = atDate.getTime();
  if (config.campaignStartDate) {
    const startTs = new Date(`${config.campaignStartDate}T00:00:00.000Z`).getTime();
    if (Number.isFinite(startTs) && ts < startTs) {
      return { valid: false, reason: `Referral campaign starts on ${config.campaignStartDate}.` };
    }
  }
  if (config.campaignEndDate) {
    const endTs = new Date(`${config.campaignEndDate}T23:59:59.999Z`).getTime();
    if (Number.isFinite(endTs) && ts > endTs) {
      return { valid: false, reason: `Referral campaign ended on ${config.campaignEndDate}.` };
    }
  }
  return { valid: true };
}

/**
 * Compute Super Admin referral analytics KPIs from relationships and rewards.
 */
export function computeReferralAnalytics(
  relationships: ReferralRelationship[],
  rewards: ReferralReward[]
): ReferralAnalyticsSummary {
  const referrerIds = new Set<string>();
  for (const rel of relationships) referrerIds.add(rel.referrerUserId);
  for (const rw of rewards) referrerIds.add(rw.referrerUserId);

  const totalReferredRegistrations = relationships.length;
  const totalFirstPaidConversions = relationships.filter((r) => r.commissionGenerated || Boolean(r.firstEligiblePaymentId)).length;
  const conversionRatePercent =
    totalReferredRegistrations > 0
      ? roundCurrency((totalFirstPaidConversions / totalReferredRegistrations) * 100)
      : 0;

  let totalPercentageCommission = 0;
  let totalFixedBonuses = 0;
  let totalManualAdjustments = 0;
  let pendingLiabilityAmount = 0;
  let approvedCommissionAmount = 0;
  let totalPaidCommissionAmount = 0;
  let reversedCommissionAmount = 0;

  for (const rw of rewards) {
    if (rw.commissionStatus !== 'rejected' && rw.commissionStatus !== 'reversed_adjusted') {
      totalPercentageCommission = roundCurrency(totalPercentageCommission + rw.percentageCommission);
      totalFixedBonuses = roundCurrency(totalFixedBonuses + rw.currentFixedBonus);
      totalManualAdjustments = roundCurrency(
        totalManualAdjustments + rw.manualBonus + rw.manualAdjustment
      );
    }

    switch (rw.commissionStatus) {
      case 'pending_verification':
      case 'commission_generated':
      case 'under_review':
        pendingLiabilityAmount = roundCurrency(pendingLiabilityAmount + rw.finalCommissionAmount);
        break;
      case 'approved':
      case 'payout_pending':
        approvedCommissionAmount = roundCurrency(approvedCommissionAmount + rw.finalCommissionAmount);
        pendingLiabilityAmount = roundCurrency(pendingLiabilityAmount + rw.finalCommissionAmount);
        break;
      case 'paid':
        totalPaidCommissionAmount = roundCurrency(totalPaidCommissionAmount + rw.finalCommissionAmount);
        break;
      case 'reversed_adjusted':
        reversedCommissionAmount = roundCurrency(
          reversedCommissionAmount + Math.max(0, rw.originalCalculatedTotal - rw.finalCommissionAmount)
        );
        break;
      default:
        break;
    }
  }

  return {
    totalReferrers: referrerIds.size,
    totalReferredRegistrations,
    totalFirstPaidConversions,
    conversionRatePercent,
    totalPercentageCommission,
    totalFixedBonuses,
    totalManualAdjustments,
    pendingLiabilityAmount,
    approvedCommissionAmount,
    totalPaidCommissionAmount,
    reversedCommissionAmount,
  };
}

/**
 * Safe CSV cell escaping preventing spreadsheet formula injection (=, +, -, @).
 */
function escapeCsvCell(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportReferralRewardsToCsv(rewards: ReferralReward[]): string {
  const headers = [
    'Reward ID',
    'Referral ID',
    'Referral Code',
    'Referrer Name',
    'Referrer Business',
    'Referred User',
    'Referred Business',
    'Payment ID',
    'Subscription Plan',
    'Eligible Amount (Excl. GST)',
    'GST Excluded',
    'Original %',
    'Active %',
    'Percentage Commission',
    'Original Fixed Bonus',
    'Active Fixed Bonus',
    'Manual Bonus',
    'Manual Adjustment',
    'Original Total',
    'Final Commission',
    'Status',
    'Payout Status',
    'Payout Reference',
    'Payout Date',
    'Overridden',
    'Created At',
  ];

  const rows = rewards.map((r) => [
    r.rewardId,
    r.referralId,
    r.referralCode,
    r.referrerName,
    r.referrerBusinessName,
    r.referredDisplayName,
    r.referredBusinessName,
    r.eligiblePaymentId,
    r.subscriptionPlan,
    r.eligibleSubscriptionAmount.toFixed(2),
    r.gstAmountExcluded.toFixed(2),
    `${r.commissionPercentageSnapshot}%`,
    `${r.currentCommissionPercentage}%`,
    r.percentageCommission.toFixed(2),
    r.fixedBonusSnapshot.toFixed(2),
    r.currentFixedBonus.toFixed(2),
    r.manualBonus.toFixed(2),
    r.manualAdjustment.toFixed(2),
    r.originalCalculatedTotal.toFixed(2),
    r.finalCommissionAmount.toFixed(2),
    REFERRAL_COMMISSION_STATUS_LABELS[r.commissionStatus] || r.commissionStatus,
    r.payoutStatus,
    r.payoutReference || '',
    r.payoutDate || '',
    r.isOverridden ? 'Yes' : 'No',
    r.createdAt,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}
