/**
 * VYAPRIX Firebase Cloud Synchronization Service
 * Handles multi-tenant cloud sync to Firestore with zero secret leakage and error boundaries.
 */

import { doc, setDoc, getDoc, collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase';
import { Invoice, Product, Customer, BarcodeHistoryEntry } from '../types';
import { handleFirestoreError, OperationType } from '../utils/firestoreErrorHandler';

/**
 * Recursively remove undefined values from an object before saving to Firestore.
 * Firestore rejects any payload containing `undefined`.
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
        cleaned[key] = sanitizeForFirestore(value);
      }
    }
    return cleaned as any;
  }
  return data;
}

export class FirebaseSyncService {
  /**
   * Upload an invoice to cloud Firestore under the tenant path /merchants/{businessId}/invoices/{invoiceId}
   */
  public static async syncInvoice(businessId: string, invoice: Invoice): Promise<{ success: boolean; error?: string }> {
    const path = `merchants/${businessId}/invoices/${invoice.id}`;
    try {
      const invRef = doc(db, 'merchants', businessId, 'invoices', invoice.id);
      const dataToSave = sanitizeForFirestore({
        ...invoice,
        syncedAt: new Date().toISOString(),
        cloudSyncStatus: 'synced',
      });
      await setDoc(invRef, dataToSave, { merge: true });
      return { success: true };
    } catch (err: any) {
      console.warn(`Firestore invoice sync failed for ${invoice.id}:`, err);
      try {
        handleFirestoreError(err, OperationType.WRITE, path);
      } catch (e) {
        // logged via handleFirestoreError
      }
      return { success: false, error: err.message || 'Firestore write error' };
    }
  }

  /**
   * Sync product inventory and barcode updates to cloud
   */
  public static async syncProduct(businessId: string, product: Product): Promise<{ success: boolean; error?: string }> {
    try {
      const prodRef = doc(db, 'merchants', businessId, 'products', product.id);
      const dataToSave = sanitizeForFirestore({
        ...product,
        merchantId: businessId,
        price: product.sellingPrice,
        updatedAt: new Date().toISOString(),
      });
      await setDoc(prodRef, dataToSave, { merge: true });
      return { success: true };
    } catch (err: any) {
      console.warn(`Firestore product sync failed for ${product.id}:`, err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Sync barcode generation/assignment history to cloud under /merchants/{businessId}/barcodeHistory/{entryId}
   */
  public static async syncBarcodeHistory(
    businessId: string,
    entry: BarcodeHistoryEntry
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const histRef = doc(db, 'merchants', businessId, 'barcodeHistory', entry.id);
      const dataToSave = sanitizeForFirestore({
        ...entry,
        merchantId: businessId,
        syncedAt: new Date().toISOString(),
      });
      await setDoc(histRef, dataToSave, { merge: true });
      return { success: true };
    } catch (err: any) {
      console.warn(`Firestore barcode history sync failed for ${entry.id}:`, err);
      return { success: false, error: err.message };
    }
  }

  /**
   * Sync customer records to cloud
   */
  public static async syncCustomer(businessId: string, customer: Customer): Promise<{ success: boolean; error?: string }> {
    try {
      const custRef = doc(db, 'merchants', businessId, 'customers', customer.id);
      const dataToSave = sanitizeForFirestore(customer);
      await setDoc(custRef, dataToSave, { merge: true });
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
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
