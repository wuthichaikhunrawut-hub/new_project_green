/** The single place that turns a stored certification level into a fixed key.
 *
 * The backend ApprovalEngine (CategoryScoring.resolveCertifiedLevel) stores certified_level as
 * "ระดับ ทอง (Gold)", "ระดับ เงิน (Silver)", "ระดับ ทองแดง (Bronze)" or "ไม่ผ่านการรับรอง".
 * Older data and organizations.current_green_status use GOLD/SILVER/BRONZE/NONE in either case.
 *
 * "ทองแดง" (bronze) contains "ทอง" (gold), so bronze MUST be checked before gold — checking
 * "ทอง" first shows every Bronze certificate as Gold. Pages must call this function instead of
 * matching the string themselves. */
export type CertLevelKey = 'GOLD' | 'SILVER' | 'BRONZE' | 'NONE';

/** Exact values the executive dashboard already accepted before this function existed. Matched
 * exactly (never by substring) because "ดี" is part of "ดีเยี่ยม" and "ดีมาก". */
const LEGACY_THAI_WORDS: Record<string, CertLevelKey> = {
  ดีเยี่ยม: 'GOLD',
  ดีมาก: 'SILVER',
  ดี: 'BRONZE',
};

export function certLevelKey(raw: string | null | undefined): CertLevelKey {
  const text = (raw ?? '').trim();
  if (!text) return 'NONE';
  const legacy = LEGACY_THAI_WORDS[text];
  if (legacy) return legacy;

  const upper = text.toUpperCase();
  if (upper.includes('ทองแดง') || upper.includes('BRONZE')) return 'BRONZE';
  if (upper.includes('ทอง') || upper.includes('GOLD')) return 'GOLD';
  if (upper.includes('เงิน') || upper.includes('SILVER')) return 'SILVER';
  return 'NONE';
}
