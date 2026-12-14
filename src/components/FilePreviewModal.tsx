import React, { useState, useEffect } from 'react';
import {
  X,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  File as FileIcon,
  RotateCw,
  AlertTriangle,
} from 'lucide-react';
import { formatStorageFileSize } from '../shared/storagePolicy';
import { triggerAuthorizedFileDownload } from '../services/firebaseStorageService';

export interface PreviewableFile {
  originalFileName: string;
  contentType: string;
  fileSize?: number;
  uploadedAt?: string;
  downloadUrl?: string;
  storagePath?: string;
  category?: string;
}

interface FilePreviewModalProps {
  file: PreviewableFile | null;
  onClose: () => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({ file, onClose }) => {
  const [zoom, setZoom] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [fitToScreen, setFitToScreen] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [csvPreviewRows, setCsvPreviewRows] = useState<string[][] | null>(null);

  useEffect(() => {
    setZoom(100);
    setRotation(0);
    setFitToScreen(true);
    setImageError(false);
    setCsvPreviewRows(null);

    if (!file) return;

    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);

    // Lightweight inline preview for CSV data URLs
    const lowerName = file.originalFileName.toLowerCase();
    if (
      (lowerName.endsWith('.csv') || file.contentType.includes('csv')) &&
      file.downloadUrl?.startsWith('data:')
    ) {
      try {
        const base64 = file.downloadUrl.split(',')[1];
        if (base64) {
          const text = atob(base64);
          const lines = text
            .split(/\r?\n/)
            .filter((l) => l.trim().length > 0)
            .slice(0, 15)
            .map((line) => line.split(',').slice(0, 10));
          if (lines.length > 0) setCsvPreviewRows(lines);
        }
      } catch {
        setCsvPreviewRows(null);
      }
    }

    return () => window.removeEventListener('keydown', handleEsc);
  }, [file, onClose]);

  if (!file) return null;

  const lowerName = file.originalFileName.toLowerCase();
  const mime = (file.contentType || '').toLowerCase();
  const isImage =
    mime.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(lowerName);
  const isPdf = mime === 'application/pdf' || lowerName.endsWith('.pdf');
  const isSpreadsheet =
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv') ||
    /\.(xlsx|xls|csv)$/i.test(lowerName);

  const handleDownload = async () => {
    try {
      await triggerAuthorizedFileDownload({
        downloadUrl: file.downloadUrl,
        storagePath: file.storagePath,
        originalFileName: file.originalFileName,
      });
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${file.originalFileName}`}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-[#182026] rounded-2xl border border-[#E2E8F0] dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header Toolbar */}
        <div className="px-4 py-3 border-b border-[#E2E8F0] dark:border-slate-700 flex flex-wrap items-center justify-between gap-3 bg-[#F5F6FA] dark:bg-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#0984E3]/10 text-[#0984E3] flex items-center justify-center shrink-0">
              {isImage ? (
                <ImageIcon className="w-4 h-4" />
              ) : isPdf ? (
                <FileText className="w-4 h-4" />
              ) : isSpreadsheet ? (
                <FileSpreadsheet className="w-4 h-4" />
              ) : (
                <FileIcon className="w-4 h-4" />
              )}
            </span>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold text-[#1E272E] dark:text-white truncate max-w-[260px] sm:max-w-md">
                {file.originalFileName}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {file.contentType || 'Document'}
                {file.fileSize ? ` • ${formatStorageFileSize(file.fileSize)}` : ''}
                {file.uploadedAt
                  ? ` • Uploaded ${new Date(file.uploadedAt).toLocaleDateString('en-IN')}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(isImage || isPdf) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(false);
                    setZoom((z) => Math.max(50, z - 25));
                  }}
                  className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="px-2 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 min-w-[48px] text-center">
                  {zoom}%
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(false);
                    setZoom((z) => Math.min(250, z + 25));
                  }}
                  className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  title="Zoom In"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </>
            )}

            {isImage && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setFitToScreen(true);
                    setZoom(100);
                    setRotation(0);
                  }}
                  className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  title="Fit to Screen"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                  title="Rotate 90°"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-[#E2E8F0] dark:border-slate-700 text-slate-600 hover:text-slate-900 cursor-pointer"
              aria-label="Close preview"
              title="Close (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preview Stage */}
        <div className="flex-1 overflow-auto bg-slate-100/80 dark:bg-slate-950 p-4 flex items-center justify-center min-h-[360px]">
          {isImage && file.downloadUrl && !imageError ? (
            <div className="overflow-auto max-w-full max-h-[72vh] flex items-center justify-center">
              <img
                src={file.downloadUrl}
                alt={file.originalFileName}
                onError={() => setImageError(true)}
                className={`rounded-xl shadow-md transition-transform duration-150 ${
                  fitToScreen ? 'max-h-[70vh] max-w-full object-contain' : 'object-contain'
                }`}
                style={{
                  transform: `scale(${zoom / 100}) rotate(${rotation}deg)`,
                  transformOrigin: 'center center',
                }}
              />
            </div>
          ) : isPdf && file.downloadUrl ? (
            <div className="w-full h-[72vh] rounded-xl overflow-hidden border border-[#E2E8F0] dark:border-slate-800 bg-white">
              <iframe
                src={file.downloadUrl}
                title={file.originalFileName}
                className="w-full h-full border-0"
                style={{
                  transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
                  transformOrigin: 'top left',
                }}
              />
            </div>
          ) : isSpreadsheet ? (
            <div className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-6 space-y-4">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                  <FileSpreadsheet className="w-6 h-6" />
                </span>
                <div>
                  <h4 className="text-sm font-extrabold text-[#1E272E] dark:text-white">
                    {file.originalFileName}
                  </h4>
                  <p className="text-xs text-slate-500">
                    Spreadsheet Document • {file.fileSize ? formatStorageFileSize(file.fileSize) : 'Verified File'}
                  </p>
                </div>
              </div>

              {csvPreviewRows ? (
                <div className="overflow-x-auto border border-[#E2E8F0] dark:border-slate-700 rounded-xl">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <tbody>
                      {csvPreviewRows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className={
                            rIdx === 0
                              ? 'bg-[#F5F6FA] dark:bg-slate-800 font-bold text-[#1E272E] dark:text-white'
                              : 'border-t border-slate-100 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                          }
                        >
                          {row.map((cell, cIdx) => (
                            <td key={cIdx} className="px-2.5 py-1.5 whitespace-nowrap">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Excel workbooks (.xlsx / .xls) are stored intact without modification. Click{' '}
                  <strong>Download</strong> above to open in Excel or LibreOffice.
                </p>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-[#E2E8F0] dark:border-slate-800 p-8 text-center max-w-md space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center">
                {imageError ? <AlertTriangle className="w-7 h-7" /> : <FileIcon className="w-7 h-7" />}
              </div>
              <h4 className="text-sm font-extrabold text-[#1E272E] dark:text-white">
                {imageError ? 'Preview Unavailable in Browser' : 'Direct Preview Not Supported'}
              </h4>
              <p className="text-xs text-slate-500">
                {file.originalFileName} ({file.contentType || 'file'}) can be downloaded securely using your authorized session.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0984E3] hover:bg-[#0770C2] text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download File</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
