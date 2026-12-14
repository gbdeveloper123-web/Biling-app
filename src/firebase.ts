import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  logEvent as firebaseLogEvent,
  Analytics,
} from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  Firestore,
} from 'firebase/firestore';
import { getDatabase, ref as rtdbRef, onValue as rtdbOnValue, Database } from 'firebase/database';
import { getStorage, FirebaseStorage } from 'firebase/storage';

// Read Firebase Web SDK configuration from AI Studio Secrets / gitignored .env
// Static import.meta.env.VITE_* expressions allow Vite's define & env loader to inject values cleanly.
const nodeEnv = typeof process !== 'undefined' && process.env ? process.env : {};

export const firebaseConfig = {
  apiKey: (
    import.meta.env?.VITE_FIREBASE_API_KEY ||
    nodeEnv.VITE_FIREBASE_API_KEY ||
    nodeEnv.FIREBASE_API_KEY ||
    'AIzaSyAyo8w6A6aOkaz9OrcHzymM38RGQT3c8ts'
  ).trim(),
  authDomain: (
    import.meta.env?.VITE_FIREBASE_AUTH_DOMAIN ||
    nodeEnv.VITE_FIREBASE_AUTH_DOMAIN ||
    nodeEnv.FIREBASE_AUTH_DOMAIN ||
    'biliing-app.firebaseapp.com'
  ).trim(),
  databaseURL: (
    import.meta.env?.VITE_FIREBASE_DATABASE_URL ||
    nodeEnv.VITE_FIREBASE_DATABASE_URL ||
    nodeEnv.FIREBASE_DATABASE_URL ||
    'https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app'
  ).trim(),
  projectId: (
    import.meta.env?.VITE_FIREBASE_PROJECT_ID ||
    nodeEnv.VITE_FIREBASE_PROJECT_ID ||
    nodeEnv.FIREBASE_PROJECT_ID ||
    'biliing-app'
  ).trim(),
  storageBucket: (
    import.meta.env?.VITE_FIREBASE_STORAGE_BUCKET ||
    nodeEnv.VITE_FIREBASE_STORAGE_BUCKET ||
    nodeEnv.FIREBASE_STORAGE_BUCKET ||
    'biliing-app.firebasestorage.app'
  ).trim(),
  messagingSenderId: (
    import.meta.env?.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    nodeEnv.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    nodeEnv.FIREBASE_MESSAGING_SENDER_ID ||
    '188376103449'
  ).trim(),
  appId: (
    import.meta.env?.VITE_FIREBASE_APP_ID ||
    nodeEnv.VITE_FIREBASE_APP_ID ||
    nodeEnv.FIREBASE_APP_ID ||
    '1:188376103449:web:2f7a6736ceeefbdaf8c888'
  ).trim(),
  measurementId: (
    import.meta.env?.VITE_FIREBASE_MEASUREMENT_ID ||
    nodeEnv.VITE_FIREBASE_MEASUREMENT_ID ||
    nodeEnv.FIREBASE_MEASUREMENT_ID ||
    'G-12Y0935R73'
  ).trim(),
};

// ============================================================================
// SINGLETON FIREBASE INITIALIZATION — ENTIRE APP CONNECTED TO "biliing-app"
// ============================================================================
export const app: FirebaseApp = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Backward-compatible alias so legacy RTDB references use the exact same singleton app
export const billingRtdbApp: FirebaseApp = app;

// Initialize Firestore lazily/safely once (primary DB on biliing-app is Realtime Database)
function initSingletonFirestore(firebaseApp: FirebaseApp): Firestore {
  if (typeof window === 'undefined') {
    return getFirestore(firebaseApp);
  }
  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

export const db: Firestore = initSingletonFirestore(app);
export const rtdb: Database = getDatabase(app, firebaseConfig.databaseURL);
export const auth: Auth = getAuth(app);
export const storage: FirebaseStorage = getStorage(app, `gs://${firebaseConfig.storageBucket}`);

// Ensure Firebase Auth sessions persist cleanly across page reloads in browser
if (typeof window !== 'undefined') {
  setPersistence(auth, browserLocalPersistence).catch(() => {
    // Fallback to default SDK persistence if storage is restricted in iframe
  });
}

// ============================================================================
// LIVE SERVICE AVAILABILITY & REALTIME DATABASE SOCKET MONITOR
// ============================================================================
export type ServiceAvailability = 'unknown' | 'available' | 'not_created' | 'permission_denied';

let firestoreAvailability: ServiceAvailability = 'unknown';
let rtdbSocketConnected = false;
const rtdbSocketListeners = new Set<(connected: boolean) => void>();
let rtdbSocketMonitorStarted = false;

export function getFirestoreAvailability(): ServiceAvailability {
  return firestoreAvailability;
}

export function isFirestoreAvailable(): boolean {
  return firestoreAvailability === 'available';
}

export function markFirestoreAvailable(): void {
  firestoreAvailability = 'available';
}

export function markFirestoreUnavailableIfMissing(err: unknown): boolean {
  const code = String((err as any)?.code || '').toLowerCase();
  const msg = String((err as any)?.message || err || '').toLowerCase();
  if (
    code.includes('not-found') ||
    msg.includes('database (default) does not exist') ||
    msg.includes('does not exist for project')
  ) {
    firestoreAvailability = 'not_created';
    return true;
  }
  return false;
}

/**
 * Subscribe to Firebase Realtime Database's official `.info/connected` WebSocket status.
 * Tracks true live connectivity to `biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app`.
 */
export function subscribeRtdbConnectionStatus(
  listener: (connected: boolean) => void
): () => void {
  if (typeof window !== 'undefined' && !rtdbSocketMonitorStarted) {
    rtdbSocketMonitorStarted = true;
    try {
      const connectedRef = rtdbRef(rtdb, '.info/connected');
      rtdbOnValue(connectedRef, (snap) => {
        rtdbSocketConnected = Boolean(snap.val());
        rtdbSocketListeners.forEach((cb) => cb(rtdbSocketConnected));
      });
    } catch {
      rtdbSocketConnected = false;
    }
  }
  rtdbSocketListeners.add(listener);
  listener(rtdbSocketConnected);
  return () => {
    rtdbSocketListeners.delete(listener);
  };
}

export function isRtdbSocketConnected(): boolean {
  return rtdbSocketConnected;
}

export interface FirebaseServicesProbeResult {
  authStatus: 'ready' | 'not_enabled' | 'error';
  authDetail: string;
  firestoreStatus: ServiceAvailability;
  firestoreDetail: string;
  storageStatus: 'ready' | 'not_enabled' | 'error';
  storageDetail: string;
  rtdbSocketConnected: boolean;
}

/**
 * Lightweight, read-only probe of biliing-app services (Auth, Firestore, Storage, RTDB socket).
 * Detects exact configuration issues (e.g. Auth CONFIGURATION_NOT_FOUND or Firestore 404 not created)
 * so the app never spams broken endpoints and gives exact setup guidance.
 */
export async function probeFirebaseProjectServices(): Promise<FirebaseServicesProbeResult> {
  const result: FirebaseServicesProbeResult = {
    authStatus: 'ready',
    authDetail: 'Firebase Auth initialized',
    firestoreStatus: firestoreAvailability,
    firestoreDetail: 'Checking Cloud Firestore...',
    storageStatus: 'ready',
    storageDetail: 'Checking Firebase Storage...',
    rtdbSocketConnected,
  };

  if (typeof fetch === 'undefined') return result;

  // 1. Check Firebase Auth (Identity Toolkit)
  try {
    const authRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:createAuthUri?key=${encodeURIComponent(
        firebaseConfig.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: 'probe@example.com',
          continueUri: typeof window !== 'undefined' ? window.location.origin : 'http://localhost',
        }),
      }
    );
    const authText = await authRes.text();
    if (authText.includes('CONFIGURATION_NOT_FOUND')) {
      result.authStatus = 'not_enabled';
      result.authDetail =
        'Firebase Auth is not enabled yet on "biliing-app" (CONFIGURATION_NOT_FOUND). Open Firebase Console → Authentication → click "Get started".';
    } else if (authRes.ok || authRes.status === 400) {
      result.authStatus = 'ready';
      result.authDetail = 'Firebase Authentication is enabled on biliing-app.';
    } else {
      result.authStatus = 'error';
      result.authDetail = `Auth endpoint returned HTTP ${authRes.status}.`;
    }
  } catch (err: any) {
    result.authStatus = 'error';
    result.authDetail = err?.message || 'Unable to reach Firebase Auth endpoint.';
  }

  // 2. Check Cloud Firestore (default) database existence cleanly once
  try {
    const fsRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        firebaseConfig.projectId
      )}/databases/(default)/documents/platform_settings/branding`
    );
    const fsText = await fsRes.text();
    if (fsRes.status === 404 && fsText.includes('does not exist')) {
      firestoreAvailability = 'not_created';
      result.firestoreStatus = 'not_created';
      result.firestoreDetail =
        'Cloud Firestore (default) database is not created on biliing-app — Realtime Database is used as primary DB.';
    } else if (fsRes.status === 403) {
      firestoreAvailability = 'available';
      result.firestoreStatus = 'available';
      result.firestoreDetail = 'Cloud Firestore is active (auth rules enforced).';
    } else if (fsRes.ok || fsRes.status === 404) {
      firestoreAvailability = 'available';
      result.firestoreStatus = 'available';
      result.firestoreDetail = 'Cloud Firestore is active on biliing-app.';
    } else {
      result.firestoreStatus = 'permission_denied';
      result.firestoreDetail = `Firestore returned HTTP ${fsRes.status}.`;
    }
  } catch {
    result.firestoreStatus = firestoreAvailability;
    result.firestoreDetail = 'Firestore check skipped (offline).';
  }

  // 3. Check Firebase Storage bucket existence
  try {
    const stRes = await fetch(
      `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
        firebaseConfig.storageBucket
      )}/o?maxResults=1`
    );
    if (stRes.ok || stRes.status === 403 || stRes.status === 401) {
      result.storageStatus = 'ready';
      result.storageDetail = `Storage bucket "${firebaseConfig.storageBucket}" is active.`;
    } else if (stRes.status === 404) {
      result.storageStatus = 'not_enabled';
      result.storageDetail = 'Firebase Storage bucket not created yet in biliing-app.';
    } else {
      result.storageStatus = 'error';
      result.storageDetail = `Storage returned HTTP ${stRes.status}.`;
    }
  } catch {
    result.storageStatus = 'error';
    result.storageDetail = 'Unable to reach Storage bucket.';
  }

  return result;
}

// Start `.info/connected` socket monitor & clean one-time Firestore availability check in browser
if (typeof window !== 'undefined') {
  subscribeRtdbConnectionStatus(() => {});
  void (async () => {
    try {
      const fsRes = await fetch(
        `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
          firebaseConfig.projectId
        )}/databases/(default)/documents/platform_settings/branding`
      );
      const fsText = await fsRes.text();
      if (fsRes.status === 404 && fsText.includes('does not exist')) {
        firestoreAvailability = 'not_created';
      } else if (fsRes.ok || fsRes.status === 403 || fsRes.status === 404) {
        firestoreAvailability = 'available';
      }
    } catch {
      // Offline — keep unknown
    }
  })();
}

// ============================================================================
// SAFE BROWSER-ONLY FIREBASE ANALYTICS (ZERO PII / ZERO FINANCIAL DATA)
// ============================================================================
export let analytics: Analytics | null = null;
if (typeof window !== 'undefined' && firebaseConfig.measurementId) {
  try {
    isAnalyticsSupported()
      .then((supported) => {
        if (supported) {
          analytics = getAnalytics(app);
        }
      })
      .catch(() => {
        analytics = null;
      });
  } catch {
    analytics = null;
  }
}

const FORBIDDEN_ANALYTICS_KEYS =
  /(password|pass|token|secret|gstin|pan|phone|mobile|email|address|customer|supplier|invoice_no|amount|total|price|revenue|salary|account|upi|card|bank|ifsc|aadhaar|otp)/i;

export function sanitizeAnalyticsParams(
  params?: Record<string, string | number | boolean | undefined>
): Record<string, string | number | boolean> {
  if (!params) return {};
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    if (FORBIDDEN_ANALYTICS_KEYS.test(key)) continue;
    if (typeof value === 'string') {
      if (
        /@/.test(value) ||
        /\b\d{10,}\b/.test(value) ||
        /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b/i.test(value)
      ) {
        continue;
      }
      clean[key] = value.slice(0, 80);
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      clean[key] = value;
    }
  }
  return clean;
}

export function trackAnalyticsEvent(
  eventName: string,
  params?: Record<string, string | number | boolean | undefined>
): void {
  if (!analytics || typeof window === 'undefined') return;
  try {
    firebaseLogEvent(analytics, eventName, sanitizeAnalyticsParams(params));
  } catch {
    // Analytics must never interrupt core business workflows
  }
}

// ============================================================================
// STRUCTURED FIRESTORE ERROR DIAGNOSTICS
// ============================================================================
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  markFirestoreUnavailableIfMissing(error);
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// ============================================================================
// GOOGLE AUTH & GOOGLE WORKSPACE CALENDAR INTEGRATION (ON biliing-app AUTH)
// ============================================================================
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export const googleProvider = new GoogleAuthProvider();
export const GOOGLE_CALENDAR_SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
];
GOOGLE_CALENDAR_SCOPES.forEach((scope) => googleProvider.addScope(scope));

// Cache OAuth access token strictly in memory (never localStorage or sessionStorage)
let cachedGoogleAccessToken: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedGoogleAccessToken = null;
  }
});

export function hasGoogleCalendarToken(): boolean {
  return Boolean(cachedGoogleAccessToken);
}

export async function signInWithGoogleCalendar(): Promise<string | null> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  cachedGoogleAccessToken = credential?.accessToken ?? null;
  return cachedGoogleAccessToken;
}

export async function getGoogleAccessToken(): Promise<string | null> {
  if (cachedGoogleAccessToken) return cachedGoogleAccessToken;
  return signInWithGoogleCalendar();
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  start?: { dateTime?: string; date?: string };
  end?: { dateTime?: string; date?: string };
}

export async function fetchUpcomingCalendarEvents(
  maxResults = 6
): Promise<GoogleCalendarEventItem[]> {
  const token = await getGoogleAccessToken();
  if (!token) throw new Error('Google Calendar authorization required.');

  const timeMin = new Date().toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/primary/events?timeMin=${encodeURIComponent(
    timeMin
  )}&maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (response.status === 401) {
    cachedGoogleAccessToken = null;
    const retryToken = await signInWithGoogleCalendar();
    if (!retryToken) throw new Error('Google Calendar session expired.');
    const retryRes = await fetch(url, {
      headers: { Authorization: `Bearer ${retryToken}` },
    });
    if (!retryRes.ok) throw new Error('Failed to fetch Google Calendar events.');
    const retryData = await retryRes.json();
    return retryData.items || [];
  }

  if (!response.ok) {
    throw new Error('Failed to load Google Calendar events.');
  }

  const data = await response.json();
  return data.items || [];
}

export async function createGoogleCalendarEvent(payload: {
  summary: string;
  description: string;
  startDateTimeIso: string;
  endDateTimeIso: string;
}): Promise<GoogleCalendarEventItem> {
  const token = await getGoogleAccessToken();
  if (!token) throw new Error('Google Calendar authorization required.');

  const body = {
    summary: payload.summary,
    description: payload.description,
    start: {
      dateTime: payload.startDateTimeIso,
    },
    end: {
      dateTime: payload.endDateTimeIso,
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 1440 },
        { method: 'popup', minutes: 60 },
      ],
    },
  };

  const response = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    }
  );

  if (response.status === 401) {
    cachedGoogleAccessToken = null;
    throw new Error('Session expired. Please click Sign in with Google again.');
  }

  if (!response.ok) {
    throw new Error('Failed to create Google Calendar event.');
  }

  return response.json();
}

export async function deleteGoogleCalendarEvent(eventId: string): Promise<void> {
  const token = await getGoogleAccessToken();
  if (!token) throw new Error('Google Calendar authorization required.');

  const response = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(
      eventId
    )}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (response.status === 401) {
    cachedGoogleAccessToken = null;
    throw new Error('Session expired. Please click Sign in with Google again.');
  }

  if (!response.ok && response.status !== 204) {
    throw new Error('Failed to delete Google Calendar event.');
  }
}
