import JSZip from 'jszip';
import {
  MigrationCategoryConfig,
  MigrationCategoryId,
  ParsedSpreadsheetResult,
  ColumnMappingEntry,
  ValidatedMigrationRow,
  getMigrationCategoryConfig,
} from '../types/migration';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_IMPORT_ROWS = 10000;

/**
 * Neutralize spreadsheet formula injection characters (=, +, -, @, tab, CR)
 * when writing untrusted user text back into exported Excel or CSV files.
 */
export function sanitizeSpreadsheetOutputCell(val: unknown): string {
  const str = String(val ?? '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

/**
 * Sanitize untrusted cell text read from uploaded spreadsheets before storing in DB.
 * Strips control characters, HTML tags, and leading formula markers.
 */
export function sanitizeImportedText(raw: unknown): string {
  const str = String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<\/?[^>]+(>|$)/g, '')
    .trim();
  // Strip single-quote formula escape if exported from Excel
  if (str.startsWith("'") && str.length > 1 && /^[=+\-@]/.test(str.slice(1))) {
    return str.slice(1);
  }
  return str;
}

function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(index: number): string {
  let letter = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function colLetterToIndex(colRef: string): number {
  let idx = 0;
  for (let i = 0; i < colRef.length; i++) {
    idx = idx * 26 + (colRef.charCodeAt(i) - 64);
  }
  return idx - 1;
}

/**
 * Deterministic fast hash for file content fingerprinting (re-upload duplicate protection).
 */
export function computeDeterministicContentHash(parts: string[]): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (const part of parts) {
    for (let i = 0; i < part.length; i++) {
      const c = part.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= c + (i & 255);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    h1 ^= 0xff;
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fh_${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function createMigrationSessionId(categoryId?: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `migsess_${categoryId || 'gen'}_${Date.now()}_${rand}`;
}

/**
 * Build a genuine multi-sheet OOXML .xlsx workbook using JSZip.
 * Preserves the official VYAPARRISE AI Studio template structure:
 * - Styled Electric Blue header row with white bold text
 * - Frozen top header row
 * - Explicit column widths
 * - Native Excel dropdown Data Validations for enum & branch_code columns
 * - Clean Data sheet ready for real business entries (never pre-fills fake sample rows into Data sheet)
 * - Separate "Instructions" worksheet with clear English explanations, meanings & examples
 */
export async function generateCategoryExcelTemplateBlob(
  categoryId: MigrationCategoryId,
  companyBranches: Array<{ branchCode: string; branchName: string }> = []
): Promise<{ blob: Blob; fileName: string }> {
  const cfg = getMigrationCategoryConfig(categoryId);
  const sampleBranchCode = companyBranches[0]?.branchCode || 'KAN-001';

  // Sheet 1: Data rows (Row 1 = Headers, Row 2+ = Ready for real customer data — NO fake sample row)
  const dataHeaders = cfg.fields.map((f) => `${f.label}${f.required ? ' *' : ''}`);

  // Build Data Validations XML for enum and branch_code fields (rows 2..500)
  const validations: string[] = [];
  cfg.fields.forEach((field, idx) => {
    const colLetter = colIndexToLetter(idx);
    let options: string[] | undefined = field.enumValues;
    if (field.dataType === 'branch_code' && companyBranches.length > 0) {
      options = companyBranches.map((b) => b.branchCode);
    }
    if (options && options.length > 0) {
      const joined = options.join(',');
      if (joined.length < 240) {
        validations.push(
          `<dataValidation type="list" allowBlank="${field.required ? '0' : '1'}" showInputMessage="1" showErrorMessage="1" sqref="${colLetter}2:${colLetter}500">` +
            `<formula1>&quot;${escapeXml(joined)}&quot;</formula1>` +
            `</dataValidation>`
        );
      }
    }
  });

  // Sheet 2: Instructions rows (All examples stay safely here so they are never accidentally imported)
  const plainMeaningRow: string[] =
    categoryId === 'customers'
      ? [
          'Outstanding Payment Meaning:',
          'How much money does the customer owe to my business? (Example: Rahul Sharma owes 20000 -> enter 20000)',
          'Important:',
          'Start entering your real customers from Row 2 in the first sheet.',
          '',
        ]
      : categoryId === 'suppliers'
      ? [
          'Outstanding Payment Meaning:',
          'How much money does my business still owe to this supplier? (Example: You owe ABC Traders 15000 -> enter 15000)',
          'Important:',
          'Start entering your real suppliers from Row 2 in the first sheet.',
          '',
        ]
      : [
          'How to Fill:',
          'Enter your real business records starting from Row 2 of the first sheet. Do not rename the header row.',
          'Important:',
          'Blank amounts stay 0 or blank and are never replaced with guessed numbers.',
          '',
        ];

  const instructionRows: string[][] = [
    ['VYAPARRISE BUSINESS DATA MIGRATION TEMPLATE', cfg.name, 'Powered by GOLDEN BAZAAR', '', ''],
    plainMeaningRow,
    ['Accepted Date Format:', 'YYYY-MM-DD (e.g. 2026-04-01)', 'Accepted Number Format:', 'Plain digits (e.g. 20000 or 12500.50)', ''],
    ['Accepted GSTIN Format:', '15-character alphanumeric (e.g. 09AABCS1429B1Z5)', 'Branch Codes Available:', companyBranches.map((b) => `${b.branchCode} (${b.branchName})`).join(', ') || 'KAN-001', ''],
    ['', '', '', '', ''],
    ['Column Heading', 'Mandatory / Optional', 'Expected Data Type', 'Example Only (Do Not Import)', 'Simple English Meaning & Blank Handling'],
    ...cfg.fields.map((f) => [
      `${f.label}${f.required ? ' *' : ''}`,
      f.required ? 'REQUIRED' : 'Optional',
      f.enumValues ? `Dropdown (${f.enumValues.join(', ')})` : f.dataType.toUpperCase(),
      f.dataType === 'branch_code' ? sampleBranchCode : f.sampleValue,
      `${f.description} ${f.blankNote}`,
    ]),
    ['', '', '', '', ''],
    ['Important Accounting & Migration Rules:', '', '', '', ''],
    ...cfg.extraInstructions.map((note, idx) => [`Rule ${idx + 1}`, note, '', '', '']),
  ];

  const blob = await buildOoxmlWorkbookBlob([
    {
      name: cfg.shortName.slice(0, 28).replace(/[\\/?*[\]:]/g, ''),
      headers: dataHeaders,
      rows: [],
      colWidths: cfg.fields.map((f) => f.colWidth || 20),
      freezeTopRow: true,
      numericCols: cfg.fields
        .map((f, idx) => (f.dataType === 'number' ? idx : -1))
        .filter((i) => i >= 0),
      validationsXml: validations.length
        ? `<dataValidations count="${validations.length}">${validations.join('')}</dataValidations>`
        : '',
    },
    {
      name: 'Instructions',
      headers: instructionRows[0],
      rows: instructionRows.slice(1),
      colWidths: [28, 34, 28, 28, 52],
      freezeTopRow: false,
      numericCols: [],
      validationsXml: '',
    },
  ]);

  return {
    blob,
    fileName: `${cfg.templateFileName}.xlsx`,
  };
}

/**
 * Generate a downloadable CSV template for any category (clean header-only template; zero fake sample rows).
 */
export function generateCategoryCsvTemplateBlob(
  categoryId: MigrationCategoryId,
  _companyBranches: Array<{ branchCode: string; branchName: string }> = []
): { blob: Blob; fileName: string } {
  const cfg = getMigrationCategoryConfig(categoryId);
  const headers = cfg.fields.map((f) => `${f.label}${f.required ? ' *' : ''}`);

  const csvEncode = (row: string[]) =>
    row
      .map((cell) => {
        const safe = sanitizeSpreadsheetOutputCell(cell);
        return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
      })
      .join(',');

  const content = `\uFEFF${csvEncode(headers)}\n`;
  return {
    blob: new Blob([content], { type: 'text/csv;charset=utf-8;' }),
    fileName: `${cfg.templateFileName}.csv`,
  };
}

/**
 * Generate a downloadable Processed Preview Excel (.xlsx) from the Final Review screen,
 * including both original Excel traceability and any user-approved corrections.
 */
export async function generateProcessedPreviewExcelBlob(
  categoryCfg: MigrationCategoryConfig,
  validatedRows: ValidatedMigrationRow[]
): Promise<{ blob: Blob; fileName: string }> {
  const activeRows = validatedRows.filter((r) => !r.isExcluded);
  const headers = [
    'Excel Row #',
    'Source Sheet',
    'Review Status',
    'Edited During Review',
    ...categoryCfg.fields.map((f) => f.label),
  ];

  const rows = activeRows.map((r) => [
    String(r.excelRowNumber),
    r.sheetName,
    r.status.toUpperCase(),
    Object.keys(r.editedFields).length > 0 ? 'YES' : 'NO',
    ...categoryCfg.fields.map((f) => {
      const val = r.normalized[f.key];
      if (val === undefined || val === null) return '';
      return String(val);
    }),
  ]);

  const numericCols = [
    0,
    ...categoryCfg.fields
      .map((f, idx) => (f.dataType === 'number' ? idx + 4 : -1))
      .filter((i) => i >= 0),
  ];

  const blob = await buildOoxmlWorkbookBlob([
    {
      name: 'Processed_Preview',
      headers,
      rows,
      colWidths: [14, 18, 16, 20, ...categoryCfg.fields.map((f) => f.colWidth || 20)],
      freezeTopRow: true,
      numericCols,
      validationsXml: '',
    },
  ]);

  const safeSlug = categoryCfg.name.replace(/[^a-zA-Z0-9]+/g, '_');
  return {
    blob,
    fileName: `VYAPARRISE_${safeSlug}_Reviewed_Preview_${new Date().toISOString().slice(0, 10)}.xlsx`,
  };
}

/**
 * Generate a downloadable Error Excel (.xlsx) file containing original uploaded columns
 * plus Error Details and Suggested Correction columns.
 */
export async function generateErrorExcelReportBlob(
  categoryName: string,
  originalHeaders: string[],
  errorRows: Array<{
    excelRowNumber: number;
    rawRow: Record<string, string>;
    errorSummary: string;
    suggestedFix: string;
  }>
): Promise<{ blob: Blob; fileName: string }> {
  const headers = [
    'Original Row #',
    ...originalHeaders,
    'Validation / Import Error',
    'Suggested Correction',
  ];

  const rows = errorRows.map((er) => [
    String(er.excelRowNumber),
    ...originalHeaders.map((h) => sanitizeSpreadsheetOutputCell(er.rawRow[h] || '')),
    sanitizeSpreadsheetOutputCell(er.errorSummary),
    sanitizeSpreadsheetOutputCell(er.suggestedFix),
  ]);

  const blob = await buildOoxmlWorkbookBlob([
    {
      name: 'Error_Records',
      headers,
      rows,
      colWidths: [14, ...originalHeaders.map(() => 20), 42, 36],
      freezeTopRow: true,
      numericCols: [0],
      validationsXml: '',
      errorHeaderStyle: true,
    },
  ]);

  const safeSlug = categoryName.replace(/[^a-zA-Z0-9]+/g, '_');
  return {
    blob,
    fileName: `VYAPARRISE_${safeSlug}_Errors_${new Date().toISOString().slice(0, 10)}.xlsx`,
  };
}

/**
 * Low-level OOXML (.xlsx) workbook builder using JSZip.
 */
async function buildOoxmlWorkbookBlob(
  sheets: Array<{
    name: string;
    headers: string[];
    rows: string[][];
    colWidths: number[];
    freezeTopRow: boolean;
    numericCols: number[];
    validationsXml: string;
    errorHeaderStyle?: boolean;
  }>
): Promise<Blob> {
  const zip = new JSZip();

  // [Content_Types].xml
  const sheetOverrides = sheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
      `<Default Extension="xml" ContentType="application/xml"/>` +
      `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>` +
      `<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>` +
      sheetOverrides +
      `</Types>`
  );

  // _rels/.rels
  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>` +
      `</Relationships>`
  );

  // xl/workbook.xml
  const sheetsXml = sheets
    .map(
      (s, i) =>
        `<sheet name="${escapeXml(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
    )
    .join('');
  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">` +
      `<sheets>${sheetsXml}</sheets>` +
      `</workbook>`
  );

  // xl/_rels/workbook.xml.rels
  const wbRels = sheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('');
  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
      wbRels +
      `<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
      `</Relationships>`
  );

  // xl/styles.xml (Style 0: Normal, Style 1: Electric Blue Bold Header, Style 2: Numeric, Style 3: Error Red Header)
  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      `<fonts count="2">` +
      `<font><sz val="11"/><color rgb="FF1E272E"/><name val="Calibri"/></font>` +
      `<font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>` +
      `</fonts>` +
      `<fills count="4">` +
      `<fill><patternFill patternType="none"/></fill>` +
      `<fill><patternFill patternType="gray125"/></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FF0984E3"/><bgColor indexed="64"/></patternFill></fill>` +
      `<fill><patternFill patternType="solid"><fgColor rgb="FFDC2626"/><bgColor indexed="64"/></patternFill></fill>` +
      `</fills>` +
      `<borders count="2">` +
      `<border><left/><right/><top/><bottom/><diagonal/></border>` +
      `<border><left style="thin"><color rgb="FFE2E8F0"/></left><right style="thin"><color rgb="FFE2E8F0"/></right><top style="thin"><color rgb="FFE2E8F0"/></top><bottom style="thin"><color rgb="FFE2E8F0"/></bottom></border>` +
      `</borders>` +
      `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>` +
      `<cellXfs count="4">` +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1"/>` +
      `<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>` +
      `<xf numFmtId="2" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1"/>` +
      `<xf numFmtId="0" fontId="1" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1"/>` +
      `</cellXfs>` +
      `</styleSheet>`
  );

  // Worksheets
  sheets.forEach((sheet, sIdx) => {
    const colsXml = sheet.colWidths
      .map(
        (w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`
      )
      .join('');

    const headerStyleIdx = sheet.errorHeaderStyle ? 3 : 1;
    const allRows = [sheet.headers, ...sheet.rows];
    const rowsXml = allRows
      .map((rowArr, rIdx) => {
        const excelRow = rIdx + 1;
        const cellsXml = rowArr
          .map((cellVal, cIdx) => {
            const ref = `${colIndexToLetter(cIdx)}${excelRow}`;
            if (rIdx === 0) {
              return `<c r="${ref}" t="inlineStr" s="${headerStyleIdx}"><is><t>${escapeXml(
                cellVal
              )}</t></is></c>`;
            }
            const trimmed = String(cellVal ?? '').trim();
            const isNum =
              sheet.numericCols.includes(cIdx) &&
              trimmed !== '' &&
              /^-?\d+(\.\d+)?$/.test(trimmed);
            if (isNum) {
              return `<c r="${ref}" s="2"><v>${trimmed}</v></c>`;
            }
            return `<c r="${ref}" t="inlineStr" s="0"><is><t>${escapeXml(
              sanitizeSpreadsheetOutputCell(cellVal)
            )}</t></is></c>`;
          })
          .join('');
        return `<row r="${excelRow}">${cellsXml}</row>`;
      })
      .join('');

    const sheetViewXml = sheet.freezeTopRow
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : `<sheetViews><sheetView workbookViewId="0"/></sheetViews>`;

    const wsXml =
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
      `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">` +
      sheetViewXml +
      `<cols>${colsXml}</cols>` +
      `<sheetData>${rowsXml}</sheetData>` +
      sheet.validationsXml +
      `</worksheet>`;

    zip.file(`xl/worksheets/sheet${sIdx + 1}.xml`, wsXml);
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export function triggerFileBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/**
 * RFC-4180 CSV parser preserving exact 1-based physical row numbers so blank rows
 * never shift source row traceability.
 */
export function parseCsvStringWithRowNumbers(text: string): Array<{ rowNumber: number; cells: string[] }> {
  const clean = text.replace(/^\uFEFF/, '');
  const rawRows: Array<{ rowNumber: number; cells: string[] }> = [];
  let currentRow: string[] = [];
  let currentVal = '';
  let inQuotes = false;
  let currentRowNum = 1;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentVal += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentVal += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentVal);
        currentVal = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentVal);
        rawRows.push({ rowNumber: currentRowNum, cells: currentRow });
        currentRow = [];
        currentVal = '';
        currentRowNum++;
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentVal);
        rawRows.push({ rowNumber: currentRowNum, cells: currentRow });
        currentRow = [];
        currentVal = '';
        currentRowNum++;
      } else {
        currentVal += ch;
      }
    }
  }

  if (currentVal.length > 0 || currentRow.length > 0) {
    currentRow.push(currentVal);
    rawRows.push({ rowNumber: currentRowNum, cells: currentRow });
  }

  return rawRows.filter((r) => r.cells.some((cell) => cell.trim() !== ''));
}

export function parseCsvString(text: string): string[][] {
  return parseCsvStringWithRowNumbers(text).map((r) => r.cells);
}

/**
 * Strictly determine whether an Excel custom numFmt formatCode is a true Date format.
 * Strips bracketed metadata ([Red], [$₹-4009], [Color1]), quoted literals ("INR"),
 * and escaped characters (\-) so currency formats like `0.00;[Red]-0.00` or `"USD" 0.00`
 * are NEVER misclassified as dates!
 */
export function isExcelDateFormatCode(formatCode: string): boolean {
  if (!formatCode) return false;
  const cleaned = formatCode
    .replace(/\[[^\]]*\]/g, '') // Remove [Red], [$₹-4009], [>=100], etc.
    .replace(/"[^"]*"/g, '') // Remove literal strings like "INR", "USD", "Dr"
    .replace(/\\./g, '') // Remove escaped characters
    .toLowerCase()
    .trim();

  if (!cleaned) return false;
  // If the format contains numeric digit placeholders (0, #, ?), it is a number/currency format, NOT a date!
  if (/[0#?]/.test(cleaned)) return false;
  // Must contain genuine date tokens (yy, yyyy, dd, mmm, or d/m/y separated by date delimiters)
  return /(yy|dd|mm|d[/\-.]m|m[/\-.]d|m[/\-.]y|y[/\-.]m)/.test(cleaned);
}

/**
 * Convert Excel serial date number (1900 or 1904 date system) to ISO YYYY-MM-DD.
 */
function excelSerialToIsoDate(serial: number, is1904System = false): string {
  const offset = is1904System ? 24107 : 25569;
  const utcDays = Math.floor(serial - offset);
  const utcValue = utcDays * 86400 * 1000;
  const d = new Date(utcValue);
  if (isNaN(d.getTime())) return String(serial);
  return d.toISOString().slice(0, 10);
}

/**
 * Safely parse an uploaded .xlsx or .csv file without executing formulas, macros, or external links.
 */
export async function parseUploadedSpreadsheetFile(
  file: File,
  preferredSheetName?: string,
  onProgress?: (pct: number) => void
): Promise<ParsedSpreadsheetResult> {
  if (!file) {
    throw new Error('No file was selected.');
  }
  if (file.size === 0) {
    throw new Error('The uploaded file is empty (0 bytes). Please upload a file containing data.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `File size (${(file.size / (1024 * 1024)).toFixed(2)} MB) exceeds the 10 MB security limit. Please split large workbooks.`
    );
  }

  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const forbiddenExts = ['exe', 'bat', 'cmd', 'sh', 'js', 'msi', 'dll', 'vbs', 'xlsm', 'xlsb'];
  if (forbiddenExts.includes(ext)) {
    throw new Error(
      `Files with .${ext} extension (including macro-enabled spreadsheets) are blocked for security. Please save as .xlsx or .csv without macros.`
    );
  }

  if (!['xlsx', 'xls', 'csv'].includes(ext)) {
    throw new Error(
      `Unsupported file format (.${ext || 'unknown'}). Please upload a valid .xlsx or .csv file.`
    );
  }

  onProgress?.(20);
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Detect legacy binary BIFF8 .xls magic header (D0 CF 11 E0)
  if (
    ext === 'xls' ||
    (bytes.length >= 4 &&
      bytes[0] === 0xd0 &&
      bytes[1] === 0xcf &&
      bytes[2] === 0x11 &&
      bytes[3] === 0xe0)
  ) {
    throw new Error(
      'Legacy binary .xls (Excel 97–2003) files cannot be safely parsed directly in-browser without risking macro/binary issues. Please open the file in Excel or Google Sheets and Save As .xlsx or .csv.'
    );
  }

  // Handle CSV
  if (ext === 'csv') {
    onProgress?.(55);
    const text = new TextDecoder('utf-8').decode(bytes);
    const indexedRows = parseCsvStringWithRowNumbers(text);
    onProgress?.(90);
    return finalizeIndexedMatrix(file, 'csv', ['CSV_Data'], 'CSV_Data', indexedRows, []);
  }

  // Handle .xlsx (must start with ZIP magic PK\x03\x04)
  if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    throw new Error(
      'This file does not appear to be a valid .xlsx Excel workbook (invalid ZIP signature or renamed file). Please check the file or save as .xlsx/.csv.'
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('The .xlsx file is corrupt or password-protected. Please upload an unencrypted .xlsx file.');
  }

  const warnings: string[] = [];
  if (zip.file('xl/vbaProject.bin')) {
    warnings.push('VBA macro binary detected and strictly ignored for security.');
  }

  onProgress?.(45);
  const parser = new DOMParser();

  // Read workbook.xml and workbook.xml.rels to discover worksheets & date system
  const wbFile = zip.file('xl/workbook.xml');
  const relsFile = zip.file('xl/_rels/workbook.xml.rels');
  if (!wbFile) {
    throw new Error('Invalid .xlsx structure: missing xl/workbook.xml.');
  }

  const wbDoc = parser.parseFromString(await wbFile.async('string'), 'application/xml');
  const wbPrNode = wbDoc.getElementsByTagName('workbookPr')[0];
  const is1904DateSystem = wbPrNode?.getAttribute('date1904') === '1';

  const relsDoc = relsFile
    ? parser.parseFromString(await relsFile.async('string'), 'application/xml')
    : null;

  const relMap = new Map<string, string>();
  if (relsDoc) {
    const relNodes = Array.from(relsDoc.getElementsByTagName('Relationship'));
    for (const rn of relNodes) {
      const id = rn.getAttribute('Id');
      const target = rn.getAttribute('Target');
      if (id && target) {
        relMap.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^xl\//, '')}`);
      }
    }
  }

  const sheetNodes = Array.from(wbDoc.getElementsByTagName('sheet'));
  const sheetEntries: Array<{ name: string; path: string }> = sheetNodes.map((sn, idx) => {
    const name = sn.getAttribute('name') || `Sheet${idx + 1}`;
    const rId = sn.getAttribute('r:id') || sn.getAttribute('id') || '';
    const mappedPath = relMap.get(rId) || `xl/worksheets/sheet${idx + 1}.xml`;
    return { name, path: mappedPath };
  });

  if (sheetEntries.length === 0) {
    throw new Error('No worksheets found inside the Excel workbook.');
  }

  // Pick requested sheet or auto-select first non-Instructions sheet
  let chosen = sheetEntries.find((s) => s.name === preferredSheetName);
  if (!chosen) {
    chosen =
      sheetEntries.find((s) => s.name.toLowerCase() !== 'instructions') || sheetEntries[0];
  }

  const wsFile = zip.file(chosen.path);
  if (!wsFile) {
    throw new Error(`Worksheet "${chosen.name}" could not be read from the workbook.`);
  }

  // Parse sharedStrings.xml cleanly — exclude <rPh> phonetic ruby nodes so cell text is never corrupted
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssDoc = parser.parseFromString(await ssFile.async('string'), 'application/xml');
    const siNodes = Array.from(ssDoc.getElementsByTagName('si'));
    for (const si of siNodes) {
      let text = '';
      for (const child of Array.from(si.childNodes)) {
        const tag = (child as Element).localName || child.nodeName;
        if (tag === 't') {
          text += child.textContent || '';
        } else if (tag === 'r') {
          const rTexts = Array.from((child as Element).getElementsByTagName('t'));
          text += rTexts.map((t) => t.textContent || '').join('');
        }
        // Strictly ignore <rPh> phonetic runs
      }
      sharedStrings.push(text);
    }
  }

  // Parse styles.xml to recognize ONLY genuine Excel date number formats (never currency/red-negative formats!)
  const dateStyleIndices = new Set<number>();
  const stylesFile = zip.file('xl/styles.xml');
  if (stylesFile) {
    try {
      const stDoc = parser.parseFromString(await stylesFile.async('string'), 'application/xml');
      // Built-in Excel date format IDs only (14-17, 22)
      const customDateFmtIds = new Set<number>([14, 15, 16, 17, 22]);
      const numFmts = Array.from(stDoc.getElementsByTagName('numFmt'));
      for (const nf of numFmts) {
        const id = Number(nf.getAttribute('numFmtId'));
        const code = nf.getAttribute('formatCode') || '';
        if (isExcelDateFormatCode(code)) {
          customDateFmtIds.add(id);
        }
      }
      const cellXfs = stDoc.getElementsByTagName('cellXfs')[0];
      if (cellXfs) {
        const xfs = Array.from(cellXfs.getElementsByTagName('xf'));
        xfs.forEach((xf, idx) => {
          const fmtId = Number(xf.getAttribute('numFmtId'));
          if (customDateFmtIds.has(fmtId)) {
            dateStyleIndices.add(idx);
          }
        });
      }
    } catch {}
  }

  onProgress?.(75);
  const wsDoc = parser.parseFromString(await wsFile.async('string'), 'application/xml');
  const rowNodes = Array.from(wsDoc.getElementsByTagName('row'));

  const indexedRows: Array<{ rowNumber: number; cells: string[] }> = [];
  let uncachedFormulaCount = 0;

  for (let rIdx = 0; rIdx < rowNodes.length; rIdx++) {
    const rNode = rowNodes[rIdx];
    const excelRowNum = Number(rNode.getAttribute('r')) || rIdx + 1;
    const cells = Array.from(rNode.getElementsByTagName('c'));
    const rowArr: string[] = [];

    for (const cNode of cells) {
      const ref = cNode.getAttribute('r') || '';
      const colLetters = ref.replace(/[0-9]/g, '');
      const colIdx = colLetters ? colLetterToIndex(colLetters) : rowArr.length;
      const cellType = cNode.getAttribute('t') || '';
      const styleIdx = Number(cNode.getAttribute('s') || '-1');

      let value = '';
      if (cellType === 's') {
        const vNode = cNode.getElementsByTagName('v')[0];
        const ssIdx = Number(vNode?.textContent || '-1');
        value = sharedStrings[ssIdx] ?? '';
      } else if (cellType === 'inlineStr') {
        const tNodes = Array.from(cNode.getElementsByTagName('t'));
        value = tNodes.map((t) => t.textContent || '').join('');
      } else if (cellType === 'str' || cellType === 'b') {
        const vNode = cNode.getElementsByTagName('v')[0];
        value = vNode?.textContent || '';
      } else if (cellType === 'e') {
        // Formula error cell (#REF!, #DIV/0!, #VALUE!, etc.) -> preserve so validation flags it
        const vNode = cNode.getElementsByTagName('v')[0];
        value = vNode?.textContent || '#ERROR';
      } else {
        // Numeric or cached formula value (NEVER evaluate <f> formula nodes!)
        const fNode = cNode.getElementsByTagName('f')[0];
        const vNode = cNode.getElementsByTagName('v')[0];
        const rawNumStr = vNode?.textContent || '';
        if (fNode && !rawNumStr) {
          uncachedFormulaCount++;
        }
        if (rawNumStr && dateStyleIndices.has(styleIdx) && /^\d+(\.\d+)?$/.test(rawNumStr)) {
          const serialNum = Number(rawNumStr);
          if (serialNum > 20000 && serialNum < 80000) {
            value = excelSerialToIsoDate(serialNum, is1904DateSystem);
          } else {
            value = rawNumStr;
          }
        } else {
          value = rawNumStr;
        }
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = sanitizeImportedText(value);
    }

    if (rowArr.some((v) => v.trim() !== '')) {
      indexedRows.push({ rowNumber: excelRowNum, cells: rowArr });
    }
  }

  if (uncachedFormulaCount > 0) {
    warnings.push(
      `${uncachedFormulaCount} Excel formula cell(s) had no cached value. Save the workbook in Excel or edit the affected cell(s) on the Final Review screen before importing.`
    );
  }

  onProgress?.(95);
  return finalizeIndexedMatrix(
    file,
    'xlsx',
    sheetEntries.map((s) => s.name),
    chosen.name,
    indexedRows,
    warnings
  );
}

function finalizeIndexedMatrix(
  file: File,
  fileFormat: 'xlsx' | 'csv',
  sheetNames: string[],
  selectedSheet: string,
  indexedRows: Array<{ rowNumber: number; cells: string[] }>,
  warnings: string[]
): ParsedSpreadsheetResult {
  if (indexedRows.length === 0) {
    throw new Error('The selected worksheet is completely empty.');
  }
  if (indexedRows.length === 1) {
    throw new Error(
      'The file contains only a header row and zero data rows. Add at least one data row before uploading.'
    );
  }

  const headerEntry = indexedRows[0];
  const rawHeaders = headerEntry.cells.map((h, i) => sanitizeImportedText(h) || `Column_${i + 1}`);
  const headerCounts = new Map<string, number>();
  const duplicateHeaderNames: string[] = [];
  const uniqueHeaders = rawHeaders.map((h) => {
    const key = h.toLowerCase();
    const count = headerCounts.get(key) || 0;
    headerCounts.set(key, count + 1);
    if (count > 0) {
      duplicateHeaderNames.push(h);
      return `${h} (${count + 1})`;
    }
    return h;
  });

  if (duplicateHeaderNames.length > 0) {
    warnings.push(
      `Duplicate column headers detected (${Array.from(new Set(duplicateHeaderNames)).join(', ')}). Renamed automatically for safe mapping.`
    );
  }

  const dataEntries = indexedRows.slice(1);
  if (dataEntries.length > MAX_IMPORT_ROWS) {
    throw new Error(
      `This file contains ${dataEntries.length.toLocaleString()} rows, exceeding the maximum ${MAX_IMPORT_ROWS.toLocaleString()} rows per import job. Please split into smaller files.`
    );
  }

  const rows: Record<string, string>[] = [];
  const rowNumbers: number[] = [];
  const hashParts: string[] = [selectedSheet, ...uniqueHeaders];

  for (const entry of dataEntries) {
    const obj: Record<string, string> = {};
    uniqueHeaders.forEach((hdr, idx) => {
      const val = sanitizeImportedText(entry.cells[idx] ?? '');
      obj[hdr] = val;
      hashParts.push(`${entry.rowNumber}:${val}`);
    });
    rows.push(obj);
    rowNumbers.push(entry.rowNumber);
  }

  return {
    sessionId: createMigrationSessionId(),
    fileContentHash: computeDeterministicContentHash(hashParts),
    fileName: file.name,
    fileSize: file.size,
    fileFormat,
    sheetNames,
    selectedSheet,
    headers: uniqueHeaders,
    rows,
    rowNumbers,
    warnings,
  };
}

/**
 * Automatic Column Mapping Engine.
 * Matches unambiguous headers automatically; flags ambiguous columns for explicit user confirmation.
 */
export function autoMapColumns(
  category: MigrationCategoryConfig,
  headers: string[],
  rows: Record<string, string>[],
  savedPreset?: Record<string, string | null>
): ColumnMappingEntry[] {
  const usedTargetKeys = new Set<string>();

  return headers.map((header) => {
    const sampleVal = rows.find((r) => (r[header] || '').trim() !== '')?.[header] || '';

    // 1. Check saved user preset first
    if (savedPreset && header in savedPreset) {
      const presetKey = savedPreset[header];
      if (presetKey === null) {
        return {
          uploadedColumn: header,
          targetFieldKey: null,
          status: 'ignored',
          sampleValue: sampleVal,
        };
      }
      if (category.fields.some((f) => f.key === presetKey) && !usedTargetKeys.has(presetKey)) {
        usedTargetKeys.add(presetKey);
        return {
          uploadedColumn: header,
          targetFieldKey: presetKey,
          status: 'manual',
          suggestedKey: presetKey,
          sampleValue: sampleVal,
        };
      }
    }

    const normalizedHeader = header
      .toLowerCase()
      .replace(/[*()_/\-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    // 2. Exact label or exact alias match -> unambiguous auto match
    const exactMatches = category.fields.filter((f) => {
      if (usedTargetKeys.has(f.key)) return false;
      const normLabel = f.label.toLowerCase().replace(/[*()_/\-]/g, ' ').replace(/\s+/g, ' ').trim();
      if (normalizedHeader === normLabel || normalizedHeader === f.key.toLowerCase()) {
        return true;
      }
      return f.aliases.some((al) => al.toLowerCase() === normalizedHeader);
    });

    if (exactMatches.length === 1) {
      usedTargetKeys.add(exactMatches[0].key);
      return {
        uploadedColumn: header,
        targetFieldKey: exactMatches[0].key,
        status: 'auto_matched',
        suggestedKey: exactMatches[0].key,
        sampleValue: sampleVal,
      };
    }

    // 3. Partial / fuzzy match -> mark as ambiguous so user confirms rather than silently assuming
    const fuzzyMatches = category.fields.filter((f) => {
      if (usedTargetKeys.has(f.key)) return false;
      return f.aliases.some(
        (al) =>
          normalizedHeader.includes(al.toLowerCase()) ||
          al.toLowerCase().includes(normalizedHeader)
      );
    });

    if (fuzzyMatches.length >= 1) {
      return {
        uploadedColumn: header,
        targetFieldKey: null,
        status: 'ambiguous',
        suggestedKey: fuzzyMatches[0].key,
        sampleValue: sampleVal,
      };
    }

    return {
      uploadedColumn: header,
      targetFieldKey: null,
      status: 'unmapped',
      sampleValue: sampleVal,
    };
  });
}

export function buildErrorExportRows(
  validatedRows: ValidatedMigrationRow[]
): Array<{
  excelRowNumber: number;
  rawRow: Record<string, string>;
  errorSummary: string;
  suggestedFix: string;
}> {
  return validatedRows
    .filter((r) => r.status === 'error' || r.issues.length > 0)
    .map((r) => ({
      excelRowNumber: r.excelRowNumber,
      rawRow: r.rawRow,
      errorSummary: r.issues
        .map((iss) => `[${iss.severity.toUpperCase()}] ${iss.fieldLabel}: ${iss.problem}`)
        .join(' | '),
      suggestedFix: r.issues.map((iss) => iss.suggestedCorrection).join(' | '),
    }));
}
