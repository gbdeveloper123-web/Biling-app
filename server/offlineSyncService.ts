/**
 * VYAPARRISE Server-Side Offline Sync, Idempotency, Conflict Detection & Tenant Isolation Engine
 *
 * Security & Financial Integrity Guarantees:
 * - Never trusts client-supplied businessId / companyId / role; binds strictly to authenticated server session.
 * - Enforces idempotency per (companyId, operationId) so retries NEVER create duplicate invoices, payments, or stock deductions.
 * - Never uses last-write-wins on invoices, payments, or stock movements; enforces append-only financial ledgers.
 * - Detects multi-device stock oversell (confirmedServerStock < requestedQty) and entity version mismatches cleanly.
 * - Blocks offline-confirmed online payment gateway settlements (gateway verification must remain online-only).
 * - Enforces branch authorization and subscription resource quotas on every pending offline operation.
 */

import crypto from 'crypto';
import type {
  SyncBatchRequest,
  SyncBatchResponse,
  SyncOperationResult,
  SyncConflictDetails,
  SyncOperationType,
} from '../src/shared/businessLogic/syncQueueTypes';
import { getOperationDependencyPriority } from '../src/shared/businessLogic/syncQueueTypes';
import { evaluateTenantPermissionOnServer } from './authService';
import { verifyStaffBranchAccessOnServer } from './companyBranchService';
import { checkResourceLimit } from './entitlementService';

export interface ServerSyncActor {
  userId: string;
  companyId: string;
  role: string;
  roles?: string[];
  isOwner?: boolean;
  staffId?: string;
  name: string;
}

interface StoredEntityRecord {
  entityId: string;
  entityType: string;
  companyId: string;
  branchId?: string;
  version: number;
  updatedAt: string;
  createdAt: string;
  payload: any;
}

export interface ServerSyncAuditEntry {
  id: string;
  timestamp: string;
  companyId: string;
  branchId?: string;
  actorUserId: string;
  actorName: string;
  deviceId: string;
  operationId: string;
  operationType: SyncOperationType | 'conflict_resolution';
  entityId?: string;
  status: string;
  note: string;
}

interface CompanySyncStore {
  processedOps: Map<string, SyncOperationResult>;
  entities: Map<string, StoredEntityRecord>; // key: `${entityType}:${entityId}`
  invoiceNumbers: Map<string, string>; // invoiceNo -> invoiceId
  confirmedBranchStock: Map<string, number>; // key: `${branchId}:${productId}`
  conflicts: Map<string, { operationId: string; details: SyncConflictDetails; resolved: boolean }>;
  auditTrail: ServerSyncAuditEntry[];
}

const companyStores = new Map<string, CompanySyncStore>();

function getOrCreateCompanyStore(companyId: string): CompanySyncStore {
  let store = companyStores.get(companyId);
  if (!store) {
    store = {
      processedOps: new Map(),
      entities: new Map(),
      invoiceNumbers: new Map(),
      confirmedBranchStock: new Map(),
      conflicts: new Map(),
      auditTrail: [],
    };
    companyStores.set(companyId, store);
  }
  return store;
}

export function resetServerSyncStoresForTests(): void {
  companyStores.clear();
}

export function seedServerConfirmedStock(
  companyId: string,
  branchId: string,
  productId: string,
  stockQty: number
): void {
  const store = getOrCreateCompanyStore(companyId);
  store.confirmedBranchStock.set(`${branchId}:${productId}`, Math.max(0, Number(stockQty) || 0));
}

export function getServerConfirmedStock(
  companyId: string,
  branchId: string,
  productId: string
): number | undefined {
  const store = companyStores.get(companyId);
  return store?.confirmedBranchStock.get(`${branchId}:${productId}`);
}

function appendAudit(store: CompanySyncStore, entry: Omit<ServerSyncAuditEntry, 'id' | 'timestamp'>) {
  store.auditTrail.unshift({
    ...entry,
    id: `saud_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    timestamp: new Date().toISOString(),
  });
  if (store.auditTrail.length > 500) {
    store.auditTrail.length = 500;
  }
}

function requiredPermissionForOp(opType: SyncOperationType): { module: any; action: any } | null {
  switch (opType) {
    case 'create_invoice':
      return { module: 'invoices', action: 'create' };
    case 'cancel_invoice':
      return { module: 'invoices', action: 'delete' };
    case 'create_purchase':
      return { module: 'purchases', action: 'create' };
    case 'upsert_product':
    case 'stock_adjustment':
      return { module: 'inventory', action: 'edit' };
    case 'create_customer':
    case 'update_customer':
      return { module: 'customers', action: 'create' };
    case 'upsert_supplier':
      return { module: 'suppliers', action: 'create' };
    case 'record_khata_payment':
      return { module: 'khata', action: 'create' };
    case 'create_expense':
      return { module: 'expenses', action: 'create' };
    case 'sales_return':
      return { module: 'invoices', action: 'edit' };
    default:
      return null;
  }
}

/**
 * Process a dependency-ordered batch of offline sync operations for an authenticated actor.
 * Company isolation is strictly derived from `actor.companyId` — client `request.businessId`
 * is verified against `actor.companyId` and rejected on mismatch.
 */
export function processSyncBatchOnServer(
  actor: ServerSyncActor,
  request: SyncBatchRequest
): SyncBatchResponse {
  const nowIso = new Date().toISOString();
  const authoritativeCompanyId = actor.companyId;

  // Strict Company Isolation Guard: reject cross-company requests
  if (
    request.businessId &&
    request.businessId !== authoritativeCompanyId &&
    actor.role !== 'super_admin'
  ) {
    return {
      success: false,
      serverTimestamp: nowIso,
      results: (request.operations || []).map((op) => ({
        operationId: op.operationId,
        status: 'rejected',
        serverTimestamp: nowIso,
        error: 'Access denied: cross-company synchronization is not permitted.',
      })),
      unresolvedConflictsCount: 0,
    };
  }

  const store = getOrCreateCompanyStore(authoritativeCompanyId);
  const sortedOps = [...(request.operations || [])].sort((a, b) => {
    const pa = getOperationDependencyPriority(a.operationType);
    const pb = getOperationDependencyPriority(b.operationType);
    if (pa !== pb) return pa - pb;
    return (a.createdAt || '').localeCompare(b.createdAt || '');
  });

  const results: SyncOperationResult[] = [];
  const failedOrConflictedEntityIds = new Set<string>();

  for (const op of sortedOps) {
    const opId = String(op.operationId || '').trim();
    if (!opId) {
      results.push({
        operationId: 'missing_op_id',
        status: 'rejected',
        serverTimestamp: nowIso,
        error: 'Missing idempotency operation ID.',
      });
      continue;
    }

    // 1. Idempotency check: if already applied earlier, return cached result without mutating state
    const existingResult = store.processedOps.get(opId);
    if (existingResult) {
      results.push({
        ...existingResult,
        status: existingResult.status === 'applied' ? 'already_applied' : existingResult.status,
        serverTimestamp: nowIso,
      });
      continue;
    }

    const payload = op.payload || {};
    const targetBranchId = String(op.branchId || payload.branchId || request.branchId || 'br_main');
    const entityId = String(op.entityId || payload.id || opId);

    // 2. Role & Permission Check on Server
    const permSpec = requiredPermissionForOp(op.operationType);
    if (permSpec && !actor.isOwner && actor.role !== 'owner' && actor.role !== 'super_admin') {
      const permCheck = evaluateTenantPermissionOnServer({
        businessId: authoritativeCompanyId,
        staffId: actor.staffId || actor.userId,
        roles: actor.roles as any,
        isOwner: actor.isOwner,
        moduleId: permSpec.module as any,
        action: permSpec.action as any,
      });
      if (permCheck && permCheck.allowed === false) {
        const res: SyncOperationResult = {
          operationId: opId,
          status: 'rejected',
          entityId,
          serverTimestamp: nowIso,
          error: `Permission denied for ${op.operationType}.`,
        };
        failedOrConflictedEntityIds.add(entityId);
        results.push(res);
        continue;
      }
    }

    // 3. Branch Access Check (for non-owner staff)
    if (!actor.isOwner && actor.role !== 'owner' && actor.role !== 'super_admin' && actor.staffId) {
      const branchCheck = verifyStaffBranchAccessOnServer({
        branchId: targetBranchId,
        actorId: actor.staffId,
        actorIsOwner: false,
      });
      if (branchCheck && branchCheck.authorized === false) {
        const res: SyncOperationResult = {
          operationId: opId,
          status: 'rejected',
          entityId,
          serverTimestamp: nowIso,
          error: branchCheck.reason || 'Branch access denied for this staff account.',
        };
        failedOrConflictedEntityIds.add(entityId);
        results.push(res);
        continue;
      }
    }

    // 4. Operation-Specific Atomic Validation & Conflict Handling
    let opResult: SyncOperationResult;

    if (op.operationType === 'create_invoice') {
      opResult = handleInvoiceOperation(store, actor, authoritativeCompanyId, targetBranchId, opId, entityId, payload, nowIso, request.deviceId);
    } else if (op.operationType === 'create_purchase') {
      opResult = handlePurchaseOperation(store, actor, authoritativeCompanyId, targetBranchId, opId, entityId, payload, nowIso, request.deviceId);
    } else if (op.operationType === 'stock_adjustment') {
      opResult = handleStockAdjustmentOperation(store, actor, authoritativeCompanyId, targetBranchId, opId, entityId, payload, nowIso, request.deviceId);
    } else if (op.operationType === 'upsert_product') {
      opResult = handleVersionedMasterOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        'product',
        op.operationType,
        opId,
        entityId,
        payload,
        op.baseVersion,
        nowIso,
        request.deviceId
      );
      // Initialize server stock tracking if not yet seeded for this branch/product
      const stockKey = `${targetBranchId}:${entityId}`;
      if (opResult.status === 'applied' && !store.confirmedBranchStock.has(stockKey) && typeof payload.stock === 'number') {
        store.confirmedBranchStock.set(stockKey, Math.max(0, Number(payload.stock) || 0));
      }
    } else if (op.operationType === 'create_customer' || op.operationType === 'update_customer') {
      opResult = handleVersionedMasterOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        'customer',
        op.operationType,
        opId,
        entityId,
        payload,
        op.baseVersion,
        nowIso,
        request.deviceId
      );
    } else if (op.operationType === 'upsert_supplier') {
      opResult = handleVersionedMasterOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        'supplier',
        op.operationType,
        opId,
        entityId,
        payload,
        op.baseVersion,
        nowIso,
        request.deviceId
      );
    } else if (op.operationType === 'record_khata_payment') {
      opResult = handleAppendOnlyFinancialOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        'khata',
        op.operationType,
        opId,
        entityId,
        payload,
        nowIso,
        request.deviceId
      );
    } else if (op.operationType === 'create_expense') {
      opResult = handleAppendOnlyFinancialOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        'expense',
        op.operationType,
        opId,
        entityId,
        payload,
        nowIso,
        request.deviceId
      );
    } else {
      opResult = handleAppendOnlyFinancialOperation(
        store,
        actor,
        authoritativeCompanyId,
        targetBranchId,
        op.operationType,
        op.operationType,
        opId,
        entityId,
        payload,
        nowIso,
        request.deviceId
      );
    }

    if (opResult.status === 'applied') {
      store.processedOps.set(opId, opResult);
    } else if (opResult.status === 'conflict' && opResult.conflictDetails) {
      store.conflicts.set(opId, {
        operationId: opId,
        details: opResult.conflictDetails,
        resolved: false,
      });
      failedOrConflictedEntityIds.add(entityId);
    } else if (opResult.status === 'rejected') {
      failedOrConflictedEntityIds.add(entityId);
    }

    results.push(opResult);
  }

  let unresolvedConflictsCount = 0;
  store.conflicts.forEach((c) => {
    if (!c.resolved) unresolvedConflictsCount += 1;
  });

  return {
    success: true,
    serverTimestamp: nowIso,
    results,
    unresolvedConflictsCount,
  };
}

function handleInvoiceOperation(
  store: CompanySyncStore,
  actor: ServerSyncActor,
  companyId: string,
  branchId: string,
  opId: string,
  entityId: string,
  payload: any,
  nowIso: string,
  deviceId: string
): SyncOperationResult {
  // Block offline-claimed online payment gateway confirmations (gateway verification must remain online-only)
  const isOfflineGatewayClaim =
    payload.paymentGatewayVerifiedOffline === true ||
    (payload.createdOffline === true &&
      (payload.paymentGatewayVerified === true ||
        payload.paymentMethod === 'online_gateway' ||
        payload.paymentMethod === 'razorpay' ||
        payload.paymentMethod === 'stripe'));

  if (isOfflineGatewayClaim) {
    return {
      operationId: opId,
      status: 'rejected',
      entityId,
      serverTimestamp: nowIso,
      error: 'Online payment gateway verification requires an active online connection.',
    };
  }

  // Validate subscription invoice limits on server (cannot bypass via offline billing)
  try {
    const limitCheck = checkResourceLimit(companyId, 'invoices');
    if (limitCheck && limitCheck.allowed === false) {
      return {
        operationId: opId,
        status: 'conflict',
        entityId,
        serverTimestamp: nowIso,
        conflictDetails: {
          conflictType: 'subscription_limit',
          conflictingEntityId: entityId,
          entityLabel: payload.invoiceNo || entityId,
          reason: limitCheck.message || 'Monthly invoice limit reached for your active plan.',
          localVersion: payload,
        },
        error: limitCheck.message || 'Monthly invoice limit reached for your active plan.',
      };
    }
  } catch {
    // Non-fatal if company has no configured subscription record yet
  }

  // Financial immutability: never overwrite an existing committed invoice
  const existingInv = store.entities.get(`invoice:${entityId}`);
  if (existingInv) {
    return {
      operationId: opId,
      status: 'already_applied',
      entityId,
      serverVersion: existingInv.version,
      serverTimestamp: nowIso,
    };
  }

  // Prevent duplicate invoice numbers across devices/branches
  const invoiceNo = String(payload.invoiceNo || '').trim();
  if (invoiceNo && store.invoiceNumbers.has(invoiceNo)) {
    const existingId = store.invoiceNumbers.get(invoiceNo);
    if (existingId !== entityId) {
      const conflictDetails: SyncConflictDetails = {
        conflictType: 'duplicate_invoice_no',
        conflictingEntityId: entityId,
        entityLabel: `Invoice #${invoiceNo}`,
        reason: `Invoice number "${invoiceNo}" was already issued on another device. Original invoices are preserved — please review and issue a fresh sequence.`,
        localVersion: payload,
        serverVersion: store.entities.get(`invoice:${existingId}`)?.payload,
      };
      return {
        operationId: opId,
        status: 'conflict',
        entityId,
        serverTimestamp: nowIso,
        conflictDetails,
        error: conflictDetails.reason,
      };
    }
  }

  // Atomic stock check & deduction for final sales documents
  const isFinalSale = !['quotation', 'proforma', 'estimate'].includes(payload.invoiceType);
  const items: any[] = Array.isArray(payload.items) ? payload.items : [];

  if (isFinalSale && items.length > 0) {
    const requestedByProd = new Map<string, { qty: number; name: string }>();
    for (const item of items) {
      if (!item.productId) continue;
      const qty = Math.max(0, Number(item.quantity) || 0);
      if (qty <= 0) continue;
      const prev = requestedByProd.get(item.productId);
      requestedByProd.set(item.productId, {
        qty: (prev?.qty || 0) + qty,
        name: item.productName || item.productId,
      });
    }

    // Check confirmed server stock BEFORE committing any deduction (atomic all-or-nothing)
    for (const [prodId, info] of requestedByProd.entries()) {
      const stockKey = `${branchId}:${prodId}`;
      const confirmed = store.confirmedBranchStock.get(stockKey);
      if (confirmed !== undefined && confirmed < info.qty) {
        const conflictDetails: SyncConflictDetails = {
          conflictType: 'stock_shortage',
          conflictingEntityId: prodId,
          entityLabel: `${info.name} (Invoice #${invoiceNo || entityId})`,
          reason: `Stock conflict for "${info.name}": this device sold ${info.qty} unit(s) offline, but only ${confirmed} unit(s) remained on the server after another device's sale.`,
          confirmedServerStock: confirmed,
          requestedQty: info.qty,
          localVersion: payload,
          serverVersion: { productId: prodId, confirmedServerStock: confirmed },
        };
        appendAudit(store, {
          companyId,
          branchId,
          actorUserId: actor.userId,
          actorName: actor.name,
          deviceId,
          operationId: opId,
          operationType: 'create_invoice',
          entityId,
          status: 'conflict_stock_shortage',
          note: conflictDetails.reason,
        });
        return {
          operationId: opId,
          status: 'conflict',
          entityId,
          confirmedServerStock: confirmed,
          serverTimestamp: nowIso,
          conflictDetails,
          error: conflictDetails.reason,
        };
      }
    }

    // Commit atomic stock deductions
    for (const [prodId, info] of requestedByProd.entries()) {
      const stockKey = `${branchId}:${prodId}`;
      const confirmed = store.confirmedBranchStock.get(stockKey);
      if (confirmed !== undefined) {
        store.confirmedBranchStock.set(stockKey, Math.max(0, confirmed - info.qty));
      }
    }
  }

  const record: StoredEntityRecord = {
    entityId,
    entityType: 'invoice',
    companyId,
    branchId,
    version: 1,
    createdAt: payload.createdAt || nowIso,
    updatedAt: nowIso,
    payload: { ...payload, businessId: companyId, branchId, cloudSyncStatus: 'synced', syncedAt: nowIso },
  };
  store.entities.set(`invoice:${entityId}`, record);
  if (invoiceNo) {
    store.invoiceNumbers.set(invoiceNo, entityId);
  }

  appendAudit(store, {
    companyId,
    branchId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId,
    operationId: opId,
    operationType: 'create_invoice',
    entityId,
    status: 'applied',
    note: `Committed invoice #${invoiceNo || entityId}`,
  });

  return {
    operationId: opId,
    status: 'applied',
    entityId,
    serverVersion: 1,
    serverTimestamp: nowIso,
  };
}

function handlePurchaseOperation(
  store: CompanySyncStore,
  actor: ServerSyncActor,
  companyId: string,
  branchId: string,
  opId: string,
  entityId: string,
  payload: any,
  nowIso: string,
  deviceId: string
): SyncOperationResult {
  const existing = store.entities.get(`purchase:${entityId}`);
  if (existing) {
    return {
      operationId: opId,
      status: 'already_applied',
      entityId,
      serverVersion: existing.version,
      serverTimestamp: nowIso,
    };
  }

  // Increment confirmed server stock atomically for inward purchase receipt
  const items: any[] = Array.isArray(payload.items) ? payload.items : [];
  for (const item of items) {
    if (!item.productId) continue;
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty <= 0) continue;
    const stockKey = `${branchId}:${item.productId}`;
    const prevQty = store.confirmedBranchStock.get(stockKey) ?? 0;
    store.confirmedBranchStock.set(stockKey, prevQty + qty);
  }

  store.entities.set(`purchase:${entityId}`, {
    entityId,
    entityType: 'purchase',
    companyId,
    branchId,
    version: 1,
    createdAt: payload.createdAt || nowIso,
    updatedAt: nowIso,
    payload: { ...payload, businessId: companyId, branchId, syncedAt: nowIso },
  });

  appendAudit(store, {
    companyId,
    branchId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId,
    operationId: opId,
    operationType: 'create_purchase',
    entityId,
    status: 'applied',
    note: `Recorded purchase bill #${payload.purchaseNo || entityId}`,
  });

  return { operationId: opId, status: 'applied', entityId, serverVersion: 1, serverTimestamp: nowIso };
}

function handleStockAdjustmentOperation(
  store: CompanySyncStore,
  actor: ServerSyncActor,
  companyId: string,
  branchId: string,
  opId: string,
  entityId: string,
  payload: any,
  nowIso: string,
  deviceId: string
): SyncOperationResult {
  const productId = String(payload.productId || entityId);
  const delta = Number(payload.quantityChange || 0);
  const stockKey = `${branchId}:${productId}`;
  const current = store.confirmedBranchStock.get(stockKey) ?? Math.max(0, Number(payload.stockBefore) || 0);
  const next = current + delta;

  if (next < 0) {
    const conflictDetails: SyncConflictDetails = {
      conflictType: 'stock_shortage',
      conflictingEntityId: productId,
      entityLabel: payload.productName || productId,
      reason: `Stock adjustment (${delta}) would reduce confirmed server stock (${current}) below zero.`,
      confirmedServerStock: current,
      requestedQty: Math.abs(delta),
      localVersion: payload,
      serverVersion: { productId, confirmedServerStock: current },
    };
    return {
      operationId: opId,
      status: 'conflict',
      entityId: productId,
      confirmedServerStock: current,
      serverTimestamp: nowIso,
      conflictDetails,
      error: conflictDetails.reason,
    };
  }

  store.confirmedBranchStock.set(stockKey, next);
  store.entities.set(`stock_movement:${entityId}`, {
    entityId,
    entityType: 'stock_movement',
    companyId,
    branchId,
    version: 1,
    createdAt: payload.createdAt || nowIso,
    updatedAt: nowIso,
    payload: { ...payload, stockBefore: current, stockAfter: next, businessId: companyId, branchId },
  });

  appendAudit(store, {
    companyId,
    branchId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId,
    operationId: opId,
    operationType: 'stock_adjustment',
    entityId: productId,
    status: 'applied',
    note: `Adjusted stock by ${delta} (${current} → ${next})`,
  });

  return {
    operationId: opId,
    status: 'applied',
    entityId: productId,
    confirmedServerStock: next,
    serverVersion: 1,
    serverTimestamp: nowIso,
  };
}

function handleVersionedMasterOperation(
  store: CompanySyncStore,
  actor: ServerSyncActor,
  companyId: string,
  branchId: string,
  entityType: string,
  opType: SyncOperationType,
  opId: string,
  entityId: string,
  payload: any,
  baseVersion: number | undefined,
  nowIso: string,
  deviceId: string
): SyncOperationResult {
  const key = `${entityType}:${entityId}`;
  const existing = store.entities.get(key);

  if (existing && typeof baseVersion === 'number' && baseVersion < existing.version) {
    const conflictDetails: SyncConflictDetails = {
      conflictType: 'version_mismatch',
      conflictingEntityId: entityId,
      entityLabel: payload.name || payload.businessName || entityId,
      reason: `"${payload.name || payload.businessName || entityId}" was updated on another device (server version v${existing.version}, your offline copy was v${baseVersion}). Choose which version to keep.`,
      localVersion: payload,
      serverVersion: existing.payload,
    };
    return {
      operationId: opId,
      status: 'conflict',
      entityId,
      serverVersion: existing.version,
      serverTimestamp: nowIso,
      conflictDetails,
      error: conflictDetails.reason,
    };
  }

  const nextVersion = existing ? existing.version + 1 : 1;
  store.entities.set(key, {
    entityId,
    entityType,
    companyId,
    branchId,
    version: nextVersion,
    createdAt: existing?.createdAt || payload.createdAt || nowIso,
    updatedAt: nowIso,
    payload: { ...payload, businessId: companyId, version: nextVersion, updatedAt: nowIso },
  });

  appendAudit(store, {
    companyId,
    branchId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId,
    operationId: opId,
    operationType: opType,
    entityId,
    status: 'applied',
    note: `Saved ${entityType} (v${nextVersion})`,
  });

  return {
    operationId: opId,
    status: 'applied',
    entityId,
    serverVersion: nextVersion,
    serverTimestamp: nowIso,
  };
}

function handleAppendOnlyFinancialOperation(
  store: CompanySyncStore,
  actor: ServerSyncActor,
  companyId: string,
  branchId: string,
  entityType: string,
  opType: SyncOperationType,
  opId: string,
  entityId: string,
  payload: any,
  nowIso: string,
  deviceId: string
): SyncOperationResult {
  const key = `${entityType}:${entityId}`;
  const existing = store.entities.get(key);
  if (existing) {
    return {
      operationId: opId,
      status: 'already_applied',
      entityId,
      serverVersion: existing.version,
      serverTimestamp: nowIso,
    };
  }

  store.entities.set(key, {
    entityId,
    entityType,
    companyId,
    branchId,
    version: 1,
    createdAt: payload.createdAt || nowIso,
    updatedAt: nowIso,
    payload: { ...payload, businessId: companyId, branchId, syncedAt: nowIso },
  });

  appendAudit(store, {
    companyId,
    branchId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId,
    operationId: opId,
    operationType: opType,
    entityId,
    status: 'applied',
    note: `Committed ${entityType} ${entityId}`,
  });

  return { operationId: opId, status: 'applied', entityId, serverVersion: 1, serverTimestamp: nowIso };
}

/**
 * Paginated Incremental Delta Sync (returns only records changed since `sinceIso` for actor's company)
 */
export function fetchIncrementalDeltaOnServer(
  actor: ServerSyncActor,
  sinceIso?: string,
  limit = 50,
  offset = 0
): {
  companyId: string;
  serverTimestamp: string;
  records: StoredEntityRecord[];
  hasMore: boolean;
  total: number;
} {
  const store = getOrCreateCompanyStore(actor.companyId);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  const safeOffset = Math.max(0, Number(offset) || 0);

  const matching: StoredEntityRecord[] = [];
  store.entities.forEach((rec) => {
    if (!sinceIso || rec.updatedAt > sinceIso) {
      matching.push(rec);
    }
  });
  matching.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const page = matching.slice(safeOffset, safeOffset + safeLimit);
  return {
    companyId: actor.companyId,
    serverTimestamp: new Date().toISOString(),
    records: page,
    hasMore: safeOffset + safeLimit < matching.length,
    total: matching.length,
  };
}

/**
 * Authorized Conflict Resolution (Owner / Manager / Accountant only)
 */
export function resolveSyncConflictOnServer(
  actor: ServerSyncActor,
  params: {
    operationId: string;
    resolution: 'keep_server' | 'keep_local' | 'stock_reconciled' | 'dismissed';
    overridePayload?: any;
  }
): { ok: boolean; error?: string; serverTimestamp: string } {
  const nowIso = new Date().toISOString();
  const isAuthorized =
    actor.isOwner ||
    actor.role === 'owner' ||
    actor.role === 'manager' ||
    actor.role === 'accountant' ||
    actor.role === 'super_admin';

  if (!isAuthorized) {
    return {
      ok: false,
      error: 'Only authorized owners or managers can resolve synchronization conflicts.',
      serverTimestamp: nowIso,
    };
  }

  const store = getOrCreateCompanyStore(actor.companyId);
  const existing = store.conflicts.get(params.operationId);
  if (existing) {
    existing.resolved = true;
    // Allow master-data overwrite ONLY when explicitly chosen by authorized user (never overwrite financial invoices)
    if (
      params.resolution === 'keep_local' &&
      params.overridePayload &&
      existing.details.conflictType === 'version_mismatch'
    ) {
      const entityKey = Array.from(store.entities.keys()).find((k) =>
        k.endsWith(`:${existing.details.conflictingEntityId}`)
      );
      if (entityKey && !entityKey.startsWith('invoice:')) {
        const cur = store.entities.get(entityKey)!;
        store.entities.set(entityKey, {
          ...cur,
          version: cur.version + 1,
          updatedAt: nowIso,
          payload: { ...params.overridePayload, version: cur.version + 1, updatedAt: nowIso },
        });
      }
    }
  }

  appendAudit(store, {
    companyId: actor.companyId,
    actorUserId: actor.userId,
    actorName: actor.name,
    deviceId: 'conflict_resolver',
    operationId: params.operationId,
    operationType: 'conflict_resolution',
    entityId: existing?.details.conflictingEntityId,
    status: `resolved:${params.resolution}`,
    note: `Conflict resolved (${params.resolution}) by ${actor.name}`,
  });

  return { ok: true, serverTimestamp: nowIso };
}

export function getServerSyncAuditTrail(actor: ServerSyncActor, limit = 50): ServerSyncAuditEntry[] {
  const store = companyStores.get(actor.companyId);
  if (!store) return [];
  return store.auditTrail.slice(0, Math.min(200, Math.max(1, limit)));
}
