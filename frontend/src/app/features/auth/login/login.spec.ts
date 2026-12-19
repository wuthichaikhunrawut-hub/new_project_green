import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { throwError } from 'rxjs';

import { LoginComponent } from './login';
import { AuthService } from '../../../core/services/auth.service';

describe('LoginComponent error messages', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  const authService = { login: vi.fn() };

  beforeEach(async () => {
    authService.login.mockReset();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), { provide: AuthService, useValue: authService }],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    component.username = 'someone@example.test';
    component.password = 'whatever1';
  });

  it('shows the server message when the account is disabled (403)', () => {
    const serverMessage = 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ';
    authService.login.mockReturnValue(
      throwError(() => ({ status: 403, error: { statusCode: 403, message: serverMessage } })),
    );

    component.onLogin();

    expect(component.errorMessage).toBe(serverMessage);
    expect(component.isLoading).toBe(false);
  });

  it('falls back to a fixed disabled-account message when 403 has no body', () => {
    authService.login.mockReturnValue(throwError(() => ({ status: 403 })));

    component.onLogin();

    expect(component.errorMessage).toBe('บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ');
  });

  it('keeps the generic wrong-credentials message for 401', () => {
    authService.login.mockReturnValue(throwError(() => ({ status: 401, error: { message: 'x' } })));

    component.onLogin();

    expect(component.errorMessage).toBe('ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง');
  });
});
