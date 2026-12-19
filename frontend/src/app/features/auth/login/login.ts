import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
export class LoginComponent {
  private authService = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  username = '';
  password = '';
  showPassword = false;
  errorMessage = '';
  isLoading = false;

  // Forgot Password Modal State
  showForgotModal = false;
  forgotEmail = '';
  forgotLoading = false;
  forgotSuccess = false;
  forgotError = '';

  forgotPassword() {
    this.showForgotModal = true;
    this.forgotEmail = this.username; // pre-fill from login form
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
    if (!this.forgotEmail.trim()) {
      this.forgotError = 'กรุณากรอกอีเมลของคุณ';
      return;
    }
    this.forgotLoading = true;
    this.forgotError = '';
    this.authService
      .forgotPassword(this.forgotEmail.trim())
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

  onLogin() {
    const email = this.username.trim();
    if (!email || !this.password) {
      this.errorMessage = 'กรุณากรอกชื่อผู้ใช้งานและรหัสผ่านให้ครบถ้วน';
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
              const role = response.user.role || '';

              // Normalize role check
              const roleUpper = role.toUpperCase().trim().split(' ').join('_');
              const isExecutive = roleUpper === 'EXECUTIVE';
              const isAdmin = roleUpper === 'SYSTEM_ADMIN';

              const isAssessor = roleUpper === 'ASSESSOR';

              if (isAssessor) {
                this.router.navigate(['/assessor/dashboard']);
              } else if (isExecutive) {
                this.router.navigate(['/executive/dashboard']);
              } else if (roleUpper === 'ORGANIZATION_ADMIN' || roleUpper === 'ORG_ADMIN') {
                this.router.navigate(['/dashboard']);
              } else if (isAdmin) {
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
            this.errorMessage = 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง';
          } else if (err.status === 403) {
            // บัญชีถูกระงับ (users.is_active = false) — แสดงข้อความจาก server ตรงๆ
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
