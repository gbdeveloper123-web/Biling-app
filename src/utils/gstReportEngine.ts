import {
  Business,
  Invoice,
  Purchase,
  SalesReturn,
  PurchaseReturn,
} from '../types';
import { formatCurrency, formatDate, INDIAN_STATES } from './formatters';
import { roundMoney } from '../shared/businessLogic';

export type GstReportTab =
  | 'GSTR-1'
  | 'GSTR-3B'
  | 'HSN-SAC'
  | 'TAX-RATE'
  | 'CA-EXPORT';

export type ItcEligibilityStatus =
  | 'Available'
  | 'Review Required'
  | 'Not Marked'
  | 'Reversed'
  | 'Ineligible';

export interface GstDateRangeFilter {
  preset:
    | 'all_active'
    | 'this_month'
    | 'last_month'
    | 'this_quarter'
    | 'fy_2025_26'
    | 'fy_2026_27'
    | 'custom';
  fromDate: string; // YYYY-MM-DD
  toDate: string;   // YYYY-MM-DD
}

export interface Gstr1B2BRow {
  invoiceId: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  customerGstin: string;
  placeOfSupply: string;
  stateCode: string;
  invoiceType: 'Regular B2B' | 'SEZ with Payment' | 'Deemed Export';
  reverseCharge: 'N' | 'Y';
  taxableValue: number;
  applicableTaxRate: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalTax: number;
  invoiceValue: number;
}

export interface Gstr1B2CLargeRow {
  invoiceId: string;
  invoiceNo: string;
  invoiceDate: string;
  customerName: string;
  placeOfSupply: string;
  taxRate: number;
  taxableValue: number;
  igstAmount: number;
  cessAmount: number;
  invoiceValue: number;
}

export interface Gstr1B2CSmallRow {
  key: string;
  supplyType: 'Intra-State' | 'Inter-State';
  placeOfSupply: string;
  taxRate: number;
  invoiceCount: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  cessAmount: number;
  totalTax: number;
  totalValue: number;
}

export interface Gstr1CdnrRow {
  noteId: string;
  noteNumber: string;
  noteDate: string;
  noteType: 'C' | 'D'; // Credit Note or Debit Note
  partyType: 'Registered (CDNR)' | 'Unregistered (CDNUR)';
  customerName: string;
  customerGstin: string;
  originalInvoiceNo: string;
  originalInvoiceDate?: string;
  taxRate: number;
  taxableValue: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  totalTax: number;
  noteValue: number;
  reason: string;
}

export interface Gstr1NilExemptRow {
  description: string;
  nilRated: number;
  exempted: number;
  nonGst: number;
  total: number;
}

export interface Gstr1DocSummaryRow {
  natureOfDocument: string;
  srNoFrom: string;
  srNoTo: string;
  totalNumber: number;
  cancelled: number;
  netIssued: number;
}

export interface Gstr1SummaryReport {
  b2b: Gstr1B2BRow[];
  b2cLarge: Gstr1B2CLargeRow[];
  b2cSmall: Gstr1B2CSmallRow[];
  creditDebitNotes: Gstr1CdnrRow[];
  nilExempt: Gstr1NilExemptRow[];
  documentSummary: Gstr1DocSummaryRow[];
  totals: {
    invoiceCount: number;
    b2bCount: number;
    b2cCount: number;
    creditNoteCount: number;
    grossTaxableValue: number;
    creditNoteTaxable: number;
    netTaxableValue: number;
    grossCgst: number;
    grossSgst: number;
    grossIgst: number;
    creditNoteCgst: number;
    creditNoteSgst: number;
    creditNoteIgst: number;
    netCgst: number;
    netSgst: number;
    netIgst: number;
    netTotalTax: number;
    netInvoiceValue: number;
  };
}

export interface Gstr3BTable31Row {
  code: '3.1(a)' | '3.1(b)' | '3.1(c)' | '3.1(d)' | '3.1(e)';
  natureOfSupplies: string;
  totalTaxableValue: number;
  integratedTax: number;
  centralTax: number;
  stateUTTax: number;
  cess: number;
  totalTax: number;
}

export interface Gstr3BTable32Row {
  placeOfSupply: string;
  unregisteredTaxableValue: number;
  unregisteredIgst: number;
  compositionTaxableValue: number;
  compositionIgst: number;
}

export interface Gstr3BTable4ItcRow {
  section: string;
  description: string;
  integratedTax: number;
  centralTax: number;
  stateUTTax: number;
  cess: number;
  totalItc: number;
}

export interface Gstr3BTaxPaymentRow {
  taxHead: 'Integrated Tax (IGST)' | 'Central Tax (CGST)' | 'State/UT Tax (SGST)' | 'Cess';
  grossOutputTax: number;
  lessCreditNoteAdjustment: number;
  netOutputTaxPayable: number;
  itcUtilizedIgst: number;
  itcUtilizedCgst: number;
  itcUtilizedSgst: number;
  totalItcUtilized: number;
  netTaxPayableInCash: number;
  remainingItcCarryForward: number;
}

export interface Gstr3BSummaryReport {
  table31: Gstr3BTable31Row[];
  table32: Gstr3BTable32Row[];
  table4: Gstr3BTable4ItcRow[];
  table61: Gstr3BTaxPaymentRow[];
  purchaseReconciliationStats: {
    totalBills: number;
    availableCount: number;
    reviewCount: number;
    reversedCount: number;
    ineligibleCount: number;
  };
  totals: {
    outputTaxableValue: number;
    outputIgst: number;
    outputCgst: number;
    outputSgst: number;
    totalOutputTax: number;
    eligibleItcIgst: number;
    eligibleItcCgst: number;
    eligibleItcSgst: number;
    totalEligibleItc: number;
    reversedItcTotal: number;
    netCashPayableIgst: number;
    netCashPayableCgst: number;
    netCashPayableSgst: number;
    totalNetCashLiability: number;
    totalItcCarryForward: number;
  };
}

export interface HsnSacSummaryRow {
  key: string;
  hsnCode: string;
  description: string;
  uqc: string;
  gstRate: number;
  totalQuantity: number;
  totalValue: number;
  taxableValue: number;
  igstAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  cessAmount: number;
  totalTax: number;
  transactionCount: number;
  supplyCategory?: 'B2B' | 'B2C' | 'Combined' | 'Inward';
}

export interface TaxRateSummaryRow {
  gstRate: number;
  rateLabel: string;
  // Outward Supplies (Sales)
  outwardInvoiceCount: number;
  outwardGrossAmount: number;
  outwardDiscount: number;
  outwardTaxableValue: number;
  outwardCgst: number;
  outwardSgst: number;
  outwardIgst: number;
  outwardTotalTax: number;
  outwardInvoiceValue: number;
  // Inward Supplies (Purchases)
  inwardBillCount: number;
  inwardTaxableValue: number;
  inwardCgst: number;
  inwardSgst: number;
  inwardIgst: number;
  inwardTotalItc: number;
  inwardTotalValue: number;
  // Net Tax Position for this Slab
  netTaxPayableForSlab: number;
}

export interface ComprehensiveGstReportPack {
  fromDate: string;
  toDate: string;
  branchId?: string;
  b2cLargeThreshold: number;
  generatedAt: string;
  filteredInvoices: Invoice[];
  filteredCancelledInvoices: Invoice[];
  filteredPurchases: Purchase[];
  filteredSalesReturns: SalesReturn[];
  filteredPurchaseReturns: PurchaseReturn[];
  gstr1: Gstr1SummaryReport;
  gstr3b: Gstr3BSummaryReport;
  outwardHsnSummary: HsnSacSummaryRow[];
  outwardHsnB2B: HsnSacSummaryRow[];
  outwardHsnB2C: HsnSacSummaryRow[];
  inwardHsnSummary: HsnSacSummaryRow[];
  taxRateSummary: TaxRateSummaryRow[];
}

const STANDARD_GST_RATES = [0, 3, 5, 12, 18, 28];

const UQC_MAP: Record<string, string> = {
  PCS: 'PCS-PIECES',
  BAG: 'BAG-BAGS',
  KG: 'KGS-KILOGRAMS',
  KGS: 'KGS-KILOGRAMS',
  BOX: 'BOX-BOX',
  MTR: 'MTR-METERS',
  LTR: 'LTR-LITRES',
  PKT: 'PAC-PACKS',
  SET: 'SET-SETS',
};

export function resolveStateDisplay(stateCode?: string, fallbackStateName?: string): string {
  if (stateCode) {
    const found = INDIAN_STATES.find((s) => s.code === stateCode);
    if (found) return `${found.code}-${found.name}`;
  }
  if (fallbackStateName) {
    const foundByName = INDIAN_STATES.find(
      (s) => s.name.toLowerCase() === fallbackStateName.toLowerCase()
    );
    if (foundByName) return `${foundByName.code}-${foundByName.name}`;
    return fallbackStateName;
  }
  return '27-Maharashtra';
}

export function extractDateYMD(isoOrDate?: string): string {
  if (!isoOrDate) return '';
  return isoOrDate.substring(0, 10);
}

/**
 * Generates the complete GST Report Pack (GSTR-1, GSTR-3B, HSN/SAC Summary, Tax Rate Summary)
 * filtered by [fromDate, toDate].
 */
export function generateComprehensiveGstReport(params: {
  business: Business;
  invoices: Invoice[];
  purchases: Purchase[];
  salesReturns?: SalesReturn[];
  purchaseReturns?: PurchaseReturn[];
  fromDate: string;
  toDate: string;
  branchId?: string;
  itcStatuses?: Record<string, ItcEligibilityStatus>;
}): ComprehensiveGstReportPack {
  const {
    business,
    invoices,
    purchases,
    salesReturns = [],
    purchaseReturns = [],
    fromDate,
    toDate,
    branchId = 'all',
    itcStatuses = {},
  } = params;

  const businessStateCode = business.stateCode || '27';
  const defaultPos = resolveStateDisplay(businessStateCode, business.state);

  // Statutory B2C Large threshold: ₹1,00,000 from August 2024 onwards; ₹2,50,000 for earlier periods
  const b2cLargeThreshold = fromDate >= '2024-08-01' ? 100000 : 250000;

  const matchesBranch = (rec: any) => {
    if (!branchId || branchId === 'all') return true;
    const recBranch = rec.branchId || 'br_01_main';
    return recBranch === branchId;
  };

  // 1. Filter records by date range & optional branchId
  const allInvoicesInRange = invoices.filter((inv) => {
    const d = extractDateYMD(inv.invoiceDate || inv.createdAt);
    return d >= fromDate && d <= toDate && matchesBranch(inv);
  });

  const filteredInvoices = allInvoicesInRange.filter(
    (inv) => inv.paymentStatus !== 'cancelled' && inv.invoiceType !== 'quotation' && inv.invoiceType !== 'estimate'
  );
  const filteredCancelledInvoices = allInvoicesInRange.filter(
    (inv) => inv.paymentStatus === 'cancelled'
  );

  const filteredPurchases = purchases.filter((pur) => {
    const d = extractDateYMD(pur.date || pur.createdAt);
    return d >= fromDate && d <= toDate && matchesBranch(pur);
  });

  const filteredSalesReturns = salesReturns.filter((ret) => {
    const d = extractDateYMD(ret.date || ret.createdAt);
    return d >= fromDate && d <= toDate && matchesBranch(ret);
  });

  const filteredPurchaseReturns = purchaseReturns.filter((ret) => {
    const d = extractDateYMD(ret.date || ret.createdAt);
    return d >= fromDate && d <= toDate && matchesBranch(ret);
  });

  // 2. Build GSTR-1 Sections
  const b2b: Gstr1B2BRow[] = [];
  const b2cLarge: Gstr1B2CLargeRow[] = [];
  const b2cSmallMap: Record<string, Gstr1B2CSmallRow> = {};

  let nilRatedB2BIntra = 0;
  let nilRatedB2BInter = 0;
  let nilRatedB2CIntra = 0;
  let nilRatedB2CInter = 0;

  filteredInvoices.forEach((inv) => {
    const hasGstin = Boolean(inv.customerGstin && inv.customerGstin.trim().length >= 10);
    const custStateCode =
      inv.customerStateCode ||
      (inv.customerGstin && inv.customerGstin.trim().length >= 2
        ? inv.customerGstin.trim().substring(0, 2)
        : businessStateCode);
    const isInterState = Boolean(inv.isInterState || custStateCode !== businessStateCode);
    const posLabel = resolveStateDisplay(custStateCode, inv.isInterState ? 'Inter-State' : business.state);

    // Check nil-rated items
    inv.items.forEach((item) => {
      if ((item.gstRate || 0) === 0) {
        if (hasGstin) {
          if (isInterState) nilRatedB2BInter += item.taxableAmount || 0;
          else nilRatedB2BIntra += item.taxableAmount || 0;
        } else {
          if (isInterState) nilRatedB2CInter += item.taxableAmount || 0;
          else nilRatedB2CIntra += item.taxableAmount || 0;
        }
      }
    });

    // Primary dominant tax rate on invoice
    const primaryRate =
      inv.items.length > 0
        ? Math.max(...inv.items.map((it) => Number(it.gstRate || 0)))
        : 18;

    const totalTax = roundMoney((inv.cgstAmount || 0) + (inv.sgstAmount || 0) + (inv.igstAmount || 0));

    if (hasGstin) {
      b2b.push({
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
        invoiceDate: inv.invoiceDate || inv.createdAt,
        customerName: inv.customerName,
        customerGstin: (inv.customerGstin || '').trim().toUpperCase(),
        placeOfSupply: posLabel,
        stateCode: custStateCode,
        invoiceType: 'Regular B2B',
        reverseCharge: 'N',
        taxableValue: roundMoney(inv.taxableAmount),
        applicableTaxRate: primaryRate,
        cgstAmount: roundMoney(inv.cgstAmount),
        sgstAmount: roundMoney(inv.sgstAmount),
        igstAmount: roundMoney(inv.igstAmount),
        cessAmount: 0,
        totalTax,
        invoiceValue: roundMoney(inv.grandTotal),
      });
    } else if (isInterState && inv.grandTotal > b2cLargeThreshold) {
      b2cLarge.push({
        invoiceId: inv.id,
        invoiceNo: inv.invoiceNo,
        invoiceDate: inv.invoiceDate || inv.createdAt,
        customerName: inv.customerName,
        placeOfSupply: posLabel,
        taxRate: primaryRate,
        taxableValue: roundMoney(inv.taxableAmount),
        igstAmount: roundMoney(inv.igstAmount),
        cessAmount: 0,
        invoiceValue: roundMoney(inv.grandTotal),
      });
    } else {
      // Group B2CS by Place of Supply + Item GST Rate for statutory accuracy
      if (inv.items && inv.items.length > 0) {
        const seenInInvoice = new Set<string>();
        inv.items.forEach((item) => {
          const rate = Number(item.gstRate ?? 18);
          const key = `${posLabel}__${rate}`;
          if (!b2cSmallMap[key]) {
            b2cSmallMap[key] = {
              key,
              supplyType: isInterState ? 'Inter-State' : 'Intra-State',
              placeOfSupply: posLabel,
              taxRate: rate,
              invoiceCount: 0,
              taxableValue: 0,
              cgstAmount: 0,
              sgstAmount: 0,
              igstAmount: 0,
              cessAmount: 0,
              totalTax: 0,
              totalValue: 0,
            };
          }
          if (!seenInInvoice.has(key)) {
            b2cSmallMap[key].invoiceCount += 1;
            seenInInvoice.add(key);
          }
          const itemTax = (item.cgstAmount || 0) + (item.sgstAmount || 0) + (item.igstAmount || 0);
          b2cSmallMap[key].taxableValue = roundMoney(b2cSmallMap[key].taxableValue + (item.taxableAmount || 0));
          b2cSmallMap[key].cgstAmount = roundMoney(b2cSmallMap[key].cgstAmount + (item.cgstAmount || 0));
          b2cSmallMap[key].sgstAmount = roundMoney(b2cSmallMap[key].sgstAmount + (item.sgstAmount || 0));
          b2cSmallMap[key].igstAmount = roundMoney(b2cSmallMap[key].igstAmount + (item.igstAmount || 0));
          b2cSmallMap[key].totalTax = roundMoney(b2cSmallMap[key].totalTax + itemTax);
          b2cSmallMap[key].totalValue = roundMoney(b2cSmallMap[key].totalValue + (item.total || 0));
        });
      } else {
        const key = `${posLabel}__${primaryRate}`;
        if (!b2cSmallMap[key]) {
          b2cSmallMap[key] = {
            key,
            supplyType: isInterState ? 'Inter-State' : 'Intra-State',
            placeOfSupply: posLabel,
            taxRate: primaryRate,
            invoiceCount: 0,
            taxableValue: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            igstAmount: 0,
            cessAmount: 0,
            totalTax: 0,
            totalValue: 0,
          };
        }
        b2cSmallMap[key].invoiceCount += 1;
        b2cSmallMap[key].taxableValue = roundMoney(b2cSmallMap[key].taxableValue + inv.taxableAmount);
        b2cSmallMap[key].cgstAmount = roundMoney(b2cSmallMap[key].cgstAmount + inv.cgstAmount);
        b2cSmallMap[key].sgstAmount = roundMoney(b2cSmallMap[key].sgstAmount + inv.sgstAmount);
        b2cSmallMap[key].igstAmount = roundMoney(b2cSmallMap[key].igstAmount + inv.igstAmount);
        b2cSmallMap[key].totalTax = roundMoney(b2cSmallMap[key].totalTax + totalTax);
        b2cSmallMap[key].totalValue = roundMoney(b2cSmallMap[key].totalValue + inv.grandTotal);
      }
    }
  });

  const b2cSmall = Object.values(b2cSmallMap).sort((a, b) => b.taxRate - a.taxRate);

  // Credit / Debit Notes (Table 9B — strictly using exact stored return GST breakdown when available)
  const creditDebitNotes: Gstr1CdnrRow[] = filteredSalesReturns.map((ret, idx) => {
    const origInv = invoices.find(
      (i) => i.id === ret.invoiceId || i.invoiceNo === ret.invoiceNo
    );
    const isInter =
      typeof ret.isInterState === 'boolean' ? ret.isInterState : Boolean(origInv?.isInterState);
    const resolvedGstin = ret.customerGstin || origInv?.customerGstin || '';
    const hasGstin = Boolean(resolvedGstin && resolvedGstin.trim().length >= 10);

    const hasExactBreakdown =
      typeof ret.totalTaxableAmount === 'number' &&
      (typeof ret.cgstAmount === 'number' ||
        typeof ret.sgstAmount === 'number' ||
        typeof ret.igstAmount === 'number');

    let taxableVal: number;
    let cgst: number;
    let sgst: number;
    let igst: number;
    let totalTaxVal: number;
    let effectiveRate: number;

    if (hasExactBreakdown) {
      taxableVal = roundMoney(ret.totalTaxableAmount || 0);
      cgst = roundMoney(ret.cgstAmount || 0);
      sgst = roundMoney(ret.sgstAmount || 0);
      igst = roundMoney(ret.igstAmount || 0);
      totalTaxVal = roundMoney(
        typeof ret.totalTaxAmount === 'number' ? ret.totalTaxAmount : cgst + sgst + igst
      );
      effectiveRate =
        taxableVal > 0 ? roundMoney((totalTaxVal / taxableVal) * 100) : ret.items?.[0]?.taxRate || 0;
    } else {
      // Legacy fallback for older returns saved before exact breakdown fields existed
      const avgRate =
        ret.items && ret.items.length > 0 && typeof ret.items[0].taxRate === 'number'
          ? ret.items[0].taxRate
          : 0;
      taxableVal = avgRate > 0 ? roundMoney(ret.totalRefund / (1 + avgRate / 100)) : roundMoney(ret.totalRefund);
      totalTaxVal = roundMoney(ret.totalRefund - taxableVal);
      cgst = isInter ? 0 : roundMoney(totalTaxVal / 2);
      sgst = isInter ? 0 : roundMoney(totalTaxVal - cgst);
      igst = isInter ? totalTaxVal : 0;
      effectiveRate = avgRate;
    }

    return {
      noteId: ret.id,
      noteNumber: ret.returnNumber || `CN-${String(idx + 1).padStart(3, '0')}-${ret.id.slice(-4).toUpperCase()}`,
      noteDate: ret.date || ret.createdAt,
      noteType: 'C',
      partyType: hasGstin ? 'Registered (CDNR)' : 'Unregistered (CDNUR)',
      customerName: ret.customerName,
      customerGstin: resolvedGstin || 'URP',
      originalInvoiceNo: ret.invoiceNo || 'N/A',
      originalInvoiceDate: ret.originalInvoiceDate || origInv?.invoiceDate,
      taxRate: effectiveRate,
      taxableValue: taxableVal,
      cgstAmount: cgst,
      sgstAmount: sgst,
      igstAmount: igst,
      totalTax: totalTaxVal,
      noteValue: roundMoney(ret.totalRefund),
      reason: ret.reason || 'Sales Return',
    };
  });

  // Table 8: Nil-Rated, Exempted & Non-GST Supplies
  const nilExempt: Gstr1NilExemptRow[] = [
    {
      description: 'Inter-State supplies to registered persons',
      nilRated: roundMoney(nilRatedB2BInter),
      exempted: 0,
      nonGst: 0,
      total: roundMoney(nilRatedB2BInter),
    },
    {
      description: 'Intra-State supplies to registered persons',
      nilRated: roundMoney(nilRatedB2BIntra),
      exempted: 0,
      nonGst: 0,
      total: roundMoney(nilRatedB2BIntra),
    },
    {
      description: 'Inter-State supplies to unregistered persons',
      nilRated: roundMoney(nilRatedB2CInter),
      exempted: 0,
      nonGst: 0,
      total: roundMoney(nilRatedB2CInter),
    },
    {
      description: 'Intra-State supplies to unregistered persons',
      nilRated: roundMoney(nilRatedB2CIntra),
      exempted: 0,
      nonGst: 0,
      total: roundMoney(nilRatedB2CIntra),
    },
  ];

  // Table 13: Document Issued Summary
  const sortedInvNos = [...allInvoicesInRange]
    .map((i) => i.invoiceNo)
    .sort((a, b) => a.localeCompare(b));
  const documentSummary: Gstr1DocSummaryRow[] = [
    {
      natureOfDocument: 'Invoices for outward supply',
      srNoFrom: sortedInvNos[0] || `${business.invoiceSettings.invoicePrefix}001`,
      srNoTo: sortedInvNos[sortedInvNos.length - 1] || `${business.invoiceSettings.invoicePrefix}001`,
      totalNumber: allInvoicesInRange.length,
      cancelled: filteredCancelledInvoices.length,
      netIssued: filteredInvoices.length,
    },
    {
      natureOfDocument: 'Credit Notes (Sales Returns)',
      srNoFrom: creditDebitNotes[0]?.noteNumber || 'CN-001',
      srNoTo: creditDebitNotes[creditDebitNotes.length - 1]?.noteNumber || 'CN-001',
      totalNumber: creditDebitNotes.length,
      cancelled: 0,
      netIssued: creditDebitNotes.length,
    },
    {
      natureOfDocument: 'Debit Notes (Purchase Returns)',
      srNoFrom: filteredPurchaseReturns[0] ? `DN-001` : 'DN-000',
      srNoTo: filteredPurchaseReturns.length > 0 ? `DN-${String(filteredPurchaseReturns.length).padStart(3, '0')}` : 'DN-000',
      totalNumber: filteredPurchaseReturns.length,
      cancelled: 0,
      netIssued: filteredPurchaseReturns.length,
    },
  ];

  // GSTR-1 Aggregate Totals
  const grossTaxableValue = roundMoney(
    filteredInvoices.reduce((s, i) => s + (i.taxableAmount || 0), 0)
  );
  const grossCgst = roundMoney(filteredInvoices.reduce((s, i) => s + (i.cgstAmount || 0), 0));
  const grossSgst = roundMoney(filteredInvoices.reduce((s, i) => s + (i.sgstAmount || 0), 0));
  const grossIgst = roundMoney(filteredInvoices.reduce((s, i) => s + (i.igstAmount || 0), 0));

  const creditNoteTaxable = roundMoney(
    creditDebitNotes.reduce((s, c) => s + c.taxableValue, 0)
  );
  const creditNoteCgst = roundMoney(creditDebitNotes.reduce((s, c) => s + c.cgstAmount, 0));
  const creditNoteSgst = roundMoney(creditDebitNotes.reduce((s, c) => s + c.sgstAmount, 0));
  const creditNoteIgst = roundMoney(creditDebitNotes.reduce((s, c) => s + c.igstAmount, 0));

  const netTaxableValue = roundMoney(Math.max(0, grossTaxableValue - creditNoteTaxable));
  const netCgst = roundMoney(Math.max(0, grossCgst - creditNoteCgst));
  const netSgst = roundMoney(Math.max(0, grossSgst - creditNoteSgst));
  const netIgst = roundMoney(Math.max(0, grossIgst - creditNoteIgst));
  const netTotalTax = roundMoney(netCgst + netSgst + netIgst);
  const netInvoiceValue = roundMoney(netTaxableValue + netTotalTax);

  const gstr1: Gstr1SummaryReport = {
    b2b,
    b2cLarge,
    b2cSmall,
    creditDebitNotes,
    nilExempt,
    documentSummary,
    totals: {
      invoiceCount: filteredInvoices.length,
      b2bCount: b2b.length,
      b2cCount: filteredInvoices.length - b2b.length,
      creditNoteCount: creditDebitNotes.length,
      grossTaxableValue,
      creditNoteTaxable,
      netTaxableValue,
      grossCgst,
      grossSgst,
      grossIgst,
      creditNoteCgst,
      creditNoteSgst,
      creditNoteIgst,
      netCgst,
      netSgst,
      netIgst,
      netTotalTax,
      netInvoiceValue,
    },
  };

  // 3. HSN/SAC Summary (Table 12) - Outward (Combined + May 2025+ B2B & B2C split) & Inward
  const outwardHsnMap: Record<string, HsnSacSummaryRow> = {};
  const outwardHsnB2BMap: Record<string, HsnSacSummaryRow> = {};
  const outwardHsnB2CMap: Record<string, HsnSacSummaryRow> = {};

  filteredInvoices.forEach((inv) => {
    const hasGstin = Boolean(inv.customerGstin && inv.customerGstin.trim().length >= 10);
    inv.items.forEach((item) => {
      const hsn = (item.hsn || '9983').trim();
      const uqc =
        UQC_MAP[(item.unit || 'PCS').toUpperCase()] ||
        `${(item.unit || 'PCS').toUpperCase()}-UNITS`;
      const rate = Number(item.gstRate ?? 18);
      const key = `${hsn}__${rate}__${uqc}`;
      const itemTax = (item.cgstAmount || 0) + (item.sgstAmount || 0) + (item.igstAmount || 0);
      const itemTotal = item.total || (item.taxableAmount || 0) + itemTax;

      // Combined Outward
      if (!outwardHsnMap[key]) {
        outwardHsnMap[key] = {
          key,
          hsnCode: hsn,
          description: item.productName || 'Taxable Goods',
          uqc,
          gstRate: rate,
          totalQuantity: 0,
          totalValue: 0,
          taxableValue: 0,
          igstAmount: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          cessAmount: 0,
          totalTax: 0,
          transactionCount: 0,
          supplyCategory: 'Combined',
        };
      }
      outwardHsnMap[key].totalQuantity += item.quantity || 0;
      outwardHsnMap[key].taxableValue = roundMoney(
        outwardHsnMap[key].taxableValue + (item.taxableAmount || 0)
      );
      outwardHsnMap[key].cgstAmount = roundMoney(
        outwardHsnMap[key].cgstAmount + (item.cgstAmount || 0)
      );
      outwardHsnMap[key].sgstAmount = roundMoney(
        outwardHsnMap[key].sgstAmount + (item.sgstAmount || 0)
      );
      outwardHsnMap[key].igstAmount = roundMoney(
        outwardHsnMap[key].igstAmount + (item.igstAmount || 0)
      );
      outwardHsnMap[key].totalTax = roundMoney(outwardHsnMap[key].totalTax + itemTax);
      outwardHsnMap[key].totalValue = roundMoney(outwardHsnMap[key].totalValue + itemTotal);
      outwardHsnMap[key].transactionCount += 1;

      // May 2025+ Table 12 B2B vs B2C Split
      const targetSplitMap = hasGstin ? outwardHsnB2BMap : outwardHsnB2CMap;
      const splitCategory = hasGstin ? 'B2B' : 'B2C';
      if (!targetSplitMap[key]) {
        targetSplitMap[key] = {
          key: `${splitCategory}_${key}`,
          hsnCode: hsn,
          description: item.productName || 'Taxable Goods',
          uqc,
          gstRate: rate,
          totalQuantity: 0,
          totalValue: 0,
          taxableValue: 0,
          igstAmount: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          cessAmount: 0,
          totalTax: 0,
          transactionCount: 0,
          supplyCategory: splitCategory,
        };
      }
      targetSplitMap[key].totalQuantity += item.quantity || 0;
      targetSplitMap[key].taxableValue = roundMoney(
        targetSplitMap[key].taxableValue + (item.taxableAmount || 0)
      );
      targetSplitMap[key].cgstAmount = roundMoney(
        targetSplitMap[key].cgstAmount + (item.cgstAmount || 0)
      );
      targetSplitMap[key].sgstAmount = roundMoney(
        targetSplitMap[key].sgstAmount + (item.sgstAmount || 0)
      );
      targetSplitMap[key].igstAmount = roundMoney(
        targetSplitMap[key].igstAmount + (item.igstAmount || 0)
      );
      targetSplitMap[key].totalTax = roundMoney(targetSplitMap[key].totalTax + itemTax);
      targetSplitMap[key].totalValue = roundMoney(targetSplitMap[key].totalValue + itemTotal);
      targetSplitMap[key].transactionCount += 1;
    });
  });

  const inwardHsnMap: Record<string, HsnSacSummaryRow> = {};
  filteredPurchases.forEach((pur) => {
    const isInterPurchase = Boolean(
      pur.supplierGstin &&
        pur.supplierGstin.trim().length >= 2 &&
        pur.supplierGstin.trim().substring(0, 2) !== businessStateCode
    );
    pur.items.forEach((item, idx) => {
      const hsn = `PUR-${item.productId || idx + 1}`;
      const uqc =
        UQC_MAP[(item.unit || 'PCS').toUpperCase()] ||
        `${(item.unit || 'PCS').toUpperCase()}-UNITS`;
      const rate = Number(item.gstRate ?? 18);
      const key = `${item.productName}__${rate}`;
      const itemTaxable =
        item.taxableAmount !== undefined
          ? item.taxableAmount
          : roundMoney((item.purchasePrice || 0) * (item.quantity || 0));
      const itemTotalTax = roundMoney((itemTaxable * rate) / 100);
      const itemIgst = isInterPurchase ? itemTotalTax : 0;
      const itemCgst = isInterPurchase ? 0 : roundMoney(itemTotalTax / 2);
      const itemSgst = isInterPurchase ? 0 : roundMoney(itemTotalTax - itemCgst);

      if (!inwardHsnMap[key]) {
        inwardHsnMap[key] = {
          key,
          hsnCode: hsn.startsWith('PUR-prod_') ? '8504' : '6109',
          description: item.productName,
          uqc,
          gstRate: rate,
          totalQuantity: 0,
          totalValue: 0,
          taxableValue: 0,
          igstAmount: 0,
          cgstAmount: 0,
          sgstAmount: 0,
          cessAmount: 0,
          totalTax: 0,
          transactionCount: 0,
          supplyCategory: 'Inward',
        };
      }
      inwardHsnMap[key].totalQuantity += item.quantity || 0;
      inwardHsnMap[key].taxableValue = roundMoney(inwardHsnMap[key].taxableValue + itemTaxable);
      inwardHsnMap[key].igstAmount = roundMoney(inwardHsnMap[key].igstAmount + itemIgst);
      inwardHsnMap[key].cgstAmount = roundMoney(inwardHsnMap[key].cgstAmount + itemCgst);
      inwardHsnMap[key].sgstAmount = roundMoney(inwardHsnMap[key].sgstAmount + itemSgst);
      inwardHsnMap[key].totalTax = roundMoney(inwardHsnMap[key].totalTax + itemTotalTax);
      inwardHsnMap[key].totalValue = roundMoney(
        inwardHsnMap[key].totalValue + itemTaxable + itemTotalTax
      );
      inwardHsnMap[key].transactionCount += 1;
    });
  });

  const outwardHsnSummary = Object.values(outwardHsnMap).sort(
    (a, b) => b.taxableValue - a.taxableValue
  );
  const outwardHsnB2B = Object.values(outwardHsnB2BMap).sort(
    (a, b) => b.taxableValue - a.taxableValue
  );
  const outwardHsnB2C = Object.values(outwardHsnB2CMap).sort(
    (a, b) => b.taxableValue - a.taxableValue
  );
  const inwardHsnSummary = Object.values(inwardHsnMap).sort(
    (a, b) => b.taxableValue - a.taxableValue
  );

  // 4. GSTR-3B Computation
  const totalNilExemptOutward = roundMoney(
    nilRatedB2BInter + nilRatedB2BIntra + nilRatedB2CInter + nilRatedB2CIntra
  );

  const table31: Gstr3BTable31Row[] = [
    {
      code: '3.1(a)',
      natureOfSupplies:
        'Outward taxable supplies (other than zero rated, nil rated and exempted)',
      totalTaxableValue: roundMoney(Math.max(0, netTaxableValue - totalNilExemptOutward)),
      integratedTax: netIgst,
      centralTax: netCgst,
      stateUTTax: netSgst,
      cess: 0,
      totalTax: netTotalTax,
    },
    {
      code: '3.1(b)',
      natureOfSupplies: 'Outward taxable supplies (zero rated / exports)',
      totalTaxableValue: 0,
      integratedTax: 0,
      centralTax: 0,
      stateUTTax: 0,
      cess: 0,
      totalTax: 0,
    },
    {
      code: '3.1(c)',
      natureOfSupplies: 'Other outward supplies (Nil rated, exempted)',
      totalTaxableValue: totalNilExemptOutward,
      integratedTax: 0,
      centralTax: 0,
      stateUTTax: 0,
      cess: 0,
      totalTax: 0,
    },
    {
      code: '3.1(d)',
      natureOfSupplies: 'Inward supplies (liable to reverse charge - RCM)',
      totalTaxableValue: 0,
      integratedTax: 0,
      centralTax: 0,
      stateUTTax: 0,
      cess: 0,
      totalTax: 0,
    },
    {
      code: '3.1(e)',
      natureOfSupplies: 'Non-GST outward supplies',
      totalTaxableValue: 0,
      integratedTax: 0,
      centralTax: 0,
      stateUTTax: 0,
      cess: 0,
      totalTax: 0,
    },
  ];

  // Table 3.2: Inter-state supplies to unregistered persons
  const interStateUnregMap: Record<string, Gstr3BTable32Row> = {};
  filteredInvoices.forEach((inv) => {
    const hasGstin = Boolean(inv.customerGstin && inv.customerGstin.trim().length >= 10);
    const custStateCode = inv.customerStateCode || businessStateCode;
    const isInter = Boolean(inv.isInterState || custStateCode !== businessStateCode);
    if (!hasGstin && isInter) {
      const pos = resolveStateDisplay(custStateCode, 'Inter-State');
      if (!interStateUnregMap[pos]) {
        interStateUnregMap[pos] = {
          placeOfSupply: pos,
          unregisteredTaxableValue: 0,
          unregisteredIgst: 0,
          compositionTaxableValue: 0,
          compositionIgst: 0,
        };
      }
      interStateUnregMap[pos].unregisteredTaxableValue = roundMoney(
        interStateUnregMap[pos].unregisteredTaxableValue + (inv.taxableAmount || 0)
      );
      interStateUnregMap[pos].unregisteredIgst = roundMoney(
        interStateUnregMap[pos].unregisteredIgst + (inv.igstAmount || 0)
      );
    }
  });
  const table32 = Object.values(interStateUnregMap);

  // Table 4: Eligible ITC from Purchases & Reversals
  let grossItcIgst = 0;
  let grossItcCgst = 0;
  let grossItcSgst = 0;
  let reversedItcIgst = 0;
  let reversedItcCgst = 0;
  let reversedItcSgst = 0;
  let ineligibleItcIgst = 0;
  let ineligibleItcCgst = 0;
  let ineligibleItcSgst = 0;

  let availableCount = 0;
  let reviewCount = 0;
  let reversedCount = 0;
  let ineligibleCount = 0;

  filteredPurchases.forEach((pur) => {
    const status: ItcEligibilityStatus = itcStatuses[pur.id] || 'Available';
    const isInterPurchase = Boolean(
      pur.supplierGstin &&
        pur.supplierGstin.trim().length >= 2 &&
        pur.supplierGstin.trim().substring(0, 2) !== businessStateCode
    );
    const totalPurTax = roundMoney(pur.taxAmount || 0);
    const purIgst = isInterPurchase ? totalPurTax : 0;
    const purCgst = isInterPurchase ? 0 : roundMoney(totalPurTax / 2);
    const purSgst = isInterPurchase ? 0 : roundMoney(totalPurTax - purCgst);

    if (status === 'Available' || status === 'Not Marked') {
      availableCount += 1;
      grossItcIgst = roundMoney(grossItcIgst + purIgst);
      grossItcCgst = roundMoney(grossItcCgst + purCgst);
      grossItcSgst = roundMoney(grossItcSgst + purSgst);
    } else if (status === 'Review Required') {
      reviewCount += 1;
    } else if (status === 'Reversed') {
      reversedCount += 1;
      grossItcIgst = roundMoney(grossItcIgst + purIgst);
      grossItcCgst = roundMoney(grossItcCgst + purCgst);
      grossItcSgst = roundMoney(grossItcSgst + purSgst);
      reversedItcIgst = roundMoney(reversedItcIgst + purIgst);
      reversedItcCgst = roundMoney(reversedItcCgst + purCgst);
      reversedItcSgst = roundMoney(reversedItcSgst + purSgst);
    } else if (status === 'Ineligible') {
      ineligibleCount += 1;
      ineligibleItcIgst = roundMoney(ineligibleItcIgst + purIgst);
      ineligibleItcCgst = roundMoney(ineligibleItcCgst + purCgst);
      ineligibleItcSgst = roundMoney(ineligibleItcSgst + purSgst);
    }
  });

  // Also add purchase returns to ITC Reversed
  filteredPurchaseReturns.forEach((pRet) => {
    const estTax = roundMoney(pRet.totalRefund * 0.1525);
    reversedItcCgst = roundMoney(reversedItcCgst + estTax / 2);
    reversedItcSgst = roundMoney(reversedItcSgst + estTax / 2);
  });

  const netItcIgst = roundMoney(Math.max(0, grossItcIgst - reversedItcIgst));
  const netItcCgst = roundMoney(Math.max(0, grossItcCgst - reversedItcCgst));
  const netItcSgst = roundMoney(Math.max(0, grossItcSgst - reversedItcSgst));
  const totalEligibleItc = roundMoney(netItcIgst + netItcCgst + netItcSgst);
  const reversedItcTotal = roundMoney(reversedItcIgst + reversedItcCgst + reversedItcSgst);

  const table4: Gstr3BTable4ItcRow[] = [
    {
      section: '4(A)(5)',
      description: 'All other ITC (Inward B2B domestic purchases)',
      integratedTax: grossItcIgst,
      centralTax: grossItcCgst,
      stateUTTax: grossItcSgst,
      cess: 0,
      totalItc: roundMoney(grossItcIgst + grossItcCgst + grossItcSgst),
    },
    {
      section: '4(B)(2)',
      description: 'ITC Reversed (Purchase returns, debit notes & Rule 42/43 reversals)',
      integratedTax: reversedItcIgst,
      centralTax: reversedItcCgst,
      stateUTTax: reversedItcSgst,
      cess: 0,
      totalItc: reversedItcTotal,
    },
    {
      section: '4(C)',
      description: 'Net ITC Available [4(A) - 4(B)]',
      integratedTax: netItcIgst,
      centralTax: netItcCgst,
      stateUTTax: netItcSgst,
      cess: 0,
      totalItc: totalEligibleItc,
    },
    {
      section: '4(D)(1)',
      description: 'Ineligible ITC under Section 17(5)',
      integratedTax: ineligibleItcIgst,
      centralTax: ineligibleItcCgst,
      stateUTTax: ineligibleItcSgst,
      cess: 0,
      totalItc: roundMoney(ineligibleItcIgst + ineligibleItcCgst + ineligibleItcSgst),
    },
  ];

  // Table 6.1: Statutory GST Set-Off Calculation (IGST -> IGST, CGST, SGST; CGST -> CGST, IGST; SGST -> SGST, IGST)
  let remIgstItc = netItcIgst;
  let remCgstItc = netItcCgst;
  let remSgstItc = netItcSgst;

  // Step 1: Offset IGST Output Liability
  const igstUsedForIgst = roundMoney(Math.min(netIgst, remIgstItc));
  remIgstItc = roundMoney(remIgstItc - igstUsedForIgst);
  let remIgstLiability = roundMoney(netIgst - igstUsedForIgst);

  // Step 2: Offset CGST Output Liability (using remaining IGST first, then CGST ITC)
  const igstUsedForCgst = roundMoney(Math.min(remIgstLiability === 0 ? netCgst : 0, remIgstItc));
  remIgstItc = roundMoney(remIgstItc - igstUsedForCgst);
  let remCgstLiability = roundMoney(netCgst - igstUsedForCgst);

  const cgstUsedForCgst = roundMoney(Math.min(remCgstLiability, remCgstItc));
  remCgstItc = roundMoney(remCgstItc - cgstUsedForCgst);
  remCgstLiability = roundMoney(remCgstLiability - cgstUsedForCgst);

  // If IGST liability still left, CGST ITC can offset IGST
  const cgstUsedForIgst = roundMoney(Math.min(remIgstLiability, remCgstItc));
  remCgstItc = roundMoney(remCgstItc - cgstUsedForIgst);
  remIgstLiability = roundMoney(remIgstLiability - cgstUsedForIgst);

  // Step 3: Offset SGST Output Liability (using remaining IGST first, then SGST ITC)
  const igstUsedForSgst = roundMoney(Math.min(netSgst, remIgstItc));
  remIgstItc = roundMoney(remIgstItc - igstUsedForSgst);
  let remSgstLiability = roundMoney(netSgst - igstUsedForSgst);

  const sgstUsedForSgst = roundMoney(Math.min(remSgstLiability, remSgstItc));
  remSgstItc = roundMoney(remSgstItc - sgstUsedForSgst);
  remSgstLiability = roundMoney(remSgstLiability - sgstUsedForSgst);

  // If IGST liability still left, SGST ITC can offset IGST
  const sgstUsedForIgst = roundMoney(Math.min(remIgstLiability, remSgstItc));
  remSgstItc = roundMoney(remSgstItc - sgstUsedForIgst);
  remIgstLiability = roundMoney(remIgstLiability - sgstUsedForIgst);

  const table61: Gstr3BTaxPaymentRow[] = [
    {
      taxHead: 'Integrated Tax (IGST)',
      grossOutputTax: grossIgst,
      lessCreditNoteAdjustment: creditNoteIgst,
      netOutputTaxPayable: netIgst,
      itcUtilizedIgst: igstUsedForIgst,
      itcUtilizedCgst: cgstUsedForIgst,
      itcUtilizedSgst: sgstUsedForIgst,
      totalItcUtilized: roundMoney(igstUsedForIgst + cgstUsedForIgst + sgstUsedForIgst),
      netTaxPayableInCash: remIgstLiability,
      remainingItcCarryForward: remIgstItc,
    },
    {
      taxHead: 'Central Tax (CGST)',
      grossOutputTax: grossCgst,
      lessCreditNoteAdjustment: creditNoteCgst,
      netOutputTaxPayable: netCgst,
      itcUtilizedIgst: igstUsedForCgst,
      itcUtilizedCgst: cgstUsedForCgst,
      itcUtilizedSgst: 0,
      totalItcUtilized: roundMoney(igstUsedForCgst + cgstUsedForCgst),
      netTaxPayableInCash: remCgstLiability,
      remainingItcCarryForward: remCgstItc,
    },
    {
      taxHead: 'State/UT Tax (SGST)',
      grossOutputTax: grossSgst,
      lessCreditNoteAdjustment: creditNoteSgst,
      netOutputTaxPayable: netSgst,
      itcUtilizedIgst: igstUsedForSgst,
      itcUtilizedCgst: 0,
      itcUtilizedSgst: sgstUsedForSgst,
      totalItcUtilized: roundMoney(igstUsedForSgst + sgstUsedForSgst),
      netTaxPayableInCash: remSgstLiability,
      remainingItcCarryForward: remSgstItc,
    },
  ];

  const totalNetCashLiability = roundMoney(
    remIgstLiability + remCgstLiability + remSgstLiability
  );
  const totalItcCarryForward = roundMoney(remIgstItc + remCgstItc + remSgstItc);

  const gstr3b: Gstr3BSummaryReport = {
    table31,
    table32,
    table4,
    table61,
    purchaseReconciliationStats: {
      totalBills: filteredPurchases.length,
      availableCount,
      reviewCount,
      reversedCount,
      ineligibleCount,
    },
    totals: {
      outputTaxableValue: netTaxableValue,
      outputIgst: netIgst,
      outputCgst: netCgst,
      outputSgst: netSgst,
      totalOutputTax: netTotalTax,
      eligibleItcIgst: netItcIgst,
      eligibleItcCgst: netItcCgst,
      eligibleItcSgst: netItcSgst,
      totalEligibleItc,
      reversedItcTotal,
      netCashPayableIgst: remIgstLiability,
      netCashPayableCgst: remCgstLiability,
      netCashPayableSgst: remSgstLiability,
      totalNetCashLiability,
      totalItcCarryForward,
    },
  };

  // 5. Tax Rate-wise Summary Report (0%, 3%, 5%, 12%, 18%, 28%)
  const slabMap: Record<number, TaxRateSummaryRow> = {};
  STANDARD_GST_RATES.forEach((rate) => {
    slabMap[rate] = {
      gstRate: rate,
      rateLabel: rate === 0 ? '0% (Nil / Exempt)' : `${rate}% GST Slab`,
      outwardInvoiceCount: 0,
      outwardGrossAmount: 0,
      outwardDiscount: 0,
      outwardTaxableValue: 0,
      outwardCgst: 0,
      outwardSgst: 0,
      outwardIgst: 0,
      outwardTotalTax: 0,
      outwardInvoiceValue: 0,
      inwardBillCount: 0,
      inwardTaxableValue: 0,
      inwardCgst: 0,
      inwardSgst: 0,
      inwardIgst: 0,
      inwardTotalItc: 0,
      inwardTotalValue: 0,
      netTaxPayableForSlab: 0,
    };
  });

  filteredInvoices.forEach((inv) => {
    const seenRates = new Set<number>();
    inv.items.forEach((item) => {
      const rate = Number(item.gstRate ?? 18);
      if (!slabMap[rate]) {
        slabMap[rate] = {
          gstRate: rate,
          rateLabel: `${rate}% GST Slab`,
          outwardInvoiceCount: 0,
          outwardGrossAmount: 0,
          outwardDiscount: 0,
          outwardTaxableValue: 0,
          outwardCgst: 0,
          outwardSgst: 0,
          outwardIgst: 0,
          outwardTotalTax: 0,
          outwardInvoiceValue: 0,
          inwardBillCount: 0,
          inwardTaxableValue: 0,
          inwardCgst: 0,
          inwardSgst: 0,
          inwardIgst: 0,
          inwardTotalItc: 0,
          inwardTotalValue: 0,
          netTaxPayableForSlab: 0,
        };
      }
      if (!seenRates.has(rate)) {
        slabMap[rate].outwardInvoiceCount += 1;
        seenRates.add(rate);
      }
      const gross = roundMoney((item.price || 0) * (item.quantity || 0));
      const disc = roundMoney(item.discountAmount || 0);
      const txVal = roundMoney(item.taxableAmount || 0);
      const cgst = roundMoney(item.cgstAmount || 0);
      const sgst = roundMoney(item.sgstAmount || 0);
      const igst = roundMoney(item.igstAmount || 0);
      const totTax = roundMoney(cgst + sgst + igst);

      slabMap[rate].outwardGrossAmount = roundMoney(slabMap[rate].outwardGrossAmount + gross);
      slabMap[rate].outwardDiscount = roundMoney(slabMap[rate].outwardDiscount + disc);
      slabMap[rate].outwardTaxableValue = roundMoney(slabMap[rate].outwardTaxableValue + txVal);
      slabMap[rate].outwardCgst = roundMoney(slabMap[rate].outwardCgst + cgst);
      slabMap[rate].outwardSgst = roundMoney(slabMap[rate].outwardSgst + sgst);
      slabMap[rate].outwardIgst = roundMoney(slabMap[rate].outwardIgst + igst);
      slabMap[rate].outwardTotalTax = roundMoney(slabMap[rate].outwardTotalTax + totTax);
      slabMap[rate].outwardInvoiceValue = roundMoney(
        slabMap[rate].outwardInvoiceValue + (item.total || txVal + totTax)
      );
    });
  });

  filteredPurchases.forEach((pur) => {
    const status: ItcEligibilityStatus = itcStatuses[pur.id] || 'Available';
    const isEligibleItc = status === 'Available' || status === 'Not Marked';
    const isInterPurchase = Boolean(
      pur.supplierGstin &&
        pur.supplierGstin.trim().length >= 2 &&
        pur.supplierGstin.trim().substring(0, 2) !== businessStateCode
    );
    const seenPurRates = new Set<number>();
    pur.items.forEach((item) => {
      const rate = Number(item.gstRate ?? 18);
      if (!slabMap[rate]) {
        slabMap[rate] = {
          gstRate: rate,
          rateLabel: `${rate}% GST Slab`,
          outwardInvoiceCount: 0,
          outwardGrossAmount: 0,
          outwardDiscount: 0,
          outwardTaxableValue: 0,
          outwardCgst: 0,
          outwardSgst: 0,
          outwardIgst: 0,
          outwardTotalTax: 0,
          outwardInvoiceValue: 0,
          inwardBillCount: 0,
          inwardTaxableValue: 0,
          inwardCgst: 0,
          inwardSgst: 0,
          inwardIgst: 0,
          inwardTotalItc: 0,
          inwardTotalValue: 0,
          netTaxPayableForSlab: 0,
        };
      }
      if (!seenPurRates.has(rate)) {
        slabMap[rate].inwardBillCount += 1;
        seenPurRates.add(rate);
      }
      const txVal =
        item.taxableAmount !== undefined
          ? item.taxableAmount
          : roundMoney((item.purchasePrice || 0) * (item.quantity || 0));
      const totTax = roundMoney((txVal * rate) / 100);
      const igst = isInterPurchase ? totTax : 0;
      const cgst = isInterPurchase ? 0 : roundMoney(totTax / 2);
      const sgst = isInterPurchase ? 0 : roundMoney(totTax - cgst);

      slabMap[rate].inwardTaxableValue = roundMoney(slabMap[rate].inwardTaxableValue + txVal);
      if (isEligibleItc) {
        slabMap[rate].inwardCgst = roundMoney(slabMap[rate].inwardCgst + cgst);
        slabMap[rate].inwardSgst = roundMoney(slabMap[rate].inwardSgst + sgst);
        slabMap[rate].inwardIgst = roundMoney(slabMap[rate].inwardIgst + igst);
        slabMap[rate].inwardTotalItc = roundMoney(slabMap[rate].inwardTotalItc + totTax);
      }
      slabMap[rate].inwardTotalValue = roundMoney(
        slabMap[rate].inwardTotalValue + txVal + totTax
      );
    });
  });

  const taxRateSummary = Object.values(slabMap)
    .map((row) => ({
      ...row,
      netTaxPayableForSlab: roundMoney(row.outwardTotalTax - row.inwardTotalItc),
    }))
    .sort((a, b) => a.gstRate - b.gstRate);

  return {
    fromDate,
    toDate,
    branchId,
    b2cLargeThreshold,
    generatedAt: new Date().toISOString(),
    filteredInvoices,
    filteredCancelledInvoices,
    filteredPurchases,
    filteredSalesReturns,
    filteredPurchaseReturns,
    gstr1,
    gstr3b,
    outwardHsnSummary,
    outwardHsnB2B,
    outwardHsnB2C,
    inwardHsnSummary,
    taxRateSummary,
  };
}

/**
 * Generates a CA/Accountant-Ready CSV string for a specific GST schedule or the complete pack.
 */
export function buildGstReportCsv(
  pack: ComprehensiveGstReportPack,
  business: Business,
  section: 'GSTR-1' | 'GSTR-3B' | 'HSN-SAC' | 'TAX-RATE' | 'FULL-CA-PACK'
): string {
  const lines: string[] = [];
  const esc = (v: string | number | undefined) =>
    `"${String(v ?? '').replace(/"/g, '""')}"`;

  lines.push(
    `SHOPMATE BUSINESS (VYAPARISE) — STATUTORY GST FILING & CA REVIEW PACK`
  );
  lines.push(
    `Business Name,${esc(business.name)},GSTIN,${esc(business.gstin || 'Unregistered')},State,${esc(
      resolveStateDisplay(business.stateCode, business.state)
    )}`
  );
  lines.push(
    `Filing Period From,${esc(pack.fromDate)},To,${esc(pack.toDate)},Generated On,${esc(
      formatDate(pack.generatedAt, true)
    )}`
  );
  lines.push('');

  if (section === 'GSTR-1' || section === 'FULL-CA-PACK') {
    lines.push('=== SCHEDULE 1: GSTR-1 TABLE 4A/4B — B2B INVOICES (REGISTERED BUYERS) ===');
    lines.push(
      'GSTIN/UIN of Recipient,Receiver Name,Invoice Number,Invoice Date,Invoice Value,Place Of Supply,Reverse Charge,Invoice Type,Rate (%),Taxable Value,IGST Amount,CGST Amount,SGST Amount,Cess Amount'
    );
    pack.gstr1.b2b.forEach((r) => {
      lines.push(
        [
          esc(r.customerGstin),
          esc(r.customerName),
          esc(r.invoiceNo),
          esc(formatDate(r.invoiceDate)),
          r.invoiceValue.toFixed(2),
          esc(r.placeOfSupply),
          esc(r.reverseCharge),
          esc(r.invoiceType),
          r.applicableTaxRate.toFixed(2),
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.cessAmount.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 2: GSTR-1 TABLE 5A — B2C LARGE INVOICES (> INR 2,50,000 INTER-STATE) ===');
    lines.push(
      'Invoice Number,Invoice Date,Customer Name,Place Of Supply,Rate (%),Taxable Value,IGST Amount,Invoice Value'
    );
    pack.gstr1.b2cLarge.forEach((r) => {
      lines.push(
        [
          esc(r.invoiceNo),
          esc(formatDate(r.invoiceDate)),
          esc(r.customerName),
          esc(r.placeOfSupply),
          r.taxRate.toFixed(2),
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.invoiceValue.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 3: GSTR-1 TABLE 7 — B2C SMALL (B2CS) CONSOLIDATED SUMMARY ===');
    lines.push(
      'Supply Type,Place Of Supply,Rate (%),Bills Count,Taxable Value,IGST Amount,CGST Amount,SGST Amount,Total Tax,Total Invoice Value'
    );
    pack.gstr1.b2cSmall.forEach((r) => {
      lines.push(
        [
          esc(r.supplyType),
          esc(r.placeOfSupply),
          r.taxRate.toFixed(2),
          r.invoiceCount,
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.totalTax.toFixed(2),
          r.totalValue.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 4: GSTR-1 TABLE 9B — CREDIT / DEBIT NOTES (SALES RETURNS) ===');
    lines.push(
      'Note Number,Note Date,Note Type,Party Category,Customer Name,Customer GSTIN,Original Invoice No,Rate (%),Taxable Value,IGST,CGST,SGST,Note Value,Reason'
    );
    pack.gstr1.creditDebitNotes.forEach((r) => {
      lines.push(
        [
          esc(r.noteNumber),
          esc(formatDate(r.noteDate)),
          esc(r.noteType),
          esc(r.partyType),
          esc(r.customerName),
          esc(r.customerGstin),
          esc(r.originalInvoiceNo),
          r.taxRate.toFixed(2),
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.noteValue.toFixed(2),
          esc(r.reason),
        ].join(',')
      );
    });
    lines.push('');
  }

  if (section === 'GSTR-3B' || section === 'FULL-CA-PACK') {
    lines.push('=== SCHEDULE 5: GSTR-3B TABLE 3.1 — OUTWARD & REVERSE CHARGE SUPPLIES ===');
    lines.push(
      'Section Code,Nature of Supplies,Total Taxable Value,Integrated Tax (IGST),Central Tax (CGST),State/UT Tax (SGST),Cess,Total Tax'
    );
    pack.gstr3b.table31.forEach((r) => {
      lines.push(
        [
          esc(r.code),
          esc(r.natureOfSupplies),
          r.totalTaxableValue.toFixed(2),
          r.integratedTax.toFixed(2),
          r.centralTax.toFixed(2),
          r.stateUTTax.toFixed(2),
          r.cess.toFixed(2),
          r.totalTax.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 6: GSTR-3B TABLE 4 — ELIGIBLE INPUT TAX CREDIT (ITC) ===');
    lines.push(
      'Section,Description,Integrated Tax (IGST),Central Tax (CGST),State/UT Tax (SGST),Cess,Total ITC'
    );
    pack.gstr3b.table4.forEach((r) => {
      lines.push(
        [
          esc(r.section),
          esc(r.description),
          r.integratedTax.toFixed(2),
          r.centralTax.toFixed(2),
          r.stateUTTax.toFixed(2),
          r.cess.toFixed(2),
          r.totalItc.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 7: GSTR-3B TABLE 6.1 — PAYMENT OF TAX & ITC SET-OFF ===');
    lines.push(
      'Tax Head,Gross Output Tax,Credit Note Adj,Net Output Tax,ITC Used (IGST),ITC Used (CGST),ITC Used (SGST),Total ITC Utilized,Net Cash Payable,ITC Carry Forward'
    );
    pack.gstr3b.table61.forEach((r) => {
      lines.push(
        [
          esc(r.taxHead),
          r.grossOutputTax.toFixed(2),
          r.lessCreditNoteAdjustment.toFixed(2),
          r.netOutputTaxPayable.toFixed(2),
          r.itcUtilizedIgst.toFixed(2),
          r.itcUtilizedCgst.toFixed(2),
          r.itcUtilizedSgst.toFixed(2),
          r.totalItcUtilized.toFixed(2),
          r.netTaxPayableInCash.toFixed(2),
          r.remainingItcCarryForward.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');
  }

  if (section === 'HSN-SAC' || section === 'FULL-CA-PACK') {
    lines.push('=== SCHEDULE 8: GSTR-1 TABLE 12 — HSN/SAC SUMMARY (OUTWARD SUPPLIES) ===');
    lines.push(
      'HSN/SAC Code,Description,UQC,Total Quantity,Tax Rate (%),Taxable Value,IGST Amount,CGST Amount,SGST Amount,Cess Amount,Total Tax,Total Invoice Value'
    );
    pack.outwardHsnSummary.forEach((r) => {
      lines.push(
        [
          esc(r.hsnCode),
          esc(r.description),
          esc(r.uqc),
          r.totalQuantity,
          r.gstRate.toFixed(2),
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.cessAmount.toFixed(2),
          r.totalTax.toFixed(2),
          r.totalValue.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');

    lines.push('=== SCHEDULE 9: INWARD PURCHASES HSN/SAC SUMMARY ===');
    lines.push(
      'HSN/SAC Code,Description,UQC,Total Quantity,Tax Rate (%),Taxable Value,IGST Amount,CGST Amount,SGST Amount,Total ITC,Total Value'
    );
    pack.inwardHsnSummary.forEach((r) => {
      lines.push(
        [
          esc(r.hsnCode),
          esc(r.description),
          esc(r.uqc),
          r.totalQuantity,
          r.gstRate.toFixed(2),
          r.taxableValue.toFixed(2),
          r.igstAmount.toFixed(2),
          r.cgstAmount.toFixed(2),
          r.sgstAmount.toFixed(2),
          r.totalTax.toFixed(2),
          r.totalValue.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');
  }

  if (section === 'TAX-RATE' || section === 'FULL-CA-PACK') {
    lines.push('=== SCHEDULE 10: TAX RATE-WISE SLAB SUMMARY (OUTWARD VS INWARD) ===');
    lines.push(
      'GST Rate Slab,Sales Bills,Outward Gross,Outward Discount,Outward Taxable,Outward CGST,Outward SGST,Outward IGST,Outward Total Tax,Outward Value,Purchase Bills,Inward Taxable,Inward Total ITC,Net GST Liability'
    );
    pack.taxRateSummary.forEach((r) => {
      lines.push(
        [
          esc(r.rateLabel),
          r.outwardInvoiceCount,
          r.outwardGrossAmount.toFixed(2),
          r.outwardDiscount.toFixed(2),
          r.outwardTaxableValue.toFixed(2),
          r.outwardCgst.toFixed(2),
          r.outwardSgst.toFixed(2),
          r.outwardIgst.toFixed(2),
          r.outwardTotalTax.toFixed(2),
          r.outwardInvoiceValue.toFixed(2),
          r.inwardBillCount,
          r.inwardTaxableValue.toFixed(2),
          r.inwardTotalItc.toFixed(2),
          r.netTaxPayableForSlab.toFixed(2),
        ].join(',')
      );
    });
    lines.push('');
  }

  return '\uFEFF' + lines.join('\n');
}

/**
 * Triggers a browser download of a CSV string.
 */
export function downloadCsvFile(csvContent: string, filename: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
