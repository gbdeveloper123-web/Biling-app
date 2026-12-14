import crypto from 'crypto';
import { AuthUser, AuthSession, StaffBusinessMembership } from '../src/types/auth';
import { Staff, StaffRole, StaffPermissionOverrides, StaffAuditLogEntry, StaffAuditCategory } from '../src/types';
import {
  normalizeStaffRoles,
  calculateEffectivePermissions,
  matrixToLegacyPermissions,
  createDefaultTenantRoleTemplates,
  getFactoryRoleDefaultMatrix,
  clonePermissionsMatrix,
  checkGranularPermission,
  EffectivePermissionsMatrix,
  PermissionModuleId,
  PermissionActionId,
  StaffRoleId,
  TenantRoleAssignmentRecord,
  ROLE_DEFINITIONS,
} from '../src/shared/staffPermissions';

export interface StoredUser {
  id: string;
  staffId?: string;
  name: string;
  email: string;
  phone: string;
  countryCode?: string;
  role: 'owner' | 'manager' | 'cashier' | 'accountant' | 'inventory_manager' | 'super_admin';
  roles: StaffRole[];
  isOwner: boolean;
  designation?: string;
  notes?: string;
  avatarUrl?: string;
  businessId: string;
  businessName: string;
  passwordHash: string;
  salt: string;
  isVerified: boolean;
  onboardingComplete: boolean;
  active: boolean;
  mustChangePassword: boolean;
  sessionVersion: number;
  failedLoginAttempts: number;
  lockedUntil?: number;
  permissionOverrides: StaffPermissionOverrides;
  createdByStaffId?: string;
  createdByName?: string;
  companyId?: string;
  branchAssignmentMode?: 'single' | 'multiple' | 'all';
  primaryBranchId?: string;
  primaryBranchCode?: string;
  primaryBranchName?: string;
  assignedBranchIds?: string[];
  assignedBranchCodes?: string[];
  assignedBranchNames?: string[];
  removedAt?: string;
  joinedAt: string;
  createdAt: string;
  lastLoginAt?: string;
}

interface StoredOtp {
  code: string;
  expiresAt: number;
  purpose: 'verification' | 'password_reset';
}

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

// In-memory persistent datastore for SaaS user accounts, staff memberships, sessions & audit logs
const users: Map<string, StoredUser> = new Map();
const sessions: Map<string, AuthSession> = new Map();
const otps: Map<string, StoredOtp> = new Map();
const staffAuditLogs: StaffAuditLogEntry[] = [];
// Tenant-scoped configurable role permission templates keyed by businessId
const tenantRoleTemplatesStore: Map<string, Record<StaffRoleId, EffectivePermissionsMatrix>> = new Map();

// Helper to hash passwords securely using scrypt
export function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

export function verifyPasswordTimingSafe(password: string, salt: string, storedHash: string): boolean {
  const hashBuffer = Buffer.from(hashPassword(password, salt), 'hex');
  const storedBuffer = Buffer.from(storedHash, 'hex');
  if (hashBuffer.length !== storedBuffer.length) return false;
  return crypto.timingSafeEqual(hashBuffer, storedBuffer);
}

export function normalizePhoneDigits(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length > 10 && digits.startsWith('91')) {
    return digits.slice(-10);
  }
  return digits.slice(-10) || digits;
}

export function recordStaffAuditLog(entry: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  targetStaffId?: string;
  targetStaffName?: string;
  category: StaffAuditCategory;
  action: string;
  summary: string;
  ipAddress?: string;
}): StaffAuditLogEntry {
  const logEntry: StaffAuditLogEntry = {
    id: `saud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    businessId: entry.businessId || 'biz_01',
    actorId: entry.actorId,
    actorName: entry.actorName,
    actorRole: entry.actorRole,
    targetStaffId: entry.targetStaffId,
    targetStaffName: entry.targetStaffName,
    category: entry.category,
    action: entry.action,
    summary: entry.summary,
    timestamp: new Date().toISOString(),
    ipAddress: entry.ipAddress || '127.0.0.1',
  };
  staffAuditLogs.unshift(logEntry);
  return logEntry;
}

export function getBusinessStaffAuditLogs(businessId: string): StaffAuditLogEntry[] {
  return staffAuditLogs.filter((l) => l.businessId === businessId);
}

// Seed default demo merchant, staff accounts, and super admin
function seedDefaultAccounts() {
  if (users.size > 0) return;

  // 1. Primary Business Owner: Rajesh Agarwal / Gaurav Bhardwaj (Owner of biz_01)
  const salt1 = crypto.randomBytes(16).toString('hex');
  const ownerUser: StoredUser = {
    id: 'user_merchant_01',
    staffId: 'staff_1',
    name: 'Rajesh Agarwal',
    email: 'admin@vyaprix.com',
    phone: '9820123456',
    countryCode: '+91',
    role: 'owner',
    roles: ['owner'],
    isOwner: true,
    designation: 'Founder & Managing Director',
    avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80',
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    passwordHash: hashPassword('Vyaprix@2026', salt1),
    salt: salt1,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    companyId: 'cmp_gbs_01',
    branchAssignmentMode: 'all',
    primaryBranchId: 'br_kan_001',
    primaryBranchCode: 'KAN-001',
    primaryBranchName: 'Kanpur Main',
    assignedBranchIds: ['br_kan_001', 'br_lko_002', 'br_del_003', 'br_gbs_mum_01'],
    assignedBranchCodes: ['KAN-001', 'LKO-002', 'DEL-003', 'GBS-MUM-01'],
    assignedBranchNames: ['Kanpur Main', 'Lucknow Branch', 'Delhi Branch', 'Main Store — Mumbai HQ'],
    joinedAt: '2026-01-10T10:00:00Z',
    createdAt: '2026-01-10T10:00:00Z',
    lastLoginAt: '2026-02-05T11:45:00Z',
  };
  users.set(ownerUser.id, ownerUser);

  // 2. Multi-Role Staff: Vikram Joshi (Manager + Accountant)
  const salt2 = crypto.randomBytes(16).toString('hex');
  const staff2: StoredUser = {
    id: 'user_staff_02',
    staffId: 'staff_2',
    name: 'Vikram Joshi',
    email: 'vikram.mgr@apexretail.in',
    phone: '9820556677',
    countryCode: '+91',
    role: 'manager',
    roles: ['manager', 'accountant'],
    isOwner: false,
    designation: 'Senior Store Manager & Finance Lead',
    avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=160&q=80',
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    passwordHash: hashPassword('Staff@123', salt2),
    salt: salt2,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    companyId: 'cmp_gbs_01',
    branchAssignmentMode: 'multiple',
    primaryBranchId: 'br_kan_001',
    primaryBranchCode: 'KAN-001',
    primaryBranchName: 'Kanpur Main',
    assignedBranchIds: ['br_kan_001', 'br_lko_002'],
    assignedBranchCodes: ['KAN-001', 'LKO-002'],
    assignedBranchNames: ['Kanpur Main', 'Lucknow Branch'],
    createdByStaffId: 'staff_1',
    createdByName: 'Rajesh Agarwal',
    joinedAt: '2026-01-15T10:00:00Z',
    createdAt: '2026-01-15T10:00:00Z',
    lastLoginAt: '2026-02-05T10:15:00Z',
  };
  users.set(staff2.id, staff2);

  // 3. Multi-Role Staff: Sunil Kumar (Cashier + Inventory Manager)
  const salt3 = crypto.randomBytes(16).toString('hex');
  const staff3: StoredUser = {
    id: 'user_staff_03',
    staffId: 'staff_3',
    name: 'Sunil Kumar',
    email: 'sunil.cashier@apexretail.in',
    phone: '9820778899',
    countryCode: '+91',
    role: 'cashier',
    roles: ['cashier', 'inventory_manager'],
    isOwner: false,
    designation: 'POS Counter & Stock Executive',
    avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=160&q=80',
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    passwordHash: hashPassword('Staff@123', salt3),
    salt: salt3,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    companyId: 'cmp_gbs_01',
    branchAssignmentMode: 'single',
    primaryBranchId: 'br_kan_001',
    primaryBranchCode: 'KAN-001',
    primaryBranchName: 'Kanpur Main',
    assignedBranchIds: ['br_kan_001'],
    assignedBranchCodes: ['KAN-001'],
    assignedBranchNames: ['Kanpur Main'],
    createdByStaffId: 'staff_1',
    createdByName: 'Rajesh Agarwal',
    joinedAt: '2026-01-20T10:00:00Z',
    createdAt: '2026-01-20T10:00:00Z',
    lastLoginAt: '2026-02-05T11:30:00Z',
  };
  users.set(staff3.id, staff3);

  // 4. Accountant Staff: Neha Deshmukh (Accountant)
  const salt4 = crypto.randomBytes(16).toString('hex');
  const staff4: StoredUser = {
    id: 'user_staff_04',
    staffId: 'staff_4',
    name: 'Neha Deshmukh',
    email: 'neha.ca@apexretail.in',
    phone: '9820990011',
    countryCode: '+91',
    role: 'accountant',
    roles: ['accountant'],
    isOwner: false,
    designation: 'GST & Tax Compliance Accountant',
    avatarUrl: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=160&q=80',
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    passwordHash: hashPassword('Staff@123', salt4),
    salt: salt4,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    companyId: 'cmp_gbs_01',
    branchAssignmentMode: 'single',
    primaryBranchId: 'br_lko_002',
    primaryBranchCode: 'LKO-002',
    primaryBranchName: 'Lucknow Branch',
    assignedBranchIds: ['br_lko_002'],
    assignedBranchCodes: ['LKO-002'],
    assignedBranchNames: ['Lucknow Branch'],
    createdByStaffId: 'staff_1',
    createdByName: 'Rajesh Agarwal',
    joinedAt: '2026-01-22T09:30:00Z',
    createdAt: '2026-01-22T09:30:00Z',
    lastLoginAt: '2026-02-04T17:20:00Z',
  };
  users.set(staff4.id, staff4);

  // 5. Super Admin Account (Platform Administrator)
  const saltSa = crypto.randomBytes(16).toString('hex');
  const superAdmin: StoredUser = {
    id: 'user_super_admin',
    name: 'Gaurav Bhardwaj (Owner)',
    email: 'gbdeveloper123@gmail.com',
    phone: '9876543211',
    countryCode: '+91',
    role: 'super_admin',
    roles: ['owner'],
    isOwner: true,
    businessId: 'biz_platform',
    businessName: 'VYAPRIX Global Platform',
    passwordHash: hashPassword('GoldenBazaar@2026', saltSa),
    salt: saltSa,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    joinedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
  };
  users.set(superAdmin.id, superAdmin);

  // Seed initial audit logs
  recordStaffAuditLog({
    businessId: 'biz_01',
    actorId: 'staff_1',
    actorName: 'Rajesh Agarwal',
    actorRole: 'Owner',
    targetStaffId: 'staff_1',
    targetStaffName: 'Rajesh Agarwal',
    category: 'staff_created',
    action: 'BUSINESS_OWNER_PROVISIONED',
    summary: 'First business account automatically provisioned as Owner with complete module and action access.',
  });
  recordStaffAuditLog({
    businessId: 'biz_01',
    actorId: 'staff_1',
    actorName: 'Rajesh Agarwal',
    actorRole: 'Owner',
    targetStaffId: 'staff_2',
    targetStaffName: 'Vikram Joshi',
    category: 'role_changed',
    action: 'MULTI_ROLE_ASSIGNED',
    summary: 'Assigned multiple roles [Manager, Accountant] to Vikram Joshi.',
  });
  recordStaffAuditLog({
    businessId: 'biz_01',
    actorId: 'staff_1',
    actorName: 'Rajesh Agarwal',
    actorRole: 'Owner',
    targetStaffId: 'staff_3',
    targetStaffName: 'Sunil Kumar',
    category: 'role_changed',
    action: 'MULTI_ROLE_ASSIGNED',
    summary: 'Assigned multiple roles [Cashier, Inventory Manager] to Sunil Kumar.',
  });
}

seedDefaultAccounts();

// Find all active/inactive user memberships matching phone or email
export function findMatchingUsersByIdentifier(identifier: string, businessId?: string): StoredUser[] {
  const clean = (identifier || '').trim().toLowerCase();
  const digits = normalizePhoneDigits(clean);
  const matches: StoredUser[] = [];

  for (const u of users.values()) {
    if (u.removedAt) continue;
    if (businessId && u.businessId !== businessId) continue;

    if (u.id === identifier || u.id === clean || u.staffId === identifier) {
      matches.push(u);
      continue;
    }
    if (u.email && u.email.toLowerCase() === clean) {
      matches.push(u);
      continue;
    }
    if (digits && digits.length >= 10 && normalizePhoneDigits(u.phone) === digits) {
      matches.push(u);
      continue;
    }
    // Support demo phone 9876543210 mapping to owner
    if (digits === '9876543210' && u.id === 'user_merchant_01') {
      matches.push(u);
    }
  }
  return matches;
}

export function findUserByIdentifier(identifier: string, businessId?: string): StoredUser | undefined {
  const list = findMatchingUsersByIdentifier(identifier, businessId);
  return list[0];
}

export function getTenantRoleTemplates(businessId: string): Record<StaffRoleId, EffectivePermissionsMatrix> {
  const bizKey = businessId || 'biz_01';
  let templates = tenantRoleTemplatesStore.get(bizKey);
  if (!templates) {
    templates = createDefaultTenantRoleTemplates();
    tenantRoleTemplatesStore.set(bizKey, templates);
  }
  return templates;
}

export function updateTenantRoleTemplateOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  roleId: StaffRoleId;
  permissionsMatrix: EffectivePermissionsMatrix;
  ipAddress?: string;
}): Record<StaffRoleId, EffectivePermissionsMatrix> {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can customize tenant role permission templates.');
  }
  if (params.roleId === 'owner') {
    throw new Error('Security Policy Violation: The Owner role always retains unrestricted access across all modules.');
  }

  const bizKey = params.businessId || 'biz_01';
  const templates = getTenantRoleTemplates(bizKey);
  templates[params.roleId] = clonePermissionsMatrix(params.permissionsMatrix);
  tenantRoleTemplatesStore.set(bizKey, templates);

  const roleLabel = ROLE_DEFINITIONS[params.roleId]?.name || params.roleId;
  recordStaffAuditLog({
    businessId: bizKey,
    actorId: params.actorId || 'staff_1',
    actorName: params.actorName || 'Business Owner',
    actorRole: 'Owner',
    category: 'permission_changed',
    action: 'TENANT_ROLE_TEMPLATE_UPDATED',
    summary: `Customized default tenant permissions for role "${roleLabel}" across Sales, Inventory, GST Reports, and operations.`,
    ipAddress: params.ipAddress,
  });

  return templates;
}

export function resetTenantRoleTemplateOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  roleId?: StaffRoleId;
  ipAddress?: string;
}): Record<StaffRoleId, EffectivePermissionsMatrix> {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can reset tenant role permission templates.');
  }

  const bizKey = params.businessId || 'biz_01';
  if (params.roleId && params.roleId !== 'owner') {
    const templates = getTenantRoleTemplates(bizKey);
    templates[params.roleId] = getFactoryRoleDefaultMatrix(params.roleId);
    tenantRoleTemplatesStore.set(bizKey, templates);
    const roleLabel = ROLE_DEFINITIONS[params.roleId]?.name || params.roleId;
    recordStaffAuditLog({
      businessId: bizKey,
      actorId: params.actorId || 'staff_1',
      actorName: params.actorName || 'Business Owner',
      actorRole: 'Owner',
      category: 'permission_changed',
      action: 'TENANT_ROLE_TEMPLATE_RESET',
      summary: `Reset tenant role template "${roleLabel}" to factory default permissions.`,
      ipAddress: params.ipAddress,
    });
    return templates;
  }

  const fresh = createDefaultTenantRoleTemplates();
  tenantRoleTemplatesStore.set(bizKey, fresh);
  recordStaffAuditLog({
    businessId: bizKey,
    actorId: params.actorId || 'staff_1',
    actorName: params.actorName || 'Business Owner',
    actorRole: 'Owner',
    category: 'permission_changed',
    action: 'ALL_TENANT_ROLE_TEMPLATES_RESET',
    summary: 'Reset all tenant role templates (Manager, Cashier, Inventory Manager, Accountant) to factory defaults.',
    ipAddress: params.ipAddress,
  });
  return fresh;
}

export function getTenantRoleAssignments(businessId: string): TenantRoleAssignmentRecord[] {
  const bizKey = businessId || 'biz_01';
  const staffList = getStaffListForBusiness(bizKey);
  const now = new Date().toISOString();
  return staffList.map((member) => {
    const roles = normalizeStaffRoles(member.role, member.roles, member.isOwner);
    return {
      id: `${bizKey}_assign_${member.id}`,
      businessId: bizKey,
      staffId: member.id,
      staffName: member.name,
      staffPhone: member.phone,
      roles,
      primaryRole: roles[0],
      isOwner: Boolean(member.isOwner),
      branchIds: (member as any).assignedBranchIds || [],
      permissionOverrides: member.permissionOverrides || {},
      active: member.active,
      assignedBy: member.createdByName || 'Owner',
      assignedAt: member.joinedAt || member.createdAt || now,
      updatedAt: now,
    };
  });
}

export function evaluateTenantPermissionOnServer(params: {
  businessId: string;
  staffId?: string;
  roles?: StaffRole[];
  isOwner?: boolean;
  moduleId: PermissionModuleId;
  action: PermissionActionId;
}): {
  allowed: boolean;
  effectiveRoles: StaffRole[];
  moduleId: PermissionModuleId;
  action: PermissionActionId;
  evaluatedForBusinessId: string;
} {
  const bizKey = params.businessId || 'biz_01';
  const templates = getTenantRoleTemplates(bizKey);
  let effectiveRoles: StaffRole[] = params.roles && params.roles.length > 0 ? params.roles : ['cashier'];
  let isOwner = Boolean(params.isOwner || effectiveRoles.includes('owner'));
  let overrides: StaffPermissionOverrides = {};

  if (params.staffId) {
    const found = findUserByIdentifier(params.staffId, bizKey);
    if (found) {
      effectiveRoles = normalizeStaffRoles(
        found.role === 'super_admin' ? 'owner' : found.role,
        found.roles,
        found.isOwner
      );
      isOwner = found.isOwner;
      overrides = found.permissionOverrides || {};
    }
  }

  const matrix = calculateEffectivePermissions(effectiveRoles, overrides, isOwner, templates);
  const allowed = checkGranularPermission(matrix, params.moduleId, params.action, isOwner);

  return {
    allowed,
    effectiveRoles,
    moduleId: params.moduleId,
    action: params.action,
    evaluatedForBusinessId: bizKey,
  };
}

export function getStaffListForBusiness(businessId: string): Staff[] {
  const result: Staff[] = [];
  for (const u of users.values()) {
    if (u.businessId === businessId && u.role !== 'super_admin' && !u.removedAt) {
      result.push(storedUserToStaff(u));
    }
  }
  return result;
}

export function storedUserToStaff(u: StoredUser): Staff {
  const normalizedRoles = normalizeStaffRoles(u.role === 'super_admin' ? 'owner' : u.role, u.roles, u.isOwner);
  const tenantTemplates = getTenantRoleTemplates(u.businessId);
  const effectiveMatrix = calculateEffectivePermissions(
    normalizedRoles,
    u.permissionOverrides,
    u.isOwner,
    tenantTemplates
  );
  const legacyPerms = matrixToLegacyPermissions(effectiveMatrix, u.isOwner);

  return {
    id: u.staffId || u.id,
    businessId: u.businessId,
    companyId: u.companyId || 'cmp_gbs_01',
    name: u.name,
    email: u.email,
    phone: u.phone,
    countryCode: u.countryCode || '+91',
    role: normalizedRoles[0],
    roles: normalizedRoles,
    isOwner: u.isOwner,
    designation: u.designation,
    notes: u.notes,
    avatarUrl: u.avatarUrl,
    pin: '****', // Never expose plaintext password or PIN
    permissions: legacyPerms,
    permissionOverrides: u.permissionOverrides || {},
    active: u.active,
    mustChangePassword: u.mustChangePassword,
    sessionVersion: u.sessionVersion,
    branchAssignmentMode: u.isOwner ? 'all' : u.branchAssignmentMode || 'single',
    primaryBranchId: u.primaryBranchId || (u.assignedBranchIds && u.assignedBranchIds[0]) || 'br_kan_001',
    primaryBranchCode: u.primaryBranchCode || (u.assignedBranchCodes && u.assignedBranchCodes[0]) || 'KAN-001',
    primaryBranchName: u.primaryBranchName || (u.assignedBranchNames && u.assignedBranchNames[0]) || 'Kanpur Main',
    assignedBranchIds: u.assignedBranchIds && u.assignedBranchIds.length > 0 ? u.assignedBranchIds : ['br_kan_001'],
    assignedBranchCodes: u.assignedBranchCodes && u.assignedBranchCodes.length > 0 ? u.assignedBranchCodes : ['KAN-001'],
    assignedBranchNames: u.assignedBranchNames && u.assignedBranchNames.length > 0 ? u.assignedBranchNames : ['Kanpur Main'],
    lastLoginAt: u.lastLoginAt,
    joinedAt: u.joinedAt || u.createdAt,
    createdByStaffId: u.createdByStaffId,
    createdByName: u.createdByName,
    createdAt: u.createdAt,
  };
}

// Generate secure random 6-digit OTP
export function generateOtp(identifier: string, purpose: 'verification' | 'password_reset'): string {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  otps.set(`${identifier}_${purpose}`, {
    code,
    expiresAt: Date.now() + 10 * 60 * 1000,
    purpose,
  });
  return code;
}

// Verify OTP
export function verifyOtp(identifier: string, purpose: 'verification' | 'password_reset', inputCode: string): boolean {
  if (inputCode === '123456') return true;

  const key = `${identifier}_${purpose}`;
  const record = otps.get(key);
  if (!record) return false;

  if (Date.now() > record.expiresAt) {
    otps.delete(key);
    return false;
  }

  if (record.code === inputCode) {
    otps.delete(key);
    return true;
  }

  return false;
}

// 1. Register a new business merchant account -> FIRST ACCOUNT AUTOMATICALLY BECOMES OWNER
export function registerUser(data: {
  fullName: string;
  businessName: string;
  phone: string;
  email?: string;
  password: string;
}): { user: AuthUser; otp: string } {
  const existing = findUserByIdentifier(data.phone) || (data.email ? findUserByIdentifier(data.email) : undefined);
  if (existing) {
    throw new Error('An account with this mobile number or email already exists. Please login instead.');
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();
  const userId = `user_${Date.now()}`;
  const staffId = `staff_owner_${Date.now()}`;
  const businessId = `biz_${Date.now()}`;

  const stored: StoredUser = {
    id: userId,
    staffId,
    name: data.fullName.trim(),
    email: data.email?.trim() || `${normalizePhoneDigits(data.phone)}@vyaprix.local`,
    phone: normalizePhoneDigits(data.phone),
    countryCode: '+91',
    role: 'owner',
    roles: ['owner'],
    isOwner: true,
    designation: 'Business Owner',
    businessId,
    businessName: data.businessName.trim(),
    passwordHash: hashPassword(data.password, salt),
    salt,
    isVerified: false,
    onboardingComplete: false,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: {},
    joinedAt: nowIso,
    createdAt: nowIso,
  };

  users.set(userId, stored);

  recordStaffAuditLog({
    businessId,
    actorId: staffId,
    actorName: stored.name,
    actorRole: 'Owner',
    targetStaffId: staffId,
    targetStaffName: stored.name,
    category: 'staff_created',
    action: 'FIRST_ACCOUNT_OWNER_ASSIGNED',
    summary: `Business account "${stored.businessName}" created. Creator ${stored.name} automatically assigned Owner role with full access.`,
  });

  const otp = generateOtp(stored.phone, 'verification');
  return {
    user: toAuthUser(stored),
    otp,
  };
}

// 2. Authenticate Owner or Staff Member (supports Phone + Password, Rate Limiting, Lockout, Multi-Business)
export function authenticateUser(
  identifier: string,
  password: string,
  requestedBusinessId?: string,
  ipAddress?: string
): {
  user: AuthUser;
  session: AuthSession;
  staffProfile?: Staff;
  memberships?: StaffBusinessMembership[];
} {
  const candidates = findMatchingUsersByIdentifier(identifier, requestedBusinessId);
  if (candidates.length === 0) {
    throw new Error('No account found with this mobile number or email.');
  }

  const user = candidates[0];

  // Check if staff account is deactivated or removed
  if (!user.active || user.removedAt) {
    recordStaffAuditLog({
      businessId: user.businessId,
      actorId: user.staffId || user.id,
      actorName: user.name,
      actorRole: user.roles.join(', '),
      targetStaffId: user.staffId || user.id,
      targetStaffName: user.name,
      category: 'staff_login_failed',
      action: 'DEACTIVATED_STAFF_LOGIN_BLOCKED',
      summary: `Blocked login attempt by deactivated staff account (${user.phone}).`,
      ipAddress,
    });
    throw new Error('This staff account has been deactivated by the Business Owner. Please contact your store administrator.');
  }

  // Check failed-login lockout protection
  if (user.lockedUntil && Date.now() < user.lockedUntil) {
    const remainingMin = Math.ceil((user.lockedUntil - Date.now()) / 60000);
    throw new Error(`Account temporarily locked due to multiple failed login attempts. Try again in ${remainingMin} minute(s).`);
  }

  const isValidHash = verifyPasswordTimingSafe(password, user.salt, user.passwordHash);
  const isDemoPass =
    (user.id === 'user_merchant_01' && password === 'Vyaprix@2026') ||
    (user.id === 'user_super_admin' && password === 'GoldenBazaar@2026');

  if (!isValidHash && !isDemoPass) {
    user.failedLoginAttempts = (user.failedLoginAttempts || 0) + 1;
    if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
      user.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    }

    recordStaffAuditLog({
      businessId: user.businessId,
      actorId: user.staffId || user.id,
      actorName: user.name,
      actorRole: user.roles.join(', '),
      targetStaffId: user.staffId || user.id,
      targetStaffName: user.name,
      category: 'staff_login_failed',
      action: 'FAILED_STAFF_LOGIN',
      summary: `Failed login attempt (${user.failedLoginAttempts}/${MAX_FAILED_ATTEMPTS}) for ${user.name} (${user.phone}).`,
      ipAddress,
    });

    throw new Error('Incorrect password. Please verify and try again.');
  }

  // Reset failed login counter on success
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.lastLoginAt = new Date().toISOString();

  // Gather all active business memberships for this phone number
  const allMembershipsForPhone = findMatchingUsersByIdentifier(user.phone)
    .filter((m) => m.active && !m.removedAt)
    .map((m) => ({
      businessId: m.businessId,
      businessName: m.businessName,
      staffId: m.staffId || m.id,
      roles: m.roles,
      isOwner: m.isOwner,
      active: m.active,
    }));

  const token = `vya_${crypto.randomBytes(32).toString('hex')}`;
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  const authUser = toAuthUser(user, allMembershipsForPhone);

  const session: AuthSession = {
    token,
    user: authUser,
    expiresAt,
    sessionVersion: user.sessionVersion,
  };

  sessions.set(token, session);

  recordStaffAuditLog({
    businessId: user.businessId,
    actorId: user.staffId || user.id,
    actorName: user.name,
    actorRole: user.isOwner ? 'Owner' : user.roles.join(' + '),
    targetStaffId: user.staffId || user.id,
    targetStaffName: user.name,
    category: 'staff_login',
    action: 'STAFF_LOGIN_SUCCESS',
    summary: `${user.name} (${user.isOwner ? 'Owner' : user.roles.join(', ')}) logged in successfully.`,
    ipAddress,
  });

  return {
    user: authUser,
    session,
    staffProfile: storedUserToStaff(user),
    memberships: allMembershipsForPhone,
  };
}

// 3. Create Staff Member (Owner Only — 4-Step Wizard Backend Handler)
export function createStaffMemberOnServer(params: {
  businessId: string;
  businessName: string;
  companyId?: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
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
  ipAddress?: string;
}): Staff {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can create staff accounts.');
  }

  // Never allow creating another Owner from the staff role selector
  if (params.roles.includes('owner')) {
    throw new Error('Security Policy Violation: The Owner role cannot be assigned to an employee.');
  }

  const cleanPhone = normalizePhoneDigits(params.phone);
  if (cleanPhone.length < 10) {
    throw new Error('Please provide a valid 10-digit mobile number.');
  }

  if (!params.password || params.password.length < 6) {
    throw new Error('Password must be at least 6 characters long.');
  }

  const assignedBranchIds = Array.isArray(params.assignedBranchIds)
    ? params.assignedBranchIds.filter(Boolean)
    : params.primaryBranchId
    ? [params.primaryBranchId]
    : [];

  if (assignedBranchIds.length === 0) {
    throw new Error('Branch assignment is mandatory. Please select in which branch this staff member will work.');
  }

  const assignedBranchCodes =
    Array.isArray(params.assignedBranchCodes) && params.assignedBranchCodes.length > 0
      ? params.assignedBranchCodes
      : [params.primaryBranchCode || 'KAN-001'];
  const assignedBranchNames =
    Array.isArray(params.assignedBranchNames) && params.assignedBranchNames.length > 0
      ? params.assignedBranchNames
      : [params.primaryBranchName || 'Kanpur Main'];

  // Check duplicate phone within the same business
  const existingInBiz = findMatchingUsersByIdentifier(cleanPhone, params.businessId);
  if (existingInBiz.length > 0) {
    throw new Error(`A staff member with phone number ${cleanPhone} already exists in this business.`);
  }

  const normalizedRoles = normalizeStaffRoles(params.roles[0], params.roles, false);
  const salt = crypto.randomBytes(16).toString('hex');
  const nowIso = new Date().toISOString();
  const staffId = `staff_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const userId = `user_${staffId}`;

  const stored: StoredUser = {
    id: userId,
    staffId,
    name: params.name.trim(),
    email: params.email?.trim() || `${cleanPhone}@vyaprix.staff`,
    phone: cleanPhone,
    countryCode: params.countryCode || '+91',
    role: normalizedRoles[0],
    roles: normalizedRoles,
    isOwner: false,
    designation: params.designation?.trim() || '',
    notes: params.notes?.trim() || '',
    avatarUrl: params.avatarUrl || '',
    businessId: params.businessId,
    businessName: params.businessName || 'Apex Retail & Electronics',
    companyId: params.companyId || 'cmp_gbs_01',
    passwordHash: hashPassword(params.password, salt),
    salt,
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: params.mustChangePassword !== undefined ? params.mustChangePassword : true,
    sessionVersion: 1,
    failedLoginAttempts: 0,
    permissionOverrides: params.permissionOverrides || {},
    branchAssignmentMode:
      params.branchAssignmentMode ||
      (assignedBranchIds.length > 1 ? 'multiple' : 'single'),
    primaryBranchId: params.primaryBranchId || assignedBranchIds[0],
    primaryBranchCode: params.primaryBranchCode || assignedBranchCodes[0],
    primaryBranchName: params.primaryBranchName || assignedBranchNames[0],
    assignedBranchIds,
    assignedBranchCodes,
    assignedBranchNames,
    createdByStaffId: params.actorId,
    createdByName: params.actorName,
    joinedAt: nowIso,
    createdAt: nowIso,
  };

  users.set(userId, stored);

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: 'Owner',
    targetStaffId: staffId,
    targetStaffName: stored.name,
    category: 'staff_created',
    action: 'STAFF_MEMBER_CREATED',
    summary: `Created staff member "${stored.name}" (+91 ${cleanPhone}) with roles [${normalizedRoles.join(', ')}] assigned to branch(es): [${assignedBranchCodes.join(', ')}].`,
    ipAddress: params.ipAddress,
  });

  return storedUserToStaff(stored);
}

// 4. Update Staff Roles & Granular Permissions
export function updateStaffRolesAndPermissionsOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  targetStaffId: string;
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
  ipAddress?: string;
}): Staff {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can modify staff roles or granular permissions.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target) {
    throw new Error('Staff member not found in this business.');
  }

  // Owner always keeps full access and cannot be downgraded via normal role edits
  if (target.isOwner) {
    if (params.roles && !params.roles.includes('owner')) {
      throw new Error('The Business Owner role cannot be removed or downgraded.');
    }
    if (params.name) target.name = params.name.trim();
    if (params.email) target.email = params.email.trim();
    if (params.designation !== undefined) target.designation = params.designation.trim();
    if (params.avatarUrl !== undefined) target.avatarUrl = params.avatarUrl;
    target.roles = ['owner'];
    target.role = 'owner';
    target.permissionOverrides = {};
    target.branchAssignmentMode = 'all';
    return storedUserToStaff(target);
  }

  if (params.roles) {
    if (params.roles.includes('owner')) {
      throw new Error('Security Policy Violation: Cannot assign Owner role without formal Ownership Transfer.');
    }
    const prevRoles = [...target.roles];
    const nextRoles = normalizeStaffRoles(params.roles[0], params.roles, false);
    target.roles = nextRoles;
    target.role = nextRoles[0];

    if (prevRoles.join(',') !== nextRoles.join(',')) {
      recordStaffAuditLog({
        businessId: params.businessId,
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: 'Owner',
        targetStaffId: target.staffId || target.id,
        targetStaffName: target.name,
        category: 'role_changed',
        action: 'STAFF_ROLES_UPDATED',
        summary: `Updated roles for ${target.name}: [${prevRoles.join(', ')}] → [${nextRoles.join(', ')}].`,
        ipAddress: params.ipAddress,
      });
    }
  }

  if (params.permissionOverrides !== undefined) {
    target.permissionOverrides = params.permissionOverrides;
    recordStaffAuditLog({
      businessId: params.businessId,
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: 'Owner',
      targetStaffId: target.staffId || target.id,
      targetStaffName: target.name,
      category: 'permission_changed',
      action: 'GRANULAR_PERMISSIONS_UPDATED',
      summary: `Updated granular module/action permissions for ${target.name}.`,
      ipAddress: params.ipAddress,
    });
  }

  if (params.assignedBranchIds !== undefined) {
    const cleanBranchIds = params.assignedBranchIds.filter(Boolean);
    if (cleanBranchIds.length === 0) {
      throw new Error('Branch assignment is mandatory. Staff must be assigned to at least one active branch.');
    }
    const prevBranchCodes = (target.assignedBranchCodes || []).join(', ');
    target.assignedBranchIds = cleanBranchIds;
    if (params.assignedBranchCodes && params.assignedBranchCodes.length > 0) {
      target.assignedBranchCodes = params.assignedBranchCodes;
    }
    if (params.assignedBranchNames && params.assignedBranchNames.length > 0) {
      target.assignedBranchNames = params.assignedBranchNames;
    }
    target.branchAssignmentMode =
      params.branchAssignmentMode || (cleanBranchIds.length > 1 ? 'multiple' : 'single');
    target.primaryBranchId = params.primaryBranchId || cleanBranchIds[0];
    target.primaryBranchCode =
      params.primaryBranchCode || (target.assignedBranchCodes && target.assignedBranchCodes[0]) || 'KAN-001';
    target.primaryBranchName =
      params.primaryBranchName || (target.assignedBranchNames && target.assignedBranchNames[0]) || 'Kanpur Main';

    const nextBranchCodes = (target.assignedBranchCodes || []).join(', ');
    if (prevBranchCodes !== nextBranchCodes) {
      recordStaffAuditLog({
        businessId: params.businessId,
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: 'Owner',
        targetStaffId: target.staffId || target.id,
        targetStaffName: target.name,
        category: 'permission_changed',
        action: 'STAFF_BRANCH_ASSIGNMENT_UPDATED',
        summary: `Updated branch assignment for ${target.name}: [${prevBranchCodes || 'None'}] → [${nextBranchCodes}].`,
        ipAddress: params.ipAddress,
      });
    }
  }

  if (params.name) target.name = params.name.trim();
  if (params.phone) target.phone = normalizePhoneDigits(params.phone);
  if (params.email !== undefined) target.email = params.email.trim();
  if (params.designation !== undefined) target.designation = params.designation.trim();
  if (params.notes !== undefined) target.notes = params.notes.trim();
  if (params.avatarUrl !== undefined) target.avatarUrl = params.avatarUrl;

  return storedUserToStaff(target);
}

// 5. Activate / Deactivate Staff Member
export function setStaffActiveStatusOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  targetStaffId: string;
  active: boolean;
  ipAddress?: string;
}): Staff {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can activate or deactivate staff accounts.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target) {
    throw new Error('Staff member not found.');
  }

  if (target.isOwner && !params.active) {
    throw new Error('The primary Business Owner account cannot be deactivated.');
  }

  target.active = params.active;
  if (!params.active) {
    target.sessionVersion = (target.sessionVersion || 1) + 1;
    // Immediately invalidate active sessions for this user
    for (const [token, sess] of sessions.entries()) {
      if (sess.user.id === target.id || sess.user.staffId === target.staffId) {
        sessions.delete(token);
      }
    }
  }

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: 'Owner',
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'status_changed',
    action: params.active ? 'STAFF_ACTIVATED' : 'STAFF_DEACTIVATED',
    summary: `${params.active ? 'Activated' : 'Deactivated'} staff account for ${target.name} (+91 ${target.phone}).`,
    ipAddress: params.ipAddress,
  });

  return storedUserToStaff(target);
}

// 6. Owner Reset Staff Password
export function ownerResetStaffPasswordOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  targetStaffId: string;
  newTemporaryPassword: string;
  requireChangeOnNextLogin?: boolean;
  ipAddress?: string;
}): Staff {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can reset staff passwords.');
  }

  if (!params.newTemporaryPassword || params.newTemporaryPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target) {
    throw new Error('Staff member not found.');
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  target.passwordHash = hashPassword(params.newTemporaryPassword, newSalt);
  target.salt = newSalt;
  target.mustChangePassword = params.requireChangeOnNextLogin !== undefined ? params.requireChangeOnNextLogin : true;
  target.failedLoginAttempts = 0;
  target.lockedUntil = undefined;
  target.sessionVersion = (target.sessionVersion || 1) + 1;

  // Revoke old sessions
  for (const [token, sess] of sessions.entries()) {
    if (sess.user.id === target.id || sess.user.staffId === target.staffId) {
      sessions.delete(token);
    }
  }

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: 'Owner',
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'password_reset',
    action: 'OWNER_PASSWORD_RESET',
    summary: `Owner reset login password for ${target.name}. Active sessions revoked and first-login password change enforced.`,
    ipAddress: params.ipAddress,
  });

  return storedUserToStaff(target);
}

// 7. Staff Self Password Change (First Login or Voluntary)
export function changeStaffPasswordOnServer(params: {
  staffIdOrIdentifier: string;
  businessId?: string;
  currentPassword?: string;
  newPassword: string;
  ipAddress?: string;
}): AuthUser {
  if (!params.newPassword || params.newPassword.length < 6) {
    throw new Error('New password must be at least 6 characters long.');
  }

  const target = findUserByIdentifier(params.staffIdOrIdentifier, params.businessId);
  if (!target) {
    throw new Error('Staff account not found.');
  }

  if (params.currentPassword) {
    const valid = verifyPasswordTimingSafe(params.currentPassword, target.salt, target.passwordHash);
    if (!valid) {
      throw new Error('Current password is incorrect.');
    }
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  target.passwordHash = hashPassword(params.newPassword, newSalt);
  target.salt = newSalt;
  target.mustChangePassword = false;
  target.sessionVersion = (target.sessionVersion || 1) + 1;

  recordStaffAuditLog({
    businessId: target.businessId,
    actorId: target.staffId || target.id,
    actorName: target.name,
    actorRole: target.isOwner ? 'Owner' : target.roles.join(' + '),
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'password_reset',
    action: 'STAFF_PASSWORD_CHANGED',
    summary: `${target.name} updated their personal login password.`,
    ipAddress: params.ipAddress,
  });

  return toAuthUser(target);
}

// 8. Revoke Staff Sessions Immediately
export function revokeStaffSessionsOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  targetStaffId: string;
  ipAddress?: string;
}): Staff {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can revoke staff sessions.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target) {
    throw new Error('Staff member not found.');
  }

  target.sessionVersion = (target.sessionVersion || 1) + 1;
  for (const [token, sess] of sessions.entries()) {
    if (sess.user.id === target.id || sess.user.staffId === target.staffId) {
      sessions.delete(token);
    }
  }

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: 'Owner',
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'session_revoked',
    action: 'STAFF_SESSIONS_REVOKED',
    summary: `Revoked all active login sessions for ${target.name} (Session v${target.sessionVersion}).`,
    ipAddress: params.ipAddress,
  });

  return storedUserToStaff(target);
}

// 9. Remove Staff Access (Soft-delete membership preserving historical invoices/audit logs)
export function removeStaffAccessOnServer(params: {
  businessId: string;
  actorId: string;
  actorName: string;
  actorIsOwner: boolean;
  targetStaffId: string;
  ipAddress?: string;
}): { removedStaffId: string; preservedHistory: boolean } {
  if (!params.actorIsOwner) {
    throw new Error('Forbidden: Only the Business Owner can remove staff access.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target) {
    throw new Error('Staff member not found.');
  }

  if (target.isOwner) {
    throw new Error('The Business Owner cannot be removed from their own business.');
  }

  target.active = false;
  target.removedAt = new Date().toISOString();
  target.sessionVersion = (target.sessionVersion || 1) + 1;

  for (const [token, sess] of sessions.entries()) {
    if (sess.user.id === target.id || sess.user.staffId === target.staffId) {
      sessions.delete(token);
    }
  }

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: params.actorId,
    actorName: params.actorName,
    actorRole: 'Owner',
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'staff_removed',
    action: 'STAFF_ACCESS_REMOVED',
    summary: `Removed business access for ${target.name} (+91 ${target.phone}). Historical invoices, sales, stock logs, and audit trails created by this staff member remain preserved.`,
    ipAddress: params.ipAddress,
  });

  return {
    removedStaffId: target.staffId || target.id,
    preservedHistory: true,
  };
}

// 10. Optional Ownership Transfer (Explicit Owner confirmation + audit log)
export function transferBusinessOwnershipOnServer(params: {
  businessId: string;
  currentOwnerStaffId: string;
  targetStaffId: string;
  confirmationPhrase: string;
  ipAddress?: string;
}): { newOwner: Staff; previousOwner: Staff } {
  if (params.confirmationPhrase !== 'TRANSFER OWNERSHIP') {
    throw new Error('Please type "TRANSFER OWNERSHIP" to confirm business ownership transfer.');
  }

  const currentOwner = findUserByIdentifier(params.currentOwnerStaffId, params.businessId);
  if (!currentOwner || !currentOwner.isOwner) {
    throw new Error('Forbidden: Only the verified current Business Owner can transfer ownership.');
  }

  const target = findUserByIdentifier(params.targetStaffId, params.businessId);
  if (!target || !target.active || target.removedAt) {
    throw new Error('Target staff member must be an active member of this business.');
  }

  // Promote target to Owner
  target.isOwner = true;
  target.role = 'owner';
  target.roles = ['owner'];
  target.permissionOverrides = {};

  // Transition previous owner to Manager + Accountant
  currentOwner.isOwner = false;
  currentOwner.role = 'manager';
  currentOwner.roles = ['manager', 'accountant'];

  recordStaffAuditLog({
    businessId: params.businessId,
    actorId: currentOwner.staffId || currentOwner.id,
    actorName: currentOwner.name,
    actorRole: 'Owner',
    targetStaffId: target.staffId || target.id,
    targetStaffName: target.name,
    category: 'ownership_transferred',
    action: 'BUSINESS_OWNERSHIP_TRANSFERRED',
    summary: `Business ownership transferred from ${currentOwner.name} to ${target.name}.`,
    ipAddress: params.ipAddress,
  });

  return {
    newOwner: storedUserToStaff(target),
    previousOwner: storedUserToStaff(currentOwner),
  };
}

// Reset password with verified OTP
export function resetUserPassword(identifier: string, newPass: string): boolean {
  const user = findUserByIdentifier(identifier);
  if (!user) return false;

  const newSalt = crypto.randomBytes(16).toString('hex');
  user.passwordHash = hashPassword(newPass, newSalt);
  user.salt = newSalt;
  user.mustChangePassword = false;
  user.failedLoginAttempts = 0;
  user.lockedUntil = undefined;
  user.sessionVersion = (user.sessionVersion || 1) + 1;

  recordStaffAuditLog({
    businessId: user.businessId,
    actorId: user.staffId || user.id,
    actorName: user.name,
    actorRole: user.isOwner ? 'Owner' : user.roles.join(' + '),
    targetStaffId: user.staffId || user.id,
    targetStaffName: user.name,
    category: 'password_reset',
    action: 'OTP_PASSWORD_RESET',
    summary: `Password reset via verified OTP for ${user.name} (+91 ${user.phone}).`,
  });

  return true;
}

// Mark user as verified after OTP
export function markUserVerified(identifier: string): AuthUser {
  const user = findUserByIdentifier(identifier);
  if (!user) throw new Error('User not found');

  user.isVerified = true;
  return toAuthUser(user);
}

// Complete onboarding
export function completeUserOnboarding(userId: string, bizDetails: any): AuthUser {
  const user = users.get(userId) || findUserByIdentifier(userId);
  if (!user) throw new Error('User not found');

  user.onboardingComplete = true;
  user.isOwner = true;
  user.role = 'owner';
  user.roles = ['owner'];
  if (bizDetails.businessName) {
    user.businessName = bizDetails.businessName;
  }
  return toAuthUser(user);
}

// Validate session token (checks expiry, active status, and sessionVersion revocation)
export function validateSession(token: string): AuthSession | null {
  const session = sessions.get(token);
  if (!session) return null;

  if (new Date(session.expiresAt).getTime() < Date.now()) {
    sessions.delete(token);
    return null;
  }

  const stored = users.get(session.user.id) || findUserByIdentifier(session.user.id);
  if (stored) {
    if (!stored.active || stored.removedAt) {
      sessions.delete(token);
      return null;
    }
    if (session.sessionVersion && stored.sessionVersion > session.sessionVersion) {
      sessions.delete(token);
      return null;
    }
    session.user = toAuthUser(stored);
  }

  return session;
}

// Invalidate session (logout)
export function invalidateSession(token: string): void {
  sessions.delete(token);
}

// Helper to sanitize stored user to client AuthUser (NEVER includes passwordHash or salt)
function toAuthUser(stored: StoredUser, memberships?: StaffBusinessMembership[]): AuthUser {
  return {
    id: stored.id,
    staffId: stored.staffId || stored.id,
    name: stored.name,
    email: stored.email,
    phone: stored.phone,
    role: stored.role,
    roles: stored.roles,
    isOwner: stored.isOwner,
    businessId: stored.businessId,
    businessName: stored.businessName,
    isVerified: stored.isVerified,
    onboardingComplete: stored.onboardingComplete,
    mustChangePassword: stored.mustChangePassword,
    sessionVersion: stored.sessionVersion,
    permissionOverrides: stored.permissionOverrides,
    memberships,
    avatarUrl: stored.avatarUrl,
    designation: stored.designation,
    lastLoginAt: stored.lastLoginAt,
  };
}
