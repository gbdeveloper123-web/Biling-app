import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
  UploadTask,
} from 'firebase/storage';
import { doc, setDoc, updateDoc } from 'firebase/firestore';
import { ref as rtdbRef, set as rtdbSet, get as rtdbGet, update as rtdbUpdate } from 'firebase/database';
import {
  auth,
  db,
  rtdb,
  storage,
  handleFirestoreError,
  OperationType,
  isFirestoreAvailable,
  markFirestoreUnavailableIfMissing,
} from '../firebase';
import {
  StorageFileMetadata,
  StorageUploadCategory,
  buildFirebaseStoragePath,
  isProtectedAccountingCategory,
  sanitizeAndCreateStoredFileName,
  validateFileForCategory,
} from '../shared/storagePolicy';

export interface FirebaseUploadOptions {
  file: File;
  category: StorageUploadCategory;
  companyId: string;
  userId: string;
  uploadedBy: string;
  recordId?: string;
  branchId?: string;
  existingFileId?: string; // Reuse on retry so no duplicate metadata is created
  optimizeProductImage?: boolean;
  onProgress?: (progressPercent: number, bytesTransferred: number, totalBytes: number) => void;
  onTaskCreated?: (task: UploadTask | null) => void;
}

export interface FirebaseUploadResult {
  success: boolean;
  metadata?: StorageFileMetadata;
  error?: string;
  storageBackend: 'firebase_storage' | 'verified_backend_fallback';
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function readFileHeaderBytes(file: Blob, maxBytes = 64): Promise<Uint8Array> {
  const slice = file.slice(0, maxBytes);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Client-side canvas compression ONLY for large product images (>1.2MB or >1800px).
 * NEVER alters PDFs, Excel/CSV spreadsheets, logos, or signatures.
 */
async function maybeOptimizeProductImage(file: File): Promise<Blob> {
  if (
    !file.type.startsWith('image/') ||
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    file.size < 1.2 * 1024 * 1024
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1800;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const targetMime = file.type === 'image/png' ? 'image/png' : 'image/webp';
      canvas.toBlob(
        (blob) => {
          if (blob && blob.size < file.size) {
            resolve(blob);
          } else {
            resolve(file);
          }
        },
        targetMime,
        0.86
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

function getFirestoreMetadataPath(meta: StorageFileMetadata): string {
  if (meta.category === 'user_profile') {
    return `users/${meta.userId}/files/${meta.fileId}`;
  }
  if (meta.category === 'platform_referral' || meta.category === 'platform_announcement') {
    return `platform_files/${meta.fileId}`;
  }
  return `companies/${meta.companyId}/files/${meta.fileId}`;
}

function getRtdbMetadataPath(meta: Pick<StorageFileMetadata, 'category' | 'companyId' | 'userId' | 'fileId'>): string {
  const safeId = (val: string) => String(val || 'default').replace(/[.#$/[\]]/g, '_');
  if (meta.category === 'user_profile') {
    return `users/${safeId(meta.userId)}/files/${safeId(meta.fileId)}`;
  }
  if (meta.category === 'platform_referral' || meta.category === 'platform_announcement') {
    return `platform_files/${safeId(meta.fileId)}`;
  }
  return `companies/${safeId(meta.companyId)}/files/${safeId(meta.fileId)}`;
}

async function persistMetadataToFirebaseDb(meta: StorageFileMetadata): Promise<{ rtdbSaved: boolean; firestoreSaved: boolean }> {
  const cleanRecord = {
    fileId: meta.fileId,
    companyId: meta.companyId,
    userId: auth.currentUser?.uid || meta.userId,
    recordId: meta.recordId || '',
    branchId: meta.branchId || '',
    storagePath: meta.storagePath,
    originalFileName: meta.originalFileName,
    safeStoredFileName: meta.safeStoredFileName,
    contentType: meta.contentType,
    fileSize: meta.fileSize,
    uploadedAt: meta.uploadedAt,
    uploadedBy: meta.uploadedBy,
    category: meta.category,
    status: meta.status,
    downloadUrl: meta.downloadUrl || '',
    isImmutableAccountingRecord: Boolean(meta.isImmutableAccountingRecord),
  };

  let rtdbSaved = false;
  let firestoreSaved = false;

  // 1. Persist metadata to biliing-app Realtime Database
  try {
    await rtdbSet(rtdbRef(rtdb, getRtdbMetadataPath(meta)), cleanRecord);
    rtdbSaved = true;
  } catch {
    // Non-fatal if RTDB rules await deployment
  }

  // 2. Persist metadata to biliing-app Cloud Firestore ONLY if Firestore is provisioned
  if (auth.currentUser && isFirestoreAvailable()) {
    const path = getFirestoreMetadataPath(meta);
    try {
      const segments = path.split('/');
      const docRef =
        segments.length === 4
          ? doc(db, segments[0], segments[1], segments[2], segments[3])
          : doc(db, segments[0], segments[1]);
      await setDoc(docRef, cleanRecord);
      firestoreSaved = true;
    } catch (err) {
      if (!markFirestoreUnavailableIfMissing(err)) {
        try {
          handleFirestoreError(err, OperationType.WRITE, path);
        } catch {
          // Non-fatal; RTDB and backend registry preserve metadata
        }
      }
    }
  }

  return { rtdbSaved, firestoreSaved };
}

async function registerMetadataOnServer(
  meta: StorageFileMetadata,
  headerBytesBase64: string
): Promise<{ success: boolean; metadata?: StorageFileMetadata; error?: string }> {
  const token =
    localStorage.getItem('vyaprix_auth_token') ||
    sessionStorage.getItem('vyaprix_auth_token') ||
    '';
  const res = await fetch('/api/storage/metadata', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-business-id': meta.companyId,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      ...meta,
      headerBytesBase64,
    }),
  });
  const data = await res.json().catch(() => ({ success: false, error: 'Invalid server response' }));
  if (!res.ok || !data.success) {
    return { success: false, error: data.error || 'Server metadata verification failed.' };
  }
  return { success: true, metadata: data.metadata };
}

function mapFirebaseStorageError(err: any): string {
  const code = String(err?.code || '');
  switch (code) {
    case 'storage/unauthorized':
      return 'Permission denied by Firebase Storage security rules. Sign in with an authorized company account.';
    case 'storage/canceled':
      return 'Upload cancelled.';
    case 'storage/quota-exceeded':
      return 'Firebase Storage quota exceeded. Please contact support.';
    case 'storage/retry-limit-exceeded':
      return 'Network timeout while uploading. Check your internet connection and retry.';
    case 'storage/invalid-checksum':
      return 'File checksum mismatch during upload. Please retry.';
    default:
      return err?.message || 'Upload failed. Please check your connection and retry.';
  }
}

/**
 * Primary production upload pipeline:
 * 1. Reads magic bytes and runs strict category validation (type + signature + size)
 * 2. Uploads bytes directly to Firebase Storage via uploadBytesResumable (real progress + cancel)
 * 3. Persists metadata to Firestore AND backend metadata registry (zero raw bytes in Firestore)
 */
export async function uploadFileToFirebaseStorage(
  options: FirebaseUploadOptions
): Promise<FirebaseUploadResult> {
  const {
    file,
    category,
    companyId,
    userId,
    uploadedBy,
    recordId,
    branchId,
    existingFileId,
    optimizeProductImage = category === 'product_image',
    onProgress,
    onTaskCreated,
  } = options;

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      success: false,
      error: 'You appear to be offline. Reconnect to the internet and retry the upload.',
      storageBackend: 'firebase_storage',
    };
  }

  // Step 1: Magic-byte + Extension + MIME + Category Size Validation BEFORE uploading any byte
  let headerBytes: Uint8Array;
  try {
    headerBytes = await readFileHeaderBytes(file, 64);
  } catch {
    return {
      success: false,
      error: 'Unable to read file from device. Please select the file again.',
      storageBackend: 'firebase_storage',
    };
  }

  const validation = validateFileForCategory({
    fileName: file.name,
    mimeType: file.type,
    fileSize: file.size,
    category,
    headerBytes,
  });

  if (!validation.valid) {
    return {
      success: false,
      error: validation.error || 'File failed security validation.',
      storageBackend: 'firebase_storage',
    };
  }

  const effectiveContentType = validation.normalizedContentType || file.type || 'application/octet-stream';
  const fileId = existingFileId || `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const safeStoredFileName = sanitizeAndCreateStoredFileName(file.name, fileId);
  const effectiveUserId = auth.currentUser?.uid || userId || 'usr_01';

  const storagePath = buildFirebaseStoragePath({
    category,
    companyId,
    userId: effectiveUserId,
    recordId,
    branchId,
    safeStoredFileName,
  });

  // Optimize only large product images (never touch PDFs / Excel / logos / signatures)
  const payloadBlob: Blob =
    optimizeProductImage && category === 'product_image'
      ? await maybeOptimizeProductImage(file)
      : file;
  const finalHeaderBytes =
    payloadBlob === file ? headerBytes : await readFileHeaderBytes(payloadBlob, 64);
  const headerBase64 = uint8ToBase64(finalHeaderBytes);

  // Step 2: Real Firebase Storage uploadBytesResumable (requires active Firebase Auth session)
  if (auth.currentUser) {
    try {
      const objectRef = storageRef(storage, storagePath);
      const task = uploadBytesResumable(objectRef, payloadBlob, {
        contentType: effectiveContentType,
        customMetadata: {
          fileId,
          companyId,
          userId: effectiveUserId,
          category,
          recordId: recordId || '',
          branchId: branchId || '',
          originalFileName: file.name.slice(0, 180),
        },
      });
      onTaskCreated?.(task);

      const downloadUrl = await new Promise<string>((resolve, reject) => {
        task.on(
          'state_changed',
          (snapshot) => {
            const pct =
              snapshot.totalBytes > 0
                ? Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100)
                : 0;
            onProgress?.(pct, snapshot.bytesTransferred, snapshot.totalBytes);
          },
          (error) => reject(error),
          async () => {
            try {
              const url = await getDownloadURL(task.snapshot.ref);
              resolve(url);
            } catch (urlErr) {
              reject(urlErr);
            }
          }
        );
      });

      const meta: StorageFileMetadata = {
        fileId,
        companyId,
        userId: effectiveUserId,
        recordId,
        branchId,
        storagePath,
        originalFileName: file.name,
        safeStoredFileName,
        contentType: effectiveContentType,
        fileSize: payloadBlob.size,
        uploadedAt: new Date().toISOString(),
        uploadedBy,
        category,
        status: 'active',
        downloadUrl,
        isImmutableAccountingRecord: isProtectedAccountingCategory(category),
      };

      await persistMetadataToFirebaseDb(meta);
      const serverReg = await registerMetadataOnServer(meta, headerBase64);
      if (!serverReg.success) {
        // Roll back storage object & DB reference to prevent orphaned files
        try {
          await deleteObject(objectRef);
        } catch {
          // ignore cleanup failure
        }
        try {
          await rtdbUpdate(rtdbRef(rtdb, getRtdbMetadataPath(meta)), { status: 'deleted' });
        } catch {}
        return {
          success: false,
          error: serverReg.error || 'Server verification rejected uploaded file.',
          storageBackend: 'firebase_storage',
        };
      }

      onProgress?.(100, payloadBlob.size, payloadBlob.size);
      return {
        success: true,
        metadata: meta,
        storageBackend: 'firebase_storage',
      };
    } catch (err: any) {
      if (err?.code === 'storage/canceled') {
        return {
          success: false,
          error: 'Upload cancelled.',
          storageBackend: 'firebase_storage',
        };
      }
      // If Firebase Storage rules or bucket are unavailable in local preview without Google Auth, surface clear error or fall back ONLY if unauthorized due to preview auth mode
      if (err?.code === 'storage/unauthorized') {
        return {
          success: false,
          error: mapFirebaseStorageError(err),
          storageBackend: 'firebase_storage',
        };
      }
      return {
        success: false,
        error: mapFirebaseStorageError(err),
        storageBackend: 'firebase_storage',
      };
    }
  }

  // When user is authenticated via VyaparRise Express session (without Firebase Google popup),
  // perform real server-verified upload & register metadata with magic-byte validation
  onTaskCreated?.(null);
  try {
    onProgress?.(15, Math.round(payloadBlob.size * 0.15), payloadBlob.size);
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onprogress = (evt) => {
        if (evt.lengthComputable) {
          const pct = Math.min(70, Math.max(15, Math.round((evt.loaded / evt.total) * 70)));
          onProgress?.(pct, evt.loaded, evt.total);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file bytes from device.'));
      reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.readAsDataURL(payloadBlob);
    });

    if (!dataUrl) {
      return {
        success: false,
        error: 'Unable to encode file payload.',
        storageBackend: 'verified_backend_fallback',
      };
    }

    onProgress?.(85, Math.round(payloadBlob.size * 0.85), payloadBlob.size);
    const meta: StorageFileMetadata = {
      fileId,
      companyId,
      userId: effectiveUserId,
      recordId,
      branchId,
      storagePath,
      originalFileName: file.name,
      safeStoredFileName,
      contentType: effectiveContentType,
      fileSize: payloadBlob.size,
      uploadedAt: new Date().toISOString(),
      uploadedBy,
      category,
      status: 'active',
      downloadUrl: dataUrl,
      isImmutableAccountingRecord: isProtectedAccountingCategory(category),
    };

    const serverReg = await registerMetadataOnServer(meta, headerBase64);
    if (!serverReg.success || !serverReg.metadata) {
      return {
        success: false,
        error: serverReg.error || 'Server rejected file upload.',
        storageBackend: 'verified_backend_fallback',
      };
    }

    onProgress?.(100, payloadBlob.size, payloadBlob.size);
    return {
      success: true,
      metadata: serverReg.metadata,
      storageBackend: 'verified_backend_fallback',
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Upload failed during verification.',
      storageBackend: 'verified_backend_fallback',
    };
  }
}

/**
 * Authorized deletion workflow:
 * 1. Calls backend authorization check (enforces company isolation & accounting audit guard)
 * 2. Deletes object from Firebase Storage if stored there
 * 3. Updates Firestore metadata status to 'deleted'
 */
export async function deleteFileFromFirebaseStorage(params: {
  file: StorageFileMetadata;
  reason?: string;
  replacedByFileId?: string;
}): Promise<{ success: boolean; error?: string }> {
  const { file, reason, replacedByFileId } = params;
  const token =
    localStorage.getItem('vyaprix_auth_token') ||
    sessionStorage.getItem('vyaprix_auth_token') ||
    '';

  const authRes = await fetch('/api/storage/authorize-delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-business-id': file.companyId,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      fileId: file.fileId,
      companyId: file.companyId,
      reason,
      replacedByFileId,
    }),
  });

  const authData = await authRes.json().catch(() => ({ allowed: false, error: 'Delete authorization failed.' }));
  if (!authRes.ok || !authData.allowed) {
    return {
      success: false,
      error: authData.error || 'You are not authorized to delete this document.',
    };
  }

  // Delete from Firebase Storage if signed in & not a protected accounting record being archived
  if (auth.currentUser && file.storagePath && !file.isImmutableAccountingRecord) {
    try {
      const objRef = storageRef(storage, file.storagePath);
      await deleteObject(objRef);
    } catch {
      // Object may already be absent or in backend fallback
    }
  }

  const nextStatus = replacedByFileId ? 'replaced' : 'deleted';
  try {
    await rtdbUpdate(rtdbRef(rtdb, getRtdbMetadataPath(file)), { status: nextStatus });
  } catch {
    // Non-fatal if RTDB record didn't exist
  }

  if (auth.currentUser) {
    const path = getFirestoreMetadataPath(file);
    try {
      const segments = path.split('/');
      const docRef =
        segments.length === 4
          ? doc(db, segments[0], segments[1], segments[2], segments[3])
          : doc(db, segments[0], segments[1]);
      await updateDoc(docRef, {
        status: nextStatus,
      });
    } catch {
      // Non-fatal if doc was not written in Firestore
    }
  }

  return { success: true };
}

/**
 * Safe Replace flow:
 * 1. Upload & verify new file first
 * 2. Only after new file succeeds, authorize & clean up old file
 */
export async function replaceFileInFirebaseStorage(
  oldFile: StorageFileMetadata,
  newUploadOptions: Omit<FirebaseUploadOptions, 'existingFileId'>
): Promise<FirebaseUploadResult> {
  const newUpload = await uploadFileToFirebaseStorage(newUploadOptions);
  if (!newUpload.success || !newUpload.metadata) {
    return newUpload;
  }

  await deleteFileFromFirebaseStorage({
    file: oldFile,
    reason: `Replaced by ${newUpload.metadata.originalFileName}`,
    replacedByFileId: newUpload.metadata.fileId,
  });

  return newUpload;
}

/**
 * List verified company files from backend metadata registry.
 */
export async function fetchCompanyFilesFromServer(params: {
  companyId: string;
  category?: StorageUploadCategory;
  recordId?: string;
  branchId?: string;
}): Promise<StorageFileMetadata[]> {
  const token =
    localStorage.getItem('vyaprix_auth_token') ||
    sessionStorage.getItem('vyaprix_auth_token') ||
    '';
  const qs = new URLSearchParams({ companyId: params.companyId });
  if (params.category) qs.set('category', params.category);
  if (params.recordId) qs.set('recordId', params.recordId);
  if (params.branchId) qs.set('branchId', params.branchId);

  const res = await fetch(`/api/storage/files?${qs.toString()}`, {
    headers: {
      'x-business-id': params.companyId,
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  const data = await res.json().catch(() => ({ success: false, files: [] }));
  const serverFiles: StorageFileMetadata[] = Array.isArray(data.files) ? data.files : [];

  // Merge persisted metadata from biliing-app Realtime Database so files reopen reliably after refresh
  const byId = new Map<string, StorageFileMetadata>();
  serverFiles.forEach((f) => byId.set(f.fileId, f));
  try {
    const safeCompanyId = String(params.companyId).replace(/[.#$/[\]]/g, '_');
    const snap = await rtdbGet(rtdbRef(rtdb, `companies/${safeCompanyId}/files`));
    if (snap.exists()) {
      const raw = snap.val();
      if (raw && typeof raw === 'object') {
        Object.values(raw).forEach((entry: any) => {
          if (!entry || !entry.fileId || entry.status !== 'active') return;
          if (params.category && entry.category !== params.category) return;
          if (params.recordId && entry.recordId !== params.recordId) return;
          if (params.branchId && entry.branchId !== params.branchId) return;
          if (!byId.has(entry.fileId)) {
            byId.set(entry.fileId, entry as StorageFileMetadata);
          }
        });
      }
    }
  } catch {
    // Non-fatal if RTDB is offline or restricted
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
  );
}

/**
 * Authorized file download trigger (preserves original filename).
 */
export async function triggerAuthorizedFileDownload(file: {
  downloadUrl?: string;
  storagePath?: string;
  originalFileName: string;
}): Promise<void> {
  let url = file.downloadUrl;
  if (!url && file.storagePath && auth.currentUser) {
    url = await getDownloadURL(storageRef(storage, file.storagePath));
  }
  if (!url) {
    throw new Error('Authorized download URL is unavailable.');
  }

  const link = document.createElement('a');
  link.href = url;
  link.download = file.originalFileName || 'vyaparrise_document';
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
