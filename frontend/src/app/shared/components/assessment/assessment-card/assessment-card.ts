import {
  Component,
  ChangeDetectionStrategy,
  inject,
  ChangeDetectorRef,
  input,
  model,
  output
} from '@angular/core';

import { ScoreSelectorComponent, ScoreType } from '../score-selector/score-selector';
import { EvidenceUploadComponent } from '../evidence-upload/evidence-upload';
import { ConfirmDialogComponent } from '../../ui/confirm-dialog';
import { UploadService } from '../../../../core/services/upload.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-assessment-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ScoreSelectorComponent, EvidenceUploadComponent, ConfirmDialogComponent],
  templateUrl: './assessment-card.html',
  styleUrl: './assessment-card.css',
})
export class AssessmentCardComponent {
  private uploadService = inject(UploadService);
  private authService = inject(AuthService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);

  readonly questionId = input<string>('');
  readonly detailId = input<number | null>(null);
  readonly title = input<string>('');
  readonly description = input<string>('');
  readonly implementationStatus = model<string>('none');
  readonly score = model<number | null>(null);
  readonly details = model<string>('');
  readonly fileCount = model<number>(0);
  readonly scoreType = input<ScoreType | null>(null);
  readonly allowedValues = input<number[] | null>(null);
  readonly maxScore = input<number | null>(null);

  readonly changed = output<any>();

  isUploading = false;
  showClearFilesConfirm = false;

  implementationStates = [
    {
      value: 'none',
      label: 'ยังไม่ดำเนินการ',
      icon: 'fa-solid fa-circle-xmark',
      color: 'slate',
    },
    {
      value: 'partial',
      label: 'ดำเนินการบางส่วน',
      icon: 'fa-solid fa-circle-half-stroke',
      color: 'amber',
    },
    {
      value: 'complete',
      label: 'ดำเนินการครบถ้วน',
      icon: 'fa-solid fa-circle-check',
      color: 'green',
    },
  ];

  get statusLabel(): string {
    const implementationStatus = this.implementationStatus();
    if (this.score() !== null && implementationStatus !== 'none') return 'เสร็จสมบูรณ์';
    if (implementationStatus !== 'none' || this.details()) return 'กำลังดำเนินการ';
    return 'ยังไม่เริ่ม';
  }

  get statusClass(): string {
    const label = this.statusLabel;
    if (label === 'เสร็จสมบูรณ์') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    if (label === 'กำลังดำเนินการ') return 'bg-amber-100 text-amber-700 border border-amber-200';
    return 'bg-slate-100 text-slate-500 border border-slate-200';
  }

  onStateChange(value: string) {
    this.implementationStatus.set(value);
    const current = this.score();
    const rawMax = this.maxScore();
    const max = rawMax && rawMax > 0 ? rawMax : 4;
    if (value === 'none') {
      this.score.set(0);
    } else if (value === 'partial') {
      if (current === null || current <= 0 || current >= max) {
        this.score.set(Number((max / 2).toFixed(4)));
      }
    } else if (value === 'complete') {
      this.score.set(max);
    }
    this.emitChange();
  }

  onScoreChange(value: number) {
    this.score.set(value);
    const rawMax = this.maxScore();
    const max = rawMax && rawMax > 0 ? rawMax : 4;
    if (value <= 0) {
      this.implementationStatus.set('none');
    } else if (value < max) {
      this.implementationStatus.set('partial');
    } else {
      this.implementationStatus.set('complete');
    }
    this.emitChange();
  }

  onDetailsChange(event: any) {
    this.details.set(event.target.value);
    this.emitChange();
  }

  onFilesSelected(files: FileList) {
    if (!this.detailId()) {
      this.toast.error('ไม่พบ ID สำหรับแนบหลักฐาน กรุณาลองบันทึกฉบับร่างก่อนครับ');
      return;
    }

    const userId = this.authService.getUser()?.id;
    this.isUploading = true;
    const fileArray = Array.from(files);
    this.uploadSequential(fileArray, 0, userId);
  }

  private uploadSequential(files: File[], index: number, userId?: number) {
    if (index >= files.length) {
      this.isUploading = false;
      this.toast.success('อัปโหลดไฟล์หลักฐานสำเร็จเรียบร้อยครับ! 🎉');
      this.emitChange();
      this.cdr.markForCheck();
      return;
    }

    const file = files[index];
    this.uploadService
      .uploadFile(file, 'evidence', {
        assessmentDetailId: this.detailId()!,
        userId,
      })
      .subscribe({
        next: () => {
          this.fileCount.update((c) => c + 1);
          this.uploadSequential(files, index + 1, userId);
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('❌ Upload error in card:', err);
          this.toast.error(`เกิดข้อผิดพลาดในการอัปโหลดไฟล์: ${file.name}`);
          this.isUploading = false;
          this.cdr.markForCheck();
        },
      });
  }

  onFilesCleared() {
    if (!this.detailId()) return;
    this.showClearFilesConfirm = true;
    this.cdr.markForCheck();
  }

  confirmClearFiles() {
    this.showClearFilesConfirm = false;
    if (!this.detailId()) return;

    this.isUploading = true;
    this.uploadService.getFiles().subscribe({
      next: (allFiles) => {
        const filesToDelete = allFiles.filter((f) => {
          const detailId = this.detailId();
          return f.assessment_detail_id === detailId || f.assessmentDetailId === detailId;
        });

        if (filesToDelete.length === 0) {
          this.fileCount.set(0);
          this.isUploading = false;
          this.emitChange();
          this.toast.success('ลบหลักฐานเรียบร้อยครับ');
          this.cdr.markForCheck();
          return;
        }

        this.deleteSequential(filesToDelete, 0);
      },
      error: (err) => {
        console.error('❌ Failed to fetch files for deletion', err);
        this.isUploading = false;
        this.toast.error('ไม่สามารถดึงข้อมูลไฟล์หลักฐานเพื่อลบได้');
        this.cdr.markForCheck();
      },
    });
  }

  private deleteSequential(files: any[], index: number) {
    if (index >= files.length) {
      this.fileCount.set(0);
      this.isUploading = false;
      this.emitChange();
      this.toast.success('ลบไฟล์หลักฐานทั้งหมดเรียบร้อยแล้วครับ! 🗑️');
      this.cdr.markForCheck();
      return;
    }

    const file = files[index];
    const fileId = file.evidence_file_id || file.id;
    if (fileId) {
      this.uploadService.deleteFile(fileId).subscribe({
        next: () => this.deleteSequential(files, index + 1),
        error: (err) => {
          console.error('❌ Failed to delete file:', fileId, err);
          this.deleteSequential(files, index + 1); // skip error and continue
        },
      });
    } else {
      this.deleteSequential(files, index + 1);
    }
  }

  private emitChange() {
    this.changed.emit({
      implementationStatus: this.implementationStatus(),
      score: this.score(),
      details: this.details(),
      fileCount: this.fileCount(),
      status: this.statusLabel,
    });
  }
}
