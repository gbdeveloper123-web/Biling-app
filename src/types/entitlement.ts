export type EntitlementFeature =
  | 'ai_usage'
  | 'gst_filing'
  | 'multi_branch'
  | 'advanced_reports'
  | 'barcode_scan'
  | 'whatsapp_reminders'
  | 'whatsapp_automation'
  | 'custom_branding'
  | 'multi_user_rbac';

export type SubscriptionPlanId = 'free' | 'starter' | 'business' | 'pro' | 'enterprise';

export interface UserCustomClaims {
  uid: string;
  email: string;
  role: 'owner' | 'manager' | 'cashier' | 'accountant' | 'inventory_manager' | 'super_admin';
  businessId: string;
  businessName: string;
  plan: SubscriptionPlanId;
  planName: string;
  subscriptionStatus: 'active' | 'trial' | 'past_due' | 'suspended' | 'expired' | 'cancelled' | 'archived' | 'payment_pending' | 'failed' | 'renewal_due';
  billingCycle?: 'monthly' | 'yearly';
  trialEndsAt?: string;
  subscriptionStartedAt?: string;
  subscriptionEndsAt?: string;
  entitlements: EntitlementFeature[];
  limits: {
    ownerCount: number; // always 1
    includedStaff: number; // Starter: 0, Professional: 2, Business: 9
    additionalPaidStaff: number; // ₹79/month per extra staff
    maxStaffUsers: number; // includedStaff + additionalPaidStaff
    baseProducts: number; // Starter: 1200, Professional: 2500, Business: 10000
    additionalProductUnits: number; // purchased units
    additionalProducts: number; // additionalProductUnits * 2000
    maxProducts: number; // baseProducts + additionalProducts
    maxInvoicesPerMonth: number; // Starter: 1000, Professional: 5000, Business: 25000
    maxPurchasesPerMonth: number; // Starter: 1000, Professional: 5000, Business: 10000
    customersUnlimited: boolean; // always true
    suppliersUnlimited: boolean; // always true
    storageDisplay: string; // 'No fixed customer-facing limit'
    maxBranches: number; // Starter: 1, Professional: 3, Business: 5
    maxWarehouses: number;
    planAiRequestsPerMonth: number; // Starter: 0, Professional: 100, Business: -1 (Unlimited*)
    addonAiUnits: number; // purchased units
    addonAiRequestsPerMonth: number; // addonAiUnits * 200
    maxAiRequestsPerMonth: number; // -1 = Unlimited*, 0 = Not included, >0 = numeric cap
    aiUnlimited: boolean;
    planWhatsAppPerDay?: number; // Starter: 0, Professional: 10, Business: -1 (Fair-use Unlimited)
    addonWhatsAppUnits?: number; // purchased units
    addonWhatsAppMessagesPerMonth?: number; // addonWhatsAppUnits * 300
    whatsappUnlimited?: boolean;
  };
  usage: {
    ownerUsed: number;
    activeStaffCount: number; // excludes Owner
    productsCount: number;
    invoicesThisMonth: number;
    purchasesThisMonth: number;
    customersCount: number;
    suppliersCount: number;
    activeBranches: number;
    aiRequestsThisMonth: number;
    whatsappMessagesToday?: number;
    whatsappMessagesThisMonth?: number;
    monthlyResetDate: string;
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
    minPlan: 'starter',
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
    minPlan: 'pro',
    iconName: 'TrendingUp',
  },
  barcode_scan: {
    title: 'Hardware Barcode Scanning & Label Printing',
    description: 'High-speed camera/wedge scanning and thermal barcode sticker generation.',
    minPlan: 'starter',
    iconName: 'ScanLine',
  },
  whatsapp_reminders: {
    title: 'WhatsApp Invoice & Khata Sharing',
    description: 'Direct digital receipt sharing and customer khata payment links via WhatsApp.',
    minPlan: 'starter',
    iconName: 'MessageSquare',
  },
  whatsapp_automation: {
    title: 'Automatic WhatsApp Business Messaging',
    description: 'Send invoices, quotations, and payment reminders automatically via VYAPARRISE or your connected WhatsApp Business account.',
    minPlan: 'pro',
    iconName: 'Send',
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
    minPlan: 'pro',
    iconName: 'Users',
  },
};
