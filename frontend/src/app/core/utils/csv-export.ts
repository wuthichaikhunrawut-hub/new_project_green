/**
 * Escapes a single CSV cell value against both RFC 4180 quote breakout and
 * spreadsheet Formula Injection (=, +, -, @, tab, CR) (M-7).
 */
export function escapeCsvCell(value: unknown): string {
  let str = value == null ? '' : String(value);
  if (str.length > 0 && /^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCsvRow(cells: readonly unknown[]): string {
  return cells.map((cell) => escapeCsvCell(cell)).join(',');
}
