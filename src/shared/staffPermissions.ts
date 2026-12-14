/**
 * VYAPARISE — Deterministic Multi-Role & Granular Permission Engine
 * Shared between Server (Express API / RBAC Middleware) and Client (React Context / Views)
 *
 * Rules:
 * 1. Owner ('owner') ALWAYS has complete, unrestricted access to all 18 modules and all 10 granular actions.
 * 2. Staff can hold one or multiple roles simultaneously (e.g., ['cashier', 'inventory_manager']).
 * 3. Effective permissions = Union of default permissions of all assigned roles + explicit Owner custom overrides ('allow' | 'deny').
 * 4. Explicit 'deny' overrides win over role defaults; explicit 'allow' overrides grant access even if not in role defaults.
 * 5. Ordinary employees can never select or assign themselves the 'owner' role.
 */

export type StaffRoleId = 'owner' | 'manager' | 'accountant' | 'inventory_manager' | 'cashier';

export type AssignableStaffRoleId = Exclude<StaffRoleId, 'owner'>;

export type PermissionModuleId =
  | 'dashboard'
  | 'billing'
  | 'invoices'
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
  | 'ai_assistant'
  | 'staff'
  | 'notifications'
  | 'settings'
  | 'subscription';

export type PermissionActionId =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'cancel'
  | 'refund'
  | 'export'
  | 'print'
  | 'manage';

export type OverrideEffect = 'allow' | 'deny' | 'inherit';

export type ModuleActionOverrides = Partial<Record<PermissionActionId, OverrideEffect>>;

export type GranularPermissionOverrides = Partial<Record<PermissionModuleId, ModuleActionOverrides>>;

export type EffectiveModulePermissions = Record<PermissionActionId, boolean>;

export type EffectivePermissionsMatrix = Record<PermissionModuleId, EffectiveModulePermissions>;
export type EffectivePermissionMatrix = EffectivePermissionsMatrix;

/**
 * Tenant-specific configurable role templates map (keyed by StaffRoleId per businessId).
 * Allows each tenant to customize the default permission matrix for Manager, Cashier,
 * Accountant, and Inventory Manager while Owner always retains full unrestricted access.
 */
export type TenantRolePermissionTemplates = Partial<Record<StaffRoleId, EffectivePermissionsMatrix>>;

/**
 * Tenant-scoped Role Assignment record stored under /merchants/{businessId}/roleAssignments/{assignmentId}
 */
export interface TenantRoleAssignmentRecord {
  id: string;
  businessId: string;
  staffId: string;
  userId?: string;
  staffName: string;
  staffEmail?: string;
  staffPhone: string;
  primaryRole: StaffRoleId;
  roles: StaffRoleId[];
  isOwner: boolean;
  branchIds?: string[];
  permissionOverrides: GranularPermissionOverrides;
  active: boolean;
  assignedBy: string;
  assignedAt: string;
  updatedAt: string;
}

export interface RoleDefinition {
  id: StaffRoleId;
  name: string;
  shortLabel: string;
  shortName?: string;
  tagline: string;
  description: string;
  badgeColor: string;
  assignableToStaff: boolean;
  highlights: string[];
}

export interface ModuleDefinition {
  id: PermissionModuleId;
  name: string;
  description: string;
  category: 'Core Operations' | 'Parties & Ledgers' | 'Finance & Compliance' | 'Tools & Administration';
  applicableActions: PermissionActionId[];
}

export const ACTION_LABELS: Record<PermissionActionId, string> = {
  view: 'View',
  create: 'Create',
  edit: 'Edit',
  delete: 'Delete',
  approve: 'Approve',
  cancel: 'Cancel',
  refund: 'Refund',
  export: 'Export',
  print: 'Print',
  manage: 'Manage',
};

export const ALL_PERMISSION_ACTIONS: { id: PermissionActionId; label: string; description: string }[] = [
  { id: 'view', label: 'View', description: 'View module screen, records, and summaries' },
  { id: 'create', label: 'Create', description: 'Create new bills, entries, or records' },
  { id: 'edit', label: 'Edit', description: 'Modify existing records or details' },
  { id: 'delete', label: 'Delete', description: 'Delete or remove records' },
  { id: 'approve', label: 'Approve', description: 'Approve adjustments, returns, or requests' },
  { id: 'cancel', label: 'Cancel', description: 'Cancel finalized invoices or orders' },
  { id: 'refund', label: 'Refund', description: 'Process customer refunds or credit notes' },
  { id: 'export', label: 'Export', description: 'Export CSV, JSON, Excel, or GSTR payloads' },
  { id: 'print', label: 'Print', description: 'Print invoices, receipts, barcodes, or reports' },
  { id: 'manage', label: 'Manage', description: 'Configure module settings and advanced controls' },
];

export const PERMISSION_MODULES: ModuleDefinition[] = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    description: 'Overview metrics, daily sales summary, alerts, and operational KPIs',
    category: 'Core Operations',
    applicableActions: ['view', 'export', 'manage'],
  },
  {
    id: 'billing',
    name: 'POS / Quick Billing (Sales)',
    description: 'Fast counter billing, barcode scanning, payment collection, and receipt printing',
    category: 'Core Operations',
    applicableActions: ['view', 'create', 'edit', 'approve', 'print', 'manage'],
  },
  {
    id: 'invoices',
    name: 'Invoices & Sales Register',
    description: 'Tax invoices, bills of supply, quotations, proforma invoices, and cancellations',
    category: 'Core Operations',
    applicableActions: ['view', 'create', 'edit', 'delete', 'cancel', 'export', 'print', 'manage'],
  },
  {
    id: 'purchases',
    name: 'Purchases & Inward Bills',
    description: 'Supplier inward bills, stock-in entries, and purchase settlements',
    category: 'Core Operations',
    applicableActions: ['view', 'create', 'edit', 'delete', 'approve', 'cancel', 'export', 'print'],
  },
  {
    id: 'inventory',
    name: 'Inventory & Stock',
    description: 'Product catalog, categories, variants, stock adjustments, and movement logs',
    category: 'Core Operations',
    applicableActions: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'print', 'manage'],
  },
  {
    id: 'customers',
    name: 'Customers',
    description: 'Customer directory, GSTIN profiles, credit limits, and purchase history',
    category: 'Parties & Ledgers',
    applicableActions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
  },
  {
    id: 'suppliers',
    name: 'Suppliers',
    description: 'Supplier directory, payment terms, inward history, and payables',
    category: 'Parties & Ledgers',
    applicableActions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
  },
  {
    id: 'khata',
    name: 'Khata / Udhaar',
    description: 'Customer and supplier credit ledgers, payment-in/out entries, and reminders',
    category: 'Parties & Ledgers',
    applicableActions: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'print'],
  },
  {
    id: 'expenses',
    name: 'Expenses',
    description: 'Store operational expenses, rent, utility bills, salaries, and vouchers',
    category: 'Finance & Compliance',
    applicableActions: ['view', 'create', 'edit', 'delete', 'approve', 'export', 'print'],
  },
  {
    id: 'returns',
    name: 'Returns & Credit Notes',
    description: 'Customer sales returns (Credit Notes) and supplier purchase returns (Debit Notes)',
    category: 'Core Operations',
    applicableActions: ['view', 'create', 'edit', 'approve', 'cancel', 'refund', 'export', 'print'],
  },
  {
    id: 'reports',
    name: 'Financial Reports & P&L',
    description: 'Profit & Loss statements, sales analytics, inventory valuation, and shift reports',
    category: 'Finance & Compliance',
    applicableActions: ['view', 'export', 'print', 'manage'],
  },
  {
    id: 'gst',
    name: 'GST Reports & ITC',
    description: 'GSTR-1, GSTR-3B, HSN summaries, Input Tax Credit (ITC), and CA filing exports',
    category: 'Finance & Compliance',
    applicableActions: ['view', 'approve', 'export', 'print', 'manage'],
  },
  {
    id: 'barcode_manager',
    name: 'Barcode Management',
    description: 'EAN-13 / Code-128 generation, label sheet printing, and barcode audit history',
    category: 'Tools & Administration',
    applicableActions: ['view', 'create', 'edit', 'delete', 'export', 'print', 'manage'],
  },
  {
    id: 'ai_assistant',
    name: 'AI Assistant',
    description: 'Business intelligence queries, reorder insights, and product cataloging helper',
    category: 'Tools & Administration',
    applicableActions: ['view', 'create', 'export', 'manage'],
  },
  {
    id: 'staff',
    name: 'Staff & Roles (RBAC)',
    description: 'Employee accounts, multi-role assignments, granular permissions, and security audit logs',
    category: 'Tools & Administration',
    applicableActions: ['view', 'create', 'edit', 'delete', 'approve', 'manage'],
  },
  {
    id: 'notifications',
    name: 'Notifications',
    description: 'Low stock alerts, payment due reminders, and operational activity feed',
    category: 'Tools & Administration',
    applicableActions: ['view', 'edit', 'delete', 'manage'],
  },
  {
    id: 'settings',
    name: 'Settings & Profile',
    description: 'Business profile, GSTIN, bank details, invoice templates, and cloud backup',
    category: 'Tools & Administration',
    applicableActions: ['view', 'edit', 'export', 'manage'],
  },
  {
    id: 'subscription',
    name: 'Payments and Subscription',
    description: 'Cart & Plans, monthly/yearly SaaS subscriptions, and paid invoice template unlocks',
    category: 'Tools & Administration',
    applicableActions: ['view', 'create', 'cancel', 'refund', 'export', 'print', 'manage'],
  },
];

export const PREDEFINED_ROLES: Record<StaffRoleId, RoleDefinition> = {
  owner: {
    id: 'owner',
    name: 'Owner',
    shortLabel: 'Owner',
    tagline: 'Unrestricted Full Access to Everything',
    description:
      'Complete access to all 18 modules, settings, financial reports, GST data, subscriptions, staff accounts, and security audit logs.',
    badgeColor: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
    assignableToStaff: false,
    highlights: [
      'Complete access to every module & setting',
      'Create, edit, activate, deactivate & remove staff',
      'Configure tenant-wide role permissions & staff overrides',
      'Full access to P&L, GST Reports, Subscriptions & Audit Logs',
    ],
  },
  manager: {
    id: 'manager',
    name: 'Manager',
    shortLabel: 'Manager',
    tagline: 'Store Operations, Sales, Inventory & Supervision',
    description:
      'Manages daily store operations, POS billing, sales invoices, customer & supplier records, purchases, permitted returns, inventory management, and operational reports.',
    badgeColor: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
    assignableToStaff: true,
    highlights: [
      'Dashboard, POS Billing & Sales Invoices',
      'Inventory, Customers, Suppliers & Purchase Bills',
      'Sales/Purchase Returns & Stock Supervision',
      'Operational Reports & Notifications',
    ],
  },
  accountant: {
    id: 'accountant',
    name: 'Accountant',
    shortLabel: 'Accountant',
    tagline: 'GST Reports, Ledgers, Expenses & Financial P&L',
    description:
      'Handles accounting, Khata ledgers, expenses, GST reports (GSTR-1, GSTR-3B, ITC), Profit & Loss statements, payment settlements, and CA report exports without deleting finalized records.',
    badgeColor: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
    assignableToStaff: true,
    highlights: [
      'View Sales, Invoices, Purchases & Settlements',
      'Manage Expenses & Khata / Customer-Supplier Ledgers',
      'Full GST Reports, ITC & Profit/Loss Financial Reports',
      'Export Accounting & CA Compliance Reports',
    ],
  },
  inventory_manager: {
    id: 'inventory_manager',
    name: 'Inventory Manager',
    shortLabel: 'Inventory Mgr',
    tagline: 'Products, Stock Adjustments, Barcodes & Inward Bills',
    description:
      'Controls product catalog, categories, variants, stock levels, stock adjustments, barcode generation & printing, low-stock reports, and supplier purchases.',
    badgeColor: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
    assignableToStaff: true,
    highlights: [
      'Add & Edit Products, Categories & Variants',
      'Manage Stock Levels, Adjustments & Movement History',
      'Barcode Generation, Printing & Barcode Info',
      'Low-Stock Reports, Purchases & Suppliers',
    ],
  },
  cashier: {
    id: 'cashier',
    name: 'Cashier',
    shortLabel: 'Cashier',
    tagline: 'Fast Counter POS Billing, Barcodes & Customer Receipts',
    description:
      'Focused on counter POS / Quick Billing, scanning product barcodes, creating sales bills, collecting payments, printing invoices, and adding walk-in customers.',
    badgeColor: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    assignableToStaff: true,
    highlights: [
      'POS / Quick Billing & Barcode Scanning',
      'Create Sales Bills & Collect Payments',
      'Generate & Print Customer Invoices',
      'View & Add Customers + View Shift Billing Summary',
    ],
  },
};

export const ROLE_DEFINITIONS = PREDEFINED_ROLES;

export const ASSIGNABLE_STAFF_ROLES: RoleDefinition[] = [
  PREDEFINED_ROLES.manager,
  PREDEFINED_ROLES.accountant,
  PREDEFINED_ROLES.inventory_manager,
  PREDEFINED_ROLES.cashier,
];

function createEmptyModulePermissions(): EffectiveModulePermissions {
  return {
    view: false,
    create: false,
    edit: false,
    delete: false,
    approve: false,
    cancel: false,
    refund: false,
    export: false,
    print: false,
    manage: false,
  };
}

function createFullModulePermissions(): EffectiveModulePermissions {
  return {
    view: true,
    create: true,
    edit: true,
    delete: true,
    approve: true,
    cancel: true,
    refund: true,
    export: true,
    print: true,
    manage: true,
  };
}

export function createEmptyMatrix(): EffectivePermissionsMatrix {
  return {
    dashboard: createEmptyModulePermissions(),
    billing: createEmptyModulePermissions(),
    invoices: createEmptyModulePermissions(),
    purchases: createEmptyModulePermissions(),
    inventory: createEmptyModulePermissions(),
    customers: createEmptyModulePermissions(),
    suppliers: createEmptyModulePermissions(),
    khata: createEmptyModulePermissions(),
    expenses: createEmptyModulePermissions(),
    returns: createEmptyModulePermissions(),
    reports: createEmptyModulePermissions(),
    gst: createEmptyModulePermissions(),
    barcode_manager: createEmptyModulePermissions(),
    ai_assistant: createEmptyModulePermissions(),
    staff: createEmptyModulePermissions(),
    notifications: createEmptyModulePermissions(),
    settings: createEmptyModulePermissions(),
    subscription: createEmptyModulePermissions(),
  };
}

export function createFullOwnerMatrix(): EffectivePermissionsMatrix {
  return {
    dashboard: createFullModulePermissions(),
    billing: createFullModulePermissions(),
    invoices: createFullModulePermissions(),
    purchases: createFullModulePermissions(),
    inventory: createFullModulePermissions(),
    customers: createFullModulePermissions(),
    suppliers: createFullModulePermissions(),
    khata: createFullModulePermissions(),
    expenses: createFullModulePermissions(),
    returns: createFullModulePermissions(),
    reports: createFullModulePermissions(),
    gst: createFullModulePermissions(),
    barcode_manager: createFullModulePermissions(),
    ai_assistant: createFullModulePermissions(),
    staff: createFullModulePermissions(),
    notifications: createFullModulePermissions(),
    settings: createFullModulePermissions(),
    subscription: createFullModulePermissions(),
  };
}

function grantActions(
  matrix: EffectivePermissionsMatrix,
  moduleId: PermissionModuleId,
  actions: PermissionActionId[]
) {
  const mod = matrix[moduleId];
  for (const act of actions) {
    mod[act] = true;
  }
}

export function clonePermissionsMatrix(source: EffectivePermissionsMatrix): EffectivePermissionsMatrix {
  const copy = createEmptyMatrix();
  for (const mod of PERMISSION_MODULES) {
    for (const act of mod.applicableActions) {
      copy[mod.id][act] = Boolean(source?.[mod.id]?.[act]);
    }
  }
  return copy;
}

/**
 * Returns the factory default permission matrix for a single predefined role.
 */
export function getFactoryRoleDefaultMatrix(role: StaffRoleId): EffectivePermissionsMatrix {
  if (role === 'owner') {
    return createFullOwnerMatrix();
  }

  const m = createEmptyMatrix();

  if (role === 'manager') {
    grantActions(m, 'dashboard', ['view', 'export']);
    grantActions(m, 'billing', ['view', 'create', 'edit', 'approve', 'print']);
    grantActions(m, 'invoices', ['view', 'create', 'edit', 'export', 'print']);
    grantActions(m, 'purchases', ['view', 'create', 'edit', 'approve', 'export', 'print']);
    grantActions(m, 'inventory', ['view', 'create', 'edit', 'export', 'print']);
    grantActions(m, 'customers', ['view', 'create', 'edit', 'export']);
    grantActions(m, 'suppliers', ['view', 'create', 'edit', 'export']);
    grantActions(m, 'khata', ['view', 'create', 'edit', 'print']);
    grantActions(m, 'expenses', ['view', 'create', 'edit', 'print']);
    grantActions(m, 'returns', ['view', 'create', 'edit', 'approve', 'refund', 'print']);
    grantActions(m, 'reports', ['view', 'export', 'print']);
    grantActions(m, 'barcode_manager', ['view', 'create', 'print']);
    grantActions(m, 'ai_assistant', ['view', 'create']);
    grantActions(m, 'notifications', ['view', 'edit']);
    return m;
  }

  if (role === 'accountant') {
    grantActions(m, 'dashboard', ['view', 'export']);
    grantActions(m, 'invoices', ['view', 'export', 'print']);
    grantActions(m, 'purchases', ['view', 'export', 'print']);
    grantActions(m, 'inventory', ['view', 'export']);
    grantActions(m, 'customers', ['view', 'export']);
    grantActions(m, 'suppliers', ['view', 'export']);
    grantActions(m, 'khata', ['view', 'create', 'edit', 'export', 'print']);
    grantActions(m, 'expenses', ['view', 'create', 'edit', 'approve', 'export', 'print']);
    grantActions(m, 'returns', ['view', 'export', 'print']);
    grantActions(m, 'reports', ['view', 'export', 'print']);
    grantActions(m, 'gst', ['view', 'approve', 'export', 'print', 'manage']);
    grantActions(m, 'notifications', ['view']);
    return m;
  }

  if (role === 'inventory_manager') {
    grantActions(m, 'dashboard', ['view']);
    grantActions(m, 'inventory', ['view', 'create', 'edit', 'approve', 'export', 'print', 'manage']);
    grantActions(m, 'purchases', ['view', 'create', 'edit', 'export', 'print']);
    grantActions(m, 'suppliers', ['view', 'create', 'edit', 'export']);
    grantActions(m, 'barcode_manager', ['view', 'create', 'edit', 'export', 'print', 'manage']);
    grantActions(m, 'returns', ['view', 'create', 'print']);
    grantActions(m, 'reports', ['view', 'export', 'print']);
    grantActions(m, 'notifications', ['view', 'edit']);
    return m;
  }

  if (role === 'cashier') {
    grantActions(m, 'dashboard', ['view']);
    grantActions(m, 'billing', ['view', 'create', 'print']);
    grantActions(m, 'invoices', ['view', 'create', 'print']);
    grantActions(m, 'inventory', ['view']);
    grantActions(m, 'customers', ['view', 'create']);
    grantActions(m, 'barcode_manager', ['view', 'print']);
    grantActions(m, 'notifications', ['view']);
    return m;
  }

  return m;
}

/**
 * Returns the tenant's active default permission matrix for a role (falling back to factory defaults).
 */
export function getRoleDefaultMatrix(
  role: StaffRoleId,
  tenantRoleTemplates?: TenantRolePermissionTemplates
): EffectivePermissionsMatrix {
  if (role === 'owner') {
    return createFullOwnerMatrix();
  }
  const customTemplate = tenantRoleTemplates?.[role];
  if (customTemplate) {
    return clonePermissionsMatrix(customTemplate);
  }
  return getFactoryRoleDefaultMatrix(role);
}

/**
 * Generates a complete initial set of role templates for a tenant.
 */
export function createDefaultTenantRoleTemplates(): Record<StaffRoleId, EffectivePermissionsMatrix> {
  return {
    owner: createFullOwnerMatrix(),
    manager: getFactoryRoleDefaultMatrix('manager'),
    accountant: getFactoryRoleDefaultMatrix('accountant'),
    inventory_manager: getFactoryRoleDefaultMatrix('inventory_manager'),
    cashier: getFactoryRoleDefaultMatrix('cashier'),
  };
}

/**
 * Normalizes a staff member's roles array, ensuring valid roles and fallback to primary role.
 */
export function normalizeStaffRoles(
  primaryRole?: StaffRoleId,
  roles?: StaffRoleId[],
  isOwner?: boolean
): StaffRoleId[] {
  if (isOwner === true || (isOwner === undefined && primaryRole === 'owner')) {
    return ['owner'];
  }

  const validSet = new Set<StaffRoleId>();
  if (Array.isArray(roles)) {
    for (const r of roles) {
      if (r && r in PREDEFINED_ROLES && r !== 'owner') {
        validSet.add(r);
      }
    }
  }
  if (validSet.size === 0 && primaryRole && primaryRole in PREDEFINED_ROLES && primaryRole !== 'owner') {
    validSet.add(primaryRole);
  }
  if (validSet.size === 0) {
    validSet.add('cashier');
  }
  return Array.from(validSet);
}

/**
 * Combines default permissions from multiple roles (Union of role defaults), respecting tenant role templates.
 */
export function getCombinedRoleDefaults(
  roles: StaffRoleId[],
  tenantRoleTemplates?: TenantRolePermissionTemplates
): EffectivePermissionsMatrix {
  if (roles.includes('owner')) {
    return createFullOwnerMatrix();
  }

  const combined = createEmptyMatrix();
  for (const role of roles) {
    const roleMatrix = getRoleDefaultMatrix(role, tenantRoleTemplates);
    for (const mod of PERMISSION_MODULES) {
      for (const act of mod.applicableActions) {
        if (roleMatrix[mod.id][act]) {
          combined[mod.id][act] = true;
        }
      }
    }
  }
  return combined;
}

/**
 * Deterministically calculates effective permissions given:
 * - assigned roles (one or multiple)
 * - custom Owner overrides ('allow' | 'deny')
 * - isOwner flag
 * - optional tenant-specific configurable role templates
 *
 * Owner ALWAYS receives 100% full permissions across every module and action.
 */
export function calculateEffectivePermissions(
  roles: StaffRoleId[],
  overrides?: GranularPermissionOverrides,
  isOwner = false,
  tenantRoleTemplates?: TenantRolePermissionTemplates
): EffectivePermissionsMatrix {
  if (isOwner || roles.includes('owner')) {
    return createFullOwnerMatrix();
  }

  // Step 1: Union of all assigned roles' default permissions (using tenant's configured role templates)
  const matrix = getCombinedRoleDefaults(roles, tenantRoleTemplates);

  // Step 2: Apply explicit custom overrides ('allow' or 'deny')
  if (overrides) {
    for (const mod of PERMISSION_MODULES) {
      const modOverrides = overrides[mod.id];
      if (!modOverrides) continue;

      for (const act of mod.applicableActions) {
        const effect = modOverrides[act];
        if (effect === 'allow') {
          matrix[mod.id][act] = true;
        } else if (effect === 'deny') {
          matrix[mod.id][act] = false;
        }
      }

      // If any action in a module is allowed, ensure 'view' is also true unless explicitly denied
      const hasAnyActionAllowed = mod.applicableActions.some(
        (act) => act !== 'view' && matrix[mod.id][act]
      );
      if (hasAnyActionAllowed && modOverrides.view !== 'deny') {
        matrix[mod.id].view = true;
      }
    }
  }

  return matrix;
}

/**
 * Checks whether a specific module + action is permitted.
 */
export function checkGranularPermission(
  matrix: EffectivePermissionsMatrix,
  moduleId: PermissionModuleId,
  action: PermissionActionId = 'view',
  isOwner = false
): boolean {
  if (isOwner) return true;
  return Boolean(matrix?.[moduleId]?.[action]);
}

/**
 * Converts an EffectivePermissionsMatrix into the legacy 11-flag `StaffPermissions` object
 * so all existing components in VYAPARISE remain 100% backward-compatible.
 */
export function matrixToLegacyPermissions(
  matrix: EffectivePermissionsMatrix,
  isOwner = false
): {
  viewSales: boolean;
  createInvoice: boolean;
  editInvoice: boolean;
  cancelInvoice: boolean;
  viewProfit: boolean;
  viewGst: boolean;
  manageInventory: boolean;
  manageCustomers: boolean;
  manageSuppliers: boolean;
  manageExpenses: boolean;
  manageSettings: boolean;
  applyDiscount: boolean;
  maxDiscountPercent: number;
  maxDiscountFixed: number;
  requireDiscountApproval: boolean;
} {
  if (isOwner) {
    return {
      viewSales: true,
      createInvoice: true,
      editInvoice: true,
      cancelInvoice: true,
      viewProfit: true,
      viewGst: true,
      manageInventory: true,
      manageCustomers: true,
      manageSuppliers: true,
      manageExpenses: true,
      manageSettings: true,
      applyDiscount: true,
      maxDiscountPercent: 100,
      maxDiscountFixed: 1000000,
      requireDiscountApproval: false,
    };
  }

  return {
    viewSales: matrix.dashboard.view || matrix.invoices.view || matrix.billing.view,
    createInvoice: matrix.billing.create || matrix.invoices.create,
    editInvoice: matrix.invoices.edit || matrix.billing.edit,
    cancelInvoice: matrix.invoices.cancel,
    viewProfit: matrix.reports.view,
    viewGst: matrix.gst.view,
    manageInventory: matrix.inventory.create || matrix.inventory.edit || matrix.inventory.manage,
    manageCustomers: matrix.customers.view || matrix.customers.create || matrix.customers.edit,
    manageSuppliers: matrix.suppliers.view || matrix.suppliers.create || matrix.suppliers.edit,
    manageExpenses: matrix.expenses.view || matrix.expenses.create || matrix.expenses.edit,
    manageSettings: matrix.settings.edit || matrix.settings.manage,
    applyDiscount: matrix.billing.create || matrix.billing.edit,
    maxDiscountPercent: matrix.billing.approve ? 50 : 15,
    maxDiscountFixed: matrix.billing.approve ? 10000 : 1000,
    requireDiscountApproval: !matrix.billing.approve,
  };
}

/**
 * Computes custom overrides by diffing a target desired boolean matrix against the combined role defaults.
 */
export function computeOverridesFromDesiredMatrix(
  roles: StaffRoleId[],
  desiredMatrix: EffectivePermissionsMatrix,
  tenantRoleTemplates?: TenantRolePermissionTemplates
): GranularPermissionOverrides {
  if (roles.includes('owner')) return {};

  const roleDefaults = getCombinedRoleDefaults(roles, tenantRoleTemplates);
  const overrides: GranularPermissionOverrides = {};

  for (const mod of PERMISSION_MODULES) {
    const modDiff: ModuleActionOverrides = {};
    let hasDiff = false;

    for (const act of mod.applicableActions) {
      const defVal = Boolean(roleDefaults[mod.id][act]);
      const curVal = Boolean(desiredMatrix[mod.id][act]);
      if (curVal !== defVal) {
        modDiff[act] = curVal ? 'allow' : 'deny';
        hasDiff = true;
      }
    }

    if (hasDiff) {
      overrides[mod.id] = modDiff;
    }
  }

  return overrides;
}

/**
 * Summarizes effective permissions for a staff card / table row.
 */
export function summarizePermissions(matrix: EffectivePermissionsMatrix, isOwner = false): {
  accessibleModulesCount: number;
  totalModulesCount: number;
  grantedActionsCount: number;
  totalApplicableActionsCount: number;
  moduleNames: string[];
} {
  const totalModulesCount = PERMISSION_MODULES.length;
  let totalApplicableActionsCount = 0;
  let grantedActionsCount = 0;
  const moduleNames: string[] = [];

  for (const mod of PERMISSION_MODULES) {
    totalApplicableActionsCount += mod.applicableActions.length;
    if (isOwner) {
      grantedActionsCount += mod.applicableActions.length;
      moduleNames.push(mod.name);
      continue;
    }

    const modPerms = matrix[mod.id];
    if (modPerms?.view) {
      moduleNames.push(mod.name);
    }
    for (const act of mod.applicableActions) {
      if (modPerms?.[act]) {
        grantedActionsCount++;
      }
    }
  }

  return {
    accessibleModulesCount: isOwner ? totalModulesCount : moduleNames.length,
    totalModulesCount,
    grantedActionsCount,
    totalApplicableActionsCount,
    moduleNames,
  };
}

/**
 * Maps an AppView to its corresponding PermissionModuleId for sidebar & route protection.
 */
export function mapViewToPermissionModule(view: string): PermissionModuleId | null {
  switch (view) {
    case 'dashboard':
      return 'dashboard';
    case 'billing':
      return 'billing';
    case 'invoices':
    case 'quotations':
      return 'invoices';
    case 'purchases':
      return 'purchases';
    case 'inventory':
      return 'inventory';
    case 'customers':
      return 'customers';
    case 'suppliers':
      return 'suppliers';
    case 'khata':
      return 'khata';
    case 'expenses':
      return 'expenses';
    case 'returns':
      return 'returns';
    case 'reports':
      return 'reports';
    case 'gst':
      return 'gst';
    case 'barcode_manager':
      return 'barcode_manager';
    case 'ai_assistant':
      return 'ai_assistant';
    case 'staff':
      return 'staff';
    case 'notifications':
      return 'notifications';
    case 'settings':
      return 'settings';
    case 'cart':
    case 'orders':
    case 'subscription':
    case 'addons':
    case 'referrals':
      return 'subscription';
    default:
      return null;
  }
}
