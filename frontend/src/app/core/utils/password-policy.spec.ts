import {
  isPasswordValid,
  passwordChecks,
  passwordPolicyViolation,
  passwordStrength,
} from './password-policy';

// ค่าทดสอบทั้งหมดเป็นรหัสตัวอย่าง ไม่ใช่รหัสผ่านจริงของใคร
// ข้อความที่คาดไว้ต้องตรงกับ backend PasswordPolicyTest ทุกตัวอักษร
describe('password policy (ต้องตรงกับ backend PasswordPolicy)', () => {
  it.each(['Abcd1234', 'Night_1234'])('accepts %s', (pw) => {
    expect(passwordPolicyViolation(pw)).toBeNull();
    expect(isPasswordValid(pw)).toBe(true);
  });

  it('accepts every special character', () => {
    expect(passwordPolicyViolation('Pass word!@#$%^&*()_+-=[]{}|;:\'",.<>/?`~\\1')).toBeNull();
    expect(passwordPolicyViolation('รหัสผ่านA1')).toBeNull();
  });

  it.each([
    ['abcdefgh', 'รหัสผ่านต้องมีตัวเลข (0-9) อย่างน้อย 1 ตัว'],
    ['12345678', 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษ (A-Z หรือ a-z) อย่างน้อย 1 ตัว'],
    ['Ab1', 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'],
    ['abc', 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร และต้องมีตัวเลข (0-9) อย่างน้อย 1 ตัว'],
  ])('rejects %s with the real reason', (pw, expected) => {
    expect(passwordPolicyViolation(pw)).toBe(expected);
    expect(isPasswordValid(pw)).toBe(false);
  });

  it('enforces the bcrypt maximum of 72 characters', () => {
    expect(passwordPolicyViolation('A1' + 'x'.repeat(70))).toBeNull();
    expect(passwordPolicyViolation('A1' + 'x'.repeat(71))).toBe('รหัสผ่านต้องยาวไม่เกิน 72 ตัวอักษร');
  });

  it('exposes each check separately for the checklist UI', () => {
    expect(passwordChecks('abcdefgh')).toEqual({
      minLength: true,
      maxLength: true,
      hasLetter: true,
      hasDigit: false,
    });
    expect(passwordChecks(undefined)).toEqual({
      minLength: false,
      maxLength: true,
      hasLetter: false,
      hasDigit: false,
    });
  });
});

describe('passwordStrength', () => {
  it('is empty when nothing is typed', () => {
    expect(passwordStrength('')).toEqual({ score: 0, label: '', level: 'weak' });
  });

  it.each(['abcdefgh', '12345678', 'Ab1'])(
    'never calls %s strong because the backend would reject it',
    (pw) => {
      const s = passwordStrength(pw);
      expect(s.level).toBe('weak');
      expect(s.label).toContain(passwordPolicyViolation(pw)!);
    },
  );

  it('rates a valid password with special characters as strong', () => {
    expect(passwordStrength('Night_1234').level).toBe('strong');
  });

  it('rates a valid but plain password as medium', () => {
    expect(passwordStrength('abcd1234').level).toBe('medium');
    expect(passwordStrength('Abcd1234').level).toBe('medium');
  });
});
