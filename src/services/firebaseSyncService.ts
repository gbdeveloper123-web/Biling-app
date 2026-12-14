/**
 * VYAPARRISE Firebase Cloud Synchronization Service (Connected to project: biliing-app)
 * Primary Cloud Database: Firebase Realtime Database
 *   (https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app)
 * Optional Mirror: Cloud Firestore (automatically enabled whenever provisioned on biliing-app)
 */

import { doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { ref, set, get, onValue } from 'firebase/database';
import {
  auth,
  db,
  rtdb,
  firebaseConfig,
  trackAnalyticsEvent,
  isFirestoreAvailable,
  markFirestoreAvailable,
  markFirestoreUnavailableIfMissing,
  subscribeRtdbConnectionStatus,
  isRtdbSocketConnected,
  probeFirebaseProjectServices,
  FirebaseServicesProbeResult,
} from '../firebase';
import {
  Business,
  Invoice,
  Product,
  Customer,
  Supplier,
  Purchase,
  KhataEntry,
  Expense,
  Staff,
  SalesReturn,
  PurchaseReturn,
  StockMovement,
  BarcodeHistoryEntry,
  ActivityLog,
  Quotation,
} from '../types';

export interface FullStoreCloudSnapshot {
  updatedAt: string;
  projectId: string;
  business: Business;
  allBusinesses?: Business[];
  products: Product[];
  customers: Customer[];
  suppliers: Supplier[];
  invoices: Invoice[];
  quotations?: Quotation[];
  purchases: Purchase[];
  khata: KhataEntry[];
  expenses: Expense[];
  staff: Staff[];
  salesReturns?: SalesReturn[];
  purchaseReturns?: PurchaseReturn[];
  stockMovements?: StockMovement[];
  barcodeHistory?: BarcodeHistoryEntry[];
  activityLogs?: ActivityLog[];
  branches?: any[];
  stockTransfers?: any[];
  notifications?: any[];
  migrationJobs?: any[];
  openingBalanceEntries?: any[];
}

export interface FirebaseIntegrationStats {
  connected: boolean;
  rtdbSocketConnected: boolean;
  firestoreAvailable: boolean;
  projectId: string;
  databaseURL: string;
  lastSyncedAt: string | null;
  realtimeDbSynced: boolean;
  firestoreSynced: boolean;
  totalSyncedRecords: number;
  lastError: string | null;
}

type IntegrationListener = (stats: FirebaseIntegrationStats) => void;

/**
 * Recursively remove undefined values from an object and sanitize keys before saving to Firebase.
 * Neither Firestore nor Realtime Database accepts `undefined` values.
 */
export function sanitizeForFirestore<T>(data: T): T {
  if (data === null || data === undefined) {
    return null as any;
  }
  if (Array.isArray(data)) {
    return data.map((item) => sanitizeForFirestore(item)) as any;
  }
  if (typeof data === 'object' && !(data instanceof Date)) {
    const cleaned: Record<string, any> = {};
    for (const [key, value] of Object.entries(data)) {
      if (value !== undefined) {
        // Realtime DB keys cannot contain ., #, $, /, [, or ]
        const safeKey = key.replace(/[.#$/[\]]/g, '_');
        cleaned[safeKey] = sanitizeForFirestore(value);
      }
    }
    return cleaned as any;
  }
  return data;
}

export class FirebaseSyncService {
  private static stats: FirebaseIntegrationStats = {
    connected: false,
    rtdbSocketConnected: isRtdbSocketConnected(),
    firestoreAvailable: isFirestoreAvailable(),
    projectId: firebaseConfig.projectId,
    databaseURL: firebaseConfig.databaseURL,
    lastSyncedAt:
      (typeof localStorage !== 'undefined' && localStorage.getItem('vyaprix_fb_last_synced')) ||
      null,
    realtimeDbSynced: false,
    firestoreSynced: false,
    totalSyncedRecords: Number(
      (typeof localStorage !== 'undefined' && localStorage.getItem('vyaprix_fb_total_records')) || 0
    ),
    lastError: null,
  };

  private static listeners: Set<IntegrationListener> = new Set();
  private static socketBridgeStarted = false;

  private static ensureSocketBridge() {
    if (this.socketBridgeStarted || typeof window === 'undefined') return;
    this.socketBridgeStarted = true;
    subscribeRtdbConnectionStatus((socketUp) => {
      if (this.stats.rtdbSocketConnected !== socketUp) {
        this.updateStats({
          rtdbSocketConnected: socketUp,
          firestoreAvailable: isFirestoreAvailable(),
        });
      }
    });
  }

  public static subscribeStats(listener: IntegrationListener): () => void {
    this.ensureSocketBridge();
    this.listeners.add(listener);
    listener({ ...this.stats, firestoreAvailable: isFirestoreAvailable() });
    return () => this.listeners.delete(listener);
  }

  private static updateStats(partial: Partial<FirebaseIntegrationStats>) {
    this.stats = {
      ...this.stats,
      ...partial,
      firestoreAvailable: isFirestoreAvailable(),
    };
    if (this.stats.lastSyncedAt && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('vyaprix_fb_last_synced', this.stats.lastSyncedAt);
        localStorage.setItem('vyaprix_fb_total_records', String(this.stats.totalSyncedRecords));
      } catch {}
    }
    this.listeners.forEach((l) => l({ ...this.stats }));
  }

  public static getStats(): FirebaseIntegrationStats {
    this.ensureSocketBridge();
    return { ...this.stats, firestoreAvailable: isFirestoreAvailable() };
  }

  /**
   * Helper: Safe Firestore write that only runs when Cloud Firestore is provisioned on biliing-app.
   */
  private static async writeFirestoreOptional(
    pathSegments: [string, string, ...string[]],
    payload: any
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isFirestoreAvailable()) {
      return { ok: false, error: 'Cloud Firestore not enabled (Realtime DB is primary)' };
    }
    try {
      const targetDoc = doc(db, ...pathSegments);
      await setDoc(targetDoc, payload, { merge: true });
      markFirestoreAvailable();
      return { ok: true };
    } catch (err: any) {
      markFirestoreUnavailableIfMissing(err);
      return { ok: false, error: err?.code || err?.message || 'Firestore write blocked' };
    }
  }

  /**
   * Helper: Write to Firebase Realtime Database via SDK with authenticated REST fallback + detailed error reporting
   */
  private static async writeRealtimeDbDetailed(
    path: string,
    payload: any
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanData = sanitizeForFirestore(payload);
    let sdkError = '';
    try {
      await set(ref(rtdb, path), cleanData);
      return { ok: true };
    } catch (err: any) {
      sdkError = err?.code || err?.message || 'RTDB SDK write failed';
      // Fallback to authenticated HTTPS REST call to biliing-app Realtime Database URL
      try {
        const cleanPath = path.replace(/^\/+/, '');
        let authQuery = '';
        if (auth.currentUser) {
          try {
            const idToken = await auth.currentUser.getIdToken();
            if (idToken) authQuery = `?auth=${encodeURIComponent(idToken)}`;
          } catch {}
        }
        const url = `${firebaseConfig.databaseURL.replace(/\/+$/, '')}/${cleanPath}.json${authQuery}`;
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanData),
        });
        if (res.ok) return { ok: true };
        const bodyText = await res.text().catch(() => '');
        return {
          ok: false,
          error:
            res.status === 401
              ? auth.currentUser
                ? '401 Permission denied by biliing-app RTDB rules for this signed-in user. Publish database.rules.json in Firebase Console.'
                : '401 Permission denied — sign in to Firebase Auth (biliing-app) and publish RTDB rules.'
              : `HTTP ${res.status}: ${bodyText.slice(0, 120) || sdkError}`,
        };
      } catch (fetchErr: any) {
        return { ok: false, error: fetchErr?.message || sdkError };
      }
    }
  }

  private static async writeRealtimeDb(path: string, payload: any): Promise<boolean> {
    const res = await this.writeRealtimeDbDetailed(path, payload);
    return res.ok;
  }

  /**
   * Subscribe to real-time cloud updates for a business on biliing-app Realtime Database.
   * Allows multi-tab and multi-device real-time sync whenever authenticated & permitted by RTDB rules.
   */
  public static subscribeFullStoreSnapshot(
    businessId: string,
    onRemoteSnapshot: (snapshot: FullStoreCloudSnapshot) => void
  ): () => void {
    if (!businessId || typeof window === 'undefined') return () => {};
    const snapshotRef = ref(rtdb, `merchants/${businessId}/fullStoreSnapshot`);
    const unsubscribe = onValue(
      snapshotRef,
      (snap) => {
        if (!snap.exists()) return;
        const val = snap.val() as FullStoreCloudSnapshot;
        if (val && val.business && Array.isArray(val.products)) {
          this.updateStats({
            connected: true,
            realtimeDbSynced: true,
            lastError: null,
          });
          onRemoteSnapshot(val);
        }
      },
      () => {
        // Permission denied until user signs in or RTDB rules are published — silent offline-first fallback
      }
    );
    return () => unsubscribe();
  }

  /**
   * Upload an invoice to cloud (Realtime Database primary + optional Firestore)
   * under /merchants/{businessId}/invoices/{invoiceId}
   */
  public static async syncInvoice(
    businessId: string,
    invoice: Invoice
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/invoices/${invoice.id}`;
    const dataToSave = sanitizeForFirestore({
      ...invoice,
      syncedAt: new Date().toISOString(),
      cloudSyncStatus: 'synced',
    });

    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'invoices', invoice.id],
      dataToSave
    );

    const ok = rtdbRes.ok || fsRes.ok;
    const now = new Date().toISOString();

    this.updateStats({
      connected: ok,
      realtimeDbSynced: rtdbRes.ok,
      firestoreSynced: fsRes.ok,
      lastSyncedAt: ok ? now : this.stats.lastSyncedAt,
      lastError: ok ? null : rtdbRes.error || fsRes.error || 'Invoice cloud sync failed',
    });

    return {
      success: ok,
      error: ok ? undefined : rtdbRes.error || fsRes.error,
    };
  }

  /**
   * Sync product inventory and barcode updates to cloud
   */
  public static async syncProduct(
    businessId: string,
    product: Product
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/products/${product.id}`;
    const dataToSave = sanitizeForFirestore({
      ...product,
      merchantId: businessId,
      price: product.sellingPrice,
      updatedAt: new Date().toISOString(),
    });

    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'products', product.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;

    this.updateStats({
      connected: ok,
      realtimeDbSynced: rtdbRes.ok,
      firestoreSynced: fsRes.ok,
      lastSyncedAt: ok ? new Date().toISOString() : this.stats.lastSyncedAt,
      lastError: ok ? null : rtdbRes.error || fsRes.error || null,
    });

    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync barcode generation/assignment history to cloud
   */
  public static async syncBarcodeHistory(
    businessId: string,
    entry: BarcodeHistoryEntry
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/barcodeHistory/${entry.id}`;
    const dataToSave = sanitizeForFirestore({
      ...entry,
      merchantId: businessId,
      syncedAt: new Date().toISOString(),
    });

    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'barcodeHistory', entry.id],
      dataToSave
    );

    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync customer records to cloud
   */
  public static async syncCustomer(
    businessId: string,
    customer: Customer
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/customers/${customer.id}`;
    const dataToSave = sanitizeForFirestore(customer);
    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'customers', customer.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync supplier records to cloud
   */
  public static async syncSupplier(
    businessId: string,
    supplier: Supplier
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/suppliers/${supplier.id}`;
    const dataToSave = sanitizeForFirestore(supplier);
    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'suppliers', supplier.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync purchase bill to cloud
   */
  public static async syncPurchase(
    businessId: string,
    purchase: Purchase
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/purchases/${purchase.id}`;
    const dataToSave = sanitizeForFirestore(purchase);
    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'purchases', purchase.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync Khata entry to cloud
   */
  public static async syncKhataEntry(
    businessId: string,
    entry: KhataEntry
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/khata/${entry.id}`;
    const dataToSave = sanitizeForFirestore(entry);
    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'khata', entry.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync Expense record to cloud
   */
  public static async syncExpense(
    businessId: string,
    expense: Expense
  ): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/expenses/${expense.id}`;
    const dataToSave = sanitizeForFirestore(expense);
    const rtdbRes = await this.writeRealtimeDbDetailed(path, dataToSave);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'expenses', expense.id],
      dataToSave
    );
    const ok = rtdbRes.ok || fsRes.ok;
    return { success: ok, error: ok ? undefined : rtdbRes.error || fsRes.error };
  }

  /**
   * Sync complete store snapshot ("sab ka sab") to Firebase Realtime Database & optional Firestore.
   */
  public static async syncFullStoreSnapshot(
    businessId: string,
    snapshot: Omit<FullStoreCloudSnapshot, 'updatedAt' | 'projectId'>
  ): Promise<{ success: boolean; syncedRecords: number; timestamp: string; error?: string }> {
    const timestamp = new Date().toISOString();
    const fullPayload: FullStoreCloudSnapshot = sanitizeForFirestore({
      ...snapshot,
      updatedAt: timestamp,
      projectId: firebaseConfig.projectId,
    });

    const totalRecords =
      1 +
      (snapshot.products?.length || 0) +
      (snapshot.customers?.length || 0) +
      (snapshot.suppliers?.length || 0) +
      (snapshot.invoices?.length || 0) +
      (snapshot.quotations?.length || 0) +
      (snapshot.purchases?.length || 0) +
      (snapshot.khata?.length || 0) +
      (snapshot.expenses?.length || 0) +
      (snapshot.staff?.length || 0) +
      (snapshot.salesReturns?.length || 0) +
      (snapshot.purchaseReturns?.length || 0) +
      (snapshot.stockMovements?.length || 0) +
      (snapshot.barcodeHistory?.length || 0) +
      (snapshot.branches?.length || 0) +
      (snapshot.stockTransfers?.length || 0) +
      (snapshot.migrationJobs?.length || 0) +
      (snapshot.openingBalanceEntries?.length || 0);

    // 1. Save complete structured snapshot to Firebase Realtime Database (biliing-app primary)
    const rtdbResult = await this.writeRealtimeDbDetailed(
      `merchants/${businessId}/fullStoreSnapshot`,
      fullPayload
    );
    const rtdbOk = rtdbResult.ok;

    // Also save indexed collections in Realtime Database for clean browsing in Firebase Console
    if (rtdbOk) {
      await Promise.all([
        this.writeRealtimeDb(`merchants/${businessId}/profile`, fullPayload.business),
        this.writeRealtimeDb(`merchants/${businessId}/collections/products`, fullPayload.products || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/invoices`, fullPayload.invoices || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/quotations`, fullPayload.quotations || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/purchases`, fullPayload.purchases || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/customers`, fullPayload.customers || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/suppliers`, fullPayload.suppliers || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/khata`, fullPayload.khata || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/expenses`, fullPayload.expenses || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/staff`, fullPayload.staff || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/salesReturns`, fullPayload.salesReturns || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/purchaseReturns`, fullPayload.purchaseReturns || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/stockMovements`, fullPayload.stockMovements || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/barcodeHistory`, fullPayload.barcodeHistory || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/branches`, fullPayload.branches || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/stockTransfers`, fullPayload.stockTransfers || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/notifications`, fullPayload.notifications || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/migrationJobs`, fullPayload.migrationJobs || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/openingBalances`, fullPayload.openingBalanceEntries || []),
        this.writeRealtimeDb(`merchants/${businessId}/collections/activityLogs`, fullPayload.activityLogs || []),
      ]).catch(() => {});
    }

    // 2. Mirror to Cloud Firestore ONLY if Firestore (default) database is provisioned on biliing-app
    let firestoreOk = false;
    let firestoreError = '';
    if (isFirestoreAvailable()) {
      try {
        const bizDocRef = doc(db, 'merchants', businessId);
        await setDoc(
          bizDocRef,
          sanitizeForFirestore({
            business: fullPayload.business,
            updatedAt: timestamp,
            projectId: firebaseConfig.projectId,
            counts: {
              products: snapshot.products?.length || 0,
              invoices: snapshot.invoices?.length || 0,
              quotations: snapshot.quotations?.length || 0,
              customers: snapshot.customers?.length || 0,
              suppliers: snapshot.suppliers?.length || 0,
              purchases: snapshot.purchases?.length || 0,
              khata: snapshot.khata?.length || 0,
              expenses: snapshot.expenses?.length || 0,
              staff: snapshot.staff?.length || 0,
              salesReturns: snapshot.salesReturns?.length || 0,
              purchaseReturns: snapshot.purchaseReturns?.length || 0,
              stockMovements: snapshot.stockMovements?.length || 0,
              barcodeHistory: snapshot.barcodeHistory?.length || 0,
              branches: snapshot.branches?.length || 0,
              stockTransfers: snapshot.stockTransfers?.length || 0,
              migrationJobs: snapshot.migrationJobs?.length || 0,
              openingBalances: snapshot.openingBalanceEntries?.length || 0,
            },
          }),
          { merge: true }
        );

        const snapDocRef = doc(db, 'merchants', businessId, 'snapshots', 'latest');
        await setDoc(snapDocRef, fullPayload, { merge: true });
        firestoreOk = true;
      } catch (err: any) {
        markFirestoreUnavailableIfMissing(err);
        firestoreError = err?.code || err?.message || 'Firestore write restricted';
      }
    }

    const ok = rtdbOk || firestoreOk;
    const combinedError = ok
      ? null
      : rtdbResult.error || firestoreError || 'Verify Firebase Auth sign-in & RTDB rules on biliing-app';

    this.updateStats({
      connected: ok,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: ok ? timestamp : this.stats.lastSyncedAt,
      totalSyncedRecords: ok ? totalRecords : this.stats.totalSyncedRecords,
      lastError: combinedError,
    });

    if (ok) {
      trackAnalyticsEvent('cloud_sync_completed', {
        rtdb_ok: rtdbOk,
        firestore_ok: firestoreOk,
        record_count: totalRecords,
      });
    }

    return {
      success: ok,
      syncedRecords: totalRecords,
      timestamp,
      error: combinedError || undefined,
    };
  }

  /**
   * Fetch complete store snapshot from Firebase Cloud (Realtime Database primary + optional Firestore)
   */
  public static async fetchFullStoreSnapshot(
    businessId: string
  ): Promise<FullStoreCloudSnapshot | null> {
    // 1. Try Firebase Realtime Database SDK first
    try {
      const snap = await get(ref(rtdb, `merchants/${businessId}/fullStoreSnapshot`));
      if (snap.exists()) {
        return snap.val() as FullStoreCloudSnapshot;
      }
    } catch {}

    // 2. Try authenticated Realtime Database REST endpoint
    try {
      let authQuery = '';
      if (auth.currentUser) {
        try {
          const idToken = await auth.currentUser.getIdToken();
          if (idToken) authQuery = `?auth=${encodeURIComponent(idToken)}`;
        } catch {}
      }
      const url = `${firebaseConfig.databaseURL.replace(
        /\/+$/,
        ''
      )}/merchants/${businessId}/fullStoreSnapshot.json${authQuery}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.business && data.products) {
          return data as FullStoreCloudSnapshot;
        }
      }
    } catch {}

    // 3. Try Cloud Firestore snapshot only if enabled
    if (isFirestoreAvailable()) {
      try {
        const snapDocRef = doc(db, 'merchants', businessId, 'snapshots', 'latest');
        const docSnap = await getDoc(snapDocRef);
        if (docSnap.exists()) {
          return docSnap.data() as FullStoreCloudSnapshot;
        }
      } catch (err) {
        markFirestoreUnavailableIfMissing(err);
      }
    }

    return null;
  }

  /**
   * Comprehensive live connection test to the user's Firebase project (biliing-app).
   * Tests Auth initialization, RTDB socket + authenticated write/read round-trip, Storage bucket, and Firestore status.
   */
  public static async testFirebaseConnection(
    businessId: string
  ): Promise<{
    ok: boolean;
    rtdbOk: boolean;
    rtdbSocketConnected: boolean;
    firestoreOk: boolean;
    firestoreNotCreated: boolean;
    authEnabled: boolean;
    authSignedIn: boolean;
    authEmail: string | null;
    storageReady: boolean;
    rtdbError?: string;
    firestoreError?: string;
    probe: FirebaseServicesProbeResult;
    latencyMs: number;
    message: string;
  }> {
    const start = Date.now();
    const probe = await probeFirebaseProjectServices();

    const pingData = {
      pingAt: new Date().toISOString(),
      projectId: firebaseConfig.projectId,
      businessId,
      uid: auth.currentUser?.uid || null,
      status: 'connected',
    };

    const rtdbResult = await this.writeRealtimeDbDetailed(
      `merchants/${businessId}/connectionStatus`,
      pingData
    );
    const rtdbOk = rtdbResult.ok;

    let firestoreOk = false;
    let firestoreError: string | undefined;
    const firestoreNotCreated = probe.firestoreStatus === 'not_created';

    if (!firestoreNotCreated && isFirestoreAvailable()) {
      const fsRes = await this.writeFirestoreOptional(
        ['merchants', businessId, 'diagnostics', 'ping'],
        pingData
      );
      firestoreOk = fsRes.ok;
      firestoreError = fsRes.error;
    } else if (firestoreNotCreated) {
      firestoreError = 'Not created on biliing-app (Optional — Realtime DB is primary)';
    }

    const latencyMs = Date.now() - start;
    const ok = rtdbOk || firestoreOk;
    const authSignedIn = Boolean(auth.currentUser);
    const authEmail = auth.currentUser?.email || null;
    const authEnabled = probe.authStatus !== 'not_enabled';

    let message: string;
    if (ok) {
      message = `Live read/write verified on "${firebaseConfig.projectId}" Realtime Database (${latencyMs}ms)!`;
    } else if (!authEnabled) {
      message = `Firebase Auth is not enabled yet on "${firebaseConfig.projectId}" (CONFIGURATION_NOT_FOUND). Open Firebase Console → Authentication → click "Get started" and publish RTDB rules below.`;
    } else if (!authSignedIn) {
      message = `Connected to "${firebaseConfig.projectId}" Realtime DB server, but writes returned 401 Permission Denied because you are not signed into Firebase Auth yet. Sign in below (and publish RTDB rules if needed).`;
    } else {
      message = `Signed in as ${authEmail || auth.currentUser?.uid}, but RTDB rules on "${firebaseConfig.projectId}" blocked writes (${rtdbResult.error || 'Permission denied'}). Paste & publish the RTDB rules below in Firebase Console.`;
    }

    const lastError = ok ? null : rtdbResult.error || message;

    this.updateStats({
      connected: ok,
      rtdbSocketConnected: probe.rtdbSocketConnected || isRtdbSocketConnected(),
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: ok ? new Date().toISOString() : this.stats.lastSyncedAt,
      lastError,
    });

    return {
      ok,
      rtdbOk,
      rtdbSocketConnected: probe.rtdbSocketConnected || isRtdbSocketConnected(),
      firestoreOk,
      firestoreNotCreated,
      authEnabled,
      authSignedIn,
      authEmail,
      storageReady: probe.storageStatus === 'ready',
      rtdbError: rtdbResult.error,
      firestoreError,
      probe,
      latencyMs,
      message,
    };
  }

  /**
   * Fetch cloud invoices for tenant (Realtime Database primary, optional Firestore fallback)
   */
  public static async fetchCloudInvoices(businessId: string): Promise<Invoice[]> {
    try {
      const snap = await get(ref(rtdb, `merchants/${businessId}/collections/invoices`));
      if (snap.exists()) {
        const val = snap.val();
        if (Array.isArray(val)) return val.filter(Boolean) as Invoice[];
        if (val && typeof val === 'object') return Object.values(val) as Invoice[];
      }
    } catch {}

    if (isFirestoreAvailable()) {
      try {
        const colRef = collection(db, 'merchants', businessId, 'invoices');
        const snap = await getDocs(colRef);
        return snap.docs.map((d) => d.data() as Invoice);
      } catch (err) {
        markFirestoreUnavailableIfMissing(err);
      }
    }
    return [];
  }

  /**
   * Sync Tenant-Specific RBAC Role Definitions and Staff Role Assignments to Firebase
   */
  public static async syncTenantRbacConfig(
    businessId: string,
    roleTemplates: Record<string, any>,
    staffList: Staff[]
  ): Promise<{ success: boolean }> {
    const now = new Date().toISOString();
    const roleDefinitionsPayload: Record<string, any> = {};
    for (const [roleId, matrix] of Object.entries(roleTemplates)) {
      roleDefinitionsPayload[roleId] = {
        id: `${businessId}_role_${roleId}`,
        businessId,
        roleId,
        isSystemDefault: roleId === 'owner',
        isCustomizable: roleId !== 'owner',
        permissionsMatrix: matrix,
        updatedAt: now,
      };
    }

    const roleAssignmentsPayload: Record<string, any> = {};
    for (const member of staffList) {
      const roles = member.roles && member.roles.length > 0 ? member.roles : [member.role];
      roleAssignmentsPayload[member.id] = {
        id: `${businessId}_assign_${member.id}`,
        businessId,
        staffId: member.id,
        staffName: member.name,
        staffPhone: member.phone,
        roles,
        primaryRole: roles[0],
        branchIds: (member as any).assignedBranchIds || [],
        permissionOverrides: member.permissionOverrides || {},
        active: member.active,
        assignedBy: member.createdByName || 'Owner',
        assignedAt: member.joinedAt || member.createdAt || now,
        updatedAt: now,
      };
    }

    const rtdbRolesOk = await this.writeRealtimeDb(
      `merchants/${businessId}/roleDefinitions`,
      roleDefinitionsPayload
    );
    const rtdbAssignOk = await this.writeRealtimeDb(
      `merchants/${businessId}/roleAssignments`,
      roleAssignmentsPayload
    );

    let firestoreOk = false;
    if (isFirestoreAvailable()) {
      try {
        for (const [roleId, def] of Object.entries(roleDefinitionsPayload)) {
          await setDoc(
            doc(db, 'merchants', businessId, 'roleDefinitions', roleId),
            sanitizeForFirestore(def),
            { merge: true }
          );
        }
        for (const [staffId, assign] of Object.entries(roleAssignmentsPayload)) {
          await setDoc(
            doc(db, 'merchants', businessId, 'roleAssignments', staffId),
            sanitizeForFirestore(assign),
            { merge: true }
          );
        }
        firestoreOk = true;
      } catch (err) {
        markFirestoreUnavailableIfMissing(err);
      }
    }

    return { success: rtdbRolesOk || rtdbAssignOk || firestoreOk };
  }

  /**
   * Sync User-Isolated GOLDNIFI AI Conversation to Firebase
   */
  public static async syncGoldnifiConversation(
    businessId: string,
    userId: string,
    conversation: any
  ): Promise<{ success: boolean }> {
    if (!businessId || !userId || !conversation?.id) return { success: false };
    const safeUserId = String(userId).replace(/[.#$/[\]]/g, '_');
    const path = `merchants/${businessId}/goldnifiConversations/${safeUserId}/${conversation.id}`;
    const payload = sanitizeForFirestore({
      ...conversation,
      userId: safeUserId,
      businessId,
      syncedAt: new Date().toISOString(),
    });

    const rtdbOk = await this.writeRealtimeDb(path, payload);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', businessId, 'goldnifiConversations', `${safeUserId}_${conversation.id}`],
      payload
    );

    return { success: rtdbOk || fsRes.ok };
  }

  /**
   * Delete User-Isolated GOLDNIFI AI Conversation from Firebase
   */
  public static async deleteGoldnifiConversation(
    businessId: string,
    userId: string,
    conversationId: string
  ): Promise<{ success: boolean }> {
    if (!businessId || !userId || !conversationId) return { success: false };
    const safeUserId = String(userId).replace(/[.#$/[\]]/g, '_');
    const path = `merchants/${businessId}/goldnifiConversations/${safeUserId}/${conversationId}`;
    const rtdbOk = await this.writeRealtimeDb(path, null);
    return { success: rtdbOk };
  }

  /**
   * Fetch all GOLDNIFI AI Conversations for a specific authenticated User within a Business
   */
  public static async fetchGoldnifiConversations(
    businessId: string,
    userId: string
  ): Promise<any[]> {
    if (!businessId || !userId) return [];
    const safeUserId = String(userId).replace(/[.#$/[\]]/g, '_');
    try {
      const snap = await get(
        ref(rtdb, `merchants/${businessId}/goldnifiConversations/${safeUserId}`)
      );
      if (snap.exists()) {
        const val = snap.val();
        if (val && typeof val === 'object') {
          return Object.values(val).filter(
            (c: any) => c && c.id && c.userId === safeUserId && c.businessId === businessId
          );
        }
      }
    } catch {}
    return [];
  }

  /**
   * Sync Business Data Migration Job & Audit Record to Firebase
   */
  public static async syncMigrationJob(
    businessId: string,
    job: any
  ): Promise<{ success: boolean }> {
    if (!businessId || !job?.jobId) return { success: false };
    const safeBiz = String(businessId).replace(/[.#$/[\]]/g, '_');
    const path = `merchants/${safeBiz}/migrationJobs/${job.jobId}`;
    const payload = sanitizeForFirestore({
      ...job,
      businessId: safeBiz,
      syncedAt: new Date().toISOString(),
    });
    const rtdbOk = await this.writeRealtimeDb(path, payload);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', safeBiz, 'migrationJobs', job.jobId],
      payload
    );
    return { success: rtdbOk || fsRes.ok };
  }

  /**
   * Fetch Migration Jobs for a Business from Firebase
   */
  public static async fetchMigrationJobs(businessId: string): Promise<any[]> {
    if (!businessId) return [];
    const safeBiz = String(businessId).replace(/[.#$/[\]]/g, '_');
    try {
      const snap = await get(ref(rtdb, `merchants/${safeBiz}/migrationJobs`));
      if (snap.exists()) {
        const val = snap.val();
        if (val && typeof val === 'object') {
          return Object.values(val).filter((j: any) => j && j.jobId);
        }
      }
    } catch {}
    return [];
  }

  /**
   * Sync Opening Balance Entry to Firebase
   */
  public static async syncOpeningBalanceEntry(
    businessId: string,
    entry: any
  ): Promise<{ success: boolean }> {
    if (!businessId || !entry?.id) return { success: false };
    const safeBiz = String(businessId).replace(/[.#$/[\]]/g, '_');
    const path = `merchants/${safeBiz}/openingBalances/${entry.id}`;
    const payload = sanitizeForFirestore({
      ...entry,
      businessId: safeBiz,
      syncedAt: new Date().toISOString(),
    });
    const rtdbOk = await this.writeRealtimeDb(path, payload);
    const fsRes = await this.writeFirestoreOptional(
      ['merchants', safeBiz, 'openingBalances', entry.id],
      payload
    );
    return { success: rtdbOk || fsRes.ok };
  }

  /**
   * Fetch Opening Balances for a Business from Firebase
   */
  public static async fetchOpeningBalances(businessId: string): Promise<any[]> {
    if (!businessId) return [];
    const safeBiz = String(businessId).replace(/[.#$/[\]]/g, '_');
    try {
      const snap = await get(ref(rtdb, `merchants/${safeBiz}/openingBalances`));
      if (snap.exists()) {
        const val = snap.val();
        if (val && typeof val === 'object') {
          return Object.values(val).filter((e: any) => e && e.id);
        }
      }
    } catch {}
    return [];
  }
}
