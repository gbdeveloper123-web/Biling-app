import {
  EntitlementFeature,
  UserCustomClaims,
  SubscriptionPlanId,
  FEATURE_METADATA,
} from '../types/entitlement';

const CLAIMS_STORAGE_KEY = 'vyaprix_user_claims';

/**
 * Reads locally cached user custom claims.
 */
export function getStoredCustomClaims(): UserCustomClaims | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(CLAIMS_STORAGE_KEY) || sessionStorage.getItem(CLAIMS_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Stores custom claims in browser storage.
 */
export function setStoredCustomClaims(claims: UserCustomClaims) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CLAIMS_STORAGE_KEY, JSON.stringify(claims));
  } catch (err) {
    console.warn('Failed to cache user custom claims', err);
  }
}

/**
 * Fetches latest verified custom claims from the backend.
 */
export async function syncUserCustomClaims(): Promise<UserCustomClaims | null> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token')
      : null;

  try {
    const res = await fetch('/api/auth/claims', {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    });

    if (res.ok) {
      const text = (await res.text()).trim();
      if (text && !text.startsWith('<')) {
        const data = JSON.parse(text);
        if (data?.claims) {
          setStoredCustomClaims(data.claims);
          return data.claims;
        }
      }
    }
  } catch (err) {
    console.warn('Failed to sync custom claims from server', err);
  }

  return getStoredCustomClaims();
}

/**
 * Evaluates whether the user's subscription plan or custom claims grant access to a feature.
 */
export function checkClientEntitlement(
  feature: EntitlementFeature,
  userClaims?: UserCustomClaims | null,
  currentPlanId?: string
): { allowed: boolean; minPlan: SubscriptionPlanId; featureTitle: string; currentPlanName: string } {
  const meta = FEATURE_METADATA[feature];
  const claims = userClaims || getStoredCustomClaims();

  // Super admin has full grant
  if (claims?.isSuperAdmin) {
    return {
      allowed: true,
      minPlan: meta?.minPlan || 'starter',
      featureTitle: meta?.title || feature,
      currentPlanName: 'Platform Owner / Enterprise',
    };
  }

  // If claims has entitlements array from backend
  if (claims?.entitlements && Array.isArray(claims.entitlements)) {
    const isEntitled = claims.entitlements.includes(feature);
    return {
      allowed: isEntitled,
      minPlan: meta?.minPlan || 'starter',
      featureTitle: meta?.title || feature,
      currentPlanName: claims.planName || claims.plan || 'Free Starter',
    };
  }

  // Fallback to active business plan hierarchy
  const plan = (currentPlanId || claims?.plan || 'business') as SubscriptionPlanId;
  const hierarchy: Record<SubscriptionPlanId, number> = {
    free: 0,
    starter: 1,
    business: 2,
    pro: 3,
    enterprise: 4,
  };

  const userLevel = hierarchy[plan] ?? 2;
  const requiredLevel = hierarchy[meta?.minPlan || 'starter'] ?? 1;

  return {
    allowed: userLevel >= requiredLevel,
    minPlan: meta?.minPlan || 'starter',
    featureTitle: meta?.title || feature,
    currentPlanName: plan,
  };
}
