import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, AuthResponse } from '../../../core/services/auth.service';
import { timeout } from 'rxjs/operators';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';

@Component({
  selector: 'app-login',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, BrandLogoComponent],
  templateUrl: './login.html',
  styleUrl: './login.css',
})
export class LoginComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  private readonly REMEMBER_EMAIL_KEY = 'greensync_remembered_email';

  username = '';
  password = '';
  rememberEmail = false;
  showPassword = false;
  errorMessage = '';
  isLoading = false;

  // Forgot Password Modal State
  showForgotModal = false;
  forgotEmail = '';
  forgotLoading = false;
  forgotSuccess = false;
  forgotError = '';

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const savedEmail = localStorage.getItem(this.REMEMBER_EMAIL_KEY);
      if (savedEmail) {
        this.username = savedEmail;
        this.rememberEmail = true;
        this.cdr.markForCheck();
      }
    } catch {
      // Ignore storage access errors
    }
  }

  @HostListener('document:keydown.escape')
  onEscapeKey() {
    if (this.showForgotModal) {
      this.closeForgotModal();
    }
  }

  clearError() {
    if (this.errorMessage) {
      this.errorMessage = '';
    }
  }

  onShowcasePointerMove(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-x', `${(x * 12).toFixed(1)}px`);
    el.style.setProperty('--tilt-y', `${(y * 10).toFixed(1)}px`);
  }

  onShowcasePointerLeave(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    el.style.setProperty('--tilt-x', '0px');
    el.style.setProperty('--tilt-y', '0px');
  }

  forgotPassword() {
    this.showForgotModal = true;
    this.forgotEmail = this.username.trim();
    this.forgotSuccess = false;
    this.forgotError = '';
  }

  closeForgotModal() {
    this.showForgotModal = false;
    this.forgotEmail = '';
    this.forgotError = '';
    this.forgotSuccess = false;
    this.forgotLoading = false;
  }

  submitForgotPassword() {
    const email = this.forgotEmail.trim();
    if (!email) {
      this.forgotError = 'กรุณากรอกอีเมลของคุณ';
      return;
    }
    this.forgotLoading = true;
    this.forgotError = '';
    this.authService
      .forgotPassword(email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.forgotLoading = false;
          this.forgotSuccess = true;
          this.cdr.markForCheck();
        },
        error: (err: any) => {
          this.forgotLoading = false;
          this.forgotError = err.error?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
          this.cdr.markForCheck();
        },
      });
  }

  private persistRememberedEmail(email: string) {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      if (this.rememberEmail) {
        localStorage.setItem(this.REMEMBER_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(this.REMEMBER_EMAIL_KEY);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  onLogin() {
    const email = this.username.trim();
    if (!email || !this.password) {
      this.errorMessage = 'กรุณากรอกอีเมลและรหัสผ่านให้ครบถ้วน';
      this.cdr.markForCheck();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.cdr.markForCheck();

    const credentials = {
      email,
      password: this.password,
    };

    this.authService
      .login(credentials)
      .pipe(timeout(15000), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response: AuthResponse) => {
          this.isLoading = false;
          this.cdr.markForCheck();
          try {
            if (response && response.access_token) {
              this.persistRememberedEmail(email);
              const role = response.user.role || '';
              const roleUpper = role.toUpperCase().trim().split(' ').join('_');

              if (roleUpper === 'ASSESSOR') {
                this.router.navigate(['/assessor/dashboard']);
              } else if (roleUpper === 'EXECUTIVE') {
                this.router.navigate(['/executive/dashboard']);
              } else if (roleUpper === 'ORGANIZATION_ADMIN' || roleUpper === 'ORG_ADMIN') {
                this.router.navigate(['/dashboard']);
              } else if (roleUpper === 'SYSTEM_ADMIN') {
                this.router.navigate(['/admin/dashboard']);
              } else {
                this.router.navigate(['/dashboard']);
              }
            } else {
              this.errorMessage = 'การตอบรับจากเซิร์ฟเวอร์ไม่สมบูรณ์';
              this.cdr.markForCheck();
            }
          } catch (e) {
            console.error('Login processing error:', e);
            this.errorMessage = 'เกิดข้อผิดพลาดในการประมวลผลข้อมูล';
            this.cdr.markForCheck();
          }
        },
        error: (err: any) => {
          this.isLoading = false;
          console.error('Login error:', err);
          if (err.name === 'TimeoutError') {
            this.errorMessage = 'เซิร์ฟเวอร์ตอบสนองช้าเกินไป กรุณาลองใหม่อีกครั้ง';
          } else if (err.status === 401) {
            this.errorMessage = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
          } else if (err.status === 403) {
            this.errorMessage = err.error?.message || 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อผู้ดูแลระบบ';
          } else if (err.status === 0) {
            this.errorMessage = 'ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาตรวจสอบการเชื่อมต่อ';
          } else {
            this.errorMessage = 'เกิดข้อผิดพลาดทางเทคนิค กรุณาลองใหม่ภายหลัง';
          }
          this.cdr.markForCheck();
        },
      });
  }
}
