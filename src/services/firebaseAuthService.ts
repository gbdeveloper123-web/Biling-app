import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  signOut,
  User,
} from 'firebase/auth';
import { ref, set } from 'firebase/database';
import { doc, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  rtdb,
  googleAuthProvider,
  firebaseConfig,
  trackAnalyticsEvent,
} from '../firebase';

export interface FirebaseAuthSyncResult {
  synced: boolean;
  uid?: string;
  email?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
  emailVerificationSent?: boolean;
  code?: string;
  error?: string;
}

export function isEmailIdentifier(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Persist authenticated user profile and company membership mapping into biliing-app
 * (Realtime Database + Cloud Firestore) so Security Rules can validate tenant ownership.
 */
export async function syncFirebaseUserMembership(params: {
  uid: string;
  companyId: string;
  name: string;
  email?: string | null;
  phone?: string;
  role: string;
  businessName?: string;
}): Promise<void> {
  if (!params.uid || !params.companyId) return;
  const now = new Date().toISOString();
  const safeCompanyId = params.companyId.replace(/[.#$/[\]]/g, '_');

  const userProfilePayload = {
    uid: params.uid,
    name: params.name,
    email: params.email || '',
    phone: params.phone || '',
    companyId: safeCompanyId,
    businessName: params.businessName || '',
    role: params.role || 'owner',
    projectId: firebaseConfig.projectId,
    updatedAt: now,
  };

  const membershipPayload = {
    uid: params.uid,
    companyId: safeCompanyId,
    role: params.role || 'owner',
    status: 'active',
    name: params.name,
    email: params.email || '',
    updatedAt: now,
  };

  // Write to Realtime Database (existing primary biliing-app DB)
  try {
    await Promise.all([
      set(ref(rtdb, `users/${params.uid}/profile`), userProfilePayload),
      set(ref(rtdb, `companies/${safeCompanyId}/members/${params.uid}`), membershipPayload),
      set(ref(rtdb, `merchants/${safeCompanyId}/members/${params.uid}`), membershipPayload),
    ]);
  } catch {
    // Non-fatal if RTDB rules restrict direct client writes before rule deployment
  }

  // Write to Cloud Firestore if enabled in biliing-app
  try {
    await Promise.all([
      setDoc(doc(db, 'users', params.uid), userProfilePayload, { merge: true }),
      setDoc(
        doc(db, 'companies', safeCompanyId),
        {
          companyId: safeCompanyId,
          primaryOwnerId: params.uid,
          businessName: params.businessName || '',
          updatedAt: now,
        },
        { merge: true }
      ),
    ]);
  } catch {
    // Non-fatal if Firestore is not yet enabled or rules are awaiting deployment
  }
}

/**
 * Register a user in biliing-app Firebase Authentication (when an email is provided),
 * without creating duplicate accounts if the email already exists.
 */
export async function registerWithFirebaseEmail(params: {
  email?: string;
  password: string;
  fullName: string;
  phone?: string;
  companyId: string;
  businessName?: string;
}): Promise<FirebaseAuthSyncResult> {
  const cleanEmail = params.email?.trim();
  if (!cleanEmail || !isEmailIdentifier(cleanEmail)) {
    return { synced: false, error: 'No email provided for Firebase Email/Password auth.' };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, params.password);
    const fbUser: User = cred.user;

    try {
      if (params.fullName.trim()) {
        await updateProfile(fbUser, { displayName: params.fullName.trim() });
      }
    } catch {
      // ignore display name update error
    }

    let verificationSent = false;
    try {
      await sendEmailVerification(fbUser);
      verificationSent = true;
    } catch {
      // Non-fatal if email verification templates are not configured yet
    }

    await syncFirebaseUserMembership({
      uid: fbUser.uid,
      companyId: params.companyId,
      name: params.fullName,
      email: fbUser.email,
      phone: params.phone,
      role: 'owner',
      businessName: params.businessName,
    });

    trackAnalyticsEvent('user_registered', { auth_method: 'email_password' });

    return {
      synced: true,
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName || params.fullName,
      emailVerified: fbUser.emailVerified,
      emailVerificationSent: verificationSent,
    };
  } catch (err: any) {
    // If account already exists in biliing-app, sign in instead of creating a duplicate
    if (err?.code === 'auth/email-already-in-use') {
      return loginWithFirebaseEmail({
        email: cleanEmail,
        password: params.password,
        companyId: params.companyId,
        fullName: params.fullName,
        phone: params.phone,
        businessName: params.businessName,
      });
    }
    return {
      synced: false,
      code: err?.code,
      error: err?.message || 'Firebase Authentication registration failed.',
    };
  }
}

/**
 * Sign in an existing user against biliing-app Firebase Authentication.
 */
export async function loginWithFirebaseEmail(params: {
  email: string;
  password: string;
  companyId?: string;
  fullName?: string;
  phone?: string;
  businessName?: string;
}): Promise<FirebaseAuthSyncResult> {
  const cleanEmail = params.email.trim();
  if (!isEmailIdentifier(cleanEmail)) {
    return { synced: false, error: 'Identifier is not an email address.' };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, cleanEmail, params.password);
    const fbUser = cred.user;

    if (params.companyId) {
      await syncFirebaseUserMembership({
        uid: fbUser.uid,
        companyId: params.companyId,
        name: params.fullName || fbUser.displayName || 'Business User',
        email: fbUser.email,
        phone: params.phone,
        role: 'owner',
        businessName: params.businessName,
      });
    }

    trackAnalyticsEvent('user_login', { auth_method: 'email_password' });

    return {
      synced: true,
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName,
      emailVerified: fbUser.emailVerified,
    };
  } catch (err: any) {
    return {
      synced: false,
      code: err?.code,
      error: err?.message || 'Firebase email sign-in failed.',
    };
  }
}

/**
 * Real Google Sign-In via Firebase Auth popup on biliing-app.
 */
export async function loginWithGoogleFirebase(): Promise<FirebaseAuthSyncResult> {
  try {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const fbUser = cred.user;
    trackAnalyticsEvent('user_login', { auth_method: 'google' });
    return {
      synced: true,
      uid: fbUser.uid,
      email: fbUser.email,
      displayName: fbUser.displayName,
      emailVerified: fbUser.emailVerified,
    };
  } catch (err: any) {
    return {
      synced: false,
      code: err?.code,
      error:
        err?.code === 'auth/popup-closed-by-user'
          ? 'Google sign-in popup was closed before completing.'
          : err?.code === 'auth/unauthorized-domain'
          ? 'This domain must be added to Authorized Domains in Firebase Console (biliing-app → Authentication → Settings).'
          : err?.message || 'Google sign-in failed.',
    };
  }
}

/**
 * Trigger real Firebase password reset email for email-based accounts in biliing-app.
 */
export async function sendFirebasePasswordReset(email: string): Promise<{ sent: boolean; error?: string }> {
  const cleanEmail = email.trim();
  if (!isEmailIdentifier(cleanEmail)) {
    return { sent: false, error: 'Not an email address.' };
  }
  try {
    await sendPasswordResetEmail(auth, cleanEmail);
    return { sent: true };
  } catch (err: any) {
    return { sent: false, error: err?.message || 'Unable to send Firebase password reset email.' };
  }
}

/**
 * Sign out cleanly from Firebase Authentication (biliing-app).
 */
export async function logoutFromFirebase(): Promise<void> {
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Retrieve fresh Firebase Auth ID token for authenticated RTDB REST / backend verification.
 */
export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  try {
    if (!auth.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
}
