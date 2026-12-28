import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, formatDate } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';
import { UploadService } from '../../../core/services/upload.service';
import { AssessorAssignmentItem } from '../../../core/models/assessor.model';
import { openPdfBlob } from '../../../core/utils/pdf-download';

/** YYYY-MM-DD of an instant in Thai time (UTC+7, no DST), for an <input type="date">. */
export function toThaiDateInput(value: string): string {
  return formatDate(value, 'yyyy-MM-dd', 'en-US', '+0700');
}

@Component({
  selector: 'app-assessor-history',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './history.html',
  styleUrl: './history.css',
})
export class AssessorHistoryComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly uploadService = inject(UploadService);

  history: AssessorAssignmentItem[] = [];
  isLoading = true;
  isDownloadingPdf = false;

  // Certificate Modal
  isCertModalOpen = false;
  certModalItem: AssessorAssignmentItem | null = null;
  certNo = '';
  issuedAt = '';
  expiredAt = '';
  certFileUrl = '';
  uploadedFileName = '';
  isUploading = false;
  isSavingCert = false;

  // Filters
  searchTerm = '';
  statusFilter = '';
  yearFilter = '';
  sortBy: 'date_desc' | 'date_asc' | 'score_desc' | 'score_asc' = 'date_desc';

  // Stats
  get totalApproved(): number {
    return this.history.filter((h) => h.status === 'APPROVED').length;
  }
  get totalRejected(): number {
    return this.history.filter((h) => h.status === 'REJECTED').length;
  }
  get avgScore(): number {
    const scored = this.history.filter((h) => h.totalScore > 0);
    if (!scored.length) return 0;
    return Math.round(scored.reduce((s, h) => s + h.totalScore, 0) / scored.length);
  }
  get availableYears(): number[] {
    return Array.from(new Set(this.history.map((h) => h.assessmentYear))).sort((a, b) => b - a);
  }

  get filteredHistory(): AssessorAssignmentItem[] {
    let items = this.history.filter((item) => {
      const matchSearch =
        !this.searchTerm || item.orgName.toLowerCase().includes(this.searchTerm.toLowerCase());
      const matchStatus = !this.statusFilter || item.status === this.statusFilter;
      const matchYear = !this.yearFilter || String(item.assessmentYear) === this.yearFilter;
      return matchSearch && matchStatus && matchYear;
    });

    switch (this.sortBy) {
      case 'date_asc':
        items = items
          .slice()
          .sort(
            (a, b) =>
              new Date(a.submittedAt ?? 0).getTime() - new Date(b.submittedAt ?? 0).getTime(),
          );
        break;
      case 'date_desc':
        items = items
          .slice()
          .sort(
            (a, b) =>
              new Date(b.submittedAt ?? 0).getTime() - new Date(a.submittedAt ?? 0).getTime(),
          );
        break;
      case 'score_desc':
        items = items.slice().sort((a, b) => b.totalScore - a.totalScore);
        break;
      case 'score_asc':
        items = items.slice().sort((a, b) => a.totalScore - b.totalScore);
        break;
    }
    return items;
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.assessorService.getHistory().subscribe({
      next: (data) => {
        this.history = data;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('โหลดประวัติไม่สำเร็จ');
        this.cdr.detectChanges();
      },
    });
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
    this.yearFilter = '';
  }

  printReport(item: AssessorAssignmentItem): void {
    const url = `/assessor/report/${item.id}?print=true`;
    window.open(url, '_blank');
  }

  exportPdf(): void {
    if (this.isDownloadingPdf) return;
    this.isDownloadingPdf = true;
    this.assessorService.downloadHistoryPdf().subscribe({
      next: (blob) => {
        openPdfBlob(blob);
        this.isDownloadingPdf = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.toast.error('สร้างรายงาน PDF ไม่สำเร็จ');
        this.isDownloadingPdf = false;
        this.cdr.detectChanges();
      },
    });
  }

  exportCsv(): void {
    const rows = [
      [
        'ลำดับ',
        'ชื่อองค์กร',
        'ปีประเมิน',
        'สถานะ',
        'คะแนนรวม',
        'ระดับการรับรอง',
        'Carbon รวม (tCO₂e)',
      ],
      ...this.filteredHistory.map((h, i) => [
        String(i + 1),
        h.orgName,
        String(this.formatYearBE(h.assessmentYear)),
        this.statusLabel(h.status),
        String(h.totalScore),
        this.certLevel(h.totalScore),
        String(this.toTonnes(h.carbonSummary?.totalEmission).toFixed(2)),
      ]),
    ];

    if (typeof document === 'undefined' || typeof URL === 'undefined') return;
    const escapeCsvCell = (raw: string) => {
      const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
      return `"${safe.replace(/"/g, '""')}"`;
    };
    const csv = rows.map((r) => r.map((c) => escapeCsvCell(String(c ?? ''))).join(',')).join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `assessor-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      APPROVED: 'อนุมัติแล้ว',
      REJECTED: 'ปฏิเสธ',
      REVISION_REQUESTED: 'รอแก้ไข',
    };
    return map[status] ?? status;
  }

  statusClass(status: string): string {
    const map: Record<string, string> = {
      APPROVED: 'badge-approved',
      REJECTED: 'badge-rejected',
      REVISION_REQUESTED: 'badge-revision',
    };
    return map[status] ?? '';
  }

  // Thresholds match AssessorService.resolveCertificationLevel / CategoryScoring — a stale
  // 90/70/50 set was found duplicated here independently and disagreed with the rest of the app.
  certLevel(score: number): string {
    if (score >= 90) return 'ระดับทอง';
    if (score >= 80) return 'ระดับเงิน';
    if (score >= 60) return 'ระดับทองแดง';
    if (score > 0) return 'ไม่ผ่านเกณฑ์';
    return '-';
  }

  certEmoji(score: number): string {
    if (score >= 90) return '🥇';
    if (score >= 80) return '🥈';
    if (score >= 60) return '🥉';
    if (score > 0) return '❌';
    return '—';
  }

  toTonnes(kg?: number | null): number {
    return (Number(kg) || 0) / 1000;
  }

  formatYearBE(year?: number | null): number {
    const y = Number(year) || new Date().getFullYear();
    return y < 2400 ? y + 543 : y;
  }

  certClass(score: number): string {
    if (score >= 90) return 'cert-gold';
    if (score >= 80) return 'cert-silver';
    if (score >= 60) return 'cert-bronze';
    return 'cert-none';
  }

  formatDate(dateStr: string | null): string {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  openCertModal(item: AssessorAssignmentItem): void {
    this.certModalItem = item;
    this.certNo = '';
    this.issuedAt = '';
    this.expiredAt = '';
    this.certFileUrl = '';
    this.uploadedFileName = '';
    this.isCertModalOpen = true;

    // Load existing certificate details
    this.assessorService.getAssessment(item.id).subscribe({
      next: (fullAssessment) => {
        if (fullAssessment.certificates && fullAssessment.certificates.length > 0) {
          const cert = fullAssessment.certificates[0];
          this.certNo = cert.certificate_no || '';
          this.certFileUrl = cert.certificate_url || '';
          if (cert.certificate_url) {
            const parts = cert.certificate_url.split('/');
            this.uploadedFileName = parts[parts.length - 1];
          }

          // The backend stores a picked day as 00:00 Asia/Bangkok (e.g. 2026-12-23 →
          // 2026-12-22T17:00:00Z). toISOString() reads that back in UTC and showed the day
          // before, so format it in Thai time for the <input type="date">.
          if (cert.issued_at) {
            this.issuedAt = toThaiDateInput(cert.issued_at);
          }
          if (cert.expired_at) {
            this.expiredAt = toThaiDateInput(cert.expired_at);
          }
          this.cdr.detectChanges();
        }
      },
      error: (err) => console.error('Failed to load certificate details', err),
    });
  }

  closeCertModal(): void {
    this.isCertModalOpen = false;
    this.certModalItem = null;
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];
      this.uploadedFileName = file.name;
      this.isUploading = true;
      this.cdr.detectChanges();

      this.uploadService.uploadFile(file, 'certificates').subscribe({
        next: (res) => {
          this.certFileUrl = res.file_url || res.url || '';
          this.isUploading = false;
          this.toast.success('อัปโหลดไฟล์ใบรับรองสำเร็จ');
          this.cdr.detectChanges();
        },
        error: (err) => {
          this.isUploading = false;
          this.toast.error('อัปโหลดไฟล์ใบรับรองล้มเหลว');
          this.cdr.detectChanges();
        },
      });
    }
  }

  removeUploadedFile(event: Event): void {
    event.stopPropagation();
    this.certFileUrl = '';
    this.uploadedFileName = '';
  }

  saveCertificate(): void {
    if (!this.certModalItem) return;
    this.isSavingCert = true;
    this.assessorService
      .updateCertificate(this.certModalItem.id, {
        certificate_no: this.certNo || undefined,
        issued_at: this.issuedAt || undefined,
        expired_at: this.expiredAt || undefined,
        certificate_url: this.certFileUrl || undefined,
      })
      .subscribe({
        next: () => {
          this.toast.success('บันทึกข้อมูลใบรับรองเรียบร้อยแล้ว');
          this.isSavingCert = false;
          this.closeCertModal();
          this.load(); // Refresh to update status
        },
        error: () => {
          this.toast.error('ไม่สามารถบันทึกใบรับรองได้');
          this.isSavingCert = false;
          this.cdr.detectChanges();
        },
      });
  }
}
