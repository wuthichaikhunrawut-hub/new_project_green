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
      class="card border-0 shadow-sm rounded-4 overflow-hidden transition-all"
    >
      <!-- Card Header (No-wrap right badges) -->
      <div
        class="px-4 py-3.5 border-bottom d-flex flex-wrap flex-sm-nowrap align-items-start justify-content-between gap-3 bg-slate-50/70"
      >
        <div class="d-flex gap-3 min-w-0 flex-grow-1">
          <div
            class="shrink-0 px-2.5 h-9 rounded-3 bg-emerald-600 d-flex align-items-center justify-content-center shadow-sm"
            style="min-width: 44px"
          >
            <span class="text-xs fw-bold text-white whitespace-nowrap tabular-nums">{{ questionId() }}</span>
          </div>
          <div class="min-w-0">
            <h3 class="text-base fw-bold text-slate-900 leading-snug mb-1">{{ title() }}</h3>
            @if (description()) {
              <p class="text-xs text-slate-500 leading-relaxed mb-0">{{ description() }}</p>
            }
          </div>
        </div>

        <div class="d-flex flex-sm-column align-items-center align-items-sm-end gap-2 shrink-0">
          <span
            class="px-3 py-1 rounded-pill text-xs fw-bold whitespace-nowrap"
            [class]="statusClass"
          >
            {{ statusLabel }}
          </span>
          <div class="text-xs fw-semibold text-slate-500 whitespace-nowrap tabular-nums">
            คะแนนที่ได้:
            <span class="text-emerald-700 fw-bold fs-6 ms-0.5">{{ score() || 0 }}</span>
            <span class="text-slate-400">/5</span>
          </div>
        </div>
      </div>

      <!-- Card Body -->
      <div class="p-4 flex flex-col gap-4">
        <!-- Row 1: Balanced 2-Column Controls (Status + Score Side-by-Side) -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-end">
          <!-- Implementation Status -->
          <div class="xl:col-span-7 flex flex-col gap-2">
            <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
              >สถานะการดำเนินการ</label
            >
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              @for (state of implementationStates; track state) {
                <button
                  type="button"
                  (click)="onStateChange(state.value)"
                  class="px-3 h-10 rounded-lg border-2 text-xs font-semibold transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
                  [class.border-emerald-600]="implementationStatus() === state.value"
                  [class.bg-emerald-50]="implementationStatus() === state.value"
                  [class.text-emerald-700]="implementationStatus() === state.value"
                  [class.border-slate-200]="implementationStatus() !== state.value"
                  [class.bg-white]="implementationStatus() !== state.value"
                  [class.text-slate-600]="implementationStatus() !== state.value"
                  [class.hover:border-emerald-200]="implementationStatus() !== state.value"
                >
                  <i [class]="state.icon"></i>
                  <span>{{ state.label }}</span>
                </button>
              }
            </div>
          </div>

          <!-- Score Selector -->
          <div class="xl:col-span-5">
            <app-score-selector
              [score]="score()"
              [scoreType]="scoreType()"
              [allowedValues]="allowedValues()"
              [maxScore]="maxScore()"
              (scoreChange)="onScoreChange($event)"
            ></app-score-selector>
          </div>
        </div>

        <!-- Row 2: Description Textarea -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
            >คำอธิบาย / วิธีดำเนินการ</label
          >
          <textarea
            (input)="onDetailsChange($event)"
            [value]="details() || ''"
            rows="2"
            placeholder="โปรดระบุรายละเอียดการดำเนินการที่สอดคล้องกับหัวข้อนี้..."
            class="w-full rounded-lg border border-slate-200 p-3 text-sm focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 outline-none transition-all"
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
                class="w-5 h-5 rounded-full border-2 border-emerald-200 border-t-emerald-600 animate-spin shrink-0"
              ></div>
              <span class="text-xs font-bold text-slate-600">กำลังประมวลผลไฟล์หลักฐาน...</span>
            </div>
          }
        </div>
      </div>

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

  // Must mirror onScoreChange's own none/partial/complete thresholds exactly — this previously
  // used "score !== null && status !== 'none' => complete" which marked anything short of
  // maxScore "complete" the moment a status button was touched (e.g. 7.1 score=10 of 40).
  get statusLabel(): string {
    const score = this.score();
    const implementationStatus = this.implementationStatus();
    const max =
      this.maxScore() ?? (this.scoreType() === 'LEVEL_0_5' || this.scoreType() === null ? 4 : null);
    if (score !== null && score > 0 && max != null && score >= max) return 'เสร็จสมบูรณ์';
    if ((score !== null && score > 0) || implementationStatus !== 'none' || this.details()) {
      return 'กำลังดำเนินการ';
    }
    return 'ยังไม่เริ่ม';
  }

  get statusClass(): string {
    const label = this.statusLabel;
    if (label === 'เสร็จสมบูรณ์') return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
    if (label === 'กำลังดำเนินการ') return 'bg-amber-100 text-amber-700 border border-amber-200';
    return 'bg-slate-100 text-slate-500 border border-slate-200';
  }

  // LEVEL_0_5 (categories 1-6, max_score=4) auto-sets a score when a status button is clicked,
  // matching the legacy 0-5 button UI's behavior exactly (max=4 here reduces to the old
  // hardcoded 0/2/4 thresholds). NUMERIC_MAX/ACTIVITY_PICK (7.1/7.2.x) never auto-set the score
  // from these buttons — the real score there comes from a numeric input or the activity picker,
  // not a coarse 3-state button, so forcing it to a fixed value would silently corrupt it.
  onStateChange(value: string) {
    this.implementationStatus.set(value);
    if (this.scoreType() === 'LEVEL_0_5' || this.scoreType() === null) {
      const max = this.maxScore() ?? 4;
      const current = this.score();
      if (value === 'none') {
        this.score.set(0);
      } else if (value === 'partial') {
        if (current === null || current <= 0 || current >= max) {
          this.score.set(2);
        }
      } else if (value === 'complete') {
        if (current === null || current < max) {
          this.score.set(max);
        }
      }
    }
    this.emitChange();
  }

  onScoreChange(value: number) {
    this.score.set(value);
    const max =
      this.maxScore() ?? (this.scoreType() === 'LEVEL_0_5' || this.scoreType() === null ? 4 : null);
    if (value === null || value <= 0) {
      this.implementationStatus.set('none');
    } else if (max != null && value >= max) {
      this.implementationStatus.set('complete');
    } else {
      // No known max (shouldn't normally happen — see form.ts's max_score warning) — treat any
      // positive score as in-progress rather than guessing it's done.
      this.implementationStatus.set('partial');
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
