/**
 * VYAPARRISE Offline-First Sync Queue, Dependency Ordering, Conflict & Attachment Types
 */

export type SyncOperationType =
  | 'upsert_business'
  | 'upsert_branch'
  | 'upsert_product'
  | 'create_customer'
  | 'update_customer'
  | 'upsert_supplier'
  | 'create_purchase'
  | 'stock_adjustment'
  | 'create_invoice'
  | 'cancel_invoice'
  | 'record_khata_payment'
  | 'create_expense'
  | 'sales_return'
  | 'barcode_history'
  | 'upload_attachment';

export type SyncState = 'pending' | 'syncing' | 'synced' | 'failed' | 'conflict';

export type RecordSyncStatus = 'local_only' | 'pending_sync' | 'synced' | 'conflict' | 'failed';

export type CustomerSyncBannerState =
  | 'online_connected'
  | 'offline_mode'
  | 'saved_waiting_sync'
  | 'syncing'
  | 'all_synced'
  | 'sync_failed'
  | 'storage_low';

/**
 * Dependency-safe synchronization order built from VYAPARRISE business data relationships:
 * 1. Business & Branch references
 * 2. Products / Master catalog
 * 3. Customers & Suppliers
 * 4. Purchase bills (inward stock before outward sales)
 * 5. Stock adjustments
 * 6. Sales invoices & cancellations
 * 7. Khata payments & receipts
 * 8. Expenses, Sales Returns, Barcodes
 * 9. Deferred offline attachments
 */
export const SYNC_DEPENDENCY_PRIORITY: Record<SyncOperationType, number> = {
  upsert_business: 10,
  upsert_branch: 20,
  upsert_product: 30,
  create_customer: 40,
  update_customer: 42,
  upsert_supplier: 45,
  create_purchase: 50,
  stock_adjustment: 60,
  create_invoice: 70,
  cancel_invoice: 72,
  record_khata_payment: 80,
  create_expense: 85,
  sales_return: 90,
  barcode_history: 95,
  upload_attachment: 100,
};

export function getOperationDependencyPriority(opType: SyncOperationType): number {
  return SYNC_DEPENDENCY_PRIORITY[opType] ?? 99;
}

export interface SyncConflictDetails {
  conflictType:
    | 'stock_shortage'
    | 'version_mismatch'
    | 'duplicate_invoice_no'
    | 'permission_denied'
    | 'subscription_limit'
    | 'validation_error';
  conflictingEntityId: string;
  entityLabel?: string;
  reason: string;
  serverVersion?: any;
  localVersion?: any;
  confirmedServerStock?: number;
  requestedQty?: number;
}

export interface SyncQueueItem<T = any> {
  id: string; // Internal queue ID
  operationId: string; // Globally unique idempotency key (e.g. op_create_invoice_...)
  operationType: SyncOperationType;
  entityId?: string;
  businessId: string;
  branchId?: string;
  deviceId: string;
  dependsOnEntityIds?: string[]; // Parent entity IDs that must sync first
  baseVersion?: number; // Version read locally before edit (for optimistic concurrency)
  payloadHash?: string; // Prevents uploading unchanged payloads repeatedly
  createdAt: string; // ISO 8601
  updatedAt: string;
  nextRetryAt?: string; // Controlled exponential backoff schedule
  payload: T;
  state: SyncState;
  retryCount: number;
  maxRetries: number;
  lastError?: string;
  conflictDetails?: SyncConflictDetails;
}

export interface SyncConflictRecord {
  id: string;
  queueItemId: string;
  operationId: string;
  operationType: SyncOperationType;
  businessId: string;
  branchId?: string;
  entityId: string;
  entityLabel: string;
  conflictType: SyncConflictDetails['conflictType'];
  reason: string;
  localVersion?: any;
  serverVersion?: any;
  confirmedServerStock?: number;
  requestedQty?: number;
  detectedAt: string;
  status: 'unresolved' | 'resolved';
  resolution?: 'keep_server' | 'keep_local' | 'stock_reconciled' | 'dismissed';
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface SyncHistoryEntry {
  id: string;
  timestamp: string;
  trigger: 'startup' | 'online_restored' | 'sign_in' | 'manual' | 'background' | 'retry';
  processed: number;
  failed: number;
  conflicts: number;
  attachmentsUploaded: number;
  status: 'success' | 'partial' | 'failed';
  summary: string;
}

export interface PendingAttachmentRecord {
  id: string;
  businessId: string;
  branchId?: string;
  category: string;
  recordId: string;
  fileName: string;
  contentType: string;
  fileSize: number;
  fingerprint: string; // Duplicate-upload guard
  dataBase64: string; // Persisted safely in IndexedDB / Electron disk
  uploadedBy: string;
  createdAt: string;
  status: 'pending' | 'uploading' | 'uploaded' | 'failed';
  retryCount: number;
  lastError?: string;
  remoteUrl?: string;
}

export interface LocalDraftRecord {
  key: string; // e.g., draft_invoice_<businessId>
  businessId: string;
  draftType: 'invoice' | 'purchase' | 'quotation' | 'expense';
  updatedAt: string;
  payload: any;
}

export interface StorageHealthInfo {
  storageEngine: 'indexeddb' | 'windows_atomic_store' | 'android_sqlite' | 'android_indexeddb' | 'localstorage_fallback';
  persisted: boolean;
  persistenceGuaranteeNote: string;
  usedBytes: number;
  quotaBytes: number;
  usagePercent: number;
  isLowSpace: boolean;
  lastError: string | null;
}

export interface SyncBatchRequest {
  deviceId: string;
  businessId: string;
  branchId?: string;
  clientTimestamp: string;
  operations: Array<{
    operationId: string;
    operationType: SyncOperationType;
    entityId?: string;
    branchId?: string;
    baseVersion?: number;
    payload: any;
    createdAt: string;
  }>;
}

export interface SyncOperationResult {
  operationId: string;
  status: 'applied' | 'already_applied' | 'conflict' | 'rejected';
  entityId?: string;
  serverVersion?: number;
  confirmedServerStock?: number;
  serverTimestamp: string;
  conflictDetails?: SyncConflictDetails;
  error?: string;
}

export interface SyncBatchResponse {
  success: boolean;
  serverTimestamp: string;
  results: SyncOperationResult[];
  unresolvedConflictsCount: number;
}

/**
 * Sort queue items strictly by dependency priority, then FIFO createdAt timestamp.
 */
export function sortOperationsByDependency(items: SyncQueueItem[]): SyncQueueItem[] {
  return [...items].sort((a, b) => {
    const pa = getOperationDependencyPriority(a.operationType);
    const pb = getOperationDependencyPriority(b.operationType);
    if (pa !== pb) return pa - pb;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

/**
 * Check if any parent dependency entity referenced by this operation is currently failed or conflicted.
 * Prevents dependent child records (e.g. invoice referencing a failed product) from syncing prematurely.
 */
export function hasBlockedDependency(
  item: SyncQueueItem,
  allItems: SyncQueueItem[]
): { blocked: boolean; blockedById?: string } {
  if (!item.dependsOnEntityIds || item.dependsOnEntityIds.length === 0) {
    return { blocked: false };
  }
  const myPriority = getOperationDependencyPriority(item.operationType);
  for (const depId of item.dependsOnEntityIds) {
    const parentFail = allItems.find(
      (other) =>
        other.id !== item.id &&
        other.entityId === depId &&
        getOperationDependencyPriority(other.operationType) < myPriority &&
        (other.state === 'failed' || other.state === 'conflict' || other.state === 'pending')
    );
    if (parentFail) {
      return { blocked: true, blockedById: parentFail.operationId };
    }
  }
  return { blocked: false };
}
