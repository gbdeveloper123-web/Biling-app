import { Request, Response, NextFunction } from 'express';
import {
  EntitlementFeature,
  SubscriptionPlanId,
  UserCustomClaims,
} from '../../src/types/entitlement';
import {
  resolveClaimsFromToken,
  checkEntitlement,
  recordAiUsage,
} from '../entitlementService';

export interface AuthenticatedRequest extends Request {
  userClaims?: UserCustomClaims;
}

/**
 * Express middleware that checks if a user's subscription plan allows access
 * to specific advanced features (like AI usage, GST filing, or multi-branch management)
 * by verifying custom claims assigned by the backend.
 */
export function entitlementGuard(
  requiredFeature: EntitlementFeature,
  options?: { checkQuota?: boolean }
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      // 1. Extract authentication token from Bearer header or fallback headers
      const authHeader = req.headers.authorization || (req.headers['x-auth-token'] as string);
      const token = typeof authHeader === 'string' ? authHeader : undefined;

      // 2. Resolve verified custom claims assigned by backend
      const claims = resolveClaimsFromToken(token);
      req.userClaims = claims;

      // 3. Verify entitlement against custom claims
      const check = checkEntitlement(claims, requiredFeature, options);

      if (!check.allowed) {
        if (check.code === 'QUOTA_EXCEEDED') {
          return res.status(429).json({
            success: false,
            error: 'Usage limit reached for this billing cycle',
            code: 'QUOTA_EXCEEDED',
            feature: check.feature,
            featureTitle: check.featureTitle,
            limit: check.limit,
            used: check.used,
            message: check.message,
            upgradeUrl: check.upgradeUrl || '/settings?tab=subscription',
          });
        }

        if (check.code === 'PLAN_EXPIRED') {
          return res.status(402).json({
            success: false,
            error: 'Subscription expired',
            code: 'PLAN_EXPIRED',
            feature: check.feature,
            featureTitle: check.featureTitle,
            message: check.message,
            upgradeUrl: check.upgradeUrl || '/settings?tab=subscription',
          });
        }

        // Feature locked / not in current tier
        return res.status(403).json({
          success: false,
          error: 'Feature locked: Higher subscription tier required',
          code: 'FEATURE_LOCKED',
          feature: check.feature,
          featureTitle: check.featureTitle,
          currentPlan: check.currentPlan,
          requiredPlan: check.requiredPlan,
          message: check.message,
          upgradeUrl: check.upgradeUrl || '/settings?tab=subscription',
        });
      }

      // 4. If quota tracking is required, update monthly usage count
      if (options?.checkQuota && requiredFeature === 'ai_usage') {
        const usageResult = recordAiUsage(claims.businessId);
        if (!usageResult.allowed) {
          return res.status(429).json({
            success: false,
            error: 'AI usage quota reached',
            code: 'QUOTA_EXCEEDED',
            limit: usageResult.limit,
            used: usageResult.used,
            message: `Monthly AI usage quota of ${usageResult.limit} requests reached. Upgrade plan for more requests.`,
          });
        }
      }

      // Feature is allowed by user's backend custom claims
      return next();
    } catch (err: any) {
      console.error(`Entitlement guard error for ${requiredFeature}:`, err);
      return res.status(500).json({
        success: false,
        error: 'Unable to verify subscription claims',
        details: err.message,
      });
    }
  };
}

/**
 * Middleware ensuring only Super Admin or Platform Owner can access endpoint.
 */
export function superAdminGuard(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || (req.headers['x-auth-token'] as string);
  const token = typeof authHeader === 'string' ? authHeader : undefined;
  const claims = resolveClaimsFromToken(token);
  req.userClaims = claims;

  if (!claims.isSuperAdmin && claims.role !== 'super_admin') {
    return res.status(403).json({
      success: false,
      error: 'Restricted: Platform Super Admin credentials required',
    });
  }

  return next();
}
