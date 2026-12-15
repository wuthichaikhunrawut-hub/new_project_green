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
import { forkJoin } from 'rxjs';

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

    forkJoin({
      dashboard: this.executiveService.getDashboard(),
      leaderboard: this.executiveService.getLeaderboard(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: ({ dashboard, leaderboard }) => {
        this.orgName = dashboard.orgName;

        this.leaderboardData = (leaderboard || []).map((item) => {
          const score = Number(item.assessmentScore ?? 0);
          return {
            rank: item.rank,
            unitName: item.unitName || 'หน่วยงานกลาง',
            totalEmission: item.totalEmission,
            auditScore: score,
            certifiedLevel:
              score >= 80 ? 'ดีเยี่ยม (ทอง)' : score >= 70 ? 'ดีมาก (เงิน)' : 'ดี (ทองแดง)',
            badgeClass: score >= 80 ? 'gold' : score >= 70 ? 'silver' : 'bronze',
            trend:
              item.reductionPercent > 10 ? 'up' : item.reductionPercent < 0 ? 'down' : 'neutral',
          };
        });

        this.isLoading = false;
        this.cdr.markForCheck();

        setTimeout(() => {
          this.renderCharts();
        }, 100);
      },
      error: (err) => {
        console.error('Failed to load leaderboard', err);
        this.isLoading = false;
        this.cdr.markForCheck();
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
          height: 350,
          toolbar: { show: false },
          fontFamily: "'IBM Plex Sans Thai', system-ui, sans-serif",
        },
        series: [
          {
            name: 'การปล่อยคาร์บอนรวม (tCO₂e)',
            data: this.leaderboardData.map((d) => Math.round(d.totalEmission * 100) / 100),
          },
        ],
        colors: ['#0d9488'],
        plotOptions: {
          bar: {
            horizontal: false,
            columnWidth: '40%',
            borderRadius: 8,
            dataLabels: { position: 'top' },
          },
        },
        dataLabels: {
          enabled: true,
          formatter: (val: any) => `${val.toLocaleString()}`,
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
          y: { formatter: (val: any) => `${val.toLocaleString()} tCO₂e` },
        },
      };

      const rankEl = document.querySelector('#rankChart');
      if (rankEl) {
        this.rankChart = new ApexCharts(rankEl, options);
        this.rankChart.render();
      }
    });
  }
}
