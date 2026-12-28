import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { catchError, finalize, forkJoin, of, timeout } from 'rxjs';
import { AssessorService } from '../../../core/services/assessor.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  AssessorAssignmentItem,
  AssessorDashboardStats,
} from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';

const STATUS_LABELS: Readonly<Record<string, string>> = {
  PENDING: 'รอตรวจ',
  SUBMITTED: 'ส่งคำขอแล้ว',
  IN_REVIEW: 'กำลังตรวจ',
  REVISION_REQUESTED: 'รอแก้ไข',
  APPROVED: 'อนุมัติแล้ว',
  REJECTED: 'ไม่ผ่านเกณฑ์',
};

const STATUS_CLASSES: Readonly<Record<string, string>> = {
  PENDING: 'badge-pending',
  SUBMITTED: 'badge-submitted',
  IN_REVIEW: 'badge-review',
  REVISION_REQUESTED: 'badge-revision',
  APPROVED: 'badge-approved',
  REJECTED: 'badge-rejected',
};

const SCOPE_COLORS: Readonly<Record<number, string>> = {
  1: '#059669',
  2: '#0d9488',
  3: '#0284c7',
};

@Component({
  selector: 'app-assessor-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: './assessor-dashboard.html',
  styleUrl: './assessor-dashboard.css',
})
export class AssessorDashboardComponent implements OnInit, OnDestroy {
  private readonly assessorService = inject(AssessorService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly platformId = inject(PLATFORM_ID);

  private workloadChart: any;

  isLoading = true;
  stats: AssessorDashboardStats = {
    pending: 0,
    inReview: 0,
    revisionRequested: 0,
    completed: 0,
    nearDeadline: 0,
    avgScorePercent: 0,
  };
  assignments: AssessorAssignmentItem[] = [];

  get currentUser() {
    return this.authService.getUser();
  }

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'อรุณสวัสดิ์';
    if (h < 18) return 'สวัสดีตอนบ่าย';
    return 'สวัสดีตอนเย็น';
  }

  get totalWorkloadCount(): number {
    return (
      (this.stats.pending || 0) +
      (this.stats.inReview || 0) +
      (this.stats.revisionRequested || 0) +
      (this.stats.completed || 0)
    );
  }

  get nearDeadlineItems(): AssessorAssignmentItem[] {
    return this.assignments.filter(
      (a) => this.getDaysWaiting(a) >= 10 && !['APPROVED', 'REJECTED'].includes(a.status),
    );
  }

  get activeItems(): AssessorAssignmentItem[] {
    return this.assignments
      .filter((a) => !['APPROVED', 'REJECTED'].includes(a.status) && this.getDaysWaiting(a) < 10)
      .slice(0, 5);
  }

  ngOnInit(): void {
    this.loadDashboard();
  }

  ngOnDestroy(): void {
    if (this.workloadChart) {
      this.workloadChart.destroy();
      this.workloadChart = null;
    }
  }

  loadDashboard(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isLoading = true;
    this.cdr.detectChanges();

    forkJoin({
      dashboard: this.assessorService.getDashboard().pipe(timeout(15000)),
      history: this.assessorService
        .getHistory()
        .pipe(timeout(15000), catchError(() => of<AssessorAssignmentItem[]>([]))),
    })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: ({ dashboard, history }) => {
          const stats = { ...(dashboard?.stats ?? this.stats) };
          const assignments = dashboard?.assignments ?? [];

          // Backend avgScorePercent only averages active assignments; compute from completed
          // history when available so real scored assessments are reflected accurately.
          const scoredHistory = (history ?? []).filter((h) => Number(h.totalScore) > 0);
          if (scoredHistory.length > 0) {
            const sum = scoredHistory.reduce((acc, h) => acc + Number(h.totalScore || 0), 0);
            stats.avgScorePercent = Math.round((sum / scoredHistory.length) * 10) / 10;
          }
          if ((history?.length ?? 0) > (stats.completed || 0)) {
            stats.completed = history.length;
          }

          this.stats = stats;
          this.assignments = assignments;
          this.isLoading = false;
          this.cdr.detectChanges();
          setTimeout(() => this.renderWorkloadChart(), 0);
        },
        error: () => {
          this.toast.error('โหลดแดชบอร์ดไม่สำเร็จ', 'กรุณาลองใหม่อีกครั้ง');
        },
      });
  }

  private renderWorkloadChart(): void {
    if (!isPlatformBrowser(this.platformId) || this.totalWorkloadCount === 0) return;

    import('apexcharts').then((module) => {
      const ApexCharts = module.default;
      if (this.workloadChart) {
        this.workloadChart.destroy();
      }
      const el = document.querySelector('#assessorWorkloadChart');
      if (!el) return;

      this.workloadChart = new ApexCharts(el, {
        chart: {
          type: 'donut',
          height: 230,
          fontFamily: 'IBM Plex Sans Thai, Inter, sans-serif',
        },
        series: [
          this.stats.pending || 0,
          this.stats.inReview || 0,
          this.stats.revisionRequested || 0,
          this.stats.completed || 0,
        ],
        labels: ['รอตรวจ', 'กำลังตรวจ', 'รอแก้ไข', 'เสร็จสิ้น'],
        colors: ['#d97706', '#0284c7', '#0d9488', '#059669'],
        stroke: { width: 2, colors: ['#ffffff'] },
        dataLabels: { enabled: false },
        legend: {
          position: 'bottom',
          fontSize: '12px',
          markers: { size: 6 },
          itemMargin: { horizontal: 8, vertical: 4 },
        },
        plotOptions: {
          pie: {
            donut: {
              size: '68%',
              labels: {
                show: true,
                total: {
                  show: true,
                  label: 'ทั้งหมด',
                  fontSize: '12px',
                  color: '#64748b',
                  formatter: () => `${this.totalWorkloadCount} งาน`,
                },
                value: {
                  fontSize: '20px',
                  fontWeight: 700,
                  color: '#0f172a',
                },
              },
            },
          },
        },
        tooltip: {
          y: {
            formatter: (val: number) => `${val} รายการ`,
          },
        },
      });
      this.workloadChart.render();
    });
  }

  statusLabel(status: string): string {
    return STATUS_LABELS[status] ?? status;
  }

  statusClass(status: string): string {
    return STATUS_CLASSES[status] ?? STATUS_CLASSES['PENDING'];
  }

  getDaysWaiting(item: AssessorAssignmentItem): number {
    if (!item.submittedAt) return 0;
    const ms = Date.now() - new Date(item.submittedAt).getTime();
    return Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
  }

  getScopeColor(scope: number): string {
    return SCOPE_COLORS[scope] ?? '#64748b';
  }

  scopeBarWidth(value: number, total: number): string {
    if (!total) return '0%';
    return `${Math.min(100, Math.round((value / total) * 100))}%`;
  }

  toTonnes(kg?: number | null): number {
    return (Number(kg) || 0) / 1000;
  }

  formatYearBE(year?: number | null): number {
    const y = Number(year) || new Date().getFullYear();
    return y < 2400 ? y + 543 : y;
  }

  getCertLevelFromScore(score: number): string {
    if (score >= 90) return 'ระดับทอง';
    if (score >= 80) return 'ระดับเงิน';
    if (score >= 60) return 'ระดับทองแดง';
    return 'ยังไม่ผ่านเกณฑ์';
  }
}
