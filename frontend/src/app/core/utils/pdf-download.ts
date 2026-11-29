/** Opens a PDF blob (fetched from one of the /reports/* endpoints) in a new tab so the user can
 * view/save/print it via the browser's own PDF viewer. Shared by every screen that replaced a
 * window.print() / CSV-only export with a server-rendered PDF. */
export function openPdfBlob(blob: Blob): void {
  const url = URL.createObjectURL(blob);
  window.open(url, '_blank');
  // Give the new tab time to actually load the blob URL before revoking it.
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
