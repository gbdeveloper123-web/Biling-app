import {
  ColumnMappingEntry,
  DuplicateMatchInfo,
  DuplicatePolicy,
  FieldVerificationCheck,
  ManualOpeningBalanceEntry,
  MigrationCategoryId,
  MigrationMode,
  RowValidationIssue,
  ValidatedMigrationRow,
  ValidationEngineOutput,
  getMigrationCategoryConfig,
} from '../types/migration';
import { Customer, Expense, Invoice, Product, Purchase, Supplier } from '../types';

export interface BranchLookupItem {
  branchId: string;
  branchCode: string;
  branchName: string;
  status?: string;
}

export interface ValidationContextData {
  sessionId?: string;
  sheetName?: string;
  rowNumbers?: number[];
  businessId: string;
  category: MigrationCategoryId;
  migrationMode: MigrationMode;
  cutOffDate: string;
  defaultBranchId?: string;
  duplicatePolicy: DuplicatePolicy;
  branches: BranchLookupItem[];
  customers: Customer[];
  suppliers: Supplier[];
  products: Product[];
  invoices: Invoice[];
  purchases: Purchase[];
  expenses: Expense[];
  openingBalanceEntries?: ManualOpeningBalanceEntry[];
  manualResolutions?: Record<number, 'skip' | 'update' | 'import_anyway'>;
  /** User inline corrections keyed by excelRowNumber -> { [fieldKey]: correctedText } */
  editedRows?: Record<number, Record<string, string>>;
  /** Rows explicitly removed/excluded by the user on the Final Review screen */
  excludedRowNumbers?: number[];
}

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const ACCEPTED_GST_RATES = new Set([0, 3, 5, 12, 18, 28]);

const FINANCIAL_FIELD_KEYS = new Set<string>([
  'openingReceivable',
  'openingPayable',
  'openingAdvance',
  'creditLimit',
  'purchasePrice',
  'sellingPrice',
  'mrp',
  'purchaseRate',
  'stockValue',
  'rate',
  'discount',
  'taxableAmount',
  'cgst',
  'sgst',
  'igst',
  'invoiceTotal',
  'amountPaid',
  'amountReceived',
  'outstandingAmount',
  'totalAmount',
  'openingBalance',
  'amount',
  'gstAmount',
]);

// ============================================================================
// PRECISION-SAFE INTEGER PAISE ARITHMETIC (ZERO FLOATING-POINT DRIFT)
// ============================================================================
export function toPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromPaise(paise: number): number {
  if (!Number.isFinite(paise)) return 0;
  return Number((paise / 100).toFixed(2));
}

export function addMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) + toPaise(b));
}

export function subMoney(a: number, b: number): number {
  return fromPaise(toPaise(a) - toPaise(b));
}

export function normalizeIndianPhone(raw: string): { normalized: string; valid: boolean } {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return { normalized: '', valid: true };
  // Reject alphabetic characters mixed into phone numbers
  if (/[a-zA-Z]/.test(trimmed)) {
    return { normalized: trimmed, valid: false };
  }
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return { normalized: trimmed, valid: false };
  let cleaned = digits;
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }
  const valid = /^[6-9]\d{9}$/.test(cleaned);
  return { normalized: cleaned, valid };
}

export function normalizeDateString(
  raw: string
): { iso: string; valid: boolean; wasConverted?: boolean } {
  const s = String(raw || '').trim();
  if (!s) return { iso: '', valid: true };

  // ISO YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const d = new Date(`${s}T00:00:00Z`);
    if (!isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s) {
      return { iso: s, valid: true };
    }
    return { iso: s, valid: false };
  }

  // ISO timestamp YYYY-MM-DDTHH:mm...
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) {
    const part = s.slice(0, 10);
    const d = new Date(`${part}T00:00:00Z`);
    if (!isNaN(d.getTime())) {
      return { iso: part, valid: true, wasConverted: true };
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
  if (dmy) {
    const dd = Number(dmy[1]);
    const mm = Number(dmy[2]);
    const yyyy = Number(dmy[3]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && yyyy >= 1980 && yyyy <= 2100) {
      const iso = `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
      const d = new Date(`${iso}T00:00:00Z`);
      if (!isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso) {
        return { iso, valid: true, wasConverted: true };
      }
    }
    return { iso: s, valid: false };
  }

  return { iso: s, valid: false };
}

/**
 * Deterministic, precision-safe parser for financial and numeric spreadsheet cells.
 * Handles:
 * - Plain numbers: "20000", "20000.50"
 * - Indian / Western comma grouping: "20,000", "1,25,000.75"
 * - Currency prefixes/suffixes: "₹20,000", "Rs. 20,000", "Rs 20000", "INR 20,000", "20,000/-"
 * - Excel numeric scientific notation: "2e+4" -> 20000
 * Strictly REJECTS ambiguous strings ("20k", "approx 20000", "#REF!", "20,000 Dr") instead of guessing!
 */
export function parseNumericCell(raw: string): {
  value: number | null;
  paise: number | null;
  valid: boolean;
  isBlank: boolean;
} {
  const s = String(raw ?? '').trim();
  if (!s) return { value: null, paise: null, valid: true, isBlank: true };

  // Strip ONLY safe unambiguous Indian currency wrappers (₹, Rs., Rs, INR, /-) and thousands commas/spaces
  let cleaned = s
    .replace(/^(?:₹|rs\.?|inr)\s*/i, '')
    .replace(/\s*(?:\/-|₹|rs\.?|inr)$/i, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
    .trim();

  if (!cleaned) {
    return { value: null, paise: null, valid: false, isBlank: false };
  }

  // Handle pure standard number or Excel scientific notation (e.g. 2e+4, 1.5E5)
  const isPlainNumber = /^-?\d+(\.\d+)?$/.test(cleaned);
  const isScientific = /^-?\d+(\.\d+)?[eE][+-]?\d+$/.test(cleaned);
  if (!isPlainNumber && !isScientific) {
    return { value: null, paise: null, valid: false, isBlank: false };
  }

  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { value: null, paise: null, valid: false, isBlank: false };
  }

  const paise = toPaise(num);
  return { value: fromPaise(paise), paise, valid: true, isBlank: false };
}

function getFinancialYearKey(isoDate: string): string {
  if (!isoDate || isoDate.length < 7) return 'UNKNOWN';
  const yr = Number(isoDate.slice(0, 4));
  const mo = Number(isoDate.slice(5, 7));
  if (isNaN(yr) || isNaN(mo)) return 'UNKNOWN';
  return mo >= 4 ? `${yr}-${yr + 1}` : `${yr - 1}-${yr}`;
}

function isKnownTemplateSampleRow(
  category: MigrationCategoryId,
  normalized: Record<string, any>
): boolean {
  if (category === 'customers') {
    const name = String(normalized.customerName || '').trim().toLowerCase();
    const phone = String(normalized.mobileNumber || '').trim();
    const gstin = String(normalized.gstin || '').trim().toUpperCase();
    if (name === 'sharma traders' && phone === '9876543210' && gstin === '09AABCS1429B1Z5') {
      return true;
    }
  }
  if (category === 'suppliers') {
    const name = String(normalized.supplierName || '').trim().toLowerCase();
    const phone = String(normalized.mobileNumber || '').trim();
    const gstin = String(normalized.gstin || '').trim().toUpperCase();
    if (
      name === 'bharat wholesale distributors' &&
      phone === '9811223344' &&
      gstin === '09AABCB2211K1Z8'
    ) {
      return true;
    }
  }
  return false;
}

export function validateMigrationDataset(
  rawRows: Record<string, string>[],
  mappings: ColumnMappingEntry[],
  ctx: ValidationContextData
): ValidationEngineOutput {
  const cfg = getMigrationCategoryConfig(ctx.category);
  const sheetName = ctx.sheetName || 'Sheet1';
  const excludedSet = new Set<number>(ctx.excludedRowNumbers || []);

  // Build map targetFieldKey -> uploadedColumnHeader
  const fieldToHeader = new Map<string, string>();
  mappings.forEach((m) => {
    if (m.targetFieldKey) {
      fieldToHeader.set(m.targetFieldKey, m.uploadedColumn);
    }
  });

  // Lookup indexes for fast duplicate & branch checking
  const branchByCode = new Map<string, BranchLookupItem>();
  const branchById = new Map<string, BranchLookupItem>();
  ctx.branches.forEach((b) => {
    branchByCode.set(b.branchCode.trim().toUpperCase(), b);
    branchById.set(b.branchId, b);
  });
  const defaultBranch = ctx.defaultBranchId ? branchById.get(ctx.defaultBranchId) : undefined;

  const existingCustByPhone = new Map<string, Customer>();
  const existingCustByGstin = new Map<string, Customer>();
  const existingCustByName = new Map<string, Customer>();
  ctx.customers.forEach((c) => {
    const p = normalizeIndianPhone(c.phone || '').normalized;
    if (p) existingCustByPhone.set(p, c);
    if (c.gstin) existingCustByGstin.set(c.gstin.trim().toUpperCase(), c);
    if (c.name) existingCustByName.set(c.name.trim().toLowerCase(), c);
  });

  const existingSupByPhone = new Map<string, Supplier>();
  const existingSupByGstin = new Map<string, Supplier>();
  const existingSupByName = new Map<string, Supplier>();
  ctx.suppliers.forEach((s) => {
    const p = normalizeIndianPhone(s.phone || '').normalized;
    if (p) existingSupByPhone.set(p, s);
    if (s.gstin) existingSupByGstin.set(s.gstin.trim().toUpperCase(), s);
    if (s.businessName) existingSupByName.set(s.businessName.trim().toLowerCase(), s);
  });

  const existingProdBySku = new Map<string, Product>();
  const existingProdByBarcode = new Map<string, Product>();
  ctx.products.forEach((p) => {
    if (p.sku) existingProdBySku.set(p.sku.trim().toUpperCase(), p);
    if (p.barcode) existingProdByBarcode.set(p.barcode.trim().toUpperCase(), p);
  });

  const existingInvoiceKeys = new Map<string, Invoice>();
  ctx.invoices.forEach((inv) => {
    const invNo = (inv.invoiceNo || '').trim().toUpperCase();
    if (!invNo) return;
    const invDate = inv.invoiceDate || '';
    const fy = getFinancialYearKey(invDate);
    const custName = (inv.customerName || '').trim().toLowerCase();
    const key = `${invNo}|${fy}|${custName}`;
    existingInvoiceKeys.set(key, inv);
    if (invDate) {
      existingInvoiceKeys.set(`${invNo}|${invDate}`, inv);
    }
  });

  const existingPurchaseKeys = new Map<string, Purchase>();
  ctx.purchases.forEach((pur) => {
    const refNo = (pur.supplierInvoiceNumber || pur.purchaseNo || '').trim().toUpperCase();
    if (!refNo) return;
    const supName = (pur.supplierName || '').trim().toLowerCase();
    const key = `${refNo}|${supName}|${pur.branchId || ''}`;
    existingPurchaseKeys.set(key, pur);
  });

  const existingExpenseRefs = new Set<string>();
  ctx.expenses.forEach((exp) => {
    if (exp.referenceNo) {
      existingExpenseRefs.add(
        `${exp.date || ''}|${toPaise(exp.amount ?? 0)}|${exp.referenceNo.trim().toUpperCase()}`
      );
    }
  });

  // Existing Opening Balances lookup (prevents re-upload double-counting on customer_outstanding / supplier_outstanding / opening_cash_bank)
  const existingOpeningKeys = new Map<string, ManualOpeningBalanceEntry>();
  (ctx.openingBalanceEntries || []).forEach((ob) => {
    const key = `${ob.entryType}|${ob.accountName.trim().toLowerCase()}|${(ob.referenceNo || '').trim().toUpperCase()}|${toPaise(ob.amount)}|${ob.asOnDate}`;
    existingOpeningKeys.set(key, ob);
  });

  // Track in-file duplicates per category
  const seenInFileSkus = new Map<string, number>();
  const seenInFilePhones = new Map<string, number>();
  const seenInFileGstins = new Map<string, number>();
  const seenInFilePartyKey = new Map<string, number>();
  const seenInFileOpeningKey = new Map<string, number>();

  const validatedRows: ValidatedMigrationRow[] = [];

  for (let idx = 0; idx < rawRows.length; idx++) {
    const originalRawRow = rawRows[idx];
    const excelRowNumber = ctx.rowNumbers?.[idx] ?? idx + 2;
    const rowEdits = ctx.editedRows?.[excelRowNumber] || {};
    const isExcluded = excludedSet.has(excelRowNumber);

    // Construct active rawRow (immutable copy + any user inline edits mapped back to uploaded column)
    const activeRawRow: Record<string, string> = { ...originalRawRow };
    Object.entries(rowEdits).forEach(([fieldKey, editedVal]) => {
      const colName = fieldToHeader.get(fieldKey);
      if (colName) {
        activeRawRow[colName] = editedVal;
      }
    });

    const issues: RowValidationIssue[] = [];
    const normalized: Record<string, any> = {};
    const explicitFields: Record<string, boolean> = {};
    const verificationChecks: FieldVerificationCheck[] = [];
    let hasFinancialMismatch = false;

    // Extract, type-validate, and verify Original Excel vs Detected Value for every field
    for (const field of cfg.fields) {
      const colName = fieldToHeader.get(field.key);
      const originalExcelVal = colName ? String(originalRawRow[colName] ?? '').trim() : '';
      const hasUserEdit = Object.prototype.hasOwnProperty.call(rowEdits, field.key);
      const activeRawVal = hasUserEdit ? String(rowEdits[field.key] ?? '').trim() : originalExcelVal;
      const isFinancial = FINANCIAL_FIELD_KEYS.has(field.key);

      explicitFields[field.key] = activeRawVal !== '';

      // Required check (for branch_code, allow fallback if user explicitly selected defaultBranch)
      if (field.required && !activeRawVal) {
        if (field.dataType === 'branch_code' && defaultBranch) {
          normalized[field.key] = defaultBranch.branchCode;
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Default Branch)',
            originalExcelValue: originalExcelVal || '(blank)',
            detectedValue: defaultBranch.branchCode,
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: 'match',
            message: 'Using selected default branch',
          });
          continue;
        }
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: field.key,
          fieldLabel: field.label,
          uploadedValue: '',
          severity: 'error',
          problem: `${field.label} is required and cannot be blank.`,
          suggestedCorrection: `Enter a valid ${field.label} (e.g. ${field.sampleValue}).`,
        });
        normalized[field.key] = '';
        verificationChecks.push({
          fieldKey: field.key,
          fieldLabel: field.label,
          uploadedColumn: colName || '(Unmapped)',
          originalExcelValue: originalExcelVal,
          detectedValue: '',
          userEditedValue: hasUserEdit ? activeRawVal : undefined,
          isFinancial,
          status: 'missing',
          message: 'Required value missing',
        });
        continue;
      }

      if (!activeRawVal) {
        normalized[field.key] = field.dataType === 'number' ? 0 : '';

        // Flag missing Phone Number on Customers & Suppliers clearly for review (Test Case 4)
        if (
          field.key === 'mobileNumber' &&
          (ctx.category === 'customers' || ctx.category === 'suppliers')
        ) {
          issues.push({
            rowNumber: excelRowNumber,
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedValue: '',
            severity: 'warning',
            problem: `${field.label} is missing for this ${ctx.category === 'customers' ? 'customer' : 'supplier'}.`,
            suggestedCorrection: 'Add a 10-digit phone number during Final Review or confirm blank.',
          });
        }

        if (colName || hasUserEdit) {
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Added in Review)',
            originalExcelValue: originalExcelVal,
            detectedValue: field.dataType === 'number' ? '0' : '',
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial,
            status: hasUserEdit
              ? 'user_corrected'
              : field.key === 'mobileNumber' &&
                  (ctx.category === 'customers' || ctx.category === 'suppliers')
                ? 'missing'
                : 'match',
            message:
              field.dataType === 'number'
                ? 'Blank in Excel (kept as 0 — never guessed)'
                : undefined,
          });
        }
        continue;
      }

      // Data type specific deterministic parsing & validation
      switch (field.dataType) {
        case 'number': {
          const parsed = parseNumericCell(activeRawVal);
          if (!parsed.valid || parsed.value === null) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'error',
              problem: `Invalid numeric value "${activeRawVal}" for ${field.label}.`,
              suggestedCorrection: 'Use plain numbers (e.g. 20000 or 1250.50) without words.',
            });
            normalized[field.key] = 0;
            if (isFinancial) hasFinancialMismatch = true;
            verificationChecks.push({
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedColumn: colName || '(Review Edit)',
              originalExcelValue: originalExcelVal,
              detectedValue: 'INVALID',
              userEditedValue: hasUserEdit ? activeRawVal : undefined,
              isFinancial,
              status: 'mismatch',
              message: `Could not parse "${activeRawVal}" as a valid exact number`,
            });
          } else {
            if (parsed.value < 0) {
              issues.push({
                rowNumber: excelRowNumber,
                fieldKey: field.key,
                fieldLabel: field.label,
                uploadedValue: activeRawVal,
                severity: 'error',
                problem: `${field.label} cannot be negative (${parsed.value}).`,
                suggestedCorrection: 'Enter a non-negative amount or quantity (>= 0).',
              });
            }
            if (
              (field.key === 'quantity' || field.key === 'amount' || field.key === 'outstandingAmount') &&
              field.required &&
              parsed.value <= 0
            ) {
              issues.push({
                rowNumber: excelRowNumber,
                fieldKey: field.key,
                fieldLabel: field.label,
                uploadedValue: activeRawVal,
                severity: 'error',
                problem: `${field.label} must be greater than zero.`,
                suggestedCorrection: 'Enter a positive value greater than 0.',
              });
            }

            normalized[field.key] = parsed.value;

            // STRICT ZERO-MISMATCH CHECK: Compare original Excel value vs detected value in integer paise
            if (hasUserEdit) {
              verificationChecks.push({
                fieldKey: field.key,
                fieldLabel: field.label,
                uploadedColumn: colName || '(Review Edit)',
                originalExcelValue: originalExcelVal || '(blank)',
                detectedValue: String(parsed.value),
                userEditedValue: activeRawVal,
                isFinancial,
                status: 'user_corrected',
                message: 'Manually corrected by user during review',
              });
            } else {
              const origCheck = parseNumericCell(originalExcelVal);
              const exactPaiseMatch =
                origCheck.valid &&
                origCheck.paise !== null &&
                parsed.paise !== null &&
                origCheck.paise === parsed.paise;

              if (!exactPaiseMatch) {
                hasFinancialMismatch = true;
                issues.push({
                  rowNumber: excelRowNumber,
                  fieldKey: field.key,
                  fieldLabel: field.label,
                  uploadedValue: originalExcelVal,
                  severity: 'error',
                  problem: `Financial verification mismatch on ${field.label}: Excel has "${originalExcelVal}" but detected "${parsed.value}". Record blocked until verified.`,
                  suggestedCorrection: 'Edit the amount on the Final Review screen to match your Excel value.',
                });
                verificationChecks.push({
                  fieldKey: field.key,
                  fieldLabel: field.label,
                  uploadedColumn: colName || '',
                  originalExcelValue: originalExcelVal,
                  detectedValue: String(parsed.value),
                  isFinancial,
                  status: 'mismatch',
                  message: 'Excel value and detected value do not match exactly',
                });
              } else {
                verificationChecks.push({
                  fieldKey: field.key,
                  fieldLabel: field.label,
                  uploadedColumn: colName || '',
                  originalExcelValue: originalExcelVal,
                  detectedValue: String(parsed.value),
                  isFinancial,
                  status: 'match',
                });
              }
            }
          }
          break;
        }

        case 'date': {
          const parsedDate = normalizeDateString(activeRawVal);
          if (!parsedDate.valid) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'error',
              problem: `Invalid date "${activeRawVal}".`,
              suggestedCorrection: 'Use YYYY-MM-DD format (e.g. 2026-04-01) or DD/MM/YYYY.',
            });
            normalized[field.key] = activeRawVal;
            verificationChecks.push({
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedColumn: colName || '(Review Edit)',
              originalExcelValue: originalExcelVal,
              detectedValue: activeRawVal,
              userEditedValue: hasUserEdit ? activeRawVal : undefined,
              isFinancial: false,
              status: 'mismatch',
              message: 'Invalid date format',
            });
          } else {
            normalized[field.key] = parsedDate.iso;
            if (parsedDate.wasConverted) {
              issues.push({
                rowNumber: excelRowNumber,
                fieldKey: field.key,
                fieldLabel: field.label,
                uploadedValue: activeRawVal,
                severity: 'warning',
                problem: `Date "${activeRawVal}" was converted to ISO format ${parsedDate.iso}.`,
                suggestedCorrection: 'Verify day/month order matches DD/MM/YYYY.',
              });
            }
            verificationChecks.push({
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedColumn: colName || '(Review Edit)',
              originalExcelValue: originalExcelVal,
              detectedValue: parsedDate.iso,
              userEditedValue: hasUserEdit ? activeRawVal : undefined,
              isFinancial: false,
              status: hasUserEdit ? 'user_corrected' : parsedDate.wasConverted ? 'warning' : 'match',
            });
          }
          break;
        }

        case 'phone': {
          const parsedPhone = normalizeIndianPhone(activeRawVal);
          normalized[field.key] = parsedPhone.normalized;
          if (!parsedPhone.valid) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'error',
              problem: `Invalid Indian phone number "${activeRawVal}".`,
              suggestedCorrection: 'Provide a valid 10-digit mobile number starting with 6–9.',
            });
          }
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: parsedPhone.normalized,
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: !parsedPhone.valid ? 'mismatch' : hasUserEdit ? 'user_corrected' : 'match',
            message: !parsedPhone.valid ? 'Invalid 10-digit phone number' : undefined,
          });
          break;
        }

        case 'email': {
          normalized[field.key] = activeRawVal.toLowerCase();
          const emailOk = EMAIL_REGEX.test(activeRawVal);
          if (!emailOk) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'error',
              problem: `Invalid email address "${activeRawVal}".`,
              suggestedCorrection: 'Enter a valid email such as name@example.com or leave blank.',
            });
          }
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: activeRawVal.toLowerCase(),
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: !emailOk ? 'mismatch' : hasUserEdit ? 'user_corrected' : 'match',
          });
          break;
        }

        case 'gstin': {
          const upper = activeRawVal.toUpperCase().replace(/\s+/g, '');
          normalized[field.key] = upper;
          const gstOk = GSTIN_REGEX.test(upper);
          if (!gstOk) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'error',
              problem: `Invalid 15-character GSTIN format "${activeRawVal}".`,
              suggestedCorrection:
                'Enter a valid 15-character GSTIN (e.g. 09AABCS1429B1Z5) or leave blank.',
            });
          }
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: upper,
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: !gstOk ? 'mismatch' : hasUserEdit ? 'user_corrected' : 'match',
          });
          break;
        }

        case 'enum': {
          const matchedEnum = (field.enumValues || []).find(
            (ev) => ev.toLowerCase() === activeRawVal.toLowerCase()
          );
          if (field.key === 'gstRate') {
            const num = parseNumericCell(activeRawVal.replace('%', ''));
            if (!num.valid || num.value === null || !ACCEPTED_GST_RATES.has(num.value)) {
              issues.push({
                rowNumber: excelRowNumber,
                fieldKey: field.key,
                fieldLabel: field.label,
                uploadedValue: activeRawVal,
                severity: 'error',
                problem: `Unsupported GST rate "${activeRawVal}".`,
                suggestedCorrection: 'Use one of: 0, 3, 5, 12, 18, 28.',
              });
              normalized[field.key] = 0;
            } else {
              normalized[field.key] = num.value;
            }
          } else if (!matchedEnum) {
            issues.push({
              rowNumber: excelRowNumber,
              fieldKey: field.key,
              fieldLabel: field.label,
              uploadedValue: activeRawVal,
              severity: 'warning',
              problem: `Unrecognized value "${activeRawVal}" for ${field.label}.`,
              suggestedCorrection: `Expected one of: ${(field.enumValues || []).join(', ')}.`,
            });
            normalized[field.key] = activeRawVal;
          } else {
            normalized[field.key] = matchedEnum;
          }
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: String(normalized[field.key]),
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: hasUserEdit ? 'user_corrected' : 'match',
          });
          break;
        }

        case 'branch_code': {
          const upperCode = activeRawVal.toUpperCase();
          normalized[field.key] = upperCode;
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: upperCode,
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: hasUserEdit ? 'user_corrected' : 'match',
          });
          break;
        }

        default: {
          normalized[field.key] = activeRawVal;
          verificationChecks.push({
            fieldKey: field.key,
            fieldLabel: field.label,
            uploadedColumn: colName || '(Review Edit)',
            originalExcelValue: originalExcelVal,
            detectedValue: activeRawVal,
            userEditedValue: hasUserEdit ? activeRawVal : undefined,
            isFinancial: false,
            status: hasUserEdit ? 'user_corrected' : 'match',
          });
        }
      }
    }

    // Known Sample Data Row Safeguard
    if (isKnownTemplateSampleRow(ctx.category, normalized)) {
      issues.push({
        rowNumber: excelRowNumber,
        fieldKey: cfg.fields[0].key,
        fieldLabel: 'Template Example Detected',
        uploadedValue: String(normalized[cfg.fields[0].key] || ''),
        severity: 'warning',
        problem:
          'This row matches the template example record. Remove it on the Final Review screen unless this is a real party.',
        suggestedCorrection: 'Click Remove on this row if it came from a sample template.',
      });
    }

    // Strict Branch Resolution for Branch-Scoped Categories (opening_stock, purchase_bills)
    let resolvedBranchId: string | undefined;
    let resolvedBranchCode: string | undefined;
    let resolvedBranchName: string | undefined;

    if (cfg.branchScoped) {
      const codeInput = String(normalized.branchCode || '').trim().toUpperCase();
      const matchedBranch = codeInput ? branchByCode.get(codeInput) : defaultBranch;
      if (!matchedBranch) {
        const availableCodes =
          ctx.branches.map((b) => b.branchCode).join(', ') || 'None configured';
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'branchCode',
          fieldLabel: 'Branch Code',
          uploadedValue: codeInput,
          severity: 'error',
          problem: `Branch Code "${codeInput || '(blank)'}" does not match any branch in this company.`,
          suggestedCorrection: `Use a valid Branch Code (${availableCodes}) or create the branch first in Branch Management.`,
        });
      } else {
        resolvedBranchId = matchedBranch.branchId;
        resolvedBranchCode = matchedBranch.branchCode;
        resolvedBranchName = matchedBranch.branchName;
        normalized.branchCode = matchedBranch.branchCode;
        if (matchedBranch.status && matchedBranch.status.toLowerCase() !== 'active') {
          issues.push({
            rowNumber: excelRowNumber,
            fieldKey: 'branchCode',
            fieldLabel: 'Branch Code',
            uploadedValue: codeInput,
            severity: 'warning',
            problem: `Branch "${matchedBranch.branchName}" (${matchedBranch.branchCode}) is currently inactive.`,
            suggestedCorrection:
              'Verify if historical stock/purchase belongs to this inactive branch.',
          });
        }
      }
    }

    // Category-Specific Business & Tax Integrity Checks
    if (ctx.category === 'products') {
      const sp = Number(normalized.sellingPrice || 0);
      const mrp = Number(normalized.mrp || 0);
      if (mrp > 0 && sp > mrp) {
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'sellingPrice',
          fieldLabel: 'Selling Price',
          uploadedValue: String(sp),
          severity: 'warning',
          problem: `Selling Price (₹${sp}) is greater than MRP (₹${mrp}).`,
          suggestedCorrection: 'Check whether Selling Price and MRP were swapped.',
        });
      }
      // Do NOT silently invent MRP if user left it blank; keep explicit 0 unless provided
      if (!normalized.unit) normalized.unit = 'PCS';
      if (!normalized.category) normalized.category = 'General';
      if (!explicitFields.minStockLevel) normalized.minStockLevel = 5;
      if (!normalized.status) normalized.status = 'in_stock';
    }

    if (ctx.category === 'opening_stock') {
      const qty = Number(normalized.openingQuantity || 0);
      const rate = Number(normalized.purchaseRate || 0);
      const providedVal = Number(normalized.stockValue || 0);
      if (!explicitFields.stockValue && qty > 0 && rate > 0) {
        normalized.stockValue = fromPaise(Math.round(qty * toPaise(rate)));
      } else if (providedVal > 0 && qty > 0 && rate > 0) {
        const expected = fromPaise(Math.round(qty * toPaise(rate)));
        if (Math.abs(expected - providedVal) > 5) {
          issues.push({
            rowNumber: excelRowNumber,
            fieldKey: 'stockValue',
            fieldLabel: 'Stock Value',
            uploadedValue: String(providedVal),
            severity: 'warning',
            problem: `Stock Value (₹${providedVal}) differs from Qty × Purchase Rate (₹${expected.toFixed(2)}).`,
            suggestedCorrection: `Verify valuation; expected ₹${expected.toFixed(2)}.`,
          });
        }
      }
      const skuKey = String(normalized.sku || '').trim().toUpperCase();
      if (skuKey && !existingProdBySku.has(skuKey)) {
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'sku',
          fieldLabel: 'Product SKU',
          uploadedValue: skuKey,
          severity: 'warning',
          problem: `SKU "${skuKey}" does not exist in Products yet; a new product record will be auto-created during import.`,
          suggestedCorrection: 'Import Products first or confirm auto-creation.',
        });
      }
    }

    if (ctx.category === 'sales_bills' || ctx.category === 'purchase_bills') {
      const qty = Number(normalized.quantity || 0);
      const rate = Number(
        ctx.category === 'sales_bills' ? normalized.rate || 0 : normalized.purchaseRate || 0
      );
      const disc = Number(normalized.discount || 0);
      const computedTaxable = Math.max(0, fromPaise(Math.round(qty * toPaise(rate)) - toPaise(disc)));
      if (!explicitFields.taxableAmount) {
        normalized.taxableAmount = computedTaxable;
      }
      const taxable = Number(normalized.taxableAmount || 0);
      const cgst = Number(normalized.cgst || 0);
      const sgst = Number(normalized.sgst || 0);
      const igst = Number(normalized.igst || 0);
      const total = Number(normalized.invoiceTotal || 0);

      if ((cgst > 0 || sgst > 0) && igst > 0) {
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'igst',
          fieldLabel: 'GST Tax Split',
          uploadedValue: `CGST:${cgst}, SGST:${sgst}, IGST:${igst}`,
          severity: 'error',
          problem:
            'Both Intra-state (CGST/SGST) and Inter-state (IGST) taxes cannot be applied on the same line.',
          suggestedCorrection: 'Use either CGST+SGST (intra-state) OR IGST (inter-state).',
        });
      }

      const computedLineTotal = fromPaise(
        toPaise(taxable) + toPaise(cgst) + toPaise(sgst) + toPaise(igst)
      );
      normalized._lineComputedTotal = computedLineTotal;

      if (Number(normalized.amountPaid || 0) > total && total > 0) {
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'amountPaid',
          fieldLabel: 'Amount Paid',
          uploadedValue: String(normalized.amountPaid),
          severity: 'warning',
          problem: `Amount Paid (₹${normalized.amountPaid}) exceeds Invoice Total (₹${total}).`,
          suggestedCorrection: 'Verify if advance/overpayment is intentional.',
        });
      }
    }

    if (ctx.category === 'customer_outstanding' || ctx.category === 'supplier_outstanding') {
      const total = Number(normalized.totalAmount || 0);
      const paid = Number(
        ctx.category === 'customer_outstanding'
          ? normalized.amountReceived || 0
          : normalized.amountPaid || 0
      );
      const out = Number(normalized.outstandingAmount || 0);
      const expected = subMoney(total, paid);
      if (total > 0 && Math.abs(expected - out) > 1) {
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'outstandingAmount',
          fieldLabel: 'Outstanding Amount',
          uploadedValue: String(out),
          severity: 'warning',
          problem: `Outstanding Amount (₹${out}) does not equal Total Amount - Paid (₹${expected.toFixed(2)}).`,
          suggestedCorrection: `Verify net balance due (expected ₹${expected.toFixed(2)}).`,
        });
      }
    }

    // =========================================================================
    // DUPLICATE DETECTION (EXISTING DB + IN-FILE DUPLICATES ACROSS ALL MODULES)
    // =========================================================================
    let duplicate: DuplicateMatchInfo = {
      isDuplicate: false,
      allowSafeUpdate: false,
    };

    if (ctx.category === 'customers') {
      const phone = String(normalized.mobileNumber || '');
      const gstin = String(normalized.gstin || '').toUpperCase();
      const nameLower = String(normalized.customerName || '').trim().toLowerCase();
      const partyKey = `${nameLower}|${phone}`;

      if (gstin && existingCustByGstin.has(gstin)) {
        const match = existingCustByGstin.get(gstin)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `GSTIN (${gstin})`,
          existingLabel: match.name,
          allowSafeUpdate: true,
        };
      } else if (phone && existingCustByPhone.has(phone)) {
        const match = existingCustByPhone.get(phone)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Phone (${phone})`,
          existingLabel: match.name,
          allowSafeUpdate: true,
        };
      } else if (phone && seenInFilePhones.has(phone)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFilePhones.get(phone)} — Phone ${phone})`,
          existingLabel: `${normalized.customerName} (Row #${seenInFilePhones.get(phone)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'mobileNumber',
          fieldLabel: 'Phone Number',
          uploadedValue: phone,
          severity: 'warning',
          problem: `Duplicate Phone Number inside the uploaded file (already present on Row #${seenInFilePhones.get(phone)}).`,
          suggestedCorrection: 'Remove or merge duplicate customer row before importing.',
        });
      } else if (gstin && seenInFileGstins.has(gstin)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFileGstins.get(gstin)} — GSTIN ${gstin})`,
          existingLabel: `${normalized.customerName} (Row #${seenInFileGstins.get(gstin)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'gstin',
          fieldLabel: 'GSTIN',
          uploadedValue: gstin,
          severity: 'warning',
          problem: `Duplicate GSTIN inside the uploaded file (first seen on Row #${seenInFileGstins.get(gstin)}).`,
          suggestedCorrection: 'Verify if two customer rows share the same GSTIN.',
        });
      } else if (nameLower && seenInFilePartyKey.has(partyKey)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFilePartyKey.get(partyKey)})`,
          existingLabel: `${normalized.customerName} (Row #${seenInFilePartyKey.get(partyKey)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'customerName',
          fieldLabel: 'Customer Name',
          uploadedValue: normalized.customerName,
          severity: 'warning',
          problem: `Duplicate customer "${normalized.customerName}" inside the uploaded file (first seen on Row #${seenInFilePartyKey.get(partyKey)}).`,
          suggestedCorrection: 'Remove the duplicate row or add distinct phone numbers.',
        });
      } else if (nameLower && existingCustByName.has(nameLower)) {
        const match = existingCustByName.get(nameLower)!;
        if (!phone && !match.phone) {
          duplicate = {
            isDuplicate: true,
            matchedEntityId: match.id,
            matchedBy: `Existing Customer Name (${match.name})`,
            existingLabel: match.name,
            allowSafeUpdate: true,
          };
        } else {
          issues.push({
            rowNumber: excelRowNumber,
            fieldKey: 'customerName',
            fieldLabel: 'Customer Name',
            uploadedValue: normalized.customerName,
            severity: 'warning',
            problem: `A customer with the same name already exists (different/missing phone & GSTIN). Not auto-merged to prevent false duplicates.`,
            suggestedCorrection: 'Add matching Phone Number or GSTIN if this is the same party.',
          });
        }
      }

      if (!isExcluded) {
        if (phone && !seenInFilePhones.has(phone)) seenInFilePhones.set(phone, excelRowNumber);
        if (gstin && !seenInFileGstins.has(gstin)) seenInFileGstins.set(gstin, excelRowNumber);
        if (nameLower && !seenInFilePartyKey.has(partyKey)) {
          seenInFilePartyKey.set(partyKey, excelRowNumber);
        }
      }
    }

    if (ctx.category === 'suppliers') {
      const phone = String(normalized.mobileNumber || '');
      const gstin = String(normalized.gstin || '').toUpperCase();
      const nameLower = String(normalized.supplierName || '').trim().toLowerCase();
      const partyKey = `${nameLower}|${phone}`;

      if (gstin && existingSupByGstin.has(gstin)) {
        const match = existingSupByGstin.get(gstin)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `GSTIN (${gstin})`,
          existingLabel: match.businessName,
          allowSafeUpdate: true,
        };
      } else if (phone && existingSupByPhone.has(phone)) {
        const match = existingSupByPhone.get(phone)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Phone (${phone})`,
          existingLabel: match.businessName,
          allowSafeUpdate: true,
        };
      } else if (phone && seenInFilePhones.has(phone)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFilePhones.get(phone)} — Phone ${phone})`,
          existingLabel: `${normalized.supplierName} (Row #${seenInFilePhones.get(phone)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'mobileNumber',
          fieldLabel: 'Phone Number',
          uploadedValue: phone,
          severity: 'warning',
          problem: `Duplicate Supplier Phone Number inside the uploaded file (first seen on Row #${seenInFilePhones.get(phone)}).`,
          suggestedCorrection: 'Remove or merge duplicate supplier rows before importing.',
        });
      } else if (gstin && seenInFileGstins.has(gstin)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFileGstins.get(gstin)} — GSTIN ${gstin})`,
          existingLabel: `${normalized.supplierName} (Row #${seenInFileGstins.get(gstin)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'gstin',
          fieldLabel: 'GSTIN',
          uploadedValue: gstin,
          severity: 'warning',
          problem: `Duplicate Supplier GSTIN inside the uploaded file (first seen on Row #${seenInFileGstins.get(gstin)}).`,
          suggestedCorrection: 'Verify if two supplier rows share the same GSTIN.',
        });
      } else if (nameLower && seenInFilePartyKey.has(partyKey)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFilePartyKey.get(partyKey)})`,
          existingLabel: `${normalized.supplierName} (Row #${seenInFilePartyKey.get(partyKey)})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'supplierName',
          fieldLabel: 'Supplier Name',
          uploadedValue: normalized.supplierName,
          severity: 'warning',
          problem: `Duplicate supplier "${normalized.supplierName}" inside the uploaded file (first seen on Row #${seenInFilePartyKey.get(partyKey)}).`,
          suggestedCorrection: 'Remove the duplicate row or add distinct phone numbers.',
        });
      } else if (nameLower && existingSupByName.has(nameLower)) {
        const match = existingSupByName.get(nameLower)!;
        if (!phone && !match.phone) {
          duplicate = {
            isDuplicate: true,
            matchedEntityId: match.id,
            matchedBy: `Existing Supplier Name (${match.businessName})`,
            existingLabel: match.businessName,
            allowSafeUpdate: true,
          };
        } else {
          issues.push({
            rowNumber: excelRowNumber,
            fieldKey: 'supplierName',
            fieldLabel: 'Supplier Name',
            uploadedValue: normalized.supplierName,
            severity: 'warning',
            problem: `Supplier with the same name exists (no matching GSTIN/Phone). Not auto-merged.`,
            suggestedCorrection: 'Verify supplier GSTIN or Phone Number if updating an existing vendor.',
          });
        }
      }

      if (!isExcluded) {
        if (phone && !seenInFilePhones.has(phone)) seenInFilePhones.set(phone, excelRowNumber);
        if (gstin && !seenInFileGstins.has(gstin)) seenInFileGstins.set(gstin, excelRowNumber);
        if (nameLower && !seenInFilePartyKey.has(partyKey)) {
          seenInFilePartyKey.set(partyKey, excelRowNumber);
        }
      }
    }

    if (ctx.category === 'products') {
      const sku = String(normalized.sku || '').trim().toUpperCase();
      const barcode = String(normalized.barcode || '').trim().toUpperCase();
      if (sku && existingProdBySku.has(sku)) {
        const match = existingProdBySku.get(sku)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `SKU (${sku})`,
          existingLabel: match.name,
          allowSafeUpdate: true,
        };
      } else if (barcode && existingProdByBarcode.has(barcode)) {
        const match = existingProdByBarcode.get(barcode)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Barcode (${barcode})`,
          existingLabel: match.name,
          allowSafeUpdate: true,
        };
      } else if (sku && seenInFileSkus.has(sku)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate SKU in file (Row #${seenInFileSkus.get(sku)})`,
          existingLabel: `${normalized.productName} (${sku})`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'sku',
          fieldLabel: 'SKU',
          uploadedValue: sku,
          severity: 'error',
          problem: `Duplicate SKU "${sku}" inside uploaded file (already present on Row #${seenInFileSkus.get(sku)}).`,
          suggestedCorrection: 'Ensure every product row has a unique SKU or remove the duplicate.',
        });
      }
      if (!isExcluded && sku && !seenInFileSkus.has(sku)) {
        seenInFileSkus.set(sku, excelRowNumber);
      }
    }

    if (ctx.category === 'sales_bills') {
      const invNo = String(normalized.invoiceNo || '').trim().toUpperCase();
      const invDate = String(normalized.invoiceDate || '');
      const custName = String(normalized.customerName || '').trim().toLowerCase();
      const fy = getFinancialYearKey(invDate);
      const match =
        existingInvoiceKeys.get(`${invNo}|${fy}|${custName}`) ||
        existingInvoiceKeys.get(`${invNo}|${invDate}`);
      if (match) {
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Invoice #${match.invoiceNo} (${match.invoiceDate})`,
          existingLabel: `${match.invoiceNo} — ${match.customerName}`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'invoiceNo',
          fieldLabel: 'Invoice Number',
          uploadedValue: invNo,
          severity: 'warning',
          problem: `Sales Invoice "${invNo}" already exists in VYAPARRISE. Existing GST invoices are protected from silent overwrite.`,
          suggestedCorrection: 'This duplicate invoice will be skipped automatically.',
        });
      }
    }

    if (ctx.category === 'purchase_bills') {
      const supInv = String(normalized.supplierInvoiceNo || normalized.purchaseRef || '')
        .trim()
        .toUpperCase();
      const supName = String(normalized.supplierName || '').trim().toLowerCase();
      const match = existingPurchaseKeys.get(`${supInv}|${supName}|${resolvedBranchId || ''}`);
      if (match) {
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Supplier Bill #${supInv} (${resolvedBranchCode || 'Branch'})`,
          existingLabel: `${match.purchaseNo} — ${match.supplierName}`,
          allowSafeUpdate: false,
        };
        issues.push({
          rowNumber: excelRowNumber,
          fieldKey: 'supplierInvoiceNo',
          fieldLabel: 'Supplier Invoice Number',
          uploadedValue: supInv,
          severity: 'warning',
          problem: `Purchase Bill "${supInv}" for "${normalized.supplierName}" already exists for this branch.`,
          suggestedCorrection: 'Duplicate purchase bill will be skipped to prevent double stock addition.',
        });
      }
    }

    if (ctx.category === 'expenses' && normalized.referenceNo) {
      const refKey = `${normalized.expenseDate}|${toPaise(Number(normalized.amount || 0))}|${String(normalized.referenceNo).trim().toUpperCase()}`;
      if (existingExpenseRefs.has(refKey)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Date + Amount + Ref (${normalized.referenceNo})`,
          existingLabel: `${normalized.description}`,
          allowSafeUpdate: false,
        };
      }
    }

    if (
      ctx.category === 'customer_outstanding' ||
      ctx.category === 'supplier_outstanding' ||
      ctx.category === 'opening_cash_bank'
    ) {
      const entryType =
        ctx.category === 'customer_outstanding'
          ? 'customer_receivable'
          : ctx.category === 'supplier_outstanding'
            ? 'supplier_payable'
            : String(normalized.accountType || 'cash').toLowerCase() === 'cash'
              ? 'cash'
              : 'bank';
      const partyOrAcc = String(
        normalized.customerName || normalized.supplierName || normalized.accountName || ''
      )
        .trim()
        .toLowerCase();
      const refNo = String(normalized.invoiceRef || normalized.supplierInvoiceNo || '')
        .trim()
        .toUpperCase();
      const amtPaise = toPaise(
        Number(normalized.outstandingAmount ?? normalized.openingBalance ?? 0)
      );
      const asOnDate = String(
        normalized.openingBalanceDate || normalized.asOnDate || ctx.cutOffDate
      );
      const obKey = `${entryType}|${partyOrAcc}|${refNo}|${amtPaise}|${asOnDate}`;

      if (existingOpeningKeys.has(obKey)) {
        const match = existingOpeningKeys.get(obKey)!;
        duplicate = {
          isDuplicate: true,
          matchedEntityId: match.id,
          matchedBy: `Existing Opening Balance (${match.accountName} • ₹${match.amount})`,
          existingLabel: `${match.accountName} (${match.asOnDate})`,
          allowSafeUpdate: false,
        };
      } else if (seenInFileOpeningKey.has(obKey)) {
        duplicate = {
          isDuplicate: true,
          matchedBy: `Duplicate in Excel file (Row #${seenInFileOpeningKey.get(obKey)})`,
          existingLabel: `${normalized.customerName || normalized.supplierName || normalized.accountName}`,
          allowSafeUpdate: false,
        };
      }
      if (!isExcluded && partyOrAcc && !seenInFileOpeningKey.has(obKey)) {
        seenInFileOpeningKey.set(obKey, excelRowNumber);
      }
    }

    // Apply manual resolution override if provided
    if (duplicate.isDuplicate && ctx.manualResolutions?.[excelRowNumber]) {
      duplicate.manualResolution = ctx.manualResolutions[excelRowNumber];
    }

    // Group key for multi-line invoices
    let groupKey: string | undefined;
    if (ctx.category === 'sales_bills') {
      groupKey = String(normalized.invoiceNo || `ROW-${excelRowNumber}`).trim().toUpperCase();
    } else if (ctx.category === 'purchase_bills') {
      groupKey = String(
        normalized.purchaseRef || normalized.supplierInvoiceNo || `ROW-${excelRowNumber}`
      )
        .trim()
        .toUpperCase();
    }

    const hasError = hasFinancialMismatch || issues.some((i) => i.severity === 'error');
    const hasWarning = issues.some((i) => i.severity === 'warning') || duplicate.isDuplicate;

    validatedRows.push({
      rowIndex: idx,
      excelRowNumber,
      sheetName,
      originalRawRow,
      rawRow: activeRawRow,
      editedFields: { ...rowEdits },
      isExcluded,
      normalized,
      explicitFields,
      hasFinancialMismatch,
      verificationChecks,
      status: hasError ? 'error' : hasWarning ? 'warning' : 'valid',
      issues,
      duplicate,
      groupKey,
      resolvedBranchId,
      resolvedBranchCode,
      resolvedBranchName,
    });
  }

  // Multi-row Invoice Total Reconciliation for sales_bills & purchase_bills
  let groupedPreviewCount: number | undefined;
  if (ctx.category === 'sales_bills' || ctx.category === 'purchase_bills') {
    const groups = new Map<string, ValidatedMigrationRow[]>();
    validatedRows.forEach((r) => {
      if (r.isExcluded) return;
      const gk = r.groupKey || `ROW-${r.excelRowNumber}`;
      const list = groups.get(gk) || [];
      list.push(r);
      groups.set(gk, list);
    });
    groupedPreviewCount = groups.size;

    groups.forEach((groupRows, gk) => {
      const sumComputedPaise = groupRows.reduce(
        (acc, r) => acc + toPaise(Number(r.normalized._lineComputedTotal || 0)),
        0
      );
      const sumProvidedPaise = groupRows.reduce(
        (acc, r) => acc + toPaise(Number(r.normalized.invoiceTotal || 0)),
        0
      );
      const firstRowTotal = Number(groupRows[0]?.normalized.invoiceTotal || 0);
      const sumComputedLines = fromPaise(sumComputedPaise);
      const sumProvidedTotals = fromPaise(sumProvidedPaise);

      const matchesLineSum = Math.abs(sumComputedLines - sumProvidedTotals) <= 2.5;
      const matchesRepeatedTotal =
        groupRows.length > 1 && Math.abs(sumComputedLines - firstRowTotal) <= 2.5;

      if (!matchesLineSum && !matchesRepeatedTotal && sumProvidedTotals > 0) {
        const first = groupRows[0];
        first.issues.push({
          rowNumber: first.excelRowNumber,
          fieldKey: 'invoiceTotal',
          fieldLabel: 'Invoice Total Reconciliation',
          uploadedValue: String(firstRowTotal),
          severity: 'warning',
          problem: `Invoice ${gk}: Calculated Taxable + Tax (₹${sumComputedLines.toFixed(2)}) differs from uploaded Invoice Total (₹${(groupRows.length === 1 ? firstRowTotal : sumProvidedTotals).toFixed(2)}).`,
          suggestedCorrection: 'Verify discount, round-off, or GST amounts before final import.',
        });
        if (first.status === 'valid') first.status = 'warning';
      }

      if (ctx.category === 'purchase_bills' && groupRows.length > 1) {
        const branchIds = new Set(groupRows.map((r) => r.resolvedBranchId).filter(Boolean));
        if (branchIds.size > 1) {
          groupRows.forEach((r) => {
            r.issues.push({
              rowNumber: r.excelRowNumber,
              fieldKey: 'branchCode',
              fieldLabel: 'Branch Code',
              uploadedValue: r.resolvedBranchCode || '',
              severity: 'error',
              problem: `Purchase Bill ${gk} has conflicting Branch Codes across line items. A single purchase bill must belong to exactly one branch.`,
              suggestedCorrection: 'Assign the same Branch Code to all rows of this purchase bill.',
            });
            r.status = 'error';
          });
        }
      }
    });
  }

  // Compute summary metrics & exact integer-paise financial totals
  let validCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  let duplicateCount = 0;
  let mismatchCount = 0;
  let excludedCount = 0;
  let editedRowCount = 0;
  let recordsToImport = 0;
  let recordsToSkip = 0;
  let totalQuantityDelta = 0;
  let totalAmountPaise = 0;
  let totalReceivablesPaise = 0;
  let totalPayablesPaise = 0;

  const branchImpactMap = new Map<
    string,
    {
      branchId: string;
      branchCode: string;
      branchName: string;
      recordCount: number;
      quantity: number;
      amountPaise: number;
    }
  >();

  validatedRows.forEach((r) => {
    if (Object.keys(r.editedFields).length > 0) editedRowCount++;
    if (r.isExcluded) {
      excludedCount++;
      recordsToSkip++;
      return;
    }

    if (r.hasFinancialMismatch) mismatchCount++;
    if (r.status === 'valid') validCount++;
    else if (r.status === 'warning') warningCount++;
    else errorCount++;
    if (r.duplicate.isDuplicate) duplicateCount++;

    const willSkip =
      r.status === 'error' ||
      r.hasFinancialMismatch ||
      (r.duplicate.isDuplicate &&
        (r.duplicate.manualResolution === 'skip' ||
          (!r.duplicate.manualResolution &&
            (ctx.duplicatePolicy === 'skip' || !r.duplicate.allowSafeUpdate))));

    if (willSkip) {
      recordsToSkip++;
      return;
    }

    recordsToImport++;

    if (ctx.category === 'opening_stock') {
      const qty = Number(r.normalized.openingQuantity || 0);
      const val = Number(
        r.normalized.stockValue || fromPaise(Math.round(qty * toPaise(Number(r.normalized.purchaseRate || 0))))
      );
      totalQuantityDelta += qty;
      totalAmountPaise += toPaise(val);
      if (r.resolvedBranchId) {
        const cur = branchImpactMap.get(r.resolvedBranchId) || {
          branchId: r.resolvedBranchId,
          branchCode: r.resolvedBranchCode || '',
          branchName: r.resolvedBranchName || '',
          recordCount: 0,
          quantity: 0,
          amountPaise: 0,
        };
        cur.recordCount += 1;
        cur.quantity += qty;
        cur.amountPaise += toPaise(val);
        branchImpactMap.set(r.resolvedBranchId, cur);
      }
    } else if (ctx.category === 'purchase_bills') {
      const qty = Number(r.normalized.quantity || 0);
      const amt = Number(r.normalized.invoiceTotal || r.normalized._lineComputedTotal || 0);
      const paid = Number(r.normalized.amountPaid || 0);
      const due = r.explicitFields.outstandingAmount
        ? Math.max(0, Number(r.normalized.outstandingAmount || 0))
        : Math.max(0, subMoney(amt, paid));
      totalQuantityDelta += qty;
      totalAmountPaise += toPaise(amt);
      totalPayablesPaise += toPaise(due);
      if (r.resolvedBranchId) {
        const cur = branchImpactMap.get(r.resolvedBranchId) || {
          branchId: r.resolvedBranchId,
          branchCode: r.resolvedBranchCode || '',
          branchName: r.resolvedBranchName || '',
          recordCount: 0,
          quantity: 0,
          amountPaise: 0,
        };
        cur.recordCount += 1;
        cur.quantity += qty;
        cur.amountPaise += toPaise(amt);
        branchImpactMap.set(r.resolvedBranchId, cur);
      }
    } else if (ctx.category === 'sales_bills') {
      const amt = Number(r.normalized.invoiceTotal || r.normalized._lineComputedTotal || 0);
      const paid = Number(r.normalized.amountPaid || 0);
      const due = r.explicitFields.outstandingAmount
        ? Math.max(0, Number(r.normalized.outstandingAmount || 0))
        : Math.max(0, subMoney(amt, paid));
      totalAmountPaise += toPaise(amt);
      totalReceivablesPaise += toPaise(due);
    } else if (ctx.category === 'customers') {
      const recv = Number(r.normalized.openingReceivable || 0);
      const adv = Number(r.normalized.openingPayable || 0);
      totalAmountPaise += toPaise(recv);
      totalReceivablesPaise += toPaise(recv);
      totalPayablesPaise += toPaise(adv);
    } else if (ctx.category === 'suppliers') {
      const pay = Number(r.normalized.openingPayable || 0);
      const adv = Number(r.normalized.openingAdvance || 0);
      totalAmountPaise += toPaise(pay);
      totalPayablesPaise += toPaise(pay);
      totalReceivablesPaise += toPaise(adv);
    } else if (ctx.category === 'customer_outstanding') {
      const amt = Number(r.normalized.outstandingAmount || 0);
      totalAmountPaise += toPaise(amt);
      totalReceivablesPaise += toPaise(amt);
    } else if (ctx.category === 'supplier_outstanding') {
      const amt = Number(r.normalized.outstandingAmount || 0);
      totalAmountPaise += toPaise(amt);
      totalPayablesPaise += toPaise(amt);
    } else if (ctx.category === 'opening_cash_bank') {
      totalAmountPaise += toPaise(Number(r.normalized.openingBalance || 0));
    } else if (ctx.category === 'expenses') {
      totalAmountPaise += toPaise(Number(r.normalized.amount || 0));
    }
  });

  // Double-counting safeguard warning
  let doubleCountingWarning: string | undefined;
  if (
    ctx.category === 'customer_outstanding' &&
    ctx.invoices.some((i) => (i as any).isHistoricalImport && i.balanceDue > 0)
  ) {
    doubleCountingWarning =
      'Historical unpaid sales invoices are already present in your account. Confirm these Customer Outstanding rows do not repeat invoices already imported via Previous Sales Bills.';
  } else if (
    ctx.category === 'supplier_outstanding' &&
    ctx.purchases.some((p) => (p as any).isHistoricalImport && p.balanceDue > 0)
  ) {
    doubleCountingWarning =
      'Historical unpaid purchase bills are already present. Confirm these Supplier Outstanding rows do not double-count payables from Previous Purchase Bills.';
  } else if (
    ctx.category === 'opening_stock' &&
    ctx.migrationMode === 'full_historical_records' &&
    ctx.purchases.some((p) => (p as any).isHistoricalImport)
  ) {
    doubleCountingWarning =
      'Historical Purchase Bills exist in Full Historical Mode. Ensure Opening Stock represents stock strictly as on the cut-off date so inventory is not double-counted.';
  }

  return {
    sessionId: ctx.sessionId,
    totalRows: validatedRows.length,
    validCount,
    warningCount,
    errorCount,
    duplicateCount,
    mismatchCount,
    excludedCount,
    editedRowCount,
    rows: validatedRows,
    groupedPreviewCount,
    estimatedImpact: {
      recordsToImport,
      recordsToSkip,
      totalQuantityDelta,
      totalAmountImpact: fromPaise(totalAmountPaise),
      totalReceivablesImpact: fromPaise(totalReceivablesPaise),
      totalPayablesImpact: fromPaise(totalPayablesPaise),
      branchAllocations: Array.from(branchImpactMap.values()).map((b) => ({
        branchId: b.branchId,
        branchCode: b.branchCode,
        branchName: b.branchName,
        recordCount: b.recordCount,
        quantity: b.quantity,
        amount: fromPaise(b.amountPaise),
      })),
    },
    doubleCountingWarning,
  };
}

/**
 * Compute transparent Opening Balance Debit vs Credit reconciliation using integer paise.
 * Never forces silent equality — always reports exact difference and side.
 */
export function calculateOpeningBalanceReconciliation(
  entries: ManualOpeningBalanceEntry[]
): {
  totalDebit: number;
  totalCredit: number;
  difference: number;
  higherSide: 'debit' | 'credit' | 'balanced';
  isBalanced: boolean;
  entryCount: number;
} {
  let totalDebitPaise = 0;
  let totalCreditPaise = 0;
  for (const e of entries) {
    const amtPaise = Math.max(0, toPaise(Number(e.amount || 0)));
    if (e.nature === 'debit') totalDebitPaise += amtPaise;
    else totalCreditPaise += amtPaise;
  }
  const totalDebit = fromPaise(totalDebitPaise);
  const totalCredit = fromPaise(totalCreditPaise);
  const diff = fromPaise(Math.abs(totalDebitPaise - totalCreditPaise));
  const isBalanced = Math.abs(totalDebitPaise - totalCreditPaise) === 0;
  const higherSide: 'debit' | 'credit' | 'balanced' = isBalanced
    ? 'balanced'
    : totalDebitPaise > totalCreditPaise
      ? 'debit'
      : 'credit';

  return {
    totalDebit,
    totalCredit,
    difference: diff,
    higherSide,
    isBalanced,
    entryCount: entries.length,
  };
}
