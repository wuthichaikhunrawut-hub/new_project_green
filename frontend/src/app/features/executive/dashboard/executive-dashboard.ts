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
import { catchError, of, timeout } from 'rxjs';
import { ExecutiveService } from '../services/executive.service';
import { InsightsService } from '../../../core/services/insights.service';
import { ExecutiveDashboardResponse } from '../models/executive.model';
import { ThaiDatePipe } from '../../../shared/pipes/thai-date-pipe';
import { certLevelKey } from '../../../core/utils/cert-level';

@Component({
  selector: 'app-executive-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, ThaiDatePipe],
  templateUrl: './executive-dashboard.html',
  styleUrls: ['./executive-dashboard.css'],
})
export class ExecutiveDashboardComponent implements OnInit, OnDestroy {
  private executiveService = inject(ExecutiveService);
  private insightsService = inject(InsightsService);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  dashboardData: ExecutiveDashboardResponse | null = null;
  isLoading = true;

  getCertLevelLabel(level?: string | null): string {
    const map: Record<string, string> = {
      PLATINUM: 'ระดับแพลทินัม',
      PLUS: 'ระดับพลัส',
      GOLD: 'ระดับทอง',
      SILVER: 'ระดับเงิน',
      BRONZE: 'ระดับทองแดง',
    };
    return map[(level || '').toUpperCase()] || level || '-';
  }

  formatYearBE(year?: number | null): string {
    if (!year) return '-';
    return String(year > 2400 ? year : year + 543);
  }

  greenScore = 0;
  carbonTotal = 0;
  orgTarget = 0;
  netZeroProgressPercent = 0;
  approvedCount = 0;
  latestCertifiedLevel = '';

  executiveSummary = '';
  isLoadingSummary = true;
  isUpdatingSummary = false;
  recommendations: any[] = [];
  isLoadingRecommendations = true;
  isUpdatingRecommendations = false;

  // Chart References
  private scopeChart: any | null = null;
  private spark1: any | null = null;
  private spark2: any | null = null;
  private spark3: any | null = null;

  ngOnInit() {
    this.loadDashboardData();
  }

  ngOnDestroy() {
    this.scopeChart?.destroy();
    this.spark1?.destroy();
    this.spark2?.destroy();
    this.spark3?.destroy();
  }

  /** The backend sends certifiedLevel as stored ("ระดับ ทอง (Gold)"); the old exact match on
   * 'GOLD'/'SILVER'/'BRONZE' never matched it, so no row ever got a level colour. */
  levelBadgeClass(level: string | null | undefined): string {
    switch (certLevelKey(level)) {
      case 'GOLD':
        return 'low';
      case 'SILVER':
        return 'medium';
      case 'BRONZE':
        return 'high';
      default:
        return '';
    }
  }

  get latestDataYear(): number {
    const years = (this.dashboardData?.carbonByScope || [])
      .map((item) => Number(item.year))
      .filter((y) => Number.isFinite(y) && y > 2000);
    return years.length > 0 ? Math.max(...years) : new Date().getFullYear();
  }

  loadDashboardData() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoading = true;
    this.cdr.detectChanges();
    this.executiveService
      .getDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (data) => {
        this.dashboardData = data;
        this.greenScore = Math.round(data.avgApprovedScore || 0);
        this.orgTarget = data.targetReductionPercent || 0;
        this.netZeroProgressPercent = Math.round(data.netZeroProgressPercent || 0);
        this.approvedCount = data.approvedCount || 0;
        this.latestCertifiedLevel = data.latestCertifiedLevel || 'ยังไม่ได้รับรอง';
        // Backend stores carbon emissions in kgCO2e; convert to tCO2e (/ 1000) for executive display
        const totalKg = (data.carbonByScope || []).reduce(
          (sum, item) => sum + Number(item.totalEmission || 0),
          0,
        );
        this.carbonTotal = Math.round((totalKg / 1000) * 100) / 100;
        this.isLoading = false;

        this.cdr.detectChanges();

        setTimeout(() => this.renderCharts(), 60);
        this.fetchAiInsights();
      },
      error: (err) => {
        console.error('Failed to load executive dashboard data', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  get scoreTrendLabel(): string {
    if (this.greenScore >= 90) return 'ผ่านเกณฑ์ดีเยี่ยม (ทอง)';
    if (this.greenScore >= 80) return 'ผ่านเกณฑ์ดีมาก (เงิน)';
    if (this.greenScore >= 60) return 'ผ่านเกณฑ์มาตรฐาน';
    return 'อยู่ระหว่างการประเมิน';
  }

  private fetchAiInsights(forceRefresh = false) {
    if (!this.dashboardData) return;

    const orgId = this.dashboardData.orgId ?? 'anon';
    let userId: string | number = 'anon';
    if (isPlatformBrowser(this.platformId)) {
      try {
        const stored = localStorage.getItem('currentUser');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (parsed?.id != null) userId = parsed.id;
        }
      } catch {
        // ignore storage errors
      }
    }
    const cacheKey = `exec_ai_cache_${orgId}_${userId}_${this.greenScore}_${this.carbonTotal}_${this.orgTarget}_${this.approvedCount}`;
    if (!forceRefresh && isPlatformBrowser(this.platformId)) {
      try {
        const cached = sessionStorage.getItem(cacheKey);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed?.summary) {
            this.executiveSummary = parsed.summary;
            this.recommendations = Array.isArray(parsed.recommendations) ? parsed.recommendations : [];
            this.isLoadingSummary = false;
            this.isUpdatingSummary = false;
            this.isLoadingRecommendations = false;
            this.isUpdatingRecommendations = false;
            this.cdr.detectChanges();
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }

    this.isLoadingSummary = true;
    this.isUpdatingSummary = true;
    this.isLoadingRecommendations = true;
    this.isUpdatingRecommendations = true;

    // Fetch AI Summary (with 25s timeout)
    this.insightsService
      .getExecutiveSummary({
        greenScore: this.greenScore,
        carbonTotal: this.carbonTotal,
        orgTarget: this.orgTarget,
        extra: {
          netZeroProgressPercent: this.netZeroProgressPercent,
        },
      })
      .pipe(
        timeout(25000),
        catchError(() =>
          of({
            summary: `ปัจจุบันองค์กร ${this.dashboardData?.orgName || ''} ปล่อยคาร์บอนรวมสะสม ${this.carbonTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tCO₂e โดยมีเป้าหมายลดคาร์บอน ${this.orgTarget}% และคะแนนเฉลี่ยที่ได้รับอนุมัติ ${this.greenScore} คะแนน`,
          }),
        ),
      )
      .subscribe({
        next: (res: any) => {
          this.executiveSummary = this.cleanAiText(res?.summary || '');
          this.isLoadingSummary = false;
          this.isUpdatingSummary = false;
          this.saveAiCache(cacheKey);
          this.cdr.detectChanges();
        },
      });

    // Derive weak points dynamically from actual org Scope emissions & Green Score
    const scopeTotals = new Map<number, number>();
    for (const pt of this.dashboardData?.carbonByScope || []) {
      scopeTotals.set(pt.scope, (scopeTotals.get(pt.scope) || 0) + (Number(pt.totalEmission) || 0));
    }
    const scopeLabels: Record<number, string> = {
      1: 'Scope 1 direct fuel & combustion emissions',
      2: 'Scope 2 purchased electricity & energy consumption',
      3: 'Scope 3 water, waste & paper indirect emissions',
    };
    const dynamicWeakPoints = Array.from(scopeTotals.entries())
      .filter(([, total]) => total > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .map(([scope]) => scopeLabels[scope] || `Scope ${scope} emissions`);
    if (this.greenScore > 0 && this.greenScore < 80) {
      dynamicWeakPoints.push(`Green Office score (${this.greenScore}%) below Gold/Silver tier`);
    }

    // Fetch AI Recommendations (with 25s timeout)
    this.insightsService
      .getRecommendations({
        weakPoints: dynamicWeakPoints.length > 0 ? dynamicWeakPoints : ['General ESG & carbon tracking baseline'],
      })
      .pipe(
        timeout(25000),
        catchError(() => of({ recommendations: [] })),
      )
      .subscribe({
        next: (res: any) => {
          this.recommendations = (res?.recommendations || []).map((r: any) => ({
            ...r,
            title: this.cleanAiText(r?.title || ''),
            action: this.cleanAiText(r?.action || ''),
          }));
          this.isLoadingRecommendations = false;
          this.isUpdatingRecommendations = false;
          this.saveAiCache(cacheKey);
          this.cdr.detectChanges();
        },
      });
  }

  private saveAiCache(cacheKey: string): void {
    if (!isPlatformBrowser(this.platformId) || !this.executiveSummary) return;
    try {
      sessionStorage.setItem(
        cacheKey,
        JSON.stringify({
          summary: this.executiveSummary,
          recommendations: this.recommendations,
        }),
      );
    } catch {
      // ignore storage quota errors
    }
  }

  private cleanAiText(raw: string): string {
    return String(raw || '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/__(.*?)__/g, '$1')
      .replace(/^#+\s*/gm, '')
      .replace(/^\s*[-*]\s+/gm, '• ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private renderCharts() {
    if (!isPlatformBrowser(this.platformId) || !this.dashboardData) return;
    import('apexcharts').then((module) => {
      const ApexCharts = module.default;

      this.renderScopeBreakdown(ApexCharts);
      this.renderSparklines(ApexCharts);
    });
  }

  private renderScopeBreakdown(ApexCharts: any) {
    if (this.scopeChart) this.scopeChart.destroy();
    if (!this.dashboardData) return;

    const scopeSums = [0, 0, 0]; // scope 1, 2, 3 in tCO2e
    this.dashboardData.carbonByScope.forEach((item) => {
      if (item.scope >= 1 && item.scope <= 3) {
        scopeSums[item.scope - 1] += Number(item.totalEmission || 0) / 1000;
      }
    });
    for (let i = 0; i < 3; i++) {
      scopeSums[i] = Math.round(scopeSums[i] * 100) / 100;
    }

    const options = {
      chart: {
        type: 'donut',
        height: 260,
        fontFamily: "'IBM Plex Sans Thai', sans-serif",
        dropShadow: {
          enabled: true,
          top: 6,
          left: 4,
          blur: 10,
          opacity: 0.14,
          color: '#0f172a',
        },
      },
      series: scopeSums.map((v) => Math.round(v * 100) / 100),
      labels: [
        'Scope 1 (การปล่อยโดยตรง)',
        'Scope 2 (พลังงานนำเข้า)',
        'Scope 3 (การปล่อยทางอ้อมอื่นๆ)',
      ],
      colors: ['#059669', '#0d9488', '#0284c7'],
      fill: {
        type: 'gradient',
        gradient: {
          shade: 'light',
          type: 'diagonal2',
          shadeIntensity: 0.25,
          opacityFrom: 0.95,
          opacityTo: 0.85,
          stops: [0, 100],
        },
      },
      legend: { position: 'bottom', fontWeight: 500, labels: { colors: '#475569' } },
      dataLabels: { enabled: true, formatter: (val: any) => `${val.toFixed(1)}%` },
      tooltip: {
        theme: 'light',
        y: { formatter: (val: any) => `${val.toLocaleString()} tCO₂e` },
      },
      plotOptions: {
        pie: {
          donut: {
            size: '65%',
            labels: {
              show: true,
              value: {
                show: true,
                fontSize: '20px',
                fontWeight: 700,
                color: '#0f172a',
                formatter: (val: any) => `${Number(val).toLocaleString()} tCO₂e`,
              },
              total: {
                show: true,
                showAlways: true, // Keep the total label completely static on hover!
                label: 'ปล่อยรวมทั้งหมด',
                color: '#64748b',
                fontSize: '13px',
                fontWeight: 600,
                formatter: () =>
                  `${this.carbonTotal.toLocaleString('th-TH', { maximumFractionDigits: 2 })} tCO₂e`,
              },
            },
          },
        },
      },
    };

    this.scopeChart = new ApexCharts(document.querySelector('#apexScopeBreakdown'), options);
    this.scopeChart.render();
  }

  private renderSparklines(ApexCharts: any) {
    const commonOptions = {
      chart: { type: 'area', width: '100%', height: '100%', sparkline: { enabled: true } },
      stroke: { curve: 'smooth', width: 2 },
      fill: {
        type: 'gradient',
        gradient: { shadeIntensity: 1, opacityFrom: 0.4, opacityTo: 0.05, stops: [0, 100] },
      },
      tooltip: {
        fixed: { enabled: false },
        x: { show: false },
        y: {
          title: {
            formatter: function () {
              return '';
            },
          },
        },
        marker: { show: false },
      },
    };

    if (this.spark1) {
      this.spark1.destroy();
      this.spark1 = null;
    }
    const scoreSeries = this.dashboardData?.scoreTrend || [];
    const spark1El = document.querySelector('#apexSpark1');
    if (spark1El && scoreSeries.length >= 2) {
      this.spark1 = new ApexCharts(spark1El, {
        ...commonOptions,
        series: [{ data: scoreSeries }],
        colors: ['#0d9488'],
      });
      this.spark1.render();
    }

    if (this.spark2) {
      this.spark2.destroy();
      this.spark2 = null;
    }
    const carbonSeries = this.dashboardData?.carbonTrend || [];
    const spark2El = document.querySelector('#apexSpark2');
    if (spark2El && carbonSeries.length >= 2) {
      this.spark2 = new ApexCharts(spark2El, {
        ...commonOptions,
        series: [{ data: carbonSeries }],
        colors: ['#2563eb'],
      });
      this.spark2.render();
    }

    if (this.spark3) {
      this.spark3.destroy();
      this.spark3 = null;
    }
    const spark3El = document.querySelector('#apexSpark3');
    if (spark3El && this.netZeroProgressPercent > 0) {
      this.spark3 = new ApexCharts(spark3El, {
        ...commonOptions,
        series: [{ data: [0, this.netZeroProgressPercent] }],
        colors: ['#7c3aed'],
      });
      this.spark3.render();
    }
  }
}
