import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectorRef,
  PLATFORM_ID,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterModule } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
  AdminAnalyticsService,
  AdminStats,
  RevenueStats,
  RevenueTrendPoint,
} from '../services/admin-analytics.service';
import { AuditLogsService, AuditLog } from '../services/audit-logs.service';
import { ToastService } from '../../../core/services/toast.service';
import { ThaiDatePipe } from '../../../shared/pipes/thai-date-pipe';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule, ThaiDatePipe],
  templateUrl: './admin-dashboard.html',
  styleUrls: ['./admin-dashboard.css'],
})
export class AdminDashboardComponent implements OnInit, OnDestroy {
  private analyticsService = inject(AdminAnalyticsService);
  private auditLogsService = inject(AuditLogsService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  stats: AdminStats = {
    totalOrganizations: 0,
    activeOrganizations: 0,
    totalUsers: 0,
    assessmentRequests: 0,
    carbonReduction: 0,
    assessorCount: 0,
    verifiedAssessors: 0,
    pendingAssessors: 0,
    subscriptionRevenue: 0,
    revenueMonth: 0,
    planDistribution: [],
    assessmentStats: { total: 0, approved: 0, pending: 0, rejected: 0 },
    storageUsageGb: 0,
    totalFiles: 0,
    successRate: 0,
  };

  revenueTrend: RevenueTrendPoint[] = [];
  totalRevenue = 0;
  recentLogs: AuditLog[] = [];
  isLoading = true;

  private revenueChart: any;
  private statusChart: any;

  get activeOrgPercent(): number {
    if (!this.stats.totalOrganizations) return 0;
    return Math.round((this.stats.activeOrganizations / this.stats.totalOrganizations) * 100);
  }

  get hasAssessmentData(): boolean {
    const a = this.stats.assessmentStats;
    return (a.approved || 0) + (a.pending || 0) + (a.rejected || 0) > 0;
  }

  ngOnInit() {
    this.loadStats();
  }

  ngOnDestroy() {
    if (this.revenueChart) this.revenueChart.destroy();
    if (this.statusChart) this.statusChart.destroy();
  }

  loadStats() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isLoading = true;
    this.cdr.markForCheck();

    forkJoin({
      dashboard: this.analyticsService.getAdminDashboardStats(),
      revenue: this.analyticsService.getRevenueStats().pipe(
        catchError(() => of<RevenueStats>({ trend: [], totalRevenue: 0 })),
      ),
      logs: this.auditLogsService.getLogs(5).pipe(catchError(() => of<AuditLog[]>([]))),
    }).subscribe({
      next: ({ dashboard, revenue, logs }) => {
        this.stats = {
          ...this.stats,
          ...dashboard,
          planDistribution: dashboard?.planDistribution ?? [],
          assessmentStats: dashboard?.assessmentStats ?? {
            total: 0,
            approved: 0,
            pending: 0,
            rejected: 0,
          },
        };
        this.revenueTrend = revenue?.trend ?? [];
        this.totalRevenue = revenue?.totalRevenue ?? this.stats.subscriptionRevenue ?? 0;
        this.recentLogs = (logs || []).slice(0, 5);
        this.isLoading = false;
        this.cdr.detectChanges();
        setTimeout(() => this.renderCharts(), 0);
      },
      error: (err) => {
        console.error('Failed to load admin stats:', err);
        this.toast.error('ไม่สามารถโหลดข้อมูลสถิติแดชบอร์ดได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  renderCharts() {
    if (!isPlatformBrowser(this.platformId)) return;

    import('apexcharts').then((module) => {
      const ApexCharts = module.default;

      if (this.revenueChart) this.revenueChart.destroy();
      const revenueEl = document.querySelector('#adminRevenueChart');
      if (revenueEl && this.revenueTrend.length > 0) {
        this.revenueChart = new ApexCharts(revenueEl, {
          chart: {
            type: 'area',
            height: 270,
            toolbar: { show: false },
            fontFamily: 'IBM Plex Sans Thai, Inter, sans-serif',
          },
          series: [{ name: 'รายได้ (บาท)', data: this.revenueTrend.map((p) => p.amount) }],
          colors: ['#059669'],
          fill: {
            type: 'gradient',
            gradient: { shadeIntensity: 1, opacityFrom: 0.35, opacityTo: 0.04, stops: [0, 90, 100] },
          },
          dataLabels: { enabled: false },
          stroke: { curve: 'smooth', width: 2.5 },
          xaxis: {
            categories: this.revenueTrend.map((p) => p.month),
            axisBorder: { show: false },
            axisTicks: { show: false },
          },
          yaxis: {
            labels: {
              style: { colors: '#64748b' },
              formatter: (val: number) => `฿${val.toLocaleString()}`,
            },
          },
          grid: {
            borderColor: '#f1f5f9',
            strokeDashArray: 4,
          },
          tooltip: {
            theme: 'light',
            y: { formatter: (val: number) => `฿${val.toLocaleString()}` },
          },
        });
        this.revenueChart.render();
      }

      if (this.statusChart) this.statusChart.destroy();
      const statusEl = document.querySelector('#adminStatusDonutChart');
      if (statusEl && this.hasAssessmentData) {
        const a = this.stats.assessmentStats;
        this.statusChart = new ApexCharts(statusEl, {
          chart: {
            type: 'donut',
            height: 210,
            fontFamily: 'IBM Plex Sans Thai, Inter, sans-serif',
          },
          series: [a.approved || 0, a.pending || 0, a.rejected || 0],
          labels: ['อนุมัติแล้ว', 'รอตรวจสอบ', 'ไม่ผ่าน'],
          colors: ['#059669', '#f59e0b', '#ef4444'],
          legend: { show: false },
          dataLabels: { enabled: false },
          plotOptions: {
            pie: {
              donut: {
                size: '68%',
                labels: {
                  show: true,
                  total: {
                    show: true,
                    label: 'ทั้งหมด',
                    formatter: () =>
                      String((a.approved || 0) + (a.pending || 0) + (a.rejected || 0)),
                  },
                },
              },
            },
          },
        });
        this.statusChart.render();
      }
    });
  }

  getActionLabel(action?: string | null): string {
    const key = String(action || '').trim().toUpperCase();
    const map: Record<string, string> = {
      APPROVED: 'อนุมัติแล้ว',
      SCORED: 'ให้คะแนนแล้ว',
      SUBMITTED: 'ส่งคำขอแล้ว',
      REJECTED: 'ไม่ผ่านการประเมิน',
      REVISION_REQUESTED: 'ส่งกลับแก้ไข',
      PENDING: 'รอดำเนินการ',
      IN_PROGRESS: 'กำลังตรวจสอบ',
      IN_REVIEW: 'กำลังตรวจสอบ',
      CREATED: 'สร้างรายการ',
      UPDATED: 'อัปเดตข้อมูล',
      DELETED: 'ลบรายการ',
      LOGIN: 'เข้าสู่ระบบ',
    };
    return map[key] || action || '-';
  }
}
