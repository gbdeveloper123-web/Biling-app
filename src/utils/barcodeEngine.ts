import { BarcodeFormat, Product } from '../types';

/**
 * ISO/IEC 15417 Code 128 Pattern Table (Values 0 to 106)
 * Each string represents 6 alternating bar/space module widths (b1 s1 b2 s2 b3 s3), totaling 11 modules (13 for Stop).
 */
const CODE128_PATTERNS: string[] = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112'
];

// EAN-13 / UPC-A encoding tables
const EAN_L_CODES = [
  '0001101', '0011001', '0010011', '0111101', '0100011',
  '0110001', '0101111', '0111011', '0110111', '0001011'
];
const EAN_G_CODES = [
  '0100111', '0110011', '0011011', '0100001', '0011101',
  '0111001', '0000101', '0010001', '0001001', '0010111'
];
const EAN_R_CODES = [
  '1110010', '1100110', '1101100', '1000010', '1011100',
  '1001110', '1010000', '1000100', '1001000', '1110100'
];
const EAN_PARITY = [
  'LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG',
  'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'
];

/**
 * Calculate standard GS1 Modulo-10 Check Digit for EAN-13 (first 12 digits), EAN-8 (first 7 digits), or UPC-A (first 11 digits)
 */
export function calculateGs1CheckDigit(digitsWithoutCheck: string): number {
  const clean = digitsWithoutCheck.replace(/\D/g, '');
  let sum = 0;
  // Traverse from right to left; rightmost position before check digit has weight 3, alternating 3, 1, 3, 1...
  for (let i = 0; i < clean.length; i++) {
    const digit = parseInt(clean[clean.length - 1 - i], 10);
    const weight = i % 2 === 0 ? 3 : 1;
    sum += digit * weight;
  }
  const mod = sum % 10;
  return mod === 0 ? 0 : 10 - mod;
}

/**
 * Validate GS1 Modulo-10 check digit on a complete EAN-13, EAN-8, or UPC-A string
 */
export function verifyGs1CheckDigit(fullDigits: string): boolean {
  if (!/^\d+$/.test(fullDigits)) return false;
  if (fullDigits.length !== 13 && fullDigits.length !== 8 && fullDigits.length !== 12) {
    return false;
  }
  const body = fullDigits.slice(0, -1);
  const actualCheck = parseInt(fullDigits[fullDigits.length - 1], 10);
  const expectedCheck = calculateGs1CheckDigit(body);
  return actualCheck === expectedCheck;
}

/**
 * Automatically detect the barcode format from a string value
 */
export function detectBarcodeFormat(value: string): BarcodeFormat {
  const trimmed = (value || '').trim();
  if (/^\d{13}$/.test(trimmed) && verifyGs1CheckDigit(trimmed)) {
    return 'EAN13';
  }
  if (/^\d{12}$/.test(trimmed) && verifyGs1CheckDigit(trimmed)) {
    return 'UPCA';
  }
  if (/^\d{8}$/.test(trimmed) && verifyGs1CheckDigit(trimmed)) {
    return 'EAN8';
  }
  if (/^[0-9A-Z\-.\s$/+%]+$/.test(trimmed) && trimmed.length <= 20 && trimmed.startsWith('C39-')) {
    return 'CODE39';
  }
  return 'CODE128';
}

/**
 * Validate a barcode value against its selected format and existing inventory barcodes.
 */
export function validateBarcodeValue(
  value: string,
  format: BarcodeFormat,
  existingProducts: Product[],
  currentProductId?: string
): { valid: boolean; error?: string; normalizedValue: string } {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Barcode value cannot be empty.', normalizedValue: '' };
  }

  // Check duplicate assignment across other products
  const duplicateProduct = existingProducts.find(
    (p) => p.barcode && p.barcode.trim().toLowerCase() === trimmed.toLowerCase() && p.id !== currentProductId
  );
  if (duplicateProduct) {
    return {
      valid: false,
      error: `Duplicate barcode! "${trimmed}" is already assigned to "${duplicateProduct.name}" (SKU: ${duplicateProduct.sku}).`,
      normalizedValue: trimmed,
    };
  }

  if (format === 'EAN13') {
    if (/^\d{12}$/.test(trimmed)) {
      const check = calculateGs1CheckDigit(trimmed);
      return { valid: true, normalizedValue: `${trimmed}${check}` };
    }
    if (!/^\d{13}$/.test(trimmed)) {
      return {
        valid: false,
        error: 'EAN-13 must be 12 digits (auto-calculates check digit) or 13 digits with a valid GS1 check digit.',
        normalizedValue: trimmed,
      };
    }
    if (!verifyGs1CheckDigit(trimmed)) {
      const expected = calculateGs1CheckDigit(trimmed.slice(0, 12));
      return {
        valid: false,
        error: `Invalid EAN-13 check digit. For "${trimmed.slice(0, 12)}", the 13th check digit must be ${expected}.`,
        normalizedValue: trimmed,
      };
    }
    return { valid: true, normalizedValue: trimmed };
  }

  if (format === 'EAN8') {
    if (/^\d{7}$/.test(trimmed)) {
      const check = calculateGs1CheckDigit(trimmed);
      return { valid: true, normalizedValue: `${trimmed}${check}` };
    }
    if (!/^\d{8}$/.test(trimmed) || !verifyGs1CheckDigit(trimmed)) {
      const expected = /^\d{7,8}$/.test(trimmed) ? calculateGs1CheckDigit(trimmed.slice(0, 7)) : '?';
      return {
        valid: false,
        error: `Invalid EAN-8 barcode. Must be 7 digits or 8 digits ending with check digit (${expected}).`,
        normalizedValue: trimmed,
      };
    }
    return { valid: true, normalizedValue: trimmed };
  }

  if (format === 'UPCA') {
    if (/^\d{11}$/.test(trimmed)) {
      const check = calculateGs1CheckDigit(trimmed);
      return { valid: true, normalizedValue: `${trimmed}${check}` };
    }
    if (!/^\d{12}$/.test(trimmed) || !verifyGs1CheckDigit(trimmed)) {
      const expected = /^\d{11,12}$/.test(trimmed) ? calculateGs1CheckDigit(trimmed.slice(0, 11)) : '?';
      return {
        valid: false,
        error: `Invalid UPC-A barcode. Must be 11 digits or 12 digits ending with check digit (${expected}).`,
        normalizedValue: trimmed,
      };
    }
    return { valid: true, normalizedValue: trimmed };
  }

  if (format === 'CODE39') {
    const upper = trimmed.toUpperCase();
    if (!/^[0-9A-Z\-.\s$/+%]{3,24}$/.test(upper)) {
      return {
        valid: false,
        error: 'Code 39 supports uppercase letters (A-Z), digits (0-9), and symbols (- . $ / + %) between 3 and 24 characters.',
        normalizedValue: upper,
      };
    }
    return { valid: true, normalizedValue: upper };
  }

  // Default: CODE128 (supports ASCII 32..126)
  if (trimmed.length < 4 || trimmed.length > 32) {
    return {
      valid: false,
      error: 'Code 128 barcode must be between 4 and 32 ASCII characters.',
      normalizedValue: trimmed,
    };
  }
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.charCodeAt(i);
    if (code < 32 || code > 126) {
      return {
        valid: false,
        error: 'Code 128 supports standard printable ASCII characters (codes 32 to 126).',
        normalizedValue: trimmed,
      };
    }
  }

  return { valid: true, normalizedValue: trimmed };
}

/**
 * Policy-Compliant Internal Barcode Generator:
 * - For CODE128 (Recommended for internal store identifiers):
 *   Generates `VY` + 2-digit year (`26`) + 6-digit deterministic/sequential number (e.g., `VY26000105`).
 * - For EAN13:
 *   NEVER generates fake official GS1 numbers (like random 890...).
 *   Requires either a valid assigned GS1 Company Prefix OR uses the GS1-sanctioned
 *   Restricted Circulation In-Store Prefix (`200`–`299`) with a valid Modulo-10 check digit.
 */
export function generateInternalBarcode(
  productId: string,
  existingProducts: Product[],
  format: BarcodeFormat = 'CODE128',
  gs1Prefix: string = '200'
): { barcodeValue: string; format: BarcodeFormat } {
  const existingSet = new Set(
    existingProducts
      .map((p) => (p.barcode || '').trim().toUpperCase())
      .filter(Boolean)
  );

  // Extract numeric seed from productId or product count
  const numericMatch = productId.replace(/\D/g, '');
  let seed = numericMatch ? parseInt(numericMatch.slice(-5), 10) : existingProducts.length + 101;
  if (isNaN(seed) || seed <= 0) seed = existingProducts.length + 101;

  if (format === 'EAN13') {
    // Validate prefix: must be 3 to 9 digits. Default '200' is GS1 Restricted Circulation (in-store) prefix.
    const cleanPrefix = /^\d{3,9}$/.test(gs1Prefix.trim()) ? gs1Prefix.trim() : '200';
    let counter = seed;
    while (true) {
      const remainingLen = 12 - cleanPrefix.length;
      const itemRef = String(counter).padStart(remainingLen, '0').slice(-remainingLen);
      const body12 = `${cleanPrefix}${itemRef}`;
      const checkDigit = calculateGs1CheckDigit(body12);
      const candidate = `${body12}${checkDigit}`;
      if (!existingSet.has(candidate)) {
        return { barcodeValue: candidate, format: 'EAN13' };
      }
      counter++;
    }
  }

  if (format === 'EAN8') {
    let counter = seed;
    while (true) {
      const body7 = `20${String(counter).padStart(5, '0').slice(-5)}`;
      const checkDigit = calculateGs1CheckDigit(body7);
      const candidate = `${body7}${checkDigit}`;
      if (!existingSet.has(candidate)) {
        return { barcodeValue: candidate, format: 'EAN8' };
      }
      counter++;
    }
  }

  if (format === 'UPCA') {
    let counter = seed;
    while (true) {
      const body11 = `20${String(counter).padStart(9, '0').slice(-9)}`;
      const checkDigit = calculateGs1CheckDigit(body11);
      const candidate = `${body11}${checkDigit}`;
      if (!existingSet.has(candidate)) {
        return { barcodeValue: candidate, format: 'UPCA' };
      }
      counter++;
    }
  }

  if (format === 'CODE39') {
    let counter = seed;
    while (true) {
      const candidate = `VY-${String(counter).padStart(6, '0')}`;
      if (!existingSet.has(candidate)) {
        return { barcodeValue: candidate, format: 'CODE39' };
      }
      counter++;
    }
  }

  // Default: CODE128 Internal Store Policy: VY + YY + 6-digit sequence (e.g., VY26000105)
  let counter = seed;
  while (true) {
    const candidate = `VY26${String(counter).padStart(6, '0')}`;
    if (!existingSet.has(candidate)) {
      return { barcodeValue: candidate, format: 'CODE128' };
    }
    counter++;
  }
}

/**
 * Find any duplicate barcodes across the inventory
 */
export function findDuplicateBarcodes(products: Product[]): Array<{ barcode: string; products: Product[] }> {
  const map = new Map<string, Product[]>();
  products.forEach((p) => {
    const code = (p.barcode || '').trim();
    if (!code) return;
    const list = map.get(code) || [];
    list.push(p);
    map.set(code, list);
  });

  const duplicates: Array<{ barcode: string; products: Product[] }> = [];
  map.forEach((list, barcode) => {
    if (list.length > 1) {
      duplicates.push({ barcode, products: list });
    }
  });
  return duplicates;
}

/**
 * Encode a string into a binary bar string ('1' = black bar, '0' = white space)
 * using standards-compliant Code 128B or EAN-13 encoding.
 */
export function encodeBarcodeBits(value: string, format?: BarcodeFormat): string {
  const clean = (value || '').trim();
  if (!clean) return '10101011001101';

  const resolvedFormat = format || detectBarcodeFormat(clean);

  // EAN-13 Binary Bit Pattern (95 modules)
  if (resolvedFormat === 'EAN13' && /^\d{12,13}$/.test(clean)) {
    const full13 = clean.length === 12 ? `${clean}${calculateGs1CheckDigit(clean)}` : clean;
    const firstDigit = parseInt(full13[0], 10);
    const leftSix = full13.slice(1, 7);
    const rightSix = full13.slice(7, 13);
    const parityPattern = EAN_PARITY[firstDigit] || 'LLLLLL';

    let bits = '101'; // Left Guard
    for (let i = 0; i < 6; i++) {
      const d = parseInt(leftSix[i], 10);
      bits += parityPattern[i] === 'L' ? EAN_L_CODES[d] : EAN_G_CODES[d];
    }
    bits += '01010'; // Center Guard
    for (let i = 0; i < 6; i++) {
      const d = parseInt(rightSix[i], 10);
      bits += EAN_R_CODES[d];
    }
    bits += '101'; // Right Guard
    return bits;
  }

  // Standard Code 128 Subset B Binary Bit Pattern
  // Start Code B = 104
  const codes: number[] = [104];
  let checksum = 104;

  for (let i = 0; i < clean.length; i++) {
    const ascii = clean.charCodeAt(i);
    const val = ascii >= 32 && ascii <= 126 ? ascii - 32 : 0;
    codes.push(val);
    checksum += val * (i + 1);
  }

  const checkSymbol = checksum % 103;
  codes.push(checkSymbol);
  codes.push(106); // Stop pattern

  let bits = '';
  for (const sym of codes) {
    const pattern = CODE128_PATTERNS[sym] || CODE128_PATTERNS[0];
    let isBar = true;
    for (let i = 0; i < pattern.length; i++) {
      const width = parseInt(pattern[i], 10);
      bits += (isBar ? '1' : '0').repeat(width);
      isBar = !isBar;
    }
  }

  return bits;
}
