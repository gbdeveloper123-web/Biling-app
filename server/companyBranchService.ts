import crypto from 'crypto';
import {
  CompanyRecord,
  BranchRecord,
  AccountEntitlementSummary,
  BranchStockItem,
  BranchStockMovementRecord,
  StockTransferRecord,
  CompanyBranchPaymentRecord,
  CompanyBranchActivityLog,
  CompanyStaffMembership,
  CompanyPlanId,
  CompanyPermissionAction,
  StockTransferStatus,
  PaymentLineItem,
} from '../src/types/companyBranch';

const BRANCH_PIN_SALT = 'vyaparrise_branch_pin_salt_2026_v1';

export function hashBranchPin(pin: string): string {
  return crypto
    .createHmac('sha256', BRANCH_PIN_SALT)
    .update(String(pin).trim())
    .digest('hex');
}

// Server-only encrypted/hashed PIN store (never sent in bootstrap responses)
const branchPinHashesStore: Map<string, string> = new Map([
  ['br_kan_001', hashBranchPin('101001')],
  ['br_lko_002', hashBranchPin('202002')],
  ['br_del_003', hashBranchPin('303003')],
  ['br_01_main', hashBranchPin('482910')],
  ['br_01_andheri', hashBranchPin('739204')],
  ['br_01_bhiwandi', hashBranchPin('615839')],
]);

export function normalizeBranchCode(rawCode: string): string {
  return String(rawCode || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/[^A-Z0-9-_]/g, '');
}

export function suggestBranchCodeForCompany(
  companyId: string,
  branchName: string,
  city?: string
): string {
  const source = (city || branchName || 'BRN').trim().toUpperCase();
  const cityPrefixMap: Record<string, string> = {
    KANPUR: 'KAN',
    LUCKNOW: 'LKO',
    DELHI: 'DEL',
    'NEW DELHI': 'DEL',
    MUMBAI: 'MUM',
    PUNE: 'PUN',
    NOIDA: 'NOI',
    VARANASI: 'VNS',
    AGRA: 'AGR',
    JAIPUR: 'JAI',
    BENGALURU: 'BLR',
    HYDERABAD: 'HYD',
  };
  let prefix = cityPrefixMap[source];
  if (!prefix) {
    for (const [k, v] of Object.entries(cityPrefixMap)) {
      if (branchName.toUpperCase().includes(k) || (city && city.toUpperCase().includes(k))) {
        prefix = v;
        break;
      }
    }
  }
  if (!prefix) {
    const lettersOnly = source.replace(/[^A-Z]/g, '');
    prefix = (lettersOnly.slice(0, 3) || 'BRN').padEnd(3, 'X');
  }

  const companyBranches = branchesStore.filter((b) => b.companyId === companyId);
  for (let seq = 1; seq <= 999; seq++) {
    const candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
    const exists = companyBranches.some(
      (b) => normalizeBranchCode(b.branchCode) === candidate
    );
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString().slice(-3)}`;
}

export function generateUniqueBranchPin(): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = String(crypto.randomInt(100000, 999999));
    const candidateHash = hashBranchPin(candidate);
    let collision = false;
    for (const existingHash of branchPinHashesStore.values()) {
      if (existingHash === candidateHash) {
        collision = true;
        break;
      }
    }
    if (!collision) return candidate;
  }
  return String(crypto.randomInt(100000, 999999));
}

// ============================================================================
// CONFIRMED PLAN SPECIFICATIONS (SECTION 4)
// All prices are exclusive of 18% GST
// ============================================================================
export const CONFIRMED_COMPANY_PLANS: Record<
  CompanyPlanId,
  {
    id: CompanyPlanId;
    name: string;
    monthlyPrice: number;
    yearlyPrice: number; // 10 months pay + 2 months free
    ownerCount: number;
    staffLimit: number;
    productsLimit: number;
    invoicesPerMonth: number;
    purchasesPerMonth: number;
    freeAdditionalCompanies: number;
    freeAdditionalBranches: number;
    aiRequestsPerMonth: number; // -1 = Fair-use Unlimited
    whatsappPerDay: number; // -1 = Fair-use Unlimited
    features: string[];
  }
> = {
  starter: {
    id: 'starter',
    name: 'Starter Plan',
    monthlyPrice: 120,
    yearlyPrice: 1200,
    ownerCount: 1,
    staffLimit: 0,
    productsLimit: 600,
    invoicesPerMonth: 200,
    purchasesPerMonth: 200,
    freeAdditionalCompanies: 0,
    freeAdditionalBranches: 0,
    aiRequestsPerMonth: 0,
    whatsappPerDay: 0,
    features: [
      '1 Company Included',
      '1 Owner Account (0 Staff)',
      '600 Products Catalogue',
      '200 Sales Invoices / month',
      '200 Purchase Entries / month',
      'Unlimited Customers & Suppliers',
      '1 Primary Branch (0 Free Extra Branches)',
      'GST Billing, Barcode & Khata',
    ],
  },
  pro: {
    id: 'pro',
    name: 'Professional Plan',
    monthlyPrice: 299,
    yearlyPrice: 2990,
    ownerCount: 1,
    staffLimit: 2,
    productsLimit: 1500,
    invoicesPerMonth: 300,
    purchasesPerMonth: 300,
    freeAdditionalCompanies: 0,
    freeAdditionalBranches: 3,
    aiRequestsPerMonth: 100,
    whatsappPerDay: 10,
    features: [
      '1 Company Included',
      '1 Owner + 2 Staff Accounts',
      '1,500 Products Catalogue',
      '300 Sales Invoices / month',
      '300 Purchase Entries / month',
      'Unlimited Customers & Suppliers',
      '1 Primary + 3 Free Additional Branches',
      '100 AI Requests/mo + 10 Auto WhatsApp/day',
    ],
  },
  business: {
    id: 'business',
    name: 'Business Plan',
    monthlyPrice: 499,
    yearlyPrice: 4990,
    ownerCount: 1,
    staffLimit: 9,
    productsLimit: 4000,
    invoicesPerMonth: 2500,
    purchasesPerMonth: 2500,
    freeAdditionalCompanies: 0,
    freeAdditionalBranches: 5,
    aiRequestsPerMonth: -1,
    whatsappPerDay: -1,
    features: [
      '1 Company Included',
      '1 Owner + 9 Staff Accounts',
      '4,000 Products Catalogue',
      '2,500 Sales Invoices / month',
      '2,500 Purchase Entries / month',
      'Unlimited Customers & Suppliers',
      '1 Primary + 5 Free Additional Branches',
      'Fair-use Unlimited AI & Auto WhatsApp',
    ],
  },
};

export const APPROVED_ADDONS_PRICING = {
  additionalCompanyOneTime: 0, // Single company model
  additionalBranchMonthly: 159, // ₹159/month + 18% GST
  additional100InvoicesPack: 50, // ₹50 per 100 invoices + 18% GST
  gstRatePercent: 18,
};

export const ALL_COMPANY_PERMISSIONS: CompanyPermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'cancel',
  'refund',
  'export',
  'print',
  'manage_staff',
  'manage_branch',
  'manage_inventory',
  'access_accounting',
  'access_gst_reports',
];

const PRIMARY_OWNER_ID = 'owner_primary_01';

// Idempotency store to prevent duplicate payment processing or duplicate activations
const processedIdempotencyKeys: Map<string, any> = new Map();

// ============================================================================
// SINGLE COMPANY + MULTI-BRANCH SEEDED STORE
// ============================================================================

export let companiesStore: CompanyRecord[] = [
  {
    companyId: 'biz_01',
    primaryOwnerId: PRIMARY_OWNER_ID,
    legalName: 'Golden Bazaar Superstore Pvt. Ltd.',
    tradeName: 'Golden Bazaar Superstore',
    businessType: 'Private Limited',
    businessCategory: 'Retail & Supermarket',
    logo: '',
    gstDetails: {
      gstRegistered: true,
      gstin: '09MSHPK3722J1Z9',
      pan: 'MSHPK3722J',
      state: 'Uttar Pradesh',
      stateCode: '09',
      registeredAddress: 'Plot 42, Civil Lines Commercial Hub, Mall Road, Kanpur',
      taxMode: 'exclusive',
      defaultGstRate: 18,
    },
    contact: {
      mobile: '+91 98201 23456',
      email: 'gbdeveloper123@gmail.com',
      city: 'Kanpur',
      state: 'Uttar Pradesh',
      pinCode: '208001',
    },
    accountingSetup: {
      financialYear: '2026-27',
      invoicePrefix: 'GBS-26-',
      startingInvoiceNumber: 1001,
      defaultGstSettings: 'Intra-State CGST+SGST & Inter-State IGST',
      invoiceTemplate: 'template_1',
      bankDetails: {
        bankName: 'HDFC Bank',
        accountNo: '50200048291044',
        ifsc: 'HDFC0000142',
        branch: 'Civil Lines, Kanpur',
        accountHolder: 'Golden Bazaar Superstore Pvt. Ltd.',
      },
      openingCashBalance: 125000,
      openingBankBalance: 840000,
    },
    inventoryAccess: {
      openingStockImport: true,
      assignedStaffIds: ['staff_1', 'staff_2', 'staff_3', 'staff_4'],
      defaultPermissions: ALL_COMPANY_PERMISSIONS,
      ownerName: 'Rajesh Agarwal',
      managerId: 'staff_2',
      managerName: 'Vikram Joshi',
      preventNegativeStock: true,
    },
    subscription: {
      subscriptionId: 'sub_biz_01',
      planId: 'business',
      planName: 'Business Plan',
      billingCycle: 'yearly',
      status: 'active',
      startDate: '2026-04-01T00:00:00.000Z',
      renewalDate: '2027-04-01T00:00:00.000Z',
      amount: 4990,
      gstAmount: 898.2,
      totalPaid: 5888.2,
      paymentReference: 'UTR628491028471',
    },
    creationEntitlement: {
      type: 'primary_included',
      creationFeePaid: 0,
      creationFeeGst: 0,
      paymentStatus: 'free',
    },
    usage: {
      productsCount: 384,
      productsLimit: 4000,
      invoicesThisMonth: 142,
      baseInvoicesLimit: 2500,
      additionalInvoicePacks: 0,
      additionalInvoicesAllowance: 0,
      invoicesLimit: 2500,
      purchasesThisMonth: 64,
      purchasesLimit: 2500,
      activeBranchesCount: 4,
      freeBranchesUsed: 3,
      paidBranchesCount: 0,
      staffCount: 4,
      staffLimit: 9,
      aiUsed: 48,
      aiLimit: -1,
      whatsappSentToday: 14,
      whatsappDailyLimit: -1,
    },
    financialSummary: {
      todaySales: 48650,
      monthlySales: 1284500,
      monthlyPurchases: 742000,
      monthlyExpenses: 96400,
      cashBalance: 168500,
      bankBalance: 1142000,
      pendingReceivables: 84200,
      pendingPayables: 52000,
    },
    companyStatus: 'active',
    createdAt: '2025-04-01T09:30:00.000Z',
    updatedAt: new Date().toISOString(),
  },
];

export let branchesStore: BranchRecord[] = [
  // Primary Branch: KAN-001 – Kanpur Main
  {
    branchId: 'br_kan_001',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Kanpur Main',
    branchCode: 'KAN-001',
    branchType: 'Store',
    isPrimary: true,
    address: {
      street: 'Plot 42, Civil Lines Commercial Hub, Mall Road',
      city: 'Kanpur',
      state: 'Uttar Pradesh',
      stateCode: '09',
      pinCode: '208001',
      country: 'India',
      contactMobile: '+91 98201 23456',
      email: 'kanpur.main@goldenbazaar.in',
    },
    gstDetails: {
      registrationStatus: 'same_as_company',
      gstin: '09MSHPK3722J1Z9',
      state: 'Uttar Pradesh',
      stateCode: '09',
      taxJurisdiction: 'Uttar Pradesh State GST (CGST + SGST)',
    },
    management: {
      managerId: 'staff_2',
      managerName: 'Vikram Joshi',
      managerPhone: '+91 98205 56677',
      assignedStaffIds: ['staff_1', 'staff_2', 'staff_3'],
      staffCount: 3,
      openingCash: 75000,
      openingBankBalance: 540000,
      currentCashBalance: 98500,
      currentBankBalance: 690000,
    },
    invoiceSettings: {
      invoicePrefix: 'KAN-INV-',
      startingInvoiceNumber: 1001,
      invoiceTemplate: 'template_1',
    },
    inventorySettings: {
      openingStockValue: 480000,
      assignedProductCount: 8,
      preventNegativeStock: true,
      lowStockAlertThreshold: 10,
    },
    entitlement: {
      type: 'primary_included',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    branchStatus: 'active',
    metrics: {
      todaySales: 28400,
      monthlySales: 742000,
      monthlyPurchases: 29500,
      monthlyExpenses: 54000,
      pendingPayments: 42000,
      profitLoss: 268000,
      lowStockCount: 2,
      totalStockUnits: 190,
      totalStockValue: 112400,
    },
    pinSecurity: {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: '2025-04-01T09:30:00.000Z',
      failedAttempts: 0,
    },
    createdAt: '2025-04-01T09:30:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  // Branch 2: LKO-002 – Lucknow Branch
  {
    branchId: 'br_lko_002',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Lucknow Branch',
    branchCode: 'LKO-002',
    branchType: 'Store',
    isPrimary: false,
    address: {
      street: '18, Hazratganj Metro Plaza, MG Marg',
      city: 'Lucknow',
      state: 'Uttar Pradesh',
      stateCode: '09',
      pinCode: '226001',
      country: 'India',
      contactMobile: '+91 98207 78899',
      email: 'lucknow@goldenbazaar.in',
    },
    gstDetails: {
      registrationStatus: 'same_as_company',
      gstin: '09MSHPK3722J1Z9',
      state: 'Uttar Pradesh',
      stateCode: '09',
      taxJurisdiction: 'Uttar Pradesh State GST (CGST + SGST)',
    },
    management: {
      managerId: 'staff_2',
      managerName: 'Vikram Joshi',
      managerPhone: '+91 98205 56677',
      assignedStaffIds: ['staff_1', 'staff_2', 'staff_4'],
      staffCount: 3,
      openingCash: 45000,
      openingBankBalance: 250000,
      currentCashBalance: 58000,
      currentBankBalance: 320000,
    },
    invoiceSettings: {
      invoicePrefix: 'LKO-INV-',
      startingInvoiceNumber: 2001,
      invoiceTemplate: 'template_1',
    },
    inventorySettings: {
      openingStockValue: 320000,
      assignedProductCount: 8,
      preventNegativeStock: true,
      lowStockAlertThreshold: 8,
    },
    entitlement: {
      type: 'free_additional',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    branchStatus: 'active',
    metrics: {
      todaySales: 20250,
      monthlySales: 542500,
      monthlyPurchases: 35175,
      monthlyExpenses: 42400,
      pendingPayments: 42200,
      profitLoss: 178100,
      lowStockCount: 1,
      totalStockUnits: 112,
      totalStockValue: 68900,
    },
    pinSecurity: {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: '2025-06-15T10:00:00.000Z',
      failedAttempts: 0,
    },
    createdAt: '2025-06-15T10:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  // Branch 3: DEL-003 – Delhi Branch
  {
    branchId: 'br_del_003',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Delhi Branch',
    branchCode: 'DEL-003',
    branchType: 'Warehouse',
    isPrimary: false,
    address: {
      street: 'Block C-14, Connaught Place Outer Circle',
      city: 'New Delhi',
      state: 'Delhi',
      stateCode: '07',
      pinCode: '110001',
      country: 'India',
      contactMobile: '+91 98209 90011',
      email: 'delhi@goldenbazaar.in',
    },
    gstDetails: {
      registrationStatus: 'separate_state_gstin',
      gstin: '07MSHPK3722J1Z3',
      state: 'Delhi',
      stateCode: '07',
      taxJurisdiction: 'Delhi State GST (IGST / CGST + SGST)',
    },
    management: {
      managerId: 'staff_1',
      managerName: 'Rajesh Agarwal',
      managerPhone: '+91 98201 23456',
      assignedStaffIds: ['staff_1'],
      staffCount: 1,
      openingCash: 30000,
      openingBankBalance: 180000,
      currentCashBalance: 35000,
      currentBankBalance: 210000,
    },
    invoiceSettings: {
      invoicePrefix: 'DEL-INV-',
      startingInvoiceNumber: 3001,
      invoiceTemplate: 'template_1',
    },
    inventorySettings: {
      openingStockValue: 260000,
      assignedProductCount: 8,
      preventNegativeStock: true,
      lowStockAlertThreshold: 10,
    },
    entitlement: {
      type: 'free_additional',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    branchStatus: 'active',
    metrics: {
      todaySales: 14200,
      monthlySales: 312000,
      monthlyPurchases: 120000,
      monthlyExpenses: 28000,
      pendingPayments: 15000,
      profitLoss: 94000,
      lowStockCount: 1,
      totalStockUnits: 95,
      totalStockValue: 54200,
    },
    pinSecurity: {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: '2025-08-20T11:00:00.000Z',
      failedAttempts: 0,
    },
    createdAt: '2025-08-20T11:00:00.000Z',
    updatedAt: new Date().toISOString(),
  },
  // Legacy / Additional Mumbai Branches preserved safely
  {
    branchId: 'br_01_main',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Bandra Flagship Store (Main)',
    branchCode: 'GBS-MUM-01',
    branchType: 'Store',
    isPrimary: false,
    address: {
      street: 'Shop 14, Linking Road, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      pinCode: '400050',
      country: 'India',
      contactMobile: '+91 98765 43210',
      email: 'bandra@goldenbazaar.in',
    },
    gstDetails: {
      registrationStatus: 'separate_state_gstin',
      gstin: '27AABCU9603R1ZM',
      state: 'Maharashtra',
      stateCode: '27',
      taxJurisdiction: 'Maharashtra State GST (CGST + SGST)',
    },
    management: {
      managerId: 'staff_2',
      managerName: 'Rohan Mehta',
      managerPhone: '+91 98201 11223',
      assignedStaffIds: ['staff_1', 'staff_2', 'staff_3'],
      staffCount: 3,
      openingCash: 75000,
      openingBankBalance: 540000,
      currentCashBalance: 98500,
      currentBankBalance: 690000,
    },
    invoiceSettings: {
      invoicePrefix: 'GBS-BND-',
      startingInvoiceNumber: 1001,
      invoiceTemplate: 'template_1',
    },
    inventorySettings: {
      openingStockValue: 680000,
      assignedProductCount: 384,
      preventNegativeStock: true,
      lowStockAlertThreshold: 10,
    },
    entitlement: {
      type: 'free_additional',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    branchStatus: 'active',
    metrics: {
      todaySales: 28400,
      monthlySales: 742000,
      monthlyPurchases: 420000,
      monthlyExpenses: 54000,
      pendingPayments: 42000,
      profitLoss: 268000,
      lowStockCount: 3,
      totalStockUnits: 4280,
      totalStockValue: 812000,
    },
    pinSecurity: {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: '2025-04-01T09:30:00.000Z',
      failedAttempts: 0,
    },
    createdAt: '2025-04-01T09:30:00.000Z',
    updatedAt: new Date().toISOString(),
  },
];

// Branch-wise Stock Inventory Store (Strict branch-isolated quantities for shared catalogue products)
export let branchStockStore: BranchStockItem[] = [
  // KAN-001 (Kanpur Main) stock balances
  {
    id: 'bstk_kan_1',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_1',
    productName: 'Men Slim Fit Cotton T-Shirt',
    sku: 'TSH-M-NAVY',
    hsnCode: '6109',
    category: 'Clothing',
    unit: 'PCS',
    purchasePrice: 280,
    sellingPrice: 599,
    mrp: 899,
    gstRate: 5,
    stock: 25,
    reservedQuantity: 0,
    availableQuantity: 25,
    openingStock: 30,
    minStockLevel: 10,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_2',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_2',
    productName: 'Fast Charging 65W GaN Type-C Adapter',
    sku: 'PWR-65W-GAN',
    hsnCode: '8504',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 950,
    sellingPrice: 1699,
    mrp: 2499,
    gstRate: 18,
    stock: 4,
    reservedQuantity: 0,
    availableQuantity: 4,
    openingStock: 15,
    minStockLevel: 8,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_3',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_3',
    productName: 'True Wireless Earbuds with ANC 35dB',
    sku: 'AUD-TWS-09',
    hsnCode: '8518',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 1200,
    sellingPrice: 2299,
    mrp: 3999,
    gstRate: 18,
    stock: 12,
    reservedQuantity: 0,
    availableQuantity: 12,
    openingStock: 15,
    minStockLevel: 5,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_4',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_4',
    productName: 'Men Stretchable Denim Jeans',
    sku: 'JNS-M-32-BLU',
    hsnCode: '6203',
    category: 'Clothing',
    unit: 'PCS',
    purchasePrice: 650,
    sellingPrice: 1299,
    mrp: 1999,
    gstRate: 5,
    stock: 2,
    reservedQuantity: 0,
    availableQuantity: 2,
    openingStock: 20,
    minStockLevel: 6,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_5',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_5',
    productName: 'Vacuum Insulated Stainless Steel Flask 1000ml',
    sku: 'KIT-BOT-1000',
    hsnCode: '7323',
    category: 'Home & Kitchen',
    unit: 'PCS',
    purchasePrice: 380,
    sellingPrice: 749,
    mrp: 1199,
    gstRate: 18,
    stock: 16,
    reservedQuantity: 0,
    availableQuantity: 16,
    openingStock: 20,
    minStockLevel: 5,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_6',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_6',
    productName: 'Organic Royal Basmati Rice 5 KG',
    sku: 'GRO-RICE-5KG',
    hsnCode: '1006',
    category: 'Grocery',
    unit: 'BAG',
    purchasePrice: 480,
    sellingPrice: 620,
    mrp: 750,
    gstRate: 5,
    stock: 22,
    reservedQuantity: 0,
    availableQuantity: 22,
    openingStock: 25,
    minStockLevel: 10,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_7',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_7',
    productName: 'Braided 100W Fast Charging Cable 2M',
    sku: 'ACC-CAB-100W',
    hsnCode: '8544',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 120,
    sellingPrice: 299,
    mrp: 499,
    gstRate: 18,
    stock: 45,
    reservedQuantity: 0,
    availableQuantity: 45,
    openingStock: 50,
    minStockLevel: 15,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_kan_8',
    companyId: 'biz_01',
    branchId: 'br_kan_001',
    branchCode: 'KAN-001',
    branchName: 'Kanpur Main',
    productId: 'prod_8',
    productName: 'Smart Surge Protector 4-Socket with USB',
    sku: 'ELE-EXT-4S',
    hsnCode: '8536',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 450,
    sellingPrice: 899,
    mrp: 1299,
    gstRate: 18,
    stock: 0,
    reservedQuantity: 0,
    availableQuantity: 0,
    openingStock: 10,
    minStockLevel: 5,
    updatedAt: new Date().toISOString(),
  },
  // LKO-002 (Lucknow Branch) stock balances (strictly distinct from KAN-001)
  {
    id: 'bstk_lko_1',
    companyId: 'biz_01',
    branchId: 'br_lko_002',
    branchCode: 'LKO-002',
    branchName: 'Lucknow Branch',
    productId: 'prod_1',
    productName: 'Men Slim Fit Cotton T-Shirt',
    sku: 'TSH-M-NAVY',
    hsnCode: '6109',
    category: 'Clothing',
    unit: 'PCS',
    purchasePrice: 280,
    sellingPrice: 599,
    mrp: 899,
    gstRate: 5,
    stock: 17,
    reservedQuantity: 0,
    availableQuantity: 17,
    openingStock: 20,
    minStockLevel: 10,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_lko_2',
    companyId: 'biz_01',
    branchId: 'br_lko_002',
    branchCode: 'LKO-002',
    branchName: 'Lucknow Branch',
    productId: 'prod_2',
    productName: 'Fast Charging 65W GaN Type-C Adapter',
    sku: 'PWR-65W-GAN',
    hsnCode: '8504',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 950,
    sellingPrice: 1699,
    mrp: 2499,
    gstRate: 18,
    stock: 11,
    reservedQuantity: 0,
    availableQuantity: 11,
    openingStock: 15,
    minStockLevel: 8,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_lko_3',
    companyId: 'biz_01',
    branchId: 'br_lko_002',
    branchCode: 'LKO-002',
    branchName: 'Lucknow Branch',
    productId: 'prod_3',
    productName: 'True Wireless Earbuds with ANC 35dB',
    sku: 'AUD-TWS-09',
    hsnCode: '8518',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 1200,
    sellingPrice: 2299,
    mrp: 3999,
    gstRate: 18,
    stock: 6,
    reservedQuantity: 0,
    availableQuantity: 6,
    openingStock: 10,
    minStockLevel: 5,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_lko_6',
    companyId: 'biz_01',
    branchId: 'br_lko_002',
    branchCode: 'LKO-002',
    branchName: 'Lucknow Branch',
    productId: 'prod_6',
    productName: 'Organic Royal Basmati Rice 5 KG',
    sku: 'GRO-RICE-5KG',
    hsnCode: '1006',
    category: 'Grocery',
    unit: 'BAG',
    purchasePrice: 480,
    sellingPrice: 620,
    mrp: 750,
    gstRate: 5,
    stock: 13,
    reservedQuantity: 0,
    availableQuantity: 13,
    openingStock: 15,
    minStockLevel: 10,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_lko_7',
    companyId: 'biz_01',
    branchId: 'br_lko_002',
    branchCode: 'LKO-002',
    branchName: 'Lucknow Branch',
    productId: 'prod_7',
    productName: 'Braided 100W Fast Charging Cable 2M',
    sku: 'ACC-CAB-100W',
    hsnCode: '8544',
    category: 'Electronics',
    unit: 'PCS',
    purchasePrice: 120,
    sellingPrice: 299,
    mrp: 499,
    gstRate: 18,
    stock: 20,
    reservedQuantity: 0,
    availableQuantity: 20,
    openingStock: 30,
    minStockLevel: 15,
    updatedAt: new Date().toISOString(),
  },
  // DEL-003 (Delhi Branch) stock balances
  {
    id: 'bstk_del_1',
    companyId: 'biz_01',
    branchId: 'br_del_003',
    branchCode: 'DEL-003',
    branchName: 'Delhi Branch',
    productId: 'prod_1',
    productName: 'Men Slim Fit Cotton T-Shirt',
    sku: 'TSH-M-NAVY',
    hsnCode: '6109',
    category: 'Clothing',
    unit: 'PCS',
    purchasePrice: 280,
    sellingPrice: 599,
    mrp: 899,
    gstRate: 5,
    stock: 30,
    reservedQuantity: 0,
    availableQuantity: 30,
    openingStock: 30,
    minStockLevel: 10,
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'bstk_del_2',
    companyId: 'biz_01',
    branchId: 'br_del_003',
    branchCode: 'DEL-003',
    branchName: 'Delhi Branch',
    productId: 'prod_5',
    productName: 'Vacuum Insulated Stainless Steel Flask 1000ml',
    sku: 'KIT-BOT-1000',
    hsnCode: '7323',
    category: 'Home & Kitchen',
    unit: 'PCS',
    purchasePrice: 380,
    sellingPrice: 749,
    mrp: 1199,
    gstRate: 18,
    stock: 8,
    reservedQuantity: 0,
    availableQuantity: 8,
    openingStock: 10,
    minStockLevel: 5,
    updatedAt: new Date().toISOString(),
  },
];

// Stock Transfers Store
export let stockTransfersStore: StockTransferRecord[] = [
  {
    transferId: 'stf_1001',
    transferNumber: 'TRF-2026-001',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    sourceBranchId: 'br_01_bhiwandi',
    sourceBranchName: 'Bhiwandi Central Logistics Warehouse',
    destinationBranchId: 'br_01_andheri',
    destinationBranchName: 'Andheri West Express Outlet',
    items: [
      {
        productId: 'prod_1',
        productName: 'Aashirvaad Whole Wheat Atta 10kg',
        sku: 'GRO-ATTA-10KG',
        unit: 'BAG',
        availableAtSource: 320,
        requestedQty: 30,
        approvedQty: 30,
        dispatchedQty: 30,
        receivedQty: 30,
        unitCost: 390,
      },
      {
        productId: 'prod_2',
        productName: 'Tata Tea Gold 1kg Pack',
        sku: 'GRO-TEA-1KG',
        unit: 'PKT',
        availableAtSource: 210,
        requestedQty: 25,
        approvedQty: 25,
        dispatchedQty: 25,
        receivedQty: 25,
        unitCost: 480,
      },
    ],
    totalItemsCount: 55,
    totalValue: 23700,
    status: 'received',
    notes: 'Weekly replenishment from Bhiwandi Warehouse to Andheri Outlet',
    requestedBy: 'Amit Verma (Branch Manager)',
    requestedAt: new Date(Date.now() - 86400000 * 3).toISOString(),
    approvedBy: 'Gaurav Bhardwaj (Primary Owner)',
    approvedAt: new Date(Date.now() - 86400000 * 2.8).toISOString(),
    dispatchedBy: 'Vikram Singh (Warehouse Mgr)',
    dispatchedAt: new Date(Date.now() - 86400000 * 2.5).toISOString(),
    receivedBy: 'Amit Verma (Branch Manager)',
    receivedAt: new Date(Date.now() - 86400000 * 2).toISOString(),
    timeline: [
      {
        status: 'requested',
        actor: 'Amit Verma (Branch Manager)',
        timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
        note: 'Transfer request raised for 55 units.',
      },
      {
        status: 'approved',
        actor: 'Gaurav Bhardwaj (Primary Owner)',
        timestamp: new Date(Date.now() - 86400000 * 2.8).toISOString(),
        note: 'Approved full quantity for dispatch.',
      },
      {
        status: 'dispatched',
        actor: 'Vikram Singh (Warehouse Mgr)',
        timestamp: new Date(Date.now() - 86400000 * 2.5).toISOString(),
        note: 'Stock deducted from Bhiwandi Warehouse and loaded onto tempo.',
      },
      {
        status: 'received',
        actor: 'Amit Verma (Branch Manager)',
        timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
        note: 'Stock verified and added to Andheri West Express Outlet inventory.',
      },
    ],
  },
  {
    transferId: 'stf_1002',
    transferNumber: 'TRF-2026-002',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    sourceBranchId: 'br_01_bhiwandi',
    sourceBranchName: 'Bhiwandi Central Logistics Warehouse',
    destinationBranchId: 'br_01_main',
    destinationBranchName: 'Bandra Flagship Store (Main)',
    items: [
      {
        productId: 'prod_2',
        productName: 'Tata Tea Gold 1kg Pack',
        sku: 'GRO-TEA-1KG',
        unit: 'PKT',
        availableAtSource: 210,
        requestedQty: 40,
        approvedQty: 40,
        dispatchedQty: 40,
        receivedQty: 0,
        unitCost: 480,
      },
    ],
    totalItemsCount: 40,
    totalValue: 19200,
    status: 'in_transit',
    notes: 'Urgent festival stock transfer to Bandra Flagship Store',
    requestedBy: 'Rohan Mehta (Branch Manager)',
    requestedAt: new Date(Date.now() - 3600000 * 6).toISOString(),
    approvedBy: 'Gaurav Bhardwaj (Primary Owner)',
    approvedAt: new Date(Date.now() - 3600000 * 5).toISOString(),
    dispatchedBy: 'Vikram Singh (Warehouse Mgr)',
    dispatchedAt: new Date(Date.now() - 3600000 * 3).toISOString(),
    timeline: [
      {
        status: 'requested',
        actor: 'Rohan Mehta (Branch Manager)',
        timestamp: new Date(Date.now() - 3600000 * 6).toISOString(),
        note: 'Requested 40 PKT of Tata Tea Gold 1kg.',
      },
      {
        status: 'approved',
        actor: 'Gaurav Bhardwaj (Primary Owner)',
        timestamp: new Date(Date.now() - 3600000 * 5).toISOString(),
        note: 'Approved for immediate dispatch.',
      },
      {
        status: 'in_transit',
        actor: 'Vikram Singh (Warehouse Mgr)',
        timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
        note: 'Dispatched via Vehicle MH-04-JK-8821; currently in transit to Bandra.',
      },
    ],
  },
];

// Company & Branch Staff Memberships
export let companyStaffStore: CompanyStaffMembership[] = [
  {
    membershipId: 'mem_01',
    companyId: 'biz_01',
    branchId: 'all',
    branchName: 'All Branches (Company-Wide)',
    userId: PRIMARY_OWNER_ID,
    name: 'Gaurav Bhardwaj',
    email: 'gbdeveloper123@gmail.com',
    phone: '+91 98765 43210',
    role: 'primary_owner',
    isPrimaryOwner: true,
    isSecondaryOwner: false,
    permissions: ALL_COMPANY_PERMISSIONS,
    status: 'active',
    createdAt: '2025-04-01T09:30:00.000Z',
  },
  {
    membershipId: 'mem_02',
    companyId: 'biz_01',
    branchId: 'all',
    branchName: 'All Branches (Company-Wide)',
    userId: 'user_sec_owner_1',
    name: 'Neha Bhardwaj',
    email: 'neha@goldenbazaar.in',
    phone: '+91 98765 43299',
    role: 'secondary_owner',
    isPrimaryOwner: false,
    isSecondaryOwner: true,
    permissions: ALL_COMPANY_PERMISSIONS,
    status: 'active',
    createdAt: '2025-05-10T10:00:00.000Z',
  },
  {
    membershipId: 'mem_03',
    companyId: 'biz_01',
    branchId: 'br_01_main',
    branchName: 'Bandra Flagship Store (Main)',
    userId: 'staff_2',
    name: 'Rohan Mehta',
    email: 'rohan@goldenbazaar.in',
    phone: '+91 98201 11223',
    role: 'branch_manager',
    isPrimaryOwner: false,
    isSecondaryOwner: false,
    permissions: [
      'view',
      'create',
      'edit',
      'approve',
      'print',
      'export',
      'manage_branch',
      'manage_inventory',
    ],
    status: 'active',
    createdAt: '2025-06-01T10:00:00.000Z',
  },
  {
    membershipId: 'mem_04',
    companyId: 'biz_01',
    branchId: 'br_01_andheri',
    branchName: 'Andheri West Express Outlet',
    userId: 'staff_3',
    name: 'Amit Verma',
    email: 'amit@goldenbazaar.in',
    phone: '+91 98201 44556',
    role: 'branch_manager',
    isPrimaryOwner: false,
    isSecondaryOwner: false,
    permissions: ['view', 'create', 'edit', 'print', 'manage_inventory'],
    status: 'active',
    createdAt: '2025-07-15T10:00:00.000Z',
  },
  {
    membershipId: 'mem_05',
    companyId: 'biz_02',
    branchId: 'br_02_main',
    branchName: 'Andheri East Showroom (Primary)',
    userId: 'staff_4',
    name: 'Priya Nair',
    email: 'priya@gauravelectronics.in',
    phone: '+91 98190 22334',
    role: 'company_manager',
    isPrimaryOwner: false,
    isSecondaryOwner: false,
    permissions: [
      'view',
      'create',
      'edit',
      'approve',
      'export',
      'print',
      'manage_branch',
      'manage_inventory',
      'access_accounting',
      'access_gst_reports',
    ],
    status: 'active',
    createdAt: '2026-06-16T10:00:00.000Z',
  },
];

// Payments Store
export let companyBranchPaymentsStore: CompanyBranchPaymentRecord[] = [
  {
    paymentId: 'pay_cb_101',
    ownerId: PRIMARY_OWNER_ID,
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    paymentType: 'company_subscription',
    lineItems: [
      {
        label: 'Business Plan Subscription (Yearly 10+2 Offer)',
        type: 'company_subscription',
        baseAmount: 4990,
        gstRate: 18,
        gstAmount: 898.2,
        totalAmount: 5888.2,
        billingType: 'yearly',
      },
    ],
    subtotalAmount: 4990,
    taxAmount: 898.2,
    totalAmount: 5888.2,
    gatewayOrderId: 'ord_vyap_2026_01',
    gatewayPaymentId: 'UTR628491028471',
    idempotencyKey: 'idem_init_biz_01',
    verificationStatus: 'verified',
    paymentMethod: 'upi',
    createdAt: '2026-04-01T09:30:00.000Z',
    verifiedAt: '2026-04-01T09:31:00.000Z',
  },
  {
    paymentId: 'pay_cb_102',
    ownerId: PRIMARY_OWNER_ID,
    companyId: 'biz_02',
    companyName: 'Gaurav Electronics Hub',
    paymentType: 'company_creation_and_subscription',
    lineItems: [
      {
        label: 'Company Creation Fee (Covered by Free Additional Company Slot)',
        type: 'company_creation_fee',
        baseAmount: 0,
        gstRate: 18,
        gstAmount: 0,
        totalAmount: 0,
        billingType: 'one_time',
      },
      {
        label: 'Professional Plan Subscription (Monthly)',
        type: 'company_subscription',
        baseAmount: 299,
        gstRate: 18,
        gstAmount: 53.82,
        totalAmount: 352.82,
        billingType: 'monthly',
      },
    ],
    subtotalAmount: 299,
    taxAmount: 53.82,
    totalAmount: 352.82,
    gatewayOrderId: 'ord_vyap_2026_02',
    gatewayPaymentId: 'UTR948271650192',
    idempotencyKey: 'idem_init_biz_02',
    verificationStatus: 'verified',
    paymentMethod: 'upi',
    createdAt: '2026-06-15T10:00:00.000Z',
    verifiedAt: '2026-06-15T10:01:00.000Z',
  },
];

// Activity & Audit Logs Store
export let companyBranchActivityLogs: CompanyBranchActivityLog[] = [
  {
    logId: 'cblog_1',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    branchId: 'br_01_main',
    branchName: 'Bandra Flagship Store (Main)',
    actorId: PRIMARY_OWNER_ID,
    actorName: 'Gaurav Bhardwaj',
    actorRole: 'Primary Owner',
    category: 'company',
    action: 'COMPANY_SUBSCRIPTION_ACTIVE',
    details: 'Business Plan (₹499/mo tier) active — contributes 5 free additional branch slots to account pool.',
    timestamp: new Date(Date.now() - 86400000 * 5).toISOString(),
  },
  {
    logId: 'cblog_2',
    companyId: 'biz_02',
    companyName: 'Gaurav Electronics Hub',
    branchId: 'br_02_pune',
    branchName: 'Pune Kothrud Digital Store',
    actorId: PRIMARY_OWNER_ID,
    actorName: 'Gaurav Bhardwaj',
    actorRole: 'Primary Owner',
    category: 'branch',
    action: 'FREE_ADDITIONAL_BRANCH_ACTIVATED',
    details: 'Created Pune Kothrud Digital Store using account-level free additional branch slot (₹0 fee).',
    timestamp: new Date(Date.now() - 86400000 * 3).toISOString(),
  },
  {
    logId: 'cblog_3',
    companyId: 'biz_01',
    companyName: 'Golden Bazaar Superstore',
    branchId: 'br_01_bhiwandi',
    branchName: 'Bhiwandi Central Logistics Warehouse',
    actorId: 'staff_2',
    actorName: 'Vikram Singh',
    actorRole: 'Branch Manager',
    category: 'stock_transfer',
    action: 'STOCK_TRANSFER_DISPATCHED',
    details: 'Dispatched Transfer TRF-2026-002 (40 PKT Tata Tea Gold 1kg) to Bandra Flagship Store.',
    timestamp: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

// Permanent Stock Movements Store (Audit trail for adjustments & transfers)
export let stockMovementsStore: BranchStockMovementRecord[] = [
  {
    movementId: 'smov_1001',
    companyId: 'biz_01',
    branchId: 'br_01_bhiwandi',
    branchName: 'Bhiwandi Central Logistics Warehouse',
    productId: 'prod_1',
    productName: 'Aashirvaad Whole Wheat Atta 10kg',
    sku: 'GRO-ATTA-10KG',
    unit: 'BAG',
    adjustmentType: 'Transfer Out',
    quantityChanged: -30,
    previousStock: 350,
    newStock: 320,
    reason: 'Transfer TRF-2026-001 to Andheri West Express Outlet',
    staffMember: 'Vikram Singh (Warehouse Mgr)',
    timestamp: new Date(Date.now() - 86400000 * 2.5).toISOString(),
  },
  {
    movementId: 'smov_1002',
    companyId: 'biz_01',
    branchId: 'br_01_andheri',
    branchName: 'Andheri West Express Outlet',
    productId: 'prod_1',
    productName: 'Aashirvaad Whole Wheat Atta 10kg',
    sku: 'GRO-ATTA-10KG',
    unit: 'BAG',
    adjustmentType: 'Transfer In',
    quantityChanged: 30,
    previousStock: 12,
    newStock: 42,
    reason: 'Received Transfer TRF-2026-001 from Bhiwandi Warehouse',
    staffMember: 'Amit Verma (Branch Manager)',
    timestamp: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

// ============================================================================
// CORE SERVER-SIDE ENTITLEMENT ENGINE
// ============================================================================

export function calculateAccountEntitlementSummary(
  ownerId: string = PRIMARY_OWNER_ID
): AccountEntitlementSummary {
  const ownerCompanies = companiesStore.filter((c) => c.primaryOwnerId === ownerId);
  const activeCompanies = ownerCompanies.filter(
    (c) => c.companyStatus === 'active' && (c.subscription.status === 'active' || c.subscription.status === 'trial')
  );

  // 1. Calculate Free Additional Company Allowance across active companies
  // Highest active plan or sum of active company allowances:
  // Confirmed rule: Starter = 0, Professional = 2, Business = 4 free additional companies.
  // Primary company #1 is the base company; additional companies consume free additional company slots.
  let totalFreeAdditionalCompanySlots = 0;
  for (const comp of activeCompanies) {
    const planSpec = CONFIRMED_COMPANY_PLANS[comp.subscription.planId] || CONFIRMED_COMPANY_PLANS.starter;
    totalFreeAdditionalCompanySlots = Math.max(
      totalFreeAdditionalCompanySlots,
      planSpec.freeAdditionalCompanies
    );
  }

  const additionalCompanies = ownerCompanies.filter(
    (c) => c.creationEntitlement.type !== 'primary_included' && c.companyStatus !== 'draft'
  );
  const usedFreeAdditionalCompanySlots = additionalCompanies.filter(
    (c) => c.creationEntitlement.type === 'free_additional'
  ).length;
  const paidAdditionalCompaniesCount = additionalCompanies.filter(
    (c) => c.creationEntitlement.type === 'paid_additional' && c.creationEntitlement.paymentStatus === 'paid'
  ).length;

  const remainingFreeAdditionalCompanySlots = Math.max(
    0,
    totalFreeAdditionalCompanySlots - usedFreeAdditionalCompanySlots
  );
  const nextCompanyRequiresCreationFee = remainingFreeAdditionalCompanySlots <= 0;
  const companyCreationFeeBase = nextCompanyRequiresCreationFee
    ? APPROVED_ADDONS_PRICING.additionalCompanyOneTime
    : 0;
  const companyCreationFeeGst = Number(
    ((companyCreationFeeBase * APPROVED_ADDONS_PRICING.gstRatePercent) / 100).toFixed(2)
  );
  const companyCreationFeeTotal = Number((companyCreationFeeBase + companyCreationFeeGst).toFixed(2));

  // 2. Calculate Account-Level Shared Free Additional Branch Allowance
  // Confirmed rule: Starter = 0, Professional = 3, Business = 5.
  // Shared at ACCOUNT LEVEL across all eligible active company subscriptions!
  // Example: Company A (Business = 5) + Company B (Professional = 3) = 8 free additional branch slots.
  let totalFreeAdditionalBranchSlots = 0;

  const companyBranchPoolBreakdown = ownerCompanies.map((comp) => {
    const isSubActive =
      comp.companyStatus === 'active' &&
      (comp.subscription.status === 'active' || comp.subscription.status === 'trial');
    const planSpec = CONFIRMED_COMPANY_PLANS[comp.subscription.planId] || CONFIRMED_COMPANY_PLANS.starter;
    const contributed = isSubActive ? planSpec.freeAdditionalBranches : 0;
    totalFreeAdditionalBranchSlots += contributed;

    const compBranches = branchesStore.filter(
      (b) =>
        b.companyId === comp.companyId &&
        b.branchStatus !== 'draft' &&
        b.branchStatus !== 'payment_pending' &&
        b.branchStatus !== 'inactive'
    );
    const primaryBranchCount = compBranches.filter((b) => b.isPrimary).length;
    const additionalBranchesCount = compBranches.filter((b) => !b.isPrimary).length;

    // Update company usage counters synchronously
    comp.usage.activeBranchesCount = compBranches.length;
    comp.usage.freeBranchesUsed = compBranches.filter(
      (b) => !b.isPrimary && b.entitlement.type === 'free_additional'
    ).length;
    comp.usage.paidBranchesCount = compBranches.filter(
      (b) => !b.isPrimary && b.entitlement.type === 'paid_additional'
    ).length;

    return {
      companyId: comp.companyId,
      companyName: comp.tradeName || comp.legalName,
      planId: comp.subscription.planId,
      planName: planSpec.name,
      subscriptionStatus: comp.subscription.status,
      contributedFreeBranchSlots: contributed,
      primaryBranchCount,
      additionalBranchesCount,
    };
  });

  const allAccountBranches = branchesStore.filter(
    (b) =>
      ownerCompanies.some((c) => c.companyId === b.companyId) &&
      b.branchStatus !== 'draft' &&
      b.branchStatus !== 'payment_pending' &&
      b.branchStatus !== 'inactive'
  );

  const usedFreeAdditionalBranchSlots = allAccountBranches.filter(
    (b) => !b.isPrimary && b.entitlement.type === 'free_additional'
  ).length;

  const paidAdditionalBranchesCount = allAccountBranches.filter(
    (b) => !b.isPrimary && b.entitlement.type === 'paid_additional' && b.entitlement.paymentStatus === 'paid'
  ).length;

  const remainingFreeAdditionalBranchSlots = Math.max(
    0,
    totalFreeAdditionalBranchSlots - usedFreeAdditionalBranchSlots
  );

  const nextBranchRequiresPayment = remainingFreeAdditionalBranchSlots <= 0;
  const branchAddonMonthlyBase = APPROVED_ADDONS_PRICING.additionalBranchMonthly; // ₹159
  const branchAddonMonthlyGst = Number(
    ((branchAddonMonthlyBase * APPROVED_ADDONS_PRICING.gstRatePercent) / 100).toFixed(2)
  ); // ₹28.62
  const branchAddonMonthlyTotal = Number((branchAddonMonthlyBase + branchAddonMonthlyGst).toFixed(2)); // ₹187.62

  // Check if active free branches exceed the revised pool (e.g., if a company subscription expired)
  const overAllowanceWarning = usedFreeAdditionalBranchSlots > totalFreeAdditionalBranchSlots;
  const overAllowanceMessage = overAllowanceWarning
    ? `Active free additional branches (${usedFreeAdditionalBranchSlots}) exceed your revised account-level free branch allowance (${totalFreeAdditionalBranchSlots}) due to an expired company subscription. Excess branches are placed in safe Read-Only Grace mode without data loss until you renew the company subscription or activate the ₹159/mo Branch Add-on.`
    : undefined;

  const invoiceAddonBasePrice = APPROVED_ADDONS_PRICING.additional100InvoicesPack; // ₹50
  const invoiceAddonGst = Number(
    ((invoiceAddonBasePrice * APPROVED_ADDONS_PRICING.gstRatePercent) / 100).toFixed(2)
  ); // ₹9
  const invoiceAddonTotal = Number((invoiceAddonBasePrice + invoiceAddonGst).toFixed(2)); // ₹59

  return {
    primaryOwnerId: ownerId,
    totalCompaniesCount: ownerCompanies.length,
    activeCompaniesCount: activeCompanies.length,
    totalFreeAdditionalCompanySlots,
    usedFreeAdditionalCompanySlots,
    remainingFreeAdditionalCompanySlots,
    paidAdditionalCompaniesCount,
    nextCompanyRequiresCreationFee,
    companyCreationFeeBase,
    companyCreationFeeGst,
    companyCreationFeeTotal,
    companyBranchPoolBreakdown,
    totalFreeAdditionalBranchSlots,
    usedFreeAdditionalBranchSlots,
    remainingFreeAdditionalBranchSlots,
    paidAdditionalBranchesCount,
    nextBranchRequiresPayment,
    branchAddonMonthlyBase,
    branchAddonMonthlyGst,
    branchAddonMonthlyTotal,
    invoiceAddonBasePrice,
    invoiceAddonInvoicesPerPack: 100,
    invoiceAddonGst,
    invoiceAddonTotal,
    overAllowanceWarning,
    overAllowanceMessage,
  };
}

// ============================================================================
// COMPANY CREATION & PAYMENT VERIFICATION WORKFLOW
// ============================================================================

export function calculateNewCompanyCheckoutQuote(
  planId: CompanyPlanId,
  billingCycle: 'monthly' | 'yearly',
  ownerId: string = PRIMARY_OWNER_ID
) {
  const summary = calculateAccountEntitlementSummary(ownerId);
  const planSpec = CONFIRMED_COMPANY_PLANS[planId] || CONFIRMED_COMPANY_PLANS.starter;

  const creationFeeBase = summary.nextCompanyRequiresCreationFee
    ? APPROVED_ADDONS_PRICING.additionalCompanyOneTime
    : 0;
  const creationFeeGst = Number(((creationFeeBase * 18) / 100).toFixed(2));
  const creationFeeTotal = Number((creationFeeBase + creationFeeGst).toFixed(2));

  const subBase = billingCycle === 'yearly' ? planSpec.yearlyPrice : planSpec.monthlyPrice;
  const subGst = Number(((subBase * 18) / 100).toFixed(2));
  const subTotal = Number((subBase + subGst).toFixed(2));

  const lineItems: PaymentLineItem[] = [
    {
      label: summary.nextCompanyRequiresCreationFee
        ? 'Additional Company Creation Fee (One-time)'
        : 'Company Creation Fee (Covered by Free Company Entitlement)',
      type: 'company_creation_fee',
      baseAmount: creationFeeBase,
      gstRate: 18,
      gstAmount: creationFeeGst,
      totalAmount: creationFeeTotal,
      billingType: 'one_time',
    },
    {
      label: `${planSpec.name} Subscription (${billingCycle === 'yearly' ? 'Yearly 10+2' : 'Monthly'})`,
      type: 'company_subscription',
      baseAmount: subBase,
      gstRate: 18,
      gstAmount: subGst,
      totalAmount: subTotal,
      billingType: billingCycle,
    },
  ];

  const subtotalAmount = Number((creationFeeBase + subBase).toFixed(2));
  const taxAmount = Number((creationFeeGst + subGst).toFixed(2));
  const totalAmount = Number((subtotalAmount + taxAmount).toFixed(2));

  return {
    freeCompanySlotUsed: !summary.nextCompanyRequiresCreationFee,
    remainingFreeCompanySlots: summary.remainingFreeAdditionalCompanySlots,
    lineItems,
    subtotalAmount,
    taxAmount,
    totalAmount,
    planSpec,
  };
}

export function createAndVerifyNewCompany(payload: {
  ownerId?: string;
  idempotencyKey: string;
  paymentSimulationStatus?: 'verified' | 'pending' | 'failed';
  paymentMethod?: 'upi' | 'card' | 'netbanking';
  planId: CompanyPlanId;
  billingCycle: 'monthly' | 'yearly';
  basicDetails: {
    legalName: string;
    tradeName: string;
    businessType: CompanyRecord['businessType'];
    businessCategory: string;
    logo?: string;
  };
  gstDetails: CompanyRecord['gstDetails'];
  contact: CompanyRecord['contact'];
  accountingSetup: CompanyRecord['accountingSetup'];
  inventoryAccess: CompanyRecord['inventoryAccess'];
}): {
  success: boolean;
  company: CompanyRecord;
  primaryBranch?: BranchRecord;
  paymentRecord: CompanyBranchPaymentRecord;
  entitlementSummary: AccountEntitlementSummary;
  message: string;
} {
  const ownerId = payload.ownerId || PRIMARY_OWNER_ID;
  if (payload.idempotencyKey && processedIdempotencyKeys.has(payload.idempotencyKey)) {
    return processedIdempotencyKeys.get(payload.idempotencyKey);
  }

  const quote = calculateNewCompanyCheckoutQuote(payload.planId, payload.billingCycle, ownerId);
  const verificationStatus = payload.paymentSimulationStatus || 'verified';
  const now = new Date().toISOString();
  const renewalDays = payload.billingCycle === 'yearly' ? 365 : 30;
  const renewalDate = new Date(Date.now() + renewalDays * 86400000).toISOString();

  const companyId = `biz_${Date.now().toString().slice(-6)}`;
  const isVerified = verificationStatus === 'verified';

  const newCompany: CompanyRecord = {
    companyId,
    primaryOwnerId: ownerId,
    legalName: payload.basicDetails.legalName.trim(),
    tradeName: (payload.basicDetails.tradeName || payload.basicDetails.legalName).trim(),
    businessType: payload.basicDetails.businessType || 'Proprietorship',
    businessCategory: payload.basicDetails.businessCategory || 'Retail & Wholesale',
    logo: payload.basicDetails.logo || '',
    gstDetails: {
      gstRegistered: Boolean(payload.gstDetails.gstRegistered),
      gstin: payload.gstDetails.gstin || '',
      pan: payload.gstDetails.pan || '',
      state: payload.gstDetails.state || payload.contact.state || 'Maharashtra',
      stateCode: payload.gstDetails.stateCode || '27',
      registeredAddress: payload.gstDetails.registeredAddress || '',
      taxMode: payload.gstDetails.taxMode || 'exclusive',
      defaultGstRate: Number(payload.gstDetails.defaultGstRate ?? 18),
    },
    contact: {
      mobile: payload.contact.mobile || '',
      email: payload.contact.email || '',
      city: payload.contact.city || 'Mumbai',
      state: payload.contact.state || 'Maharashtra',
      pinCode: payload.contact.pinCode || '400001',
    },
    accountingSetup: {
      financialYear: payload.accountingSetup.financialYear || '2026-27',
      invoicePrefix: payload.accountingSetup.invoicePrefix || 'INV-26-',
      startingInvoiceNumber: Number(payload.accountingSetup.startingInvoiceNumber || 1001),
      defaultGstSettings: payload.accountingSetup.defaultGstSettings || 'Standard GST',
      invoiceTemplate: payload.accountingSetup.invoiceTemplate || 'template_1',
      bankDetails: payload.accountingSetup.bankDetails || {
        bankName: '',
        accountNo: '',
        ifsc: '',
        branch: '',
      },
      openingCashBalance: Number(payload.accountingSetup.openingCashBalance || 0),
      openingBankBalance: Number(payload.accountingSetup.openingBankBalance || 0),
    },
    inventoryAccess: {
      openingStockImport: Boolean(payload.inventoryAccess.openingStockImport),
      assignedStaffIds: payload.inventoryAccess.assignedStaffIds || [],
      defaultPermissions: payload.inventoryAccess.defaultPermissions || ALL_COMPANY_PERMISSIONS,
      ownerName: payload.inventoryAccess.ownerName || 'Gaurav Bhardwaj',
      managerId: payload.inventoryAccess.managerId,
      managerName: payload.inventoryAccess.managerName || 'Store Manager',
      preventNegativeStock: payload.inventoryAccess.preventNegativeStock ?? true,
    },
    subscription: {
      subscriptionId: `sub_${companyId}`,
      planId: payload.planId,
      planName: quote.planSpec.name,
      billingCycle: payload.billingCycle,
      status: isVerified
        ? 'active'
        : verificationStatus === 'pending'
        ? 'payment_pending'
        : 'failed',
      startDate: now,
      renewalDate,
      amount: quote.lineItems[1].baseAmount,
      gstAmount: quote.lineItems[1].gstAmount,
      totalPaid: isVerified ? quote.lineItems[1].totalAmount : 0,
      paymentReference: isVerified ? `UTR${Date.now()}` : undefined,
    },
    creationEntitlement: {
      type: quote.freeCompanySlotUsed ? 'free_additional' : 'paid_additional',
      creationFeePaid: isVerified ? quote.lineItems[0].baseAmount : 0,
      creationFeeGst: isVerified ? quote.lineItems[0].gstAmount : 0,
      paymentOrderId: `ord_${companyId}`,
      paymentStatus: isVerified
        ? quote.freeCompanySlotUsed
          ? 'free'
          : 'paid'
        : verificationStatus === 'pending'
        ? 'pending'
        : 'failed',
    },
    usage: {
      productsCount: 0,
      productsLimit: quote.planSpec.productsLimit,
      invoicesThisMonth: 0,
      baseInvoicesLimit: quote.planSpec.invoicesPerMonth,
      additionalInvoicePacks: 0,
      additionalInvoicesAllowance: 0,
      invoicesLimit: quote.planSpec.invoicesPerMonth,
      purchasesThisMonth: 0,
      purchasesLimit: quote.planSpec.purchasesPerMonth,
      activeBranchesCount: isVerified ? 1 : 0,
      freeBranchesUsed: 0,
      paidBranchesCount: 0,
      staffCount: 1,
      staffLimit: quote.planSpec.staffLimit,
      aiUsed: 0,
      aiLimit: quote.planSpec.aiRequestsPerMonth,
      whatsappSentToday: 0,
      whatsappDailyLimit: quote.planSpec.whatsappPerDay,
    },
    financialSummary: {
      todaySales: 0,
      monthlySales: 0,
      monthlyPurchases: 0,
      monthlyExpenses: 0,
      cashBalance: Number(payload.accountingSetup.openingCashBalance || 0),
      bankBalance: Number(payload.accountingSetup.openingBankBalance || 0),
      pendingReceivables: 0,
      pendingPayables: 0,
    },
    companyStatus: isVerified
      ? 'active'
      : verificationStatus === 'pending'
      ? 'payment_pending'
      : 'draft',
    createdAt: now,
    updatedAt: now,
  };

  companiesStore.unshift(newCompany);

  let primaryBranch: BranchRecord | undefined;
  if (isVerified) {
    const codePrefix = newCompany.tradeName
      .replace(/[^A-Za-z]/g, '')
      .slice(0, 3)
      .toUpperCase() || 'CMP';
    primaryBranch = {
      branchId: `br_${companyId}_main`,
      companyId,
      companyName: newCompany.tradeName,
      companyPlan: newCompany.subscription.planId,
      companySubscriptionStatus: 'active',
      branchName: `${newCompany.contact.city || 'Main'} Primary Branch`,
      branchCode: `${codePrefix}-MAIN-01`,
      branchType: 'Store',
      isPrimary: true,
      address: {
        street: newCompany.gstDetails.registeredAddress || newCompany.contact.city,
        city: newCompany.contact.city,
        state: newCompany.contact.state,
        stateCode: newCompany.gstDetails.stateCode,
        pinCode: newCompany.contact.pinCode,
        country: 'India',
        contactMobile: newCompany.contact.mobile,
        email: newCompany.contact.email,
      },
      gstDetails: {
        registrationStatus: newCompany.gstDetails.gstRegistered ? 'same_as_company' : 'unregistered',
        gstin: newCompany.gstDetails.gstin,
        state: newCompany.contact.state,
        stateCode: newCompany.gstDetails.stateCode,
        taxJurisdiction: `${newCompany.contact.state} State GST`,
      },
      management: {
        managerName: newCompany.inventoryAccess.managerName || newCompany.inventoryAccess.ownerName,
        assignedStaffIds: newCompany.inventoryAccess.assignedStaffIds,
        staffCount: 1,
        openingCash: newCompany.accountingSetup.openingCashBalance,
        openingBankBalance: newCompany.accountingSetup.openingBankBalance,
        currentCashBalance: newCompany.accountingSetup.openingCashBalance,
        currentBankBalance: newCompany.accountingSetup.openingBankBalance,
      },
      invoiceSettings: {
        invoicePrefix: newCompany.accountingSetup.invoicePrefix,
        startingInvoiceNumber: newCompany.accountingSetup.startingInvoiceNumber,
        invoiceTemplate: newCompany.accountingSetup.invoiceTemplate,
      },
      inventorySettings: {
        openingStockValue: 0,
        assignedProductCount: 0,
        preventNegativeStock: newCompany.inventoryAccess.preventNegativeStock,
        lowStockAlertThreshold: 10,
      },
      entitlement: {
        type: 'primary_included',
        monthlyFee: 0,
        gstAmount: 0,
        totalMonthlyAmount: 0,
        paymentStatus: 'free',
      },
      branchStatus: 'active',
      metrics: {
        todaySales: 0,
        monthlySales: 0,
        monthlyPurchases: 0,
        monthlyExpenses: 0,
        pendingPayments: 0,
        profitLoss: 0,
        lowStockCount: 0,
        totalStockUnits: 0,
        totalStockValue: 0,
      },
      createdAt: now,
      updatedAt: now,
    };
    branchesStore.push(primaryBranch);
  }

  const paymentRecord: CompanyBranchPaymentRecord = {
    paymentId: `pay_cmp_${Date.now()}`,
    ownerId,
    companyId,
    companyName: newCompany.tradeName,
    paymentType: 'company_creation_and_subscription',
    lineItems: quote.lineItems,
    subtotalAmount: quote.subtotalAmount,
    taxAmount: quote.taxAmount,
    totalAmount: quote.totalAmount,
    gatewayOrderId: `ord_${companyId}`,
    gatewayPaymentId: isVerified ? `UTR${Date.now()}` : undefined,
    idempotencyKey: payload.idempotencyKey,
    verificationStatus,
    paymentMethod: payload.paymentMethod || 'upi',
    createdAt: now,
    verifiedAt: isVerified ? now : undefined,
  };
  companyBranchPaymentsStore.unshift(paymentRecord);

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId,
    companyName: newCompany.tradeName,
    actorId: ownerId,
    actorName: newCompany.inventoryAccess.ownerName,
    actorRole: 'Primary Owner',
    category: 'company',
    action: isVerified ? 'COMPANY_CREATED_AND_ACTIVATED' : 'COMPANY_SAVED_PENDING_PAYMENT',
    details: isVerified
      ? `Created company "${newCompany.tradeName}" on ${quote.planSpec.name} (${
          quote.freeCompanySlotUsed ? 'Creation Fee ₹0 via Free Slot' : 'Creation Fee ₹299 + GST'
        }).`
      : `Saved company "${newCompany.tradeName}" in ${verificationStatus} state. Paid entitlements are locked until payment is verified.`,
    timestamp: now,
  });

  const entitlementSummary = calculateAccountEntitlementSummary(ownerId);
  const response = {
    success: isVerified,
    company: newCompany,
    primaryBranch,
    paymentRecord,
    entitlementSummary,
    message: isVerified
      ? `Company "${newCompany.tradeName}" and its ${quote.planSpec.name} subscription are now active!`
      : verificationStatus === 'pending'
      ? `Payment is pending verification. "${newCompany.tradeName}" has been saved in Payment Pending state without activating paid entitlements.`
      : `Payment failed. "${newCompany.tradeName}" has been saved as Draft. You can retry payment anytime.`,
  };

  if (payload.idempotencyKey) {
    processedIdempotencyKeys.set(payload.idempotencyKey, response);
  }
  return response;
}

export function retryCompanyPayment(
  companyId: string,
  paymentMethod: 'upi' | 'card' | 'netbanking' = 'upi'
) {
  const company = companiesStore.find((c) => c.companyId === companyId);
  if (!company) {
    throw new Error('Company not found');
  }

  const now = new Date().toISOString();
  company.companyStatus = 'active';
  company.subscription.status = 'active';
  company.subscription.paymentReference = `UTR${Date.now()}`;
  company.creationEntitlement.paymentStatus =
    company.creationEntitlement.type === 'free_additional' ? 'free' : 'paid';
  company.updatedAt = now;

  // Ensure primary branch exists
  let primaryBranch = branchesStore.find((b) => b.companyId === companyId && b.isPrimary);
  if (!primaryBranch) {
    const codePrefix =
      company.tradeName
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase() || 'CMP';
    primaryBranch = {
      branchId: `br_${companyId}_main`,
      companyId,
      companyName: company.tradeName,
      companyPlan: company.subscription.planId,
      companySubscriptionStatus: 'active',
      branchName: `${company.contact.city || 'Main'} Primary Branch`,
      branchCode: `${codePrefix}-MAIN-01`,
      branchType: 'Store',
      isPrimary: true,
      address: {
        street: company.gstDetails.registeredAddress || company.contact.city,
        city: company.contact.city,
        state: company.contact.state,
        stateCode: company.gstDetails.stateCode,
        pinCode: company.contact.pinCode,
        country: 'India',
        contactMobile: company.contact.mobile,
        email: company.contact.email,
      },
      gstDetails: {
        registrationStatus: company.gstDetails.gstRegistered ? 'same_as_company' : 'unregistered',
        gstin: company.gstDetails.gstin,
        state: company.contact.state,
        stateCode: company.gstDetails.stateCode,
        taxJurisdiction: `${company.contact.state} State GST`,
      },
      management: {
        managerName: company.inventoryAccess.managerName || company.inventoryAccess.ownerName,
        assignedStaffIds: company.inventoryAccess.assignedStaffIds,
        staffCount: 1,
        openingCash: company.accountingSetup.openingCashBalance,
        openingBankBalance: company.accountingSetup.openingBankBalance,
        currentCashBalance: company.accountingSetup.openingCashBalance,
        currentBankBalance: company.accountingSetup.openingBankBalance,
      },
      invoiceSettings: {
        invoicePrefix: company.accountingSetup.invoicePrefix,
        startingInvoiceNumber: company.accountingSetup.startingInvoiceNumber,
        invoiceTemplate: company.accountingSetup.invoiceTemplate,
      },
      inventorySettings: {
        openingStockValue: 0,
        assignedProductCount: 0,
        preventNegativeStock: company.inventoryAccess.preventNegativeStock,
        lowStockAlertThreshold: 10,
      },
      entitlement: {
        type: 'primary_included',
        monthlyFee: 0,
        gstAmount: 0,
        totalMonthlyAmount: 0,
        paymentStatus: 'free',
      },
      branchStatus: 'active',
      metrics: {
        todaySales: 0,
        monthlySales: 0,
        monthlyPurchases: 0,
        monthlyExpenses: 0,
        pendingPayments: 0,
        profitLoss: 0,
        lowStockCount: 0,
        totalStockUnits: 0,
        totalStockValue: 0,
      },
      createdAt: now,
      updatedAt: now,
    };
    branchesStore.push(primaryBranch);
  }

  const payment = companyBranchPaymentsStore.find((p) => p.companyId === companyId);
  if (payment) {
    payment.verificationStatus = 'verified';
    payment.paymentMethod = paymentMethod;
    payment.verifiedAt = now;
    payment.gatewayPaymentId = `UTR${Date.now()}`;
  }

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId,
    companyName: company.tradeName,
    actorId: company.primaryOwnerId,
    actorName: company.inventoryAccess.ownerName,
    actorRole: 'Primary Owner',
    category: 'company',
    action: 'COMPANY_PAYMENT_VERIFIED_ON_RETRY',
    details: `Payment verified and company "${company.tradeName}" activated.`,
    timestamp: now,
  });

  return {
    success: true,
    company,
    primaryBranch,
    entitlementSummary: calculateAccountEntitlementSummary(company.primaryOwnerId),
  };
}

// ============================================================================
// BRANCH CREATION & FREE-SLOT / PAID ADD-ON WORKFLOW (SECTIONS 5 & 6)
// ============================================================================

export function createAndVerifyBranch(payload: {
  ownerId?: string;
  idempotencyKey: string;
  companyId: string;
  paymentSimulationStatus?: 'verified' | 'pending' | 'failed';
  paymentMethod?: 'upi' | 'card' | 'netbanking';
  branchDetails: {
    branchName: string;
    branchCode: string;
    branchType: BranchRecord['branchType'];
  };
  address: BranchRecord['address'];
  gstDetails: BranchRecord['gstDetails'];
  management: {
    managerName: string;
    managerPhone?: string;
    assignedStaffIds: string[];
    openingCash: number;
    openingBankBalance: number;
  };
  invoiceSettings: BranchRecord['invoiceSettings'];
  inventorySettings: {
    openingStockValue: number;
    assignedProductCount: number;
    preventNegativeStock: boolean;
    lowStockAlertThreshold: number;
  };
}): {
  success: boolean;
  branch: BranchRecord;
  paymentRecord?: CompanyBranchPaymentRecord;
  entitlementSummary: AccountEntitlementSummary;
  message: string;
} {
  const ownerId = payload.ownerId || PRIMARY_OWNER_ID;
  if (payload.idempotencyKey && processedIdempotencyKeys.has(payload.idempotencyKey)) {
    return processedIdempotencyKeys.get(payload.idempotencyKey);
  }

  const parentCompany = companiesStore.find((c) => c.companyId === payload.companyId);
  if (!parentCompany) {
    throw new Error('Selected parent company does not exist.');
  }

  // Ensure branch code uniqueness within company
  const cleanCode = payload.branchDetails.branchCode.trim().toUpperCase();
  const codeConflict = branchesStore.find(
    (b) => b.companyId === payload.companyId && b.branchCode.toUpperCase() === cleanCode
  );
  if (codeConflict) {
    throw new Error(`Branch code "${cleanCode}" is already used by "${codeConflict.branchName}".`);
  }

  // Validate GST relationship with parent company
  if (
    payload.gstDetails.registrationStatus === 'same_as_company' &&
    parentCompany.gstDetails.gstRegistered
  ) {
    payload.gstDetails.gstin = parentCompany.gstDetails.gstin;
  }

  const summaryBefore = calculateAccountEntitlementSummary(ownerId);
  const hasFreeSlot = summaryBefore.remainingFreeAdditionalBranchSlots > 0;
  const now = new Date().toISOString();
  const renewalDate = new Date(Date.now() + 30 * 86400000).toISOString();

  // If a free slot is available, no payment is required!
  const verificationStatus = hasFreeSlot
    ? 'verified'
    : payload.paymentSimulationStatus || 'verified';
  const isVerified = verificationStatus === 'verified';

  const branchId = `br_${Date.now().toString().slice(-6)}`;

  const newBranch: BranchRecord = {
    branchId,
    companyId: parentCompany.companyId,
    companyName: parentCompany.tradeName,
    companyPlan: parentCompany.subscription.planId,
    companySubscriptionStatus: parentCompany.subscription.status,
    branchName: payload.branchDetails.branchName.trim(),
    branchCode: cleanCode,
    branchType: payload.branchDetails.branchType || 'Store',
    isPrimary: false,
    address: {
      street: payload.address.street || '',
      city: payload.address.city || parentCompany.contact.city,
      state: payload.address.state || parentCompany.contact.state,
      stateCode: payload.address.stateCode || parentCompany.gstDetails.stateCode,
      pinCode: payload.address.pinCode || parentCompany.contact.pinCode,
      country: payload.address.country || 'India',
      contactMobile: payload.address.contactMobile || parentCompany.contact.mobile,
      email: payload.address.email || parentCompany.contact.email,
    },
    gstDetails: {
      registrationStatus: payload.gstDetails.registrationStatus || 'same_as_company',
      gstin: payload.gstDetails.gstin || parentCompany.gstDetails.gstin || '',
      state: payload.gstDetails.state || payload.address.state || parentCompany.contact.state,
      stateCode: payload.gstDetails.stateCode || parentCompany.gstDetails.stateCode,
      taxJurisdiction:
        payload.gstDetails.taxJurisdiction ||
        `${payload.address.state || parentCompany.contact.state} State GST`,
    },
    management: {
      managerName: payload.management.managerName || 'Branch Manager',
      managerPhone: payload.management.managerPhone || '',
      assignedStaffIds: payload.management.assignedStaffIds || [],
      staffCount: Math.max(1, (payload.management.assignedStaffIds || []).length),
      openingCash: Number(payload.management.openingCash || 0),
      openingBankBalance: Number(payload.management.openingBankBalance || 0),
      currentCashBalance: Number(payload.management.openingCash || 0),
      currentBankBalance: Number(payload.management.openingBankBalance || 0),
    },
    invoiceSettings: {
      invoicePrefix: payload.invoiceSettings.invoicePrefix || `${cleanCode}-INV-`,
      startingInvoiceNumber: Number(payload.invoiceSettings.startingInvoiceNumber || 1001),
      invoiceTemplate:
        payload.invoiceSettings.invoiceTemplate || parentCompany.accountingSetup.invoiceTemplate,
    },
    inventorySettings: {
      openingStockValue: Number(payload.inventorySettings.openingStockValue || 0),
      assignedProductCount:
        Number(payload.inventorySettings.assignedProductCount) || parentCompany.usage.productsCount,
      preventNegativeStock: payload.inventorySettings.preventNegativeStock ?? true,
      lowStockAlertThreshold: Number(payload.inventorySettings.lowStockAlertThreshold || 10),
    },
    entitlement: {
      type: hasFreeSlot ? 'free_additional' : 'paid_additional',
      monthlyFee: hasFreeSlot ? 0 : summaryBefore.branchAddonMonthlyBase,
      gstAmount: hasFreeSlot ? 0 : summaryBefore.branchAddonMonthlyGst,
      totalMonthlyAmount: hasFreeSlot ? 0 : summaryBefore.branchAddonMonthlyTotal,
      addonSubscriptionId: hasFreeSlot ? undefined : `baddon_${branchId}`,
      paymentOrderId: hasFreeSlot ? undefined : `ord_br_${branchId}`,
      paymentStatus: hasFreeSlot
        ? 'free'
        : isVerified
        ? 'paid'
        : verificationStatus === 'pending'
        ? 'pending'
        : 'failed',
      renewalDate: hasFreeSlot ? parentCompany.subscription.renewalDate : renewalDate,
    },
    branchStatus: isVerified
      ? 'active'
      : verificationStatus === 'pending'
      ? 'payment_pending'
      : 'draft',
    metrics: {
      todaySales: 0,
      monthlySales: 0,
      monthlyPurchases: 0,
      monthlyExpenses: 0,
      pendingPayments: 0,
      profitLoss: 0,
      lowStockCount: 0,
      totalStockUnits: 0,
      totalStockValue: Number(payload.inventorySettings.openingStockValue || 0),
    },
    pinSecurity: {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: now,
      failedAttempts: 0,
    },
    createdAt: now,
    updatedAt: now,
  };

  // Generate unique 6-digit PIN and store its salted SHA-256 hash on the server
  const generatedPinOnce = generateUniqueBranchPin();
  branchPinHashesStore.set(branchId, hashBranchPin(generatedPinOnce));

  branchesStore.push(newBranch);

  let paymentRecord: CompanyBranchPaymentRecord | undefined;
  if (!hasFreeSlot) {
    paymentRecord = {
      paymentId: `pay_br_${Date.now()}`,
      ownerId,
      companyId: parentCompany.companyId,
      companyName: parentCompany.tradeName,
      branchId,
      branchName: newBranch.branchName,
      paymentType: 'branch_addon',
      lineItems: [
        {
          label: `Additional Branch Add-on (${newBranch.branchName}) — ₹159/month`,
          type: 'branch_addon',
          baseAmount: summaryBefore.branchAddonMonthlyBase,
          gstRate: 18,
          gstAmount: summaryBefore.branchAddonMonthlyGst,
          totalAmount: summaryBefore.branchAddonMonthlyTotal,
          billingType: 'monthly',
        },
      ],
      subtotalAmount: summaryBefore.branchAddonMonthlyBase,
      taxAmount: summaryBefore.branchAddonMonthlyGst,
      totalAmount: summaryBefore.branchAddonMonthlyTotal,
      gatewayOrderId: `ord_br_${branchId}`,
      gatewayPaymentId: isVerified ? `UTR${Date.now()}` : undefined,
      idempotencyKey: payload.idempotencyKey,
      verificationStatus,
      paymentMethod: payload.paymentMethod || 'upi',
      createdAt: now,
      verifiedAt: isVerified ? now : undefined,
    };
    companyBranchPaymentsStore.unshift(paymentRecord);
  }

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: parentCompany.companyId,
    companyName: parentCompany.tradeName,
    branchId,
    branchName: newBranch.branchName,
    actorId: ownerId,
    actorName: parentCompany.inventoryAccess.ownerName,
    actorRole: 'Primary Owner',
    category: 'branch',
    action: isVerified
      ? hasFreeSlot
        ? 'FREE_BRANCH_CREATED'
        : 'PAID_BRANCH_ADDON_ACTIVATED'
      : 'BRANCH_SAVED_PENDING_PAYMENT',
    details: isVerified
      ? hasFreeSlot
        ? `Created branch "${newBranch.branchName}" (${newBranch.branchCode}) under "${parentCompany.tradeName}" using available Account-Level Free Branch Slot (₹0 fee). Unique 6-digit Branch PIN generated and encrypted.`
        : `Verified ₹159/mo + GST payment and activated branch "${newBranch.branchName}" (${newBranch.branchCode}) under "${parentCompany.tradeName}". Unique 6-digit Branch PIN generated and encrypted.`
      : `Branch "${newBranch.branchName}" saved in ${verificationStatus} state. Branch will become operational only after backend payment verification.`,
    timestamp: now,
  });

  const entitlementSummary = calculateAccountEntitlementSummary(ownerId);
  const result = {
    success: isVerified,
    branch: newBranch,
    generatedPinOnce: isVerified ? generatedPinOnce : undefined,
    paymentRecord,
    entitlementSummary,
    message: isVerified
      ? hasFreeSlot
        ? `Branch "${newBranch.branchName}" activated using your free additional branch slot!`
        : `Payment verified! Additional Branch "${newBranch.branchName}" is now active and inherits ${parentCompany.subscription.planName}.`
      : verificationStatus === 'pending'
      ? `Payment is pending verification. Branch "${newBranch.branchName}" is saved in Payment Pending state and is not yet operational.`
      : `Payment failed. Branch "${newBranch.branchName}" was not activated and no free slot was consumed. You can retry payment anytime.`,
  };

  if (payload.idempotencyKey) {
    processedIdempotencyKeys.set(payload.idempotencyKey, result);
  }
  return result;
}

export function retryBranchPayment(
  branchId: string,
  paymentMethod: 'upi' | 'card' | 'netbanking' = 'upi'
) {
  const branch = branchesStore.find((b) => b.branchId === branchId);
  if (!branch) {
    throw new Error('Branch not found');
  }
  const now = new Date().toISOString();
  branch.branchStatus = 'active';
  branch.entitlement.paymentStatus = 'paid';
  branch.entitlement.renewalDate = new Date(Date.now() + 30 * 86400000).toISOString();
  branch.updatedAt = now;

  const payment = companyBranchPaymentsStore.find((p) => p.branchId === branchId);
  if (payment) {
    payment.verificationStatus = 'verified';
    payment.paymentMethod = paymentMethod;
    payment.verifiedAt = now;
    payment.gatewayPaymentId = `UTR${Date.now()}`;
  }

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: branch.companyId,
    companyName: branch.companyName,
    branchId: branch.branchId,
    branchName: branch.branchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: 'Primary Owner',
    actorRole: 'Primary Owner',
    category: 'branch',
    action: 'BRANCH_PAYMENT_VERIFIED_ON_RETRY',
    details: `Payment verified on retry. Branch "${branch.branchName}" is now active.`,
    timestamp: now,
  });

  return {
    success: true,
    branch,
    entitlementSummary: calculateAccountEntitlementSummary(PRIMARY_OWNER_ID),
  };
}

// ============================================================================
// +100 INVOICES FOR ₹50 ADD-ON WORKFLOW (USER EXPLICIT REQUEST)
// ============================================================================

export function purchase100InvoicesAddon(payload: {
  companyId: string;
  packsCount: number;
  paymentMethod?: 'upi' | 'card' | 'netbanking';
  idempotencyKey: string;
}) {
  if (payload.idempotencyKey && processedIdempotencyKeys.has(payload.idempotencyKey)) {
    return processedIdempotencyKeys.get(payload.idempotencyKey);
  }

  const company = companiesStore.find((c) => c.companyId === payload.companyId);
  if (!company) {
    throw new Error('Selected company not found.');
  }

  const packs = Math.max(1, Math.min(100, Math.floor(Number(payload.packsCount) || 1)));
  const baseAmount = packs * APPROVED_ADDONS_PRICING.additional100InvoicesPack; // ₹50 per 100 invoices
  const gstAmount = Number(((baseAmount * 18) / 100).toFixed(2));
  const totalAmount = Number((baseAmount + gstAmount).toFixed(2));
  const invoicesAdded = packs * 100;
  const now = new Date().toISOString();

  company.usage.additionalInvoicePacks = (company.usage.additionalInvoicePacks || 0) + packs;
  company.usage.additionalInvoicesAllowance =
    (company.usage.additionalInvoicesAllowance || 0) + invoicesAdded;
  company.usage.invoicesLimit =
    company.usage.baseInvoicesLimit + company.usage.additionalInvoicesAllowance;
  company.updatedAt = now;

  const paymentRecord: CompanyBranchPaymentRecord = {
    paymentId: `pay_inv_${Date.now()}`,
    ownerId: company.primaryOwnerId,
    companyId: company.companyId,
    companyName: company.tradeName,
    paymentType: 'invoices_100_addon',
    lineItems: [
      {
        label: `Additional Invoices Add-on (${packs} Pack${packs > 1 ? 's' : ''} × 100 Invoices @ ₹50)`,
        type: 'invoices_100_addon',
        baseAmount,
        gstRate: 18,
        gstAmount,
        totalAmount,
        billingType: 'monthly',
      },
    ],
    subtotalAmount: baseAmount,
    taxAmount: gstAmount,
    totalAmount,
    gatewayOrderId: `ord_inv_${Date.now()}`,
    gatewayPaymentId: `UTR${Date.now()}`,
    idempotencyKey: payload.idempotencyKey,
    verificationStatus: 'verified',
    paymentMethod: payload.paymentMethod || 'upi',
    createdAt: now,
    verifiedAt: now,
  };
  companyBranchPaymentsStore.unshift(paymentRecord);

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: company.companyId,
    companyName: company.tradeName,
    actorId: company.primaryOwnerId,
    actorName: company.inventoryAccess.ownerName,
    actorRole: 'Primary Owner',
    category: 'addon',
    action: 'INVOICES_100_ADDON_ACTIVATED',
    details: `Activated +${invoicesAdded} Sales Invoices Add-on (${packs} × ₹50 + GST = ₹${totalAmount}) for "${company.tradeName}". New monthly invoice limit: ${company.usage.invoicesLimit}.`,
    timestamp: now,
  });

  const result = {
    success: true,
    company,
    paymentRecord,
    invoicesAdded,
    newInvoicesLimit: company.usage.invoicesLimit,
    entitlementSummary: calculateAccountEntitlementSummary(company.primaryOwnerId),
    message: `Successfully added +${invoicesAdded} invoices to ${company.tradeName} (₹${baseAmount} + GST)!`,
  };

  if (payload.idempotencyKey) {
    processedIdempotencyKeys.set(payload.idempotencyKey, result);
  }
  return result;
}

// ============================================================================
// STOCK TRANSFER WORKFLOW (SECTION 9)
// 1. Requested -> 2. Approved -> 3. Dispatched -> 4. In Transit -> 5. Received / Rejected / Cancelled
// ============================================================================

export function createStockTransferRequest(payload: {
  companyId: string;
  sourceBranchId: string;
  destinationBranchId: string;
  items: {
    productId: string;
    productName: string;
    sku: string;
    unit: string;
    requestedQty: number;
    unitCost: number;
  }[];
  notes?: string;
  actorName: string;
}): StockTransferRecord {
  if (payload.sourceBranchId === payload.destinationBranchId) {
    throw new Error('Source branch and destination branch cannot be the same.');
  }

  const sourceBranch = branchesStore.find((b) => b.branchId === payload.sourceBranchId);
  const destBranch = branchesStore.find((b) => b.branchId === payload.destinationBranchId);
  if (!sourceBranch || !destBranch) {
    throw new Error('Source or destination branch not found.');
  }

  if (sourceBranch.companyId !== payload.companyId || destBranch.companyId !== payload.companyId) {
    throw new Error(
      'Cross-company stock transfers are prohibited. Source and destination branches must belong to the same company.'
    );
  }

  const lineItems = payload.items.map((item) => {
    const stockRec = branchStockStore.find(
      (s) => s.branchId === payload.sourceBranchId && s.productId === item.productId
    );
    const available = stockRec ? stockRec.stock : 50;
    const qty = Math.max(1, Number(item.requestedQty) || 1);

    if (sourceBranch.inventorySettings.preventNegativeStock && qty > available) {
      throw new Error(
        `Insufficient stock for "${item.productName}" at ${sourceBranch.branchName} (Requested: ${qty}, Available: ${available}). Negative stock is prohibited.`
      );
    }

    return {
      productId: item.productId,
      productName: item.productName,
      sku: item.sku,
      unit: item.unit || 'PCS',
      availableAtSource: available,
      requestedQty: qty,
      approvedQty: qty,
      dispatchedQty: 0,
      receivedQty: 0,
      unitCost: Number(item.unitCost || 0),
    };
  });

  const totalItemsCount = lineItems.reduce((s, i) => s + i.requestedQty, 0);
  const totalValue = lineItems.reduce((s, i) => s + i.requestedQty * i.unitCost, 0);
  const now = new Date().toISOString();

  const newTransfer: StockTransferRecord = {
    transferId: `stf_${Date.now().toString().slice(-6)}`,
    transferNumber: `TRF-2026-${String(stockTransfersStore.length + 1).padStart(3, '0')}`,
    companyId: payload.companyId,
    companyName: sourceBranch.companyName,
    sourceBranchId: sourceBranch.branchId,
    sourceBranchName: sourceBranch.branchName,
    destinationBranchId: destBranch.branchId,
    destinationBranchName: destBranch.branchName,
    items: lineItems,
    totalItemsCount,
    totalValue,
    status: 'requested',
    notes: payload.notes || 'Inter-branch stock transfer',
    requestedBy: payload.actorName || 'Branch Manager',
    requestedAt: now,
    timeline: [
      {
        status: 'requested',
        actor: payload.actorName || 'Branch Manager',
        timestamp: now,
        note: `Transfer request created for ${totalItemsCount} units from ${sourceBranch.branchName} to ${destBranch.branchName}.`,
      },
    ],
  };

  stockTransfersStore.unshift(newTransfer);

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: payload.companyId,
    companyName: sourceBranch.companyName,
    branchId: sourceBranch.branchId,
    branchName: sourceBranch.branchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: payload.actorName || 'Branch Manager',
    actorRole: 'Manager',
    category: 'stock_transfer',
    action: 'STOCK_TRANSFER_REQUESTED',
    details: `Created ${newTransfer.transferNumber} (${totalItemsCount} units) from ${sourceBranch.branchName} to ${destBranch.branchName}.`,
    timestamp: now,
  });

  return newTransfer;
}

export function transitionStockTransferStatus(payload: {
  transferId: string;
  targetStatus: StockTransferStatus;
  actorName: string;
  note?: string;
  vehicleDetails?: string;
  referenceNumber?: string;
  reconciliationNote?: string;
  itemReceipts?: {
    productId: string;
    receivedQty: number;
    damagedQty?: number;
    missingQty?: number;
  }[];
}): StockTransferRecord {
  const transfer = stockTransfersStore.find((t) => t.transferId === payload.transferId);
  if (!transfer) {
    throw new Error('Stock transfer record not found.');
  }

  if (
    transfer.status === 'received' ||
    transfer.status === 'reconciled' ||
    transfer.status === 'rejected' ||
    transfer.status === 'cancelled'
  ) {
    throw new Error(`Transfer ${transfer.transferNumber} is already in terminal state (${transfer.status}).`);
  }

  const now = new Date().toISOString();
  const sourceBranch = branchesStore.find((b) => b.branchId === transfer.sourceBranchId);

  if (payload.vehicleDetails) transfer.vehicleDetails = payload.vehicleDetails;
  if (payload.referenceNumber) transfer.referenceNumber = payload.referenceNumber;
  if (payload.reconciliationNote) transfer.reconciliationNote = payload.reconciliationNote;

  // Rule: Source stock is reduced upon dispatch
  if (
    (payload.targetStatus === 'dispatched' || payload.targetStatus === 'in_transit') &&
    transfer.status !== 'dispatched' &&
    transfer.status !== 'in_transit'
  ) {
    for (const item of transfer.items) {
      const srcStock = branchStockStore.find(
        (s) => s.branchId === transfer.sourceBranchId && s.productId === item.productId
      );
      if (srcStock) {
        if (sourceBranch?.inventorySettings.preventNegativeStock && srcStock.stock < item.approvedQty) {
          throw new Error(
            `Cannot dispatch: Insufficient stock for "${item.productName}" at ${transfer.sourceBranchName}.`
          );
        }
        const prev = srcStock.stock;
        srcStock.stock = Math.max(0, srcStock.stock - item.approvedQty);
        srcStock.updatedAt = now;

        stockMovementsStore.unshift({
          movementId: `smov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          companyId: transfer.companyId,
          branchId: transfer.sourceBranchId,
          branchName: transfer.sourceBranchName,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          unit: item.unit,
          adjustmentType: 'Transfer Out',
          quantityChanged: -item.approvedQty,
          previousStock: prev,
          newStock: srcStock.stock,
          reason: `Dispatched ${transfer.transferNumber} to ${transfer.destinationBranchName}`,
          staffMember: payload.actorName,
          timestamp: now,
        });
      }
      item.dispatchedQty = item.approvedQty;
    }
    transfer.dispatchedBy = payload.actorName;
    transfer.dispatchedAt = now;
  }

    // Rule: Destination available stock increases ONLY after receipt confirmation (partially_received, received or reconciled)
  if (
    payload.targetStatus === 'partially_received' ||
    payload.targetStatus === 'received' ||
    payload.targetStatus === 'reconciled'
  ) {
    // If jumping straight from approved to received, deduct source first if not yet deducted
    if (transfer.status === 'requested' || transfer.status === 'approved') {
      for (const item of transfer.items) {
        const srcStock = branchStockStore.find(
          (s) => s.branchId === transfer.sourceBranchId && s.productId === item.productId
        );
        if (srcStock) {
          const prev = srcStock.stock;
          srcStock.stock = Math.max(0, srcStock.stock - item.approvedQty);
          srcStock.updatedAt = now;
          stockMovementsStore.unshift({
            movementId: `smov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            companyId: transfer.companyId,
            branchId: transfer.sourceBranchId,
            branchName: transfer.sourceBranchName,
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            unit: item.unit,
            adjustmentType: 'Transfer Out',
            quantityChanged: -item.approvedQty,
            previousStock: prev,
            newStock: srcStock.stock,
            reason: `Dispatched ${transfer.transferNumber} to ${transfer.destinationBranchName}`,
            staffMember: payload.actorName,
            timestamp: now,
          });
        }
        item.dispatchedQty = item.approvedQty;
      }
    }

    let hasDiscrepancy = false;
    for (const item of transfer.items) {
      const dispatched = item.dispatchedQty || item.approvedQty;
      const customReceipt = payload.itemReceipts?.find((r) => r.productId === item.productId);
      const alreadyReceived = item.receivedQty || 0;
      const defaultRemaining = Math.max(0, dispatched - alreadyReceived);
      const recQty =
        customReceipt !== undefined
          ? Math.max(0, Math.min(dispatched, Number(customReceipt.receivedQty)))
          : payload.targetStatus === 'partially_received'
          ? Math.max(1, Math.floor(defaultRemaining / 2))
          : dispatched;
      const deltaAddedNow = Math.max(0, recQty - alreadyReceived);
      const dmgQty = customReceipt?.damagedQty ? Math.max(0, Number(customReceipt.damagedQty)) : 0;
      const missQty =
        customReceipt?.missingQty !== undefined
          ? Math.max(0, Number(customReceipt.missingQty))
          : Math.max(0, dispatched - recQty - dmgQty);

      item.receivedQty = recQty;
      item.damagedQty = dmgQty;
      item.missingQty = missQty;

      if (recQty < dispatched || dmgQty > 0 || missQty > 0) {
        hasDiscrepancy = true;
      }

      if (deltaAddedNow > 0) {
        const destStock = branchStockStore.find(
          (s) => s.branchId === transfer.destinationBranchId && s.productId === item.productId
        );
        const prevDest = destStock ? destStock.stock : 0;
        if (destStock) {
          destStock.stock += deltaAddedNow;
          destStock.updatedAt = now;
        } else {
          branchStockStore.push({
            id: `bstk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            companyId: transfer.companyId,
            branchId: transfer.destinationBranchId,
            branchName: transfer.destinationBranchName,
            productId: item.productId,
            productName: item.productName,
            sku: item.sku,
            hsnCode: '0000',
            category: 'Transferred Stock',
            unit: item.unit,
            purchasePrice: item.unitCost,
            sellingPrice: Math.round(item.unitCost * 1.2),
            mrp: Math.round(item.unitCost * 1.3),
            gstRate: 18,
            stock: deltaAddedNow,
            openingStock: 0,
            minStockLevel: 5,
            updatedAt: now,
          });
        }

        stockMovementsStore.unshift({
          movementId: `smov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          companyId: transfer.companyId,
          branchId: transfer.destinationBranchId,
          branchName: transfer.destinationBranchName,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku,
          unit: item.unit,
          adjustmentType: 'Transfer In',
          quantityChanged: deltaAddedNow,
          previousStock: prevDest,
          newStock: prevDest + deltaAddedNow,
          reason: `Received ${transfer.transferNumber} from ${transfer.sourceBranchName}${
            dmgQty > 0 || missQty > 0 ? ` (Damaged: ${dmgQty}, Missing: ${missQty})` : ''
          }`,
          staffMember: payload.actorName,
          timestamp: now,
        });
      }
    }

    if (hasDiscrepancy && payload.targetStatus === 'received') {
      payload.targetStatus = 'partially_received';
    }
    transfer.receivedBy = payload.actorName;
    transfer.receivedAt = now;
  }

  if (payload.targetStatus === 'approved') {
    transfer.approvedBy = payload.actorName;
    transfer.approvedAt = now;
  }

  if (payload.targetStatus === 'rejected' || payload.targetStatus === 'cancelled') {
    // If already dispatched/in_transit and cancelled, restore source stock
    if (transfer.status === 'dispatched' || transfer.status === 'in_transit') {
      for (const item of transfer.items) {
        const srcStock = branchStockStore.find(
          (s) => s.branchId === transfer.sourceBranchId && s.productId === item.productId
        );
        if (srcStock) {
          srcStock.stock += item.dispatchedQty;
          srcStock.updatedAt = now;
        }
      }
    }
    transfer.rejectedOrCancelledBy = payload.actorName;
    transfer.rejectedOrCancelledAt = now;
    transfer.rejectionReason = payload.note || 'Cancelled by authorized user';
  }

  transfer.status = payload.targetStatus;
  transfer.timeline.push({
    status: payload.targetStatus,
    actor: payload.actorName,
    timestamp: now,
    note:
      payload.note ||
      `Transfer status updated to ${payload.targetStatus.replace('_', ' ').toUpperCase()}.`,
  });

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: transfer.companyId,
    companyName: transfer.companyName,
    branchId: transfer.destinationBranchId,
    branchName: transfer.destinationBranchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: payload.actorName,
    actorRole: 'Owner / Manager',
    category: 'stock_transfer',
    action: `STOCK_TRANSFER_${payload.targetStatus.toUpperCase()}`,
    details: `${transfer.transferNumber} (${transfer.totalItemsCount} units) marked as ${payload.targetStatus.toUpperCase()}.`,
    timestamp: now,
  });

  return transfer;
}

// ============================================================================
// BRANCH PIN SECURITY VERIFICATION, RESET & ADDITIONAL BRANCH REMOVAL
// ============================================================================

export function verifyBranchPin(payload: {
  branchId: string;
  pin?: string;
  accessRole: 'owner' | 'branch_manager';
  actorName?: string;
}): {
  success: boolean;
  verified: boolean;
  lockedUntil?: string;
  remainingAttempts?: number;
  message: string;
} {
  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Branch not found.');
  }

  const now = new Date();
  const nowIso = now.toISOString();

  if (!branch.pinSecurity) {
    branch.pinSecurity = {
      pinStatus: 'active',
      pinLength: 6,
      pinCreatedAt: branch.createdAt,
      failedAttempts: 0,
    };
  }

  // Primary Owner has direct access to all branches without requiring the Branch Manager PIN
  if (payload.accessRole === 'owner') {
    companyBranchActivityLogs.unshift({
      logId: `cblog_${Date.now()}`,
      companyId: branch.companyId,
      companyName: branch.companyName,
      branchId: branch.branchId,
      branchName: branch.branchName,
      actorId: PRIMARY_OWNER_ID,
      actorName: payload.actorName || 'Primary Owner',
      actorRole: 'Primary Owner',
      category: 'branch',
      action: 'BRANCH_DASHBOARD_OPENED_BY_OWNER',
      details: `Owner opened Branch Dashboard for "${branch.branchName}" (${branch.branchCode}).`,
      timestamp: nowIso,
    });
    return {
      success: true,
      verified: true,
      message: `Owner access verified for ${branch.branchName}.`,
    };
  }

  const pinSec = branch.pinSecurity || {
    pinStatus: 'active' as const,
    pinLength: 6,
    createdAt: branch.createdAt,
    lastResetAt: branch.createdAt,
    failedAttempts: 0,
  };
  branch.pinSecurity = pinSec;

  // Check if PIN is temporarily locked due to failed attempts
  if (pinSec.lockedUntil) {
    const lockUntilMs = new Date(pinSec.lockedUntil).getTime();
    if (now.getTime() < lockUntilMs) {
      const waitMinutes = Math.ceil((lockUntilMs - now.getTime()) / 60000);
      return {
        success: false,
        verified: false,
        lockedUntil: pinSec.lockedUntil,
        remainingAttempts: 0,
        message: `Branch PIN is temporarily locked due to multiple failed attempts. Try again in ${waitMinutes} minute(s) or ask the Primary Owner to reset the PIN.`,
      };
    } else {
      pinSec.pinStatus = 'active';
      pinSec.failedAttempts = 0;
      pinSec.lockedUntil = undefined;
    }
  }

  const cleanPin = String(payload.pin || '').trim();
  if (!/^\d{6}$/.test(cleanPin)) {
    return {
      success: false,
      verified: false,
      message: 'Please enter a valid 6-digit numeric Branch PIN.',
    };
  }

  const storedHash = branchPinHashesStore.get(branch.branchId);
  const candidateHash = hashBranchPin(cleanPin);

  if (storedHash && candidateHash === storedHash) {
    pinSec.failedAttempts = 0;
    pinSec.pinStatus = 'active';
    pinSec.lockedUntil = undefined;

    companyBranchActivityLogs.unshift({
      logId: `cblog_${Date.now()}`,
      companyId: branch.companyId,
      companyName: branch.companyName,
      branchId: branch.branchId,
      branchName: branch.branchName,
      actorId: branch.management.managerId || 'branch_mgr',
      actorName: payload.actorName || branch.management.managerName,
      actorRole: 'Branch Manager',
      category: 'branch',
      action: 'BRANCH_PIN_VERIFIED',
      details: `Branch Manager verified 6-digit PIN and opened Branch Dashboard for "${branch.branchName}".`,
      timestamp: nowIso,
    });

    return {
      success: true,
      verified: true,
      message: `Branch PIN verified for ${branch.branchName}.`,
    };
  }

  // Failed attempt handling (lock after 5 failed attempts for 5 minutes)
  pinSec.failedAttempts = (pinSec.failedAttempts || 0) + 1;
  const remaining = Math.max(0, 5 - pinSec.failedAttempts);

  if (pinSec.failedAttempts >= 5) {
    const lockUntilIso = new Date(now.getTime() + 5 * 60000).toISOString();
    pinSec.pinStatus = 'locked';
    pinSec.lockedUntil = lockUntilIso;

    companyBranchActivityLogs.unshift({
      logId: `cblog_${Date.now()}`,
      companyId: branch.companyId,
      companyName: branch.companyName,
      branchId: branch.branchId,
      branchName: branch.branchName,
      actorId: 'branch_mgr',
      actorName: payload.actorName || branch.management.managerName,
      actorRole: 'Branch Manager',
      category: 'branch',
      action: 'BRANCH_PIN_LOCKED',
      details: `5 consecutive failed PIN attempts detected for "${branch.branchName}". Branch PIN locked for 5 minutes.`,
      timestamp: nowIso,
    });

    return {
      success: false,
      verified: false,
      lockedUntil: lockUntilIso,
      remainingAttempts: 0,
      message: 'Branch PIN locked for 5 minutes after 5 failed attempts. Contact Primary Owner to reset PIN.',
    };
  }

  return {
    success: false,
    verified: false,
    remainingAttempts: remaining,
    message: `Invalid Branch PIN. ${remaining} attempt(s) remaining before temporary lockout.`,
  };
}

export function resetBranchPin(payload: {
  branchId: string;
  actorRole: 'owner' | 'branch_manager';
  actorName?: string;
  customNewPin?: string;
}): {
  success: boolean;
  branch: BranchRecord;
  newPinOnce: string;
  message: string;
} {
  if (payload.actorRole !== 'owner') {
    throw new Error('Only the Primary Business Owner is authorized to reset or regenerate a Branch PIN.');
  }

  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Branch not found.');
  }

  let newPin = payload.customNewPin ? String(payload.customNewPin).trim() : '';
  if (newPin) {
    if (!/^\d{6}$/.test(newPin)) {
      throw new Error('Custom Branch PIN must be an exact 6-digit number.');
    }
  } else {
    newPin = generateUniqueBranchPin();
  }

  const nowIso = new Date().toISOString();
  branchPinHashesStore.set(branch.branchId, hashBranchPin(newPin));

  const createdIso = branch.pinSecurity?.createdAt || branch.createdAt;
  branch.pinSecurity = {
    pinStatus: 'active',
    pinLength: 6,
    createdAt: createdIso,
    lastResetAt: nowIso,
    pinCreatedAt: createdIso,
    pinLastResetAt: nowIso,
    failedAttempts: 0,
    lockedUntil: undefined,
  };
  branch.updatedAt = nowIso;

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: branch.companyId,
    companyName: branch.companyName,
    branchId: branch.branchId,
    branchName: branch.branchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: payload.actorName || 'Primary Owner',
    actorRole: 'Primary Owner',
    category: 'branch',
    action: 'BRANCH_PIN_RESET',
    details: `Primary Owner regenerated a new 6-digit Branch PIN for "${branch.branchName}" (${branch.branchCode}). Previous PIN was immediately invalidated.`,
    timestamp: nowIso,
  });

  return {
    success: true,
    branch,
    newPinOnce: newPin,
    message: `New 6-digit Branch PIN generated for "${branch.branchName}". Copy and share it securely with the Branch Manager.`,
  };
}

export function removeAdditionalBranch(payload: {
  branchId: string;
  actorName?: string;
  reason?: string;
}): {
  success: boolean;
  removedBranch: BranchRecord;
  entitlementSummary: AccountEntitlementSummary;
  message: string;
} {
  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Branch not found.');
  }

  if (branch.isPrimary) {
    throw new Error('Main Branch cannot be removed. Every company must retain its Primary Main Branch.');
  }

  const nowIso = new Date().toISOString();
  branch.branchStatus = 'inactive';
  branch.entitlement.cancelAtPeriodEnd = true;
  branch.updatedAt = nowIso;

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: branch.companyId,
    companyName: branch.companyName,
    branchId: branch.branchId,
    branchName: branch.branchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: payload.actorName || 'Primary Owner',
    actorRole: 'Primary Owner',
    category: 'branch',
    action: 'ADDITIONAL_BRANCH_REMOVED',
    details: `Additional branch "${branch.branchName}" (${branch.branchCode}) was removed/deactivated by Owner. All historical invoices, purchases, stock movements, and GST records remain safely preserved.${
      payload.reason ? ` Reason: ${payload.reason}` : ''
    }`,
    timestamp: nowIso,
  });

  const entitlementSummary = calculateAccountEntitlementSummary(PRIMARY_OWNER_ID);
  return {
    success: true,
    removedBranch: branch,
    entitlementSummary,
    message: `Additional branch "${branch.branchName}" has been deactivated and removed from active POS operations. All historical invoices, stock movements, and accounting records are preserved.`,
  };
}

// ============================================================================
// SUBSCRIPTION EXPIRY, ADD-ON CANCELLATION & GRACE / READ-ONLY PROTECTION
// ============================================================================

export function updateCompanySubscriptionPlanOrStatus(payload: {
  companyId: string;
  action: 'upgrade_or_renew' | 'simulate_expiry' | 'cancel_subscription';
  planId?: CompanyPlanId;
  billingCycle?: 'monthly' | 'yearly';
}) {
  const company = companiesStore.find((c) => c.companyId === payload.companyId);
  if (!company) {
    throw new Error('Company not found');
  }
  const now = new Date().toISOString();

  if (payload.action === 'upgrade_or_renew') {
    const targetPlan = payload.planId || company.subscription.planId;
    const cycle = payload.billingCycle || company.subscription.billingCycle;
    const spec = CONFIRMED_COMPANY_PLANS[targetPlan];
    const baseAmt = cycle === 'yearly' ? spec.yearlyPrice : spec.monthlyPrice;
    const gstAmt = Number(((baseAmt * 18) / 100).toFixed(2));
    const totalAmt = Number((baseAmt + gstAmt).toFixed(2));

    company.subscription.planId = targetPlan;
    company.subscription.planName = spec.name;
    company.subscription.billingCycle = cycle;
    company.subscription.status = 'active';
    company.subscription.startDate = now;
    company.subscription.renewalDate = new Date(
      Date.now() + (cycle === 'yearly' ? 365 : 30) * 86400000
    ).toISOString();
    company.subscription.amount = baseAmt;
    company.subscription.gstAmount = gstAmt;
    company.subscription.totalPaid = totalAmt;
    company.companyStatus = 'active';

    // Update limits according to new plan
    company.usage.productsLimit = spec.productsLimit;
    company.usage.baseInvoicesLimit = spec.invoicesPerMonth;
    company.usage.invoicesLimit = spec.invoicesPerMonth + company.usage.additionalInvoicesAllowance;
    company.usage.purchasesLimit = spec.purchasesPerMonth;
    company.usage.staffLimit = spec.staffLimit;
    company.usage.aiLimit = spec.aiRequestsPerMonth;
    company.usage.whatsappDailyLimit = spec.whatsappPerDay;

    // Update all child branches to inherit the new plan
    for (const br of branchesStore.filter((b) => b.companyId === company.companyId)) {
      br.companyPlan = targetPlan;
      br.companySubscriptionStatus = 'active';
      if (br.branchStatus === 'read_only_grace') {
        br.branchStatus = 'active';
      }
    }
  } else if (payload.action === 'simulate_expiry' || payload.action === 'cancel_subscription') {
    company.subscription.status = payload.action === 'simulate_expiry' ? 'expired' : 'cancelled';
    company.companyStatus = 'expired_grace';
    for (const br of branchesStore.filter((b) => b.companyId === company.companyId)) {
      br.companySubscriptionStatus = company.subscription.status;
      if (br.branchStatus === 'active') {
        br.branchStatus = 'read_only_grace';
      }
    }
  }

  company.updatedAt = now;
  const entitlementSummary = calculateAccountEntitlementSummary(company.primaryOwnerId);
  return {
    success: true,
    company,
    entitlementSummary,
  };
}

export function cancelOrRenewBranchAddon(payload: {
  branchId: string;
  action: 'cancel_at_period_end' | 'renew_addon';
}) {
  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Branch not found');
  }
  const now = new Date().toISOString();

  if (payload.action === 'cancel_at_period_end') {
    branch.entitlement.cancelAtPeriodEnd = true;
    branch.branchStatus = 'read_only_grace';
  } else {
    branch.entitlement.cancelAtPeriodEnd = false;
    branch.entitlement.paymentStatus = 'paid';
    branch.entitlement.renewalDate = new Date(Date.now() + 30 * 86400000).toISOString();
    branch.branchStatus = 'active';
  }
  branch.updatedAt = now;

  return {
    success: true,
    branch,
    entitlementSummary: calculateAccountEntitlementSummary(PRIMARY_OWNER_ID),
  };
}

// ============================================================================
// BRANCH UPDATE, CODE IMMUTABILITY / CONTROLLED MIGRATION, PURCHASE & STOCK
// ============================================================================

export let branchPurchasesStore: Array<{
  id: string;
  companyId: string;
  branchId: string;
  branchCodeSnapshot: string;
  branchNameSnapshot: string;
  branchAddressSnapshot: string;
  purchaseNo: string;
  supplierInvoiceNumber: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  purchaseDate: string;
  items: Array<{
    productId: string;
    productName: string;
    sku?: string;
    hsnCode?: string;
    unit?: string;
    quantity: number;
    purchasePrice: number;
    gstRate: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    taxableAmount: number;
    total: number;
  }>;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  taxableAmount: number;
  discount: number;
  otherCharges: number;
  grandTotal: number;
  paymentStatus: 'paid' | 'pending' | 'partially_paid';
  purchaseStatus: 'received' | 'ordered' | 'cancelled';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  idempotencyKey?: string;
}> = [];

export function hasBranchTransactionsOnServer(branchId: string): boolean {
  const hasMovements = stockMovementsStore.some((m) => m.branchId === branchId);
  const hasTransfers = stockTransfersStore.some(
    (t) => t.sourceBranchId === branchId || t.destinationBranchId === branchId
  );
  const hasPurchases = branchPurchasesStore.some((p) => p.branchId === branchId);
  const hasStockRecords = branchStockStore.some((s) => s.branchId === branchId && s.stock > 0);
  return hasMovements || hasTransfers || hasPurchases || hasStockRecords;
}

export function verifyStaffBranchAccessOnServer(params: {
  branchId: string;
  actorId?: string;
  actorIsOwner?: boolean;
  assignedBranchIds?: string[];
  branchAssignmentMode?: 'single' | 'multiple' | 'all';
}): { authorized: boolean; reason?: string } {
  if (params.actorIsOwner || params.branchAssignmentMode === 'all') {
    return { authorized: true };
  }
  const branch = branchesStore.find((b) => b.branchId === params.branchId);
  if (!branch) {
    return { authorized: false, reason: 'Branch does not exist.' };
  }
  if (Array.isArray(params.assignedBranchIds) && params.assignedBranchIds.includes(params.branchId)) {
    return { authorized: true };
  }
  if (
    params.actorId &&
    Array.isArray(branch.management?.assignedStaffIds) &&
    branch.management.assignedStaffIds.includes(params.actorId)
  ) {
    return { authorized: true };
  }
  const membership = companyStaffStore.find(
    (m) =>
      m.userId === params.actorId &&
      m.status === 'active' &&
      (m.isPrimaryOwner ||
        m.isSecondaryOwner ||
        m.branchId === 'all' ||
        m.branchId === params.branchId ||
        (Array.isArray(m.assignedBranchIds) && m.assignedBranchIds.includes(params.branchId)))
  );
  if (membership) {
    return { authorized: true };
  }
  return {
    authorized: false,
    reason: `Access Denied: Staff member is not assigned to branch "${branch.branchCode} – ${branch.branchName}".`,
  };
}

export function updateBranchDetailsOnServer(payload: {
  branchId: string;
  actorName?: string;
  actorIsOwner?: boolean;
  controlledCodeMigrationConfirmed?: boolean;
  branchName?: string;
  branchCode?: string;
  branchType?: BranchRecord['branchType'];
  branchStatus?: BranchRecord['branchStatus'];
  address?: Partial<BranchRecord['address']>;
  gstDetails?: Partial<BranchRecord['gstDetails']>;
  management?: Partial<BranchRecord['management']>;
  inventorySettings?: Partial<BranchRecord['inventorySettings']>;
}): {
  success: boolean;
  branch: BranchRecord;
  codeMigrated?: boolean;
  message: string;
} {
  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Branch not found.');
  }

  const nextName =
    payload.branchName !== undefined ? payload.branchName.trim() : branch.branchName;
  if (!nextName) {
    throw new Error('Branch Name is mandatory.');
  }

  const nextCode =
    payload.branchCode !== undefined
      ? normalizeBranchCode(payload.branchCode)
      : normalizeBranchCode(branch.branchCode);
  if (!nextCode) {
    throw new Error('Branch Code is mandatory.');
  }

  const currentCode = normalizeBranchCode(branch.branchCode);
  let codeMigrated = false;

  if (nextCode !== currentCode) {
    // Check uniqueness within company
    const duplicate = branchesStore.find(
      (b) =>
        b.companyId === branch.companyId &&
        b.branchId !== branch.branchId &&
        normalizeBranchCode(b.branchCode) === nextCode
    );
    if (duplicate) {
      throw new Error(
        `Duplicate Branch Code: "${nextCode}" is already used by branch "${duplicate.branchName}" within this company.`
      );
    }

    const usedInTransactions = hasBranchTransactionsOnServer(branch.branchId);
    if (usedInTransactions) {
      if (!payload.actorIsOwner) {
        throw new Error(
          `Branch Code "${currentCode}" has already been used in purchase, stock, or inventory transactions. Unauthorized users cannot change an active Branch Code.`
        );
      }
      if (!payload.controlledCodeMigrationConfirmed) {
        throw new Error(
          `Branch Code "${currentCode}" is already referenced in active transactions. Changing it requires controlled migration confirmation by the Primary Owner.`
        );
      }
      // Controlled migration of branchCode across stock items & movements
      branchStockStore.forEach((s) => {
        if (s.branchId === branch.branchId) {
          s.branchCode = nextCode;
          s.branchName = nextName;
        }
      });
      stockMovementsStore.forEach((m) => {
        if (m.branchId === branch.branchId) {
          m.branchCode = nextCode;
          m.branchName = nextName;
        }
      });
      codeMigrated = true;
    }
  }

  const nowIso = new Date().toISOString();
  branch.branchName = nextName;
  branch.branchCode = nextCode;
  if (payload.branchType) branch.branchType = payload.branchType;
  if (payload.branchStatus) branch.branchStatus = payload.branchStatus;
  if (payload.address) {
    branch.address = { ...branch.address, ...payload.address };
  }
  if (payload.gstDetails) {
    branch.gstDetails = { ...branch.gstDetails, ...payload.gstDetails };
  }
  if (payload.management) {
    branch.management = {
      ...branch.management,
      ...payload.management,
      staffCount: Array.isArray(payload.management.assignedStaffIds)
        ? Math.max(1, payload.management.assignedStaffIds.length)
        : branch.management.staffCount,
    };
  }
  if (payload.inventorySettings) {
    branch.inventorySettings = { ...branch.inventorySettings, ...payload.inventorySettings };
  }
  branch.updatedAt = nowIso;

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: branch.companyId,
    companyName: branch.companyName,
    branchId: branch.branchId,
    branchName: branch.branchName,
    actorId: PRIMARY_OWNER_ID,
    actorName: payload.actorName || 'Primary Owner',
    actorRole: payload.actorIsOwner ? 'Primary Owner' : 'Branch Manager',
    category: 'branch',
    action: codeMigrated ? 'BRANCH_CODE_CONTROLLED_MIGRATION' : 'BRANCH_UPDATED',
    details: codeMigrated
      ? `Controlled migration completed: Branch code migrated from "${currentCode}" to "${nextCode}" for "${branch.branchName}".`
      : `Updated branch details for "${branch.branchCode} – ${branch.branchName}".`,
    timestamp: nowIso,
  });

  return {
    success: true,
    branch,
    codeMigrated,
    message: codeMigrated
      ? `Branch "${branch.branchName}" updated and code migrated from ${currentCode} to ${nextCode}.`
      : `Branch "${branch.branchCode} – ${branch.branchName}" updated successfully.`,
  };
}

export function recordBranchPurchaseOnServer(payload: {
  idempotencyKey?: string;
  companyId: string;
  branchId: string;
  actorId?: string;
  actorName?: string;
  actorIsOwner?: boolean;
  assignedBranchIds?: string[];
  purchaseNo: string;
  supplierInvoiceNumber?: string;
  supplierId: string;
  supplierName: string;
  supplierGstin?: string;
  purchaseDate: string;
  items: Array<{
    productId: string;
    productName: string;
    sku?: string;
    hsnCode?: string;
    category?: string;
    unit?: string;
    quantity: number;
    purchasePrice: number;
    sellingPrice?: number;
    mrp?: number;
    minStockLevel?: number;
    gstRate: number;
    cgstAmount?: number;
    sgstAmount?: number;
    igstAmount?: number;
    taxableAmount?: number;
    total: number;
  }>;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  taxableAmount?: number;
  discount?: number;
  otherCharges?: number;
  grandTotal: number;
  paymentStatus: 'paid' | 'pending' | 'partially_paid';
  purchaseStatus?: 'received' | 'ordered' | 'cancelled';
}) {
  if (payload.idempotencyKey && processedIdempotencyKeys.has(payload.idempotencyKey)) {
    return processedIdempotencyKeys.get(payload.idempotencyKey);
  }

  if (!payload.branchId) {
    throw new Error('Mandatory Field Missing: Please select "In Which Branch?" before saving the purchase bill.');
  }

  const branch = branchesStore.find((b) => b.branchId === payload.branchId);
  if (!branch) {
    throw new Error('Selected branch was not found.');
  }
  if (branch.companyId !== (payload.companyId || 'biz_01')) {
    throw new Error('Cross-company purchase is prohibited. Selected branch does not belong to the active company.');
  }
  if (branch.branchStatus === 'inactive') {
    throw new Error(`Branch "${branch.branchCode} – ${branch.branchName}" is inactive and cannot receive new purchase stock.`);
  }

  const access = verifyStaffBranchAccessOnServer({
    branchId: branch.branchId,
    actorId: payload.actorId,
    actorIsOwner: payload.actorIsOwner,
    assignedBranchIds: payload.assignedBranchIds,
  });
  if (!access.authorized) {
    throw new Error(access.reason || 'Unauthorized branch selection for purchase bill.');
  }

  const nowIso = new Date().toISOString();
  const branchAddressSnapshot = `${branch.address.street}, ${branch.address.city}, ${branch.address.state} - ${branch.address.pinCode}`;
  const purchaseStatus = payload.purchaseStatus || 'received';

  const purchaseRecord = {
    id: `pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    companyId: branch.companyId,
    branchId: branch.branchId,
    branchCodeSnapshot: branch.branchCode,
    branchNameSnapshot: branch.branchName,
    branchAddressSnapshot,
    purchaseNo: payload.purchaseNo,
    supplierInvoiceNumber: payload.supplierInvoiceNumber || payload.purchaseNo,
    supplierId: payload.supplierId,
    supplierName: payload.supplierName,
    supplierGstin: payload.supplierGstin,
    purchaseDate: payload.purchaseDate || nowIso,
    items: payload.items.map((it) => ({
      productId: it.productId,
      productName: it.productName,
      sku: it.sku || '',
      hsnCode: it.hsnCode || '',
      unit: it.unit || 'PCS',
      quantity: Math.max(0, Number(it.quantity) || 0),
      purchasePrice: Number(it.purchasePrice) || 0,
      gstRate: Number(it.gstRate) || 0,
      cgstAmount: Number(it.cgstAmount) || 0,
      sgstAmount: Number(it.sgstAmount) || 0,
      igstAmount: Number(it.igstAmount) || 0,
      taxableAmount: Number(it.taxableAmount) || 0,
      total: Number(it.total) || 0,
    })),
    cgstAmount: Number(payload.cgstAmount) || 0,
    sgstAmount: Number(payload.sgstAmount) || 0,
    igstAmount: Number(payload.igstAmount) || 0,
    taxableAmount: Number(payload.taxableAmount) || 0,
    discount: Number(payload.discount) || 0,
    otherCharges: Number(payload.otherCharges) || 0,
    grandTotal: Number(payload.grandTotal) || 0,
    paymentStatus: payload.paymentStatus || 'paid',
    purchaseStatus,
    createdBy: payload.actorName || 'Authorized Staff',
    createdAt: nowIso,
    updatedAt: nowIso,
    idempotencyKey: payload.idempotencyKey,
  };

  branchPurchasesStore.unshift(purchaseRecord);

  const updatedBranchStockItems: BranchStockItem[] = [];

  if (purchaseStatus === 'received') {
    for (const item of payload.items) {
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (!item.productId || qty <= 0) continue;

      let stockItem = branchStockStore.find(
        (s) => s.branchId === branch.branchId && s.productId === item.productId
      );
      const prevQty = stockItem ? stockItem.stock : 0;
      const newQty = prevQty + qty;

      if (stockItem) {
        stockItem.stock = newQty;
        stockItem.availableQuantity = Math.max(0, newQty - (stockItem.reservedQuantity || 0));
        stockItem.branchCode = branch.branchCode;
        stockItem.branchName = branch.branchName;
        if (item.purchasePrice > 0) stockItem.purchasePrice = item.purchasePrice;
        stockItem.updatedAt = nowIso;
      } else {
        stockItem = {
          id: `bstk_${branch.branchId}_${item.productId}`,
          companyId: branch.companyId,
          branchId: branch.branchId,
          branchCode: branch.branchCode,
          branchName: branch.branchName,
          productId: item.productId,
          productName: item.productName,
          sku: item.sku || `SKU-${item.productId}`,
          hsnCode: item.hsnCode || '0000',
          category: item.category || 'General',
          unit: item.unit || 'PCS',
          purchasePrice: Number(item.purchasePrice) || 0,
          sellingPrice: Number(item.sellingPrice) || Math.round((Number(item.purchasePrice) || 100) * 1.25),
          mrp: Number(item.mrp) || Math.round((Number(item.purchasePrice) || 100) * 1.4),
          gstRate: Number(item.gstRate) || 18,
          stock: newQty,
          reservedQuantity: 0,
          availableQuantity: newQty,
          openingStock: 0,
          minStockLevel: Number(item.minStockLevel) || 5,
          updatedAt: nowIso,
        };
        branchStockStore.push(stockItem);
      }

      updatedBranchStockItems.push(stockItem);

      stockMovementsStore.unshift({
        movementId: `smov_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        companyId: branch.companyId,
        branchId: branch.branchId,
        branchCode: branch.branchCode,
        branchName: branch.branchName,
        productId: item.productId,
        productName: item.productName,
        sku: stockItem.sku,
        unit: stockItem.unit,
        adjustmentType: 'Purchase In',
        previousStock: prevQty,
        quantityChanged: qty,
        newStock: newQty,
        reason: `Purchase Bill #${purchaseRecord.purchaseNo} (Supplier Inv: ${purchaseRecord.supplierInvoiceNumber}) in ${branch.branchCode} – ${branch.branchName}`,
        referenceNumber: purchaseRecord.purchaseNo,
        staffMember: payload.actorName || 'Authorized Staff',
        timestamp: nowIso,
      });
    }
  }

  // Recalculate branch stock metrics
  const branchItems = branchStockStore.filter((s) => s.branchId === branch.branchId);
  branch.metrics.totalStockUnits = branchItems.reduce((sum, s) => sum + s.stock, 0);
  branch.metrics.totalStockValue = branchItems.reduce(
    (sum, s) => sum + s.stock * s.purchasePrice,
    0
  );
  branch.metrics.lowStockCount = branchItems.filter(
    (s) => s.stock > 0 && s.stock <= s.minStockLevel
  ).length;
  branch.metrics.monthlyPurchases += purchaseRecord.grandTotal;

  companyBranchActivityLogs.unshift({
    logId: `cblog_${Date.now()}`,
    companyId: branch.companyId,
    companyName: branch.companyName,
    branchId: branch.branchId,
    branchName: branch.branchName,
    actorId: payload.actorId || PRIMARY_OWNER_ID,
    actorName: payload.actorName || 'Authorized Staff',
    actorRole: payload.actorIsOwner ? 'Primary Owner' : 'Branch Staff',
    category: 'inventory',
    action: 'BRANCH_PURCHASE_STOCK_RECEIVED',
    details: `Recorded Purchase Bill #${purchaseRecord.purchaseNo} (₹${purchaseRecord.grandTotal.toLocaleString('en-IN')}) exclusively in branch "${branch.branchCode} – ${branch.branchName}".`,
    timestamp: nowIso,
  });

  const response = {
    success: true,
    purchase: purchaseRecord,
    branch,
    updatedBranchStockItems,
    branchStock: branchStockStore,
    stockMovements: stockMovementsStore,
  };

  if (payload.idempotencyKey) {
    processedIdempotencyKeys.set(payload.idempotencyKey, response);
  }
  return response;
}

