import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { UploadService } from '../../../core/services/upload.service';
import { AssessorService } from '../../../core/services/assessor.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';

@Component({
  selector: 'app-assessor-register',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, BrandLogoComponent],
  templateUrl: './assessor-register.html',
  styleUrls: ['./assessor-register.css'],
})
export class AssessorRegisterComponent implements OnInit, OnDestroy {
  private authService = inject(AuthService);
  private uploadService = inject(UploadService);
  private assessorService = inject(AssessorService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  private readonly DRAFT_KEY = 'greensync_assessor_draft_v1';
  private registrationCompleted = false;

  step = 1;
  isLoading = false;
  isUploading = false;
  errorMessage = '';
  successMessage = '';
  showPassword = false;
  showConfirmPassword = false;
  acceptTerms = false;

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

  profileData: {
    license_number: string;
    years_experience: number | null;
    education_background: string;
    expertise_tags: string;
    qualification_file_url: string;
    bank_name: string;
    bank_account_no: string;
    bank_account_name: string;
  } = {
    license_number: '',
    years_experience: null,
    education_background: '',
    expertise_tags: '',
    qualification_file_url: '',
    bank_name: '',
    bank_account_no: '',
    bank_account_name: '',
  };

  get stepLabel(): string {
    switch (this.step) {
      case 1:
        return 'สร้างบัญชีผู้ใช้';
      case 2:
        return 'ข้อมูลส่วนตัว';
      case 3:
        return 'คุณวุฒิและใบอนุญาต';
      default:
        return 'ข้อมูลการรับค่าตอบแทน';
    }
  }

  get passwordStrength(): { score: number; label: string; level: 'weak' | 'medium' | 'strong' } {
    const pw = this.userData.password || '';
    if (!pw) return { score: 0, label: '', level: 'weak' };
    let score = 0;
    if (pw.length >= 6) score++;
    if (pw.length >= 10) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;

    if (score <= 1) return { score: 25, label: 'อ่อน — แนะนำเพิ่มความยาวและตัวเลข', level: 'weak' };
    if (score <= 3) return { score: 65, label: 'ปานกลาง — ใช้งานได้ปลอดภัย', level: 'medium' };
    return { score: 100, label: 'แข็งแกร่ง — ปลอดภัยระดับองค์กร', level: 'strong' };
  }

  get passwordsMatch(): boolean {
    return Boolean(
      this.userData.password &&
        this.userData.confirmPassword &&
        this.userData.password === this.userData.confirmPassword,
    );
  }

  ngOnInit() {
    this.restoreDraft();
  }

  ngOnDestroy() {
    if (!this.registrationCompleted) {
      this.saveDraft();
    }
  }

  clearError() {
    if (this.errorMessage) {
      this.errorMessage = '';
    }
  }

  goToStep(targetStep: number) {
    if (targetStep < this.step && targetStep >= 1) {
      this.errorMessage = '';
      this.step = targetStep;
      this.saveDraft();
    }
  }

  nextStep() {
    this.errorMessage = '';

    if (this.step === 1) {
      const email = this.userData.email.trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        this.errorMessage = 'กรุณากรอกอีเมลให้ถูกต้อง';
        return;
      }
      if ((this.userData.password || '').length < 6) {
        this.errorMessage = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
        return;
      }
      if (this.userData.password !== this.userData.confirmPassword) {
        this.errorMessage = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
        return;
      }
    } else if (this.step === 2) {
      if (
        !this.userData.firstName.trim() ||
        !this.userData.lastName.trim() ||
        !this.userData.phone.trim()
      ) {
        this.errorMessage = 'กรุณากรอกชื่อ นามสกุล และเบอร์โทรศัพท์ให้ครบถ้วน';
        return;
      }
    } else if (this.step === 3) {
      if (!this.profileData.license_number.trim() || !this.selectedQualificationFile) {
        this.errorMessage = 'กรุณาระบุเลขที่ใบอนุญาตและแนบไฟล์หลักฐานคุณสมบัติ';
        return;
      }
    }

    if (this.step < 4) {
      this.step++;
      this.saveDraft();
    }
  }

  prevStep() {
    if (this.step > 1) {
      this.errorMessage = '';
      this.step--;
      this.saveDraft();
    }
  }

  /** Validates and holds the file only — actual upload happens after onRegister() succeeds,
   * once there's an account (and so a JWT) for POST /uploads to authenticate with. */
  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) return;

    const file = input.files[0];
    this.errorMessage = '';
    this.successMessage = '';

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png'];
    if (!allowedTypes.includes(file.type)) {
      this.errorMessage = 'รองรับเฉพาะไฟล์ PDF, JPG, PNG เท่านั้น';
      input.value = '';
      this.selectedQualificationFile = null;
      this.profileData.qualification_file_url = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage = 'ไฟล์มีขนาดใหญ่เกินไป (จำกัด 5MB)';
      input.value = '';
      this.selectedQualificationFile = null;
      this.profileData.qualification_file_url = '';
      return;
    }

    this.selectedQualificationFile = file;
    this.profileData.qualification_file_url = file.name;
    this.successMessage = 'เลือกไฟล์หลักฐานแล้ว ระบบจะอัปโหลดให้อัตโนมัติเมื่อยืนยันการลงทะเบียน';
    this.cdr.markForCheck();
  }

  removeSelectedFile(inputEl?: HTMLInputElement) {
    this.selectedQualificationFile = null;
    this.profileData.qualification_file_url = '';
    this.successMessage = '';
    if (inputEl) {
      inputEl.value = '';
    }
    this.cdr.markForCheck();
  }

  private saveDraft() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const hasAnyData =
        Boolean(this.userData.email.trim()) ||
        Boolean(this.userData.firstName.trim()) ||
        Boolean(this.userData.lastName.trim()) ||
        Boolean(this.userData.phone.trim()) ||
        Boolean(this.profileData.license_number.trim()) ||
        Boolean(this.profileData.bank_name) ||
        this.step > 1;

      if (!hasAnyData) {
        sessionStorage.removeItem(this.DRAFT_KEY);
        return;
      }

      sessionStorage.setItem(
        this.DRAFT_KEY,
        JSON.stringify({
          step: this.step,
          acceptTerms: this.acceptTerms,
          // Never persist passwords in browser storage
          userData: {
            email: this.userData.email,
            firstName: this.userData.firstName,
            lastName: this.userData.lastName,
            phone: this.userData.phone,
          },
          profileData: {
            license_number: this.profileData.license_number,
            years_experience: this.profileData.years_experience,
            education_background: this.profileData.education_background,
            expertise_tags: this.profileData.expertise_tags,
            bank_name: this.profileData.bank_name,
            bank_account_no: this.profileData.bank_account_no,
            bank_account_name: this.profileData.bank_account_name,
          },
        }),
      );
    } catch {
      // Ignore storage errors
    }
  }

  private restoreDraft() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = sessionStorage.getItem(this.DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft?.userData && typeof draft.userData === 'object') {
        this.userData = {
          ...this.userData,
          email: draft.userData.email ?? '',
          firstName: draft.userData.firstName ?? '',
          lastName: draft.userData.lastName ?? '',
          phone: draft.userData.phone ?? '',
        };
      }
      if (draft?.profileData && typeof draft.profileData === 'object') {
        this.profileData = {
          ...this.profileData,
          license_number: draft.profileData.license_number ?? '',
          years_experience: draft.profileData.years_experience ?? null,
          education_background: draft.profileData.education_background ?? '',
          expertise_tags: draft.profileData.expertise_tags ?? '',
          bank_name: draft.profileData.bank_name ?? '',
          bank_account_no: draft.profileData.bank_account_no ?? '',
          bank_account_name: draft.profileData.bank_account_name ?? '',
        };
      }
      if (typeof draft?.acceptTerms === 'boolean') {
        this.acceptTerms = draft.acceptTerms;
      }
      if (draft?.step >= 1 && draft?.step <= 4) {
        this.step = draft.step;
      }
      this.cdr.markForCheck();
    } catch {
      sessionStorage.removeItem(this.DRAFT_KEY);
    }
  }

  private clearDraft() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      sessionStorage.removeItem(this.DRAFT_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  async onRegister() {
    this.errorMessage = '';

    if (
      !this.profileData.bank_name ||
      !this.profileData.bank_account_no.trim() ||
      !this.profileData.bank_account_name.trim()
    ) {
      this.errorMessage = 'กรุณากรอกข้อมูลบัญชีธนาคารและชื่อบัญชีให้ครบถ้วน';
      return;
    }
    if (!this.acceptTerms) {
      this.errorMessage = 'กรุณายอมรับข้อตกลงการให้บริการและนโยบายความเป็นส่วนตัว';
      return;
    }
    if (!this.selectedQualificationFile) {
      this.errorMessage = 'กรุณาย้อนกลับไปขั้นตอนที่ 3 เพื่อแนบไฟล์หลักฐานคุณสมบัติ';
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();

    try {
      const response: any = await firstValueFrom(
        this.authService.registerAssessor({
          userData: {
            username: `${this.userData.firstName.trim()} ${this.userData.lastName.trim()}`,
            email: this.userData.email.trim(),
            password: this.userData.password,
          },
          profileData: {
            ...this.profileData,
            license_number: this.profileData.license_number.trim(),
            years_experience: Number(this.profileData.years_experience) || 0,
            bank_account_no: this.profileData.bank_account_no.trim(),
            bank_account_name: this.profileData.bank_account_name.trim(),
            // Uploaded right below once authenticated
            qualification_file_url: '',
            firstName: this.userData.firstName.trim(),
            lastName: this.userData.lastName.trim(),
            phone: this.userData.phone.trim(),
          },
        }),
      );

      if (response && response.access_token) {
        this.registrationCompleted = true;
        this.clearDraft();
        this.isUploading = true;
        this.cdr.markForCheck();
        try {
          const uploadRes: any = await firstValueFrom(
            this.uploadService.uploadFile(this.selectedQualificationFile, 'certificates'),
          );
          const fileUrl = uploadRes.url || uploadRes.file_url;
          await firstValueFrom(this.assessorService.updateQualificationFile(fileUrl));
        } catch (uploadErr) {
          console.error('Qualification file upload/link failed after registration', uploadErr);
        } finally {
          this.isUploading = false;
          // Clear the short-lived onboarding token now that qualification upload is finished;
          // assessor accounts remain pending until verified by a System Admin.
          this.authService.logout();
        }

        this.router.navigate(['/login'], { queryParams: { pendingAssessor: 'true' } });
      }
    } catch (error: any) {
      this.errorMessage = error.error?.message || 'เกิดข้อผิดพลาดในการลงทะเบียน';
    } finally {
      this.isLoading = false;
      this.cdr.markForCheck();
    }
  }
}
