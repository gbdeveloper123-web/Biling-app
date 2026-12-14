import JSZip from 'jszip';

export interface FileToZip {
  filename: string;
  content: string | Blob | Uint8Array;
}

/**
 * Creates and triggers a download of a ZIP archive containing the provided files.
 * @param zipFileName The name of the zip file to save (e.g. 'Invoices_Export_2026.zip')
 * @param files Array of files to pack { filename, content }
 * @param onProgress Optional progress callback (0 - 100)
 */
export async function downloadFilesAsZip(
  zipFileName: string,
  files: FileToZip[],
  onProgress?: (percent: number) => void
): Promise<void> {
  if (!files || files.length === 0) {
    throw new Error('No files provided for ZIP generation.');
  }

  const zip = new JSZip();

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    zip.file(file.filename, file.content);
    if (onProgress) {
      onProgress(Math.round(((i + 1) / files.length) * 50)); // Packing phase: 0-50%
    }
  }

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      if (onProgress) {
        onProgress(50 + Math.round(metadata.percent / 2)); // Compression phase: 50-100%
      }
    }
  );

  // Trigger browser download
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = zipFileName.endsWith('.zip') ? zipFileName : `${zipFileName}.zip`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  // Release memory
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
