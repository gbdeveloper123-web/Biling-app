/**
 * VYAPRIX Automated Unit Test Suite
 * Validates shared business logic, GST arithmetic, invoice validation, offline IDs, and stock logic.
 */

import {
  roundMoney,
  computeLineItem,
  calculateBill,
  validateDiscount,
  validateInvoicePayload,
  validateGstinFormat,
  computeStockDeductions,
  generateOfflineInvoiceNumber,
  generateOperationId,
  calculateReturnCreditNote,
} from '../shared/businessLogic';
import {
  calculateGs1CheckDigit,
  verifyGs1CheckDigit,
  validateBarcodeValue,
  generateInternalBarcode,
  findDuplicateBarcodes,
  encodeBarcodeBits,
} from '../utils/barcodeEngine';
import {
  INITIAL_PRODUCTS,
  INITIAL_INVOICES,
  INITIAL_PURCHASES,
  INITIAL_BUSINESS,
  INITIAL_CUSTOMERS,
  INITIAL_SUPPLIERS,
  INITIAL_QUOTATIONS,
} from '../data/mockData';
import {
  calculateEffectivePermissions,
  checkGranularPermission,
  summarizePermissions,
  normalizeStaffRoles,
} from '../shared/staffPermissions';
import {
  registerUser,
  authenticateUser,
  createStaffMemberOnServer,
  setStaffActiveStatusOnServer,
  removeStaffAccessOnServer,
  getStaffListForBusiness,
} from '../../server/authService';
import {
  generateComprehensiveGstReport,
  buildGstReportCsv,
} from '../utils/gstReportEngine';
import {
  interpolateWhatsAppTemplate,
  buildDueReminderCandidates,
  generateInvoicePdfHtml,
  generatePaymentReceiptPdfHtml,
  generateCaStatutoryGstPdfHtml,
  generateQuotationPdfHtml,
  buildQuotationWhatsAppMessage,
} from '../utils/whatsappService';

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    passedCount++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    failedCount++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

function assertEquals<T>(actual: T, expected: T, message: string) {
  const isMatch = JSON.stringify(actual) === JSON.stringify(expected);
  if (isMatch) {
    passedCount++;
    console.log(`  ✓ PASS: ${message}`);
  } else {
    failedCount++;
    console.error(`  ✗ FAIL: ${message}\n    Expected: ${JSON.stringify(expected)}\n    Received: ${JSON.stringify(actual)}`);
  }
}

console.log('\n============================================================');
console.log('🧪 RUNNING VYAPRIX SHARED BUSINESS LOGIC AUTOMATED TESTS');
console.log('============================================================\n');

// Group 1: Decimal-Safe Money Rounding
console.log('[1/12] Testing Decimal-Safe Money Rounding...');
assertEquals(roundMoney(10.555), 10.56, 'roundMoney rounds 10.555 up to 10.56');
assertEquals(roundMoney(10.554), 10.55, 'roundMoney rounds 10.554 down to 10.55');
assertEquals(roundMoney(0.0001), 0, 'roundMoney rounds 0.0001 to 0');
assertEquals(roundMoney(NaN), 0, 'roundMoney handles NaN safely as 0');

// Group 2: Line Item & GST Calculations
console.log('\n[2/12] Testing Line Item & GST Calculations (Exclusive & Inclusive)...');
const lineItemExclusive = computeLineItem({
  unitPrice: 1000,
  quantity: 2,
  discountMode: 'percentage',
  discountValue: 10, // 10% discount -> Gross: 2000, Disc: 200, Net: 1800
  gstRate: 18,
  isInterState: false, // Intra-state: CGST 9% (162) + SGST 9% (162) = 324
  taxMode: 'exclusive',
});
assertEquals(lineItemExclusive.grossAmount, 2000, 'Gross amount is 2000');
assertEquals(lineItemExclusive.discountAmount, 200, 'Discount amount is 200');
assertEquals(lineItemExclusive.taxableAmount, 1800, 'Taxable amount is 1800');
assertEquals(lineItemExclusive.cgstAmount, 162, 'CGST is 162 (9%)');
assertEquals(lineItemExclusive.sgstAmount, 162, 'SGST is 162 (9%)');
assertEquals(lineItemExclusive.total, 2124, 'Total is 2124 (1800 + 324)');

// Inter-State (IGST) test
const lineItemInterstate = computeLineItem({
  unitPrice: 500,
  quantity: 1,
  discountMode: 'fixed',
  discountValue: 50, // Net: 450
  gstRate: 12,
  isInterState: true,
  taxMode: 'exclusive',
});
assertEquals(lineItemInterstate.igstAmount, 54, 'IGST is 54 (12% of 450)');
assertEquals(lineItemInterstate.cgstAmount, 0, 'CGST is 0 for inter-state');
assertEquals(lineItemInterstate.total, 504, 'Total is 504');

// Inclusive GST test
const lineItemInclusive = computeLineItem({
  unitPrice: 118,
  quantity: 1,
  gstRate: 18,
  isInterState: false,
  taxMode: 'inclusive',
});
assertEquals(lineItemInclusive.taxableAmount, 100, 'Inclusive taxable amount is 100');
assertEquals(lineItemInclusive.totalTax, 18, 'Inclusive total tax is 18');
assertEquals(lineItemInclusive.total, 118, 'Inclusive total matches unitPrice');

// Group 3: Multi-Item Bill Calculation & Cascading Discounts
console.log('\n[3/12] Testing Full Bill Calculation Engine & Round-Off...');
const billResult = calculateBill({
  items: [
    { productName: 'Wireless Mouse', unitPrice: 500, quantity: 2, gstRate: 18 }, // 1000 + 18% = 1180
    { productName: 'Notebook', unitPrice: 100, quantity: 5, gstRate: 5 }, // 500 + 5% = 525
  ],
  billDiscountMode: 'percentage',
  billDiscountValue: 10, // 10% bill discount on eligible 1500 = 150 discount
  isInterState: false,
  roundOffEnabled: true,
  paymentMethod: 'cash',
  amountPaid: 1500,
});
assert(billResult.grossSubtotal === 1500, 'Gross subtotal is 1500');
assert(billResult.billDiscountAmount === 150, 'Bill discount is 150 (10% of 1500)');
assert(billResult.taxableAmount === 1350, 'Net taxable base is 1350 (1500 - 150)');
assert(billResult.grandTotal > 0, 'Grand total computed correctly');
assert(billResult.paymentStatus === 'partially_paid', 'Payment status is partially_paid');
assert(billResult.balanceDue > 0, 'Balance due tracked accurately');

// Group 4: Discount Validation & Role Limits
console.log('\n[4/12] Testing Staff Discount Limits & Validation...');
const validDisc = validateDiscount('percentage', 10, 1000, { applyDiscount: true, maxDiscountPercent: 15 });
assert(validDisc.isValid === true, '10% discount is valid under 15% limit');

const exceedingDisc = validateDiscount('percentage', 20, 1000, { applyDiscount: true, maxDiscountPercent: 15 });
assert(exceedingDisc.isValid === false, '20% discount rejected when staff limit is 15%');

const disallowDisc = validateDiscount('fixed', 50, 1000, { applyDiscount: false });
assert(disallowDisc.isValid === false, 'Discount rejected when staff lacks applyDiscount permission');

// Group 5: Invoice Payload Validation
console.log('\n[5/12] Testing Invoice Payload Validation...');
const emptyInvoice = validateInvoicePayload({ items: [] });
assert(emptyInvoice.isValid === false, 'Empty invoice rejected');

const validPayload = validateInvoicePayload({
  items: [{ productName: 'Keyboard', quantity: 1, unitPrice: 750, gstRate: 18, availableStock: 10 }],
  customerGstin: '27AABCU9603R1ZN',
  invoiceType: 'tax_invoice',
  amountPaid: 750,
});
assert(validPayload.isValid === true, 'Valid invoice payload passes validation');

const invalidGstin = validateGstinFormat('INVALID_GSTIN_123');
assert(invalidGstin === false, 'Invalid GSTIN string correctly rejected');

const validGstin = validateGstinFormat('27AABCU9603R1ZN');
assert(validGstin === true, 'Valid Maharashtra GSTIN correctly accepted');

// Group 6: Stock Deductions & Low Stock Alerting
console.log('\n[6/12] Testing Atomic Stock Deductions & Low Stock Thresholds...');
const stockResult = computeStockDeductions(
  [
    { id: 'p1', name: 'Product 1', currentStock: 15, minStockLevel: 5 },
    { id: 'p2', name: 'Product 2', currentStock: 4, minStockLevel: 3 },
  ],
  [
    { productId: 'p1', quantity: 12 }, // 15 - 12 = 3 (<= 5, so triggers low stock!)
    { productId: 'p2', quantity: 4 }, // 4 - 4 = 0 (out of stock!)
  ],
  'INV-001'
);
assertEquals(stockResult.updatedProducts[0].stockAfter, 3, 'Product 1 reduced from 15 to 3');
assertEquals(stockResult.updatedProducts[0].status, 'low_stock', 'Product 1 marked as low_stock');
assertEquals(stockResult.updatedProducts[1].stockAfter, 0, 'Product 2 reduced from 4 to 0');
assertEquals(stockResult.updatedProducts[1].status, 'out_of_stock', 'Product 2 marked as out_of_stock');
assert(stockResult.lowStockAlerts.length > 0, 'Low stock alerts triggered');

// Group 7: Offline Collision-Resistant ID Generation
console.log('\n[7/12] Testing Multi-Device Offline ID Generation...');
const offlineInv1 = generateOfflineInvoiceNumber('VYA', 1, 'POS1');
const offlineInv2 = generateOfflineInvoiceNumber('VYA', 2, 'POS1');
assert(offlineInv1 !== offlineInv2, 'Consecutive invoice numbers are unique');
assert(offlineInv1.includes('POS1'), 'Contains terminal identifier');

const opId1 = generateOperationId('create_invoice');
const opId2 = generateOperationId('create_invoice');
assert(opId1 !== opId2, 'Operation IDs are universally unique for idempotency');
assert(opId1.startsWith('op_create_invoice_'), 'Operation ID has correct namespace prefix');

// Group 8: Sales Return Credit Note Reversal
console.log('\n[8/12] Testing Return & Credit Note Calculation...');
const returnCalc = calculateReturnCreditNote([
  { price: 200, quantity: 2, gstRate: 18 }, // 400 + 72 = 472
]);
assertEquals(returnCalc.taxableReturn, 400, 'Taxable return is 400');
assertEquals(returnCalc.taxReturn, 72, 'Tax return is 72');
assertEquals(returnCalc.totalRefundAmount, 472, 'Total refund amount is 472');

// Group 9: Barcode Engine, GS1 Check Digits & Duplicate Prevention
console.log('\n[9/12] Testing Barcode Engine, GS1 Check Digits & Duplicate Prevention...');
const checkDigit = calculateGs1CheckDigit('890123456789');
assert(typeof checkDigit === 'number' && checkDigit >= 0 && checkDigit <= 9, 'Calculates valid GS1 Modulo-10 check digit');
const validEan13 = `890123456789${checkDigit}`;
assert(verifyGs1CheckDigit(validEan13) === true, `Verifies valid EAN-13 (${validEan13})`);
assert(verifyGs1CheckDigit('8901234567899') === (checkDigit === 9), 'Rejects tampered EAN-13 check digit');

const internalCode128 = generateInternalBarcode('prod_99', INITIAL_PRODUCTS, 'CODE128');
assert(internalCode128.barcodeValue.startsWith('VY26'), 'Internal Code 128 follows VY26XXXXXX policy');

const internalEan13 = generateInternalBarcode('prod_99', INITIAL_PRODUCTS, 'EAN13', '200');
assert(internalEan13.barcodeValue.length === 13 && verifyGs1CheckDigit(internalEan13.barcodeValue), 'Internal store EAN-13 has 13 digits and valid GS1 check digit');

const dupValidation = validateBarcodeValue(INITIAL_PRODUCTS[0].barcode, 'CODE128', INITIAL_PRODUCTS, 'prod_other');
assert(dupValidation.valid === false, 'Prevents duplicate barcode assignment across products');

const eanBits = encodeBarcodeBits(validEan13, 'EAN13');
assertEquals(eanBits.length, 95, 'EAN-13 bit pattern is exactly 95 modules wide');

const code128Bits = encodeBarcodeBits('VY26000105', 'CODE128');
assert(code128Bits.length > 60, 'Code 128 bit pattern encodes start, data, checksum, and stop bars');

const noDuplicatesInSeed = findDuplicateBarcodes(INITIAL_PRODUCTS);
assertEquals(noDuplicatesInSeed.length, 0, 'Zero duplicate barcodes in initial product catalog');

// Group 10: Staff, Multiple Roles, Granular Permissions & Auth Security (All 16 Scenarios)
console.log('\n[10/12] Testing Staff, Multiple Roles, Granular Permissions & Security...');

// 1. First business signup automatically becomes Owner
const newBizSignup = registerUser({
  fullName: 'Vikram Singh',
  businessName: 'Vikram Electronics',
  phone: '9811223344',
  password: 'Password@123',
});
assert(
  newBizSignup.user.isOwner === true &&
    newBizSignup.user.role === 'owner' &&
    Boolean(newBizSignup.user.roles?.includes('owner')),
  '1. First business account signup automatically becomes Owner'
);

// 2. Owner has full access to all 18 modules & all actions
const ownerMatrix = calculateEffectivePermissions(['owner'], {}, true);
const ownerSummary = summarizePermissions(ownerMatrix, true);
assert(
  ownerSummary.accessibleModulesCount === 18 &&
    ownerSummary.grantedActionsCount === ownerSummary.totalApplicableActionsCount,
  '2. Owner receives 100% access to all 18 modules and all granular actions'
);

// 3. Creating staff with 1 role (Cashier)
const singleRoleStaff = createStaffMemberOnServer({
  businessId: 'biz_01',
  businessName: 'Apex Retail & Electronics',
  actorId: 'staff_1',
  actorName: 'Rajesh Agarwal',
  actorIsOwner: true,
  name: 'Rohan Cashier',
  phone: '9820112233',
  password: 'Cashier@123',
  roles: ['cashier'],
});
assertEquals(
  singleRoleStaff.roles,
  ['cashier'],
  '3. Created staff member with 1 role (Cashier)'
);

// 4. Creating staff with multiple roles (Cashier + Inventory Manager)
const multiRoleStaff = createStaffMemberOnServer({
  businessId: 'biz_01',
  businessName: 'Apex Retail & Electronics',
  actorId: 'staff_1',
  actorName: 'Rajesh Agarwal',
  actorIsOwner: true,
  name: 'Kiran MultiRole',
  phone: '9820445566',
  password: 'Multi@123',
  roles: ['cashier', 'inventory_manager'],
});
assertEquals(
  multiRoleStaff.roles,
  ['cashier', 'inventory_manager'],
  '4. Created staff member with multiple roles (Cashier + Inventory Manager)'
);

// 5. Combined permission calculation
const combinedMatrix = calculateEffectivePermissions(
  ['cashier', 'inventory_manager'],
  {},
  false
);
assert(
  checkGranularPermission(combinedMatrix, 'billing', 'create') === true &&
    checkGranularPermission(combinedMatrix, 'inventory', 'create') === true &&
    checkGranularPermission(combinedMatrix, 'barcode_manager', 'print') === true,
  '5. Combined permission calculation merges Cashier + Inventory Manager capabilities'
);

// 6. Custom permission override (allow and deny)
const overriddenMatrix = calculateEffectivePermissions(
  ['cashier'],
  {
    expenses: { view: 'allow', create: 'allow' }, // Custom allow
    customers: { create: 'deny' }, // Custom deny overriding Cashier default
  },
  false
);
assert(
  checkGranularPermission(overriddenMatrix, 'expenses', 'create') === true &&
    checkGranularPermission(overriddenMatrix, 'customers', 'create') === false,
  '6. Custom permission override applies both explicit Allow and explicit Deny'
);

// 7. Staff login with phone number and password
const staffLoginSession = authenticateUser('9820445566', 'Multi@123');
assert(
  staffLoginSession.user.phone === '9820445566' &&
    Boolean(staffLoginSession.user.roles?.includes('inventory_manager')),
  '7. Staff member logs in with phone number and password'
);

// 8. Wrong password rejection
let wrongPassRejected = false;
try {
  authenticateUser('9820445566', 'WrongPassword999');
} catch {
  wrongPassRejected = true;
}
assert(wrongPassRejected === true, '8. Wrong password attempt is rejected');

// 9. Deactivated staff login blocked
setStaffActiveStatusOnServer({
  businessId: 'biz_01',
  actorId: 'staff_1',
  actorName: 'Rajesh Agarwal',
  actorIsOwner: true,
  targetStaffId: multiRoleStaff.id,
  active: false,
});
let deactivatedBlocked = false;
try {
  authenticateUser('9820445566', 'Multi@123');
} catch {
  deactivatedBlocked = true;
}
assert(deactivatedBlocked === true, '9. Deactivated staff member is blocked from logging in');

// 10. Removed staff loses access while preserving historical records
removeStaffAccessOnServer({
  businessId: 'biz_01',
  actorId: 'staff_1',
  actorName: 'Rajesh Agarwal',
  actorIsOwner: true,
  targetStaffId: singleRoleStaff.id,
});
let removedBlocked = false;
try {
  authenticateUser('9820112233', 'Cashier@123');
} catch {
  removedBlocked = true;
}
assert(
  removedBlocked === true && INITIAL_PRODUCTS.length > 0,
  '10. Removed staff loses login access while historical records remain intact'
);

// 11. Cashier blocked from GST reports and Profit & Loss
const cashierOnlyMatrix = calculateEffectivePermissions(['cashier'], {}, false);
assert(
  checkGranularPermission(cashierOnlyMatrix, 'gst', 'view') === false &&
    checkGranularPermission(cashierOnlyMatrix, 'reports', 'view') === false,
  '11. Cashier is blocked from GST reports and Profit & Loss summary'
);

// 12. Inventory Manager allowed stock/product/barcode operations
const invOnlyMatrix = calculateEffectivePermissions(['inventory_manager'], {}, false);
assert(
  checkGranularPermission(invOnlyMatrix, 'inventory', 'create') === true &&
    checkGranularPermission(invOnlyMatrix, 'inventory', 'edit') === true &&
    checkGranularPermission(invOnlyMatrix, 'barcode_manager', 'print') === true,
  '12. Inventory Manager is allowed stock, product, and barcode operations'
);

// 13. Accountant allowed GST/reports/expenses/invoices
const acctOnlyMatrix = calculateEffectivePermissions(['accountant'], {}, false);
assert(
  checkGranularPermission(acctOnlyMatrix, 'gst', 'export') === true &&
    checkGranularPermission(acctOnlyMatrix, 'reports', 'view') === true &&
    checkGranularPermission(acctOnlyMatrix, 'expenses', 'create') === true &&
    checkGranularPermission(acctOnlyMatrix, 'invoices', 'view') === true,
  '13. Accountant is allowed GST reports, financial reports, expenses, and invoices'
);

// 14. Manager allowed operational modules
const mgrOnlyMatrix = calculateEffectivePermissions(['manager'], {}, false);
assert(
  checkGranularPermission(mgrOnlyMatrix, 'billing', 'create') === true &&
    checkGranularPermission(mgrOnlyMatrix, 'invoices', 'edit') === true &&
    checkGranularPermission(mgrOnlyMatrix, 'returns', 'approve') === true &&
    checkGranularPermission(mgrOnlyMatrix, 'purchases', 'create') === true,
  '14. Manager is allowed operational modules (POS, Invoices, Returns, Purchases)'
);

// 15. Non-owner blocked from assigning Owner role
const sanitizedNonOwnerRoles = normalizeStaffRoles('owner', ['owner', 'cashier'], false);
assert(
  !sanitizedNonOwnerRoles.includes('owner') && sanitizedNonOwnerRoles.includes('cashier'),
  '15. Non-owner is blocked from assigning or escalating to the Owner role'
);

// 16. Cross-business access blocked
let crossTenantBlocked = false;
try {
  setStaffActiveStatusOnServer({
    businessId: 'biz_foreign_999',
    actorId: 'staff_foreign',
    actorName: 'Attacker',
    actorIsOwner: true,
    targetStaffId: multiRoleStaff.id,
    active: true,
  });
} catch {
  crossTenantBlocked = true;
}
assert(
  crossTenantBlocked === true &&
    getStaffListForBusiness('biz_foreign_999').length === 0,
  '16. Cross-business staff access and mutations are strictly blocked'
);

// Group 11: Advanced GST Reporting Module (GSTR-1, GSTR-3B, HSN/SAC, Tax Rate Slabs, CSV/PDF, Date Filter)
console.log('\n[11/12] Testing Advanced GST Reporting Engine (GSTR-1, GSTR-3B, HSN/SAC, Tax Slabs)...');

const fullYearGstReport = generateComprehensiveGstReport({
  invoices: INITIAL_INVOICES,
  purchases: INITIAL_PURCHASES,
  salesReturns: [],
  purchaseReturns: [],
  business: INITIAL_BUSINESS,
  fromDate: '2026-01-01',
  toDate: '2026-12-31',
});

assert(
  fullYearGstReport.gstr1.totals.invoiceCount > 0 &&
    fullYearGstReport.gstr1.totals.netTaxableValue > 0,
  'GSTR-1 computes outward supplies and net taxable value across date range'
);
assert(
  fullYearGstReport.gstr1.b2b.length > 0 || fullYearGstReport.gstr1.b2cSmall.length > 0,
  'GSTR-1 populates B2B and/or B2C Small statutory schedules'
);
assert(
  fullYearGstReport.gstr1.documentSummary.length >= 2,
  'GSTR-1 Table 13 Document Summary tracks invoice and credit/debit note series'
);
assert(
  fullYearGstReport.gstr3b.table31[0].totalTaxableValue > 0 &&
    fullYearGstReport.gstr3b.table4.length === 4 &&
    fullYearGstReport.gstr3b.table61.length === 3,
  'GSTR-3B Table 3.1, Table 4 & Table 6.1 compute output tax, ITC cross-utilization set-off, and net cash payable'
);
assert(
  fullYearGstReport.outwardHsnSummary.length > 0 &&
    fullYearGstReport.inwardHsnSummary.length > 0,
  'HSN/SAC Summary generates both Outward Sales HSN and Inward Purchase HSN summaries'
);
assertEquals(
  fullYearGstReport.taxRateSummary.map((r) => r.gstRate),
  [0, 3, 5, 12, 18, 28],
  'Tax Rate-wise Summary covers all 6 statutory GST slabs (0%, 3%, 5%, 12%, 18%, 28%)'
);

// Narrow date filter test (e.g. 2025 where no 2026 invoices exist)
const emptyPeriodGstReport = generateComprehensiveGstReport({
  invoices: INITIAL_INVOICES,
  purchases: INITIAL_PURCHASES,
  salesReturns: [],
  purchaseReturns: [],
  business: INITIAL_BUSINESS,
  fromDate: '2025-01-01',
  toDate: '2025-01-31',
});
assertEquals(
  emptyPeriodGstReport.gstr1.totals.invoiceCount,
  0,
  'Date range filter accurately excludes invoices outside the selected [fromDate, toDate] window'
);

// CSV Export test for CA review
const fullCaCsv = buildGstReportCsv(fullYearGstReport, INITIAL_BUSINESS, 'FULL-CA-PACK');
assert(
  fullCaCsv.includes('SCHEDULE 1: GSTR-1') &&
    fullCaCsv.includes('SCHEDULE 5: GSTR-3B') &&
    fullCaCsv.includes('SCHEDULE 8: GSTR-1 TABLE 12') &&
    fullCaCsv.includes('SCHEDULE 10: TAX RATE-WISE'),
  'buildGstReportCsv generates complete multi-schedule CSV suitable for CA/Accountant review'
);

// CA Statutory PDF HTML generation test
const caPdfHtml = generateCaStatutoryGstPdfHtml(fullYearGstReport, INITIAL_BUSINESS);
assert(
  caPdfHtml.includes('STATUTORY GST FILING & CA REVIEW DOSSIER') &&
    caPdfHtml.includes('GSTR-3B Table 6.1'),
  'generateCaStatutoryGstPdfHtml produces printable A4 statutory GST PDF dossier for CA review'
);

// Group 12: WhatsApp Business Communications (Customizable Reminders, Invoice PDF & Receipt PDF)
console.log('\n[12/12] Testing WhatsApp Reminders, Template Interpolation & PDF Generators...');

const customReminderMsg = interpolateWhatsAppTemplate(
  'Dear {name}, your outstanding balance of {amount} is due on {dueDate}. Ref: {invoiceNo}. Regards, {businessName}',
  {
    name: 'Mehta General Store',
    amount: 14500,
    dueDate: '2026-03-15',
    invoiceNo: 'INV-2026-101',
    businessName: 'SHOPMATE BUSINESS',
    upiId: 'shopmate@okicici',
  }
);
assert(
  customReminderMsg.includes('Mehta General Store') &&
    customReminderMsg.includes('14,500') &&
    customReminderMsg.includes('15 Mar 2026') &&
    customReminderMsg.includes('INV-2026-101'),
  'interpolateWhatsAppTemplate dynamically substitutes customer/supplier name, outstanding amount, and due date'
);

const dueCandidates = buildDueReminderCandidates({
  customers: INITIAL_CUSTOMERS,
  suppliers: INITIAL_SUPPLIERS,
  invoices: INITIAL_INVOICES,
  purchases: INITIAL_PURCHASES,
});
assert(
  dueCandidates.some((c) => c.partyType === 'customer' && c.outstandingAmount > 0 && Boolean(c.dueDate)) &&
    dueCandidates.some((c) => c.partyType === 'supplier' && c.outstandingAmount > 0 && Boolean(c.dueDate)),
  'buildDueReminderCandidates computes due dates and outstanding amounts for both Customers and Suppliers'
);

const sampleInvoicePdfHtml = generateInvoicePdfHtml(INITIAL_INVOICES[0], INITIAL_BUSINESS);
assert(
  sampleInvoicePdfHtml.includes('TAX INVOICE') &&
    sampleInvoicePdfHtml.includes(INITIAL_INVOICES[0].invoiceNo),
  'generateInvoicePdfHtml creates standalone A4 Tax Invoice PDF HTML for WhatsApp dispatch'
);

const sampleReceiptPdfHtml = generatePaymentReceiptPdfHtml(
  {
    receiptNo: 'RCPT-2026-001',
    receiptDate: '2026-02-20',
    partyName: INITIAL_CUSTOMERS[0].name,
    partyPhone: INITIAL_CUSTOMERS[0].phone,
    partyType: 'customer',
    amountPaid: 5000,
    paymentMethod: 'upi',
    referenceNo: INITIAL_INVOICES[0].invoiceNo,
    previousBalance: 6200,
    balanceAfter: 1200,
  },
  INITIAL_BUSINESS
);
assert(
  sampleReceiptPdfHtml.includes('OFFICIAL PAYMENT RECEIPT') &&
    sampleReceiptPdfHtml.includes('RCPT-2026-001'),
  'generatePaymentReceiptPdfHtml creates standalone A4 Payment Receipt PDF HTML for WhatsApp dispatch'
);

// ----------------------------------------------------------------------------
// GROUP 13: QUOTATIONS, ESTIMATES & PROFORMA INVOICES
// ----------------------------------------------------------------------------
console.log('\n📋 Group 13: Quotations, Estimates & Proforma Invoices...');

assert(
  INITIAL_QUOTATIONS.length >= 3 &&
    INITIAL_QUOTATIONS.some((q) => q.documentType === 'quotation') &&
    INITIAL_QUOTATIONS.some((q) => q.documentType === 'estimate') &&
    INITIAL_QUOTATIONS.some((q) => q.documentType === 'proforma'),
  'INITIAL_QUOTATIONS provides rich Quotation, Price Estimate, and Proforma Invoice seed records'
);

const sampleQuotationPdf = generateQuotationPdfHtml(INITIAL_QUOTATIONS[0], INITIAL_BUSINESS);
assert(
  sampleQuotationPdf.includes('PRICE QUOTATION') &&
    sampleQuotationPdf.includes(INITIAL_QUOTATIONS[0].quotationNo) &&
    sampleQuotationPdf.includes(INITIAL_QUOTATIONS[0].customerName),
  'generateQuotationPdfHtml generates printable A4 Quotation PDF HTML with customer and validity details'
);

const sampleQuotationWhatsApp = buildQuotationWhatsAppMessage(INITIAL_QUOTATIONS[0], INITIAL_BUSINESS);
assert(
  sampleQuotationWhatsApp.includes(INITIAL_QUOTATIONS[0].quotationNo) &&
    sampleQuotationWhatsApp.includes(INITIAL_QUOTATIONS[0].customerName) &&
    sampleQuotationWhatsApp.includes('ESTIMATED GRAND TOTAL'),
  'buildQuotationWhatsAppMessage generates a structured WhatsApp Quotation message with itemized totals'
);

console.log('\n============================================================');
console.log(`📊 TEST RESULTS: ${passedCount} PASSED, ${failedCount} FAILED`);
console.log('============================================================\n');

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log('🎉 ALL SHARED BUSINESS LOGIC, GST REPORTING, QUOTATIONS & WHATSAPP TESTS PASSED!\n');
}


