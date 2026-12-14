import {
  DEFAULT_REFERRAL_CONFIG,
  ReferralAnalyticsSummary,
  ReferralAuditLog,
  ReferralCommissionStatus,
  ReferralConfiguration,
  ReferralOverrideInput,
  ReferralRelationship,
  ReferralReward,
  calculateOneTimeReferralReward,
  calculateOverrideDiff,
  calculateRefundAdjustment,
  computeReferralAnalytics,
  detectReferralCycle,
  exportReferralRewardsToCsv,
  generateDeterministicReferralCode,
  isValidReferralCodeFormat,
  isWithinCampaignWindow,
  maskContactInfo,
  normalizeReferralCode,
  roundCurrency,
} from '../src/shared/referralEngine';

export interface ReferralCodeDirectoryEntry {
  referralCode: string;
  userId: string;
  businessId: string;
  businessName: string;
  ownerName: string;
  active: boolean;
  createdAt: string;
}

export interface ReferralAdminActor {
  adminId: string;
  adminEmail: string;
  adminName: string;
}

export interface SuperAdminReferralFilters {
  dateFrom?: string;
  dateTo?: string;
  referralCode?: string;
  referrerQuery?: string;
  referredQuery?: string;
  commissionStatus?: string;
  subscriptionPlan?: string;
}

// Authoritative server-side referral state
let activeConfig: ReferralConfiguration = { ...DEFAULT_REFERRAL_CONFIG };

const codeDirectory = new Map<string, ReferralCodeDirectoryEntry>();
const codeByUserId = new Map<string, string>();
const relationships: ReferralRelationship[] = [];
const rewards: ReferralReward[] = [];
const auditLogs: ReferralAuditLog[] = [];
const processedPaymentKeys = new Set<string>();

function registerDirectoryEntry(entry: ReferralCodeDirectoryEntry) {
  const normalized = normalizeReferralCode(entry.referralCode);
  const full = { ...entry, referralCode: normalized };
  codeDirectory.set(normalized, full);
  codeByUserId.set(entry.userId, normalized);
  if (entry.businessId) {
    codeByUserId.set(entry.businessId, normalized);
  }
}

function seedInitialPlatformReferralState() {
  if (codeDirectory.size > 0) return;

  // Register codes for existing platform businesses
  const initialUsers = [
    {
      userId: 'usr_01',
      businessId: 'biz_01',
      businessName: 'Golden Bazaar Superstore',
      ownerName: 'Gaurav Bhardwaj',
      createdAt: '2025-04-01T09:30:00.000Z',
    },
    {
      userId: 'usr_03',
      businessId: 'biz_02',
      businessName: 'Sharma Electronics & Appliances',
      ownerName: 'Vikram Sharma',
      createdAt: '2025-06-01T10:00:00.000Z',
    },
    {
      userId: 'usr_04',
      businessId: 'biz_03',
      businessName: 'Vardhman Textiles & Sarees',
      ownerName: 'Rajesh Vardhman',
      createdAt: '2025-07-20T14:20:00.000Z',
    },
    {
      userId: 'usr_05',
      businessId: 'biz_04',
      businessName: 'Krishna Medical & Wellness',
      ownerName: 'Dr. Ramesh Patel',
      createdAt: '2025-09-01T11:00:00.000Z',
    },
  ];

  for (const u of initialUsers) {
    registerDirectoryEntry({
      referralCode: generateDeterministicReferralCode(u.businessName, u.userId),
      ...u,
      active: true,
    });
  }

  const biz1Code = codeByUserId.get('usr_01')!;
  const biz2Code = codeByUserId.get('usr_03')!;

  // Seed 3 authentic, mathematically verified one-time referral examples
  const calc1 = calculateOneTimeReferralReward(499, 10, 100); // ₹49.90 + ₹100 = ₹149.90
  const calc2 = calculateOneTimeReferralReward(2799, 10, 100); // ₹279.90 + ₹100 = ₹379.90

  relationships.push(
    {
      referralId: 'ref_rel_001',
      referralCode: biz1Code,
      referrerUserId: 'usr_01',
      referrerName: 'Gaurav Bhardwaj',
      referrerBusinessId: 'biz_01',
      referrerBusinessName: 'Golden Bazaar Superstore',
      referredUserId: 'usr_03',
      referredDisplayName: 'Vikram Sharma',
      referredBusinessId: 'biz_02',
      referredBusinessName: 'Sharma Electronics & Appliances',
      referredContactMasked: maskContactInfo('+91 98111 22334'),
      registrationDate: '2025-06-01T10:00:00.000Z',
      referralStatus: 'paid',
      lockedAfterRegistration: true,
      firstEligiblePaymentId: 'pay_RPZ_8123984',
      firstPurchaseDate: '2025-06-15T11:10:00.000Z',
      firstSubscriptionPlan: 'pro',
      commissionGenerated: true,
      createdAt: '2025-06-01T10:00:00.000Z',
      updatedAt: '2025-06-20T09:00:00.000Z',
    },
    {
      referralId: 'ref_rel_002',
      referralCode: biz1Code,
      referrerUserId: 'usr_01',
      referrerName: 'Gaurav Bhardwaj',
      referrerBusinessId: 'biz_01',
      referrerBusinessName: 'Golden Bazaar Superstore',
      referredUserId: 'usr_04',
      referredDisplayName: 'Rajesh Vardhman',
      referredBusinessId: 'biz_03',
      referredBusinessName: 'Vardhman Textiles & Sarees',
      referredContactMasked: maskContactInfo('+91 98250 88990'),
      registrationDate: '2025-07-20T14:20:00.000Z',
      referralStatus: 'approved',
      lockedAfterRegistration: true,
      firstEligiblePaymentId: 'pay_RPZ_4719283',
      firstPurchaseDate: '2025-08-01T08:05:00.000Z',
      firstSubscriptionPlan: 'business',
      commissionGenerated: true,
      createdAt: '2025-07-20T14:20:00.000Z',
      updatedAt: '2025-08-02T10:00:00.000Z',
    },
    {
      referralId: 'ref_rel_003',
      referralCode: biz2Code,
      referrerUserId: 'usr_03',
      referrerName: 'Vikram Sharma',
      referrerBusinessId: 'biz_02',
      referrerBusinessName: 'Sharma Electronics & Appliances',
      referredUserId: 'usr_06',
      referredDisplayName: 'Sunil Reddy',
      referredBusinessId: 'biz_05',
      referredBusinessName: 'Balaji Fresh Mart',
      referredContactMasked: maskContactInfo('+91 99887 66554'),
      registrationDate: '2026-03-24T09:00:00.000Z',
      referralStatus: 'awaiting_first_purchase',
      lockedAfterRegistration: true,
      commissionGenerated: false,
      createdAt: '2026-03-24T09:00:00.000Z',
      updatedAt: '2026-03-24T09:00:00.000Z',
    }
  );

  rewards.push(
    {
      rewardId: 'ref_rwd_001',
      referralId: 'ref_rel_001',
      referralCode: biz1Code,
      referrerUserId: 'usr_01',
      referrerName: 'Gaurav Bhardwaj',
      referrerBusinessId: 'biz_01',
      referrerBusinessName: 'Golden Bazaar Superstore',
      referredUserId: 'usr_03',
      referredDisplayName: 'Vikram Sharma',
      referredBusinessName: 'Sharma Electronics & Appliances',
      referredContactMasked: maskContactInfo('+91 98111 22334'),
      eligiblePaymentId: 'pay_RPZ_8123984',
      idempotencyKey: 'idem_pay_RPZ_8123984',
      subscriptionPlan: 'pro',
      billingCycle: 'yearly',
      grossPaymentAmount: 3302.82,
      gstAmountExcluded: 503.82,
      eligibleSubscriptionAmount: 2799,
      commissionPercentageSnapshot: 10,
      originalPercentageCommission: calc2.percentageCommission,
      fixedBonusSnapshot: 100,
      originalCalculatedTotal: calc2.totalReward,
      currentCommissionPercentage: 10,
      percentageCommission: calc2.percentageCommission,
      currentFixedBonus: 100,
      manualBonus: 0,
      manualAdjustment: 0,
      finalCommissionAmount: calc2.totalReward,
      commissionStatus: 'paid',
      payoutStatus: 'paid',
      payoutReference: 'UPI-UTR-516608924112',
      payoutDate: '2025-06-20',
      payoutMethod: 'UPI Transfer (Manual)',
      payoutNotes: 'Settled to verified referrer UPI after payment clearance.',
      payoutRecordedBy: 'Super Admin',
      isOverridden: false,
      configVersionSnapshot: 1,
      createdAt: '2025-06-15T11:10:00.000Z',
      approvedAt: '2025-06-16T09:30:00.000Z',
      paidAt: '2025-06-20T09:00:00.000Z',
      updatedAt: '2025-06-20T09:00:00.000Z',
    },
    {
      rewardId: 'ref_rwd_002',
      referralId: 'ref_rel_002',
      referralCode: biz1Code,
      referrerUserId: 'usr_01',
      referrerName: 'Gaurav Bhardwaj',
      referrerBusinessId: 'biz_01',
      referrerBusinessName: 'Golden Bazaar Superstore',
      referredUserId: 'usr_04',
      referredDisplayName: 'Rajesh Vardhman',
      referredBusinessName: 'Vardhman Textiles & Sarees',
      referredContactMasked: maskContactInfo('+91 98250 88990'),
      eligiblePaymentId: 'pay_RPZ_4719283',
      idempotencyKey: 'idem_pay_RPZ_4719283',
      subscriptionPlan: 'business',
      billingCycle: 'monthly',
      grossPaymentAmount: 588.82,
      gstAmountExcluded: 89.82,
      eligibleSubscriptionAmount: 499,
      commissionPercentageSnapshot: 10,
      originalPercentageCommission: calc1.percentageCommission,
      fixedBonusSnapshot: 100,
      originalCalculatedTotal: calc1.totalReward,
      currentCommissionPercentage: 10,
      percentageCommission: calc1.percentageCommission,
      currentFixedBonus: 100,
      manualBonus: 0,
      manualAdjustment: 0,
      finalCommissionAmount: calc1.totalReward,
      commissionStatus: 'approved',
      payoutStatus: 'pending',
      isOverridden: false,
      configVersionSnapshot: 1,
      createdAt: '2025-08-01T08:05:00.000Z',
      approvedAt: '2025-08-02T10:00:00.000Z',
      updatedAt: '2025-08-02T10:00:00.000Z',
    }
  );

  processedPaymentKeys.add('pay_RPZ_8123984');
  processedPaymentKeys.add('idem_pay_RPZ_8123984');
  processedPaymentKeys.add('pay_RPZ_4719283');
  processedPaymentKeys.add('idem_pay_RPZ_4719283');

  auditLogs.push({
    auditId: 'ref_aud_001',
    adminId: 'sa_01',
    adminEmail: 'gbdeveloper123@gmail.com',
    adminName: 'Super Admin',
    actionType: 'manual_payout_recorded',
    targetReferralId: 'ref_rel_001',
    targetRewardId: 'ref_rwd_001',
    previousValues: { commissionStatus: 'approved', payoutStatus: 'pending' },
    updatedValues: {
      commissionStatus: 'paid',
      payoutStatus: 'paid',
      payoutReference: 'UPI-UTR-516608924112',
      finalCommissionAmount: calc2.totalReward,
    },
    reason: 'Verified bank settlement for first paid Pro yearly subscription referral.',
    timestamp: '2025-06-20T09:00:00.000Z',
  });
}

seedInitialPlatformReferralState();

function appendAuditLog(entry: Omit<ReferralAuditLog, 'auditId' | 'timestamp'>): ReferralAuditLog {
  const full: ReferralAuditLog = {
    ...entry,
    auditId: `ref_aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
  };
  auditLogs.unshift(full);
  return full;
}

export function getReferralConfiguration(): ReferralConfiguration {
  return { ...activeConfig, payoutSettings: { ...activeConfig.payoutSettings } };
}

export function getOrCreateUserReferralCode(params: {
  userId: string;
  businessId: string;
  businessName: string;
  ownerName: string;
}): ReferralCodeDirectoryEntry {
  const existingCode = codeByUserId.get(params.userId) || codeByUserId.get(params.businessId);
  if (existingCode && codeDirectory.has(existingCode)) {
    return codeDirectory.get(existingCode)!;
  }
  let code = generateDeterministicReferralCode(params.businessName, params.userId);
  let attempt = 1;
  while (codeDirectory.has(code)) {
    code = `${code.slice(0, 12)}${attempt}`;
    attempt += 1;
  }
  const entry: ReferralCodeDirectoryEntry = {
    referralCode: code,
    userId: params.userId,
    businessId: params.businessId,
    businessName: params.businessName || 'VYAPARRISE Merchant',
    ownerName: params.ownerName || 'Merchant Owner',
    active: true,
    createdAt: new Date().toISOString(),
  };
  registerDirectoryEntry(entry);
  return entry;
}

export function validateReferralCode(
  rawCode: string,
  candidateUserId?: string,
  candidateBusinessId?: string
): {
  valid: boolean;
  code?: string;
  referrerName?: string;
  referrerBusinessName?: string;
  error?: string;
  programEnabled: boolean;
} {
  if (!activeConfig.programEnabled) {
    return {
      valid: false,
      programEnabled: false,
      error: 'The referral program is currently paused by the administrator.',
    };
  }
  const campaignCheck = isWithinCampaignWindow(activeConfig);
  if (!campaignCheck.valid) {
    return {
      valid: false,
      programEnabled: true,
      error: campaignCheck.reason,
    };
  }

  const code = normalizeReferralCode(rawCode);
  if (!isValidReferralCodeFormat(code)) {
    return {
      valid: false,
      programEnabled: true,
      error: 'Invalid referral code format.',
    };
  }

  const entry = codeDirectory.get(code);
  if (!entry || !entry.active) {
    return {
      valid: false,
      programEnabled: true,
      error: 'Referral code not found or inactive.',
    };
  }

  if (
    (candidateUserId && entry.userId === candidateUserId) ||
    (candidateBusinessId && entry.businessId === candidateBusinessId)
  ) {
    return {
      valid: false,
      programEnabled: true,
      error: 'Self-referrals are not permitted. You cannot use your own referral code.',
    };
  }

  return {
    valid: true,
    code: entry.referralCode,
    referrerName: entry.ownerName,
    referrerBusinessName: entry.businessName,
    programEnabled: true,
  };
}

/**
 * Persist and lock a referral relationship during new-account registration.
 * Prevents self-referral, duplicate referral, existing-account manipulation, and cycles.
 */
export function registerReferralRelationship(params: {
  referralCode: string;
  referredUserId: string;
  referredDisplayName: string;
  referredBusinessId: string;
  referredBusinessName: string;
  referredContact?: string;
}): {
  success: boolean;
  relationship?: ReferralRelationship;
  error?: string;
} {
  const validation = validateReferralCode(
    params.referralCode,
    params.referredUserId,
    params.referredBusinessId
  );
  if (!validation.valid || !validation.code) {
    return { success: false, error: validation.error || 'Invalid referral code.' };
  }

  const referrer = codeDirectory.get(validation.code)!;

  // Block existing account manipulation / duplicate referral registration
  const existingForReferred = relationships.find(
    (r) =>
      r.referredUserId === params.referredUserId ||
      (params.referredBusinessId && r.referredBusinessId === params.referredBusinessId)
  );
  if (existingForReferred) {
    return {
      success: false,
      error: 'Referral code is already locked for this account and cannot be changed or re-applied.',
    };
  }

  // Block circular referral rings (A -> B -> A or longer cycles)
  if (detectReferralCycle(referrer.userId, params.referredUserId, relationships)) {
    return {
      success: false,
      error: 'Circular or self-referral relationship detected and blocked.',
    };
  }

  const now = new Date().toISOString();
  const rel: ReferralRelationship = {
    referralId: `ref_rel_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    referralCode: referrer.referralCode,
    referrerUserId: referrer.userId,
    referrerName: referrer.ownerName,
    referrerBusinessId: referrer.businessId,
    referrerBusinessName: referrer.businessName,
    referredUserId: params.referredUserId,
    referredDisplayName: params.referredDisplayName || 'New User',
    referredBusinessId: params.referredBusinessId,
    referredBusinessName: params.referredBusinessName || 'New Business',
    referredContactMasked: maskContactInfo(params.referredContact),
    registrationDate: now,
    referralStatus: 'awaiting_first_purchase',
    lockedAfterRegistration: true,
    commissionGenerated: false,
    createdAt: now,
    updatedAt: now,
  };

  relationships.unshift(rel);

  // Also ensure the newly registered user gets their own unique referral code
  getOrCreateUserReferralCode({
    userId: params.referredUserId,
    businessId: params.referredBusinessId,
    businessName: params.referredBusinessName,
    ownerName: params.referredDisplayName,
  });

  return { success: true, relationship: rel };
}

/**
 * Atomic, idempotent ONE-TIME referral commission generator triggered strictly
 * on backend-verified FIRST paid subscription purchases.
 */
export function processVerifiedFirstSubscriptionPayment(params: {
  referredUserId?: string;
  referredBusinessId?: string;
  paymentId: string;
  idempotencyKey?: string;
  subscriptionPlan: string;
  billingCycle?: 'monthly' | 'yearly';
  grossAmount: number;
  gstAmount?: number;
  paymentStatus: 'paid' | 'pending' | 'failed' | 'cancelled' | 'refunded';
  isRenewal?: boolean;
  isUpgrade?: boolean;
  isAddOn?: boolean;
}): {
  generated: boolean;
  eligible: boolean;
  reason: string;
  reward?: ReferralReward;
} {
  if (!activeConfig.programEnabled) {
    return { generated: false, eligible: false, reason: 'Referral program is currently disabled.' };
  }

  if (params.paymentStatus !== 'paid') {
    return {
      generated: false,
      eligible: false,
      reason: `Payment status "${params.paymentStatus}" is not eligible. Only verified paid transactions generate referral rewards.`,
    };
  }

  if (params.isRenewal) {
    return {
      generated: false,
      eligible: false,
      reason: 'Renewal payment is NOT eligible — VYAPARRISE referral commissions are strictly ONE-TIME on the first paid subscription only.',
    };
  }

  if (params.isUpgrade) {
    return {
      generated: false,
      eligible: false,
      reason: 'Subsequent plan upgrade is NOT eligible — referral commission is strictly ONE-TIME on the first paid subscription.',
    };
  }

  if (params.isAddOn) {
    return {
      generated: false,
      eligible: false,
      reason: 'Add-on purchase is NOT eligible — referral commission applies only to the first paid subscription plan.',
    };
  }

  const paymentKey = String(params.paymentId || '').trim();
  const idemKey = String(params.idempotencyKey || paymentKey).trim();
  if (!paymentKey) {
    return { generated: false, eligible: false, reason: 'Verified paymentId is required.' };
  }

  if (processedPaymentKeys.has(paymentKey) || processedPaymentKeys.has(idemKey)) {
    const existingReward = rewards.find(
      (r) => r.eligiblePaymentId === paymentKey || r.idempotencyKey === idemKey
    );
    return {
      generated: false,
      eligible: false,
      reason: 'Duplicate payment verification ignored (idempotency protection).',
      reward: existingReward,
    };
  }

  const rel = relationships.find(
    (r) =>
      (params.referredUserId && r.referredUserId === params.referredUserId) ||
      (params.referredBusinessId && r.referredBusinessId === params.referredBusinessId)
  );

  if (!rel) {
    return {
      generated: false,
      eligible: false,
      reason: 'No locked referral relationship exists for this user/business.',
    };
  }

  // STRICT ONE-TIME LOCK: At most ONE reward per referred user EVER
  const alreadyRewarded =
    rel.commissionGenerated ||
    Boolean(rel.firstEligiblePaymentId) ||
    rewards.some((r) => r.referredUserId === rel.referredUserId || r.referralId === rel.referralId);
  if (alreadyRewarded) {
    return {
      generated: false,
      eligible: false,
      reason: 'One-time referral commission has already been generated for this referred user.',
    };
  }

  const campaignCheck = isWithinCampaignWindow(activeConfig);
  if (!campaignCheck.valid) {
    return {
      generated: false,
      eligible: false,
      reason: campaignCheck.reason || 'Outside active referral campaign dates.',
    };
  }

  const planId = String(params.subscriptionPlan || '').toLowerCase().trim();
  if (
    activeConfig.eligibleSubscriptionPlans.length > 0 &&
    !activeConfig.eligibleSubscriptionPlans.includes(planId)
  ) {
    return {
      generated: false,
      eligible: false,
      reason: `Subscription plan "${planId}" is not in eligible referral plans (${activeConfig.eligibleSubscriptionPlans.join(', ')}).`,
    };
  }

  const gross = roundCurrency(Number(params.grossAmount) || 0);
  const gst = Math.max(0, roundCurrency(Number(params.gstAmount) || 0));
  const eligibleAmount = Math.max(0, roundCurrency(gross - gst));

  if (eligibleAmount < activeConfig.minimumEligibleSubscriptionAmount) {
    return {
      generated: false,
      eligible: false,
      reason: `Eligible subscription amount ₹${eligibleAmount.toFixed(2)} (excl. GST) is below the minimum ₹${activeConfig.minimumEligibleSubscriptionAmount}.`,
    };
  }

  const calc = calculateOneTimeReferralReward(
    eligibleAmount,
    activeConfig.commissionPercentage,
    activeConfig.fixedBonusAmount
  );

  const now = new Date().toISOString();
  const initialStatus: ReferralCommissionStatus =
    activeConfig.commissionApprovalMode === 'auto_approve_verified'
      ? 'approved'
      : 'commission_generated';

  const reward: ReferralReward = {
    rewardId: `ref_rwd_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    referralId: rel.referralId,
    referralCode: rel.referralCode,
    referrerUserId: rel.referrerUserId,
    referrerName: rel.referrerName,
    referrerBusinessId: rel.referrerBusinessId,
    referrerBusinessName: rel.referrerBusinessName,
    referredUserId: rel.referredUserId,
    referredDisplayName: rel.referredDisplayName,
    referredBusinessName: rel.referredBusinessName,
    referredContactMasked: rel.referredContactMasked,
    eligiblePaymentId: paymentKey,
    idempotencyKey: idemKey,
    subscriptionPlan: planId,
    billingCycle: params.billingCycle === 'yearly' ? 'yearly' : 'monthly',
    grossPaymentAmount: gross,
    gstAmountExcluded: gst,
    eligibleSubscriptionAmount: eligibleAmount,
    commissionPercentageSnapshot: calc.commissionPercentage,
    originalPercentageCommission: calc.percentageCommission,
    fixedBonusSnapshot: calc.fixedBonusAmount,
    originalCalculatedTotal: calc.totalReward,
    currentCommissionPercentage: calc.commissionPercentage,
    percentageCommission: calc.percentageCommission,
    currentFixedBonus: calc.fixedBonusAmount,
    manualBonus: 0,
    manualAdjustment: 0,
    finalCommissionAmount: calc.totalReward,
    commissionStatus: initialStatus,
    payoutStatus: initialStatus === 'approved' ? 'pending' : 'not_eligible',
    isOverridden: false,
    configVersionSnapshot: activeConfig.version,
    createdAt: now,
    approvedAt: initialStatus === 'approved' ? now : undefined,
    updatedAt: now,
  };

  // Atomic lock updates
  processedPaymentKeys.add(paymentKey);
  processedPaymentKeys.add(idemKey);
  rel.commissionGenerated = true;
  rel.firstEligiblePaymentId = paymentKey;
  rel.firstPurchaseDate = now;
  rel.firstSubscriptionPlan = planId;
  rel.referralStatus = initialStatus;
  rel.updatedAt = now;

  rewards.unshift(reward);

  appendAuditLog({
    adminId: 'system_payment_verifier',
    adminEmail: 'system@vyaparrise.in',
    adminName: 'Payment Verification Engine',
    actionType: 'reward_generated',
    targetReferralId: rel.referralId,
    targetRewardId: reward.rewardId,
    previousValues: { commissionGenerated: false },
    updatedValues: {
      eligibleSubscriptionAmount: eligibleAmount,
      gstAmountExcluded: gst,
      commissionPercentage: calc.commissionPercentage,
      percentageCommission: calc.percentageCommission,
      fixedBonusAmount: calc.fixedBonusAmount,
      finalCommissionAmount: calc.totalReward,
      commissionStatus: initialStatus,
    },
    reason: `One-time referral reward generated from verified first paid subscription (${paymentKey}).`,
  });

  return {
    generated: true,
    eligible: true,
    reason: 'One-time referral commission generated successfully.',
    reward,
  };
}

/**
 * Privacy-safe User Referral Dashboard payload for a specific referrer.
 */
export function getUserReferralDashboard(params: {
  userId: string;
  businessId: string;
  businessName: string;
  ownerName: string;
}) {
  const codeEntry = getOrCreateUserReferralCode(params);
  const myRelationships = relationships.filter(
    (r) => r.referrerUserId === codeEntry.userId || r.referrerBusinessId === params.businessId
  );
  const myRewards = rewards.filter(
    (r) => r.referrerUserId === codeEntry.userId || r.referrerBusinessId === params.businessId
  );
  const rewardByReferralId = new Map(myRewards.map((rw) => [rw.referralId, rw]));

  const history = myRelationships.map((rel) => {
    const rw = rewardByReferralId.get(rel.referralId);
    return {
      referralId: rel.referralId,
      referredUserName: rel.referredDisplayName,
      referredBusinessName: rel.referredBusinessName,
      referredContactMasked: rel.referredContactMasked,
      registrationDate: rel.registrationDate,
      referralStatus: rw ? rw.commissionStatus : rel.referralStatus,
      subscriptionStatus: rel.firstEligiblePaymentId ? 'First Paid Subscription Completed' : 'Awaiting First Paid Plan',
      firstPurchaseDate: rel.firstPurchaseDate || null,
      subscriptionPlan: rel.firstSubscriptionPlan || null,
      eligibleAmount: rw ? rw.eligibleSubscriptionAmount : null,
      commissionPercentage: rw ? rw.currentCommissionPercentage : activeConfig.commissionPercentage,
      percentageCommission: rw ? rw.percentageCommission : 0,
      fixedBonus: rw ? rw.currentFixedBonus : 0,
      manualBonus: rw ? rw.manualBonus : 0,
      manualAdjustment: rw ? rw.manualAdjustment : 0,
      totalCommission: rw ? rw.finalCommissionAmount : 0,
      payoutStatus: rw ? rw.payoutStatus : 'not_eligible',
      payoutReference: rw?.payoutStatus === 'paid' ? rw.payoutReference : undefined,
      payoutDate: rw?.payoutStatus === 'paid' ? rw.payoutDate : undefined,
    };
  });

  let pendingCommission = 0;
  let approvedCommission = 0;
  let paidCommission = 0;

  for (const rw of myRewards) {
    if (
      rw.commissionStatus === 'pending_verification' ||
      rw.commissionStatus === 'commission_generated' ||
      rw.commissionStatus === 'under_review'
    ) {
      pendingCommission = roundCurrency(pendingCommission + rw.finalCommissionAmount);
    } else if (
      rw.commissionStatus === 'approved' ||
      rw.commissionStatus === 'payout_pending'
    ) {
      approvedCommission = roundCurrency(approvedCommission + rw.finalCommissionAmount);
    } else if (rw.commissionStatus === 'paid') {
      paidCommission = roundCurrency(paidCommission + rw.finalCommissionAmount);
    }
  }

  return {
    referralCode: codeEntry.referralCode,
    programEnabled: activeConfig.programEnabled,
    activeTerms: {
      commissionPercentage: activeConfig.commissionPercentage,
      fixedBonusAmount: activeConfig.fixedBonusAmount,
      minimumEligibleSubscriptionAmount: activeConfig.minimumEligibleSubscriptionAmount,
      eligibleSubscriptionPlans: activeConfig.eligibleSubscriptionPlans,
      eligibilityRules: activeConfig.eligibilityRules,
      oneTimeOnly: true,
    },
    stats: {
      totalReferrals: myRelationships.length,
      registeredReferrals: myRelationships.length,
      firstPaidSubscriptionsCompleted: myRelationships.filter((r) => r.commissionGenerated).length,
      pendingCommission,
      approvedCommission,
      paidCommission,
      totalReferralEarnings: roundCurrency(pendingCommission + approvedCommission + paidCommission),
    },
    history,
  };
}

function filterRewards(list: ReferralReward[], filters?: SuperAdminReferralFilters): ReferralReward[] {
  if (!filters) return list;
  return list.filter((r) => {
    if (filters.dateFrom && r.createdAt < filters.dateFrom) return false;
    if (filters.dateTo && r.createdAt > `${filters.dateTo}T23:59:59.999Z`) return false;
    if (
      filters.referralCode &&
      !r.referralCode.toLowerCase().includes(filters.referralCode.trim().toLowerCase())
    ) {
      return false;
    }
    if (filters.referrerQuery) {
      const q = filters.referrerQuery.trim().toLowerCase();
      if (
        !r.referrerName.toLowerCase().includes(q) &&
        !r.referrerBusinessName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (filters.referredQuery) {
      const q = filters.referredQuery.trim().toLowerCase();
      if (
        !r.referredDisplayName.toLowerCase().includes(q) &&
        !r.referredBusinessName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (
      filters.commissionStatus &&
      filters.commissionStatus !== 'all' &&
      r.commissionStatus !== filters.commissionStatus
    ) {
      return false;
    }
    if (
      filters.subscriptionPlan &&
      filters.subscriptionPlan !== 'all' &&
      r.subscriptionPlan !== filters.subscriptionPlan
    ) {
      return false;
    }
    return true;
  });
}

export function getSuperAdminReferralOverview(filters?: SuperAdminReferralFilters): {
  config: ReferralConfiguration;
  analytics: ReferralAnalyticsSummary;
  relationships: ReferralRelationship[];
  rewards: ReferralReward[];
  payoutHistory: ReferralReward[];
  auditLogs: ReferralAuditLog[];
} {
  const filteredRewards = filterRewards(rewards, filters);
  const filteredRelationships = relationships.filter((rel) => {
    if (!filters) return true;
    if (filters.dateFrom && rel.registrationDate < filters.dateFrom) return false;
    if (filters.dateTo && rel.registrationDate > `${filters.dateTo}T23:59:59.999Z`) return false;
    if (
      filters.referralCode &&
      !rel.referralCode.toLowerCase().includes(filters.referralCode.trim().toLowerCase())
    ) {
      return false;
    }
    if (filters.referrerQuery) {
      const q = filters.referrerQuery.trim().toLowerCase();
      if (
        !rel.referrerName.toLowerCase().includes(q) &&
        !rel.referrerBusinessName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (filters.referredQuery) {
      const q = filters.referredQuery.trim().toLowerCase();
      if (
        !rel.referredDisplayName.toLowerCase().includes(q) &&
        !rel.referredBusinessName.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    if (
      filters.commissionStatus &&
      filters.commissionStatus !== 'all' &&
      rel.referralStatus !== filters.commissionStatus
    ) {
      return false;
    }
    if (
      filters.subscriptionPlan &&
      filters.subscriptionPlan !== 'all' &&
      rel.firstSubscriptionPlan !== filters.subscriptionPlan
    ) {
      return false;
    }
    return true;
  });

  const analytics = computeReferralAnalytics(filteredRelationships, filteredRewards);
  const payoutHistory = rewards.filter((r) => r.commissionStatus === 'paid' || r.payoutStatus === 'paid');

  return {
    config: getReferralConfiguration(),
    analytics,
    relationships: filteredRelationships,
    rewards: filteredRewards,
    payoutHistory,
    auditLogs: auditLogs.slice(0, 150),
  };
}

export function updateGlobalReferralConfig(
  updates: Partial<ReferralConfiguration>,
  reason: string,
  admin: ReferralAdminActor
): { success: boolean; config?: ReferralConfiguration; error?: string; affectedPendingCount?: number } {
  const pct =
    updates.commissionPercentage !== undefined
      ? roundCurrency(Number(updates.commissionPercentage))
      : activeConfig.commissionPercentage;
  const fixed =
    updates.fixedBonusAmount !== undefined
      ? roundCurrency(Number(updates.fixedBonusAmount))
      : activeConfig.fixedBonusAmount;
  const minAmt =
    updates.minimumEligibleSubscriptionAmount !== undefined
      ? roundCurrency(Number(updates.minimumEligibleSubscriptionAmount))
      : activeConfig.minimumEligibleSubscriptionAmount;

  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    return { success: false, error: 'Commission percentage must be between 0% and 100%.' };
  }
  if (!Number.isFinite(fixed) || fixed < 0 || fixed > 100000) {
    return { success: false, error: 'Fixed referral bonus must be between ₹0 and ₹1,00,000.' };
  }
  if (!Number.isFinite(minAmt) || minAmt < 0) {
    return { success: false, error: 'Minimum eligible subscription amount cannot be negative.' };
  }

  const previousSnapshot = { ...activeConfig };
  const now = new Date().toISOString();

  activeConfig = {
    ...activeConfig,
    ...updates,
    commissionPercentage: pct,
    fixedBonusAmount: fixed,
    minimumEligibleSubscriptionAmount: minAmt,
    payoutSettings: {
      ...activeConfig.payoutSettings,
      ...(updates.payoutSettings || {}),
    },
    version: activeConfig.version + 1,
    updatedBy: admin.adminName,
    updatedAt: now,
  };

  // CRITICAL: NEVER silently alter approved, payout_pending, or paid commissions!
  // Only optionally recalculate pending_verification / commission_generated if policy explicitly requests it.
  let affectedPendingCount = 0;
  if (activeConfig.pendingReferralPolicyOnConfigChange === 'apply_new_to_pending_only') {
    for (const rw of rewards) {
      if (
        !rw.isOverridden &&
        (rw.commissionStatus === 'pending_verification' ||
          rw.commissionStatus === 'commission_generated')
      ) {
        const recalc = calculateOneTimeReferralReward(
          rw.eligibleSubscriptionAmount,
          activeConfig.commissionPercentage,
          activeConfig.fixedBonusAmount
        );
        rw.currentCommissionPercentage = recalc.commissionPercentage;
        rw.percentageCommission = recalc.percentageCommission;
        rw.currentFixedBonus = recalc.fixedBonusAmount;
        rw.finalCommissionAmount = roundCurrency(
          recalc.totalReward + rw.manualBonus + rw.manualAdjustment
        );
        rw.updatedAt = now;
        affectedPendingCount += 1;
      }
    }
  }

  appendAuditLog({
    adminId: admin.adminId,
    adminEmail: admin.adminEmail,
    adminName: admin.adminName,
    actionType: 'global_config_updated',
    previousValues: {
      programEnabled: previousSnapshot.programEnabled,
      commissionPercentage: previousSnapshot.commissionPercentage,
      fixedBonusAmount: previousSnapshot.fixedBonusAmount,
      minimumEligibleSubscriptionAmount: previousSnapshot.minimumEligibleSubscriptionAmount,
      eligibleSubscriptionPlans: previousSnapshot.eligibleSubscriptionPlans,
      commissionApprovalMode: previousSnapshot.commissionApprovalMode,
      pendingReferralPolicyOnConfigChange: previousSnapshot.pendingReferralPolicyOnConfigChange,
    },
    updatedValues: {
      programEnabled: activeConfig.programEnabled,
      commissionPercentage: activeConfig.commissionPercentage,
      fixedBonusAmount: activeConfig.fixedBonusAmount,
      minimumEligibleSubscriptionAmount: activeConfig.minimumEligibleSubscriptionAmount,
      eligibleSubscriptionPlans: activeConfig.eligibleSubscriptionPlans,
      commissionApprovalMode: activeConfig.commissionApprovalMode,
      pendingReferralPolicyOnConfigChange: activeConfig.pendingReferralPolicyOnConfigChange,
      affectedPendingCount,
    },
    reason: reason?.trim() || 'Super Admin updated global referral configuration.',
  });

  return { success: true, config: getReferralConfiguration(), affectedPendingCount };
}

export function overrideIndividualReward(
  rewardId: string,
  input: ReferralOverrideInput,
  admin: ReferralAdminActor
): { success: boolean; reward?: ReferralReward; error?: string } {
  const rw = rewards.find((r) => r.rewardId === rewardId);
  if (!rw) {
    return { success: false, error: 'Referral reward not found.' };
  }
  if (rw.commissionStatus === 'paid') {
    return {
      success: false,
      error: 'Paid commissions cannot be overwritten directly. Record a documented reversal/adjustment if needed.',
    };
  }

  const diff = calculateOverrideDiff(rw, input);
  if (!diff.valid) {
    return { success: false, error: diff.error || 'Invalid override parameters.' };
  }

  const previousValues = {
    currentCommissionPercentage: rw.currentCommissionPercentage,
    percentageCommission: rw.percentageCommission,
    currentFixedBonus: rw.currentFixedBonus,
    manualBonus: rw.manualBonus,
    manualAdjustment: rw.manualAdjustment,
    finalCommissionAmount: rw.finalCommissionAmount,
  };

  rw.currentCommissionPercentage = diff.newPercentage;
  rw.percentageCommission = diff.newPercentageCommission;
  rw.currentFixedBonus = diff.newFixedBonus;
  rw.manualBonus = diff.newManualBonus;
  rw.manualAdjustment = diff.newManualAdjustment;
  rw.finalCommissionAmount = diff.newTotal;
  rw.isOverridden = true;
  rw.lastOverrideReason = input.reason.trim();
  rw.updatedAt = new Date().toISOString();

  appendAuditLog({
    adminId: admin.adminId,
    adminEmail: admin.adminEmail,
    adminName: admin.adminName,
    actionType: 'reward_override',
    targetReferralId: rw.referralId,
    targetRewardId: rw.rewardId,
    previousValues,
    updatedValues: {
      currentCommissionPercentage: rw.currentCommissionPercentage,
      percentageCommission: rw.percentageCommission,
      currentFixedBonus: rw.currentFixedBonus,
      manualBonus: rw.manualBonus,
      manualAdjustment: rw.manualAdjustment,
      finalCommissionAmount: rw.finalCommissionAmount,
      originalCalculatedTotalPreserved: rw.originalCalculatedTotal,
    },
    reason: input.reason.trim(),
  });

  return { success: true, reward: { ...rw } };
}

export function updateRewardStatus(
  rewardId: string,
  action: 'approve' | 'reject' | 'hold' | 'payout_pending' | 'reverse_refund',
  reason: string,
  admin: ReferralAdminActor,
  refundedEligibleAmount?: number
): { success: boolean; reward?: ReferralReward; error?: string } {
  const rw = rewards.find((r) => r.rewardId === rewardId);
  if (!rw) {
    return { success: false, error: 'Referral reward not found.' };
  }

  const trimmedReason = String(reason || '').trim();
  if ((action === 'reject' || action === 'reverse_refund') && trimmedReason.length < 4) {
    return { success: false, error: 'Please provide a clear reason (at least 4 characters).' };
  }

  const prevStatus = rw.commissionStatus;
  const prevTotal = rw.finalCommissionAmount;
  const now = new Date().toISOString();
  let actionType: ReferralAuditLog['actionType'] = 'status_approved';

  if (action === 'approve') {
    if (rw.commissionStatus === 'paid') {
      return { success: false, error: 'Commission is already paid.' };
    }
    rw.commissionStatus = 'approved';
    rw.payoutStatus = 'pending';
    rw.approvedAt = now;
    rw.rejectionReason = undefined;
    rw.holdReason = undefined;
    actionType = 'status_approved';
  } else if (action === 'reject') {
    if (rw.commissionStatus === 'paid') {
      return { success: false, error: 'Paid commissions cannot be rejected directly.' };
    }
    rw.commissionStatus = 'rejected';
    rw.payoutStatus = 'not_eligible';
    rw.rejectionReason = trimmedReason;
    actionType = 'status_rejected';
  } else if (action === 'hold') {
    if (rw.commissionStatus === 'paid') {
      return { success: false, error: 'Paid commissions cannot be placed on hold.' };
    }
    rw.commissionStatus = 'under_review';
    rw.holdReason = trimmedReason || 'Held by Super Admin for review.';
    actionType = 'status_held';
  } else if (action === 'payout_pending') {
    if (rw.commissionStatus !== 'approved') {
      return { success: false, error: 'Only Approved commissions can be moved to Payout Pending.' };
    }
    rw.commissionStatus = 'payout_pending';
    rw.payoutStatus = 'payout_pending';
    actionType = 'status_payout_pending';
  } else if (action === 'reverse_refund') {
    const refundAmt =
      refundedEligibleAmount !== undefined
        ? Number(refundedEligibleAmount)
        : rw.eligibleSubscriptionAmount;
    const adj = calculateRefundAdjustment(rw, refundAmt, activeConfig.partialRefundPolicy);
    rw.commissionStatus = adj.nextStatus;
    rw.manualAdjustment = roundCurrency(rw.manualAdjustment + adj.adjustmentDelta);
    rw.finalCommissionAmount = adj.newFinalAmount;
    rw.payoutStatus = adj.newFinalAmount === 0 ? 'reversed' : rw.payoutStatus;
    rw.lastOverrideReason = `${trimmedReason} (${adj.explanation})`;
    actionType = 'refund_reversed_adjusted';
  }

  rw.updatedAt = now;
  const rel = relationships.find((r) => r.referralId === rw.referralId);
  if (rel) {
    rel.referralStatus = rw.commissionStatus;
    rel.updatedAt = now;
  }

  appendAuditLog({
    adminId: admin.adminId,
    adminEmail: admin.adminEmail,
    adminName: admin.adminName,
    actionType,
    targetReferralId: rw.referralId,
    targetRewardId: rw.rewardId,
    previousValues: { commissionStatus: prevStatus, finalCommissionAmount: prevTotal },
    updatedValues: {
      commissionStatus: rw.commissionStatus,
      payoutStatus: rw.payoutStatus,
      finalCommissionAmount: rw.finalCommissionAmount,
    },
    reason: trimmedReason || `Status changed to ${rw.commissionStatus}.`,
  });

  return { success: true, reward: { ...rw } };
}

export function recordManualPayout(
  rewardId: string,
  payload: {
    payoutReference: string;
    payoutDate?: string;
    payoutMethod?: string;
    payoutNotes?: string;
  },
  admin: ReferralAdminActor
): { success: boolean; reward?: ReferralReward; error?: string } {
  const rw = rewards.find((r) => r.rewardId === rewardId);
  if (!rw) {
    return { success: false, error: 'Referral reward not found.' };
  }

  if (rw.commissionStatus !== 'approved' && rw.commissionStatus !== 'payout_pending') {
    return {
      success: false,
      error: 'Manual payout can only be recorded for Approved or Payout Pending commissions.',
    };
  }

  const ref = String(payload.payoutReference || '').trim();
  if (activeConfig.payoutSettings.requirePayoutReference && ref.length < 4) {
    return {
      success: false,
      error: 'A valid payout reference / UTR / transaction ID (minimum 4 characters) is required.',
    };
  }

  const now = new Date().toISOString();
  const prevStatus = rw.commissionStatus;
  rw.commissionStatus = 'paid';
  rw.payoutStatus = 'paid';
  rw.payoutReference = ref;
  rw.payoutDate = payload.payoutDate || now.slice(0, 10);
  rw.payoutMethod = payload.payoutMethod || 'UPI Transfer (Manual)';
  rw.payoutNotes = payload.payoutNotes?.trim() || 'Manual payout verified and recorded by Super Admin.';
  rw.payoutRecordedBy = admin.adminName;
  rw.paidAt = now;
  rw.updatedAt = now;

  const rel = relationships.find((r) => r.referralId === rw.referralId);
  if (rel) {
    rel.referralStatus = 'paid';
    rel.updatedAt = now;
  }

  appendAuditLog({
    adminId: admin.adminId,
    adminEmail: admin.adminEmail,
    adminName: admin.adminName,
    actionType: 'manual_payout_recorded',
    targetReferralId: rw.referralId,
    targetRewardId: rw.rewardId,
    previousValues: { commissionStatus: prevStatus, payoutStatus: 'pending' },
    updatedValues: {
      commissionStatus: 'paid',
      payoutStatus: 'paid',
      payoutReference: rw.payoutReference,
      payoutDate: rw.payoutDate,
      payoutMethod: rw.payoutMethod,
      finalCommissionAmount: rw.finalCommissionAmount,
    },
    reason: rw.payoutNotes,
  });

  return { success: true, reward: { ...rw } };
}

export function exportFilteredReferralsCsv(filters?: SuperAdminReferralFilters): string {
  const filtered = filterRewards(rewards, filters);
  return exportReferralRewardsToCsv(filtered);
}
