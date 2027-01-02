/**
 * กฎรหัสผ่านกลางของ frontend — ต้องตรงกับ backend
 * (greensync-backend-quarkus: th.ac.rmutt.greensync.constants.PasswordPolicy) ทั้งกฎและข้อความ
 *
 * - ยาว 8–72 ตัวอักษร (72 คือเพดานของ bcrypt)
 * - มีตัวอักษรภาษาอังกฤษ (A-Z หรือ a-z) อย่างน้อย 1 ตัว
 * - มีตัวเลข (0-9) อย่างน้อย 1 ตัว
 * - อักขระพิเศษใช้ได้ทั้งหมด
 *
 * ใช้เฉพาะตอนตั้งรหัสผ่านใหม่ ไม่ใช้ตอน login (ผู้ใช้เดิมยังเข้าสู่ระบบด้วยรหัสเดิมได้)
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 72;

export interface PasswordChecks {
  minLength: boolean;
  maxLength: boolean;
  hasLetter: boolean;
  hasDigit: boolean;
}

export type PasswordStrengthLevel = 'weak' | 'medium' | 'strong';

export interface PasswordStrength {
  score: number;
  label: string;
  level: PasswordStrengthLevel;
}

export function passwordChecks(password: string | null | undefined): PasswordChecks {
  const pw = password ?? '';
  return {
    minLength: pw.length >= PASSWORD_MIN_LENGTH,
    maxLength: pw.length <= PASSWORD_MAX_LENGTH,
    hasLetter: /[A-Za-z]/.test(pw),
    hasDigit: /[0-9]/.test(pw),
  };
}

/** คืน null ถ้าผ่าน มิฉะนั้นคืนข้อความที่ระบุทุกข้อที่ยังไม่ผ่าน (ข้อความเดียวกับ backend) */
export function passwordPolicyViolation(password: string | null | undefined): string | null {
  const checks = passwordChecks(password);
  const problems: string[] = [];
  if (!checks.minLength) problems.push(`ต้องยาวอย่างน้อย ${PASSWORD_MIN_LENGTH} ตัวอักษร`);
  if (!checks.maxLength) problems.push(`ต้องยาวไม่เกิน ${PASSWORD_MAX_LENGTH} ตัวอักษร`);
  if (!checks.hasLetter) problems.push('ต้องมีตัวอักษรภาษาอังกฤษ (A-Z หรือ a-z) อย่างน้อย 1 ตัว');
  if (!checks.hasDigit) problems.push('ต้องมีตัวเลข (0-9) อย่างน้อย 1 ตัว');
  return problems.length ? `รหัสผ่าน${problems.join(' และ')}` : null;
}

export function isPasswordValid(password: string | null | undefined): boolean {
  return passwordPolicyViolation(password) === null;
}

/**
 * ตัววัดความแข็งแรง: รหัสที่ยังไม่ผ่านกฎจะเป็น "weak" เสมอ พร้อมบอกว่าขาดอะไร
 * (เดิมวัดแยกจากกฎ จึงเคยบอกว่า "แข็งแกร่ง" ทั้งที่ backend ปฏิเสธ)
 */
export function passwordStrength(password: string | null | undefined): PasswordStrength {
  const pw = password ?? '';
  if (!pw) return { score: 0, label: '', level: 'weak' };

  const violation = passwordPolicyViolation(pw);
  if (violation) return { score: 25, label: `ยังใช้ไม่ได้ — ${violation}`, level: 'weak' };

  let bonus = 0;
  if (pw.length >= 12) bonus++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) bonus++;
  if (/[^A-Za-z0-9]/.test(pw)) bonus++;

  if (bonus >= 2) return { score: 100, label: 'แข็งแกร่ง — ปลอดภัยระดับองค์กร', level: 'strong' };
  return {
    score: 65,
    label: 'ผ่านเกณฑ์ — เพิ่มความยาว ตัวพิมพ์ใหญ่/เล็ก หรืออักขระพิเศษเพื่อให้ปลอดภัยยิ่งขึ้น',
    level: 'medium',
  };
}
