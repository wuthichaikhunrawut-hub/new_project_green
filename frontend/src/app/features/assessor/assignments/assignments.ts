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
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged, finalize, timeout } from 'rxjs';
import { AssessorService } from '../../../core/services/assessor.service';
import {
  AssessorAssignmentItem,
  AssessorAssignmentsCounts,
} from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';
import { PageHeaderComponent } from '../../../shared/components/ui/page-header';
import { PaginationBarComponent } from '../../../shared/components/ui/pagination-bar';

const STATUS_LABELS: Readonly<Record<string, string>> = {
  PENDING: 'รอตรวจ',
  SUBMITTED: 'รอตรวจ',
  IN_REVIEW: 'กำลังตรวจ',
  REVISION_REQUESTED: 'รอองค์กรแก้ไข',
};

@Component({
  selector: 'app-assessor-assignments',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    PageHeaderComponent,
    PaginationBarComponent,
  ],
  templateUrl: './assignments.html',
})
export class AssessorAssignmentsComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private readonly searchInput$ = new Subject<string>();

  items: AssessorAssignmentItem[] = [];
  total = 0;
  counts: AssessorAssignmentsCounts = {
    all: 0,
    waiting: 0,
    inReview: 0,
    revisionRequested: 0,
    urgent: 0,
  };
  availableYears: number[] = [];

  isLoading = true;
  loadError = false;
  openRowMenuId: number | null = null;

  // Query state synced with URL
  searchTerm = '';
  statusFilter = ''; // '' | 'WAITING' | 'IN_REVIEW' | 'REVISION_REQUESTED'
  yearFilter = '';
  urgentOnly = false;
  sortBy: 'waiting_desc' | 'waiting_asc' | 'progress_desc' | 'progress_asc' = 'waiting_desc';
  page = 1;
  pageSize = 10;

  @HostListener('document:click')
  onDocumentClick(): void {
    if (this.openRowMenuId !== null) {
      this.openRowMenuId = null;
    }
  }

  get hasActiveFilters(): boolean {
    return Boolean(
      this.searchTerm.trim() || this.statusFilter || this.yearFilter || this.urgentOnly,
    );
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.searchInput$
      .pipe(debounceTime(350), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.searchTerm = term;
        this.page = 1;
        this.syncUrl();
      });

    this.route.queryParams.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.searchTerm = params['search'] ?? '';
      this.statusFilter = params['status'] ?? '';
      this.yearFilter = params['year'] ?? '';
      this.urgentOnly = params['urgent'] === '1';
      const sortParam = params['sort'];
      this.sortBy =
        sortParam === 'waiting_asc' ||
        sortParam === 'progress_desc' ||
        sortParam === 'progress_asc'
          ? sortParam
          : 'waiting_desc';
      this.page = Math.max(1, Number(params['page']) || 1);
      const ps = Number(params['pageSize']) || 10;
      this.pageSize = ps === 20 ? 20 : 10;
      this.load();
    });
  }

  load(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isLoading = true;
    this.loadError = false;
    this.cdr.detectChanges();

    this.assessorService
      .getAssignmentsPaged({
        search: this.searchTerm.trim() || undefined,
        status: this.statusFilter || undefined,
        year: this.yearFilter || undefined,
        urgent: this.urgentOnly,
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
          this.counts = res.counts ?? {
            all: 0,
            waiting: 0,
            inReview: 0,
            revisionRequested: 0,
            urgent: 0,
          };
          this.availableYears = res.availableYears ?? [];
          this.cdr.detectChanges();
        },
        error: () => {
          this.loadError = true;
          this.toast.error('โหลดรายการคำขอไม่สำเร็จ');
        },
      });
  }

  selectStatusTab(status: string): void {
    this.statusFilter = status;
    this.page = 1;
    this.syncUrl();
  }

  onSearchChange(value: string): void {
    this.searchTerm = value;
    this.searchInput$.next(value);
  }

  onFilterChange(): void {
    this.page = 1;
    this.syncUrl();
  }

  toggleUrgent(): void {
    this.urgentOnly = !this.urgentOnly;
    this.page = 1;
    this.syncUrl();
  }

  toggleSort(column: 'waiting' | 'progress'): void {
    if (column === 'waiting') {
      this.sortBy = this.sortBy === 'waiting_desc' ? 'waiting_asc' : 'waiting_desc';
    } else {
      this.sortBy = this.sortBy === 'progress_desc' ? 'progress_asc' : 'progress_desc';
    }
    this.page = 1;
    this.syncUrl();
  }

  getAriaSort(column: 'waiting' | 'progress'): 'ascending' | 'descending' | 'none' {
    if (column === 'waiting') {
      if (this.sortBy === 'waiting_asc') return 'ascending';
      if (this.sortBy === 'waiting_desc') return 'descending';
      return 'none';
    }
    if (this.sortBy === 'progress_asc') return 'ascending';
    if (this.sortBy === 'progress_desc') return 'descending';
    return 'none';
  }

  goToPage(p: number): void {
    this.page = p;
    this.syncUrl();
  }

  onPageSizeChange(size: number): void {
    this.pageSize = size;
    this.page = 1;
    this.syncUrl();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.statusFilter = '';
    this.yearFilter = '';
    this.urgentOnly = false;
    this.page = 1;
    this.syncUrl();
  }

  private syncUrl(): void {
    const queryParams: Record<string, string | null> = {
      search: this.searchTerm.trim() || null,
      status: this.statusFilter || null,
      year: this.yearFilter || null,
      urgent: this.urgentOnly ? '1' : null,
      sort: this.sortBy !== 'waiting_desc' ? this.sortBy : null,
      page: this.page > 1 ? String(this.page) : null,
      pageSize: this.pageSize !== 10 ? String(this.pageSize) : null,
    };
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  navigateToEvaluate(item: AssessorAssignmentItem): void {
    this.router.navigate(['/requests/evaluate', item.id]);
  }

  toggleRowMenu(event: Event, id: number): void {
    event.stopPropagation();
    this.openRowMenuId = this.openRowMenuId === id ? null : id;
  }

  canOpenReport(item: AssessorAssignmentItem): boolean {
    return item.status === 'APPROVED' || item.status === 'REJECTED';
  }

  openReport(item: AssessorAssignmentItem, event: Event): void {
    event.stopPropagation();
    this.openRowMenuId = null;
    if (!this.canOpenReport(item)) return;
    if (isPlatformBrowser(this.platformId)) {
      window.open(`/assessor/report/${item.id}`, '_blank', 'noopener');
    }
  }

  statusLabel(status: string): string {
    return STATUS_LABELS[status] ?? (status || '—');
  }

  statusPillClass(status: string): string {
    if (status === 'IN_REVIEW') return 'cert-status-issued';
    if (status === 'REVISION_REQUESTED') return 'cert-status-pending';
    return '';
  }

  primaryActionLabel(item: AssessorAssignmentItem): string {
    if (item.status === 'REVISION_REQUESTED') return 'ดูคำขอ';
    if (item.status === 'IN_REVIEW') return 'ตรวจต่อ';
    return 'เริ่มตรวจ';
  }

  progressPercent(item: AssessorAssignmentItem): number {
    const total = Number(item.totalCount) || 0;
    const scored = Number(item.scoredCount) || 0;
    if (!total) return 0;
    return Math.min(100, Math.round((scored / total) * 100));
  }

  getDaysWaiting(item: AssessorAssignmentItem): number {
    if (!item.submittedAt) return 0;
    const ms = Date.now() - new Date(item.submittedAt).getTime();
    return Math.max(0, Math.floor(ms / 86400000));
  }

  isUrgent(item: AssessorAssignmentItem): boolean {
    if (item.isUrgent !== undefined) return item.isUrgent;
    return this.getDaysWaiting(item) >= 10 && !['APPROVED', 'REJECTED'].includes(item.status);
  }

  toTonnes(kg?: number | null): number {
    return (Number(kg) || 0) / 1000;
  }

  scopeTooltip(item: AssessorAssignmentItem): string {
    const scopes = item.carbonSummary?.scopes ?? [];
    if (!scopes.length) return 'ไม่มีข้อมูลคาร์บอน';
    return scopes
      .map((s) => `S${s.scope}: ${this.toTonnes(s.totalEmission).toFixed(2)} tCO₂e`)
      .join(' · ');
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
}
