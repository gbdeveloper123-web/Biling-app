/**
 * VYAPARRISE Offline-First Sync, Conflict Resolution, Idempotency & Security Test Suite
 *
 * Run via: npx tsx src/tests/offlineSync.test.ts
 */

import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {
  sortOperationsByDependency,
  hasBlockedDependency,
  type SyncQueueItem,
} from '../shared/businessLogic/syncQueueTypes';
import {
  processSyncBatchOnServer,
  fetchIncrementalDeltaOnServer,
  resolveSyncConflictOnServer,
  getServerSyncAuditTrail,
  resetServerSyncStoresForTests,
  seedServerConfirmedStock,
  getServerConfirmedStock,
  type ServerSyncActor,
} from '../../server/offlineSyncService';

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void) {
  try {
    fn();
    console.log(`  PASS  ${name}`);
    passed += 1;
  } catch (err: any) {
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err?.message || err}`);
    failed += 1;
  }
}

const ownerActorA: ServerSyncActor = {
  userId: 'usr_owner_a',
  companyId: 'biz_alpha',
  role: 'owner',
  roles: ['owner'],
  isOwner: true,
  staffId: 'stf_owner_a',
  name: 'Rajesh Sharma',
};

const cashierActorA: ServerSyncActor = {
  userId: 'usr_cashier_a',
  companyId: 'biz_alpha',
  role: 'cashier',
  roles: ['cashier'],
  isOwner: false,
  staffId: 'stf_cashier_a',
  name: 'Amit Cashier',
};

const ownerActorB: ServerSyncActor = {
  userId: 'usr_owner_b',
  companyId: 'biz_beta',
  role: 'owner',
  roles: ['owner'],
  isOwner: true,
  staffId: 'stf_owner_b',
  name: 'Neha Verma',
};

console.log('\n================================================================');
console.log('VYAPARRISE OFFLINE-FIRST & AUTOMATIC SYNC TEST SUITE');
console.log('================================================================\n');

// 1. Dependency-ordered queue sorting & failure blocker
runTest('1. Dependency-ordered sync sorting places Products/Customers before Purchases/Stock/Invoices/Payments/Expenses', () => {
  const now = new Date().toISOString();
  const makeItem = (id: string, type: SyncQueueItem['operationType'], entityId: string, deps?: string[]): SyncQueueItem => ({
    id,
    operationId: `op_${id}`,
    operationType: type,
    entityId,
    businessId: 'biz_alpha',
    deviceId: 'dev_01',
    dependsOnEntityIds: deps,
    createdAt: now,
    updatedAt: now,
    payload: {},
    state: 'pending',
    retryCount: 0,
    maxRetries: 5,
  });

  const unsorted: SyncQueueItem[] = [
    makeItem('7', 'create_expense', 'exp_1'),
    makeItem('6', 'record_khata_payment', 'kht_1', ['cust_1']),
    makeItem('5', 'create_invoice', 'inv_1', ['prod_1', 'cust_1']),
    makeItem('4', 'stock_adjustment', 'sm_1', ['prod_1']),
    makeItem('3', 'create_purchase', 'pur_1', ['prod_1']),
    makeItem('2', 'create_customer', 'cust_1'),
    makeItem('1', 'upsert_product', 'prod_1'),
  ];

  const sorted = sortOperationsByDependency(unsorted);
  const types = sorted.map((s) => s.operationType);
  assert.deepStrictEqual(types, [
    'upsert_product',
    'create_customer',
    'create_purchase',
    'stock_adjustment',
    'create_invoice',
    'record_khata_payment',
    'create_expense',
  ]);

  // Verify failed parent blocks dependent invoice
  const withFailedProduct = sorted.map((item) =>
    item.entityId === 'prod_1' ? { ...item, state: 'failed' as const } : item
  );
  const invoiceOp = withFailedProduct.find((s) => s.operationType === 'create_invoice')!;
  assert.strictEqual(hasBlockedDependency(invoiceOp, withFailedProduct).blocked, true);
  const expenseOp = withFailedProduct.find((s) => s.operationType === 'create_expense')!;
  assert.strictEqual(hasBlockedDependency(expenseOp, withFailedProduct).blocked, false);
});

// 2. Online invoice creation & atomic confirmed stock deduction
runTest('2. Online invoice creation commits atomically and deducts confirmed server stock', () => {
  resetServerSyncStoresForTests();
  seedServerConfirmedStock('biz_alpha', 'br_main', 'prod_laptop', 10);

  const res = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_pos_1',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_inv_001',
        operationType: 'create_invoice',
        entityId: 'inv_001',
        branchId: 'br_main',
        createdAt: new Date().toISOString(),
        payload: {
          id: 'inv_001',
          invoiceNo: 'VY-2026-000101',
          branchId: 'br_main',
          paymentMethod: 'cash',
          paymentStatus: 'paid',
          grandTotal: 45000,
          items: [{ productId: 'prod_laptop', productName: 'ProBook Laptop', quantity: 2 }],
        },
      },
    ],
  });

  assert.strictEqual(res.results.length, 1);
  assert.strictEqual(res.results[0].status, 'applied');
  assert.strictEqual(getServerConfirmedStock('biz_alpha', 'br_main', 'prod_laptop'), 8);
});

// 3. Idempotency / duplicate prevention on interrupted sync & retry
runTest('3. Retrying the same operationId returns already_applied with ZERO duplicate stock deduction', () => {
  const retryRes = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_pos_1',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_inv_001',
        operationType: 'create_invoice',
        entityId: 'inv_001',
        branchId: 'br_main',
        createdAt: new Date().toISOString(),
        payload: {
          id: 'inv_001',
          invoiceNo: 'VY-2026-000101',
          branchId: 'br_main',
          paymentMethod: 'cash',
          paymentStatus: 'paid',
          grandTotal: 45000,
          items: [{ productId: 'prod_laptop', productName: 'ProBook Laptop', quantity: 2 }],
        },
      },
    ],
  });

  assert.strictEqual(retryRes.results[0].status, 'already_applied');
  // Stock must remain 8 (NOT 6!)
  assert.strictEqual(getServerConfirmedStock('biz_alpha', 'br_main', 'prod_laptop'), 8);
});

// 4. Multi-device conflicting stock updates (two cashiers sell last available item offline)
runTest('4. Multi-device offline oversell detects stock_shortage conflict instead of silent negative stock', () => {
  resetServerSyncStoresForTests();
  seedServerConfirmedStock('biz_alpha', 'br_main', 'prod_last_item', 1);

  // Device A syncs first and claims the last item
  const devARes = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_counter_A',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_inv_devA',
        operationType: 'create_invoice',
        entityId: 'inv_devA',
        branchId: 'br_main',
        createdAt: new Date().toISOString(),
        payload: {
          id: 'inv_devA',
          invoiceNo: 'VY-2026-DEVA-0001',
          branchId: 'br_main',
          paymentMethod: 'cash',
          items: [{ productId: 'prod_last_item', productName: 'Limited Edition Watch', quantity: 1 }],
        },
      },
    ],
  });
  assert.strictEqual(devARes.results[0].status, 'applied');
  assert.strictEqual(getServerConfirmedStock('biz_alpha', 'br_main', 'prod_last_item'), 0);

  // Device B was offline and also sold 1 unit of the same last item
  const devBRes = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_counter_B',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_inv_devB',
        operationType: 'create_invoice',
        entityId: 'inv_devB',
        branchId: 'br_main',
        createdAt: new Date().toISOString(),
        payload: {
          id: 'inv_devB',
          invoiceNo: 'VY-2026-DEVB-0001',
          branchId: 'br_main',
          paymentMethod: 'cash',
          items: [{ productId: 'prod_last_item', productName: 'Limited Edition Watch', quantity: 1 }],
        },
      },
    ],
  });

  assert.strictEqual(devBRes.results[0].status, 'conflict');
  assert.strictEqual(devBRes.results[0].conflictDetails?.conflictType, 'stock_shortage');
  assert.strictEqual(devBRes.results[0].conflictDetails?.confirmedServerStock, 0);
  assert.strictEqual(devBRes.results[0].conflictDetails?.requestedQty, 1);
  // Confirmed stock stays safely at 0 (never corrupts to -1)
  assert.strictEqual(getServerConfirmedStock('biz_alpha', 'br_main', 'prod_last_item'), 0);
});

// 5. Concurrent product edit version_mismatch + authorized Owner vs unauthorized Cashier conflict resolution
runTest('5. Concurrent product edit raises version_mismatch; Owner can resolve, Cashier is blocked', () => {
  resetServerSyncStoresForTests();

  // Device A creates product v1
  const createRes = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_A',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_prod_v1',
        operationType: 'upsert_product',
        entityId: 'prod_rice',
        createdAt: new Date().toISOString(),
        payload: { id: 'prod_rice', name: 'Basmati Rice 5kg', sellingPrice: 650 },
      },
    ],
  });
  assert.strictEqual(createRes.results[0].status, 'applied');
  assert.strictEqual(createRes.results[0].serverVersion, 1);

  // Device A updates product to v2
  const v2Res = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_A',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_prod_v2',
        operationType: 'upsert_product',
        entityId: 'prod_rice',
        baseVersion: 1,
        createdAt: new Date().toISOString(),
        payload: { id: 'prod_rice', name: 'Basmati Rice 5kg', sellingPrice: 680 },
      },
    ],
  });
  assert.strictEqual(v2Res.results[0].status, 'applied');
  assert.strictEqual(v2Res.results[0].serverVersion, 2);

  // Device B submits stale offline edit with baseVersion: 1
  const staleRes = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_B',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_prod_stale',
        operationType: 'upsert_product',
        entityId: 'prod_rice',
        baseVersion: 1,
        createdAt: new Date().toISOString(),
        payload: { id: 'prod_rice', name: 'Basmati Rice 5kg', sellingPrice: 660 },
      },
    ],
  });
  assert.strictEqual(staleRes.results[0].status, 'conflict');
  assert.strictEqual(staleRes.results[0].conflictDetails?.conflictType, 'version_mismatch');

  // Cashier attempts to resolve -> MUST be rejected
  const cashierResolve = resolveSyncConflictOnServer(cashierActorA, {
    operationId: 'op_prod_stale',
    resolution: 'keep_local',
    overridePayload: { id: 'prod_rice', name: 'Basmati Rice 5kg', sellingPrice: 660 },
  });
  assert.strictEqual(cashierResolve.ok, false);

  // Owner resolves -> MUST succeed
  const ownerResolve = resolveSyncConflictOnServer(ownerActorA, {
    operationId: 'op_prod_stale',
    resolution: 'keep_local',
    overridePayload: { id: 'prod_rice', name: 'Basmati Rice 5kg', sellingPrice: 660 },
  });
  assert.strictEqual(ownerResolve.ok, true);
});

// 6. Duplicate invoice number across two different devices/IDs is prevented
runTest('6. Duplicate invoice number across distinct invoice IDs is blocked with duplicate_invoice_no conflict', () => {
  resetServerSyncStoresForTests();
  const first = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_1',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_dup_1',
        operationType: 'create_invoice',
        entityId: 'inv_first',
        createdAt: new Date().toISOString(),
        payload: { id: 'inv_first', invoiceNo: 'VY-2026-000500', items: [] },
      },
    ],
  });
  assert.strictEqual(first.results[0].status, 'applied');

  const second = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_2',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_dup_2',
        operationType: 'create_invoice',
        entityId: 'inv_second',
        createdAt: new Date().toISOString(),
        payload: { id: 'inv_second', invoiceNo: 'VY-2026-000500', items: [] },
      },
    ],
  });
  assert.strictEqual(second.results[0].status, 'conflict');
  assert.strictEqual(second.results[0].conflictDetails?.conflictType, 'duplicate_invoice_no');
});

// 7. Offline-claimed online payment gateway verification is strictly rejected
runTest('7. Offline invoice claiming online payment gateway verification is rejected', () => {
  resetServerSyncStoresForTests();
  const res = processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_1',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_gw_offline',
        operationType: 'create_invoice',
        entityId: 'inv_gw_1',
        createdAt: new Date().toISOString(),
        payload: {
          id: 'inv_gw_1',
          invoiceNo: 'VY-2026-D1-0001',
          createdOffline: true,
          paymentMethod: 'online_gateway',
          paymentGatewayVerified: true,
          items: [],
        },
      },
    ],
  });
  assert.strictEqual(res.results[0].status, 'rejected');
  assert.match(String(res.results[0].error || ''), /online connection/i);
});

// 8. Multi-company tenant isolation
runTest('8. Multi-company isolation rejects cross-tenant sync payloads and isolates audit trails', () => {
  resetServerSyncStoresForTests();
  const crossTenantRes = processSyncBatchOnServer(ownerActorB, {
    deviceId: 'dev_beta',
    businessId: 'biz_alpha', // Mismatched companyId!
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_evil_1',
        operationType: 'create_expense',
        entityId: 'exp_evil',
        createdAt: new Date().toISOString(),
        payload: { id: 'exp_evil', title: 'Unauthorized', amount: 100, businessId: 'biz_alpha' },
      },
    ],
  });
  assert.strictEqual(crossTenantRes.results[0].status, 'rejected');
  assert.strictEqual(getServerSyncAuditTrail(ownerActorA).length, 0);
});

// 9. Paginated incremental delta sync
runTest('9. Incremental delta sync returns paginated updates scoped strictly to caller company', () => {
  resetServerSyncStoresForTests();
  processSyncBatchOnServer(ownerActorA, {
    deviceId: 'dev_1',
    businessId: 'biz_alpha',
    clientTimestamp: new Date().toISOString(),
    operations: [
      {
        operationId: 'op_d1',
        operationType: 'create_expense',
        entityId: 'exp_1',
        createdAt: new Date().toISOString(),
        payload: { id: 'exp_1', title: 'Tea', amount: 120 },
      },
      {
        operationId: 'op_d2',
        operationType: 'create_expense',
        entityId: 'exp_2',
        createdAt: new Date().toISOString(),
        payload: { id: 'exp_2', title: 'Packaging', amount: 340 },
      },
      {
        operationId: 'op_d3',
        operationType: 'create_expense',
        entityId: 'exp_3',
        createdAt: new Date().toISOString(),
        payload: { id: 'exp_3', title: 'Transport', amount: 550 },
      },
    ],
  });

  const page1 = fetchIncrementalDeltaOnServer(ownerActorA, undefined, 2, 0);
  assert.strictEqual(page1.records.length, 2);
  assert.strictEqual(page1.hasMore, true);
  assert.strictEqual(page1.total, 3);

  const page2 = fetchIncrementalDeltaOnServer(ownerActorA, undefined, 2, 2);
  assert.strictEqual(page2.records.length, 1);
  assert.strictEqual(page2.hasMore, false);

  // Company B sees 0 records from Company A
  const betaDelta = fetchIncrementalDeltaOnServer(ownerActorB, undefined, 50, 0);
  assert.strictEqual(betaDelta.records.length, 0);
});

// 10. Customer-facing UI branding guard (Zero "Firebase" / "Firestore" / "RTDB" / "biliing-app")
runTest('10. Customer-facing UI components contain ZERO visible Firebase/Firestore/RTDB/biliing-app branding', () => {
  const customerFilesToAudit = [
    'src/components/SyncStatusCenter.tsx',
    'src/components/Header.tsx',
    'src/views/ReportsView.tsx',
    'src/views/SettingsView.tsx',
    'src/views/AdditionalWorkView.tsx',
    'src/views/InvoicesView.tsx',
    'src/views/DashboardView.tsx',
    'src/views/InventoryView.tsx',
    'src/views/SupportView.tsx',
  ];

  // Match visible string literals or JSX text referencing forbidden internal backend brand names
  const forbiddenVisiblePattern = /['"`>][^'"`<]*\b(firebase|firestore|rtdb|biliing-app)\b/i;

  for (const relPath of customerFilesToAudit) {
    const absPath = path.resolve(process.cwd(), relPath);
    if (!fs.existsSync(absPath)) continue;
    const content = fs.readFileSync(absPath, 'utf8');
    // Strip import statements and comments before scanning customer-visible UI strings
    const withoutImportsOrComments = content
      .replace(/^import\s+.*$/gm, '')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    // Ignore internal method name restoreFromFirebaseCloud
    const cleaned = withoutImportsOrComments.replace(/restoreFromFirebaseCloud/g, 'restoreFromCloud');
    const match = cleaned.match(forbiddenVisiblePattern);
    assert.strictEqual(
      match,
      null,
      `Found forbidden internal branding in customer file ${relPath}: ${match?.[0]}`
    );
  }
});

console.log('\n================================================================');
console.log(`RESULTS: ${passed} passed, ${failed} failed`);
console.log('================================================================\n');

if (failed > 0) {
  process.exit(1);
}
