export type EntitlementFeature =
  | 'ai_usage'
  | 'gst_filing'
  | 'multi_branch'
  | 'advanced_reports'
  | 'barcode_scan'
  | 'whatsapp_reminders'
  | 'custom_branding'
  | 'multi_user_rbac';

export type SubscriptionPlanId = 'free' | 'starter' | 'business' | 'pro' | 'enterprise';

export interface UserCustomClaims {
  uid: string;
  email: string;
  role: 'owner' | 'manager' | 'cashier' | 'accountant' | 'super_admin';
  businessId: string;
  businessName: string;
  plan: SubscriptionPlanId;
  planName: string;
  subscriptionStatus: 'active' | 'trial' | 'past_due' | 'suspended' | 'expired' | 'cancelled' | 'archived';
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  entitlements: EntitlementFeature[];
  limits: {
    maxInvoicesPerMonth: number; // 0 = unlimited
    maxAiRequestsPerMonth: number;
    maxBranches: number;
    maxStaffUsers: number;
    maxWarehouses: number;
  };
  usage: {
    invoicesThisMonth: number;
    aiRequestsThisMonth: number;
    activeBranches: number;
    activeStaffCount: number;
  };
  isSuperAdmin: boolean;
  issuedAt: number;
  expiresAt: number;
}

export interface EntitlementCheckResult {
  allowed: boolean;
  code?: 'ALLOWED' | 'FEATURE_LOCKED' | 'QUOTA_EXCEEDED' | 'PLAN_EXPIRED' | 'UNAUTHENTICATED';
  feature?: EntitlementFeature;
  featureTitle?: string;
  currentPlan?: string;
  requiredPlan?: string;
  message?: string;
  upgradeUrl?: string;
  limit?: number;
  used?: number;
}

export const FEATURE_METADATA: Record<
  EntitlementFeature,
  {
    title: string;
    description: string;
    minPlan: SubscriptionPlanId;
    iconName: string;
  }
> = {
  ai_usage: {
    title: 'Goldnifi AI Business Assistant',
    description: 'Real-time AI inventory reasoning, dead-stock detection, predictive purchasing, and AI product cataloging.',
    minPlan: 'starter',
    iconName: 'Sparkles',
  },
  gst_filing: {
    title: 'GST Portal Filing & CA Export',
    description: 'Generate government-compliant GSTR-1, GSTR-3B JSON/Excel payloads with automated ITC reconciliation.',
    minPlan: 'business',
    iconName: 'FileCheck2',
  },
  multi_branch: {
    title: 'Multi-Branch & Warehouse Network',
    description: 'Manage multiple physical billing counters, separate GSTINs, and inter-branch stock transfer memos.',
    minPlan: 'business',
    iconName: 'GitBranch',
  },
  advanced_reports: {
    title: 'Advanced Financial Analytics & P&L',
    description: 'Detailed profit-and-loss statements, expense ratio diagnostics, and automated balance sheet exports.',
    minPlan: 'business',
    iconName: 'TrendingUp',
  },
  barcode_scan: {
    title: 'Hardware Barcode Scanning & Label Printing',
    description: 'High-speed camera/wedge scanning and thermal barcode sticker generation.',
    minPlan: 'starter',
    iconName: 'ScanLine',
  },
  whatsapp_reminders: {
    title: 'Automated WhatsApp Invoicing & Dues Reminders',
    description: 'Direct digital receipt delivery and instant customer khata payment collection links via WhatsApp.',
    minPlan: 'starter',
    iconName: 'MessageSquare',
  },
  custom_branding: {
    title: 'Custom Brand Identity & White-Label Invoices',
    description: 'Remove default attribution, apply brand colors, custom watermarks, and bank QR branding.',
    minPlan: 'pro',
    iconName: 'Palette',
  },
  multi_user_rbac: {
    title: 'Multi-Staff RBAC & Cashier Access Control',
    description: 'Dedicated login PINs, granular view/edit permissions, and audit logs for cashiers and managers.',
    minPlan: 'business',
    iconName: 'Users',
  },
};
