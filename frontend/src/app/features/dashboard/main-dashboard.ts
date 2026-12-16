import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  inject,
  PLATFORM_ID,
  ChangeDetectorRef,
  signal,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterModule } from '@angular/router';
import { catchError, finalize, of, timeout } from 'rxjs';
import { GreenOfficeService } from '../../core/services/green-office.service';
import { CarbonService, CarbonLog } from '../../core/services/carbon.service';
import { OrgService } from '../../core/services/org.service';
import { OrgBranchesService, OrgBranch } from '../../core/services/org-branches.service';
import { AuthService } from '../../core/services/auth.service';
import { RequestsService } from '../../core/services/requests.service';
import { InsightsService } from '../../core/services/insights.service';
import { ScoreIndicatorInput } from '../../core/services/audit-score.service';
import { UserSubscriptionsService } from '../../core/services/user-subscriptions.service';
import { environment } from '../../../environments/environment';
import { AppIconComponent } from '../../shared/components/ui/icon/icon';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, AppIconComponent],
  templateUrl: './main-dashboard.html',
  styleUrls: ['./main-dashboard.css'],
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {
  private greenService = inject(GreenOfficeService);
  private carbonService = inject(CarbonService);
  private orgService = inject(OrgService);
  private orgBranchesService = inject(OrgBranchesService);
  private authService = inject(AuthService);
  private requestsService = inject(RequestsService);
  private insightsService = inject(InsightsService);
  private subscriptionService = inject(UserSubscriptionsService);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);

  // Chart References
  private mainChart: any | null = null;
  mainChartType: 'area' | 'bar' | 'donut' = 'area';

  private sustainabilityGauge: any | null = null;
  private greenEnergyGauge: any | null = null;
  private carbonDonut: any | null = null;
  private energyBar: any | null = null;
  private apexChartsPromise: Promise<any> | null = null;

  currentDate = new Date();
  greenScore = 0;
  carbonTotal = 0;
  energyUsage = 0;
  waterUsage = 0;
  wasteTotal = 0;
  wasteRecycled = 0;
  renewablePercentage = 0;

  // Real operational counters for Org Admin
  carbonLogCount = 0;
  energyLogCount = 0;
  waterLogCount = 0;
  wasteLogCount = 0;
  criteriaTotalCount = 0;
  criteriaCompletedCount = 0;
  criteriaProgressPercent = 0;
  revisionCount = 0;

  orgData: any = null;
  orgTarget = 0;
  certificate: any = null;
  waitingForCertificate = false;
  certifiedLevel: string | null = null; // 'PLATINUM', 'PLUS', 'GOLD', 'SILVER', 'BRONZE' or null
  assessmentFailed = false;
  rejectionComment: string | null = null;
  readonly isLoading = signal(true);

  quotaWarnings: string[] = [];

  get roleKey(): string {
    const r = String(this.authService.getUser()?.role || '')
      .trim()
      .toUpperCase()
      .split(' ')
      .join('_');
    if (r === 'SYSTEM_ADMIN' || r === 'ADMIN') return 'SYSTEM_ADMIN';
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') return 'ORG_ADMIN';
    if (r === 'EXECUTIVE') return 'EXECUTIVE';
    return 'USER';
  }

  get isOrgAdminOrExecutive(): boolean {
    return (
      this.roleKey === 'ORG_ADMIN' ||
      this.roleKey === 'SYSTEM_ADMIN' ||
      this.roleKey === 'EXECUTIVE'
    );
  }

  get isStandardUser(): boolean {
    return !this.isOrgAdminOrExecutive;
  }

  private allCarbonLogs: CarbonLog[] = [];
  private carbonLogs: CarbonLog[] = [];
  orgBranches: OrgBranch[] = [];
  selectedUnitId: string = 'ALL';
  private chartsRendered = false;

  scoreIndicators: ScoreIndicatorInput[] = [];
  recentActivities: any[] = [];

  aiRecommendations: any[] = [];
  readonly isGeneratingAI = signal(true);

  get displayAvatarUrl(): string {
    const rawUrl =
      this.orgData?.logo_url ||
      this.orgData?.logo ||
      this.authService.getUser()?.user_profile?.profile_image;
    if (rawUrl) {
      if (rawUrl.startsWith('http') || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) {
        return rawUrl;
      }
      const base = environment.apiUrl.replace(/\/api\/?$/, '');
      return `${base}${rawUrl.startsWith('/') ? '' : '/'}${rawUrl}`;
    }
    const name = encodeURIComponent(this.orgData?.name || this.orgData?.org_name || 'Admin');
    return `https://ui-avatars.com/api/?name=${name}&background=10B981&color=fff`;
  }

  onAvatarError(event: any) {
    const target = event.target as HTMLImageElement;
    if (target) {
      target.src = 'https://ui-avatars.com/api/?name=Admin&background=10B981&color=fff';
    }
  }

  private http = inject(HttpClient);

  ngOnInit() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loadDashboardData();
  }

  refreshDashboard() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoading.set(true);
    this.isGeneratingAI.set(true);
    this.cdr.markForCheck();
    this.loadDashboardData();
  }

  exportSummaryCsv() {
    if (!isPlatformBrowser(this.platformId)) return;
    const orgName = this.orgData?.name || this.orgData?.org_name || 'GreenSync-Org';
    const rows = [
      ['หัวข้อสรุป', 'ค่า', 'หน่วย / หมายเหตุ'],
      ['ชื่อองค์กร', orgName, ''],
      ['ปริมาณคาร์บอนรวม', String(Math.round(this.carbonTotal)), `tCO2e (${this.carbonLogCount} รายการ)`],
      ['การใช้พลังงานไฟฟ้า', String(Math.round(this.energyUsage)), `kWh (${this.energyLogCount} รายการ)`],
      ['การใช้น้ำประปา', String(Math.round(this.waterUsage)), `m3 (${this.waterLogCount} รายการ)`],
      ['ปริมาณของเสียรวม', String(Math.round(this.wasteTotal)), `kg (${this.wasteLogCount} รายการ)`],
      ['คะแนนความยั่งยืน', String(this.greenScore), 'จาก 100 คะแนน'],
      [
        'ความคืบหน้าแบบประเมิน',
        `${this.criteriaProgressPercent}%`,
        `${this.criteriaCompletedCount}/${this.criteriaTotalCount} ข้อ`,
      ],
    ];
    const csv =
      '\uFEFF' +
      rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStr = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `greensync-summary-${dateStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private loadDashboardData() {
    if (!this.isStandardUser) {
      this.subscriptionService.getMyQuotas().subscribe({
        next: (quotas) => {
          this.quotaWarnings = [];
          (quotas || []).forEach((q: any) => {
            const used = q.used || 0;
            const limit = q.limit || 0;
            const featName = q.feature_name || q.feature_code || 'โควตา';
            if (limit > 0) {
              const usagePercent = (used / limit) * 100;
              if (usagePercent >= 80) {
                this.quotaWarnings.push(
                  `แจ้งเตือนสิทธิ์การใช้งาน: คุณใช้โควตาสำหรับ "${featName}" ไปแล้ว ${usagePercent.toFixed(0)}% (${used}/${limit})`,
                );
              }
            }
          });
          this.cdr.detectChanges();
        },
        error: () => {
          this.quotaWarnings = [];
        },
      });
    }

    const orgId = this.authService.getOrganizationId();
    const currentUser: any = this.authService.getUser();
    const myUnitId = currentUser?.org_unit_id ?? currentUser?.orgUnitId ?? null;
    if (this.isStandardUser && myUnitId) {
      this.selectedUnitId = String(myUnitId);
    }

    if (orgId) {
      this.orgBranchesService.getBranches(orgId).subscribe({
        next: (branches) => {
          this.orgBranches = Array.isArray(branches) ? branches : [];
          this.cdr.detectChanges();
        },
        error: () => {
          this.orgBranches = [];
        },
      });

      this.orgService.getOrganization(orgId).subscribe({
        next: (data: any) => {
          this.orgData = data;
          this.orgTarget = data?.target_reduction_percent || 0;
          this.cdr.markForCheck();
        },
        error: (err: any) => console.error('Failed to fetch organization', err),
      });

      if (!this.isStandardUser) {
        this.http.get<any[]>(`${environment.apiUrl}/audit-logs?org_id=${orgId}&limit=5`).subscribe({
          next: (logs: any[]) => {
            this.recentActivities = Array.isArray(logs) ? logs : [];
            this.cdr.detectChanges();
          },
          error: () => {
            this.recentActivities = [];
          },
        });
      }
    }

    try {
      this.greenService.getCriteriaList().subscribe({
        next: (criteria) => {
          const list = Array.isArray(criteria) ? criteria : [];
          const totalMax = list.reduce((sum, c) => sum + (c.max_score || 0), 0);
          const totalGot = list.reduce((sum, c) => sum + (c.current_score || 0), 0);
          this.greenScore = totalMax > 0 ? Math.round((totalGot / totalMax) * 100) : 0;
          this.criteriaTotalCount = list.length;
          this.criteriaCompletedCount = list.filter((c) => (c.current_score || 0) > 0).length;
          this.criteriaProgressPercent =
            this.criteriaTotalCount > 0
              ? Math.round((this.criteriaCompletedCount / this.criteriaTotalCount) * 100)
              : 0;
          this.cdr.markForCheck();

          if (this.chartsRendered) {
            setTimeout(() => {
              this.loadApexCharts().then((ApexCharts) => {
                if (document.querySelector('#apexSustainabilityGauge')) {
                  this.renderSustainabilityGauge(ApexCharts);
                }
              });
            }, 120);
          }
        },
        error: (err) => console.error('Failed to fetch criteria list', err),
      });
    } catch (err) {
      console.error('Failed to initialize criteria request', err);
    }

    this.requestsService.getRequests().subscribe({
      next: (requests) => {
        const list = requests || [];
        this.revisionCount = list.filter(
          (r) => r.status === 'REVISION_REQUIRED' || r.status === 'REJECTED',
        ).length;

        // Sort requests to find the latest overall
        const sorted = [...list].sort(
          (a, b) =>
            new Date(b.updated_at || b.created_at || 0).getTime() -
            new Date(a.updated_at || a.created_at || 0).getTime(),
        );
        const latest = sorted[0];

        // Check if the latest request is REJECTED (Failed)
        if (latest && latest.status === 'REJECTED') {
          this.assessmentFailed = true;
          this.rejectionComment =
            (latest as any).assessor_comment ||
            (latest as any).comment ||
            (latest as any).rejection_reason ||
            'ผลการประเมินรอบล่าสุดยังไม่เป็นไปตามเกณฑ์มาตรฐาน Green Office';
        } else {
          this.assessmentFailed = false;
        }

        // Find the latest APPROVED assessment
        const approved = list.find((r) => r.status === 'APPROVED');
        if (approved) {
          // Parse certified level safely (handling values like '🥇 ทอง (Gold)', '🥈 เงิน (Silver)', '🥉 ทองแดง (Bronze)')
          const rawLevel = approved.certified_level ? approved.certified_level.toUpperCase() : '';

          if (rawLevel.includes('GOLD') || rawLevel.includes('ทอง')) {
            this.certifiedLevel = 'GOLD';
          } else if (rawLevel.includes('SILVER') || rawLevel.includes('เงิน')) {
            this.certifiedLevel = 'SILVER';
          } else if (rawLevel.includes('BRONZE') || rawLevel.includes('ทองแดง')) {
            this.certifiedLevel = 'BRONZE';
          } else {
            // Robust score fallback if certifiedLevel is missing or unrecognized in DB
            const score = approved.total_score || 0;
            if (score >= 90) this.certifiedLevel = 'GOLD';
            else if (score >= 80) this.certifiedLevel = 'SILVER';
            else if (score >= 60) this.certifiedLevel = 'BRONZE';
            else this.certifiedLevel = null;
          }

          const cert = approved.certificates?.find(
            (c: any) => c.certificate_url || c.certificate_no,
          );
          if (cert) {
            this.certificate = cert;
            this.waitingForCertificate = false;
          } else {
            this.waitingForCertificate = true;
          }
        }
        this.cdr.markForCheck();
      },
      error: () => console.error('Could not fetch assessment requests'),
    });

    this.carbonService
      .getLogs()
      .pipe(
        timeout(8000),
        catchError((err) => {
          console.error('Could not fetch logs for dashboard', err);
          return of([] as CarbonLog[]);
        }),
        finalize(() => {
          this.isLoading.set(false);
          this.cdr.markForCheck();
          setTimeout(() => {
            if (this.chartsRendered) {
              this.renderAllCharts();
            }
          }, 50);
        }),
      )
      .subscribe((logs) => {
        this.allCarbonLogs = logs || [];
        this.applyCarbonUnitFilter(false);

        // Fetch AI Recommendations based on data
        this.fetchAIRecommendations();
      });
  }

  onUnitFilterChange() {
    this.applyCarbonUnitFilter(true);
  }

  get selectedUnitLabel(): string {
    if (this.selectedUnitId === 'ALL') return 'ภาพรวมทั้งองค์กร';
    const found = this.orgBranches.find(
      (b) => String(b.id) === String(this.selectedUnitId),
    );
    return found ? found.unit_name : 'ภาพรวมทั้งองค์กร';
  }

  private applyCarbonUnitFilter(reRenderCharts: boolean) {
    if (this.selectedUnitId === 'ALL') {
      this.carbonLogs = [...this.allCarbonLogs];
    } else {
      const targetId = Number(this.selectedUnitId);
      this.carbonLogs = this.allCarbonLogs.filter(
        (l: any) => Number(l.org_unit_id ?? l.orgUnitId) === targetId,
      );
    }

    this.carbonLogCount = this.carbonLogs.length;
    if (this.carbonLogs.length === 0) {
      this.carbonTotal = 0;
      this.energyUsage = 0;
      this.waterUsage = 0;
      this.wasteTotal = 0;
      this.wasteRecycled = 0;
      this.renewablePercentage = 0;
      this.energyLogCount = 0;
      this.waterLogCount = 0;
      this.wasteLogCount = 0;
    } else {
      // Backend stores total_emission in kgCO2e; convert to tCO2e (/ 1000) for dashboard display
      this.carbonTotal =
        this.carbonLogs.reduce((sum, log) => sum + (log.emission || 0), 0) / 1000;
      const energyLogs = this.carbonLogs.filter((l) => l.type === 'Electricity');
      const waterLogs = this.carbonLogs.filter((l) => l.type === 'Water');
      const wasteLogs = this.carbonLogs.filter((l) => l.type === 'Waste');

      this.energyLogCount = energyLogs.length;
      this.waterLogCount = waterLogs.length;
      this.wasteLogCount = wasteLogs.length;

      this.energyUsage = energyLogs.reduce((sum, l) => sum + (l.amount || 0), 0);
      this.waterUsage = waterLogs.reduce((sum, l) => sum + (l.amount || 0), 0);
      this.wasteTotal = wasteLogs.reduce((sum, l) => sum + (l.amount || 0), 0);

      const totalEnergy = this.energyUsage;
      const renewable = this.carbonLogs
        .filter((l) => l.type === 'RenewableEnergy' || l.type === 'Solar')
        .reduce((sum, l) => sum + (l.amount || 0), 0);
      this.renewablePercentage =
        totalEnergy > 0 ? Math.round((renewable / totalEnergy) * 100) : 0;

      this.wasteRecycled =
        wasteLogs.length > 0
          ? wasteLogs.reduce((sum, l) => sum + ((l as any).recycled_percent || 0), 0) /
            wasteLogs.length
          : 0;
    }

    this.cdr.detectChanges();
    if (reRenderCharts && this.chartsRendered) {
      setTimeout(() => this.renderAllCharts(), 30);
    }
  }

  private fetchAIRecommendations() {
    const energyTarget = this.orgData?.target_energy || 1000;
    const recycleTarget = this.orgData?.target_recycle || 50;
    const data = {
      weakPoints: [
        { topic: 'พลังงาน', score: this.energyUsage > energyTarget ? 'สูงเกินเกณฑ์' : 'ปกติ' },
        {
          topic: 'รีไซเคิล',
          score: this.wasteRecycled < recycleTarget ? 'ต้องปรับปรุง' : 'ผ่านเกณฑ์',
        },
      ],
    };
    this.insightsService
      .getRecommendations(data)
      .pipe(
        timeout(8000),
        catchError(() => of({ recommendations: [] })),
        finalize(() => {
          this.isGeneratingAI.set(false);
          this.cdr.markForCheck();
        }),
      )
      .subscribe((res) => {
        this.aiRecommendations = res?.recommendations || [];
      });
  }

  ngAfterViewInit() {
    this.chartsRendered = true;
    setTimeout(() => {
      if (!this.isLoading()) {
        this.renderAllCharts();
      }
    }, 100);
  }

  private renderAllCharts() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loadApexCharts()
      .then((ApexCharts) => {
        try {
          if (document.querySelector('#apexMainChart')) {
            this.renderMainChart(ApexCharts);
          }
          if (document.querySelector('#apexSustainabilityGauge')) {
            this.renderSustainabilityGauge(ApexCharts);
          }
          if (document.querySelector('#apexGreenEnergyGauge')) {
            this.renderGreenEnergyGauge(ApexCharts);
          }
          if (document.querySelector('#apexCarbonDonut')) {
            this.renderCarbonDonut(ApexCharts);
          }
          if (document.querySelector('#apexEnergyBar')) {
            this.renderEnergyBar(ApexCharts);
          }
        } catch (err) {
          console.error('Dashboard chart render error:', err);
        }
      })
      .catch((err) => console.error('Failed to load ApexCharts:', err));
  }

  formatActivityLabel(log: any): string {
    if (log?.comment) return String(log.comment);
    if (log?.description) return String(log.description);
    const actionMap: Record<string, string> = {
      UPDATE_SCORE: 'อัปเดตคะแนนประเมินตนเอง',
      UPLOAD_EVIDENCE: 'อัปโหลดไฟล์หลักฐาน',
      LOG_CARBON: 'บันทึกข้อมูลคาร์บอน',
      SUBMIT_ASSESSMENT: 'ส่งคำขอรับรองสำนักงานสีเขียว',
      APPROVE: 'อนุมัติผลการประเมิน',
      REJECT: 'ตีกลับให้แก้ไขข้อมูล',
    };
    const action = String(log?.action || 'ACTIVITY').toUpperCase();
    return actionMap[action] || action;
  }

  formatImpactLabel(impact: any): string {
    const v = String(impact || '').trim().toUpperCase();
    if (v === 'HIGH' || v === 'สูง') return 'สูง';
    if (v === 'MEDIUM' || v === 'ปานกลาง') return 'ปานกลาง';
    if (v === 'LOW' || v === 'ต่ำ') return 'ต่ำ';
    return String(impact || '-');
  }

  formatActivityDate(value: any): string {
    if (!value) return '';
    try {
      const d = Array.isArray(value)
        ? new Date(value[0], (value[1] || 1) - 1, value[2] || 1, value[3] || 0, value[4] || 0)
        : new Date(value);
      if (Number.isNaN(d.getTime())) return '';
      return d.toLocaleString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }

  setMainChartType(type: 'area' | 'bar' | 'donut') {
    if (this.mainChartType === type) return;
    this.mainChartType = type;
    if (isPlatformBrowser(this.platformId)) {
      this.loadApexCharts().then((ApexCharts) => {
        this.renderMainChart(ApexCharts);
      });
    }
  }

  private loadApexCharts(): Promise<any> {
    this.apexChartsPromise ??= import('apexcharts').then((module) => module.default);
    return this.apexChartsPromise;
  }

  ngOnDestroy() {
    [
      this.mainChart,
      this.sustainabilityGauge,
      this.greenEnergyGauge,
      this.carbonDonut,
      this.energyBar,
    ].forEach((chart) => chart?.destroy?.());
    this.mainChart = null;
    this.sustainabilityGauge = null;
    this.greenEnergyGauge = null;
    this.carbonDonut = null;
    this.energyBar = null;
  }

  private renderMainChart(ApexCharts: any) {
    if (this.mainChart) this.mainChart.destroy();

    // Core data
    const scope1Data = this.getMonthlyData(this.carbonLogs, 'Scope1');
    const scope2Data = this.getMonthlyData(this.carbonLogs, 'Scope2');
    const scope3Data = this.getMonthlyData(this.carbonLogs, 'Scope3');

    // In the main trend chart, let's show Scope 1 and Scope 2 (most significant)
    // or aggregate Scope 2+3 if the subtitle says Scope 3.
    // Let's stick to the labels: Scope 1 and Scope 3 (as placeholders for Indirect)
    const combinedIndirect = scope2Data.map((val, idx) => val + scope3Data[idx]);

    const categories = [
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.',
    ];

    let options: any;

    if (this.mainChartType === 'donut') {
      // Donut/Pie Mode
      const scope1Total = Number(scope1Data.reduce((a, b) => a + b, 0).toFixed(2));
      const indirectTotal = Number(combinedIndirect.reduce((a, b) => a + b, 0).toFixed(2));
      const grandTotal = scope1Total + indirectTotal;
      options = {
        chart: { type: 'donut', height: 350, fontFamily: "'IBM Plex Sans Thai', sans-serif" },
        series: [scope1Total, indirectTotal],
        labels: ['ทางตรง (Scope 1)', 'ทางอ้อม (Scope 2 & 3)'],
        colors: ['#0284c7', '#059669'],
        plotOptions: {
          pie: {
            donut: {
              size: '70%',
              labels: {
                show: true,
                name: { show: true, fontSize: '13px', color: '#6b7280' },
                value: {
                  show: true,
                  fontSize: '20px',
                  fontWeight: 600,
                  color: '#111827',
                  formatter: (val: any) => `${Number(val).toFixed(1)} tCO₂e`,
                },
                total: {
                  show: true,
                  showAlways: true,
                  label: 'รวมทั้งหมด',
                  formatter: () => `${grandTotal.toFixed(1)} tCO₂e`,
                },
              },
            },
          },
        },
        dataLabels: { enabled: false },
        legend: {
          position: 'bottom',
          fontSize: '13px',
          fontWeight: 500,
          labels: { colors: '#374151' },
          markers: { radius: 12 },
        },
        stroke: { show: true, colors: ['#ffffff'], width: 2 },
        tooltip: { theme: 'light', style: { fontSize: '12px', fontFamily: "'IBM Plex Sans Thai', sans-serif" } },
      };
    } else {
      // Area or Bar Mode
      options = {
        chart: {
          type: this.mainChartType,
          height: 350,
          toolbar: { show: false },
          fontFamily: "'IBM Plex Sans Thai', sans-serif",
          stacked: this.mainChartType === 'bar',
        },
        series: [
          { name: 'ทางตรง (Scope 1)', data: scope1Data },
          { name: 'ทางอ้อม (Scope 2 & 3)', data: combinedIndirect },
        ],
        colors: ['#0ea5e9', '#10b981'],
        dataLabels: { enabled: false },
        stroke: {
          curve: 'smooth',
          width: this.mainChartType === 'area' ? 2 : 0,
          colors: this.mainChartType === 'area' ? ['#0ea5e9', '#10b981'] : ['transparent'],
        },
        fill: {
          type: this.mainChartType === 'area' ? 'gradient' : 'solid',
          gradient:
            this.mainChartType === 'area'
              ? { shadeIntensity: 1, opacityFrom: 0.15, opacityTo: 0.0, stops: [0, 90, 100] }
              : undefined,
          opacity: 1,
        },
        plotOptions: {
          bar: { columnWidth: '50%', borderRadius: 2 },
        },
        xaxis: {
          categories: categories,
          labels: { style: { colors: '#6b7280', fontSize: '11px', fontWeight: 500 } },
          axisBorder: { show: false },
          axisTicks: { show: false },
          tooltip: { enabled: false },
        },
        yaxis: {
          min: 0,
          labels: {
            style: { colors: '#9ca3af', fontSize: '11px', fontWeight: 500 },
            offsetX: -10,
            formatter: (val: number) => Number(val).toFixed(1),
          },
        },
        grid: {
          borderColor: '#f3f4f6',
          strokeDashArray: 0,
          xaxis: { lines: { show: false } },
          yaxis: { lines: { show: true } },
          padding: { top: 0, right: 0, bottom: 0, left: 10 },
        },
        legend: {
          position: 'top',
          horizontalAlign: 'right',
          markers: { radius: 12 },
          fontSize: '12px',
          fontWeight: 500,
          labels: { colors: '#4b5563' },
        },
        tooltip: { theme: 'light', style: { fontSize: '12px', fontFamily: "'IBM Plex Sans Thai', sans-serif" } },
      };
    }

    this.mainChart = new ApexCharts(document.querySelector('#apexMainChart'), options);
    this.mainChart.render();
  }

  private getMonthlyData(logs: CarbonLog[], scopeType: 'Scope1' | 'Scope2' | 'Scope3'): number[] {
    const monthlyValues = new Array(12).fill(0);
    const currentYear = new Date().getFullYear();

    logs.forEach((log) => {
      const logDate = new Date(log.date);
      if (logDate.getFullYear() === currentYear) {
        const month = logDate.getMonth();
        const type = (log.type || '').toLowerCase();

        let belongsTo = '';
        if (type.includes('gasoline') || type.includes('diesel')) belongsTo = 'Scope1';
        else if (type.includes('electric')) belongsTo = 'Scope2';
        else belongsTo = 'Scope3';

        if (belongsTo === scopeType) {
          monthlyValues[month] += (log.emission || 0) / 1000;
        }
      }
    });

    return monthlyValues;
  }

  private getEnergyUsageByMonth(logs: CarbonLog[]): { renewable: number[]; grid: number[] } {
    const renewable = new Array(12).fill(0);
    const grid = new Array(12).fill(0);
    const currentYear = new Date().getFullYear();

    logs.forEach((log) => {
      const logDate = new Date(log.date);
      if (
        logDate.getFullYear() === currentYear &&
        (log.type || '').toLowerCase().includes('electric')
      ) {
        const month = logDate.getMonth();
        // For now, let's assume all electricity is grid unless we have a flag
        grid[month] += log.amount || 0;
      }
    });

    return { renewable, grid };
  }

  private renderSustainabilityGauge(ApexCharts?: any) {
    if (!ApexCharts) return;
    if (this.sustainabilityGauge) this.sustainabilityGauge.destroy();
    const score = this.greenScore || 0;
    const options = {
      chart: { type: 'radialBar', height: 260, fontFamily: "'IBM Plex Sans Thai', sans-serif" },
      series: [score],
      colors: ['#059669'], // Deeper Emerald
      plotOptions: {
        radialBar: {
          hollow: { size: '70%' },
          track: { background: '#f3f4f6', strokeWidth: '100%' },
          dataLabels: {
            name: { show: false },
            value: {
              fontSize: '36px',
              fontWeight: 600,
              color: '#111827',
              offsetY: 12,
              show: true,
              formatter: (val: any) => val,
            },
          },
        },
      },
      stroke: { lineCap: 'round' },
    };
    this.sustainabilityGauge = new ApexCharts(
      document.querySelector('#apexSustainabilityGauge'),
      options,
    );
    this.sustainabilityGauge.render();
  }

  private renderGreenEnergyGauge(ApexCharts: any) {
    if (this.greenEnergyGauge) this.greenEnergyGauge.destroy();
    const options = {
      chart: { type: 'radialBar', height: 260, offsetY: -20, sparkline: { enabled: true } },
      series: [this.renewablePercentage || 0],
      colors: ['#0ea5e9'], // Stripe Blue
      plotOptions: {
        radialBar: {
          startAngle: -90,
          endAngle: 90,
          track: { background: '#f3f4f6', strokeWidth: '97%', margin: 5 },
          dataLabels: {
            name: { show: false },
            value: {
              offsetY: -2,
              fontSize: '32px',
              fontWeight: 600,
              color: '#111827',
              formatter: (val: any) => val + '%',
            },
          },
        },
      },
      grid: { padding: { top: -10 } },
      fill: {
        type: 'gradient',
        gradient: {
          shade: 'light',
          shadeIntensity: 0.4,
          inverseColors: false,
          opacityFrom: 1,
          opacityTo: 1,
          stops: [0, 50, 53, 91],
        },
      },
    };

    this.greenEnergyGauge = new ApexCharts(
      document.querySelector('#apexGreenEnergyGauge'),
      options,
    );
    this.greenEnergyGauge.render();
  }

  private renderCarbonDonut(ApexCharts: any) {
    if (this.carbonDonut) this.carbonDonut.destroy();
    const scope1 =
      this.carbonLogs
        .filter((l) => {
          const t = (l.type || '').toLowerCase();
          return t.includes('gasoline') || t.includes('diesel');
        })
        .reduce((s, l) => s + (l.emission || 0), 0) / 1000;
    const scope2 =
      this.carbonLogs
        .filter((l) => (l.type || '').toLowerCase().includes('electric'))
        .reduce((s, l) => s + (l.emission || 0), 0) / 1000;
    const scope3 =
      this.carbonLogs
        .filter((l) => {
          const t = (l.type || '').toLowerCase();
          return !(t.includes('electric') || t.includes('gasoline') || t.includes('diesel'));
        })
        .reduce((s, l) => s + (l.emission || 0), 0) / 1000;

    const options = {
      chart: { type: 'donut', height: 250, fontFamily: "'IBM Plex Sans Thai', sans-serif" },
      series: [scope1, scope2, scope3],
      labels: ['Scope 1', 'Scope 2', 'Scope 3'],
      colors: ['#0284c7', '#059669', '#14b8a6'],
      plotOptions: {
        pie: {
          donut: {
            size: '72%',
            labels: {
              show: true,
              name: {
                show: true,
                fontSize: '12px',
                color: '#64748b',
                offsetY: -6,
              },
              value: {
                show: true,
                fontSize: '22px',
                fontWeight: 600,
                color: '#111827',
                offsetY: 6,
                formatter: (val: any) => Number(val).toFixed(1) + ' t',
              },
              total: {
                show: true,
                showAlways: true,
                label: 'รวมทั้งหมด',
                fontSize: '12px',
                color: '#64748b',
                formatter: () => this.carbonTotal.toFixed(1) + ' t',
              },
            },
          },
        },
      },
      dataLabels: { enabled: false },
      legend: {
        position: 'bottom',
        fontSize: '12px',
        fontWeight: 500,
        labels: { colors: '#4b5563' },
        markers: { radius: 12 },
      },
      stroke: { show: true, colors: ['#ffffff'], width: 2 },
    };
    this.carbonDonut = new ApexCharts(document.querySelector('#apexCarbonDonut'), options);
    this.carbonDonut.render();
  }

  private renderEnergyBar(ApexCharts: any) {
    if (this.energyBar) this.energyBar.destroy();
    const { renewable, grid } = this.getEnergyUsageByMonth(this.carbonLogs);
    const options = {
      chart: {
        type: 'bar',
        height: 260,
        toolbar: { show: false },
        fontFamily: 'Inter, sans-serif',
        stacked: true,
      },
      series: [
        { name: 'พลังงานหมุนเวียน (Renewable)', data: renewable },
        { name: 'ไฟฟ้าจากสายส่ง (Grid)', data: grid },
      ],
      colors: ['#059669', '#0d9488'], // Emerald (Renewable) & Teal (Grid)
      plotOptions: { bar: { columnWidth: '45%', borderRadius: 4 } },
      dataLabels: { enabled: false },
      xaxis: {
        categories: [
          'ม.ค.',
          'ก.พ.',
          'มี.ค.',
          'เม.ย.',
          'พ.ค.',
          'มิ.ย.',
          'ก.ค.',
          'ส.ค.',
          'ก.ย.',
          'ต.ค.',
          'พ.ย.',
          'ธ.ค.',
        ],
        axisBorder: { show: false },
        axisTicks: { show: false },
        labels: { style: { colors: '#6b7280', fontSize: '11px', fontWeight: 500 } },
      },
      yaxis: {
        min: 0,
        labels: {
          style: { colors: '#9ca3af', fontSize: '11px', fontWeight: 500 },
          formatter: (val: number) => Math.round(val).toLocaleString(),
        },
      },
      grid: {
        borderColor: '#f3f4f6',
        strokeDashArray: 0,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
      },
      legend: {
        position: 'top',
        horizontalAlign: 'right',
        fontSize: '12px',
        fontWeight: 500,
        labels: { colors: '#4b5563' },
        markers: { radius: 12 },
      },
      tooltip: { theme: 'light', style: { fontSize: '12px', fontFamily: 'Inter' } },
    };
    this.energyBar = new ApexCharts(document.querySelector('#apexEnergyBar'), options);
    this.energyBar.render();
  }

  async exportPDF() {
    if (!isPlatformBrowser(this.platformId)) return;
    const element = document.getElementById('dashboard-wrapper');
    if (!element) return;
    const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
      import('jspdf'),
      import('html2canvas'),
    ]);
    const canvas = await html2canvas(element, { scale: 2 });
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF('p', 'mm', 'a4');
    const imgWidth = 210;
    const pageHeight = 295;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;
    let heightLeft = imgHeight;
    let position = 0;
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;
    while (heightLeft >= 0) {
      position = heightLeft - imgHeight;
      pdf.addPage();
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }
    pdf.save(`GreenSync_Report_Dashboard.pdf`);
  }
}
