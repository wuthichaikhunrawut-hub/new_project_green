import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, AuthResponse } from '../../../core/services/auth.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';

@Component({
  selector: 'app-register',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, RouterLink, BrandLogoComponent],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class RegisterComponent {
  private toast = inject(ToastService);

  private router = inject(Router);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  // ข้อมูลสำหรับ Table organizations
  orgData = {
    name: '',
    tax_id: '',
    industry_type: '',
    number_of_employees: 0,
    total_floor_area: 0,
    working_hours_per_year: 0,
    base_year: new Date().getFullYear(),
    target_reduction_percent: 0,
    current_green_status: 'none',
  };

  // ข้อมูลสำหรับ Table users
  userData = {
    firstName: '',
    lastName: '',
    phone: '',
    email: '',
    password: '',
    confirmPassword: '',
  };

  showPassword = false;
  showConfirmPassword = false;
  acceptTerms: boolean = false;
  currentStep = 1;
  isLoading = false;

  nextStep() {
    if (this.currentStep < 2) {
      this.currentStep++;
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
    }
  }

  onRegister() {
    if (!this.acceptTerms) {
      this.toast.error('กรุณายอมรับข้อตกลงและนโยบายความเป็นส่วนตัวก่อนลงทะเบียน');
      return;
    }

    if ((this.userData.password || '').length < 6) {
      this.toast.error('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }

    if (this.userData.password !== this.userData.confirmPassword) {
      this.toast.error('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน');
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();

    const payload = {
      orgData: {
        ...this.orgData,
        name: this.orgData.name.trim(),
        tax_id: this.orgData.tax_id.trim(),
      },
      userData: {
        firstName: this.userData.firstName.trim(),
        lastName: this.userData.lastName.trim(),
        phone: this.userData.phone.trim(),
        email: this.userData.email.trim(),
        password: this.userData.password,
      },
    };

    this.authService
      .register(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (res: AuthResponse) => {
        this.isLoading = false;
        this.toast.success('ลงทะเบียนสำเร็จ! เข้าสู่ระบบอัตโนมัติ');
        this.router.navigate(['/dashboard']);
        this.cdr.markForCheck();
      },
      error: (err: any) => {
        this.isLoading = false;
        this.toast.error(err.error?.message || 'เกิดข้อผิดพลาดในการลงทะเบียน');
        this.cdr.markForCheck();
      },
    });
  }
}
