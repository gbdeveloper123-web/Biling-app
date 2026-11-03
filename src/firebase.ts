import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported as isAnalyticsSupported, Analytics } from 'firebase/analytics';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
} from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getDatabase } from 'firebase/database';
import appletFirebaseConfig from '../firebase-applet-config.json';

// User's Realtime Database & Analytics Firebase configuration (biliing-app)
export const firebaseConfig = {
  apiKey: 'AIzaSyAyo8w6A6aOkaz9OrcHzymM38RGQT3c8ts',
  authDomain: 'biliing-app.firebaseapp.com',
  databaseURL: 'https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'biliing-app',
  storageBucket: 'biliing-app.firebasestorage.app',
  messagingSenderId: '188376103449',
  appId: '1:188376103449:web:f56ec80bc35161bef8c888',
  measurementId: 'G-5SSJVRH9R2',
};

// 1. Primary Firebase App for provisioned Cloud Firestore & Auth
export const app = initializeApp(appletFirebaseConfig);
export const db = getFirestore(
  app,
  (appletFirebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
    'ai-studio-shopmatebusiness-65c13941-3e35-463d-a364-7b303ff0e73c'
);
export const auth = getAuth(app);

// Google Workspace OAuth Provider with Google Calendar scopes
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

// 2. Dedicated Firebase App for User's Realtime Database (biliing-app) & Analytics
export const billingRtdbApp = initializeApp(firebaseConfig, 'biliing-app-client');
export const rtdb = getDatabase(billingRtdbApp);

export let analytics: Analytics | null = null;
if (typeof window !== 'undefined') {
  try {
    isAnalyticsSupported()
      .then((supported) => {
        if (supported) {
          analytics = getAnalytics(billingRtdbApp);
        }
      })
      .catch(() => {});
  } catch {}
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore connection check notice:', error.message);
    }
  }
}
testConnection();

