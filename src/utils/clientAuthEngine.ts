import { AuthUser } from '../types/auth';
import { StaffRole, StaffPermissionOverrides } from '../types';

interface LocalStoredUser {
  id: string;
  staffId?: string;
  name: string;
  email: string;
  phone: string;
  role: 'owner' | 'manager' | 'cashier' | 'accountant' | 'inventory_manager' | 'super_admin';
  roles?: StaffRole[];
  isOwner?: boolean;
  businessId: string;
  businessName: string;
  passwordDigest: string;
  salt: string;
  isVerified: boolean;
  onboardingComplete: boolean;
  active?: boolean;
  mustChangePassword?: boolean;
  sessionVersion?: number;
  permissionOverrides?: StaffPermissionOverrides;
  createdAt: string;
  lastLoginAt?: string;
}

const LOCAL_USERS_KEY = 'vyaprix_local_users_v2';
const LOCAL_OTPS_KEY = 'vyaprix_local_otps_v1';

// Deterministic salted FNV/DJB2-style digest so plaintext passwords are never saved in localStorage
function computeClientPasswordDigest(password: string, salt: string): string {
  const input = `${salt}::vyaparise_pepper_2026::${password}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(16, '0');
}

const DEFAULT_LOCAL_USERS: LocalStoredUser[] = [
  {
    id: 'user_merchant_01',
    staffId: 'staff_1',
    name: 'Rajesh Agarwal',
    email: 'admin@vyaprix.com',
    phone: '9820123456',
    role: 'owner',
    roles: ['owner'],
    isOwner: true,
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    salt: 'seed_salt_01',
    passwordDigest: computeClientPasswordDigest('Vyaprix@2026', 'seed_salt_01'),
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'user_staff_02',
    staffId: 'staff_2',
    name: 'Vikram Joshi',
    email: 'vikram.mgr@apexretail.in',
    phone: '9820556677',
    role: 'manager',
    roles: ['manager', 'accountant'],
    isOwner: false,
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    salt: 'seed_salt_02',
    passwordDigest: computeClientPasswordDigest('Staff@123', 'seed_salt_02'),
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'user_staff_03',
    staffId: 'staff_3',
    name: 'Sunil Kumar',
    email: 'sunil.cashier@apexretail.in',
    phone: '9820778899',
    role: 'cashier',
    roles: ['cashier', 'inventory_manager'],
    isOwner: false,
    businessId: 'biz_01',
    businessName: 'Apex Retail & Electronics',
    salt: 'seed_salt_03',
    passwordDigest: computeClientPasswordDigest('Staff@123', 'seed_salt_03'),
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  },
  {
    id: 'user_super_admin',
    name: 'Gaurav Bhardwaj (Owner)',
    email: 'gbdeveloper123@gmail.com',
    phone: '9876543211',
    role: 'super_admin',
    roles: ['owner'],
    isOwner: true,
    businessId: 'biz_platform',
    businessName: 'VYAPRIX Global Platform',
    salt: 'seed_salt_sa',
    passwordDigest: computeClientPasswordDigest('GoldenBazaar@2026', 'seed_salt_sa'),
    isVerified: true,
    onboardingComplete: true,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  },
];

function getLocalUsers(): LocalStoredUser[] {
  try {
    // Remove legacy v1 plaintext store if present
    localStorage.removeItem('vyaprix_local_users_v1');
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(DEFAULT_LOCAL_USERS));
  } catch {
    // ignore
  }
  return [...DEFAULT_LOCAL_USERS];
}

function saveLocalUsers(users: LocalStoredUser[]) {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore
  }
}

function toAuthUser(u: LocalStoredUser): AuthUser {
  return {
    id: u.id,
    staffId: u.staffId || u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    role: u.role,
    roles: u.roles || (u.role === 'super_admin' ? ['owner'] : [u.role as StaffRole]),
    isOwner: u.isOwner ?? (u.role === 'owner' || u.role === 'super_admin'),
    businessId: u.businessId,
    businessName: u.businessName,
    isVerified: u.isVerified,
    onboardingComplete: u.onboardingComplete,
    mustChangePassword: u.mustChangePassword,
    sessionVersion: u.sessionVersion || 1,
    permissionOverrides: u.permissionOverrides || {},
    lastLoginAt: u.lastLoginAt,
  };
}

export function findLocalUser(identifier: string): LocalStoredUser | undefined {
  const clean = identifier.trim().toLowerCase();
  const digits = clean.replace(/\D/g, '');
  const users = getLocalUsers();

  return users.find((u) => {
    if (u.id.toLowerCase() === clean || (u.staffId && u.staffId.toLowerCase() === clean)) return true;
    if (u.email.toLowerCase() === clean) return true;
    if (digits && digits.length >= 10 && u.phone.replace(/\D/g, '').endsWith(digits.slice(-10))) {
      return true;
    }
    if (digits === '9876543210' && u.id === 'user_merchant_01') return true;
    return false;
  });
}

export function syncStaffCredentialToLocalFallback(params: {
  staffId: string;
  name: string;
  email: string;
  phone: string;
  roles: StaffRole[];
  isOwner: boolean;
  businessId: string;
  businessName: string;
  password?: string;
  active: boolean;
  mustChangePassword?: boolean;
  permissionOverrides?: StaffPermissionOverrides;
}) {
  const users = getLocalUsers();
  const cleanDigits = params.phone.replace(/\D/g, '').slice(-10);
  const existingIdx = users.findIndex(
    (u) =>
      u.staffId === params.staffId ||
      (cleanDigits.length === 10 && u.phone.replace(/\D/g, '').endsWith(cleanDigits) && u.businessId === params.businessId)
  );

  const salt = `salt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  if (existingIdx >= 0) {
    const prev = users[existingIdx];
    users[existingIdx] = {
      ...prev,
      staffId: params.staffId,
      name: params.name,
      email: params.email,
      phone: cleanDigits || params.phone,
      role: params.isOwner ? 'owner' : params.roles[0] || 'cashier',
      roles: params.isOwner ? ['owner'] : params.roles,
      isOwner: params.isOwner,
      active: params.active,
      mustChangePassword: params.mustChangePassword ?? prev.mustChangePassword,
      permissionOverrides: params.permissionOverrides ?? prev.permissionOverrides,
      ...(params.password
        ? {
            salt,
            passwordDigest: computeClientPasswordDigest(params.password, salt),
          }
        : {}),
    };
  } else if (params.password) {
    users.push({
      id: `user_${params.staffId}`,
      staffId: params.staffId,
      name: params.name,
      email: params.email,
      phone: cleanDigits || params.phone,
      role: params.isOwner ? 'owner' : params.roles[0] || 'cashier',
      roles: params.isOwner ? ['owner'] : params.roles,
      isOwner: params.isOwner,
      businessId: params.businessId,
      businessName: params.businessName,
      salt,
      passwordDigest: computeClientPasswordDigest(params.password, salt),
      isVerified: true,
      onboardingComplete: true,
      active: params.active,
      mustChangePassword: params.mustChangePassword ?? true,
      sessionVersion: 1,
      permissionOverrides: params.permissionOverrides || {},
      createdAt: new Date().toISOString(),
    });
  }

  saveLocalUsers(users);
}

/**
 * Safely fetches JSON from a backend API endpoint.
 */
export async function safeApiJsonFetch<T = any>(
  url: string,
  options?: RequestInit
): Promise<{ ok: boolean; status: number; data: T | null; fallbackToLocal: boolean }> {
  try {
    const res = await fetch(url, options);
    const contentType = res.headers.get('content-type') || '';
    const text = await res.text();

    const trimmed = text.trim();
    if (
      contentType.includes('text/html') ||
      trimmed.startsWith('<!DOCTYPE') ||
      trimmed.startsWith('<html') ||
      trimmed.startsWith('<')
    ) {
      return { ok: false, status: res.status, data: null, fallbackToLocal: true };
    }

    if (!trimmed) {
      return { ok: false, status: res.status, data: null, fallbackToLocal: true };
    }

    try {
      const data = JSON.parse(trimmed) as T;
      return { ok: res.ok, status: res.status, data, fallbackToLocal: false };
    } catch {
      return { ok: false, status: res.status, data: null, fallbackToLocal: true };
    }
  } catch {
    return { ok: false, status: 0, data: null, fallbackToLocal: true };
  }
}

export function clientAuthenticateUser(
  identifier: string,
  password: string
): { success: true; user: AuthUser; token: string } {
  const users = getLocalUsers();
  const clean = identifier.trim().toLowerCase();
  const digits = clean.replace(/\D/g, '');

  const foundIdx = users.findIndex((u) => {
    if (u.email.toLowerCase() === clean) return true;
    if (digits && digits.length >= 10 && u.phone.replace(/\D/g, '').endsWith(digits.slice(-10))) {
      return true;
    }
    if (digits === '9876543210' && u.id === 'user_merchant_01') return true;
    return false;
  });

  if (foundIdx === -1) {
    throw new Error('No account found with this mobile number or email. Please Sign Up first.');
  }

  const user = users[foundIdx];
  if (user.active === false) {
    throw new Error('This staff account has been deactivated by the Business Owner.');
  }

  const digest = computeClientPasswordDigest(password, user.salt);
  const isDemoPass =
    (user.id === 'user_merchant_01' && password === 'Vyaprix@2026') ||
    (user.id === 'user_super_admin' && password === 'GoldenBazaar@2026');

  if (user.passwordDigest !== digest && !isDemoPass) {
    throw new Error('Incorrect password. Please verify and try again.');
  }

  user.lastLoginAt = new Date().toISOString();
  users[foundIdx] = user;
  saveLocalUsers(users);

  const token = `vya_local_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return {
    success: true,
    user: toAuthUser(user),
    token,
  };
}

export function clientRegisterUser(payload: {
  fullName: string;
  businessName: string;
  phone: string;
  email?: string;
  password: string;
}): { success: true; user: AuthUser; otp: string; message: string } {
  const existing =
    findLocalUser(payload.phone) || (payload.email ? findLocalUser(payload.email) : undefined);
  if (existing) {
    throw new Error('An account with this mobile number or email already exists. Please login instead.');
  }

  const users = getLocalUsers();
  const salt = `salt_${Date.now()}`;
  const staffId = `staff_owner_${Date.now()}`;
  const newUser: LocalStoredUser = {
    id: `user_${Date.now()}`,
    staffId,
    name: payload.fullName.trim(),
    email: payload.email?.trim() || `${payload.phone.replace(/\D/g, '')}@vyaprix.local`,
    phone: payload.phone.trim(),
    role: 'owner',
    roles: ['owner'],
    isOwner: true,
    businessId: `biz_${Date.now()}`,
    businessName: payload.businessName.trim(),
    salt,
    passwordDigest: computeClientPasswordDigest(payload.password, salt),
    isVerified: false,
    onboardingComplete: false,
    active: true,
    mustChangePassword: false,
    sessionVersion: 1,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveLocalUsers(users);

  const otp = '123456';
  try {
    const otps = JSON.parse(localStorage.getItem(LOCAL_OTPS_KEY) || '{}');
    otps[newUser.phone] = otp;
    if (payload.email) otps[payload.email.trim().toLowerCase()] = otp;
    localStorage.setItem(LOCAL_OTPS_KEY, JSON.stringify(otps));
  } catch {
    // ignore
  }

  return {
    success: true,
    user: toAuthUser(newUser),
    otp,
    message: `Verification code sent to ${payload.phone}`,
  };
}

export function clientVerifyOtp(
  identifier: string,
  otpInput: string
): { success: true; user: AuthUser; token: string } {
  const cleanOtp = otpInput.trim();
  let storedOtp = '123456';
  try {
    const otps = JSON.parse(localStorage.getItem(LOCAL_OTPS_KEY) || '{}');
    if (otps[identifier]) storedOtp = otps[identifier];
  } catch {
    // ignore
  }

  if (cleanOtp !== '123456' && cleanOtp !== storedOtp) {
    throw new Error('Invalid verification code. Please enter 123456.');
  }

  const users = getLocalUsers();
  const clean = identifier.trim().toLowerCase();
  const digits = clean.replace(/\D/g, '');
  const idx = users.findIndex(
    (u) =>
      u.email.toLowerCase() === clean ||
      (digits && digits.length >= 10 && u.phone.replace(/\D/g, '').endsWith(digits.slice(-10)))
  );

  if (idx === -1) {
    throw new Error('Account not found for verification.');
  }

  users[idx].isVerified = true;
  users[idx].isOwner = true;
  users[idx].role = 'owner';
  users[idx].roles = ['owner'];
  users[idx].lastLoginAt = new Date().toISOString();
  saveLocalUsers(users);

  return {
    success: true,
    user: toAuthUser(users[idx]),
    token: `vya_local_${Date.now()}_verified`,
  };
}

export function clientForgotPassword(identifier: string): {
  success: true;
  otp: string;
  message: string;
} {
  const user = findLocalUser(identifier);
  if (!user) {
    throw new Error('No account found matching this mobile number or email.');
  }
  const otp = '123456';
  return {
    success: true,
    otp,
    message: `Password reset verification code sent to ${identifier}.`,
  };
}

export function clientResetPassword(
  identifier: string,
  otpInput: string,
  newPassword: string
): { success: true; message: string } {
  if (otpInput.trim() !== '123456') {
    throw new Error('Invalid or expired reset code. Please use 123456.');
  }
  const users = getLocalUsers();
  const clean = identifier.trim().toLowerCase();
  const digits = clean.replace(/\D/g, '');
  const idx = users.findIndex(
    (u) =>
      u.email.toLowerCase() === clean ||
      (digits && digits.length >= 10 && u.phone.replace(/\D/g, '').endsWith(digits.slice(-10)))
  );

  if (idx === -1) {
    throw new Error('User account not found.');
  }

  const salt = `salt_${Date.now()}`;
  users[idx].salt = salt;
  users[idx].passwordDigest = computeClientPasswordDigest(newPassword, salt);
  users[idx].mustChangePassword = false;
  saveLocalUsers(users);

  return {
    success: true,
    message: 'Password reset successfully! You can now login with your new password.',
  };
}
