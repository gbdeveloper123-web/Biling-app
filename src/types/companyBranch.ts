import { BankDetails } from './index';

export type LegalBusinessType =
  | 'Proprietorship'
  | 'Partnership'
  | 'LLP'
  | 'Private Limited'
  | 'Public Limited'
  | 'Other';

export type CompanyPlanId = 'starter' | 'pro' | 'business';

export type CompanySubscriptionStatus =
  | 'active'
  | 'trial'
  | 'payment_pending'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'read_only_grace';

export type BranchType =
  | 'Store'
  | 'Warehouse'
  | 'Office'
  | 'Other'
  | 'Retail Store'
  | 'Warehouse / Godown';

export type BranchEntitlementType = 'primary_included' | 'free_additional' | 'paid_additional';

export type BranchOperationalStatus =
  | 'active'
  | 'draft'
  | 'payment_pending'
  | 'read_only_grace'
  | 'inactive';

export type StockTransferStatus =
  | 'requested'
  | 'approved'
  | 'dispatched'
  | 'in_transit'
  | 'partially_received'
  | 'received'
  | 'reconciled'
  | 'rejected'
  | 'cancelled'
  | 'Pending Approval'
  | 'Approved'
  | 'Dispatched'
  | 'In Transit'
  | 'Received'
  | 'Cancelled';

export type CompanyStaffRole =
  | 'primary_owner'
  | 'secondary_owner'
  | 'company_manager'
  | 'branch_manager'
  | 'branch_supervisor'
  | 'accountant'
  | 'inventory_manager'
  | 'sales_executive'
  | 'cashier'
  | 'custom_staff';

export type CompanyPermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'cancel'
  | 'refund'
  | 'export'
  | 'print'
  | 'manage_staff'
  | 'manage_branch'
  | 'manage_inventory'
  | 'access_accounting'
  | 'access_gst_reports';

export interface CompanyStaffMembership {
  membershipId: string;
  companyId: string;
  branchId: string | 'all'; // 'all' for company-wide or primary assigned branchId
  branchName?: string;
  branchAssignmentMode?: 'single' | 'multiple' | 'all';
  assignedBranchIds?: string[];
  assignedBranchNames?: string[];
  employeeId?: string;
  photoUrl?: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  role: CompanyStaffRole;
  customRoleName?: string;
  isPrimaryOwner: boolean;
  isSecondaryOwner: boolean;
  permissions: CompanyPermissionAction[];
  modulePermissions?: string[];
  status: 'active' | 'suspended' | 'invited';
  createdAt: string;
}

export interface CompanyRecord {
  companyId: string;
  primaryOwnerId: string;
  legalName: string;
  tradeName: string;
  businessType: LegalBusinessType;
  businessCategory: string;
  logo?: string;
  gstDetails: {
    gstRegistered: boolean;
    gstin: string;
    pan: string;
    state: string;
    stateCode: string;
    registeredAddress: string;
    taxMode: 'exclusive' | 'inclusive';
    defaultGstRate: number;
  };
  contact: {
    mobile: string;
    email: string;
    city: string;
    state: string;
    pinCode: string;
  };
  accountingSetup: {
    financialYear: string;
    invoicePrefix: string;
    startingInvoiceNumber: number;
    defaultGstSettings: string;
    invoiceTemplate: string;
    bankDetails: BankDetails;
    openingCashBalance: number;
    openingBankBalance: number;
  };
  inventoryAccess: {
    openingStockImport: boolean;
    assignedStaffIds: string[];
    defaultPermissions: CompanyPermissionAction[];
    ownerName: string;
    managerId?: string;
    managerName: string;
    preventNegativeStock: boolean;
  };
  subscription: {
    subscriptionId: string;
    planId: CompanyPlanId;
    planName: string;
    billingCycle: 'monthly' | 'yearly';
    status: CompanySubscriptionStatus;
    startDate: string;
    renewalDate: string;
    amount: number;
    gstAmount: number;
    totalPaid: number;
    paymentReference?: string;
  };
  creationEntitlement: {
    type: 'primary_included' | 'free_additional' | 'paid_additional';
    creationFeePaid: number;
    creationFeeGst: number;
    paymentOrderId?: string;
    paymentStatus: 'paid' | 'free' | 'pending' | 'failed';
  };
  usage: {
    productsCount: number;
    productsLimit: number;
    invoicesThisMonth: number;
    baseInvoicesLimit: number;
    additionalInvoicePacks: number; // each pack = +100 invoices for ₹50
    additionalInvoicesAllowance: number; // packs * 100
    invoicesLimit: number; // baseInvoicesLimit + additionalInvoicesAllowance
    purchasesThisMonth: number;
    purchasesLimit: number;
    activeBranchesCount: number;
    freeBranchesUsed: number;
    paidBranchesCount: number;
    staffCount: number;
    staffLimit: number;
    aiUsed: number;
    aiLimit: number; // -1 for unlimited
    whatsappSentToday: number;
    whatsappDailyLimit: number; // -1 for unlimited
  };
  financialSummary: {
    todaySales: number;
    monthlySales: number;
    monthlyPurchases: number;
    monthlyExpenses: number;
    cashBalance: number;
    bankBalance: number;
    pendingReceivables: number;
    pendingPayables: number;
  };
  companyStatus: 'active' | 'draft' | 'payment_pending' | 'expired_grace' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface BranchRecord {
  branchId: string;
  companyId: string;
  companyName: string;
  companyPlan?: CompanyPlanId;
  companySubscriptionStatus?: CompanySubscriptionStatus;
  branchName: string;
  branchCode: string;
  branchType: BranchType;
  description?: string;
  city?: string;
  isPrimary?: boolean;
  isMainBranch?: boolean;
  address: {
    street: string;
    fullAddress?: string;
    city: string;
    state: string;
    stateCode: string;
    pinCode: string;
    pincode?: string;
    country: string;
    contactMobile: string;
    phone?: string;
    email: string;
    googleMapLink?: string;
  };
  gstDetails: {
    registrationStatus: 'same_as_company' | 'separate_state_gstin' | 'unregistered';
    useCompanyGstin?: boolean;
    gstin: string;
    state: string;
    stateCode: string;
    taxJurisdiction: string;
  };
  management: {
    managerId?: string;
    managerName: string;
    branchManagerName?: string;
    managerPhone?: string;
    branchManagerPhone?: string;
    branchManagerEmail?: string;
    assignedStaffIds: string[];
    staffCount: number;
    assignedStaffCount?: number;
    workingHours?: string;
    openingCash: number;
    openingBankBalance: number;
    currentCashBalance: number;
    currentBankBalance: number;
  };
  invoiceSettings: {
    invoicePrefix: string;
    startingInvoiceNumber: number;
    invoiceTemplate: string;
    separateNumberingSeries?: boolean;
    defaultGstMode?: string;
    defaultPosCounter?: string;
    defaultPrintFormat?: string;
    upiQrId?: string;
    bankAccountDetails?: string;
  };
  inventorySettings: {
    openingStockValue: number;
    assignedProductCount: number;
    preventNegativeStock: boolean;
    lowStockAlertThreshold: number;
    independentBranchStock?: boolean;
    allowInterBranchTransfers?: boolean;
    defaultStockLocation?: string;
  };
  securityPin?: {
    pinConfigured: boolean;
    pinMasked: string;
    demoDisplayPin?: string;
    lastUpdatedAt?: string;
    updatedBy?: string;
  };
  entitlementType?: string;
  paymentVerificationStatus?: string;
  entitlement: {
    type: BranchEntitlementType;
    monthlyFee: number; // 0 for primary/free_additional, 159 for paid_additional
    gstAmount: number;
    totalMonthlyAmount: number;
    addonSubscriptionId?: string;
    paymentOrderId?: string;
    paymentStatus: 'paid' | 'free' | 'pending' | 'failed';
    renewalDate?: string;
    cancelAtPeriodEnd?: boolean;
  };
  branchStatus: BranchOperationalStatus;
  pinSecurity?: {
    pinStatus: 'active' | 'locked';
    pinLength: number;
    createdAt?: string;
    lastResetAt?: string;
    pinCreatedAt?: string;
    pinLastResetAt?: string;
    failedAttempts: number;
    lockedUntil?: string;
  };
  metrics: {
    todaySales: number;
    monthlySales: number;
    monthlyPurchases: number;
    monthlyExpenses: number;
    pendingPayments: number;
    profitLoss: number;
    lowStockCount: number;
    totalStockUnits: number;
    totalStockValue: number;
  };
  createdAt: string;
  updatedAt: string;
}

export interface BranchStockMovementRecord {
  movementId: string;
  companyId: string;
  branchId: string;
  branchCode?: string;
  branchName: string;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  adjustmentType:
    | 'add'
    | 'reduce'
    | 'set'
    | 'transfer_out'
    | 'transfer_in'
    | 'damage_loss'
    | 'Opening Stock'
    | 'Manual Correction'
    | 'Stock In'
    | 'Stock Out'
    | 'Damaged Stock'
    | 'Transfer Out'
    | 'Transfer In'
    | 'Purchase In';
  previousQty?: number;
  deltaQty?: number;
  newQty?: number;
  previousStock: number;
  quantityChanged: number;
  newStock: number;
  reason: string;
  referenceNumber?: string;
  staffName?: string;
  staffMember: string;
  timestamp: string;
}

export interface AccountEntitlementSummary {
  primaryOwnerId: string;
  totalCompaniesCount: number;
  activeCompaniesCount: number;
  // Company-level free slot pool
  totalFreeAdditionalCompanySlots: number;
  usedFreeAdditionalCompanySlots: number;
  remainingFreeAdditionalCompanySlots: number;
  paidAdditionalCompaniesCount: number;
  nextCompanyRequiresCreationFee: boolean;
  companyCreationFeeBase: number; // 299 or 0
  companyCreationFeeGst: number; // 18% GST
  companyCreationFeeTotal: number;
  // Account-level shared free additional branch pool
  companyBranchPoolBreakdown: {
    companyId: string;
    companyName: string;
    planId: CompanyPlanId;
    planName: string;
    subscriptionStatus: CompanySubscriptionStatus;
    contributedFreeBranchSlots: number; // Starter: 0, Pro: 3, Business: 5 (0 if expired/cancelled)
    primaryBranchCount: number;
    additionalBranchesCount: number;
  }[];
  totalFreeAdditionalBranchSlots: number; // Sum across active companies
  usedFreeAdditionalBranchSlots: number; // Shared account-wide
  remainingFreeAdditionalBranchSlots: number;
  paidAdditionalBranchesCount: number;
  nextBranchRequiresPayment: boolean;
  branchAddonMonthlyBase: number; // 159
  branchAddonMonthlyGst: number; // 28.62
  branchAddonMonthlyTotal: number; // 187.62
  // Invoice Add-on (₹50 per 100 invoices)
  invoiceAddonBasePrice: number; // 50
  invoiceAddonInvoicesPerPack: number; // 100
  invoiceAddonGst: number; // 9 (18%)
  invoiceAddonTotal: number; // 59
  // Warnings for expired company subscriptions reducing free branch pool
  overAllowanceWarning: boolean;
  overAllowanceMessage?: string;
}

export interface BranchStockItem {
  id: string;
  companyId: string;
  branchId: string;
  branchCode?: string;
  branchName: string;
  productId: string;
  productName: string;
  sku: string;
  barcode?: string;
  hsnCode: string;
  category: string;
  unit: string;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number;
  gstRate: number;
  stock: number;
  reservedQuantity?: number;
  availableQuantity?: number;
  openingStock: number;
  minStockLevel: number;
  updatedAt: string;
}

export interface StockTransferLineItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  quantity?: number;
  availableAtSource?: number;
  requestedQty: number;
  approvedQty: number;
  dispatchedQty: number;
  dispatchedQuantity?: number;
  receivedQty: number;
  receivedQuantity?: number;
  damagedQty?: number;
  damagedQuantity?: number;
  missingQty?: number;
  shortQuantity?: number;
  unitCost: number;
  unitValue?: number;
  totalValue?: number;
}

export interface StockTransferRecord {
  transferId: string;
  transferNumber: string;
  companyId: string;
  companyName: string;
  sourceBranchId: string;
  sourceBranchCode?: string;
  sourceBranchName: string;
  destinationBranchId: string;
  destinationBranchCode?: string;
  destinationBranchName: string;
  items: StockTransferLineItem[];
  totalItemsCount: number;
  totalValue: number;
  totalTransferValue?: number;
  status: StockTransferStatus;
  notes?: string;
  transferReason?: string;
  vehicleDetails?: string;
  referenceNumber?: string;
  reconciliationNote?: string;
  requestedBy: string;
  requestedAt: string;
  approvedBy?: string;
  approvedAt?: string;
  dispatchedBy?: string;
  dispatchedAt?: string;
  inTransitBy?: string;
  inTransitAt?: string;
  receivedBy?: string;
  receivedAt?: string;
  rejectedOrCancelledBy?: string;
  rejectedOrCancelledAt?: string;
  rejectionReason?: string;
  auditTrail?: {
    action?: string;
    status?: StockTransferStatus;
    actorName: string;
    timestamp: string;
    note?: string;
  }[];
  timeline: {
    status: StockTransferStatus;
    actor: string;
    timestamp: string;
    note: string;
  }[];
}

export interface PaymentLineItem {
  label: string;
  type:
    | 'company_creation_fee'
    | 'company_subscription'
    | 'branch_addon'
    | 'invoices_100_addon';
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  billingType: 'one_time' | 'monthly' | 'yearly';
}

export interface CompanyBranchPaymentRecord {
  paymentId: string;
  ownerId: string;
  companyId: string;
  companyName: string;
  branchId?: string;
  branchName?: string;
  paymentType:
    | 'company_creation_and_subscription'
    | 'company_subscription'
    | 'branch_addon'
    | 'invoices_100_addon';
  lineItems: PaymentLineItem[];
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  gatewayOrderId: string;
  gatewayPaymentId?: string;
  idempotencyKey: string;
  verificationStatus: 'verified' | 'pending' | 'failed';
  paymentMethod: 'upi' | 'card' | 'netbanking';
  createdAt: string;
  verifiedAt?: string;
}

export interface CompanyBranchActivityLog {
  logId: string;
  companyId: string;
  companyName: string;
  branchId?: string;
  branchName?: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  category:
    | 'company'
    | 'branch'
    | 'subscription'
    | 'addon'
    | 'stock_transfer'
    | 'inventory'
    | 'staff'
    | 'security';
  action: string;
  details: string;
  timestamp: string;
}
