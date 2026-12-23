/** Opens a PDF blob (fetched from one of the /reports/* endpoints) in a new tab so the user can
 * view/save/print it via the browser's own PDF viewer. Shared by every screen that replaced a
 * window.print() / CSV-only export with a server-rendered PDF. */
export function openPdfBlob(blob: Blob): void {
  if (typeof window === 'undefined') return;
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  // Give the new tab time to actually load the blob URL before revoking it.
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Saves a non-PDF blob (e.g. an .xlsx export) to the user's downloads — browsers can't render
 * these inline the way they can a PDF, so this triggers a real file download instead. */
export function downloadBlob(blob: Blob, filename: string): void {
  if (typeof document === 'undefined') return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
