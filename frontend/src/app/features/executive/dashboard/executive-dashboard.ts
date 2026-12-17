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
    this.loadDashboardData();
  }

  ngOnDestroy() {
    this.unitChart?.destroy();
    this.scopeChart?.destroy();
    this.spark1?.destroy();
    this.spark2?.destroy();
    this.spark3?.destroy();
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

  private getAggregatedUnits(): { unitName: string; totalEmissionT: number }[] {
    const map = new Map<string, number>();
    for (const u of this.dashboardData?.carbonByUnit || []) {
      const name = (u.unitName || 'หน่วยงานกลาง').trim();
      map.set(name, (map.get(name) || 0) + Number(u.totalEmission || 0));
    }
    return Array.from(map.entries())
      .map(([unitName, kg]) => ({
        unitName,
        totalEmissionT: Math.round((kg / 1000) * 100) / 100,
      }))
      .sort((a, b) => b.totalEmissionT - a.totalEmissionT);
  }

  get scoreTrendLabel(): string {
    if (this.greenScore >= 90) return 'ผ่านเกณฑ์ดีเยี่ยม (ทอง)';
    if (this.greenScore >= 80) return 'ผ่านเกณฑ์ดีมาก (เงิน)';
    if (this.greenScore >= 60) return 'ผ่านเกณฑ์มาตรฐาน';
    return 'อยู่ระหว่างการประเมิน';
  }

  private fetchAiInsights() {
    if (!this.dashboardData) return;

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
          industryAvg: 75,
          netZeroProgressPercent: this.netZeroProgressPercent,
          unitCount: this.getAggregatedUnits().length,
        },
      })
      .pipe(
        timeout(25000),
        catchError(() =>
          of({
            summary: `ปัจจุบันองค์กร ${this.dashboardData?.orgName || ''} ปล่อยคาร์บอนรวมสะสม ${this.carbonTotal.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tCO₂e จากทั้งหมด ${this.getAggregatedUnits().length} หน่วยงาน โดยมีเป้าหมายลดคาร์บอน ${this.orgTarget}% และคะแนนเฉลี่ยที่ได้รับอนุมัติ ${this.greenScore} คะแนน`,
          }),
        ),
      )
      .subscribe({
        next: (res: any) => {
          this.executiveSummary = this.cleanAiText(res?.summary || '');
          this.isLoadingSummary = false;
          this.isUpdatingSummary = false;
          this.cdr.detectChanges();
        },
      });

    // Fetch AI Recommendations (with 25s timeout)
    this.insightsService
      .getRecommendations({
        weakPoints: ['Energy Consumption in Units', 'Scope 2 indirect emissions'],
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
          this.cdr.detectChanges();
        },
      });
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

      this.renderUnitComparison(ApexCharts);
      this.renderScopeBreakdown(ApexCharts);
      this.renderSparklines(ApexCharts);
    });
  }

  private renderUnitComparison(ApexCharts: any) {
    if (this.unitChart) this.unitChart.destroy();
    if (!this.dashboardData) return;

    const unitData = this.getAggregatedUnits();
    const categories = unitData.map((u) => u.unitName);
    const seriesData = unitData.map((u) => u.totalEmissionT);

    const options = {
      chart: {
        type: 'bar',
        height: 260,
        toolbar: { show: false },
        fontFamily: 'IBM Plex Sans Thai, sans-serif',
      },
      series: [{ name: 'การปล่อยคาร์บอน (tCO₂e)', data: seriesData }],
      colors: ['#059669'],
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

    this.unitChart = new ApexCharts(document.querySelector('#apexUnitComparison'), options);
    this.unitChart.render();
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

    if (this.spark1) this.spark1.destroy();
    this.spark1 = new ApexCharts(document.querySelector('#apexSpark1'), {
      ...commonOptions,
      series: [{ data: [65, 68, 70, 72, 75, 78, this.greenScore > 0 ? this.greenScore : 78] }],
      colors: ['#0d9488'],
    });
    this.spark1.render();

    if (this.spark2) this.spark2.destroy();
    this.spark2 = new ApexCharts(document.querySelector('#apexSpark2'), {
      ...commonOptions,
      series: [{ data: [100, 95, 88, 85, 82, 80, 78] }],
      colors: ['#2563eb'],
    });
    this.spark2.render();

    if (this.spark3) this.spark3.destroy();
    this.spark3 = new ApexCharts(document.querySelector('#apexSpark3'), {
      ...commonOptions,
      series: [
        {
          data: [
            0,
            10,
            25,
            45,
            60,
            80,
            this.netZeroProgressPercent > 0 ? this.netZeroProgressPercent : 85,
          ],
        },
      ],
      colors: ['#7c3aed'],
    });
    this.spark3.render();
  }
}
