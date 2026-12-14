import { Business, Invoice } from '../types';
import { formatCurrency, formatDate, numberToIndianWords } from './formatters';

/**
 * Standard A4 dimensions in PostScript points (72 DPI):
 * 210mm × 297mm = 595.28pt × 841.89pt
 */
const A4_PT_WIDTH = 595.28;
const A4_PT_HEIGHT = 841.89;

/**
 * High-resolution A4 pixel dimensions (~200 DPI for ultra-crisp text & barcodes):
 * 1654px × 2339px (exact 1 : 1.4142 A4 aspect ratio)
 */
export const A4_CANVAS_WIDTH = 1654;
export const A4_CANVAS_HEIGHT = 2339;

/**
 * Converts a base64 Data URL into a Uint8Array binary buffer
 */
function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

/**
 * Builds a valid multi-page PDF 1.4 binary document from an array of A4 HTMLCanvasElements.
 * Every page is placed in a strict standard A4 MediaBox [0 0 595.28 841.89] with crisp high-res rendering.
 */
export function buildA4PdfBlobFromCanvases(canvases: HTMLCanvasElement[]): Blob {
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // 1-based object index offsets
  let currentLength = 0;

  const pushText = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    currentLength += bytes.length;
  };

  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentLength += bytes.length;
  };

  const startObj = (id: number) => {
    offsets[id] = currentLength;
    pushText(`${id} 0 obj\n`);
  };

  const endObj = () => {
    pushText(`\nendobj\n`);
  };

  // PDF Header (with binary comment as required by PDF spec)
  pushText(`%PDF-1.4\n%\xE2\xE3\xCF\xD3\n`);

  const pageCount = canvases.length;
  // Object ID allocation:
  // 1 = Catalog
  // 2 = Pages
  // For each page i (0..pageCount-1):
  //   pageObjId = 3 + i * 3
  //   contentObjId = 4 + i * 3
  //   imageObjId = 5 + i * 3

  const pageObjIds: number[] = [];
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(3 + i * 3);
  }

  // Object 1: Catalog
  startObj(1);
  pushText(`<< /Type /Catalog /Pages 2 0 R >>`);
  endObj();

  // Object 2: Pages Tree
  startObj(2);
  pushText(
    `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>`
  );
  endObj();

  // Write each page, its content stream, and its high-res JPEG XObject
  for (let i = 0; i < pageCount; i++) {
    const canvas = canvases[i];
    const pageObjId = 3 + i * 3;
    const contentObjId = 4 + i * 3;
    const imageObjId = 5 + i * 3;
    const imgName = `/Im${i + 1}`;

    const jpegDataUrl = canvas.toDataURL('image/jpeg', 0.96);
    const jpegBytes = dataUrlToUint8Array(jpegDataUrl);

    // Content stream scales the high-res image to exact A4 point dimensions
    const contentStream = `q\n${A4_PT_WIDTH.toFixed(2)} 0 0 ${A4_PT_HEIGHT.toFixed(2)} 0 0 cm\n${imgName} Do\nQ`;
    const contentBytes = encoder.encode(contentStream);

    // Page Object
    startObj(pageObjId);
    pushText(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4_PT_WIDTH.toFixed(2)} ${A4_PT_HEIGHT.toFixed(
        2
      )}] /Resources << /XObject << ${imgName} ${imageObjId} 0 R >> >> /Contents ${contentObjId} 0 R >>`
    );
    endObj();

    // Content Stream Object
    startObj(contentObjId);
    pushText(`<< /Length ${contentBytes.length} >>\nstream\n`);
    pushBytes(contentBytes);
    pushText(`\nendstream`);
    endObj();

    // Image XObject (DCTDecode = JPEG)
    startObj(imageObjId);
    pushText(
      `<< /Type /XObject /Subtype /Image /Width ${canvas.width} /Height ${canvas.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    pushBytes(jpegBytes);
    pushText(`\nendstream`);
    endObj();
  }

  // XRef Table
  const totalObjects = 2 + pageCount * 3;
  const xrefStart = currentLength;
  pushText(`xref\n0 ${totalObjects + 1}\n`);
  pushText(`0000000000 65535 f \n`);
  for (let id = 1; id <= totalObjects; id++) {
    const offsetStr = String(offsets[id] || 0).padStart(10, '0');
    pushText(`${offsetStr} 00000 n \n`);
  }

  // Trailer
  pushText(
    `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );

  return new Blob(chunks as BlobPart[], { type: 'application/pdf' });
}

/**
 * Triggers a browser file download for a PDF Blob
 */
export function triggerPdfBlobDownload(blob: Blob, fileName: string): void {
  const cleanName = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = cleanName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
}

/**
 * Renders a crisp, standard A4 Tax Invoice onto a high-resolution canvas (1654 × 2339 px)
 * and downloads it as a true A4 PDF document.
 */
export async function downloadCrispA4InvoicePdf(
  invoice: Invoice,
  business: Business,
  accentColor = '#0984E3'
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = A4_CANVAS_WIDTH;
  canvas.height = A4_CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  const W = canvas.width;
  const H = canvas.height;
  const M = 76; // 76px margin (~11.5mm on A4)

  // 1. Crisp White A4 Background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, W, H);

  // Top Accent Bar
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, W, 16);

  let y = M + 10;

  // 2. Header Section: Business Info (Left) & Tax Invoice Badge (Right)
  ctx.fillStyle = accentColor;
  ctx.font = '900 40px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText((business.name || 'VYAPARRISE ENTERPRISE').toUpperCase(), M, y + 32);

  ctx.fillStyle = '#334155';
  ctx.font = '600 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `${business.address || ''}${business.city ? `, ${business.city}` : ''}${
      business.state ? `, ${business.state}` : ''
    } ${business.pinCode ? `- ${business.pinCode}` : ''}`.trim(),
    M,
    y + 66
  );

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px "Courier New", Courier, monospace';
  ctx.fillText(
    `GSTIN: ${business.gstin || 'URP'}   |   Phone: ${business.phone || 'N/A'}${
      business.email ? `   |   ${business.email}` : ''
    }`,
    M,
    y + 96
  );

  // Right Header: TAX INVOICE Box
  const badgeW = 310;
  const badgeH = 50;
  ctx.fillStyle = accentColor;
  ctx.fillRect(W - M - badgeW, y, badgeW, badgeH);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TAX INVOICE (A4)', W - M - badgeW / 2, y + 33);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px "Courier New", Courier, monospace';
  ctx.fillText(`Invoice No: #${invoice.invoiceNo}`, W - M, y + 80);

  ctx.fillStyle = '#475569';
  ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `Invoice Date: ${formatDate(invoice.invoiceDate)}   |   Due: ${formatDate(invoice.dueDate)}`,
    W - M,
    y + 108
  );

  y += 136;

  // Divider Line
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(M, y);
  ctx.lineTo(W - M, y);
  ctx.stroke();

  y += 28;

  // 3. Billed To & Payment Summary Box
  const infoBoxH = 156;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(M, y, W - M * 2, infoBoxH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.strokeRect(M, y, W - M * 2, infoBoxH);

  // Left: Customer Info
  ctx.textAlign = 'left';
  ctx.fillStyle = accentColor;
  ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('BILLED TO (CUSTOMER DETAILS)', M + 24, y + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(invoice.customerName || 'Walk-in Customer', M + 24, y + 66);

  ctx.fillStyle = '#334155';
  ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `Phone: ${invoice.customerPhone || 'N/A'}   |   GSTIN: ${invoice.customerGstin || 'Unregistered'}`,
    M + 24,
    y + 98
  );
  if (invoice.customerAddress) {
    ctx.fillText(invoice.customerAddress.slice(0, 75), M + 24, y + 128);
  }

  // Right: Payment & Supply Info
  ctx.textAlign = 'right';
  ctx.fillStyle = accentColor;
  ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('PAYMENT & SUPPLY STATUS', W - M - 24, y + 32);

  ctx.fillStyle = '#0F172A';
  ctx.font = '800 22px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `Status: ${invoice.paymentStatus.toUpperCase().replace('_', ' ')}`,
    W - M - 24,
    y + 66
  );

  ctx.fillStyle = '#334155';
  ctx.font = '600 19px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    `Payment Mode: ${(invoice.paymentMethod || 'CASH').toUpperCase()}${
      business.invoiceSettings?.showDeliveryThrough !== false && invoice.deliveryThrough
        ? `   |   Delivery Through: ${invoice.deliveryThrough.slice(0, 28)}`
        : ''
    }`,
    W - M - 24,
    y + 98
  );
  ctx.fillText(
    `Supply Type: ${invoice.isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}`,
    W - M - 24,
    y + 128
  );

  y += infoBoxH + 30;

  // 4. Line Items Table Header
  const tableW = W - M * 2;
  const colX = [
    M, // #
    M + 65, // Item Description
    M + 610, // HSN
    M + 755, // Qty
    M + 890, // Rate
    M + 1075, // Taxable
    M + 1245, // GST %
    W - M, // Total (right aligned)
  ];

  const headerH = 52;
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(M, y, tableW, headerH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('#', colX[0] + 16, y + 33);
  ctx.fillText('ITEM DESCRIPTION', colX[1] + 10, y + 33);
  ctx.fillText('HSN/SAC', colX[2] + 10, y + 33);
  ctx.fillText('QTY', colX[3] + 10, y + 33);
  ctx.fillText('RATE', colX[4] + 10, y + 33);
  ctx.fillText('TAXABLE', colX[5] + 10, y + 33);
  ctx.fillText('GST', colX[6] + 10, y + 33);
  ctx.textAlign = 'right';
  ctx.fillText('AMOUNT', colX[7] - 18, y + 33);

  y += headerH;

  // Table Rows (up to 16 items comfortably on single A4 page)
  const rowH = 54;
  const visibleItems = invoice.items.slice(0, 16);
  visibleItems.forEach((item, idx) => {
    ctx.fillStyle = idx % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
    ctx.fillRect(M, y, tableW, rowH);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(M, y + rowH);
    ctx.lineTo(W - M, y + rowH);
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(String(idx + 1), colX[0] + 16, y + 34);
    ctx.fillText((item.productName || 'Item').slice(0, 32), colX[1] + 10, y + 34);

    ctx.font = '600 17px "Courier New", Courier, monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText(item.hsn || '9983', colX[2] + 10, y + 34);
    ctx.fillText(`${item.quantity} ${item.unit || 'PCS'}`, colX[3] + 10, y + 34);
    ctx.fillText(formatCurrency(item.price), colX[4] + 10, y + 34);
    ctx.fillText(formatCurrency(item.taxableAmount), colX[5] + 10, y + 34);
    ctx.fillText(`${item.gstRate}%`, colX[6] + 10, y + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0F172A';
    ctx.font = '800 19px "Courier New", Courier, monospace';
    ctx.fillText(formatCurrency(item.total), colX[7] - 18, y + 34);

    y += rowH;
  });

  // Outer border around table
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.strokeRect(M, y - visibleItems.length * rowH - headerH, tableW, visibleItems.length * rowH + headerH);

  y += 34;

  // 5. Totals & Words Section
  const totalsW = 540;
  const totalsX = W - M - totalsW;

  // Left side: Amount in words & Bank details
  ctx.textAlign = 'left';
  ctx.fillStyle = accentColor;
  ctx.font = '800 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('AMOUNT IN WORDS:', M, y + 24);

  ctx.fillStyle = '#0F172A';
  ctx.font = '700 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(numberToIndianWords(invoice.grandTotal).slice(0, 62), M, y + 54);

  if (business.bankDetails?.accountNo) {
    ctx.fillStyle = '#334155';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(
      `Bank: ${business.bankDetails.bankName}  |  A/C: ${business.bankDetails.accountNo}  |  IFSC: ${business.bankDetails.ifsc}`,
      M,
      y + 104
    );
  }
  if (business.upiId) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px "Courier New", Courier, monospace';
    ctx.fillText(`UPI ID for Payment: ${business.upiId}`, M, y + 136);
  }

  // Right side: Summary Box
  const summaryRows: Array<{ label: string; value: string; bold?: boolean; highlight?: boolean }> = [
    { label: 'Taxable Subtotal:', value: formatCurrency(invoice.taxableAmount) },
  ];
  if (invoice.isInterState) {
    summaryRows.push({ label: 'IGST Output Tax:', value: formatCurrency(invoice.igstAmount) });
  } else {
    summaryRows.push({ label: 'CGST Output Tax:', value: formatCurrency(invoice.cgstAmount) });
    summaryRows.push({ label: 'SGST Output Tax:', value: formatCurrency(invoice.sgstAmount) });
  }
  summaryRows.push({
    label: 'GRAND TOTAL:',
    value: formatCurrency(invoice.grandTotal),
    bold: true,
    highlight: true,
  });
  summaryRows.push({
    label: 'Amount Received:',
    value: formatCurrency(invoice.amountPaid),
  });
  if (invoice.balanceDue > 0) {
    summaryRows.push({
      label: 'Balance Due:',
      value: formatCurrency(invoice.balanceDue),
      bold: true,
    });
  }

  let sumY = y;
  summaryRows.forEach((row) => {
    const rH = row.highlight ? 56 : 42;
    ctx.fillStyle = row.highlight ? accentColor : '#F8FAFC';
    ctx.fillRect(totalsX, sumY, totalsW, rH);
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(totalsX, sumY, totalsW, rH);

    ctx.textAlign = 'left';
    ctx.fillStyle = row.highlight ? '#FFFFFF' : '#334155';
    ctx.font = `${row.bold ? '900' : '600'} ${row.highlight ? '22px' : '18px'} -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.fillText(row.label, totalsX + 20, sumY + (row.highlight ? 36 : 27));

    ctx.textAlign = 'right';
    ctx.fillStyle = row.highlight ? '#FFFFFF' : '#0F172A';
    ctx.font = `${row.bold ? '900' : '700'} ${row.highlight ? '24px' : '19px'} "Courier New", Courier, monospace`;
    ctx.fillText(row.value, totalsX + totalsW - 20, sumY + (row.highlight ? 36 : 27));

    sumY += rH;
  });

  // 6. Footer Terms & Authorized Signatory at bottom of A4 page
  const footerY = H - 240;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(M, footerY);
  ctx.lineTo(W - M, footerY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 18px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText('TERMS & CONDITIONS:', M, footerY + 34);

  ctx.fillStyle = '#475569';
  ctx.font = '500 16px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  const termsLines = (
    business.invoiceSettings.terms ||
    '1. Goods once sold will be exchanged within 7 days.\n2. Subject to local jurisdiction.'
  )
    .split('\n')
    .slice(0, 3);
  termsLines.forEach((line, idx) => {
    ctx.fillText(line.slice(0, 75), M, footerY + 64 + idx * 26);
  });

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '800 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(`For ${business.name}`, W - M, footerY + 36);

  ctx.fillStyle = '#475569';
  ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    business.invoiceSettings.authorizedSignatoryName || business.ownerName || 'Authorized Signatory',
    W - M,
    footerY + 115
  );

  // Bottom Branding Strip
  ctx.fillStyle = '#64748B';
  ctx.textAlign = 'center';
  ctx.font = '700 15px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
  ctx.fillText(
    'Generated with VYAPARRISE • Standard A4 Tax Invoice (210mm × 297mm)',
    W / 2,
    H - 42
  );

  const pdfBlob = buildA4PdfBlobFromCanvases([canvas]);
  triggerPdfBlobDownload(pdfBlob, `Tax_Invoice_${invoice.invoiceNo}.pdf`);
}

/**
 * Prints the rendered invoice DOM element in a dedicated A4 portrait iframe
 * with all current stylesheets preserved, ensuring 100% crisp A4 proportions.
 */
export function printElementAsCrispA4(element: HTMLElement | null, documentTitle: string): void {
  if (!element || typeof document === 'undefined') {
    window.print();
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const styleNodes = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'));
  const stylesHtml = styleNodes.map((node) => node.outerHTML).join('\n');

  const clone = element.cloneNode(true) as HTMLElement;
  clone.style.transform = 'none';
  clone.style.width = '210mm';
  clone.style.minWidth = '210mm';
  clone.style.maxWidth = '210mm';
  clone.style.margin = '0 auto';
  clone.style.boxShadow = 'none';

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${documentTitle}</title>
  ${stylesHtml}
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
    html, body {
      margin: 0 !important;
      padding: 0 !important;
      background: #FFFFFF !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .a4-print-root {
      width: 100% !important;
      max-width: 210mm !important;
      margin: 0 auto !important;
    }
  </style>
</head>
<body>
  <div class="a4-print-root">
    ${clone.outerHTML}
  </div>
</body>
</html>`;

  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 3000);
      }
    }, 350);
  } else {
    window.print();
  }
}
