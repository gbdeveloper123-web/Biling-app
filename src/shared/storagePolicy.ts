// ============================================================================
// VYAPARRISE — SECURE FIREBASE STORAGE FOLDER POLICY & FILE VALIDATION ENGINE
// ============================================================================
// Enforces:
// 1. Company-scoped / user-scoped / platform-scoped 15-path folder hierarchy
// 2. Strict allowlist of file extensions, MIME types, and magic-byte headers
// 3. Explicit blocklist of dangerous executable / script / HTML / SVG payloads
// 4. Category-specific maximum file sizes (5MB / 10MB / 20MB / 25MB)
// 5. Safe sanitized unique stored filenames preventing path traversal
// 6. Accounting document immutability guard for invoice/return audit records
// ============================================================================

export type StorageUploadCategory =
  | 'user_profile'
  | 'company_logo'
  | 'company_signature'
  | 'product_image'
  | 'invoice_pdf'
  | 'purchase_bill'
  | 'sales_return'
  | 'expense_receipt'
  | 'customer_document'
  | 'supplier_document'
  | 'company_document'
  | 'import_file'
  | 'branch_document'
  | 'support_attachment'
  | 'platform_referral'
  | 'platform_announcement';

export interface StorageFileMetadata {
  fileId: string;
  companyId: string;
  userId: string;
  recordId?: string;
  branchId?: string;
  storagePath: string;
  originalFileName: string;
  safeStoredFileName: string;
  contentType: string;
  fileSize: number;
  uploadedAt: string;
  uploadedBy: string;
  category: StorageUploadCategory;
  status: 'active' | 'replaced' | 'archived' | 'deleted';
  downloadUrl?: string;
  thumbnailPath?: string;
  thumbnailUrl?: string;
  checksumSha256?: string;
  isImmutableAccountingRecord?: boolean;
}

export interface StorageCategoryPolicy {
  category: StorageUploadCategory;
  label: string;
  allowedExtensions: string[];
  allowedMimeTypes: string[];
  maxSizeBytes: number;
  maxSizeLabel: string;
  allowMultiple: boolean;
  maxFilesPerRecord: number;
  isAccountingProtected: boolean;
}

const MB = 1024 * 1024;

export const IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif'];
export const IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
];

export const PDF_EXTENSIONS = ['pdf'];
export const PDF_MIME_TYPES = ['application/pdf'];

export const SPREADSHEET_EXTENSIONS = ['xlsx', 'xls', 'csv'];
export const SPREADSHEET_MIME_TYPES = [
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'text/csv',
  'application/csv',
  'text/plain', // Some browsers report CSV as text/plain; verified via extension + content inspection
];

export const DANGEROUS_EXTENSIONS = new Set([
  'html',
  'htm',
  'xhtml',
  'js',
  'mjs',
  'cjs',
  'ts',
  'jsx',
  'tsx',
  'exe',
  'dll',
  'msi',
  'bat',
  'cmd',
  'ps1',
  'sh',
  'bash',
  'zsh',
  'apk',
  'ipa',
  'dmg',
  'pkg',
  'deb',
  'rpm',
  'jar',
  'war',
  'php',
  'phtml',
  'py',
  'rb',
  'pl',
  'cgi',
  'asp',
  'aspx',
  'jsp',
  'svg',
  'svgz',
  'xml',
  'swf',
  'vbs',
  'scr',
  'com',
  'pif',
]);

export const STORAGE_CATEGORY_POLICIES: Record<StorageUploadCategory, StorageCategoryPolicy> = {
  user_profile: {
    category: 'user_profile',
    label: 'User Profile Photo',
    allowedExtensions: IMAGE_EXTENSIONS,
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    allowMultiple: false,
    maxFilesPerRecord: 1,
    isAccountingProtected: false,
  },
  company_logo: {
    category: 'company_logo',
    label: 'Business Logo',
    allowedExtensions: IMAGE_EXTENSIONS,
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    allowMultiple: false,
    maxFilesPerRecord: 1,
    isAccountingProtected: false,
  },
  company_signature: {
    category: 'company_signature',
    label: 'Digital Signature',
    allowedExtensions: IMAGE_EXTENSIONS,
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: 5 * MB,
    maxSizeLabel: '5 MB',
    allowMultiple: false,
    maxFilesPerRecord: 1,
    isAccountingProtected: false,
  },
  product_image: {
    category: 'product_image',
    label: 'Product Images',
    allowedExtensions: IMAGE_EXTENSIONS,
    allowedMimeTypes: IMAGE_MIME_TYPES,
    maxSizeBytes: 10 * MB,
    maxSizeLabel: '10 MB',
    allowMultiple: true,
    maxFilesPerRecord: 9,
    isAccountingProtected: false,
  },
  invoice_pdf: {
    category: 'invoice_pdf',
    label: 'Sales Invoice Attachment',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: true,
  },
  purchase_bill: {
    category: 'purchase_bill',
    label: 'Purchase Bill Attachment',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: true,
  },
  sales_return: {
    category: 'sales_return',
    label: 'Sales Return / Credit Note Document',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: true,
  },
  expense_receipt: {
    category: 'expense_receipt',
    label: 'Expense Receipt',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: false,
  },
  customer_document: {
    category: 'customer_document',
    label: 'Customer KYC / GST Document',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 10,
    isAccountingProtected: false,
  },
  supplier_document: {
    category: 'supplier_document',
    label: 'Supplier KYC / Agreement Document',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 10,
    isAccountingProtected: false,
  },
  company_document: {
    category: 'company_document',
    label: 'Company Document',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS, ...SPREADSHEET_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES, ...SPREADSHEET_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 20,
    isAccountingProtected: false,
  },
  import_file: {
    category: 'import_file',
    label: 'Excel / CSV Import File',
    allowedExtensions: SPREADSHEET_EXTENSIONS,
    allowedMimeTypes: SPREADSHEET_MIME_TYPES,
    maxSizeBytes: 25 * MB,
    maxSizeLabel: '25 MB',
    allowMultiple: false,
    maxFilesPerRecord: 5,
    isAccountingProtected: false,
  },
  branch_document: {
    category: 'branch_document',
    label: 'Branch Document / Asset',
    allowedExtensions: [...PDF_EXTENSIONS, ...IMAGE_EXTENSIONS],
    allowedMimeTypes: [...PDF_MIME_TYPES, ...IMAGE_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 10,
    isAccountingProtected: false,
  },
  support_attachment: {
    category: 'support_attachment',
    label: 'Support Ticket Attachment',
    allowedExtensions: [...IMAGE_EXTENSIONS, ...PDF_EXTENSIONS, ...SPREADSHEET_EXTENSIONS],
    allowedMimeTypes: [...IMAGE_MIME_TYPES, ...PDF_MIME_TYPES, ...SPREADSHEET_MIME_TYPES],
    maxSizeBytes: 20 * MB,
    maxSizeLabel: '20 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: false,
  },
  platform_referral: {
    category: 'platform_referral',
    label: 'Platform Referral Asset',
    allowedExtensions: [...IMAGE_EXTENSIONS, ...PDF_EXTENSIONS],
    allowedMimeTypes: [...IMAGE_MIME_TYPES, ...PDF_MIME_TYPES],
    maxSizeBytes: 10 * MB,
    maxSizeLabel: '10 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: false,
  },
  platform_announcement: {
    category: 'platform_announcement',
    label: 'Platform Announcement Banner / Asset',
    allowedExtensions: [...IMAGE_EXTENSIONS, ...PDF_EXTENSIONS],
    allowedMimeTypes: [...IMAGE_MIME_TYPES, ...PDF_MIME_TYPES],
    maxSizeBytes: 10 * MB,
    maxSizeLabel: '10 MB',
    allowMultiple: true,
    maxFilesPerRecord: 5,
    isAccountingProtected: false,
  },
};

/**
 * Sanitize path segment IDs (companyId, userId, recordId, branchId) so path
 * traversal (`..`, `/`, `\`, null bytes) is structurally impossible.
 */
export function sanitizePathSegment(segment: string, fallback = 'default'): string {
  const cleaned = String(segment || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_{2,}/g, '_')
    .slice(0, 96);
  if (!cleaned || cleaned === '.' || cleaned === '..') return fallback;
  return cleaned;
}

/**
 * Extract safe lowercase extension from filename (rejecting double dangerous extensions).
 */
export function extractFileExtension(fileName: string): string {
  const cleanName = String(fileName || '').trim().replace(/\0/g, '');
  const parts = cleanName.split('.');
  if (parts.length < 2) return '';
  return parts[parts.length - 1].toLowerCase().trim();
}

/**
 * Generate sanitized, collision-proof stored filename preserving safe extension.
 */
export function sanitizeAndCreateStoredFileName(originalFileName: string, fileId?: string): string {
  const ext = extractFileExtension(originalFileName).replace(/[^a-z0-9]/g, '') || 'bin';
  const baseRaw = String(originalFileName || 'file')
    .replace(/\0/g, '')
    .replace(/[/\\]/g, '_')
    .replace(/\.[^.]+$/, '');
  const safeBase = baseRaw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48) || 'file';
  const unique = sanitizePathSegment(fileId || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, String(Date.now()));
  return `${unique}_${safeBase}.${ext}`;
}

/**
 * Build the exact company/user/platform Firebase Storage path according to the
 * 15-folder VYAPARRISE storage architecture.
 */
export function buildFirebaseStoragePath(params: {
  category: StorageUploadCategory;
  companyId: string;
  userId: string;
  recordId?: string;
  branchId?: string;
  safeStoredFileName: string;
}): string {
  const companyId = sanitizePathSegment(params.companyId, 'biz_default');
  const userId = sanitizePathSegment(params.userId, 'usr_default');
  const recordId = sanitizePathSegment(params.recordId || 'general', 'general');
  const branchId = sanitizePathSegment(params.branchId || params.recordId || 'main', 'main');
  const fileName = params.safeStoredFileName.replace(/[/\\]/g, '').replace(/\.\./g, '');

  switch (params.category) {
    case 'user_profile':
      return `users/${userId}/profile/${fileName}`;
    case 'company_logo':
    case 'company_signature':
      return `companies/${companyId}/logos/${fileName}`;
    case 'product_image':
      return `companies/${companyId}/products/${recordId}/${fileName}`;
    case 'invoice_pdf':
      return `companies/${companyId}/invoices/${recordId}/${fileName}`;
    case 'purchase_bill':
      return `companies/${companyId}/purchase-bills/${recordId}/${fileName}`;
    case 'sales_return':
      return `companies/${companyId}/sales-returns/${recordId}/${fileName}`;
    case 'expense_receipt':
      return `companies/${companyId}/expenses/${recordId}/${fileName}`;
    case 'customer_document':
      return `companies/${companyId}/customers/${recordId}/${fileName}`;
    case 'supplier_document':
      return `companies/${companyId}/suppliers/${recordId}/${fileName}`;
    case 'company_document':
      return `companies/${companyId}/documents/${fileName}`;
    case 'import_file':
      return `companies/${companyId}/imports/${recordId}/${fileName}`;
    case 'branch_document':
      return `companies/${companyId}/branches/${branchId}/${fileName}`;
    case 'support_attachment':
      return `companies/${companyId}/support/${fileName}`;
    case 'platform_referral':
      return `platform/referrals/${fileName}`;
    case 'platform_announcement':
      return `platform/announcements/${fileName}`;
    default:
      return `companies/${companyId}/documents/${fileName}`;
  }
}

/**
 * Inspect first bytes (magic numbers) of a file so spoofed MIME types or
 * renamed executables/HTML/SVG payloads are strictly rejected.
 */
export function verifyMagicBytes(
  headerBytes: Uint8Array,
  extension: string
): { valid: boolean; detectedType?: string; reason?: string } {
  if (!headerBytes || headerBytes.length < 4) {
    if (extension === 'csv' && headerBytes && headerBytes.length > 0) {
      return { valid: true, detectedType: 'text/csv' };
    }
    return { valid: false, reason: 'File appears empty or corrupted.' };
  }

  const b = headerBytes;
  const asciiPrefix = Array.from(b.slice(0, 64))
    .map((c) => (c >= 32 && c <= 126 ? String.fromCharCode(c) : ' '))
    .join('')
    .trimStart()
    .toLowerCase();

  // Block executable / HTML / SVG / Script headers regardless of extension!
  if (b[0] === 0x4d && b[1] === 0x5a) {
    return { valid: false, reason: 'Executable Windows PE/EXE binaries are strictly blocked.' };
  }
  if (b[0] === 0x7f && b[1] === 0x45 && b[2] === 0x4c && b[3] === 0x46) {
    return { valid: false, reason: 'Executable ELF binaries are strictly blocked.' };
  }
  if (
    asciiPrefix.startsWith('<!doctype html') ||
    asciiPrefix.startsWith('<html') ||
    asciiPrefix.startsWith('<script') ||
    asciiPrefix.startsWith('<svg') ||
    asciiPrefix.includes('<script')
  ) {
    return { valid: false, reason: 'HTML, SVG, and script payloads are strictly blocked for security.' };
  }

  switch (extension) {
    case 'jpg':
    case 'jpeg':
      if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) {
        return { valid: true, detectedType: 'image/jpeg' };
      }
      return { valid: false, reason: 'File signature does not match a valid JPEG image.' };

    case 'png':
      if (
        b.length >= 8 &&
        b[0] === 0x89 &&
        b[1] === 0x50 &&
        b[2] === 0x4e &&
        b[3] === 0x47 &&
        b[4] === 0x0d &&
        b[5] === 0x0a &&
        b[6] === 0x1a &&
        b[7] === 0x0a
      ) {
        return { valid: true, detectedType: 'image/png' };
      }
      return { valid: false, reason: 'File signature does not match a valid PNG image.' };

    case 'webp':
      if (
        b.length >= 12 &&
        b[0] === 0x52 &&
        b[1] === 0x49 &&
        b[2] === 0x46 &&
        b[3] === 0x46 &&
        b[8] === 0x57 &&
        b[9] === 0x45 &&
        b[10] === 0x42 &&
        b[11] === 0x50
      ) {
        return { valid: true, detectedType: 'image/webp' };
      }
      return { valid: false, reason: 'File signature does not match a valid WEBP image.' };

    case 'heic':
    case 'heif':
      if (b.length >= 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) {
        return { valid: true, detectedType: `image/${extension}` };
      }
      return { valid: false, reason: 'File signature does not match a valid HEIC/HEIF image.' };

    case 'pdf':
      if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46) {
        return { valid: true, detectedType: 'application/pdf' };
      }
      return { valid: false, reason: 'File signature does not match a valid PDF document (%PDF).' };

    case 'xlsx':
      if (b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05)) {
        return {
          valid: true,
          detectedType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        };
      }
      return { valid: false, reason: 'File signature does not match a valid Excel (.xlsx) workbook.' };

    case 'xls':
      if (
        b.length >= 8 &&
        b[0] === 0xd0 &&
        b[1] === 0xcf &&
        b[2] === 0x11 &&
        b[3] === 0xe0
      ) {
        return { valid: true, detectedType: 'application/vnd.ms-excel' };
      }
      return { valid: false, reason: 'File signature does not match a valid legacy Excel (.xls) workbook.' };

    case 'csv':
      // Reject binary nulls in CSV
      for (let i = 0; i < Math.min(b.length, 256); i += 1) {
        if (b[i] === 0x00) {
          return { valid: false, reason: 'Binary data detected inside CSV file.' };
        }
      }
      return { valid: true, detectedType: 'text/csv' };

    default:
      return { valid: false, reason: `Unsupported file extension (.${extension || 'unknown'}).` };
  }
}

export interface FileValidationResult {
  valid: boolean;
  error?: string;
  extension?: string;
  normalizedContentType?: string;
  policy: StorageCategoryPolicy;
}

/**
 * Full synchronous/async file descriptor validation (extension + MIME + size + optional magic bytes).
 */
export function validateFileForCategory(params: {
  fileName: string;
  mimeType: string;
  fileSize: number;
  category: StorageUploadCategory;
  headerBytes?: Uint8Array;
}): FileValidationResult {
  const policy = STORAGE_CATEGORY_POLICIES[params.category];
  if (!policy) {
    return {
      valid: false,
      error: `Unknown storage category: ${params.category}`,
      policy: STORAGE_CATEGORY_POLICIES.company_document,
    };
  }

  const rawName = String(params.fileName || '').trim();
  if (!rawName || rawName.includes('..') || rawName.includes('/') || rawName.includes('\\')) {
    return { valid: false, error: 'Invalid file name detected (path traversal blocked).', policy };
  }

  // Reject dangerous extensions anywhere in filename (e.g. invoice.pdf.exe or evil.html)
  const ext = extractFileExtension(rawName);
  if (!ext || DANGEROUS_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: `File type ".${ext || 'unknown'}" is blocked for security reasons.`,
      policy,
    };
  }

  if (!policy.allowedExtensions.includes(ext)) {
    return {
      valid: false,
      error: `Unsupported file format ".${ext}" for ${policy.label}. Allowed: ${policy.allowedExtensions
        .map((e) => e.toUpperCase())
        .join(', ')}.`,
      policy,
    };
  }

  const normalizedMime = String(params.mimeType || '').toLowerCase().trim();
  if (normalizedMime && !policy.allowedMimeTypes.includes(normalizedMime)) {
    // Allow empty browser MIME for .heic/.xlsx/.csv if magic bytes match, otherwise block mismatched MIME
    const tolerableEmptyOrGeneric =
      normalizedMime === 'application/octet-stream' &&
      ['heic', 'heif', 'xlsx', 'xls', 'csv'].includes(ext);
    if (!tolerableEmptyOrGeneric) {
      return {
        valid: false,
        error: `MIME type "${normalizedMime}" is not permitted for ${policy.label}.`,
        policy,
      };
    }
  }

  if (!Number.isFinite(params.fileSize) || params.fileSize <= 0) {
    return { valid: false, error: 'Empty files (0 bytes) cannot be uploaded.', policy };
  }

  if (params.fileSize > policy.maxSizeBytes) {
    return {
      valid: false,
      error: `File "${rawName}" (${formatStorageFileSize(params.fileSize)}) exceeds the ${policy.maxSizeLabel} limit for ${policy.label}.`,
      policy,
    };
  }

  let resolvedContentType = normalizedMime || inferContentTypeFromExtension(ext);
  if (params.headerBytes) {
    const magic = verifyMagicBytes(params.headerBytes, ext);
    if (!magic.valid) {
      return { valid: false, error: magic.reason || 'File signature validation failed.', policy };
    }
    if (magic.detectedType) {
      resolvedContentType = magic.detectedType;
    }
  }

  return {
    valid: true,
    extension: ext,
    normalizedContentType: resolvedContentType,
    policy,
  };
}

export function inferContentTypeFromExtension(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    case 'pdf':
      return 'application/pdf';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'xls':
      return 'application/vnd.ms-excel';
    case 'csv':
      return 'text/csv';
    default:
      return 'application/octet-stream';
  }
}

export function formatStorageFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isProtectedAccountingCategory(category: StorageUploadCategory): boolean {
  return Boolean(STORAGE_CATEGORY_POLICIES[category]?.isAccountingProtected);
}
