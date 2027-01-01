import { UploadService } from '../../../core/services/upload.service';
import { ToastService } from '../../../core/services/toast.service';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  PLATFORM_ID,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { OrgService } from '../../../core/services/org.service';
import { AuthService } from '../../../core/services/auth.service';
import { UsersService } from '../../../core/services/users.service';
import { User } from '../../../core/models/user.model';
import { forkJoin } from 'rxjs';

@Component({
  selector: 'app-org-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './org-profile.html',
  styleUrl: './org-profile.css',
})
export class OrgProfileComponent implements OnInit {
  private toast = inject(ToastService);
  private fb = inject(FormBuilder);
  private orgService = inject(OrgService);
  private authService = inject(AuthService);
  private usersService = inject(UsersService);
  private uploadService = inject(UploadService);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);

  orgForm!: FormGroup;
  userForm!: FormGroup;
  isEditingOrg = false;
  isEditingUser = false;

  savedOrgData: any;
  savedUserData: any;

  orgId: number | null = null;
  userId: number | null = null;
  currentUser: User | null = null;
  orgLogoUrl: string | null = null;
  isLoading = true;

  // Additive (Phase 3). "ครั้งที่ 1" is the first renewal, matching the document's own wording
  // ("หน่วยงานขอต่ออายุครั้งที่ 1 ต้องเลือกดำเนินการอย่างน้อย 3 รายการ") — renewal_count itself is
  // 0-indexed per V6's migration (0/null = first renewal), so label N maps to renewal_count N-1.
  readonly renewalCountOptions: { value: number; label: string }[] = [
    { value: 0, label: 'ครั้งที่ 1 (เคยได้รับรองมาแล้ว 1 ครั้ง)' },
    { value: 1, label: 'ครั้งที่ 2' },
    { value: 2, label: 'ครั้งที่ 3' },
    { value: 3, label: 'ครั้งที่ 4' },
    { value: 4, label: 'ครั้งที่ 5' },
    { value: 5, label: 'ครั้งที่ 6 ขึ้นไป' },
  ];

  // Fetched from the backend (Category7Scoring.minActivitiesRequired) whenever renewal_count
  // changes — never computed with a hardcoded 3-vs-4 threshold on the frontend.
  category7MinRequired: number | null = null;

  get isOrgAdmin(): boolean {
    return (
      this.currentUser?.role === 'Organization Admin' ||
      this.currentUser?.role === 'ORG_ADMIN' ||
      this.currentUser?.role === 'System Admin' ||
      this.currentUser?.role === 'SYSTEM_ADMIN'
    );
  }

  get roleLabel(): string {
    const r = String(this.currentUser?.role || '')
      .trim()
      .toUpperCase()
      .split(' ')
      .join('_');
    if (r === 'SYSTEM_ADMIN') return 'ผู้ดูแลระบบ';
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') return 'ผู้ดูแลองค์กร';
    if (r === 'EXECUTIVE') return 'ผู้บริหาร';
    if (r === 'ASSESSOR') return 'ผู้ตรวจประเมิน';
    return 'พนักงาน';
  }

  get industryLabel(): string {
    switch (this.orgForm?.get('industry_type')?.value) {
      case 'office':
        return 'สำนักงาน';
      case 'factory':
        return 'โรงงานอุตสาหกรรม';
      case 'education':
        return 'สถานศึกษา';
      case 'healthcare':
        return 'สถานพยาบาล';
      case 'private':
        return 'เอกชน';
      case 'government':
        return 'ภาครัฐ';
      default:
        return 'ประเภททั่วไป';
    }
  }

  ngOnInit() {
    this.orgId = this.authService.getOrganizationId();
    this.currentUser = this.authService.getUser();
    this.userId = this.currentUser?.id || null;

    if (this.orgId && isPlatformBrowser(this.platformId)) {
      this.orgLogoUrl = localStorage.getItem('org_logo_' + this.orgId);
    }

    this.initForms();

    if (this.orgId && this.userId) {
      this.loadAllData();
    } else {
      this.isLoading = false;
      this.orgForm.disable();
      this.userForm.disable();
      this.cdr.detectChanges();
    }
  }

  initForms() {
    this.orgForm = this.fb.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      tax_id: ['', [Validators.required, Validators.pattern('^[0-9]{13}$')]],
      industry_type: ['', Validators.required],
      number_of_employees: [0, [Validators.required, Validators.min(0)]],
      total_floor_area: [0, [Validators.required, Validators.min(0)]],
      working_hours_per_year: [0, [Validators.required, Validators.min(0)]],
      base_year: [new Date().getFullYear(), Validators.required],
      target_reduction_percent: [0, [Validators.required, Validators.min(0), Validators.max(100)]],
      // Read-only: the backend now sets this automatically from the assessor's certification
      // result (see org-profile.html's note under the field) — not something the org edits.
      current_green_status: [{ value: 'none', disabled: true }],
      // Additive (Phase 3) — null until the org explicitly picks one (e.g. first-time
      // applicants who have never gone through a renewal/upgrade cycle yet).
      certification_type: [null],
      renewal_count: [null],
    });

    // renewal_count only means anything for RENEWAL — required there, cleared and ignored for
    // UPGRADE (backend also force-clears it server-side regardless, see OrganizationsService).
    this.orgForm.get('certification_type')?.valueChanges.subscribe((type) => {
      const renewalCount = this.orgForm.get('renewal_count');
      if (type === 'RENEWAL') {
        renewalCount?.setValidators([Validators.required, Validators.min(0)]);
      } else {
        renewalCount?.setValue(null, { emitEvent: false });
        renewalCount?.clearValidators();
        this.category7MinRequired = null;
      }
      renewalCount?.updateValueAndValidity({ emitEvent: false });
    });

    this.orgForm.get('renewal_count')?.valueChanges.subscribe((value) => {
      this.updateCategory7MinRequired(value);
    });

    this.userForm = this.fb.group({
      first_name: ['', Validators.required],
      last_name: ['', Validators.required],
      email: [{ value: '', disabled: true }],
    });
  }

  private updateCategory7MinRequired(renewalCount: number | null): void {
    if (!this.isOrgAdmin || renewalCount == null) {
      this.category7MinRequired = null;
      return;
    }
    this.orgService.getCategory7ActivityRequirement(renewalCount).subscribe({
      next: (res) => {
        this.category7MinRequired = res.activity_min_required;
        this.cdr.markForCheck();
      },
      error: () => {
        this.category7MinRequired = null;
        this.cdr.markForCheck();
      },
    });
  }

  loadAllData() {
    this.isLoading = true;
    this.cdr.detectChanges();
    forkJoin({
      org: this.orgService.getOrganization(this.orgId!),
      user: this.usersService.getUser(this.userId!),
    }).subscribe({
      next: (res) => {
        const rawIndustry = (res.org?.industry_type || 'other').toLowerCase();
        const knownIndustries = ['office', 'factory', 'education', 'healthcare', 'private', 'government', 'other'];
        this.savedOrgData = {
          ...res.org,
          industry_type: knownIndustries.includes(rawIndustry) ? rawIndustry : 'other',
          current_green_status: (res.org?.current_green_status || 'none').toLowerCase(),
        };
        this.orgForm.patchValue(this.savedOrgData);
        this.orgForm.disable();

        this.savedUserData = res.user;
        this.userForm.patchValue({
          first_name: res.user.user_profile?.first_name || '',
          last_name: res.user.user_profile?.last_name || '',
          email: res.user.email,
        });
        this.userForm.disable();

        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading profile data:', err);
        this.toast.error('โหลดข้อมูลโปรไฟล์องค์กรไม่สำเร็จ');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  toggleEditOrg() {
    this.isEditingOrg = !this.isEditingOrg;
    if (this.isEditingOrg) {
      this.orgForm.enable();
      // Certification status is assessor-controlled and must remain read-only
      this.orgForm.get('current_green_status')?.disable();
    } else {
      this.orgForm.patchValue(this.savedOrgData);
      this.orgForm.disable();
    }
    this.cdr.detectChanges();
  }

  toggleEditUser() {
    this.isEditingUser = !this.isEditingUser;
    if (this.isEditingUser) {
      this.userForm.enable();
      this.userForm.get('email')?.disable();
    } else {
      this.userForm.patchValue({
        first_name: this.savedUserData?.user_profile?.first_name || '',
        last_name: this.savedUserData?.user_profile?.last_name || '',
      });
      this.userForm.disable();
    }
    this.cdr.detectChanges();
  }

  saveOrgProfile() {
    if (!this.orgForm.valid) {
      this.orgForm.markAllAsTouched();
      this.toast.warning('กรุณาตรวจสอบข้อมูลองค์กรให้ครบถ้วนและถูกต้อง (เช่น เลขผู้เสียภาษี 13 หลัก)');
      this.cdr.detectChanges();
      return;
    }
    if (!this.orgId) return;

    this.isLoading = true;
    this.cdr.detectChanges();
    // Use orgForm.value (excludes disabled current_green_status so org cannot self-certify)
    this.orgService.updateOrganization(this.orgId, this.orgForm.value).subscribe({
      next: (updatedData) => {
        this.savedOrgData = updatedData;
        this.orgForm.patchValue(updatedData);
        this.isEditingOrg = false;
        this.orgForm.disable();
        this.isLoading = false;
        this.cdr.detectChanges();
        this.toast.success('บันทึกข้อมูลองค์กรเรียบร้อยแล้ว');
      },
      error: (err) => {
        console.error('Error updating org:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูลองค์กร');
      },
    });
  }

  saveUserProfile() {
    if (!this.userForm.valid) {
      this.userForm.markAllAsTouched();
      this.toast.warning('กรุณากรอกชื่อและนามสกุลให้ครบถ้วน');
      this.cdr.detectChanges();
      return;
    }
    if (!this.userId) return;

    this.isLoading = true;
    this.cdr.detectChanges();
    const val = this.userForm.getRawValue();
    const payload: any = {
      user_profile: {
        first_name: val.first_name,
        last_name: val.last_name,
      },
    };

    this.usersService.updateUser(this.userId, payload).subscribe({
      next: (updatedUser) => {
        this.savedUserData = updatedUser;
        this.isEditingUser = false;
        this.userForm.disable();
        this.isLoading = false;
        this.cdr.detectChanges();
        this.toast.success('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
      },
      error: (err) => {
        console.error('Error updating user:', err);
        this.isLoading = false;
        this.cdr.detectChanges();
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูลส่วนตัว');
      },
    });
  }

  onLogoUpload() {
    document.getElementById('logoInput')?.click();
  }

  onLogoFileSelected(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      this.toast.warning('ขนาดไฟล์โลโก้ต้องไม่เกิน 5 MB');
      return;
    }

    this.isLoading = true;
    this.cdr.detectChanges();

    this.uploadService
      .uploadFile(file, 'avatars', { userId: this.userId || undefined })
      .subscribe({
        next: (res) => {
          this.orgLogoUrl = res.file_url;
          if (this.orgId && isPlatformBrowser(this.platformId)) {
            localStorage.setItem('org_logo_' + this.orgId, res.file_url);
          }
          if (this.orgId) {
            this.orgService.updateOrganization(this.orgId, { logo_url: res.file_url } as any).subscribe({
              next: () => {
                this.isLoading = false;
                this.cdr.detectChanges();
                this.toast.success('อัปโหลดและบันทึกโลโก้องค์กรสำเร็จ!');
              },
              error: () => {
                this.isLoading = false;
                this.cdr.detectChanges();
                this.toast.warning('อัปโหลดโลโก้สำเร็จ แต่ไม่สามารถบันทึกลงฐานข้อมูลได้');
              },
            });
          } else {
            this.isLoading = false;
            this.cdr.detectChanges();
            this.toast.success('อัปโหลดโลโก้องค์กรสำเร็จ!');
          }
        },
        error: (err) => {
          console.error('Logo upload error:', err);
          this.isLoading = false;
          this.cdr.detectChanges();
          this.toast.error('เกิดข้อผิดพลาดในการอัปโหลดโลโก้');
        },
      });
  }
}
