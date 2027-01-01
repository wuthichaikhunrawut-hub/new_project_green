import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { ResetPasswordComponent } from './reset-password';
import { AuthService } from '../../../core/services/auth.service';

// ค่าทดสอบเป็นรหัสตัวอย่าง ไม่ใช่รหัสผ่านจริง
describe('ResetPasswordComponent password policy', () => {
  let component: ResetPasswordComponent;
  let fixture: ComponentFixture<ResetPasswordComponent>;
  const authService = { resetPassword: vi.fn() };

  beforeEach(async () => {
    authService.resetPassword.mockReset();
    authService.resetPassword.mockReturnValue(of({ message: 'ok' }));
    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { queryParamMap: convertToParamMap({ token: 'token-for-test' }) } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;
    component.ngOnInit();
  });

  it.each(['Abcd1234', 'Night_1234'])('submits %s to the backend', (pw) => {
    component.newPassword = pw;
    component.confirmPassword = pw;

    component.onSubmit();

    expect(component.errorMessage).toBe('');
    expect(authService.resetPassword).toHaveBeenCalledWith('token-for-test', pw);
  });

  it.each([
    ['abcdefgh', 'รหัสผ่านต้องมีตัวเลข (0-9) อย่างน้อย 1 ตัว'],
    ['12345678', 'รหัสผ่านต้องมีตัวอักษรภาษาอังกฤษ (A-Z หรือ a-z) อย่างน้อย 1 ตัว'],
    ['Ab1', 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร'],
  ])('blocks %s with the real reason and never calls the backend', (pw, expected) => {
    component.newPassword = pw;
    component.confirmPassword = pw;

    component.onSubmit();

    expect(component.errorMessage).toBe(expected);
    expect(component.passwordValid).toBe(false);
    expect(authService.resetPassword).not.toHaveBeenCalled();
  });
});
