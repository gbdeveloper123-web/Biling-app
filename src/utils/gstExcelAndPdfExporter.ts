import JSZip from 'jszip';
import { Business } from '../types';
import { ComprehensiveGstReportPack, ItcEligibilityStatus } from './gstReportEngine';
import { formatCurrency, formatDate } from './formatters';

export type GstPdfReportKind =
  | 'CA_STATUTORY'
  | 'GST_SUMMARY'
  | 'GSTR_3B_SUMMARY'
  | 'ITC_RECONCILIATION'
  | 'HSN_SAC_SUMMARY'
  | 'TAX_RATE_SUMMARY';

export interface WorksheetData {
  name: string;
  rows: Array<Array<string | number | null | undefined>>;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(colIdx: number): string {
  let temp = colIdx + 1;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter;
}

function buildWorksheetXml(rows: Array<Array<string | number | null | undefined>>): string {
  const sheetRowsXml: string[] = [];

  rows.forEach((row, rIdx) => {
    const rowNum = rIdx + 1;
    const isHeaderRow = rIdx === 0 || rIdx === 4;
    const cellsXml: string[] = [];

    row.forEach((cellVal, cIdx) => {
      const ref = `${colIndexToLetter(cIdx)}${rowNum}`;
      if (cellVal === null || cellVal === undefined || cellVal === '') {
        cellsXml.push(`<c r="${ref}" t="inlineStr"><is><t></t></is></c>`);
      } else if (typeof cellVal === 'number' && Number.isFinite(cellVal)) {
        const styleAttr = isHeaderRow ? ' s="1"' : ' s="2"';
        cellsXml.push(`<c r="${ref}"${styleAttr}><v>${Number(cellVal.toFixed(2))}</v></c>`);
      } else {
        const styleAttr = isHeaderRow ? ' s="1"' : '';
        cellsXml.push(
          `<c r="${ref}" t="inlineStr"${styleAttr}><is><t>${escapeXml(String(cellVal))}</t></is></c>`
        );
      }
    });

    sheetRowsXml.push(`<row r="${rowNum}">${cellsXml.join('')}</row>`);
  });

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${sheetRowsXml.join('\n    ')}
  </sheetData>
</worksheet>`;
}

/**
 * Generates a real OpenXML .xlsx Multi-Sheet Workbook containing all 12 GST schedules.
 */
export async function buildMultiSheetGstExcelBlob(params: {
  reportPack: ComprehensiveGstReportPack;
  business: Business;
  branchScopeLabel: string;
  financialYear: string;
  fromDate: string;
  toDate: string;
  itcStatuses: Record<string, ItcEligibilityStatus>;
  reconciliationRows: Array<{
    purchaseNo: string;
    supplierName: string;
    supplierGstin: string;
    billDate: string;
    registerTaxable: number;
    registerTax: number;
    gstr2bTaxable: number | null;
    gstr2bTax: number | null;
    matchStatus: string;
    itcClassification?: string;
  }>;
}): Promise<Blob> {
  const {
    reportPack,
    business,
    branchScopeLabel,
    financialYear,
    fromDate,
    toDate,
    itcStatuses,
    reconciliationRows,
  } = params;

  const metaHeader = (sheetTitle: string): Array<Array<string | number>> => [
    [`VYAPARRISE — ${sheetTitle}`],
    [
      'Company Name',
      business.name || 'Merchant Store',
      'GSTIN',
      business.gstin || 'Unregistered',
      'Branch Scope',
      branchScopeLabel,
    ],
    [
      'Financial Year',
      financialYear,
      'Period From',
      fromDate,
      'Period To',
      toDate,
      'Generated At',
      new Date().toISOString(),
    ],
    [],
  ];

  // 1. GST Overview
  const overviewSheet: WorksheetData = {
    name: 'GST Overview',
    rows: [
      ...metaHeader('GST Overview & Executive Summary'),
      ['Metric / Schedule', 'Record Count', 'Taxable Value (INR)', 'CGST (INR)', 'SGST (INR)', 'IGST (INR)', 'Total Tax / Value (INR)'],
      [
        '1. Output GST Liability (Net of Credit Notes)',
        reportPack.gstr1.totals.invoiceCount,
        reportPack.gstr1.totals.netTaxableValue,
        reportPack.gstr1.totals.netCgst,
        reportPack.gstr1.totals.netSgst,
        reportPack.gstr1.totals.netIgst,
        reportPack.gstr1.totals.netTotalTax,
      ],
      [
        '2. Eligible Input Tax Credit (Table 4C)',
        reportPack.filteredPurchases.length,
        reportPack.filteredPurchases.reduce(
          (acc, p) => acc + (p.taxableAmount !== undefined ? p.taxableAmount : p.grandTotal - p.taxAmount),
          0
        ),
        reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.centralTax || 0,
        reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.stateUTTax || 0,
        reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.integratedTax || 0,
        reportPack.gstr3b.totals.totalEligibleItc,
      ],
      [
        '3. Estimated Net Cash GST Payable (Table 6.1)',
        reportPack.gstr1.totals.invoiceCount,
        reportPack.gstr1.totals.netTaxableValue,
        reportPack.gstr3b.table61.find((r) => r.taxHead.includes('CGST'))?.netTaxPayableInCash || 0,
        reportPack.gstr3b.table61.find((r) => r.taxHead.includes('SGST'))?.netTaxPayableInCash || 0,
        reportPack.gstr3b.table61.find((r) => r.taxHead.includes('IGST'))?.netTaxPayableInCash || 0,
        reportPack.gstr3b.totals.totalNetCashLiability,
      ],
      [
        '4. Sales Returns / Credit Notes',
        reportPack.gstr1.totals.creditNoteCount,
        reportPack.gstr1.totals.creditNoteTaxable,
        reportPack.gstr1.totals.creditNoteCgst,
        reportPack.gstr1.totals.creditNoteSgst,
        reportPack.gstr1.totals.creditNoteIgst,
        reportPack.gstr1.totals.creditNoteCgst +
          reportPack.gstr1.totals.creditNoteSgst +
          reportPack.gstr1.totals.creditNoteIgst,
      ],
    ],
  };

  // 2. GSTR-1 B2B
  const b2bSheet: WorksheetData = {
    name: 'GSTR-1 B2B',
    rows: [
      ...metaHeader('GSTR-1 Table 4A/4B — B2B Registered Invoices'),
      [
        'Invoice Number',
        'Invoice Date',
        'Customer Name',
        'Recipient GSTIN',
        'Place of Supply',
        'Supply Type',
        'GST Rate (%)',
        'Taxable Value',
        'CGST',
        'SGST',
        'IGST',
        'Total Invoice Value',
      ],
      ...reportPack.gstr1.b2b.map((r) => [
        r.invoiceNo,
        r.invoiceDate,
        r.customerName,
        r.customerGstin,
        r.placeOfSupply,
        r.igstAmount > 0 ? 'Inter-State' : 'Intra-State',
        r.applicableTaxRate,
        r.taxableValue,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.invoiceValue,
      ]),
    ],
  };

  // 3. GSTR-1 B2C Large
  const b2clSheet: WorksheetData = {
    name: 'GSTR-1 B2C Large',
    rows: [
      ...metaHeader(`GSTR-1 Table 5A — B2C Large (Inter-State > ${reportPack.b2cLargeThreshold || 100000})`),
      [
        'Invoice Number',
        'Invoice Date',
        'Customer Name',
        'Place of Supply',
        'GST Rate (%)',
        'Taxable Value',
        'IGST',
        'Total Invoice Value',
      ],
      ...reportPack.gstr1.b2cLarge.map((r) => [
        r.invoiceNo,
        r.invoiceDate,
        r.customerName,
        r.placeOfSupply,
        r.taxRate,
        r.taxableValue,
        r.igstAmount,
        r.invoiceValue,
      ]),
    ],
  };

  // 4. GSTR-1 B2C Small
  const b2csSheet: WorksheetData = {
    name: 'GSTR-1 B2C Small',
    rows: [
      ...metaHeader('GSTR-1 Table 7 — B2C Small State & Rate Summary'),
      [
        'Place of Supply',
        'Supply Type',
        'GST Rate (%)',
        'Invoice Count',
        'Taxable Value',
        'CGST',
        'SGST',
        'IGST',
        'Total Value',
      ],
      ...reportPack.gstr1.b2cSmall.map((r) => [
        r.placeOfSupply,
        r.supplyType,
        r.taxRate,
        r.invoiceCount,
        r.taxableValue,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.totalValue,
      ]),
    ],
  };

  // 5. Credit / Debit Notes
  const cdnrSheet: WorksheetData = {
    name: 'Credit Debit Notes',
    rows: [
      ...metaHeader('GSTR-1 Table 9B — Credit & Debit Notes'),
      [
        'Note Number',
        'Note Date',
        'Note Type',
        'Original Invoice Number',
        'Customer Name',
        'Customer GSTIN',
        'Taxable Adjustment',
        'CGST',
        'SGST',
        'IGST',
        'Total Tax Adjustment',
        'Note Value',
        'Reason',
      ],
      ...reportPack.gstr1.creditDebitNotes.map((r) => [
        r.noteNumber,
        r.noteDate,
        r.noteType,
        r.originalInvoiceNo,
        r.customerName,
        r.customerGstin || 'Unregistered',
        r.taxableValue,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.totalTax,
        r.noteValue,
        r.reason,
      ]),
    ],
  };

  // 6. Documents Issued
  const docsSheet: WorksheetData = {
    name: 'Documents Issued',
    rows: [
      ...metaHeader('GSTR-1 Table 13 — Documents Issued Summary'),
      ['Nature of Document', 'Serial No. From', 'Serial No. To', 'Total Number', 'Cancelled', 'Net Issued'],
      ...reportPack.gstr1.documentSummary.map((d) => [
        d.natureOfDocument,
        d.srNoFrom,
        d.srNoTo,
        d.totalNumber,
        d.cancelled,
        d.netIssued,
      ]),
    ],
  };

  // 7. GSTR-3B
  const gstr3bSheet: WorksheetData = {
    name: 'GSTR-3B',
    rows: [
      ...metaHeader('GSTR-3B — Table 3.1 Outward Supplies & Table 6.1 Tax Offset'),
      ['Table / Code', 'Nature of Supplies / Tax Head', 'Taxable Value', 'IGST', 'CGST', 'SGST', 'Total Tax / Net Cash Payable'],
      ...reportPack.gstr3b.table31.map((r) => [
        `Table 3.1 (${r.code})`,
        r.natureOfSupplies,
        r.totalTaxableValue,
        r.integratedTax,
        r.centralTax,
        r.stateUTTax,
        r.totalTax,
      ]),
      [],
      ['Table 6.1 Tax Head', 'Net Output Tax', 'ITC Used (IGST)', 'ITC Used (CGST)', 'ITC Used (SGST)', 'Total ITC Utilized', 'Estimated Cash Payable'],
      ...reportPack.gstr3b.table61.map((r) => [
        r.taxHead,
        r.netOutputTaxPayable,
        r.itcUtilizedIgst,
        r.itcUtilizedCgst,
        r.itcUtilizedSgst,
        r.totalItcUtilized,
        r.netTaxPayableInCash,
      ]),
    ],
  };

  // 8. Eligible ITC
  const itcSheet: WorksheetData = {
    name: 'Eligible ITC',
    rows: [
      ...metaHeader('GSTR-3B Table 4 — Eligible, Reversed & Blocked Input Tax Credit'),
      ['Section', 'Description', 'IGST (INR)', 'CGST (INR)', 'SGST (INR)', 'Total ITC (INR)'],
      ...reportPack.gstr3b.table4.map((r) => [
        r.section,
        r.description,
        r.integratedTax,
        r.centralTax,
        r.stateUTTax,
        r.totalItc,
      ]),
    ],
  };

  // 9. Purchase Register
  const purchaseRegisterSheet: WorksheetData = {
    name: 'Purchase Register',
    rows: [
      ...metaHeader('Supplier Purchase Register & ITC Classification'),
      [
        'Bill Number',
        'Bill Date',
        'Supplier Name',
        'Supplier GSTIN',
        'Taxable Value',
        'CGST',
        'SGST',
        'IGST',
        'Total Input Tax',
        'Grand Total',
        'ITC Classification',
      ],
      ...reportPack.filteredPurchases.map((p) => {
        const taxable = p.taxableAmount !== undefined ? p.taxableAmount : p.grandTotal - p.taxAmount;
        const st = itcStatuses[p.id] || 'Available';
        return [
          p.purchaseNo,
          p.date,
          p.supplierName,
          p.supplierGstin || 'Unregistered',
          taxable,
          (p.taxAmount || 0) / 2,
          (p.taxAmount || 0) / 2,
          0,
          p.taxAmount || 0,
          p.grandTotal,
          st === 'Available' ? 'Eligible' : st,
        ];
      }),
    ],
  };

  // 10. GSTR-2B Reconciliation
  const reconSheet: WorksheetData = {
    name: 'GSTR-2B Reconciliation',
    rows: [
      ...metaHeader('GSTR-2B vs Purchase Register Reconciliation'),
      [
        'Bill Number',
        'Bill Date',
        'Supplier Name',
        'Supplier GSTIN',
        'Register Taxable',
        'Register Input Tax',
        'GSTR-2B Taxable',
        'GSTR-2B Tax',
        'Reconciliation Status',
        'ITC Classification',
      ],
      ...reconciliationRows.map((r) => [
        r.purchaseNo,
        r.billDate,
        r.supplierName,
        r.supplierGstin,
        r.registerTaxable,
        r.registerTax,
        r.gstr2bTaxable ?? 0,
        r.gstr2bTax ?? 0,
        r.matchStatus,
        r.itcClassification || 'Eligible',
      ]),
    ],
  };

  // 11. HSN / SAC Summary
  const hsnSheet: WorksheetData = {
    name: 'HSN SAC Summary',
    rows: [
      ...metaHeader('GSTR-1 Table 12 — HSN / SAC Summary (Outward & Inward)'),
      [
        'Direction',
        'HSN / SAC Code',
        'Description',
        'UQC',
        'Total Quantity',
        'GST Rate (%)',
        'Taxable Value',
        'CGST',
        'SGST',
        'IGST',
        'Total Tax',
        'Total Value',
      ],
      ...reportPack.outwardHsnSummary.map((r) => [
        'Outward Sales',
        r.hsnCode,
        r.description,
        r.uqc,
        r.totalQuantity,
        r.gstRate,
        r.taxableValue,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.totalTax,
        r.totalValue,
      ]),
      ...reportPack.inwardHsnSummary.map((r) => [
        'Inward Purchases',
        r.hsnCode,
        r.description,
        r.uqc,
        r.totalQuantity,
        r.gstRate,
        r.taxableValue,
        r.cgstAmount,
        r.sgstAmount,
        r.igstAmount,
        r.totalTax,
        r.totalValue,
      ]),
    ],
  };

  // 12. Tax Rate Summary
  const taxRateSheet: WorksheetData = {
    name: 'Tax Rate Summary',
    rows: [
      ...metaHeader('Tax Rate-Wise Summary (0%, 3%, 5%, 12%, 18%, 28%)'),
      [
        'GST Rate Slab',
        'Outward Invoice Count',
        'Outward Taxable Value',
        'Output CGST',
        'Output SGST',
        'Output IGST',
        'Total Output Tax',
        'Purchase Taxable Value',
        'Eligible ITC',
        'Net Slab Tax Difference',
      ],
      ...reportPack.taxRateSummary.map((r) => [
        r.rateLabel,
        r.outwardInvoiceCount,
        r.outwardTaxableValue,
        r.outwardCgst,
        r.outwardSgst,
        r.outwardIgst,
        r.outwardTotalTax,
        r.inwardTaxableValue,
        r.inwardTotalItc,
        r.netTaxPayableForSlab,
      ]),
    ],
  };

  const worksheets: WorksheetData[] = [
    overviewSheet,
    b2bSheet,
    b2clSheet,
    b2csSheet,
    cdnrSheet,
    docsSheet,
    gstr3bSheet,
    itcSheet,
    purchaseRegisterSheet,
    reconSheet,
    hsnSheet,
    taxRateSheet,
  ];

  const zip = new JSZip();

  // [Content_Types].xml
  const sheetOverrides = worksheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${sheetOverrides}
</Types>`
  );

  // _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  // xl/workbook.xml
  const sheetsEntries = worksheets
    .map(
      (ws, i) =>
        `<sheet name="${escapeXml(ws.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('\n    ');

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${sheetsEntries}
  </sheets>
</workbook>`
  );

  // xl/_rels/workbook.xml.rels
  const wbRels = worksheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ');

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${wbRels}
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  // xl/styles.xml
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="#,##0.00"/>
  </numFmts>
  <fonts count="2">
    <font><sz val="10"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
  </fills>
  <borders count="1">
    <border><left/><right/><top/><bottom/><diagonal/></border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="3">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
  </cellXfs>
</styleSheet>`
  );

  // xl/worksheets/sheet*.xml
  worksheets.forEach((ws, i) => {
    zip.file(`xl/worksheets/sheet${i + 1}.xml`, buildWorksheetXml(ws.rows));
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function downloadBlobFile(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

/**
 * Generates any of the 6 specialized GST PDF Reports with clean print formatting.
 */
export function generateSpecificGstPdfHtml(params: {
  kind: GstPdfReportKind;
  reportPack: ComprehensiveGstReportPack;
  business: Business;
  branchScopeLabel: string;
  financialYear: string;
  fromDate: string;
  toDate: string;
  reconciliationRows: Array<{
    purchaseNo: string;
    supplierName: string;
    supplierGstin: string;
    billDate: string;
    registerTaxable: number;
    registerTax: number;
    gstr2bTaxable: number | null;
    gstr2bTax: number | null;
    matchStatus: string;
    itcClassification?: string;
  }>;
}): string {
  const {
    kind,
    reportPack,
    business,
    branchScopeLabel,
    financialYear,
    fromDate,
    toDate,
    reconciliationRows,
  } = params;

  const titles: Record<GstPdfReportKind, string> = {
    CA_STATUTORY: 'CA Statutory GST Compliance Report (Complete Dossier)',
    GST_SUMMARY: 'GST Executive Summary Report',
    GSTR_3B_SUMMARY: 'GSTR-3B & ITC Set-Off Summary Report',
    ITC_RECONCILIATION: 'GSTR-2B & Supplier Purchase ITC Reconciliation Report',
    HSN_SAC_SUMMARY: 'GSTR-1 Table 12 — HSN / SAC Commodity Summary Report',
    TAX_RATE_SUMMARY: 'GST Tax Rate Slab Summary Report (0% to 28%)',
  };

  let bodySectionsHtml = '';

  if (kind === 'CA_STATUTORY' || kind === 'GST_SUMMARY') {
    bodySectionsHtml += `
      <div class="section">
        <h2>1. Executive GST Summary</h2>
        <table>
          <thead>
            <tr>
              <th>Statutory Metric</th>
              <th class="right">Count</th>
              <th class="right">Taxable Value</th>
              <th class="right">CGST</th>
              <th class="right">SGST</th>
              <th class="right">IGST</th>
              <th class="right">Total Tax</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Output GST Liability (Net of Credit Notes)</strong></td>
              <td class="right">${reportPack.gstr1.totals.invoiceCount}</td>
              <td class="right">${formatCurrency(reportPack.gstr1.totals.netTaxableValue)}</td>
              <td class="right">${formatCurrency(reportPack.gstr1.totals.netCgst)}</td>
              <td class="right">${formatCurrency(reportPack.gstr1.totals.netSgst)}</td>
              <td class="right">${formatCurrency(reportPack.gstr1.totals.netIgst)}</td>
              <td class="right"><strong>${formatCurrency(reportPack.gstr1.totals.netTotalTax)}</strong></td>
            </tr>
            <tr>
              <td><strong>Eligible Input Tax Credit (Table 4C)</strong></td>
              <td class="right">${reportPack.filteredPurchases.length}</td>
              <td class="right">${formatCurrency(
                reportPack.filteredPurchases.reduce(
                  (acc, p) => acc + (p.taxableAmount !== undefined ? p.taxableAmount : p.grandTotal - p.taxAmount),
                  0
                )
              )}</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.centralTax || 0)}</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.stateUTTax || 0)}</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table4.find((r) => r.section === '4(C)')?.integratedTax || 0)}</td>
              <td class="right"><strong>${formatCurrency(reportPack.gstr3b.totals.totalEligibleItc)}</strong></td>
            </tr>
            <tr>
              <td><strong>Estimated Net Tax Payable in Cash (Table 6.1)</strong></td>
              <td class="right">—</td>
              <td class="right">—</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table61.find((r) => r.taxHead.includes('CGST'))?.netTaxPayableInCash || 0)}</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table61.find((r) => r.taxHead.includes('SGST'))?.netTaxPayableInCash || 0)}</td>
              <td class="right">${formatCurrency(reportPack.gstr3b.table61.find((r) => r.taxHead.includes('IGST'))?.netTaxPayableInCash || 0)}</td>
              <td class="right"><strong>${formatCurrency(reportPack.gstr3b.totals.totalNetCashLiability)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>
    `;
  }

  if (kind === 'CA_STATUTORY' || kind === 'GSTR_3B_SUMMARY') {
    bodySectionsHtml += `
      <div class="section">
        <h2>GSTR-3B — Table 3.1 (Outward Supplies) & Table 4 (ITC)</h2>
        <table>
          <thead>
            <tr>
              <th>Section</th>
              <th>Description</th>
              <th class="right">Taxable Value</th>
              <th class="right">IGST</th>
              <th class="right">CGST</th>
              <th class="right">SGST</th>
              <th class="right">Total Tax / ITC</th>
            </tr>
          </thead>
          <tbody>
            ${reportPack.gstr3b.table31
              .map(
                (r) => `
              <tr>
                <td>3.1(${r.code})</td>
                <td>${r.natureOfSupplies}</td>
                <td class="right">${formatCurrency(r.totalTaxableValue)}</td>
                <td class="right">${formatCurrency(r.integratedTax)}</td>
                <td class="right">${formatCurrency(r.centralTax)}</td>
                <td class="right">${formatCurrency(r.stateUTTax)}</td>
                <td class="right"><strong>${formatCurrency(r.totalTax)}</strong></td>
              </tr>`
              )
              .join('')}
            ${reportPack.gstr3b.table4
              .map(
                (r) => `
              <tr>
                <td>${r.section}</td>
                <td>${r.description}</td>
                <td class="right">—</td>
                <td class="right">${formatCurrency(r.integratedTax)}</td>
                <td class="right">${formatCurrency(r.centralTax)}</td>
                <td class="right">${formatCurrency(r.stateUTTax)}</td>
                <td class="right"><strong>${formatCurrency(r.totalItc)}</strong></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (kind === 'CA_STATUTORY' || kind === 'ITC_RECONCILIATION') {
    bodySectionsHtml += `
      <div class="section">
        <h2>GSTR-2B vs Purchase Register Reconciliation</h2>
        <table>
          <thead>
            <tr>
              <th>Bill No.</th>
              <th>Date</th>
              <th>Supplier Name</th>
              <th>GSTIN</th>
              <th class="right">Register Taxable</th>
              <th class="right">Register GST</th>
              <th class="right">GSTR-2B GST</th>
              <th>Match Status</th>
            </tr>
          </thead>
          <tbody>
            ${reconciliationRows
              .map(
                (r) => `
              <tr>
                <td>${r.purchaseNo}</td>
                <td>${formatDate(r.billDate)}</td>
                <td>${r.supplierName}</td>
                <td>${r.supplierGstin}</td>
                <td class="right">${formatCurrency(r.registerTaxable)}</td>
                <td class="right">${formatCurrency(r.registerTax)}</td>
                <td class="right">${r.gstr2bTax !== null ? formatCurrency(r.gstr2bTax) : '—'}</td>
                <td><strong>${r.matchStatus}</strong></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (kind === 'CA_STATUTORY' || kind === 'HSN_SAC_SUMMARY') {
    bodySectionsHtml += `
      <div class="section">
        <h2>GSTR-1 Table 12 — Outward HSN / SAC Summary</h2>
        <table>
          <thead>
            <tr>
              <th>HSN / SAC</th>
              <th>Description</th>
              <th>UQC</th>
              <th class="right">Qty</th>
              <th class="right">Rate</th>
              <th class="right">Taxable Value</th>
              <th class="right">CGST</th>
              <th class="right">SGST</th>
              <th class="right">IGST</th>
              <th class="right">Total Value</th>
            </tr>
          </thead>
          <tbody>
            ${reportPack.outwardHsnSummary
              .map(
                (r) => `
              <tr>
                <td><strong>${r.hsnCode}</strong></td>
                <td>${r.description}</td>
                <td>${r.uqc}</td>
                <td class="right">${r.totalQuantity}</td>
                <td class="right">${r.gstRate}%</td>
                <td class="right">${formatCurrency(r.taxableValue)}</td>
                <td class="right">${formatCurrency(r.cgstAmount)}</td>
                <td class="right">${formatCurrency(r.sgstAmount)}</td>
                <td class="right">${formatCurrency(r.igstAmount)}</td>
                <td class="right"><strong>${formatCurrency(r.totalValue)}</strong></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  if (kind === 'CA_STATUTORY' || kind === 'TAX_RATE_SUMMARY') {
    bodySectionsHtml += `
      <div class="section">
        <h2>Tax Rate-Wise Summary (0%, 3%, 5%, 12%, 18%, 28%)</h2>
        <table>
          <thead>
            <tr>
              <th>GST Slab</th>
              <th class="right">Sales Bills</th>
              <th class="right">Outward Taxable</th>
              <th class="right">Output CGST</th>
              <th class="right">Output SGST</th>
              <th class="right">Output IGST</th>
              <th class="right">Purchase Taxable</th>
              <th class="right">Eligible ITC</th>
              <th class="right">Net Tax Diff</th>
            </tr>
          </thead>
          <tbody>
            ${reportPack.taxRateSummary
              .map(
                (r) => `
              <tr>
                <td><strong>${r.rateLabel}</strong></td>
                <td class="right">${r.outwardInvoiceCount}</td>
                <td class="right">${formatCurrency(r.outwardTaxableValue)}</td>
                <td class="right">${formatCurrency(r.outwardCgst)}</td>
                <td class="right">${formatCurrency(r.outwardSgst)}</td>
                <td class="right">${formatCurrency(r.outwardIgst)}</td>
                <td class="right">${formatCurrency(r.inwardTaxableValue)}</td>
                <td class="right">${formatCurrency(r.inwardTotalItc)}</td>
                <td class="right"><strong>${formatCurrency(r.netTaxPayableForSlab)}</strong></td>
              </tr>`
              )
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>${titles[kind]} — ${business.name}</title>
  <style>
    @page { size: A4 landscape; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0F172A; font-size: 11px; margin: 0; padding: 16px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0984E3; padding-bottom: 12px; margin-bottom: 16px; }
    .header h1 { font-size: 18px; margin: 0 0 4px 0; color: #0984E3; }
    .meta { font-size: 11px; color: #475569; line-height: 1.5; }
    .section { margin-bottom: 20px; page-break-inside: avoid; }
    .section h2 { font-size: 13px; color: #0F172A; margin: 0 0 8px 0; padding-bottom: 4px; border-bottom: 1px solid #CBD5E1; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px 8px; text-align: left; font-size: 10.5px; }
    th { background: #F1F5F9; font-weight: 700; color: #334155; text-transform: uppercase; font-size: 9.5px; }
    .right { text-align: right; font-variant-numeric: tabular-nums; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #CBD5E1; display: flex; justify-content: space-between; font-size: 10px; color: #64748B; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>${titles[kind]}</h1>
      <div class="meta">
        <strong>Business Name:</strong> ${business.name} &nbsp;|&nbsp;
        <strong>GSTIN:</strong> ${business.gstin || 'Unregistered'} &nbsp;|&nbsp;
        <strong>Branch Scope:</strong> ${branchScopeLabel}
      </div>
    </div>
    <div class="meta" style="text-align: right;">
      <strong>Financial Year:</strong> FY ${financialYear}<br/>
      <strong>Tax Period:</strong> ${formatDate(fromDate)} to ${formatDate(toDate)}<br/>
      <strong>Generated On:</strong> ${formatDate(new Date().toISOString(), true)}
    </div>
  </div>
  ${bodySectionsHtml}
  <div class="footer">
    <div>Prepared via VYAPARRISE GST Compliance & CA Reporting Engine • Figures computed from verified ledger records.</div>
    <div>Authorized Signatory / Chartered Accountant Review Copy</div>
  </div>
</body>
</html>`;
}
