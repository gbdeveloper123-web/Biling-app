import { Product, BarcodeFormat, Business } from '../types';
import { encodeBarcodeBits, detectBarcodeFormat } from './barcodeEngine';
import { downloadFilesAsZip, FileToZip } from './zipDownloader';
import { formatCurrency } from './formatters';
import { buildA4PdfBlobFromCanvases, triggerPdfBlobDownload } from './a4PdfEngine';

/**
 * Generates clean standalone SVG markup for a barcode label
 */
export function generateBarcodeSvgString(
  barcodeValue: string,
  format?: BarcodeFormat,
  productName = '',
  sku = '',
  price = 0,
  businessName = ''
): string {
  const cleanVal = (barcodeValue || '').trim();
  const resolvedFormat = format || detectBarcodeFormat(cleanVal);
  const bits = encodeBarcodeBits(cleanVal, resolvedFormat);

  const quietZone = 10;
  const totalModules = bits.length + quietZone * 2;
  const barHeight = 44;
  const totalHeight = 92;
  const svgWidth = Math.max(200, totalModules * 2);

  const rects: Array<{ x: number; w: number }> = [];
  let i = 0;
  while (i < bits.length) {
    if (bits[i] === '1') {
      let run = 1;
      while (i + run < bits.length && bits[i + run] === '1') {
        run++;
      }
      rects.push({ x: quietZone + i, w: run });
      i += run;
    } else {
      i++;
    }
  }

  const rectsSvg = rects
    .map(
      (r) =>
        `<rect x="${((r.x / totalModules) * svgWidth).toFixed(1)}" y="24" width="${(
          (r.w / totalModules) *
          svgWidth
        ).toFixed(1)}" height="${barHeight}" fill="#000000" />`
    )
    .join('\n    ');

  const safeProdName = (productName || 'PRODUCT').replace(/[<&>"]/g, '');
  const safeBiz = (businessName || '').replace(/[<&>"]/g, '');
  const safeSku = (sku || '').replace(/[<&>"]/g, '');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${svgWidth} ${totalHeight}" width="${svgWidth}" height="${totalHeight}">
  <style>
    .biz-text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9px; font-weight: 700; fill: #636E72; text-anchor: middle; letter-spacing: 0.05em; }
    .name-text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 11px; font-weight: 800; fill: #1E272E; text-anchor: middle; }
    .code-text { font-family: "Courier New", Courier, monospace; font-size: 11px; font-weight: 700; fill: #1E272E; text-anchor: middle; letter-spacing: 0.18em; }
    .mrp-text { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; font-size: 9px; font-weight: 700; fill: #0984E3; text-anchor: middle; }
  </style>
  <rect x="0" y="0" width="${svgWidth}" height="${totalHeight}" fill="#FFFFFF" rx="4" />
  ${safeBiz ? `<text x="${svgWidth / 2}" y="10" class="biz-text">${safeBiz}</text>` : ''}
  <text x="${svgWidth / 2}" y="${safeBiz ? 20 : 16}" class="name-text">${safeProdName.slice(0, 28)}</text>
  ${rectsSvg}
  <text x="${svgWidth / 2}" y="${totalHeight - 14}" class="code-text">${cleanVal}</text>
  <text x="${svgWidth / 2}" y="${totalHeight - 3}" class="mrp-text">MRP: ₹${price} ${safeSku ? `| SKU: ${safeSku}` : ''}</text>
</svg>`;
}

/**
 * Downloads a single product barcode as a standalone vector SVG file
 */
export function downloadBarcodeSvg(product: Product, businessName = 'VYAPARRISE'): void {
  if (!product.barcode) {
    throw new Error('This product does not have a barcode assigned.');
  }
  const svgMarkup = generateBarcodeSvgString(
    product.barcode,
    product.barcodeFormat,
    product.name,
    product.sku,
    product.sellingPrice || product.mrp,
    businessName
  );

  const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Barcode_${(product.sku || product.id).replace(/\s+/g, '_')}_${product.barcode}.svg`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads a single product barcode as a crisp 300-DPI PNG image file via HTML5 Canvas
 */
export function downloadBarcodePng(product: Product, businessName = 'VYAPARRISE'): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!product.barcode) {
      reject(new Error('This product does not have a barcode assigned.'));
      return;
    }

    const cleanVal = product.barcode.trim();
    const resolvedFormat = product.barcodeFormat || detectBarcodeFormat(cleanVal);
    const bits = encodeBarcodeBits(cleanVal, resolvedFormat);

    const scale = 3; // 3x multiplier for high-density optical barcode scanner legibility
    const quietZone = 12;
    const barWidth = 2 * scale;
    const barHeight = 54 * scale;
    const totalWidth = (bits.length + quietZone * 2) * (2 * scale);
    const totalHeight = barHeight + 46 * scale;

    const canvas = document.createElement('canvas');
    canvas.width = totalWidth;
    canvas.height = totalHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D context is unavailable in this environment.'));
      return;
    }

    // 1. Crisp White Background with border
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, totalWidth, totalHeight);

    // 2. Business Name
    if (businessName) {
      ctx.fillStyle = '#636E72';
      ctx.font = `bold ${8 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(businessName.slice(0, 32).toUpperCase(), totalWidth / 2, 10 * scale);
    }

    // 3. Product Name
    ctx.fillStyle = '#1E272E';
    ctx.font = `bold ${10 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(product.name.slice(0, 30), totalWidth / 2, 19 * scale);

    // 4. Vertical Black Bars
    ctx.fillStyle = '#000000';
    let curX = quietZone * 2 * scale;
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        ctx.fillRect(curX, 23 * scale, barWidth, barHeight);
      }
      curX += barWidth;
    }

    // 5. Human-readable Barcode text
    ctx.fillStyle = '#1E272E';
    ctx.font = `bold ${11 * scale}px "Courier New", Courier, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(cleanVal, totalWidth / 2, 23 * scale + barHeight + 13 * scale);

    // 6. Price & SKU footer
    ctx.fillStyle = '#0984E3';
    ctx.font = `bold ${9 * scale}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
    const priceText = `MRP: ₹${product.sellingPrice || product.mrp} ${product.sku ? `| SKU: ${product.sku}` : ''}`;
    ctx.fillText(priceText, totalWidth / 2, 23 * scale + barHeight + 22 * scale);

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to create PNG blob.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `Barcode_${(product.sku || product.id).replace(/\s+/g, '_')}_${product.barcode}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

/**
 * Downloads a ZIP archive containing individual vector SVG barcodes for all products
 * along with a complete CSV barcode catalogue and README.
 */
export async function downloadAllBarcodesZip(
  products: Product[],
  business: Business,
  onProgress?: (percent: number) => void
): Promise<number> {
  const productsWithBarcodes = products.filter((p) => p.barcode && p.barcode.trim());
  if (productsWithBarcodes.length === 0) {
    throw new Error('No products with active barcodes found to export.');
  }

  const files: FileToZip[] = [];

  // 1. Generate individual SVG barcode files
  for (const p of productsWithBarcodes) {
    const svgStr = generateBarcodeSvgString(
      p.barcode,
      p.barcodeFormat,
      p.name,
      p.sku,
      p.sellingPrice || p.mrp,
      business.name
    );
    const safeSku = (p.sku || p.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    files.push({
      filename: `barcodes/${safeSku}_${p.barcode}.svg`,
      content: svgStr,
    });
  }

  // 2. Master CSV Catalogue
  let csv = '\uFEFF'; // UTF-8 BOM for Microsoft Excel compatibility
  csv += 'Product ID,Product Name,Barcode Number,Barcode Format,SKU,Category,MRP,Selling Price,Stock,Unit,GST Rate,HSN,Status\n';
  productsWithBarcodes.forEach((p) => {
    const fmt = p.barcodeFormat || detectBarcodeFormat(p.barcode);
    csv += `"${p.id}","${p.name.replace(/"/g, '""')}","${p.barcode}","${fmt}","${p.sku}","${p.category}",${p.mrp},${p.sellingPrice},${p.stock},"${p.unit}",${p.gstRate},"${p.hsnCode}","${p.barcodeStatus || 'active'}"\n`;
  });
  files.push({
    filename: `Barcode_Registry_${new Date().toISOString().split('T')[0]}.csv`,
    content: csv,
  });

  // 3. Information & Instructions README
  const readme = `==================================================================
${business.name} - Official Barcode Archive
Generated on: ${new Date().toLocaleString('en-IN')}
Total Barcode Files: ${productsWithBarcodes.length}
==================================================================

INSTRUCTIONS FOR THERMAL & LASER BARCODE PRINTING:
1. The 'barcodes/' folder contains standards-compliant vector SVGs.
2. SVGs scale infinitely to any thermal sticker label size (50x25mm, 50x30mm, 38x25mm).
3. The included 'Barcode_Registry.csv' can be imported into Excel or Zebra Designer.
4. Optical POS barcode scanners & VyaparRise Mobile Camera will scan these barcodes instantly.

Support & Inquiries: VyaparRise Business Operating System
`;
  files.push({
    filename: 'README_BARCODE_PRINTING.txt',
    content: readme,
  });

  const zipName = `${business.name.replace(/\s+/g, '_')}_Barcodes_${new Date().toISOString().split('T')[0]}.zip`;
  await downloadFilesAsZip(zipName, files, onProgress);
  return productsWithBarcodes.length;
}

/**
 * Downloads a clean Excel-ready CSV list of all product barcodes
 */
export function downloadBarcodeListCsv(products: Product[], businessName = 'VyaparRise'): void {
  const productsWithBarcodes = products.filter((p) => p.barcode && p.barcode.trim());
  let csv = '\uFEFF'; // UTF-8 BOM for Microsoft Excel compatibility
  csv += 'Product Name,Barcode Number,Barcode Format,SKU,Category,Selling Price (Rs),MRP (Rs),Stock,Unit,GST (%),HSN Code,Status\n';
  
  products.forEach((p) => {
    const hasCode = !!(p.barcode && p.barcode.trim());
    const fmt = hasCode ? p.barcodeFormat || detectBarcodeFormat(p.barcode) : 'NONE';
    const status = hasCode ? p.barcodeStatus || 'active' : 'missing';
    csv += `"${p.name.replace(/"/g, '""')}","${p.barcode || ''}","${fmt}","${p.sku}","${p.category}",${p.sellingPrice},${p.mrp},${p.stock},"${p.unit}",${p.gstRate},"${p.hsnCode}","${status}"\n`;
  });

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${businessName.replace(/\s+/g, '_')}_Barcode_Catalogue_${new Date().toISOString().split('T')[0]}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export type BarcodeVisualTheme = 'classic' | 'modern_accent' | 'discount_tag' | 'boutique';
export type BarcodeBorderStyle = 'dashed' | 'solid' | 'rounded' | 'none';
export type A4SheetPreset = '65_per_a4' | '40_per_a4' | '30_per_a4' | '24_per_a4' | '12_per_a4' | 'custom';

export interface BarcodeLabelDesignConfig {
  theme: BarcodeVisualTheme;
  accentColor: string;
  borderStyle: BarcodeBorderStyle;
  a4Preset: A4SheetPreset;
  barHeight: number;
  fontSizeScale?: 'compact' | 'normal' | 'large';
  customFooterText?: string;
  customNamePrefix?: string;
  customSkuPrefix?: string;
  customPriceLabel?: string;
  customExtraField?: string;
  showBusinessName: boolean;
  showProductName: boolean;
  showBarcodeGraphic: boolean;
  showHumanReadable: boolean;
  showMrp: boolean;
  showSellingPrice: boolean;
  showDiscountBadge: boolean;
  showSku: boolean;
}

export const DEFAULT_BARCODE_DESIGN_CONFIG: BarcodeLabelDesignConfig = {
  theme: 'classic',
  accentColor: '#0984E3',
  borderStyle: 'dashed',
  a4Preset: '40_per_a4',
  barHeight: 36,
  fontSizeScale: 'normal',
  customFooterText: '',
  customNamePrefix: '',
  customSkuPrefix: 'SKU:',
  customPriceLabel: 'Price:',
  customExtraField: '',
  showBusinessName: true,
  showProductName: true,
  showBarcodeGraphic: true,
  showHumanReadable: true,
  showMrp: true,
  showSellingPrice: true,
  showDiscountBadge: true,
  showSku: true,
};

/**
 * Helper: Draws a single custom-designed barcode sticker onto a 2D canvas context
 */
function drawCustomStickerOnCanvas(
  ctx: CanvasRenderingContext2D,
  product: Product,
  businessName: string,
  config: BarcodeLabelDesignConfig,
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.save();

  // 1. Background & Border
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, w, h);

  if (config.borderStyle !== 'none') {
    ctx.strokeStyle = config.theme === 'modern_accent' ? config.accentColor : '#CBD5E1';
    ctx.lineWidth = config.borderStyle === 'solid' ? 2 : 1.5;
    if (config.borderStyle === 'dashed') {
      ctx.setLineDash([5, 4]);
    } else {
      ctx.setLineDash([]);
    }
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    ctx.setLineDash([]);
  }

  let curY = y + 8;

  // 2. Theme Header / Business Name
  if (config.showBusinessName && businessName) {
    if (config.theme === 'modern_accent') {
      const bandH = Math.max(20, Math.round(h * 0.15));
      ctx.fillStyle = config.accentColor || '#0984E3';
      ctx.fillRect(x + 2, y + 2, w - 4, bandH);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `bold ${Math.max(10, Math.round(bandH * 0.56))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(businessName.slice(0, 28).toUpperCase(), x + w / 2, y + 2 + bandH * 0.72);
      curY = y + bandH + 14;
    } else {
      ctx.fillStyle = config.theme === 'boutique' ? config.accentColor : '#475569';
      ctx.font = `bold ${Math.max(10, Math.round(h * 0.085))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(businessName.slice(0, 28).toUpperCase(), x + w / 2, curY + 8);
      curY += Math.max(15, Math.round(h * 0.11));
    }
  } else {
    curY += 8;
  }

  // 3. Product Name (with optional custom prefix)
  if (config.showProductName) {
    ctx.fillStyle = '#0F172A';
    ctx.font = `800 ${Math.max(11, Math.round(h * 0.1))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    const namePrefix = config.customNamePrefix ? `${config.customNamePrefix.trim()} ` : '';
    ctx.fillText(`${namePrefix}${product.name || 'Product'}`.slice(0, 28), x + w / 2, curY + 6);
    curY += Math.max(14, Math.round(h * 0.1));
  }

  // 4. Barcode Bars Graphic
  const cleanCode = (product.barcode || product.sku || 'VY26000101').trim();
  const fmt = product.barcodeFormat || detectBarcodeFormat(cleanCode);
  const bits = encodeBarcodeBits(cleanCode, fmt);

  if (config.showBarcodeGraphic) {
    const barAreaWidth = w * 0.84;
    const startBarX = x + (w - barAreaWidth) / 2;
    const modWidth = barAreaWidth / Math.max(bits.length, 1);
    const barDrawH = Math.min(h * 0.34, Math.max(24, config.barHeight * 1.1));

    ctx.fillStyle = '#000000';
    for (let i = 0; i < bits.length; i++) {
      if (bits[i] === '1') {
        ctx.fillRect(
          startBarX + i * modWidth,
          curY,
          Math.max(1.1, modWidth + 0.25),
          barDrawH
        );
      }
    }
    curY += barDrawH + Math.max(11, Math.round(h * 0.08));
  }

  // 5. Human Readable Code
  if (config.showHumanReadable) {
    ctx.fillStyle = '#0F172A';
    ctx.font = `bold ${Math.max(10, Math.round(h * 0.085))}px "Courier New", Courier, monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(cleanCode, x + w / 2, curY);
    curY += Math.max(13, Math.round(h * 0.095));
  }

  // 6. Price & Discount Row
  if (config.showMrp || config.showSellingPrice) {
    const savings = Math.max(0, (product.mrp || 0) - (product.sellingPrice || 0));
    const priceLabel = config.customPriceLabel !== undefined ? config.customPriceLabel.trim() : 'Sale:';
    let priceLine = '';
    if (config.showMrp && product.mrp > 0) {
      priceLine += `MRP: ₹${product.mrp}  `;
    }
    if (config.showSellingPrice) {
      priceLine += `${priceLabel ? `${priceLabel} ` : ''}₹${product.sellingPrice}`;
    }
    if (config.showDiscountBadge && savings > 0) {
      priceLine += ` (Save ₹${savings})`;
    }
    ctx.fillStyle = config.theme === 'discount_tag' ? '#E11D48' : config.accentColor || '#0F172A';
    ctx.font = `900 ${Math.max(10, Math.round(h * 0.09))}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(priceLine.trim(), x + w / 2, curY);
    curY += Math.max(12, Math.round(h * 0.085));
  }

  // 7. SKU & Custom Fields / Footer Text
  if (
    config.showSku ||
    (config.customExtraField && config.customExtraField.trim()) ||
    (config.customFooterText && config.customFooterText.trim())
  ) {
    const footerParts: string[] = [];
    const skuLabel = config.customSkuPrefix !== undefined ? config.customSkuPrefix.trim() : 'SKU:';
    if (config.showSku && product.sku) {
      footerParts.push(`${skuLabel ? `${skuLabel} ` : ''}${product.sku}`);
    }
    if (config.customExtraField?.trim()) {
      footerParts.push(config.customExtraField.trim());
    }
    if (config.customFooterText?.trim()) {
      footerParts.push(config.customFooterText.trim());
    }
    ctx.fillStyle = '#64748B';
    ctx.font = `600 ${Math.max(8, Math.round(h * 0.068))}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.fillText(footerParts.join(' • ').slice(0, 42), x + w / 2, Math.min(y + h - 5, curY));
  }

  ctx.restore();
}

/**
 * Helper: Renders an array of product barcode stickers into one or more standard A4 HTMLCanvasElement pages
 * (1654 × 2339 px each — strict 210mm × 297mm A4 ratio)
 */
export function renderA4BarcodeSheetCanvases(
  labels: Product[],
  businessName = 'VYAPARRISE',
  config: BarcodeLabelDesignConfig = DEFAULT_BARCODE_DESIGN_CONFIG
): HTMLCanvasElement[] {
  const cols =
    config.a4Preset === '65_per_a4'
      ? 5
      : config.a4Preset === '40_per_a4'
      ? 4
      : config.a4Preset === '12_per_a4'
      ? 2
      : 3;

  const rowsPerPage =
    config.a4Preset === '65_per_a4'
      ? 13
      : config.a4Preset === '40_per_a4' || config.a4Preset === '30_per_a4'
      ? 10
      : config.a4Preset === '12_per_a4'
      ? 6
      : 8;

  const perPage = cols * rowsPerPage;
  const pageW = 1654; // High-Res A4 Width (210mm)
  const pageH = 2339; // High-Res A4 Height (297mm)
  const marginX = 48;
  const marginY = 52;
  const gapX = 14;
  const gapY = 14;

  const cellW = Math.floor((pageW - marginX * 2 - gapX * (cols - 1)) / cols);
  const cellH = Math.floor((pageH - marginY * 2 - gapY * (rowsPerPage - 1)) / rowsPerPage);

  const totalPages = Math.max(1, Math.ceil(labels.length / perPage));
  const canvases: HTMLCanvasElement[] = [];

  for (let pIdx = 0; pIdx < totalPages; pIdx++) {
    const pageLabels = labels.slice(pIdx * perPage, (pIdx + 1) * perPage);
    const canvas = document.createElement('canvas');
    canvas.width = pageW;
    canvas.height = pageH;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, pageW, pageH);

    pageLabels.forEach((product, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = marginX + col * (cellW + gapX);
      const y = marginY + row * (cellH + gapY);
      drawCustomStickerOnCanvas(ctx, product, businessName, config, x, y, cellW, cellH);
    });

    canvases.push(canvas);
  }

  return canvases;
}

/**
 * Downloads a single custom-designed barcode sticker as a 300-DPI PNG
 */
export function downloadDesignedStickerPng(
  product: Product,
  businessName = 'VYAPARRISE',
  config: BarcodeLabelDesignConfig = DEFAULT_BARCODE_DESIGN_CONFIG
): Promise<void> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 520;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas context unavailable'));
      return;
    }

    drawCustomStickerOnCanvas(ctx, product, businessName, config, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to generate PNG'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `Designed_Barcode_${(product.sku || product.id).replace(/\s+/g, '_')}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

/**
 * Downloads a full A4 Barcode Sheet as a high-resolution PNG image ready for printing
 */
export function downloadA4BarcodeSheetPng(
  labels: Product[],
  businessName = 'VYAPARRISE',
  config: BarcodeLabelDesignConfig = DEFAULT_BARCODE_DESIGN_CONFIG
): Promise<void> {
  return new Promise((resolve, reject) => {
    if (labels.length === 0) {
      reject(new Error('No barcode labels selected for A4 sheet.'));
      return;
    }

    const canvases = renderA4BarcodeSheetCanvases(labels, businessName, config);
    const firstCanvas = canvases[0];
    if (!firstCanvas) {
      reject(new Error('Canvas context unavailable'));
      return;
    }

    firstCanvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Failed to generate A4 PNG blob.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `A4_Barcode_Sheet_${labels.length}Labels_${new Date().toISOString().split('T')[0]}.png`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}

/**
 * Generates and downloads/prints a true A4 multi-column Barcode Sticker Sheet (HTML/PDF)
 */
export function downloadA4BarcodeSheetPdf(
  labels: Product[],
  businessName = 'VYAPARRISE',
  config: BarcodeLabelDesignConfig = DEFAULT_BARCODE_DESIGN_CONFIG,
  autoPrint = false
): void {
  if (labels.length === 0) return;

  const cols =
    config.a4Preset === '65_per_a4'
      ? 5
      : config.a4Preset === '40_per_a4'
      ? 4
      : config.a4Preset === '12_per_a4'
      ? 2
      : 3;

  const borderCss =
    config.borderStyle === 'none'
      ? 'none'
      : config.borderStyle === 'solid'
      ? `1.5px solid ${config.theme === 'modern_accent' ? config.accentColor : '#94A3B8'}`
      : `1px dashed #94A3B8`;

  const radiusCss = config.borderStyle === 'rounded' ? '10px' : '4px';

  const cardsHtml = labels
    .map((p) => {
      const cleanVal = (p.barcode || p.sku || 'VY26000101').trim();
      const fmt = p.barcodeFormat || detectBarcodeFormat(cleanVal);
      const bits = encodeBarcodeBits(cleanVal, fmt);
      const quietZone = 8;
      const totalModules = bits.length + quietZone * 2;
      const svgW = 180;
      const barH = config.barHeight || 34;

      const rects: string[] = [];
      let i = 0;
      while (i < bits.length) {
        if (bits[i] === '1') {
          let run = 1;
          while (i + run < bits.length && bits[i + run] === '1') run++;
          const rx = (((quietZone + i) / totalModules) * svgW).toFixed(2);
          const rw = ((run / totalModules) * svgW).toFixed(2);
          rects.push(`<rect x="${rx}" y="0" width="${rw}" height="${barH}" fill="#000" />`);
          i += run;
        } else {
          i++;
        }
      }

      const savings = Math.max(0, (p.mrp || 0) - (p.sellingPrice || 0));

      return `
        <div class="sticker-cell">
          ${
            config.showBusinessName
              ? `<div class="biz-header">${businessName}</div>`
              : ''
          }
          ${
            config.showProductName
              ? `<div class="prod-name">${p.name}</div>`
              : ''
          }
          ${
            config.showBarcodeGraphic
              ? `<div class="barcode-wrap">
                  <svg viewBox="0 0 ${svgW} ${barH}" width="100%" height="${barH}">
                    ${rects.join('')}
                  </svg>
                </div>`
              : ''
          }
          ${
            config.showHumanReadable
              ? `<div class="barcode-num">${cleanVal}</div>`
              : ''
          }
          ${
            config.showMrp || config.showSellingPrice
              ? `<div class="price-row">
                  ${config.showMrp ? `<span class="mrp">MRP: ₹${p.mrp}</span>` : ''}
                  ${config.showSellingPrice ? `<span class="sale">₹${p.sellingPrice}</span>` : ''}
                  ${
                    config.showDiscountBadge && savings > 0
                      ? `<span class="save-badge">Save ₹${savings}</span>`
                      : ''
                  }
                </div>`
              : ''
          }
          ${
            config.showSku || config.customFooterText
              ? `<div class="sku-row">${config.showSku ? `SKU: ${p.sku}` : ''}${
                  config.showSku && config.customFooterText ? ' • ' : ''
                }${config.customFooterText || ''}</div>`
              : ''
          }
        </div>
      `;
    })
    .join('\n');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <title>A4 Barcode Sheet - ${businessName}</title>
  <style>
    @page { size: A4 portrait; margin: 7mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background: #FFFFFF;
      color: #0F172A;
      padding: 4mm;
    }
    .sheet-grid {
      display: grid;
      grid-template-columns: repeat(${cols}, 1fr);
      gap: 3mm;
      width: 100%;
    }
    .sticker-cell {
      border: ${borderCss};
      border-radius: ${radiusCss};
      padding: 4px 5px;
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: space-between;
      page-break-inside: avoid;
      break-inside: avoid;
      background: #FFFFFF;
      overflow: hidden;
    }
    .biz-header {
      width: 100%;
      font-size: 8px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      padding: 1.5px 3px;
      border-radius: 2px;
      margin-bottom: 2px;
      ${
        config.theme === 'modern_accent'
          ? `background: ${config.accentColor}; color: #FFFFFF;`
          : `color: ${config.theme === 'boutique' ? config.accentColor : '#475569'};`
      }
    }
    .prod-name {
      font-size: 9.5px;
      font-weight: 800;
      color: #0F172A;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      width: 100%;
      margin-bottom: 2px;
    }
    .barcode-wrap {
      width: 92%;
      margin: 1px auto;
    }
    .barcode-num {
      font-family: "Courier New", Courier, monospace;
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.12em;
      color: #0F172A;
    }
    .price-row {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 5px;
      width: 100%;
      border-top: 1px solid #E2E8F0;
      padding-top: 2px;
      margin-top: 2px;
      font-size: 9px;
    }
    .mrp {
      color: #64748B;
      text-decoration: line-through;
      font-weight: 600;
    }
    .sale {
      color: ${config.theme === 'discount_tag' ? '#E11D48' : config.accentColor || '#0F172A'};
      font-weight: 900;
      font-size: 10px;
    }
    .save-badge {
      background: #FFE4E6;
      color: #E11D48;
      font-size: 7.5px;
      font-weight: 800;
      padding: 0.5px 3px;
      border-radius: 3px;
    }
    .sku-row {
      font-family: "Courier New", monospace;
      font-size: 7.5px;
      color: #64748B;
      margin-top: 1px;
    }
  </style>
</head>
<body>
  <div class="sheet-grid">
    ${cardsHtml}
  </div>
  ${
    autoPrint
      ? `<script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>`
      : ''
  }
</body>
</html>`;

  // When autoPrint is false, generate & download a genuine multi-page A4 .pdf document!
  if (!autoPrint) {
    const a4Canvases = renderA4BarcodeSheetCanvases(labels, businessName, config);
    const pdfBlob = buildA4PdfBlobFromCanvases(a4Canvases);
    triggerPdfBlobDownload(
      pdfBlob,
      `A4_Barcode_Sheet_${labels.length}Labels_${new Date().toISOString().split('T')[0]}.pdf`
    );
    return;
  }

  // When autoPrint is true, print the A4 sheet directly via a hidden A4 iframe
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(html);
    doc.close();
  }
  setTimeout(() => {
    try {
      document.body.removeChild(iframe);
    } catch {}
  }, 10000);
}

