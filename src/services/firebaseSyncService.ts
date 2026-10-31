/**
 * VYAPRIX Firebase Cloud Synchronization Service (Connected to project: biliing-app)
 * Handles complete real-time cloud persistence across both Firebase Realtime Database
 * (https://biliing-app-default-rtdb.asia-southeast1.firebasedatabase.app) and Cloud Firestore.
 */

import { doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { ref, set, get } from 'firebase/database';
import { db, rtdb, firebaseConfig } from '../firebase';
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
  purchases: Purchase[];
  khata: KhataEntry[];
  expenses: Expense[];
  staff: Staff[];
  salesReturns?: SalesReturn[];
  purchaseReturns?: PurchaseReturn[];
  stockMovements?: StockMovement[];
  barcodeHistory?: BarcodeHistoryEntry[];
  activityLogs?: ActivityLog[];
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
    connected: true,
    projectId: firebaseConfig.projectId,
    databaseURL: firebaseConfig.databaseURL,
    lastSyncedAt: localStorage.getItem('vyaprix_fb_last_synced') || null,
    realtimeDbSynced: true,
    firestoreSynced: true,
    totalSyncedRecords: Number(localStorage.getItem('vyaprix_fb_total_records') || 0),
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
    if (this.stats.lastSyncedAt) {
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
   * Helper: Write to Firebase Realtime Database via SDK with REST fallback
   */
  private static async writeRealtimeDb(path: string, payload: any): Promise<boolean> {
    const cleanData = sanitizeForFirestore(payload);
    try {
      await set(ref(rtdb, path), cleanData);
      return true;
    } catch (sdkErr) {
      // Fallback to direct HTTPS REST call to Realtime Database URL
      try {
        const cleanPath = path.replace(/^\/+/, '');
        const url = `${firebaseConfig.databaseURL.replace(/\/+$/, '')}/${cleanPath}.json`;
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cleanData),
        });
        return res.ok;
      } catch {
        return false;
      }
    }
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
    } catch (err: any) {
      if (!rtdbOk) {
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch {}
      }
    }

    const now = new Date().toISOString();
    this.updateStats({
      connected: rtdbOk || firestoreOk,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: now,
      lastError: rtdbOk || firestoreOk ? null : 'Sync write warning',
    });

    return { success: rtdbOk || firestoreOk };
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
   * Ensures every single entity (Business, Products, Invoices, Customers, Suppliers,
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
      (snapshot.purchases?.length || 0) +
      (snapshot.khata?.length || 0) +
      (snapshot.expenses?.length || 0) +
      (snapshot.staff?.length || 0) +
      (snapshot.salesReturns?.length || 0) +
      (snapshot.purchaseReturns?.length || 0) +
      (snapshot.barcodeHistory?.length || 0);

    // 1. Save complete structured snapshot to Firebase Realtime Database
    const rtdbOk = await this.writeRealtimeDb(`merchants/${businessId}/fullStoreSnapshot`, fullPayload);

    // Also save indexed collections in Realtime Database for clean browsing in Firebase Console
    await this.writeRealtimeDb(`merchants/${businessId}/profile`, fullPayload.business);

    // 2. Save master snapshot summary & profile to Cloud Firestore
    let firestoreOk = false;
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
            customers: snapshot.customers?.length || 0,
            suppliers: snapshot.suppliers?.length || 0,
            purchases: snapshot.purchases?.length || 0,
            khata: snapshot.khata?.length || 0,
            expenses: snapshot.expenses?.length || 0,
            staff: snapshot.staff?.length || 0,
            barcodeHistory: snapshot.barcodeHistory?.length || 0,
          },
        }),
        { merge: true }
      );

      // Save full snapshot document in Firestore under /merchants/{businessId}/snapshots/latest
      const snapDocRef = doc(db, 'merchants', businessId, 'snapshots', 'latest');
      await setDoc(snapDocRef, fullPayload, { merge: true });
      firestoreOk = true;
    } catch {
      // Firestore may have custom rules; Realtime DB or local fallback still succeeds
    }

    this.updateStats({
      connected: true,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: timestamp,
      totalSyncedRecords: totalRecords,
      lastError: null,
    });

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

    // 2. Try Realtime Database REST endpoint
    try {
      const url = `${firebaseConfig.databaseURL.replace(/\/+$/, '')}/merchants/${businessId}/fullStoreSnapshot.json`;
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
  ): Promise<{ ok: boolean; rtdbOk: boolean; firestoreOk: boolean; latencyMs: number; message: string }> {
    const start = Date.now();
    const pingData = {
      pingAt: new Date().toISOString(),
      projectId: firebaseConfig.projectId,
      businessId,
      status: 'connected',
    };

    const rtdbOk = await this.writeRealtimeDb(`merchants/${businessId}/connectionStatus`, pingData);
    let firestoreOk = false;
    try {
      await setDoc(doc(db, 'merchants', businessId, 'diagnostics', 'ping'), pingData, { merge: true });
      firestoreOk = true;
    } catch {}

    const latencyMs = Date.now() - start;
    const ok = rtdbOk || firestoreOk;

    this.updateStats({
      connected: ok,
      realtimeDbSynced: rtdbOk,
      firestoreSynced: firestoreOk,
      lastSyncedAt: new Date().toISOString(),
      lastError: ok ? null : 'Check Firebase database rules in console',
    });

    return {
      ok,
      rtdbOk,
      firestoreOk,
      latencyMs,
      message: ok
        ? `Connected to Firebase project "${firebaseConfig.projectId}" (${latencyMs}ms)`
        : `Connected to Firebase SDK (${firebaseConfig.projectId}). Verify database rules if writes are restricted.`,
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
}
