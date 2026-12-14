import {
  StorageFileMetadata,
  StorageUploadCategory,
  buildFirebaseStoragePath,
  isProtectedAccountingCategory,
  sanitizeAndCreateStoredFileName,
  validateFileForCategory,
} from '../src/shared/storagePolicy';

// Authoritative server-side file metadata registry (synced alongside Firestore metadata)
const fileMetadataRegistry = new Map<string, StorageFileMetadata>();

export function registerVerifiedFileMetadata(params: {
  fileId?: string;
  companyId: string;
  userId: string;
  recordId?: string;
  branchId?: string;
  storagePath?: string;
  originalFileName: string;
  safeStoredFileName?: string;
  contentType: string;
  fileSize: number;
  uploadedBy: string;
  category: StorageUploadCategory;
  downloadUrl?: string;
  thumbnailPath?: string;
  thumbnailUrl?: string;
  headerBytesBase64?: string;
}): { success: boolean; metadata?: StorageFileMetadata; error?: string } {
  let headerBytes: Uint8Array | undefined;
  if (params.headerBytesBase64) {
    try {
      const buf = Buffer.from(params.headerBytesBase64, 'base64');
      headerBytes = new Uint8Array(buf);
    } catch {
      return { success: false, error: 'Malformed file signature header payload.' };
    }
  }

  const validation = validateFileForCategory({
    fileName: params.originalFileName,
    mimeType: params.contentType,
    fileSize: Number(params.fileSize) || 0,
    category: params.category,
    headerBytes,
  });

  if (!validation.valid) {
    return { success: false, error: validation.error || 'File validation rejected.' };
  }

  const fileId = params.fileId || `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  // Idempotent registration so retries never create duplicate records
  const existing = fileMetadataRegistry.get(fileId);
  if (existing && existing.companyId === params.companyId) {
    return { success: true, metadata: existing };
  }

  const safeStoredFileName =
    params.safeStoredFileName || sanitizeAndCreateStoredFileName(params.originalFileName, fileId);
  const expectedPath = buildFirebaseStoragePath({
    category: params.category,
    companyId: params.companyId,
    userId: params.userId,
    recordId: params.recordId,
    branchId: params.branchId,
    safeStoredFileName,
  });

  // Enforce path confinement — caller cannot register arbitrary cross-tenant paths
  const finalStoragePath = params.storagePath || expectedPath;
  const expectedPrefix =
    params.category === 'user_profile'
      ? `users/`
      : params.category === 'platform_referral' || params.category === 'platform_announcement'
      ? `platform/`
      : `companies/${params.companyId}/`;

  if (
    finalStoragePath.includes('..') ||
    !finalStoragePath.startsWith(expectedPrefix)
  ) {
    return {
      success: false,
      error: 'Storage path violates company/user folder isolation policy.',
    };
  }

  const meta: StorageFileMetadata = {
    fileId,
    companyId: params.companyId,
    userId: params.userId,
    recordId: params.recordId,
    branchId: params.branchId,
    storagePath: finalStoragePath,
    originalFileName: params.originalFileName,
    safeStoredFileName,
    contentType: validation.normalizedContentType || params.contentType,
    fileSize: Number(params.fileSize),
    uploadedAt: new Date().toISOString(),
    uploadedBy: params.uploadedBy,
    category: params.category,
    status: 'active',
    downloadUrl: params.downloadUrl,
    thumbnailPath: params.thumbnailPath,
    thumbnailUrl: params.thumbnailUrl,
    isImmutableAccountingRecord: isProtectedAccountingCategory(params.category),
  };

  fileMetadataRegistry.set(fileId, meta);
  return { success: true, metadata: meta };
}

export function listCompanyFiles(params: {
  companyId: string;
  category?: StorageUploadCategory;
  recordId?: string;
  branchId?: string;
  includeReplaced?: boolean;
}): StorageFileMetadata[] {
  const results: StorageFileMetadata[] = [];
  for (const item of fileMetadataRegistry.values()) {
    if (item.companyId !== params.companyId) continue;
    if (!params.includeReplaced && item.status !== 'active') continue;
    if (params.category && item.category !== params.category) continue;
    if (params.recordId && item.recordId !== params.recordId) continue;
    if (params.branchId && item.branchId && item.branchId !== params.branchId) continue;
    results.push(item);
  }
  return results.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
}

export function authorizeAndMarkFileDeleted(params: {
  fileId: string;
  companyId: string;
  actorRole: string;
  isSuperAdmin?: boolean;
  reason?: string;
  replacedByFileId?: string;
}): { allowed: boolean; metadata?: StorageFileMetadata; error?: string } {
  const existing = fileMetadataRegistry.get(params.fileId);
  if (!existing) {
    return { allowed: false, error: 'File metadata record not found.' };
  }

  // Strict cross-company tenant check
  if (!params.isSuperAdmin && existing.companyId !== params.companyId) {
    return {
      allowed: false,
      error: 'Access denied: cannot modify or delete files belonging to another company.',
    };
  }

  // Protect historical GST/invoice/return/purchase accounting records from silent deletion
  if (existing.isImmutableAccountingRecord && !params.replacedByFileId && !params.isSuperAdmin) {
    if (params.actorRole !== 'owner') {
      return {
        allowed: false,
        error: 'Only the Business Owner or Super Admin can archive/remove accounting documents.',
      };
    }
    if (!params.reason || params.reason.trim().length < 4) {
      return {
        allowed: false,
        error: 'An audit reason is required before archiving an invoice or GST accounting document.',
      };
    }
  }

  existing.status = params.replacedByFileId ? 'replaced' : 'deleted';
  fileMetadataRegistry.set(existing.fileId, existing);
  return { allowed: true, metadata: existing };
}
