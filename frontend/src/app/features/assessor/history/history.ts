import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, formatDate, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize, timeout } from 'rxjs';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';
import { UploadService } from '../../../core/services/upload.service';
import {
  AssessorAssignmentItem,
  AssessorHistoryKpi,
} from '../../../core/models/assessor.model';
import { openPdfBlob } from '../../../core/utils/pdf-download';
import { PageHeaderComponent } from '../../../shared/components/ui/page-header';
import { PaginationBarComponent } from '../../../shared/components/ui/pagination-bar';

/** YYYY-MM-DD of an instant in Thai time (UTC+7, no DST), for an <input type="date">. */
export function toThaiDateInput(value: string): string {
  return formatDate(value, 'yyyy-MM-dd', 'en-US', '+0700');
}

@Component({
  selector: 'app-assessor-history',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    PageHeaderComponent,
    PaginationBarComponent,
  ],
  templateUrl: './history.html',
})
export class AssessorHistoryComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly uploadService = inject(UploadService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly searchInput$ = new Subject<string>();

  items: AssessorAssignmentItem[] = [];
  total = 0;
  kpi: AssessorHistoryKpi = {
    total: 0,
    approved: 0,
    rejected: 0,
    revisionRequested: 0,
    avgScore: null,
  };
  availableYears: number[] = [];

  isLoading = true;
  loadError = false;
  isDownloadingPdf = false;
  isDownloadingCsv = false;

  // Dropdown menus
  exportMenuOpen = false;
  openRowMenuId: number | null = null;

  // Query state synced with URL
  searchTerm = '';
  statusFilter = '';
  yearFilter = '';
  sortBy: 'date_desc' | 'date_asc' | 'score_desc' | 'score_asc' = 'date_desc';
  page = 1;
  pageSize = 10;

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

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.exportMenuOpen || this.openRowMenuId !== null) {
      this.exportMenuOpen = false;
      this.openRowMenuId = null;
    }
  }

  get hasActiveFilters(): boolean {
    return Boolean(this.searchTerm.trim() || this.statusFilter || this.yearFilter);
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.total / this.pageSize));
  }

  get visiblePageNumbers(): number[] {
    const pages: number[] = [];
    const start = Math.max(1, this.page - 2);
    const end = Math.min(this.totalPages, this.page + 2);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.searchInput$
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.searchTerm = term;
        this.page = 1;
        this.syncUrlAndLoad();
      });

    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.searchTerm = params['search'] ?? '';
      this.statusFilter = params['status'] ?? '';
      this.yearFilter = params['year'] ?? '';
      const sortParam = params['sort'];
      this.sortBy =
        sortParam === 'date_asc' || sortParam === 'score_desc' || sortParam === 'score_asc'
          ? sortParam
          : 'date_desc';
      this.page = Math.max(1, Number(params['page']) || 1);
      const ps = Number(params['pageSize']) || 10;
      this.pageSize = ps === 20 ? 20 : 10;
      this.fetchHistory();
    });
  }

  onSearchChange(value: string): void {
    this.searchTerm = value;
    this.searchInput$.next(value);
  }

  filterByStatus(status: string): void {
    this.statusFilter = this.statusFilter === status && status !== '' ? '' : status;
    this.page = 1;
    this.syncUrlAndLoad();
  }

  toggleSort(column: 'date' | 'score'): void {
    if (column === 'date') {
      this.sortBy = this.sortBy === 'date_desc' ? 'date_asc' : 'date_desc';
    } else {
      this.sortBy = this.sortBy === 'score_desc' ? 'score_asc' : 'score_desc';
    }
    this.page = 1;
    this.syncUrlAndLoad();
  }

  getAriaSort(column: 'date' | 'score'): 'ascending' | 'descending' | 'none' {
    if (column === 'date') {
      if (this.sortBy === 'date_asc') return 'ascending';
      if (this.sortBy === 'date_desc') return 'descending';
      return 'none';
    }
    if (this.sortBy === 'score_asc') return 'ascending';
    if (this.sortBy === 'score_desc') return 'descending';
    return 'none';
  }

  onFilterChange(): void {
    this.page = 1;
    this.syncUrlAndLoad();
  }

  onPageSizeChange(size?: number): void {
    if (size) this.pageSize = size;
    this.page = 1;
    this.syncUrlAndLoad();
  }

  goToPage(p: number): void {
    if (p < 1 || p > this.totalPages || p === this.page) return;
    this.page = p;
    this.syncUrlAndLoad();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
    this.yearFilter = '';
    this.sortBy = 'date_desc';
    this.page = 1;
    this.syncUrlAndLoad();
  }

  private syncUrlAndLoad(): void {
    const queryParams: Record<string, string | null> = {
      search: this.searchTerm.trim() || null,
      status: this.statusFilter || null,
      year: this.yearFilter || null,
      sort: this.sortBy !== 'date_desc' ? this.sortBy : null,
      page: this.page > 1 ? String(this.page) : null,
      pageSize: this.pageSize !== 10 ? String(this.pageSize) : null,
    };
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  fetchHistory(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isLoading = true;
    this.loadError = false;
    this.cdr.detectChanges();

    this.assessorService
      .getHistoryPaged({
        search: this.searchTerm.trim() || undefined,
        status: this.statusFilter || undefined,
        year: this.yearFilter || undefined,
        sort: this.sortBy,
        page: this.page,
        pageSize: this.pageSize,
      })
      .pipe(
        timeout(15000),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (res) => {
          this.items = res.items ?? [];
          this.total = res.total ?? 0;
          this.kpi = res.kpi ?? {
            total: 0,
            approved: 0,
            rejected: 0,
            revisionRequested: 0,
            avgScore: null,
          };
          this.availableYears = res.availableYears ?? [];
          this.cdr.detectChanges();
        },
        error: () => {
          this.loadError = true;
          this.toast.error('ไม่สามารถโหลดประวัติการประเมินได้');
        },
      });
  }

  navigateToDetail(item: AssessorAssignmentItem): void {
    this.router.navigate(['/requests/evaluate', item.id]);
  }

  toggleExportMenu(event: Event): void {
    event.stopPropagation();
    this.openRowMenuId = null;
    this.exportMenuOpen = !this.exportMenuOpen;
  }

  toggleRowMenu(event: Event, id: number): void {
    event.stopPropagation();
    this.exportMenuOpen = false;
    this.openRowMenuId = this.openRowMenuId === id ? null : id;
  }

  printReport(item: AssessorAssignmentItem, event?: Event): void {
    event?.stopPropagation();
    this.openRowMenuId = null;
    if (!isPlatformBrowser(this.platformId)) return;
    window.open(`/assessor/report/${item.id}?print=true`, '_blank', 'noopener');
  }

  exportPdf(): void {
    this.exportMenuOpen = false;
    if (this.isDownloadingPdf || this.total === 0) return;
    this.isDownloadingPdf = true;
    this.cdr.detectChanges();
    this.assessorService
      .downloadHistoryPdf()
      .pipe(
        timeout(20000),
        finalize(() => {
          this.isDownloadingPdf = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (blob) => openPdfBlob(blob),
        error: () => this.toast.error('สร้างรายงาน PDF ไม่สำเร็จ'),
      });
  }

  exportCsv(): void {
    this.exportMenuOpen = false;
    if (this.isDownloadingCsv || this.total === 0) return;
    this.isDownloadingCsv = true;
    this.cdr.detectChanges();
    this.assessorService
      .exportHistoryCsv({
        search: this.searchTerm.trim() || undefined,
        status: this.statusFilter || undefined,
        year: this.yearFilter || undefined,
        sort: this.sortBy,
      })
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isDownloadingCsv = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (blob) => {
          if (typeof document === 'undefined' || typeof URL === 'undefined') return;
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `assessor-history-${new Date().toISOString().slice(0, 10)}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        },
        error: () => this.toast.error('ส่งออกไฟล์ CSV ไม่สำเร็จ'),
      });
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      APPROVED: 'อนุมัติ',
      REJECTED: 'ปฏิเสธ',
      REVISION_REQUESTED: 'ส่งกลับแก้ไข',
    };
    return map[status] ?? (status || '—');
  }

  statusPillClass(status: string): string {
    const map: Record<string, string> = {
      APPROVED: 'cert-status-issued',
      REJECTED: 'cert-level-fail',
      REVISION_REQUESTED: 'cert-status-pending',
    };
    return map[status] ?? '';
  }

  certLevelShort(item: AssessorAssignmentItem): string {
    const raw = (item.certifiedLevel || '').trim();
    if (raw) {
      if (raw.includes('ทองแดง')) return 'ทองแดง';
      if (raw.includes('ทอง') || raw.toUpperCase().includes('GOLD')) return 'ทอง';
      if (raw.includes('เงิน') || raw.toUpperCase().includes('SILVER')) return 'เงิน';
      if (raw.includes('ไม่ผ่าน')) return 'ไม่ผ่านเกณฑ์';
    }
    const score = Number(item.totalScore) || 0;
    if (score >= 90) return 'ทอง';
    if (score >= 80) return 'เงิน';
    if (score >= 60) return 'ทองแดง';
    if (score > 0) return 'ไม่ผ่านเกณฑ์';
    return '—';
  }

  certLevelClass(item: AssessorAssignmentItem): string {
    const label = this.certLevelShort(item);
    if (label === 'ทองแดง') return 'cert-level-bronze';
    if (label === 'ทอง') return 'cert-level-gold';
    if (label === 'เงิน') return 'cert-level-silver';
    if (label === 'ไม่ผ่านเกณฑ์') return 'cert-level-fail';
    return '';
  }

  certDotClass(item: AssessorAssignmentItem): string {
    const label = this.certLevelShort(item);
    if (label === 'ทองแดง') return 'cert-dot-bronze';
    if (label === 'ทอง') return 'cert-dot-gold';
    if (label === 'เงิน') return 'cert-dot-silver';
    if (label === 'ไม่ผ่านเกณฑ์') return 'cert-dot-fail';
    return '';
  }

  toTonnes(kg?: number | null): number {
    return (Number(kg) || 0) / 1000;
  }

  formatYearBE(year?: number | null): string {
    const y = Number(year);
    if (!y) return '—';
    return String(y < 2400 ? y + 543 : y);
  }

  formatDate(dateStr?: string | null): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  openCertModal(item: AssessorAssignmentItem, event?: Event): void {
    event?.stopPropagation();
    this.openRowMenuId = null;
    if (item.status !== 'APPROVED') return;

    this.certModalItem = item;
    this.certNo = '';
    this.issuedAt = '';
    this.expiredAt = '';
    this.certFileUrl = '';
    this.uploadedFileName = '';
    this.isCertModalOpen = true;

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
      error: () => this.toast.error('โหลดข้อมูลใบรับรองไม่สำเร็จ'),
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
        error: () => {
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
          this.fetchHistory();
        },
        error: () => {
          this.toast.error('ไม่สามารถบันทึกใบรับรองได้');
          this.isSavingCert = false;
          this.cdr.detectChanges();
        },
      });
  }
}
