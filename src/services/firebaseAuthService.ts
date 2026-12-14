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
  isFirestoreAvailable,
  markFirestoreUnavailableIfMissing,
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
 * Translate raw Firebase Auth error codes into clear, actionable guidance for biliing-app.
 */
export function formatFirebaseAuthError(err: any, fallback: string): string {
  const code = String(err?.code || '');
  const host = typeof window !== 'undefined' ? window.location.hostname : 'your-app-domain';

  switch (code) {
    case 'auth/configuration-not-found':
      return `Firebase Authentication is not enabled yet on "${firebaseConfig.projectId}". Open Firebase Console → Authentication → click "Get started" and enable Email/Password & Google.`;
    case 'auth/operation-not-allowed':
      return `This Sign-in method is disabled in Firebase Console ("${firebaseConfig.projectId}" → Authentication → Sign-in method). Enable Email/Password and Google there.`;
    case 'auth/unauthorized-domain':
      return `Domain "${host}" is not authorized yet. Add "${host}" in Firebase Console → ${firebaseConfig.projectId} → Authentication → Settings → Authorized domains.`;
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before completing.';
    case 'auth/popup-blocked':
      return 'Browser blocked the Google sign-in popup. Allow popups for this site or use Email/Password sign-in below.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
      return 'Incorrect email or password for this Firebase account. If you are new, click "New Account?" to register.';
    case 'auth/user-not-found':
      return 'No Firebase account found with this email. Click "New Account?" to create one in biliing-app.';
    case 'auth/weak-password':
      return 'Password must be at least 6 characters long.';
    case 'auth/network-request-failed':
      return 'Network error while reaching Firebase Auth. Check your internet connection and retry.';
    default:
      return err?.message || fallback;
  }
}

/**
 * Persist authenticated user profile and company membership mapping into biliing-app
 * (Realtime Database primary + Cloud Firestore when enabled).
 * IMPORTANT: Writes `users/{uid}/profile` FIRST so RTDB security rules checking
 * `root.child('users').child(auth.uid).child('profile').child('companyId')` immediately pass!
 */
export async function syncFirebaseUserMembership(params: {
  uid: string;
  companyId: string;
  name: string;
  email?: string | null;
  phone?: string;
  role: string;
  businessName?: string;
}): Promise<{ rtdbOk: boolean; firestoreOk: boolean }> {
  if (!params.uid || !params.companyId) return { rtdbOk: false, firestoreOk: false };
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

  // 1. Write to Realtime Database SEQUENTIALLY: profile first, then company/merchant membership
  let rtdbOk = false;
  try {
    await set(ref(rtdb, `users/${params.uid}/profile`), userProfilePayload);
    await Promise.all([
      set(ref(rtdb, `companies/${safeCompanyId}/members/${params.uid}`), membershipPayload),
      set(ref(rtdb, `merchants/${safeCompanyId}/members/${params.uid}`), membershipPayload),
    ]);
    rtdbOk = true;
  } catch {
    // Non-fatal if RTDB rules are still locked in biliing-app Console
  }

  // 2. Write to Cloud Firestore ONLY if Firestore database is enabled on biliing-app
  let firestoreOk = false;
  if (isFirestoreAvailable()) {
    try {
      await setDoc(doc(db, 'users', params.uid), userProfilePayload, { merge: true });
      await setDoc(
        doc(db, 'companies', safeCompanyId),
        {
          companyId: safeCompanyId,
          primaryOwnerId: params.uid,
          businessName: params.businessName || '',
          updatedAt: now,
        },
        { merge: true }
      );
      firestoreOk = true;
    } catch (err) {
      markFirestoreUnavailableIfMissing(err);
    }
  }

  return { rtdbOk, firestoreOk };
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
      error: formatFirebaseAuthError(err, 'Firebase Authentication registration failed.'),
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
      error: formatFirebaseAuthError(err, 'Firebase email sign-in failed.'),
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
      error: formatFirebaseAuthError(err, 'Google sign-in failed.'),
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
    return {
      sent: false,
      error: formatFirebaseAuthError(err, 'Unable to send Firebase password reset email.'),
    };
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
