import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { AuthService } from '../../../core/services/auth.service';
import {
  AssessorAssignmentItem,
  AssessorDashboardStats,
} from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';

const STATUS_LABELS: Readonly<Record<string, string>> = {
  PENDING: 'à¸£à¸­à¸•à¸£à¸§à¸ˆ',
  SUBMITTED: 'à¸ªà¹ˆà¸‡à¹à¸¥à¹‰à¸§',
  IN_REVIEW: 'à¸à¸³à¸¥à¸±à¸‡à¸•à¸£à¸§à¸ˆ',
  REVISION_REQUESTED: 'à¸£à¸­à¹à¸à¹‰à¹„à¸‚',
  APPROVED: 'à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´',
  REJECTED: 'à¸›à¸à¸´à¹€à¸ªà¸˜',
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
  1: '#0ea5e9',
  2: '#059669',
  3: '#8b5cf6',
};

@Component({
  selector: 'app-assessor-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './assessor-dashboard.html',
  styleUrl: './assessor-dashboard.css',
})
export class AssessorDashboardComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly authService = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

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
    icon: string;
    label: string;
    trendIcon: string;
    trendText: string;
    hideTrendWhenEmpty?: boolean;
    deadline?: boolean;
  }> = [
    {
      key: 'pending',
      tone: 'stat-amber',
      icon: 'fa-clock',
      label: 'à¸£à¸­à¸•à¸£à¸§à¸ˆà¸›à¸£à¸°à¹€à¸¡à¸´à¸™',
      trendIcon: 'fa-arrow-up',
      trendText: 'à¸•à¹‰à¸­à¸‡à¸”à¸³à¹€à¸™à¸´à¸™à¸à¸²à¸£',
      hideTrendWhenEmpty: true,
    },
    {
      key: 'inReview',
      tone: 'stat-blue',
      icon: 'fa-magnifying-glass',
      label: 'à¸à¸³à¸¥à¸±à¸‡à¸•à¸£à¸§à¸ˆà¸ªà¸­à¸š',
      trendIcon: 'fa-circle-dot',
      trendText: 'In Progress',
    },
    {
      key: 'revisionRequested',
      tone: 'stat-violet',
      icon: 'fa-rotate-left',
      label: 'à¸ªà¹ˆà¸‡à¸à¸¥à¸±à¸šà¹à¸à¹‰à¹„à¸‚',
      trendIcon: 'fa-pen',
      trendText: 'à¸£à¸­à¸­à¸‡à¸„à¹Œà¸à¸£à¹à¸à¹‰à¹„à¸‚',
    },
    {
      key: 'nearDeadline',
      tone: 'stat-red',
      icon: 'fa-triangle-exclamation',
      label: 'à¹ƒà¸à¸¥à¹‰à¸„à¸£à¸šà¸à¸³à¸«à¸™à¸”',
      trendIcon: 'fa-fire',
      trendText: 'à¸•à¹‰à¸­à¸‡à¸£à¸µà¸šà¸”à¸³à¹€à¸™à¸´à¸™à¸à¸²à¸£!',
      deadline: true,
    },
  ];

  get currentUser() {
    return this.authService.getUser();
  }
  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'à¸­à¸£à¸¸à¸“à¸ªà¸§à¸±à¸ªà¸”à¸´à¹Œ';
    if (h < 18) return 'à¸ªà¸§à¸±à¸ªà¸”à¸µà¸•à¸­à¸™à¸šà¹ˆà¸²à¸¢';
    return 'à¸ªà¸§à¸±à¸ªà¸”à¸µà¸•à¸­à¸™à¹€à¸¢à¹‡à¸™';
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
    this.assessorService.getDashboard().subscribe({
      next: (data) => {
        this.stats = data.stats;
        this.assignments = data.assignments;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('à¹‚à¸«à¸¥à¸”à¹à¸”à¸Šà¸šà¸­à¸£à¹Œà¸”à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ', 'à¸à¸£à¸¸à¸“à¸²à¸¥à¸­à¸‡à¹ƒà¸«à¸¡à¹ˆà¸­à¸µà¸à¸„à¸£à¸±à¹‰à¸‡');
        this.cdr.markForCheck();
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

  getCertLevelFromScore(score: number): string {
    if (score >= 90) return 'ðŸ¥‡ à¸—à¸­à¸‡';
    if (score >= 70) return 'ðŸ¥ˆ à¹€à¸‡à¸´à¸™';
    if (score >= 50) return 'ðŸ¥‰ à¸—à¸­à¸‡à¹à¸”à¸‡';
    return '-';
  }
}
