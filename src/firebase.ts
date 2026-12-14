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
  Auth,
} from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import { getDatabase, Database } from 'firebase/database';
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

// Initialize Firestore once with durable multi-tab offline persistence (safe across HMR/tests)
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
    // Already initialized on this singleton app
    return getFirestore(firebaseApp);
  }
}

export const db: Firestore = initSingletonFirestore(app);
export const rtdb: Database = getDatabase(app, firebaseConfig.databaseURL);
export const auth: Auth = getAuth(app);
export const storage: FirebaseStorage = getStorage(app, `gs://${firebaseConfig.storageBucket}`);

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
      // Never log email-like, phone-like, or GSTIN-like strings
      if (/@/.test(value) || /\b\d{10,}\b/.test(value) || /\b\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]\b/i.test(value)) {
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

async function testConnection() {
  if (typeof window === 'undefined') return;
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Connection check timeout')), 4000)
    );
    await Promise.race([
      getDocFromServer(doc(db, 'test', 'connection')),
      timeoutPromise,
    ]);
  } catch {
    // Graceful offline-first degradation — app continues seamlessly
  }
}
testConnection();
