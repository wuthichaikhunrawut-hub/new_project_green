import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, HostListener, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UploadService } from '../../../core/services/upload.service';
import { AuthService } from '../../../core/services/auth.service';
import { GreenOfficeService } from '../../../core/services/green-office.service';
import { GeminiService } from '../../../core/services/gemini.service';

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

  files: any[] = [];

  isDragging = false;
  isUploading = false;
  pendingFile: File | null = null;
  editingFileId: number | null = null; // New: track which file is being edited
  selectedPreviewFile: any = null;
  searchTerm = '';
  selectedCategory = '';
  filterCategory = '';
  hasCategory7 = false;
  showDeleteConfirm = false;
  fileToDeleteId: number | null = null;

  ngOnInit() {
    this.loadFiles();
    this.greenOfficeService.getCriteriaList().subscribe({
      next: (criteria) => {
        this.hasCategory7 = criteria.some((c) => c.category_number === 7);
        this.cdr.markForCheck();
      },
      error: () => {
        this.hasCategory7 = false;
      },
    });
  }

  loadFiles() {
    this.uploadService.getFiles().subscribe({
      next: (res) => {
        this.files = res.map((f) => ({
          id: f.evidence_file_id || f.id,
          name: f.file_name || f.original_name || 'ไฟล์ไม่มีชื่อ',
          size: f.file_size ? (Number(f.file_size) / 1024 / 1024).toFixed(2) + ' MB' : '0 MB',
          uploadDate: f.uploaded_at
            ? new Date(f.uploaded_at).toLocaleDateString('th-TH', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })
            : 'ไม่ระบุวันที่',
          category: f.category || 'หมวดที่ยังไม่ระบุ',
          status: 'pending',
          url: f.file_url,
        }));
        this.cdr.markForCheck();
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

      // If category filter is empty, always match category
      const categoryMatch = !this.filterCategory || f.category === this.filterCategory;

      return nameMatch && categoryMatch;
    });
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
      this.pendingFile = event.dataTransfer.files[0];
    }
  }

  triggerFileInput() {
    document.getElementById('fileInput')?.click();
  }

  onFileSelect(event: any) {
    if (event.target.files?.length) {
      this.pendingFile = event.target.files[0];
      // Reset input
      event.target.value = '';
    }
  }

  removePendingFile() {
    this.pendingFile = null;
  }

  confirmUpload() {
    if (!this.pendingFile) return;
    this.handleUpload(this.pendingFile, this.selectedCategory);
  }

  handleUpload(file: File, category?: string) {
    this.isUploading = true;
    const userId = this.authService.getUser()?.id;

    this.uploadService.uploadFile(file, 'evidence', { userId, category }).subscribe({
      next: (res) => {
        const newFile = {
          id: res.id,
          name: res.file_name,
          size: (file.size / 1024 / 1024).toFixed(2) + ' MB',
          uploadDate: new Date(res.uploaded_at).toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
          category: this.selectedCategory || 'หมวดที่ยังไม่ระบุ',
          status: 'pending',
          url: res.file_url,
          rawFile: file, // Add rawFile for AI validation
        };
        this.files.unshift(newFile);
        this.isUploading = false;
        this.pendingFile = null; // Clear after success
        this.cdr.markForCheck(); // Force UI update
        this.toast.success('อัปโหลดไฟล์สำเร็จ!');

        // Auto-validate if category is known
        if (newFile.category !== 'หมวดที่ยังไม่ระบุ') {
          this.validateFile(newFile);
        }
      },
      error: (err) => {
        console.error('Upload error:', err);
        this.isUploading = false;
        this.cdr.markForCheck();
        this.toast.error('เกิดข้อผิดพลาดในการอัปโหลดไฟล์');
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
    this.cdr.markForCheck();

    this.geminiService.validateEvidence(fileObj.rawFile, fileObj.category).subscribe({
      next: (res: any) => {
        fileObj.isValidating = false;
        fileObj.aiResult = res;
        this.cdr.markForCheck();
        if (res.isValid) {
          this.toast.success('เอกสารผ่านการตรวจสอบเบื้องต้นจาก AI!');
        } else {
          this.toast.error('พบข้อสังเกตในเอกสาร กรุณาตรวจสอบอีกครั้ง');
        }
      },
      error: (err: any) => {
        console.error('AI validation error:', err);
        fileObj.isValidating = false;
        this.cdr.markForCheck();
        this.toast.error('การตรวจสอบด้วย AI ล้มเหลว');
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
    this.cdr.markForCheck();

    this.uploadService.deleteFile(id).subscribe({
      next: () => {
        this.files = this.files.filter((f) => f.id !== id);
        this.isUploading = false;
        this.cdr.markForCheck();
        this.toast.success('ลบไฟล์เรียบร้อยแล้วครับ!');
      },
      error: (err) => {
        console.error('Delete error:', err);
        this.isUploading = false;
        this.cdr.markForCheck();
        this.toast.error('เกิดข้อผิดพลาดในการลบไฟล์');
      },
    });
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.isUploading) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  cancelDelete() {
    if (this.isUploading) return;
    this.showDeleteConfirm = false;
    this.fileToDeleteId = null;
  }

  openPreview(file: any) {
    if (file.url) {
      this.selectedPreviewFile = file;
    } else {
      this.toast.error('ไม่พบ URL สำหรับเปิดไฟล์นี้ครับ');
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

  startEdit(file: any) {
    this.editingFileId = file.id;
  }

  cancelEdit() {
    this.editingFileId = null;
  }

  updateCategory(file: any, newCategory: string) {
    if (!newCategory) return;
    this.isUploading = true;
    this.uploadService.updateFileCategory(file.id, newCategory).subscribe({
      next: () => {
        file.category = newCategory;
        this.editingFileId = null;
        this.isUploading = false;
        this.cdr.markForCheck(); // Force UI update
        this.toast.success('อัปเดตหมวดหมู่เรียบร้อยครับ! 😊');
      },
      error: (err) => {
        console.error('Update error:', err);
        this.isUploading = false;
        this.cdr.markForCheck();
        this.toast.error('เกิดข้อผิดพลาดในการอัปเดตหมวดหมู่');
      },
    });
  }

  closePreview() {
    this.selectedPreviewFile = null;
  }
}
