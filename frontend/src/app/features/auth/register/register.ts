import { ToastService } from '../../../core/services/toast.service';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService, AuthResponse } from '../../../core/services/auth.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';

interface IndustryOption {
  value: string;
  label: string;
  icon: string;
  defaultHours: number;
}

@Component({
  selector: 'app-register',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterLink, BrandLogoComponent],
  templateUrl: './register.html',
  styleUrl: './register.css',
})
export class RegisterComponent implements OnInit, OnDestroy {
  private toast = inject(ToastService);
  private router = inject(Router);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  private readonly DRAFT_KEY = 'greensync_register_draft_v1';
  private registrationCompleted = false;

  industries: IndustryOption[] = [
    { value: 'office', label: 'สำนักงาน', icon: 'fa-building', defaultHours: 2080 },
    { value: 'factory', label: 'โรงงาน', icon: 'fa-industry', defaultHours: 4160 },
    { value: 'education', label: 'สถานศึกษา', icon: 'fa-graduation-cap', defaultHours: 1800 },
    { value: 'healthcare', label: 'สถานพยาบาล', icon: 'fa-hospital', defaultHours: 8760 },
    { value: 'other', label: 'อื่นๆ', icon: 'fa-layer-group', defaultHours: 2080 },
  ];

  // ข้อมูลสำหรับ Table organizations (ให้ผู้ใช้กรอกเองทั้งหมด)
  orgData: {
    name: string;
    tax_id: string;
    industry_type: string;
    number_of_employees: number | null;
    total_floor_area: number | null;
    working_hours_per_year: number | null;
    base_year: number | null;
    target_reduction_percent: number | null;
    current_green_status: string;
  } = {
    name: '',
    tax_id: '',
    industry_type: '',
    number_of_employees: null,
    total_floor_area: null,
    working_hours_per_year: null,
    base_year: null,
    target_reduction_percent: null,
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

  customIndustry = '';
  showBaselineMetrics = false;
  step1Errors: Record<string, string> = {};
  step2Errors: Record<string, string> = {};
  showPassword = false;
  showConfirmPassword = false;
  acceptTerms = false;
  currentStep = 1;
  isLoading = false;

  get selectedIndustry(): IndustryOption | null {
    return this.industries.find((i) => i.value === this.orgData.industry_type) ?? null;
  }

  get displayIndustryLabel(): string {
    if (this.orgData.industry_type === 'other') {
      return this.customIndustry.trim() || 'อื่นๆ';
    }
    return this.selectedIndustry?.label || 'ยังไม่ระบุประเภท';
  }

  get greenStatusMeta(): { label: string; badgeImg: string | null; tone: string } {
    switch (this.orgData.current_green_status) {
      case 'gold':
        return { label: 'G-Gold (ดีเยี่ยม)', badgeImg: 'assets/image/green_g_gold.png', tone: 'gold' };
      case 'silver':
        return { label: 'G-Silver (ดีมาก)', badgeImg: 'assets/image/green_g_silver.png', tone: 'silver' };
      case 'bronze':
        return { label: 'G-Bronze (ดี)', badgeImg: 'assets/image/green_g_bronze.png', tone: 'bronze' };
      default:
        return { label: 'เริ่มต้นสู่ Green Office', badgeImg: null, tone: 'starter' };
    }
  }

  get estimatedBaselineCarbon(): number {
    const emp = Math.max(0, Number(this.orgData.number_of_employees) || 0);
    const area = Math.max(0, Number(this.orgData.total_floor_area) || 0);
    const factor = this.orgData.industry_type === 'factory' ? 0.045 : 0.018;
    return Math.max(0, emp * 0.42 + area * factor);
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

  toggleBaselineMetrics() {
    this.showBaselineMetrics = !this.showBaselineMetrics;
  }

  selectIndustry(opt: IndustryOption) {
    this.orgData.industry_type = opt.value;
    this.step1Errors['industry_type'] = '';
    if (opt.value !== 'other') {
      this.customIndustry = '';
      this.step1Errors['customIndustry'] = '';
    }
  }

  onTaxIdInput(event: Event) {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 13);
    input.value = digits;
    this.orgData.tax_id = digits;
    if (this.step1Errors['tax_id'] && (digits.length === 0 || digits.length === 13)) {
      this.step1Errors['tax_id'] = '';
    }
  }

  onTaxIdBlur() {
    const digits = this.orgData.tax_id.replace(/\D/g, '');
    if (digits.length > 0 && digits.length < 13) {
      this.step1Errors['tax_id'] = `กรุณากรอกให้ครบ 13 หลัก (ขาดอีก ${13 - digits.length} หลัก)`;
    } else {
      this.step1Errors['tax_id'] = '';
    }
  }

  onShowcasePointerMove(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty('--tilt-x', `${(x * 14).toFixed(1)}px`);
    el.style.setProperty('--tilt-y', `${(y * 12).toFixed(1)}px`);
  }

  onShowcasePointerLeave(event: PointerEvent) {
    const el = event.currentTarget as HTMLElement;
    el.style.setProperty('--tilt-x', '0px');
    el.style.setProperty('--tilt-y', '0px');
  }

  validateStep1(): boolean {
    const errors: Record<string, string> = {};
    if (!this.orgData.name.trim()) {
      errors['name'] = 'กรุณาระบุชื่อองค์กรหรือหน่วยงาน';
    }
    if (!this.orgData.industry_type) {
      errors['industry_type'] = 'กรุณาเลือกประเภทอุตสาหกรรม';
    }
    if (this.orgData.industry_type === 'other' && !this.customIndustry.trim()) {
      errors['customIndustry'] = 'กรุณาระบุประเภทอุตสาหกรรมขององค์กร';
    }
    const taxDigits = this.orgData.tax_id.replace(/\D/g, '');
    if (taxDigits.length > 0 && taxDigits.length !== 13) {
      errors['tax_id'] = `กรุณากรอกเลขประจำตัวผู้เสียภาษีให้ครบ 13 หลัก (ขาดอีก ${13 - taxDigits.length} หลัก)`;
    }
    if ((Number(this.orgData.number_of_employees) || 0) < 0) {
      errors['employees'] = 'จำนวนพนักงานต้องไม่ติดลบ';
    }
    if ((Number(this.orgData.total_floor_area) || 0) < 0) {
      errors['area'] = 'พื้นที่ใช้สอยต้องไม่ติดลบ';
    }
    const target = Number(this.orgData.target_reduction_percent) || 0;
    if (target < 0 || target > 100) {
      errors['target'] = 'เป้าหมายการลดต้องอยู่ระหว่าง 0–100%';
    }

    if (errors['employees'] || errors['area'] || errors['target']) {
      this.showBaselineMetrics = true;
    }

    this.step1Errors = errors;
    this.cdr.markForCheck();
    return Object.keys(errors).length === 0;
  }

  ngOnInit() {
    this.restoreDraft();
  }

  ngOnDestroy() {
    if (!this.registrationCompleted) {
      this.saveDraft();
    }
  }

  private saveDraft() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const hasAnyData =
        Boolean(this.orgData.name.trim()) ||
        Boolean(this.orgData.tax_id.trim()) ||
        Boolean(this.orgData.industry_type) ||
        Boolean(this.userData.firstName.trim()) ||
        Boolean(this.userData.lastName.trim()) ||
        Boolean(this.userData.phone.trim()) ||
        Boolean(this.userData.email.trim()) ||
        this.currentStep > 1;

      if (!hasAnyData) {
        sessionStorage.removeItem(this.DRAFT_KEY);
        return;
      }

      sessionStorage.setItem(
        this.DRAFT_KEY,
        JSON.stringify({
          orgData: this.orgData,
          customIndustry: this.customIndustry,
          showBaselineMetrics: this.showBaselineMetrics,
          currentStep: this.currentStep,
          acceptTerms: this.acceptTerms,
          // Never persist passwords in browser storage
          userData: {
            firstName: this.userData.firstName,
            lastName: this.userData.lastName,
            phone: this.userData.phone,
            email: this.userData.email,
          },
        }),
      );
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }

  private restoreDraft() {
    if (!isPlatformBrowser(this.platformId)) return;
    try {
      const raw = sessionStorage.getItem(this.DRAFT_KEY);
      if (!raw) return;
      const draft = JSON.parse(raw);
      if (draft?.orgData && typeof draft.orgData === 'object') {
        this.orgData = { ...this.orgData, ...draft.orgData };
      }
      if (typeof draft?.customIndustry === 'string') {
        this.customIndustry = draft.customIndustry;
      }
      if (typeof draft?.showBaselineMetrics === 'boolean') {
        this.showBaselineMetrics = draft.showBaselineMetrics;
      }
      if (draft?.userData && typeof draft.userData === 'object') {
        this.userData = {
          ...this.userData,
          firstName: draft.userData.firstName ?? '',
          lastName: draft.userData.lastName ?? '',
          phone: draft.userData.phone ?? '',
          email: draft.userData.email ?? '',
        };
      }
      if (typeof draft?.acceptTerms === 'boolean') {
        this.acceptTerms = draft.acceptTerms;
      }
      if (draft?.currentStep === 1 || draft?.currentStep === 2) {
        this.currentStep = draft.currentStep;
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

  nextStep() {
    if (!this.validateStep1()) {
      this.toast.error('กรุณาตรวจสอบข้อมูลองค์กรให้ครบถ้วนก่อนดำเนินการต่อ');
      return;
    }
    if (this.currentStep < 2) {
      this.currentStep++;
      this.saveDraft();
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.currentStep--;
      this.saveDraft();
    }
  }

  validateStep2(): boolean {
    const errors: Record<string, string> = {};
    if (!this.userData.firstName.trim()) errors['firstName'] = 'กรุณาระบุชื่อ';
    if (!this.userData.lastName.trim()) errors['lastName'] = 'กรุณาระบุนามสกุล';
    if (!this.userData.phone.trim()) errors['phone'] = 'กรุณาระบุเบอร์โทรศัพท์';
    const email = this.userData.email.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors['email'] = 'กรุณาระบุอีเมลที่ถูกต้อง';
    }
    if ((this.userData.password || '').length < 6) {
      errors['password'] = 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร';
    }
    if (this.userData.password !== this.userData.confirmPassword) {
      errors['confirmPassword'] = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน';
    }

    this.step2Errors = errors;
    this.cdr.markForCheck();
    return Object.keys(errors).length === 0;
  }

  onRegister() {
    if (!this.validateStep2()) {
      this.toast.error('กรุณาตรวจสอบข้อมูลบัญชีผู้ใช้งานให้ถูกต้อง');
      return;
    }

    if (!this.acceptTerms) {
      this.toast.error('กรุณายอมรับข้อตกลงและนโยบายความเป็นส่วนตัวก่อนลงทะเบียน');
      return;
    }

    this.isLoading = true;
    this.cdr.markForCheck();

    const rawBaseYear = Number(this.orgData.base_year);
    const normalizedBaseYear =
      rawBaseYear >= 2400 ? rawBaseYear - 543 : rawBaseYear || new Date().getFullYear();

    const payload = {
      orgData: {
        ...this.orgData,
        name: this.orgData.name.trim(),
        industry_type:
          this.orgData.industry_type === 'other'
            ? this.customIndustry.trim() || 'other'
            : this.orgData.industry_type,
        tax_id: this.orgData.tax_id.replace(/\D/g, ''),
        number_of_employees: Number(this.orgData.number_of_employees) || 0,
        total_floor_area: Number(this.orgData.total_floor_area) || 0,
        working_hours_per_year: Number(this.orgData.working_hours_per_year) || 0,
        base_year: normalizedBaseYear,
        target_reduction_percent: Number(this.orgData.target_reduction_percent) || 0,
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
        next: (_res: AuthResponse) => {
          this.isLoading = false;
          this.registrationCompleted = true;
          this.clearDraft();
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
