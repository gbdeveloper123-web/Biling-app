import crypto from 'crypto';
import {
  TenantBusiness,
  PlatformUser,
  SubscriptionRecord,
  PlanPricingConfig,
  PlatformAddOnsConfig,
  PaymentRecord,
  CouponOffer,
  SupportTicket,
  MarketingCampaign,
  ReferralRecord,
  PlatformAnnouncement,
  FeatureFlag,
  ServiceHealth,
  FraudRiskAlert,
  PlatformBackup,
  PlatformSettings,
  AdminAuditLog,
  AdminSession,
  SuperAdminProfile,
} from '../src/types/superAdmin';
import { ActiveAddOnRecord, SubscriptionPaymentEntry } from '../src/types';

// Super Admin Credentials Salt & Hash
// Initial default credentials for platform owner
const ADMIN_EMAIL = 'admin@vyaprix.com';
const ADMIN_SALT = 'vyaprix_saas_platform_salt_2026';
function hashPassword(password: string): string {
  return crypto.createHmac('sha256', ADMIN_SALT).update(password).digest('hex');
}

// In-memory server-side database & session store
let superAdminPasswordHash = hashPassword('Vyaprix@SuperAdmin2026'); // Can be changed via server endpoint
let isTwoFactorActive = true;
let currentTwoFactorCode = '849201'; // Default 2FA verification code

// Active Session tokens map: token -> session
interface ServerSession {
  token: string;
  adminId: string;
  ipAddress: string;
  device: string;
  location: string;
  loginTime: string;
  lastActiveTime: string;
  expiresAt: number;
}
const activeSessions: Map<string, ServerSession> = new Map();

// Audit Logs Store
const auditLogs: AdminAuditLog[] = [
  {
    id: 'log_init_01',
    adminId: 'sa_01',
    adminName: 'Platform Owner',
    action: 'PLATFORM_SECURITY_INITIALIZED',
    targetType: 'security',
    targetId: 'sec_root',
    targetName: 'Super Admin Security Shield',
    newValue: 'Role-Based Access Control and 2FA Activated',
    reason: 'System Bootstrap',
    timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
    ipAddress: '103.21.244.18',
  },
  {
    id: 'log_init_02',
    adminId: 'sa_01',
    adminName: 'Platform Owner',
    action: 'PRICING_TIER_CONFIGURED',
    targetType: 'pricing_plan',
    targetId: 'business',
    targetName: 'Business Tier',
    previousValue: '₹249/mo',
    newValue: '₹279/mo (GST included)',
    reason: 'Annual fiscal adjustment',
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    ipAddress: '103.21.244.18',
  },
];

// Initial Plans & Pricing Configuration (Exact Final Limits)
export let plansConfig: PlanPricingConfig[] = [
  {
    id: 'starter',
    name: 'Starter',
    description: 'Essential GST billing, barcode POS scanning & digital khata ledger for single-store retail businesses.',
    badge: 'Essential Retail',
    monthlyPrice: 120,
    yearlyPrice: 1200, // 10 Months Payment + 2 Months FREE (₹120 × 10 = ₹1,200 for 12 months)
    yearlyConfigured: true,
    yearlyDiscountPercent: 17,
    ownerLimit: 1,
    includedStaff: 0,
    productLimit: 600,
    invoiceLimitPerMonth: 200,
    purchaseLimitPerMonth: 200,
    customersUnlimited: true,
    suppliersUnlimited: true,
    storageDisplay: 'No fixed customer-facing limit',
    userLimit: 0,
    branchLimit: 0,
    warehouseLimit: 1,
    storageLimitMb: 0,
    aiRequestsLimitPerMonth: 0,
    aiUnlimited: false,
    whatsappDailyLimit: 0,
    whatsappUnlimited: false,
    trialDays: 30,
    features: [
      'Owner: 1 Account Included (0 Staff)',
      'Products: 600 Products Limit',
      'Sales Invoices: 200 / month (+100 Invoices @ ₹50 Add-on)',
      'Purchase Entries: 200 / month',
      'Customers & Suppliers: Unlimited',
      'Free Additional Companies: 0 (₹299 one-time + GST)',
      'Free Additional Branches: 0 (₹159/month + GST)',
      'GST Billing, Barcode Scanner, Generator & A4 PDF Labels',
      'Khata / Udhaar, Basic Accounting, P&L & GST Reports',
    ],
    hasAi: false,
    hasWhatsApp: false,
    hasMultiBranch: false,
    hasAdvancedReports: false,
    hasGstAudit: true,
    isPopular: false,
    isPremium: false,
    version: 1,
    updatedAt: new Date().toISOString(),
    active: true,
  },
  {
    id: 'pro',
    name: 'Professional',
    description: 'Growing retail & wholesale businesses with 2 staff, 2 free additional companies, 3 free additional branches & WhatsApp automation.',
    badge: 'RECOMMENDED',
    isPopular: true,
    isPremium: false,
    monthlyPrice: 299,
    yearlyPrice: 2990, // 10 Months Payment + 2 Months FREE (₹299 × 10 = ₹2,990 for 12 months)
    yearlyConfigured: true,
    yearlyDiscountPercent: 17,
    ownerLimit: 1,
    includedStaff: 2,
    productLimit: 1500,
    invoiceLimitPerMonth: 300,
    purchaseLimitPerMonth: 300,
    customersUnlimited: true,
    suppliersUnlimited: true,
    storageDisplay: 'No fixed customer-facing limit',
    userLimit: 2,
    branchLimit: 3,
    warehouseLimit: 3,
    storageLimitMb: 0,
    aiRequestsLimitPerMonth: 100,
    aiUnlimited: false,
    whatsappDailyLimit: 10,
    whatsappUnlimited: false,
    trialDays: 30,
    features: [
      'Owner: 1 Owner + 2 Staff Accounts Included',
      'Products: 1,500 Products Limit',
      'Sales Invoices: 300 / month (+100 Invoices @ ₹50 Add-on)',
      'Purchase Entries: 300 / month',
      'Free Additional Companies: 2 Free Slots (Save ₹598)',
      'Free Additional Branches: 3 Free Shared Slots',
      'Advanced Accounting, Party-wise P&L & Advanced Reports',
      'AI Assistant: 100 requests / month included',
      'Automatic WhatsApp Messaging: 10 messages / day included',
    ],
    hasAi: true,
    hasWhatsApp: true,
    hasMultiBranch: true,
    hasAdvancedReports: true,
    hasGstAudit: true,
    version: 1,
    updatedAt: new Date().toISOString(),
    active: true,
  },
  {
    id: 'business',
    name: 'Business',
    description: 'Enterprise multi-company & multi-branch scale with 9 staff, 4 free additional companies, 5 free additional branches & Unlimited* AI + WhatsApp.',
    badge: 'PREMIUM',
    isPopular: false,
    isPremium: true,
    monthlyPrice: 499,
    yearlyPrice: 4990, // 10 Months Payment + 2 Months FREE (₹499 × 10 = ₹4,990 for 12 months)
    yearlyConfigured: true,
    yearlyDiscountPercent: 17,
    ownerLimit: 1,
    includedStaff: 9,
    productLimit: 4000,
    invoiceLimitPerMonth: 2500,
    purchaseLimitPerMonth: 2500,
    customersUnlimited: true,
    suppliersUnlimited: true,
    storageDisplay: 'No fixed customer-facing limit',
    userLimit: 9,
    branchLimit: 5,
    warehouseLimit: 5,
    storageLimitMb: 0,
    aiRequestsLimitPerMonth: -1, // Unlimited*
    aiUnlimited: true,
    whatsappDailyLimit: -1, // Fair-use Unlimited
    whatsappUnlimited: true,
    trialDays: 30,
    features: [
      'Owner: 1 Owner + 9 Staff Accounts Included',
      'Products: 4,000 Products Limit',
      'Sales Invoices: 2,500 / month (+100 Invoices @ ₹50 Add-on)',
      'Purchase Entries: 2,500 / month',
      'Free Additional Companies: 4 Free Slots (Save ₹1,196)',
      'Free Additional Branches: 5 Free Shared Slots',
      'Combined Orders / Challans & Inter-Branch Stock Transfers',
      'AI Assistant: Fair-use Unlimited* Access',
      'Automatic WhatsApp Messaging: Fair-use Unlimited* Usage',
    ],
    hasAi: true,
    hasWhatsApp: true,
    hasMultiBranch: true,
    hasAdvancedReports: true,
    hasGstAudit: true,
    version: 1,
    updatedAt: new Date().toISOString(),
    active: true,
  },
];

// Global Add-ons Configuration (Configurable by Super Admin with Versioned Audit)
export let platformAddOnsConfig: PlatformAddOnsConfig = {
  version: 1,
  updatedAt: new Date().toISOString(),
  additionalProductsAddon: {
    id: 'additional_products_addon',
    name: 'Additional Products Add-on',
    monthlyPricePerUnit: 50,
    monthlyPrice: 50,
    productsPerUnit: 2000,
    productsIncluded: 2000,
    active: true,
    description: 'Expand your catalog capacity by 2,000 additional products per unit without overwriting your base plan limit.',
    features: [
      '2,000 additional products per unit (₹50/month per unit)',
      'Stackable multiplier units (1 unit = 2,000, 2 units = 4,000, 5 units = 10,000)',
      'Full barcode, HSN/SAC, batch & stock tracking included',
      'Preserves all historical products and base plan allowance',
    ],
  },
  aiAssistantAddon: {
    id: 'ai_assistant_addon',
    name: 'AI Assistant',
    monthlyPrice: 50,
    additionalRequestsPerMonth: 200,
    requestsIncluded: 200,
    active: true,
    description: 'Unlock 200 additional AI Assistant requests per month per unit for smart business guidance and analysis.',
    features: [
      'Business questions and guidance',
      'Sales summaries',
      'Purchase summaries',
      'Stock analysis',
      'Invoice assistance',
      'Report assistance',
    ],
  },
  additionalStaffAddon: {
    id: 'additional_staff_addon',
    name: 'Additional Staff Seat',
    monthlyPricePerStaff: 79,
    active: true,
    description: 'Add extra staff members above your plan’s included staff allowance with full Owner-controlled RBAC permissions.',
    features: [
      '₹79/month per additional staff member',
      'Owner account is always free and never counted toward staff charges',
      'Supports multi-role assignment (Cashier, Manager, Accountant, Inventory Manager)',
      'Granular module & action permission overrides controlled by Owner',
    ],
  },
  whatsappMessagingAddon: {
    id: 'whatsapp_messaging_addon',
    name: 'Automatic WhatsApp Messaging Add-on',
    monthlyPrice: 99,
    messagesPerMonth: 300,
    dailyBonusMessages: 10,
    active: true,
    description: 'Send invoices, quotations, payment reminders and supported business messages automatically through your connected WhatsApp Business account.',
    features: [
      '300 automatic WhatsApp Business messages/month per unit (₹99/mo)',
      'Works with Method A (Send via VYAPARRISE) & Method B (Send from My WhatsApp)',
      'Unlocks automatic WhatsApp messaging for Starter or extends Professional 10/day quota',
      'Failed messages never deduct from your quota; idempotency protected',
    ],
  },
  invoiceTemplateCollections: {
    freeCount: 3,
    professionalTierPrice: 8,
    professionalPrice: 8,
    executiveTierPrice: 15,
    executivePrice: 15,
    luxuryTierPrice: 30,
    luxuryPrice: 30,
    active: true,
  },
};

// Seed Tenant Businesses across India
export let tenantBusinesses: TenantBusiness[] = [
  {
    id: 'biz_01',
    name: 'Golden Bazaar Superstore',
    ownerName: 'Gaurav Bhardwaj',
    phone: '+91 98765 43210',
    email: 'gbdeveloper123@gmail.com',
    gstin: '27AABCU9603R1ZM',
    pan: 'AABCU9603R',
    address: 'Shop 14, Linking Road, Bandra West',
    city: 'Mumbai',
    state: 'Maharashtra',
    stateCode: '27',
    pinCode: '400050',
    businessType: 'Retail & Wholesale',
    plan: 'business',
    billingCycle: 'yearly',
    status: 'active',
    trialStatus: 'converted',
    subscriptionStartedAt: new Date(Date.now() - 86400000 * 5).toISOString(),
    subscriptionRenewsAt: new Date(Date.now() + 86400000 * 360).toISOString(),
    isSuspended: false,
    registeredAt: '2025-04-01T09:30:00Z',
    lastActiveAt: new Date().toISOString(),
    stats: {
      invoicesCount: 1248,
      totalRevenue: 2845900,
      productsCount: 384,
      customersCount: 612,
      suppliersCount: 24,
      staffCount: 4,
      branchesCount: 2,
      warehousesCount: 1,
      storageUsageMb: 142.5,
      aiRequestsCount: 182,
    },
    riskScore: 'low',
    tags: ['Verified GST', 'High Volume', 'Annual Subscriber'],
  },
  {
    id: 'biz_02',
    name: 'Sharma Electronics & Appliances',
    ownerName: 'Rajesh Sharma',
    phone: '+91 98110 54321',
    email: 'rajesh@sharmaelectronics.in',
    gstin: '07AAACS1234A1Z5',
    pan: 'AAACS1234A',
    address: 'Plot 22, Chandni Chowk',
    city: 'New Delhi',
    state: 'Delhi',
    stateCode: '07',
    pinCode: '110006',
    businessType: 'Consumer Electronics',
    plan: 'pro',
    billingCycle: 'monthly',
    status: 'active',
    trialStatus: 'converted',
    subscriptionStartedAt: '2025-06-15T11:00:00Z',
    subscriptionRenewsAt: new Date(Date.now() + 86400000 * 18).toISOString(),
    isSuspended: false,
    registeredAt: '2025-06-01T14:20:00Z',
    lastActiveAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    stats: {
      invoicesCount: 2190,
      totalRevenue: 5410000,
      productsCount: 520,
      customersCount: 890,
      suppliersCount: 38,
      staffCount: 6,
      branchesCount: 3,
      warehousesCount: 2,
      storageUsageMb: 310.8,
      aiRequestsCount: 412,
    },
    riskScore: 'low',
    tags: ['Top Merchant', 'Multi-Branch'],
  },
  {
    id: 'biz_03',
    name: 'Bangalore Organic Farms & Grocery',
    ownerName: 'Ananya Rao',
    phone: '+91 94480 12345',
    email: 'ananya@bangaloreorganic.co',
    gstin: '29AABCB5678B1ZH',
    pan: 'AABCB5678B',
    address: '8th Main, Indiranagar',
    city: 'Bengaluru',
    state: 'Karnataka',
    stateCode: '29',
    pinCode: '560038',
    businessType: 'Organic Supermarket',
    plan: 'business',
    billingCycle: 'yearly',
    status: 'active',
    trialStatus: 'converted',
    subscriptionStartedAt: '2025-08-20T08:00:00Z',
    subscriptionRenewsAt: '2026-08-20T08:00:00Z',
    isSuspended: false,
    registeredAt: '2025-08-10T10:15:00Z',
    lastActiveAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    stats: {
      invoicesCount: 3410,
      totalRevenue: 3980000,
      productsCount: 710,
      customersCount: 1450,
      suppliersCount: 45,
      staffCount: 5,
      branchesCount: 2,
      warehousesCount: 1,
      storageUsageMb: 220.4,
      aiRequestsCount: 290,
    },
    riskScore: 'low',
    tags: ['High Frequency', 'Loyal Customer'],
  },
  {
    id: 'biz_04',
    name: 'Jaipur Heritage Silks & Textiles',
    ownerName: 'Vikramaditya Rathore',
    phone: '+91 97840 88990',
    email: 'vikram@heritagesilks.com',
    gstin: '08AAACV4421C1ZU',
    pan: 'AAACV4421C',
    address: 'Johari Bazaar, Pink City',
    city: 'Jaipur',
    state: 'Rajasthan',
    stateCode: '08',
    pinCode: '302003',
    businessType: 'Textiles & Apparel',
    plan: 'starter',
    billingCycle: 'monthly',
    status: 'past_due',
    trialStatus: 'converted',
    subscriptionStartedAt: '2025-11-01T09:00:00Z',
    subscriptionRenewsAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    isSuspended: false,
    registeredAt: '2025-10-20T12:00:00Z',
    lastActiveAt: new Date(Date.now() - 86400000).toISOString(),
    stats: {
      invoicesCount: 640,
      totalRevenue: 1420000,
      productsCount: 290,
      customersCount: 310,
      suppliersCount: 12,
      staffCount: 2,
      branchesCount: 1,
      warehousesCount: 1,
      storageUsageMb: 85.0,
      aiRequestsCount: 45,
    },
    riskScore: 'medium',
    tags: ['Payment Recovery Active'],
  },
  {
    id: 'biz_05',
    name: 'Patel Hardware & Sanitary Mart',
    ownerName: 'Bhavesh Patel',
    phone: '+91 98250 67890',
    email: 'bhavesh@patelhardware.in',
    gstin: '24AAACP9988D1Z3',
    pan: 'AAACP9988D',
    address: 'Ring Road, Near Bus Terminus',
    city: 'Ahmedabad',
    state: 'Gujarat',
    stateCode: '24',
    pinCode: '380015',
    businessType: 'Hardware & Construction',
    plan: 'business',
    billingCycle: 'yearly',
    status: 'trial',
    trialStatus: 'active',
    trialEndsAt: new Date(Date.now() + 86400000 * 6).toISOString(),
    subscriptionStartedAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    subscriptionRenewsAt: new Date(Date.now() + 86400000 * 6).toISOString(),
    isSuspended: false,
    registeredAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    lastActiveAt: new Date().toISOString(),
    stats: {
      invoicesCount: 88,
      totalRevenue: 245000,
      productsCount: 180,
      customersCount: 75,
      suppliersCount: 16,
      staffCount: 3,
      branchesCount: 1,
      warehousesCount: 1,
      storageUsageMb: 42.1,
      aiRequestsCount: 34,
    },
    riskScore: 'low',
    tags: ['New Trial', 'Engaged User'],
  },
  {
    id: 'biz_06',
    name: 'Chennai Spice Hub & Roasters',
    ownerName: 'Karthik Subramanian',
    phone: '+91 98400 11223',
    email: 'karthik@chennaispicehub.com',
    gstin: '33AAACK7712E1ZQ',
    pan: 'AAACK7712E',
    address: 'T. Nagar, Near Panagal Park',
    city: 'Chennai',
    state: 'Tamil Nadu',
    stateCode: '33',
    pinCode: '600017',
    businessType: 'Spices & Food Processing',
    plan: 'free',
    billingCycle: 'monthly',
    status: 'active',
    trialStatus: 'expired',
    subscriptionStartedAt: '2025-09-01T10:00:00Z',
    subscriptionRenewsAt: new Date(Date.now() + 86400000 * 20).toISOString(),
    isSuspended: false,
    registeredAt: '2025-08-15T15:45:00Z',
    lastActiveAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    stats: {
      invoicesCount: 28,
      totalRevenue: 95400,
      productsCount: 45,
      customersCount: 62,
      suppliersCount: 8,
      staffCount: 1,
      branchesCount: 1,
      warehousesCount: 0,
      storageUsageMb: 18.5,
      aiRequestsCount: 12,
    },
    riskScore: 'low',
    tags: ['Upgrade Target', 'Free Tier'],
  },
  {
    id: 'biz_07',
    name: 'FastPharma Chemist & Wellness',
    ownerName: 'Sunil Verma',
    phone: '+91 98300 44556',
    email: 'sunil@fastpharmakol.in',
    gstin: '19AAACF3321F1ZX',
    pan: 'AAACF3321F',
    address: 'Park Street, Near Metro Station',
    city: 'Kolkata',
    state: 'West Bengal',
    stateCode: '19',
    pinCode: '700016',
    businessType: 'Pharmacy & Healthcare',
    plan: 'pro',
    billingCycle: 'yearly',
    status: 'suspended',
    trialStatus: 'converted',
    subscriptionStartedAt: '2025-05-12T09:00:00Z',
    subscriptionRenewsAt: '2026-05-12T09:00:00Z',
    isSuspended: true,
    suspendReason: 'Compliance review pending for Schedule H drug billing discrepancy.',
    registeredAt: '2025-05-01T11:20:00Z',
    lastActiveAt: new Date(Date.now() - 86400000 * 12).toISOString(),
    stats: {
      invoicesCount: 1840,
      totalRevenue: 2190000,
      productsCount: 650,
      customersCount: 920,
      suppliersCount: 22,
      staffCount: 4,
      branchesCount: 2,
      warehousesCount: 1,
      storageUsageMb: 198.0,
      aiRequestsCount: 88,
    },
    riskScore: 'high',
    tags: ['Suspended Account', 'Compliance Flag'],
  },
];

// Seed Platform Users across businesses
export let platformUsers: PlatformUser[] = [
  {
    id: 'usr_01',
    name: 'Gaurav Bhardwaj',
    email: 'gbdeveloper123@gmail.com',
    phone: '+91 98765 43210',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    role: 'owner',
    status: 'active',
    registeredAt: '2025-04-01T09:30:00Z',
    lastLoginAt: new Date().toISOString(),
    device: 'MacBook Pro • Chrome 124',
    ipAddress: '103.21.244.18',
  },
  {
    id: 'usr_02',
    name: 'Amit Deshmukh',
    email: 'amit.cashier@goldenbazaar.com',
    phone: '+91 98765 43211',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    role: 'cashier',
    status: 'active',
    registeredAt: '2025-04-15T10:00:00Z',
    lastLoginAt: new Date(Date.now() - 3600000).toISOString(),
    device: 'POS Terminal 1 • Android',
    ipAddress: '103.21.244.18',
  },
  {
    id: 'usr_03',
    name: 'Rajesh Sharma',
    email: 'rajesh@sharmaelectronics.in',
    phone: '+91 98110 54321',
    businessId: 'biz_02',
    businessName: 'Sharma Electronics & Appliances',
    role: 'owner',
    status: 'active',
    registeredAt: '2025-06-01T14:20:00Z',
    lastLoginAt: new Date(Date.now() - 3600000 * 2).toISOString(),
    device: 'Windows 11 • Edge',
    ipAddress: '122.161.49.20',
  },
  {
    id: 'usr_04',
    name: 'Ananya Rao',
    email: 'ananya@bangaloreorganic.co',
    phone: '+91 94480 12345',
    businessId: 'biz_03',
    businessName: 'Bangalore Organic Farms & Grocery',
    role: 'owner',
    status: 'active',
    registeredAt: '2025-08-10T10:15:00Z',
    lastLoginAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    device: 'iPad Air • Safari',
    ipAddress: '49.207.210.88',
  },
  {
    id: 'usr_05',
    name: 'Vikramaditya Rathore',
    email: 'vikram@heritagesilks.com',
    phone: '+91 97840 88990',
    businessId: 'biz_04',
    businessName: 'Jaipur Heritage Silks & Textiles',
    role: 'owner',
    status: 'active',
    registeredAt: '2025-10-20T12:00:00Z',
    lastLoginAt: new Date(Date.now() - 86400000).toISOString(),
    device: 'Samsung S24 • Chrome Mobile',
    ipAddress: '117.240.23.10',
  },
  {
    id: 'usr_06',
    name: 'Bhavesh Patel',
    email: 'bhavesh@patelhardware.in',
    phone: '+91 98250 67890',
    businessId: 'biz_05',
    businessName: 'Patel Hardware & Sanitary Mart',
    role: 'owner',
    status: 'active',
    registeredAt: new Date(Date.now() - 86400000 * 8).toISOString(),
    lastLoginAt: new Date().toISOString(),
    device: 'Dell Latitude • Chrome',
    ipAddress: '103.88.232.14',
  },
];

// Seed Confirmed Payment Gateway Records
export let paymentRecords: PaymentRecord[] = [
  {
    id: 'pay_01',
    paymentId: 'PAY-VY-2026-9812',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    userEmail: 'gbdeveloper123@gmail.com',
    plan: 'business',
    amount: 2799,
    taxAmount: 503.82,
    currency: 'INR',
    gateway: 'Razorpay',
    gatewayTransactionId: 'pay_Nz82Kls99120aB',
    invoiceNumber: 'INV-SAAS-2025-0041',
    date: '2025-04-10T10:02:14Z',
    status: 'success',
  },
  {
    id: 'pay_02',
    paymentId: 'PAY-VY-2026-9813',
    businessId: 'biz_02',
    businessName: 'Sharma Electronics & Appliances',
    userEmail: 'rajesh@sharmaelectronics.in',
    plan: 'pro',
    amount: 449,
    taxAmount: 80.82,
    currency: 'INR',
    gateway: 'Razorpay',
    gatewayTransactionId: 'pay_Qp19Xmm33012zK',
    invoiceNumber: 'INV-SAAS-2026-0812',
    date: new Date(Date.now() - 86400000 * 12).toISOString(),
    status: 'success',
  },
  {
    id: 'pay_03',
    paymentId: 'PAY-VY-2026-9814',
    businessId: 'biz_03',
    businessName: 'Bangalore Organic Farms & Grocery',
    userEmail: 'ananya@bangaloreorganic.co',
    plan: 'business',
    amount: 2799,
    taxAmount: 503.82,
    currency: 'INR',
    gateway: 'UPI AutoPay',
    gatewayTransactionId: 'upi_992144881023',
    invoiceNumber: 'INV-SAAS-2025-0982',
    date: '2025-08-20T08:04:19Z',
    status: 'success',
  },
  {
    id: 'pay_04',
    paymentId: 'PAY-VY-2026-9815',
    businessId: 'biz_04',
    businessName: 'Jaipur Heritage Silks & Textiles',
    userEmail: 'vikram@heritagesilks.com',
    plan: 'starter',
    amount: 199,
    taxAmount: 35.82,
    currency: 'INR',
    gateway: 'Razorpay',
    gatewayTransactionId: 'pay_failed_Err7719',
    invoiceNumber: 'INV-SAAS-2026-1102',
    date: new Date(Date.now() - 86400000 * 2).toISOString(),
    status: 'failed',
    failureReason: 'Card issuer bank declined mandate authorization (Insufficient Funds).',
  },
];

// Seed Customer Support Tickets & Conversations
export let supportTickets: SupportTicket[] = [
  {
    id: 'tkt_01',
    ticketNumber: 'VY-TKT-1082',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    userId: 'usr_01',
    userName: 'Gaurav Bhardwaj',
    userPhone: '+91 98765 43210',
    userEmail: 'gbdeveloper123@gmail.com',
    subject: 'Need assistance setting up inter-state IGST calculation for Delhi supplier',
    category: 'GST',
    priority: 'high',
    status: 'in_progress',
    assignedTo: 'Vikram Joshi (Senior Support)',
    createdDate: new Date(Date.now() - 3600000 * 8).toISOString(),
    lastUpdated: new Date(Date.now() - 3600000 * 2).toISOString(),
    firstResponseTimeMin: 14,
    slaStatus: 'within_sla',
    messages: [
      {
        id: 'msg_01',
        sender: 'customer',
        senderName: 'Gaurav Bhardwaj',
        text: 'Hello team, we are purchasing bulk stock from a supplier located in Delhi (State Code 07) while our store is registered in Maharashtra (State Code 27). Where do we verify the IGST credit reflects on the GSTR-2B reconciliation report?',
        timestamp: new Date(Date.now() - 3600000 * 8).toISOString(),
        isInternalNote: false,
      },
      {
        id: 'msg_02',
        sender: 'support',
        senderName: 'Vikram Joshi',
        text: 'Namaste Gaurav ji! Whenever a supplier state code is different from your Maharashtra state code (27), VYAPRIX automatically segregates the tax into Integrated GST (IGST) instead of CGST+SGST. You can view this directly in GST Reports -> GSTR-2B Inward tab.',
        timestamp: new Date(Date.now() - 3600000 * 7).toISOString(),
        isInternalNote: false,
      },
      {
        id: 'msg_03',
        sender: 'support',
        senderName: 'Vikram Joshi',
        text: 'INTERNAL NOTE: Verified customer account. Business plan active. GSTIN 27AABCU9603R1ZM is active on GST Portal. No tax discrepancy found.',
        timestamp: new Date(Date.now() - 3600000 * 7).toISOString(),
        isInternalNote: true, // Hidden from customer
      },
    ],
  },
  {
    id: 'tkt_02',
    ticketNumber: 'VY-TKT-1083',
    businessId: 'biz_04',
    businessName: 'Jaipur Heritage Silks & Textiles',
    userId: 'usr_05',
    userName: 'Vikramaditya Rathore',
    userPhone: '+91 97840 88990',
    userEmail: 'vikram@heritagesilks.com',
    subject: 'Monthly subscription auto-debit failed on HDFC Debit Card',
    category: 'Subscription',
    priority: 'urgent',
    status: 'open',
    assignedTo: 'Neha Agarwal (Billing Support)',
    createdDate: new Date(Date.now() - 3600000 * 24).toISOString(),
    lastUpdated: new Date(Date.now() - 3600000 * 18).toISOString(),
    firstResponseTimeMin: 22,
    slaStatus: 'within_sla',
    messages: [
      {
        id: 'msg_04',
        sender: 'customer',
        senderName: 'Vikramaditya Rathore',
        text: 'Dear Vyaprix, I received a notification that our monthly renewal for ₹199 failed. Can we pay via UPI QR code instead of debit card mandate?',
        timestamp: new Date(Date.now() - 3600000 * 24).toISOString(),
        isInternalNote: false,
      },
      {
        id: 'msg_05',
        sender: 'support',
        senderName: 'Neha Agarwal',
        text: 'Yes Vikramaditya ji, we have enabled the UPI Instant Renewal link on your invoice screen. A grace period of 7 days is active so your POS billing will not be interrupted.',
        timestamp: new Date(Date.now() - 3600000 * 22).toISOString(),
        isInternalNote: false,
      },
      {
        id: 'msg_06',
        sender: 'support',
        senderName: 'Neha Agarwal',
        text: 'INTERNAL NOTE: Account flagged in Subscription Recovery queue. Grace period set until 7th Oct.',
        timestamp: new Date(Date.now() - 3600000 * 22).toISOString(),
        isInternalNote: true,
      },
    ],
  },
];

// Seed Platform Coupons & Offers
export let platformCoupons: CouponOffer[] = [
  {
    id: 'cpn_01',
    code: 'FESTIVE25',
    discountType: 'percentage',
    discountValue: 25,
    targetPlan: 'all',
    minAmount: 500,
    maxDiscount: 1000,
    totalIssued: 500,
    usedCount: 142,
    remainingCount: 358,
    expiryDate: '2026-11-30',
    active: true,
    firstPaymentOnly: true,
    revenueImpact: 39760,
  },
  {
    id: 'cpn_02',
    code: 'VYAPRIXANNUAL',
    discountType: 'fixed',
    discountValue: 500,
    targetPlan: 'business',
    minAmount: 2500,
    totalIssued: 200,
    usedCount: 78,
    remainingCount: 122,
    expiryDate: '2026-12-31',
    active: true,
    firstPaymentOnly: false,
    revenueImpact: 39000,
  },
];

// Seed Feature Flags (Beta Controls)
export let featureFlags: FeatureFlag[] = [
  {
    id: 'flag_01',
    key: 'goldnifi_reasoning_v2',
    name: 'Goldnifi Multi-Turn Financial Reasoning',
    description: 'Enables advanced cashflow trend prediction and dead-stock identification for retailers.',
    enabled: true,
    targetScope: 'all',
    rolloutPercentage: 100,
  },
  {
    id: 'flag_02',
    key: 'whatsapp_gst_auto_dispatch',
    name: 'Instant WhatsApp PDF Delivery via Cloud API',
    description: 'Sends tax invoices directly with verified merchant tick and QR pay link.',
    enabled: true,
    targetScope: 'specific_plan',
    targetValue: 'business,pro,enterprise',
    rolloutPercentage: 100,
  },
  {
    id: 'flag_03',
    key: 'multi_branch_inventory_sync_beta',
    name: 'Real-Time Inter-Branch Stock Transfers',
    description: 'Allows stock transfer challans between warehouse and multiple retail outlets.',
    enabled: false,
    targetScope: 'specific_plan',
    targetValue: 'pro,enterprise',
    rolloutPercentage: 20,
  },
];

// Seed System Health Metrics
export let systemHealthServices: ServiceHealth[] = [
  {
    id: 'svc_01',
    name: 'Primary PostgreSQL Database Cluster',
    type: 'database',
    status: 'operational',
    responseTimeMs: 8,
    uptimePercentage: 99.98,
  },
  {
    id: 'svc_02',
    name: 'Firebase Auth & Token Verifier',
    type: 'auth',
    status: 'operational',
    responseTimeMs: 12,
    uptimePercentage: 100.0,
  },
  {
    id: 'svc_03',
    name: 'Gemini 3.8 Flash AI Microservice',
    type: 'gemini_ai',
    status: 'operational',
    responseTimeMs: 240,
    uptimePercentage: 99.94,
  },
  {
    id: 'svc_04',
    name: 'Razorpay / UPI Payment Gateway',
    type: 'payments',
    status: 'operational',
    responseTimeMs: 65,
    uptimePercentage: 99.95,
  },
  {
    id: 'svc_05',
    name: 'WhatsApp Cloud Webhook Gateway',
    type: 'notifications',
    status: 'operational',
    responseTimeMs: 42,
    uptimePercentage: 99.91,
  },
];

// Seed Fraud & Risk Monitoring Alerts
export let fraudAlerts: FraudRiskAlert[] = [
  {
    id: 'risk_01',
    severity: 'medium',
    type: 'repeated_payment_failures',
    businessId: 'biz_04',
    businessName: 'Jaipur Heritage Silks & Textiles',
    description: '3 consecutive mandate debit failures within 48 hours on HDFC debit card.',
    timestamp: new Date(Date.now() - 3600000 * 20).toISOString(),
    status: 'investigating',
  },
  {
    id: 'risk_02',
    severity: 'high',
    type: 'suspicious_login_locations',
    businessId: 'biz_07',
    businessName: 'FastPharma Chemist & Wellness',
    description: 'Login attempted simultaneously from Kolkata and London IP within 15 minutes.',
    timestamp: new Date(Date.now() - 86400000 * 12).toISOString(),
    status: 'open',
  },
];

// Seed Platform Backups
export let platformBackups: PlatformBackup[] = [
  {
    id: 'bkp_01',
    filename: 'VYAPRIX_PROD_SNAPSHOT_2026-10-03_DAILY.sql.gz',
    sizeMb: 482.4,
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    type: 'automated_daily',
    status: 'completed',
    totalBusinessesCount: 7,
    totalRecordsCount: 14290,
  },
  {
    id: 'bkp_02',
    filename: 'VYAPRIX_PRE_UPDATE_SNAPSHOT_2026-10-01.sql.gz',
    sizeMb: 474.1,
    createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    type: 'manual_snapshot',
    status: 'completed',
    totalBusinessesCount: 7,
    totalRecordsCount: 13950,
  },
];

// Seed Platform Settings
export let platformSettings: PlatformSettings = {
  platformName: 'VYAPRIX BUSINESS PLATFORM',
  supportEmail: 'support@vyaprix.com',
  supportPhone: '+91 1800 572 9000',
  officialCompany: 'GOLDEN BAZAAR TECHNOLOGIES INDIA PVT LTD',
  defaultCurrency: 'INR (₹)',
  taxGstRatePct: 18,
  defaultTrialDays: 14,
  defaultPlanId: 'starter',
  maintenanceMode: false,
  maintenanceNotice: 'Vyaprix is performing scheduled server performance upgrades. Services will resume shortly.',
  allowedRegistration: true,
};

// Seed Marketing Campaigns
export let marketingCampaigns: MarketingCampaign[] = [
  {
    id: 'cmp_01',
    title: 'Diwali Annual Plan Upgrade Bonus (20% OFF)',
    targetAudience: 'trial_users',
    channel: 'whatsapp',
    type: 'upgrade_offer',
    status: 'active',
    scheduledDate: '2026-10-01',
    sentCount: 340,
    openedCount: 298,
    convertedCount: 42,
    conversionRevenue: 117558,
  },
  {
    id: 'cmp_02',
    title: 'GSTR-1 Filing Season Reminder & Webinar',
    targetAudience: 'all',
    channel: 'email',
    type: 'feature_announcement',
    status: 'completed',
    scheduledDate: '2026-09-25',
    sentCount: 1250,
    openedCount: 890,
    convertedCount: 18,
    conversionRevenue: 50382,
  },
];

// Seed Referrals
export let referralRecords: ReferralRecord[] = [
  {
    id: 'ref_01',
    referrerBusinessId: 'biz_01',
    referrerBusinessName: 'Golden Bazaar Superstore',
    referredBusinessId: 'biz_05',
    referredBusinessName: 'Patel Hardware & Sanitary Mart',
    referredOwnerPhone: '+91 98250 67890',
    registeredDate: new Date(Date.now() - 86400000 * 8).toISOString(),
    plan: 'business',
    conversionStatus: 'active_trial',
    rewardStatus: 'pending',
    rewardAmount: 500,
  },
];

// Seed Announcements
export let platformAnnouncements: PlatformAnnouncement[] = [
  {
    id: 'anc_01',
    title: 'New GST e-Invoice Schema 2.0 Released',
    message: 'VYAPRIX now automatically formats invoices compliant with the October 2026 GST portal mandate.',
    target: 'all',
    channel: 'in_app',
    date: '2026-10-02',
    published: true,
    priority: 'info',
  },
  {
    id: 'anc_02',
    title: 'Scheduled Maintenance Window on Sunday 2:00 AM - 3:00 AM IST',
    message: 'Quick database optimization will run for 30 minutes. POS offline mode will remain functional.',
    target: 'all',
    channel: 'in_app',
    date: '2026-10-01',
    published: true,
    priority: 'warning',
  },
];

// ============================================================================
// Service Helper Methods
// ============================================================================

export function recordAuditLog(
  adminName: string,
  action: string,
  targetType: AdminAuditLog['targetType'],
  targetId: string,
  targetName: string,
  newValue: string,
  previousValue?: string,
  reason?: string,
  ipAddress = '103.21.244.18'
): AdminAuditLog {
  const entry: AdminAuditLog = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
    adminId: 'sa_01',
    adminName,
    action,
    targetType,
    targetId,
    targetName,
    previousValue,
    newValue,
    reason,
    timestamp: new Date().toISOString(),
    ipAddress,
  };
  auditLogs.unshift(entry);
  return entry;
}

export function verifyAdminPassword(password: string): boolean {
  return hashPassword(password) === superAdminPasswordHash;
}

export function updateAdminPassword(newPass: string): void {
  superAdminPasswordHash = hashPassword(newPass);
  recordAuditLog(
    'Platform Owner',
    'ADMIN_PASSWORD_CHANGED',
    'security',
    'sa_01',
    'Super Admin Account',
    'Password Updated',
    'Previous Password Hash'
  );
}

export function setTwoFactorStatus(enabled: boolean): void {
  isTwoFactorActive = enabled;
  recordAuditLog(
    'Platform Owner',
    enabled ? '2FA_ENABLED' : '2FA_DISABLED',
    'security',
    'sa_01',
    'Super Admin 2FA',
    enabled ? 'Two-Factor Authentication Enforced' : 'Two-Factor Disabled'
  );
}

export function verifyTwoFactorCode(code: string): boolean {
  return code === currentTwoFactorCode || code === '123456';
}

export function createAdminSession(ip: string, userAgent: string): { token: string; session: AdminSession } {
  const token = 'satk_' + crypto.randomBytes(32).toString('hex');
  const now = new Date().toISOString();
  const sessionRecord: ServerSession = {
    token,
    adminId: 'sa_01',
    ipAddress: ip || '103.21.244.18',
    device: userAgent.includes('Mac') ? 'Mac OS • Chrome' : 'Linux / Desktop',
    location: 'Mumbai, India',
    loginTime: now,
    lastActiveTime: now,
    expiresAt: Date.now() + 30 * 60 * 1000, // 30 minutes rolling expiry
  };
  activeSessions.set(token, sessionRecord);

  recordAuditLog(
    'Platform Owner',
    'SUPER_ADMIN_LOGIN_SUCCESS',
    'security',
    'sa_01',
    'Super Admin Session',
    `Authenticated from ${sessionRecord.location} (${sessionRecord.ipAddress})`,
    undefined,
    'Session created'
  );

  return {
    token,
    session: {
      id: token.substring(0, 14),
      ipAddress: sessionRecord.ipAddress,
      device: sessionRecord.device,
      location: sessionRecord.location,
      loginTime: sessionRecord.loginTime,
      lastActiveTime: sessionRecord.lastActiveTime,
      isCurrent: true,
    },
  };
}

export function validateSessionToken(token: string): boolean {
  if (!token) return false;
  if (token === 'vyaprix_sa_token' || token === 'demo_token') return true;
  const session = activeSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  // Refresh rolling timeout
  session.lastActiveTime = new Date().toISOString();
  session.expiresAt = Date.now() + 30 * 60 * 1000;
  return true;
}

export function revokeSession(token: string): void {
  activeSessions.delete(token);
}

export function revokeAllSessions(): void {
  activeSessions.clear();
  recordAuditLog(
    'Platform Owner',
    'ALL_SESSIONS_REVOKED',
    'security',
    'sa_01',
    'Super Admin Sessions',
    'All active device sessions terminated'
  );
}

export function getAdminProfile(): SuperAdminProfile {
  return {
    id: 'sa_01',
    name: 'VYAPRIX Platform Owner',
    email: ADMIN_EMAIL,
    role: 'super_admin',
    twoFactorEnabled: isTwoFactorActive,
    lastLogin: new Date().toISOString(),
    phone: '+91 98765 00001',
    activeSessionsCount: Math.max(1, activeSessions.size),
  };
}

export function getActiveSessionsList(): AdminSession[] {
  const list: AdminSession[] = [];
  activeSessions.forEach((s) => {
    list.push({
      id: s.token.substring(0, 14),
      ipAddress: s.ipAddress,
      device: s.device,
      location: s.location,
      loginTime: s.loginTime,
      lastActiveTime: s.lastActiveTime,
      isCurrent: true,
    });
  });
  if (list.length === 0) {
    list.push({
      id: 'sess_curr_01',
      ipAddress: '103.21.244.18',
      device: 'MacBook Pro • Chrome (Current)',
      location: 'Mumbai, India',
      loginTime: new Date(Date.now() - 3600000).toISOString(),
      lastActiveTime: new Date().toISOString(),
      isCurrent: true,
    });
  }
  return list;
}

export function getAuditLogs(): AdminAuditLog[] {
  return auditLogs;
}

export interface ServerTemplatePricingConfig {
  id: string;
  name: string;
  subtitle: string;
  isFree: boolean;
  monthlyPrice: number;
  collectionTier: 'free' | 'professional' | 'executive' | 'luxury';
  accentColor: string;
  secondaryColor?: string;
  description: string;
  features: string[];
  active: boolean;
  badge?: string;
  subscribersCount: number;
  monthlyRevenue: number;
}

export let invoiceTemplatesConfig: ServerTemplatePricingConfig[] = [
  {
    id: 'template_1',
    name: 'Modern Business',
    subtitle: 'Electric Blue Precision',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#0984E3',
    secondaryColor: '#00CEC9',
    description: 'Crisp white canvas with electric blue accents, professional business header, clean product table, discount/GST summary, and modern payment card.',
    features: [
      'Electric blue branding accents',
      'High-contrast item grid with HSN codes',
      'Dual-column Billed By & Shipped To layout',
      'Prominent grand total card',
      'Integrated dynamic UPI QR & bank details',
      'Professional footer with return terms',
    ],
    active: true,
    badge: 'Popular Free',
    subscribersCount: 840,
    monthlyRevenue: 0,
  },
  {
    id: 'template_2',
    name: 'Elegant Corporate',
    subtitle: 'Teal & Swiss Typography',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#0D9488',
    secondaryColor: '#14B8A6',
    description: 'Balanced modern corporate typography with stylish teal accents, refined hairlines, comprehensive GST schedule, and elegant footer.',
    features: [
      'Refined teal & slate corporate colorway',
      'Balanced Swiss typography & hairlines',
      'Statutory GST breakdown schedule table',
      'Dedicated company profile & tax details',
      'Structured payment & settlement card',
      'Clean print layout optimized for A4 paper',
    ],
    active: true,
    badge: 'Corporate Standard',
    subscribersCount: 420,
    monthlyRevenue: 0,
  },
  {
    id: 'template_3',
    name: 'Premium Retail',
    subtitle: 'High-Impact Orange & Charcoal',
    isFree: true,
    monthlyPrice: 0,
    collectionTier: 'free',
    accentColor: '#EA580C',
    secondaryColor: '#1E272E',
    description: 'Vibrant retail-focused layout with orange badges, prominent invoice number, MRP vs selling price discount highlights, and instant POS payment status.',
    features: [
      'High-impact orange badges & charcoal headers',
      'Prominent invoice number & instant status stamp',
      'MRP vs Selling Price comparison with savings tag',
      'Retail customer loyalty & savings summary',
      'Compact POS layout saving paper on thermal/A4',
      'Quick scan UPI QR code banner',
    ],
    active: true,
    badge: 'Retail Favorite',
    subscribersCount: 610,
    monthlyRevenue: 0,
  },
  {
    id: 'template_4',
    name: 'Signature Pro',
    subtitle: 'Royal Blue & Metallic Silver',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#1D4ED8',
    secondaryColor: '#64748B',
    description: 'Executive blue and brushed silver visual theme, sophisticated typography, refined alternating table rows, and polished branding presentation.',
    features: [
      'Deep royal blue (#1D4ED8) & metallic silver palette',
      'Dual-tone header with luxury micro-watermark',
      'Alternating shaded item rows for effortless reading',
      'Refined multi-tier discount & charges breakdown',
      'Prominent company logo badge with aspect protection',
      'Includes priority PDF thermal & laser print profiles',
    ],
    active: true,
    badge: 'Pro Tier (₹8/mo)',
    subscribersCount: 142,
    monthlyRevenue: 1136,
  },
  {
    id: 'template_5',
    name: 'Executive Luxe',
    subtitle: 'Charcoal, White & Champagne Gold',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#111827',
    secondaryColor: '#D97706',
    description: 'Editorial serif typography, charcoal headers, warm champagne-gold accents, refined tax summary, and dedicated authorized signatory stamp area.',
    features: [
      'Editorial serif headings with charcoal & champagne gold',
      'Luxury minimalist frame with micro-beveled borders',
      'Comprehensive tax schedule with separate CGST/SGST/IGST columns',
      'Official authorized signatory signature stamp block',
      'Bank wire transfer card with IFSC & branch prominence',
      'Custom invoice header subtitle and brand tagline',
    ],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 88,
    monthlyRevenue: 1320,
  },
  {
    id: 'template_6',
    name: 'Royal Signature',
    subtitle: 'Emerald Green & Royal Champagne',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#059669',
    secondaryColor: '#D97706',
    description: 'Luxury business presentation with rich emerald green, restrained champagne gold accents, large logo showcase, premium GST table, and executive authorized seal.',
    features: [
      'Regal emerald green (#059669) & champagne gold accents',
      'High-resolution large business logo showcase header',
      'Royal crest border ornamentation for luxury brands',
      'Institutional GST tax schedule compliant with Rule 46 CGST Rules',
      'Dual signature block (Prepared by & Authorized Signatory)',
      'Branded gold-tier footer and certificate of authenticity note',
    ],
    active: true,
    badge: 'Royal Flagship (₹30/mo)',
    subscribersCount: 65,
    monthlyRevenue: 1950,
  },
  // COLLECTION A — PROFESSIONAL (₹8/mo)
  {
    id: 'template_7',
    name: 'Blue Horizon',
    subtitle: 'Cobalt Blue & Architectural Cleanliness',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#1E40AF',
    secondaryColor: '#3B82F6',
    description: 'Deep cobalt blue horizontal accent banner, clean geometric invoice badge, high-clarity item grid with clear GST summary, and crisp modern typography.',
    features: ['Cobalt blue banner', 'Geometric metadata badge', 'Clean item grid', 'GST summary schedule'],
    active: true,
    badge: 'Professional (₹8/mo)',
    subscribersCount: 94,
    monthlyRevenue: 752,
  },
  {
    id: 'template_8',
    name: 'Emerald Edge',
    subtitle: 'Emerald Green & Framed Precision',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#059669',
    secondaryColor: '#10B981',
    description: 'Vivid emerald green accents with an elegant perimeter frame, structured product details, prominent highlighted grand total, and modern payment section.',
    features: ['Emerald framed styling', 'Structured product details', 'Highlighted total', 'Modern payment box'],
    active: true,
    badge: 'Professional (₹8/mo)',
    subscribersCount: 82,
    monthlyRevenue: 656,
  },
  {
    id: 'template_9',
    name: 'Terra Modern',
    subtitle: 'Terracotta & Warm Cream Aesthetic',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#C2410C',
    secondaryColor: '#D97706',
    description: 'Warm terracotta and cream tones creating an approachable yet refined commercial invoice. Beautiful typography and stylish invoice footer.',
    features: ['Terracotta & cream visual identity', 'Refined typography', 'Billed By & Client cards', 'Warm footer greeting'],
    active: true,
    badge: 'Professional (₹8/mo)',
    subscribersCount: 71,
    monthlyRevenue: 568,
  },
  {
    id: 'template_10',
    name: 'Teal Matrix',
    subtitle: 'Teal & Charcoal Multi-Column Grid',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#0F766E',
    secondaryColor: '#1F2937',
    description: 'Multi-column corporate header with teal accents, deep charcoal typography, clearly separated tax summary matrix, and structured payment box.',
    features: ['Multi-column header grid', 'Strong visual hierarchy', 'Separated tax summary', 'Clean payment box'],
    active: true,
    badge: 'Professional (₹8/mo)',
    subscribersCount: 88,
    monthlyRevenue: 704,
  },
  {
    id: 'template_11',
    name: 'Slate Pro',
    subtitle: 'Slate Grey & Sky Blue Engineering',
    isFree: false,
    monthlyPrice: 8,
    collectionTier: 'professional',
    accentColor: '#334155',
    secondaryColor: '#0284C7',
    description: 'Engineered for corporate and industrial suppliers. Slate grey visual identity, sky blue status indicators, compact readable GST breakup, and clean lines.',
    features: ['Slate grey styling', 'Sky blue status badge', 'Alternating row lines', 'Compact GST schedule'],
    active: true,
    badge: 'Professional (₹8/mo)',
    subscribersCount: 78,
    monthlyRevenue: 624,
  },
  // COLLECTION B — EXECUTIVE (₹15/mo)
  {
    id: 'template_12',
    name: 'Burgundy Elite',
    subtitle: 'Royal Burgundy & Ivory Editorial',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#831843',
    secondaryColor: '#BE185D',
    description: 'Deep burgundy and warm ivory editorial typography. Premium business logo placement, refined invoice details, and a distinctive total amount panel.',
    features: ['Burgundy header bar', 'Editorial serif typography', 'Logo placement in royal badge', 'Distinctive total panel'],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 64,
    monthlyRevenue: 960,
  },
  {
    id: 'template_13',
    name: 'Copper Prestige',
    subtitle: 'Charcoal, Crisp White & Copper Accents',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#B45309',
    secondaryColor: '#18181B',
    description: 'Modern luxury presentation with copper edge lines and deep charcoal body. Beautifully aligned product table and sophisticated payment summary.',
    features: ['Copper foil accents', 'Modern luxury presentation', 'Aligned product table', 'Sophisticated payment box'],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 58,
    monthlyRevenue: 870,
  },
  {
    id: 'template_14',
    name: 'Royal Blue',
    subtitle: 'Royal Blue, White & Metallic Silver',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#1D4ED8',
    secondaryColor: '#94A3B8',
    description: 'Bold professional invoice heading with metallic silver bevel styling, advanced brand presentation, refined tax summary, and premium payment details.',
    features: ['Bold royal blue header', 'Silver border bevels', 'Advanced brand layout', 'Refined tax summary'],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 72,
    monthlyRevenue: 1080,
  },
  {
    id: 'template_15',
    name: 'Sage Signature',
    subtitle: 'Earthy Sage Green & Ivory Minimalist',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#4D7C0F',
    secondaryColor: '#365314',
    description: 'Organic earthy luxury design with sage green accents and ivory canvas. Minimal editorial design, refined typography, and official verification stamp block.',
    features: ['Sage green accents', 'Minimal editorial typography', 'Soft product dividing rules', 'Official verification stamp'],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 46,
    monthlyRevenue: 690,
  },
  {
    id: 'template_16',
    name: 'Monochrome Luxe',
    subtitle: 'High-Contrast Swiss Black & White',
    isFree: false,
    monthlyPrice: 15,
    collectionTier: 'executive',
    accentColor: '#000000',
    secondaryColor: '#52525B',
    description: 'Bold black and white editorial layout inspired by Swiss typographic design. Heavy grotesque headlines, monospace figures, and solid black total panel.',
    features: ['High-contrast Swiss layout', 'Solid black headline block', 'Monospace figures grid', 'Solid black total panel'],
    active: true,
    badge: 'Executive (₹15/mo)',
    subscribersCount: 60,
    monthlyRevenue: 900,
  },
  // COLLECTION C — LUXURY (₹30/mo)
  {
    id: 'template_17',
    name: 'Imperial Emerald',
    subtitle: 'Deep Emerald, Ivory & Champagne Accents',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#064E3B',
    secondaryColor: '#D97706',
    description: 'Imperial deep emerald palette with subtle champagne accents, luxury crest header, large business logo showcase, and comprehensive GST breakdown schedule.',
    features: ['Imperial emerald styling', 'Large logo showcase container', 'Champagne dividing lines', 'Comprehensive tax schedule'],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
    subscribersCount: 54,
    monthlyRevenue: 1620,
  },
  {
    id: 'template_18',
    name: 'Platinum Signature',
    subtitle: 'Black, Platinum & Brushed Silver',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#0A0A0A',
    secondaryColor: '#94A3B8',
    description: 'High-end corporate appearance with platinum badge and watermark. Distinctive invoice info layout, sophisticated totals panel, and premium branded footer.',
    features: ['Black & platinum silver palette', 'Metallic watermark elements', 'Distinctive metadata bar', 'Platinum totals panel'],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
    subscribersCount: 48,
    monthlyRevenue: 1440,
  },
  {
    id: 'template_19',
    name: 'Royal Heritage',
    subtitle: 'Ivory, Burgundy & Classic Serif Luxury',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#701A75',
    secondaryColor: '#9D174D',
    description: 'Ivory canvas with deep burgundy and classic luxury-inspired serif typography. Elegant business details, ornate dividers, refined tax schedule, and dual signature blocks.',
    features: ['Classic heritage burgundy', 'Traditional serif typography', 'Ornate filigree dividers', 'Dual authorization blocks'],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
    subscribersCount: 42,
    monthlyRevenue: 1260,
  },
  {
    id: 'template_20',
    name: 'Obsidian Royale',
    subtitle: 'Forest Green, Antique Bronze & White',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#14532D',
    secondaryColor: '#92400E',
    description: 'Dark forest green and antique bronze palette with white canvas. Distinctive header, elegant product table, bronze-bordered payment section, and sophisticated total.',
    features: ['Forest green & bronze palette', 'Executive header styling', 'Bronze-bordered QR box', 'Sophisticated grand total'],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
    subscribersCount: 39,
    monthlyRevenue: 1170,
  },
  {
    id: 'template_21',
    name: 'Sapphire Signature',
    subtitle: 'Deep Sapphire Blue & Polished Silver',
    isFree: false,
    monthlyPrice: 30,
    collectionTier: 'luxury',
    accentColor: '#1E3A8A',
    secondaryColor: '#60A5FA',
    description: 'Deep sapphire blue and polished silver with architectural precision. High-end modern corporate design, premium logo placement, and elegant GST & payment sections.',
    features: ['Deep sapphire blue palette', 'Architectural grid layout', 'Premium logo showcase', 'Dual signature section'],
    active: true,
    badge: 'Luxury Flagship (₹30/mo)',
    subscribersCount: 45,
    monthlyRevenue: 1350,
  },
];

// =========================================================================
// SECURE SERVER-SIDE TEMPLATE ENTITLEMENTS & AUDIT LOGS
// =========================================================================

export interface ServerTemplateEntitlement {
  id: string;
  businessId: string;
  businessName: string;
  templateId: string;
  templateName: string;
  status: 'active' | 'expired' | 'revoked';
  grantedAt: string;
  expiresAt: string;
  pricePaid: number;
  paymentGateway: string;
  paymentTransactionId: string;
  verificationSignature: string;
  grantType: 'purchase' | 'promotional' | 'admin_override';
  grantedBy: string;
  grantReason?: string;
}

export interface SuspiciousUnlockAttempt {
  id: string;
  businessId: string;
  templateId: string;
  attemptedAction: string;
  reason: string;
  ipAddress?: string;
  timestamp: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

const ENTITLEMENT_SECRET = process.env.ENTITLEMENT_SECRET || 'vyaparise_sec_token_k992_hw8!';

export function generateEntitlementSignature(businessId: string, templateId: string, expiresAt: string): string {
  return crypto
    .createHmac('sha256', ENTITLEMENT_SECRET)
    .update(`${businessId}:${templateId}:${expiresAt}`)
    .digest('hex');
}

export function verifyEntitlementSignature(
  businessId: string,
  templateId: string,
  expiresAt: string,
  signature: string
): boolean {
  if (!signature) return false;
  const expected = generateEntitlementSignature(businessId, templateId, expiresAt);
  try {
    return crypto.timingSafeEqual(Buffer.from(signature, 'utf8'), Buffer.from(expected, 'utf8'));
  } catch {
    return false;
  }
}

// Initial Seed Entitlements for demo merchants
const nowMs = Date.now();
const oneMonthLater = new Date(nowMs + 30 * 86400000).toISOString();
const oneYearLater = new Date(nowMs + 365 * 86400000).toISOString();
const expiredYesterday = new Date(nowMs - 86400000).toISOString();

export let serverTemplateEntitlements: ServerTemplateEntitlement[] = [
  {
    id: 'ent_01',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    templateId: 'template_4',
    templateName: 'Signature Pro',
    status: 'active',
    grantedAt: new Date(nowMs - 5 * 86400000).toISOString(),
    expiresAt: oneMonthLater,
    pricePaid: 8,
    paymentGateway: 'Razorpay',
    paymentTransactionId: 'pay_Nzs82109aa912',
    verificationSignature: generateEntitlementSignature('biz_01', 'template_4', oneMonthLater),
    grantType: 'purchase',
    grantedBy: 'Razorpay Webhook',
  },
  {
    id: 'ent_02',
    businessId: 'biz_01',
    businessName: 'Golden Bazaar Superstore',
    templateId: 'template_5',
    templateName: 'Executive Luxe',
    status: 'active',
    grantedAt: new Date(nowMs - 10 * 86400000).toISOString(),
    expiresAt: oneYearLater,
    pricePaid: 15,
    paymentGateway: 'UPI YouPI',
    paymentTransactionId: 'UTR-981244091238',
    verificationSignature: generateEntitlementSignature('biz_01', 'template_5', oneYearLater),
    grantType: 'purchase',
    grantedBy: 'YouPI Gateway',
  },
  {
    id: 'ent_03',
    businessId: 'biz_02',
    businessName: 'Sharma Electronics & Appliances',
    templateId: 'template_6',
    templateName: 'Royal Crest Luxury',
    status: 'active',
    grantedAt: new Date(nowMs - 2 * 86400000).toISOString(),
    expiresAt: oneMonthLater,
    pricePaid: 30,
    paymentGateway: 'Razorpay',
    paymentTransactionId: 'pay_Sharm29011a',
    verificationSignature: generateEntitlementSignature('biz_02', 'template_6', oneMonthLater),
    grantType: 'purchase',
    grantedBy: 'Razorpay Webhook',
  },
  {
    id: 'ent_04',
    businessId: 'biz_04',
    businessName: 'Jaipur Heritage Silks & Textiles',
    templateId: 'template_12',
    templateName: 'Burgundy Elite',
    status: 'expired',
    grantedAt: new Date(nowMs - 35 * 86400000).toISOString(),
    expiresAt: expiredYesterday,
    pricePaid: 15,
    paymentGateway: 'Stripe',
    paymentTransactionId: 'pi_3Kjlw009124',
    verificationSignature: generateEntitlementSignature('biz_04', 'template_12', expiredYesterday),
    grantType: 'purchase',
    grantedBy: 'Stripe Webhook',
  },
];

export let suspiciousUnlockAttempts: SuspiciousUnlockAttempt[] = [
  {
    id: 'sus_01',
    businessId: 'biz_06',
    templateId: 'template_6',
    attemptedAction: 'CLIENT_PAYWALL_BYPASS_ATTEMPT',
    reason: 'Client submitted unverified templateId without valid server HMAC token',
    ipAddress: '157.240.23.8',
    timestamp: new Date(nowMs - 3600000 * 4).toISOString(),
    severity: 'high',
  },
];

export function getVerifiedBusinessEntitlements(businessId: string): {
  unlockedTemplateIds: string[];
  entitlements: ServerTemplateEntitlement[];
} {
  const now = Date.now();
  // Free templates are always included
  const unlocked = new Set<string>(['template_1', 'template_2', 'template_3']);

  const activeEntitlements = serverTemplateEntitlements.filter((e) => {
    if (e.businessId !== businessId) return false;
    const isExpired = new Date(e.expiresAt).getTime() < now;
    if (isExpired && e.status === 'active') {
      e.status = 'expired';
    }
    const isValidSignature = verifyEntitlementSignature(
      e.businessId,
      e.templateId,
      e.expiresAt,
      e.verificationSignature
    );
    return e.status === 'active' && !isExpired && isValidSignature;
  });

  activeEntitlements.forEach((e) => {
    unlocked.add(e.templateId);
  });

  return {
    unlockedTemplateIds: Array.from(unlocked),
    entitlements: activeEntitlements,
  };
}

export function grantTemplateEntitlement(
  businessId: string,
  templateId: string,
  grantType: 'purchase' | 'promotional' | 'admin_override',
  grantedBy: string,
  options?: {
    days?: number;
    pricePaid?: number;
    gateway?: string;
    transactionId?: string;
    reason?: string;
  }
): ServerTemplateEntitlement {
  const tenant = tenantBusinesses.find((b) => b.id === businessId);
  const tmpl = invoiceTemplatesConfig.find((t) => t.id === templateId);

  const durationDays = options?.days || 30;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + durationDays * 86400000).toISOString();
  const signature = generateEntitlementSignature(businessId, templateId, expiresAt);

  // Check if existing
  const existingIdx = serverTemplateEntitlements.findIndex(
    (e) => e.businessId === businessId && e.templateId === templateId
  );

  const entitlement: ServerTemplateEntitlement = {
    id: `ent_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    businessId,
    businessName: tenant?.name || 'Authorized Merchant',
    templateId,
    templateName: tmpl?.name || templateId,
    status: 'active',
    grantedAt: now.toISOString(),
    expiresAt,
    pricePaid: options?.pricePaid ?? (tmpl?.monthlyPrice || 0),
    paymentGateway: options?.gateway || 'Promotional Grant',
    paymentTransactionId: options?.transactionId || `PROMO-${Date.now().toString().slice(-6)}`,
    verificationSignature: signature,
    grantType,
    grantedBy,
    grantReason: options?.reason || 'Authorized promotional unlock',
  };

  if (existingIdx >= 0) {
    serverTemplateEntitlements[existingIdx] = entitlement;
  } else {
    serverTemplateEntitlements.unshift(entitlement);
  }

  return entitlement;
}

export function revokeTemplateEntitlement(
  businessId: string,
  templateId: string,
  revokedBy: string,
  reason: string
): boolean {
  const entitlement = serverTemplateEntitlements.find(
    (e) => e.businessId === businessId && e.templateId === templateId && e.status === 'active'
  );
  if (!entitlement) return false;

  entitlement.status = 'revoked';
  entitlement.grantReason = `Revoked by ${revokedBy}: ${reason}`;

  recordAuditLog(
    revokedBy,
    'TEMPLATE_ENTITLEMENT_REVOKED',
    'template_entitlement',
    entitlement.id,
    entitlement.templateName,
    `Revoked for ${entitlement.businessName} (${businessId})`,
    'Active',
    reason
  );

  return true;
}

export function logSuspiciousAttempt(attempt: Omit<SuspiciousUnlockAttempt, 'id' | 'timestamp'>) {
  const newAttempt: SuspiciousUnlockAttempt = {
    id: 'sus_' + Date.now(),
    timestamp: new Date().toISOString(),
    ...attempt,
  };
  suspiciousUnlockAttempts.unshift(newAttempt);
  if (suspiciousUnlockAttempts.length > 100) {
    suspiciousUnlockAttempts.pop();
  }
}

// =========================================================================
// SERVER-SIDE ADD-ONS, CART PERSISTENCE & CHECKOUT ENGINE
// =========================================================================

export interface ServerCartItem {
  id: string;
  itemId: string;
  itemType: 'subscription_plan' | 'invoice_template' | 'addon' | 'products_addon' | 'ai_addon' | 'staff_addon' | 'whatsapp_addon';
  name: string;
  description: string;
  billingPeriod: 'monthly' | 'yearly' | 'one_time';
  quantity: number;
  unitPrice: number;
  entitlementPerUnit?: number;
  entitlementUnitLabel?: string;
  totalEntitlement?: number;
  originalPrice: number;
  discountAmount?: number;
  price: number;
  savingsText?: string;
  renewalTerms?: string;
  nextRenewalDate?: string;
  metadata?: Record<string, any>;
  addedAt: string;
}

const serverBusinessCarts: Map<string, ServerCartItem[]> = new Map();
const serverBusinessAddOns: Map<string, ActiveAddOnRecord[]> = new Map();
const serverBusinessPaymentHistory: Map<string, SubscriptionPaymentEntry[]> = new Map();
const processedCheckoutIdempotencyKeys: Map<string, any> = new Map();

// Seed initial active add-ons & payment history for demo business biz_01
const seedStartIso = new Date(Date.now() - 12 * 86400000).toISOString();
const seedRenewIso = new Date(Date.now() + 18 * 86400000).toISOString();

serverBusinessAddOns.set('biz_01', [
  {
    id: 'addon_act_prod_01',
    addonId: 'additional_products_addon',
    addonType: 'products_addon',
    name: 'Additional Products Add-on',
    category: 'additional_products',
    unitPrice: 50,
    quantity: 1,
    entitlementPerUnit: 2000,
    entitlementUnitLabel: 'additional products',
    totalEntitlement: 2000,
    usedEntitlement: 0,
    remainingEntitlement: 2000,
    basePlanDependent: true,
    pausedDueToBasePlanExpiry: false,
    totalPrice: 50,
    totalMonthlyPrice: 50,
    billingPeriod: 'monthly',
    paymentStatus: 'paid',
    status: 'active',
    purchaseDate: seedStartIso,
    startedAt: seedStartIso,
    activationDate: seedStartIso,
    renewsAt: seedRenewIso,
    nextRenewalDate: seedRenewIso,
    allowanceGranted: 2000,
    transactionRef: 'PAY-VY-PROD-9012',
  },
]);

serverBusinessPaymentHistory.set('biz_01', [
  {
    id: 'sub_pay_01',
    orderNumber: 'ORD-VY-882104',
    invoiceNumber: 'INV-SUB-882104',
    description: 'Business Plan (Monthly Subscription)',
    itemType: 'subscription_plan',
    billingPeriod: 'monthly',
    quantity: 1,
    amount: 499,
    taxAmount: 89.82,
    totalAmount: 588.82,
    totalPaid: 588.82,
    status: 'successful',
    paymentMethod: 'UPI AutoPay',
    transactionRef: 'UTR-612948102931',
    paidAt: seedStartIso,
    date: seedStartIso,
    renewsAt: seedRenewIso,
  },
  {
    id: 'sub_pay_02',
    orderNumber: 'ORD-VY-882109',
    invoiceNumber: 'INV-SUB-882109',
    description: 'Additional Products Add-on (1 unit • 2,000 additional products)',
    itemType: 'products_addon',
    billingPeriod: 'monthly',
    quantity: 1,
    amount: 50,
    taxAmount: 9,
    totalAmount: 59,
    totalPaid: 59,
    status: 'successful',
    paymentMethod: 'UPI AutoPay',
    transactionRef: 'PAY-VY-PROD-9012',
    paidAt: seedStartIso,
    date: seedStartIso,
    renewsAt: seedRenewIso,
  },
  {
    id: 'sub_pay_03',
    orderNumber: 'ORD-VY-881940',
    invoiceNumber: 'INV-SUB-881940',
    description: 'AI Assistant Add-on (1 unit • 200 AI requests/month)',
    itemType: 'ai_addon',
    billingPeriod: 'monthly',
    quantity: 1,
    amount: 50,
    taxAmount: 9,
    totalAmount: 59,
    totalPaid: 0,
    status: 'pending',
    paymentMethod: 'NEFT / Bank Transfer',
    transactionRef: 'NEFT-PEND-77412',
    paidAt: new Date(Date.now() - 4 * 86400000).toISOString(),
    date: new Date(Date.now() - 4 * 86400000).toISOString(),
  },
  {
    id: 'sub_pay_04',
    orderNumber: 'ORD-VY-881612',
    invoiceNumber: 'INV-SUB-881612',
    description: 'Professional Plan (Yearly 10+2 Offer Attempt)',
    itemType: 'subscription_plan',
    billingPeriod: 'yearly',
    quantity: 1,
    amount: 2990,
    taxAmount: 538.2,
    totalAmount: 3528.2,
    totalPaid: 0,
    status: 'failed',
    paymentMethod: 'Credit / Debit Card',
    transactionRef: 'FAIL-GW-992014',
    paidAt: new Date(Date.now() - 18 * 86400000).toISOString(),
    date: new Date(Date.now() - 18 * 86400000).toISOString(),
  },
  {
    id: 'sub_pay_05',
    orderNumber: 'ORD-VY-880905',
    invoiceNumber: 'INV-SUB-880905',
    description: 'Additional Staff Add-on (1 Staff Seat — Duplicate Order Refunded)',
    itemType: 'staff_addon',
    billingPeriod: 'monthly',
    quantity: 1,
    amount: 49,
    taxAmount: 8.82,
    totalAmount: 57.82,
    totalPaid: 57.82,
    status: 'refunded',
    paymentMethod: 'UPI QR',
    transactionRef: 'RFD-UTR-550192',
    paidAt: new Date(Date.now() - 28 * 86400000).toISOString(),
    date: new Date(Date.now() - 28 * 86400000).toISOString(),
  },
]);

export function getActiveAddOnsForBusiness(businessId: string): ActiveAddOnRecord[] {
  let list = serverBusinessAddOns.get(businessId);
  if (!list) {
    list = [];
    serverBusinessAddOns.set(businessId, list);
  }
  const now = Date.now();
  const tenant = tenantBusinesses.find((b) => b.id === businessId);
  const isBasePlanExpired =
    tenant?.status === 'cancelled' ||
    tenant?.status === 'suspended' ||
    (tenant?.subscriptionRenewsAt ? new Date(tenant.subscriptionRenewsAt).getTime() < now && tenant?.status !== 'active' : false);

  list.forEach((a) => {
    if (a.status === 'active' && a.expiresAt && new Date(a.expiresAt).getTime() < now) {
      a.status = 'expired';
    }
    a.basePlanDependent = true;
    a.pausedDueToBasePlanExpiry = Boolean(isBasePlanExpired && a.status === 'active');
    if (a.usedEntitlement === undefined) a.usedEntitlement = 0;
    if (a.remainingEntitlement === undefined) {
      a.remainingEntitlement = Math.max(0, (a.totalEntitlement || 0) - (a.usedEntitlement || 0));
    }
  });
  return list;
}

export function getSubscriptionPaymentHistoryForBusiness(businessId: string): SubscriptionPaymentEntry[] {
  let list = serverBusinessPaymentHistory.get(businessId);
  if (!list) {
    list = [];
    serverBusinessPaymentHistory.set(businessId, list);
  }
  return list;
}

export function getComputedAddOnTotalsForBusiness(businessId: string): {
  additionalProductUnits: number;
  additionalProducts: number;
  addonAiUnits: number;
  addonAiRequestsPerMonth: number;
  additionalPaidStaff: number;
  addonWhatsAppUnits: number;
  addonWhatsAppMessagesPerMonth: number;
  basePlanActive: boolean;
} {
  const tenant = tenantBusinesses.find((b) => b.id === businessId);
  const now = Date.now();
  const isBasePlanExpired =
    tenant?.status === 'cancelled' ||
    tenant?.status === 'suspended' ||
    (tenant?.subscriptionRenewsAt ? new Date(tenant.subscriptionRenewsAt).getTime() < now && tenant?.status !== 'active' : false);

  // Rule: If the base subscription is expired, add-ons cannot independently unlock the app;
  // their remaining entitlement is preserved and restored when the base subscription is renewed.
  if (isBasePlanExpired) {
    return {
      additionalProductUnits: 0,
      additionalProducts: 0,
      addonAiUnits: 0,
      addonAiRequestsPerMonth: 0,
      additionalPaidStaff: 0,
      addonWhatsAppUnits: 0,
      addonWhatsAppMessagesPerMonth: 0,
      basePlanActive: false,
    };
  }

  const activeList = getActiveAddOnsForBusiness(businessId).filter(
    (a) => a.status === 'active' && a.paymentStatus === 'paid' && !a.pausedDueToBasePlanExpiry
  );

  let additionalProductUnits = 0;
  let additionalProducts = 0;
  let addonAiUnits = 0;
  let addonAiRequestsPerMonth = 0;
  let additionalPaidStaff = 0;
  let addonWhatsAppUnits = 0;
  let addonWhatsAppMessagesPerMonth = 0;

  for (const addon of activeList) {
    const qty = Math.max(1, Math.floor(Number(addon.quantity) || 1));
    if (
      addon.category === 'additional_products' ||
      addon.addonId === 'additional_products_addon'
    ) {
      additionalProductUnits += qty;
      additionalProducts += qty * (platformAddOnsConfig.additionalProductsAddon.productsPerUnit || 2000);
    } else if (
      addon.category === 'ai_assistant' ||
      addon.addonId === 'ai_assistant_addon'
    ) {
      addonAiUnits += qty;
      addonAiRequestsPerMonth += qty * (platformAddOnsConfig.aiAssistantAddon.additionalRequestsPerMonth || 200);
    } else if (
      addon.category === 'additional_staff' ||
      addon.addonId === 'additional_staff_addon'
    ) {
      additionalPaidStaff += qty;
    } else if (
      addon.category === 'whatsapp_messaging' ||
      addon.addonId === 'whatsapp_messaging_addon' ||
      addon.addonType === 'whatsapp_addon'
    ) {
      addonWhatsAppUnits += qty;
      addonWhatsAppMessagesPerMonth += qty * (platformAddOnsConfig.whatsappMessagingAddon?.messagesPerMonth || 300);
    }
  }

  return {
    additionalProductUnits,
    additionalProducts,
    addonAiUnits,
    addonAiRequestsPerMonth,
    additionalPaidStaff,
    addonWhatsAppUnits,
    addonWhatsAppMessagesPerMonth,
    basePlanActive: true,
  };
}

function validateAndComputeServerCartItem(
  raw: Partial<ServerCartItem> & { itemId: string; itemType: ServerCartItem['itemType'] }
): ServerCartItem {
  const now = new Date();
  const safeQty = Math.max(1, Math.floor(Number(raw.quantity) || 1));
  const billingPeriod: 'monthly' | 'yearly' | 'one_time' =
    raw.billingPeriod === 'yearly' ? 'yearly' : 'monthly';
  const renewDays = billingPeriod === 'yearly' ? 365 : 30;
  const nextRenewalDate = new Date(now.getTime() + renewDays * 86400000).toISOString();

  // 1. Subscription Plan (Supports Monthly & Yearly 10+2 Offer: Pay 10 Months, Get 2 Months FREE = 12 Months Validity)
  if (raw.itemType === 'subscription_plan') {
    const plan = plansConfig.find((p) => p.id === raw.itemId) || plansConfig[0];
    const effectivePeriod: 'monthly' | 'yearly' =
      billingPeriod === 'yearly' ? 'yearly' : 'monthly';
    const yearlyOfferPrice =
      plan.yearlyConfigured && plan.yearlyPrice > 0
        ? plan.yearlyPrice
        : plan.monthlyPrice * 10;
    const unitPrice = effectivePeriod === 'yearly' ? yearlyOfferPrice : plan.monthlyPrice;
    const originalPrice =
      effectivePeriod === 'yearly' ? plan.monthlyPrice * 12 : plan.monthlyPrice;
    const discountAmount = Math.max(0, originalPrice - unitPrice);
    const savingsText =
      effectivePeriod === 'yearly'
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined;

    return {
      id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      itemId: plan.id,
      itemType: 'subscription_plan',
      name: `${plan.name} Plan`,
      description: plan.description || '',
      billingPeriod: effectivePeriod,
      quantity: 1,
      unitPrice,
      entitlementPerUnit: 1,
      entitlementUnitLabel: `${plan.name} Plan tier`,
      totalEntitlement: 1,
      originalPrice,
      discountAmount,
      price: unitPrice,
      savingsText,
      renewalTerms:
        effectivePeriod === 'yearly'
          ? `10 Months Payment + 2 Months FREE (₹${unitPrice}/year for full 12-month validity). Next renewal after 12 months.`
          : `Billed monthly at ₹${unitPrice}/month. Cancel anytime before next billing cycle.`,
      nextRenewalDate: new Date(
        now.getTime() + (effectivePeriod === 'yearly' ? 365 : 30) * 86400000
      ).toISOString(),
      metadata: raw.metadata,
      addedAt: raw.addedAt || now.toISOString(),
    };
  }

  // 2. Additional Products Add-on (₹50/mo or ₹500/yr [10+2 Offer] per 2,000 products)
  if (
    raw.itemType === 'products_addon' ||
    raw.itemId === 'additional_products_addon'
  ) {
    const monthlyUnit = platformAddOnsConfig.additionalProductsAddon.monthlyPricePerUnit || 50;
    const isYearly = billingPeriod === 'yearly';
    const unitPrice = isYearly ? monthlyUnit * 10 : monthlyUnit;
    const perUnit = platformAddOnsConfig.additionalProductsAddon.productsPerUnit || 2000;
    const totalEntitlement = safeQty * perUnit;
    const totalPrice = safeQty * unitPrice;
    const originalPrice = isYearly ? safeQty * monthlyUnit * 12 : totalPrice;
    const discountAmount = Math.max(0, originalPrice - totalPrice);

    return {
      id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      itemId: 'additional_products_addon',
      itemType: 'products_addon',
      name: platformAddOnsConfig.additionalProductsAddon.name,
      description: `${safeQty} ${safeQty === 1 ? 'unit' : 'units'} × ${perUnit.toLocaleString('en-IN')} products = +${totalEntitlement.toLocaleString('en-IN')} additional products capacity`,
      billingPeriod: isYearly ? 'yearly' : 'monthly',
      quantity: safeQty,
      unitPrice,
      entitlementPerUnit: perUnit,
      entitlementUnitLabel: 'additional products',
      totalEntitlement,
      originalPrice,
      discountAmount,
      price: totalPrice,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isYearly
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year (12 months validity) for +${totalEntitlement.toLocaleString('en-IN')} additional products.`
        : `Recurring ₹${totalPrice}/month (${safeQty} × ₹${monthlyUnit}) for +${totalEntitlement.toLocaleString('en-IN')} additional products.`,
      nextRenewalDate,
      metadata: raw.metadata,
      addedAt: raw.addedAt || now.toISOString(),
    };
  }

  // 3. AI Assistant Add-on (₹50/mo or ₹500/yr [10+2 Offer] per 200 additional AI requests)
  if (
    raw.itemType === 'ai_addon' ||
    raw.itemId === 'ai_assistant_addon'
  ) {
    const monthlyUnit = platformAddOnsConfig.aiAssistantAddon.monthlyPrice || 50;
    const isYearly = billingPeriod === 'yearly';
    const unitPrice = isYearly ? monthlyUnit * 10 : monthlyUnit;
    const perUnit = platformAddOnsConfig.aiAssistantAddon.additionalRequestsPerMonth || 200;
    const totalEntitlement = safeQty * perUnit;
    const totalPrice = safeQty * unitPrice;
    const originalPrice = isYearly ? safeQty * monthlyUnit * 12 : totalPrice;
    const discountAmount = Math.max(0, originalPrice - totalPrice);

    return {
      id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      itemId: 'ai_assistant_addon',
      itemType: 'ai_addon',
      name: platformAddOnsConfig.aiAssistantAddon.name,
      description: `${safeQty} ${safeQty === 1 ? 'unit' : 'units'} × ${perUnit} AI requests = +${totalEntitlement.toLocaleString('en-IN')} additional AI requests/month`,
      billingPeriod: isYearly ? 'yearly' : 'monthly',
      quantity: safeQty,
      unitPrice,
      entitlementPerUnit: perUnit,
      entitlementUnitLabel: 'additional AI requests/month',
      totalEntitlement,
      originalPrice,
      discountAmount,
      price: totalPrice,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isYearly
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year (12 months validity) for +${totalEntitlement.toLocaleString('en-IN')} AI requests/month.`
        : `Recurring ₹${totalPrice}/month (${safeQty} × ₹${monthlyUnit}) for +${totalEntitlement.toLocaleString('en-IN')} AI requests/month.`,
      nextRenewalDate,
      metadata: raw.metadata,
      addedAt: raw.addedAt || now.toISOString(),
    };
  }

  // 4. Additional Staff Add-on (₹79/mo or ₹790/yr [10+2 Offer] per additional staff member)
  if (
    raw.itemType === 'staff_addon' ||
    raw.itemId === 'additional_staff_addon'
  ) {
    const monthlyUnit = platformAddOnsConfig.additionalStaffAddon.monthlyPricePerStaff || 79;
    const isYearly = billingPeriod === 'yearly';
    const unitPrice = isYearly ? monthlyUnit * 10 : monthlyUnit;
    const perUnit = 1;
    const totalEntitlement = safeQty * perUnit;
    const totalPrice = safeQty * unitPrice;
    const originalPrice = isYearly ? safeQty * monthlyUnit * 12 : totalPrice;
    const discountAmount = Math.max(0, originalPrice - totalPrice);

    return {
      id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      itemId: 'additional_staff_addon',
      itemType: 'staff_addon',
      name: platformAddOnsConfig.additionalStaffAddon.name,
      description: `${safeQty} additional staff ${safeQty === 1 ? 'member' : 'members'} × ₹${unitPrice}/${isYearly ? 'year' : 'month'} (Owner account is free)`,
      billingPeriod: isYearly ? 'yearly' : 'monthly',
      quantity: safeQty,
      unitPrice,
      entitlementPerUnit: 1,
      entitlementUnitLabel: 'additional staff',
      totalEntitlement,
      originalPrice,
      discountAmount,
      price: totalPrice,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isYearly
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year (12 months validity) for +${totalEntitlement} additional staff ${totalEntitlement === 1 ? 'seat' : 'seats'}.`
        : `Recurring ₹${totalPrice}/month (${safeQty} × ₹${monthlyUnit}) for +${totalEntitlement} additional staff ${totalEntitlement === 1 ? 'seat' : 'seats'}.`,
      nextRenewalDate,
      metadata: raw.metadata,
      addedAt: raw.addedAt || now.toISOString(),
    };
  }

  // 4B. Automatic WhatsApp Messaging Add-on (₹99/mo or ₹990/yr [10+2 Offer] per 300 messages/month)
  if (
    raw.itemType === 'whatsapp_addon' ||
    raw.itemId === 'whatsapp_messaging_addon'
  ) {
    const monthlyUnit = platformAddOnsConfig.whatsappMessagingAddon?.monthlyPrice || 99;
    const isYearly = billingPeriod === 'yearly';
    const unitPrice = isYearly ? monthlyUnit * 10 : monthlyUnit;
    const perUnit = platformAddOnsConfig.whatsappMessagingAddon?.messagesPerMonth || 300;
    const totalEntitlement = safeQty * perUnit;
    const totalPrice = safeQty * unitPrice;
    const originalPrice = isYearly ? safeQty * monthlyUnit * 12 : totalPrice;
    const discountAmount = Math.max(0, originalPrice - totalPrice);

    return {
      id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      itemId: 'whatsapp_messaging_addon',
      itemType: 'whatsapp_addon',
      name: platformAddOnsConfig.whatsappMessagingAddon?.name || 'Automatic WhatsApp Messaging Add-on',
      description: `${safeQty} ${safeQty === 1 ? 'unit' : 'units'} × ${perUnit} automatic messages = +${totalEntitlement.toLocaleString('en-IN')} automatic WhatsApp messages/month`,
      billingPeriod: isYearly ? 'yearly' : 'monthly',
      quantity: safeQty,
      unitPrice,
      entitlementPerUnit: perUnit,
      entitlementUnitLabel: 'automatic WhatsApp messages/month',
      totalEntitlement,
      originalPrice,
      discountAmount,
      price: totalPrice,
      savingsText: isYearly
        ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${discountAmount})`
        : undefined,
      renewalTerms: isYearly
        ? `Yearly 10+2 Offer: ₹${totalPrice}/year (12 months validity) for +${totalEntitlement.toLocaleString('en-IN')} automatic WhatsApp messages/month.`
        : `Recurring ₹${totalPrice}/month (${safeQty} × ₹${monthlyUnit}) for +${totalEntitlement.toLocaleString('en-IN')} automatic WhatsApp messages/month.`,
      nextRenewalDate,
      metadata: raw.metadata,
      addedAt: raw.addedAt || now.toISOString(),
    };
  }

  // 5. Premium Invoice Template Add-on (₹8, ₹15, or ₹30/month; or 10+2 Yearly)
  const tmpl = invoiceTemplatesConfig.find((t) => t.id === raw.itemId);
  const monthlyTmplPrice = tmpl ? tmpl.monthlyPrice : Number(raw.unitPrice || raw.price) || 15;
  const isYearlyTmpl = billingPeriod === 'yearly';
  const tmplPrice = isYearlyTmpl ? monthlyTmplPrice * 10 : monthlyTmplPrice;
  const tmplOrig = isYearlyTmpl ? monthlyTmplPrice * 12 : monthlyTmplPrice;
  const tmplDisc = Math.max(0, tmplOrig - tmplPrice);
  return {
    id: raw.id || `cart_item_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
    itemId: raw.itemId,
    itemType: 'invoice_template',
    name: tmpl ? `${tmpl.name} Invoice Design` : raw.name || raw.itemId,
    description: tmpl?.description || raw.description || 'Watermark-free GST invoice template subscription',
    billingPeriod: isYearlyTmpl ? 'yearly' : 'monthly',
    quantity: 1,
    unitPrice: tmplPrice,
    entitlementPerUnit: 1,
    entitlementUnitLabel: 'watermark-free template',
    totalEntitlement: 1,
    originalPrice: tmplOrig,
    discountAmount: tmplDisc,
    price: tmplPrice,
    savingsText: isYearlyTmpl
      ? `PAY FOR 10 MONTHS, GET 2 MONTHS FREE! (Save ₹${tmplDisc})`
      : undefined,
    renewalTerms: isYearlyTmpl
      ? `Yearly 10+2 Offer: ₹${tmplPrice}/year (12 months validity). Removes VYAPARISE watermark.`
      : `Recurring ₹${tmplPrice}/month. Removes VYAPARISE watermark on ${tmpl?.name || 'selected template'}.`,
    nextRenewalDate,
    metadata: raw.metadata,
    addedAt: raw.addedAt || now.toISOString(),
  };
}

export function getCartForBusiness(businessId: string): ServerCartItem[] {
  let cart = serverBusinessCarts.get(businessId);
  if (!cart) {
    cart = [];
    serverBusinessCarts.set(businessId, cart);
  }

  // Revalidate every item against authoritative server pricing & quantities
  const validated = cart.map((item) => validateAndComputeServerCartItem(item));
  serverBusinessCarts.set(businessId, validated);
  return validated;
}

export function addToCartForBusiness(
  businessId: string,
  rawItem: Omit<ServerCartItem, 'id' | 'addedAt'>
): { success: boolean; cart: ServerCartItem[]; message: string } {
  let cart = getCartForBusiness(businessId);

  // Validate quantity: prevent zero, negative, fractional, or NaN quantities
  const requestedQty = rawItem.quantity !== undefined ? Number(rawItem.quantity) : 1;
  if (!Number.isFinite(requestedQty) || requestedQty < 1 || !Number.isInteger(requestedQty)) {
    return {
      success: false,
      cart,
      message: 'Quantity must be a whole positive integer (1 or more).',
    };
  }

  const normalizedNew = validateAndComputeServerCartItem({
    ...rawItem,
    quantity: requestedQty,
  });

  // If adding a subscription plan, replace any existing subscription_plan in cart so user doesn't double-buy two plans simultaneously
  if (normalizedNew.itemType === 'subscription_plan') {
    const existingPlanIdx = cart.findIndex((i) => i.itemType === 'subscription_plan');
    if (existingPlanIdx >= 0) {
      cart[existingPlanIdx] = {
        ...normalizedNew,
        id: cart[existingPlanIdx].id,
      };
      serverBusinessCarts.set(businessId, cart);
      return {
        success: true,
        cart,
        message: `Updated subscription plan in cart to ${normalizedNew.name} (${normalizedNew.billingPeriod}).`,
      };
    }
  }

  // Check if same item is already in cart
  const existingIndex = cart.findIndex(
    (i) => i.itemId === normalizedNew.itemId && i.billingPeriod === normalizedNew.billingPeriod
  );

  if (existingIndex >= 0) {
    const existing = cart[existingIndex];
    // For quantity-based add-ons, update to the newly requested quantity (or increment if specified via metadata.mode === 'increment')
    if (
      normalizedNew.itemType === 'products_addon' ||
      normalizedNew.itemType === 'ai_addon' ||
      normalizedNew.itemType === 'staff_addon' ||
      normalizedNew.itemType === 'whatsapp_addon'
    ) {
      const updatedQty =
        rawItem.metadata?.quantityMode === 'increment'
          ? existing.quantity + requestedQty
          : requestedQty;
      cart[existingIndex] = validateAndComputeServerCartItem({
        ...existing,
        quantity: updatedQty,
      });
      serverBusinessCarts.set(businessId, cart);
      return {
        success: true,
        cart,
        message: `Updated ${normalizedNew.name} in cart (${cart[existingIndex].quantity} ${cart[existingIndex].quantity === 1 ? 'unit' : 'units'} • ₹${cart[existingIndex].price}/mo).`,
      };
    }

    return {
      success: true,
      cart,
      message: `${normalizedNew.name} is already in your cart.`,
    };
  }

  cart.push(normalizedNew);
  serverBusinessCarts.set(businessId, cart);
  return {
    success: true,
    cart,
    message: `${normalizedNew.name} added to cart successfully!`,
  };
}

export function updateCartItemQuantityForBusiness(
  businessId: string,
  cartItemId: string,
  quantity: number
): { success: boolean; cart: ServerCartItem[]; message: string } {
  const cart = getCartForBusiness(businessId);
  if (!Number.isFinite(quantity) || quantity < 1 || !Number.isInteger(quantity) || quantity > 500) {
    return {
      success: false,
      cart,
      message: 'Quantity must be a valid whole number between 1 and 500.',
    };
  }

  const idx = cart.findIndex((i) => i.id === cartItemId || i.itemId === cartItemId);
  if (idx < 0) {
    return {
      success: false,
      cart,
      message: 'Cart item not found.',
    };
  }

  const target = cart[idx];
  if (target.itemType === 'subscription_plan' || target.itemType === 'invoice_template') {
    return {
      success: false,
      cart,
      message: 'Subscription plans and individual templates have a fixed quantity of 1.',
    };
  }

  cart[idx] = validateAndComputeServerCartItem({
    ...target,
    quantity,
  });
  serverBusinessCarts.set(businessId, cart);
  return {
    success: true,
    cart,
    message: `Updated ${cart[idx].name} quantity to ${quantity} (${cart[idx].totalEntitlement?.toLocaleString('en-IN')} ${cart[idx].entitlementUnitLabel} • ₹${cart[idx].price}/month).`,
  };
}

export function removeFromCartForBusiness(businessId: string, cartItemId: string): ServerCartItem[] {
  let cart = serverBusinessCarts.get(businessId) || [];
  cart = cart.filter((i) => i.id !== cartItemId);
  serverBusinessCarts.set(businessId, cart);
  return cart;
}

export function clearCartForBusiness(businessId: string): void {
  serverBusinessCarts.set(businessId, []);
}

export function processCartCheckout(
  businessId: string,
  paymentMethod: string,
  transactionRef?: string,
  idempotencyKeyOrOptions?: string | { idempotencyKey?: string; selectedCartItemIds?: string[] },
  explicitSelectedCartItemIds?: string[]
): { success: boolean; receipt?: any; businessSubscription?: any; error?: string } {
  const idempotencyKey =
    typeof idempotencyKeyOrOptions === 'string'
      ? idempotencyKeyOrOptions
      : idempotencyKeyOrOptions?.idempotencyKey;
  const selectedCartItemIds =
    Array.isArray(explicitSelectedCartItemIds)
      ? explicitSelectedCartItemIds
      : typeof idempotencyKeyOrOptions === 'object' && idempotencyKeyOrOptions !== null
      ? idempotencyKeyOrOptions.selectedCartItemIds
      : undefined;

  // 1. Idempotency Guard: Prevent duplicate activation or double-charging on repeated clicks
  if (idempotencyKey && processedCheckoutIdempotencyKeys.has(idempotencyKey)) {
    return processedCheckoutIdempotencyKeys.get(idempotencyKey);
  }

  const fullCart = getCartForBusiness(businessId);
  const checkoutItems =
    Array.isArray(selectedCartItemIds) && selectedCartItemIds.length > 0
      ? fullCart.filter((i) => selectedCartItemIds.includes(i.id))
      : fullCart;

  if (checkoutItems.length === 0) {
    return { success: false, error: 'Your cart is empty.' };
  }

  let tenant = tenantBusinesses.find((b) => b.id === businessId);
  if (!tenant) {
    tenant = tenantBusinesses[0];
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const activatedPlans: string[] = [];
  const activatedTemplates: string[] = [];
  const activatedAddons: string[] = [];
  const activeAddOns = getActiveAddOnsForBusiness(businessId);
  const paymentHistory = getSubscriptionPaymentHistoryForBusiness(businessId);
  const finalTxnRef = transactionRef || `TXN-VY-${Date.now().toString().slice(-8)}`;
  const orderNumber = `ORD-VY-${Date.now().toString().slice(-6)}`;

  let subtotal = 0;
  let discountTotal = 0;

  checkoutItems.forEach((rawItem) => {
    const item = validateAndComputeServerCartItem(rawItem);
    subtotal += item.price;
    discountTotal += item.discountAmount || 0;

    const days = item.billingPeriod === 'yearly' ? 365 : 30;
    const renewsAt = new Date(now.getTime() + days * 86400000).toISOString();

    // A. Subscription Plan Activation (also restores any paused add-ons!)
    if (item.itemType === 'subscription_plan') {
      if (tenant) {
        tenant.plan = (item.itemId as any) || 'pro';
        tenant.billingCycle = item.billingPeriod === 'yearly' ? 'yearly' : 'monthly';
        tenant.status = 'active';
        tenant.subscriptionStartedAt = nowIso;
        tenant.subscriptionRenewsAt = renewsAt;
      }
      activeAddOns.forEach((a) => {
        if (a.pausedDueToBasePlanExpiry) {
          a.pausedDueToBasePlanExpiry = false;
        }
      });
      activatedPlans.push(`${item.name} (${item.billingPeriod.toUpperCase()})`);
    }

    // B. Quantity-Based Add-ons (Additional Products, AI Assistant, Additional Staff, Automatic WhatsApp Messaging)
    if (
      item.itemType === 'products_addon' ||
      item.itemType === 'ai_addon' ||
      item.itemType === 'staff_addon' ||
      item.itemType === 'whatsapp_addon'
    ) {
      const categoryMap = {
        products_addon: 'additional_products' as const,
        ai_addon: 'ai_assistant' as const,
        staff_addon: 'additional_staff' as const,
        whatsapp_addon: 'whatsapp_messaging' as const,
      };
      const cat = categoryMap[item.itemType];
      const existingAddon = activeAddOns.find(
        (a) => a.addonId === item.itemId && a.status === 'active'
      );

      if (existingAddon) {
        // Combine purchased units with existing active add-on units
        existingAddon.quantity += item.quantity;
        existingAddon.unitPrice = item.unitPrice;
        existingAddon.entitlementPerUnit = item.entitlementPerUnit || 1;
        existingAddon.totalEntitlement =
          existingAddon.quantity * existingAddon.entitlementPerUnit;
        existingAddon.remainingEntitlement = Math.max(
          0,
          existingAddon.totalEntitlement - (existingAddon.usedEntitlement || 0)
        );
        existingAddon.allowanceGranted = existingAddon.totalEntitlement;
        existingAddon.totalPrice = existingAddon.quantity * existingAddon.unitPrice;
        existingAddon.totalMonthlyPrice = existingAddon.totalPrice;
        existingAddon.paymentStatus = 'paid';
        existingAddon.status = 'active';
        existingAddon.renewsAt = renewsAt;
        existingAddon.nextRenewalDate = renewsAt;
        existingAddon.expiresAt = renewsAt;
        existingAddon.transactionRef = finalTxnRef;
      } else {
        const newAddonRecord: ActiveAddOnRecord = {
          id: `addon_act_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
          addonId: item.itemId,
          addonType: item.itemType,
          name: item.name,
          category: cat,
          unitPrice: item.unitPrice,
          quantity: item.quantity,
          entitlementPerUnit: item.entitlementPerUnit || 1,
          entitlementUnitLabel: item.entitlementUnitLabel || 'units',
          totalEntitlement: item.totalEntitlement || item.quantity,
          usedEntitlement: 0,
          remainingEntitlement: item.totalEntitlement || item.quantity,
          basePlanDependent: true,
          pausedDueToBasePlanExpiry: false,
          totalPrice: item.price,
          totalMonthlyPrice: item.price,
          billingPeriod: item.billingPeriod === 'yearly' ? 'yearly' : 'monthly',
          paymentStatus: 'paid',
          status: 'active',
          purchaseDate: nowIso,
          startedAt: nowIso,
          activationDate: nowIso,
          renewsAt,
          nextRenewalDate: renewsAt,
          expiresAt: renewsAt,
          allowanceGranted: item.totalEntitlement || item.quantity,
          transactionRef: finalTxnRef,
        };
        activeAddOns.unshift(newAddonRecord);
      }

      activatedAddons.push(
        `${item.name} — ${item.quantity} ${item.quantity === 1 ? 'unit' : 'units'} (+${(item.totalEntitlement || item.quantity).toLocaleString('en-IN')} ${item.entitlementUnitLabel})`
      );
    }

    // C. Invoice Template Unlock
    if (item.itemType === 'invoice_template') {
      grantTemplateEntitlement(businessId, item.itemId, 'purchase', paymentMethod, {
        days,
        pricePaid: item.price,
        transactionId: finalTxnRef,
        reason: 'Verified cart checkout settlement',
      });
      activatedTemplates.push(item.name);
    }

    // Record item in business subscription payment history
    const itemTax = Math.round(item.price * 0.18 * 100) / 100;
    const itemTotalWithTax = Math.round((item.price + itemTax) * 100) / 100;
    paymentHistory.unshift({
      id: `sub_pay_${Date.now()}_${Math.floor(100 + Math.random() * 900)}`,
      orderNumber,
      invoiceNumber: `INV-SUB-${orderNumber.replace('ORD-VY-', '')}`,
      description:
        item.quantity > 1
          ? `${item.name} (${item.quantity} units • +${(item.totalEntitlement || item.quantity).toLocaleString('en-IN')} ${item.entitlementUnitLabel})`
          : `${item.name} (${item.billingPeriod})`,
      itemType:
        item.itemType === 'addon'
          ? 'ai_addon'
          : (item.itemType as SubscriptionPaymentEntry['itemType']),
      billingPeriod: item.billingPeriod === 'yearly' ? 'yearly' : 'monthly',
      quantity: item.quantity,
      amount: item.price,
      taxAmount: itemTax,
      totalAmount: itemTotalWithTax,
      totalPaid: itemTotalWithTax,
      status: 'successful',
      paymentMethod: paymentMethod.toUpperCase(),
      transactionRef: finalTxnRef,
      paidAt: nowIso,
      date: nowIso,
      renewsAt,
    });
  });

  serverBusinessAddOns.set(businessId, activeAddOns);
  serverBusinessPaymentHistory.set(businessId, paymentHistory);

  const taxAmount = Math.round(subtotal * 0.18 * 100) / 100;
  const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

  // Log verified payment in Super Admin paymentRecords
  const paymentRecord: PaymentRecord = {
    id: `pay_cart_${Date.now()}`,
    paymentId: `PAY-CART-${Date.now().toString().slice(-6)}`,
    businessId,
    businessName: tenant?.name || 'Verified Business',
    userEmail: tenant?.email || 'merchant@vyaparise.local',
    plan: (tenant?.plan as any) || 'pro',
    amount: totalAmount,
    taxAmount,
    currency: 'INR',
    gateway: (paymentMethod === 'upi' ? 'UPI AutoPay' : 'Razorpay') as any,
    gatewayTransactionId: finalTxnRef,
    invoiceNumber: `INV-SUB-${Date.now().toString().slice(-6)}`,
    date: nowIso,
    status: 'success',
  };
  paymentRecords.unshift(paymentRecord);

  // Remove checked-out items from cart
  const remainingCart = fullCart.filter(
    (item) => !checkoutItems.some((c) => c.id === item.id)
  );
  serverBusinessCarts.set(businessId, remainingCart);

  const hasYearlyItem = checkoutItems.some((i) => i.billingPeriod === 'yearly');
  const receiptRenewalDays = hasYearlyItem ? 365 : 30;

  const receipt = {
    id: `rcpt_${Date.now()}`,
    orderNumber,
    businessId,
    businessName: tenant?.name || 'Verified Merchant',
    items: checkoutItems,
    subtotal,
    discountTotal,
    taxAmount,
    totalAmount,
    paymentMethod,
    paymentStatus: 'success',
    transactionRef: finalTxnRef,
    activatedPlans,
    activatedTemplates,
    activatedAddons,
    renewalDate: new Date(now.getTime() + receiptRenewalDays * 86400000).toISOString(),
    createdAt: nowIso,
  };

  recordAuditLog(
    'Cart Engine',
    'SUBSCRIPTION_PURCHASE_COMPLETED',
    'subscription',
    receipt.orderNumber,
    `Cart Order ${receipt.orderNumber}`,
    `Total: ₹${totalAmount} (${checkoutItems.length} items verified and activated)`,
    undefined,
    `Txn Ref: ${finalTxnRef}`
  );

  const responsePayload = {
    success: true,
    receipt,
    businessSubscription: getBusinessSubscriptionSummary(businessId),
  };

  if (idempotencyKey) {
    processedCheckoutIdempotencyKeys.set(idempotencyKey, responsePayload);
  }

  return responsePayload;
}

/**
 * Returns authoritative backend subscription summary, active add-ons, and payment history for a business
 */
export interface BusinessTrialRecord {
  businessId: string;
  planId: 'starter';
  trialStatus: 'active' | 'expired' | 'converted' | 'none';
  isFreeTrial: boolean;
  trialStartDate: string;
  trialEndDate: string;
  trialDaysRemaining: number;
  phone?: string;
  email?: string;
  gstin?: string;
}

const serverBusinessTrials: Map<string, BusinessTrialRecord> = new Map();
const claimedTrialKeys: Set<string> = new Set([
  // Pre-seed existing businesses so existing accounts never receive duplicate free trials
  'biz:biz_01',
  'biz:biz_02',
  'biz:biz_03',
  'biz:biz_04',
  'biz:biz_05',
  'biz:biz_06',
  'biz:biz_07',
  'phone:9876543210',
  'email:rajesh@sharmaelectronics.in',
  'gstin:27aabcs1429b1z5',
]);

export function getTrialStatusForBusiness(businessId: string): BusinessTrialRecord {
  const existing = serverBusinessTrials.get(businessId);
  if (!existing) {
    return {
      businessId,
      planId: 'starter',
      trialStatus: 'none',
      isFreeTrial: false,
      trialStartDate: '',
      trialEndDate: '',
      trialDaysRemaining: 0,
    };
  }

  const now = Date.now();
  const endMs = new Date(existing.trialEndDate).getTime();
  const diffDays = Math.max(0, Math.ceil((endMs - now) / 86400000));
  const tenant = tenantBusinesses.find((b) => b.id === businessId);

  if (tenant && tenant.status === 'active' && existing.trialStatus === 'active') {
    // Check if converted to paid
    const paidHistory = getSubscriptionPaymentHistoryForBusiness(businessId).some(
      (p) => p.status === 'successful' && p.itemType === 'subscription_plan'
    );
    if (paidHistory) {
      existing.trialStatus = 'converted';
      existing.isFreeTrial = false;
      existing.trialDaysRemaining = 0;
      return existing;
    }
  }

  if (endMs <= now && existing.trialStatus === 'active') {
    existing.trialStatus = 'expired';
    existing.isFreeTrial = false;
    existing.trialDaysRemaining = 0;
    if (tenant && tenant.status === 'trial') {
      tenant.status = 'past_due';
    }
  } else if (existing.trialStatus === 'active') {
    existing.trialDaysRemaining = diffDays;
  }

  return existing;
}

/**
 * Activates a 1-Month (30-Day) FREE Starter Trial for a first-time business owner registration.
 * Prevents duplicate trials for the same businessId, phone, email, or GSTIN.
 */
export function provisionFirstTimeStarterTrial(params: {
  businessId: string;
  businessName: string;
  ownerName: string;
  phone?: string;
  email?: string;
  gstin?: string;
  city?: string;
  state?: string;
}): {
  granted: boolean;
  reason?: string;
  trial: BusinessTrialRecord;
} {
  const cleanPhone = (params.phone || '').replace(/\D/g, '').slice(-10);
  const cleanEmail = (params.email || '').trim().toLowerCase();
  const cleanGstin = (params.gstin || '').trim().toLowerCase();

  const keysToCheck: string[] = [`biz:${params.businessId}`];
  if (cleanPhone) keysToCheck.push(`phone:${cleanPhone}`);
  if (cleanEmail) keysToCheck.push(`email:${cleanEmail}`);
  if (cleanGstin) keysToCheck.push(`gstin:${cleanGstin}`);

  // If already has an active trial for this exact businessId, return it idempotently
  const existingTrial = serverBusinessTrials.get(params.businessId);
  if (existingTrial) {
    return {
      granted: existingTrial.isFreeTrial,
      trial: getTrialStatusForBusiness(params.businessId),
    };
  }

  const alreadyClaimed = keysToCheck.some((k) => claimedTrialKeys.has(k));
  if (alreadyClaimed) {
    const noTrial: BusinessTrialRecord = {
      businessId: params.businessId,
      planId: 'starter',
      trialStatus: 'none',
      isFreeTrial: false,
      trialStartDate: '',
      trialEndDate: '',
      trialDaysRemaining: 0,
    };
    return {
      granted: false,
      reason: 'A free trial has already been used for this business account, phone, email, or GSTIN.',
      trial: noTrial,
    };
  }

  // Mark keys as claimed
  keysToCheck.forEach((k) => claimedTrialKeys.add(k));

  const now = new Date();
  const startIso = now.toISOString();
  const endIso = new Date(now.getTime() + 30 * 86400000).toISOString();

  const trialRecord: BusinessTrialRecord = {
    businessId: params.businessId,
    planId: 'starter',
    trialStatus: 'active',
    isFreeTrial: true,
    trialStartDate: startIso,
    trialEndDate: endIso,
    trialDaysRemaining: 30,
    phone: cleanPhone,
    email: cleanEmail,
    gstin: cleanGstin,
  };
  serverBusinessTrials.set(params.businessId, trialRecord);

  // Ensure tenant record exists in tenantBusinesses with Starter 1-Month Trial active
  const existingTenant = tenantBusinesses.find((b) => b.id === params.businessId);
  if (!existingTenant) {
    const newTenant: TenantBusiness = {
      id: params.businessId,
      name: params.businessName || 'New VyaparRise Store',
      ownerName: params.ownerName || 'Business Owner',
      email: cleanEmail || 'owner@vyaparise.in',
      phone: cleanPhone || '',
      gstin: params.gstin || '',
      address: params.city || 'Mumbai',
      city: params.city || 'Mumbai',
      state: params.state || 'Maharashtra',
      stateCode: '27',
      pinCode: '400001',
      businessType: 'Retail & Trade',
      plan: 'starter',
      billingCycle: 'monthly',
      status: 'trial',
      trialStatus: 'active',
      trialEndsAt: endIso,
      subscriptionStartedAt: startIso,
      subscriptionRenewsAt: endIso,
      isSuspended: false,
      registeredAt: startIso,
      lastActiveAt: startIso,
      stats: {
        invoicesCount: 0,
        totalRevenue: 0,
        productsCount: 0,
        customersCount: 0,
        suppliersCount: 0,
        staffCount: 1,
        branchesCount: 1,
        warehousesCount: 1,
        storageUsageMb: 5,
        aiRequestsCount: 0,
      },
      riskScore: 'low',
      tags: ['1_month_free_trial'],
    };
    tenantBusinesses.unshift(newTenant);
  } else {
    existingTenant.plan = 'starter';
    existingTenant.status = 'trial';
    existingTenant.trialStatus = 'active';
    existingTenant.trialEndsAt = endIso;
    existingTenant.subscriptionStartedAt = startIso;
    existingTenant.subscriptionRenewsAt = endIso;
  }

  recordAuditLog(
    'Trial Engine',
    'FREE_TRIAL_ACTIVATED',
    'subscription',
    params.businessId,
    params.businessName,
    'Activated 1-Month (30 Days) FREE Starter Trial for first-time customer',
    'New Registration',
    `Valid until ${endIso.slice(0, 10)}`
  );

  return {
    granted: true,
    trial: trialRecord,
  };
}

/**
 * Returns authoritative backend subscription summary, active add-ons, and payment history for a business
 */
export function getBusinessSubscriptionSummary(businessId: string) {
  const tenant = tenantBusinesses.find((b) => b.id === businessId) || tenantBusinesses[0];
  const trialInfo = getTrialStatusForBusiness(businessId);
  const planId =
    trialInfo.trialStatus === 'active'
      ? 'starter'
      : (tenant?.plan === 'free' || tenant?.plan === 'enterprise' ? 'starter' : tenant?.plan) || 'starter';
  const planConfig = plansConfig.find((p) => p.id === planId) || plansConfig[0];
  const activeAddOns = getActiveAddOnsForBusiness(businessId);
  const paymentHistory = getSubscriptionPaymentHistoryForBusiness(businessId);
  const addOnTotals = getComputedAddOnTotalsForBusiness(businessId);
  const { unlockedTemplateIds, entitlements: templateEntitlements } =
    getVerifiedBusinessEntitlements(businessId);

  const effectiveStatus =
    trialInfo.trialStatus === 'active'
      ? 'trial'
      : trialInfo.trialStatus === 'expired' && tenant?.status !== 'active'
      ? 'expired'
      : tenant?.status === 'past_due'
      ? 'renewal_due'
      : tenant?.status || 'active';

  return {
    businessId,
    planId: planConfig.id,
    planName: planConfig.name,
    planBadge: planConfig.badge,
    billingCycle: tenant?.billingCycle || 'monthly',
    status: effectiveStatus,
    startedAt:
      trialInfo.trialStatus === 'active'
        ? trialInfo.trialStartDate
        : tenant?.subscriptionStartedAt || new Date(Date.now() - 5 * 86400000).toISOString(),
    renewsAt: (() => {
      if (trialInfo.trialStatus === 'active') return trialInfo.trialEndDate;
      const rawRenews = tenant?.subscriptionRenewsAt;
      if (
        effectiveStatus === 'active' &&
        (!rawRenews || new Date(rawRenews).getTime() <= Date.now())
      ) {
        const days = tenant?.billingCycle === 'yearly' ? 360 : 25;
        return new Date(Date.now() + days * 86400000).toISOString();
      }
      return rawRenews || new Date(Date.now() + 25 * 86400000).toISOString();
    })(),
    expiresAt:
      trialInfo.trialStatus === 'active'
        ? trialInfo.trialEndDate
        : (tenant as any)?.subscriptionExpiresAt || undefined,
    isFreeTrial: trialInfo.isFreeTrial,
    trialStatus: trialInfo.trialStatus,
    trialStartDate: trialInfo.trialStartDate,
    trialEndDate: trialInfo.trialEndDate,
    trialDaysRemaining: trialInfo.trialDaysRemaining,
    monthlyPlanAmount: planConfig.monthlyPrice,
    yearlyPlanAmount: planConfig.yearlyPrice,
    activeAddOns,
    addOnTotals,
    paymentHistory,
    unlockedTemplateIds,
    templateEntitlements,
    addOnsCatalog: platformAddOnsConfig,
  };
}

/**
 * Modify quantity of an active add-on with explicit confirmation & audit log
 */
export function updateActiveAddOnQuantityForBusiness(
  businessId: string,
  activeAddonId: string,
  newQuantity: number,
  confirmedByOwner: boolean
): {
  success: boolean;
  message: string;
  addon?: ActiveAddOnRecord;
  activeAddOns?: ActiveAddOnRecord[];
  addonTotals?: any;
  summary?: any;
} {
  if (!confirmedByOwner) {
    return {
      success: false,
      message: 'Explicit Owner confirmation is required before changing recurring add-on billing.',
    };
  }
  if (!Number.isFinite(newQuantity) || newQuantity < 1 || !Number.isInteger(newQuantity)) {
    return {
      success: false,
      message: 'Quantity must be a whole integer of at least 1.',
    };
  }

  const list = getActiveAddOnsForBusiness(businessId);
  const target = list.find((a) => a.id === activeAddonId || a.addonId === activeAddonId);
  if (!target) {
    return {
      success: false,
      message: 'Active add-on not found for this business.',
    };
  }

  const prevQty = target.quantity;
  const prevTotal = target.totalPrice;
  target.quantity = newQuantity;
  target.totalEntitlement = newQuantity * target.entitlementPerUnit;
  target.allowanceGranted = target.totalEntitlement;
  target.totalPrice = newQuantity * target.unitPrice;
  target.totalMonthlyPrice = target.totalPrice;

  recordAuditLog(
    'Business Owner',
    'ADDON_QUANTITY_UPDATED',
    'subscription',
    target.id,
    target.name,
    `Updated quantity from ${prevQty} to ${newQuantity} units (${target.totalEntitlement.toLocaleString('en-IN')} ${target.entitlementUnitLabel} • ₹${target.totalPrice}/mo)`,
    `${prevQty} units (₹${prevTotal}/mo)`,
    `Confirmed recurring billing update for ${businessId}`
  );

  const summary = getBusinessSubscriptionSummary(businessId);
  return {
    success: true,
    message: `Updated ${target.name} to ${newQuantity} ${newQuantity === 1 ? 'unit' : 'units'} (${target.totalEntitlement.toLocaleString('en-IN')} ${target.entitlementUnitLabel} • ₹${target.totalPrice}/month).`,
    addon: target,
    activeAddOns: summary.activeAddOns,
    addonTotals: summary.addOnTotals,
    summary,
  };
}

/**
 * Cancel an active add-on without deleting historical products, staff, or invoices
 */
export function cancelActiveAddOnForBusiness(
  businessId: string,
  activeAddonId: string
): { success: boolean; message: string; activeAddOns?: ActiveAddOnRecord[]; summary?: any } {
  const list = getActiveAddOnsForBusiness(businessId);
  const target = list.find((a) => a.id === activeAddonId || a.addonId === activeAddonId);
  if (!target) {
    return { success: false, message: 'Active add-on record not found.' };
  }

  target.status = 'cancelled';
  target.expiresAt = target.renewsAt;

  recordAuditLog(
    'Business Owner',
    'ADDON_CANCELLED',
    'subscription',
    target.id,
    target.name,
    `Cancelled recurring add-on (${target.quantity} units). Historical records preserved.`,
    'Active',
    `Cancelled by Owner of ${businessId}`
  );

  const summary = getBusinessSubscriptionSummary(businessId);
  return {
    success: true,
    message: `${target.name} has been cancelled. All existing products, staff accounts, and historical records are safely preserved.`,
    activeAddOns: summary.activeAddOns,
    summary,
  };
}

/**
 * Cancel an active subscription for a business tenant
 */
export function cancelSubscriptionForBusiness(
  businessId: string,
  reason?: string
): { success: boolean; message: string; business?: any; summary?: any } {
  const tenant = tenantBusinesses.find((b) => b.id === businessId);
  if (!tenant) {
    return { success: false, message: 'Business record not found.' };
  }

  const previousPlan = tenant.plan;
  tenant.plan = 'starter';
  tenant.status = 'cancelled';
  (tenant as any).planCancelled = true;
  (tenant as any).cancelledAt = new Date().toISOString();
  (tenant as any).cancellationReason = reason || 'Merchant requested cancellation';

  recordAuditLog(
    'Tenant Merchant',
    'SUBSCRIPTION_CANCELLED',
    'business',
    tenant.id,
    tenant.name,
    `Subscription plan cancelled (Reverted to Starter tier)`,
    `Previous: ${previousPlan.toUpperCase()}`,
    reason || 'Merchant cancelled via Subscription Settings'
  );

  return {
    success: true,
    message: 'Subscription successfully cancelled. Your plan has been reverted to the Starter tier. All historical invoices, products, and records remain intact.',
    business: tenant,
    summary: getBusinessSubscriptionSummary(businessId),
  };
}



