import React, { useState, useRef } from 'react';
import {
  Upload,
  Eye,
  Download,
  Trash2,
  RefreshCw,
  X,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  Star,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import type { UploadTask } from 'firebase/storage';
import {
  STORAGE_CATEGORY_POLICIES,
  StorageFileMetadata,
  StorageUploadCategory,
  formatStorageFileSize,
} from '../shared/storagePolicy';
import {
  deleteFileFromFirebaseStorage,
  replaceFileInFirebaseStorage,
  triggerAuthorizedFileDownload,
  uploadFileToFirebaseStorage,
} from '../services/firebaseStorageService';
import { FilePreviewModal, PreviewableFile } from './FilePreviewModal';

interface PendingUploadItem {
  localId: string;
  fileId?: string;
  file: File;
  progress: number;
  status: 'uploading' | 'failed' | 'cancelled';
  error?: string;
  task?: UploadTask | null;
}

export interface FirebaseFileUploaderProps {
  label: string;
  category: StorageUploadCategory;
  companyId: string;
  userId: string;
  uploadedBy: string;
  recordId?: string;
  branchId?: string;
  files: StorageFileMetadata[];
  onFilesChange: (nextFiles: StorageFileMetadata[]) => void;
  maxFiles?: number;
  galleryMode?: boolean; // Enables primary image badge & reorder controls (e.g., Product Images up to 9)
  compact?: boolean;
  helperText?: string;
}

export const FirebaseFileUploader: React.FC<FirebaseFileUploaderProps> = ({
  label,
  category,
  companyId,
  userId,
  uploadedBy,
  recordId,
  branchId,
  files,
  onFilesChange,
  maxFiles,
  galleryMode = false,
  compact = false,
  helperText,
}) => {
  const policy = STORAGE_CATEGORY_POLICIES[category];
  const effectiveMaxFiles = maxFiles ?? policy.maxFilesPerRecord;

  const inputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const [replacingTarget, setReplacingTarget] = useState<StorageFileMetadata | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [pendingUploads, setPendingUploads] = useState<PendingUploadItem[]>([]);
  const [previewFile, setPreviewFile] = useState<PreviewableFile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StorageFileMetadata | null>(null);
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const acceptAttr = policy.allowedExtensions.map((ext) => `.${ext}`).join(',');

  const startSingleUpload = async (file: File, existingLocalId?: string, retryFileId?: string) => {
    const localId = existingLocalId || `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const stableFileId = retryFileId || `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setPendingUploads((prev) => {
      const filtered = prev.filter((item) => item.localId !== localId);
      return [
        ...filtered,
        {
          localId,
          fileId: stableFileId,
          file,
          progress: 0,
          status: 'uploading',
        },
      ];
    });

    const result = await uploadFileToFirebaseStorage({
      file,
      category,
      companyId,
      userId,
      uploadedBy,
      recordId,
      branchId,
      existingFileId: stableFileId,
      onTaskCreated: (task) => {
        setPendingUploads((prev) =>
          prev.map((item) => (item.localId === localId ? { ...item, task } : item))
        );
      },
      onProgress: (pct) => {
        setPendingUploads((prev) =>
          prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
        );
      },
    });

    if (result.success && result.metadata) {
      setPendingUploads((prev) => prev.filter((item) => item.localId !== localId));
      onFilesChange([...files, result.metadata]);
      setNotice({
        type: 'success',
        text: `Uploaded ${result.metadata.originalFileName} (${formatStorageFileSize(
          result.metadata.fileSize
        )})`,
      });
    } else {
      const wasCancelled = result.error === 'Upload cancelled.';
      setPendingUploads((prev) =>
        prev.map((item) =>
          item.localId === localId
            ? {
                ...item,
                status: wasCancelled ? 'cancelled' : 'failed',
                error: result.error || 'Upload failed.',
                task: null,
              }
            : item
        )
      );
    }
  };

  const handleSelectedFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setNotice(null);

    const remainingSlots = Math.max(0, effectiveMaxFiles - files.length);
    if (remainingSlots === 0) {
      setNotice({
        type: 'error',
        text: `Maximum limit of ${effectiveMaxFiles} file(s) reached for ${policy.label}.`,
      });
      return;
    }

    const picked = Array.from(fileList).slice(0, remainingSlots);
    if (fileList.length > remainingSlots) {
      setNotice({
        type: 'error',
        text: `Only ${remainingSlots} additional file(s) allowed (max ${effectiveMaxFiles}).`,
      });
    }

    // Upload sequentially so onFilesChange receives accurate state for each verified file
    let latestFiles = [...files];
    for (const f of picked) {
      const localId = `up_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const stableFileId = `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      setPendingUploads((prev) => [
        ...prev,
        { localId, fileId: stableFileId, file: f, progress: 0, status: 'uploading' },
      ]);

      const result = await uploadFileToFirebaseStorage({
        file: f,
        category,
        companyId,
        userId,
        uploadedBy,
        recordId,
        branchId,
        existingFileId: stableFileId,
        onTaskCreated: (task) => {
          setPendingUploads((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, task } : item))
          );
        },
        onProgress: (pct) => {
          setPendingUploads((prev) =>
            prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
          );
        },
      });

      if (result.success && result.metadata) {
        setPendingUploads((prev) => prev.filter((item) => item.localId !== localId));
        latestFiles = [...latestFiles, result.metadata];
        onFilesChange(latestFiles);
      } else {
        setPendingUploads((prev) =>
          prev.map((item) =>
            item.localId === localId
              ? {
                  ...item,
                  status: result.error === 'Upload cancelled.' ? 'cancelled' : 'failed',
                  error: result.error || 'Upload failed.',
                  task: null,
                }
              : item
          )
        );
      }
    }

    if (inputRef.current) inputRef.current.value = '';
  };

  const handleReplaceFileSelected = async (file: File | undefined) => {
    if (!file || !replacingTarget) return;
    setNotice(null);
    const localId = `rep_${Date.now()}`;
    setPendingUploads((prev) => [
      ...prev,
      { localId, file, progress: 0, status: 'uploading' },
    ]);

    const res = await replaceFileInFirebaseStorage(replacingTarget, {
      file,
      category,
      companyId,
      userId,
      uploadedBy,
      recordId,
      branchId,
      onTaskCreated: (task) => {
        setPendingUploads((prev) =>
          prev.map((item) => (item.localId === localId ? { ...item, task } : item))
        );
      },
      onProgress: (pct) => {
        setPendingUploads((prev) =>
          prev.map((item) => (item.localId === localId ? { ...item, progress: pct } : item))
        );
      },
    });

    setPendingUploads((prev) => prev.filter((item) => item.localId !== localId));
    if (res.success && res.metadata) {
      onFilesChange(
        files.map((f) => (f.fileId === replacingTarget.fileId ? res.metadata! : f))
      );
      setNotice({
        type: 'success',
        text: `Replaced with ${res.metadata.originalFileName}.`,
      });
    } else {
      setNotice({ type: 'error', text: res.error || 'Replace failed. Original file kept intact.' });
    }
    setReplacingTarget(null);
    if (replaceInputRef.current) replaceInputRef.current.value = '';
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    const res = await deleteFileFromFirebaseStorage({
      file: deleteTarget,
      reason: deleteReason.trim() || undefined,
    });
    setDeleting(false);

    if (!res.success) {
      setDeleteError(res.error || 'Unable to delete file.');
      return;
    }

    onFilesChange(files.filter((f) => f.fileId !== deleteTarget.fileId));
    setDeleteTarget(null);
    setDeleteReason('');
    setNotice({ type: 'success', text: `Removed ${deleteTarget.originalFileName}.` });
  };

  const handleMoveItem = (idx: number, direction: -1 | 1) => {
    const nextIdx = idx + direction;
    if (nextIdx < 0 || nextIdx >= files.length) return;
    const copy = [...files];
    const [moved] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, moved);
    onFilesChange(copy);
  };

  const handleSetPrimary = (idx: number) => {
    if (idx <= 0 || idx >= files.length) return;
    const copy = [...files];
    const [picked] = copy.splice(idx, 1);
    copy.unshift(picked);
    onFilesChange(copy);
  };

  const renderFileIcon = (file: StorageFileMetadata) => {
    if (file.contentType.startsWith('image/')) {
      return file.downloadUrl ? (
        <img
          src={file.downloadUrl}
          alt={file.originalFileName}
          className="w-full h-full object-cover"
        />
      ) : (
        <ImageIcon className="w-5 h-5 text-[#0984E3]" />
      );
    }
    if (file.contentType === 'application/pdf') {
      return <FileText className="w-5 h-5 text-[#DC2626]" />;
    }
    return <FileSpreadsheet className="w-5 h-5 text-[#16A34A]" />;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-extrabold text-[#1E272E] dark:text-slate-200">
          {label}
        </label>
        <span className="text-[11px] font-bold text-slate-500">
          {files.length} / {effectiveMaxFiles} • Max {policy.maxSizeLabel}
        </span>
      </div>

      {/* Dropzone */}
      {files.length < effectiveMaxFiles && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            e.preventDefault();
            setIsDragging(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            handleSelectedFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          className={`rounded-xl border-2 border-dashed transition cursor-pointer flex flex-col items-center justify-center text-center ${
            compact ? 'p-3' : 'p-4'
          } ${
            isDragging
              ? 'border-[#0984E3] bg-[#0984E3]/5'
              : 'border-slate-300 dark:border-slate-700 bg-[#F5F6FA] dark:bg-slate-800/40 hover:border-[#0984E3]'
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            multiple={effectiveMaxFiles > 1}
            accept={acceptAttr}
            onChange={(e) => handleSelectedFiles(e.target.files)}
            className="hidden"
          />
          <input
            ref={replaceInputRef}
            type="file"
            accept={acceptAttr}
            onChange={(e) => handleReplaceFileSelected(e.target.files?.[0])}
            className="hidden"
          />

          <div className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center mb-1.5">
            <Upload className="w-4 h-4" />
          </div>
          <p className="text-xs font-bold text-[#1E272E] dark:text-white">
            Drag &amp; drop files here, or <span className="text-[#0984E3] underline">Browse</span>
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {helperText ||
              `Allowed: ${policy.allowedExtensions.map((e) => e.toUpperCase()).join(', ')} • Max ${
                policy.maxSizeLabel
              } each`}
          </p>
        </div>
      )}

      {/* Active / Failed / Cancelled Upload Queue */}
      {pendingUploads.length > 0 && (
        <div className="space-y-2">
          {pendingUploads.map((item) => (
            <div
              key={item.localId}
              className="p-3 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 space-y-1.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-[#1E272E] dark:text-white truncate">
                  {item.file.name} ({formatStorageFileSize(item.file.size)})
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  {item.status === 'uploading' && (
                    <>
                      <span className="font-mono font-bold text-[#0984E3]">{item.progress}%</span>
                      <button
                        type="button"
                        onClick={() => item.task?.cancel()}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  {(item.status === 'failed' || item.status === 'cancelled') && (
                    <>
                      <button
                        type="button"
                        onClick={() => startSingleUpload(item.file, item.localId, item.fileId)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingUploads((prev) => prev.filter((p) => p.localId !== item.localId))
                        }
                        className="p-1 rounded hover:bg-slate-100 text-slate-500 cursor-pointer"
                        title="Remove pending item"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {item.status === 'uploading' && (
                <div className="w-full h-1.5 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#0984E3] transition-all duration-150"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}

              {item.error && (
                <p className="text-[11px] font-semibold text-[#DC2626] flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.error}</span>
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Status Notice */}
      {notice && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-bold border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
              : 'bg-rose-50 border-rose-200 text-rose-700'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-0.5 rounded hover:bg-black/5 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Uploaded Files List / Gallery */}
      {files.length > 0 && (
        <div
          className={
            galleryMode
              ? 'grid grid-cols-2 sm:grid-cols-3 gap-3'
              : 'space-y-2'
          }
        >
          {files.map((file, idx) =>
            galleryMode ? (
              <div
                key={file.fileId}
                className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
              >
                <div
                  onClick={() => setPreviewFile(file)}
                  className="relative h-28 bg-slate-100 dark:bg-slate-800 flex items-center justify-center cursor-pointer group overflow-hidden"
                >
                  {renderFileIcon(file)}
                  {idx === 0 && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0984E3] text-white text-[9px] font-black uppercase flex items-center gap-0.5 shadow-xs">
                      <Star className="w-2.5 h-2.5 fill-current" /> Primary
                    </span>
                  )}
                  <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/30 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                    <span className="px-2 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-bold flex items-center gap-1">
                      <Eye className="w-3 h-3" /> Preview
                    </span>
                  </div>
                </div>
                <div className="p-2 space-y-1.5 text-[11px]">
                  <p className="font-bold text-[#1E272E] dark:text-white truncate">
                    {file.originalFileName}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {formatStorageFileSize(file.fileSize)}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-1 pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSetPrimary(idx)}
                          className="px-1.5 py-0.5 rounded bg-blue-50 text-[#0984E3] text-[10px] font-bold cursor-pointer"
                          title="Set as Primary Image"
                        >
                          Primary
                        </button>
                      )}
                      {idx > 0 && (
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, -1)}
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                          title="Move Left"
                        >
                          <ChevronLeft className="w-3 h-3" />
                        </button>
                      )}
                      {idx < files.length - 1 && (
                        <button
                          type="button"
                          onClick={() => handleMoveItem(idx, 1)}
                          className="p-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                          title="Move Right"
                        >
                          <ChevronRight className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setReplacingTarget(file);
                          replaceInputRef.current?.click();
                        }}
                        className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                        title="Replace Image"
                      >
                        <RefreshCw className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(file);
                          setDeleteReason('');
                          setDeleteError(null);
                        }}
                        className="p-1 rounded hover:bg-rose-50 text-[#DC2626] cursor-pointer"
                        title="Remove Image"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                key={file.fileId}
                className="p-2.5 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    onClick={() => setPreviewFile(file)}
                    className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 flex items-center justify-center overflow-hidden shrink-0 cursor-pointer"
                  >
                    {renderFileIcon(file)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-[#1E272E] dark:text-white truncate">
                      {file.originalFileName}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {formatStorageFileSize(file.fileSize)} •{' '}
                      {new Date(file.uploadedAt).toLocaleDateString('en-IN')}
                      {file.isImmutableAccountingRecord ? ' • Audit Protected' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewFile(file)}
                    className="p-1.5 rounded-lg hover:bg-blue-50 text-[#0984E3] cursor-pointer"
                    title="Preview File"
                  >
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      triggerAuthorizedFileDownload({
                        downloadUrl: file.downloadUrl,
                        storagePath: file.storagePath,
                        originalFileName: file.originalFileName,
                      })
                    }
                    className="p-1.5 rounded-lg hover:bg-emerald-50 text-[#16A34A] cursor-pointer"
                    title="Authorized Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReplacingTarget(file);
                      replaceInputRef.current?.click();
                    }}
                    className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                    title="Replace File"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteTarget(file);
                      setDeleteReason('');
                      setDeleteError(null);
                    }}
                    className="p-1.5 rounded-lg hover:bg-rose-50 text-[#DC2626] cursor-pointer"
                    title="Delete File"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* Common File Preview Modal */}
      <FilePreviewModal file={previewFile} onClose={() => setPreviewFile(null)} />

      {/* Confirmation Before Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[85] bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-700 shadow-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-start gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-[#DC2626] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </span>
              <div>
                <h4 className="text-sm font-extrabold text-[#1E272E] dark:text-white">
                  Confirm File Removal
                </h4>
                <p className="text-slate-500 mt-0.5">
                  Remove <strong>{deleteTarget.originalFileName}</strong>?
                </p>
              </div>
            </div>

            {deleteTarget.isImmutableAccountingRecord && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 p-2.5 rounded-xl">
                  This is an accounting/GST record attachment. Provide an audit reason before archiving/removing it.
                </p>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="Required audit reason (min 4 chars)..."
                  className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            )}

            {deleteError && (
              <p className="text-[#DC2626] font-bold">{deleteError}</p>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-slate-800">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E2E8F0] font-bold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  deleting ||
                  (Boolean(deleteTarget.isImmutableAccountingRecord) && deleteReason.trim().length < 4)
                }
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-extrabold disabled:opacity-50 cursor-pointer"
              >
                {deleting ? 'Removing...' : 'Confirm Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
