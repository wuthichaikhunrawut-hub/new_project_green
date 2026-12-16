import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  AssessorAssignmentItem,
  AssessorDashboardStats,
} from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';
import { AppIconComponent } from '../../../shared/components/ui/icon/icon';
import { IconName } from '../../../shared/components/ui/icon/icon-registry';

const STATUS_LABELS: Readonly<Record<string, string>> = {
  PENDING: 'รอตรวจ',
  SUBMITTED: 'ส่งแล้ว',
  IN_REVIEW: 'กำลังตรวจ',
  REVISION_REQUESTED: 'รอแก้ไข',
  APPROVED: 'อนุมัติ',
  REJECTED: 'ปฏิเสธ',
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
  imports: [CommonModule, RouterModule, AppIconComponent],
  templateUrl: './assessor-dashboard.html',
  styleUrl: './assessor-dashboard.css',
})
export class AssessorDashboardComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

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
  readonly statCards: ReadonlyArray<{
    key: 'pending' | 'inReview' | 'revisionRequested' | 'nearDeadline';
    tone: string;
    icon: IconName;
    label: string;
    trendIcon: IconName;
    trendText: string;
    hideTrendWhenEmpty?: boolean;
    deadline?: boolean;
  }> = [
    {
      key: 'pending',
      tone: 'stat-amber',
      icon: 'clock',
      label: 'รอตรวจประเมิน',
      trendIcon: 'arrow-right',
      trendText: 'ต้องดำเนินการ',
      hideTrendWhenEmpty: true,
    },
    {
      key: 'inReview',
      tone: 'stat-blue',
      icon: 'search',
      label: 'กำลังตรวจสอบ',
      trendIcon: 'clock',
      trendText: 'กำลังดำเนินการ',
    },
    {
      key: 'revisionRequested',
      tone: 'stat-violet',
      icon: 'revision',
      label: 'ส่งกลับแก้ไข',
      trendIcon: 'edit',
      trendText: 'รอองค์กรแก้ไข',
    },
    {
      key: 'nearDeadline',
      tone: 'stat-red',
      icon: 'alert',
      label: 'ใกล้ครบกำหนด',
      trendIcon: 'fire',
      trendText: 'ต้องรีบดำเนินการ!',
      deadline: true,
    },
  ];

  get currentUser() {
    return this.authService.getUser();
  }

  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'อรุณสวัสดิ์';
    if (h < 18) return 'สวัสดีตอนบ่าย';
    return 'สวัสดีตอนเย็น';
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

  loadDashboard(): void {
    this.isLoading = true;
    this.cdr.detectChanges();
    this.assessorService
      .getDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.stats = data.stats;
          this.assignments = data.assignments;
          this.isLoading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.isLoading = false;
          this.toast.error('โหลดแดชบอร์ดไม่สำเร็จ', 'กรุณาลองใหม่อีกครั้ง');
          this.cdr.detectChanges();
        },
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
    return Math.floor(ms / (1000 * 60 * 60 * 24));
  }

  getScopeColor(scope: number): string {
    return SCOPE_COLORS[scope] ?? '#6b7280';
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
    return '-';
  }
}
