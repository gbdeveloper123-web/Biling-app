import React, { createContext, useContext, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Business,
  Product,
  Customer,
  Supplier,
  Invoice,
  Quotation,
  QuotationStatus,
  PaymentMethod,
  Purchase,
  KhataEntry,
  Expense,
  Staff,
  Notification,
  ActivityLog,
  StockMovement,
  SalesReturn,
  PurchaseReturn,
  ThemeMode,
  SmtpSettings,
  BarcodeFormat,
  BarcodeHistoryEntry,
  CartItem,
  StaffRole,
  StaffPermissionOverrides,
  StaffAuditLogEntry,
  StaffAuditCategory,
  NotificationPreferences,
} from '../types';
import { AuthUser, OnboardingPayload } from '../types/auth';
import {
  evaluateGstTransactionEligibility,
  getStateNameFromCode,
  GST_RULE_ENGINE_VERSION,
} from '../shared/gstComplianceEngine';
import {
  buildInvoiceReturnSummary,
  generateReturnNumber,
  roundPaise,
  validateSalesReturnRequest,
  type RequestedReturnLineInput,
  type SettlementCalculationInput,
} from '../shared/salesReturnEngine';
import { SupportedLanguage, TRANSLATIONS } from '../utils/translations';
import { offlineSyncManager, type OfflineSyncSnapshot } from '../services/offlineSyncManager';
import { offlineStorageAdapter } from '../services/offlineStorageAdapter';
import { FirebaseSyncService } from '../services/firebaseSyncService';
import { logoutFromFirebase, syncFirebaseUserMembership } from '../services/firebaseAuthService';
import { auth } from '../firebase';
import { detectPlatform, getDeviceShortCode, PlatformType } from '../services/platformService';
import type { SyncConflictRecord, LocalDraftRecord } from '../shared/businessLogic/syncQueueTypes';
import {
  detectBarcodeFormat,
  validateBarcodeValue,
  generateInternalBarcode,
} from '../utils/barcodeEngine';
import {
  PermissionModuleId,
  PermissionActionId,
  EffectivePermissionsMatrix,
  normalizeStaffRoles,
  calculateEffectivePermissions,
  checkGranularPermission,
  matrixToLegacyPermissions,
  createDefaultTenantRoleTemplates,
  getFactoryRoleDefaultMatrix,
  clonePermissionsMatrix,
  ROLE_DEFINITIONS,
} from '../shared/staffPermissions';
import {
  safeApiJsonFetch,
  syncStaffCredentialToLocalFallback,
} from '../utils/clientAuthEngine';
import {
  INITIAL_BUSINESS,
  INITIAL_PRODUCTS,
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  INITIAL_INVOICES,
  INITIAL_QUOTATIONS,
  INITIAL_PURCHASES,
  INITIAL_KHATA,
  INITIAL_EXPENSES,
  INITIAL_STAFF,
  INITIAL_NOTIFICATIONS,
  INITIAL_ACTIVITY_LOGS,
} from '../data/mockData';
import {
  BranchRecord,
  StockTransferRecord,
  StockTransferStatus,
} from '../types/companyBranch';
import {
  DuplicatePolicy,
  ImportedRecordSummary,
  ManualOpeningBalanceEntry,
  MigrationCategoryId,
  MigrationDraftRecord,
  MigrationJobRecord,
  MigrationMode,
  ValidatedMigrationRow,
  getMigrationCategoryConfig,
} from '../types/migration';
import {
  toPaise,
  fromPaise,
  addMoney,
  subMoney,
} from '../services/migrationValidationEngine';

export const DEFAULT_COMPANY_BRANCHES: BranchRecord[] = [
  {
    branchId: 'br_kan_001',
    companyId: 'cmp_gbs_01',
    companyName: 'Apex Retail & Electronics',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Kanpur Main',
    branchCode: 'KAN-001',
    branchType: 'Retail Store',
    isPrimary: true,
    isMainBranch: true,
    address: {
      street: '112/348 Swaroop Nagar, Mall Road, Kanpur',
      fullAddress: '112/348 Swaroop Nagar, Mall Road, Kanpur',
      city: 'Kanpur',
      state: 'Uttar Pradesh',
      stateCode: '09',
      pinCode: '208002',
      pincode: '208002',
      country: 'India',
      contactMobile: '+91 9820123456',
      phone: '+91 9820123456',
      email: 'kanpur.main@vyaparrise.in',
      googleMapLink: 'https://maps.google.com/?q=Swaroop+Nagar+Kanpur',
    },
    gstDetails: {
      registrationStatus: 'same_as_company',
      useCompanyGstin: true,
      gstin: '09MSHPK3722J1Z9',
      state: 'Uttar Pradesh',
      stateCode: '09',
      taxJurisdiction: 'Kanpur Sector-1',
    },
    management: {
      managerName: 'Rajesh Agarwal',
      branchManagerName: 'Rajesh Agarwal',
      managerPhone: '+91 9820123456',
      branchManagerPhone: '+91 9820123456',
      branchManagerEmail: 'admin@vyaprix.com',
      assignedStaffIds: ['stf_1', 'stf_2', 'stf_5'],
      staffCount: 3,
      assignedStaffCount: 3,
      workingHours: '09:30 AM – 09:30 PM (Mon–Sun)',
      openingCash: 45000,
      openingBankBalance: 250000,
      currentCashBalance: 64200,
      currentBankBalance: 312500,
    },
    invoiceSettings: {
      invoicePrefix: 'KAN-26-',
      startingInvoiceNumber: 1001,
      invoiceTemplate: 'A4 GST Tax Invoice',
      separateNumberingSeries: false,
      defaultPosCounter: 'Counter #01 (Kanpur Main)',
      defaultPrintFormat: 'A4 GST Tax Invoice',
      upiQrId: 'vyaparrise.kanpur@okaxis',
      bankAccountDetails: 'HDFC Bank • A/C 50200088192011 • IFSC HDFC0000240',
    },
    inventorySettings: {
      openingStockValue: 640000,
      assignedProductCount: 8,
      independentBranchStock: true,
      allowInterBranchTransfers: true,
      defaultStockLocation: 'Kanpur Main Floor & Rack A1',
      lowStockAlertThreshold: 10,
      preventNegativeStock: true,
    },
    securityPin: {
      pinConfigured: true,
      pinMasked: '••••••',
      demoDisplayPin: '210456',
      lastUpdatedAt: '2026-01-10T10:00:00Z',
      updatedBy: 'Rajesh Agarwal',
    },
    entitlement: {
      type: 'primary_included',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    metrics: {
      todaySales: 24500,
      monthlySales: 485000,
      monthlyPurchases: 215000,
      monthlyExpenses: 32000,
      pendingPayments: 18500,
      profitLoss: 112000,
      lowStockCount: 2,
      totalStockUnits: 229,
      totalStockValue: 640000,
    },
    entitlementType: 'included_free_branch',
    paymentVerificationStatus: 'included_in_plan',
    branchStatus: 'active',
    createdAt: '2026-01-10T10:00:00Z',
    updatedAt: '2026-02-05T11:45:00Z',
  },
  {
    branchId: 'br_lko_002',
    companyId: 'cmp_gbs_01',
    companyName: 'Apex Retail & Electronics',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Lucknow Branch',
    branchCode: 'LKO-002',
    branchType: 'Retail Store',
    isPrimary: false,
    isMainBranch: false,
    address: {
      street: 'Plot 42, Hazratganj Commercial Complex, MG Marg',
      fullAddress: 'Plot 42, Hazratganj Commercial Complex, MG Marg',
      city: 'Lucknow',
      state: 'Uttar Pradesh',
      stateCode: '09',
      pinCode: '226001',
      pincode: '226001',
      country: 'India',
      contactMobile: '+91 9820556677',
      phone: '+91 9820556677',
      email: 'lucknow@vyaparrise.in',
      googleMapLink: 'https://maps.google.com/?q=Hazratganj+Lucknow',
    },
    gstDetails: {
      registrationStatus: 'same_as_company',
      useCompanyGstin: true,
      gstin: '09MSHPK3722J1Z9',
      state: 'Uttar Pradesh',
      stateCode: '09',
      taxJurisdiction: 'Lucknow Zone-2',
    },
    management: {
      managerName: 'Vikram Joshi',
      branchManagerName: 'Vikram Joshi',
      managerPhone: '+91 9820556677',
      branchManagerPhone: '+91 9820556677',
      branchManagerEmail: 'vikram.mgr@apexretail.in',
      assignedStaffIds: ['stf_1', 'stf_3', 'stf_4'],
      staffCount: 3,
      assignedStaffCount: 3,
      workingHours: '10:00 AM – 09:00 PM (Mon–Sun)',
      openingCash: 25000,
      openingBankBalance: 140000,
      currentCashBalance: 38400,
      currentBankBalance: 175000,
    },
    invoiceSettings: {
      invoicePrefix: 'LKO-26-',
      startingInvoiceNumber: 2001,
      invoiceTemplate: 'Thermal 80mm Receipt',
      separateNumberingSeries: false,
      defaultPosCounter: 'Counter #01 (Lucknow)',
      defaultPrintFormat: 'Thermal 80mm Receipt',
      upiQrId: 'vyaparrise.lko@okaxis',
      bankAccountDetails: 'HDFC Bank • A/C 50200088192011 • IFSC HDFC0000240',
    },
    inventorySettings: {
      openingStockValue: 320000,
      assignedProductCount: 8,
      independentBranchStock: true,
      allowInterBranchTransfers: true,
      defaultStockLocation: 'Lucknow Store Bay B1',
      lowStockAlertThreshold: 10,
      preventNegativeStock: true,
    },
    securityPin: {
      pinConfigured: true,
      pinMasked: '••••••',
      demoDisplayPin: '320789',
      lastUpdatedAt: '2026-01-12T10:00:00Z',
      updatedBy: 'Rajesh Agarwal',
    },
    entitlement: {
      type: 'free_additional',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    metrics: {
      todaySales: 14200,
      monthlySales: 295000,
      monthlyPurchases: 138000,
      monthlyExpenses: 21000,
      pendingPayments: 9400,
      profitLoss: 68500,
      lowStockCount: 2,
      totalStockUnits: 118,
      totalStockValue: 320000,
    },
    entitlementType: 'included_free_branch',
    paymentVerificationStatus: 'included_in_plan',
    branchStatus: 'active',
    createdAt: '2026-01-12T10:00:00Z',
    updatedAt: '2026-02-05T10:15:00Z',
  },
  {
    branchId: 'br_del_003',
    companyId: 'cmp_gbs_01',
    companyName: 'Apex Retail & Electronics',
    companyPlan: 'business',
    companySubscriptionStatus: 'active',
    branchName: 'Delhi Branch',
    branchCode: 'DEL-003',
    branchType: 'Warehouse / Godown',
    isPrimary: false,
    isMainBranch: false,
    address: {
      street: 'G-18, Nehru Place Commercial Tower, South Delhi',
      fullAddress: 'G-18, Nehru Place Commercial Tower, South Delhi',
      city: 'New Delhi',
      state: 'Delhi',
      stateCode: '07',
      pinCode: '110019',
      pincode: '110019',
      country: 'India',
      contactMobile: '+91 9820778899',
      phone: '+91 9820778899',
      email: 'delhi@vyaparrise.in',
      googleMapLink: 'https://maps.google.com/?q=Nehru+Place+Delhi',
    },
    gstDetails: {
      registrationStatus: 'separate_state_gstin',
      useCompanyGstin: false,
      gstin: '07AABCU9603R1ZM',
      state: 'Delhi',
      stateCode: '07',
      taxJurisdiction: 'South Delhi Ward-4',
    },
    management: {
      managerName: 'Vikram Joshi',
      branchManagerName: 'Vikram Joshi',
      managerPhone: '+91 9820556677',
      branchManagerPhone: '+91 9820556677',
      branchManagerEmail: 'vikram.mgr@apexretail.in',
      assignedStaffIds: ['stf_1', 'stf_3'],
      staffCount: 2,
      assignedStaffCount: 2,
      workingHours: '09:00 AM – 08:00 PM (Mon–Sat)',
      openingCash: 15000,
      openingBankBalance: 90000,
      currentCashBalance: 22100,
      currentBankBalance: 118000,
    },
    invoiceSettings: {
      invoicePrefix: 'DEL-26-',
      startingInvoiceNumber: 3001,
      invoiceTemplate: 'A4 GST Tax Invoice',
      separateNumberingSeries: false,
      defaultPosCounter: 'Dispatch Desk #01 (Delhi)',
      defaultPrintFormat: 'A4 GST Tax Invoice',
      upiQrId: 'vyaparrise.del@okaxis',
      bankAccountDetails: 'HDFC Bank • A/C 50200088192011 • IFSC HDFC0000240',
    },
    inventorySettings: {
      openingStockValue: 185000,
      assignedProductCount: 8,
      independentBranchStock: true,
      allowInterBranchTransfers: true,
      defaultStockLocation: 'Delhi Godown Rack C1',
      lowStockAlertThreshold: 12,
      preventNegativeStock: true,
    },
    securityPin: {
      pinConfigured: true,
      pinMasked: '••••••',
      demoDisplayPin: '430123',
      lastUpdatedAt: '2026-01-18T10:00:00Z',
      updatedBy: 'Rajesh Agarwal',
    },
    entitlement: {
      type: 'free_additional',
      monthlyFee: 0,
      gstAmount: 0,
      totalMonthlyAmount: 0,
      paymentStatus: 'free',
    },
    metrics: {
      todaySales: 8600,
      monthlySales: 175000,
      monthlyPurchases: 92000,
      monthlyExpenses: 15000,
      pendingPayments: 6200,
      profitLoss: 41200,
      lowStockCount: 3,
      totalStockUnits: 47,
      totalStockValue: 185000,
    },
    entitlementType: 'included_free_branch',
    paymentVerificationStatus: 'included_in_plan',
    branchStatus: 'active',
    createdAt: '2026-01-18T10:00:00Z',
    updatedAt: '2026-02-04T17:20:00Z',
  },
];

// Initial per-branch stock map: branchId -> productId -> stock quantity
export const INITIAL_BRANCH_STOCK_MAP: Record<string, Record<string, number>> = {
  br_kan_001: {
    prod_1: 28,
    prod_2: 50,
    prod_3: 3,
    prod_4: 2,
    prod_5: 20,
    prod_6: 120,
    prod_7: 6,
    prod_8: 0,
  },
  br_lko_002: {
    prod_1: 12,
    prod_2: 25,
    prod_3: 2,
    prod_4: 1,
    prod_5: 10,
    prod_6: 65,
    prod_7: 3,
    prod_8: 0,
  },
  br_del_003: {
    prod_1: 5,
    prod_2: 10,
    prod_3: 1,
    prod_4: 1,
    prod_5: 5,
    prod_6: 25,
    prod_7: 0,
    prod_8: 0,
  },
};

export type AppView =
  | 'dashboard'
  | 'billing'
  | 'invoices'
  | 'quotations'
  | 'purchases'
  | 'inventory'
  | 'customers'
  | 'suppliers'
  | 'khata'
  | 'expenses'
  | 'returns'
  | 'reports'
  | 'gst'
  | 'barcode_manager'
  | 'staff'
  | 'notifications'
  | 'ai_assistant'
  | 'orders'
  | 'settings'
  | 'cart'
  | 'subscription'
  | 'addons'
  | 'usage_limits'
  | 'payment_history'
  | 'companies'
  | 'branches'
  | 'support'
  | 'referrals'
  | 'legal'
  | 'data_migration'
  | 'additional_work'
  | 'super_admin';

export type AdditionalWorkSection =
  | 'overview'
  | 'data_migration'
  | 'branches'
  | 'backup'
  | 'legal';

interface ShopContextType {
  // SaaS Authentication & Onboarding
  authUser: AuthUser | null;
  isAuthenticated: boolean;
  authChecked: boolean;
  loginUser: (user: AuthUser, token: string) => void;
  logoutUser: () => void;
  completeOnboardingUser: (payload: OnboardingPayload) => Promise<void>;

  // Core Entities
  business: Business;
  allBusinesses: Business[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  invoices: Invoice[];
  quotations: Quotation[];
  purchases: Purchase[];
  khata: KhataEntry[];
  expenses: Expense[];
  staff: Staff[];
  currentStaff: Staff;
  notifications: Notification[];
  activityLogs: ActivityLog[];
  stockMovements: StockMovement[];
  salesReturns: SalesReturn[];
  purchaseReturns: PurchaseReturn[];
  barcodeHistory: BarcodeHistoryEntry[];

  // Navigation & UI
  activeView: AppView;
  setActiveView: (view: AppView) => void;
  goBack: () => void;
  canGoBack: boolean;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  darkMode: boolean;
  toggleDarkMode: () => void;
  desktopSidebarCollapsed: boolean;
  setDesktopSidebarCollapsed: (collapsed: boolean) => void;
  selectedInvoiceForPrint: Invoice | null;
  setSelectedInvoiceForPrint: (inv: Invoice | null) => void;
  language: SupportedLanguage;
  setLanguage: (lang: SupportedLanguage) => void;
  t: (key: string) => string;
  barcodeScannerEnabled: boolean;
  setBarcodeScannerEnabled: (enabled: boolean) => void;
  smtpSettings: SmtpSettings;
  updateSmtpSettings: (settings: Partial<SmtpSettings>) => void;

  // Actions
  createInvoice: (inv: Omit<Invoice, 'id' | 'createdAt' | 'businessId'>) => Invoice;
  cancelInvoice: (id: string, reason: string) => void;
  createQuotation: (qtn: Omit<Quotation, 'id' | 'createdAt' | 'businessId'>) => Quotation;
  updateQuotation: (id: string, updates: Partial<Quotation>) => void;
  updateQuotationStatus: (id: string, status: QuotationStatus) => void;
  deleteQuotation: (id: string) => void;
  duplicateQuotation: (id: string) => Quotation | null;
  convertQuotationToInvoice: (
    quotationId: string,
    paymentMethod?: PaymentMethod,
    amountPaid?: number
  ) => Invoice | null;
  addProduct: (p: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>) => Product;
  updateProduct: (id: string, p: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  assignProductBarcode: (
    productId: string,
    barcodeValue: string,
    format: BarcodeFormat,
    isInternal?: boolean,
    allowOverwrite?: boolean,
    notes?: string
  ) => { success: boolean; error?: string; product?: Product };
  bulkGenerateBarcodes: (
    productIds: string[],
    format?: BarcodeFormat
  ) => { generatedCount: number; skippedCount: number };
  deactivateProductBarcode: (productId: string, reason?: string) => void;
  recordBarcodeHistory: (
    entry: Omit<BarcodeHistoryEntry, 'id' | 'businessId' | 'createdAt' | 'createdBy'>
  ) => void;
  adjustStock: (
    productId: string,
    quantityChange: number,
    type: StockMovement['type'],
    reason: string,
    targetBranchId?: string
  ) => void;
  addPurchase: (pur: Omit<Purchase, 'id' | 'createdAt' | 'businessId'>) => Purchase;
  // Branch Workspace, Branch Selection & Strict Branch-Wise Stock/Purchase Isolation
  branches: BranchRecord[];
  activeBranchId: string;
  activeBranch: BranchRecord;
  accessibleBranches: BranchRecord[];
  canAccessBranch: (branchIdOrCode: string, staffMember?: Staff) => boolean;
  selectBranch: (
    branchId: string,
    options?: { openWorkspace?: boolean; force?: boolean }
  ) => {
    success: boolean;
    ok: boolean;
    requiresConfirmation?: boolean;
    error?: string;
    message?: string;
    branch?: BranchRecord;
  };
  hasUnsavedBranchWork: boolean;
  setHasUnsavedBranchWork: (dirty: boolean) => void;
  suggestBranchCode: (branchName: string, city?: string, companyId?: string) => string;
  generateBranchCodeSuggestions: (params: {
    branchName?: string;
    city?: string;
    state?: string;
    stateCode?: string;
    branchType?: string;
    pinCode?: string;
    companyId?: string;
    excludeBranchId?: string;
  }) => Array<{
    code: string;
    label: string;
    formatDesc: string;
    category: 'city_seq' | 'state_city' | 'type_smart' | 'brand_city' | 'pincode_area';
  }>;
  normalizeBranchCodeInput: (code: string) => string;
  hasBranchTransactions: (branchId: string) => boolean;
  createBranchInContext: (payload: {
    companyId?: string;
    branchName: string;
    branchCode: string;
    branchType?: BranchRecord['branchType'];
    fullAddress: string;
    city: string;
    state: string;
    stateCode?: string;
    pincode: string;
    phone: string;
    email?: string;
    branchManagerName: string;
    branchManagerPhone?: string;
    branchManagerEmail?: string;
    assignedStaffIds?: string[];
    workingHours?: string;
    invoicePrefix?: string;
    startingInvoiceNumber?: number;
    lowStockAlertThreshold?: number;
    preventNegativeStock?: boolean;
    branchPin?: string;
  }) => Promise<{ success: boolean; ok: boolean; branch?: BranchRecord; error?: string; message?: string }>;
  updateBranchInContext: (
    branchId: string,
    updates: {
      branchName?: string;
      branchCode?: string;
      branchType?: BranchRecord['branchType'];
      branchStatus?: BranchRecord['branchStatus'];
      address?: Partial<BranchRecord['address']>;
      management?: Partial<BranchRecord['management']>;
      invoiceSettings?: Partial<BranchRecord['invoiceSettings']>;
      inventorySettings?: Partial<BranchRecord['inventorySettings']>;
      controlledCodeMigrationConfirmed?: boolean;
    },
    options?: { allowCodeMigration?: boolean }
  ) => Promise<{ success: boolean; ok: boolean; branch?: BranchRecord; error?: string; message?: string }>;
  branchStockMap: Record<string, Record<string, number>>;
  getBranchStock: (productId: string, branchId?: string) => number;
  getCompanyTotalStock: (productId: string) => number;
  getProductBranchBreakdown: (
    productId: string
  ) => Array<{
    branchId: string;
    branchCode: string;
    branchName: string;
    city: string;
    stock: number;
    reservedQuantity: number;
    availableQuantity: number;
    updatedAt: string;
  }>;
  stockTransfers: StockTransferRecord[];
  createStockTransferInContext: (payload: {
    sourceBranchId: string;
    destinationBranchId: string;
    transferReason?: string;
    notes?: string;
    vehicleDetails?: string;
    referenceNumber?: string;
    items: Array<{
      productId: string;
      productName?: string;
      sku?: string;
      quantity: number;
      unitCost?: number;
    }>;
  }) => Promise<{ success: boolean; ok: boolean; transfer?: StockTransferRecord; error?: string; message?: string }>;
  transitionStockTransferInContext: (
    payloadOrTransferId:
      | string
      | {
          transferId: string;
          targetStatus: StockTransferStatus;
          note?: string;
          vehicleDetails?: string;
          referenceNumber?: string;
        },
    targetStatusArg?: StockTransferStatus
  ) => Promise<{ success: boolean; ok: boolean; transfer?: StockTransferRecord; error?: string; message?: string }>;
  branchMigrationSummary: {
    migrated: boolean;
    migratedPurchasesCount: number;
    migratedMovementsCount: number;
    migratedProductsCount: number;
    primaryBranchCode: string;
    primaryBranchName: string;
    migratedAt: string;
  } | null;
  addCustomer: (c: Omit<Customer, 'id' | 'businessId' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, c: Partial<Customer>) => void;
  addSupplier: (s: Omit<Supplier, 'id' | 'businessId' | 'createdAt'>) => Supplier;
  updateSupplier: (id: string, s: Partial<Supplier>) => void;
  recordKhataEntry: (entry: Omit<KhataEntry, 'id' | 'businessId' | 'createdAt'>) => void;
  addExpense: (exp: Omit<Expense, 'id' | 'businessId' | 'createdAt'>) => Expense;
  processSalesReturn: (
    ret: Omit<SalesReturn, 'id' | 'businessId' | 'createdAt'>
  ) => SalesReturn;
  submitSalesReturn: (payload: {
    invoiceId: string;
    requestedLines: RequestedReturnLineInput[];
    settlement: SettlementCalculationInput;
    notes?: string;
    idempotencyKey?: string;
  }) => Promise<{
    success: boolean;
    salesReturn?: SalesReturn;
    error?: string;
    warnings?: string[];
  }>;
  processPurchaseReturn: (
    ret: Omit<PurchaseReturn, 'id' | 'businessId' | 'createdAt'>
  ) => PurchaseReturn;
  addStaff: (s: Omit<Staff, 'id' | 'businessId' | 'createdAt'>) => Staff;
  updateStaff: (id: string, s: Partial<Staff>) => void;
  setCurrentStaff: (s: Staff) => void;
  isCurrentStaffOwner: boolean;
  effectivePermissions: EffectivePermissionsMatrix;
  hasPermission: (moduleId: PermissionModuleId, action?: PermissionActionId) => boolean;
  staffAuditLogs: StaffAuditLogEntry[];
  recordSensitiveStaffAudit: (
    category: StaffAuditCategory,
    action: string,
    summary: string,
    targetStaffId?: string,
    targetStaffName?: string
  ) => void;
  createStaffWithCredentials: (payload: {
    name: string;
    phone: string;
    countryCode?: string;
    email?: string;
    password: string;
    roles: StaffRole[];
    designation?: string;
    notes?: string;
    avatarUrl?: string;
    permissionOverrides?: StaffPermissionOverrides;
    mustChangePassword?: boolean;
    branchAssignmentMode?: 'single' | 'multiple' | 'all';
    primaryBranchId?: string;
    primaryBranchCode?: string;
    primaryBranchName?: string;
    assignedBranchIds?: string[];
    assignedBranchCodes?: string[];
    assignedBranchNames?: string[];
  }) => Promise<{ success: boolean; staff?: Staff; error?: string }>;
  updateStaffRolesAndPermissions: (
    targetStaffId: string,
    updates: {
      roles?: StaffRole[];
      permissionOverrides?: StaffPermissionOverrides;
      name?: string;
      phone?: string;
      email?: string;
      designation?: string;
      notes?: string;
      avatarUrl?: string;
      branchAssignmentMode?: 'single' | 'multiple' | 'all';
      primaryBranchId?: string;
      primaryBranchCode?: string;
      primaryBranchName?: string;
      assignedBranchIds?: string[];
      assignedBranchCodes?: string[];
      assignedBranchNames?: string[];
    }
  ) => Promise<{ success: boolean; staff?: Staff; error?: string }>;
  toggleStaffActiveStatus: (
    targetStaffId: string,
    active: boolean
  ) => Promise<{ success: boolean; staff?: Staff; error?: string }>;
  resetStaffPasswordByOwner: (
    targetStaffId: string,
    newTemporaryPassword: string,
    requireChangeOnNextLogin?: boolean
  ) => Promise<{ success: boolean; error?: string }>;
  revokeStaffActiveSessions: (targetStaffId: string) => Promise<{ success: boolean; error?: string }>;
  removeStaffMemberAccess: (targetStaffId: string) => Promise<{ success: boolean; error?: string }>;
  transferBusinessOwnership: (
    targetStaffId: string,
    confirmationPhrase: string
  ) => Promise<{ success: boolean; error?: string }>;
  tenantRoleTemplates: Record<StaffRole, EffectivePermissionsMatrix>;
  updateTenantRoleTemplate: (
    roleId: StaffRole,
    matrix: EffectivePermissionsMatrix
  ) => Promise<{ success: boolean; error?: string }>;
  resetTenantRoleTemplate: (
    roleId?: StaffRole
  ) => Promise<{ success: boolean; error?: string }>;
  addNotification: (title: string, message: string, type: Notification['type'], link?: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearAllNotifications: () => void;
  notificationPreferences: NotificationPreferences;
  updateNotificationPreferences: (prefs: Partial<NotificationPreferences>) => void;
  activeNotificationToast: Notification | null;
  dismissNotificationToast: () => void;
  lastVisitedView: AppView;
  focusedInvoice: Invoice | null;
  setFocusedInvoice: (inv: Invoice | null) => void;
  updateBusiness: (b: Partial<Business>) => void;
  switchBusiness: (id: string) => void;
  createNewBusiness: (b: Omit<Business, 'id' | 'createdAt'>) => void;
  resetToDemoData: () => void;
  exportDataJson: () => string;
  importDataJson: (jsonStr: string) => boolean;

  // Multi-Platform & Offline Sync
  platform: PlatformType;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  lastSyncedAt: string | null;
  syncSnapshot: OfflineSyncSnapshot;
  triggerManualSync: () => Promise<void>;
  retryFailedSync: () => Promise<void>;
  resolveSyncConflict: (
    conflictId: string,
    resolution: SyncConflictRecord['resolution']
  ) => Promise<void>;
  queueOfflineAttachment: typeof offlineSyncManager.queueOfflineAttachment;
  saveLocalDraft: (draft: Omit<LocalDraftRecord, 'businessId' | 'updatedAt'>) => Promise<boolean>;
  loadLocalDraft: (draftId: string) => Promise<LocalDraftRecord | null>;
  clearLocalDraft: (draftId: string) => Promise<void>;
  restoreFromFirebaseCloud: () => Promise<boolean>;

  // Additional Work Module Navigation
  additionalWorkSection: AdditionalWorkSection;
  setAdditionalWorkSection: (section: AdditionalWorkSection) => void;
  openAdditionalWork: (section?: AdditionalWorkSection) => void;

  // Business Data Migration & Opening Balances
  migrationLaunchMode: 'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history';
  setMigrationLaunchMode: (
    mode: 'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history'
  ) => void;
  openDataMigrationWorkspace: (
    mode?: 'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history'
  ) => void;
  migrationJobs: MigrationJobRecord[];
  migrationDrafts: MigrationDraftRecord[];
  openingBalanceEntries: ManualOpeningBalanceEntry[];
  saveMigrationDraft: (draft: MigrationDraftRecord) => Promise<void>;
  deleteMigrationDraft: (draftId: string) => Promise<void>;
  addOpeningBalanceEntry: (
    entry: Omit<ManualOpeningBalanceEntry, 'id' | 'businessId' | 'createdBy' | 'createdAt'>
  ) => Promise<ManualOpeningBalanceEntry>;
  deleteOpeningBalanceEntry: (entryId: string) => Promise<void>;
  commitMigrationRows: (params: {
    category: MigrationCategoryId;
    migrationMode: MigrationMode;
    cutOffDate: string;
    originalFileName: string;
    fileSize: number;
    validatedRows: ValidatedMigrationRow[];
    duplicatePolicy: DuplicatePolicy;
    selectedBranchId?: string;
    idempotencyKey: string;
    sessionId?: string;
    fileContentHash?: string;
    selectedSheet?: string;
    retryJobId?: string;
    onProgress?: (pct: number, batchIdx: number, totalBatches: number) => void;
  }) => Promise<MigrationJobRecord>;

  // Premium Cart & Subscriptions
  cart: CartItem[];
  cartCount: number;
  cartTotal: number;
  addToCart: (item: Omit<CartItem, 'id' | 'addedAt'>) => Promise<boolean>;
  updateCartItemQuantity: (cartItemId: string, quantity: number) => Promise<boolean>;
  removeFromCart: (cartItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  isInCart: (itemId: string, billingPeriod?: string) => boolean;
  isAddingToCart: boolean;
  cartToast: { show: boolean; message: string; itemName?: string } | null;
  dismissCartToast: () => void;
  refreshSubscriptionSummary: () => Promise<void>;
  updateActiveAddOnQuantity: (
    addonId: string,
    newQuantity: number,
    confirmed: boolean
  ) => Promise<{ success: boolean; message: string }>;
  cancelActiveAddOn: (addonId: string) => Promise<{ success: boolean; message: string }>;
  subscriptionLifecycle: {
    state: 'active' | 'read_only_7d' | 'expired_locked';
    isPaidPlan: boolean;
    isReadOnly: boolean;
    isExpiredLocked: boolean;
    shouldShowExpiryBanner: boolean;
    isBannerDismissed: boolean;
    dismissExpiryBanner: () => void;
    restoreExpiryBanner: () => void;
    simulatePostExpiryGrace: (daysRemaining: number | null) => void;
    simulatedGraceDays: number | null;
    expiryDateIso: string;
    readOnlyEndsAtIso: string;
    daysUntilExpiry: number;
    readOnlyDaysRemaining: number;
    graceTotalDays: number;
    graceWeeksRemaining: number;
    countdownLabel: string;
  };

  // Computed Business Analytics
  analytics: {
    salesToday: number;
    salesYesterday: number;
    salesTodayChangePct: number;
    salesThisMonth: number;
    ordersToday: number;
    ordersThisMonth: number;
    estimatedProfitToday: number;
    estimatedProfitThisMonth: number;
    pendingPayments: number; // Customer dues
    supplierDues: number;
    totalStockValue: number;
    lowStockCount: number;
    lowStockProducts: Product[];
    outOfStockCount: number;
    expensesThisMonth: number;
    salesTrend7D: { date: string; label: string; amount: number }[];
    paymentBreakdown: { method: string; label: string; amount: number; count: number }[];
    topProducts: { name: string; sku: string; unitsSold: number; revenue: number }[];
    topCustomers: Customer[];
  };
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

const STORAGE_KEY = 'shopmate_business_v1';

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // SaaS Authentication State
  const [authUser, setAuthUser] = useState<AuthUser | null>(() => {
    try {
      const saved = localStorage.getItem('vyaprix_auth_user') || sessionStorage.getItem('vyaprix_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
    return !!token;
  });

  const [authChecked, setAuthChecked] = useState<boolean>(false);

  // Load state from local storage or defaults
  const [business, setBusiness] = useState<Business>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_biz`);
    if (saved) {
      try {
        const parsed: Business = JSON.parse(saved);
        // Heal stale demo renewal dates on active paid plans so paid subscribers never falsely appear expired
        const hasPaid =
          !parsed.isFreeTrial &&
          parsed.subscriptionStatus !== 'expired' &&
          ((parsed.subscriptionAmountPaid || 0) > 0 ||
            (Array.isArray(parsed.subscriptionPaymentHistory) &&
              parsed.subscriptionPaymentHistory.some((p) => p.status === 'success')));
        if (
          hasPaid &&
          (!parsed.subscriptionRenewsAt ||
            new Date(parsed.subscriptionRenewsAt).getTime() <= Date.now())
        ) {
          const cycleDays = parsed.billingCycle === 'yearly' ? 360 : 25;
          parsed.subscriptionRenewsAt = new Date(Date.now() + cycleDays * 86400000).toISOString();
          parsed.subscriptionStatus = 'active';
        }
        return parsed;
      } catch {
        return INITIAL_BUSINESS;
      }
    }
    return INITIAL_BUSINESS;
  });

  const [isExpiryBannerDismissed, setIsExpiryBannerDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(`${STORAGE_KEY}_hide_expiry_banner`) === 'true';
    } catch {
      return false;
    }
  });

  const [simulatedGraceDays, setSimulatedGraceDays] = useState<number | null>(null);

  const dismissExpiryBanner = useCallback(() => {
    setIsExpiryBannerDismissed(true);
    try {
      localStorage.setItem(`${STORAGE_KEY}_hide_expiry_banner`, 'true');
    } catch {}
  }, []);

  const restoreExpiryBanner = useCallback(() => {
    setIsExpiryBannerDismissed(false);
    try {
      localStorage.removeItem(`${STORAGE_KEY}_hide_expiry_banner`);
    } catch {}
  }, []);

  const simulatePostExpiryGrace = useCallback((daysRemaining: number | null) => {
    setSimulatedGraceDays(daysRemaining);
    if (daysRemaining !== null) {
      setIsExpiryBannerDismissed(false);
      try {
        localStorage.removeItem(`${STORAGE_KEY}_hide_expiry_banner`);
      } catch {}
    }
  }, []);

  const [allBusinesses, setAllBusinesses] = useState<Business[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_all_biz`);
    return saved ? JSON.parse(saved) : [INITIAL_BUSINESS];
  });

  const [products, setProducts] = useState<Product[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_prods`);
    return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
  });

  const [customers, setCustomers] = useState<Customer[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_custs`);
    return saved ? JSON.parse(saved) : INITIAL_CUSTOMERS;
  });

  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_supps`);
    return saved ? JSON.parse(saved) : INITIAL_SUPPLIERS;
  });

  const [invoices, setInvoices] = useState<Invoice[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_invs`);
    return saved ? JSON.parse(saved) : INITIAL_INVOICES;
  });

  const [quotations, setQuotations] = useState<Quotation[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_qtns`);
      return saved ? JSON.parse(saved) : INITIAL_QUOTATIONS;
    } catch {
      return INITIAL_QUOTATIONS;
    }
  });

  const [purchases, setPurchases] = useState<Purchase[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_purch`);
    return saved ? JSON.parse(saved) : INITIAL_PURCHASES;
  });

  const [khata, setKhata] = useState<KhataEntry[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_khata`);
    return saved ? JSON.parse(saved) : INITIAL_KHATA;
  });

  const [expenses, setExpenses] = useState<Expense[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_exp`);
    return saved ? JSON.parse(saved) : INITIAL_EXPENSES;
  });

  const [staff, setStaff] = useState<Staff[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_staff`);
      if (saved) {
        const parsed: Staff[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Ensure existing business owner is preserved and multi-role fields are normalized
          let hasOwner = false;
          const normalized = parsed
            .filter((s) => !s.removedAt)
            .map((s, idx) => {
              const isOwn = Boolean(s.isOwner || s.role === 'owner' || idx === 0);
              if (isOwn) hasOwner = true;
              const roles = normalizeStaffRoles(s.role, s.roles, isOwn);
              const matrix = calculateEffectivePermissions(roles, s.permissionOverrides, isOwn);
              return {
                ...s,
                isOwner: isOwn,
                role: isOwn ? ('owner' as const) : roles[0],
                roles,
                permissions: matrixToLegacyPermissions(matrix, isOwn),
                permissionOverrides: isOwn ? {} : s.permissionOverrides || {},
                companyId: s.companyId || 'cmp_gbs_01',
                branchAssignmentMode: isOwn ? ('all' as const) : s.branchAssignmentMode || ('single' as const),
                primaryBranchId: s.primaryBranchId || (s.assignedBranchIds && s.assignedBranchIds[0]) || 'br_kan_001',
                primaryBranchCode: s.primaryBranchCode || (s.assignedBranchCodes && s.assignedBranchCodes[0]) || 'KAN-001',
                primaryBranchName: s.primaryBranchName || (s.assignedBranchNames && s.assignedBranchNames[0]) || 'Kanpur Main',
                assignedBranchIds:
                  s.assignedBranchIds && s.assignedBranchIds.length > 0
                    ? s.assignedBranchIds
                    : isOwn
                    ? ['br_kan_001', 'br_lko_002', 'br_del_003']
                    : ['br_kan_001'],
                assignedBranchCodes:
                  s.assignedBranchCodes && s.assignedBranchCodes.length > 0
                    ? s.assignedBranchCodes
                    : isOwn
                    ? ['KAN-001', 'LKO-002', 'DEL-003']
                    : ['KAN-001'],
                assignedBranchNames:
                  s.assignedBranchNames && s.assignedBranchNames.length > 0
                    ? s.assignedBranchNames
                    : isOwn
                    ? ['Kanpur Main', 'Lucknow Branch', 'Delhi Branch']
                    : ['Kanpur Main'],
                joinedAt: s.joinedAt || s.createdAt,
                sessionVersion: s.sessionVersion || 1,
              };
            });
          if (!hasOwner && normalized.length > 0) {
            normalized[0].isOwner = true;
            normalized[0].role = 'owner';
            normalized[0].roles = ['owner'];
          }
          return normalized;
        }
      }
    } catch {}
    return INITIAL_STAFF;
  });

  const [currentStaff, setCurrentStaff] = useState<Staff>(() => staff[0] || INITIAL_STAFF[0]);

  // =========================================================================
  // BRANCH WORKSPACE, BRANCH STOCK ISOLATION & INTER-BRANCH TRANSFERS STATE
  // =========================================================================
  const [branches, setBranches] = useState<BranchRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_branches`);
      if (saved) {
        const parsed: BranchRecord[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Ensure mandatory test/core branches KAN-001, LKO-002, DEL-003 exist
          const merged = [...parsed];
          DEFAULT_COMPANY_BRANCHES.forEach((defBr) => {
            if (
              !merged.some(
                (b) =>
                  b.branchId === defBr.branchId ||
                  b.branchCode.toUpperCase() === defBr.branchCode.toUpperCase()
              )
            ) {
              merged.push(defBr);
            }
          });
          return merged;
        }
      }
    } catch {}
    return DEFAULT_COMPANY_BRANCHES;
  });

  const [branchStockMap, setBranchStockMap] = useState<Record<string, Record<string, number>>>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_branch_stock_map`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && Object.keys(parsed).length > 0) {
          return parsed;
        }
      }
    } catch {}
    return INITIAL_BRANCH_STOCK_MAP;
  });

  const [stockTransfers, setStockTransfers] = useState<StockTransferRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_stock_transfers`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {}
    return [];
  });

  const [activeBranchId, setActiveBranchId] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_active_branch_id`);
      if (saved) return saved;
    } catch {}
    return 'br_kan_001';
  });

  const [hasUnsavedBranchWork, setHasUnsavedBranchWork] = useState<boolean>(false);

  const [processedPurchaseKeys, setProcessedPurchaseKeys] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_processed_purchase_keys`);
      return saved ? JSON.parse(saved) : ['idem_pur_101', 'idem_pur_100'];
    } catch {
      return ['idem_pur_101', 'idem_pur_100'];
    }
  });

  const [branchMigrationSummary, setBranchMigrationSummary] = useState<{
    migrated: boolean;
    migratedPurchasesCount: number;
    migratedMovementsCount: number;
    migratedProductsCount: number;
    primaryBranchCode: string;
    primaryBranchName: string;
    migratedAt: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_branch_migration_report_v1`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Persist branches, branchStockMap, stockTransfers, activeBranchId & idempotency keys
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_branches`, JSON.stringify(branches));
      localStorage.setItem(`${STORAGE_KEY}_branch_stock_map`, JSON.stringify(branchStockMap));
      localStorage.setItem(`${STORAGE_KEY}_stock_transfers`, JSON.stringify(stockTransfers));
      localStorage.setItem(`${STORAGE_KEY}_active_branch_id`, activeBranchId);
      localStorage.setItem(`${STORAGE_KEY}_processed_purchase_keys`, JSON.stringify(processedPurchaseKeys));
    } catch {}
  }, [branches, branchStockMap, stockTransfers, activeBranchId, processedPurchaseKeys]);

  // Bootstrap branches, branchStock, and stockTransfers from backend on mount
  useEffect(() => {
    let isCancelled = false;
    fetch('/api/company-branch/bootstrap')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (isCancelled || !data || !data.success) return;
        if (Array.isArray(data.branches) && data.branches.length > 0) {
          setBranches((prev) => {
            const byId = new Map<string, BranchRecord>();
            prev.forEach((b) => byId.set(b.branchId, b));
            data.branches.forEach((b: BranchRecord) => {
              if (!byId.has(b.branchId)) {
                byId.set(b.branchId, b);
              }
            });
            return Array.from(byId.values());
          });
        }
        if (Array.isArray(data.stockTransfers) && data.stockTransfers.length > 0) {
          setStockTransfers((prev) => (prev.length > 0 ? prev : data.stockTransfers));
        }
      })
      .catch(() => {});
    return () => {
      isCancelled = true;
    };
  }, []);

  // Controlled, Idempotent Existing Data Migration (`vyaparrise_branch_migration_v1`)
  useEffect(() => {
    const migrationKey = `${STORAGE_KEY}_branch_migration_report_v1`;
    if (localStorage.getItem(migrationKey)) return;

    const primaryBranch =
      branches.find((b) => b.branchCode === 'KAN-001' || b.isMainBranch) ||
      DEFAULT_COMPANY_BRANCHES[0];
    const nowIso = new Date().toISOString();

    let migratedPurchasesCount = 0;
    let migratedMovementsCount = 0;
    let migratedProductsCount = 0;

    setPurchases((prev) =>
      prev.map((pur) => {
        if (pur.branchId && pur.branchCodeSnapshot && pur.branchNameSnapshot) return pur;
        migratedPurchasesCount++;
        return {
          ...pur,
          companyId: pur.companyId || primaryBranch.companyId,
          branchId: pur.branchId || primaryBranch.branchId,
          branchCodeSnapshot: pur.branchCodeSnapshot || primaryBranch.branchCode,
          branchNameSnapshot: pur.branchNameSnapshot || primaryBranch.branchName,
          branchAddressSnapshot:
            pur.branchAddressSnapshot ||
            `${primaryBranch.address.fullAddress}, ${primaryBranch.address.city} - ${primaryBranch.address.pincode}`,
          branchStateCode: pur.branchStateCode || primaryBranch.address.stateCode || '09',
          supplierInvoiceNumber: pur.supplierInvoiceNumber || pur.purchaseNo,
          purchaseStatus: pur.purchaseStatus || 'completed',
          idempotencyKey: pur.idempotencyKey || `idem_${pur.id}`,
        };
      })
    );

    setStockMovements((prev) =>
      prev.map((mov) => {
        if (mov.branchId && mov.branchCode && mov.branchName) return mov;
        migratedMovementsCount++;
        return {
          ...mov,
          companyId: mov.companyId || primaryBranch.companyId,
          branchId: mov.branchId || primaryBranch.branchId,
          branchCode: mov.branchCode || primaryBranch.branchCode,
          branchName: mov.branchName || primaryBranch.branchName,
        };
      })
    );

    setBranchStockMap((prev) => {
      const next = { ...prev };
      if (!next[primaryBranch.branchId]) {
        next[primaryBranch.branchId] = {};
      }
      products.forEach((p) => {
        const hasAnyBranchRecord = Object.values(next).some(
          (branchBucket) => branchBucket && branchBucket[p.id] !== undefined
        );
        if (!hasAnyBranchRecord) {
          next[primaryBranch.branchId] = {
            ...next[primaryBranch.branchId],
            [p.id]: Number(p.stock) || 0,
          };
          migratedProductsCount++;
        }
      });
      return next;
    });

    const report = {
      migrated: true,
      migratedPurchasesCount,
      migratedMovementsCount,
      migratedProductsCount,
      primaryBranchCode: primaryBranch.branchCode,
      primaryBranchName: primaryBranch.branchName,
      migratedAt: nowIso,
    };

    try {
      localStorage.setItem(migrationKey, JSON.stringify(report));
    } catch {}
    setBranchMigrationSummary(report);
  }, [branches, products]);

  const [staffAuditLogs, setStaffAuditLogs] = useState<StaffAuditLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_staff_audit_logs`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return [
      {
        id: 'saud_init_1',
        businessId: INITIAL_BUSINESS.id,
        actorId: 'staff_1',
        actorName: INITIAL_STAFF[0].name,
        actorRole: 'Owner',
        targetStaffId: 'staff_1',
        targetStaffName: INITIAL_STAFF[0].name,
        category: 'staff_created',
        action: 'BUSINESS_OWNER_PROVISIONED',
        summary: 'First business account automatically provisioned as Owner with complete module and action access.',
        timestamp: '2026-01-10T10:00:00Z',
        ipAddress: '127.0.0.1',
      },
      {
        id: 'saud_init_2',
        businessId: INITIAL_BUSINESS.id,
        actorId: 'staff_1',
        actorName: INITIAL_STAFF[0].name,
        actorRole: 'Owner',
        targetStaffId: 'staff_2',
        targetStaffName: 'Vikram Joshi',
        category: 'role_changed',
        action: 'MULTI_ROLE_ASSIGNED',
        summary: 'Assigned multiple roles [Manager, Accountant] to Vikram Joshi.',
        timestamp: '2026-01-15T10:00:00Z',
        ipAddress: '127.0.0.1',
      },
      {
        id: 'saud_init_3',
        businessId: INITIAL_BUSINESS.id,
        actorId: 'staff_1',
        actorName: INITIAL_STAFF[0].name,
        actorRole: 'Owner',
        targetStaffId: 'staff_3',
        targetStaffName: 'Sunil Kumar',
        category: 'role_changed',
        action: 'MULTI_ROLE_ASSIGNED',
        summary: 'Assigned multiple roles [Cashier, Inventory Manager] to Sunil Kumar.',
        timestamp: '2026-01-20T10:00:00Z',
        ipAddress: '127.0.0.1',
      },
    ];
  });

  const [notifications, setNotifications] = useState<Notification[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_notif`);
    return saved ? JSON.parse(saved) : INITIAL_NOTIFICATIONS;
  });

  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_notif_prefs`);
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      low_stock: true,
      payment_due: true,
      payment_received: true,
      invoice_created: true,
      new_customer: true,
      staff_activity: true,
      purchase_added: true,
      return_created: true,
      system: true,
      enableToastPopups: true,
    };
  });

  const [activeNotificationToast, setActiveNotificationToast] = useState<Notification | null>(null);
  const dismissNotificationToast = () => setActiveNotificationToast(null);

  const updateNotificationPreferences = (prefs: Partial<NotificationPreferences>) => {
    setNotificationPreferences((prev) => {
      const next = { ...prev, ...prefs };
      localStorage.setItem(`${STORAGE_KEY}_notif_prefs`, JSON.stringify(next));
      return next;
    });
  };

  const clearAllNotifications = () => {
    setNotifications([]);
  };

  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_logs`);
    return saved ? JSON.parse(saved) : INITIAL_ACTIVITY_LOGS;
  });

  const [stockMovements, setStockMovements] = useState<StockMovement[]>(() => {
    const saved = localStorage.getItem(`${STORAGE_KEY}_movements`);
    return saved ? JSON.parse(saved) : [];
  });

  const [barcodeHistory, setBarcodeHistory] = useState<BarcodeHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_barcode_history`);
      if (saved) return JSON.parse(saved);
    } catch {}
    // Seed initial history from existing products that have barcodes
    return INITIAL_PRODUCTS.filter((p) => p.barcode).map((p, idx) => ({
      id: `bh_init_${idx + 1}`,
      businessId: INITIAL_BUSINESS.id,
      productId: p.id,
      productName: p.name,
      sku: p.sku,
      barcodeValue: p.barcode,
      barcodeFormat: detectBarcodeFormat(p.barcode),
      action: 'assigned' as const,
      createdBy: INITIAL_STAFF[0]?.name || 'Owner',
      createdAt: p.createdAt || new Date().toISOString(),
      notes: 'Manufacturer / Initial Inventory Barcode',
    }));
  });

  const [salesReturns, setSalesReturns] = useState<SalesReturn[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_sales_returns`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [purchaseReturns, setPurchaseReturns] = useState<PurchaseReturn[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_purchase_returns`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Multi-platform & Offline Sync State
  const [platform] = useState<PlatformType>(() => detectPlatform());
  const [syncStatus, setSyncStatus] = useState<OfflineSyncSnapshot>(() =>
    offlineSyncManager.getSnapshot()
  );

  const lastWrittenCloudTsRef = useRef<string | null>(null);
  const isApplyingRemoteSnapshotRef = useRef<boolean>(false);

  useEffect(() => {
    const unsubscribe = offlineSyncManager.subscribe((status) => {
      setSyncStatus((prev) => ({
        ...status,
        lastSyncedAt: status.lastSyncedAt || prev.lastSyncedAt,
      }));
    });
    return unsubscribe;
  }, []);

  // Real-time Cloud Auth & Data Sync lifecycle
  useEffect(() => {
    let unsubLiveSnapshot: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (fbUser) => {
      if (unsubLiveSnapshot) {
        unsubLiveSnapshot();
        unsubLiveSnapshot = null;
      }
      if (!fbUser || !business.id) return;

      // 1. Sequentially register user profile + company membership in Cloud Data Sync
      await syncFirebaseUserMembership({
        uid: fbUser.uid,
        companyId: business.id,
        name: fbUser.displayName || authUser?.name || business.ownerName || 'Business Owner',
        email: fbUser.email,
        phone: authUser?.phone || business.phone,
        role: authUser?.role || 'owner',
        businessName: business.name,
      });

      // 2. Flush any pending offline queue items now that cloud session is active
      offlineSyncManager.processQueue('sign_in').catch(() => {});

      // 3. Subscribe to live Cloud Data Sync snapshot changes for cross-tab / cross-device sync
      unsubLiveSnapshot = FirebaseSyncService.subscribeFullStoreSnapshot(business.id, (cloudSnap) => {
        if (!cloudSnap?.updatedAt) return;
        // Ignore echoes of our own writes
        if (lastWrittenCloudTsRef.current && cloudSnap.updatedAt <= lastWrittenCloudTsRef.current) {
          return;
        }
        lastWrittenCloudTsRef.current = cloudSnap.updatedAt;
        isApplyingRemoteSnapshotRef.current = true;
        try {
          if (cloudSnap.business) setBusiness(cloudSnap.business);
          if (cloudSnap.allBusinesses) setAllBusinesses(cloudSnap.allBusinesses);
          if (cloudSnap.products) setProducts(cloudSnap.products);
          if (cloudSnap.customers) setCustomers(cloudSnap.customers);
          if (cloudSnap.suppliers) setSuppliers(cloudSnap.suppliers);
          if (cloudSnap.invoices) setInvoices(cloudSnap.invoices);
          if (cloudSnap.quotations) setQuotations(cloudSnap.quotations);
          if (cloudSnap.purchases) setPurchases(cloudSnap.purchases);
          if (cloudSnap.khata) setKhata(cloudSnap.khata);
          if (cloudSnap.expenses) setExpenses(cloudSnap.expenses);
          if (cloudSnap.staff) setStaff(cloudSnap.staff);
          if (cloudSnap.salesReturns) setSalesReturns(cloudSnap.salesReturns);
          if (cloudSnap.purchaseReturns) setPurchaseReturns(cloudSnap.purchaseReturns);
          if (cloudSnap.stockMovements) setStockMovements(cloudSnap.stockMovements);
          if (cloudSnap.barcodeHistory) setBarcodeHistory(cloudSnap.barcodeHistory);
          if (cloudSnap.activityLogs) setActivityLogs(cloudSnap.activityLogs);
          if (Array.isArray(cloudSnap.branches) && cloudSnap.branches.length > 0) {
            setBranches(cloudSnap.branches);
          }
          if (Array.isArray(cloudSnap.stockTransfers)) {
            setStockTransfers(cloudSnap.stockTransfers);
          }
          if (Array.isArray(cloudSnap.notifications)) {
            setNotifications(cloudSnap.notifications);
          }
          setSyncStatus((prev) => ({
            ...prev,
            lastSyncedAt: cloudSnap.updatedAt,
            lastError: null,
          }));
        } finally {
          setTimeout(() => {
            isApplyingRemoteSnapshotRef.current = false;
          }, 1200);
        }
      });
    });

    return () => {
      if (unsubLiveSnapshot) unsubLiveSnapshot();
      unsubAuth();
    };
  }, [business.id]);

  const triggerManualSync = async () => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    await offlineSyncManager.processQueue('manual');
    const res = await FirebaseSyncService.syncFullStoreSnapshot(business.id, {
      business,
      allBusinesses,
      products,
      customers,
      suppliers,
      invoices,
      quotations,
      purchases,
      khata,
      expenses,
      staff,
      salesReturns,
      purchaseReturns,
      stockMovements,
      barcodeHistory,
      activityLogs,
      branches,
      stockTransfers,
      notifications,
    });
    const latestSnap = offlineSyncManager.getSnapshot();
    setSyncStatus({
      ...latestSnap,
      isSyncing: false,
      lastSyncedAt: res.success ? res.timestamp : latestSnap.lastSyncedAt || syncStatus.lastSyncedAt,
      lastError: res.success ? latestSnap.lastError : latestSnap.lastError,
    });
    if (res.success) {
      lastWrittenCloudTsRef.current = res.timestamp;
    }
  };

  const retryFailedSync = async () => {
    await offlineSyncManager.retryFailedItems();
  };

  const resolveSyncConflict = async (
    conflictId: string,
    resolution: SyncConflictRecord['resolution']
  ) => {
    await offlineSyncManager.resolveConflict(
      conflictId,
      resolution,
      currentStaff?.name || authUser?.name || business.ownerName || 'Business Owner'
    );
  };

  const saveLocalDraft = async (
    draft: Omit<LocalDraftRecord, 'businessId' | 'updatedAt'>
  ): Promise<boolean> => {
    const res = await offlineStorageAdapter.saveDraft({
      ...draft,
      businessId: business.id,
      updatedAt: new Date().toISOString(),
    });
    return res.ok;
  };

  const loadLocalDraft = async (draftId: string): Promise<LocalDraftRecord | null> => {
    return offlineStorageAdapter.getDraft(draftId);
  };

  const clearLocalDraft = async (draftId: string): Promise<void> => {
    await offlineStorageAdapter.deleteDraft(draftId);
  };

  const restoreFromFirebaseCloud = async (targetBusinessId?: string): Promise<boolean> => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    try {
      const cloudSnap = await FirebaseSyncService.fetchFullStoreSnapshot(
        targetBusinessId || business.id
      );
      if (cloudSnap && cloudSnap.business && cloudSnap.products) {
        setBusiness(cloudSnap.business);
        if (cloudSnap.allBusinesses) setAllBusinesses(cloudSnap.allBusinesses);
        if (cloudSnap.products) setProducts(cloudSnap.products);
        if (cloudSnap.customers) setCustomers(cloudSnap.customers);
        if (cloudSnap.suppliers) setSuppliers(cloudSnap.suppliers);
        if (cloudSnap.invoices) setInvoices(cloudSnap.invoices);
        if (cloudSnap.quotations) setQuotations(cloudSnap.quotations);
        if (cloudSnap.purchases) setPurchases(cloudSnap.purchases);
        if (cloudSnap.khata) setKhata(cloudSnap.khata);
        if (cloudSnap.expenses) setExpenses(cloudSnap.expenses);
        if (cloudSnap.staff) setStaff(cloudSnap.staff);
        if (cloudSnap.salesReturns) setSalesReturns(cloudSnap.salesReturns);
        if (cloudSnap.purchaseReturns) setPurchaseReturns(cloudSnap.purchaseReturns);
        if (cloudSnap.stockMovements) setStockMovements(cloudSnap.stockMovements);
        if (cloudSnap.barcodeHistory) setBarcodeHistory(cloudSnap.barcodeHistory);
        if (cloudSnap.activityLogs) setActivityLogs(cloudSnap.activityLogs);
        if (Array.isArray(cloudSnap.branches) && cloudSnap.branches.length > 0) {
          setBranches(cloudSnap.branches);
        }
        if (Array.isArray(cloudSnap.stockTransfers)) {
          setStockTransfers(cloudSnap.stockTransfers);
        }
        if (Array.isArray(cloudSnap.notifications)) {
          setNotifications(cloudSnap.notifications);
        }
        setSyncStatus((prev) => ({
          ...prev,
          isSyncing: false,
          lastSyncedAt: cloudSnap.updatedAt || new Date().toISOString(),
        }));
        return true;
      }
    } catch (err) {
      console.warn('Cloud restore error:', err);
    }
    setSyncStatus((prev) => ({ ...prev, isSyncing: false }));
    return false;
  };

  // Validate session on mount
  useEffect(() => {
    const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
    if (!token) {
      setAuthChecked(true);
      return;
    }

    fetch(`/api/auth/session?token=${encodeURIComponent(token)}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated && data.user) {
          setAuthUser(data.user);
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem('vyaprix_auth_token');
          localStorage.removeItem('vyaprix_auth_user');
          sessionStorage.removeItem('vyaprix_auth_token');
          sessionStorage.removeItem('vyaprix_auth_user');
          setAuthUser(null);
          setIsAuthenticated(false);
        }
      })
      .catch(() => {
        // Fallback for network issues in dev environment
      })
      .finally(() => {
        setAuthChecked(true);
      });
  }, []);

  const loginUser = (user: AuthUser, token: string) => {
    const nowIso = new Date().toISOString();

    // Check 30-Day No-Login Permanent Deletion Rule on Login:
    // - If 30 days have already elapsed without login -> permanently purge
    // - If user logs in within 30 days -> automatically cancel scheduled deletion & restore account!
    if (business.accountDeletionState?.status === 'scheduled_for_deletion') {
      const deadlineMs = new Date(
        business.accountDeletionState.scheduledPermanentDeletionAt
      ).getTime();
      if (!Number.isNaN(deadlineMs) && Date.now() >= deadlineMs) {
        localStorage.clear();
        setIsAuthenticated(false);
        return;
      }
      setBusiness((prev) => {
        const restored: Business = {
          ...prev,
           ...(user.businessName ? { name: user.businessName } : {}),
          accountDeletionState: prev.accountDeletionState
            ? {
                ...prev.accountDeletionState,
                status: 'active',
                lastLoginAt: nowIso,
                lastActivityAt: nowIso,
                cancelledAt: nowIso,
              }
            : undefined,
        };
        setAllBusinesses((ab) => ab.map((b) => (b.id === restored.id ? restored : b)));
        return restored;
      });
    } else if (user.businessName) {
      setBusiness((prev) => ({
        ...prev,
        name: user.businessName,
      }));
    }

    setAuthUser(user);
    setIsAuthenticated(true);

    // Sync Firebase Auth user-to-company membership & hydrate latest cloud state from biliing-app
    const targetBizId = user.businessId || business.id;
    if (auth.currentUser) {
      void syncFirebaseUserMembership({
        uid: auth.currentUser.uid,
        companyId: targetBizId,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        businessName: user.businessName,
      });
    }
    void restoreFromFirebaseCloud(targetBizId);
    offlineSyncManager.processQueue('sign_in').catch(() => {});

    // Automatically match logged-in user to their Staff profile or Owner profile
    setStaff((prevStaff) => {
      const cleanPhone = (user.phone || '').replace(/\D/g, '').slice(-10);
      const matched = prevStaff.find(
        (s) =>
          s.id === user.staffId ||
          s.id === user.id ||
          (cleanPhone.length === 10 && s.phone.replace(/\D/g, '').endsWith(cleanPhone))
      );

      if (matched) {
        const isOwn = Boolean(matched.isOwner || matched.role === 'owner' || user.isOwner || user.role === 'owner');
        const roles = normalizeStaffRoles(matched.role, matched.roles || user.roles, isOwn);
        const matrix = calculateEffectivePermissions(roles, matched.permissionOverrides || user.permissionOverrides, isOwn);
        const updatedProfile: Staff = {
          ...matched,
          isOwner: isOwn,
          role: isOwn ? 'owner' : roles[0],
          roles,
          permissions: matrixToLegacyPermissions(matrix, isOwn),
          lastLoginAt: new Date().toISOString(),
        };
        setCurrentStaff(updatedProfile);
        return prevStaff.map((s) => (s.id === matched.id ? updatedProfile : s));
      }

      // If first account creator or Owner logging in without an existing staff entry, provision as Owner
      if (user.isOwner || user.role === 'owner' || user.role === 'super_admin') {
        const ownerMatrix = calculateEffectivePermissions(['owner'], {}, true);
        const existingOwner = prevStaff.find((s) => s.isOwner || s.role === 'owner');
        if (existingOwner) {
          const updatedOwner: Staff = {
            ...existingOwner,
            name: user.name || existingOwner.name,
            email: user.email || existingOwner.email,
            phone: user.phone || existingOwner.phone,
            isOwner: true,
            role: 'owner',
            roles: ['owner'],
            permissions: matrixToLegacyPermissions(ownerMatrix, true),
            permissionOverrides: {},
            active: true,
            lastLoginAt: new Date().toISOString(),
          };
          setCurrentStaff(updatedOwner);
          return prevStaff.map((s) => (s.id === existingOwner.id ? updatedOwner : s));
        }

        const newOwnerStaff: Staff = {
          id: user.staffId || 'staff_1',
          businessId: user.businessId || business.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          countryCode: '+91',
          role: 'owner',
          roles: ['owner'],
          isOwner: true,
          designation: 'Business Owner',
          pin: '****',
          permissions: matrixToLegacyPermissions(ownerMatrix, true),
          permissionOverrides: {},
          active: true,
          mustChangePassword: false,
          sessionVersion: 1,
          lastLoginAt: new Date().toISOString(),
          joinedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
        };
        setCurrentStaff(newOwnerStaff);
        return [newOwnerStaff, ...prevStaff];
      }

      // If staff logged in from backend and wasn't in local array yet, add them
      const staffRoles = normalizeStaffRoles(user.role as StaffRole, user.roles, false);
      const staffMatrix = calculateEffectivePermissions(staffRoles, user.permissionOverrides, false);
      const syncedStaff: Staff = {
        id: user.staffId || user.id,
        businessId: user.businessId || business.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        countryCode: '+91',
        role: staffRoles[0],
        roles: staffRoles,
        isOwner: false,
        designation: user.designation || '',
        avatarUrl: user.avatarUrl || '',
        pin: '****',
        permissions: matrixToLegacyPermissions(staffMatrix, false),
        permissionOverrides: user.permissionOverrides || {},
        active: true,
        mustChangePassword: user.mustChangePassword,
        sessionVersion: user.sessionVersion || 1,
        lastLoginAt: new Date().toISOString(),
        joinedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      setCurrentStaff(syncedStaff);
      return [...prevStaff, syncedStaff];
    });
  };

  const logoutUser = () => {
    const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
    if (token) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      }).catch(() => {});
    }
    localStorage.removeItem('vyaprix_auth_token');
    localStorage.removeItem('vyaprix_auth_user');
    sessionStorage.removeItem('vyaprix_auth_token');
    sessionStorage.removeItem('vyaprix_auth_user');
    sessionStorage.removeItem('vyaprix_sa_token');
    void logoutFromFirebase();
    setAuthUser(null);
    setIsAuthenticated(false);
    setActiveViewRaw('dashboard');
  };

  const completeOnboardingUser = async (payload: OnboardingPayload) => {
    let serverTrialData: any = null;
    if (authUser) {
      try {
        const res = await fetch('/api/auth/complete-onboarding', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: authUser.id, businessDetails: payload }),
        });
        if (res.ok) {
          serverTrialData = await res.json();
        }
      } catch (e) {}

      // First account creator automatically becomes OWNER of the business with full permissions
      const updatedUser: AuthUser = {
        ...authUser,
        role: 'owner',
        roles: ['owner'],
        isOwner: true,
        onboardingComplete: true,
        businessName: payload.businessName,
      };
      setAuthUser(updatedUser);
      localStorage.setItem('vyaprix_auth_user', JSON.stringify(updatedUser));
    }

    const ownerMatrix = calculateEffectivePermissions(['owner'], {}, true);
    setStaff((prev) => {
      const existingOwner = prev.find((s) => s.isOwner || s.role === 'owner');
      const updatedOwner: Staff = {
        ...(existingOwner || INITIAL_STAFF[0]),
        id: existingOwner?.id || authUser?.staffId || 'staff_1',
        businessId: business.id,
        name: payload.ownerName || authUser?.name || 'Business Owner',
        phone: payload.phone || authUser?.phone || '',
        email: payload.email || authUser?.email || '',
        role: 'owner',
        roles: ['owner'],
        isOwner: true,
        designation: 'Founder & Business Owner',
        permissions: matrixToLegacyPermissions(ownerMatrix, true),
        permissionOverrides: {},
        active: true,
      };
      setCurrentStaff(updatedOwner);
      if (existingOwner) {
        return prev.map((s) => (s.id === existingOwner.id ? updatedOwner : s));
      }
      return [updatedOwner, ...prev];
    });

    // Check first-time customer eligibility for 1-Month FREE Starter Trial (prevent duplicate trial)
    const claimedRegistryRaw = localStorage.getItem('vyaprix_claimed_free_trials_v1');
    const claimedRegistry: string[] = claimedRegistryRaw ? JSON.parse(claimedRegistryRaw) : ['9876543210'];
    const cleanPhone = (payload.phone || authUser?.phone || '').replace(/\D/g, '').slice(-10);
    const cleanEmail = (payload.email || authUser?.email || '').trim().toLowerCase();
    const cleanGstin = (payload.gstin || '').trim().toLowerCase();
    const alreadyClaimedLocal =
      (cleanPhone && claimedRegistry.includes(`phone:${cleanPhone}`)) ||
      (cleanEmail && claimedRegistry.includes(`email:${cleanEmail}`)) ||
      (cleanGstin && claimedRegistry.includes(`gstin:${cleanGstin}`));

    const trialGranted =
      serverTrialData?.trialGranted !== undefined
        ? Boolean(serverTrialData.trialGranted)
        : !alreadyClaimedLocal;

    const nowIso = new Date().toISOString();
    const endIso = new Date(Date.now() + 30 * 86400000).toISOString();

    if (trialGranted) {
      const nextRegistry = [...claimedRegistry];
      if (cleanPhone) nextRegistry.push(`phone:${cleanPhone}`);
      if (cleanEmail) nextRegistry.push(`email:${cleanEmail}`);
      if (cleanGstin) nextRegistry.push(`gstin:${cleanGstin}`);
      localStorage.setItem('vyaprix_claimed_free_trials_v1', JSON.stringify(nextRegistry));
    }

    const resolvedRegType =
      payload.gstRegistrationType ||
      (payload.isGstRegistered ? 'regular' : 'unregistered');

    updateBusiness({
      name: payload.businessName,
      ownerName: payload.ownerName,
      businessType: payload.businessType as any,
      gstRegistrationType: resolvedRegType,
      gstin: resolvedRegType !== 'unregistered' ? payload.gstin : undefined,
      legalBusinessName: payload.legalName || payload.businessName,
      tradeName: payload.tradeName || payload.businessName,
      pan: payload.pan,
      state: payload.state,
      stateCode: payload.stateCode,
      businessState: payload.state,
      city: payload.city,
      address: payload.address,
      businessAddress: payload.address,
      principalPlaceOfBusiness: payload.principalPlaceOfBusiness || payload.city,
      pinCode: payload.pinCode,
      registrationEffectiveDate:
        payload.registrationEffectiveDate || nowIso.split('T')[0],
      registrationVerificationStatus:
        resolvedRegType === 'unregistered'
          ? 'unregistered_declared'
          : payload.gstCertificateUrl
          ? 'verified'
          : 'format_valid_pending_verification',
      gstCertificateUrl: payload.gstCertificateUrl,
      taxFilingFrequency:
        payload.taxFilingFrequency ||
        (resolvedRegType === 'regular'
          ? 'monthly'
          : resolvedRegType === 'composition'
          ? 'cmp08_quarterly'
          : 'not_applicable'),
      compositionStatus:
        resolvedRegType === 'composition' ? 'active' : 'not_applicable',
      compositionRate: payload.compositionRate,
      compositionDeclarationAccepted: payload.compositionDeclarationAccepted,
      unregisteredDeclarationAccepted: payload.unregisteredDeclarationAccepted,
      gstProfileUpdatedAt: nowIso,
      gstProfileUpdatedBy: `${payload.ownerName || 'Owner'} (Onboarding)`,
      phone: payload.phone,
      email: payload.email,
      migrationPreference: payload.migrationPreference || 'start_fresh',
      ...(trialGranted
        ? {
            plan: 'starter',
            billingCycle: 'monthly',
            subscriptionStatus: 'trial',
            subscriptionStartedAt: serverTrialData?.trial?.trialStartDate || nowIso,
            subscriptionRenewsAt: serverTrialData?.trial?.trialEndDate || endIso,
            subscriptionExpiresAt: serverTrialData?.trial?.trialEndDate || endIso,
            isFreeTrial: true,
            trialStatus: 'active',
            trialStartDate: serverTrialData?.trial?.trialStartDate || nowIso,
            trialEndDate: serverTrialData?.trial?.trialEndDate || endIso,
            trialDaysRemaining: 30,
          }
        : {}),
      invoiceSettings: {
        ...business.invoiceSettings,
        invoicePrefix: payload.invoicePrefix,
        startingNumber: payload.startingInvoiceNo,
        taxMode: payload.defaultTaxMode || business.invoiceSettings.taxMode,
      },
    });

    if (trialGranted) {
      setCartToast({
        show: true,
        message: 'Your 1-Month FREE Starter Trial is Active! Enjoy 30 days of Starter access.',
        itemName: '1-Month FREE Starter Trial',
      });
    }
  };

  // Navigation state with history tracking
  const [activeView, setActiveViewRaw] = useState<AppView>('dashboard');
  const [lastVisitedView, setLastVisitedView] = useState<AppView>('dashboard');
  const [viewHistory, setViewHistory] = useState<AppView[]>(['dashboard']);
  const [focusedInvoice, setFocusedInvoice] = useState<Invoice | null>(null);

  const setActiveView = useCallback((view: AppView) => {
    setActiveViewRaw((prevActive) => {
      if (prevActive !== 'ai_assistant' && view === 'ai_assistant') {
        setLastVisitedView(prevActive);
      } else if (view !== 'ai_assistant') {
        setLastVisitedView(view);
      }
      return view;
    });
    setViewHistory((prev) => {
      if (prev[prev.length - 1] === view) return prev;
      return [...prev, view];
    });
  }, []);

  const goBack = useCallback(() => {
    setViewHistory((prev) => {
      if (prev.length > 1) {
        const copy = [...prev];
        copy.pop();
        const prevView = copy[copy.length - 1];
        setActiveViewRaw(prevView);
        return copy;
      } else {
        setActiveViewRaw('dashboard');
        return prev;
      }
    });
  }, []);

  const canGoBack = activeView !== 'dashboard' || viewHistory.length > 1;
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrintRaw] = useState<Invoice | null>(null);
  const setSelectedInvoiceForPrint = useCallback((inv: Invoice | null) => {
    setSelectedInvoiceForPrintRaw(inv);
    if (inv) setFocusedInvoice(inv);
  }, []);

  // Language state
  const [language, setLanguage] = useState<SupportedLanguage>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_language`);
      if (saved && saved in TRANSLATIONS) return saved as SupportedLanguage;
    } catch {}
    return 'en';
  });

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_language`, language);
  }, [language]);

  const t = (key: string): string => {
    return TRANSLATIONS[language]?.[key] || TRANSLATIONS.en[key] || key;
  };

  // Barcode scanner setting (Default: FALSE - hidden by default unless opened from Settings)
  const [barcodeScannerEnabled, setBarcodeScannerEnabled] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_barcode_scanner_enabled`);
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_barcode_scanner_enabled`, JSON.stringify(barcodeScannerEnabled));
  }, [barcodeScannerEnabled]);

  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_desktop_sidebar_collapsed`);
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_desktop_sidebar_collapsed`, JSON.stringify(desktopSidebarCollapsed));
  }, [desktopSidebarCollapsed]);

  // Theme Mode: 'light' | 'dark' | 'auto'
  const [themeMode, setThemeMode] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_theme_mode`);
      if (saved === 'light' || saved === 'dark' || saved === 'auto') {
        return saved;
      }
    } catch {}
    return 'light';
  });

  // Track system preference for auto mode
  const [isSystemDark, setIsSystemDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setIsSystemDark(e.matches);
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  // Compute active dark state
  const darkMode = themeMode === 'dark' || (themeMode === 'auto' && isSystemDark);

  // Apply dark class to document root and save
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_theme_mode`, themeMode);
    localStorage.setItem('shopmate_business_v1_theme', themeMode);
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [themeMode, darkMode]);

  const toggleDarkMode = () => {
    setThemeMode((prev) => {
      if (prev === 'light') return 'dark';
      if (prev === 'dark') return 'auto';
      return 'light';
    });
  };

  // =========================================================================
  // CART & SUBSCRIPTIONS STATE & METHODS
  // =========================================================================
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_cart_${business.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isAddingToCart, setIsAddingToCart] = useState<boolean>(false);
  const [cartToast, setCartToast] = useState<{ show: boolean; message: string; itemName?: string } | null>(null);

  // Sync cart from backend on mount or business switch
  useEffect(() => {
    let isCancelled = false;
    const fetchServerCart = async () => {
      try {
        const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
        const res = await fetch(`/api/cart?businessId=${encodeURIComponent(business.id)}`, {
          headers: {
            'x-business-id': business.id,
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        });
        if (res.ok) {
          const data = await res.json();
          if (!isCancelled && Array.isArray(data.items)) {
            setCart(data.items);
            localStorage.setItem(`${STORAGE_KEY}_cart_${business.id}`, JSON.stringify(data.items));
          }
        }
      } catch (err) {
        console.warn('Could not fetch cart from server, using local cache:', err);
      }
    };
    fetchServerCart();
    return () => {
      isCancelled = true;
    };
  }, [business.id]);

  // Persist cart locally as fallback
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_cart_${business.id}`, JSON.stringify(cart));
  }, [cart, business.id]);

  const dismissCartToast = () => {
    setCartToast(null);
  };

  const isInCart = (itemId: string, billingPeriod?: string): boolean => {
    return cart.some((i) => i.itemId === itemId && (!billingPeriod || i.billingPeriod === billingPeriod));
  };

  const addToCart = async (item: Omit<CartItem, 'id' | 'addedAt'>): Promise<boolean> => {
    setIsAddingToCart(true);
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch('/api/cart/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(item),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.items) {
          setCart(data.items);
          localStorage.setItem(`${STORAGE_KEY}_cart_${business.id}`, JSON.stringify(data.items));
        }
        setCartToast({
          show: true,
          message: data.message || `${item.name} added to cart successfully!`,
          itemName: item.name,
        });
        setTimeout(() => {
          setCartToast((curr) => (curr?.itemName === item.name ? null : curr));
        }, 4000);
        return true;
      } else {
        const errData = await res.json();
        setCartToast({
          show: true,
          message: errData.error || 'Failed to add item to cart',
          itemName: item.name,
        });
        return false;
      }
    } catch (e) {
      // Offline fallback: add to local state
      const newItem: CartItem = {
        ...item,
        id: `cart_local_${Date.now()}`,
        addedAt: new Date().toISOString(),
      };
      setCart((prev) => [...prev.filter((i) => !(i.itemId === item.itemId && i.billingPeriod === item.billingPeriod)), newItem]);
      setCartToast({
        show: true,
        message: `${item.name} added to cart!`,
        itemName: item.name,
      });
      setTimeout(() => setCartToast(null), 4000);
      return true;
    } finally {
      setIsAddingToCart(false);
    }
  };

  const updateCartItemQuantity = async (cartItemId: string, quantity: number): Promise<boolean> => {
    const validQty = Math.max(1, Math.min(100, Math.floor(Number(quantity) || 1)));
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch('/api/cart/update-quantity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ cartItemId, quantity: validQty }),
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.items)) {
          setCart(data.items);
          localStorage.setItem(`${STORAGE_KEY}_cart_${business.id}`, JSON.stringify(data.items));
        }
        return true;
      }
    } catch (err) {
      console.warn('Offline fallback for cart quantity update:', err);
    }
    setCart((prev) =>
      prev.map((item) => {
        if (item.id !== cartItemId) return item;
        const unitPrice = item.unitPrice || Math.round(item.price / Math.max(1, item.quantity || 1));
        const newPrice = unitPrice * validQty;
        const entPerUnit = item.metadata?.entitlementPerUnit || 0;
        return {
          ...item,
          quantity: validQty,
          unitPrice,
          price: newPrice,
          originalPrice: newPrice,
          metadata: {
            ...item.metadata,
            totalEntitlement: entPerUnit > 0 ? entPerUnit * validQty : undefined,
          },
        };
      })
    );
    return true;
  };

  const removeFromCart = async (cartItemId: string): Promise<void> => {
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch(`/api/cart/items/${encodeURIComponent(cartItemId)}`, {
        method: 'DELETE',
        headers: {
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.items) {
          setCart(data.items);
          localStorage.setItem(`${STORAGE_KEY}_cart_${business.id}`, JSON.stringify(data.items));
          return;
        }
      }
    } catch (err) {
      console.warn('Backend remove error, removing locally:', err);
    }
    setCart((prev) => prev.filter((i) => i.id !== cartItemId));
  };

  const clearCart = async (): Promise<void> => {
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      await fetch('/api/cart/clear', {
        method: 'DELETE',
        headers: {
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch (e) {}
    setCart([]);
    localStorage.removeItem(`${STORAGE_KEY}_cart_${business.id}`);
  };

  const refreshSubscriptionSummary = async (): Promise<void> => {
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch(`/api/subscription/summary?businessId=${encodeURIComponent(business.id)}`, {
        headers: {
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          updateBusiness({
            plan: data.plan || data.planId || business.plan,
            billingCycle: data.billingCycle || business.billingCycle || 'monthly',
            subscriptionStatus: data.status || business.subscriptionStatus || 'active',
            subscriptionStartedAt: data.startedAt || business.subscriptionStartedAt,
            subscriptionRenewsAt: data.renewsAt || business.subscriptionRenewsAt,
            subscriptionExpiresAt: data.expiresAt || business.subscriptionExpiresAt,
            isFreeTrial: data.isFreeTrial ?? business.isFreeTrial,
            trialStatus: data.trialStatus ?? business.trialStatus,
            trialStartDate: data.trialStartDate ?? business.trialStartDate,
            trialEndDate: data.trialEndDate ?? business.trialEndDate,
            trialDaysRemaining: data.trialDaysRemaining ?? business.trialDaysRemaining,
            subscriptionAmountPaid: data.amountPaid ?? business.subscriptionAmountPaid,
            activeAddOns: data.activeAddOns || business.activeAddOns || [],
            subscriptionPaymentHistory: data.paymentHistory || business.subscriptionPaymentHistory || [],
            additionalProductUnits:
              data.addonTotals?.additionalProductUnits ??
              data.addOnTotals?.additionalProductUnits ??
              business.additionalProductUnits ??
              0,
            additionalProductsLimit:
              data.addonTotals?.additionalProducts ??
              data.addOnTotals?.additionalProducts ??
              business.additionalProductsLimit ??
              0,
            additionalAiAddonUnits:
              data.addonTotals?.addonAiUnits ??
              data.addOnTotals?.addonAiUnits ??
              business.additionalAiAddonUnits ??
              0,
            additionalAiRequestsLimit:
              data.addonTotals?.addonAiRequests ??
              data.addOnTotals?.addonAiRequestsPerMonth ??
              business.additionalAiRequestsLimit ??
              0,
            additionalPaidStaffCount:
              data.addonTotals?.additionalPaidStaff ??
              data.addOnTotals?.additionalPaidStaff ??
              business.additionalPaidStaffCount ??
              0,
          });
        }
      }
    } catch (err) {
      console.warn('Could not refresh subscription summary from server:', err);
    }
  };

  useEffect(() => {
    refreshSubscriptionSummary();
  }, [business.id]);

  const updateActiveAddOnQuantity = async (
    addonId: string,
    newQuantity: number,
    confirmed: boolean
  ): Promise<{ success: boolean; message: string }> => {
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch('/api/subscription/addons/update-quantity', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          businessId: business.id,
          addonId,
          newQuantity,
          confirmed,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await refreshSubscriptionSummary();
        logActivity('Updated Add-on Quantity', data.message);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.error || 'Failed to update add-on quantity' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error while updating add-on' };
    }
  };

  const cancelActiveAddOn = async (addonId: string): Promise<{ success: boolean; message: string }> => {
    try {
      const token = localStorage.getItem('vyaprix_auth_token') || sessionStorage.getItem('vyaprix_auth_token');
      const res = await fetch('/api/subscription/addons/cancel', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ businessId: business.id, addonId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        await refreshSubscriptionSummary();
        logActivity('Cancelled Add-on', data.message);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.error || 'Failed to cancel add-on' };
    } catch (err: any) {
      return { success: false, message: err.message || 'Network error while cancelling add-on' };
    }
  };

  const cartCount = cart.length;
  const cartTotal = useMemo(() => cart.reduce((sum, item) => sum + item.price, 0), [cart]);

  // Sync to local storage AND continuously auto-save everything ("sab ka sab") to Firebase (biliing-app)
  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_biz`, JSON.stringify(business));
    localStorage.setItem(`${STORAGE_KEY}_all_biz`, JSON.stringify(allBusinesses));
    localStorage.setItem(`${STORAGE_KEY}_prods`, JSON.stringify(products));
    localStorage.setItem(`${STORAGE_KEY}_custs`, JSON.stringify(customers));
    localStorage.setItem(`${STORAGE_KEY}_supps`, JSON.stringify(suppliers));
    localStorage.setItem(`${STORAGE_KEY}_invs`, JSON.stringify(invoices));
    localStorage.setItem(`${STORAGE_KEY}_qtns`, JSON.stringify(quotations));
    localStorage.setItem(`${STORAGE_KEY}_purch`, JSON.stringify(purchases));
    localStorage.setItem(`${STORAGE_KEY}_khata`, JSON.stringify(khata));
    localStorage.setItem(`${STORAGE_KEY}_exp`, JSON.stringify(expenses));
    localStorage.setItem(`${STORAGE_KEY}_staff`, JSON.stringify(staff));
    localStorage.setItem(`${STORAGE_KEY}_notif`, JSON.stringify(notifications));
    localStorage.setItem(`${STORAGE_KEY}_logs`, JSON.stringify(activityLogs));
    localStorage.setItem(`${STORAGE_KEY}_movements`, JSON.stringify(stockMovements));
    localStorage.setItem(`${STORAGE_KEY}_barcode_history`, JSON.stringify(barcodeHistory));
    localStorage.setItem(`${STORAGE_KEY}_sales_returns`, JSON.stringify(salesReturns));
    localStorage.setItem(`${STORAGE_KEY}_purchase_returns`, JSON.stringify(purchaseReturns));
    localStorage.setItem(`${STORAGE_KEY}_dark`, JSON.stringify(darkMode));

    if (isApplyingRemoteSnapshotRef.current) {
      return;
    }

    const timer = setTimeout(() => {
      FirebaseSyncService.syncFullStoreSnapshot(business.id, {
        business,
        allBusinesses,
        products,
        customers,
        suppliers,
        invoices,
        quotations,
        purchases,
        khata,
        expenses,
        staff,
        salesReturns,
        purchaseReturns,
        stockMovements,
        barcodeHistory,
        activityLogs,
        branches,
        stockTransfers,
        notifications,
      })
        .then((res) => {
          if (res.success) {
            lastWrittenCloudTsRef.current = res.timestamp;
            setSyncStatus((prev) => ({
              ...prev,
              lastSyncedAt: res.timestamp,
              lastError: null,
            }));
          }
        })
        .catch(() => {});
    }, 800);

    return () => clearTimeout(timer);
  }, [
    business,
    allBusinesses,
    products,
    customers,
    suppliers,
    invoices,
    quotations,
    purchases,
    khata,
    expenses,
    staff,
    notifications,
    activityLogs,
    stockMovements,
    barcodeHistory,
    salesReturns,
    purchaseReturns,
    branches,
    stockTransfers,
    darkMode,
  ]);

  // 30-Day Account Deletion Grace Period & No-Login Permanent Purge Evaluator
  useEffect(() => {
    const delState = business.accountDeletionState;
    if (!delState || delState.status !== 'scheduled_for_deletion') return;
    const deadlineMs = new Date(delState.scheduledPermanentDeletionAt).getTime();
    if (Number.isNaN(deadlineMs)) return;

    if (Date.now() >= deadlineMs) {
      // 30 days elapsed without login -> Permanently delete account data & sign out
      localStorage.clear();
      setIsAuthenticated(false);
    }
  }, [business.accountDeletionState]);

  // Helper to log activities (also restores scheduled-for-deletion accounts if operational activity occurs within 30 days)
  const logActivity = (action: string, details: string) => {
    const nowIso = new Date().toISOString();
    const newLog: ActivityLog = {
      id: 'act_' + Date.now(),
      businessId: business.id,
      staffName: currentStaff.name,
      role: currentStaff.role.toUpperCase(),
      action,
      details,
      timestamp: nowIso,
      device: 'ShopMate Web App (Browser)',
    };
    setActivityLogs((prev) => [newLog, ...prev.slice(0, 99)]);

    // If account was scheduled for deletion and new operational activity occurs within 30 days, auto-restore it
    if (
      action !== 'Updated Business Profile' &&
      business.accountDeletionState?.status === 'scheduled_for_deletion'
    ) {
      const deadlineMs = new Date(
        business.accountDeletionState.scheduledPermanentDeletionAt
      ).getTime();
      if (Date.now() < deadlineMs) {
        setBusiness((prev) => {
          if (prev.accountDeletionState?.status !== 'scheduled_for_deletion') return prev;
          const restored: Business = {
            ...prev,
            accountDeletionState: {
              ...prev.accountDeletionState,
              status: 'active',
              lastActivityAt: nowIso,
              cancelledAt: nowIso,
            },
          };
          setAllBusinesses((ab) => ab.map((b) => (b.id === restored.id ? restored : b)));
          return restored;
        });
      }
    }
  };

  // Helper to add real-time notification respecting user preferences
  const notify = (title: string, message: string, type: Notification['type'], link?: string) => {
    const prefKey = type as keyof NotificationPreferences;
    if (prefKey in notificationPreferences && notificationPreferences[prefKey] === false) {
      return;
    }

    const newNotif: Notification = {
      id: 'notif_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      businessId: business.id,
      title,
      message,
      type,
      read: false,
      link,
      createdAt: new Date().toISOString(),
    };

    setNotifications((prev) => {
      // Prevent duplicate spam within 10 seconds
      const isDuplicate = prev.some(
        (n) =>
          n.title === title &&
          n.message === message &&
          Date.now() - new Date(n.createdAt).getTime() < 10000
      );
      if (isDuplicate) return prev;
      return [newNotif, ...prev.slice(0, 149)];
    });

    if (notificationPreferences.enableToastPopups) {
      setActiveNotificationToast(newNotif);
    }
  };

  // Automatic real-time toast auto-dismiss timer
  useEffect(() => {
    if (!activeNotificationToast) return;
    const timer = setTimeout(() => {
      setActiveNotificationToast((curr) => (curr?.id === activeNotificationToast.id ? null : curr));
    }, 4500);
    return () => clearTimeout(timer);
  }, [activeNotificationToast]);

  // Real-time scanner for upcoming customer payment due dates (within 3 days or overdue)
  useEffect(() => {
    if (!notificationPreferences.payment_due) return;
    const now = Date.now();
    const threeDaysMs = 3 * 86400000;
    invoices.forEach((inv) => {
      if (inv.paymentStatus === 'cancelled' || inv.paymentStatus === 'paid' || inv.balanceDue <= 0) return;
      if (!inv.dueDate) return;
      const dueTime = new Date(inv.dueDate).getTime();
      const diff = dueTime - now;
      if (diff <= threeDaysMs) {
        const isOverdue = diff < 0;
        const alertTitle = isOverdue
          ? `Payment Overdue: #${inv.invoiceNo}`
          : `Upcoming Payment Due: #${inv.invoiceNo}`;
        setNotifications((prev) => {
          if (prev.some((n) => n.title.includes(inv.invoiceNo) && n.type === 'payment_due')) {
            return prev;
          }
          const dueNotif: Notification = {
            id: `notif_due_${inv.id}`,
            businessId: business.id,
            title: alertTitle,
            message: `${inv.customerName} owes ₹${inv.balanceDue.toLocaleString('en-IN')} (Due: ${new Date(inv.dueDate).toLocaleDateString('en-IN')})`,
            type: 'payment_due',
            read: false,
            link: 'khata',
            createdAt: new Date().toISOString(),
          };
          return [dueNotif, ...prev];
        });
      }
    });
  }, [invoices, notificationPreferences.payment_due, business.id]);

  // --- ACTIONS ---

  // 1. Create Invoice
  const createInvoice = (invData: Omit<Invoice, 'id' | 'createdAt' | 'businessId'>): Invoice => {
    const newId = `inv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const activeRegType =
      business.gstRegistrationType ||
      (business.gstin && business.gstin.trim().length === 15 ? 'regular' : 'unregistered');
    const sellerStateCode = business.stateCode || '27';
    const buyerStateCode = invData.customerStateCode || sellerStateCode;

    const eligibility = evaluateGstTransactionEligibility({
      transactionDirection: 'outward_sale',
      sellerRegistrationType: activeRegType,
      sellerStateCode,
      sellerGstin: business.gstin,
      buyerStateCode,
      buyerGstin: invData.customerGstin,
      items: (invData.items || []).map((i) => ({
        productId: i.productId,
        productName: i.productName,
        hsn: i.hsn,
        gstRate: i.gstRate,
        supplyNature: i.supplyNature,
        taxCategory: i.taxCategory,
        taxableValue: i.taxableAmount,
      })),
    });

    const resolvedInvoiceType =
      invData.invoiceType &&
      ['quotation', 'proforma', 'estimate', 'receipt'].includes(invData.invoiceType)
        ? invData.invoiceType
        : eligibility.recommendedInvoiceType;

    const prefix = business.invoiceSettings?.invoicePrefix || 'VY-2026-';
    const deviceCode = getDeviceShortCode();
    const isCurrentlyOffline = !syncStatus.isOnline;
    let nextSeqNum = Math.max(100, Number(business.invoiceSettings?.startingNumber) || 100);
    const existingInvNos = new Set(invoices.map((i) => i.invoiceNo));
    let resolvedInvoiceNo = (invData.invoiceNo || '').trim();

    if (isCurrentlyOffline && (!resolvedInvoiceNo || !resolvedInvoiceNo.includes(deviceCode))) {
      // Collision-free device-scoped offline invoice sequence preserving configured business prefix
      // Issued offline invoice numbers are NEVER silently renumbered after cloud sync
      const seqStorageKey = `vyaparrise_offline_inv_seq_${business.id}_${deviceCode}`;
      let deviceSeq = Number(localStorage.getItem(seqStorageKey) || '0') || 0;
      do {
        deviceSeq += 1;
        resolvedInvoiceNo = `${prefix}${deviceCode}-${String(deviceSeq).padStart(4, '0')}`;
      } while (existingInvNos.has(resolvedInvoiceNo));
      try {
        localStorage.setItem(seqStorageKey, String(deviceSeq));
      } catch {}
    } else if (!resolvedInvoiceNo || existingInvNos.has(resolvedInvoiceNo)) {
      do {
        nextSeqNum += 1;
        resolvedInvoiceNo = `${prefix}${String(nextSeqNum).padStart(6, '0')}`;
      } while (existingInvNos.has(resolvedInvoiceNo));
    } else {
      const trailingDigits = resolvedInvoiceNo.match(/(\d+)$/);
      if (trailingDigits) {
        const parsedSeq = Number(trailingDigits[1]);
        if (Number.isFinite(parsedSeq) && parsedSeq > nextSeqNum) {
          nextSeqNum = parsedSeq;
        }
      } else {
        nextSeqNum += 1;
      }
    }

    const rawInvoice: Invoice = {
      ...invData,
      invoiceNo: resolvedInvoiceNo,
      id: newId,
      businessId: business.id,
      branchId: invData.branchId || activeBranch.branchId,
      branchCode: invData.branchCode || activeBranch.branchCode,
      branchName: invData.branchName || activeBranch.branchName,
      invoiceType: resolvedInvoiceType,
      placeOfSupplyStateCode: buyerStateCode,
      placeOfSupplyStateName: getStateNameFromCode(buyerStateCode),
      supplyType: eligibility.supplyType,
      sellerGstProfileSnapshot: invData.sellerGstProfileSnapshot || {
        gstRegistrationType: activeRegType,
        gstin: activeRegType !== 'unregistered' ? business.gstin : undefined,
        legalBusinessName: business.legalBusinessName || business.name,
        tradeName: business.tradeName || business.name,
        pan: business.pan,
        stateCode: sellerStateCode,
        stateName: getStateNameFromCode(sellerStateCode),
        compositionRate: business.compositionRate,
        effectiveDate: business.registrationEffectiveDate,
        ruleEngineVersion: GST_RULE_ENGINE_VERSION,
      },
      validationResult: invData.validationResult || {
        allowed: eligibility.allowed,
        ruleCode: eligibility.ruleCode,
        ruleReference: eligibility.ruleReference,
        taxTreatment: eligibility.taxTreatment,
        evaluatedAt: eligibility.evaluatedAt,
      },
      templateId: invData.templateId || business.invoiceSettings.template || 'template_1',
      createdAt: new Date().toISOString(),
      createdByName: currentStaff.name,
      createdByStaffId: currentStaff.id,
      cloudSyncStatus: isCurrentlyOffline ? 'local_only' : 'pending',
      createdOffline: isCurrentlyOffline,
      deviceShortCode: deviceCode,
      version: 1,
    };

    // Strip any accidental undefined fields so local and cloud storage are always valid
    const newInvoice: Invoice = Object.fromEntries(
      Object.entries(rawInvoice).filter(([_, v]) => v !== undefined)
    ) as Invoice;

    // 1. Add to invoices & advance sequential invoice counter
    setInvoices((prev) => [newInvoice, ...prev]);
    setBusiness((prev) => {
      const updatedBiz: Business = {
        ...prev,
        invoiceSettings: {
          ...prev.invoiceSettings,
          startingNumber: Math.max(prev.invoiceSettings?.startingNumber || 100, nextSeqNum),
        },
      };
      setAllBusinesses((ab) => ab.map((b) => (b.id === updatedBiz.id ? updatedBiz : b)));
      return updatedBiz;
    });

    // Multi-Platform Durable Offline Queue + immediate Firebase cloud sync (biliing-app)
    offlineSyncManager.enqueueInvoice(business.id, newInvoice).catch((err) => {
      console.warn('Offline sync enqueue notice:', err);
    });
    FirebaseSyncService.syncInvoice(business.id, newInvoice).catch(() => {});

    // 2. Automatically decrease product stock & record movements on Sales Invoice creation (Rule 65)
    const isFinalSalesDocument = !['quotation', 'proforma', 'estimate'].includes(
      newInvoice.invoiceType
    );

    if (isFinalSalesDocument) {
      // Aggregate quantities across all lines matching the same productId
      const soldByProductId = new Map<string, number>();
      newInvoice.items.forEach((line) => {
        if (!line.productId) return;
        const qty = Math.max(0, Number(line.quantity) || 0);
        if (qty > 0) {
          soldByProductId.set(line.productId, (soldByProductId.get(line.productId) || 0) + qty);
        }
      });

      const nowIso = new Date().toISOString();
      const generatedMovements: StockMovement[] = [];
      const lowStockNotifications: Array<{ name: string; stock: number; min: number; unit: string }> = [];

      setProducts((prev) =>
        prev.map((prod) => {
          const soldQty = soldByProductId.get(prod.id);
          if (!soldQty || prod.supplyNature === 'services') return prod;

          const stockBefore = Number(prod.stock) || 0;
          const newStock = Math.max(0, stockBefore - soldQty);
          const newStatus =
            newStock === 0
              ? 'out_of_stock'
              : newStock <= prod.minStockLevel
              ? 'low_stock'
              : 'in_stock';

          generatedMovements.push({
            id: `sm_${Date.now()}_${prod.id}_${Math.random().toString(36).slice(2, 6)}`,
            businessId: business.id,
            productId: prod.id,
            productName: prod.name,
            type: 'sold',
            quantityChange: -soldQty,
            stockBefore,
            stockAfter: newStock,
            reason: `Sold via Sales Invoice #${newInvoice.invoiceNo}`,
            referenceId: newInvoice.invoiceNo,
            createdBy: currentStaff.name,
            createdAt: nowIso,
          });

          if (newStock <= prod.minStockLevel) {
            lowStockNotifications.push({
              name: prod.name,
              stock: newStock,
              min: prod.minStockLevel,
              unit: prod.unit,
            });
          }

          const updatedProd: Product = {
            ...prod,
            stock: newStock,
            status: newStatus,
            updatedAt: nowIso,
          };

          offlineSyncManager.enqueueProduct(business.id, updatedProd).catch(() => {});
          FirebaseSyncService.syncProduct(business.id, updatedProd).catch(() => {});

          return updatedProd;
        })
      );

      if (generatedMovements.length > 0) {
        setStockMovements((sm) => [...generatedMovements, ...sm]);
      }

      lowStockNotifications.forEach((item) => {
        notify(
          item.stock === 0 ? `Out of Stock: ${item.name}` : `Low Stock: ${item.name}`,
          `Only ${item.stock} ${item.unit} left after Invoice #${newInvoice.invoiceNo}. Min required: ${item.min} ${item.unit}`,
          'low_stock',
          'inventory'
        );
      });
    }

    // 3. Update customer stats & Khata if pending/partial
    if (newInvoice.customerId) {
      setCustomers((prev) =>
        prev.map((cust) => {
          if (cust.id === newInvoice.customerId) {
            const addedDue = newInvoice.balanceDue;
            return {
              ...cust,
              totalPurchases: cust.totalPurchases + newInvoice.grandTotal,
              totalOrdersCount: cust.totalOrdersCount + 1,
              outstandingBalance: cust.outstandingBalance + addedDue,
              lastPurchaseDate: newInvoice.createdAt,
            };
          }
          return cust;
        })
      );

      // If credit / partial, record in Khata
      if (newInvoice.balanceDue > 0) {
        const cust = customers.find((c) => c.id === newInvoice.customerId);
        const curBal = (cust?.outstandingBalance || 0) + newInvoice.balanceDue;
        const khataEntry: KhataEntry = {
          id: `kht_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          businessId: business.id,
          partyType: 'customer',
          partyId: newInvoice.customerId,
          partyName: newInvoice.customerName,
          partyPhone: newInvoice.customerPhone || '',
          date: newInvoice.invoiceDate,
          type: 'credit',
          amount: newInvoice.balanceDue,
          balanceAfter: curBal,
          referenceType: 'invoice',
          referenceId: newInvoice.invoiceNo,
          notes: `Pending balance on invoice ${newInvoice.invoiceNo}`,
          createdAt: new Date().toISOString(),
        };
        setKhata((prev) => [khataEntry, ...prev]);
      }
    }

    // 4. Log activity & notification
    logActivity(
      `Created Invoice ${newInvoice.invoiceNo}`,
      `Customer: ${newInvoice.customerName} | Total: ₹${newInvoice.grandTotal} (${newInvoice.paymentStatus})`
    );

    notify(
      `Invoice Created: #${newInvoice.invoiceNo}`,
      `${newInvoice.customerName} - ₹${newInvoice.grandTotal.toLocaleString('en-IN')} (${newInvoice.paymentMethod.toUpperCase()})`,
      'invoice_created',
      'invoices'
    );

    if (newInvoice.amountPaid > 0) {
      notify(
        `Payment Received: ₹${newInvoice.amountPaid.toLocaleString('en-IN')}`,
        `Received via ${newInvoice.paymentMethod.toUpperCase()} from ${newInvoice.customerName} for #${newInvoice.invoiceNo}`,
        'payment_received',
        'invoices'
      );
    }

    setFocusedInvoice(newInvoice);
    return newInvoice;
  };

  // 2. Cancel Invoice (Reversible & Audit-safe)
  const cancelInvoice = (id: string, reason: string) => {
    const inv = invoices.find((i) => i.id === id);
    if (!inv || inv.paymentStatus === 'cancelled') return;

    // Update status
    setInvoices((prev) =>
      prev.map((i) => (i.id === id ? { ...i, paymentStatus: 'cancelled', notes: `${i.notes || ''} [CANCELLED: ${reason}]` } : i))
    );

    // Restore stock
    setProducts((prev) =>
      prev.map((prod) => {
        const item = inv.items.find((i) => i.productId === prod.id);
        if (item) {
          const restoredStock = prod.stock + item.quantity;
          const restoredStatus =
            restoredStock === 0
              ? 'out_of_stock'
              : restoredStock <= prod.minStockLevel
              ? 'low_stock'
              : 'in_stock';

          setStockMovements((sm) => [
            {
              id: 'sm_' + Date.now() + '_' + prod.id,
              businessId: business.id,
              productId: prod.id,
              productName: prod.name,
              type: 'returned_in',
              quantityChange: item.quantity,
              stockBefore: prod.stock,
              stockAfter: restoredStock,
              reason: `Invoice #${inv.invoiceNo} Cancelled: ${reason}`,
              referenceId: inv.invoiceNo,
              createdBy: currentStaff.name,
              createdAt: new Date().toISOString(),
            },
            ...sm,
          ]);

          return {
            ...prod,
            stock: restoredStock,
            status: restoredStatus,
            updatedAt: new Date().toISOString(),
          };
        }
        return prod;
      })
    );

    // Revert customer dues if invoice had balanceDue
    if (inv.customerId && inv.balanceDue > 0) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === inv.customerId
            ? { ...c, outstandingBalance: Math.max(0, c.outstandingBalance - inv.balanceDue) }
            : c
        )
      );

      setKhata((prev) => [
        {
          id: 'kht_' + Date.now(),
          businessId: business.id,
          partyType: 'customer',
          partyId: inv.customerId,
          partyName: inv.customerName,
          partyPhone: inv.customerPhone || '',
          date: new Date().toISOString(),
          type: 'payment_in',
          amount: inv.balanceDue,
          balanceAfter: 0,
          referenceType: 'return',
          referenceId: inv.invoiceNo,
          notes: `Reversal: Invoice #${inv.invoiceNo} cancelled (${reason})`,
          createdAt: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    logActivity(`Cancelled Invoice ${inv.invoiceNo}`, `Reason: ${reason}`);
  };

  // 2B. Quotations & Estimates Management
  const createQuotation = (qtnData: Omit<Quotation, 'id' | 'createdAt' | 'businessId'>): Quotation => {
    const newId = 'qtn_' + Date.now();
    const rawQuotation: Quotation = {
      ...qtnData,
      id: newId,
      businessId: business.id,
      createdAt: new Date().toISOString(),
      createdByName: currentStaff.name,
      createdByStaffId: currentStaff.id,
    };
    const newQuotation: Quotation = Object.fromEntries(
      Object.entries(rawQuotation).filter(([_, v]) => v !== undefined)
    ) as Quotation;

    setQuotations((prev) => [newQuotation, ...prev]);

    logActivity(
      `Created ${newQuotation.documentType.toUpperCase()} ${newQuotation.quotationNo}`,
      `Customer: ${newQuotation.customerName} | Estimated Total: ₹${newQuotation.grandTotal}`
    );

    notify(
      `Quotation Created: #${newQuotation.quotationNo}`,
      `${newQuotation.customerName} - ₹${newQuotation.grandTotal} (Valid for ${newQuotation.validityDays} days)`,
      'system',
      'quotations'
    );

    return newQuotation;
  };

  const updateQuotation = (id: string, updates: Partial<Quotation>) => {
    setQuotations((prev) =>
      prev.map((q) =>
        q.id === id
          ? {
              ...q,
              ...updates,
              updatedAt: new Date().toISOString(),
            }
          : q
      )
    );
    logActivity(`Updated Quotation`, `Quotation ID: ${id}`);
  };

  const updateQuotationStatus = (id: string, status: QuotationStatus) => {
    const target = quotations.find((q) => q.id === id);
    if (!target) return;
    setQuotations((prev) =>
      prev.map((q) => (q.id === id ? { ...q, status, updatedAt: new Date().toISOString() } : q))
    );
    logActivity(
      `Quotation ${target.quotationNo} Status Changed`,
      `Status updated to ${status.toUpperCase()} for ${target.customerName}`
    );
  };

  const deleteQuotation = (id: string) => {
    const target = quotations.find((q) => q.id === id);
    setQuotations((prev) => prev.filter((q) => q.id !== id));
    if (target) {
      logActivity(`Deleted Quotation ${target.quotationNo}`, `Customer: ${target.customerName}`);
    }
  };

  const duplicateQuotation = (id: string): Quotation | null => {
    const target = quotations.find((q) => q.id === id);
    if (!target) return null;
    const prefix =
      target.documentType === 'estimate'
        ? 'EST-2026-'
        : target.documentType === 'proforma'
        ? 'PI-2026-'
        : 'QTN-2026-';
    const nextNum = 101 + quotations.length + 1;
    const nowIso = new Date().toISOString();
    const validIso = new Date(Date.now() + (target.validityDays || 15) * 86400000).toISOString();

    return createQuotation({
      ...target,
      quotationNo: `${prefix}${nextNum}-REV`,
      quotationDate: nowIso,
      validUntil: validIso,
      status: 'draft',
      convertedInvoiceId: undefined,
      convertedInvoiceNo: undefined,
      convertedAt: undefined,
      notes: `${target.notes ? target.notes + ' ' : ''}(Revised from ${target.quotationNo})`,
    });
  };

  const convertQuotationToInvoice = (
    quotationId: string,
    paymentMethod: PaymentMethod = 'upi',
    amountPaid?: number
  ): Invoice | null => {
    const qtn = quotations.find((q) => q.id === quotationId);
    if (!qtn) return null;

    const nextInvNum = (business.invoiceSettings?.startingNumber || 124) + invoices.length + 1;
    const invNo = `${business.invoiceSettings?.invoicePrefix || 'VY-2026-'}${nextInvNum}`;
    const paidAmt =
      amountPaid !== undefined
        ? Math.min(Math.max(0, amountPaid), qtn.grandTotal)
        : paymentMethod === 'credit'
        ? 0
        : qtn.grandTotal;
    const balDue = Math.max(0, Number((qtn.grandTotal - paidAmt).toFixed(2)));
    const payStatus =
      balDue === 0 ? 'paid' : paidAmt > 0 ? 'partially_paid' : 'pending';

    const createdInvoice = createInvoice({
      invoiceNo: invNo,
      invoiceType: 'tax_invoice',
      invoiceDate: new Date().toISOString(),
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString(),
      customerId: qtn.customerId,
      customerName: qtn.customerName,
      customerPhone: qtn.customerPhone,
      customerGstin: qtn.customerGstin,
      customerAddress: qtn.customerAddress,
      customerStateCode: qtn.customerStateCode,
      items: qtn.items,
      subtotal: qtn.subtotal,
      itemDiscountTotal: qtn.itemDiscountTotal,
      billDiscountMode: qtn.billDiscountMode,
      billDiscountValue: qtn.billDiscountValue,
      billDiscountAmount: qtn.billDiscountAmount,
      otherCharges: qtn.otherCharges,
      discount: qtn.discount,
      taxableAmount: qtn.taxableAmount,
      isInterState: qtn.isInterState,
      cgstAmount: qtn.cgstAmount,
      sgstAmount: qtn.sgstAmount,
      igstAmount: qtn.igstAmount,
      roundOff: qtn.roundOff,
      grandTotal: qtn.grandTotal,
      paymentStatus: payStatus,
      paymentMethod,
      amountPaid: paidAmt,
      balanceDue: balDue,
      notes: `Converted from ${qtn.documentType.toUpperCase()} #${qtn.quotationNo}${qtn.notes ? ' • ' + qtn.notes : ''}`,
    });

    setQuotations((prev) =>
      prev.map((q) =>
        q.id === quotationId
          ? {
              ...q,
              status: 'converted',
              convertedInvoiceId: createdInvoice.id,
              convertedInvoiceNo: createdInvoice.invoiceNo,
              convertedAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            }
          : q
      )
    );

    logActivity(
      `Converted Quotation ${qtn.quotationNo} → Invoice ${createdInvoice.invoiceNo}`,
      `Customer: ${qtn.customerName} | Final Invoice: ₹${createdInvoice.grandTotal}`
    );

    return createdInvoice;
  };

  // 3. Products CRUD & Barcode Operations
  const recordBarcodeHistory = (
    entryData: Omit<BarcodeHistoryEntry, 'id' | 'businessId' | 'createdAt' | 'createdBy'>
  ) => {
    const newEntry: BarcodeHistoryEntry = {
      ...entryData,
      id: 'bh_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      businessId: business.id,
      createdBy: currentStaff.name,
      createdAt: new Date().toISOString(),
    };
    setBarcodeHistory((prev) => [newEntry, ...prev]);
    offlineSyncManager.enqueueBarcodeHistory(business.id, newEntry).catch(() => {});
  };

  const addProduct = (
    pData: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'>
  ): Product => {
    const cleanBarcode = (pData.barcode || '').trim();
    const detectedFmt = cleanBarcode ? pData.barcodeFormat || detectBarcodeFormat(cleanBarcode) : undefined;
    const nowIso = new Date().toISOString();

    const newProd: Product = {
      ...pData,
      barcode: cleanBarcode,
      ...(detectedFmt ? { barcodeFormat: detectedFmt } : {}),
      barcodeStatus: cleanBarcode ? pData.barcodeStatus || 'active' : undefined,
      barcodeCreatedAt: cleanBarcode ? nowIso : undefined,
      id: 'prod_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
      businessId: business.id,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setProducts((prev) => {
      const nextCount = prev.length + 1;
      const baseProdLimit =
        business.plan === 'starter' || business.plan === 'free'
          ? 1200
          : business.plan === 'pro'
          ? 2500
          : 10000;
      const totalProdLimit = baseProdLimit + (business.additionalProductsLimit || 0);
      const pct = Math.round((nextCount / totalProdLimit) * 100);
      if (pct >= 100) {
        notify(
          'Product Limit Reached (100%)',
          `You have used ${nextCount}/${totalProdLimit} products. Purchase the Additional Products Add-on (+2,000 products for ₹50/mo) or upgrade your plan.`,
          'system',
          'subscription'
        );
      } else if (pct === 90 || pct === 80) {
        notify(
          `Product Usage Alert (${pct}%)`,
          `You have used ${nextCount}/${totalProdLimit} products (${pct}%). Need more capacity? Add +2,000 products for ₹50/mo.`,
          'system',
          'subscription'
        );
      }
      return [newProd, ...prev];
    });

    offlineSyncManager.enqueueProduct(business.id, newProd).catch(() => {});

    if (cleanBarcode && detectedFmt) {
      recordBarcodeHistory({
        productId: newProd.id,
        productName: newProd.name,
        sku: newProd.sku,
        barcodeValue: cleanBarcode,
        barcodeFormat: detectedFmt,
        action: pData.isInternalBarcode ? 'generated' : 'scanned_new',
        notes: 'Registered during product creation',
      });
    }

    // Initial stock movement in the active branch
    const targetBranch =
      branches.find((b) => b.branchId === activeBranchId) ||
      branches[0] ||
      DEFAULT_COMPANY_BRANCHES[0];

    setBranchStockMap((prev) => {
      const next = { ...prev };
      branches.forEach((br) => {
        if (!next[br.branchId]) next[br.branchId] = {};
        if (next[br.branchId][newProd.id] === undefined) {
          next[br.branchId] = {
            ...next[br.branchId],
            [newProd.id]: br.branchId === targetBranch.branchId ? Number(newProd.stock) || 0 : 0,
          };
        }
      });
      return next;
    });

    if (newProd.stock > 0) {
      const openingMovement: StockMovement = {
        id: 'sm_' + Date.now(),
        businessId: business.id,
        companyId: targetBranch.companyId,
        branchId: targetBranch.branchId,
        branchCode: targetBranch.branchCode,
        branchName: targetBranch.branchName,
        productId: newProd.id,
        productName: newProd.name,
        type: 'opening',
        quantityChange: newProd.stock,
        stockBefore: 0,
        stockAfter: newProd.stock,
        reason: `Initial Opening Stock (${targetBranch.branchCode} – ${targetBranch.branchName})`,
        createdBy: currentStaff.name,
        createdAt: nowIso,
      };
      setStockMovements((sm) => [openingMovement, ...sm]);
      offlineSyncManager.enqueueStockAdjustment(business.id, openingMovement).catch(() => {});
    }

    offlineSyncManager.enqueueProduct(business.id, newProd).catch(() => {});
    logActivity(
      `Added Product`,
      `${newProd.name} (SKU: ${newProd.sku}, Price: ₹${newProd.sellingPrice}, Opening Stock in ${targetBranch.branchCode}: ${newProd.stock})`
    );
    return newProd;
  };

  const updateProduct = (id: string, pData: Partial<Product>) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          const updated: Product = { ...p, ...pData, updatedAt: new Date().toISOString() };
          if (pData.barcode !== undefined) {
            const cleanCode = pData.barcode.trim();
            updated.barcode = cleanCode;
            if (cleanCode) {
              updated.barcodeFormat = pData.barcodeFormat || detectBarcodeFormat(cleanCode);
              updated.barcodeStatus = pData.barcodeStatus || 'active';
              updated.barcodeCreatedAt = p.barcodeCreatedAt || new Date().toISOString();
            }
          }
          // Re-evaluate stock status
          if (pData.stock !== undefined || pData.minStockLevel !== undefined) {
            const stock = pData.stock !== undefined ? pData.stock : p.stock;
            const min = pData.minStockLevel !== undefined ? pData.minStockLevel : p.minStockLevel;
            updated.status = stock === 0 ? 'out_of_stock' : stock <= min ? 'low_stock' : 'in_stock';
          }
          offlineSyncManager.enqueueProduct(business.id, updated).catch(() => {});
          return updated;
        }
        return p;
      })
    );
    logActivity(`Updated Product`, `Product ID: ${id}`);
  };

  const deleteProduct = (id: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== id));
    logActivity(`Deleted Product`, `Product ID: ${id}`);
  };

  const assignProductBarcode = (
    productId: string,
    barcodeValue: string,
    format: BarcodeFormat,
    isInternal = false,
    allowOverwrite = false,
    notes?: string
  ): { success: boolean; error?: string; product?: Product } => {
    const targetProduct = products.find((p) => p.id === productId);
    if (!targetProduct) {
      return { success: false, error: 'Product not found in inventory.' };
    }

    // Protect manufacturer barcode unless safe regeneration is explicitly confirmed
    const hasExistingManufacturerBarcode =
      targetProduct.barcode &&
      targetProduct.barcode.trim().length > 0 &&
      targetProduct.barcodeStatus !== 'inactive' &&
      !targetProduct.isInternalBarcode;

    if (hasExistingManufacturerBarcode && !allowOverwrite) {
      return {
        success: false,
        error: `Product "${targetProduct.name}" already has an active manufacturer barcode (${targetProduct.barcode}). Manufacturer barcodes are protected from accidental overwrite.`,
      };
    }

    const validation = validateBarcodeValue(barcodeValue, format, products, productId);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    const nowIso = new Date().toISOString();
    const hadPrevious = !!(targetProduct.barcode && targetProduct.barcode.trim());
    const updatedProduct: Product = {
      ...targetProduct,
      barcode: validation.normalizedValue,
      barcodeFormat: format,
      barcodeStatus: 'active',
      barcodeCreatedAt: nowIso,
      isInternalBarcode: isInternal,
      updatedAt: nowIso,
    };

    setProducts((prev) => prev.map((p) => (p.id === productId ? updatedProduct : p)));
    offlineSyncManager.enqueueProduct(business.id, updatedProduct).catch(() => {});

    recordBarcodeHistory({
      productId: updatedProduct.id,
      productName: updatedProduct.name,
      sku: updatedProduct.sku,
      barcodeValue: validation.normalizedValue,
      barcodeFormat: format,
      action: hadPrevious ? 'regenerated' : isInternal ? 'generated' : 'assigned',
      notes: notes || (isInternal ? 'Internal store barcode generated' : 'Manual barcode assigned'),
    });

    logActivity(
      `Assigned Barcode (${format})`,
      `${updatedProduct.name} → ${validation.normalizedValue}`
    );

    return { success: true, product: updatedProduct };
  };

  const bulkGenerateBarcodes = (
    productIds: string[],
    format: BarcodeFormat = 'CODE128'
  ): { generatedCount: number; skippedCount: number } => {
    let generatedCount = 0;
    let skippedCount = 0;
    const nowIso = new Date().toISOString();
    const newHistoryItems: BarcodeHistoryEntry[] = [];

    setProducts((prev) => {
      const workingList = [...prev];
      for (let i = 0; i < workingList.length; i++) {
        const prod = workingList[i];
        if (!productIds.includes(prod.id)) continue;

        // Never overwrite an active existing barcode during bulk generation
        if (prod.barcode && prod.barcode.trim().length > 0 && prod.barcodeStatus !== 'inactive') {
          skippedCount++;
          continue;
        }

        const generated = generateInternalBarcode(prod.id, workingList, format);
        const updated: Product = {
          ...prod,
          barcode: generated.barcodeValue,
          barcodeFormat: generated.format,
          barcodeStatus: 'active',
          barcodeCreatedAt: nowIso,
          isInternalBarcode: true,
          updatedAt: nowIso,
        };
        workingList[i] = updated;
        generatedCount++;

        offlineSyncManager.enqueueProduct(business.id, updated).catch(() => {});

        const histEntry: BarcodeHistoryEntry = {
          id: `bh_${Date.now()}_${i}_${Math.random().toString(36).substring(2, 5)}`,
          businessId: business.id,
          productId: updated.id,
          productName: updated.name,
          sku: updated.sku,
          barcodeValue: generated.barcodeValue,
          barcodeFormat: generated.format,
          action: 'generated',
          createdBy: currentStaff.name,
          createdAt: nowIso,
          notes: `Bulk generated (${generated.format})`,
        };
        newHistoryItems.push(histEntry);
        offlineSyncManager.enqueueBarcodeHistory(business.id, histEntry).catch(() => {});
      }
      return workingList;
    });

    if (newHistoryItems.length > 0) {
      setBarcodeHistory((prev) => [...newHistoryItems, ...prev]);
      logActivity(
        `Bulk Generated Barcodes`,
        `Generated ${generatedCount} barcodes (${format}), skipped ${skippedCount} existing.`
      );
    }

    return { generatedCount, skippedCount };
  };

  const deactivateProductBarcode = (productId: string, reason = 'Deactivated by admin') => {
    const target = products.find((p) => p.id === productId);
    if (!target || !target.barcode) return;

    const nowIso = new Date().toISOString();
    const updated: Product = {
      ...target,
      barcodeStatus: 'inactive',
      updatedAt: nowIso,
    };

    setProducts((prev) => prev.map((p) => (p.id === productId ? updated : p)));
    offlineSyncManager.enqueueProduct(business.id, updated).catch(() => {});

    recordBarcodeHistory({
      productId: target.id,
      productName: target.name,
      sku: target.sku,
      barcodeValue: target.barcode,
      barcodeFormat: target.barcodeFormat || detectBarcodeFormat(target.barcode),
      action: 'deactivated',
      notes: reason,
    });

    logActivity(`Deactivated Barcode`, `${target.name} (${target.barcode}) — ${reason}`);
  };

  // =========================================================================
  // BRANCH AUTHORIZATION, CODE NORMALIZATION, SELECTION & STOCK ISOLATION
  // =========================================================================
  const normalizeBranchCodeInput = useCallback((code: string): string => {
    return (code || '')
      .trim()
      .toUpperCase()
      .replace(/\s+/g, '-')
      .replace(/[^A-Z0-9-]/g, '');
  }, []);

  const suggestBranchCode = useCallback(
    (branchName: string, city?: string, companyId = 'cmp_gbs_01'): string => {
      const sourceText = (city || branchName || 'BRN').trim().toUpperCase();
      const letters = sourceText.replace(/[^A-Z]/g, '');
      const prefix = (letters.slice(0, 3) || 'BRN').padEnd(3, 'X');
      const existingInCompany = branches.filter((b) => b.companyId === companyId);
      let seq = existingInCompany.length + 1;
      let candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
      while (
        existingInCompany.some(
          (b) => normalizeBranchCodeInput(b.branchCode) === normalizeBranchCodeInput(candidate)
        )
      ) {
        seq++;
        candidate = `${prefix}-${String(seq).padStart(3, '0')}`;
      }
      return candidate;
    },
    [branches, normalizeBranchCodeInput]
  );

  const generateBranchCodeSuggestions = useCallback(
    (params: {
      branchName?: string;
      city?: string;
      state?: string;
      stateCode?: string;
      branchType?: string;
      pinCode?: string;
      companyId?: string;
      excludeBranchId?: string;
    }) => {
      const companyId = params.companyId || 'cmp_gbs_01';
      const existingInCompany = branches.filter(
        (b) => b.companyId === companyId && b.branchId !== params.excludeBranchId
      );
      const isTaken = (code: string) =>
        existingInCompany.some(
          (b) => normalizeBranchCodeInput(b.branchCode) === normalizeBranchCodeInput(code)
        );
      const ensureUnique = (basePrefix: string, padLen = 3): string => {
        let seq = existingInCompany.length + 1;
        let cand = `${basePrefix}-${String(seq).padStart(padLen, '0')}`;
        while (isTaken(cand)) {
          seq++;
          cand = `${basePrefix}-${String(seq).padStart(padLen, '0')}`;
        }
        return cand;
      };

      const cityLetters = (params.city || params.branchName || 'KAN')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, '');
      const cityCode = (cityLetters.slice(0, 3) || 'BRN').padEnd(3, 'X');

      const stateAbbrMap: Record<string, string> = {
        'UTTAR PRADESH': 'UP',
        MAHARASHTRA: 'MH',
        DELHI: 'DL',
        KARNATAKA: 'KA',
        GUJARAT: 'GJ',
        'TAMIL NADU': 'TN',
        RAJASTHAN: 'RJ',
        'WEST BENGAL': 'WB',
        TELANGANA: 'TG',
        HARYANA: 'HR',
        'MADHYA PRADESH': 'MP',
        PUNJAB: 'PB',
        BIHAR: 'BR',
        KERALA: 'KL',
        ODISHA: 'OD',
        ASSAM: 'AS',
      };
      const rawState = (params.state || 'Uttar Pradesh').trim().toUpperCase();
      const stateAbbr =
        stateAbbrMap[rawState] ||
        rawState
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .padEnd(2, 'I');

      const typeTag = (() => {
        const t = (params.branchType || '').toLowerCase();
        const n = (params.branchName || '').toLowerCase();
        if (n.includes('main') || n.includes('hq') || t.includes('head')) return 'MAIN';
        if (t.includes('warehouse') || n.includes('godown') || n.includes('warehouse')) return 'WH';
        if (t.includes('wholesale')) return 'WSL';
        if (t.includes('franchise')) return 'FRN';
        return 'STR';
      })();

      const nameWords = (params.branchName || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9\s]/g, '')
        .split(/\s+/)
        .filter(Boolean);
      const areaTag =
        nameWords.length > 1
          ? nameWords[1].slice(0, 3).padEnd(2, 'X')
          : (params.pinCode || '001').replace(/\D/g, '').slice(0, 3) || '001';

      const suggestions: Array<{
        code: string;
        label: string;
        formatDesc: string;
        category: 'city_seq' | 'state_city' | 'type_smart' | 'brand_city' | 'pincode_area';
      }> = [
        {
          code: ensureUnique(cityCode, 3),
          label: 'City Standard (Recommended)',
          formatDesc: `${cityCode} City + 3-Digit Sequence`,
          category: 'city_seq',
        },
        {
          code: ensureUnique(`${stateAbbr}-${cityCode}`, 2),
          label: 'State + City GST Format',
          formatDesc: `${stateAbbr} State + ${cityCode} City + Seq`,
          category: 'state_city',
        },
        {
          code: !isTaken(`${cityCode}-${typeTag}`)
            ? `${cityCode}-${typeTag}`
            : ensureUnique(`${cityCode}-${typeTag}`, 2),
          label: 'City + Branch Role',
          formatDesc: `${cityCode} + ${typeTag} Role Code`,
          category: 'type_smart',
        },
        {
          code: ensureUnique(`GB-${cityCode}`, 2),
          label: 'Brand + City Code',
          formatDesc: `Golden Bazaar / VyaparRise + ${cityCode}`,
          category: 'brand_city',
        },
        {
          code: ensureUnique(`${cityCode}-${areaTag}`, 2),
          label: 'City + Area / PIN Zone',
          formatDesc: `${cityCode} + ${areaTag} Zone Identifier`,
          category: 'pincode_area',
        },
      ];

      return suggestions;
    },
    [branches, normalizeBranchCodeInput]
  );

  const canAccessBranch = useCallback(
    (branchIdOrCode: string, staffMember: Staff = currentStaff): boolean => {
      if (!branchIdOrCode) return false;
      const isOwn = Boolean(
        staffMember?.isOwner ||
          staffMember?.role === 'owner' ||
          (Array.isArray(staffMember?.roles) && staffMember.roles.includes('owner')) ||
          staffMember?.branchAssignmentMode === 'all'
      );
      if (isOwn) return true;

      const targetBranch = branches.find(
        (b) =>
          b.branchId === branchIdOrCode ||
          normalizeBranchCodeInput(b.branchCode) === normalizeBranchCodeInput(branchIdOrCode)
      );

      const assignedIds = staffMember?.assignedBranchIds || [];
      const assignedCodes = (staffMember?.assignedBranchCodes || []).map((c) =>
        normalizeBranchCodeInput(c)
      );

      if (targetBranch) {
        return (
          assignedIds.includes(targetBranch.branchId) ||
          assignedIds.includes('all') ||
          assignedCodes.includes(normalizeBranchCodeInput(targetBranch.branchCode)) ||
          staffMember?.primaryBranchId === targetBranch.branchId ||
          normalizeBranchCodeInput(staffMember?.primaryBranchCode || '') ===
            normalizeBranchCodeInput(targetBranch.branchCode)
        );
      }

      return (
        assignedIds.includes(branchIdOrCode) ||
        assignedCodes.includes(normalizeBranchCodeInput(branchIdOrCode))
      );
    },
    [branches, currentStaff, normalizeBranchCodeInput]
  );

  const accessibleBranches = useMemo<BranchRecord[]>(() => {
    return branches.filter((b) => canAccessBranch(b.branchId, currentStaff));
  }, [branches, canAccessBranch, currentStaff]);

  const activeBranch = useMemo<BranchRecord>(() => {
    const found = branches.find((b) => b.branchId === activeBranchId);
    if (found && canAccessBranch(found.branchId, currentStaff)) {
      return found;
    }
    if (currentStaff?.primaryBranchId) {
      const primary = branches.find((b) => b.branchId === currentStaff.primaryBranchId);
      if (primary && canAccessBranch(primary.branchId, currentStaff)) {
        return primary;
      }
    }
    return accessibleBranches[0] || branches[0] || DEFAULT_COMPANY_BRANCHES[0];
  }, [branches, activeBranchId, canAccessBranch, currentStaff, accessibleBranches]);

  // Keep activeBranchId aligned with currentStaff's authorized branches when switching staff profiles
  useEffect(() => {
    if (activeBranch && activeBranch.branchId !== activeBranchId) {
      setActiveBranchId(activeBranch.branchId);
    }
  }, [activeBranch, activeBranchId]);

  const selectBranch = useCallback(
    (
      branchId: string,
      options?: { openWorkspace?: boolean; force?: boolean }
    ): {
      success: boolean;
      ok: boolean;
      requiresConfirmation?: boolean;
      error?: string;
      message?: string;
      branch?: BranchRecord;
    } => {
      const target = branches.find(
        (b) =>
          b.branchId === branchId ||
          normalizeBranchCodeInput(b.branchCode) === normalizeBranchCodeInput(branchId)
      );
      if (!target) {
        return { success: false, ok: false, error: 'Selected branch was not found.', message: 'Selected branch was not found.' };
      }

      if (target.branchStatus !== 'active' && !currentStaff?.isOwner && currentStaff?.role !== 'owner') {
        const msg = `Branch ${target.branchCode} – ${target.branchName} is currently inactive and cannot be opened.`;
        return {
          success: false,
          ok: false,
          error: msg,
          message: msg,
        };
      }

      if (!canAccessBranch(target.branchId, currentStaff)) {
        logActivity(
          `Blocked Unauthorized Branch Access`,
          `${currentStaff.name} attempted to switch to ${target.branchCode} – ${target.branchName} without branch assignment.`
        );
        const msg = `Access Denied: ${currentStaff.name} is not assigned to branch ${target.branchCode} – ${target.branchName}.`;
        return {
          success: false,
          ok: false,
          error: msg,
          message: msg,
        };
      }

      if (hasUnsavedBranchWork && !options?.force && target.branchId !== activeBranch.branchId) {
        const msg = `You have unsaved work in ${activeBranch.branchCode} – ${activeBranch.branchName}. Confirm switching to ${target.branchCode} – ${target.branchName}?`;
        return {
          success: false,
          ok: false,
          requiresConfirmation: true,
          branch: target,
          error: msg,
          message: msg,
        };
      }

      setActiveBranchId(target.branchId);
      setHasUnsavedBranchWork(false);
      logActivity(
        `Selected Active Branch Workspace`,
        `Active Branch: ${target.branchCode} – ${target.branchName} (${target.address.city})`
      );

      if (options?.openWorkspace) {
        setActiveView('dashboard');
      }

      return { success: true, ok: true, branch: target };
    },
    [
      branches,
      normalizeBranchCodeInput,
      currentStaff,
      canAccessBranch,
      hasUnsavedBranchWork,
      activeBranch,
      setActiveView,
    ]
  );

  const hasBranchTransactions = useCallback(
    (branchId: string): boolean => {
      const target = branches.find((b) => b.branchId === branchId);
      const code = target?.branchCode;
      const hasPurchase = purchases.some(
        (p) => p.branchId === branchId || (code && p.branchCodeSnapshot === code)
      );
      const hasMovement = stockMovements.some(
        (m) => m.branchId === branchId || (code && m.branchCode === code)
      );
      const hasTransfer = stockTransfers.some(
        (t) => t.sourceBranchId === branchId || t.destinationBranchId === branchId
      );
      return hasPurchase || hasMovement || hasTransfer;
    },
    [branches, purchases, stockMovements, stockTransfers]
  );

  const getBranchStock = useCallback(
    (productId: string, branchId?: string): number => {
      const targetId = branchId || activeBranch.branchId;
      const bucket = branchStockMap[targetId];
      if (bucket && bucket[productId] !== undefined) {
        return Math.max(0, Number(bucket[productId]) || 0);
      }
      return 0;
    },
    [branchStockMap, activeBranch.branchId]
  );

  const getCompanyTotalStock = useCallback(
    (productId: string): number => {
      return Object.values(branchStockMap).reduce((sum, bucket) => {
        if (!bucket || bucket[productId] === undefined) return sum;
        return sum + Math.max(0, Number(bucket[productId]) || 0);
      }, 0);
    },
    [branchStockMap]
  );

  const getProductBranchBreakdown = useCallback(
    (productId: string) => {
      const nowIso = new Date().toISOString();
      return branches.map((br) => {
        const stock = Math.max(0, Number(branchStockMap[br.branchId]?.[productId]) || 0);
        const inTransitOut = stockTransfers
          .filter(
            (t) =>
              t.sourceBranchId === br.branchId &&
              (t.status === 'Approved' || t.status === 'Pending Approval' || t.status === 'approved' || t.status === 'requested')
          )
          .reduce((acc, t) => {
            const line = t.items.find((i) => i.productId === productId);
            return acc + (line ? Number(line.quantity ?? line.requestedQty) || 0 : 0);
          }, 0);
        return {
          branchId: br.branchId,
          branchCode: br.branchCode,
          branchName: br.branchName,
          city: br.address.city,
          stock,
          reservedQuantity: inTransitOut,
          availableQuantity: Math.max(0, stock - inTransitOut),
          updatedAt: br.updatedAt || nowIso,
        };
      });
    },
    [branches, branchStockMap, stockTransfers]
  );

  const createBranchInContext = async (payload: {
    companyId?: string;
    branchName: string;
    branchCode: string;
    branchType?: BranchRecord['branchType'];
    fullAddress: string;
    city: string;
    state: string;
    stateCode?: string;
    pincode: string;
    phone: string;
    email?: string;
    branchManagerName: string;
    branchManagerPhone?: string;
    branchManagerEmail?: string;
    assignedStaffIds?: string[];
    workingHours?: string;
    invoicePrefix?: string;
    startingInvoiceNumber?: number;
    lowStockAlertThreshold?: number;
    preventNegativeStock?: boolean;
    branchPin?: string;
  }): Promise<{ success: boolean; ok: boolean; branch?: BranchRecord; error?: string; message?: string }> => {
    const cleanName = (payload.branchName || '').trim();
    const cleanCode = normalizeBranchCodeInput(payload.branchCode);
    const companyId = payload.companyId || 'cmp_gbs_01';

    if (!cleanName) {
      return { success: false, ok: false, error: 'Branch Name is mandatory.', message: 'Branch Name is mandatory.' };
    }
    if (!cleanCode) {
      return { success: false, ok: false, error: 'Branch Code is mandatory (e.g., KAN-001).', message: 'Branch Code is mandatory (e.g., KAN-001).' };
    }

    const duplicate = branches.find(
      (b) =>
        b.companyId === companyId &&
        normalizeBranchCodeInput(b.branchCode) === cleanCode
    );
    if (duplicate) {
      const msg = `Branch Code "${cleanCode}" is already used by "${duplicate.branchName}". Every branch must have a unique Branch Code.`;
      return {
        success: false,
        ok: false,
        error: msg,
        message: msg,
      };
    }

    const nowIso = new Date().toISOString();
    let createdBranch: BranchRecord | null = null;

    try {
      const res = await fetch('/api/company-branch/branches/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyId,
          branchName: cleanName,
          branchCode: cleanCode,
          branchType: payload.branchType || 'Retail Store',
          fullAddress: payload.fullAddress,
          city: payload.city,
          state: payload.state,
          stateCode: payload.stateCode || '09',
          pincode: payload.pincode,
          phone: payload.phone,
          email: payload.email || '',
          useCompanyGstin: true,
          branchManagerName: payload.branchManagerName || currentStaff.name,
          branchManagerPhone: payload.branchManagerPhone || payload.phone,
          branchManagerEmail: payload.branchManagerEmail || payload.email || '',
          assignedStaffCount: (payload.assignedStaffIds || []).length || 1,
          workingHours: payload.workingHours || '09:30 AM – 09:30 PM (Mon–Sun)',
          invoicePrefix: payload.invoicePrefix || `${cleanCode}-`,
          startingInvoiceNumber: payload.startingInvoiceNumber || 1001,
          separateNumberingSeries: false,
          defaultPosCounter: `Counter #01 (${cleanName})`,
          defaultPrintFormat: 'A4 GST Tax Invoice',
          independentBranchStock: true,
          allowInterBranchTransfers: true,
          defaultStockLocation: `${cleanName} Main Store Floor`,
          lowStockAlertThreshold: payload.lowStockAlertThreshold || 10,
          preventNegativeStock: payload.preventNegativeStock !== false,
          branchPin: payload.branchPin || '123456',
          paymentSimulatedSuccess: true,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.branch) {
          createdBranch = data.branch;
        }
      }
    } catch {}

    const finalBranch: BranchRecord = createdBranch || {
      branchId: `br_${Date.now()}`,
      companyId,
      companyName: business.name || 'Apex Retail & Electronics',
      companyPlan: 'business',
      companySubscriptionStatus: 'active',
      branchName: cleanName,
      branchCode: cleanCode,
      branchType: payload.branchType || 'Retail Store',
      isPrimary: false,
      isMainBranch: false,
      address: {
        street: payload.fullAddress,
        fullAddress: payload.fullAddress,
        city: payload.city,
        state: payload.state,
        stateCode: payload.stateCode || '09',
        pinCode: payload.pincode,
        pincode: payload.pincode,
        country: 'India',
        contactMobile: payload.phone,
        phone: payload.phone,
        email: payload.email || '',
      },
      gstDetails: {
        registrationStatus: 'same_as_company',
        useCompanyGstin: true,
        gstin: business.gstin || '09MSHPK3722J1Z9',
        state: payload.state,
        stateCode: payload.stateCode || '09',
        taxJurisdiction: `${payload.city} Zone-1`,
      },
      management: {
        managerName: payload.branchManagerName || currentStaff.name,
        branchManagerName: payload.branchManagerName || currentStaff.name,
        managerPhone: payload.branchManagerPhone || payload.phone,
        branchManagerPhone: payload.branchManagerPhone || payload.phone,
        branchManagerEmail: payload.branchManagerEmail || payload.email || '',
        assignedStaffIds: payload.assignedStaffIds || [currentStaff.id],
        staffCount: (payload.assignedStaffIds || []).length || 1,
        assignedStaffCount: (payload.assignedStaffIds || []).length || 1,
        workingHours: payload.workingHours || '09:30 AM – 09:30 PM (Mon–Sun)',
        openingCash: 10000,
        openingBankBalance: 50000,
        currentCashBalance: 10000,
        currentBankBalance: 50000,
      },
      invoiceSettings: {
        invoicePrefix: payload.invoicePrefix || `${cleanCode}-`,
        startingInvoiceNumber: payload.startingInvoiceNumber || 1001,
        invoiceTemplate: 'A4 GST Tax Invoice',
        separateNumberingSeries: false,
        defaultPosCounter: `Counter #01 (${cleanName})`,
        defaultPrintFormat: 'A4 GST Tax Invoice',
        upiQrId: 'vyaparrise@okaxis',
        bankAccountDetails: 'HDFC Bank',
      },
      inventorySettings: {
        openingStockValue: 0,
        assignedProductCount: products.length,
        independentBranchStock: true,
        allowInterBranchTransfers: true,
        defaultStockLocation: `${cleanName} Rack A1`,
        lowStockAlertThreshold: payload.lowStockAlertThreshold || 10,
        preventNegativeStock: payload.preventNegativeStock !== false,
      },
      securityPin: {
        pinConfigured: true,
        pinMasked: '••••••',
        demoDisplayPin: payload.branchPin || '123456',
        lastUpdatedAt: nowIso,
        updatedBy: currentStaff.name,
      },
      entitlement: {
        type: 'free_additional',
        monthlyFee: 0,
        gstAmount: 0,
        totalMonthlyAmount: 0,
        paymentStatus: 'free',
      },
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
      entitlementType: 'included_free_branch',
      paymentVerificationStatus: 'included_in_plan',
      branchStatus: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setBranches((prev) => [...prev, finalBranch]);
    setBranchStockMap((prev) => {
      const initialForNewBranch: Record<string, number> = {};
      products.forEach((p) => {
        initialForNewBranch[p.id] = 0;
      });
      return {
        ...prev,
        [finalBranch.branchId]: initialForNewBranch,
      };
    });

    // If staff members were selected during branch creation, assign this branch to their profiles
    if (Array.isArray(payload.assignedStaffIds) && payload.assignedStaffIds.length > 0) {
      setStaff((prev) =>
        prev.map((member) => {
          if (member.isOwner || member.role === 'owner') {
            return {
              ...member,
              assignedBranchIds: Array.from(
                new Set([...(member.assignedBranchIds || []), finalBranch.branchId])
              ),
              assignedBranchCodes: Array.from(
                new Set([...(member.assignedBranchCodes || []), finalBranch.branchCode])
              ),
              assignedBranchNames: Array.from(
                new Set([...(member.assignedBranchNames || []), finalBranch.branchName])
              ),
            };
          }
          if (!payload.assignedStaffIds?.includes(member.id)) return member;
          const nextIds = Array.from(
            new Set([...(member.assignedBranchIds || []), finalBranch.branchId])
          );
          const nextCodes = Array.from(
            new Set([...(member.assignedBranchCodes || []), finalBranch.branchCode])
          );
          const nextNames = Array.from(
            new Set([...(member.assignedBranchNames || []), finalBranch.branchName])
          );
          return {
            ...member,
            branchAssignmentMode: nextIds.length > 1 ? 'multiple' : 'single',
            assignedBranchIds: nextIds,
            assignedBranchCodes: nextCodes,
            assignedBranchNames: nextNames,
          };
        })
      );
    }

    logActivity(
      `Created Branch ${finalBranch.branchCode} – ${finalBranch.branchName}`,
      `City: ${finalBranch.address.city} | Manager: ${finalBranch.management.branchManagerName}`
    );

    return { success: true, ok: true, branch: finalBranch };
  };

  const updateBranchInContext = async (
    branchId: string,
    updates: {
      branchName?: string;
      branchCode?: string;
      branchType?: BranchRecord['branchType'];
      branchStatus?: BranchRecord['branchStatus'];
      address?: Partial<BranchRecord['address']>;
      management?: Partial<BranchRecord['management']>;
      invoiceSettings?: Partial<BranchRecord['invoiceSettings']>;
      inventorySettings?: Partial<BranchRecord['inventorySettings']>;
      controlledCodeMigrationConfirmed?: boolean;
    },
    options?: { allowCodeMigration?: boolean }
  ): Promise<{ success: boolean; ok: boolean; branch?: BranchRecord; error?: string; message?: string }> => {
    const target = branches.find((b) => b.branchId === branchId);
    if (!target) {
      return { success: false, ok: false, error: 'Branch not found.', message: 'Branch not found.' };
    }

    const nextName = updates.branchName !== undefined ? updates.branchName.trim() : target.branchName;
    if (!nextName) {
      const msg = 'Branch Name is mandatory and cannot be empty.';
      return { success: false, ok: false, error: msg, message: msg };
    }

    const nextCode =
      updates.branchCode !== undefined
        ? normalizeBranchCodeInput(updates.branchCode)
        : normalizeBranchCodeInput(target.branchCode);
    if (!nextCode) {
      const msg = 'Branch Code is mandatory and cannot be empty.';
      return { success: false, ok: false, error: msg, message: msg };
    }

    const confirmedCodeMigration = Boolean(
      updates.controlledCodeMigrationConfirmed || options?.allowCodeMigration
    );

    if (nextCode !== normalizeBranchCodeInput(target.branchCode)) {
      const duplicate = branches.find(
        (b) =>
          b.branchId !== branchId &&
          b.companyId === target.companyId &&
          normalizeBranchCodeInput(b.branchCode) === nextCode
      );
      if (duplicate) {
        const msg = `Branch Code "${nextCode}" is already assigned to "${duplicate.branchName}". Duplicate branch codes are not allowed.`;
        return {
          success: false,
          ok: false,
          error: msg,
          message: msg,
        };
      }

      if (hasBranchTransactions(branchId)) {
        if (!isCurrentStaffOwner) {
          const msg = `Security Policy: Branch Code "${target.branchCode}" has existing transactions. Only the Primary Owner can execute a controlled branch code migration.`;
          return {
            success: false,
            ok: false,
            error: msg,
            message: msg,
          };
        }
        if (!confirmedCodeMigration) {
          const msg = `Branch "${target.branchCode} – ${target.branchName}" has active purchase/stock transactions. Please confirm the Controlled Branch Code Migration checkbox to update historical references safely.`;
          return {
            success: false,
            ok: false,
            error: msg,
            message: msg,
          };
        }
      }
    }

    try {
      const res = await fetch(`/api/company-branch/branches/${encodeURIComponent(branchId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actorRole: isCurrentStaffOwner ? 'owner' : currentStaff.role,
          actorName: currentStaff.name,
          ...updates,
          controlledCodeMigrationConfirmed: confirmedCodeMigration,
          branchName: nextName,
          branchCode: nextCode,
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (errData.error) {
          return { success: false, ok: false, error: errData.error, message: errData.error };
        }
      }
    } catch {}

    const prevCode = target.branchCode;
    const nowIso = new Date().toISOString();
    const updatedBranch: BranchRecord = {
      ...target,
      branchName: nextName,
      branchCode: nextCode,
      branchType: updates.branchType || target.branchType,
      branchStatus: updates.branchStatus || target.branchStatus,
      address: updates.address ? { ...target.address, ...updates.address } : target.address,
      management: updates.management
        ? { ...target.management, ...updates.management }
        : target.management,
      invoiceSettings: updates.invoiceSettings
        ? { ...target.invoiceSettings, ...updates.invoiceSettings }
        : target.invoiceSettings,
      inventorySettings: updates.inventorySettings
        ? { ...target.inventorySettings, ...updates.inventorySettings }
        : target.inventorySettings,
      updatedAt: nowIso,
    };

    setBranches((prev) => prev.map((b) => (b.branchId === branchId ? updatedBranch : b)));

    // If controlled branch code migration was executed, update snapshots in staff assignments
    if (prevCode !== nextCode) {
      setStaff((prev) =>
        prev.map((s) => ({
          ...s,
          primaryBranchCode: s.primaryBranchId === branchId ? nextCode : s.primaryBranchCode,
          primaryBranchName: s.primaryBranchId === branchId ? nextName : s.primaryBranchName,
          assignedBranchCodes: (s.assignedBranchCodes || []).map((c) =>
            normalizeBranchCodeInput(c) === normalizeBranchCodeInput(prevCode) ? nextCode : c
          ),
        }))
      );
    }

    logActivity(
      `Updated Branch ${updatedBranch.branchCode} – ${updatedBranch.branchName}`,
      `Status: ${updatedBranch.branchStatus.toUpperCase()} | City: ${updatedBranch.address.city}`
    );

    return { success: true, ok: true, branch: updatedBranch };
  };

  // 4. Stock Operations (Strictly Isolated Per Branch)
  const adjustStock = (
    productId: string,
    quantityChange: number,
    type: StockMovement['type'],
    reason: string,
    targetBranchId?: string
  ) => {
    const resolvedBranchId = targetBranchId || activeBranch.branchId;
    const branchObj =
      branches.find((b) => b.branchId === resolvedBranchId) || activeBranch;

    if (!canAccessBranch(branchObj.branchId, currentStaff)) {
      notify(
        'Unauthorized Branch Stock Action Blocked',
        `${currentStaff.name} is not authorized to modify stock in ${branchObj.branchCode} – ${branchObj.branchName}.`,
        'system'
      );
      return;
    }

    const nowIso = new Date().toISOString();
    const currentBranchQty = Math.max(
      0,
      Number(branchStockMap[branchObj.branchId]?.[productId]) || 0
    );
    const nextBranchQty = Math.max(0, currentBranchQty + Number(quantityChange));

    // 1. Update ONLY the target branch's stock in branchStockMap
    const nextMap: Record<string, Record<string, number>> = {
      ...branchStockMap,
      [branchObj.branchId]: {
        ...(branchStockMap[branchObj.branchId] || {}),
        [productId]: nextBranchQty,
      },
    };
    setBranchStockMap(nextMap);

    // Compute updated company-wide total across all branches for catalogue reference
    const companyTotalForProduct = Object.values(nextMap).reduce((sum, bucket) => {
      if (!bucket || bucket[productId] === undefined) return sum;
      return sum + Math.max(0, Number(bucket[productId]) || 0);
    }, 0);

    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const status =
            companyTotalForProduct === 0
              ? 'out_of_stock'
              : companyTotalForProduct <= p.minStockLevel
              ? 'low_stock'
              : 'in_stock';

          const movementRecord: StockMovement = {
            id: `sm_${Date.now()}_${p.id}_${Math.random().toString(36).slice(2, 6)}`,
            businessId: business.id,
            companyId: branchObj.companyId,
            branchId: branchObj.branchId,
            branchCode: branchObj.branchCode,
            branchName: branchObj.branchName,
            productId: p.id,
            productName: p.name,
            type,
            quantityChange: Number(quantityChange),
            stockBefore: currentBranchQty,
            stockAfter: nextBranchQty,
            reason: `[${branchObj.branchCode} – ${branchObj.branchName}] ${reason}`,
            createdBy: currentStaff.name,
            createdAt: nowIso,
          };
          setStockMovements((sm) => [movementRecord, ...sm]);
          offlineSyncManager.enqueueStockAdjustment(business.id, movementRecord).catch(() => {});

          logActivity(
            `Branch Stock Adjustment (${branchObj.branchCode})`,
            `${p.name} in ${branchObj.branchCode} – ${branchObj.branchName}: ${currentBranchQty} → ${nextBranchQty} (${reason})`
          );

          if (nextBranchQty <= p.minStockLevel) {
            notify(
              nextBranchQty === 0
                ? `Out of Stock (${branchObj.branchCode}): ${p.name}`
                : `Low Stock Alert (${branchObj.branchCode}): ${p.name}`,
              `${branchObj.branchCode} – ${branchObj.branchName} stock is ${nextBranchQty} ${p.unit} (Min threshold: ${p.minStockLevel} ${p.unit}).`,
              'low_stock',
              'inventory'
            );
          }

          // Sync with backend branch-stock store
          fetch('/api/company-branch/branch-stock/adjust', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              companyId: branchObj.companyId,
              branchId: branchObj.branchId,
              productId: p.id,
              productName: p.name,
              sku: p.sku,
              barcode: p.barcode,
              category: p.category,
              unit: p.unit,
              newStock: nextBranchQty,
              quantityChanged: Number(quantityChange),
              adjustmentType:
                type === 'damaged'
                  ? 'Damaged Stock'
                  : type === 'returned_out'
                  ? 'Returned to Supplier'
                  : type === 'returned_in'
                  ? 'Customer Return'
                  : 'Manual Correction',
              reason,
              sellingPrice: p.sellingPrice,
              purchasePrice: p.purchasePrice,
              minStockLevel: p.minStockLevel,
              actorName: currentStaff.name,
            }),
          }).catch(() => {});

          const updatedProd: Product = {
            ...p,
            stock: companyTotalForProduct,
            status,
            updatedAt: nowIso,
          };
          offlineSyncManager.enqueueProduct(business.id, updatedProd).catch(() => {});
          FirebaseSyncService.syncProduct(business.id, updatedProd).catch(() => {});
          return updatedProd;
        }
        return p;
      })
    );
  };

  // 5. Purchases (Strict Branch-Wise Purchase Bill & Isolated Branch Stock Receipt)
  const addPurchase = (purData: Omit<Purchase, 'id' | 'createdAt' | 'businessId'>): Purchase => {
    const nowIso = new Date().toISOString();
    const targetBranchId = purData.branchId || activeBranch.branchId;
    const targetBranch =
      branches.find((b) => b.branchId === targetBranchId) || activeBranch;

    if (!targetBranch) {
      throw new Error('Please select a valid branch ("In Which Branch?") before saving the purchase bill.');
    }

    if (!canAccessBranch(targetBranch.branchId, currentStaff)) {
      throw new Error(
        `Access Denied: ${currentStaff.name} is not authorized to record purchases for branch ${targetBranch.branchCode} – ${targetBranch.branchName}.`
      );
    }

    const idempotencyKey =
      purData.idempotencyKey ||
      `idem_pur_${targetBranch.branchId}_${purData.purchaseNo}_${purData.supplierId || 'sup'}_${purData.grandTotal}`;

    // Idempotency protection: if this exact purchase key was already processed, return existing record without double-incrementing stock
    if (processedPurchaseKeys.includes(idempotencyKey)) {
      const existingPur = purchases.find((p) => p.idempotencyKey === idempotencyKey);
      if (existingPur) {
        return existingPur;
      }
    }

    const newPur: Purchase = {
      ...purData,
      id: 'pur_' + Date.now(),
      businessId: business.id,
      companyId: targetBranch.companyId,
      branchId: targetBranch.branchId,
      branchCodeSnapshot: targetBranch.branchCode,
      branchNameSnapshot: targetBranch.branchName,
      branchAddressSnapshot:
        purData.branchAddressSnapshot ||
        `${targetBranch.address.fullAddress}, ${targetBranch.address.city}, ${targetBranch.address.state} - ${targetBranch.address.pincode}`,
      branchStateCode: targetBranch.address.stateCode || '09',
      supplierInvoiceNumber: purData.supplierInvoiceNumber || purData.purchaseNo,
      purchaseStatus: purData.purchaseStatus || 'completed',
      createdBy: purData.createdBy || currentStaff.name,
      createdByStaffId: purData.createdByStaffId || currentStaff.id,
      idempotencyKey,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    setProcessedPurchaseKeys((prev) => [idempotencyKey, ...prev.slice(0, 499)]);
    setPurchases((prev) => [newPur, ...prev]);
    offlineSyncManager.enqueuePurchase(business.id, newPur).catch(() => {});
    FirebaseSyncService.syncPurchase(business.id, newPur).catch(() => {});

    // Aggregate purchased quantities & latest purchase rate per productId
    const purchasedByProductId = new Map<
      string,
      { quantity: number; latestRate: number; productName: string }
    >();
    newPur.items.forEach((item) => {
      if (!item.productId) return;
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty <= 0) return;
      const existing = purchasedByProductId.get(item.productId);
      purchasedByProductId.set(item.productId, {
        quantity: (existing?.quantity || 0) + qty,
        latestRate: Number(item.purchasePrice) || existing?.latestRate || 0,
        productName: item.productName,
      });
    });

    // Update stock ONLY in targetBranch.branchId (other branches remain 100% untouched!)
    const nextBranchBucket: Record<string, number> = {
      ...(branchStockMap[targetBranch.branchId] || {}),
    };
    const branchStockBeforeByProd: Record<string, number> = {};
    const branchStockAfterByProd: Record<string, number> = {};

    purchasedByProductId.forEach((entry, prodId) => {
      const prevBranchQty = Math.max(0, Number(nextBranchBucket[prodId]) || 0);
      const nextBranchQty = prevBranchQty + entry.quantity;
      branchStockBeforeByProd[prodId] = prevBranchQty;
      branchStockAfterByProd[prodId] = nextBranchQty;
      nextBranchBucket[prodId] = nextBranchQty;
    });

    const nextStockMap: Record<string, Record<string, number>> = {
      ...branchStockMap,
      [targetBranch.branchId]: nextBranchBucket,
    };
    setBranchStockMap(nextStockMap);

    const purchaseMovements: StockMovement[] = [];

    setProducts((prev) =>
      prev.map((prod) => {
        const entry = purchasedByProductId.get(prod.id);
        if (!entry || prod.supplyNature === 'services') return prod;

        const branchBefore = branchStockBeforeByProd[prod.id] ?? 0;
        const branchAfter = branchStockAfterByProd[prod.id] ?? branchBefore + entry.quantity;

        // Recompute company total across all branches
        const companyTotalAfter = Object.values(nextStockMap).reduce((sum, bucket) => {
          if (!bucket || bucket[prod.id] === undefined) return sum;
          return sum + Math.max(0, Number(bucket[prod.id]) || 0);
        }, 0);

        const newStatus =
          companyTotalAfter === 0
            ? 'out_of_stock'
            : companyTotalAfter <= prod.minStockLevel
            ? 'low_stock'
            : 'in_stock';

        purchaseMovements.push({
          id: `sm_${Date.now()}_${prod.id}_${Math.random().toString(36).slice(2, 6)}`,
          businessId: business.id,
          companyId: targetBranch.companyId,
          branchId: targetBranch.branchId,
          branchCode: targetBranch.branchCode,
          branchName: targetBranch.branchName,
          productId: prod.id,
          productName: prod.name,
          type: 'purchased',
          quantityChange: entry.quantity,
          stockBefore: branchBefore,
          stockAfter: branchAfter,
          reason: `[${targetBranch.branchCode} – ${targetBranch.branchName}] Purchase Bill #${newPur.purchaseNo} (Supplier Inv: ${newPur.supplierInvoiceNumber}) from ${newPur.supplierName}`,
          referenceId: newPur.purchaseNo,
          idempotencyKey,
          createdBy: currentStaff.name,
          createdAt: nowIso,
        });

        const updatedProd: Product = {
          ...prod,
          stock: companyTotalAfter,
          status: newStatus,
          purchasePrice: entry.latestRate > 0 ? entry.latestRate : prod.purchasePrice,
          lastPurchasePrice: entry.latestRate > 0 ? entry.latestRate : prod.lastPurchasePrice,
          lastPurchaseDate: newPur.date || nowIso,
          supplierId: newPur.supplierId || prod.supplierId,
          supplierName: newPur.supplierName || prod.supplierName,
          updatedAt: nowIso,
        };

        offlineSyncManager.enqueueProduct(business.id, updatedProd).catch(() => {});
        FirebaseSyncService.syncProduct(business.id, updatedProd).catch(() => {});

        return updatedProd;
      })
    );

    if (purchaseMovements.length > 0) {
      setStockMovements((sm) => [...purchaseMovements, ...sm]);
    }

    // Sync branch purchase to backend API
    fetch('/api/company-branch/purchases/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        purchaseId: newPur.id,
        companyId: targetBranch.companyId,
        branchId: targetBranch.branchId,
        purchaseNo: newPur.purchaseNo,
        supplierInvoiceNumber: newPur.supplierInvoiceNumber,
        supplierId: newPur.supplierId,
        supplierName: newPur.supplierName,
        supplierGstin: newPur.supplierGstin,
        purchaseDate: newPur.date,
        items: newPur.items,
        taxableAmount: newPur.taxableAmount,
        cgstAmount: newPur.cgstAmount || 0,
        sgstAmount: newPur.sgstAmount || 0,
        igstAmount: newPur.igstAmount || 0,
        taxAmount: newPur.taxAmount,
        discount: newPur.discount,
        otherCharges: newPur.otherCharges,
        grandTotal: newPur.grandTotal,
        amountPaid: newPur.amountPaid,
        balanceDue: newPur.balanceDue,
        paymentMethod: newPur.paymentMethod,
        paymentStatus: newPur.paymentStatus,
        notes: newPur.notes,
        createdBy: currentStaff.name,
        createdByStaffId: currentStaff.id,
        idempotencyKey,
      }),
    }).catch(() => {});

    // Update supplier stats & dues
    if (newPur.supplierId) {
      setSuppliers((prev) =>
        prev.map((s) => {
          if (s.id === newPur.supplierId) {
            const updatedSup: Supplier = {
              ...s,
              totalPurchases: s.totalPurchases + newPur.grandTotal,
              outstandingBalance: s.outstandingBalance + newPur.balanceDue,
            };
            FirebaseSyncService.syncSupplier(business.id, updatedSup).catch(() => {});
            return updatedSup;
          }
          return s;
        })
      );

      if (newPur.balanceDue > 0) {
        const supObj = suppliers.find((s) => s.id === newPur.supplierId);
        const curBal = (supObj?.outstandingBalance || 0) + newPur.balanceDue;
        const supKhataEntry: KhataEntry = {
          id: 'kht_' + Date.now(),
          businessId: business.id,
          partyType: 'supplier',
          partyId: newPur.supplierId,
          partyName: newPur.supplierName,
          partyPhone: supObj?.phone || '',
          date: newPur.date || nowIso,
          type: 'credit',
          amount: newPur.balanceDue,
          balanceAfter: curBal,
          referenceType: 'purchase',
          referenceId: newPur.purchaseNo,
          notes: `Pending balance on Purchase Bill #${newPur.purchaseNo} (${targetBranch.branchCode} – ${targetBranch.branchName})`,
          createdAt: nowIso,
        };
        setKhata((prev) => [supKhataEntry, ...prev]);
        FirebaseSyncService.syncKhataEntry(business.id, supKhataEntry).catch(() => {});
      }
    }

    const totalUnitsAdded = Array.from(purchasedByProductId.values()).reduce(
      (sum, v) => sum + v.quantity,
      0
    );
    logActivity(
      `Recorded Purchase ${newPur.purchaseNo} [${targetBranch.branchCode}]`,
      `Branch: ${targetBranch.branchCode} – ${targetBranch.branchName} | Supplier: ${newPur.supplierName} | Stock Increased: +${totalUnitsAdded} units | Total: ₹${newPur.grandTotal}`
    );
    notify(
      `Purchase Saved in ${targetBranch.branchCode} (+${totalUnitsAdded} Units)`,
      `Bill #${newPur.purchaseNo} from ${newPur.supplierName} increased stock in ${targetBranch.branchCode} – ${targetBranch.branchName} only.`,
      'purchase_added',
      'purchases'
    );
    return newPur;
  };

  // Inter-Branch Stock Transfer Workflow (Request -> Approval -> Dispatch -> In Transit -> Received)
  const createStockTransferInContext = async (payload: {
    sourceBranchId: string;
    destinationBranchId: string;
    transferReason?: string;
    notes?: string;
    vehicleDetails?: string;
    referenceNumber?: string;
    items: Array<{
      productId: string;
      productName?: string;
      sku?: string;
      quantity: number;
      unitCost?: number;
    }>;
  }): Promise<{ success: boolean; ok: boolean; transfer?: StockTransferRecord; error?: string; message?: string }> => {
    if (payload.sourceBranchId === payload.destinationBranchId) {
      const msg = 'Source branch and destination branch cannot be the same.';
      return {
        success: false,
        ok: false,
        error: msg,
        message: msg,
      };
    }

    const sourceBr = branches.find((b) => b.branchId === payload.sourceBranchId);
    const destBr = branches.find((b) => b.branchId === payload.destinationBranchId);
    if (!sourceBr || !destBr) {
      const msg = 'Invalid source or destination branch selected.';
      return { success: false, ok: false, error: msg, message: msg };
    }

    if (!canAccessBranch(sourceBr.branchId, currentStaff)) {
      const msg = `Access Denied: ${currentStaff.name} is not authorized for source branch ${sourceBr.branchCode} – ${sourceBr.branchName}.`;
      return {
        success: false,
        ok: false,
        error: msg,
        message: msg,
      };
    }

    // Validate available stock in source branch
    for (const item of payload.items) {
      const prod = products.find((p) => p.id === item.productId);
      const avail = getBranchStock(item.productId, sourceBr.branchId);
      if (item.quantity <= 0) {
        const msg = 'Transfer quantity must be greater than zero.';
        return { success: false, ok: false, error: msg, message: msg };
      }
      if (avail < item.quantity) {
        const msg = `Insufficient stock in ${sourceBr.branchCode} – ${sourceBr.branchName} for "${prod?.name || item.productId}". Available: ${avail}, Requested: ${item.quantity}.`;
        return {
          success: false,
          ok: false,
          error: msg,
          message: msg,
        };
      }
    }

    const nowIso = new Date().toISOString();
    const transferItems = payload.items.map((item) => {
      const prod = products.find((p) => p.id === item.productId);
      const unitValue = item.unitCost ?? prod?.purchasePrice ?? 100;
      return {
        productId: item.productId,
        productName: item.productName || prod?.name || 'Product',
        sku: item.sku || prod?.sku || 'SKU',
        unit: prod?.unit || 'PCS',
        quantity: Number(item.quantity),
        requestedQty: Number(item.quantity),
        approvedQty: Number(item.quantity),
        dispatchedQty: Number(item.quantity),
        dispatchedQuantity: Number(item.quantity),
        receivedQty: 0,
        receivedQuantity: 0,
        damagedQuantity: 0,
        shortQuantity: 0,
        unitCost: unitValue,
        unitValue,
        totalValue: Number(item.quantity) * unitValue,
      };
    });

    const totalItemsCount = transferItems.reduce((s, i) => s + i.quantity, 0);
    const totalTransferValue = transferItems.reduce((s, i) => s + i.totalValue, 0);

    const newTransfer: StockTransferRecord = {
      transferId: `trf_${Date.now()}`,
      transferNumber: `STR-2026-${100 + stockTransfers.length + 1}`,
      companyId: sourceBr.companyId,
      companyName: sourceBr.companyName,
      sourceBranchId: sourceBr.branchId,
      sourceBranchCode: sourceBr.branchCode,
      sourceBranchName: sourceBr.branchName,
      destinationBranchId: destBr.branchId,
      destinationBranchCode: destBr.branchCode,
      destinationBranchName: destBr.branchName,
      items: transferItems,
      totalItemsCount,
      totalValue: totalTransferValue,
      totalTransferValue,
      transferReason: payload.transferReason || 'Inter-Branch Stock Replenishment',
      vehicleDetails: payload.vehicleDetails,
      referenceNumber: payload.referenceNumber,
      notes: payload.notes,
      status: 'requested',
      requestedBy: currentStaff.name,
      requestedAt: nowIso,
      timeline: [
        {
          status: 'requested',
          actor: currentStaff.name,
          timestamp: nowIso,
          note: `Transfer requested from ${sourceBr.branchCode} (${sourceBr.branchName}) to ${destBr.branchCode} (${destBr.branchName}).`,
        },
      ],
      auditTrail: [
        {
          status: 'requested',
          actorName: currentStaff.name,
          timestamp: nowIso,
          note: `Transfer requested from ${sourceBr.branchCode} (${sourceBr.branchName}) to ${destBr.branchCode} (${destBr.branchName}).`,
        },
      ],
    };

    setStockTransfers((prev) => [newTransfer, ...prev]);

    fetch('/api/company-branch/stock-transfers/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companyId: sourceBr.companyId,
        sourceBranchId: sourceBr.branchId,
        destinationBranchId: destBr.branchId,
        items: transferItems,
        transferReason: newTransfer.transferReason,
        vehicleDetails: newTransfer.vehicleDetails,
        referenceNumber: newTransfer.referenceNumber,
        notes: newTransfer.notes,
        requestedBy: currentStaff.name,
      }),
    }).catch(() => {});

    logActivity(
      `Requested Inter-Branch Transfer ${newTransfer.transferNumber}`,
      `${sourceBr.branchCode} → ${destBr.branchCode} | ${totalItemsCount} units (₹${totalTransferValue.toLocaleString('en-IN')})`
    );

    return { success: true, ok: true, transfer: newTransfer };
  };

  const transitionStockTransferInContext = async (
    payloadOrTransferId:
      | string
      | {
          transferId: string;
          targetStatus: StockTransferStatus;
          note?: string;
          vehicleDetails?: string;
          referenceNumber?: string;
        },
    targetStatusArg?: StockTransferStatus
  ): Promise<{ success: boolean; ok: boolean; transfer?: StockTransferRecord; error?: string; message?: string }> => {
    const payload =
      typeof payloadOrTransferId === 'string'
        ? {
            transferId: payloadOrTransferId,
            targetStatus: (targetStatusArg || 'approved') as StockTransferStatus,
          }
        : payloadOrTransferId;

    const existing = stockTransfers.find((t) => t.transferId === payload.transferId);
    if (!existing) {
      const msg = 'Stock transfer record not found.';
      return { success: false, ok: false, error: msg, message: msg };
    }

    const isTargetReceived =
      payload.targetStatus === 'Received' || payload.targetStatus === 'received';
    const isTargetDispatched =
      payload.targetStatus === 'Dispatched' || payload.targetStatus === 'dispatched';
    const isExistingReceived =
      existing.status === 'Received' || existing.status === 'received';
    const isExistingDispatchedOrLater =
      existing.status === 'Dispatched' ||
      existing.status === 'dispatched' ||
      existing.status === 'In Transit' ||
      existing.status === 'in_transit' ||
      isExistingReceived;

    // Prevent duplicate receipt confirmation or invalid re-dispatch
    if (isExistingReceived && isTargetReceived) {
      const msg = `Transfer ${existing.transferNumber} has already been received. Duplicate receipt is blocked.`;
      return {
        success: false,
        ok: false,
        error: msg,
        message: msg,
      };
    }
    if (isExistingDispatchedOrLater && isTargetDispatched) {
      const msg = `Transfer ${existing.transferNumber} has already been dispatched.`;
      return {
        success: false,
        ok: false,
        error: msg,
        message: msg,
      };
    }

    const nowIso = new Date().toISOString();
    const sourceBr = branches.find((b) => b.branchId === existing.sourceBranchId);
    const destBr = branches.find((b) => b.branchId === existing.destinationBranchId);

    // On Dispatch: Verify source branch stock and deduct from source branch ONLY
    if (isTargetDispatched) {
      for (const item of existing.items) {
        const itemQty = Number(item.quantity ?? item.requestedQty) || 0;
        const sourceStock = getBranchStock(item.productId, existing.sourceBranchId);
        if (sourceStock < itemQty) {
          const msg = `Cannot dispatch: Insufficient stock in ${existing.sourceBranchCode || sourceBr?.branchCode} for "${item.productName}" (Available: ${sourceStock}, Required: ${itemQty}).`;
          return {
            success: false,
            ok: false,
            error: msg,
            message: msg,
          };
        }
      }

      const nextSourceBucket = { ...(branchStockMap[existing.sourceBranchId] || {}) };
      const movementsToAdd: StockMovement[] = [];

      existing.items.forEach((item) => {
        const itemQty = Number(item.quantity ?? item.requestedQty) || 0;
        const before = Math.max(0, Number(nextSourceBucket[item.productId]) || 0);
        const after = Math.max(0, before - itemQty);
        nextSourceBucket[item.productId] = after;

        movementsToAdd.push({
          id: `sm_trfout_${Date.now()}_${item.productId}`,
          businessId: business.id,
          companyId: existing.companyId,
          branchId: existing.sourceBranchId,
          branchCode: existing.sourceBranchCode || sourceBr?.branchCode || 'KAN-001',
          branchName: existing.sourceBranchName,
          productId: item.productId,
          productName: item.productName,
          type: 'transfer_out',
          quantityChange: -itemQty,
          stockBefore: before,
          stockAfter: after,
          reason: `[${existing.sourceBranchCode || sourceBr?.branchCode} → ${existing.destinationBranchCode || destBr?.branchCode}] Dispatched Transfer #${existing.transferNumber}`,
          referenceId: existing.transferNumber,
          createdBy: currentStaff.name,
          createdAt: nowIso,
        });
      });

      setBranchStockMap((prev) => ({
        ...prev,
        [existing.sourceBranchId]: nextSourceBucket,
      }));
      setStockMovements((prev) => [...movementsToAdd, ...prev]);
    }

    // On Received: Increase destination branch stock ONLY (and if jumping directly from Approved to Received, also deduct source)
    if (isTargetReceived) {
      const wasAlreadyDispatched =
        existing.status === 'Dispatched' ||
        existing.status === 'dispatched' ||
        existing.status === 'In Transit' ||
        existing.status === 'in_transit';

      if (!wasAlreadyDispatched) {
        for (const item of existing.items) {
          const itemQty = Number(item.quantity ?? item.requestedQty) || 0;
          const sourceStock = getBranchStock(item.productId, existing.sourceBranchId);
          if (sourceStock < itemQty) {
            const msg = `Cannot complete transfer: Insufficient stock in ${existing.sourceBranchCode || sourceBr?.branchCode} for "${item.productName}".`;
            return {
              success: false,
              ok: false,
              error: msg,
              message: msg,
            };
          }
        }
      }

      const nextSourceBucket = { ...(branchStockMap[existing.sourceBranchId] || {}) };
      const nextDestBucket = { ...(branchStockMap[existing.destinationBranchId] || {}) };
      const movementsToAdd: StockMovement[] = [];

      existing.items.forEach((item) => {
        const itemQty = Number(item.quantity ?? item.requestedQty) || 0;
        if (!wasAlreadyDispatched) {
          const srcBefore = Math.max(0, Number(nextSourceBucket[item.productId]) || 0);
          const srcAfter = Math.max(0, srcBefore - itemQty);
          nextSourceBucket[item.productId] = srcAfter;
          movementsToAdd.push({
            id: `sm_trfout_${Date.now()}_${item.productId}`,
            businessId: business.id,
            companyId: existing.companyId,
            branchId: existing.sourceBranchId,
            branchCode: existing.sourceBranchCode || sourceBr?.branchCode || 'KAN-001',
            branchName: existing.sourceBranchName,
            productId: item.productId,
            productName: item.productName,
            type: 'transfer_out',
            quantityChange: -itemQty,
            stockBefore: srcBefore,
            stockAfter: srcAfter,
            reason: `[${existing.sourceBranchCode || sourceBr?.branchCode} → ${existing.destinationBranchCode || destBr?.branchCode}] Transfer Out #${existing.transferNumber}`,
            referenceId: existing.transferNumber,
            createdBy: currentStaff.name,
            createdAt: nowIso,
          });
        }

        const dstBefore = Math.max(0, Number(nextDestBucket[item.productId]) || 0);
        const dstAfter = dstBefore + itemQty;
        nextDestBucket[item.productId] = dstAfter;

        movementsToAdd.push({
          id: `sm_trfin_${Date.now()}_${item.productId}`,
          businessId: business.id,
          companyId: existing.companyId,
          branchId: existing.destinationBranchId,
          branchCode: existing.destinationBranchCode || destBr?.branchCode || 'LKO-002',
          branchName: existing.destinationBranchName,
          productId: item.productId,
          productName: item.productName,
          type: 'transfer_in',
          quantityChange: itemQty,
          stockBefore: dstBefore,
          stockAfter: dstAfter,
          reason: `[${existing.sourceBranchCode || sourceBr?.branchCode} → ${existing.destinationBranchCode || destBr?.branchCode}] Received Transfer #${existing.transferNumber}`,
          referenceId: existing.transferNumber,
          createdBy: currentStaff.name,
          createdAt: nowIso,
        });
      });

      setBranchStockMap((prev) => ({
        ...prev,
        ...(wasAlreadyDispatched ? {} : { [existing.sourceBranchId]: nextSourceBucket }),
        [existing.destinationBranchId]: nextDestBucket,
      }));
      setStockMovements((prev) => [...movementsToAdd, ...prev]);
    }

    const updatedTransfer: StockTransferRecord = {
      ...existing,
      status: payload.targetStatus,
      vehicleDetails: payload.vehicleDetails || existing.vehicleDetails,
      referenceNumber: payload.referenceNumber || existing.referenceNumber,
      ...(payload.targetStatus === 'Approved' || payload.targetStatus === 'approved'
        ? { approvedBy: currentStaff.name, approvedAt: nowIso }
        : {}),
      ...(isTargetDispatched
        ? { dispatchedBy: currentStaff.name, dispatchedAt: nowIso }
        : {}),
      ...(payload.targetStatus === 'In Transit' || payload.targetStatus === 'in_transit'
        ? { inTransitBy: currentStaff.name, inTransitAt: nowIso }
        : {}),
      ...(isTargetReceived
        ? {
            receivedBy: currentStaff.name,
            receivedAt: nowIso,
            items: existing.items.map((i) => ({
              ...i,
              receivedQuantity: i.quantity ?? i.requestedQty,
              receivedQty: i.quantity ?? i.requestedQty,
            })),
          }
        : {}),
      auditTrail: [
        ...(existing.auditTrail || []),
        {
          status: payload.targetStatus,
          actorName: currentStaff.name,
          timestamp: nowIso,
          note:
            payload.note ||
            `Transfer status updated to ${payload.targetStatus} by ${currentStaff.name}.`,
        },
      ],
    };

    setStockTransfers((prev) =>
      prev.map((t) => (t.transferId === payload.transferId ? updatedTransfer : t))
    );

    logActivity(
      `Transfer ${existing.transferNumber} → ${payload.targetStatus}`,
      `${existing.sourceBranchCode || existing.sourceBranchName} → ${existing.destinationBranchCode || existing.destinationBranchName}`
    );

    return { success: true, ok: true, transfer: updatedTransfer };
  };

  // 6. Customers & Suppliers
  const addCustomer = (cData: Omit<Customer, 'id' | 'businessId' | 'createdAt'>): Customer => {
    const newCust: Customer = {
      ...cData,
      id: 'cust_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setCustomers((prev) => [newCust, ...prev]);
    offlineSyncManager.enqueueCustomer(business.id, newCust, false).catch(() => {});
    FirebaseSyncService.syncCustomer(business.id, newCust).catch(() => {});
    logActivity(`Added Customer`, `${newCust.name} (${newCust.phone})`);
    notify(
      `New Customer Arrived: ${newCust.name}`,
      `${newCust.name} (+91 ${newCust.phone}) has been registered on your store dashboard.`,
      'new_customer',
      'dashboard'
    );
    return newCust;
  };

  const updateCustomer = (id: string, cData: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = { ...c, ...cData };
          offlineSyncManager.enqueueCustomer(business.id, updated, true).catch(() => {});
          FirebaseSyncService.syncCustomer(business.id, updated).catch(() => {});
          return updated;
        }
        return c;
      })
    );
    logActivity(`Updated Customer`, `Customer ID: ${id}`);
  };

  const addSupplier = (sData: Omit<Supplier, 'id' | 'businessId' | 'createdAt'>): Supplier => {
    const newSup: Supplier = {
      ...sData,
      id: `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => [newSup, ...prev]);
    offlineSyncManager.enqueueSupplier(business.id, newSup).catch(() => {});
    FirebaseSyncService.syncSupplier(business.id, newSup).catch(() => {});
    logActivity(`Added Supplier`, `${newSup.businessName} (${newSup.phone})`);
    return newSup;
  };

  const updateSupplier = (id: string, sData: Partial<Supplier>) => {
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const updated = { ...s, ...sData };
          offlineSyncManager.enqueueSupplier(business.id, updated).catch(() => {});
          FirebaseSyncService.syncSupplier(business.id, updated).catch(() => {});
          return updated;
        }
        return s;
      })
    );
    logActivity(`Updated Supplier`, `Supplier ID: ${id}`);
  };

  // 7. Khata Entries & Payment Recording
  const recordKhataEntry = (entryData: Omit<KhataEntry, 'id' | 'businessId' | 'createdAt'>) => {
    const newEntry: KhataEntry = {
      ...entryData,
      id: 'kht_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setKhata((prev) => [newEntry, ...prev]);
    offlineSyncManager.enqueueKhataEntry(business.id, newEntry).catch(() => {});
    FirebaseSyncService.syncKhataEntry(business.id, newEntry).catch(() => {});

    // Update customer or supplier balance
    if (newEntry.partyType === 'customer') {
      setCustomers((prev) =>
        prev.map((c) => {
          if (c.id === newEntry.partyId) {
            const diff =
              newEntry.type === 'credit'
                ? newEntry.amount
                : newEntry.type === 'payment_in'
                ? -newEntry.amount
                : 0;
            return {
              ...c,
              outstandingBalance: Math.max(0, c.outstandingBalance + diff),
            };
          }
          return c;
        })
      );
    } else {
      setSuppliers((prev) =>
        prev.map((s) => {
          if (s.id === newEntry.partyId) {
            const diff =
              newEntry.type === 'credit'
                ? newEntry.amount
                : newEntry.type === 'payment_out'
                ? -newEntry.amount
                : 0;
            return {
              ...s,
              outstandingBalance: Math.max(0, s.outstandingBalance + diff),
            };
          }
          return s;
        })
      );
    }

    logActivity(`Recorded Khata Entry`, `${newEntry.partyName}: ₹${newEntry.amount} (${newEntry.type})`);
    if (newEntry.partyType === 'customer' && newEntry.type === 'payment_in') {
      notify(
        `Payment Received: ₹${newEntry.amount.toLocaleString('en-IN')}`,
        `Received payment of ₹${newEntry.amount.toLocaleString('en-IN')} from ${newEntry.partyName} in Khata ledger.`,
        'payment_received',
        'khata'
      );
    }
  };

  // 8. Expenses
  const addExpense = (expData: Omit<Expense, 'id' | 'businessId' | 'createdAt'>): Expense => {
    const newExp: Expense = {
      ...expData,
      id: 'exp_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setExpenses((prev) => [newExp, ...prev]);
    offlineSyncManager.enqueueExpense(business.id, newExp).catch(() => {});
    FirebaseSyncService.syncExpense(business.id, newExp).catch(() => {});
    logActivity(`Recorded Expense`, `${newExp.title}: ₹${newExp.amount} [${newExp.category}]`);
    return newExp;
  };

  // 9. Returns (Atomic Sales Return posting with Branch Stock, Damaged Disposition, Khata & Idempotency)
  const applyCommittedSalesReturn = (newRet: SalesReturn, origInvoice?: Invoice): SalesReturn => {
    // Idempotency guard: prevent duplicate posting to stock, ledger, or invoice
    if (newRet.idempotencyKey) {
      const existing = salesReturns.find(
        (r) => r.idempotencyKey && r.idempotencyKey === newRet.idempotencyKey
      );
      if (existing) {
        return existing;
      }
    }

    const matchedInvoice =
      origInvoice ||
      invoices.find((inv) => inv.id === newRet.invoiceId || inv.invoiceNo === newRet.invoiceNo);

    const targetBranchId =
      newRet.branchId || matchedInvoice?.branchId || activeBranch.branchId;
    const targetBranch =
      branches.find((b) => b.branchId === targetBranchId) || activeBranch;

    const nowIso = newRet.createdAt || new Date().toISOString();
    const returnDocNo = newRet.returnNumber || generateReturnNumber(salesReturns, nowIso);
    const enrichedReturn: SalesReturn = {
      ...newRet,
      returnNumber: returnDocNo,
      branchId: targetBranch.branchId,
      branchCode: targetBranch.branchCode,
      branchName: targetBranch.branchName,
      originalInvoiceDate: newRet.originalInvoiceDate || matchedInvoice?.invoiceDate,
    };

    // 1. Append Sales Return record (never overwrites original invoice items/tax/grandTotal)
    setSalesReturns((prev) => {
      if (prev.some((r) => r.id === enrichedReturn.id)) return prev;
      return [enrichedReturn, ...prev];
    });
    offlineSyncManager.enqueueSalesReturn(business.id, enrichedReturn).catch(() => {});

    // 2. Update original invoice's returnedAmount & effective balanceDue (strictly preserving original grandTotal/items/GST)
    if (matchedInvoice) {
      const updatedReturnsList = [
        enrichedReturn,
        ...salesReturns.filter((r) => r.id !== enrichedReturn.id),
      ];
      const nextSummary = buildInvoiceReturnSummary(matchedInvoice, updatedReturnsList);
      setInvoices((prev) =>
        prev.map((inv) => {
          if (inv.id !== matchedInvoice.id) return inv;
          const nextBalanceDue = nextSummary.currentOutstandingBalance;
          let nextPaymentStatus = inv.paymentStatus;
          if (inv.paymentStatus !== 'cancelled') {
            if (nextBalanceDue <= 0.01) {
              nextPaymentStatus = 'paid';
            } else if (inv.amountPaid > 0.01) {
              nextPaymentStatus = 'partially_paid';
            } else {
              nextPaymentStatus = 'pending';
            }
          }
          return {
            ...inv,
            returnedAmount: nextSummary.totalReturnedAmount,
            balanceDue: nextBalanceDue,
            paymentStatus: nextPaymentStatus,
          };
        })
      );
    }

    // 3. Atomic batched Branch Stock & StockMovement update (strictly respecting Stock Disposition)
    const restockDeltasByProduct = new Map<string, number>();
    const generatedMovements: StockMovement[] = [];

    enrichedReturn.items.forEach((item) => {
      const qty = Math.max(0, Number(item.returnQty) || 0);
      if (!item.productId || qty <= 0) return;

      const disposition = item.stockDisposition || 'restock_saleable';
      const curBranchQty = Math.max(
        0,
        Number(branchStockMap[targetBranch.branchId]?.[item.productId]) ||
          Number(products.find((p) => p.id === item.productId)?.stock) ||
          0
      );
      const priorDelta = restockDeltasByProduct.get(item.productId) || 0;

      if (disposition === 'restock_saleable') {
        const beforeQty = curBranchQty + priorDelta;
        const afterQty = beforeQty + qty;
        restockDeltasByProduct.set(item.productId, priorDelta + qty);

        generatedMovements.push({
          id: `sm_ret_${Date.now()}_${item.productId}_${Math.random().toString(36).slice(2, 6)}`,
          businessId: business.id,
          companyId: targetBranch.companyId,
          branchId: targetBranch.branchId,
          branchCode: targetBranch.branchCode,
          branchName: targetBranch.branchName,
          productId: item.productId,
          productName: item.productName,
          type: 'returned_in',
          quantityChange: qty,
          stockBefore: beforeQty,
          stockAfter: afterQty,
          reason: `[${targetBranch.branchCode} – ${targetBranch.branchName}] Sales Return ${returnDocNo} (Invoice #${enrichedReturn.invoiceNo}) • Condition: ${item.productCondition || 'unopened'} • Restocked`,
          referenceId: returnDocNo,
          idempotencyKey: enrichedReturn.idempotencyKey,
          createdBy: enrichedReturn.createdByName || currentStaff.name,
          createdAt: nowIso,
        });
      } else {
        // Damaged / Non-Saleable or Audit-Only: NEVER inflate saleable inventory
        const curSaleableQty = curBranchQty + priorDelta;
        generatedMovements.push({
          id: `sm_dmg_${Date.now()}_${item.productId}_${Math.random().toString(36).slice(2, 6)}`,
          businessId: business.id,
          companyId: targetBranch.companyId,
          branchId: targetBranch.branchId,
          branchCode: targetBranch.branchCode,
          branchName: targetBranch.branchName,
          productId: item.productId,
          productName: item.productName,
          type: disposition === 'damaged_non_saleable' ? 'damaged' : 'adjustment',
          quantityChange: 0,
          stockBefore: curSaleableQty,
          stockAfter: curSaleableQty,
          reason: `[${targetBranch.branchCode} – ${targetBranch.branchName}] Sales Return ${returnDocNo} (Invoice #${enrichedReturn.invoiceNo}) • ${qty} unit(s) logged as ${disposition === 'damaged_non_saleable' ? 'Damaged / Non-Saleable' : 'No Restock (Audit Only)'} — Saleable stock unchanged`,
          referenceId: returnDocNo,
          idempotencyKey: enrichedReturn.idempotencyKey,
          createdBy: enrichedReturn.createdByName || currentStaff.name,
          createdAt: nowIso,
        });
      }
    });

    if (restockDeltasByProduct.size > 0) {
      setBranchStockMap((prevMap) => {
        const currentBranchBucket = { ...(prevMap[targetBranch.branchId] || {}) };
        restockDeltasByProduct.forEach((delta, prodId) => {
          const baseQty =
            currentBranchBucket[prodId] !== undefined
              ? Math.max(0, Number(currentBranchBucket[prodId]) || 0)
              : Math.max(0, Number(products.find((p) => p.id === prodId)?.stock) || 0);
          currentBranchBucket[prodId] = baseQty + delta;
        });
        return {
          ...prevMap,
          [targetBranch.branchId]: currentBranchBucket,
        };
      });

      setProducts((prev) =>
        prev.map((prod) => {
          const delta = restockDeltasByProduct.get(prod.id);
          if (!delta) return prod;
          const nextStock = Math.max(0, (Number(prod.stock) || 0) + delta);
          const nextStatus =
            nextStock === 0
              ? 'out_of_stock'
              : nextStock <= prod.minStockLevel
              ? 'low_stock'
              : 'in_stock';
          const updatedProd: Product = {
            ...prod,
            stock: nextStock,
            status: nextStatus,
            updatedAt: nowIso,
          };
          offlineSyncManager.enqueueProduct(business.id, updatedProd).catch(() => {});
          FirebaseSyncService.syncProduct(business.id, updatedProd).catch(() => {});
          return updatedProd;
        })
      );

      // Sync each restocked product to backend branch-stock store
      restockDeltasByProduct.forEach((delta, prodId) => {
        fetch('/api/company-branch/branch-stock/adjust', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            companyId: targetBranch.companyId,
            branchId: targetBranch.branchId,
            productId: prodId,
            quantityChange: delta,
            reason: `Sales Return ${returnDocNo} against Invoice #${enrichedReturn.invoiceNo}`,
          }),
        }).catch(() => {});
      });
    }

    if (generatedMovements.length > 0) {
      setStockMovements((prev) => [...generatedMovements, ...prev]);
    }

    // 4. Customer Receivable Adjustment & Separate Ledger (Khata) Credit Entry (NEVER an Expense)
    if (enrichedReturn.customerId) {
      const hasExplicitSplit =
        typeof enrichedReturn.receivableAdjustmentAmount === 'number' ||
        typeof enrichedReturn.creditNoteAmount === 'number';
      const balanceReduction = hasExplicitSplit
        ? roundPaise(
            Math.max(0, enrichedReturn.receivableAdjustmentAmount || 0) +
              Math.max(0, enrichedReturn.creditNoteAmount || 0)
          )
        : enrichedReturn.refundMethod === 'store_credit'
        ? roundPaise(enrichedReturn.totalRefund)
        : 0;

      const existingCustomer = customers.find((c) => c.id === enrichedReturn.customerId);
      const currentCustomerBal = Number(existingCustomer?.outstandingBalance) || 0;
      const nextCustomerBal = Math.max(0, roundPaise(currentCustomerBal - balanceReduction));

      if (balanceReduction > 0) {
        setCustomers((prev) =>
          prev.map((c) =>
            c.id === enrichedReturn.customerId
              ? { ...c, outstandingBalance: nextCustomerBal }
              : c
          )
        );
      }

      const settlementLabel =
        enrichedReturn.settlementMethod === 'cash_refund'
          ? 'Cash Refund'
          : enrichedReturn.settlementMethod === 'upi_refund'
          ? 'UPI Refund'
          : enrichedReturn.settlementMethod === 'bank_refund'
          ? 'Bank Refund'
          : enrichedReturn.settlementMethod === 'refund_pending'
          ? 'Refund Pending'
          : 'Credit Note';

      const splitDetails: string[] = [];
      if ((enrichedReturn.receivableAdjustmentAmount || 0) > 0) {
        splitDetails.push(
          `Due Reduced: ₹${(enrichedReturn.receivableAdjustmentAmount || 0).toLocaleString('en-IN')}`
        );
      }
      if ((enrichedReturn.actualRefundAmount || 0) > 0) {
        splitDetails.push(
          `${settlementLabel}: ₹${(enrichedReturn.actualRefundAmount || 0).toLocaleString('en-IN')}`
        );
      }
      if ((enrichedReturn.creditNoteAmount || 0) > 0) {
        splitDetails.push(
          `Customer Credit: ₹${(enrichedReturn.creditNoteAmount || 0).toLocaleString('en-IN')}`
        );
      }
      if (enrichedReturn.settlementReferenceNo) {
        splitDetails.push(`Ref: ${enrichedReturn.settlementReferenceNo}`);
      }

      const returnKhataEntry: KhataEntry = {
        id: `kht_ret_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        businessId: business.id,
        partyType: 'customer',
        partyId: enrichedReturn.customerId,
        partyName: enrichedReturn.customerName,
        partyPhone: enrichedReturn.customerPhone || existingCustomer?.phone || '',
        date: enrichedReturn.date || nowIso,
        type: 'debit',
        amount: enrichedReturn.totalRefund,
        balanceAfter: nextCustomerBal,
        referenceType: 'return',
        referenceId: returnDocNo,
        notes: `Sales Return ${returnDocNo} against Invoice #${enrichedReturn.invoiceNo}${
          splitDetails.length > 0 ? ` • ${splitDetails.join(' | ')}` : ''
        }`,
        createdAt: nowIso,
      };
      setKhata((prev) => [returnKhataEntry, ...prev]);
    }

    logActivity(
      `Sales Return ${returnDocNo} [${targetBranch.branchCode}]`,
      `Invoice: ${enrichedReturn.invoiceNo} | Return Value: ₹${enrichedReturn.totalRefund.toLocaleString('en-IN')} | Settlement: ${enrichedReturn.settlementStatus || enrichedReturn.refundMethod}`
    );

    notify(
      `Sales Return ${returnDocNo} Posted`,
      `Invoice #${enrichedReturn.invoiceNo} • ₹${enrichedReturn.totalRefund.toLocaleString('en-IN')} (${enrichedReturn.items.reduce((s, i) => s + i.returnQty, 0)} unit(s))`,
      'system',
      'returns'
    );

    return enrichedReturn;
  };

  const processSalesReturn = (
    retData: Omit<SalesReturn, 'id' | 'businessId' | 'createdAt'>
  ): SalesReturn => {
    const nowIso = new Date().toISOString();
    const matchedInvoice = invoices.find(
      (inv) => inv.id === retData.invoiceId || inv.invoiceNo === retData.invoiceNo
    );
    const newRet: SalesReturn = {
      ...retData,
      id: 'ret_' + Date.now(),
      returnNumber: retData.returnNumber || generateReturnNumber(salesReturns, nowIso),
      businessId: business.id,
      originalInvoiceDate: retData.originalInvoiceDate || matchedInvoice?.invoiceDate,
      createdByStaffId: retData.createdByStaffId || currentStaff.id,
      createdByName: retData.createdByName || currentStaff.name,
      createdAt: nowIso,
    };
    return applyCommittedSalesReturn(newRet, matchedInvoice);
  };

  const submitSalesReturn: ShopContextType['submitSalesReturn'] = async ({
    invoiceId,
    requestedLines,
    settlement,
    notes,
    idempotencyKey,
  }) => {
    const origInvoice = invoices.find((inv) => inv.id === invoiceId);
    if (!origInvoice) {
      return { success: false, error: 'Original sales invoice not found.' };
    }

    const canCreateReturn = isCurrentStaffOwner || hasPermission('returns', 'create');
    const canRefundOrApprove =
      isCurrentStaffOwner ||
      hasPermission('returns', 'approve') ||
      hasPermission('returns', 'create');

    const actorPayload = {
      staffId: currentStaff.id,
      staffName: currentStaff.name,
      role: currentStaff.role,
      roles: currentStaff.roles,
      isOwner: isCurrentStaffOwner || Boolean(currentStaff.isOwner),
      canCreateReturn,
      canRefundOrApprove,
    };

    const effectiveIdemKey =
      idempotencyKey ||
      `sret_${business.id}_${origInvoice.id}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // Client-side pre-validation using identical shared rules
    const localValidation = validateSalesReturnRequest({
      businessId: business.id,
      invoice: origInvoice,
      existingReturns: salesReturns.filter((r) => r.invoiceId === origInvoice.id),
      requestedLines,
      settlement,
      actor: actorPayload,
      idempotencyKey: effectiveIdemKey,
    });

    if (!localValidation.valid || !localValidation.breakdown) {
      return {
        success: false,
        error: localValidation.errors[0] || 'Sales return validation failed.',
      };
    }

    const targetBranch =
      branches.find((b) => b.branchId === origInvoice.branchId) || activeBranch;

    try {
      const response = await fetch('/api/sales-returns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-business-id': business.id,
        },
        body: JSON.stringify({
          businessId: business.id,
          invoice: origInvoice,
          existingReturns: salesReturns.filter((r) => r.invoiceId === origInvoice.id),
          requestedLines,
          settlement,
          actor: actorPayload,
          idempotencyKey: effectiveIdemKey,
          notes,
          branchId: targetBranch.branchId,
          branchCode: targetBranch.branchCode,
          branchName: targetBranch.branchName,
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data?.success || !data?.salesReturn) {
        return {
          success: false,
          error: data?.error || 'Server rejected the sales return request.',
        };
      }

      const committed = applyCommittedSalesReturn(data.salesReturn as SalesReturn, origInvoice);
      return {
        success: true,
        salesReturn: committed,
        warnings: Array.isArray(data.warnings) ? data.warnings : localValidation.breakdown.warnings,
      };
    } catch {
      // Offline resilient fallback: commit using the exact same verified calculation engine
      const nowIso = new Date().toISOString();
      const breakdown = localValidation.breakdown;
      const returnNumber = generateReturnNumber(salesReturns, nowIso);
      const distinctReasons = Array.from(
        new Set(
          breakdown.items.map((i) =>
            i.returnReason === 'Other' && i.returnReasonNote
              ? `Other: ${i.returnReasonNote}`
              : i.returnReason || 'Sales Return'
          )
        )
      );
      const offlineReturn: SalesReturn = {
        id: `sret_loc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        returnNumber,
        businessId: business.id,
        branchId: targetBranch.branchId,
        branchCode: targetBranch.branchCode,
        branchName: targetBranch.branchName,
        invoiceId: origInvoice.id,
        invoiceNo: origInvoice.invoiceNo,
        originalInvoiceDate: origInvoice.invoiceDate,
        customerId: origInvoice.customerId,
        customerName: origInvoice.customerName,
        customerPhone: origInvoice.customerPhone,
        customerGstin: origInvoice.customerGstin,
        date: nowIso,
        items: breakdown.items,
        subtotalBeforeDiscount: breakdown.subtotalBeforeDiscount,
        itemDiscountReversed: breakdown.itemDiscountReversed,
        billDiscountReversed: breakdown.billDiscountReversed,
        totalTaxableAmount: breakdown.totalTaxableAmount,
        isInterState: breakdown.isInterState,
        cgstAmount: breakdown.cgstAmount,
        sgstAmount: breakdown.sgstAmount,
        igstAmount: breakdown.igstAmount,
        totalTaxAmount: breakdown.totalTaxAmount,
        roundOff: breakdown.roundOff,
        totalRefund: breakdown.totalReturnAmount,
        receivableAdjustmentAmount: breakdown.receivableAdjustmentAmount,
        actualRefundAmount: breakdown.actualRefundAmount,
        creditNoteAmount: breakdown.creditNoteAmount,
        refundMethod: breakdown.legacyRefundMethod,
        settlementMethod: settlement.settlementMethod,
        settlementStatus: breakdown.settlementStatus,
        settlementReferenceNo: settlement.settlementReferenceNo,
        settlementDate: settlement.settlementDate || nowIso.split('T')[0],
        authorizedBy: settlement.authorizedBy || currentStaff.name,
        stockDispositionSummary: breakdown.stockDispositionSummary,
        reason: distinctReasons.join('; ') || 'Product Sales Return',
        notes,
        idempotencyKey: effectiveIdemKey,
        createdByStaffId: currentStaff.id,
        createdByName: currentStaff.name,
        createdAt: nowIso,
        updatedAt: nowIso,
        auditLog: [
          {
            action: 'SALES_RETURN_POSTED_OFFLINE',
            actor: currentStaff.name,
            actorRole: currentStaff.role,
            timestamp: nowIso,
            details: `Credit Note ${returnNumber} posted offline against Invoice ${origInvoice.invoiceNo} for ₹${breakdown.totalReturnAmount.toFixed(2)}`,
          },
        ],
      };

      const committed = applyCommittedSalesReturn(offlineReturn, origInvoice);
      return {
        success: true,
        salesReturn: committed,
        warnings: breakdown.warnings,
      };
    }
  };

  const processPurchaseReturn = (
    retData: Omit<PurchaseReturn, 'id' | 'businessId' | 'createdAt'>
  ): PurchaseReturn => {
    const origPur = purchases.find(
      (p) => p.id === retData.purchaseId || p.purchaseNo === retData.purchaseNo
    );
    const targetBranchId = retData.branchId || origPur?.branchId || activeBranch.branchId;
    const targetBranch =
      branches.find((b) => b.branchId === targetBranchId) || activeBranch;

    const newRet: PurchaseReturn = {
      ...retData,
      id: 'pret_' + Date.now(),
      businessId: business.id,
      branchId: targetBranch.branchId,
      branchCode: targetBranch.branchCode,
      branchName: targetBranch.branchName,
      createdAt: new Date().toISOString(),
    };
    setPurchaseReturns((prev) => [newRet, ...prev]);

    // Reduce returned product stock in the specific branch (returned out to supplier)
    newRet.items.forEach((item) => {
      adjustStock(
        item.productId,
        -item.returnQty,
        'returned_out',
        `Purchase Return from Bill #${newRet.purchaseNo}`,
        targetBranch.branchId
      );
    });

    // Update supplier outstanding balance (reduce payable amount)
    if (newRet.supplierId) {
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === newRet.supplierId
            ? { ...s, outstandingBalance: Math.max(0, s.outstandingBalance - newRet.totalRefund) }
            : s
        )
      );
    }

    logActivity(
      `Processed Purchase Return [${targetBranch.branchCode}]`,
      `Branch: ${targetBranch.branchCode} – ${targetBranch.branchName} | Bill: ${newRet.purchaseNo} | Debit: ₹${newRet.totalRefund}`
    );
    return newRet;
  };

  // 10. Staff, Multiple Roles & Granular Tenant-Scoped RBAC Permissions
  const [tenantRoleTemplatesByBiz, setTenantRoleTemplatesByBiz] = useState<
    Record<string, Record<StaffRole, EffectivePermissionsMatrix>>
  >(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_tenant_role_templates`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          return parsed;
        }
      }
    } catch {}
    return {
      [business.id || 'biz_01']: createDefaultTenantRoleTemplates(),
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        `${STORAGE_KEY}_tenant_role_templates`,
        JSON.stringify(tenantRoleTemplatesByBiz)
      );
    } catch {}
  }, [tenantRoleTemplatesByBiz]);

  const tenantRoleTemplates = useMemo<Record<StaffRole, EffectivePermissionsMatrix>>(() => {
    const bizId = business.id || 'biz_01';
    return tenantRoleTemplatesByBiz[bizId] || createDefaultTenantRoleTemplates();
  }, [tenantRoleTemplatesByBiz, business.id]);

  // Sync tenant role definitions and staff role assignments to Firebase when role templates or staff change
  useEffect(() => {
    if (business.id) {
      FirebaseSyncService.syncTenantRbacConfig(business.id, tenantRoleTemplates, staff).catch(() => {});
    }
  }, [business.id, tenantRoleTemplates, staff]);

  const isCurrentStaffOwner = useMemo(() => {
    return Boolean(
      currentStaff?.isOwner ||
        currentStaff?.role === 'owner' ||
        (Array.isArray(currentStaff?.roles) && currentStaff.roles.includes('owner'))
    );
  }, [currentStaff]);

  const effectivePermissions = useMemo<EffectivePermissionsMatrix>(() => {
    const normalizedRoles = normalizeStaffRoles(
      currentStaff?.role,
      currentStaff?.roles,
      isCurrentStaffOwner
    );
    return calculateEffectivePermissions(
      normalizedRoles,
      currentStaff?.permissionOverrides,
      isCurrentStaffOwner,
      tenantRoleTemplates
    );
  }, [currentStaff, isCurrentStaffOwner, tenantRoleTemplates]);

  const hasPermission = (
    moduleId: PermissionModuleId,
    action: PermissionActionId = 'view'
  ): boolean => {
    if (isCurrentStaffOwner) return true;
    return checkGranularPermission(effectivePermissions, moduleId, action, isCurrentStaffOwner);
  };

  useEffect(() => {
    localStorage.setItem(`${STORAGE_KEY}_staff_audit_logs`, JSON.stringify(staffAuditLogs));
  }, [staffAuditLogs]);

  // Keep currentStaff synchronized when staff array updates
  useEffect(() => {
    const updatedCurrent = staff.find((s) => s.id === currentStaff.id);
    if (updatedCurrent) {
      setCurrentStaff(updatedCurrent);
    } else if (staff.length > 0) {
      setCurrentStaff(staff[0]);
    }
  }, [staff]);

  const recordSensitiveStaffAudit = (
    category: StaffAuditCategory,
    action: string,
    summary: string,
    targetStaffId?: string,
    targetStaffName?: string
  ) => {
    const newAudit: StaffAuditLogEntry = {
      id: `saud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      businessId: business.id,
      actorId: currentStaff.id,
      actorName: currentStaff.name,
      actorRole: isCurrentStaffOwner
        ? 'Owner'
        : (currentStaff.roles || [currentStaff.role]).join(' + '),
      targetStaffId,
      targetStaffName,
      category,
      action,
      summary,
      timestamp: new Date().toISOString(),
    };
    setStaffAuditLogs((prev) => [newAudit, ...prev.slice(0, 199)]);

    notify(
      `Staff Activity: ${action.replace(/_/g, ' ')}`,
      `${summary} (By ${currentStaff.name})`,
      'staff_activity',
      'staff'
    );

    safeApiJsonFetch('/api/staff/audit-log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorRole: newAudit.actorRole,
        targetStaffId,
        targetStaffName,
        category,
        action,
        summary,
      }),
    }).catch(() => {});
  };

  const addStaff = (sData: Omit<Staff, 'id' | 'businessId' | 'createdAt'>): Staff => {
    const roles = normalizeStaffRoles(sData.role, sData.roles, false);
    const matrix = calculateEffectivePermissions(
      roles,
      sData.permissionOverrides,
      false,
      tenantRoleTemplates
    );
    const nowIso = new Date().toISOString();
    const newS: Staff = {
      ...sData,
      id: 'staff_' + Date.now(),
      businessId: business.id,
      role: roles[0],
      roles,
      isOwner: false,
      permissions: matrixToLegacyPermissions(matrix, false),
      permissionOverrides: sData.permissionOverrides || {},
      joinedAt: sData.joinedAt || nowIso,
      sessionVersion: 1,
      createdAt: nowIso,
    };
    setStaff((prev) => [...prev, newS]);
    logActivity(`Created Staff Account`, `${newS.name} (${roles.join(', ')})`);
    recordSensitiveStaffAudit(
      'staff_created',
      'STAFF_MEMBER_CREATED',
      `Created staff member "${newS.name}" with roles [${roles.join(', ')}].`,
      newS.id,
      newS.name
    );
    return newS;
  };

  const updateStaff = (id: string, sData: Partial<Staff>) => {
    setStaff((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const isOwn = Boolean(s.isOwner || s.role === 'owner');
        const nextRoles = isOwn
          ? (['owner'] as StaffRole[])
          : normalizeStaffRoles(sData.role || s.role, sData.roles || s.roles, false);
        const nextOverrides = isOwn
          ? {}
          : sData.permissionOverrides !== undefined
          ? sData.permissionOverrides
          : s.permissionOverrides;
        const matrix = calculateEffectivePermissions(
          nextRoles,
          nextOverrides,
          isOwn,
          tenantRoleTemplates
        );
        return {
          ...s,
          ...sData,
          isOwner: isOwn,
          role: nextRoles[0],
          roles: nextRoles,
          permissionOverrides: nextOverrides,
          permissions: sData.permissions || matrixToLegacyPermissions(matrix, isOwn),
        };
      })
    );
    logActivity(`Updated Staff Permissions`, `Staff ID: ${id}`);
  };

  const updateTenantRoleTemplate = async (
    roleId: StaffRole,
    matrix: EffectivePermissionsMatrix
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return {
        success: false,
        error: 'Only the Business Owner can customize tenant role permission templates.',
      };
    }
    if (roleId === 'owner') {
      return {
        success: false,
        error: 'The Owner role always retains unrestricted access across all modules.',
      };
    }

    const bizId = business.id || 'biz_01';
    const clonedMatrix = clonePermissionsMatrix(matrix);
    const nextTemplatesForBiz: Record<StaffRole, EffectivePermissionsMatrix> = {
      ...tenantRoleTemplates,
      [roleId]: clonedMatrix,
    };

    setTenantRoleTemplatesByBiz((prev) => ({
      ...prev,
      [bizId]: nextTemplatesForBiz,
    }));

    // Recompute legacy permissions for all staff in this tenant whose roles include roleId
    setStaff((prev) =>
      prev.map((s) => {
        const isOwn = Boolean(s.isOwner || s.role === 'owner');
        if (isOwn) return s;
        const roles = normalizeStaffRoles(s.role, s.roles, false);
        const eff = calculateEffectivePermissions(
          roles,
          s.permissionOverrides,
          false,
          nextTemplatesForBiz
        );
        return {
          ...s,
          permissions: matrixToLegacyPermissions(eff, false),
        };
      })
    );

    const roleLabel = ROLE_DEFINITIONS[roleId]?.name || roleId;
    logActivity(
      `Updated Tenant Role Template: ${roleLabel}`,
      `Tenant: ${business.name} (${bizId})`
    );
    recordSensitiveStaffAudit(
      'permission_changed',
      'TENANT_ROLE_TEMPLATE_UPDATED',
      `Customized default tenant permissions for role "${roleLabel}" across Sales, Inventory, GST Reports, and operations.`
    );

    await safeApiJsonFetch('/api/rbac/role-template', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: bizId,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        roleId,
        permissionsMatrix: clonedMatrix,
      }),
    }).catch(() => {});

    return { success: true };
  };

  const resetTenantRoleTemplate = async (
    roleId?: StaffRole
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return {
        success: false,
        error: 'Only the Business Owner can reset tenant role permission templates.',
      };
    }

    const bizId = business.id || 'biz_01';
    const nextTemplatesForBiz: Record<StaffRole, EffectivePermissionsMatrix> =
      roleId && roleId !== 'owner'
        ? {
            ...tenantRoleTemplates,
            [roleId]: getFactoryRoleDefaultMatrix(roleId),
          }
        : createDefaultTenantRoleTemplates();

    setTenantRoleTemplatesByBiz((prev) => ({
      ...prev,
      [bizId]: nextTemplatesForBiz,
    }));

    setStaff((prev) =>
      prev.map((s) => {
        const isOwn = Boolean(s.isOwner || s.role === 'owner');
        if (isOwn) return s;
        const roles = normalizeStaffRoles(s.role, s.roles, false);
        const eff = calculateEffectivePermissions(
          roles,
          s.permissionOverrides,
          false,
          nextTemplatesForBiz
        );
        return {
          ...s,
          permissions: matrixToLegacyPermissions(eff, false),
        };
      })
    );

    const roleLabel = roleId
      ? ROLE_DEFINITIONS[roleId]?.name || roleId
      : 'All Roles';
    logActivity(`Reset Tenant Role Template: ${roleLabel}`, `Restored factory defaults`);
    recordSensitiveStaffAudit(
      'permission_changed',
      'TENANT_ROLE_TEMPLATE_RESET',
      `Reset tenant role template (${roleLabel}) to factory default permissions.`
    );

    await safeApiJsonFetch('/api/rbac/role-template/reset', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: bizId,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        roleId,
      }),
    }).catch(() => {});

    return { success: true };
  };

  const createStaffWithCredentials = async (payload: {
    name: string;
    phone: string;
    countryCode?: string;
    email?: string;
    password: string;
    roles: StaffRole[];
    designation?: string;
    notes?: string;
    avatarUrl?: string;
    permissionOverrides?: StaffPermissionOverrides;
    mustChangePassword?: boolean;
    branchAssignmentMode?: 'single' | 'multiple' | 'all';
    primaryBranchId?: string;
    primaryBranchCode?: string;
    primaryBranchName?: string;
    assignedBranchIds?: string[];
    assignedBranchCodes?: string[];
    assignedBranchNames?: string[];
  }): Promise<{ success: boolean; staff?: Staff; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return { success: false, error: 'Only the Business Owner can create staff accounts.' };
    }
    if (payload.roles.includes('owner')) {
      return { success: false, error: 'The Owner role cannot be assigned to an employee.' };
    }
    const cleanPhone = (payload.phone || '').replace(/\D/g, '').slice(-10);
    if (cleanPhone.length < 10) {
      return { success: false, error: 'Please enter a valid 10-digit mobile number.' };
    }
    if (!payload.password || payload.password.length < 6) {
      return { success: false, error: 'Temporary password must be at least 6 characters.' };
    }
    if (staff.some((s) => !s.removedAt && s.phone.replace(/\D/g, '').endsWith(cleanPhone))) {
      return {
        success: false,
        error: `A staff member with phone number ${cleanPhone} already exists in this business.`,
      };
    }

    const assignedBranchIds =
      Array.isArray(payload.assignedBranchIds) && payload.assignedBranchIds.length > 0
        ? payload.assignedBranchIds
        : payload.primaryBranchId
        ? [payload.primaryBranchId]
        : [];

    if (assignedBranchIds.length === 0) {
      return {
        success: false,
        error: 'Branch assignment is mandatory. Please select in which branch this staff member will work.',
      };
    }

    const resolvedBranches = assignedBranchIds
      .map((id) => branches.find((b) => b.branchId === id || b.branchCode === id))
      .filter((b): b is BranchRecord => Boolean(b));

    const assignedBranchCodes =
      payload.assignedBranchCodes && payload.assignedBranchCodes.length > 0
        ? payload.assignedBranchCodes
        : resolvedBranches.length > 0
        ? resolvedBranches.map((b) => b.branchCode)
        : [activeBranch.branchCode];

    const assignedBranchNames =
      payload.assignedBranchNames && payload.assignedBranchNames.length > 0
        ? payload.assignedBranchNames
        : resolvedBranches.length > 0
        ? resolvedBranches.map((b) => b.branchName)
        : [activeBranch.branchName];

    const primaryBranchId = payload.primaryBranchId || assignedBranchIds[0];
    const primaryBranchCode = payload.primaryBranchCode || assignedBranchCodes[0];
    const primaryBranchName = payload.primaryBranchName || assignedBranchNames[0];
    const branchAssignmentMode =
      payload.branchAssignmentMode || (assignedBranchIds.length > 1 ? 'multiple' : 'single');

    const roles = normalizeStaffRoles(payload.roles[0], payload.roles, false);
    const matrix = calculateEffectivePermissions(
      roles,
      payload.permissionOverrides,
      false,
      tenantRoleTemplates
    );
    const nowIso = new Date().toISOString();

    const apiRes = await safeApiJsonFetch('/api/staff/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        businessName: business.name,
        companyId: activeBranch.companyId || 'cmp_gbs_01',
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        ...payload,
        phone: cleanPhone,
        roles,
        branchAssignmentMode,
        primaryBranchId,
        primaryBranchCode,
        primaryBranchName,
        assignedBranchIds,
        assignedBranchCodes,
        assignedBranchNames,
      }),
    });

    if (!apiRes.fallbackToLocal && (!apiRes.ok || !apiRes.data?.success)) {
      return { success: false, error: apiRes.data?.error || 'Failed to create staff account.' };
    }

    const createdStaff: Staff = apiRes.data?.staff || {
      id: `staff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      businessId: business.id,
      companyId: activeBranch.companyId || 'cmp_gbs_01',
      name: payload.name.trim(),
      email: payload.email?.trim() || `${cleanPhone}@vyaprix.staff`,
      phone: cleanPhone,
      countryCode: payload.countryCode || '+91',
      role: roles[0],
      roles,
      isOwner: false,
      designation: payload.designation?.trim() || '',
      notes: payload.notes?.trim() || '',
      avatarUrl: payload.avatarUrl || '',
      pin: '****',
      permissions: matrixToLegacyPermissions(matrix, false),
      permissionOverrides: payload.permissionOverrides || {},
      active: true,
      mustChangePassword: payload.mustChangePassword ?? true,
      sessionVersion: 1,
      branchAssignmentMode,
      primaryBranchId,
      primaryBranchCode,
      primaryBranchName,
      assignedBranchIds,
      assignedBranchCodes,
      assignedBranchNames,
      joinedAt: nowIso,
      createdByStaffId: currentStaff.id,
      createdByName: currentStaff.name,
      createdAt: nowIso,
    };

    // Ensure branch assignment fields are always attached even if server response omitted any
    const enrichedCreatedStaff: Staff = {
      ...createdStaff,
      companyId: createdStaff.companyId || activeBranch.companyId || 'cmp_gbs_01',
      branchAssignmentMode: createdStaff.branchAssignmentMode || branchAssignmentMode,
      primaryBranchId: createdStaff.primaryBranchId || primaryBranchId,
      primaryBranchCode: createdStaff.primaryBranchCode || primaryBranchCode,
      primaryBranchName: createdStaff.primaryBranchName || primaryBranchName,
      assignedBranchIds:
        createdStaff.assignedBranchIds && createdStaff.assignedBranchIds.length > 0
          ? createdStaff.assignedBranchIds
          : assignedBranchIds,
      assignedBranchCodes:
        createdStaff.assignedBranchCodes && createdStaff.assignedBranchCodes.length > 0
          ? createdStaff.assignedBranchCodes
          : assignedBranchCodes,
      assignedBranchNames:
        createdStaff.assignedBranchNames && createdStaff.assignedBranchNames.length > 0
          ? createdStaff.assignedBranchNames
          : assignedBranchNames,
    };

    // Sync salted credential digest to client fallback engine (never stores plaintext password)
    syncStaffCredentialToLocalFallback({
      staffId: enrichedCreatedStaff.id,
      name: enrichedCreatedStaff.name,
      email: enrichedCreatedStaff.email,
      phone: enrichedCreatedStaff.phone,
      roles: enrichedCreatedStaff.roles || [enrichedCreatedStaff.role],
      isOwner: false,
      businessId: business.id,
      businessName: business.name,
      password: payload.password,
      active: true,
      mustChangePassword: enrichedCreatedStaff.mustChangePassword,
      permissionOverrides: enrichedCreatedStaff.permissionOverrides,
    });

    setStaff((prev) => [...prev, enrichedCreatedStaff]);
    logActivity(
      `Created Staff Member: ${enrichedCreatedStaff.name}`,
      `Roles: ${roles.join(' + ')} | Branch(es): ${assignedBranchCodes.join(', ')} | Phone: +91 ${cleanPhone}`
    );
    recordSensitiveStaffAudit(
      'staff_created',
      'STAFF_MEMBER_CREATED',
      `Created staff member "${enrichedCreatedStaff.name}" (+91 ${cleanPhone}) with roles [${roles.join(', ')}] assigned to branch(es): [${assignedBranchCodes.join(', ')}].`,
      enrichedCreatedStaff.id,
      enrichedCreatedStaff.name
    );

    return { success: true, staff: enrichedCreatedStaff };
  };

  const updateStaffRolesAndPermissions = async (
    targetStaffId: string,
    updates: {
      roles?: StaffRole[];
      permissionOverrides?: StaffPermissionOverrides;
      name?: string;
      phone?: string;
      email?: string;
      designation?: string;
      notes?: string;
      avatarUrl?: string;
      branchAssignmentMode?: 'single' | 'multiple' | 'all';
      primaryBranchId?: string;
      primaryBranchCode?: string;
      primaryBranchName?: string;
      assignedBranchIds?: string[];
      assignedBranchCodes?: string[];
      assignedBranchNames?: string[];
    }
  ): Promise<{ success: boolean; staff?: Staff; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return {
        success: false,
        error: 'Only the Business Owner can modify staff roles, branch assignments, or granular permissions.',
      };
    }

    const target = staff.find((s) => s.id === targetStaffId);
    if (!target) {
      return { success: false, error: 'Staff member not found.' };
    }

    if (!target.isOwner && updates.roles?.includes('owner')) {
      return {
        success: false,
        error: 'The Owner role cannot be assigned to an employee without Ownership Transfer.',
      };
    }

    if (!target.isOwner && updates.assignedBranchIds !== undefined && updates.assignedBranchIds.length === 0) {
      return {
        success: false,
        error: 'Branch assignment is mandatory. Please select at least one branch where this staff member will work.',
      };
    }

    await safeApiJsonFetch('/api/staff/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        targetStaffId,
        ...updates,
      }),
    });

    const isOwn = Boolean(target.isOwner || target.role === 'owner');
    const nextRoles = isOwn
      ? (['owner'] as StaffRole[])
      : normalizeStaffRoles(
          updates.roles?.[0] || target.role,
          updates.roles || target.roles,
          false
        );
    const nextOverrides = isOwn
      ? {}
      : updates.permissionOverrides !== undefined
      ? updates.permissionOverrides
      : target.permissionOverrides;

    const matrix = calculateEffectivePermissions(
      nextRoles,
      nextOverrides,
      isOwn,
      tenantRoleTemplates
    );

    const nextAssignedIds = isOwn
      ? branches.map((b) => b.branchId)
      : updates.assignedBranchIds || target.assignedBranchIds || [activeBranch.branchId];
    const resolvedAssignedBranches = nextAssignedIds
      .map((id) => branches.find((b) => b.branchId === id || b.branchCode === id))
      .filter((b): b is BranchRecord => Boolean(b));
    const nextAssignedCodes =
      updates.assignedBranchCodes ||
      (resolvedAssignedBranches.length > 0
        ? resolvedAssignedBranches.map((b) => b.branchCode)
        : target.assignedBranchCodes || [activeBranch.branchCode]);
    const nextAssignedNames =
      updates.assignedBranchNames ||
      (resolvedAssignedBranches.length > 0
        ? resolvedAssignedBranches.map((b) => b.branchName)
        : target.assignedBranchNames || [activeBranch.branchName]);

    const updatedStaff: Staff = {
      ...target,
      name: updates.name !== undefined ? updates.name.trim() : target.name,
      phone:
        updates.phone !== undefined
          ? updates.phone.replace(/\D/g, '').slice(-10)
          : target.phone,
      email: updates.email !== undefined ? updates.email.trim() : target.email,
      designation:
        updates.designation !== undefined ? updates.designation.trim() : target.designation,
      notes: updates.notes !== undefined ? updates.notes.trim() : target.notes,
      avatarUrl: updates.avatarUrl !== undefined ? updates.avatarUrl : target.avatarUrl,
      isOwner: isOwn,
      role: nextRoles[0],
      roles: nextRoles,
      permissionOverrides: nextOverrides,
      permissions: matrixToLegacyPermissions(matrix, isOwn),
      branchAssignmentMode: isOwn
        ? 'all'
        : updates.branchAssignmentMode ||
          (nextAssignedIds.length > 1 ? 'multiple' : 'single'),
      primaryBranchId: updates.primaryBranchId || nextAssignedIds[0] || target.primaryBranchId,
      primaryBranchCode: updates.primaryBranchCode || nextAssignedCodes[0] || target.primaryBranchCode,
      primaryBranchName: updates.primaryBranchName || nextAssignedNames[0] || target.primaryBranchName,
      assignedBranchIds: nextAssignedIds,
      assignedBranchCodes: nextAssignedCodes,
      assignedBranchNames: nextAssignedNames,
    };

    setStaff((prev) => prev.map((s) => (s.id === targetStaffId ? updatedStaff : s)));

    syncStaffCredentialToLocalFallback({
      staffId: updatedStaff.id,
      name: updatedStaff.name,
      email: updatedStaff.email,
      phone: updatedStaff.phone,
      roles: nextRoles,
      isOwner: isOwn,
      businessId: business.id,
      businessName: business.name,
      active: updatedStaff.active,
      permissionOverrides: nextOverrides,
    });

    if (updates.roles) {
      recordSensitiveStaffAudit(
        'role_changed',
        'STAFF_ROLES_UPDATED',
        `Updated roles for ${updatedStaff.name} to [${nextRoles.join(', ')}].`,
        updatedStaff.id,
        updatedStaff.name
      );
    }
    if (updates.assignedBranchIds !== undefined) {
      recordSensitiveStaffAudit(
        'permission_changed',
        'STAFF_BRANCH_ASSIGNMENT_UPDATED',
        `Updated branch assignments for ${updatedStaff.name} to [${nextAssignedCodes.join(', ')}].`,
        updatedStaff.id,
        updatedStaff.name
      );
    }
    if (updates.permissionOverrides !== undefined) {
      recordSensitiveStaffAudit(
        'permission_changed',
        'GRANULAR_PERMISSIONS_SAVED',
        `Saved custom granular permissions for ${updatedStaff.name}.`,
        updatedStaff.id,
        updatedStaff.name
      );
    }

    return { success: true, staff: updatedStaff };
  };

  const toggleStaffActiveStatus = async (
    targetStaffId: string,
    active: boolean
  ): Promise<{ success: boolean; staff?: Staff; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return {
        success: false,
        error: 'Only the Business Owner can activate or deactivate staff accounts.',
      };
    }

    const target = staff.find((s) => s.id === targetStaffId);
    if (!target) {
      return { success: false, error: 'Staff member not found.' };
    }
    if ((target.isOwner || target.role === 'owner') && !active) {
      return { success: false, error: 'The Business Owner account cannot be deactivated.' };
    }

    await safeApiJsonFetch('/api/staff/status', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        targetStaffId,
        active,
      }),
    });

    const updatedStaff: Staff = {
      ...target,
      active,
      sessionVersion: !active ? (target.sessionVersion || 1) + 1 : target.sessionVersion || 1,
    };

    setStaff((prev) => prev.map((s) => (s.id === targetStaffId ? updatedStaff : s)));
    syncStaffCredentialToLocalFallback({
      staffId: updatedStaff.id,
      name: updatedStaff.name,
      email: updatedStaff.email,
      phone: updatedStaff.phone,
      roles: updatedStaff.roles || [updatedStaff.role],
      isOwner: Boolean(updatedStaff.isOwner),
      businessId: business.id,
      businessName: business.name,
      active,
    });

    recordSensitiveStaffAudit(
      'status_changed',
      active ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
      `${active ? 'Activated' : 'Deactivated'} staff account for ${updatedStaff.name}.`,
      updatedStaff.id,
      updatedStaff.name
    );

    return { success: true, staff: updatedStaff };
  };

  const resetStaffPasswordByOwner = async (
    targetStaffId: string,
    newTemporaryPassword: string,
    requireChangeOnNextLogin = true
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return { success: false, error: 'Only the Business Owner can reset staff passwords.' };
    }
    if (!newTemporaryPassword || newTemporaryPassword.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }

    const target = staff.find((s) => s.id === targetStaffId);
    if (!target) {
      return { success: false, error: 'Staff member not found.' };
    }

    await safeApiJsonFetch('/api/staff/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        targetStaffId,
        newTemporaryPassword,
        requireChangeOnNextLogin,
      }),
    });

    setStaff((prev) =>
      prev.map((s) =>
        s.id === targetStaffId
          ? {
              ...s,
              mustChangePassword: requireChangeOnNextLogin,
              sessionVersion: (s.sessionVersion || 1) + 1,
            }
          : s
      )
    );

    syncStaffCredentialToLocalFallback({
      staffId: target.id,
      name: target.name,
      email: target.email,
      phone: target.phone,
      roles: target.roles || [target.role],
      isOwner: Boolean(target.isOwner),
      businessId: business.id,
      businessName: business.name,
      password: newTemporaryPassword,
      active: target.active,
      mustChangePassword: requireChangeOnNextLogin,
    });

    recordSensitiveStaffAudit(
      'password_reset',
      'OWNER_PASSWORD_RESET',
      `Reset login password for ${target.name} and revoked old sessions.`,
      target.id,
      target.name
    );

    return { success: true };
  };

  const revokeStaffActiveSessions = async (
    targetStaffId: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return { success: false, error: 'Only the Business Owner can revoke staff sessions.' };
    }

    const target = staff.find((s) => s.id === targetStaffId);
    if (!target) {
      return { success: false, error: 'Staff member not found.' };
    }

    await safeApiJsonFetch('/api/staff/revoke-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        targetStaffId,
      }),
    });

    const nextVer = (target.sessionVersion || 1) + 1;
    setStaff((prev) =>
      prev.map((s) => (s.id === targetStaffId ? { ...s, sessionVersion: nextVer } : s))
    );

    recordSensitiveStaffAudit(
      'session_revoked',
      'STAFF_SESSIONS_REVOKED',
      `Revoked all active sessions for ${target.name} (Session v${nextVer}).`,
      target.id,
      target.name
    );

    return { success: true };
  };

  const removeStaffMemberAccess = async (
    targetStaffId: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return { success: false, error: 'Only the Business Owner can remove staff access.' };
    }

    const target = staff.find((s) => s.id === targetStaffId);
    if (!target) {
      return { success: false, error: 'Staff member not found.' };
    }
    if (target.isOwner || target.role === 'owner') {
      return { success: false, error: 'The Business Owner cannot be removed from their own business.' };
    }

    await safeApiJsonFetch('/api/staff/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        targetStaffId,
      }),
    });

    // Soft-remove staff access from active staff roster while preserving all historical invoices, sales, stock logs, and audit trails
    setStaff((prev) => prev.filter((s) => s.id !== targetStaffId));
    syncStaffCredentialToLocalFallback({
      staffId: target.id,
      name: target.name,
      email: target.email,
      phone: target.phone,
      roles: target.roles || [target.role],
      isOwner: false,
      businessId: business.id,
      businessName: business.name,
      active: false,
    });

    recordSensitiveStaffAudit(
      'staff_removed',
      'STAFF_ACCESS_REMOVED',
      `Removed business access for ${target.name} (+91 ${target.phone}). Historical invoices, sales, stock logs, and audit trails created by this staff member remain intact.`,
      target.id,
      target.name
    );

    return { success: true };
  };

  const transferBusinessOwnership = async (
    targetStaffId: string,
    confirmationPhrase: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return { success: false, error: 'Only the current Business Owner can transfer ownership.' };
    }
    if (confirmationPhrase !== 'TRANSFER OWNERSHIP') {
      return {
        success: false,
        error: 'Please type "TRANSFER OWNERSHIP" to confirm ownership transfer.',
      };
    }

    const target = staff.find((s) => s.id === targetStaffId && s.active);
    if (!target) {
      return { success: false, error: 'Target staff member must be an active staff account.' };
    }

    await safeApiJsonFetch('/api/staff/transfer-ownership', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        currentOwnerStaffId: currentStaff.id,
        targetStaffId,
        confirmationPhrase,
      }),
    });

    const ownerMatrix = calculateEffectivePermissions(['owner'], {}, true);
    const mgrMatrix = calculateEffectivePermissions(['manager', 'accountant'], {}, false);

    setStaff((prev) =>
      prev.map((s) => {
        if (s.id === targetStaffId) {
          return {
            ...s,
            isOwner: true,
            role: 'owner',
            roles: ['owner'],
            permissionOverrides: {},
            permissions: matrixToLegacyPermissions(ownerMatrix, true),
          };
        }
        if (s.id === currentStaff.id) {
          return {
            ...s,
            isOwner: false,
            role: 'manager',
            roles: ['manager', 'accountant'],
            permissions: matrixToLegacyPermissions(mgrMatrix, false),
          };
        }
        return s;
      })
    );

    updateBusiness({ ownerName: target.name });
    recordSensitiveStaffAudit(
      'ownership_transferred',
      'BUSINESS_OWNERSHIP_TRANSFERRED',
      `Business ownership transferred from ${currentStaff.name} to ${target.name}.`,
      target.id,
      target.name
    );

    return { success: true };
  };

  // 11. Notifications
  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  // 12. Business Switcher & Onboarding
  const updateBusiness = (bData: Partial<Business>) => {
    setBusiness((prev) => {
      const updated = { ...prev, ...bData };
      setAllBusinesses((ab) => ab.map((b) => (b.id === updated.id ? updated : b)));
      return updated;
    });
    logActivity(`Updated Business Profile`, `${business.name}`);
  };

  const switchBusiness = (id: string) => {
    const found = allBusinesses.find((b) => b.id === id);
    if (found) {
      setBusiness(found);
      logActivity(`Switched Business`, `Now viewing ${found.name}`);
    }
  };

  const createNewBusiness = (bData: Omit<Business, 'id' | 'createdAt'>) => {
    const newBiz: Business = {
      ...bData,
      id: 'biz_' + Date.now(),
      createdAt: new Date().toISOString(),
    };
    setAllBusinesses((prev) => [...prev, newBiz]);
    setBusiness(newBiz);
    logActivity(`Created New Business`, `${newBiz.name}`);
  };

  // 13. SMTP / Gmail Service Settings
  const defaultSmtp: SmtpSettings = useMemo(() => ({
    enabled: true,
    host: 'smtp.gmail.com',
    port: 465,
    email: business.email || 'apexretail.mumbai@gmail.com',
    appPassword: '',
    senderName: business.name || 'VYAPARRISE Business',
    secure: true,
  }), [business.email, business.name]);

  const smtpSettings: SmtpSettings = business.smtpSettings || defaultSmtp;

  const updateSmtpSettings = (settings: Partial<SmtpSettings>) => {
    const updatedSmtp: SmtpSettings = {
      ...smtpSettings,
      ...settings,
    };
    updateBusiness({
      smtpSettings: updatedSmtp,
    });
    logActivity('Updated Email / SMTP Settings', `Email: ${updatedSmtp.email} | Host: ${updatedSmtp.host}`);
  };

  // Reset to Demo Data
  const resetToDemoData = () => {
    setBusiness(INITIAL_BUSINESS);
    setAllBusinesses([INITIAL_BUSINESS]);
    setProducts(INITIAL_PRODUCTS);
    setCustomers(INITIAL_CUSTOMERS);
    setSuppliers(INITIAL_SUPPLIERS);
    setInvoices(INITIAL_INVOICES);
    setPurchases(INITIAL_PURCHASES);
    setKhata(INITIAL_KHATA);
    setExpenses(INITIAL_EXPENSES);
    setStaff(INITIAL_STAFF);
    setCurrentStaff(INITIAL_STAFF[0]);
    setNotifications(INITIAL_NOTIFICATIONS);
    setActivityLogs(INITIAL_ACTIVITY_LOGS);
    setStockMovements([]);
    localStorage.clear();
    logActivity(`Reset Demo Store`, `Re-initialized sample Indian business data.`);
  };

  // Export / Import
  const exportDataJson = () => {
    const exportObject = {
      version: '1.0',
      exportedAt: new Date().toISOString(),
      business,
      allBusinesses,
      products,
      customers,
      suppliers,
      invoices,
      purchases,
      khata,
      expenses,
      staff,
      stockMovements,
    };
    return JSON.stringify(exportObject, null, 2);
  };

  const importDataJson = (jsonStr: string): boolean => {
    try {
      const parsed = JSON.parse(jsonStr);
      if (parsed.business && parsed.products) {
        setBusiness(parsed.business);
        if (parsed.allBusinesses) setAllBusinesses(parsed.allBusinesses);
        if (parsed.products) setProducts(parsed.products);
        if (parsed.customers) setCustomers(parsed.customers);
        if (parsed.suppliers) setSuppliers(parsed.suppliers);
        if (parsed.invoices) setInvoices(parsed.invoices);
        if (parsed.purchases) setPurchases(parsed.purchases);
        if (parsed.khata) setKhata(parsed.khata);
        if (parsed.expenses) setExpenses(parsed.expenses);
        if (parsed.staff) setStaff(parsed.staff);
        logActivity(`Imported Business Backup`, `Successfully restored data from JSON.`);
        return true;
      }
    } catch (err) {
      console.error('Import error:', err);
    }
    return false;
  };

  // --- COMPUTED ANALYTICS ---
  const analytics = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const currentMonthStr = todayStr.substring(0, 7); // YYYY-MM

    // Filter valid (non-cancelled) invoices
    const validInvoices = invoices.filter((i) => i.paymentStatus !== 'cancelled');

    // Sales today & yesterday
    const todayInvoices = validInvoices.filter((i) => i.invoiceDate.startsWith(todayStr));
    const yesterdayInvoices = validInvoices.filter((i) => i.invoiceDate.startsWith(yesterday));
    const monthInvoices = validInvoices.filter((i) => i.invoiceDate.startsWith(currentMonthStr));

    const salesToday = todayInvoices.reduce((sum, i) => sum + i.grandTotal, 0);
    const salesYesterday = yesterdayInvoices.reduce((sum, i) => sum + i.grandTotal, 0);
    const salesTodayChangePct =
      salesYesterday > 0 ? Math.round(((salesToday - salesYesterday) / salesYesterday) * 100) : 0;

    const salesThisMonth = monthInvoices.reduce((sum, i) => sum + i.grandTotal, 0);
    const ordersToday = todayInvoices.length;
    const ordersThisMonth = monthInvoices.length;

    // Estimated profit: (selling price - purchase cost - item discount)
    let estimatedProfitThisMonth = 0;
    monthInvoices.forEach((inv) => {
      inv.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const costPrice = prod ? prod.purchasePrice : item.price * 0.6;
        const grossMargin = (item.price - costPrice) * item.quantity - item.discountAmount;
        estimatedProfitThisMonth += grossMargin;
      });
    });

    let estimatedProfitToday = 0;
    todayInvoices.forEach((inv) => {
      inv.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const costPrice = prod ? prod.purchasePrice : item.price * 0.6;
        estimatedProfitToday += (item.price - costPrice) * item.quantity - item.discountAmount;
      });
    });

    // Expenses this month
    const expensesThisMonth = expenses
      .filter((e) => e.date.startsWith(currentMonthStr))
      .reduce((sum, e) => sum + e.amount, 0);

    // Dues
    const pendingPayments = customers.reduce((sum, c) => sum + (c.outstandingBalance || 0), 0);
    const supplierDues = suppliers.reduce((sum, s) => sum + (s.outstandingBalance || 0), 0);

    // Stock
    const totalStockValue = products.reduce((sum, p) => sum + p.stock * p.purchasePrice, 0);
    const lowStockProducts = products.filter((p) => p.stock > 0 && p.stock <= p.minStockLevel);
    const lowStockCount = lowStockProducts.length;
    const outOfStockCount = products.filter((p) => p.stock === 0).length;

    // Sales trend past 7 days
    const salesTrend7D = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(Date.now() - (6 - idx) * 86400000);
      const dStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' });
      const daySales = validInvoices
        .filter((i) => i.invoiceDate.startsWith(dStr))
        .reduce((sum, i) => sum + i.grandTotal, 0);
      return { date: dStr, label: dayLabel, amount: daySales };
    });

    // Payment breakdown
    const paymentMap: Record<string, { amount: number; count: number }> = {
      cash: { amount: 0, count: 0 },
      upi: { amount: 0, count: 0 },
      card: { amount: 0, count: 0 },
      bank_transfer: { amount: 0, count: 0 },
      credit: { amount: 0, count: 0 },
    };

    validInvoices.forEach((inv) => {
      const method = inv.paymentMethod || 'cash';
      if (!paymentMap[method]) paymentMap[method] = { amount: 0, count: 0 };
      paymentMap[method].amount += inv.amountPaid || inv.grandTotal;
      paymentMap[method].count += 1;
    });

    const paymentBreakdown = [
      { method: 'upi', label: 'UPI / QR', amount: paymentMap['upi'].amount, count: paymentMap['upi'].count },
      { method: 'cash', label: 'Cash', amount: paymentMap['cash'].amount, count: paymentMap['cash'].count },
      { method: 'card', label: 'Card / POS', amount: paymentMap['card'].amount, count: paymentMap['card'].count },
      {
        method: 'bank_transfer',
        label: 'Net Banking / NEFT',
        amount: paymentMap['bank_transfer'].amount,
        count: paymentMap['bank_transfer'].count,
      },
      { method: 'credit', label: 'Khata / Credit', amount: paymentMap['credit'].amount, count: paymentMap['credit'].count },
    ];

    // Top selling products
    const productSalesMap: Record<string, { unitsSold: number; revenue: number; name: string; sku: string }> = {};
    validInvoices.forEach((inv) => {
      inv.items.forEach((item) => {
        if (!productSalesMap[item.productId]) {
          productSalesMap[item.productId] = {
            unitsSold: 0,
            revenue: 0,
            name: item.productName,
            sku: item.sku,
          };
        }
        productSalesMap[item.productId].unitsSold += item.quantity;
        productSalesMap[item.productId].revenue += item.total;
      });
    });

    const topProducts = Object.values(productSalesMap)
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);

    // Top customers
    const topCustomers = [...customers].sort((a, b) => b.totalPurchases - a.totalPurchases).slice(0, 5);

    return {
      salesToday,
      salesYesterday,
      salesTodayChangePct,
      salesThisMonth,
      ordersToday,
      ordersThisMonth,
      estimatedProfitToday,
      estimatedProfitThisMonth,
      pendingPayments,
      supplierDues,
      totalStockValue,
      lowStockCount,
      lowStockProducts,
      outOfStockCount,
      expensesThisMonth,
      salesTrend7D,
      paymentBreakdown,
      topProducts,
      topCustomers,
    };
  }, [invoices, products, customers, suppliers, expenses]);

  // =========================================================================
  // BUSINESS DATA MIGRATION & OPENING BALANCES ENGINE
  // =========================================================================
  const [migrationLaunchMode, setMigrationLaunchMode] = useState<
    'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history'
  >('dashboard');

  const [migrationJobs, setMigrationJobs] = useState<MigrationJobRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`vyaparrise_migration_jobs_${business.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [migrationDrafts, setMigrationDrafts] = useState<MigrationDraftRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`vyaparrise_migration_drafts_${business.id}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [openingBalanceEntries, setOpeningBalanceEntries] = useState<ManualOpeningBalanceEntry[]>(
    () => {
      try {
        const saved = localStorage.getItem(`vyaparrise_opening_balances_${business.id}`);
        return saved ? JSON.parse(saved) : [];
      } catch {
        return [];
      }
    }
  );

  // Sync migration state when business changes
  useEffect(() => {
    try {
      const jobsRaw = localStorage.getItem(`vyaparrise_migration_jobs_${business.id}`);
      const draftsRaw = localStorage.getItem(`vyaparrise_migration_drafts_${business.id}`);
      const obRaw = localStorage.getItem(`vyaparrise_opening_balances_${business.id}`);
      setMigrationJobs(jobsRaw ? JSON.parse(jobsRaw) : []);
      setMigrationDrafts(draftsRaw ? JSON.parse(draftsRaw) : []);
      setOpeningBalanceEntries(obRaw ? JSON.parse(obRaw) : []);
    } catch {}

    fetch(`/api/migration/state?businessId=${encodeURIComponent(business.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.success) return;
        if (Array.isArray(data.jobs) && data.jobs.length > 0) {
          setMigrationJobs((prev) => {
            const byId = new Map<string, MigrationJobRecord>();
            prev.forEach((j) => byId.set(j.jobId, j));
            data.jobs.forEach((j: MigrationJobRecord) => byId.set(j.jobId, j));
            return Array.from(byId.values()).sort(
              (a, b) => new Date(b.importedAt).getTime() - new Date(a.importedAt).getTime()
            );
          });
        }
        if (Array.isArray(data.openingBalances) && data.openingBalances.length > 0) {
          setOpeningBalanceEntries((prev) => {
            const byId = new Map<string, ManualOpeningBalanceEntry>();
            prev.forEach((e) => byId.set(e.id, e));
            data.openingBalances.forEach((e: ManualOpeningBalanceEntry) => byId.set(e.id, e));
            return Array.from(byId.values());
          });
        }
      })
      .catch(() => {});
  }, [business.id]);

  useEffect(() => {
    try {
      localStorage.setItem(`vyaparrise_migration_jobs_${business.id}`, JSON.stringify(migrationJobs));
    } catch {}
  }, [migrationJobs, business.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `vyaparrise_migration_drafts_${business.id}`,
        JSON.stringify(migrationDrafts)
      );
    } catch {}
  }, [migrationDrafts, business.id]);

  useEffect(() => {
    try {
      localStorage.setItem(
        `vyaparrise_opening_balances_${business.id}`,
        JSON.stringify(openingBalanceEntries)
      );
    } catch {}
  }, [openingBalanceEntries, business.id]);

  const [additionalWorkSection, setAdditionalWorkSection] =
    useState<AdditionalWorkSection>('overview');

  const openAdditionalWork = useCallback(
    (section: AdditionalWorkSection = 'overview') => {
      setAdditionalWorkSection(section);
      setActiveView('additional_work');
    },
    [setActiveView]
  );

  const openDataMigrationWorkspace = useCallback(
    (mode: 'dashboard' | 'import' | 'opening_balances' | 'templates' | 'history' = 'dashboard') => {
      setMigrationLaunchMode(mode);
      setAdditionalWorkSection('data_migration');
      setActiveView('data_migration');
    },
    [setActiveView]
  );

  const saveMigrationDraft = useCallback(
    async (draft: MigrationDraftRecord) => {
      const cleanDraft: MigrationDraftRecord = {
        ...draft,
        businessId: business.id,
        savedAt: new Date().toISOString(),
        savedBy: currentStaff?.name || business.ownerName || 'Owner',
      };
      setMigrationDrafts((prev) => {
        const filtered = prev.filter((d) => d.draftId !== cleanDraft.draftId);
        return [cleanDraft, ...filtered].slice(0, 12);
      });
      fetch('/api/migration/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-business-id': business.id },
        body: JSON.stringify({ businessId: business.id, draft: cleanDraft }),
      }).catch(() => {});
    },
    [business.id, business.ownerName, currentStaff?.name]
  );

  const deleteMigrationDraft = useCallback(
    async (draftId: string) => {
      setMigrationDrafts((prev) => prev.filter((d) => d.draftId !== draftId));
      fetch(`/api/migration/drafts/${encodeURIComponent(draftId)}?businessId=${encodeURIComponent(business.id)}`, {
        method: 'DELETE',
        headers: { 'x-business-id': business.id },
      }).catch(() => {});
    },
    [business.id]
  );

  const addOpeningBalanceEntry = useCallback(
    async (
      entryInput: Omit<ManualOpeningBalanceEntry, 'id' | 'businessId' | 'createdBy' | 'createdAt'>
    ): Promise<ManualOpeningBalanceEntry> => {
      const nowIso = new Date().toISOString();
      const newEntry: ManualOpeningBalanceEntry = {
        ...entryInput,
        id: `ob_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        businessId: business.id,
        amount: Number(Math.max(0, Number(entryInput.amount || 0)).toFixed(2)),
        createdBy: currentStaff?.name || business.ownerName || 'Owner',
        createdAt: nowIso,
      };

      setOpeningBalanceEntries((prev) => [newEntry, ...prev]);

      // Apply directly to live ledgers / branch stock where applicable
      if (newEntry.entryType === 'customer_receivable') {
        const matchedCust = customers.find(
          (c) =>
            (newEntry.entityId && c.id === newEntry.entityId) ||
            c.name.trim().toLowerCase() === newEntry.accountName.trim().toLowerCase()
        );
        const custId = matchedCust?.id || `cust_ob_${Date.now()}`;
        if (matchedCust) {
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === matchedCust.id
                ? { ...c, outstandingBalance: Number((c.outstandingBalance + newEntry.amount).toFixed(2)) }
                : c
            )
          );
        } else {
          setCustomers((prev) => [
            {
              id: custId,
              businessId: business.id,
              name: newEntry.accountName,
              phone: '',
              creditLimit: 0,
              outstandingBalance: newEntry.amount,
              totalPurchases: 0,
              totalOrdersCount: 0,
              notes: `Opening receivable as on ${newEntry.asOnDate}`,
              createdAt: nowIso,
            },
            ...prev,
          ]);
        }
        setKhata((prev) => [
          {
            id: `kh_ob_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            businessId: business.id,
            partyType: 'customer',
            partyId: custId,
            partyName: newEntry.accountName,
            partyPhone: matchedCust?.phone || '',
            date: newEntry.asOnDate,
            type: 'debit',
            amount: newEntry.amount,
            balanceAfter: Number(((matchedCust?.outstandingBalance || 0) + newEntry.amount).toFixed(2)),
            referenceType: 'manual_credit',
            notes: `Opening Balance as on ${newEntry.asOnDate}${newEntry.notes ? ` — ${newEntry.notes}` : ''}`,
            isOpeningBalance: true,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      } else if (newEntry.entryType === 'supplier_payable') {
        const matchedSup = suppliers.find(
          (s) =>
            (newEntry.entityId && s.id === newEntry.entityId) ||
            s.businessName.trim().toLowerCase() === newEntry.accountName.trim().toLowerCase()
        );
        const supId = matchedSup?.id || `sup_ob_${Date.now()}`;
        if (matchedSup) {
          setSuppliers((prev) =>
            prev.map((s) =>
              s.id === matchedSup.id
                ? { ...s, outstandingBalance: Number((s.outstandingBalance + newEntry.amount).toFixed(2)) }
                : s
            )
          );
        } else {
          setSuppliers((prev) => [
            {
              id: supId,
              businessId: business.id,
              businessName: newEntry.accountName,
              phone: '',
              outstandingBalance: newEntry.amount,
              totalPurchases: 0,
              createdAt: nowIso,
            },
            ...prev,
          ]);
        }
        setKhata((prev) => [
          {
            id: `kh_ob_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            businessId: business.id,
            partyType: 'supplier',
            partyId: supId,
            partyName: newEntry.accountName,
            partyPhone: matchedSup?.phone || '',
            date: newEntry.asOnDate,
            type: 'credit',
            amount: newEntry.amount,
            balanceAfter: Number(((matchedSup?.outstandingBalance || 0) + newEntry.amount).toFixed(2)),
            referenceType: 'manual_credit',
            notes: `Opening Supplier Payable as on ${newEntry.asOnDate}${newEntry.notes ? ` — ${newEntry.notes}` : ''}`,
            isOpeningBalance: true,
            createdAt: nowIso,
          },
          ...prev,
        ]);
      } else if (newEntry.entryType === 'opening_stock' && newEntry.branchId) {
        const qty = Number(newEntry.quantity || 0);
        const prod = products.find(
          (p) =>
            (newEntry.entityId && p.id === newEntry.entityId) ||
            p.name.trim().toLowerCase() === newEntry.accountName.trim().toLowerCase()
        );
        if (prod && qty > 0) {
          setBranchStockMap((prev) => {
            const branchMap = { ...(prev[newEntry.branchId!] || {}) };
            branchMap[prod.id] = qty;
            return { ...prev, [newEntry.branchId!]: branchMap };
          });
          setStockMovements((prev) => [
            {
              id: `sm_ob_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              businessId: business.id,
              companyId: business.id,
              branchId: newEntry.branchId,
              branchCode: newEntry.branchCode,
              branchName: newEntry.branchName,
              productId: prod.id,
              productName: prod.name,
              type: 'opening',
              quantityChange: qty,
              stockBefore: 0,
              stockAfter: qty,
              reason: `Manual Opening Stock as on ${newEntry.asOnDate} (${newEntry.branchCode || ''})`,
              createdBy: newEntry.createdBy,
              createdAt: nowIso,
            },
            ...prev,
          ]);
        }
      }

      if (newEntry.asOnDate && business.openingBalancesCutOffDate !== newEntry.asOnDate) {
        updateBusiness({ openingBalancesCutOffDate: newEntry.asOnDate });
      }

      fetch('/api/migration/opening-balances', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-business-id': business.id },
        body: JSON.stringify({
          businessId: business.id,
          entry: newEntry,
          actorRole: currentStaff?.role || 'owner',
          actorIsOwner: isCurrentStaffOwner,
        }),
      }).catch(() => {});

      FirebaseSyncService.syncOpeningBalanceEntry(business.id, newEntry).catch(() => {});

      return newEntry;
    },
    [
      business.id,
      business.ownerName,
      business.openingBalancesCutOffDate,
      currentStaff?.name,
      currentStaff?.role,
      customers,
      suppliers,
      products,
      isCurrentStaffOwner,
      updateBusiness,
    ]
  );

  const deleteOpeningBalanceEntry = useCallback(
    async (entryId: string) => {
      setOpeningBalanceEntries((prev) => prev.filter((e) => e.id !== entryId));
      fetch(
        `/api/migration/opening-balances/${encodeURIComponent(entryId)}?businessId=${encodeURIComponent(business.id)}`,
        {
          method: 'DELETE',
          headers: { 'x-business-id': business.id },
        }
      ).catch(() => {});
    },
    [business.id]
  );

  const commitMigrationRows = useCallback(
    async (params: {
      category: MigrationCategoryId;
      migrationMode: MigrationMode;
      cutOffDate: string;
      originalFileName: string;
      fileSize: number;
      validatedRows: ValidatedMigrationRow[];
      duplicatePolicy: DuplicatePolicy;
      selectedBranchId?: string;
      idempotencyKey: string;
      sessionId?: string;
      fileContentHash?: string;
      selectedSheet?: string;
      retryJobId?: string;
      onProgress?: (pct: number, batchIdx: number, totalBatches: number) => void;
    }): Promise<MigrationJobRecord> => {
      const cfg = getMigrationCategoryConfig(params.category);
      const nowIso = new Date().toISOString();
      const jobId =
        params.retryJobId ||
        `mig_${params.category}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const selectedBranchObj = branches.find((b) => b.branchId === params.selectedBranchId);

      // Idempotency guard: prevent duplicate execution of the exact same job key
      const existingJob = migrationJobs.find((j) => j.idempotencyKey === params.idempotencyKey);
      if (existingJob && !params.retryJobId && existingJob.status === 'completed') {
        return existingJob;
      }

      const alreadyProcessedRows = new Set<number>(existingJob?.processedRowNumbers || []);
      let importedCount = 0;
      let updatedCount = 0;
      let skippedCount = 0;
      let failedCount = 0;
      let duplicateCount = 0;
      const importedEntityIds: string[] = [];
      const importedRecords: ImportedRecordSummary[] = [];
      let totalAmountPaise = 0;
      let totalReceivablesPaise = 0;
      let totalPayablesPaise = 0;
      let totalQuantitySum = 0;
      const processedRowNumbers: number[] = Array.from(alreadyProcessedRows);
      const failedRows: MigrationJobRecord['failedRows'] = [];

      // Partition rows into actionable vs skipped/failed
      const eligibleRows: ValidatedMigrationRow[] = [];
      for (const r of params.validatedRows) {
        if (r.isExcluded) {
          skippedCount++;
          continue;
        }
        if (alreadyProcessedRows.has(r.excelRowNumber)) {
          skippedCount++;
          continue;
        }
        if (r.duplicate.isDuplicate) duplicateCount++;

        if (r.status === 'error' || r.hasFinancialMismatch) {
          failedCount++;
          const errIssues = r.issues.filter((i) => i.severity === 'error');
          failedRows.push({
            excelRowNumber: r.excelRowNumber,
            rawRow: r.rawRow,
            errorMessage:
              errIssues.length > 0
                ? errIssues.map((i) => `${i.fieldLabel}: ${i.problem}`).join(' | ')
                : 'Financial value mismatch detected between original Excel and parsed value.',
            suggestedFix:
              errIssues.length > 0
                ? errIssues.map((i) => i.suggestedCorrection).join(' | ')
                : 'Edit this row in Preview to confirm the exact amount before importing.',
          });
          continue;
        }

        const shouldSkipDup =
          r.duplicate.isDuplicate &&
          (r.duplicate.manualResolution === 'skip' ||
            (!r.duplicate.manualResolution &&
              (params.duplicatePolicy === 'skip' || !r.duplicate.allowSafeUpdate)));

        if (shouldSkipDup) {
          skippedCount++;
          continue;
        }

        eligibleRows.push(r);
      }

      const BATCH_SIZE = 50;
      const totalBatches = Math.max(1, Math.ceil(eligibleRows.length / BATCH_SIZE));

      // Working copies for fast batch mutation
      const nextCustomers = [...customers];
      const nextSuppliers = [...suppliers];
      const nextProducts = [...products];
      const nextInvoices = [...invoices];
      const nextPurchases = [...purchases];
      const nextExpenses = [...expenses];
      const nextKhata = [...khata];
      const nextStockMovements = [...stockMovements];
      const nextBranchStock: Record<string, Record<string, number>> = {};
      Object.entries(branchStockMap).forEach(([bId, pMap]) => {
        nextBranchStock[bId] = { ...pMap };
      });
      const nextOpeningBalances = [...openingBalanceEntries];

      // Group rows for multi-item invoices/purchases, otherwise process in 50-row chunks
      if (params.category === 'sales_bills') {
        const grouped = new Map<string, ValidatedMigrationRow[]>();
        eligibleRows.forEach((r) => {
          const gk = r.groupKey || `INV-${r.excelRowNumber}`;
          const arr = grouped.get(gk) || [];
          arr.push(r);
          grouped.set(gk, arr);
        });
        const entries = Array.from(grouped.entries());
        const invBatches = Math.max(1, Math.ceil(entries.length / BATCH_SIZE));

        for (let bIdx = 0; bIdx < invBatches; bIdx++) {
          const slice = entries.slice(bIdx * BATCH_SIZE, (bIdx + 1) * BATCH_SIZE);
          for (const [, groupRows] of slice) {
            const firstRow = groupRows[0];
            const head = firstRow.normalized;
            const invNo = String(head.invoiceNo).trim();
            const invDate = String(head.invoiceDate || params.cutOffDate);
            const custName = String(head.customerName || 'Walk-in Customer').trim();
            const custGstin = String(head.customerGstin || '').trim();
            const wasCorrected = groupRows.some((gr) => Object.keys(gr.editedFields || {}).length > 0);

            let cust = nextCustomers.find(
              (c) =>
                (custGstin && c.gstin?.toUpperCase() === custGstin.toUpperCase()) ||
                c.name.trim().toLowerCase() === custName.toLowerCase()
            );
            if (!cust) {
              cust = {
                id: `cust_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                businessId: business.id,
                name: custName,
                phone: '',
                gstin: custGstin || undefined,
                address: String(head.customerAddress || '') || undefined,
                creditLimit: 0,
                outstandingBalance: 0,
                totalPurchases: 0,
                totalOrdersCount: 0,
                createdAt: nowIso,
              };
              nextCustomers.unshift(cust);
            }

            const items = groupRows.map((gr, lineIdx) => {
              const n = gr.normalized;
              const qty = Number(n.quantity || 1);
              const rate = Number(n.rate || 0);
              const disc = Number(n.discount || 0);
              const grossAmt = fromPaise(Math.round(qty * toPaise(rate)));
              const taxable = gr.explicitFields?.taxableAmount
                ? Number(n.taxableAmount || 0)
                : Math.max(0, subMoney(grossAmt, disc));
              const cgst = Number(n.cgst || 0);
              const sgst = Number(n.sgst || 0);
              const igst = Number(n.igst || 0);
              const lineTotal = addMoney(taxable, addMoney(cgst, addMoney(sgst, igst)));
              const prod = nextProducts.find(
                (p) =>
                  (n.productSku && p.sku.toUpperCase() === String(n.productSku).toUpperCase()) ||
                  p.name.toLowerCase() === String(n.productName || '').toLowerCase()
              );
              return {
                id: `item_${jobId}_${lineIdx}_${Math.random().toString(36).slice(2, 5)}`,
                productId: prod?.id || `hist_prod_${lineIdx}`,
                productName: String(n.productName || prod?.name || 'Historical Item'),
                sku: String(n.productSku || prod?.sku || 'HIST-SKU'),
                hsn: String(n.hsn || prod?.hsnCode || ''),
                quantity: qty,
                unit: String(n.unit || prod?.unit || 'PCS'),
                price: rate,
                mrp: prod?.mrp || 0,
                grossAmount: grossAmt,
                discountPercent: grossAmt > 0 ? Number(((disc / grossAmt) * 100).toFixed(2)) : 0,
                discountAmount: disc,
                taxableAmount: taxable,
                gstRate: Number(n.gstRate || 0),
                cgstAmount: cgst,
                sgstAmount: sgst,
                igstAmount: igst,
                total: lineTotal,
              };
            });

            const subtotal = fromPaise(items.reduce((s, it) => s + toPaise(it.grossAmount || 0), 0));
            const discountTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.discountAmount || 0), 0));
            const taxableTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.taxableAmount || 0), 0));
            const cgstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.cgstAmount || 0), 0));
            const sgstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.sgstAmount || 0), 0));
            const igstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.igstAmount || 0), 0));
            const computedGrand = addMoney(taxableTotal, addMoney(cgstTotal, addMoney(sgstTotal, igstTotal)));
            const grandTotal =
              groupRows.length === 1 && firstRow.explicitFields?.invoiceTotal
                ? Number(head.invoiceTotal || 0)
                : computedGrand > 0
                  ? computedGrand
                  : Number(head.invoiceTotal || 0);
            const amountPaid = Math.min(grandTotal, Math.max(0, Number(head.amountPaid || 0)));
            const balanceDue = firstRow.explicitFields?.outstandingAmount
              ? Number(head.outstandingAmount || 0)
              : Math.max(0, subMoney(grandTotal, amountPaid));
            const paymentStatus: Invoice['paymentStatus'] =
              head.invoiceStatus && ['paid', 'partially_paid', 'pending', 'cancelled'].includes(String(head.invoiceStatus).toLowerCase())
                ? (String(head.invoiceStatus).toLowerCase() as Invoice['paymentStatus'])
                : balanceDue <= 0.01
                  ? 'paid'
                  : amountPaid > 0
                    ? 'partially_paid'
                    : 'pending';

            const invId = `inv_hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const newInvoice: Invoice = {
              id: invId,
              businessId: business.id,
              invoiceNo: invNo,
              invoiceType: cgstTotal + sgstTotal + igstTotal > 0 ? 'tax_invoice' : 'commercial_invoice',
              invoiceDate: invDate,
              dueDate: String(head.dueDate || invDate),
              customerId: cust.id,
              customerName: cust.name,
              customerPhone: cust.phone,
              customerGstin: custGstin || cust.gstin,
              customerAddress: String(head.customerAddress || cust.address || ''),
              items,
              subtotal,
              discount: discountTotal,
              taxableAmount: taxableTotal,
              isInterState: igstTotal > 0,
              cgstAmount: cgstTotal,
              sgstAmount: sgstTotal,
              igstAmount: igstTotal,
              roundOff: subMoney(grandTotal, computedGrand),
              grandTotal,
              paymentStatus,
              paymentMethod: (['cash', 'upi', 'card', 'bank_transfer', 'credit'].includes(String(head.paymentMode || '').toLowerCase())
                ? String(head.paymentMode).toLowerCase()
                : balanceDue > 0
                  ? 'credit'
                  : 'cash') as PaymentMethod,
              amountPaid,
              balanceDue,
              notes: `[Historical Import] ${head.notes ? String(head.notes) : `Migrated via ${params.originalFileName}`}`,
              createdByName: currentStaff?.name || business.ownerName || 'Owner',
              createdAt: nowIso,
              isHistoricalImport: true,
              migrationJobId: jobId,
            };

            nextInvoices.unshift(newInvoice);
            cust.totalPurchases = addMoney(cust.totalPurchases, grandTotal);
            cust.totalOrdersCount += 1;
            if (balanceDue > 0) {
              cust.outstandingBalance = addMoney(cust.outstandingBalance, balanceDue);
            }
            importedEntityIds.push(invId);
            totalAmountPaise += toPaise(grandTotal);
            if (balanceDue > 0) totalReceivablesPaise += toPaise(balanceDue);
            importedRecords.push({
              entityId: invId,
              excelRowNumber: firstRow.excelRowNumber,
              sheetName: firstRow.sheetName || params.selectedSheet || 'Data',
              action: 'imported',
              wasUserCorrected: wasCorrected,
              primaryLabel: invNo,
              secondaryLabel: cust.name,
              date: invDate,
              totalAmount: grandTotal,
              paidAmount: amountPaid,
              balanceAmount: balanceDue,
              extraNotes: `${items.length} item${items.length > 1 ? 's' : ''}`,
            });
            groupRows.forEach((gr) => processedRowNumbers.push(gr.excelRowNumber));
            importedCount++;
          }
          params.onProgress?.(Math.round(((bIdx + 1) / invBatches) * 90), bIdx + 1, invBatches);
          await new Promise((res) => setTimeout(res, 15));
        }
      } else if (params.category === 'purchase_bills') {
        const grouped = new Map<string, ValidatedMigrationRow[]>();
        eligibleRows.forEach((r) => {
          const gk = r.groupKey || `PUR-${r.excelRowNumber}`;
          const arr = grouped.get(gk) || [];
          arr.push(r);
          grouped.set(gk, arr);
        });
        const entries = Array.from(grouped.entries());
        const purBatches = Math.max(1, Math.ceil(entries.length / BATCH_SIZE));

        for (let bIdx = 0; bIdx < purBatches; bIdx++) {
          const slice = entries.slice(bIdx * BATCH_SIZE, (bIdx + 1) * BATCH_SIZE);
          for (const [, groupRows] of slice) {
            const firstRow = groupRows[0];
            const head = firstRow.normalized;
            const branchId = firstRow.resolvedBranchId || params.selectedBranchId || activeBranch?.branchId || 'br_kan_001';
            const branchObj = branches.find((b) => b.branchId === branchId);
            const branchCode = firstRow.resolvedBranchCode || branchObj?.branchCode || 'KAN-001';
            const branchName = firstRow.resolvedBranchName || branchObj?.branchName || 'Main Branch';
            const wasCorrected = groupRows.some((gr) => Object.keys(gr.editedFields || {}).length > 0);

            const supName = String(head.supplierName || 'Historical Supplier').trim();
            const supGstin = String(head.supplierGstin || '').trim();
            let sup = nextSuppliers.find(
              (s) =>
                (supGstin && s.gstin?.toUpperCase() === supGstin.toUpperCase()) ||
                s.businessName.trim().toLowerCase() === supName.toLowerCase()
            );
            if (!sup) {
              sup = {
                id: `sup_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                businessId: business.id,
                businessName: supName,
                phone: '',
                gstin: supGstin || undefined,
                outstandingBalance: 0,
                totalPurchases: 0,
                createdAt: nowIso,
              };
              nextSuppliers.unshift(sup);
            }

            if (!nextBranchStock[branchId]) nextBranchStock[branchId] = {};

            const items = groupRows.map((gr, lineIdx) => {
              const n = gr.normalized;
              const qty = Number(n.quantity || 1);
              const rate = Number(n.purchaseRate || 0);
              const disc = Number(n.discount || 0);
              const grossAmt = fromPaise(Math.round(qty * toPaise(rate)));
              const taxable = gr.explicitFields?.taxableAmount
                ? Number(n.taxableAmount || 0)
                : Math.max(0, subMoney(grossAmt, disc));
              const cgst = Number(n.cgst || 0);
              const sgst = Number(n.sgst || 0);
              const igst = Number(n.igst || 0);
              const taxAmt = addMoney(cgst, addMoney(sgst, igst));
              const lineTotal = addMoney(taxable, taxAmt);

              let prod = nextProducts.find(
                (p) =>
                  (n.productSku && p.sku.toUpperCase() === String(n.productSku).toUpperCase()) ||
                  p.name.toLowerCase() === String(n.productName || '').toLowerCase()
              );
              if (!prod) {
                // Zero-invention rule: never fabricate sellingPrice or mrp when not provided in Excel
                prod = {
                  id: `prod_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  businessId: business.id,
                  name: String(n.productName || `Item ${lineIdx + 1}`),
                  sku: String(n.productSku || `SKU-${Date.now().toString().slice(-5)}-${lineIdx}`),
                  barcode: '',
                  category: 'General',
                  unit: 'PCS',
                  purchasePrice: rate,
                  sellingPrice: 0,
                  mrp: 0,
                  stock: 0,
                  openingStock: 0,
                  minStockLevel: 5,
                  gstRate: Number(n.gstRate || 0),
                  hsnCode: String(n.hsn || ''),
                  images: [],
                  status: 'in_stock',
                  createdAt: nowIso,
                  updatedAt: nowIso,
                };
                nextProducts.unshift(prod);
              }

              // Strictly update ONLY the mapped branch's stock ledger
              const beforeQty = Number(nextBranchStock[branchId][prod.id] || 0);
              const afterQty = beforeQty + qty;
              nextBranchStock[branchId][prod.id] = afterQty;
              nextStockMovements.unshift({
                id: `sm_pur_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                businessId: business.id,
                companyId: business.id,
                branchId,
                branchCode,
                branchName,
                productId: prod.id,
                productName: prod.name,
                type: 'purchased',
                quantityChange: qty,
                stockBefore: beforeQty,
                stockAfter: afterQty,
                reason: `Historical Purchase Bill ${head.supplierInvoiceNo || head.purchaseRef} (${branchCode})`,
                referenceId: String(head.purchaseRef || head.supplierInvoiceNo || ''),
                createdBy: currentStaff?.name || business.ownerName || 'Owner',
                createdAt: nowIso,
              });

              return {
                id: `pitem_${jobId}_${lineIdx}_${Math.random().toString(36).slice(2, 5)}`,
                productId: prod.id,
                productName: prod.name,
                sku: prod.sku,
                hsnCode: String(n.hsn || prod.hsnCode || ''),
                quantity: qty,
                unit: prod.unit || 'PCS',
                purchasePrice: rate,
                grossAmount: grossAmt,
                discountAmount: disc,
                taxableAmount: taxable,
                gstRate: Number(n.gstRate || 0),
                cgstAmount: cgst,
                sgstAmount: sgst,
                igstAmount: igst,
                taxAmount: taxAmt,
                total: lineTotal,
              };
            });

            const subtotal = fromPaise(items.reduce((s, it) => s + toPaise(it.grossAmount || 0), 0));
            const taxableTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.taxableAmount || 0), 0));
            const cgstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.cgstAmount || 0), 0));
            const sgstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.sgstAmount || 0), 0));
            const igstTotal = fromPaise(items.reduce((s, it) => s + toPaise(it.igstAmount || 0), 0));
            const taxTotal = addMoney(cgstTotal, addMoney(sgstTotal, igstTotal));
            const computedGrand = addMoney(taxableTotal, taxTotal);
            const grandTotal =
              groupRows.length === 1 && firstRow.explicitFields?.invoiceTotal
                ? Number(head.invoiceTotal || 0)
                : computedGrand > 0
                  ? computedGrand
                  : Number(head.invoiceTotal || 0);
            const amountPaid = Math.min(grandTotal, Math.max(0, Number(head.amountPaid || 0)));
            const balanceDue = firstRow.explicitFields?.outstandingAmount
              ? Number(head.outstandingAmount || 0)
              : Math.max(0, subMoney(grandTotal, amountPaid));
            const paymentStatus: Purchase['paymentStatus'] =
              balanceDue <= 0.01 ? 'paid' : amountPaid > 0 ? 'partially_paid' : 'pending';

            const purId = `pur_hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const billNo = String(head.supplierInvoiceNo || head.purchaseRef || `PUR-${Date.now().toString().slice(-5)}`);
            const newPurchase: Purchase = {
              id: purId,
              businessId: business.id,
              companyId: business.id,
              branchId,
              branchCodeSnapshot: branchCode,
              branchNameSnapshot: branchName,
              purchaseNo: String(head.purchaseRef || billNo),
              supplierInvoiceNumber: billNo,
              supplierId: sup.id,
              supplierName: sup.businessName,
              supplierGstin: supGstin || sup.gstin,
              isInterState: igstTotal > 0,
              date: String(head.purchaseDate || params.cutOffDate),
              purchaseDate: String(head.purchaseDate || params.cutOffDate),
              items,
              subtotal,
              taxableAmount: taxableTotal,
              cgstAmount: cgstTotal,
              sgstAmount: sgstTotal,
              igstAmount: igstTotal,
              taxAmount: taxTotal,
              grandTotal,
              paymentStatus,
              purchaseStatus: 'received',
              paymentMethod: balanceDue > 0 ? 'credit' : 'bank_transfer',
              amountPaid,
              balanceDue,
              notes: `[Historical Import • Branch ${branchCode}] Migrated from ${params.originalFileName}`,
              createdBy: currentStaff?.name || business.ownerName || 'Owner',
              idempotencyKey: `${params.idempotencyKey}_${purId}`,
              isHistoricalImport: true,
              migrationJobId: jobId,
              createdAt: nowIso,
            };

            nextPurchases.unshift(newPurchase);
            sup.totalPurchases = addMoney(sup.totalPurchases, grandTotal);
            if (balanceDue > 0) {
              sup.outstandingBalance = addMoney(sup.outstandingBalance, balanceDue);
            }
            importedEntityIds.push(purId);
            totalAmountPaise += toPaise(grandTotal);
            if (balanceDue > 0) totalPayablesPaise += toPaise(balanceDue);
            importedRecords.push({
              entityId: purId,
              excelRowNumber: firstRow.excelRowNumber,
              sheetName: firstRow.sheetName || params.selectedSheet || 'Data',
              action: 'imported',
              wasUserCorrected: wasCorrected,
              primaryLabel: billNo,
              secondaryLabel: sup.businessName,
              date: String(head.purchaseDate || params.cutOffDate),
              branchCode,
              totalAmount: grandTotal,
              paidAmount: amountPaid,
              balanceAmount: balanceDue,
              extraNotes: `${items.length} item${items.length > 1 ? 's' : ''}`,
            });
            groupRows.forEach((gr) => processedRowNumbers.push(gr.excelRowNumber));
            importedCount++;
          }
          params.onProgress?.(Math.round(((bIdx + 1) / purBatches) * 90), bIdx + 1, purBatches);
          await new Promise((res) => setTimeout(res, 15));
        }
      } else {
        // Non-grouped categories processed in batches of 50
        for (let bIdx = 0; bIdx < totalBatches; bIdx++) {
          const slice = eligibleRows.slice(bIdx * BATCH_SIZE, (bIdx + 1) * BATCH_SIZE);

          for (const row of slice) {
            const n = row.normalized;
            const wasCorrected = Object.keys(row.editedFields || {}).length > 0;
            const shouldUpdateExisting =
              row.duplicate.isDuplicate &&
              Boolean(row.duplicate.matchedEntityId) &&
              row.duplicate.manualResolution !== 'import_anyway';

            try {
              if (params.category === 'customers') {
                const netOpening = subMoney(
                  Number(n.openingReceivable || 0),
                  Number(n.openingPayable || 0)
                );
                if (shouldUpdateExisting) {
                  const idx = nextCustomers.findIndex((c) => c.id === row.duplicate.matchedEntityId);
                  if (idx >= 0) {
                    const updatedCustomer: Customer = {
                      ...nextCustomers[idx],
                      email: n.email ? String(n.email).trim() : nextCustomers[idx].email,
                      gstin: n.gstin ? String(n.gstin).trim() : nextCustomers[idx].gstin,
                      address: n.billingAddress ? String(n.billingAddress).trim() : nextCustomers[idx].address,
                      state: n.state ? String(n.state).trim() : nextCustomers[idx].state,
                      creditLimit: row.explicitFields?.creditLimit
                        ? Number(n.creditLimit || 0)
                        : nextCustomers[idx].creditLimit,
                      notes: n.notes ? String(n.notes).trim() : nextCustomers[idx].notes,
                    };
                    nextCustomers[idx] = updatedCustomer;
                    updatedCount++;
                    importedEntityIds.push(updatedCustomer.id);
                    if (updatedCustomer.outstandingBalance > 0) {
                      totalReceivablesPaise += toPaise(updatedCustomer.outstandingBalance);
                    }
                    importedRecords.push({
                      entityId: updatedCustomer.id,
                      excelRowNumber: row.excelRowNumber,
                      sheetName: row.sheetName || params.selectedSheet || 'Data',
                      action: 'updated',
                      wasUserCorrected: wasCorrected,
                      primaryLabel: updatedCustomer.name,
                      secondaryLabel: updatedCustomer.phone || '',
                      email: updatedCustomer.email || '',
                      address: updatedCustomer.address || '',
                      balanceAmount: updatedCustomer.outstandingBalance,
                      extraNotes: 'Updated existing customer profile (existing balance preserved)',
                    });
                  }
                } else {
                  const id = `cust_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                  const custName = String(n.customerName || '').trim();
                  const custPhone = String(n.mobileNumber || '').trim();
                  const custEmail = n.email ? String(n.email).trim() : undefined;
                  const custAddress = n.billingAddress ? String(n.billingAddress).trim() : undefined;
                  nextCustomers.unshift({
                    id,
                    businessId: business.id,
                    name: custName,
                    phone: custPhone,
                    email: custEmail,
                    gstin: n.gstin ? String(n.gstin).trim() : undefined,
                    address: custAddress,
                    state: n.state ? String(n.state).trim() : undefined,
                    creditLimit: Number(n.creditLimit || 0),
                    outstandingBalance: netOpening,
                    totalPurchases: 0,
                    totalOrdersCount: 0,
                    notes: n.notes ? String(n.notes).trim() : `Imported from ${params.originalFileName} (Row ${row.excelRowNumber})`,
                    createdAt: nowIso,
                  });
                  if (netOpening !== 0) {
                    nextKhata.unshift({
                      id: `kh_mig_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                      businessId: business.id,
                      partyType: 'customer',
                      partyId: id,
                      partyName: custName,
                      partyPhone: custPhone,
                      date: params.cutOffDate,
                      type: netOpening > 0 ? 'debit' : 'credit',
                      amount: Math.abs(netOpening),
                      balanceAfter: netOpening,
                      referenceType: 'manual_credit',
                      notes: `Opening Balance migrated on ${params.cutOffDate} (Row ${row.excelRowNumber})`,
                      isOpeningBalance: true,
                      migrationJobId: jobId,
                      createdAt: nowIso,
                    });
                  }
                  importedCount++;
                  importedEntityIds.push(id);
                  if (netOpening > 0) totalReceivablesPaise += toPaise(netOpening);
                  totalAmountPaise += toPaise(Math.abs(netOpening));
                  importedRecords.push({
                    entityId: id,
                    excelRowNumber: row.excelRowNumber,
                    sheetName: row.sheetName || params.selectedSheet || 'Data',
                    action: 'imported',
                    wasUserCorrected: wasCorrected,
                    primaryLabel: custName,
                    secondaryLabel: custPhone,
                    email: custEmail || '',
                    address: custAddress || '',
                    balanceAmount: netOpening,
                  });
                }
              } else if (params.category === 'suppliers') {
                const netPayable = subMoney(
                  Number(n.openingPayable || 0),
                  Number(n.openingAdvance || 0)
                );
                if (shouldUpdateExisting) {
                  const idx = nextSuppliers.findIndex((s) => s.id === row.duplicate.matchedEntityId);
                  if (idx >= 0) {
                    const updatedSupplier: Supplier = {
                      ...nextSuppliers[idx],
                      email: n.email ? String(n.email).trim() : nextSuppliers[idx].email,
                      gstin: n.gstin ? String(n.gstin).trim() : nextSuppliers[idx].gstin,
                      address: n.address ? String(n.address).trim() : nextSuppliers[idx].address,
                      state: n.state ? String(n.state).trim() : nextSuppliers[idx].state,
                      paymentTerms: n.notes ? String(n.notes).trim() : nextSuppliers[idx].paymentTerms,
                    };
                    nextSuppliers[idx] = updatedSupplier;
                    updatedCount++;
                    importedEntityIds.push(updatedSupplier.id);
                    if (updatedSupplier.outstandingBalance > 0) {
                      totalPayablesPaise += toPaise(updatedSupplier.outstandingBalance);
                    }
                    importedRecords.push({
                      entityId: updatedSupplier.id,
                      excelRowNumber: row.excelRowNumber,
                      sheetName: row.sheetName || params.selectedSheet || 'Data',
                      action: 'updated',
                      wasUserCorrected: wasCorrected,
                      primaryLabel: updatedSupplier.businessName,
                      secondaryLabel: updatedSupplier.phone || '',
                      email: updatedSupplier.email || '',
                      address: updatedSupplier.address || '',
                      balanceAmount: updatedSupplier.outstandingBalance,
                      extraNotes: 'Updated existing supplier profile (existing payable preserved)',
                    });
                  }
                } else {
                  const id = `sup_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                  const supName = String(n.supplierName || '').trim();
                  const supPhone = String(n.mobileNumber || '').trim();
                  const supEmail = n.email ? String(n.email).trim() : undefined;
                  const supAddress = n.address ? String(n.address).trim() : undefined;
                  nextSuppliers.unshift({
                    id,
                    businessId: business.id,
                    businessName: supName,
                    phone: supPhone,
                    email: supEmail,
                    gstin: n.gstin ? String(n.gstin).trim() : undefined,
                    address: supAddress,
                    state: n.state ? String(n.state).trim() : undefined,
                    paymentTerms: n.notes ? String(n.notes).trim() : '',
                    outstandingBalance: netPayable,
                    totalPurchases: 0,
                    createdAt: nowIso,
                  });
                  if (netPayable !== 0) {
                    nextKhata.unshift({
                      id: `kh_sup_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                      businessId: business.id,
                      partyType: 'supplier',
                      partyId: id,
                      partyName: supName,
                      partyPhone: supPhone,
                      date: params.cutOffDate,
                      type: netPayable > 0 ? 'credit' : 'debit',
                      amount: Math.abs(netPayable),
                      balanceAfter: netPayable,
                      referenceType: 'manual_credit',
                      notes: `Opening Supplier Balance migrated on ${params.cutOffDate} (Row ${row.excelRowNumber})`,
                      isOpeningBalance: true,
                      migrationJobId: jobId,
                      createdAt: nowIso,
                    });
                  }
                  importedCount++;
                  importedEntityIds.push(id);
                  if (netPayable > 0) totalPayablesPaise += toPaise(netPayable);
                  totalAmountPaise += toPaise(Math.abs(netPayable));
                  importedRecords.push({
                    entityId: id,
                    excelRowNumber: row.excelRowNumber,
                    sheetName: row.sheetName || params.selectedSheet || 'Data',
                    action: 'imported',
                    wasUserCorrected: wasCorrected,
                    primaryLabel: supName,
                    secondaryLabel: supPhone,
                    email: supEmail || '',
                    address: supAddress || '',
                    balanceAmount: netPayable,
                  });
                }
              } else if (params.category === 'products') {
                if (shouldUpdateExisting) {
                  const idx = nextProducts.findIndex((p) => p.id === row.duplicate.matchedEntityId);
                  if (idx >= 0) {
                    const updatedProd: Product = {
                      ...nextProducts[idx],
                      name: String(n.productName || nextProducts[idx].name),
                      category: String(n.category || nextProducts[idx].category),
                      brand: n.brand || nextProducts[idx].brand,
                      hsnCode: n.hsnCode || nextProducts[idx].hsnCode,
                      gstRate: row.explicitFields?.gstRate ? Number(n.gstRate || 0) : nextProducts[idx].gstRate,
                      purchasePrice: row.explicitFields?.purchasePrice
                        ? Number(n.purchasePrice || 0)
                        : nextProducts[idx].purchasePrice,
                      sellingPrice: row.explicitFields?.sellingPrice
                        ? Number(n.sellingPrice || 0)
                        : nextProducts[idx].sellingPrice,
                      mrp: row.explicitFields?.mrp ? Number(n.mrp || 0) : nextProducts[idx].mrp,
                      minStockLevel: row.explicitFields?.minStockLevel
                        ? Number(n.minStockLevel || 0)
                        : nextProducts[idx].minStockLevel,
                      updatedAt: nowIso,
                    };
                    nextProducts[idx] = updatedProd;
                    updatedCount++;
                    importedEntityIds.push(updatedProd.id);
                    importedRecords.push({
                      entityId: updatedProd.id,
                      excelRowNumber: row.excelRowNumber,
                      sheetName: row.sheetName || params.selectedSheet || 'Data',
                      action: 'updated',
                      wasUserCorrected: wasCorrected,
                      primaryLabel: updatedProd.name,
                      secondaryLabel: updatedProd.sku,
                      unit: updatedProd.unit,
                      quantity: updatedProd.stock,
                      purchasePrice: updatedProd.purchasePrice,
                      sellingPrice: updatedProd.sellingPrice,
                      balanceAmount: updatedProd.mrp,
                    });
                  }
                } else {
                  const id = `prod_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                  const prodName = String(n.productName || '').trim();
                  const prodSku = String(n.sku || '').trim().toUpperCase();
                  const purchasePrice = Number(n.purchasePrice || 0);
                  const sellingPrice = Number(n.sellingPrice || 0);
                  // Zero-invention rule: never copy sellingPrice into mrp if MRP was blank
                  const mrp = row.explicitFields?.mrp ? Number(n.mrp || 0) : 0;
                  const unit = String(n.unit || 'PCS');
                  nextProducts.unshift({
                    id,
                    businessId: business.id,
                    name: prodName,
                    sku: prodSku,
                    barcode: String(n.barcode || ''),
                    category: String(n.category || 'General'),
                    brand: n.brand || undefined,
                    unit,
                    purchasePrice,
                    sellingPrice,
                    mrp,
                    stock: 0,
                    openingStock: 0,
                    minStockLevel: Number(n.minStockLevel || 5),
                    gstRate: Number(n.gstRate || 0),
                    hsnCode: String(n.hsnCode || ''),
                    description: n.description || undefined,
                    images: [],
                    status: (n.status || 'in_stock') as Product['status'],
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  });
                  importedCount++;
                  importedEntityIds.push(id);
                  importedRecords.push({
                    entityId: id,
                    excelRowNumber: row.excelRowNumber,
                    sheetName: row.sheetName || params.selectedSheet || 'Data',
                    action: 'imported',
                    wasUserCorrected: wasCorrected,
                    primaryLabel: prodName,
                    secondaryLabel: prodSku,
                    unit,
                    quantity: 0,
                    purchasePrice,
                    sellingPrice,
                    balanceAmount: mrp,
                  });
                }
              } else if (params.category === 'opening_stock') {
                const branchId = row.resolvedBranchId || params.selectedBranchId || activeBranch?.branchId || 'br_kan_001';
                const branchCode = row.resolvedBranchCode || selectedBranchObj?.branchCode || 'KAN-001';
                const branchName = row.resolvedBranchName || selectedBranchObj?.branchName || 'Main Branch';
                const qty = Number(n.openingQuantity || 0);
                const rate = Number(n.purchaseRate || 0);
                const stockVal = row.explicitFields?.stockValue
                  ? Number(n.stockValue || 0)
                  : fromPaise(Math.round(qty * toPaise(rate)));

                let prod = nextProducts.find(
                  (p) => p.sku.toUpperCase() === String(n.sku || '').trim().toUpperCase()
                );
                if (!prod) {
                  // Zero-invention rule: never fabricate sellingPrice or mrp
                  prod = {
                    id: `prod_os_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    businessId: business.id,
                    name: String(n.productName || n.sku),
                    sku: String(n.sku).trim().toUpperCase(),
                    barcode: '',
                    category: 'General',
                    unit: String(n.unit || 'PCS'),
                    purchasePrice: rate,
                    sellingPrice: 0,
                    mrp: 0,
                    stock: qty,
                    openingStock: qty,
                    minStockLevel: 5,
                    gstRate: 0,
                    hsnCode: '',
                    images: [],
                    status: qty > 0 ? 'in_stock' : 'out_of_stock',
                    createdAt: nowIso,
                    updatedAt: nowIso,
                  };
                  nextProducts.unshift(prod);
                }

                if (!nextBranchStock[branchId]) nextBranchStock[branchId] = {};
                const prevQty = Number(nextBranchStock[branchId][prod.id] || 0);
                nextBranchStock[branchId][prod.id] = qty;

                // Recompute aggregate product stock across all branches
                let totalAcrossBranches = 0;
                Object.values(nextBranchStock).forEach((bMap) => {
                  totalAcrossBranches += Number(bMap[prod!.id] || 0);
                });
                prod.stock = totalAcrossBranches;
                prod.openingStock = totalAcrossBranches;
                prod.status =
                  totalAcrossBranches <= 0
                    ? 'out_of_stock'
                    : totalAcrossBranches <= prod.minStockLevel
                      ? 'low_stock'
                      : 'in_stock';

                nextStockMovements.unshift({
                  id: `sm_os_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  businessId: business.id,
                  companyId: business.id,
                  branchId,
                  branchCode,
                  branchName,
                  productId: prod.id,
                  productName: prod.name,
                  type: 'opening',
                  quantityChange: qty - prevQty,
                  stockBefore: prevQty,
                  stockAfter: qty,
                  reason: `Opening Stock Import (${branchCode}) as on ${n.stockAsOnDate || params.cutOffDate}`,
                  referenceId: jobId,
                  createdBy: currentStaff?.name || business.ownerName || 'Owner',
                  createdAt: nowIso,
                });

                nextOpeningBalances.unshift({
                  id: `ob_stk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  businessId: business.id,
                  entryType: 'opening_stock',
                  accountName: `${prod.name} (${prod.sku})`,
                  entityId: prod.id,
                  branchId,
                  branchCode,
                  branchName,
                  quantity: qty,
                  unit: prod.unit,
                  rate,
                  amount: stockVal,
                  nature: 'debit',
                  asOnDate: String(n.stockAsOnDate || params.cutOffDate),
                  notes: `Imported via ${params.originalFileName} (Row ${row.excelRowNumber})`,
                  createdBy: currentStaff?.name || business.ownerName || 'Owner',
                  createdAt: nowIso,
                });

                importedCount++;
                importedEntityIds.push(prod.id);
                totalQuantitySum += qty;
                totalAmountPaise += toPaise(stockVal);
                importedRecords.push({
                  entityId: prod.id,
                  excelRowNumber: row.excelRowNumber,
                  sheetName: row.sheetName || params.selectedSheet || 'Data',
                  action: 'imported',
                  wasUserCorrected: wasCorrected,
                  primaryLabel: prod.name,
                  secondaryLabel: prod.sku,
                  branchCode,
                  unit: prod.unit,
                  quantity: qty,
                  purchasePrice: rate,
                  totalAmount: stockVal,
                  date: String(n.stockAsOnDate || params.cutOffDate),
                });
              } else if (params.category === 'opening_cash_bank') {
                const entryId = `ob_cb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const accType = String(n.accountType || 'Cash').toLowerCase();
                const balAmt = Number(n.openingBalance || 0);
                const natureVal = String(n.nature || 'Debit').toLowerCase() === 'credit' ? 'credit' : 'debit';
                nextOpeningBalances.unshift({
                  id: entryId,
                  businessId: business.id,
                  entryType: accType === 'cash' ? 'cash' : 'bank',
                  accountName: String(n.accountName),
                  amount: balAmt,
                  nature: natureVal,
                  asOnDate: String(n.asOnDate || params.cutOffDate),
                  notes: n.notes || `Imported via ${params.originalFileName} (Row ${row.excelRowNumber})`,
                  createdBy: currentStaff?.name || business.ownerName || 'Owner',
                  createdAt: nowIso,
                });
                importedCount++;
                importedEntityIds.push(entryId);
                totalAmountPaise += toPaise(balAmt);
                importedRecords.push({
                  entityId: entryId,
                  excelRowNumber: row.excelRowNumber,
                  sheetName: row.sheetName || params.selectedSheet || 'Data',
                  action: 'imported',
                  wasUserCorrected: wasCorrected,
                  primaryLabel: String(n.accountName),
                  secondaryLabel: accType === 'cash' ? 'Cash' : 'Bank',
                  date: String(n.asOnDate || params.cutOffDate),
                  totalAmount: balAmt,
                  balanceAmount: balAmt,
                  extraNotes: natureVal === 'credit' ? 'Credit' : 'Debit',
                });
              } else if (params.category === 'expenses') {
                const expId = `exp_mig_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                const validCats = [
                  'Rent',
                  'Electricity',
                  'Internet',
                  'Salary',
                  'Transport',
                  'Packaging',
                  'Marketing',
                  'Maintenance',
                  'Purchases',
                  'Other',
                ];
                const cat = validCats.includes(String(n.category)) ? String(n.category) : 'Other';
                const expAmt = Number(n.amount || 0);
                const payMode = (['cash', 'upi', 'card', 'bank_transfer', 'other'].includes(String(n.paymentMode || '').toLowerCase())
                  ? String(n.paymentMode).toLowerCase()
                  : 'cash') as Expense['paymentMethod'];
                nextExpenses.unshift({
                  id: expId,
                  businessId: business.id,
                  title: String(n.description || cat),
                  amount: expAmt,
                  category: cat as Expense['category'],
                  date: String(n.expenseDate || params.cutOffDate),
                  paymentMethod: payMode,
                  description: n.notes || (Number(n.gstAmount || 0) > 0 ? `Includes GST ₹${n.gstAmount}` : undefined),
                  referenceNo: n.referenceNo || undefined,
                  isHistoricalImport: true,
                  migrationJobId: jobId,
                  createdAt: nowIso,
                });
                importedCount++;
                importedEntityIds.push(expId);
                totalAmountPaise += toPaise(expAmt);
                importedRecords.push({
                  entityId: expId,
                  excelRowNumber: row.excelRowNumber,
                  sheetName: row.sheetName || params.selectedSheet || 'Data',
                  action: 'imported',
                  wasUserCorrected: wasCorrected,
                  primaryLabel: String(n.description || cat),
                  secondaryLabel: cat,
                  date: String(n.expenseDate || params.cutOffDate),
                  totalAmount: expAmt,
                  extraNotes: payMode.toUpperCase(),
                });
              } else if (params.category === 'customer_outstanding') {
                const amt = Number(n.outstandingAmount || 0);
                let cust = nextCustomers.find(
                  (c) => c.name.trim().toLowerCase() === String(n.customerName || '').trim().toLowerCase()
                );
                if (!cust) {
                  cust = {
                    id: `cust_out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    businessId: business.id,
                    name: String(n.customerName).trim(),
                    phone: '',
                    creditLimit: 0,
                    outstandingBalance: 0,
                    totalPurchases: 0,
                    totalOrdersCount: 0,
                    createdAt: nowIso,
                  };
                  nextCustomers.unshift(cust);
                }
                cust.outstandingBalance = addMoney(cust.outstandingBalance, amt);
                const khId = `kh_cout_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                nextKhata.unshift({
                  id: khId,
                  businessId: business.id,
                  partyType: 'customer',
                  partyId: cust.id,
                  partyName: cust.name,
                  partyPhone: cust.phone,
                  date: String(n.openingBalanceDate || params.cutOffDate),
                  type: 'debit',
                  amount: amt,
                  balanceAfter: cust.outstandingBalance,
                  referenceType: 'manual_credit',
                  referenceId: n.invoiceRef || undefined,
                  notes: `Opening Receivable${n.invoiceRef ? ` (Ref: ${n.invoiceRef})` : ''} as on ${n.openingBalanceDate || params.cutOffDate}`,
                  isOpeningBalance: true,
                  migrationJobId: jobId,
                  createdAt: nowIso,
                });
                nextOpeningBalances.unshift({
                  id: `ob_cr_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  businessId: business.id,
                  entryType: 'customer_receivable',
                  accountName: cust.name,
                  entityId: cust.id,
                  amount: amt,
                  nature: 'debit',
                  asOnDate: String(n.openingBalanceDate || params.cutOffDate),
                  referenceNo: n.invoiceRef || undefined,
                  createdBy: currentStaff?.name || business.ownerName || 'Owner',
                  createdAt: nowIso,
                });
                importedCount++;
                importedEntityIds.push(khId);
                totalReceivablesPaise += toPaise(amt);
                totalAmountPaise += toPaise(amt);
                importedRecords.push({
                  entityId: khId,
                  excelRowNumber: row.excelRowNumber,
                  sheetName: row.sheetName || params.selectedSheet || 'Data',
                  action: 'imported',
                  wasUserCorrected: wasCorrected,
                  primaryLabel: cust.name,
                  secondaryLabel: String(n.invoiceRef || cust.phone || ''),
                  date: String(n.openingBalanceDate || params.cutOffDate),
                  totalAmount: Number(n.invoiceAmount || amt),
                  paidAmount: Number(n.paidAmount || 0),
                  balanceAmount: amt,
                });
              } else if (params.category === 'supplier_outstanding') {
                const amt = Number(n.outstandingAmount || 0);
                let sup = nextSuppliers.find(
                  (s) => s.businessName.trim().toLowerCase() === String(n.supplierName || '').trim().toLowerCase()
                );
                if (!sup) {
                  sup = {
                    id: `sup_out_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    businessId: business.id,
                    businessName: String(n.supplierName).trim(),
                    phone: '',
                    outstandingBalance: 0,
                    totalPurchases: 0,
                    createdAt: nowIso,
                  };
                  nextSuppliers.unshift(sup);
                }
                sup.outstandingBalance = addMoney(sup.outstandingBalance, amt);
                const khId = `kh_sout_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
                nextKhata.unshift({
                  id: khId,
                  businessId: business.id,
                  partyType: 'supplier',
                  partyId: sup.id,
                  partyName: sup.businessName,
                  partyPhone: sup.phone,
                  date: String(n.openingBalanceDate || params.cutOffDate),
                  type: 'credit',
                  amount: amt,
                  balanceAfter: sup.outstandingBalance,
                  referenceType: 'manual_credit',
                  referenceId: n.supplierInvoiceNo || undefined,
                  notes: `Opening Supplier Payable${n.supplierInvoiceNo ? ` (Ref: ${n.supplierInvoiceNo})` : ''} as on ${n.openingBalanceDate || params.cutOffDate}`,
                  isOpeningBalance: true,
                  migrationJobId: jobId,
                  createdAt: nowIso,
                });
                nextOpeningBalances.unshift({
                  id: `ob_sp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                  businessId: business.id,
                  entryType: 'supplier_payable',
                  accountName: sup.businessName,
                  entityId: sup.id,
                  amount: amt,
                  nature: 'credit',
                  asOnDate: String(n.openingBalanceDate || params.cutOffDate),
                  referenceNo: n.supplierInvoiceNo || undefined,
                  createdBy: currentStaff?.name || business.ownerName || 'Owner',
                  createdAt: nowIso,
                });
                importedCount++;
                importedEntityIds.push(khId);
                totalPayablesPaise += toPaise(amt);
                totalAmountPaise += toPaise(amt);
                importedRecords.push({
                  entityId: khId,
                  excelRowNumber: row.excelRowNumber,
                  sheetName: row.sheetName || params.selectedSheet || 'Data',
                  action: 'imported',
                  wasUserCorrected: wasCorrected,
                  primaryLabel: sup.businessName,
                  secondaryLabel: String(n.supplierInvoiceNo || sup.phone || ''),
                  date: String(n.openingBalanceDate || params.cutOffDate),
                  totalAmount: Number(n.billAmount || amt),
                  paidAmount: Number(n.paidAmount || 0),
                  balanceAmount: amt,
                });
              }
              processedRowNumbers.push(row.excelRowNumber);
            } catch (rowErr: any) {
              failedCount++;
              failedRows.push({
                excelRowNumber: row.excelRowNumber,
                rawRow: row.rawRow,
                errorMessage: rowErr?.message || 'Unexpected row processing error.',
                suggestedFix: 'Verify row data and retry failed rows.',
              });
            }
          }

          params.onProgress?.(Math.round(((bIdx + 1) / totalBatches) * 90), bIdx + 1, totalBatches);
          await new Promise((res) => setTimeout(res, 15));
        }
      }

      // Commit updated live collections atomically into state
      setCustomers(nextCustomers);
      setSuppliers(nextSuppliers);
      setProducts(nextProducts);
      setInvoices(nextInvoices);
      setPurchases(nextPurchases);
      setExpenses(nextExpenses);
      setKhata(nextKhata);
      setStockMovements(nextStockMovements);
      setBranchStockMap(nextBranchStock);
      setOpeningBalanceEntries(nextOpeningBalances);

      const finalStatus: MigrationJobRecord['status'] =
        failedCount === 0
          ? 'completed'
          : importedCount + updatedCount > 0
            ? 'partial_failure'
            : 'failed';

      const jobRecord: MigrationJobRecord = {
        jobId,
        sessionId: params.sessionId,
        idempotencyKey: params.idempotencyKey,
        fileContentHash: params.fileContentHash,
        selectedSheet: params.selectedSheet,
        businessId: business.id,
        businessName: business.name,
        category: params.category,
        categoryName: cfg.name,
        migrationMode: params.migrationMode,
        cutOffDate: params.cutOffDate,
        branchId: selectedBranchObj?.branchId,
        branchCode: selectedBranchObj?.branchCode,
        branchName: selectedBranchObj?.branchName,
        originalFileName: params.originalFileName,
        fileSize: params.fileSize,
        totalRows: params.validatedRows.length,
        importedCount,
        updatedCount,
        skippedCount,
        failedCount,
        duplicateCount,
        status: finalStatus,
        importedByUserId: authUser?.id || currentStaff?.id || 'owner',
        importedByName: currentStaff?.name || business.ownerName || 'Owner',
        importedAt: nowIso,
        completedAt: new Date().toISOString(),
        failedRows,
        importedEntityIds,
        importedRecords,
        financialSummary: {
          totalAmount: fromPaise(totalAmountPaise),
          totalReceivables: fromPaise(totalReceivablesPaise),
          totalPayables: fromPaise(totalPayablesPaise),
          totalQuantity: totalQuantitySum,
        },
        processedRowNumbers,
        batchesCompleted: totalBatches,
        totalBatches,
      };

      setMigrationJobs((prev) => {
        const filtered = prev.filter((j) => j.jobId !== jobRecord.jobId);
        return [jobRecord, ...filtered];
      });

      // Persist job record to backend API and Firebase Cloud
      try {
        await fetch('/api/migration/execute-batch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-business-id': business.id },
          body: JSON.stringify({
            businessId: business.id,
            jobRecord,
            idempotencyKey: params.idempotencyKey,
            actorRole: currentStaff?.role || 'owner',
            actorIsOwner: isCurrentStaffOwner,
            actorName: currentStaff?.name || business.ownerName || 'Owner',
            batchIndex: totalBatches - 1,
            totalBatches,
            batchRowCount: Math.min(500, eligibleRows.length),
          }),
        });
      } catch {}

      FirebaseSyncService.syncMigrationJob(business.id, jobRecord).catch(() => {});

      params.onProgress?.(100, totalBatches, totalBatches);
      return jobRecord;
    },
    [
      branches,
      migrationJobs,
      customers,
      suppliers,
      products,
      invoices,
      purchases,
      expenses,
      khata,
      stockMovements,
      branchStockMap,
      openingBalanceEntries,
      business.id,
      business.name,
      business.state,
      business.ownerName,
      activeBranch?.branchId,
      authUser?.id,
      currentStaff?.id,
      currentStaff?.name,
      currentStaff?.role,
      isCurrentStaffOwner,
    ]
  );

  return (
    <ShopContext.Provider
      value={{
        // SaaS Authentication & Onboarding
        authUser,
        isAuthenticated,
        authChecked,
        loginUser,
        logoutUser,
        completeOnboardingUser,

        business,
        allBusinesses,
        products,
        customers,
        suppliers,
        invoices,
        quotations,
        purchases,
        khata,
        expenses,
        staff,
        currentStaff,
        notifications,
        activityLogs,
        stockMovements,
        salesReturns,
        purchaseReturns,
        barcodeHistory,
        activeView,
        setActiveView,
        goBack,
        canGoBack,
        themeMode,
        setThemeMode,
        darkMode,
        toggleDarkMode,
        desktopSidebarCollapsed,
        setDesktopSidebarCollapsed,
        selectedInvoiceForPrint,
        setSelectedInvoiceForPrint,
        language,
        setLanguage,
        t,
        barcodeScannerEnabled,
        setBarcodeScannerEnabled,
        smtpSettings,
        updateSmtpSettings,
        createInvoice,
        cancelInvoice,
        createQuotation,
        updateQuotation,
        updateQuotationStatus,
        deleteQuotation,
        duplicateQuotation,
        convertQuotationToInvoice,
        addProduct,
        updateProduct,
        deleteProduct,
        assignProductBarcode,
        bulkGenerateBarcodes,
        deactivateProductBarcode,
        recordBarcodeHistory,
        adjustStock,
        addPurchase,
        branches,
        activeBranchId,
        activeBranch,
        accessibleBranches,
        canAccessBranch,
        selectBranch,
        hasUnsavedBranchWork,
        setHasUnsavedBranchWork,
        suggestBranchCode,
        generateBranchCodeSuggestions,
        normalizeBranchCodeInput,
        hasBranchTransactions,
        createBranchInContext,
        updateBranchInContext,
        branchStockMap,
        getBranchStock,
        getCompanyTotalStock,
        getProductBranchBreakdown,
        stockTransfers,
        createStockTransferInContext,
        transitionStockTransferInContext,
        branchMigrationSummary,
        addCustomer,
        updateCustomer,
        addSupplier,
        updateSupplier,
        recordKhataEntry,
        addExpense,
        processSalesReturn,
        submitSalesReturn,
        processPurchaseReturn,
        addStaff,
        updateStaff,
        setCurrentStaff,
        isCurrentStaffOwner,
        effectivePermissions,
        hasPermission,
        staffAuditLogs,
        recordSensitiveStaffAudit,
        createStaffWithCredentials,
        updateStaffRolesAndPermissions,
        toggleStaffActiveStatus,
        resetStaffPasswordByOwner,
        revokeStaffActiveSessions,
        removeStaffMemberAccess,
        transferBusinessOwnership,
        tenantRoleTemplates,
        updateTenantRoleTemplate,
        resetTenantRoleTemplate,
        addNotification: notify,
        markNotificationRead,
        markAllNotificationsRead,
        clearAllNotifications,
        notificationPreferences,
        updateNotificationPreferences,
        activeNotificationToast,
        dismissNotificationToast,
        lastVisitedView,
        focusedInvoice,
        setFocusedInvoice,
        updateBusiness,
        switchBusiness,
        createNewBusiness,
        resetToDemoData,
        exportDataJson,
        importDataJson,
        platform,
        isOnline: syncStatus.isOnline,
        isSyncing: syncStatus.isSyncing,
        pendingSyncCount: syncStatus.pendingCount,
        lastSyncedAt: syncStatus.lastSyncedAt,
        syncSnapshot: syncStatus,
        triggerManualSync,
        retryFailedSync,
        resolveSyncConflict,
        queueOfflineAttachment: offlineSyncManager.queueOfflineAttachment.bind(offlineSyncManager),
        saveLocalDraft,
        loadLocalDraft,
        clearLocalDraft,
        restoreFromFirebaseCloud,
        analytics,

        // Additional Work Module
        additionalWorkSection,
        setAdditionalWorkSection,
        openAdditionalWork,

        // Business Data Migration & Opening Balances
        migrationLaunchMode,
        setMigrationLaunchMode,
        openDataMigrationWorkspace,
        migrationJobs,
        migrationDrafts,
        openingBalanceEntries,
        saveMigrationDraft,
        deleteMigrationDraft,
        addOpeningBalanceEntry,
        deleteOpeningBalanceEntry,
        commitMigrationRows,

        // Premium Cart & Subscriptions
        cart,
        cartCount,
        cartTotal,
        addToCart,
        updateCartItemQuantity,
        removeFromCart,
        clearCart,
        isInCart,
        isAddingToCart,
        cartToast,
        dismissCartToast,
        refreshSubscriptionSummary,
        updateActiveAddOnQuantity,
        cancelActiveAddOn,
        subscriptionLifecycle: (() => {
          const GRACE_PERIOD_DAYS = 7; // 1 Week (7 Days) Post-Expiry Grace / Read-Only Period
          const hasPaidHistory =
            Array.isArray(business.subscriptionPaymentHistory) &&
            business.subscriptionPaymentHistory.some(
              (p) => p.status === 'success' && (p.totalPaid || 0) > 0
            );
          const isPaidPlan =
            !business.isFreeTrial &&
            business.subscriptionStatus !== 'expired' &&
            ((business.subscriptionAmountPaid || 0) > 0 || hasPaidHistory);

          const rawExpiryIso =
            business.isFreeTrial && business.trialEndDate
              ? business.trialEndDate
              : business.subscriptionExpiresAt ||
                business.subscriptionRenewsAt ||
                new Date(Date.now() + 30 * 86400000).toISOString();

          const nowMs = Date.now();
          const rawExpiryMs = new Date(rawExpiryIso).getTime();

          // If the plan is paid and active (and not in manual post-expiry simulation), ensure expiryMs is valid
          const expiryMs =
            isPaidPlan && simulatedGraceDays === null && rawExpiryMs <= nowMs
              ? nowMs + (business.billingCycle === 'yearly' ? 360 : 25) * 86400000
              : rawExpiryMs;
          const expiryIso = new Date(expiryMs).toISOString();
          const readOnlyEndMs = expiryMs + GRACE_PERIOD_DAYS * 86400000; // 1 Week (7 Days) after Plan Expiry
          const readOnlyEndsAtIso = new Date(readOnlyEndMs).toISOString();

          // Check if plan is expired (or simulated in 1-week / 7-day grace countdown)
          const isExplicitExpired =
            simulatedGraceDays !== null ||
            business.subscriptionStatus === 'expired' ||
            business.trialStatus === 'expired' ||
            (!isPaidPlan && nowMs > expiryMs);

          if (!isExplicitExpired) {
            const daysUntilExpiry = Math.max(0, Math.ceil((expiryMs - nowMs) / 86400000));
            return {
              state: 'active' as const,
              isPaidPlan,
              isReadOnly: false,
              isExpiredLocked: false,
              shouldShowExpiryBanner: false, // Paid/active plan never shows the expiry banner
              isBannerDismissed: isExpiryBannerDismissed,
              dismissExpiryBanner,
              restoreExpiryBanner,
              simulatePostExpiryGrace,
              simulatedGraceDays,
              expiryDateIso: expiryIso,
              readOnlyEndsAtIso,
              daysUntilExpiry,
              readOnlyDaysRemaining: GRACE_PERIOD_DAYS,
              graceTotalDays: GRACE_PERIOD_DAYS,
              graceWeeksRemaining: 1,
              countdownLabel: `${daysUntilExpiry} ${daysUntilExpiry === 1 ? 'Day' : 'Days'} Left`,
            };
          }

          // Calculate 1-week (7-day) post-expiry grace period days remaining
          const effectiveReadOnlyEndMs =
            simulatedGraceDays !== null
              ? nowMs + simulatedGraceDays * 86400000
              : nowMs <= expiryMs
              ? nowMs + GRACE_PERIOD_DAYS * 86400000
              : readOnlyEndMs;
          const readOnlyDaysRemaining =
            simulatedGraceDays !== null
              ? Math.max(0, Math.min(GRACE_PERIOD_DAYS, simulatedGraceDays))
              : Math.max(0, Math.ceil((effectiveReadOnlyEndMs - nowMs) / 86400000));
          const graceWeeksRemaining = readOnlyDaysRemaining > 0 ? 1 : 0;

          if (readOnlyDaysRemaining > 0) {
            return {
              state: 'read_only_7d' as const,
              isPaidPlan: false,
              isReadOnly: true,
              isExpiredLocked: false,
              shouldShowExpiryBanner: !isExpiryBannerDismissed,
              isBannerDismissed: isExpiryBannerDismissed,
              dismissExpiryBanner,
              restoreExpiryBanner,
              simulatePostExpiryGrace,
              simulatedGraceDays,
              expiryDateIso: expiryIso,
              readOnlyEndsAtIso: new Date(effectiveReadOnlyEndMs).toISOString(),
              daysUntilExpiry: 0,
              readOnlyDaysRemaining,
              graceTotalDays: GRACE_PERIOD_DAYS,
              graceWeeksRemaining,
              countdownLabel: `${readOnlyDaysRemaining} ${
                readOnlyDaysRemaining === 1 ? 'Day' : 'Days'
              } Left (of 7 Days / 1 Week Grace Period)`,
            };
          }

          return {
            state: 'expired_locked' as const,
            isPaidPlan: false,
            isReadOnly: true,
            isExpiredLocked: true,
            shouldShowExpiryBanner: !isExpiryBannerDismissed,
            isBannerDismissed: isExpiryBannerDismissed,
            dismissExpiryBanner,
            restoreExpiryBanner,
            simulatePostExpiryGrace,
            simulatedGraceDays,
            expiryDateIso: expiryIso,
            readOnlyEndsAtIso: new Date(effectiveReadOnlyEndMs).toISOString(),
            daysUntilExpiry: 0,
            readOnlyDaysRemaining: 0,
            graceTotalDays: GRACE_PERIOD_DAYS,
            graceWeeksRemaining: 0,
            countdownLabel: '0 Days Left (1-Week / 7-Day Grace Period Ended)',
          };
        })(),
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export const useShop = () => {
  const context = useContext(ShopContext);
  if (!context) {
    throw new Error('useShop must be used within a ShopProvider');
  }
  return context;
};
