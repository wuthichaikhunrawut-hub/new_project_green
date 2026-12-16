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
  template: `
    <div
      class="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden transition-all hover:shadow-md"
    >
      <!-- Card Header -->
      <div
        class="px-5 py-4 border-b border-slate-100 flex items-start justify-between bg-slate-50/50"
      >
        <div class="flex gap-4">
          <div
            class="shrink-0 w-10 h-10 rounded-lg bg-green-600 flex items-center justify-center shadow-sm"
          >
            <span class="text-sm font-black text-white">{{ questionId() }}</span>
          </div>
          <div>
            <h3 class="text-base font-bold text-slate-900 leading-tight mb-1">{{ title() }}</h3>
            <p class="text-sm text-slate-500 leading-relaxed">{{ description() }}</p>
          </div>
        </div>
        <div class="flex flex-col items-end gap-1.5">
          <span
            class="px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
            [class]="statusClass"
          >
            {{ statusLabel }}
          </span>
          <div class="text-sm font-bold text-slate-400">
            คะแนนที่ได้: <span class="text-green-600 text-lg">{{ score() || 0 }}</span>
          </div>
        </div>
      </div>

      <!-- Card Body -->
      <div class="p-5 flex flex-col gap-6">
        <!-- Implementation Status -->
        <div class="flex flex-col gap-2">
          <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
            >สถานะการดำเนินการ</label
          >
          <div class="flex flex-wrap gap-2">
            @for (state of implementationStates; track state) {
              <button
                (click)="onStateChange(state.value)"
                class="px-4 py-2 rounded-lg border-2 text-sm font-semibold transition-all flex items-center gap-2"
                [class.border-green-600]="implementationStatus() === state.value"
                [class.bg-green-50]="implementationStatus() === state.value"
                [class.text-green-700]="implementationStatus() === state.value"
                [class.border-slate-200]="implementationStatus() !== state.value"
                [class.bg-white]="implementationStatus() !== state.value"
                [class.text-slate-500]="implementationStatus() !== state.value"
                [class.hover:border-green-200]="implementationStatus() !== state.value"
              >
                <i [class]="state.icon"></i>
                {{ state.label }}
              </button>
            }
          </div>
        </div>

        <!-- Score Selector -->
        <app-score-selector
          [score]="score()"
          [scoreType]="scoreType()"
          [allowedValues]="allowedValues()"
          [maxScore]="maxScore()"
          (scoreChange)="onScoreChange($event)"
        ></app-score-selector>

        <!-- Description Textarea -->
        <div class="flex flex-col gap-2">
          <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
            >คำอธิบาย / วิธีดำเนินการ</label
          >
          <textarea
            (input)="onDetailsChange($event)"
            [value]="details() || ''"
            rows="3"
            placeholder="โปรดระบุรายละเอียดการดำเนินการที่สอดคล้องกับหัวข้อนี้..."
            class="w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-green-500 focus:ring-4 focus:ring-green-500/10 outline-none transition-all"
          ></textarea>
        </div>

        <!-- Evidence Upload with loading spinner overlay -->
        <div class="relative">
          <app-evidence-upload
            [fileCount]="fileCount()"
            (filesSelected)="onFilesSelected($event)"
            (filesCleared)="onFilesCleared()"
          ></app-evidence-upload>

          <!-- Glassmorphic loading spinner overlay -->
          @if (isUploading) {
            <div
              class="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center gap-3 px-4 rounded-xl border border-slate-100 animate-in fade-in duration-200"
            >
              <div
                class="w-5 h-5 rounded-full border-2 border-green-200 border-t-green-600 animate-spin shrink-0"
              ></div>
              <span class="text-xs font-bold text-slate-600">กำลังประมวลผลไฟล์หลักฐาน...</span>
            </div>
          }
        </div>
      </div>

      <!-- Footer Info -->
      @if (score() === 5 && fileCount() === 0) {
        <div class="px-5 py-3 bg-amber-50 border-t border-amber-100 flex items-center gap-2">
          <i class="fa-solid fa-triangle-exclamation text-amber-500"></i>
          <span class="text-xs font-semibold text-amber-700"
            >คำเตือน: ต้องแนบหลักฐานอย่างน้อย 1 ไฟล์ สำหรับระดับคะแนนเต็ม (5)</span
          >
        </div>
      }

      <app-confirm-dialog
        [open]="showClearFilesConfirm"
        title="ยืนยันการลบไฟล์หลักฐาน"
        message="คุณแน่ใจหรือไม่ว่าต้องการลบไฟล์หลักฐานทั้งหมดในข้อนี้?"
        variant="danger"
        confirmLabel="ลบทั้งหมด"
        cancelLabel="ยกเลิก"
        (confirm)="confirmClearFiles()"
        (cancel)="showClearFilesConfirm = false"
      ></app-confirm-dialog>
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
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
  // Additive, all optional — omitted entirely by any existing caller that doesn't pass them, so
  // categories 1-6 (which never set these) keep their exact legacy score-selector UI unchanged.
  readonly scoreType = input<ScoreType | null>(null);
  readonly allowedValues = input<number[] | null>(null);
  readonly maxScore = input<number | null>(null);

  readonly changed = output<any>();

  isUploading = false;
  showClearFilesConfirm = false;

  implementationStates = [
    {
      value: 'none',
      label: 'ยังไม่มีการดำเนินการ',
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
    if (label === 'เสร็จสมบูรณ์') return 'bg-green-100 text-green-700 border border-green-200';
    if (label === 'กำลังดำเนินการ') return 'bg-amber-100 text-amber-700 border border-amber-200';
    return 'bg-slate-100 text-slate-500 border border-slate-200';
  }

  onStateChange(value: string) {
    this.implementationStatus.set(value);
    this.emitChange();
  }

  onScoreChange(value: number) {
    this.score.set(value);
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
