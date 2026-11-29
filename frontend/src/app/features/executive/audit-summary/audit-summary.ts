import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ExecutiveService } from '../services/executive.service';

@Component({
  selector: 'app-executive-audit-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './audit-summary.html',
  styleUrls: ['./audit-summary.css'],
})
export class ExecutiveAuditSummaryComponent implements OnInit {
  private executiveService = inject(ExecutiveService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private destroyRef = inject(DestroyRef);

  auditData: any[] = [];
  isLoading = true;
  orgName = '';

  ngOnInit() {
    this.loadAuditSummary();
  }

  loadAuditSummary() {
    if (!isPlatformBrowser(this.platformId)) {
      this.isLoading = false;
      return;
    }
    this.isLoading = true;
    this.executiveService
      .getDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
      next: (data) => {
        this.orgName = data.orgName;

        this.auditData = data.approvedAssessments.map((assessment) => {
          const score = Number(assessment.totalScore || 0);
          return {
            unitName: assessment.assessmentYear
              ? `ผลประเมินปี ${assessment.assessmentYear}`
              : `ผลประเมิน #${assessment.id}`,
            overallProgress: score,
            overallStatus:
              score >= 80
                ? 'ผ่านเกณฑ์ดีเยี่ยม (ทอง)'
                : score >= 70
                  ? 'ผ่านเกณฑ์ดีมาก (เงิน)'
                  : 'ผ่านเกณฑ์ดี (ทองแดง)',
            statusClass: score >= 80 ? 'success' : score >= 70 ? 'warning' : 'danger',
            categories: [],
          };
        });

        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load audit summary', err);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }
}
