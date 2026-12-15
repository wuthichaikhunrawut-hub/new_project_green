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
import { ExecutiveService } from '../services/executive.service';
import { InsightsService } from '../../../core/services/insights.service';
import {
  CarbonScopePoint,
  ExecutiveApprovedAssessment,
  ExecutiveDashboardResponse,
} from '../models/executive.model';

@Component({
  selector: 'app-executive-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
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
  filterErrorMessage = '';

  yearOptions: number[] = [];
  selectedStartYear: number | null = null;
  selectedEndYear: number | null = null;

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
  private unitChart: any | null = null;
  private scopeChart: any | null = null;
  private spark1: any | null = null;
  private spark2: any | null = null;
  private spark3: any | null = null;

  ngOnInit() {
    const currentYear = new Date().getFullYear();
    this.yearOptions = Array.from({ length: 7 }, (_, i) => currentYear - i);
    this.loadDashboardData();
  }

  onStartYearChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedStartYear = value ? Number(value) : null;
    this.loadDashboardData();
  }

  onEndYearChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedEndYear = value ? Number(value) : null;
    this.loadDashboardData();
  }

  resetYearFilter() {
    this.selectedStartYear = null;
    this.selectedEndYear = null;
    this.loadDashboardData();
  }

  ngOnDestroy() {
    this.unitChart?.destroy();
    this.scopeChart?.destroy();
    this.spark1?.destroy();
    this.spark2?.destroy();
    this.spark3?.destroy();
  }

  private loadDashboardData() {
    if (!isPlatformBrowser(this.platformId)) return;
    if (
      this.selectedStartYear != null &&
      this.selectedEndYear != null &&
      this.selectedStartYear > this.selectedEndYear
    ) {
      this.filterErrorMessage = 'ปีเริ่มต้นต้องไม่มากกว่าปีสิ้นสุด';
      this.cdr.markForCheck();
      return;
    }
    this.filterErrorMessage = '';
    this.isLoading = true;
    this.cdr.markForCheck();
    this.executiveService
      .getDashboard(this.selectedStartYear ?? undefined, this.selectedEndYear ?? undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (data) => {
        this.dashboardData = data;
        this.greenScore = Math.round(data.avgApprovedScore || 0);
        this.orgTarget = data.targetReductionPercent || 0;
        this.netZeroProgressPercent = data.netZeroProgressPercent || 0;
        this.approvedCount = data.approvedCount || 0;
        this.latestCertifiedLevel = data.latestCertifiedLevel || 'ยังไม่ได้รับรอง';
        this.carbonTotal = data.carbonByScope.reduce(
          (sum, item) => sum + Number(item.totalEmission || 0),
          0,
        );
        this.isLoading = false;

        this.cdr.markForCheck();

        // Render charts once data is available
        this.renderCharts();

        // Call AI insights after getting real data
        this.fetchAiInsights();
      },
      error: (err) => {
        console.error('Failed to load executive dashboard data', err);
        this.filterErrorMessage = err?.error?.message || 'ไม่สามารถโหลดข้อมูลแดชบอร์ดได้';
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  private fetchAiInsights() {
    if (!this.dashboardData) return;

    this.isLoadingSummary = true;
    this.isUpdatingSummary = true;
    this.isLoadingRecommendations = true;
    this.isUpdatingRecommendations = true;

    // Fetch AI Summary
    this.insightsService
      .getExecutiveSummary({
        greenScore: this.greenScore,
        carbonTotal: this.carbonTotal,
        orgTarget: this.orgTarget,
        extra: {
          industryAvg: 75,
          netZeroProgressPercent: this.netZeroProgressPercent,
          unitCount: this.dashboardData.carbonByUnit.length,
        },
      })
      .subscribe({
        next: (res: any) => {
          this.executiveSummary = res.summary;
          this.isLoadingSummary = false;
          this.isUpdatingSummary = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.executiveSummary = `ปัจจุบันองค์กร ${this.dashboardData?.orgName || ''} ปล่อยคาร์บอนรวมสะสม ${this.carbonTotal.toLocaleString()} tCO₂e โดยมีประสิทธิภาพเป้าหมายลดคาร์บอน ${this.orgTarget}% ซึ่งปัจจุบันมีความคืบหน้าโครงการ Net Zero อยู่ที่ ${this.netZeroProgressPercent}% และมีคะแนน Green Office เฉลี่ยอยู่ที่ ${this.greenScore}%`;
          this.isLoadingSummary = false;
          this.isUpdatingSummary = false;
          this.cdr.markForCheck();
        },
      });

    // Fetch AI Recommendations based on Weak Points
    this.insightsService
      .getRecommendations({
        weakPoints: ['Energy Consumption in Units', 'Scope 2 indirect emissions'],
      })
      .subscribe({
        next: (res: any) => {
          this.recommendations = res.recommendations || [];
          this.isLoadingRecommendations = false;
          this.isUpdatingRecommendations = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.recommendations = [];
          this.isLoadingRecommendations = false;
          this.isUpdatingRecommendations = false;
          this.cdr.markForCheck();
        },
      });
  }

  private renderCharts() {
    if (!isPlatformBrowser(this.platformId) || !this.dashboardData) return;
    import('apexcharts').then((module) => {
      const ApexCharts = module.default;

      this.renderUnitComparison(ApexCharts);
      this.renderScopeBreakdown(ApexCharts);
      this.renderSparklines(ApexCharts);
    });
  }

  private renderUnitComparison(ApexCharts: any) {
    if (this.unitChart) this.unitChart.destroy();
    if (!this.dashboardData) return;

    const unitData = this.dashboardData.carbonByUnit;
    const categories = unitData.map((u) => u.unitName || 'ไม่ระบุหน่วยงาน');
    const seriesData = unitData.map((u) => Math.round(u.totalEmission * 100) / 100);

    const options = {
      chart: {
        type: 'bar',
        height: 320,
        toolbar: { show: false },
        fontFamily: "'IBM Plex Sans Thai', system-ui, sans-serif",
        dropShadow: {
          enabled: true,
          top: 3,
          left: 3,
          blur: 6,
          opacity: 0.15,
          color: '#0d9488',
        },
      },
      series: [{ name: 'การปล่อยคาร์บอน (tCO₂e)', data: seriesData }],
      colors: ['#0d9488'],
      plotOptions: {
        bar: {
          horizontal: true,
          barHeight: '60%',
          borderRadius: 8,
          dataLabels: { position: 'end' },
        },
      },
      fill: {
        type: 'gradient',
        gradient: {
          shade: 'dark',
          type: 'vertical', // specular highlight down the center of horizontal bar
          shadeIntensity: 0.45,
          gradientToColors: ['#14b8a6'],
          inverseColors: false,
          opacityFrom: 0.95,
          opacityTo: 0.8,
          stops: [0, 50, 100], // Creates a shiny 3D cylinder effect!
        },
      },
      dataLabels: {
        enabled: true,
        formatter: (val: any) => `${val.toLocaleString()} tCO₂e`,
        style: { colors: ['#ffffff'], fontSize: '11px', fontWeight: 600 },
      },
      xaxis: {
        categories: categories,
        labels: { style: { colors: '#64748b', fontWeight: 500 } },
      },
      yaxis: {
        labels: { style: { colors: '#0f172a', fontWeight: 600, fontSize: '12px' } },
      },
      grid: { borderColor: 'rgba(203, 213, 225, 0.4)', strokeDashArray: 4 },
      tooltip: {
        theme: 'light',
        y: { formatter: (val: any) => `${val.toLocaleString()} tCO₂e` },
      },
    };

    const unitEl = document.querySelector('#apexUnitComparison');
    if (unitEl) {
      this.unitChart = new ApexCharts(unitEl, options);
      this.unitChart.render();
    }
  }

  private renderScopeBreakdown(ApexCharts: any) {
    if (this.scopeChart) this.scopeChart.destroy();
    if (!this.dashboardData) return;

    const scopeSums = [0, 0, 0]; // scope 1, 2, 3
    this.dashboardData.carbonByScope.forEach((item) => {
      if (item.scope >= 1 && item.scope <= 3) {
        scopeSums[item.scope - 1] += Number(item.totalEmission || 0);
      }
    });

    const options = {
      chart: {
        type: 'donut',
        height: 320,
        fontFamily: "'IBM Plex Sans Thai', system-ui, sans-serif",
        dropShadow: {
          enabled: true,
          top: 6,
          left: 4,
          blur: 10,
          opacity: 0.18,
          color: '#0f172a',
        },
      },
      series: scopeSums.map((v) => Math.round(v * 100) / 100),
      labels: [
        'Scope 1 (การปล่อยโดยตรง)',
        'Scope 2 (พลังงานนำเข้า)',
        'Scope 3 (การปล่อยทางอ้อมอื่นๆ)',
      ],
      colors: ['#10b981', '#0d9488', '#0891b2'],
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
                formatter: () => `${Math.round(this.carbonTotal).toLocaleString()} tCO₂e`,
              },
            },
          },
        },
      },
    };

    const scopeEl = document.querySelector('#apexScopeBreakdown');
    if (scopeEl) {
      this.scopeChart = new ApexCharts(scopeEl, options);
      this.scopeChart.render();
    }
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

    const carbonByYear = this.yearlyCarbonTotals(this.dashboardData?.carbonByScope ?? []);
    const scoreByYear = this.yearlyAvgScore(this.dashboardData?.approvedAssessments ?? []);
    const netZeroByYear = this.yearlyNetZeroProgress(carbonByYear);

    if (this.spark1) this.spark1.destroy();
    this.spark1 = new ApexCharts(document.querySelector('#apexSpark1'), {
      ...commonOptions,
      series: [{ data: this.sparklineSeries(scoreByYear, this.greenScore) }],
      colors: ['#0d9488'],
    });
    this.spark1.render();

    if (this.spark2) this.spark2.destroy();
    this.spark2 = new ApexCharts(document.querySelector('#apexSpark2'), {
      ...commonOptions,
      series: [{ data: this.sparklineSeries(carbonByYear, this.carbonTotal) }],
      colors: ['#2563eb'],
    });
    this.spark2.render();

    if (this.spark3) this.spark3.destroy();
    this.spark3 = new ApexCharts(document.querySelector('#apexSpark3'), {
      ...commonOptions,
      series: [{ data: this.sparklineSeries(netZeroByYear, this.netZeroProgressPercent) }],
      colors: ['#7c3aed'],
    });
    this.spark3.render();
  }

  private yearlyCarbonTotals(points: CarbonScopePoint[]): Map<number, number> {
    const byYear = new Map<number, number>();
    for (const p of points) {
      byYear.set(p.year, (byYear.get(p.year) || 0) + Number(p.totalEmission || 0));
    }
    return byYear;
  }

  private yearlyAvgScore(assessments: ExecutiveApprovedAssessment[]): Map<number, number> {
    const sums = new Map<number, { total: number; count: number }>();
    for (const a of assessments) {
      if (a.assessmentYear == null) continue;
      const entry = sums.get(a.assessmentYear) || { total: 0, count: 0 };
      entry.total += Number(a.totalScore || 0);
      entry.count += 1;
      sums.set(a.assessmentYear, entry);
    }
    const byYear = new Map<number, number>();
    sums.forEach((v, year) => byYear.set(year, Math.round((v.total / v.count) * 100) / 100));
    return byYear;
  }

  /** Mirrors the backend's calculateNetZeroProgressPercent formula (baseline vs a given year's
   * total, scaled by the org's target reduction %), evaluated per year instead of just the
   * latest, so the sparkline shows real progress over time instead of a fake trend. */
  private yearlyNetZeroProgress(carbonByYear: Map<number, number>): Map<number, number> {
    const byYear = new Map<number, number>();
    const baseYear = this.dashboardData?.baseYear;
    const target = this.orgTarget;
    const baseline = baseYear != null ? carbonByYear.get(baseYear) : undefined;
    if (baseline == null || baseline <= 0 || !target) return byYear;
    carbonByYear.forEach((total, year) => {
      const reductionPercent = ((baseline - total) / baseline) * 100;
      const progress = Math.max(0, Math.min(100, (reductionPercent / target) * 100));
      byYear.set(year, Math.round(progress * 100) / 100);
    });
    return byYear;
  }

  /** Real year-series sorted ascending, or a flat two-point line at `fallback` when there's no
   * history yet (e.g. a brand-new org) — never a fabricated trend. */
  private sparklineSeries(byYear: Map<number, number>, fallback: number): number[] {
    if (byYear.size === 0) return [fallback, fallback];
    const values = Array.from(byYear.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, value]) => value);
    // ApexCharts' sparkline area type needs at least 2 points to draw a line — a single year of
    // history would otherwise render as a single dot (or nothing) instead of a flat line.
    return values.length === 1 ? [values[0], values[0]] : values;
  }
}
