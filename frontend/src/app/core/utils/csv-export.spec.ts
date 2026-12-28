import { describe, expect, it } from 'vitest';
import { buildCsvRow, escapeCsvCell } from './csv-export';

describe('csv-export security helper (M-7)', () => {
  it('prefixes formula-trigger characters with a single quote', () => {
    expect(escapeCsvCell('=CMD|\' /C calc\'!A0')).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(escapeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(escapeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(escapeCsvCell('@SUM(1+1)')).toBe(`"'@SUM(1+1)"`);
    expect(escapeCsvCell('\t=1+1')).toBe(`"'\t=1+1"`);
    expect(escapeCsvCell('\r=1+1')).toBe(`"'\r=1+1"`);
  });

  it('doubles embedded double quotes and wraps in quotes', () => {
    expect(escapeCsvCell('Org "Green" Co.')).toBe('"Org ""Green"" Co."');
    expect(escapeCsvCell(null)).toBe('""');
    expect(escapeCsvCell(undefined)).toBe('""');
    expect(escapeCsvCell(42)).toBe('"42"');
  });

  it('builds a full escaped CSV row', () => {
    expect(buildCsvRow(['Safe', '=HYPERLINK("http://evil")', 'A,"B"'])).toBe(
      `"Safe","'=HYPERLINK(""http://evil"")","A,""B"""`,
    );
  });
});
