import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';

import { ToastService } from '../../../../core/services/toast.service';

@Component({
  selector: 'app-evidence-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  template: `
    <div class="flex flex-col gap-2">
      <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
        >แนบหลักฐาน (PDF, รูปภาพ)</label
      >
      <div class="flex items-center gap-3">
        <label [class.cursor-pointer]="!disabled()" [class.cursor-not-allowed]="disabled()" [class.opacity-50]="disabled()">
          <input
            type="file"
            [disabled]="disabled()"
            (change)="onFileSelected($event)"
            multiple
            accept=".pdf,.jpg,.jpeg,.png"
            class="sr-only"
          />
          <span
            class="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-sm font-semibold transition-colors"
          >
            <i class="fa-solid fa-cloud-arrow-up"></i>
            เพิ่มไฟล์
          </span>
        </label>

        @if (fileCount() > 0) {
          <div
            class="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 border border-emerald-200 rounded-lg"
          >
            <i class="fa-solid fa-file-circle-check text-emerald-600 text-sm"></i>
            <span class="text-sm font-bold text-emerald-700">{{ fileCount() }} ไฟล์ที่แนบแล้ว</span>
            @if (allowClear()) {
              <button
                type="button"
                (click)="clearFiles()"
                class="ml-1 text-slate-400 hover:text-red-500 transition-colors"
                title="ลบไฟล์ทั้งหมดในข้อนี้"
              >
                <i class="fa-solid fa-circle-xmark"></i>
              </button>
            }
          </div>
        }

        @if (fileCount() === 0) {
          <span class="text-sm text-slate-400 italic">ยังไม่มีการแนบไฟล์</span>
        }
      </div>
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
export class EvidenceUploadComponent {
  private toast = inject(ToastService);

  readonly fileCount = input<number>(0);
  readonly allowClear = input<boolean>(true);
  readonly disabled = input<boolean>(false);
  readonly filesSelected = output<FileList>();
  readonly filesCleared = output<void>();

  onFileSelected(event: any) {
    if (this.disabled()) return;
    const files: FileList = event.target.files;
    if (files.length > 0) {
      const allowedExtensions = ['pdf', 'jpg', 'jpeg', 'png'];
      const invalidFiles = Array.from(files).filter((file) => {
        const ext = file.name.split('.').pop()?.toLowerCase() || '';
        return !allowedExtensions.includes(ext);
      });

      if (invalidFiles.length > 0) {
        this.toast.error('รองรับเฉพาะไฟล์ PDF, JPG, JPEG และ PNG เท่านั้น');
        event.target.value = ''; // Reset file input
        return;
      }

      this.filesSelected.emit(files);
    }
  }

  clearFiles() {
    this.filesCleared.emit();
  }
}
