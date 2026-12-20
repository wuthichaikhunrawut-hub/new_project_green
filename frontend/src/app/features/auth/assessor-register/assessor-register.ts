import { Component, inject, ChangeDetectorRef } from '@angular/core';

import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UploadService } from '../../../core/services/upload.service';
import { AssessorService } from '../../../core/services/assessor.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';

@Component({
  selector: 'app-assessor-register',
  standalone: true,
  imports: [FormsModule, RouterModule, BrandLogoComponent],
  templateUrl: './assessor-register.html',
  styleUrls: ['./assessor-register.css'],
})
export class AssessorRegisterComponent {
  private authService = inject(AuthService);
  private uploadService = inject(UploadService);
  private assessorService = inject(AssessorService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  step = 1;
  isLoading = false;
  isUploading = false;
  errorMessage = '';
  successMessage = '';
  showPassword = false;
  showConfirmPassword = false;

  /** Held in memory, not uploaded yet: POST /uploads requires auth, and no account/token exists
   * until onRegister() succeeds. Uploaded right after registration returns a token instead. */
  private selectedQualificationFile: File | null = null;

  userData = {
    email: '',
    password: '',
    confirmPassword: '',
    firstName: '',
    lastName: '',
    phone: '',
  };

  profileData = {
    license_number: '',
    years_experience: 0,
    education_background: '',
    expertise_tags: '',
    qualification_file_url: '',
    bank_name: '',
    bank_account_no: '',
    bank_account_name: '',
  };

  nextStep() {
    this.errorMessage = '';

    if (this.step === 1) {
      if (
        !this.userData.email ||
        !this.userData.password ||
        this.userData.password !== this.userData.confirmPassword
      ) {
        this.errorMessage = 'กรุณากรอกอีเมลและรหัสผ่านให้ถูกต้อง';
        return;
      }
    } else if (this.step === 2) {
      if (!this.userData.firstName || !this.userData.lastName || !this.userData.phone) {
        this.errorMessage = 'กรุณากรอกข้อมูลส่วนตัวให้ครบถ้วน';
        return;
      }
    } else if (this.step === 3) {
      if (!this.profileData.license_number || !this.selectedQualificationFile) {
        this.errorMessage = 'กรุณาระบุเลขใบอนุญาตและอัปโหลดไฟล์หลักฐาน';
        return;
      }
    }

    this.step++;
  }

  prevStep() {
    this.step--;
  }

  /** Validates and holds the file only — actual upload happens after onRegister() succeeds,
   * once there's an account (and so a JWT) for POST /uploads to authenticate with. */
  onFileSelected(event: any) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    this.errorMessage = '';
    this.successMessage = '';

    // Basic validation
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'รองรับเฉพาะไฟล์ PDF, JPG, PNG เท่านั้น';
      input.value = '';
      this.selectedQualificationFile = null;
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      // 5MB limit
      this.errorMessage = 'ไฟล์มีขนาดใหญ่เกินไป (จำกัด 5MB)';
      input.value = '';
      this.selectedQualificationFile = null;
      return;
    }

    this.selectedQualificationFile = file;
    // Drives the same "uploaded" UI state as before, without implying a network call happened.
    this.profileData.qualification_file_url = file.name;
    this.successMessage = 'เลือกไฟล์หลักฐานแล้ว จะอัปโหลดตอนยืนยันการลงทะเบียน';
    this.cdr.markForCheck();
  }

  async onRegister() {
    if (!this.profileData.bank_name || !this.profileData.bank_account_no) {
      this.errorMessage = 'กรุณากรอกข้อมูลบัญชีธนาคารให้ครบถ้วน';
      return;
    }
    if (!this.selectedQualificationFile) {
      this.errorMessage = 'กรุณาอัปโหลดไฟล์หลักฐานคุณสมบัติ';
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';

    try {
      const response: any = await this.authService
        .registerAssessor({
          userData: {
            username: `${this.userData.firstName} ${this.userData.lastName}`,
            email: this.userData.email,
            password: this.userData.password,
          },
          profileData: {
            ...this.profileData,
            // Not uploaded yet at this point (see onFileSelected) — left for the upload step
            // right below, which runs once there's a token for POST /uploads to authenticate with.
            qualification_file_url: '',
            firstName: this.userData.firstName,
            lastName: this.userData.lastName,
            phone: this.userData.phone,
          },
        })
        .toPromise();

      if (response && response.access_token) {
        localStorage.setItem('access_token', response.access_token);
        localStorage.setItem('user', JSON.stringify(response.user));

        // Now authenticated: upload the qualification file and attach it to the new profile.
        // Don't block navigation on failure here — the account already exists; the assessor can
        // re-upload from their profile settings if this part fails.
        this.isUploading = true;
        try {
          const uploadRes: any = await this.uploadService
            .uploadFile(this.selectedQualificationFile, 'certificates')
            .toPromise();
          const fileUrl = uploadRes.url || uploadRes.file_url;
          await this.assessorService.updateQualificationFile(fileUrl).toPromise();
        } catch (uploadErr) {
          console.error('❌ Qualification file upload/link failed after registration', uploadErr);
        } finally {
          this.isUploading = false;
        }

        this.router.navigate(['/dashboard']);
      }
    } catch (error: any) {
      this.errorMessage = error.error?.message || 'เกิดข้อผิดพลาดในการลงทะเบียน';
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }
}
