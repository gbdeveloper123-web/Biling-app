import {
  LegalPolicyDocument,
  LegalPolicySection,
  LegalIdentityConfiguration,
} from '../data/legalPoliciesData';

/**
 * Normalizes Unicode punctuation (e.g. ₹, —, ’, “, ”) to standard WinAnsi/PDF-safe ASCII
 * so standard PDF Type1 Helvetica fonts render every character cleanly without clipping or garbled bytes.
 */
function sanitizePdfText(input: string): string {
  return (input || '')
    .replace(/₹/g, 'INR ')
    .replace(/[—–]/g, '-')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/•/g, '*')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapePdfLiteral(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function wrapTextToLines(text: string, maxCharsPerLine: number): string[] {
  const clean = sanitizePdfText(text);
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    if (!currentLine) {
      currentLine = word;
    } else if (currentLine.length + 1 + word.length <= maxCharsPerLine) {
      currentLine += ' ' + word;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }
  if (currentLine) {
    lines.push(currentLine);
  }
  return lines;
}

interface PdfLineItem {
  text: string;
  font: 'F1' | 'F2'; // F1 = Helvetica, F2 = Helvetica-Bold
  fontSize: number;
  lineHeight: number;
  indent: number;
  colorRgb?: [number, number, number];
  extraSpaceBefore?: number;
}

/**
 * Generates a real, multi-page A4 PDF binary document containing the complete published Terms & Conditions
 * with page headers, page numbers ("Page X of Y"), business identity, version number, effective date,
 * and all 24 numbered sections and subsections.
 */
export function downloadTermsAndConditionsPdf(params: {
  policy: LegalPolicyDocument;
  sections: LegalPolicySection[];
  versionNumber: string;
  effectiveDate: string;
  lastUpdatedDate: string;
  legalIdentity: LegalIdentityConfiguration;
}): void {
  const {
    policy,
    sections,
    versionNumber,
    effectiveDate,
    lastUpdatedDate,
    legalIdentity,
  } = params;

  const items: PdfLineItem[] = [];

  // Title Block
  items.push({
    text: `${legalIdentity.platformBrand} - ${legalIdentity.tagline} (Powered by ${legalIdentity.poweredBy})`,
    font: 'F2',
    fontSize: 10,
    lineHeight: 15,
    indent: 0,
    colorRgb: [0.035, 0.518, 0.89],
  });
  items.push({
    text: `POLICY ${policy.policyNumberFormatted}: ${policy.fullTitleEn}`,
    font: 'F2',
    fontSize: 16,
    lineHeight: 22,
    indent: 0,
    colorRgb: [0.118, 0.153, 0.18],
  });
  items.push({
    text: `Contracting Business: ${legalIdentity.businessName} (${legalIdentity.businessStructure}) | GSTIN: ${legalIdentity.gstin}`,
    font: 'F2',
    fontSize: 9.5,
    lineHeight: 14,
    indent: 0,
    colorRgb: [0.2, 0.25, 0.3],
  });
  items.push({
    text: `Business Unit: ${legalIdentity.businessUnit} | Applicable Region: ${policy.applicableRegion} | Currency: INR`,
    font: 'F1',
    fontSize: 9,
    lineHeight: 13,
    indent: 0,
    colorRgb: [0.39, 0.45, 0.54],
  });
  items.push({
    text: `Published Version: ${versionNumber} | Effective Date: ${effectiveDate} | Last Updated: ${lastUpdatedDate}`,
    font: 'F2',
    fontSize: 9,
    lineHeight: 16,
    indent: 0,
    colorRgb: [0.118, 0.153, 0.18],
  });
  items.push({
    text: '----------------------------------------------------------------------------------------------------------------',
    font: 'F1',
    fontSize: 8.5,
    lineHeight: 14,
    indent: 0,
    colorRgb: [0.75, 0.78, 0.82],
  });

  // Render all 24 sections
  sections.forEach((sec) => {
    const sectionHeaderLines = wrapTextToLines(
      `SECTION ${sec.number} - ${sec.titleEn.toUpperCase()}`,
      78
    );
    sectionHeaderLines.forEach((line, idx) => {
      items.push({
        text: line,
        font: 'F2',
        fontSize: 11.5,
        lineHeight: 16,
        indent: 0,
        colorRgb: [0.035, 0.518, 0.89],
        extraSpaceBefore: idx === 0 ? 10 : 0,
      });
    });

    (sec.contentEn || []).forEach((para) => {
      const wrapped = wrapTextToLines(para, 92);
      wrapped.forEach((line, idx) => {
        items.push({
          text: line,
          font: 'F1',
          fontSize: 9.5,
          lineHeight: 13.5,
          indent: 0,
          colorRgb: [0.118, 0.153, 0.18],
          extraSpaceBefore: idx === 0 ? 4 : 0,
        });
      });
    });

    if (sec.bulletsEn && sec.bulletsEn.length > 0) {
      sec.bulletsEn.forEach((bullet) => {
        const wrapped = wrapTextToLines(`* ${bullet}`, 88);
        wrapped.forEach((line, idx) => {
          items.push({
            text: line,
            font: 'F1',
            fontSize: 9.2,
            lineHeight: 13,
            indent: idx === 0 ? 10 : 18,
            colorRgb: [0.15, 0.2, 0.25],
            extraSpaceBefore: idx === 0 ? 2 : 0,
          });
        });
      });
    }

    if (sec.subsectionsEn && sec.subsectionsEn.length > 0) {
      sec.subsectionsEn.forEach((sub) => {
        const subTitleLines = wrapTextToLines(`${sub.code} ${sub.heading}`, 84);
        subTitleLines.forEach((line, idx) => {
          items.push({
            text: line,
            font: 'F2',
            fontSize: 10,
            lineHeight: 14,
            indent: 4,
            colorRgb: [0.118, 0.153, 0.18],
            extraSpaceBefore: idx === 0 ? 6 : 0,
          });
        });

        sub.paragraphs.forEach((p) => {
          const wrapped = wrapTextToLines(p, 90);
          wrapped.forEach((line, idx) => {
            items.push({
              text: line,
              font: 'F1',
              fontSize: 9.5,
              lineHeight: 13.5,
              indent: 4,
              colorRgb: [0.118, 0.153, 0.18],
              extraSpaceBefore: idx === 0 ? 3 : 0,
            });
          });
        });

        if (sub.bullets && sub.bullets.length > 0) {
          sub.bullets.forEach((b) => {
            const wrapped = wrapTextToLines(`- ${b}`, 86);
            wrapped.forEach((line, idx) => {
              items.push({
                text: line,
                font: 'F1',
                fontSize: 9.2,
                lineHeight: 13,
                indent: idx === 0 ? 14 : 22,
                colorRgb: [0.15, 0.2, 0.25],
                extraSpaceBefore: idx === 0 ? 2 : 0,
              });
            });
          });
        }
      });
    }

    // In Section 24, append verified contact fields if configured
    if (sec.number === '24') {
      const verifiedContacts: string[] = [];
      if (legalIdentity.proprietorLegalName?.trim()) {
        verifiedContacts.push(`Proprietor Legal Name: ${legalIdentity.proprietorLegalName.trim()}`);
      }
      if (legalIdentity.registeredAddress?.trim()) {
        verifiedContacts.push(`Registered Address: ${legalIdentity.registeredAddress.trim()}`);
      }
      if (legalIdentity.supportEmail?.trim()) {
        verifiedContacts.push(`Official Support Email: ${legalIdentity.supportEmail.trim()}`);
      }
      if (legalIdentity.contactNumber?.trim()) {
        verifiedContacts.push(`Contact Telephone: ${legalIdentity.contactNumber.trim()}`);
      }
      if (legalIdentity.grievanceContact?.trim()) {
        verifiedContacts.push(`Grievance Redressal Contact: ${legalIdentity.grievanceContact.trim()}`);
      }
      verifiedContacts.forEach((vc) => {
        wrapTextToLines(vc, 88).forEach((line) => {
          items.push({
            text: line,
            font: 'F2',
            fontSize: 9.5,
            lineHeight: 13.5,
            indent: 4,
            colorRgb: [0.118, 0.153, 0.18],
            extraSpaceBefore: 2,
          });
        });
      });
    }
  });

  // Footer Sign-off
  items.push({
    text: '----------------------------------------------------------------------------------------------------------------',
    font: 'F1',
    fontSize: 8.5,
    lineHeight: 14,
    indent: 0,
    colorRgb: [0.75, 0.78, 0.82],
    extraSpaceBefore: 10,
  });
  items.push({
    text: `End of Policy 01: Terms & Conditions | ${legalIdentity.platformBrand} (Business Unit of ${legalIdentity.poweredBy}) | Version ${versionNumber}`,
    font: 'F2',
    fontSize: 9,
    lineHeight: 14,
    indent: 0,
    colorRgb: [0.2, 0.25, 0.3],
  });

  // Paginate onto A4 Pages (595.28 x 841.89 pt)
  const PAGE_WIDTH = 595.28;
  const PAGE_HEIGHT = 841.89;
  const MARGIN_LEFT = 48;
  const TOP_START_Y = PAGE_HEIGHT - 64;
  const BOTTOM_LIMIT_Y = 58;

  const pages: Array<Array<{ item: PdfLineItem; y: number }>> = [];
  let currentPage: Array<{ item: PdfLineItem; y: number }> = [];
  let cursorY = TOP_START_Y;

  for (const item of items) {
    const neededHeight = (item.extraSpaceBefore || 0) + item.lineHeight;
    if (cursorY - neededHeight < BOTTOM_LIMIT_Y && currentPage.length > 0) {
      pages.push(currentPage);
      currentPage = [];
      cursorY = TOP_START_Y;
    }
    cursorY -= item.extraSpaceBefore || 0;
    currentPage.push({ item, y: cursorY });
    cursorY -= item.lineHeight;
  }
  if (currentPage.length > 0) {
    pages.push(currentPage);
  }

  const totalPages = pages.length;

  // Build PDF 1.4 Objects
  // Obj 1: Catalog
  // Obj 2: Pages
  // Obj 3: Font F1 (Helvetica)
  // Obj 4: Font F2 (Helvetica-Bold)
  // For each page i (0..totalPages-1):
  //   Page Obj = 5 + i * 2
  //   Content Stream Obj = 6 + i * 2
  const objects: string[] = [];

  const pageObjectNumbers: number[] = [];
  for (let i = 0; i < totalPages; i++) {
    pageObjectNumbers.push(5 + i * 2);
  }

  objects.push(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj`);
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectNumbers
      .map((n) => `${n} 0 R`)
      .join(' ')}] /Count ${totalPages} >>\nendobj`
  );
  objects.push(
    `3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj`
  );
  objects.push(
    `4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj`
  );

  pages.forEach((pageLines, pageIndex) => {
    const pageObjNum = 5 + pageIndex * 2;
    const streamObjNum = 6 + pageIndex * 2;

    const streamCommands: string[] = [];

    // Running Top Header on every page
    streamCommands.push('BT');
    streamCommands.push('/F1 8 Tf');
    streamCommands.push('0.4 0.45 0.52 rg');
    const headerText = sanitizePdfText(
      `VYAPARRISE (Unit of GOLDEN BAZAAR | GSTIN: ${legalIdentity.gstin}) - Policy 01: Terms & Conditions (${versionNumber})`
    );
    streamCommands.push(`1 0 0 1 ${MARGIN_LEFT} ${(PAGE_HEIGHT - 36).toFixed(2)} Tm`);
    streamCommands.push(`(${escapePdfLiteral(headerText)}) Tj`);
    streamCommands.push('ET');

    // Body lines
    for (const entry of pageLines) {
      const { item, y } = entry;
      const [r, g, b] = item.colorRgb || [0.118, 0.153, 0.18];
      const x = MARGIN_LEFT + (item.indent || 0);
      streamCommands.push('BT');
      streamCommands.push(`/${item.font} ${item.fontSize} Tf`);
      streamCommands.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
      streamCommands.push(`1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm`);
      streamCommands.push(`(${escapePdfLiteral(item.text)}) Tj`);
      streamCommands.push('ET');
    }

    // Running Bottom Footer with Page Number ("Page X of Y") and Effective Date
    const footerLeft = sanitizePdfText(
      `VYAPARRISE Powered by GOLDEN BAZAAR | Effective Date: ${effectiveDate}`
    );
    const footerRight = `Page ${pageIndex + 1} of ${totalPages}`;
    streamCommands.push('BT');
    streamCommands.push('/F1 8 Tf');
    streamCommands.push('0.4 0.45 0.52 rg');
    streamCommands.push(`1 0 0 1 ${MARGIN_LEFT} 30 Tm`);
    streamCommands.push(`(${escapePdfLiteral(footerLeft)}) Tj`);
    streamCommands.push('ET');

    streamCommands.push('BT');
    streamCommands.push('/F2 8.5 Tf');
    streamCommands.push('0.12 0.15 0.18 rg');
    streamCommands.push(`1 0 0 1 ${(PAGE_WIDTH - MARGIN_LEFT - 60).toFixed(2)} 30 Tm`);
    streamCommands.push(`(${escapePdfLiteral(footerRight)}) Tj`);
    streamCommands.push('ET');

    const streamData = streamCommands.join('\n');

    objects.push(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${streamObjNum} 0 R >>\nendobj`
    );
    objects.push(
      `${streamObjNum} 0 obj\n<< /Length ${streamData.length} >>\nstream\n${streamData}\nendstream\nendobj`
    );
  });

  // Assemble PDF file with cross-reference table
  let pdfContent = '%PDF-1.4\n';
  const offsets: number[] = [0];

  for (const objStr of objects) {
    offsets.push(pdfContent.length);
    pdfContent += objStr + '\n';
  }

  const xrefOffset = pdfContent.length;
  pdfContent += `xref\n0 ${objects.length + 1}\n`;
  pdfContent += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    const padded = String(offsets[i]).padStart(10, '0');
    pdfContent += `${padded} 00000 n \n`;
  }

  pdfContent += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdfContent], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeVersion = (versionNumber || 'v1.0.0').replace(/[^a-zA-Z0-9._-]/g, '_');
  a.href = url;
  a.download = `VYAPARRISE_Policy_01_Terms_And_Conditions_${safeVersion}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
