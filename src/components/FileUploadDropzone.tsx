import React, { useState, useRef } from 'react';
import {
  Upload,
  CheckCircle2,
  AlertCircle,
  Trash2,
  RefreshCw,
  Download,
  FileText,
  Eye,
  X,
  RotateCcw,
} from 'lucide-react';
import type { UploadTask } from 'firebase/storage';
import {
  StorageUploadCategory,
  formatStorageFileSize,
} from '../shared/storagePolicy';
import {
  uploadFileToFirebaseStorage,
  triggerAuthorizedFileDownload,
} from '../services/firebaseStorageService';
import { FilePreviewModal } from './FilePreviewModal';

export interface FileUploadDropzoneProps {
  label: string;
  helperText?: string;
  value?: string;
  onChange: (
    url: string,
    meta?: { fileName: string; fileSize: number; mimeType: string; fileId?: string; storagePath?: string }
  ) => void;
  onRemove?: () => void;
  category?: 'logo' | 'signature' | 'banner_desktop' | 'banner_mobile' | 'support_attachment' | 'general';
  businessId?: string;
  userId?: string;
  recordId?: string;
  maxSizeMB?: number;
  maxSizeMb?: number;
  allowPdf?: boolean;
  aspectRatioHint?: string;
  previewHeightClass?: string;
  allowSaveDownload?: boolean;
  compact?: boolean;
}

function mapLegacyCategory(
  category: FileUploadDropzoneProps['category']
): StorageUploadCategory {
  switch (category) {
    case 'logo':
      return 'company_logo';
    case 'signature':
      return 'company_signature';
    case 'support_attachment':
      return 'support_attachment';
    case 'banner_desktop':
    case 'banner_mobile':
      return 'platform_announcement';
    default:
      return 'company_document';
  }
}

export const FileUploadDropzone: React.FC<FileUploadDropzoneProps> = ({
  label,
  helperText = 'Supports JPG, JPEG, PNG, WEBP',
  value,
  onChange,
  onRemove,
  category = 'general',
  businessId = 'biz_01',
  userId = 'usr_01',
  recordId,
  maxSizeMB,
  maxSizeMb,
  allowPdf = false,
  aspectRatioHint,
  previewHeightClass = 'h-28',
  allowSaveDownload = false,
  compact = false,
}) => {
  const resolvedMaxSizeMB = maxSizeMB ?? maxSizeMb ?? (allowPdf ? 20 : 5);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeTaskRef = useRef<UploadTask | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [lastFailedFile, setLastFailedFile] = useState<{ file: File; fileId: string } | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const [fileMeta, setFileMeta] = useState<{
    name: string;
    sizeBytes: number;
    mimeType: string;
    storagePath?: string;
    verified?: boolean;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const processSelectedFile = async (file?: File | null, retryFileId?: string) => {
    if (!file) return;
    setStatusMessage(null);
    setLastFailedFile(null);

    const maxBytes = resolvedMaxSizeMB * 1024 * 1024;
    if (file.size > maxBytes) {
      setStatusMessage({
        type: 'error',
        text: `File "${file.name}" (${formatStorageFileSize(file.size)}) exceeds the ${resolvedMaxSizeMB} MB limit.`,
      });
      return;
    }

    const storageCategory = mapLegacyCategory(category);
    const stableFileId = retryFileId || `file_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    setUploading(true);
    setProgress(5);

    const result = await uploadFileToFirebaseStorage({
      file,
      category: storageCategory,
      companyId: businessId,
      userId,
      uploadedBy: userId,
      recordId,
      existingFileId: stableFileId,
      onTaskCreated: (task) => {
        activeTaskRef.current = task;
      },
      onProgress: (pct) => setProgress(pct),
    });

    activeTaskRef.current = null;
    setUploading(false);

    if (result.success && result.metadata) {
      setProgress(100);
      setFileMeta({
        name: result.metadata.originalFileName,
        sizeBytes: result.metadata.fileSize,
        mimeType: result.metadata.contentType,
        storagePath: result.metadata.storagePath,
        verified: true,
      });
      onChange(result.metadata.downloadUrl || '', {
        fileName: result.metadata.originalFileName,
        fileSize: result.metadata.fileSize,
        mimeType: result.metadata.contentType,
        fileId: result.metadata.fileId,
        storagePath: result.metadata.storagePath,
      });
      setStatusMessage({
        type: 'success',
        text: `Uploaded & verified: ${result.metadata.originalFileName} (${formatStorageFileSize(
          result.metadata.fileSize
        )})`,
      });
    } else {
      setProgress(0);
      setLastFailedFile({ file, fileId: stableFileId });
      setStatusMessage({
        type: 'error',
        text: result.error || 'Upload failed during validation.',
      });
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      processSelectedFile(droppedFile);
    }
  };

  const handleClearConfirmed = () => {
    setConfirmRemove(false);
    setFileMeta(null);
    setStatusMessage(null);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = '';
    if (onRemove) {
      onRemove();
    } else {
      onChange('');
    }
  };

  const handleSaveFileToDisk = async () => {
    if (!value) return;
    await triggerAuthorizedFileDownload({
      downloadUrl: value,
      storagePath: fileMeta?.storagePath,
      originalFileName: fileMeta?.name || `VYAPARRISE_${category}_${Date.now()}.png`,
    });
  };

  const isPdfAsset =
    fileMeta?.mimeType === 'application/pdf' ||
    Boolean(value?.startsWith('data:application/pdf')) ||
    Boolean(fileMeta?.name.toLowerCase().endsWith('.pdf'));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-black text-slate-800 dark:text-slate-200 tracking-tight">
          {label}
        </label>
        {aspectRatioHint && (
          <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-md">
            {aspectRatioHint}
          </span>
        )}
      </div>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed transition-all ${
          isDragging
            ? 'border-[#0984E3] bg-[#0984E3]/5 scale-[1.005]'
            : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0984E3]/60'
        } ${compact ? 'p-3' : 'p-4'}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={
            allowPdf
              ? 'image/png,image/jpeg,image/jpg,image/webp,application/pdf'
              : 'image/png,image/jpeg,image/jpg,image/webp'
          }
          onChange={(e) => processSelectedFile(e.target.files?.[0])}
          className="hidden"
        />

        {value ? (
          <div className="flex flex-col sm:flex-row items-center gap-3.5">
            <div
              onClick={() => setShowPreview(true)}
              className={`relative w-full sm:w-44 ${previewHeightClass} rounded-xl overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 cursor-pointer group`}
              title="Click to Preview"
            >
              {isPdfAsset ? (
                <div className="flex flex-col items-center gap-1 text-[#DC2626]">
                  <FileText className="w-8 h-8" />
                  <span className="text-[10px] font-bold">PDF Document</span>
                </div>
              ) : (
                <img
                  src={value}
                  alt={label}
                  className="max-h-full max-w-full object-contain"
                />
              )}
              <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition flex items-center justify-center opacity-0 group-hover:opacity-100">
                <span className="px-2.5 py-1 rounded-lg bg-white text-slate-900 text-[10px] font-bold flex items-center gap-1">
                  <Eye className="w-3 h-3" /> Preview
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0 w-full space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#0984E3] shrink-0" />
                    <span className="truncate">{fileMeta?.name || 'Uploaded Verified Asset'}</span>
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {fileMeta
                      ? `${formatStorageFileSize(fileMeta.sizeBytes)} • ${
                          fileMeta.mimeType.split('/')[1]?.toUpperCase() || 'FILE'
                        }`
                      : `Ready • Max ${resolvedMaxSizeMB} MB`}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-black border border-emerald-200 dark:border-emerald-800 shrink-0">
                  <CheckCircle2 className="w-3 h-3" /> Verified
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-800 dark:text-white text-[11px] font-bold transition cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Preview</span>
                </button>

                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Replace File</span>
                </button>

                {allowSaveDownload && (
                  <button
                    type="button"
                    onClick={handleSaveFileToDisk}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs transition cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download</span>
                  </button>
                )}

                {!confirmRemove ? (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 text-rose-600 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-bold transition cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Remove</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleClearConfirmed}
                      className="px-2.5 py-1.5 rounded-xl bg-[#DC2626] text-white text-[11px] font-bold cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmRemove(false)}
                      className="px-2 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-[11px] font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div
            onClick={() => inputRef.current?.click()}
            className="flex flex-col items-center justify-center text-center py-3 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-2xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center mb-2">
              <Upload className="w-5 h-5" />
            </div>
            <p className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
              Drag &amp; Drop file here, or{' '}
              <span className="text-[#0984E3] underline">Choose File</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              {helperText} • Max {resolvedMaxSizeMB} MB
            </p>
          </div>
        )}

        {uploading && (
          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-[#0984E3]">
              <span>Uploading &amp; verifying signature...</span>
              <div className="flex items-center gap-2">
                <span>{progress}%</span>
                {activeTaskRef.current && (
                  <button
                    type="button"
                    onClick={() => activeTaskRef.current?.cancel()}
                    className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 cursor-pointer"
                  >
                    <X className="w-3 h-3" /> Cancel
                  </button>
                )}
              </div>
            </div>
            <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#0984E3] to-[#00CEC9] transition-all duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {statusMessage && (
        <div
          className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl text-[11px] font-bold ${
            statusMessage.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
          }`}
        >
          <div className="flex items-center gap-1.5 min-w-0">
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{statusMessage.text}</span>
          </div>
          {lastFailedFile && (
            <button
              type="button"
              onClick={() => processSelectedFile(lastFailedFile.file, lastFailedFile.fileId)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#0984E3] text-white text-[10px] font-bold shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> Retry
            </button>
          )}
        </div>
      )}

      {showPreview && value && (
        <FilePreviewModal
          file={{
            originalFileName: fileMeta?.name || `${label}.${isPdfAsset ? 'pdf' : 'png'}`,
            contentType: fileMeta?.mimeType || (isPdfAsset ? 'application/pdf' : 'image/png'),
            fileSize: fileMeta?.sizeBytes,
            downloadUrl: value,
            storagePath: fileMeta?.storagePath,
          }}
          onClose={() => setShowPreview(false)}
        />
      )}
    </div>
  );
};
