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
import { catchError, forkJoin, of } from 'rxjs';
import { ExecutiveService } from '../services/executive.service';

@Component({
  selector: 'app-executive-leaderboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './leaderboard.html',
  styleUrls: ['./leaderboard.css'],
})
export class ExecutiveLeaderboardComponent implements OnInit, OnDestroy {
  private executiveService = inject(ExecutiveService);
  private platformId = inject(PLATFORM_ID);
  private cdr = inject(ChangeDetectorRef);
  private destroyRef = inject(DestroyRef);

  leaderboardData: any[] = [];
  isLoading = true;
  orgName = '';

  private rankChart: any = null;

  ngOnInit() {
    this.loadLeaderboard();
  }

  ngOnDestroy() {
    this.rankChart?.destroy();
  }

  loadLeaderboard() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoading = true;
    this.cdr.detectChanges();

    forkJoin({
      dashboard: this.executiveService.getDashboard().pipe(catchError(() => of(null))),
      leaderboard: this.executiveService.getLeaderboard().pipe(catchError(() => of([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ dashboard, leaderboard }) => {
          this.orgName = dashboard?.orgName || '';

          // Aggregate duplicate unit names (e.g. NULL org_unit_id mapped to หน่วยงานกลาง) and convert kgCO2e -> tCO2e
          const unitMap = new Map<
            string,
            { emissionKg: number; score: number; reduction: number }
          >();
          for (const item of leaderboard || []) {
            const name = (item.unitName || 'หน่วยงานกลาง').trim();
            const prev = unitMap.get(name);
            const emissionKg = Number(item.totalEmission || 0);
            const score = Number(item.assessmentScore || 0);
            const reduction = Number(item.reductionPercent || 0);
            if (prev) {
              prev.emissionKg += emissionKg;
              prev.score = Math.max(prev.score, score);
            } else {
              unitMap.set(name, { emissionKg, score, reduction });
            }
          }

          const sorted = Array.from(unitMap.entries())
            .map(([unitName, v]) => ({
              unitName,
              totalEmission: Math.round((v.emissionKg / 1000) * 100) / 100, // tCO2e
              auditScore: Math.round(v.score),
              reductionPercent: v.reduction,
            }))
            .sort((a, b) => a.totalEmission - b.totalEmission);

          this.leaderboardData = sorted.map((item, idx) => {
            const score = item.auditScore;
            let certifiedLevel = 'รอการประเมิน';
            let badgeClass = 'neutral';
            if (score >= 90) {
              certifiedLevel = 'ดีเยี่ยม (ทอง)';
              badgeClass = 'gold';
            } else if (score >= 80) {
              certifiedLevel = 'ดีมาก (เงิน)';
              badgeClass = 'silver';
            } else if (score >= 60) {
              certifiedLevel = 'ดี (ทองแดง)';
              badgeClass = 'bronze';
            }
            return {
              rank: idx + 1,
              unitName: item.unitName,
              totalEmission: item.totalEmission,
              auditScore: score,
              certifiedLevel,
              badgeClass,
              trend:
                item.reductionPercent > 10 ? 'up' : item.reductionPercent < 0 ? 'down' : 'neutral',
            };
          });

          this.isLoading = false;
          this.cdr.detectChanges();

          setTimeout(() => {
            this.renderCharts();
          }, 80);
        },
        error: (err) => {
          console.error('Failed to load leaderboard', err);
          this.isLoading = false;
          this.cdr.detectChanges();
        },
      });
  }

  private renderCharts() {
    if (!isPlatformBrowser(this.platformId) || this.leaderboardData.length === 0) return;

    import('apexcharts').then((module) => {
      const ApexCharts = module.default;

      if (this.rankChart) this.rankChart.destroy();

      const options = {
        chart: {
          type: 'bar',
          height: 340,
          toolbar: { show: false },
          fontFamily: 'IBM Plex Sans Thai, sans-serif',
        },
        series: [
          {
            name: 'การปล่อยคาร์บอนรวม (tCO₂e)',
            data: this.leaderboardData.map((d) => d.totalEmission),
          },
        ],
        colors: ['#059669'],
        plotOptions: {
          bar: {
            horizontal: false,
            columnWidth: '42%',
            borderRadius: 8,
            dataLabels: { position: 'top' },
          },
        },
        dataLabels: {
          enabled: true,
          formatter: (val: any) => `${Number(val).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
          offsetY: -20,
          style: { colors: ['#475569'], fontSize: '12px', fontWeight: 600 },
        },
        xaxis: {
          categories: this.leaderboardData.map((d) => d.unitName),
          labels: { style: { colors: '#64748b', fontWeight: 500 } },
        },
        yaxis: {
          title: { text: 'ปริมาณคาร์บอน (tCO₂e)', style: { color: '#64748b', fontWeight: 600 } },
          labels: { style: { colors: '#64748b' } },
        },
        grid: { borderColor: 'rgba(226, 232, 240, 0.8)', strokeDashArray: 4 },
        tooltip: {
          theme: 'light',
          y: {
            formatter: (val: any) =>
              `${Number(val).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} tCO₂e`,
          },
        },
      };

      const el = document.querySelector('#rankChart');
      if (el) {
        this.rankChart = new ApexCharts(el, options);
        this.rankChart.render();
      }
    });
  }
}
