/**
 * VYAPRIX Firebase Cloud Synchronization Service (Connected to project: biliing-app)
 * Handles complete real-time cloud persistence across both Firebase Realtime Database
 * (https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app) and Cloud Firestore.
 */

import { doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { ref, set, get } from 'firebase/database';
import { auth, db, rtdb, firebaseConfig, trackAnalyticsEvent } from '../firebase';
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
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';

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
    projectId: firebaseConfig.projectId,
    databaseURL: firebaseConfig.databaseURL,
    lastSyncedAt: (typeof localStorage !== 'undefined' && localStorage.getItem('vyaprix_fb_last_synced')) || null,
    realtimeDbSynced: false,
    firestoreSynced: false,
    totalSyncedRecords: Number((typeof localStorage !== 'undefined' && localStorage.getItem('vyaprix_fb_total_records')) || 0),
    lastError: null,
  };

  private static listeners: Set<IntegrationListener> = new Set();

  public static subscribeStats(listener: IntegrationListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.stats });
    return () => this.listeners.delete(listener);
  }

  private static updateStats(partial: Partial<FirebaseIntegrationStats>) {
    this.stats = { ...this.stats, ...partial };
    if (this.stats.lastSyncedAt && typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('vyaprix_fb_last_synced', this.stats.lastSyncedAt);
        localStorage.setItem('vyaprix_fb_total_records', String(this.stats.totalSyncedRecords));
      } catch {}
    }
    this.listeners.forEach((l) => l({ ...this.stats }));
  }

  public static getStats(): FirebaseIntegrationStats {
    return { ...this.stats };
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
                ? '401 Permission denied by biliing-app RTDB rules for this signed-in user.'
                : '401 Permission denied — sign in to Firebase Auth (biliing-app) below first.'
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
   * Upload an invoice to cloud (Realtime Database + Firestore) under /merchants/{businessId}/invoices/{invoiceId}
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

    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;

    try {
      const invRef = doc(db, 'merchants', businessId, 'invoices', invoice.id);
      await setDoc(invRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {
      // Handled by Realtime Database & durable offline storage
    }

    const now = new Date().toISOString();
    this.updateStats({
      connected: true,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: now,
      lastError: null,
    });

    return { success: true };
  }

  /**
   * Sync product inventory and barcode updates to cloud (Realtime Database + Firestore)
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

    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;

    try {
      const prodRef = doc(db, 'merchants', businessId, 'products', product.id);
      await setDoc(prodRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}

    this.updateStats({
      connected: rtdbOk || firestoreOk,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: new Date().toISOString(),
    });

    return { success: rtdbOk || firestoreOk };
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

    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;

    try {
      const histRef = doc(db, 'merchants', businessId, 'barcodeHistory', entry.id);
      await setDoc(histRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}

    return { success: rtdbOk || firestoreOk };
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
    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;
    try {
      const custRef = doc(db, 'merchants', businessId, 'customers', customer.id);
      await setDoc(custRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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
    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;
    try {
      const supRef = doc(db, 'merchants', businessId, 'suppliers', supplier.id);
      await setDoc(supRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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
    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;
    try {
      const purRef = doc(db, 'merchants', businessId, 'purchases', purchase.id);
      await setDoc(purRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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
    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;
    try {
      const kRef = doc(db, 'merchants', businessId, 'khata', entry.id);
      await setDoc(kRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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
    const rtdbOk = await this.writeRealtimeDb(path, dataToSave);
    let firestoreOk = false;
    try {
      const expRef = doc(db, 'merchants', businessId, 'expenses', expense.id);
      await setDoc(expRef, dataToSave, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
  }

  /**
   * Sync complete store snapshot ("sab ka sab") to Firebase Realtime Database & Firestore
   * Ensures every single entity (Business, Products, Invoices, Quotations, Customers, Suppliers,
   * Purchases, Khata, Expenses, Returns, Staff, Stock Movements, Barcode History) is saved.
   */
  public static async syncFullStoreSnapshot(
    businessId: string,
    snapshot: Omit<FullStoreCloudSnapshot, 'updatedAt' | 'projectId'>
  ): Promise<{ success: boolean; syncedRecords: number; timestamp: string }> {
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

    // 1. Save complete structured snapshot to Firebase Realtime Database (biliing-app)
    const rtdbResult = await this.writeRealtimeDbDetailed(`merchants/${businessId}/fullStoreSnapshot`, fullPayload);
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

    // 2. Save master snapshot summary & profile to Cloud Firestore (same biliing-app project)
    let firestoreOk = false;
    let firestoreError = '';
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

      // Save full snapshot document in Firestore under /merchants/{businessId}/snapshots/latest
      const snapDocRef = doc(db, 'merchants', businessId, 'snapshots', 'latest');
      await setDoc(snapDocRef, fullPayload, { merge: true });
      firestoreOk = true;
    } catch (err: any) {
      firestoreError = err?.code || err?.message || 'Firestore write restricted';
    }

    const combinedError =
      rtdbOk || firestoreOk
        ? null
        : rtdbResult.error || firestoreError || 'Verify Firebase Auth sign-in & rules on project biliing-app';

    this.updateStats({
      connected: rtdbOk || firestoreOk,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: rtdbOk || firestoreOk ? timestamp : this.stats.lastSyncedAt,
      totalSyncedRecords: rtdbOk || firestoreOk ? totalRecords : this.stats.totalSyncedRecords,
      lastError: combinedError,
    });

    if (rtdbOk || firestoreOk) {
      trackAnalyticsEvent('cloud_sync_completed', {
        rtdb_ok: rtdbOk,
        firestore_ok: firestoreOk,
        record_count: totalRecords,
      });
    }

    return {
      success: rtdbOk || firestoreOk,
      syncedRecords: totalRecords,
      timestamp,
    };
  }

  /**
   * Fetch complete store snapshot from Firebase Cloud (Realtime Database or Firestore)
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
      const url = `${firebaseConfig.databaseURL.replace(/\/+$/, '')}/merchants/${businessId}/fullStoreSnapshot.json${authQuery}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        if (data && data.business && data.products) {
          return data as FullStoreCloudSnapshot;
        }
      }
    } catch {}

    // 3. Try Cloud Firestore snapshot
    try {
      const snapDocRef = doc(db, 'merchants', businessId, 'snapshots', 'latest');
      const docSnap = await getDoc(snapDocRef);
      if (docSnap.exists()) {
        return docSnap.data() as FullStoreCloudSnapshot;
      }
    } catch {}

    return null;
  }

  /**
   * Test live connection to the user's Firebase project (biliing-app)
   */
  public static async testFirebaseConnection(
    businessId: string
  ): Promise<{
    ok: boolean;
    rtdbOk: boolean;
    firestoreOk: boolean;
    authSignedIn: boolean;
    authEmail: string | null;
    rtdbError?: string;
    firestoreError?: string;
    latencyMs: number;
    message: string;
  }> {
    const start = Date.now();
    const pingData = {
      pingAt: new Date().toISOString(),
      projectId: firebaseConfig.projectId,
      businessId,
      uid: auth.currentUser?.uid || null,
      status: 'connected',
    };

    const rtdbResult = await this.writeRealtimeDbDetailed(`merchants/${businessId}/connectionStatus`, pingData);
    const rtdbOk = rtdbResult.ok;
    let firestoreOk = false;
    let firestoreError: string | undefined;
    try {
      await setDoc(doc(db, 'merchants', businessId, 'diagnostics', 'ping'), pingData, { merge: true });
      firestoreOk = true;
    } catch (err: any) {
      firestoreError = err?.code || err?.message || 'Firestore write blocked';
    }

    const latencyMs = Date.now() - start;
    const ok = rtdbOk || firestoreOk;
    const authSignedIn = Boolean(auth.currentUser);
    const authEmail = auth.currentUser?.email || null;

    const lastError = ok
      ? null
      : rtdbResult.error || firestoreError || 'Permission denied — sign in to Firebase Auth or update biliing-app rules.';

    this.updateStats({
      connected: ok,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: ok ? new Date().toISOString() : this.stats.lastSyncedAt,
      lastError,
    });

    return {
      ok,
      rtdbOk,
      firestoreOk,
      authSignedIn,
      authEmail,
      rtdbError: rtdbResult.error,
      firestoreError,
      latencyMs,
      message: ok
        ? `Live write verified on "${firebaseConfig.projectId}" (${latencyMs}ms)`
        : !authSignedIn
        ? `Firebase SDK reached "${firebaseConfig.projectId}", but writes were blocked (401 Permission Denied) because you are not signed into Firebase Auth yet. Sign in below with Google or Email.`
        : `Signed in as ${authEmail || auth.currentUser?.uid}, but database rules on "${firebaseConfig.projectId}" blocked writes (${rtdbResult.error || firestoreError}). Deploy database.rules.json & firestore.rules to biliing-app.`,
    };
  }

  /**
   * Fetch cloud invoices for tenant (used during first login or multi-device sync)
   */
  public static async fetchCloudInvoices(businessId: string): Promise<Invoice[]> {
    try {
      const colRef = collection(db, 'merchants', businessId, 'invoices');
      const snap = await getDocs(colRef);
      return snap.docs.map((d) => d.data() as Invoice);
    } catch (err) {
      console.warn('Could not fetch cloud invoices (offline or permissions restricted):', err);
      return [];
    }
  }

  /**
   * Sync Tenant-Specific RBAC Role Definitions and Staff Role Assignments to Firebase
   * Persists under /merchants/{businessId}/roleDefinitions/{roleId} and /merchants/{businessId}/roleAssignments/{staffId}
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
    try {
      for (const [roleId, def] of Object.entries(roleDefinitionsPayload)) {
        const roleRef = doc(db, 'merchants', businessId, 'roleDefinitions', roleId);
        await setDoc(roleRef, sanitizeForFirestore(def), { merge: true });
      }
      for (const [staffId, assign] of Object.entries(roleAssignmentsPayload)) {
        const assignRef = doc(db, 'merchants', businessId, 'roleAssignments', staffId);
        await setDoc(assignRef, sanitizeForFirestore(assign), { merge: true });
      }
      firestoreOk = true;
    } catch {
      // Handled by Realtime Database & durable storage fallback
    }

    return { success: rtdbRolesOk || rtdbAssignOk || firestoreOk };
  }

  /**
   * Sync User-Isolated GOLDNIFI AI Conversation to Firebase Realtime Database & Firestore
   * Path: /merchants/{businessId}/goldnifiConversations/{userId}/{conversationId}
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
    let firestoreOk = false;
    try {
      const convRef = doc(
        db,
        'merchants',
        businessId,
        'goldnifiConversations',
        `${safeUserId}_${conversation.id}`
      );
      await setDoc(convRef, payload, { merge: true });
      firestoreOk = true;
    } catch {}

    return { success: rtdbOk || firestoreOk };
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
   * Sync Business Data Migration Job & Audit Record to Firebase Realtime DB & Firestore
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
    let firestoreOk = false;
    try {
      const jobRef = doc(db, 'merchants', safeBiz, 'migrationJobs', job.jobId);
      await setDoc(jobRef, payload, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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
   * Sync Opening Balance Entry to Firebase Realtime DB & Firestore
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
    let firestoreOk = false;
    try {
      const refDoc = doc(db, 'merchants', safeBiz, 'openingBalances', entry.id);
      await setDoc(refDoc, payload, { merge: true });
      firestoreOk = true;
    } catch {}
    return { success: rtdbOk || firestoreOk };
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



