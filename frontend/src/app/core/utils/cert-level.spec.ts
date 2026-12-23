import { certLevelKey } from './cert-level';

describe('certLevelKey', () => {
  it.each([
    // Exactly what the backend ApprovalEngine stores (CategoryScoring.resolveCertifiedLevel)
    ['ระดับ ทอง (Gold)', 'GOLD'],
    ['ระดับ เงิน (Silver)', 'SILVER'],
    ['ระดับ ทองแดง (Bronze)', 'BRONZE'],
    ['ไม่ผ่านการรับรอง', 'NONE'],
    // Older stored forms and organizations.current_green_status
    ['GOLD', 'GOLD'],
    ['SILVER', 'SILVER'],
    ['BRONZE', 'BRONZE'],
    ['NONE', 'NONE'],
    ['gold', 'GOLD'],
    ['silver', 'SILVER'],
    ['bronze', 'BRONZE'],
    ['none', 'NONE'],
    // Forms the old dashboard comment mentioned
    ['🥇 ทอง (Gold)', 'GOLD'],
    ['🥈 เงิน (Silver)', 'SILVER'],
    ['🥉 ทองแดง (Bronze)', 'BRONZE'],
    ['ระดับทองแดง', 'BRONZE'],
    ['ทองแดง', 'BRONZE'],
    ['  ระดับ ทองแดง (Bronze)  ', 'BRONZE'],
    // Exact words the executive dashboard accepted before
    ['ดีเยี่ยม', 'GOLD'],
    ['ดีมาก', 'SILVER'],
    ['ดี', 'BRONZE'],
  ] as const)('"%s" → %s', (raw, expected) => {
    expect(certLevelKey(raw)).toBe(expected);
  });

  it.each([null, undefined, '', '   ', 'PENDING', 'PLATINUM'])('%j → NONE', (raw) => {
    expect(certLevelKey(raw)).toBe('NONE');
  });

  it('never reads Bronze as Gold, whichever word comes first', () => {
    expect(certLevelKey('ทองแดง')).not.toBe('GOLD');
    expect(certLevelKey('Bronze ทองแดง')).toBe('BRONZE');
  });
});
