import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { UploadService } from '../../../core/services/upload.service';
import { AssessorService } from '../../../core/services/assessor.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-assessor-profile',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './assessor-profile.html',
  styleUrls: ['./assessor-profile.css'],
})
export class AssessorProfileComponent implements OnInit {
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private uploadService = inject(UploadService);
  private assessorService = inject(AssessorService);

  user: any = null;
  isLoading = true;
  isSaving = false;
  isUploadingDoc = false;
  showRemoveDocConfirm = false;
  errorMessage = '';

  formData = {
    bio: '',
    assessor_profile: {
      license_number: '',
      expertise_tags: '',
      years_experience: 0,
      education_background: '',
      bank_name: '',
      bank_account_no: '',
    },
  };

  ngOnInit() {
    this.loadProfile();
  }

  loadProfile() {
    this.isLoading = true;
    this.errorMessage = '';
    const currentUser = this.authService.currentUserValue;
    if (!currentUser || !currentUser.id) {
      this.errorMessage = 'ไม่พบข้อมูลผู้ใช้ กรุณาเข้าสู่ระบบใหม่';
      this.isLoading = false;
      this.cdr.markForCheck();
      return;
    }

    const userId = currentUser.id;

    this.http
      .get<any>(`${environment.apiUrl}/users/profile/me`, {
        headers: { 'x-user-id': userId.toString() },
      })
      .subscribe({
        next: (data) => {
          this.user = data || {
            username: currentUser.username || '',
            email: (currentUser as any).email || '',
            role: currentUser.role || 'ASSESSOR',
            assessor_verified: currentUser.assessor_verified || false,
          };
          if (data) {
            this.formData.bio = data.bio || '';
            if (data.assessor_profile) {
              this.formData.assessor_profile = {
                license_number: data.assessor_profile.license_number || '',
                expertise_tags: data.assessor_profile.expertise_tags || '',
                years_experience: data.assessor_profile.years_experience || 0,
                education_background: data.assessor_profile.education_background || '',
                bank_name: data.assessor_profile.bank_name || '',
                bank_account_no: data.assessor_profile.bank_account_no || '',
              };
            }
          }
          this.isLoading = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Failed to load profile', err);
          this.user = {
            username: currentUser.username || '',
            email: (currentUser as any).email || '',
            role: currentUser.role || 'ASSESSOR',
            assessor_verified: currentUser.assessor_verified || false,
          };
          this.isLoading = false;
          this.cdr.markForCheck();
        },
      });
  }

  saveProfile() {
    this.isSaving = true;
    const currentUser = this.authService.currentUserValue;
    if (!currentUser?.id) return;

    const payload = {
      ...this.formData,
      bio: this.formData.bio,
      bank_account: {
        bank_name: this.formData.assessor_profile.bank_name,
        account_no: this.formData.assessor_profile.bank_account_no,
        account_name: this.user?.username || currentUser.username || '',
      },
    };

    this.http
      .patch<any>(`${environment.apiUrl}/users/profile/me`, payload, {
        headers: { 'x-user-id': currentUser.id.toString() },
      })
      .subscribe({
        next: () => {
          const qualUrl = this.user?.assessor_profile?.qualification_file_url ?? null;
          this.http
            .patch(`${environment.apiUrl}/assessor/profile/qualification-file`, {
              qualification_file_url: qualUrl,
            })
            .subscribe({
            next: () => {
              this.toast.success('อัปเดตข้อมูลสำเร็จ');
              this.isSaving = false;
              this.cdr.markForCheck();
            },
            error: () => {
              this.toast.success('อัปเดตข้อมูลพื้นฐานสำเร็จ');
              this.isSaving = false;
              this.cdr.markForCheck();
            },
          });
          return;
          this.toast.success('อัปเดตข้อมูลสำเร็จ');
          this.isSaving = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Failed to update profile', err);
          this.toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
          this.isSaving = false;
          this.cdr.markForCheck();
        },
      });
  }

  triggerQualificationUpload() {
    document.getElementById('qualificationFileInput')?.click();
  }

  onQualificationFileSelected(event: any) {
    const file: File | undefined = event.target.files?.[0];
    if (!file) return;

    const allowed = ['pdf', 'jpg', 'jpeg', 'png'];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    if (!allowed.includes(ext)) {
      this.toast.error('รองรับเฉพาะไฟล์ PDF, JPG และ PNG เท่านั้น');
      event.target.value = '';
      return;
    }

    this.isUploadingDoc = true;
    this.cdr.markForCheck();
    const userId = this.authService.currentUserValue?.id;

    this.uploadService.uploadFile(file, 'certificates', { userId }).subscribe({
      next: (res) => {
        this.assessorService.updateQualificationFile(res.file_url).subscribe({
          next: () => {
            if (!this.user.assessor_profile) {
              this.user.assessor_profile = {};
            }
            this.user.assessor_profile.qualification_file_url = res.file_url;
            this.user.assessor_profile.updated_at = new Date().toISOString();
            this.isUploadingDoc = false;
            this.toast.success('อัปโหลดเอกสารรับรองคุณสมบัติสำเร็จ');
            this.cdr.markForCheck();
          },
          error: (err) => {
            console.error('Failed to link uploaded qualification document', err);
            this.isUploadingDoc = false;
            this.toast.error('อัปโหลดไฟล์สำเร็จ แต่บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่');
            this.cdr.markForCheck();
          },
        });
      },
      error: (err) => {
        console.error('Failed to upload qualification document', err);
        this.isUploadingDoc = false;
        this.toast.error('เกิดข้อผิดพลาดในการอัปโหลดเอกสาร');
        this.cdr.markForCheck();
      },
    });
  }

  confirmRemoveQualificationDoc() {
    this.showRemoveDocConfirm = false;
    if (!this.user?.assessor_profile) return;

    this.assessorService.updateQualificationFile('').subscribe({
      next: () => {
        this.user.assessor_profile.qualification_file_url = null;
        this.toast.success('นำเอกสารออกแล้ว');
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to remove qualification document', err);
        this.toast.error('นำเอกสารออกไม่สำเร็จ กรุณาลองใหม่');
        this.cdr.markForCheck();
      },
    });
  }
}
