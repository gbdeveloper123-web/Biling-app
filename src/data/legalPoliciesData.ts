export type LegalPolicyId =
  | 'terms_and_conditions'
  | 'privacy_policy'
  | 'subscription_and_payment_policy'
  | 'cancellation_and_refund_policy'
  | 'acceptable_use_policy'
  | 'software_licence_and_ip_policy'
  | 'gst_accounting_and_ai_disclaimer'
  | 'contact_and_grievance_policy'
  | 'data_processing_agreement'
  | 'cookie_and_local_storage_policy'
  | 'service_availability_and_maintenance_policy';

export interface LegalPolicySubsection {
  code: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface LegalPolicySection {
  id: string;
  aliases?: string[];
  number: string;
  titleEn: string;
  titleHi: string;
  contentEn: string[];
  contentHi: string[];
  subsectionsEn?: LegalPolicySubsection[];
  bulletsEn?: string[];
  bulletsHi?: string[];
  highlightBoxEn?: string;
  highlightBoxHi?: string;
  policyLinks?: Array<{
    label: string;
    policyId: LegalPolicyId;
    url: string;
  }>;
}

export type LegalPolicyStatus = 'Draft' | 'Published' | 'Archived';

export interface LegalPolicyDocument {
  id: LegalPolicyId;
  docNumber: number;
  policyNumberFormatted: string;
  urlPath: string;
  isPublished: boolean;
  status: LegalPolicyStatus;
  shortTitleEn: string;
  shortTitleHi: string;
  fullTitleEn: string;
  fullTitleHi: string;
  summaryEn: string;
  summaryHi: string;
  version: string;
  effectiveDate: string;
  lastUpdatedDate: string;
  applicableRegion: string;
  category: 'Core Agreement' | 'Privacy & Data' | 'Billing & Refunds' | 'Compliance & Operations';
  sections: LegalPolicySection[];
}

export interface PolicyVersionRecord {
  id?: string;
  versionId?: string;
  policyId: LegalPolicyId;
  policyNumber: string;
  policyTitle?: string;
  previousVersion?: string;
  newVersion?: string;
  versionNumber: string;
  effectiveDate: string;
  lastUpdatedDate?: string;
  publicationDate?: string;
  lastUpdatedTimestamp?: string;
  status: LegalPolicyStatus;
  publishedBy?: string;
  updatedBy?: string;
  changeSummary: string;
  requiresReconsent: boolean;
  sections?: LegalPolicySection[];
}

export interface LegalIdentityConfiguration {
  platformBrand: string;
  tagline: string;
  poweredBy: string;
  businessName: string;
  businessStructure: string;
  gstin: string;
  businessUnit: string;
  businessUnitStatement?: string;
  country: string;
  currency: string;
  defaultTimezone: string;
  // Admin-configurable verified contact fields (never invented; hidden publicly until configured & verified)
  proprietorLegalName: string;
  registeredAddress: string;
  supportEmail: string;
  contactNumber: string;
  grievanceContact: string;
  kanpurJurisdictionConfirmed: boolean;
}

export interface UserLegalConsentRecord {
  id: string;
  userId: string;
  businessId?: string;
  identifier: string;
  accountReference?: string;
  userName?: string;
  policyVersion: string;
  acceptedTermsVersion: string;
  acceptedPrivacyVersion?: string;
  acceptedTermsAndPrivacy: boolean;
  confirmedMinimumAge18: boolean;
  optionalMarketingConsent?: boolean;
  optionalAnalyticsAndUpdatesConsent: boolean;
  optionalStoragePreferencesConsent: boolean;
  acceptedAt: string;
  acceptanceMethod?: string;
  ipAddress?: string;
  userAgent?: string;
  source: 'signup' | 'policy_update_reconsent' | 'settings_update';
}

export interface PrivacyOrGrievanceRequest {
  id: string;
  ticketReference: string;
  businessId: string;
  businessName: string;
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string;
  requestType:
    | 'privacy_complaint'
    | 'data_correction'
    | 'account_deletion_30d'
    | 'refund_request'
    | 'security_incident'
    | 'grievance_escalation'
    | 'dpa_inquiry';
  subject: string;
  description: string;
  status: 'open' | 'in_review' | 'resolved' | 'closed';
  priority: 'normal' | 'high' | 'urgent';
  createdAt: string;
  updatedAt: string;
  adminResolutionNote?: string;
  refundCalculationSnapshot?: {
    planId: string;
    billingCycle: 'monthly' | 'yearly';
    totalPaidWithGst: number;
    baseAmountPaid: number;
    usedDays: number;
    perDayDeductionRate: number;
    deductionAmount: number;
    estimatedRefundableAmount: number;
  };
}

export interface LegalPolicyVersionHistoryEntry {
  id: string;
  versionId?: string;
  policyId: LegalPolicyId | 'all_policies';
  policyTitle: string;
  previousVersion: string;
  newVersion: string;
  effectiveDate: string;
  publicationDate?: string;
  updatedAt: string;
  updatedBy: string;
  changeSummary: string;
  status?: LegalPolicyStatus;
  requiresReconsent: boolean;
}

export const CURRENT_LEGAL_POLICY_VERSION = 'v1.0.0';
export const CURRENT_LEGAL_EFFECTIVE_DATE = '26 November 2026';
export const CURRENT_LEGAL_LAST_UPDATED = '26 November 2026';

export const DEFAULT_LEGAL_IDENTITY_CONFIG: LegalIdentityConfiguration = {
  platformBrand: 'VYAPARRISE',
  tagline: 'Har Business Ki Udaan',
  poweredBy: 'GOLDEN BAZAAR',
  businessName: 'GOLDEN BAZAAR',
  businessStructure: 'Sole Proprietorship',
  gstin: '09MSHPK3722J1Z9',
  businessUnit: 'VYAPARRISE is a business unit of GOLDEN BAZAAR.',
  businessUnitStatement: 'VYAPARRISE is a business unit of GOLDEN BAZAAR.',
  country: 'India',
  currency: 'INR (₹)',
  defaultTimezone: 'Asia/Kolkata',
  // Unconfigured fields remain empty strings until verified in Admin Settings (never publish placeholders as real details)
  proprietorLegalName: '',
  registeredAddress: '',
  supportEmail: '',
  contactNumber: '',
  grievanceContact: '',
  kanpurJurisdictionConfirmed: false,
};

export const LEGAL_IDENTITY_PLACEHOLDERS = {
  brandName: 'VYAPARRISE – Har Business Ki Udaan',
  legalBusinessName: 'GOLDEN BAZAAR',
  legalEntityStructure: 'Sole Proprietorship',
  proprietorOrDirectorName: '[Configure verified proprietor legal name]',
  gstin: '09MSHPK3722J1Z9',
  registeredAddress: '[Configure verified address]',
  officialSupportEmail: '[Configure verified email]',
  officialGrievanceEmail: '[Configure verified details]',
  officialPhone: '[Configure verified number]',
  grievanceOfficerName: '[Configure verified details]',
  jurisdictionCity: 'Kanpur, Uttar Pradesh (Subject to legal review confirmation)',
};

export const ACTUAL_BROWSER_STORAGE_KEYS = [
  {
    key: 'vyaprix_auth_token / vyaparrise_auth_token',
    storageType: 'localStorage / sessionStorage',
    category: 'Strictly Necessary (Authentication & Security)',
    purposeEn: 'Maintains your authenticated login session token and active device verification.',
    purposeHi: 'आपके लॉगिन सेशन टोकन और सक्रिय डिवाइस सत्यापन को सुरक्षित रखता है।',
    mandatory: true,
  },
  {
    key: 'vyaprix_auth_user',
    storageType: 'localStorage / sessionStorage',
    category: 'Strictly Necessary (Account & Role Scope)',
    purposeEn: 'Caches your verified user ID, role (Owner/Manager/Staff), and authorised business/branch scope.',
    purposeHi: 'आपकी सत्यापित यूज़र आईडी, भूमिका (ओनर/मैनेजर/स्टाफ) और अधिकृत ब्रांच स्कोप को सहेजता है।',
    mandatory: true,
  },
  {
    key: 'vyaparrise_active_company_id / vyaparrise_active_branch_id',
    storageType: 'localStorage',
    category: 'Functional (Multi-Store & POS Routing)',
    purposeEn: 'Remembers which company and branch counter you selected for POS billing and stock ledger.',
    purposeHi: 'याद रखता है कि पीओएस बिलिंग और स्टॉक लेजर के लिए आपने कौन सी कंपनी और शाखा चुनी है।',
    mandatory: true,
  },
  {
    key: 'shopmate_theme_mode / shopmate_language',
    storageType: 'localStorage',
    category: 'Preferences (UI & Language)',
    purposeEn: 'Stores your preferred display mode (Light/Dark) and language preference (English/Hindi).',
    purposeHi: 'आपकी पसंदीदा थीम (लाइट/डार्क) और भाषा (अंग्रेज़ी/हिंदी) को सहेजता है।',
    mandatory: false,
  },
  {
    key: 'vyaparrise_legal_consent_v2',
    storageType: 'localStorage',
    category: 'Compliance & Consent Audit',
    purposeEn: 'Stores your accepted Terms & Conditions version, timestamp, and optional marketing consent status.',
    purposeHi: 'आपके द्वारा स्वीकृत नियम एवं शर्तें संस्करण, समय और वैकल्पिक सहमति प्राथमिकताओं को सहेजता है।',
    mandatory: true,
  },
];

export function calculateSubscriptionRefundEstimate(params: {
  planId: 'starter' | 'pro' | 'business';
  billingCycle: 'monthly' | 'yearly';
  usedDays: number;
  customTotalPaidWithGst?: number;
}) {
  const { planId, billingCycle } = params;
  const usedDays = Math.max(0, Math.floor(Number(params.usedDays) || 0));

  const basePriceMap = {
    starter: { monthly: 120, yearly: 1200 },
    pro: { monthly: 299, yearly: 2990 },
    business: { monthly: 499, yearly: 4990 },
  };

  const baseAmountPaid = basePriceMap[planId][billingCycle];
  const gstAmount = Math.round(baseAmountPaid * 0.18 * 100) / 100;
  const totalPaidWithGst =
    typeof params.customTotalPaidWithGst === 'number' && params.customTotalPaidWithGst > 0
      ? params.customTotalPaidWithGst
      : Math.round((baseAmountPaid + gstAmount) * 100) / 100;

  const perDayDeductionRate = planId === 'business' ? 10 : 5;
  const deductionAmount = usedDays * perDayDeductionRate;
  const refundableBase = Math.max(0, Math.round((baseAmountPaid - deductionAmount) * 100) / 100);
  const refundableFromTotal = Math.max(0, Math.round((totalPaidWithGst - deductionAmount) * 100) / 100);

  return {
    planId,
    planName:
      planId === 'starter'
        ? 'Starter Plan'
        : planId === 'pro'
        ? 'Professional Plan'
        : 'Business Plan',
    billingCycle,
    baseAmountPaid,
    gstAmount,
    totalPaidWithGst,
    usedDays,
    perDayDeductionRate,
    deductionAmount,
    refundableBase,
    refundableFromTotal,
    eligible: refundableBase > 0,
  };
}

// ============================================================================
// POLICY 01: COMPLETE 24-SECTION TERMS & CONDITIONS CONTENT
// ============================================================================
export const TERMS_AND_CONDITIONS_SECTIONS: LegalPolicySection[] = [
  {
    id: 'introduction-and-acceptance',
    number: '01',
    titleEn: 'Introduction and Acceptance',
    titleHi: 'परिचय एवं शर्तों की स्वीकृति',
    contentEn: [
      'These Terms & Conditions ("Terms") govern your access to and use of the VYAPARRISE business software platform, including its web application, Android application, desktop access interfaces, APIs, and associated business management tools (collectively, the "Platform" or "Services").',
      'VYAPARRISE ("Har Business Ki Udaan") is operated as a business unit of GOLDEN BAZAAR, a Sole Proprietorship registered in India holding Goods and Services Tax Identification Number (GSTIN) 09MSHPK3722J1Z9, subject to verification against its GST registration and applicable legal records. VYAPARRISE is a brand and software unit of GOLDEN BAZAAR and is not a separate GST-registered company or independent corporate entity.',
      'These Terms apply to all website visitors, registered users, business owners, proprietors, branch managers, cashiers, accountants, inventory managers, staff members, and authorized representatives (collectively, "Users" or "You") to the extent relevant to their access and use of the Platform.',
      'Please read these Terms carefully before creating an account, subscribing to any plan, purchasing any add-on, or using the VYAPARRISE Platform. By creating an account, clicking the acceptance checkbox during registration, or accessing and using the Platform, you acknowledge that you have read, understood, and agreed to be bound by these Terms where such acceptance is legally valid under applicable Indian law. If you do not agree to these Terms, you must not register for or use the Platform.',
    ],
    contentHi: [
      'ये नियम एवं शर्तें VYAPARRISE व्यावसायिक सॉफ़्टवेयर प्लेटफ़ॉर्म के उपयोग को नियंत्रित करती हैं, जो GOLDEN BAZAAR (सोल प्रोप्राइटरशिप, GSTIN: 09MSHPK3722J1Z9) की एक व्यावसायिक इकाई के रूप में संचालित है।',
    ],
    subsectionsEn: [
      {
        code: '1.1',
        heading: 'Contracting Entity and Legal Identity',
        paragraphs: [
          'For all commercial, contractual, and subscription purposes under these Terms, the contracting party is GOLDEN BAZAAR (Sole Proprietorship, GSTIN: 09MSHPK3722J1Z9), operating the VYAPARRISE business unit in India.',
        ],
      },
      {
        code: '1.2',
        heading: 'Interaction with Service-Specific Legal Policies',
        paragraphs: [
          'In addition to these Terms & Conditions (Policy 01), specific features, data processing activities, subscription billing rules, and acceptable use standards are governed by additional VYAPARRISE legal policies as they are published on the Platform. In the event of any conflict between these general Terms and a published service-specific policy, the service-specific policy shall govern with respect to that specific subject matter, provided that no provision in any policy shall override or diminish mandatory statutory rights under applicable law.',
        ],
      },
    ],
    policyLinks: [
      { label: '02. Privacy Policy', policyId: 'privacy_policy', url: '/legal/privacy-policy' },
      { label: '03. Subscription & Payment Policy', policyId: 'subscription_and_payment_policy', url: '/legal/subscription-payment-policy' },
      { label: '04. Cancellation & Refund Policy', policyId: 'cancellation_and_refund_policy', url: '/legal/cancellation-refund-policy' },
      { label: '05. Acceptable Use & Prohibited Activities', policyId: 'acceptable_use_policy', url: '/legal/acceptable-use-policy' },
      { label: '06. Software Licence & Intellectual Property', policyId: 'software_licence_and_ip_policy', url: '/legal/software-licence-ip-policy' },
      { label: '07. GST, Accounting & AI Disclaimer', policyId: 'gst_accounting_and_ai_disclaimer', url: '/legal/gst-accounting-ai-disclaimer' },
      { label: '08. Contact & Grievance Redressal Policy', policyId: 'contact_and_grievance_policy', url: '/legal/grievance-policy' },
      { label: '09. Data Processing Agreement', policyId: 'data_processing_agreement', url: '/legal/data-processing-agreement' },
      { label: '10. Cookie Policy', policyId: 'cookie_and_local_storage_policy', url: '/legal/cookie-policy' },
      { label: '11. Service Availability & Maintenance Policy', policyId: 'service_availability_and_maintenance_policy', url: '/legal/service-availability-policy' },
    ],
  },
  {
    id: 'about-vyaparrise-and-service-description',
    number: '02',
    titleEn: 'About VYAPARRISE and Service Description',
    titleHi: 'व्यापारराइज (VYAPARRISE) और सेवाओं का विवरण',
    contentEn: [
      'VYAPARRISE is a cloud-based software-as-a-service (SaaS) business management platform designed to support Indian retailers, shopkeepers, wholesalers, distributors, and commercial enterprises in managing their day-to-day billing, inventory, accounting, and store operations.',
      'Depending on your active subscription plan, purchased add-ons, technical availability, and assigned role permissions, the Services made available through VYAPARRISE may include:',
    ],
    contentHi: [
      'VYAPARRISE भारतीय खुदरा विक्रेताओं और व्यवसायों के लिए एक क्लाउड-आधारित बिजनेस मैनेजमेंट और पीओएस बिलिंग प्लेटफॉर्म है।',
    ],
    bulletsEn: [
      'Retail POS and quick counter billing with multi-mode payment recording (Cash, UPI, Card, Credit/Khata, Bank Transfer).',
      'GST invoice generation, bills of supply, quotations, and customizable print/thermal invoice templates.',
      'Sales and purchase bill management, including inward supply entry and stock synchronization.',
      'Inventory and stock management, including minimum stock alerts, stock adjustments, and stock movement ledgers.',
      'Product catalogue management and barcode generation, assignment, scanning, and label printing.',
      'Customer and supplier directory records with transaction histories and GSTIN validation tools.',
      'Khata (digital credit ledger) and outstanding customer/supplier payment tracking.',
      'Business expense tracking and categorization.',
      'Sales returns (credit notes) and purchase returns (debit notes).',
      'Accounting reports, daybook summaries, and profit and loss (P&L) analytical reports.',
      'GST summary reports (including GSTR-1, GSTR-3B, HSN summaries, and Input Tax Credit / ITC-related informational reports).',
      'Multi-company and multi-branch management, including inter-branch stock transfer workflows.',
      'Staff account management and Role-Based Access Control (RBAC) permission configurations.',
      'AI-powered business assistance and insights through GOLDNIFI AI.',
      'Supported WhatsApp invoice and notification integrations.',
      'Data exports (JSON, CSV, PDF print) and business performance analytics.',
      'Access via supported Web browsers, Android devices, and other supported application versions.',
    ],
    subsectionsEn: [
      {
        code: '2.1',
        heading: 'Feature Availability Based on Plan and Configuration',
        paragraphs: [
          'The specific modules, quotas, and operational capacities available to your account or company depend strictly on your active subscribed plan, verified add-on purchases, role-based access permissions, and technical availability. GOLDEN BAZAAR does not promise or guarantee access to features that have not been implemented, enabled, or included within your active subscription entitlement.',
        ],
      },
    ],
  },
  {
    id: 'eligibility-and-authorized-representation',
    number: '03',
    titleEn: 'Eligibility and Authorized Representation',
    titleHi: 'पात्रता एवं अधिकृत प्रतिनिधित्व',
    contentEn: [
      'To register for a VYAPARRISE account or enter into a subscription agreement, you must possess the legal capacity to enter into a legally binding contract under the Indian Contract Act, 1872 and other applicable laws.',
      'Individuals who have not attained the age of majority (18 years of age under Indian law) are not permitted to independently create an account or enter into a binding paid subscription agreement on the Platform. Any participation by a minor may only occur where permitted by applicable law and strictly through, and under the direct authorization and legal responsibility of, a parent, legal guardian, or legally authorized adult representative.',
    ],
    contentHi: [
      'VYAPARRISE खाता बनाने और सब्सक्रिप्शन अनुबंध करने के लिए उपयोगकर्ता की आयु कम से कम 18 वर्ष होनी चाहिए और वह भारतीय अनुबंध अधिनियम के तहत सक्षम होना चाहिए।',
    ],
    subsectionsEn: [
      {
        code: '3.1',
        heading: 'Authority to Bind a Business Entity',
        paragraphs: [
          'Where an account or company profile is registered on behalf of a proprietorship, partnership firm, Limited Liability Partnership (LLP), private or public limited company, trust, or other business organization, the person creating the account represents and warrants that they are the lawful proprietor, partner, director, or an authorized representative holding valid authority to bind that business entity to these Terms.',
        ],
      },
      {
        code: '3.2',
        heading: 'Accuracy of Business & Tax Identity and Prohibition on Impersonation',
        paragraphs: [
          'You must provide accurate, current, and truthful business details, including legal name, trade name, state of operation, and Goods and Services Tax Identification Number (GSTIN), where applicable. You represent that you have full legal authority to submit such business and GST details to the Platform. You must not impersonate any other person, business, trademark owner, or government authority, nor submit a GSTIN belonging to an unrelated third party.',
        ],
      },
    ],
  },
  {
    id: 'account-registration-and-security',
    number: '04',
    titleEn: 'Account Registration and Security',
    titleHi: 'खाता पंजीकरण एवं सुरक्षा',
    contentEn: [
      'Access to the VYAPARRISE workspace requires account registration using a valid Indian mobile number, email address (where provided), password, and supported verification credentials such as One-Time Passwords (OTPs) or branch access PINs.',
      'You are responsible for maintaining the strict confidentiality of your account passwords, OTPs, session tokens, and 6-digit branch security PINs. You must never share your password or OTP with any unauthorized person.',
    ],
    contentHi: [
      'उपयोगकर्ता अपने लॉगिन पासवर्ड, ओटीपी और ब्रांच पिन की गोपनीयता बनाए रखने के लिए स्वयं जिम्मेदार हैं।',
    ],
    subsectionsEn: [
      {
        code: '4.1',
        heading: 'Support Staff Will Never Request Passwords or OTPs',
        paragraphs: [
          'GOLDEN BAZAAR and VYAPARRISE support personnel will never ask you to disclose your account password or login OTP over phone, email, WhatsApp, or chat. You must never share your password or OTP with anyone claiming to represent technical support.',
        ],
      },
      {
        code: '4.2',
        heading: 'Responsibility for Authorized Accounts & Staff Logins',
        paragraphs: [
          'The Primary Business Owner is responsible for configuring appropriate roles and permissions for staff accounts created under their business workspace. Subject to applicable law, you are responsible for all billing, inventory, and administrative actions performed through your authenticated owner account and authorized staff accounts.',
        ],
      },
      {
        code: '4.3',
        heading: 'Security Notifications, Recovery, and Fraud Prevention',
        paragraphs: [
          'You must keep your registered mobile number and email address updated so that security alerts, OTP verifications, and billing notices reach you promptly. If you suspect any unauthorized access to your account or breach of credential security, you must notify support immediately and rotate your password and staff sessions.',
          'Account recovery requests must follow the Platform’s approved verification procedures. GOLDEN BAZAAR reserves the right to apply automated security checks, rate limits, and temporary lockouts against repeated failed login attempts, and may restrict duplicate, fraudulent, or impersonation accounts after appropriate review.',
        ],
      },
    ],
  },
  {
    id: 'business-company-and-branch-management',
    number: '05',
    titleEn: 'Business, Company and Branch Management',
    titleHi: 'व्यवसाय, कंपनी और शाखा (Branch) प्रबंधन',
    contentEn: [
      'VYAPARRISE is architected to support multi-company and multi-branch operations under a single Primary Owner account in accordance with your active subscription entitlements.',
      'Each company created under an account operates as a logically separate business environment and maintains its own independent:',
    ],
    contentHi: [
      'एक मुख्य खाते के अंतर्गत सब्सक्रिप्शन पात्रता के अनुसार कई कंपनियों और शाखाओं (Branches) का प्रबंधन किया जा सकता है।',
    ],
    bulletsEn: [
      'Business profile, legal name, and trade name.',
      'Legal and GST registration details (Regular, Composition, or Unregistered status).',
      'Company-specific subscription plan and invoice/product usage counters.',
      'Product catalogue, SKU codes, and barcode assignments.',
      'Inventory stock balances and stock movement histories.',
      'Sales invoices, quotations, credit notes, and purchase entries.',
      'Customer and supplier directories and Khata ledgers.',
      'Accounting records, expenses, and financial year configurations.',
      'Staff assignments and tenant-scoped Role-Based Access Control (RBAC) permissions.',
      'Branches, invoice numbering prefixes, and activity audit logs.',
    ],
    subsectionsEn: [
      {
        code: '5.1',
        heading: 'Branch Entitlements, Inheritance, and Inter-Branch Workflows',
        paragraphs: [
          'Each branch belongs to a specific parent company and inherits the applicable subscription features of that parent company. One primary store location per company is included as configured with the company’s active subscription. Additional branch creation and activation are governed by your plan’s included branch allowance, the account-level shared free branch allowance across active company subscriptions, and any paid additional branch add-ons.',
          'Every POS transaction, purchase entry, and stock adjustment must be associated with the appropriate company and active branch. Authorized owners may view consolidated multi-branch reporting as well as individual branch reports. Inter-branch stock transfers must follow the Platform’s structured transfer request, dispatch, and receipt approval workflow.',
        ],
      },
      {
        code: '5.2',
        heading: 'Strict Tenant Isolation',
        paragraphs: [
          'Every business workspace is isolated by tenant identifiers and database security rules. Users must never attempt to access, query, modify, or export another business’s or another unauthorized branch’s records.',
        ],
      },
    ],
  },
  {
    id: 'subscription-plans-and-included-features',
    number: '06',
    titleEn: 'Subscription Plans and Included Features',
    titleHi: 'सब्सक्रिप्शन प्लान और शामिल सुविधाएं',
    contentEn: [
      'Access to VYAPARRISE commercial modules and operational capacities is offered under three structured monthly subscription plans. All displayed plan prices are denominated in Indian Rupees (INR / ₹) and are exclusive of applicable Goods and Services Tax (GST):',
    ],
    contentHi: [
      'VYAPARRISE के अंतर्गत तीन मुख्य मासिक सब्सक्रिप्शन प्लान (Starter ₹120/माह, Professional ₹299/माह, और Business ₹499/माह, जीएसटी अतिरिक्त) उपलब्ध हैं।',
    ],
    subsectionsEn: [
      {
        code: '6.1',
        heading: 'Starter Plan — ₹120 per month (+ applicable GST)',
        paragraphs: [
          'Designed for solo shopkeepers and single-counter retail stores starting digital billing:',
        ],
        bullets: [
          'Base Price: ₹120 per month (exclusive of applicable GST).',
          'Product Catalogue Limit: Up to 600 products.',
          'Sales Invoices Limit: Up to 200 sales invoices per month.',
          'Purchase Entries Limit: Up to 200 purchase entries per month.',
          'User Access: 1 Owner + 0 Staff members.',
          'Customers and Suppliers: Unlimited customer and supplier directory records.',
          'Included Additional Companies: 0 free additional companies.',
          'Included Additional Branches: 0 free additional branches (1 primary location included).',
        ],
      },
      {
        code: '6.2',
        heading: 'Professional Plan — ₹299 per month (+ applicable GST)',
        paragraphs: [
          'Designed for growing retail stores and multi-counter businesses requiring staff access, AI insights, and automated messaging:',
        ],
        bullets: [
          'Base Price: ₹299 per month (exclusive of applicable GST).',
          'Product Catalogue Limit: Up to 1,500 products.',
          'Sales Invoices Limit: Up to 300 sales invoices per month.',
          'Purchase Entries Limit: Up to 300 purchase entries per month.',
          'User Access: 1 Owner + up to 2 Staff members.',
          'Customers and Suppliers: Unlimited customer and supplier directory records.',
          'Included Additional Companies: Up to 2 free additional company creations.',
          'Included Additional Branches: Up to 3 free additional branches.',
          'GOLDNIFI AI Quota: Up to 100 AI requests per month.',
          'WhatsApp Messaging Quota: Up to 10 automatic WhatsApp messages per day included.',
        ],
      },
      {
        code: '6.3',
        heading: 'Business Plan — ₹499 per month (+ applicable GST)',
        paragraphs: [
          'Designed for high-volume enterprises, multi-branch retail chains, and wholesale distributors:',
        ],
        bullets: [
          'Base Price: ₹499 per month (exclusive of applicable GST).',
          'Product Catalogue Limit: Up to 4,000 products.',
          'Sales Invoices Limit: Up to 2,500 sales invoices per month.',
          'Purchase Entries Limit: Up to 2,500 purchase entries per month.',
          'User Access: 1 Owner + up to 9 Staff members.',
          'Customers and Suppliers: Unlimited customer and supplier directory records.',
          'Included Additional Companies: Up to 4 free additional company creations.',
          'Included Additional Branches: Up to 5 free additional branches.',
          'GOLDNIFI AI Quota: AI fair-use unlimited access.',
          'WhatsApp Messaging Quota: WhatsApp fair-use unlimited access.',
        ],
      },
      {
        code: '6.4',
        heading: 'Binding Plan Entitlement Rules and Company Isolation',
        paragraphs: [
          'The published plan comparison page and checkout summary display the exact applicable limits for each tier. All subscription entitlements and usage counters are calculated and enforced on the backend.',
          'A company subscription applies specifically to the subscribed company and does not automatically grant paid plan quotas to every other separate company under the same owner account. Usage limits (such as monthly sales invoices, purchase entries, and product catalogue counts) remain separate per company, and unused monthly company quotas cannot be transferred to another company unless an explicit, supported platform feature permits such transfer.',
          'While customer and supplier directory records are offered without a fixed numerical cap ("unlimited") across all three plans, all usage remains subject to lawful business use and reasonable technical protection against automated abuse or denial-of-service attacks, without imposing hidden numerical limits.',
          'GOLDEN BAZAAR may revise prospective plan features or pricing for future billing cycles with appropriate advance notice, but existing active paid subscriptions will not be silently downgraded during their paid validity period.',
        ],
      },
    ],
  },
  {
    id: 'subscription-and-payments',
    aliases: ['subscription-activation-billing-and-renewal'],
    number: '07',
    titleEn: 'Subscription Activation, Billing and Renewal',
    titleHi: 'सब्सक्रिप्शन सक्रियण, बिलिंग एवं नवीनीकरण',
    contentEn: [
      'When you select a subscription plan or add-on on VYAPARRISE, the checkout screen displays the selected plan or item, billing period, base price in INR (₹), applicable GST breakdown, and total payable amount before you initiate payment.',
      'Payments are processed through integrated, RBI-compliant third-party payment gateways (such as Cashfree Payments) supporting UPI, debit/credit cards, net banking, and other enabled payment modes.',
    ],
    contentHi: [
      'भुगतान गेटवे और बैकएंड सिग्नेचर सत्यापन के बाद ही सब्सक्रिप्शन सक्रिय किया जाता है।',
    ],
    subsectionsEn: [
      {
        code: '7.1',
        heading: 'Mandatory Backend Payment Verification Rule',
        paragraphs: [
          'A subscription, company creation, branch activation, or add-on purchase is never marked as paid or activated merely because the client browser or frontend interface reports a redirect or apparent success. Paid entitlements are activated only after the payment transaction is cryptographically verified by the VYAPARRISE backend server through official payment gateway order status verification, webhook confirmation, or cryptographic signature validation.',
        ],
      },
      {
        code: '7.2',
        heading: 'Handling of Pending, Failed, and Duplicate Payments',
        paragraphs: [
          'If a payment transaction returns a pending, failed, cancelled, or unverified status, paid entitlements will not be activated. The Platform will display the accurate payment status ("Pending Verification" or "Failed") and provide a supported retry verification option or customer support escalation path. Idempotency safeguards are enforced on the backend to prevent duplicate entitlement grants for the same payment transaction.',
        ],
      },
      {
        code: '7.3',
        heading: 'Billing Cycles, Upgrades, Expiry, and Read-Only Grace Period',
        paragraphs: [
          'Subscriptions are billed in advance for the selected billing cycle (monthly or annual, as selected at checkout) and remain active until the end of the paid validity period. You may upgrade your plan at any time. Upon subscription expiry, if a 7-day read-only grace period is configured and active for your account, you may view and export your existing invoices, ledgers, and GST reports during those 7 days while new bill creation remains paused until renewal.',
          'Detailed rules governing payment receipts, subscription cancellation, and pro-rata refund calculations are set out in Policy 03 (Subscription & Payment Policy) and Policy 04 (Cancellation & Refund Policy).',
        ],
      },
    ],
  },
  {
    id: 'add-on-services-and-charges',
    number: '08',
    titleEn: 'Add-On Services and Charges',
    titleHi: 'ऐड-ऑन सेवाएं और शुल्क',
    contentEn: [
      'In addition to base subscription plans, VYAPARRISE offers three approved paid add-ons to expand your workspace capacity. All add-on prices are exclusive of applicable GST:',
    ],
    contentHi: [
      'अतिरिक्त कंपनी (₹299 एकमुश्त + GST), अतिरिक्त शाखा (₹159/माह + GST), और अतिरिक्त 100 चालान पैक (₹50 + GST) स्वीकृत ऐड-ऑन के रूप में उपलब्ध हैं।',
    ],
    subsectionsEn: [
      {
        code: '8.1',
        heading: 'A. Additional Company Add-On — ₹299 One-Time (+ applicable GST)',
        paragraphs: [
          'An Additional Company creation fee of ₹299 (one-time) plus applicable GST is charged only after your account has exhausted the free additional company creation allowance included in your eligible active subscription plan(s).',
          'Each newly created company operates as an independent business environment and requires its own active subscription plan. The one-time company creation fee (when applicable) and the new company’s recurring subscription fee are separate charges and are clearly itemized prior to payment.',
        ],
      },
      {
        code: '8.2',
        heading: 'B. Additional Branch Add-On — ₹159 per Active Branch per Month (+ applicable GST)',
        paragraphs: [
          'An Additional Branch fee of ₹159 per active branch per month plus applicable GST is charged only after your account-level shared free branch allowance is exhausted.',
          'Your shared free branch allowance is calculated on the backend across your eligible active company subscriptions. Every branch belongs to a designated parent company and inherits the operational features of that parent company.',
        ],
      },
      {
        code: '8.3',
        heading: 'C. Extra Invoice Pack — ₹50 (+ applicable GST) for 100 Additional Invoices',
        paragraphs: [
          'If a company reaches or anticipates reaching its monthly sales invoice limit, you may purchase one or more Extra Invoice Packs priced at ₹50 plus applicable GST per pack. Each pack adds 100 additional sales invoices to the selected company.',
          'The Platform tracks purchased, used, and remaining add-on invoice entitlements separately from your base monthly plan quota. Unused purchased invoice pack entitlements are preserved and are not silently reset at month-end. Purchased invoice packs apply to the designated company for which they were bought and cannot be transferred between separate companies unless an explicit transfer workflow is supported.',
        ],
      },
      {
        code: '8.4',
        heading: 'Checkout Transparency for Add-Ons',
        paragraphs: [
          'Before completing any add-on purchase, the checkout summary displays the exact add-on name, quantity, base amount, applicable GST, total payable amount, billing frequency (one-time or monthly recurring), and the specific company to which the add-on will be applied.',
        ],
      },
    ],
  },
  {
    id: 'free-trials-coupons-and-promotional-access',
    number: '09',
    titleEn: 'Free Trials, Coupons and Promotional Access',
    titleHi: 'निःशुल्क ट्रायल, कूपन और प्रमोशनल एक्सेस',
    contentEn: [
      'GOLDEN BAZAAR may from time to time offer limited-period free trials, promotional discount coupons, or administrator-granted complimentary entitlements to eligible users or businesses.',
      'All promotional coupon codes are subject to backend validation at checkout. A coupon may specify validity dates, maximum redemption counts, minimum order values, and eligible subscription plans or add-ons. Expired, revoked, or inapplicable coupons cannot be redeemed.',
    ],
    contentHi: [
      'प्रमोशनल कूपन और निःशुल्क ट्रायल बैकएंड सत्यापन और निर्धारित वैधता अवधि के अधीन हैं।',
    ],
    subsectionsEn: [
      {
        code: '9.1',
        heading: 'Administrator-Granted Complimentary Entitlements',
        paragraphs: [
          'Authorized platform administrators may grant complimentary access for subscriptions, additional company creation, additional branch slots, or invoice packs. Every complimentary or promotional entitlement is recorded with a defined quantity or duration, and free entitlements are tracked separately from paid transactions in the entitlement ledger.',
        ],
      },
      {
        code: '9.2',
        heading: 'Expiry and Prohibition on Promotional Abuse',
        paragraphs: [
          'Promotional or trial access automatically expires at the end of its stated term unless converted into a verified paid subscription. Users must not abuse, manipulate, or exploit coupon codes, referral links, or free trial mechanisms through multi-account creation or automated scripts.',
        ],
      },
    ],
  },
  {
    id: 'user-responsibilities-and-acceptable-use',
    number: '10',
    titleEn: 'User Responsibilities and Acceptable Use',
    titleHi: 'उपयोगकर्ता की जिम्मेदारियां और स्वीकार्य उपयोग',
    contentEn: [
      'You agree to use VYAPARRISE solely for legitimate, lawful commercial and retail business operations in compliance with all applicable Indian laws and regulations. In using the Platform, you must:',
    ],
    contentHi: [
      'उपयोगकर्ता को प्लेटफॉर्म का उपयोग केवल वैध व्यावसायिक उद्देश्यों और भारतीय कानूनों के अनुरूप करना होगा।',
    ],
    bulletsEn: [
      'Provide truthful, accurate, and complete business registration, contact, and tax identification details.',
      'Use the Platform strictly for lawful business operations and bona fide commercial transactions.',
      'Maintain accurate product descriptions, HSN/SAC classifications, stock quantities, and financial records.',
      'Respect role-based access permissions and ensure staff members only access modules authorized for their role.',
      'Protect account login credentials, passwords, OTPs, and branch PINs against unauthorized disclosure.',
      'Comply with all applicable Goods and Services Tax (GST), income tax, and commercial invoicing laws.',
      'Refrain from recording fraudulent transactions, sham entries, or circular billing.',
      'Never generate fake, forged, or misleading tax invoices or bills of supply.',
      'Never attempt unauthorized access to other merchant tenants, backend servers, or administrative APIs.',
      'Never upload or transmit malware, ransomware, trojans, or automated attack payloads.',
      'Never scrape, crawl, decompile, disassemble, or reverse-engineer the Platform where prohibited by law or licence.',
      'Never infringe the intellectual property, trademark, or privacy rights of GOLDEN BAZAAR or any third party.',
      'Never upload illegal, defamatory, obscene, or harmful content to product catalogues, invoice notes, or support tickets.',
      'Never access, copy, or use another business’s confidential data without explicit legal authorization.',
    ],
    subsectionsEn: [
      {
        code: '10.1',
        heading: 'Reference to Acceptable Use Policy',
        paragraphs: [
          'Detailed rules regarding prohibited conduct, security testing restrictions, and enforcement measures are governed by Policy 05 (Acceptable Use & Prohibited Activities) at /legal/acceptable-use-policy.',
        ],
      },
    ],
  },
  {
    id: 'billing-gst-invoices-and-tax-responsibilities',
    number: '11',
    titleEn: 'Billing, GST, Invoices and Tax Responsibilities',
    titleHi: 'बिलिंग, जीएसटी (GST), चालान और कर संबंधी जिम्मेदारियां',
    contentEn: [
      'VYAPARRISE provides software tools designed to assist businesses in generating invoices, calculating CGST/SGST/IGST based on user-configured parameters, and compiling informational GST summaries. All calculations and reports generated by the Platform are derived strictly from the product tax rates, state codes, registration types, and transaction details entered by you.',
      'The business user is solely responsible for verifying the accuracy and legal validity of their GSTIN, customer GSTINs, HSN/SAC codes, applicable tax percentages, place-of-supply determinations (intra-state vs. inter-state), reverse-charge flags, invoice numbering, and statutory declarations (such as Composition Scheme or Unregistered Bill of Supply rules).',
    ],
    contentHi: [
      'VYAPARRISE बिलिंग और जीएसटी गणना के लिए एक सॉफ्टवेयर उपकरण है; जीएसटीआईएन, एचएसएन कोड, कर दरों और सरकारी रिटर्न फाइलिंग की अंतिम जिम्मेदारी व्यवसाय उपयोगकर्ता की है।',
    ],
    subsectionsEn: [
      {
        code: '11.1',
        heading: 'No Substitute for a Chartered Accountant or Tax Professional',
        paragraphs: [
          'VYAPARRISE is a software automation tool and does not act as a Chartered Accountant (CA), tax practitioner, legal advisor, or authorized GST Suvidha Provider (GSP). Statutory GST return filing on the official Government GST Portal (gst.gov.in), tax remittance, e-Way Bill generation, and e-Invoicing compliance remain the sole legal responsibility of the business user unless a separately executed written agreement expressly provides otherwise. You must always review and reconcile software-generated reports with your qualified tax professional before relying on them for statutory filings.',
          'Government portal integrations (such as direct e-Invoicing IRN generation or direct e-Way Bill API submission) are not claimed as active unless explicitly implemented, configured, and enabled in your workspace.',
        ],
      },
      {
        code: '11.2',
        heading: 'Strict Separation of Merchant Business Invoices vs. VYAPARRISE Subscription Invoices',
        paragraphs: [
          'The Platform maintains a strict legal and technical separation between two distinct categories of invoices:',
        ],
        bullets: [
          'A. Merchant’s Own Business Invoices: Invoices, bills of supply, quotations, and credit/debit notes generated by a VYAPARRISE subscriber for that subscriber’s own retail or wholesale customers. For these invoices, the subscriber is the supplier of goods/services and is solely responsible for tax compliance.',
          'B. VYAPARRISE Subscription & Add-On Invoices: Invoices issued by GOLDEN BAZAAR to a VYAPARRISE customer for paid software subscriptions and approved add-ons purchased on the Platform.',
        ],
      },
      {
        code: '11.3',
        heading: 'Rules Governing GOLDEN BAZAAR Subscription Tax Invoices',
        paragraphs: [
          'For VYAPARRISE subscription and add-on purchases, GOLDEN BAZAAR (Sole Proprietorship, GSTIN: 09MSHPK3722J1Z9) is the supplier named on the applicable invoice, subject to its registered legal details. Paid tax invoices are generated and issued only after payment and supply conditions are verified by the backend. Applicable tax classifications and service accounting codes (SAC) are applied in accordance with verified tax rules confirmed prior to production billing.',
        ],
      },
    ],
  },
  {
    id: 'inventory-accounting-and-business-records',
    number: '12',
    titleEn: 'Inventory, Accounting and Business Records',
    titleHi: 'इन्वेंटरी, लेखांकन और व्यावसायिक रिकॉर्ड',
    contentEn: [
      'VYAPARRISE automatically updates your software stock ledger when sales invoices, purchase entries, sales returns, purchase returns, inter-branch stock transfers, or manual stock adjustments are saved in the workspace.',
      'You are solely responsible for entering accurate opening stock quantities, purchase costs, selling prices, and unit measurements. Because physical store inventory can be affected by shrinkage, damage, pilferage, unrecorded counter movement, or data-entry errors, physical stock on your shelves may differ from software records. You should regularly conduct physical stock audits and reconcile your inventory in the Platform.',
    ],
    contentHi: [
      'उपयोगकर्ता को भौतिक स्टॉक और सॉफ्टवेयर स्टॉक का नियमित मिलान करना चाहिए और महत्वपूर्ण व्यावसायिक रिकॉर्ड का बैकअप रखना चाहिए।',
    ],
    subsectionsEn: [
      {
        code: '12.1',
        heading: 'Reliance on User-Supplied Transactions and Backup Responsibility',
        paragraphs: [
          'All accounting summaries, Khata balances, expense reports, and estimated Profit & Loss (P&L) statements depend entirely on the completeness and accuracy of the transactions entered by you and your staff. GOLDEN BAZAAR does not independently audit or verify your underlying commercial transactions.',
          'You should regularly export and maintain independent backups of your important invoices, inventory ledgers, and accounting records, and you remain solely responsible for all commercial, pricing, credit, and inventory decisions made using Platform reports.',
        ],
      },
    ],
  },
  {
    id: 'user-data-and-data-ownership',
    number: '13',
    titleEn: 'User Data and Data Ownership',
    titleHi: 'उपयोगकर्ता डेटा और डेटा स्वामित्व',
    contentEn: [
      'As between GOLDEN BAZAAR and you, you retain all ownership rights, title, and legal interest in your business records, product catalogues, customer and supplier ledgers, invoices, financial entries, and business content uploaded or created by you in your VYAPARRISE workspace ("User Business Data"), subject to applicable law.',
      'User Business Data is never treated as the unrestricted commercial property of GOLDEN BAZAAR. By using the Platform, you grant GOLDEN BAZAAR a limited, non-exclusive license solely to host, store, process, transmit, back up, secure, and display your User Business Data as necessary to provide, maintain, and support the requested Services.',
    ],
    contentHi: [
      'आपके व्यावसायिक डेटा (उत्पाद, ग्राहक, चालान, खाता रिकॉर्ड) पर आपका पूर्ण स्वामित्व रहता है।',
    ],
    subsectionsEn: [
      {
        code: '13.1',
        heading: 'Access Controls and Third-Party Personal Data Compliance',
        paragraphs: [
          'Access to your User Business Data within the Platform is governed by authenticated sessions, tenant isolation rules, and the Role-Based Access Control (RBAC) permissions configured by the Business Owner.',
          'Where you upload or record personal data of your customers, suppliers, or employees (such as names, mobile numbers, email addresses, billing addresses, or transaction histories), you represent that you have lawful authority and required notices/consents under applicable Indian privacy and data-protection laws (including the Digital Personal Data Protection Act, 2023) to collect and process such information.',
        ],
      },
      {
        code: '13.2',
        heading: 'Privacy Policy, DPA, and Realistic Security Acknowledgement',
        paragraphs: [
          'Detailed rules regarding personal data collection, processing, and user rights are governed by Policy 02 (Privacy Policy) and Policy 09 (Data Processing Agreement). While GOLDEN BAZAAR implements industry-standard authentication, tenant isolation, and cloud security controls, no internet-connected software or cloud infrastructure can guarantee absolute security or zero risk of data loss, and you are encouraged to maintain regular external exports of critical records.',
        ],
      },
    ],
  },
  {
    id: 'software-licence-and-intellectual-property',
    number: '14',
    titleEn: 'Software Licence and Intellectual Property',
    titleHi: 'सॉफ़्टवेयर लाइसेंस और बौद्धिक संपदा अधिकार',
    contentEn: [
      'The VYAPARRISE brand name, tagline ("Har Business Ki Udaan"), logos, user interface design, source code, algorithms, database schemas, invoice template layouts, documentation, and original platform materials are protected by applicable Indian copyright, trademark, and intellectual property laws. GOLDEN BAZAAR retains all right, title, and ownership interest in and to the VYAPARRISE Platform.',
      'Subject to your compliance with these Terms and timely payment of applicable subscription fees, GOLDEN BAZAAR grants you a limited, non-exclusive, non-transferable, non-sublicensable, and revocable licence during your active subscription term to access and use the VYAPARRISE Platform solely for your internal business operations.',
    ],
    contentHi: [
      'VYAPARRISE ब्रांड, लोगो, कोड और डिज़ाइन पर GOLDEN BAZAAR का बौद्धिक संपदा अधिकार है। सब्सक्रिप्शन के तहत आपको केवल अपने व्यवसाय के उपयोग हेतु एक सीमित, गैर-हस्तांतरणीय लाइसेंस प्रदान किया जाता है।',
    ],
    subsectionsEn: [
      {
        code: '14.1',
        heading: 'Licence Restrictions and Third-Party Components',
        paragraphs: [
          'Except as expressly permitted by mandatory law or written authorization from GOLDEN BAZAAR, you must not resell, white-label, copy, reproduce, distribute, sublicense, lease, modify, create derivative works from, or commercially exploit the VYAPARRISE software or its interface.',
          'You retain full ownership of your independently owned business data, store logos, and custom content uploaded to your workspace. Open-source and third-party software libraries integrated into the Platform remain subject to their respective licence terms. Further intellectual property terms are set out in Policy 06 (Software Licence & Intellectual Property) at /legal/software-licence-ip-policy.',
        ],
      },
    ],
  },
  {
    id: 'goldnifi-ai-and-automated-suggestions',
    number: '15',
    titleEn: 'GOLDNIFI AI and Automated Suggestions',
    titleHi: 'GOLDNIFI AI और स्वचालित सुझावों की सीमाएं',
    contentEn: [
      'VYAPARRISE includes optional AI-powered business assistance through GOLDNIFI AI (and ShopMate AI features), which may generate sales summaries, inventory reorder suggestions, low-stock alerts, draft analysis, and operational insights based on your workspace context.',
      'Because artificial intelligence models generate responses probabilistically, AI outputs may occasionally be incomplete, inaccurate, outdated, or unsuitable for your specific business circumstances. GOLDEN BAZAAR does not promise or warrant that GOLDNIFI AI outputs are always error-free or accurate.',
    ],
    contentHi: [
      'GOLDNIFI AI द्वारा दिए गए व्यावसायिक सुझाव केवल सूचनात्मक सहायता के लिए हैं; यह किसी चार्टर्ड अकाउंटेंट या कानूनी सलाहकार का विकल्प नहीं है।',
    ],
    subsectionsEn: [
      {
        code: '15.1',
        heading: 'Human Verification Required and No Professional Advice',
        paragraphs: [
          'You must independently review and verify any AI-generated figure, reorder quantity, tax observation, or business suggestion against your actual records before acting upon it. GOLDNIFI AI outputs must never be treated as a substitute for qualified legal, tax, Chartered Accountant, financial, or audit advice, and you remain solely responsible for any business actions taken based on AI assistance.',
        ],
      },
      {
        code: '15.2',
        heading: 'Plan Quotas and Privacy of AI Prompts',
        paragraphs: [
          'Access to GOLDNIFI AI and monthly request allowances depend on your active subscription plan (such as 100 AI requests/month on Professional and fair-use unlimited on Business). Workspace prompts sent to the AI assistant are processed in accordance with Policy 02 (Privacy Policy) and Policy 07 (GST, Accounting & AI Disclaimer).',
        ],
      },
    ],
  },
  {
    id: 'third-party-services-and-integrations',
    number: '16',
    titleEn: 'Third-Party Services and Integrations',
    titleHi: 'तृतीय-पक्ष सेवाएं और एकीकरण (Integrations)',
    contentEn: [
      'Certain features of VYAPARRISE rely on infrastructure, APIs, or services provided by independent third-party providers. Depending on the features configured and enabled in your workspace, these third-party services may include:',
    ],
    contentHi: [
      'क्लाउड डेटाबेस (Firebase), भुगतान गेटवे (Cashfree), व्हाट्सएप और एआई सुविधाएं तृतीय-पक्ष सेवा प्रदाताओं की उपलब्धता और नियमों पर निर्भर करती हैं।',
    ],
    bulletsEn: [
      'Google Firebase (Cloud Firestore, Realtime Database, and Authentication infrastructure).',
      'Payment Gateways (such as Cashfree Payments for UPI, cards, and net banking processing).',
      'Official WhatsApp Business Platform / Business Solution Providers (BSPs) or user-initiated WhatsApp dispatch links.',
      'Email / SMTP delivery providers for invoice and notification dispatch.',
      'Google Gemini AI model APIs powering GOLDNIFI AI assistance.',
      'Device operating systems, web browsers, and mobile application distribution platforms.',
    ],
    subsectionsEn: [
      {
        code: '16.1',
        heading: 'Third-Party Terms and Availability',
        paragraphs: [
          'Independent third-party services are governed by their own respective terms of service and privacy policies. Because GOLDEN BAZAAR does not control external third-party infrastructure, any outage, latency, API change, or policy restriction by a third-party provider may affect the corresponding connected functionality within VYAPARRISE. When using connected integrations (such as WhatsApp messaging or payment links), you must comply with the applicable rules of those third-party platforms. No external integration is represented as active unless it is actually configured and enabled in the Platform.',
        ],
      },
    ],
  },
  {
    id: 'service-availability-maintenance-and-technical-issues',
    number: '17',
    titleEn: 'Service Availability, Maintenance and Technical Issues',
    titleHi: 'सेवा उपलब्धता, रखरखाव और तकनीकी समस्याएं',
    contentEn: [
      'GOLDEN BAZAAR strives to maintain reliable, high-availability access to the VYAPARRISE Platform. However, software and cloud services are inherently subject to technical contingencies, and uninterrupted or error-free availability cannot be guaranteed. No fixed uptime percentage or financial service-level agreement (SLA) guarantee is promised under these Terms.',
      'Access to the Platform may be temporarily suspended, degraded, or limited during scheduled system maintenance, feature upgrades, database migrations, emergency security patching, or unforeseen technical issues. Furthermore, your local internet connectivity, device hardware, browser compatibility, and upstream cloud/telecom infrastructure can directly affect your ability to access the Platform.',
    ],
    contentHi: [
      'GOLDEN BAZAAR विश्वसनीय सेवा उपलब्ध कराने का प्रयास करता है, किंतु रखरखाव, सुरक्षा अपडेट या इंटरनेट बाधाओं के कारण सेवा अस्थायी रूप से प्रभावित हो सकती है।',
    ],
    subsectionsEn: [
      {
        code: '17.1',
        heading: 'Offline Resilience Cache and Sync Verification',
        paragraphs: [
          'Where local browser caching or offline draft resilience is enabled in your workspace, changes recorded during a temporary internet disconnection are queued locally on your device until cloud connectivity is restored. Offline functionality has inherent synchronization limitations (for example, multi-device stock conflicts or cleared browser storage before sync completes). You are responsible for verifying that pending offline changes have successfully synchronized to the cloud before clearing browser data or switching devices. Detailed availability and maintenance rules are covered in Policy 11 (Service Availability & Maintenance Policy) at /legal/service-availability-policy.',
        ],
      },
    ],
  },
  {
    id: 'account-suspension-restriction-and-termination',
    number: '18',
    titleEn: 'Account Suspension, Restriction and Termination',
    titleHi: 'खाता निलंबन, प्रतिबंध और समाप्ति',
    contentEn: [
      'GOLDEN BAZAAR reserves the right to temporarily restrict, suspend, or terminate access to an account, company, or branch workspace where reasonably necessary to protect the Platform, other users, or legal compliance, including in the following circumstances:',
    ],
    contentHi: [
      'धोखाधड़ी, अवैध उपयोग, सुरक्षा जोखिम या शर्तों के गंभीर उल्लंघन की स्थिति में खाते को आनुपातिक रूप से प्रतिबंधित या निलंबित किया जा सकता है।',
    ],
    bulletsEn: [
      'Suspected financial fraud, payment chargeback abuse, or forged tax invoice generation.',
      'Unauthorized access attempts, credential stuffing, or cross-tenant data probing.',
      'Material violation of these Terms or the Acceptable Use Policy.',
      'Use of the Platform for illegal trade, prohibited goods, or unlawful activities.',
      'Non-payment of verified subscription fees or expiration of the paid subscription and applicable read-only grace period.',
      'Imminent security risks, malware transmission, or denial-of-service behavior.',
      'Valid orders or directions from a court, tax authority, law enforcement agency, or regulatory body in India.',
      'Repeated abuse of messaging quotas, promotional systems, or platform support channels.',
    ],
    subsectionsEn: [
      {
        code: '18.1',
        heading: 'Proportionate Action, Notice, and Review Process',
        paragraphs: [
          'Any restriction or suspension applied by GOLDEN BAZAAR will be proportionate to the severity and nature of the issue. Where reasonably practicable and legally permissible, we will provide notice to the registered account owner and an opportunity to clarify or remedy the issue before permanent termination. Immediate restriction without prior notice may be applied where necessary to prevent ongoing security breaches, data compromise, or legal violations. Affected users may contact the support or grievance desk to request a review of an account restriction.',
        ],
      },
      {
        code: '18.2',
        heading: 'Protection of Historical Records Upon Subscription Expiry',
        paragraphs: [
          'The expiration of a paid subscription pauses premium creation entitlements (subject to the configured 7-day read-only grace period) but does not automatically authorize immediate deletion of your historical business records. Data retention, export eligibility, and account deletion timelines follow applicable law and Policy 02 (Privacy Policy), without any promise of indefinite free cloud storage for abandoned accounts.',
        ],
      },
    ],
  },
  {
    id: 'data-export-retention-and-account-closure',
    number: '19',
    titleEn: 'Data Export, Retention and Account Closure',
    titleHi: 'डेटा निर्यात (Export), प्रतिधारण और खाता बंद करना',
    contentEn: [
      'VYAPARRISE provides data export tools (such as JSON workspace snapshots, CSV ledger exports, and printable PDF invoices/reports) according to your platform configuration and subscription status. We strongly advise you to export and verify your complete business records prior to initiating account closure or allowing a subscription to lapse permanently.',
      'When a Business Owner initiates an Account Deletion request from Settings, the account enters a 30-day scheduled deletion window. If no login or restoration activity occurs within 30 continuous days from the deletion request, the account is scheduled for permanent closure.',
    ],
    contentHi: [
      'खाता बंद करने से पहले उपयोगकर्ता को अपने डेटा का JSON/CSV/PDF निर्यात कर लेना चाहिए। वैधानिक कर और लेखा रिकॉर्ड कानून द्वारा आवश्यक अवधि तक सुरक्षित रखे जा सकते हैं।',
    ],
    subsectionsEn: [
      {
        code: '19.1',
        heading: 'Statutory Record Retention and Non-Deletion on Quota Limits',
        paragraphs: [
          'Closing an account or requesting deletion does not mean that every transaction record can be instantaneously erased where retention is mandated by Indian tax, GST, accounting, or cybersecurity laws, or where records must be preserved for fraud prevention, payment reconciliation, or legal dispute resolution.',
          'Furthermore, VYAPARRISE will never silently delete your existing historical sales invoices, purchase bills, or financial records merely because your company reaches its monthly invoice or product usage quota.',
        ],
      },
    ],
  },
  {
    id: 'limitation-of-liability',
    number: '20',
    titleEn: 'Limitation of Liability',
    titleHi: 'दायित्व की सीमा (Limitation of Liability)',
    contentEn: [
      'To the maximum extent permitted by applicable Indian law, VYAPARRISE is provided as a business management software tool, and GOLDEN BAZAAR does not independently verify, audit, or guarantee the commercial, accounting, or tax accuracy of user-entered business records, product tax rates, inventory counts, or generated GST reports.',
      'GOLDEN BAZAAR shall not be liable for any commercial losses, tax penalties, interest assessments, inventory discrepancies, or business decisions resulting from your reliance on unverified software reports, user data-entry errors, or probabilistic GOLDNIFI AI suggestions, nor for service interruptions caused by upstream cloud providers, payment gateways, telecom networks, or force majeure events beyond our reasonable control.',
    ],
    contentHi: [
      'लागू कानून द्वारा अनुमत सीमा तक, GOLDEN BAZAAR उपयोगकर्ता द्वारा दर्ज किए गए डेटा की त्रुटियों, अप्रमाणित रिपोर्टों या तृतीय-पक्ष सेवा बाधाओं से होने वाले अप्रत्यक्ष नुकसान के लिए उत्तरदायी नहीं होगा।',
    ],
    subsectionsEn: [
      {
        code: '20.1',
        heading: 'Exclusion of Indirect Damages and Cap on Aggregate Liability',
        paragraphs: [
          'To the extent permitted by applicable law, GOLDEN BAZAAR shall not be liable for any indirect, incidental, special, consequential, or punitive damages, or for loss of profits, goodwill, or anticipated savings. Where legal liability is established and cannot be excluded, GOLDEN BAZAAR’s total aggregate liability arising out of or relating to the Services or these Terms shall not exceed the total subscription and add-on fees actually paid by you to GOLDEN BAZAAR for the specific affected company workspace during the three (3) months immediately preceding the event giving rise to the claim.',
        ],
      },
      {
        code: '20.2',
        heading: 'Preservation of Non-Excludable Statutory Rights',
        paragraphs: [
          'Nothing in these Terms excludes, restricts, or modifies any liability, warranty, or right that cannot be excluded or restricted under applicable Indian law, including mandatory statutory consumer rights or liability arising from proven fraud or wilful misconduct.',
        ],
      },
    ],
  },
  {
    id: 'indemnification',
    number: '21',
    titleEn: 'Indemnification',
    titleHi: 'क्षतिपूर्ति (Indemnification)',
    contentEn: [
      'To the extent permitted by applicable law, you agree to defend, indemnify, and hold harmless GOLDEN BAZAAR, its proprietor, business unit (VYAPARRISE), employees, and authorized representatives from and against reasonable third-party claims, regulatory penalties, damages, and direct legal expenses arising directly out of:',
    ],
    contentHi: [
      'लागू कानून द्वारा अनुमत सीमा तक, उपयोगकर्ता अपने अवैध उपयोग, फर्जी चालान या तृतीय-पक्ष अधिकारों के उल्लंघन से उत्पन्न दावों के लिए GOLDEN BAZAAR को क्षतिपूर्ति करने के लिए सहमत है।',
    ],
    bulletsEn: [
      'Your unlawful or unauthorized use of the VYAPARRISE Platform.',
      'Your generation or issuance of fraudulent, fake, or non-compliant tax invoices or GST filings.',
      'Your infringement or misappropriation of any third-party intellectual property, trademark, or privacy rights (including unlawful processing of customer or employee personal data).',
      'Your fraudulent, deceptive, or illegal commercial activities.',
      'Your material breach of these Terms & Conditions.',
    ],
    subsectionsEn: [
      {
        code: '21.1',
        heading: 'Procedural Safeguards for Indemnification Claims',
        paragraphs: [
          'Your indemnification obligations under this section are subject to GOLDEN BAZAAR: (a) providing you with prompt written notice of any such third-party claim; (b) permitting you to participate in and reasonably cooperate in the defence or settlement of the claim; and (c) not settling any claim that imposes a financial obligation or admission of fault on you without your prior consent (not to be unreasonably withheld). This clause does not apply to the extent a claim arises directly from GOLDEN BAZAAR’s own gross negligence, fraud, or wilful misconduct.',
        ],
      },
    ],
  },
  {
    id: 'changes-to-these-terms',
    number: '22',
    titleEn: 'Changes to These Terms',
    titleHi: 'इन नियमों एवं शर्तों में परिवर्तन',
    contentEn: [
      'GOLDEN BAZAAR may revise or update these Terms & Conditions from time to time to reflect new software features, subscription or add-on enhancements, security improvements, or changes in applicable Indian laws and regulatory requirements.',
      'Every published update to these Terms is assigned a unique version number, an explicit effective date, and a true publication/update date, and all previous published versions are archived and preserved in the Platform’s Policy Version History so that users are never shown a misleading or backdated update timestamp.',
    ],
    contentHi: [
      'GOLDEN BAZAAR समय-समय पर इन शर्तों को अपडेट कर सकता है। प्रत्येक प्रकाशित संस्करण का एक स्पष्ट वर्ज़न नंबर और प्रभावी तिथि होगी तथा पुराने संस्करण इतिहास में सुरक्षित रहेंगे।',
    ],
    subsectionsEn: [
      {
        code: '22.1',
        heading: 'Notice of Material Changes and Renewed Acceptance',
        paragraphs: [
          'When material changes are made to these Terms, GOLDEN BAZAAR will notify registered users through an in-app notice, dashboard banner, or registered contact channel. Where fresh affirmative acceptance is legally or operationally required for a material policy revision, the Platform will display a clear update notice with links to the new version and record your renewed acceptance separately while preserving your historical consent audit trail. Continuing use alone will not be treated as valid consent in any situation where applicable law requires explicit affirmative consent.',
        ],
      },
    ],
  },
  {
    id: 'governing-law-and-dispute-resolution',
    number: '23',
    titleEn: 'Governing Law and Dispute Resolution',
    titleHi: 'शासी कानून और विवाद समाधान',
    contentEn: [
      'These Terms & Conditions, and any relationship, transaction, or dispute arising out of or relating to VYAPARRISE or GOLDEN BAZAAR, shall be governed by and construed in accordance with the laws of India.',
      'Before initiating formal legal proceedings, the parties agree to first attempt in good faith to resolve any concern, billing discrepancy, or dispute amicably by submitting a formal ticket or notice through the official VYAPARRISE Support and Grievance Redressal Desk.',
    ],
    contentHi: [
      'ये नियम एवं शर्तें भारत के कानूनों द्वारा शासित हैं। किसी भी विवाद को पहले आधिकारिक शिकायत निवारण प्रक्रिया के माध्यम से सुलझाने का प्रयास किया जाएगा।',
    ],
    subsectionsEn: [
      {
        code: '23.1',
        heading: 'Judicial Jurisdiction and Preservation of Statutory Rights',
        paragraphs: [
          'If a dispute cannot be resolved amicably through the official support and grievance redressal process within a reasonable period, either party may submit the dispute to a competent court of law in India having appropriate jurisdiction. Subject to confirmation by legal review of its validity and appropriateness for the transaction, the courts at Kanpur, Uttar Pradesh, India may exercise jurisdiction.',
          'Nothing in this governing law or jurisdiction clause deprives, waives, or restricts any user’s mandatory statutory rights or remedies under applicable Indian consumer protection or data protection laws.',
        ],
      },
    ],
  },
  {
    id: 'contact-and-grievance-information',
    number: '24',
    titleEn: 'Contact and Grievance Information',
    titleHi: 'संपर्क एवं शिकायत निवारण जानकारी',
    contentEn: [
      'For any questions regarding these Terms & Conditions, subscription billing inquiries, account notices, or formal grievances, please refer to the verified business identity and official contact channels of GOLDEN BAZAAR below. Unverified or unconfigured contact fields are withheld from public display until verified in platform administration settings.',
    ],
    contentHi: [
      'इन नियमों एवं शर्तों या किसी शिकायत के संबंध में नीचे दिए गए GOLDEN BAZAAR के सत्यापित विवरणों और आधिकारिक सहायता केंद्र के माध्यम से संपर्क करें।',
    ],
    subsectionsEn: [
      {
        code: '24.1',
        heading: 'Verified Contracting Business Identity',
        paragraphs: [
          'Business / Proprietor Name: GOLDEN BAZAAR (Sole Proprietorship) | Platform Brand: VYAPARRISE ("Har Business Ki Udaan") | Business Unit: VYAPARRISE is a business unit of GOLDEN BAZAAR | GSTIN: 09MSHPK3722J1Z9 | Country: India | Currency: INR (₹) | Default Timezone: Asia/Kolkata.',
        ],
      },
    ],
  },
];

// ============================================================================
// ALL 11 LEGAL POLICY REGISTRY (ONLY POLICY 01 IS PUBLISHED IN THIS TASK)
// ============================================================================
export const ALL_LEGAL_POLICY_DOCUMENTS: LegalPolicyDocument[] = [
  {
    id: 'terms_and_conditions',
    docNumber: 1,
    policyNumberFormatted: '01',
    urlPath: '/legal/terms-and-conditions',
    isPublished: true,
    status: 'Published',
    shortTitleEn: 'Terms & Conditions',
    shortTitleHi: 'नियम एवं शर्तें (Terms & Conditions)',
    fullTitleEn: 'TERMS & CONDITIONS',
    fullTitleHi: 'नियम एवं शर्तें (TERMS & CONDITIONS)',
    summaryEn:
      'Please read these Terms & Conditions carefully before creating an account or using the VYAPARRISE platform.',
    summaryHi:
      'कृपया VYAPARRISE प्लेटफॉर्म पर खाता बनाने या उपयोग करने से पहले इन नियमों एवं शर्तों को ध्यानपूर्वक पढ़ें।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Core Agreement',
    sections: TERMS_AND_CONDITIONS_SECTIONS,
  },
  {
    id: 'privacy_policy',
    docNumber: 2,
    policyNumberFormatted: '02',
    urlPath: '/legal/privacy-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Privacy Policy',
    shortTitleHi: 'गोपनीयता नीति (Privacy Policy)',
    fullTitleEn: 'PRIVACY POLICY',
    fullTitleHi: 'गोपनीयता नीति (PRIVACY POLICY)',
    summaryEn: 'Policy 02 – Privacy Policy is scheduled for separate publication.',
    summaryHi: 'नीति 02 – गोपनीयता नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Privacy & Data',
    sections: [],
  },
  {
    id: 'subscription_and_payment_policy',
    docNumber: 3,
    policyNumberFormatted: '03',
    urlPath: '/legal/subscription-payment-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Subscription & Payment Policy',
    shortTitleHi: 'सब्सक्रिप्शन एवं भुगतान नीति',
    fullTitleEn: 'SUBSCRIPTION & PAYMENT POLICY',
    fullTitleHi: 'सब्सक्रिप्शन एवं भुगतान नीति',
    summaryEn: 'Policy 03 – Subscription & Payment Policy is scheduled for separate publication.',
    summaryHi: 'नीति 03 – सब्सक्रिप्शन एवं भुगतान नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Billing & Refunds',
    sections: [],
  },
  {
    id: 'cancellation_and_refund_policy',
    docNumber: 4,
    policyNumberFormatted: '04',
    urlPath: '/legal/cancellation-refund-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Cancellation & Refund Policy',
    shortTitleHi: 'रद्दीकरण एवं रिफंड नीति',
    fullTitleEn: 'CANCELLATION & REFUND POLICY',
    fullTitleHi: 'रद्दीकरण एवं रिफंड नीति',
    summaryEn: 'Policy 04 – Cancellation & Refund Policy is scheduled for separate publication.',
    summaryHi: 'नीति 04 – रद्दीकरण एवं रिफंड नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Billing & Refunds',
    sections: [],
  },
  {
    id: 'acceptable_use_policy',
    docNumber: 5,
    policyNumberFormatted: '05',
    urlPath: '/legal/acceptable-use-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Acceptable Use & Prohibited Activities',
    shortTitleHi: 'स्वीकार्य उपयोग एवं निषिद्ध गतिविधियां',
    fullTitleEn: 'ACCEPTABLE USE & PROHIBITED ACTIVITIES',
    fullTitleHi: 'स्वीकार्य उपयोग एवं निषिद्ध गतिविधियां',
    summaryEn: 'Policy 05 – Acceptable Use & Prohibited Activities is scheduled for separate publication.',
    summaryHi: 'नीति 05 – स्वीकार्य उपयोग एवं निषिद्ध गतिविधियां अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Compliance & Operations',
    sections: [],
  },
  {
    id: 'software_licence_and_ip_policy',
    docNumber: 6,
    policyNumberFormatted: '06',
    urlPath: '/legal/software-licence-ip-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Software Licence & Intellectual Property',
    shortTitleHi: 'सॉफ़्टवेयर लाइसेंस एवं बौद्धिक संपदा',
    fullTitleEn: 'SOFTWARE LICENCE & INTELLECTUAL PROPERTY',
    fullTitleHi: 'सॉफ़्टवेयर लाइसेंस एवं बौद्धिक संपदा',
    summaryEn: 'Policy 06 – Software Licence & Intellectual Property is scheduled for separate publication.',
    summaryHi: 'नीति 06 – सॉफ़्टवेयर लाइसेंस एवं बौद्धिक संपदा अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Core Agreement',
    sections: [],
  },
  {
    id: 'gst_accounting_and_ai_disclaimer',
    docNumber: 7,
    policyNumberFormatted: '07',
    urlPath: '/legal/gst-accounting-ai-disclaimer',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'GST, Accounting & AI Disclaimer',
    shortTitleHi: 'जीएसटी, लेखांकन एवं एआई अस्वीकरण',
    fullTitleEn: 'GST, ACCOUNTING & AI DISCLAIMER',
    fullTitleHi: 'जीएसटी, लेखांकन एवं एआई अस्वीकरण',
    summaryEn: 'Policy 07 – GST, Accounting & AI Disclaimer is scheduled for separate publication.',
    summaryHi: 'नीति 07 – जीएसटी, लेखांकन एवं एआई अस्वीकरण अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Compliance & Operations',
    sections: [],
  },
  {
    id: 'contact_and_grievance_policy',
    docNumber: 8,
    policyNumberFormatted: '08',
    urlPath: '/legal/grievance-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Contact & Grievance Redressal Policy',
    shortTitleHi: 'संपर्क एवं शिकायत निवारण नीति',
    fullTitleEn: 'CONTACT & GRIEVANCE REDRESSAL POLICY',
    fullTitleHi: 'संपर्क एवं शिकायत निवारण नीति',
    summaryEn: 'Policy 08 – Contact & Grievance Redressal Policy is scheduled for separate publication.',
    summaryHi: 'नीति 08 – संपर्क एवं शिकायत निवारण नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Compliance & Operations',
    sections: [],
  },
  {
    id: 'data_processing_agreement',
    docNumber: 9,
    policyNumberFormatted: '09',
    urlPath: '/legal/data-processing-agreement',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Data Processing Agreement',
    shortTitleHi: 'डेटा प्रोसेसिंग समझौता (DPA)',
    fullTitleEn: 'DATA PROCESSING AGREEMENT',
    fullTitleHi: 'डेटा प्रोसेसिंग समझौता (DPA)',
    summaryEn: 'Policy 09 – Data Processing Agreement is scheduled for separate publication.',
    summaryHi: 'नीति 09 – डेटा प्रोसेसिंग समझौता अलग से प्रकाशित किया जाएगा।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Privacy & Data',
    sections: [],
  },
  {
    id: 'cookie_and_local_storage_policy',
    docNumber: 10,
    policyNumberFormatted: '10',
    urlPath: '/legal/cookie-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Cookie Policy',
    shortTitleHi: 'कुकी नीति (Cookie Policy)',
    fullTitleEn: 'COOKIE POLICY',
    fullTitleHi: 'कुकी नीति (COOKIE POLICY)',
    summaryEn: 'Policy 10 – Cookie Policy is scheduled for separate publication.',
    summaryHi: 'नीति 10 – कुकी नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Privacy & Data',
    sections: [],
  },
  {
    id: 'service_availability_and_maintenance_policy',
    docNumber: 11,
    policyNumberFormatted: '11',
    urlPath: '/legal/service-availability-policy',
    isPublished: false,
    status: 'Draft',
    shortTitleEn: 'Service Availability & Maintenance Policy',
    shortTitleHi: 'सेवा उपलब्धता एवं रखरखाव नीति',
    fullTitleEn: 'SERVICE AVAILABILITY & MAINTENANCE POLICY',
    fullTitleHi: 'सेवा उपलब्धता एवं रखरखाव नीति',
    summaryEn: 'Policy 11 – Service Availability & Maintenance Policy is scheduled for separate publication.',
    summaryHi: 'नीति 11 – सेवा उपलब्धता एवं रखरखाव नीति अलग से प्रकाशित की जाएगी।',
    version: CURRENT_LEGAL_POLICY_VERSION,
    effectiveDate: CURRENT_LEGAL_EFFECTIVE_DATE,
    lastUpdatedDate: CURRENT_LEGAL_LAST_UPDATED,
    applicableRegion: 'India',
    category: 'Compliance & Operations',
    sections: [],
  },
];

export interface LegalPolicyRouteConfig {
  path: string;
  policyId: LegalPolicyId;
  policyNumber: string;
  title: string;
  isPublished: boolean;
}

export const LEGAL_POLICY_ROUTES: readonly LegalPolicyRouteConfig[] = [
  {
    path: '/legal/terms-and-conditions',
    policyId: 'terms_and_conditions',
    policyNumber: '01',
    title: 'Terms & Conditions',
    isPublished: true,
  },
  {
    path: '/legal/privacy-policy',
    policyId: 'privacy_policy',
    policyNumber: '02',
    title: 'Privacy Policy',
    isPublished: false,
  },
  {
    path: '/legal/subscription-payment-policy',
    policyId: 'subscription_and_payment_policy',
    policyNumber: '03',
    title: 'Subscription & Payment Policy',
    isPublished: false,
  },
  {
    path: '/legal/cancellation-refund-policy',
    policyId: 'cancellation_and_refund_policy',
    policyNumber: '04',
    title: 'Cancellation & Refund Policy',
    isPublished: false,
  },
  {
    path: '/legal/acceptable-use-policy',
    policyId: 'acceptable_use_policy',
    policyNumber: '05',
    title: 'Acceptable Use & Prohibited Activities',
    isPublished: false,
  },
  {
    path: '/legal/software-licence-ip-policy',
    policyId: 'software_licence_and_ip_policy',
    policyNumber: '06',
    title: 'Software Licence & Intellectual Property',
    isPublished: false,
  },
  {
    path: '/legal/gst-accounting-ai-disclaimer',
    policyId: 'gst_accounting_and_ai_disclaimer',
    policyNumber: '07',
    title: 'GST, Accounting & AI Disclaimer',
    isPublished: false,
  },
  {
    path: '/legal/grievance-policy',
    policyId: 'contact_and_grievance_policy',
    policyNumber: '08',
    title: 'Contact & Grievance Redressal Policy',
    isPublished: false,
  },
  {
    path: '/legal/data-processing-agreement',
    policyId: 'data_processing_agreement',
    policyNumber: '09',
    title: 'Data Processing Agreement',
    isPublished: false,
  },
  {
    path: '/legal/cookie-policy',
    policyId: 'cookie_and_local_storage_policy',
    policyNumber: '10',
    title: 'Cookie Policy',
    isPublished: false,
  },
  {
    path: '/legal/service-availability-policy',
    policyId: 'service_availability_and_maintenance_policy',
    policyNumber: '11',
    title: 'Service Availability & Maintenance Policy',
    isPublished: false,
  },
] as const;

export function getLegalPolicyById(policyId: LegalPolicyId): LegalPolicyDocument {
  return (
    ALL_LEGAL_POLICY_DOCUMENTS.find((doc) => doc.id === policyId) ||
    ALL_LEGAL_POLICY_DOCUMENTS[0]
  );
}

export function resolveLegalPolicyFromPathname(pathname: string): {
  isLegalRoute: boolean;
  isDirectoryIndex: boolean;
  isUnknownLegalRoute?: boolean;
  routeView: 'terms_functional' | 'unpublished_policy' | 'directory_index' | 'none';
  policy: LegalPolicyDocument;
} {
  const cleanPath = ((pathname || '').replace(/\/+$/, '') || '/').toLowerCase();

  if (cleanPath === '/legal' || cleanPath === '/legal/policies') {
    return {
      isLegalRoute: true,
      isDirectoryIndex: true,
      routeView: 'directory_index',
      policy: ALL_LEGAL_POLICY_DOCUMENTS[0],
    };
  }

  // Explicit 11-Policy Route Skeleton Switch
  switch (cleanPath) {
    case '/legal/terms-and-conditions': {
      const policy = getLegalPolicyById('terms_and_conditions');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'terms_functional',
        policy,
      };
    }
    case '/legal/privacy-policy': {
      const policy = getLegalPolicyById('privacy_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/subscription-payment-policy': {
      const policy = getLegalPolicyById('subscription_and_payment_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/cancellation-refund-policy': {
      const policy = getLegalPolicyById('cancellation_and_refund_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/acceptable-use-policy': {
      const policy = getLegalPolicyById('acceptable_use_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/software-licence-ip-policy': {
      const policy = getLegalPolicyById('software_licence_and_ip_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/gst-accounting-ai-disclaimer': {
      const policy = getLegalPolicyById('gst_accounting_and_ai_disclaimer');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/grievance-policy': {
      const policy = getLegalPolicyById('contact_and_grievance_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/data-processing-agreement': {
      const policy = getLegalPolicyById('data_processing_agreement');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/cookie-policy': {
      const policy = getLegalPolicyById('cookie_and_local_storage_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    case '/legal/service-availability-policy': {
      const policy = getLegalPolicyById('service_availability_and_maintenance_policy');
      return {
        isLegalRoute: true,
        isDirectoryIndex: false,
        routeView: 'unpublished_policy',
        policy,
      };
    }
    default: {
      if (cleanPath.startsWith('/legal/')) {
        return {
          isLegalRoute: true,
          isDirectoryIndex: false,
          isUnknownLegalRoute: true,
          routeView: 'unpublished_policy',
          policy: ALL_LEGAL_POLICY_DOCUMENTS[1],
        };
      }
      return {
        isLegalRoute: false,
        isDirectoryIndex: false,
        routeView: 'none',
        policy: ALL_LEGAL_POLICY_DOCUMENTS[0],
      };
    }
  }
}

