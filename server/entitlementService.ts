import {
  EntitlementFeature,
  SubscriptionPlanId,
  UserCustomClaims,
  EntitlementCheckResult,
  FEATURE_METADATA,
} from '../src/types/entitlement';
import { findUserByIdentifier, validateSession } from './authService';
import { tenantBusinesses, plansConfig } from './superAdminService';

// Plan entitlement map
export const PLAN_ENTITLEMENTS: Record<SubscriptionPlanId, EntitlementFeature[]> = {
  free: ['barcode_scan'],
  starter: ['barcode_scan', 'whatsapp_reminders', 'ai_usage'],
  business: [
    'barcode_scan',
    'whatsapp_reminders',
    'ai_usage',
    'gst_filing',
    'multi_branch',
    'advanced_reports',
    'multi_user_rbac',
  ],
  pro: [
    'barcode_scan',
    'whatsapp_reminders',
    'ai_usage',
    'gst_filing',
    'multi_branch',
    'advanced_reports',
    'multi_user_rbac',
    'custom_branding',
  ],
  enterprise: [
    'barcode_scan',
    'whatsapp_reminders',
    'ai_usage',
    'gst_filing',
    'multi_branch',
    'advanced_reports',
    'multi_user_rbac',
    'custom_branding',
  ],
};

// Plan limits map
export const PLAN_LIMITS: Record<
  SubscriptionPlanId,
  {
    maxInvoicesPerMonth: number;
    maxAiRequestsPerMonth: number;
    maxBranches: number;
    maxStaffUsers: number;
    maxWarehouses: number;
  }
> = {
  free: {
    maxInvoicesPerMonth: 30,
    maxAiRequestsPerMonth: 0,
    maxBranches: 1,
    maxStaffUsers: 1,
    maxWarehouses: 1,
  },
  starter: {
    maxInvoicesPerMonth: 0, // 0 = unlimited
    maxAiRequestsPerMonth: 50,
    maxBranches: 1,
    maxStaffUsers: 2,
    maxWarehouses: 1,
  },
  business: {
    maxInvoicesPerMonth: 0,
    maxAiRequestsPerMonth: 250,
    maxBranches: 2,
    maxStaffUsers: 5,
    maxWarehouses: 2,
  },
  pro: {
    maxInvoicesPerMonth: 0,
    maxAiRequestsPerMonth: 1000,
    maxBranches: 5,
    maxStaffUsers: 15,
    maxWarehouses: 5,
  },
  enterprise: {
    maxInvoicesPerMonth: 0,
    maxAiRequestsPerMonth: 5000,
    maxBranches: 25,
    maxStaffUsers: 100,
    maxWarehouses: 25,
  },
};

// In-memory usage tracker per business ID (invoices, AI requests, etc.)
const businessUsageMap: Map<
  string,
  {
    invoicesThisMonth: number;
    aiRequestsThisMonth: number;
    monthKey: string;
  }
> = new Map();

function getCurrentMonthKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function getBusinessUsage(businessId: string) {
  const currentMonth = getCurrentMonthKey();
  let usage = businessUsageMap.get(businessId);
  if (!usage || usage.monthKey !== currentMonth) {
    // Reset counter on month rollover
    usage = {
      invoicesThisMonth: 0,
      aiRequestsThisMonth: 0,
      monthKey: currentMonth,
    };
    businessUsageMap.set(businessId, usage);
  }
  return usage;
}

export function recordAiUsage(businessId: string): { allowed: boolean; used: number; limit: number } {
  const tenant = tenantBusinesses.find((b) => b.id === businessId);
  const plan = tenant?.plan || 'free';
  const limit = PLAN_LIMITS[plan]?.maxAiRequestsPerMonth ?? 0;
  const usage = getBusinessUsage(businessId);

  // If plan has limit > 0 and already reached
  if (limit > 0 && usage.aiRequestsThisMonth >= limit) {
    return { allowed: false, used: usage.aiRequestsThisMonth, limit };
  }

  // Increment usage
  usage.aiRequestsThisMonth += 1;
  return { allowed: true, used: usage.aiRequestsThisMonth, limit };
}

/**
 * Generates official custom claims for a user based on their identity and subscription plan.
 */
export function generateUserCustomClaims(userId: string, explicitBusinessId?: string): UserCustomClaims {
  const user = findUserByIdentifier(userId);
  const isPlatformOwner = user?.email.toLowerCase() === 'gbdeveloper123@gmail.com' || user?.role === 'super_admin';

  const businessId = explicitBusinessId || user?.businessId || 'biz_01';
  const tenant = tenantBusinesses.find((b) => b.id === businessId);

  // Determine effective plan
  let plan: SubscriptionPlanId = (tenant?.plan as SubscriptionPlanId) || 'business';
  let subscriptionStatus: UserCustomClaims['subscriptionStatus'] = tenant?.status || 'active';

  // Platform owner always enjoys Enterprise level unrestricted access
  if (isPlatformOwner) {
    plan = 'enterprise';
    subscriptionStatus = 'active';
  }

  const entitlements = PLAN_ENTITLEMENTS[plan] || PLAN_ENTITLEMENTS.free;
  const limits = PLAN_LIMITS[plan] || PLAN_LIMITS.free;
  const usage = getBusinessUsage(businessId);

  const planNames: Record<SubscriptionPlanId, string> = {
    free: 'Free Starter',
    starter: 'Starter Retail',
    business: 'Business Pro',
    pro: 'Enterprise Scale',
    enterprise: 'Custom Enterprise',
  };

  const now = Date.now();
  return {
    uid: user?.id || userId,
    email: user?.email || (isPlatformOwner ? 'gbdeveloper123@gmail.com' : 'merchant@vyaprix.local'),
    role: user?.role || (isPlatformOwner ? 'super_admin' : 'owner'),
    businessId,
    businessName: tenant?.name || user?.businessName || 'Golden Bazaar Superstore',
    plan,
    planName: planNames[plan],
    subscriptionStatus,
    trialEndsAt: tenant?.trialStatus === 'active' ? new Date(now + 14 * 86400000).toISOString() : undefined,
    subscriptionEndsAt: tenant?.subscriptionRenewsAt,
    entitlements: isPlatformOwner ? (Object.keys(FEATURE_METADATA) as EntitlementFeature[]) : entitlements,
    limits: isPlatformOwner
      ? {
          maxInvoicesPerMonth: 0,
          maxAiRequestsPerMonth: 0,
          maxBranches: 999,
          maxStaffUsers: 999,
          maxWarehouses: 999,
        }
      : limits,
    usage: {
      invoicesThisMonth: usage.invoicesThisMonth,
      aiRequestsThisMonth: usage.aiRequestsThisMonth,
      activeBranches: tenant?.stats.branchesCount || 1,
      activeStaffCount: tenant?.stats.staffCount || 1,
    },
    isSuperAdmin: isPlatformOwner,
    issuedAt: now,
    expiresAt: now + 30 * 24 * 60 * 60 * 1000, // 30 days
  };
}

/**
 * Resolves claims from an incoming HTTP token or session.
 */
export function resolveClaimsFromToken(tokenString?: string): UserCustomClaims {
  if (!tokenString) {
    // Return default claims for standard demo merchant
    return generateUserCustomClaims('user_merchant_01', 'biz_01');
  }

  const clean = tokenString.replace(/^Bearer\s+/i, '').trim();

  // If super admin token
  if (clean === 'vyaprix_sa_token' || clean.includes('sa_') || clean === 'demo_token') {
    return generateUserCustomClaims('user_super_admin', 'biz_platform');
  }

  // Validate session
  const session = validateSession(clean);
  if (session) {
    return generateUserCustomClaims(session.user.id, session.user.businessId);
  }

  // Fallback demo resolution
  return generateUserCustomClaims('user_merchant_01', 'biz_01');
}

/**
 * Evaluates whether a set of custom claims satisfies the requested feature requirement.
 */
export function checkEntitlement(
  claims: UserCustomClaims,
  feature: EntitlementFeature,
  options?: { checkQuota?: boolean }
): EntitlementCheckResult {
  const meta = FEATURE_METADATA[feature];

  // 1. Super Admin bypass
  if (claims.isSuperAdmin) {
    return { allowed: true, code: 'ALLOWED' };
  }

  // 2. Subscription Status check
  if (claims.subscriptionStatus === 'expired' || claims.subscriptionStatus === 'cancelled') {
    return {
      allowed: false,
      code: 'PLAN_EXPIRED',
      feature,
      featureTitle: meta?.title,
      currentPlan: claims.planName,
      requiredPlan: meta?.minPlan,
      message: `Your ${claims.planName} subscription has expired. Please renew your plan to continue using ${meta?.title}.`,
      upgradeUrl: '/settings?tab=subscription',
    };
  }

  // 3. Entitlement check
  if (!claims.entitlements.includes(feature)) {
    const minPlanName = {
      starter: 'Starter Retail (₹149/mo)',
      business: 'Business Pro (₹299/mo)',
      pro: 'Enterprise Scale (₹449/mo)',
      enterprise: 'Custom Enterprise',
      free: 'Free',
    }[meta?.minPlan || 'starter'];

    return {
      allowed: false,
      code: 'FEATURE_LOCKED',
      feature,
      featureTitle: meta?.title,
      currentPlan: claims.planName,
      requiredPlan: meta?.minPlan,
      message: `${meta?.title} is an advanced feature included in the ${minPlanName} and above. Your current plan is ${claims.planName}.`,
      upgradeUrl: '/settings?tab=subscription',
    };
  }

  // 4. Quota check (if requested)
  if (options?.checkQuota && feature === 'ai_usage') {
    const limit = claims.limits.maxAiRequestsPerMonth;
    const used = claims.usage.aiRequestsThisMonth;

    if (limit > 0 && used >= limit) {
      return {
        allowed: false,
        code: 'QUOTA_EXCEEDED',
        feature,
        featureTitle: meta?.title,
        currentPlan: claims.planName,
        limit,
        used,
        message: `You have reached your monthly AI query limit (${used}/${limit} queries used). Upgrade to Business Pro for 250 queries/month or Enterprise for unlimited.`,
        upgradeUrl: '/settings?tab=subscription',
      };
    }
  }

  return { allowed: true, code: 'ALLOWED' };
}
