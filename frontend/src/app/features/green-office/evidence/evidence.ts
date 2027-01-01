import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { timeout } from 'rxjs';
import { UploadService } from '../../../core/services/upload.service';
import { AuthService } from '../../../core/services/auth.service';
import { GreenOfficeService } from '../../../core/services/green-office.service';
import { GeminiService } from '../../../core/services/gemini.service';
import { UserSubscriptionsService } from '../../../core/services/user-subscriptions.service';

import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';

@Component({
  selector: 'app-green-office-evidence',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent],
  templateUrl: './evidence.html',
  styleUrl: './evidence.css',
})
export class GreenOfficeEvidenceComponent implements OnInit {
  private toast = inject(ToastService);

  private uploadService = inject(UploadService);
  private authService = inject(AuthService);
  private greenOfficeService = inject(GreenOfficeService);
  private cdr = inject(ChangeDetectorRef);
  private geminiService = inject(GeminiService);
  private userSubService = inject(UserSubscriptionsService);
  canAutoValidateAi = false;

  files: any[] = [];

  isDragging = false;
  isUploading = false;
  pendingFile: File | null = null;
  editingFileId: number | null = null;
  editingFile: any = null;
  editFileName = '';
  editFileExt = '';
  editCategory = '';
  selectedPreviewFile: any = null;
  searchTerm = '';
  selectedCategory = '';
  filterCategory = '';
  viewMode: 'list' | 'grid' = 'list';
  hasCategory7 = false;
  showDeleteConfirm = false;
  fileToDeleteId: number | null = null;
  showDuplicateConfirm = false;
  duplicateSuggestedName = '';
  duplicateMessage = '';
  showUnsavedConfirm = false;

  ngOnInit() {
    this.loadFiles();
    this.greenOfficeService.getCriteriaList().subscribe({
      next: (criteria) => {
        this.hasCategory7 = criteria.some((c) => c.category_number === 7);
        this.cdr.detectChanges();
      },
      error: () => {
        this.hasCategory7 = false;
      },
    });
    this.userSubService.getMySubscription().subscribe({
      next: (sub) => {
        const planName = String(sub?.plan?.name || sub?.plan_name || '').toLowerCase();
        this.canAutoValidateAi = !!sub && planName !== '' && !planName.includes('free');
      },
      error: () => {
        this.canAutoValidateAi = false;
      },
    });
  }

  loadFiles() {
    this.uploadService.getFiles().subscribe({
      next: (res) => {
        this.files = res.map((f) => ({
          id: f.evidence_file_id || f.id,
          name: f.file_name || f.original_name || 'ไฟล์ไม่มีชื่อ',
          size: this.formatFileSize(Number(f.file_size || 0)),
          uploadDate: f.uploaded_at
            ? this.formatUploadDate(f.uploaded_at)
            : 'ไม่ระบุวันที่',
          category: f.category || 'หมวดที่ยังไม่ระบุ',
          status: 'pending',
          url: f.file_url,
        }));
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('❌ Failed to load files:', err);
      },
    });
  }

  get filteredFiles() {
    if (!this.files || this.files.length === 0) return [];

    return this.files.filter((f) => {
      // If search term is empty, always match name
      const search = this.searchTerm ? this.searchTerm.toLowerCase().trim() : '';
      const nameMatch = !search || (f.name && f.name.toLowerCase().includes(search));

      // Match either exact category or prefix (e.g. 'หมวดที่ 1' matches 'หมวดที่ 1 นโยบายและการวางแผน')
      const cat = String(f.category || '');
      const categoryMatch =
        !this.filterCategory ||
        cat === this.filterCategory ||
        cat.startsWith(this.filterCategory + ' ');

      return nameMatch && categoryMatch;
    });
  }

  get categoryFolders(): Array<{ key: string; shortName: string; fullName: string; count: number }> {
    const defs = [
      { key: 'หมวดที่ 1', shortName: 'หมวด 1', fullName: 'หมวดที่ 1 การกำหนดนโยบายและการวางแผน' },
      { key: 'หมวดที่ 2', shortName: 'หมวด 2', fullName: 'หมวดที่ 2 การสื่อสารและสร้างจิตสำนึก' },
      { key: 'หมวดที่ 3', shortName: 'หมวด 3', fullName: 'หมวดที่ 3 การใช้ทรัพยากรและพลังงาน' },
      { key: 'หมวดที่ 4', shortName: 'หมวด 4', fullName: 'หมวดที่ 4 การจัดการของเสีย' },
      { key: 'หมวดที่ 5', shortName: 'หมวด 5', fullName: 'หมวดที่ 5 สภาพแวดล้อมและความปลอดภัย' },
      { key: 'หมวดที่ 6', shortName: 'หมวด 6', fullName: 'หมวดที่ 6 การจัดซื้อจัดจ้างที่เป็นมิตรกับสิ่งแวดล้อม' },
    ];
    if (this.hasCategory7) {
      defs.push({
        key: 'หมวดที่ 7',
        shortName: 'หมวด 7',
        fullName: 'หมวดที่ 7 การดำเนินงานเพื่อความต่อเนื่อง',
      });
    }
    return defs.map((d) => ({
      ...d,
      count: this.files.filter((f) => {
        const cat = String(f.category || '');
        return cat === d.key || cat.startsWith(d.key + ' ');
      }).length,
    }));
  }

  get activeFolderFullName(): string {
    if (!this.filterCategory) return '';
    return (
      this.categoryFolders.find((f) => f.key === this.filterCategory)?.fullName ||
      this.filterCategory
    );
  }

  selectFolder(categoryKey: string) {
    this.filterCategory = this.filterCategory === categoryKey ? '' : categoryKey;
    this.cdr.markForCheck();
  }

  getShortCategoryLabel(category: string): string {
    const match = String(category || '').match(/หมวดที่\s*\d+/);
    return match ? match[0] : category || 'ไม่ระบุหมวด';
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    this.isDragging = true;
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    this.isDragging = false;
    if (event.dataTransfer?.files?.length) {
      this.setPendingFile(event.dataTransfer.files[0]);
    }
  }

  triggerFileInput() {
    document.getElementById('fileInput')?.click();
  }

  onFileSelect(event: any) {
    if (event.target.files?.length) {
      this.setPendingFile(event.target.files[0]);
      // Reset input
      event.target.value = '';
    }
  }

  private setPendingFile(file: File) {
    const allowedExtensions = ['.pdf', '.jpg', '.jpeg', '.png'];
    const lowerName = (file.name || '').toLowerCase();
    const isAllowed = allowedExtensions.some((ext) => lowerName.endsWith(ext));
    if (!isAllowed) {
      this.toast.warning('รองรับเฉพาะไฟล์ PDF, JPG, JPEG หรือ PNG เท่านั้น');
      this.cdr.detectChanges();
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      this.toast.warning('ขนาดไฟล์เกิน 10 MB กรุณาเลือกไฟล์ที่ขนาดเล็กลง');
      this.cdr.detectChanges();
      return;
    }
    this.pendingFile = file;
    this.cdr.detectChanges();
  }

  removePendingFile() {
    this.pendingFile = null;
    this.cdr.detectChanges();
  }

  confirmUpload() {
    if (!this.pendingFile) return;
    const category = this.selectedCategory || 'หมวดที่ยังไม่ระบุ';
    const baseName = this.pendingFile.name;
    const existsInSameCategory = this.files.some(
      (f) =>
        f.category === category &&
        f.name &&
        f.name.toLowerCase() === baseName.toLowerCase(),
    );

    if (existsInSameCategory) {
      this.duplicateSuggestedName = this.buildNextVersionName(baseName, category);
      this.duplicateMessage = `พบไฟล์ชื่อ "${baseName}" อยู่ใน ${category} แล้ว หากเป็นไฟล์ฉบับแก้ไข ระบบจะบันทึกเพิ่มเป็นชื่อ "${this.duplicateSuggestedName}" โดยไม่ทับไฟล์เดิม ต้องการอัปโหลดต่อหรือไม่?`;
      this.showDuplicateConfirm = true;
      this.cdr.detectChanges();
      return;
    }

    this.handleUpload(this.pendingFile, this.selectedCategory);
  }

  confirmDuplicateUpload() {
    if (!this.pendingFile) {
      this.cancelDuplicateUpload();
      return;
    }
    const renamedFile = new File([this.pendingFile], this.duplicateSuggestedName, {
      type: this.pendingFile.type,
      lastModified: this.pendingFile.lastModified,
    });
    this.showDuplicateConfirm = false;
    this.duplicateSuggestedName = '';
    this.duplicateMessage = '';
    this.handleUpload(renamedFile, this.selectedCategory);
  }

  cancelDuplicateUpload() {
    this.showDuplicateConfirm = false;
    this.duplicateSuggestedName = '';
    this.duplicateMessage = '';
    this.cdr.detectChanges();
  }

  private buildNextVersionName(originalName: string, category: string): string {
    const lastDot = originalName.lastIndexOf('.');
    const stem = lastDot > 0 ? originalName.slice(0, lastDot) : originalName;
    const ext = lastDot > 0 ? originalName.slice(lastDot) : '';
    // Strip existing " (vN)" suffix if present
    const cleanStem = stem.replace(/\s*\(v\d+\)$/i, '');
    const existingLower = new Set(
      this.files
        .filter((f) => f.category === category && f.name)
        .map((f) => f.name.toLowerCase()),
    );

    let version = 2;
    while (existingLower.has(`${cleanStem} (v${version})${ext}`.toLowerCase())) {
      version++;
    }
    return `${cleanStem} (v${version})${ext}`;
  }

  private formatUploadDate(dateValue: string | Date): string {
    const d = new Date(dateValue);
    if (isNaN(d.getTime())) return 'ไม่ระบุวันที่';
    const datePart = d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart} ${timePart}`;
  }

  handleUpload(file: File, category?: string) {
    this.isUploading = true;
    const userId = this.authService.getUser()?.id;

    this.uploadService.uploadFile(file, 'evidence', { userId, category }).subscribe({
      next: (res) => {
        const newFile = {
          id: res.id,
          name: res.file_name,
          size: this.formatFileSize(file.size),
          uploadDate: this.formatUploadDate(res.uploaded_at || new Date()),
          category: this.selectedCategory || 'หมวดที่ยังไม่ระบุ',
          status: 'pending',
          url: res.file_url,
          rawFile: file, // Add rawFile for AI validation
        };
        this.files.unshift(newFile);
        this.isUploading = false;
        this.pendingFile = null; // Clear after success
        this.cdr.detectChanges(); // Force UI update
        this.toast.success('อัปโหลดไฟล์สำเร็จ!');

        // Auto-validate only when category is known and plan allows AI validation
        if (this.canAutoValidateAi && newFile.category !== 'หมวดที่ยังไม่ระบุ') {
          this.validateFile(newFile);
        }
      },
      error: (err) => {
        console.error('Upload error:', err);
        this.isUploading = false;
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
        this.cdr.detectChanges();
      },
    });
  }

  validateFile(fileObj: any) {
    if (!fileObj.category || fileObj.category === 'หมวดที่ยังไม่ระบุ') {
      this.toast.error('กรุณาระบุหมวดหมู่ก่อนทำการตรวจสอบด้วย AI');
      return;
    }

    if (!fileObj.rawFile) {
      this.toast.error('ไม่สามารถตรวจสอบไฟล์เดิมได้ในขณะนี้ กรุณาอัปโหลดใหม่เพื่อตรวจสอบ');
      return;
    }

    fileObj.isValidating = true;
    fileObj.aiResult = null;
    this.cdr.detectChanges();

    this.geminiService
      .validateEvidence(fileObj.rawFile, fileObj.category)
      .pipe(timeout(25000))
      .subscribe({
        next: (res: any) => {
          fileObj.isValidating = false;
          fileObj.aiResult = res;
          this.cdr.detectChanges();
          if (res.isValid) {
            this.toast.success('เอกสารผ่านการตรวจสอบเบื้องต้นจาก AI!');
          } else {
            this.toast.warning('พบข้อสังเกตในเอกสาร กรุณาตรวจสอบอีกครั้ง');
          }
        },
        error: (err: any) => {
          console.error('AI validation error:', err);
          fileObj.isValidating = false;
          this.cdr.detectChanges();
          if (err?.name === 'TimeoutError') {
            this.toast.warning('AI ตรวจสอบเอกสารเกินเวลา (25 วินาที) กรุณาลองใหม่ภายหลัง');
          } else if (err?.status === 403) {
            this.toast.warning(
              err?.error?.message || 'แพ็กเกจปัจจุบันไม่รองรับการตรวจสอบเอกสารด้วย AI',
            );
          } else {
            this.toast.error('การตรวจสอบด้วย AI ล้มเหลว');
          }
        },
      });
  }

  deleteFile(id: number, event?: Event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    this.fileToDeleteId = id;
    this.showDeleteConfirm = true;
  }

  confirmDelete() {
    if (this.fileToDeleteId === null) return;
    const id = this.fileToDeleteId;
    this.showDeleteConfirm = false;
    this.fileToDeleteId = null;

    this.isUploading = true;
    this.cdr.detectChanges();

    this.uploadService.deleteFile(id).subscribe({
      next: () => {
        this.files = this.files.filter((f) => f.id !== id);
        this.isUploading = false;
        this.cdr.detectChanges();
        this.toast.success('ลบไฟล์เรียบร้อยแล้ว');
      },
      error: (err) => {
        console.error('Delete error:', err);
        this.isUploading = false;
        this.toast.error('เกิดข้อผิดพลาดในการลบไฟล์');
        this.cdr.detectChanges();
      },
    });
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.fileToDeleteId = null;
  }

  openPreview(file: any) {
    if (file?.url) {
      window.open(file.url, '_blank', 'noopener,noreferrer');
    } else {
      this.toast.error('ไม่พบลิงก์สำหรับเปิดไฟล์นี้');
    }
  }

  downloadFile(file: any) {
    if (!file || !file.url) {
      this.toast.error('ไม่พบไฟล์ดาวน์โหลด');
      return;
    }
    const link = document.createElement('a');
    link.href = file.url;
    link.target = '_blank';
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  formatFileSize(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 KB';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
  }

  get hasEditChanged(): boolean {
    if (!this.editingFile) return false;
    const trimmedName = (this.editFileName || '').trim();
    const fullNewName = `${trimmedName}${this.editFileExt}`;
    return (
      trimmedName.length > 0 &&
      (fullNewName !== (this.editingFile.name || '') ||
        this.editCategory !== (this.editingFile.category || ''))
    );
  }

  startEdit(file: any) {
    this.editingFileId = file.id;
    this.editingFile = file;
    const rawName = file.name || '';
    const lastDot = rawName.lastIndexOf('.');
    if (lastDot > 0) {
      this.editFileName = rawName.slice(0, lastDot);
      this.editFileExt = rawName.slice(lastDot);
    } else {
      this.editFileName = rawName;
      this.editFileExt = '';
    }
    this.editCategory = file.category || 'หมวดที่ 1';
    this.cdr.detectChanges();
  }

  requestCloseEdit() {
    if (this.hasEditChanged) {
      this.showUnsavedConfirm = true;
      this.cdr.detectChanges();
      return;
    }
    this.cancelEdit();
  }

  confirmDiscardEdit() {
    this.showUnsavedConfirm = false;
    this.cancelEdit();
  }

  cancelDiscardEdit() {
    this.showUnsavedConfirm = false;
    this.cdr.detectChanges();
  }

  cancelEdit() {
    this.editingFileId = null;
    this.editingFile = null;
    this.editFileName = '';
    this.editFileExt = '';
    this.editCategory = '';
    this.cdr.detectChanges();
  }

  saveEdit(file: any) {
    const trimmedStem = (this.editFileName || '').trim();
    if (!trimmedStem) {
      this.toast.error('กรุณาระบุชื่อไฟล์');
      return;
    }
    if (!this.editCategory) {
      this.toast.error('กรุณาเลือกหมวดหมู่');
      return;
    }
    const finalName =
      this.editFileExt && !trimmedStem.toLowerCase().endsWith(this.editFileExt.toLowerCase())
        ? `${trimmedStem}${this.editFileExt}`
        : trimmedStem;
    this.isUploading = true;
    this.uploadService
      .updateFile(file.id, { file_name: finalName, category: this.editCategory })
      .subscribe({
        next: (updated: any) => {
          file.name = updated?.file_name || finalName;
          file.category = updated?.category || this.editCategory;
          this.cancelEdit();
          this.isUploading = false;
          this.cdr.detectChanges();
          this.toast.success('อัปเดตข้อมูลไฟล์เรียบร้อยแล้ว');
        },
        error: (err) => {
          console.error('Update error:', err);
          this.isUploading = false;
          this.cdr.detectChanges();
          this.toast.error('เกิดข้อผิดพลาดในการอัปเดตข้อมูลไฟล์');
        },
      });
  }

  get canDeleteOrgData(): boolean {
    const r = String(this.authService.getUser()?.role || '')
      .trim()
      .toUpperCase()
      .split(' ')
      .join('_');
    return r === 'ORG_ADMIN' || r === 'ORGANIZATION_ADMIN' || r === 'SYSTEM_ADMIN';
  }

  closePreview() {
    this.selectedPreviewFile = null;
  }

  @HostListener('window:keydown.escape')
  onEscapeKey() {
    if (this.editingFile) {
      this.requestCloseEdit();
      this.cdr.markForCheck();
    }
  }
}
