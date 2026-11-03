import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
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
} from '../types';
import { AuthUser, OnboardingPayload } from '../types/auth';
import { SupportedLanguage, TRANSLATIONS } from '../utils/translations';
import { offlineSyncManager } from '../services/offlineSyncManager';
import { FirebaseSyncService } from '../services/firebaseSyncService';
import { detectPlatform, PlatformType } from '../services/platformService';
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
  | 'settings'
  | 'cart'
  | 'subscription'
  | 'addons'
  | 'usage_limits'
  | 'payment_history'
  | 'super_admin';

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
    reason: string
  ) => void;
  addPurchase: (pur: Omit<Purchase, 'id' | 'createdAt' | 'businessId'>) => Purchase;
  addCustomer: (c: Omit<Customer, 'id' | 'businessId' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, c: Partial<Customer>) => void;
  addSupplier: (s: Omit<Supplier, 'id' | 'businessId' | 'createdAt'>) => Supplier;
  updateSupplier: (id: string, s: Partial<Supplier>) => void;
  recordKhataEntry: (entry: Omit<KhataEntry, 'id' | 'businessId' | 'createdAt'>) => void;
  addExpense: (exp: Omit<Expense, 'id' | 'businessId' | 'createdAt'>) => Expense;
  processSalesReturn: (
    ret: Omit<SalesReturn, 'id' | 'businessId' | 'createdAt'>
  ) => SalesReturn;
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
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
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
  triggerManualSync: () => Promise<void>;
  restoreFromFirebaseCloud: () => Promise<boolean>;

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
    return saved ? JSON.parse(saved) : INITIAL_BUSINESS;
  });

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
  const [syncStatus, setSyncStatus] = useState({
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    isSyncing: false,
    pendingCount: 0,
    lastSyncedAt: localStorage.getItem('vyaprix_fb_last_synced') || null,
    lastError: null as string | null,
  });

  useEffect(() => {
    const unsubscribe = offlineSyncManager.subscribe((status) => {
      setSyncStatus((prev) => ({
        ...status,
        lastSyncedAt: status.lastSyncedAt || prev.lastSyncedAt,
      }));
    });
    return unsubscribe;
  }, []);

  const triggerManualSync = async () => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    await offlineSyncManager.processQueue();
    const res = await FirebaseSyncService.syncFullStoreSnapshot(business.id, {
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
      salesReturns,
      purchaseReturns,
      stockMovements,
      barcodeHistory,
      activityLogs,
    });
    setSyncStatus((prev) => ({
      ...prev,
      isSyncing: false,
      lastSyncedAt: res.timestamp,
    }));
  };

  const restoreFromFirebaseCloud = async (): Promise<boolean> => {
    setSyncStatus((prev) => ({ ...prev, isSyncing: true }));
    try {
      const cloudSnap = await FirebaseSyncService.fetchFullStoreSnapshot(business.id);
      if (cloudSnap && cloudSnap.business && cloudSnap.products) {
        setBusiness(cloudSnap.business);
        if (cloudSnap.allBusinesses) setAllBusinesses(cloudSnap.allBusinesses);
        if (cloudSnap.products) setProducts(cloudSnap.products);
        if (cloudSnap.customers) setCustomers(cloudSnap.customers);
        if (cloudSnap.suppliers) setSuppliers(cloudSnap.suppliers);
        if (cloudSnap.invoices) setInvoices(cloudSnap.invoices);
        if (cloudSnap.purchases) setPurchases(cloudSnap.purchases);
        if (cloudSnap.khata) setKhata(cloudSnap.khata);
        if (cloudSnap.expenses) setExpenses(cloudSnap.expenses);
        if (cloudSnap.staff) setStaff(cloudSnap.staff);
        if (cloudSnap.salesReturns) setSalesReturns(cloudSnap.salesReturns);
        if (cloudSnap.purchaseReturns) setPurchaseReturns(cloudSnap.purchaseReturns);
        if (cloudSnap.stockMovements) setStockMovements(cloudSnap.stockMovements);
        if (cloudSnap.barcodeHistory) setBarcodeHistory(cloudSnap.barcodeHistory);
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
    setAuthUser(user);
    setIsAuthenticated(true);
    if (user.businessName) {
      setBusiness((prev) => ({
        ...prev,
        name: user.businessName,
      }));
    }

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

    updateBusiness({
      name: payload.businessName,
      ownerName: payload.ownerName,
      businessType: payload.businessType as any,
      gstin: payload.isGstRegistered ? payload.gstin : undefined,
      state: payload.state,
      stateCode: payload.stateCode,
      city: payload.city,
      address: payload.address,
      phone: payload.phone,
      email: payload.email,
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
  const [viewHistory, setViewHistory] = useState<AppView[]>(['dashboard']);

  const setActiveView = (view: AppView) => {
    setActiveViewRaw(view);
    setViewHistory((prev) => {
      if (prev[prev.length - 1] === view) return prev;
      return [...prev, view];
    });
  };

  const goBack = () => {
    if (viewHistory.length > 1) {
      const copy = [...viewHistory];
      copy.pop();
      const prevView = copy[copy.length - 1];
      setViewHistory(copy);
      setActiveViewRaw(prevView);
    } else {
      setActiveViewRaw('dashboard');
    }
  };

  const canGoBack = activeView !== 'dashboard' || viewHistory.length > 1;
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<Invoice | null>(null);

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

    const timer = setTimeout(() => {
      FirebaseSyncService.syncFullStoreSnapshot(business.id, {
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
        salesReturns,
        purchaseReturns,
        stockMovements,
        barcodeHistory,
        activityLogs,
      })
        .then((res) => {
          if (res.success) {
            setSyncStatus((prev) => ({
              ...prev,
              lastSyncedAt: res.timestamp,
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
    darkMode,
  ]);

  // Helper to log activities
  const logActivity = (action: string, details: string) => {
    const newLog: ActivityLog = {
      id: 'act_' + Date.now(),
      businessId: business.id,
      staffName: currentStaff.name,
      role: currentStaff.role.toUpperCase(),
      action,
      details,
      timestamp: new Date().toISOString(),
      device: 'ShopMate Web App (Browser)',
    };
    setActivityLogs((prev) => [newLog, ...prev.slice(0, 99)]);
  };

  // Helper to add notification
  const notify = (title: string, message: string, type: Notification['type'], link?: string) => {
    const newNotif: Notification = {
      id: 'notif_' + Date.now(),
      businessId: business.id,
      title,
      message,
      type,
      read: false,
      link,
      createdAt: new Date().toISOString(),
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  // --- ACTIONS ---

  // 1. Create Invoice
  const createInvoice = (invData: Omit<Invoice, 'id' | 'createdAt' | 'businessId'>): Invoice => {
    const newId = 'inv_' + Date.now();
    const rawInvoice: Invoice = {
      ...invData,
      id: newId,
      businessId: business.id,
      templateId: invData.templateId || business.invoiceSettings.template || 'template_1',
      createdAt: new Date().toISOString(),
      createdByName: currentStaff.name,
      createdByStaffId: currentStaff.id,
    };

    // Strip any accidental undefined fields so Firestore and localStorage are always valid
    const newInvoice: Invoice = Object.fromEntries(
      Object.entries(rawInvoice).filter(([_, v]) => v !== undefined)
    ) as Invoice;

    // 1. Add to invoices
    setInvoices((prev) => [newInvoice, ...prev]);

    // Multi-Platform Durable Offline Queue
    offlineSyncManager.enqueueInvoice(business.id, newInvoice).catch((err) => {
      console.warn('Offline sync enqueue notice:', err);
    });

    // 2. Reduce product stock & record movements
    setProducts((prev) => {
      return prev.map((prod) => {
        const item = newInvoice.items.find((i) => i.productId === prod.id);
        if (item) {
          const newStock = Math.max(0, prod.stock - item.quantity);
          const newStatus =
            newStock === 0 ? 'out_of_stock' : newStock <= prod.minStockLevel ? 'low_stock' : 'in_stock';

          // Log movement
          setStockMovements((sm) => [
            {
              id: 'sm_' + Date.now() + '_' + prod.id,
              businessId: business.id,
              productId: prod.id,
              productName: prod.name,
              type: 'sold',
              quantityChange: -item.quantity,
              stockBefore: prod.stock,
              stockAfter: newStock,
              reason: `Sold via Invoice #${newInvoice.invoiceNo}`,
              referenceId: newInvoice.invoiceNo,
              createdBy: currentStaff.name,
              createdAt: new Date().toISOString(),
            },
            ...sm,
          ]);

          // Trigger low stock notification
          if (newStock <= prod.minStockLevel) {
            notify(
              `Low Stock: ${prod.name}`,
              `Only ${newStock} units left. Min required: ${prod.minStockLevel}`,
              'low_stock',
              'inventory'
            );
          }

          return {
            ...prod,
            stock: newStock,
            status: newStatus,
            updatedAt: new Date().toISOString(),
          };
        }
        return prod;
      });
    });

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
          id: 'kht_' + Date.now(),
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
      `${newInvoice.customerName} - ₹${newInvoice.grandTotal} (${newInvoice.paymentMethod})`,
      'invoice_created',
      'invoices'
    );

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

    // Initial stock movement
    if (newProd.stock > 0) {
      setStockMovements((sm) => [
        {
          id: 'sm_' + Date.now(),
          businessId: business.id,
          productId: newProd.id,
          productName: newProd.name,
          type: 'opening',
          quantityChange: newProd.stock,
          stockBefore: 0,
          stockAfter: newProd.stock,
          reason: 'Initial Opening Stock',
          createdBy: currentStaff.name,
          createdAt: nowIso,
        },
        ...sm,
      ]);
    }

    logActivity(`Added Product`, `${newProd.name} (SKU: ${newProd.sku}, Price: ₹${newProd.sellingPrice})`);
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

  // 4. Stock Operations
  const adjustStock = (
    productId: string,
    quantityChange: number,
    type: StockMovement['type'],
    reason: string
  ) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id === productId) {
          const stockBefore = p.stock;
          const stockAfter = Math.max(0, stockBefore + quantityChange);
          const status =
            stockAfter === 0 ? 'out_of_stock' : stockAfter <= p.minStockLevel ? 'low_stock' : 'in_stock';

          setStockMovements((sm) => [
            {
              id: 'sm_' + Date.now(),
              businessId: business.id,
              productId: p.id,
              productName: p.name,
              type,
              quantityChange,
              stockBefore,
              stockAfter,
              reason,
              createdBy: currentStaff.name,
              createdAt: new Date().toISOString(),
            },
            ...sm,
          ]);

          logActivity(
            `Stock Adjustment (${type})`,
            `${p.name}: ${stockBefore} → ${stockAfter} (${reason})`
          );

          return { ...p, stock: stockAfter, status, updatedAt: new Date().toISOString() };
        }
        return p;
      })
    );
  };

  // 5. Purchases
  const addPurchase = (purData: Omit<Purchase, 'id' | 'createdAt' | 'businessId'>): Purchase => {
    const newPur: Purchase = {
      ...purData,
      id: 'pur_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };

    setPurchases((prev) => [newPur, ...prev]);
    FirebaseSyncService.syncPurchase(business.id, newPur).catch(() => {});

    // Automatically increase inventory
    newPur.items.forEach((item) => {
      adjustStock(item.productId, item.quantity, 'purchased', `Purchase Invoice #${newPur.purchaseNo}`);
    });

    // Update supplier stats & dues
    if (newPur.supplierId) {
      setSuppliers((prev) =>
        prev.map((s) => {
          if (s.id === newPur.supplierId) {
            return {
              ...s,
              totalPurchases: s.totalPurchases + newPur.grandTotal,
              outstandingBalance: s.outstandingBalance + newPur.balanceDue,
            };
          }
          return s;
        })
      );
    }

    logActivity(`Recorded Purchase ${newPur.purchaseNo}`, `Supplier: ${newPur.supplierName} | Total: ₹${newPur.grandTotal}`);
    notify(`Purchase Recorded: ${newPur.purchaseNo}`, `From ${newPur.supplierName} (₹${newPur.grandTotal})`, 'purchase_added', 'purchases');
    return newPur;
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
    FirebaseSyncService.syncCustomer(business.id, newCust).catch(() => {});
    logActivity(`Added Customer`, `${newCust.name} (${newCust.phone})`);
    return newCust;
  };

  const updateCustomer = (id: string, cData: Partial<Customer>) => {
    setCustomers((prev) =>
      prev.map((c) => {
        if (c.id === id) {
          const updated = { ...c, ...cData };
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
      id: 'sup_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setSuppliers((prev) => [newSup, ...prev]);
    FirebaseSyncService.syncSupplier(business.id, newSup).catch(() => {});
    logActivity(`Added Supplier`, `${newSup.businessName} (${newSup.phone})`);
    return newSup;
  };

  const updateSupplier = (id: string, sData: Partial<Supplier>) => {
    setSuppliers((prev) =>
      prev.map((s) => {
        if (s.id === id) {
          const updated = { ...s, ...sData };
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
    FirebaseSyncService.syncExpense(business.id, newExp).catch(() => {});
    logActivity(`Recorded Expense`, `${newExp.title}: ₹${newExp.amount} [${newExp.category}]`);
    return newExp;
  };

  // 9. Returns
  const processSalesReturn = (
    retData: Omit<SalesReturn, 'id' | 'businessId' | 'createdAt'>
  ): SalesReturn => {
    const newRet: SalesReturn = {
      ...retData,
      id: 'ret_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setSalesReturns((prev) => [newRet, ...prev]);

    // Restore returned product stock
    newRet.items.forEach((item) => {
      adjustStock(item.productId, item.returnQty, 'returned_in', `Sales Return from Invoice ${newRet.invoiceNo}`);
    });

    // Update customer outstanding if store credit
    if (newRet.customerId && newRet.refundMethod === 'store_credit') {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === newRet.customerId
            ? { ...c, outstandingBalance: Math.max(0, c.outstandingBalance - newRet.totalRefund) }
            : c
        )
      );
    }

    logActivity(`Processed Sales Return`, `Invoice: ${newRet.invoiceNo} | Refund: ₹${newRet.totalRefund}`);
    return newRet;
  };

  const processPurchaseReturn = (
    retData: Omit<PurchaseReturn, 'id' | 'businessId' | 'createdAt'>
  ): PurchaseReturn => {
    const newRet: PurchaseReturn = {
      ...retData,
      id: 'pret_' + Date.now(),
      businessId: business.id,
      createdAt: new Date().toISOString(),
    };
    setPurchaseReturns((prev) => [newRet, ...prev]);

    // Reduce returned product stock (returned out to supplier)
    newRet.items.forEach((item) => {
      adjustStock(item.productId, -item.returnQty, 'returned_out', `Purchase Return from Bill #${newRet.purchaseNo}`);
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

    logActivity(`Processed Purchase Return`, `Bill: ${newRet.purchaseNo} | Debit: ₹${newRet.totalRefund}`);
    return newRet;
  };

  // 10. Staff, Multiple Roles & Granular Permissions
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
      isCurrentStaffOwner
    );
  }, [currentStaff, isCurrentStaffOwner]);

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
    const matrix = calculateEffectivePermissions(roles, sData.permissionOverrides, false);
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
        const matrix = calculateEffectivePermissions(nextRoles, nextOverrides, isOwn);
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

    const roles = normalizeStaffRoles(payload.roles[0], payload.roles, false);
    const matrix = calculateEffectivePermissions(roles, payload.permissionOverrides, false);
    const nowIso = new Date().toISOString();

    const apiRes = await safeApiJsonFetch('/api/staff/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        businessId: business.id,
        businessName: business.name,
        actorId: currentStaff.id,
        actorName: currentStaff.name,
        actorIsOwner: isCurrentStaffOwner,
        ...payload,
        phone: cleanPhone,
        roles,
      }),
    });

    if (!apiRes.fallbackToLocal && (!apiRes.ok || !apiRes.data?.success)) {
      return { success: false, error: apiRes.data?.error || 'Failed to create staff account.' };
    }

    const createdStaff: Staff = apiRes.data?.staff || {
      id: `staff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      businessId: business.id,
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
      joinedAt: nowIso,
      createdByStaffId: currentStaff.id,
      createdByName: currentStaff.name,
      createdAt: nowIso,
    };

    // Sync salted credential digest to client fallback engine (never stores plaintext password)
    syncStaffCredentialToLocalFallback({
      staffId: createdStaff.id,
      name: createdStaff.name,
      email: createdStaff.email,
      phone: createdStaff.phone,
      roles: createdStaff.roles || [createdStaff.role],
      isOwner: false,
      businessId: business.id,
      businessName: business.name,
      password: payload.password,
      active: true,
      mustChangePassword: createdStaff.mustChangePassword,
      permissionOverrides: createdStaff.permissionOverrides,
    });

    setStaff((prev) => [...prev, createdStaff]);
    logActivity(
      `Created Staff Member: ${createdStaff.name}`,
      `Roles: ${roles.join(' + ')} | Phone: +91 ${cleanPhone}`
    );
    recordSensitiveStaffAudit(
      'staff_created',
      'STAFF_MEMBER_CREATED',
      `Created staff member "${createdStaff.name}" (+91 ${cleanPhone}) with roles [${roles.join(', ')}].`,
      createdStaff.id,
      createdStaff.name
    );

    return { success: true, staff: createdStaff };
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
    }
  ): Promise<{ success: boolean; staff?: Staff; error?: string }> => {
    if (!isCurrentStaffOwner) {
      return {
        success: false,
        error: 'Only the Business Owner can modify staff roles or granular permissions.',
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

    const matrix = calculateEffectivePermissions(nextRoles, nextOverrides, isOwn);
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
        addCustomer,
        updateCustomer,
        addSupplier,
        updateSupplier,
        recordKhataEntry,
        addExpense,
        processSalesReturn,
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
        markNotificationRead,
        markAllNotificationsRead,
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
        triggerManualSync,
        restoreFromFirebaseCloud,
        analytics,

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
