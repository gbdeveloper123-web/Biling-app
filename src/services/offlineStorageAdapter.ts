/**
 * VYAPARRISE Multi-Platform Offline Storage Adapter
 * Unified persistent local storage layer across:
 *   - Web: IndexedDB v2 (with StorageManager persistence & quota monitoring)
 *   - Windows Desktop EXE: Electron IPC crash-safe atomic disk store
 *   - Android Capacitor: Native Capacitor SQLite (when available in native build) or persistent IndexedDB
 */

import { Invoice, Product, Customer, Supplier, Purchase, KhataEntry, Expense, StockMovement } from '../types';
import {
  SyncQueueItem,
  SyncConflictRecord,
  SyncHistoryEntry,
  PendingAttachmentRecord,
  LocalDraftRecord,
  StorageHealthInfo,
} from '../shared/businessLogic/syncQueueTypes';
import { detectPlatform } from './platformService';

const DB_NAME = 'vyaprix_offline_db';
const DB_VERSION = 2;

export type LocalCollectionName =
  | 'invoices'
  | 'purchases'
  | 'products'
  | 'customers'
  | 'suppliers'
  | 'khata'
  | 'expenses'
  | 'stockMovements'
  | 'salesReturns'
  | 'drafts'
  | 'syncQueue'
  | 'syncHistory'
  | 'conflicts'
  | 'pendingAttachments'
  | 'meta';

const ALL_STORES: Array<{ name: LocalCollectionName; keyPath: string }> = [
  { name: 'invoices', keyPath: 'id' },
  { name: 'purchases', keyPath: 'id' },
  { name: 'products', keyPath: 'id' },
  { name: 'customers', keyPath: 'id' },
  { name: 'suppliers', keyPath: 'id' },
  { name: 'khata', keyPath: 'id' },
  { name: 'expenses', keyPath: 'id' },
  { name: 'stockMovements', keyPath: 'id' },
  { name: 'salesReturns', keyPath: 'id' },
  { name: 'drafts', keyPath: 'key' },
  { name: 'syncQueue', keyPath: 'id' },
  { name: 'syncHistory', keyPath: 'id' },
  { name: 'conflicts', keyPath: 'id' },
  { name: 'pendingAttachments', keyPath: 'id' },
  { name: 'meta', keyPath: 'key' },
];

class OfflineStorageAdapter {
  private idb: IDBDatabase | null = null;
  private isInitialized = false;
  private initPromise: Promise<void> | null = null;
  private androidSqliteReady = false;
  private storageHealth: StorageHealthInfo = {
    storageEngine: 'indexeddb',
    persisted: false,
    persistenceGuaranteeNote: 'Checking device storage availability...',
    usedBytes: 0,
    quotaBytes: 0,
    usagePercent: 0,
    isLowSpace: false,
    lastError: null,
  };

  public async initialize(): Promise<void> {
    if (this.isInitialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = this.performInitialize();
    return this.initPromise;
  }

  private async performInitialize(): Promise<void> {
    const platform = detectPlatform();

    // 1. Windows Electron Desktop: Atomic local file store via IPC
    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI) {
      this.storageHealth = {
        storageEngine: 'windows_atomic_store',
        persisted: true,
        persistenceGuaranteeNote:
          'Saved directly to Windows application data storage with crash-safe backup recovery.',
        usedBytes: 0,
        quotaBytes: 500 * 1024 * 1024,
        usagePercent: 0,
        isLowSpace: false,
        lastError: null,
      };
      this.isInitialized = true;
      await this.refreshStorageHealth();
      return;
    }

    // 2. Android Capacitor: Check if native SQLite plugin is present; otherwise use persistent WebView IndexedDB
    if (
      platform === 'android' &&
      typeof window !== 'undefined' &&
      window.Capacitor?.Plugins?.CapacitorSQLite?.createConnection
    ) {
      try {
        const sqlite = window.Capacitor.Plugins.CapacitorSQLite;
        await sqlite.createConnection?.({
          database: 'vyaparrise_pos_v2',
          version: 2,
          encrypted: false,
          mode: 'no-encryption',
        });
        await sqlite.open?.({ database: 'vyaparrise_pos_v2' });
        await sqlite.execute?.({
          database: 'vyaparrise_pos_v2',
          statements: `CREATE TABLE IF NOT EXISTS kv_records (
            collection TEXT NOT NULL,
            record_key TEXT NOT NULL,
            payload TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (collection, record_key)
          );`,
        });
        this.androidSqliteReady = true;
        this.storageHealth = {
          storageEngine: 'android_sqlite',
          persisted: true,
          persistenceGuaranteeNote:
            'Stored in native Android SQLite database. Survives app closure and device restarts.',
          usedBytes: 0,
          quotaBytes: 500 * 1024 * 1024,
          usagePercent: 0,
          isLowSpace: false,
          lastError: null,
        };
        this.isInitialized = true;
        return;
      } catch {
        this.androidSqliteReady = false;
      }
    }

    // 3. Web & Android WebView: IndexedDB v2 with transactional stores & persistence request
    if (typeof window !== 'undefined' && 'indexedDB' in window) {
      await new Promise<void>((resolve) => {
        try {
          const req = indexedDB.open(DB_NAME, DB_VERSION);
          req.onupgradeneeded = (e) => {
            const db = (e.target as IDBOpenDBRequest).result;
            for (const storeSpec of ALL_STORES) {
              if (!db.objectStoreNames.contains(storeSpec.name)) {
                db.createObjectStore(storeSpec.name, { keyPath: storeSpec.keyPath });
              }
            }
          };
          req.onsuccess = () => {
            this.idb = req.result;
            this.storageHealth.storageEngine =
              platform === 'android' ? 'android_indexeddb' : 'indexeddb';
            this.isInitialized = true;
            resolve();
          };
          req.onerror = () => {
            this.storageHealth.storageEngine = 'localstorage_fallback';
            this.storageHealth.lastError =
              'Device database could not open; using standard browser storage fallback.';
            this.isInitialized = true;
            resolve();
          };
        } catch {
          this.storageHealth.storageEngine = 'localstorage_fallback';
          this.isInitialized = true;
          resolve();
        }
      });

      await this.refreshStorageHealth();
      return;
    }

    this.storageHealth = {
      storageEngine: 'localstorage_fallback',
      persisted: false,
      persistenceGuaranteeNote:
        'Using standard browser storage. Avoid clearing browser site data until all pending records are synced.',
      usedBytes: 0,
      quotaBytes: 5 * 1024 * 1024,
      usagePercent: 0,
      isLowSpace: false,
      lastError: null,
    };
    this.isInitialized = true;
  }

  public async refreshStorageHealth(): Promise<StorageHealthInfo> {
    const platform = detectPlatform();

    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI?.getStorageStats) {
      try {
        const stats = await window.electronAPI.getStorageStats();
        const usagePercent =
          stats.quotaBytes > 0 ? Math.min(100, Math.round((stats.usedBytes / stats.quotaBytes) * 100)) : 0;
        const freeBytes = Math.max(0, stats.quotaBytes - stats.usedBytes);
        this.storageHealth = {
          storageEngine: 'windows_atomic_store',
          persisted: true,
          persistenceGuaranteeNote:
            'Stored safely on Windows local disk with automatic crash-recovery backup.',
          usedBytes: stats.usedBytes,
          quotaBytes: stats.quotaBytes,
          usagePercent,
          isLowSpace: usagePercent >= 90 || freeBytes < 25 * 1024 * 1024,
          lastError: null,
        };
      } catch {}
      return { ...this.storageHealth };
    }

    if (typeof navigator !== 'undefined' && navigator.storage) {
      try {
        let persisted = false;
        if (typeof navigator.storage.persisted === 'function') {
          persisted = await navigator.storage.persisted();
        }
        if (!persisted && typeof navigator.storage.persist === 'function') {
          persisted = await navigator.storage.persist().catch(() => false);
        }

        let usedBytes = 0;
        let quotaBytes = 0;
        if (typeof navigator.storage.estimate === 'function') {
          const est = await navigator.storage.estimate();
          usedBytes = Number(est.usage || 0);
          quotaBytes = Number(est.quota || 0);
        }

        const usagePercent =
          quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 100)) : 0;
        const freeBytes = quotaBytes > 0 ? Math.max(0, quotaBytes - usedBytes) : Infinity;
        const isLowSpace =
          (quotaBytes > 0 && usagePercent >= 85) ||
          (Number.isFinite(freeBytes) && freeBytes < 15 * 1024 * 1024);

        this.storageHealth = {
          ...this.storageHealth,
          persisted,
          usedBytes,
          quotaBytes,
          usagePercent,
          isLowSpace,
          persistenceGuaranteeNote: persisted
            ? 'Persistent device storage granted. Offline data survives browser restarts.'
            : 'Browser storage is in standard mode (Private/Incognito or browser cleanup may clear unsynced data). Sync regularly when online.',
        };
      } catch {
        // Non-fatal in older browsers or sandboxed environments
      }
    }

    return { ...this.storageHealth };
  }

  public getStorageHealth(): StorageHealthInfo {
    return { ...this.storageHealth };
  }

  // ============================================================================
  // UNIFIED CROSS-PLATFORM COLLECTION PRIMITIVES
  // ============================================================================

  public async putRecord<T extends Record<string, any>>(
    collection: LocalCollectionName,
    record: T
  ): Promise<{ ok: boolean; quotaExceeded?: boolean; error?: string }> {
    await this.initialize();
    const platform = detectPlatform();

    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI) {
      const res = await window.electronAPI.sqliteExecute('put_record', { collection, record });
      if (!res.success) {
        this.storageHealth.lastError = res.error || 'Unable to save to desktop storage.';
        return { ok: false, error: this.storageHealth.lastError };
      }
      return { ok: true };
    }

    if (this.androidSqliteReady && window.Capacitor?.Plugins?.CapacitorSQLite?.run) {
      try {
        const recordKey = String(record.id ?? record.key ?? Date.now());
        await window.Capacitor.Plugins.CapacitorSQLite.run({
          database: 'vyaparrise_pos_v2',
          statement:
            'INSERT OR REPLACE INTO kv_records (collection, record_key, payload, updated_at) VALUES (?, ?, ?, ?)',
          values: [collection, recordKey, JSON.stringify(record), new Date().toISOString()],
        });
        return { ok: true };
      } catch (err: any) {
        this.storageHealth.lastError = err?.message || 'Android SQLite write failed.';
      }
    }

    if (this.idb) {
      return new Promise((resolve) => {
        try {
          const tx = this.idb!.transaction([collection], 'readwrite');
          const store = tx.objectStore(collection);
          store.put(record);
          tx.oncomplete = () => resolve({ ok: true });
          tx.onerror = () => {
            const errName = tx.error?.name || '';
            const quotaExceeded =
              errName === 'QuotaExceededError' || errName === 'NS_ERROR_DOM_QUOTA_REACHED';
            if (quotaExceeded) {
              this.storageHealth.isLowSpace = true;
              this.storageHealth.lastError =
                'Device storage is full. Sync pending records or free browser space.';
            }
            resolve({
              ok: false,
              quotaExceeded,
              error: this.storageHealth.lastError || tx.error?.message || 'Local write failed',
            });
          };
        } catch (err: any) {
          resolve({ ok: false, error: err?.message || 'Local database error' });
        }
      });
    }

    // Fallback: localStorage with quota error handling
    try {
      const lsKey = `vyaprix_offline_${collection}`;
      const existing: any[] = JSON.parse(localStorage.getItem(lsKey) || '[]');
      const keyField = record.id !== undefined ? 'id' : 'key';
      const filtered = existing.filter((item) => item[keyField] !== record[keyField]);
      localStorage.setItem(lsKey, JSON.stringify([record, ...filtered]));
      return { ok: true };
    } catch (err: any) {
      const quotaExceeded = err?.name === 'QuotaExceededError' || err?.code === 22;
      if (quotaExceeded) {
        this.storageHealth.isLowSpace = true;
        this.storageHealth.lastError =
          'Storage Space Low — Free space or sync pending records immediately.';
      }
      return {
        ok: false,
        quotaExceeded,
        error: this.storageHealth.lastError || err?.message || 'Local storage write failed',
      };
    }
  }

  public async getAllRecords<T = any>(collection: LocalCollectionName): Promise<T[]> {
    await this.initialize();
    const platform = detectPlatform();

    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI) {
      return ((await window.electronAPI.sqliteQuery(collection)) || []) as T[];
    }

    if (this.androidSqliteReady && window.Capacitor?.Plugins?.CapacitorSQLite?.query) {
      try {
        const res = await window.Capacitor.Plugins.CapacitorSQLite.query({
          database: 'vyaparrise_pos_v2',
          statement: 'SELECT payload FROM kv_records WHERE collection = ?',
          values: [collection],
        });
        return (res?.values || [])
          .map((row: any) => {
            try {
              return JSON.parse(row.payload);
            } catch {
              return null;
            }
          })
          .filter(Boolean) as T[];
      } catch {
        return [];
      }
    }

    if (this.idb) {
      return new Promise((resolve) => {
        try {
          const tx = this.idb!.transaction([collection], 'readonly');
          const store = tx.objectStore(collection);
          const req = store.getAll();
          req.onsuccess = () => resolve((req.result || []) as T[]);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    }

    try {
      return JSON.parse(localStorage.getItem(`vyaprix_offline_${collection}`) || '[]') as T[];
    } catch {
      return [];
    }
  }

  public async replaceCollection<T extends Record<string, any>>(
    collection: LocalCollectionName,
    records: T[]
  ): Promise<{ ok: boolean; quotaExceeded?: boolean; error?: string }> {
    await this.initialize();
    const platform = detectPlatform();

    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI) {
      const res = await window.electronAPI.sqliteExecute('replace_collection', {
        collection,
        records,
      });
      return { ok: res.success, error: res.error };
    }

    if (this.androidSqliteReady && window.Capacitor?.Plugins?.CapacitorSQLite?.run) {
      try {
        await window.Capacitor.Plugins.CapacitorSQLite.run({
          database: 'vyaparrise_pos_v2',
          statement: 'DELETE FROM kv_records WHERE collection = ?',
          values: [collection],
        });
        for (const rec of records) {
          await this.putRecord(collection, rec);
        }
        return { ok: true };
      } catch (err: any) {
        return { ok: false, error: err?.message || 'Android SQLite replace failed' };
      }
    }

    if (this.idb) {
      return new Promise((resolve) => {
        try {
          const tx = this.idb!.transaction([collection], 'readwrite');
          const store = tx.objectStore(collection);
          store.clear();
          for (const rec of records) {
            store.put(rec);
          }
          tx.oncomplete = () => resolve({ ok: true });
          tx.onerror = () => {
            const errName = tx.error?.name || '';
            const quotaExceeded = errName === 'QuotaExceededError';
            if (quotaExceeded) {
              this.storageHealth.isLowSpace = true;
              this.storageHealth.lastError =
                'Device storage is low. Sync pending data or free storage space.';
            }
            resolve({ ok: false, quotaExceeded, error: tx.error?.message });
          };
        } catch (err: any) {
          resolve({ ok: false, error: err?.message });
        }
      });
    }

    try {
      localStorage.setItem(`vyaprix_offline_${collection}`, JSON.stringify(records));
      return { ok: true };
    } catch (err: any) {
      const quotaExceeded = err?.name === 'QuotaExceededError' || err?.code === 22;
      if (quotaExceeded) {
        this.storageHealth.isLowSpace = true;
        this.storageHealth.lastError = 'Storage Space Low — Action required.';
      }
      return { ok: false, quotaExceeded, error: err?.message };
    }
  }

  public async deleteRecord(collection: LocalCollectionName, id: string): Promise<void> {
    await this.initialize();
    const platform = detectPlatform();

    if (platform === 'windows' && typeof window !== 'undefined' && window.electronAPI) {
      await window.electronAPI.sqliteExecute('delete_record', { collection, id });
      return;
    }

    if (this.androidSqliteReady && window.Capacitor?.Plugins?.CapacitorSQLite?.run) {
      await window.Capacitor.Plugins.CapacitorSQLite.run({
        database: 'vyaparrise_pos_v2',
        statement: 'DELETE FROM kv_records WHERE collection = ? AND record_key = ?',
        values: [collection, id],
      }).catch(() => {});
      return;
    }

    if (this.idb) {
      return new Promise((resolve) => {
        try {
          const tx = this.idb!.transaction([collection], 'readwrite');
          tx.objectStore(collection).delete(id);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    }

    try {
      const lsKey = `vyaprix_offline_${collection}`;
      const existing: any[] = JSON.parse(localStorage.getItem(lsKey) || '[]');
      localStorage.setItem(
        lsKey,
        JSON.stringify(existing.filter((item) => item.id !== id && item.key !== id))
      );
    } catch {}
  }

  // ============================================================================
  // TYPED DOMAIN HELPERS (BACKWARD-COMPATIBLE + ALL OFFLINE ENTITIES)
  // ============================================================================

  public async saveInvoice(invoice: Invoice) {
    return this.putRecord('invoices', invoice);
  }
  public async getInvoices(): Promise<Invoice[]> {
    return this.getAllRecords<Invoice>('invoices');
  }

  public async savePurchase(purchase: Purchase) {
    return this.putRecord('purchases', purchase);
  }
  public async getPurchases(): Promise<Purchase[]> {
    return this.getAllRecords<Purchase>('purchases');
  }

  public async saveProduct(product: Product) {
    return this.putRecord('products', product);
  }
  public async getProducts(): Promise<Product[]> {
    return this.getAllRecords<Product>('products');
  }

  public async saveCustomer(customer: Customer) {
    return this.putRecord('customers', customer);
  }
  public async getCustomers(): Promise<Customer[]> {
    return this.getAllRecords<Customer>('customers');
  }

  public async saveSupplier(supplier: Supplier) {
    return this.putRecord('suppliers', supplier);
  }
  public async getSuppliers(): Promise<Supplier[]> {
    return this.getAllRecords<Supplier>('suppliers');
  }

  public async saveKhataEntry(entry: KhataEntry) {
    return this.putRecord('khata', entry);
  }
  public async getKhataEntries(): Promise<KhataEntry[]> {
    return this.getAllRecords<KhataEntry>('khata');
  }

  public async saveExpense(expense: Expense) {
    return this.putRecord('expenses', expense);
  }
  public async getExpenses(): Promise<Expense[]> {
    return this.getAllRecords<Expense>('expenses');
  }

  public async saveStockMovement(movement: StockMovement) {
    return this.putRecord('stockMovements', movement);
  }
  public async getStockMovements(): Promise<StockMovement[]> {
    return this.getAllRecords<StockMovement>('stockMovements');
  }

  // Persistent Drafts (Survive browser / app restarts)
  public async saveDraft(draft: LocalDraftRecord) {
    return this.putRecord('drafts', draft);
  }
  public async getDraft(key: string): Promise<LocalDraftRecord | null> {
    const all = await this.getAllRecords<LocalDraftRecord>('drafts');
    return all.find((d) => d.key === key) || null;
  }
  public async deleteDraft(key: string): Promise<void> {
    return this.deleteRecord('drafts', key);
  }

  // Sync Queue, Conflicts, History & Pending Offline Attachments
  public async getSyncQueue(): Promise<SyncQueueItem[]> {
    return this.getAllRecords<SyncQueueItem>('syncQueue');
  }
  public async saveSyncQueue(items: SyncQueueItem[]) {
    return this.replaceCollection('syncQueue', items);
  }

  public async getConflicts(): Promise<SyncConflictRecord[]> {
    return this.getAllRecords<SyncConflictRecord>('conflicts');
  }
  public async saveConflicts(items: SyncConflictRecord[]) {
    return this.replaceCollection('conflicts', items);
  }

  public async getSyncHistory(): Promise<SyncHistoryEntry[]> {
    return this.getAllRecords<SyncHistoryEntry>('syncHistory');
  }
  public async saveSyncHistory(items: SyncHistoryEntry[]) {
    return this.replaceCollection('syncHistory', items.slice(0, 60));
  }

  public async getPendingAttachments(): Promise<PendingAttachmentRecord[]> {
    return this.getAllRecords<PendingAttachmentRecord>('pendingAttachments');
  }
  public async savePendingAttachment(att: PendingAttachmentRecord) {
    return this.putRecord('pendingAttachments', att);
  }
  public async savePendingAttachments(items: PendingAttachmentRecord[]) {
    return this.replaceCollection('pendingAttachments', items);
  }
  public async deletePendingAttachment(id: string) {
    return this.deleteRecord('pendingAttachments', id);
  }
}

export const offlineStorageAdapter = new OfflineStorageAdapter();
