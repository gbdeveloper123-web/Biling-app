import type {
  Invoice,
  InvoiceItem,
  ReturnedProductCondition,
  ReturnStockDisposition,
  SalesReturn,
  SalesReturnItem,
  SalesReturnReasonCode,
  SalesReturnSettlementMethod,
  SalesReturnSettlementStatus,
} from '../types';

export const SALES_RETURN_REASONS: SalesReturnReasonCode[] = [
  'Customer Changed Mind',
  'Wrong Product Delivered',
  'Damaged Product',
  'Defective Product',
  'Incorrect Quantity',
  'Quality Issue',
  'Other',
];

export const RETURN_PRODUCT_CONDITIONS: Array<{
  value: ReturnedProductCondition;
  label: string;
  defaultDisposition: ReturnStockDisposition;
  description: string;
}> = [
  {
    value: 'unopened',
    label: 'Unopened',
    defaultDisposition: 'restock_saleable',
    description: 'Factory-sealed / intact packaging; eligible for saleable stock',
  },
  {
    value: 'unused',
    label: 'Unused',
    defaultDisposition: 'restock_saleable',
    description: 'Like-new item with no wear; eligible for saleable stock',
  },
  {
    value: 'opened',
    label: 'Opened',
    defaultDisposition: 'restock_saleable',
    description: 'Package opened; inspect before adding to saleable stock',
  },
  {
    value: 'damaged',
    label: 'Damaged',
    defaultDisposition: 'damaged_non_saleable',
    description: 'Physically damaged; logged as non-saleable (not added to saleable stock)',
  },
  {
    value: 'defective',
    label: 'Defective',
    defaultDisposition: 'damaged_non_saleable',
    description: 'Faulty / non-functional; logged as non-saleable (not added to saleable stock)',
  },
];

export const RETURN_STOCK_DISPOSITIONS: Array<{
  value: ReturnStockDisposition;
  label: string;
  shortLabel: string;
}> = [
  {
    value: 'restock_saleable',
    label: 'Restock to Saleable Inventory',
    shortLabel: 'Restock Saleable',
  },
  {
    value: 'damaged_non_saleable',
    label: 'Mark Damaged / Non-Saleable (No Saleable Restock)',
    shortLabel: 'Damaged / Non-Saleable',
  },
  {
    value: 'no_restock_audit_only',
    label: 'Audit Only (Do Not Restock)',
    shortLabel: 'No Restock',
  },
];

export const RETURN_SETTLEMENT_OPTIONS: Array<{
  value: SalesReturnSettlementMethod;
  label: string;
  legacyRefundMethod: SalesReturn['refundMethod'];
  requiresManualRef: boolean;
  helperText: string;
}> = [
  {
    value: 'cash_refund',
    label: 'Cash Refund',
    legacyRefundMethod: 'cash',
    requiresManualRef: false,
    helperText: 'Direct cash paid to customer at counter (manual handover).',
  },
  {
    value: 'upi_refund',
    label: 'UPI Refund',
    legacyRefundMethod: 'upi',
    requiresManualRef: true,
    helperText: 'Manual UPI transfer tracking — record UTR/reference after sending externally.',
  },
  {
    value: 'bank_refund',
    label: 'Bank Refund (NEFT / IMPS)',
    legacyRefundMethod: 'bank_transfer',
    requiresManualRef: true,
    helperText: 'Manual bank transfer tracking — record bank reference number; no automated payout.',
  },
  {
    value: 'credit_note',
    label: 'Credit Note / Customer Credit',
    legacyRefundMethod: 'store_credit',
    requiresManualRef: false,
    helperText: 'Reduces customer receivable balance or creates store credit for future bills.',
  },
  {
    value: 'refund_pending',
    label: 'Refund Pending',
    legacyRefundMethod: 'refund_pending',
    requiresManualRef: false,
    helperText: 'Posts return & inventory now; refund payout remains marked Pending until settled.',
  },
];

/** Integer-paise rounding helper to eliminate binary floating-point drift. */
export function roundPaise(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

export function getIndianFinancialYear(dateIso?: string): string {
  const parsed = dateIso ? new Date(dateIso) : new Date();
  const dt = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const year = dt.getFullYear();
  const month = dt.getMonth() + 1; // 1-12
  const startYear = month >= 4 ? year : year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `FY ${startYear}-${endShort}`;
}

export function generateReturnNumber(existingReturns: SalesReturn[], dateIso?: string): string {
  const fy = getIndianFinancialYear(dateIso).replace('FY ', '');
  const prefix = `CN-${fy}-`;
  let maxSeq = 0;
  existingReturns.forEach((ret) => {
    const num = ret.returnNumber || '';
    if (num.startsWith(prefix)) {
      const parsed = parseInt(num.slice(prefix.length), 10);
      if (Number.isFinite(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  });
  const nextSeq = String(Math.max(maxSeq + 1, existingReturns.length + 1)).padStart(4, '0');
  return `${prefix}${nextSeq}`;
}

export interface InvoiceItemReturnLedgerRow {
  lineKey: string;
  itemIndex: number;
  item: InvoiceItem;
  soldQty: number;
  alreadyReturnedQty: number;
  returnableQty: number;
  alreadyReturnedTaxable: number;
  alreadyReturnedTax: number;
  alreadyReturnedTotal: number;
}

export type ComputedInvoiceStatus =
  | 'Paid'
  | 'Unpaid'
  | 'Partially Paid'
  | 'Partially Returned'
  | 'Fully Returned'
  | 'Cancelled';

export interface InvoiceReturnSummary {
  invoiceId: string;
  linkedReturns: SalesReturn[];
  itemRows: InvoiceItemReturnLedgerRow[];
  totalSoldQty: number;
  totalReturnedQty: number;
  totalReturnableQty: number;
  totalReturnedAmount: number;
  totalReceivableAdjusted: number;
  totalCashRefunded: number;
  totalCreditNoteIssued: number;
  currentOutstandingBalance: number;
  netPayableOrRemaining: number;
  maxRefundableFromPaid: number;
  computedInvoiceStatus: ComputedInvoiceStatus;
  computedPaymentStatus: 'Paid' | 'Partially Paid' | 'Unpaid' | 'Cancelled' | 'Settled via Return';
  isFullyReturned: boolean;
  isPartiallyReturned: boolean;
  canAcceptReturn: boolean;
  financialYear: string;
}

export function getInvoiceLineKey(item: InvoiceItem, index: number): string {
  return item.id || `${item.productId || 'item'}_${index}`;
}

/**
 * Computes exact per-item returned quantities, remaining returnable quantities,
 * and invoice financial & return statuses strictly from linked SalesReturn records.
 * Never reads current catalog stock or mutates original invoice data.
 */
export function buildInvoiceReturnSummary(
  invoice: Invoice,
  allSalesReturns: SalesReturn[]
): InvoiceReturnSummary {
  const linkedReturns = (allSalesReturns || [])
    .filter((r) => r.invoiceId === invoice.id || (r.invoiceNo && r.invoiceNo === invoice.invoiceNo && r.businessId === invoice.businessId))
    .sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const returnedQtyByIndex = new Array<number>(items.length).fill(0);
  const returnedTaxableByIndex = new Array<number>(items.length).fill(0);
  const returnedTaxByIndex = new Array<number>(items.length).fill(0);
  const returnedTotalByIndex = new Array<number>(items.length).fill(0);

  // Match returned quantities strictly to invoice lines (by originalInvoiceItemId first, then productId FIFO)
  linkedReturns.forEach((ret) => {
    (ret.items || []).forEach((retItem) => {
      let qtyToAllocate = Math.max(0, Number(retItem.returnQty) || 0);
      if (qtyToAllocate <= 0) return;

      const unitTaxable = retItem.returnQty > 0 ? (Number(retItem.taxableAmount) || 0) / retItem.returnQty : 0;
      const unitTax = retItem.returnQty > 0 ? (Number(retItem.taxAmount) || 0) / retItem.returnQty : 0;
      const unitTotal = retItem.returnQty > 0 ? (Number(retItem.total) || 0) / retItem.returnQty : 0;

      // Pass 1: exact originalInvoiceItemId match
      if (retItem.originalInvoiceItemId) {
        const idx = items.findIndex((it, i) => getInvoiceLineKey(it, i) === retItem.originalInvoiceItemId);
        if (idx >= 0) {
          const sold = Math.max(0, Number(items[idx].quantity) || 0);
          const cap = Math.max(0, sold - returnedQtyByIndex[idx]);
          const alloc = Math.min(qtyToAllocate, cap);
          returnedQtyByIndex[idx] += alloc;
          returnedTaxableByIndex[idx] = roundPaise(returnedTaxableByIndex[idx] + unitTaxable * alloc);
          returnedTaxByIndex[idx] = roundPaise(returnedTaxByIndex[idx] + unitTax * alloc);
          returnedTotalByIndex[idx] = roundPaise(returnedTotalByIndex[idx] + unitTotal * alloc);
          qtyToAllocate -= alloc;
        }
      }

      // Pass 2: match by productId (or productName fallback) across invoice lines
      if (qtyToAllocate > 0) {
        for (let idx = 0; idx < items.length && qtyToAllocate > 0; idx++) {
          const line = items[idx];
          const matchesProduct =
            (retItem.productId && line.productId === retItem.productId) ||
            (!retItem.productId && line.productName.trim().toLowerCase() === retItem.productName.trim().toLowerCase());
          if (!matchesProduct) continue;

          const sold = Math.max(0, Number(line.quantity) || 0);
          const cap = Math.max(0, sold - returnedQtyByIndex[idx]);
          if (cap <= 0) continue;

          const alloc = Math.min(qtyToAllocate, cap);
          returnedQtyByIndex[idx] += alloc;
          returnedTaxableByIndex[idx] = roundPaise(returnedTaxableByIndex[idx] + unitTaxable * alloc);
          returnedTaxByIndex[idx] = roundPaise(returnedTaxByIndex[idx] + unitTax * alloc);
          returnedTotalByIndex[idx] = roundPaise(returnedTotalByIndex[idx] + unitTotal * alloc);
          qtyToAllocate -= alloc;
        }
      }
    });
  });

  const itemRows: InvoiceItemReturnLedgerRow[] = items.map((item, idx) => {
    const soldQty = Math.max(0, Number(item.quantity) || 0);
    const alreadyReturnedQty = Math.min(soldQty, returnedQtyByIndex[idx]);
    const returnableQty = Math.max(0, soldQty - alreadyReturnedQty);
    return {
      lineKey: getInvoiceLineKey(item, idx),
      itemIndex: idx,
      item,
      soldQty,
      alreadyReturnedQty,
      returnableQty,
      alreadyReturnedTaxable: returnedTaxableByIndex[idx],
      alreadyReturnedTax: returnedTaxByIndex[idx],
      alreadyReturnedTotal: returnedTotalByIndex[idx],
    };
  });

  const totalSoldQty = itemRows.reduce((sum, r) => sum + r.soldQty, 0);
  const totalReturnedQty = itemRows.reduce((sum, r) => sum + r.alreadyReturnedQty, 0);
  const totalReturnableQty = itemRows.reduce((sum, r) => sum + r.returnableQty, 0);

  const totalReturnedFromRecords = roundPaise(
    linkedReturns.reduce((sum, r) => sum + Math.max(0, Number(r.totalRefund) || 0), 0)
  );
  // Prefer actual linked returns sum; fall back to invoice.returnedAmount only if legacy invoice has no return records
  const totalReturnedAmount =
    linkedReturns.length > 0
      ? totalReturnedFromRecords
      : roundPaise(Math.max(0, Number(invoice.returnedAmount) || 0));

  const totalReceivableAdjusted = roundPaise(
    linkedReturns.reduce((sum, r) => sum + Math.max(0, Number(r.receivableAdjustmentAmount) || 0), 0)
  );
  const totalCashRefunded = roundPaise(
    linkedReturns.reduce((sum, r) => {
      if (typeof r.actualRefundAmount === 'number') {
        return sum + Math.max(0, r.actualRefundAmount);
      }
      if (r.refundMethod === 'cash' || r.refundMethod === 'upi' || r.refundMethod === 'bank_transfer' || r.refundMethod === 'original') {
        return sum + Math.max(0, Number(r.totalRefund) || 0);
      }
      return sum;
    }, 0)
  );
  const totalCreditNoteIssued = roundPaise(
    linkedReturns.reduce((sum, r) => sum + Math.max(0, Number(r.creditNoteAmount) || 0), 0)
  );

  const originalGrandTotal = roundPaise(Math.max(0, Number(invoice.grandTotal) || 0));
  const amountPaid = roundPaise(Math.max(0, Number(invoice.amountPaid) || 0));
  const netAfterReturns = roundPaise(Math.max(0, originalGrandTotal - totalReturnedAmount));
  // Effective remaining unpaid balance on this invoice:
  // Original balanceDue minus receivable adjustments, never exceeding netAfterReturns - (amountPaid - totalCashRefunded)
  const netRetainedPayment = roundPaise(Math.max(0, amountPaid - totalCashRefunded));
  const currentOutstandingBalance = roundPaise(
    Math.max(0, Math.min(netAfterReturns, netAfterReturns - netRetainedPayment))
  );

  const maxRefundableFromPaid = roundPaise(Math.max(0, amountPaid - totalCashRefunded));

  const isCancelled = invoice.paymentStatus === 'cancelled';
  const isFullyReturned =
    !isCancelled &&
    ((totalSoldQty > 0 && totalReturnableQty === 0) ||
      (originalGrandTotal > 0 && totalReturnedAmount >= originalGrandTotal - 0.01));
  const isPartiallyReturned = !isCancelled && !isFullyReturned && (totalReturnedQty > 0 || totalReturnedAmount > 0.01);

  let computedPaymentStatus: InvoiceReturnSummary['computedPaymentStatus'];
  if (isCancelled) {
    computedPaymentStatus = 'Cancelled';
  } else if (currentOutstandingBalance <= 0.01) {
    computedPaymentStatus = amountPaid <= 0.01 && totalReturnedAmount > 0 ? 'Settled via Return' : 'Paid';
  } else if (amountPaid > 0.01) {
    computedPaymentStatus = 'Partially Paid';
  } else {
    computedPaymentStatus = 'Unpaid';
  }

  let computedInvoiceStatus: ComputedInvoiceStatus;
  if (isCancelled) {
    computedInvoiceStatus = 'Cancelled';
  } else if (isFullyReturned) {
    computedInvoiceStatus = 'Fully Returned';
  } else if (isPartiallyReturned) {
    computedInvoiceStatus = 'Partially Returned';
  } else if (computedPaymentStatus === 'Paid') {
    computedInvoiceStatus = 'Paid';
  } else if (computedPaymentStatus === 'Partially Paid') {
    computedInvoiceStatus = 'Partially Paid';
  } else {
    computedInvoiceStatus = 'Unpaid';
  }

  const isNonReturnableDoc = ['quotation', 'proforma', 'estimate'].includes(invoice.invoiceType);
  const canAcceptReturn = !isCancelled && !isNonReturnableDoc && totalReturnableQty > 0;

  return {
    invoiceId: invoice.id,
    linkedReturns,
    itemRows,
    totalSoldQty,
    totalReturnedQty,
    totalReturnableQty,
    totalReturnedAmount,
    totalReceivableAdjusted,
    totalCashRefunded,
    totalCreditNoteIssued,
    currentOutstandingBalance,
    netPayableOrRemaining: currentOutstandingBalance,
    maxRefundableFromPaid,
    computedInvoiceStatus,
    computedPaymentStatus,
    isFullyReturned,
    isPartiallyReturned,
    canAcceptReturn,
    financialYear: getIndianFinancialYear(invoice.invoiceDate),
  };
}

export interface RequestedReturnLineInput {
  lineKey: string;
  productId: string;
  returnQty: number;
  returnReason: SalesReturnReasonCode | string;
  returnReasonNote?: string;
  productCondition: ReturnedProductCondition;
  stockDisposition: ReturnStockDisposition;
}

export interface SettlementCalculationInput {
  settlementMethod: SalesReturnSettlementMethod;
  settlementReferenceNo?: string;
  settlementDate?: string;
  authorizedBy?: string;
  manualTransferConfirmed?: boolean;
}

export interface CalculatedSalesReturnBreakdown {
  items: SalesReturnItem[];
  totalReturnQty: number;
  subtotalBeforeDiscount: number;
  itemDiscountReversed: number;
  billDiscountReversed: number;
  totalTaxableAmount: number;
  isInterState: boolean;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTaxAmount: number;
  roundOff: number;
  totalReturnAmount: number;
  receivableAdjustmentAmount: number;
  surplusAfterReceivable: number;
  actualRefundAmount: number;
  creditNoteAmount: number;
  maxRefundableFromPaid: number;
  settlementStatus: SalesReturnSettlementStatus;
  legacyRefundMethod: SalesReturn['refundMethod'];
  stockDispositionSummary: 'restocked' | 'damaged_only' | 'mixed' | 'audit_only';
  warnings: string[];
}

/**
 * Computes exact, original-invoice-anchored return amounts, proportional discounts,
 * CGST/SGST/IGST reversals, and safe receivable/refund settlement splits.
 * Uses strictly original invoice prices/discounts/tax rates — NEVER current catalog price.
 */
export function calculateSalesReturnBreakdown(
  invoice: Invoice,
  existingReturns: SalesReturn[],
  requestedLines: RequestedReturnLineInput[],
  settlement: SettlementCalculationInput
): CalculatedSalesReturnBreakdown {
  const summary = buildInvoiceReturnSummary(invoice, existingReturns);
  const items = Array.isArray(invoice.items) ? invoice.items : [];

  const sumItemTaxable = roundPaise(
    items.reduce((sum, it) => sum + Math.max(0, Number(it.taxableAmount) || Math.max(0, it.price * it.quantity - (it.discountAmount || 0))), 0)
  );
  const sumItemDiscount = roundPaise(items.reduce((sum, it) => sum + Math.max(0, Number(it.discountAmount) || 0), 0));
  const explicitBillDiscount = roundPaise(
    Math.max(0, (Number(invoice.billDiscountAmount) || 0) + (Number(invoice.couponDiscount) || 0))
  );
  const inferredBillDiscount =
    invoice.taxableAmount > 0 && sumItemTaxable > invoice.taxableAmount + 0.01
      ? roundPaise(sumItemTaxable - invoice.taxableAmount)
      : Math.max(0, roundPaise((Number(invoice.discount) || 0) - sumItemDiscount));
  const effectiveBillDiscount = explicitBillDiscount > 0.01 ? explicitBillDiscount : inferredBillDiscount;

  const originalHasAnyGst =
    (Number(invoice.cgstAmount) || 0) + (Number(invoice.sgstAmount) || 0) + (Number(invoice.igstAmount) || 0) > 0.001;
  const isUnregisteredSeller = invoice.sellerGstProfileSnapshot?.gstRegistrationType === 'unregistered';

  const calculatedItems: SalesReturnItem[] = [];
  let subtotalBeforeDiscount = 0;
  let itemDiscountReversed = 0;
  let billDiscountReversed = 0;
  let totalTaxableAmount = 0;
  let cgstAmount = 0;
  let sgstAmount = 0;
  let igstAmount = 0;

  requestedLines.forEach((reqLine) => {
    const qty = Math.floor(Number(reqLine.returnQty) || 0);
    if (qty <= 0) return;

    const ledgerRow =
      summary.itemRows.find((r) => r.lineKey === reqLine.lineKey) ||
      summary.itemRows.find((r) => r.item.productId === reqLine.productId && r.returnableQty > 0);
    if (!ledgerRow) return;

    const orig = ledgerRow.item;
    const soldQty = ledgerRow.soldQty;
    if (soldQty <= 0) return;

    const safeQty = Math.min(qty, ledgerRow.returnableQty);
    if (safeQty <= 0) return;

    const ratio = safeQty / soldQty;
    const origGrossLine = roundPaise(orig.price * orig.quantity);
    const origItemDiscount = roundPaise(Math.max(0, Number(orig.discountAmount) || 0));
    const origLineTaxable =
      Number(orig.taxableAmount) > 0
        ? roundPaise(orig.taxableAmount)
        : roundPaise(Math.max(0, origGrossLine - origItemDiscount));

    // Proportional bill-level / coupon discount allocated to this line across full sold qty
    const fullLineBillDiscount =
      effectiveBillDiscount > 0.01 && sumItemTaxable > 0
        ? roundPaise((origLineTaxable / sumItemTaxable) * effectiveBillDiscount)
        : 0;
    const fullLineNetTaxable = roundPaise(Math.max(0, origLineTaxable - fullLineBillDiscount));

    const lineGrossForReturn = roundPaise(orig.price * safeQty);
    const lineItemDiscountForReturn = roundPaise(origItemDiscount * ratio);
    const lineBillDiscountForReturn = roundPaise(fullLineBillDiscount * ratio);

    const isFullSingleReturn = safeQty === soldQty && ledgerRow.alreadyReturnedQty === 0;
    const isFinalPartialReturn = ledgerRow.alreadyReturnedQty > 0 && safeQty === ledgerRow.returnableQty;

    let lineTaxable: number;
    if (isFullSingleReturn) {
      lineTaxable = fullLineNetTaxable;
    } else if (isFinalPartialReturn && ledgerRow.alreadyReturnedTaxable > 0) {
      lineTaxable = roundPaise(Math.max(0, fullLineNetTaxable - ledgerRow.alreadyReturnedTaxable));
    } else {
      lineTaxable = roundPaise(Math.max(0, roundPaise(origLineTaxable * ratio) - lineBillDiscountForReturn));
    }

    const origLineTaxTotal = roundPaise(
      (Number(orig.cgstAmount) || 0) + (Number(orig.sgstAmount) || 0) + (Number(orig.igstAmount) || 0)
    );
    const effectiveGstRate =
      isUnregisteredSeller || (!originalHasAnyGst && origLineTaxTotal <= 0.001)
        ? 0
        : Math.max(0, Number(orig.gstRate) || 0);

    let lineCgst = 0;
    let lineSgst = 0;
    let lineIgst = 0;

    if (effectiveGstRate > 0) {
      if (isFullSingleReturn && fullLineBillDiscount <= 0.01 && origLineTaxTotal > 0) {
        // Anchor directly to original line stored GST when no extra bill discount exists
        lineCgst = roundPaise(Number(orig.cgstAmount) || 0);
        lineSgst = roundPaise(Number(orig.sgstAmount) || 0);
        lineIgst = roundPaise(Number(orig.igstAmount) || 0);
      } else if (invoice.isInterState) {
        lineIgst = roundPaise(lineTaxable * (effectiveGstRate / 100));
      } else {
        const lineTaxCombined = roundPaise(lineTaxable * (effectiveGstRate / 100));
        lineCgst = roundPaise(lineTaxCombined / 2);
        lineSgst = roundPaise(lineTaxCombined - lineCgst);
      }
    }

    const lineTax = roundPaise(lineCgst + lineSgst + lineIgst);
    const lineTotal = roundPaise(lineTaxable + lineTax);

    // Enforce damaged/defective condition default safety if caller didn't explicitly override
    const safeDisposition: ReturnStockDisposition = reqLine.stockDisposition || (
      reqLine.productCondition === 'damaged' || reqLine.productCondition === 'defective'
        ? 'damaged_non_saleable'
        : 'restock_saleable'
    );

    subtotalBeforeDiscount = roundPaise(subtotalBeforeDiscount + lineGrossForReturn);
    itemDiscountReversed = roundPaise(itemDiscountReversed + lineItemDiscountForReturn);
    billDiscountReversed = roundPaise(billDiscountReversed + lineBillDiscountForReturn);
    totalTaxableAmount = roundPaise(totalTaxableAmount + lineTaxable);
    cgstAmount = roundPaise(cgstAmount + lineCgst);
    sgstAmount = roundPaise(sgstAmount + lineSgst);
    igstAmount = roundPaise(igstAmount + lineIgst);

    calculatedItems.push({
      originalInvoiceItemId: ledgerRow.lineKey,
      productId: orig.productId,
      productName: orig.productName,
      sku: orig.sku,
      hsn: orig.hsn,
      unit: orig.unit,
      originalSoldQty: soldQty,
      previouslyReturnedQtySnapshot: ledgerRow.alreadyReturnedQty,
      remainingQtyAfterReturn: Math.max(0, ledgerRow.returnableQty - safeQty),
      returnQty: safeQty,
      unitPrice: orig.price,
      originalDiscount: lineItemDiscountForReturn,
      proportionalBillDiscount: lineBillDiscountForReturn,
      taxableAmount: lineTaxable,
      taxRate: effectiveGstRate,
      cgstAmount: lineCgst,
      sgstAmount: lineSgst,
      igstAmount: lineIgst,
      taxAmount: lineTax,
      total: lineTotal,
      returnReason: reqLine.returnReason,
      returnReasonNote: reqLine.returnReasonNote?.trim() || undefined,
      productCondition: reqLine.productCondition,
      stockDisposition: safeDisposition,
    });
  });

  const totalTaxAmount = roundPaise(cgstAmount + sgstAmount + igstAmount);
  const rawTotal = roundPaise(totalTaxableAmount + totalTaxAmount);

  // Cap total return amount so cumulative returns across all credit notes never exceed original invoice grandTotal
  const remainingInvoiceValueCap = roundPaise(
    Math.max(0, (Number(invoice.grandTotal) || 0) - summary.totalReturnedAmount)
  );
  const isReturningAllRemainingItems =
    calculatedItems.length > 0 &&
    calculatedItems.reduce((s, i) => s + i.returnQty, 0) === summary.totalReturnableQty;

  let roundOff = 0;
  let totalReturnAmount = rawTotal;

  // When returning the entire remaining invoice, reconcile minor original invoice roundOff cleanly
  if (isReturningAllRemainingItems && Math.abs(remainingInvoiceValueCap - rawTotal) <= 1.0) {
    roundOff = roundPaise(remainingInvoiceValueCap - rawTotal);
    totalReturnAmount = remainingInvoiceValueCap;
  } else if (totalReturnAmount > remainingInvoiceValueCap) {
    roundOff = roundPaise(remainingInvoiceValueCap - rawTotal);
    totalReturnAmount = remainingInvoiceValueCap;
  }

  // Settlement calculation: adjust unpaid invoice receivable FIRST, then refund/credit only the remaining surplus
  const receivableAdjustmentAmount = roundPaise(
    Math.min(totalReturnAmount, summary.currentOutstandingBalance)
  );
  const surplusAfterReceivable = roundPaise(Math.max(0, totalReturnAmount - receivableAdjustmentAmount));
  const warnings: string[] = [];

  const optionMeta =
    RETURN_SETTLEMENT_OPTIONS.find((o) => o.value === settlement.settlementMethod) ||
    RETURN_SETTLEMENT_OPTIONS[3];

  let actualRefundAmount = 0;
  let creditNoteAmount = 0;
  let settlementStatus: SalesReturnSettlementStatus = 'completed';

  if (surplusAfterReceivable <= 0.005) {
    // Entire return is absorbed by reducing unpaid invoice balance!
    actualRefundAmount = 0;
    creditNoteAmount = 0;
    settlementStatus = 'adjusted_against_due';
    if (
      settlement.settlementMethod === 'cash_refund' ||
      settlement.settlementMethod === 'upi_refund' ||
      settlement.settlementMethod === 'bank_refund'
    ) {
      warnings.push(
        `This invoice has ₹${summary.currentOutstandingBalance.toLocaleString('en-IN')} unpaid due. The full return of ₹${totalReturnAmount.toLocaleString('en-IN')} will automatically reduce the unpaid balance (₹0 cash/bank refund needed).`
      );
    }
  } else if (settlement.settlementMethod === 'credit_note') {
    actualRefundAmount = 0;
    creditNoteAmount = surplusAfterReceivable;
    settlementStatus = 'credited';
  } else if (settlement.settlementMethod === 'refund_pending') {
    actualRefundAmount = 0;
    creditNoteAmount = 0;
    settlementStatus = 'pending';
  } else if (settlement.settlementMethod === 'cash_refund') {
    const cappedCash = roundPaise(Math.min(surplusAfterReceivable, summary.maxRefundableFromPaid));
    actualRefundAmount = cappedCash;
    creditNoteAmount = roundPaise(Math.max(0, surplusAfterReceivable - cappedCash));
    settlementStatus = 'completed';
    if (creditNoteAmount > 0.01) {
      warnings.push(
        `Cash refund is capped at ₹${cappedCash.toLocaleString('en-IN')} (actual paid amount). Remaining ₹${creditNoteAmount.toLocaleString('en-IN')} will be posted as Customer Credit Note.`
      );
    }
  } else {
    // upi_refund or bank_refund — manual transfer tracking only (never automated gateway)
    const cappedTransfer = roundPaise(Math.min(surplusAfterReceivable, summary.maxRefundableFromPaid));
    actualRefundAmount = cappedTransfer;
    creditNoteAmount = roundPaise(Math.max(0, surplusAfterReceivable - cappedTransfer));
    const hasRef = Boolean(settlement.settlementReferenceNo && settlement.settlementReferenceNo.trim().length >= 4);
    settlementStatus = settlement.manualTransferConfirmed && hasRef ? 'completed' : 'pending';
    if (creditNoteAmount > 0.01) {
      warnings.push(
        `Transfer refund is capped at ₹${cappedTransfer.toLocaleString('en-IN')} (paid amount). Remaining ₹${creditNoteAmount.toLocaleString('en-IN')} will be posted as Customer Credit.`
      );
    }
  }

  // Stock disposition summary
  const hasRestock = calculatedItems.some((i) => i.stockDisposition === 'restock_saleable');
  const hasDamaged = calculatedItems.some((i) => i.stockDisposition === 'damaged_non_saleable');
  const stockDispositionSummary: CalculatedSalesReturnBreakdown['stockDispositionSummary'] =
    hasRestock && hasDamaged
      ? 'mixed'
      : hasRestock
      ? 'restocked'
      : hasDamaged
      ? 'damaged_only'
      : 'audit_only';

  return {
    items: calculatedItems,
    totalReturnQty: calculatedItems.reduce((sum, i) => sum + i.returnQty, 0),
    subtotalBeforeDiscount,
    itemDiscountReversed,
    billDiscountReversed,
    totalTaxableAmount,
    isInterState: Boolean(invoice.isInterState),
    cgstAmount,
    sgstAmount,
    igstAmount,
    totalTaxAmount,
    roundOff,
    totalReturnAmount,
    receivableAdjustmentAmount,
    surplusAfterReceivable,
    actualRefundAmount,
    creditNoteAmount,
    maxRefundableFromPaid: summary.maxRefundableFromPaid,
    settlementStatus,
    legacyRefundMethod: optionMeta.legacyRefundMethod,
    stockDispositionSummary,
    warnings,
  };
}

export interface SalesReturnActorContext {
  staffId?: string;
  staffName?: string;
  role?: string;
  roles?: string[];
  isOwner?: boolean;
  canCreateReturn?: boolean;
  canRefundOrApprove?: boolean;
}

export interface SalesReturnValidationResult {
  valid: boolean;
  errors: string[];
  breakdown?: CalculatedSalesReturnBreakdown;
  summary?: InvoiceReturnSummary;
}

export function canRoleCreateSalesReturn(actor?: SalesReturnActorContext): boolean {
  if (!actor) return false;
  if (actor.isOwner || actor.canCreateReturn === true) return true;
  if (actor.canCreateReturn === false) return false;
  const roleList = [
    ...(Array.isArray(actor.roles) ? actor.roles : []),
    ...(actor.role ? [actor.role] : []),
  ].map((r) => String(r).toLowerCase());
  return roleList.some((r) => ['owner', 'manager', 'accountant', 'cashier'].includes(r));
}

export function canRoleProcessDirectRefund(actor?: SalesReturnActorContext): boolean {
  if (!actor) return false;
  if (actor.isOwner || actor.canRefundOrApprove === true) return true;
  if (actor.canRefundOrApprove === false) return false;
  const roleList = [
    ...(Array.isArray(actor.roles) ? actor.roles : []),
    ...(actor.role ? [actor.role] : []),
  ].map((r) => String(r).toLowerCase());
  return roleList.some((r) => ['owner', 'manager', 'accountant', 'cashier'].includes(r));
}

/**
 * Authoritative validation executed both in UI pre-check and on the Express backend.
 */
export function validateSalesReturnRequest(params: {
  businessId: string;
  invoice: Invoice;
  existingReturns: SalesReturn[];
  requestedLines: RequestedReturnLineInput[];
  settlement: SettlementCalculationInput;
  actor?: SalesReturnActorContext;
  idempotencyKey?: string;
}): SalesReturnValidationResult {
  const errors: string[] = [];
  const { businessId, invoice, existingReturns, requestedLines, settlement, actor, idempotencyKey } = params;

  if (!invoice || !invoice.id) {
    return { valid: false, errors: ['Original sales invoice record is required.'] };
  }

  if (invoice.businessId && businessId && invoice.businessId !== businessId) {
    return { valid: false, errors: ['Access denied: invoice does not belong to the active business.'] };
  }

  if (actor && !canRoleCreateSalesReturn(actor)) {
    return {
      valid: false,
      errors: ['Permission denied: your role is not authorized to process sales returns.'],
    };
  }

  if (invoice.paymentStatus === 'cancelled') {
    return { valid: false, errors: ['Sales return cannot be created for a cancelled invoice.'] };
  }

  if (['quotation', 'proforma', 'estimate'].includes(invoice.invoiceType)) {
    return { valid: false, errors: ['Sales returns are only allowed for finalized sales invoices.'] };
  }

  const summary = buildInvoiceReturnSummary(invoice, existingReturns);

  if (!summary.canAcceptReturn || summary.totalReturnableQty <= 0) {
    return {
      valid: false,
      errors: ['All products in this invoice have already been fully returned.'],
      summary,
    };
  }

  if (!Array.isArray(requestedLines) || requestedLines.length === 0) {
    return {
      valid: false,
      errors: ['Select at least one product to return.'],
      summary,
    };
  }

  const seenLineKeys = new Set<string>();
  const validLines: RequestedReturnLineInput[] = [];

  for (const line of requestedLines) {
    if (!line || !line.lineKey) {
      errors.push('Invalid return line item payload.');
      continue;
    }
    if (seenLineKeys.has(line.lineKey)) {
      errors.push('Duplicate product line submitted in the same return request.');
      continue;
    }
    seenLineKeys.add(line.lineKey);

    const ledgerRow =
      summary.itemRows.find((r) => r.lineKey === line.lineKey) ||
      summary.itemRows.find((r) => r.item.productId === line.productId);
    if (!ledgerRow) {
      errors.push(`Product "${line.productId}" does not exist on original invoice ${invoice.invoiceNo}.`);
      continue;
    }

    const qty = Number(line.returnQty);
    if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
      errors.push(`Return quantity for "${ledgerRow.item.productName}" must be a positive whole number.`);
      continue;
    }

    if (qty > ledgerRow.returnableQty) {
      errors.push(
        `Cannot return ${qty} of "${ledgerRow.item.productName}". Remaining returnable quantity is ${ledgerRow.returnableQty} (Sold: ${ledgerRow.soldQty}, Already Returned: ${ledgerRow.alreadyReturnedQty}).`
      );
      continue;
    }

    if (!line.returnReason || !String(line.returnReason).trim()) {
      errors.push(`Please select a return reason for "${ledgerRow.item.productName}".`);
      continue;
    }

    if (line.returnReason === 'Other' && (!line.returnReasonNote || line.returnReasonNote.trim().length < 3)) {
      errors.push(`Please enter a short return reason note for "${ledgerRow.item.productName}".`);
      continue;
    }

    const validConditions: ReturnedProductCondition[] = ['unopened', 'unused', 'opened', 'damaged', 'defective'];
    if (!validConditions.includes(line.productCondition)) {
      errors.push(`Invalid product condition specified for "${ledgerRow.item.productName}".`);
      continue;
    }

    const validDispositions: ReturnStockDisposition[] = [
      'restock_saleable',
      'damaged_non_saleable',
      'no_restock_audit_only',
    ];
    if (!validDispositions.includes(line.stockDisposition)) {
      errors.push(`Invalid stock disposition specified for "${ledgerRow.item.productName}".`);
      continue;
    }

    if (
      (line.productCondition === 'damaged' || line.productCondition === 'defective') &&
      line.stockDisposition === 'restock_saleable'
    ) {
      errors.push(
        `Damaged or defective item "${ledgerRow.item.productName}" cannot be restocked directly into saleable inventory. Choose Damaged / Non-Saleable or Audit Only.`
      );
      continue;
    }

    validLines.push(line);
  }

  const validSettlementMethods: SalesReturnSettlementMethod[] = [
    'cash_refund',
    'upi_refund',
    'bank_refund',
    'credit_note',
    'refund_pending',
  ];
  if (!settlement || !validSettlementMethods.includes(settlement.settlementMethod)) {
    errors.push('Select a valid refund or credit settlement method.');
  }

  if (
    actor &&
    (settlement.settlementMethod === 'cash_refund' ||
      settlement.settlementMethod === 'upi_refund' ||
      settlement.settlementMethod === 'bank_refund') &&
    !canRoleProcessDirectRefund(actor)
  ) {
    errors.push('Your role can issue Credit Notes or mark Refund Pending, but direct Cash/UPI/Bank refunds require Manager, Accountant, or Owner approval.');
  }

  if (
    (settlement.settlementMethod === 'upi_refund' || settlement.settlementMethod === 'bank_refund') &&
    settlement.manualTransferConfirmed &&
    (!settlement.settlementReferenceNo || settlement.settlementReferenceNo.trim().length < 4)
  ) {
    errors.push('Enter a valid manual UTR / Bank Reference number (min 4 characters) to mark UPI/Bank refund as completed.');
  }

  if (idempotencyKey && idempotencyKey.trim().length < 8) {
    errors.push('Invalid idempotency key.');
  }

  if (errors.length > 0) {
    return { valid: false, errors, summary };
  }

  const breakdown = calculateSalesReturnBreakdown(invoice, existingReturns, validLines, settlement);
  if (breakdown.items.length === 0 || breakdown.totalReturnQty <= 0) {
    return {
      valid: false,
      errors: ['No eligible return items calculated.'],
      summary,
    };
  }

  return {
    valid: true,
    errors: [],
    breakdown,
    summary,
  };
}
