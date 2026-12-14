import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { ref as dbRef, onValue, set as rtdbSet } from 'firebase/database';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import {
  auth,
  db,
  rtdb,
  storage,
  firebaseConfig,
  isFirestoreAvailable,
  markFirestoreUnavailableIfMissing,
} from '../firebase';

export const DEFAULT_LOGO_ICON_PATH =
  '/assets/aistudio/WhatsApp_Image_2026-12-14_at_2.53.54_PM_a667805e.jpeg';
export const DEFAULT_LOGO_ICON_FALLBACK = '/vyaparise-logo.jpg';

export const DEFAULT_WORDMARK_PATH =
  '/assets/aistudio/3e1e4290-d602-44ed-b811-6988b6f1d3b6_30a2190d.jpg';
export const DEFAULT_WORDMARK_FALLBACK = '/vyaparise-wordmark.jpg';

const BRANDING_CACHE_KEY = 'vyaparrise_platform_branding_v2';

export interface PlatformBrandingConfig {
  appName: string;
  tagline: string;
  logoIconUrl: string;
  wordmarkUrl: string;
  source: 'firebase' | 'default';
  updatedAt: string | null;
  updatedBy: string | null;
}

const DEFAULT_BRANDING: PlatformBrandingConfig = {
  appName: 'VYAPARRISE',
  tagline: 'HAR BUSINESS KI UDAAN',
  logoIconUrl: DEFAULT_LOGO_ICON_PATH,
  wordmarkUrl: DEFAULT_WORDMARK_PATH,
  source: 'default',
  updatedAt: null,
  updatedBy: null,
};

export function sanitizeBrandImageUrl(url: unknown, fallback: string): string {
  if (typeof url !== 'string') return fallback;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 1000) return fallback;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  return fallback;
}

function loadCachedBranding(): PlatformBrandingConfig {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return { ...DEFAULT_BRANDING };
  }
  try {
    const raw = localStorage.getItem(BRANDING_CACHE_KEY);
    if (!raw) return { ...DEFAULT_BRANDING };
    const parsed = JSON.parse(raw);
    return {
      appName:
        typeof parsed.appName === 'string' && parsed.appName.trim()
          ? parsed.appName.trim()
          : DEFAULT_BRANDING.appName,
      tagline:
        typeof parsed.tagline === 'string' && parsed.tagline.trim()
          ? parsed.tagline.trim()
          : DEFAULT_BRANDING.tagline,
      logoIconUrl: sanitizeBrandImageUrl(parsed.logoIconUrl, DEFAULT_LOGO_ICON_PATH),
      wordmarkUrl: sanitizeBrandImageUrl(parsed.wordmarkUrl, DEFAULT_WORDMARK_PATH),
      source: parsed.source === 'firebase' ? 'firebase' : 'default',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : null,
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : null,
    };
  } catch {
    return { ...DEFAULT_BRANDING };
  }
}

let currentBranding: PlatformBrandingConfig = loadCachedBranding();
const listeners = new Set<(b: PlatformBrandingConfig) => void>();
let firebaseSubscriptionsStarted = false;
let activeRtdbUnsub: (() => void) | null = null;
let activeFirestoreUnsub: (() => void) | null = null;

function updateBrowserFavicon(iconUrl: string) {
  if (typeof document === 'undefined' || !iconUrl) return;
  try {
    let link = document.querySelector<HTMLLinkElement>("link[rel*='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = iconUrl;
  } catch {
    // non-fatal
  }
}

function applyBrandingUpdate(next: PlatformBrandingConfig) {
  const changed =
    next.logoIconUrl !== currentBranding.logoIconUrl ||
    next.wordmarkUrl !== currentBranding.wordmarkUrl ||
    next.appName !== currentBranding.appName ||
    next.tagline !== currentBranding.tagline ||
    next.source !== currentBranding.source ||
    next.updatedAt !== currentBranding.updatedAt;

  currentBranding = next;

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(BRANDING_CACHE_KEY, JSON.stringify(currentBranding));
    } catch {
      // ignore storage quota
    }
    updateBrowserFavicon(currentBranding.logoIconUrl);
  }

  if (changed) {
    listeners.forEach((fn) => fn(currentBranding));
  }
}

function mergeRemotePayload(data: any) {
  if (!data || typeof data !== 'object') return;
  const remoteLogo = sanitizeBrandImageUrl(data.logoIconUrl, '');
  const remoteWordmark = sanitizeBrandImageUrl(data.wordmarkUrl, '');
  if (!remoteLogo && !remoteWordmark) return;

  applyBrandingUpdate({
    appName:
      typeof data.appName === 'string' && data.appName.trim()
        ? data.appName.trim()
        : DEFAULT_BRANDING.appName,
    tagline:
      typeof data.tagline === 'string' && data.tagline.trim()
        ? data.tagline.trim()
        : DEFAULT_BRANDING.tagline,
    logoIconUrl: remoteLogo || currentBranding.logoIconUrl || DEFAULT_LOGO_ICON_PATH,
    wordmarkUrl: remoteWordmark || currentBranding.wordmarkUrl || DEFAULT_WORDMARK_PATH,
    source: 'firebase',
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
    updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : null,
  });
}

function attachBrandingListeners() {
  // Detach any previous RTDB listener cleanly before re-attaching (e.g., after Firebase Auth login)
  if (activeRtdbUnsub) {
    try {
      activeRtdbUnsub();
    } catch {}
    activeRtdbUnsub = null;
  }

  try {
    activeRtdbUnsub = onValue(
      dbRef(rtdb, 'platform/branding'),
      (snap) => {
        if (snap.exists()) {
          mergeRemotePayload(snap.val());
        }
      },
      () => {
        // Fallback silently to cached/default local brand assets if RTDB rules restrict public reads
      }
    );
  } catch {
    // non-fatal
  }

  // Only subscribe to Firestore if Firestore (default) database is actually provisioned on biliing-app
  if (isFirestoreAvailable() && !activeFirestoreUnsub) {
    try {
      activeFirestoreUnsub = onSnapshot(
        doc(db, 'platform_settings', 'branding'),
        (snap) => {
          if (snap.exists()) {
            mergeRemotePayload(snap.data());
          }
        },
        (err) => {
          markFirestoreUnavailableIfMissing(err);
        }
      );
    } catch {
      // non-fatal
    }
  }
}

/**
 * Starts live real-time listeners on biliing-app (Realtime Database primary + optional Firestore)
 * and automatically re-attaches after Firebase Auth sign-in so any future logo/wordmark update
 * in Firebase instantly updates across the entire app.
 */
export function initPlatformBrandingSync(): void {
  if (firebaseSubscriptionsStarted || typeof window === 'undefined') return;
  firebaseSubscriptionsStarted = true;
  updateBrowserFavicon(currentBranding.logoIconUrl);

  attachBrandingListeners();

  // Re-attach RTDB listener once user signs into Firebase Auth (recovers from initial 401 before login)
  onAuthStateChanged(auth, (user) => {
    if (user) {
      attachBrandingListeners();
    }
  });
}

export function getCurrentPlatformBranding(): PlatformBrandingConfig {
  return currentBranding;
}

export function subscribePlatformBranding(
  listener: (config: PlatformBrandingConfig) => void
): () => void {
  initPlatformBrandingSync();
  listeners.add(listener);
  listener(currentBranding);
  return () => {
    listeners.delete(listener);
  };
}

export function usePlatformBranding(): PlatformBrandingConfig {
  const [branding, setBranding] = useState<PlatformBrandingConfig>(() => {
    initPlatformBrandingSync();
    return currentBranding;
  });

  useEffect(() => {
    return subscribePlatformBranding(setBranding);
  }, []);

  return branding;
}

/**
 * Persist branding URLs into biliing-app Realtime Database (+ Firestore if enabled)
 * and immediately update all live UI instances.
 */
export async function savePlatformBrandingToFirebase(partial: {
  logoIconUrl?: string;
  wordmarkUrl?: string;
  appName?: string;
  tagline?: string;
}): Promise<{
  ok: boolean;
  rtdbOk: boolean;
  firestoreOk: boolean;
  error?: string;
  branding: PlatformBrandingConfig;
}> {
  const now = new Date().toISOString();
  const actor = auth.currentUser?.email || auth.currentUser?.uid || 'admin';

  const payload = {
    appName: partial.appName?.trim() || currentBranding.appName || 'VYAPARRISE',
    tagline: partial.tagline?.trim() || currentBranding.tagline || 'HAR BUSINESS KI UDAAN',
    logoIconUrl: sanitizeBrandImageUrl(
      partial.logoIconUrl,
      currentBranding.logoIconUrl || DEFAULT_LOGO_ICON_PATH
    ),
    wordmarkUrl: sanitizeBrandImageUrl(
      partial.wordmarkUrl,
      currentBranding.wordmarkUrl || DEFAULT_WORDMARK_PATH
    ),
    projectId: firebaseConfig.projectId,
    updatedAt: now,
    updatedBy: actor,
  };

  let rtdbOk = false;
  let firestoreOk = false;
  let lastError = '';

  // Write to Realtime Database (platform/branding)
  try {
    await rtdbSet(dbRef(rtdb, 'platform/branding'), payload);
    rtdbOk = true;
  } catch (err: any) {
    lastError = err?.code || err?.message || 'RTDB write failed';
    // Try authenticated REST fallback
    try {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const authQuery = idToken ? `?auth=${encodeURIComponent(idToken)}` : '';
      const url = `${firebaseConfig.databaseURL.replace(/\/+$/, '')}/platform/branding.json${authQuery}`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        rtdbOk = true;
        lastError = '';
      } else if (res.status === 401) {
        lastError = auth.currentUser
          ? '401 Permission denied by biliing-app RTDB rules. Publish database.rules.json in Firebase Console.'
          : '401 Permission denied — sign in to Firebase Auth (Super Admin) first.';
      }
    } catch {
      // keep SDK error
    }
  }

  // Write to Cloud Firestore ONLY if Firestore is enabled on biliing-app
  if (isFirestoreAvailable()) {
    try {
      await setDoc(doc(db, 'platform_settings', 'branding'), payload, { merge: true });
      firestoreOk = true;
    } catch (err: any) {
      markFirestoreUnavailableIfMissing(err);
      if (!lastError) {
        lastError = err?.code || err?.message || 'Firestore write failed';
      }
    }
  }

  const nextState: PlatformBrandingConfig = {
    appName: payload.appName,
    tagline: payload.tagline,
    logoIconUrl: payload.logoIconUrl,
    wordmarkUrl: payload.wordmarkUrl,
    source: rtdbOk || firestoreOk ? 'firebase' : currentBranding.source,
    updatedAt: now,
    updatedBy: actor,
  };
  applyBrandingUpdate(nextState);

  return {
    ok: rtdbOk || firestoreOk,
    rtdbOk,
    firestoreOk,
    error: rtdbOk || firestoreOk ? undefined : lastError,
    branding: nextState,
  };
}

/**
 * Upload a new Logo Icon or Wordmark image file directly into biliing-app Firebase Storage
 * (`platform/branding/...`) and save the public download URL to RTDB (+ Firestore if enabled).
 */
export async function uploadPlatformBrandImageToFirebase(
  slot: 'logoIcon' | 'wordmark',
  file: Blob,
  fileName?: string
): Promise<{ ok: boolean; downloadUrl?: string; error?: string; branding: PlatformBrandingConfig }> {
  const mime = file.type || 'image/jpeg';
  if (!mime.startsWith('image/')) {
    return {
      ok: false,
      error: 'Only image files (JPG, PNG, WEBP) are allowed for App Logo & Wordmark.',
      branding: currentBranding,
    };
  }
  if (file.size > 5 * 1024 * 1024) {
    return {
      ok: false,
      error: 'Logo image must be 5 MB or smaller.',
      branding: currentBranding,
    };
  }

  const ext = mime.includes('png') ? 'png' : mime.includes('webp') ? 'webp' : 'jpg';
  const safeBase = slot === 'logoIcon' ? 'logo-icon' : 'wordmark';
  const versionedName = `${safeBase}-${Date.now()}.${ext}`;
  const path = `platform/branding/${versionedName}`;

  try {
    const fileStorageRef = storageRef(storage, path);
    await uploadBytes(fileStorageRef, file, {
      contentType: mime,
      cacheControl: 'public, max-age=31536000',
      customMetadata: {
        slot,
        originalName: fileName || versionedName,
        projectId: firebaseConfig.projectId,
      },
    });
    const downloadUrl = await getDownloadURL(fileStorageRef);

    const saveRes = await savePlatformBrandingToFirebase(
      slot === 'logoIcon' ? { logoIconUrl: downloadUrl } : { wordmarkUrl: downloadUrl }
    );

    return {
      ok: saveRes.ok,
      downloadUrl,
      error: saveRes.ok
        ? undefined
        : `Uploaded to Firebase Storage (${path}), but database save failed: ${saveRes.error}`,
      branding: saveRes.branding,
    };
  } catch (err: any) {
    return {
      ok: false,
      error:
        err?.code === 'storage/unauthorized'
          ? 'Firebase Storage permission denied. Sign in as Super Admin (gbdeveloper123@gmail.com) and publish storage.rules to biliing-app.'
          : err?.message || 'Failed to upload logo to Firebase Storage.',
      branding: currentBranding,
    };
  }
}

/**
 * One-click helper to upload BOTH bundled VYAPARRISE brand images (VR icon + VYAPARRISE wordmark)
 * directly to biliing-app Firebase Storage and persist their URLs to RTDB.
 */
export async function syncBundledLogosToFirebase(): Promise<{
  ok: boolean;
  logoIconUrl?: string;
  wordmarkUrl?: string;
  error?: string;
}> {
  try {
    const [iconResp, wordmarkResp] = await Promise.all([
      fetch(DEFAULT_LOGO_ICON_PATH),
      fetch(DEFAULT_WORDMARK_PATH),
    ]);
    if (!iconResp.ok || !wordmarkResp.ok) {
      return { ok: false, error: 'Could not load local bundled brand images to upload.' };
    }
    const [iconBlob, wordmarkBlob] = await Promise.all([iconResp.blob(), wordmarkResp.blob()]);

    const iconUpload = await uploadPlatformBrandImageToFirebase(
      'logoIcon',
      iconBlob,
      'vyaparrise-logo-icon.jpeg'
    );
    if (!iconUpload.ok || !iconUpload.downloadUrl) {
      return { ok: false, error: iconUpload.error || 'Logo icon upload failed.' };
    }

    const wordmarkUpload = await uploadPlatformBrandImageToFirebase(
      'wordmark',
      wordmarkBlob,
      'vyaparrise-wordmark.jpg'
    );
    if (!wordmarkUpload.ok || !wordmarkUpload.downloadUrl) {
      return {
        ok: false,
        logoIconUrl: iconUpload.downloadUrl,
        error: wordmarkUpload.error || 'Wordmark upload failed.',
      };
    }

    return {
      ok: true,
      logoIconUrl: iconUpload.downloadUrl,
      wordmarkUrl: wordmarkUpload.downloadUrl,
    };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Failed to sync bundled logos to Firebase.' };
  }
}
