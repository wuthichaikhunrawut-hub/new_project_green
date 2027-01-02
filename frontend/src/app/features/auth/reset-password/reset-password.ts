import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';
import {
  PasswordChecks,
  passwordChecks,
  passwordPolicyViolation,
} from '../../../core/utils/password-policy';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, BrandLogoComponent],
  templateUrl: './reset-password.html',
  styleUrl: './reset-password.css',
})
export class ResetPasswordComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  token = '';
  newPassword = '';
  confirmPassword = '';
  showPassword = false;
  showConfirmPassword = false;
  isLoading = false;
  errorMessage = '';
  isSuccess = false;
  tokenInvalid = false;

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token') || '';
    if (!this.token) {
      this.tokenInvalid = true;
    }
  }

  get passwordsMatch(): boolean {
    return this.newPassword === this.confirmPassword && this.confirmPassword.length > 0;
  }

  get passwordChecks(): PasswordChecks {
    return passwordChecks(this.newPassword);
  }

  get passwordValid(): boolean {
    return passwordPolicyViolation(this.newPassword) === null;
  }

  onSubmit() {
    this.errorMessage = '';

    const passwordError = passwordPolicyViolation(this.newPassword);
    if (passwordError) {
      this.errorMessage = passwordError;
      return;
    }

    if (!this.passwordsMatch) {
      this.errorMessage = 'รหัสผ่านไม่ตรงกัน กรุณาตรวจสอบอีกครั้ง';
      return;
    }

    this.isLoading = true;
    this.authService
      .resetPassword(this.token, this.newPassword)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: () => {
        this.isLoading = false;
        this.isSuccess = true;
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.errorMessage = err.error?.message || 'เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง';
        this.cdr.markForCheck();
      },
    });
  }
}
