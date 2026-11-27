import { Component, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser, Location } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { AssessorAssessment, OrgCarbonSummary } from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';

interface CategorySummary {
  categoryId: number;
  name: string;
  maxScore: number;
  score: number;
}

@Component({
  selector: 'app-assessor-report',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './report.html',
  styleUrl: './report.css',
})
export class AssessorReportComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private assessorService = inject(AssessorService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private location = inject(Location);

  assessmentId!: number;
  assessment: AssessorAssessment | null = null;
  categories: CategorySummary[] = [];
  maxScoreSum = 0;
  isLoading = true;
  carbonSummary: OrgCarbonSummary | null = null;
  currentYear = new Date().getFullYear() + 543; // à¸ž.à¸¨.

  ngOnInit() {
    this.assessmentId = Number(this.route.snapshot.paramMap.get('id'));
    if (this.assessmentId) {
      this.loadReport();
    }
  }

  loadReport() {
    this.isLoading = true;
    this.assessorService.getAssessment(this.assessmentId).subscribe({
      next: (data) => {
        this.assessment = data;
        this.calculateCategories();

        // à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸„à¸²à¸£à¹Œà¸šà¸­à¸™à¸‚à¸­à¸‡à¸­à¸‡à¸„à¹Œà¸à¸£
        if (data.org_id) {
          this.loadCarbonSummary(data.org_id);
        }

        this.isLoading = false;
        this.cdr.markForCheck();

        // Auto print if query param is set
        if (this.route.snapshot.queryParamMap.get('print') === 'true') {
          setTimeout(() => {
            this.print();
          }, 500);
        }
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('à¹‚à¸«à¸¥à¸”à¸£à¸²à¸¢à¸‡à¸²à¸™à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ');
        this.cdr.markForCheck();
      },
    });
  }

  loadCarbonSummary(orgId: number) {
    this.assessorService.getCarbonSummary(orgId).subscribe({
      next: (summary) => {
        this.carbonSummary = summary;
        this.cdr.markForCheck();
      },
      error: () => {
        // à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¸„à¸²à¸£à¹Œà¸šà¸­à¸™à¹€à¸›à¹‡à¸™à¸—à¸²à¸‡à¹€à¸¥à¸·à¸­à¸ à¹„à¸¡à¹ˆà¸•à¹‰à¸­à¸‡à¹à¸ˆà¹‰à¸‡ error
        this.carbonSummary = null;
      },
    });
  }

  calculateCategories() {
    if (!this.assessment || !this.assessment.details) return;

    const catMap = new Map<number, CategorySummary>();
    this.maxScoreSum = 0;

    for (const detail of this.assessment.details) {
      if (!detail.criteria) continue;
      const catNum = detail.criteria.category_number ?? detail.criteria.category_id ?? 0;
      const catName = detail.criteria.category_name ?? 'à¸«à¸¡à¸§à¸”à¸—à¸±à¹ˆà¸§à¹„à¸›';

      const existing = catMap.get(catNum);
      if (existing) {
        existing.maxScore += detail.criteria.max_score || 0;
        existing.score += detail.assessor_score || 0;
      } else {
        catMap.set(catNum, {
          categoryId: catNum,
          name: catName,
          maxScore: detail.criteria.max_score || 0,
          score: detail.assessor_score || 0,
        });
      }
    }

    this.categories = Array.from(catMap.values()).sort((a, b) => a.categoryId - b.categoryId);
    this.maxScoreSum = this.categories.reduce((sum, c) => sum + c.maxScore, 0);
  }

  /** à¸œà¸¥à¸à¸²à¸£à¸£à¸±à¸šà¸£à¸­à¸‡ (à¸ à¸²à¸©à¸²à¹„à¸—à¸¢à¸¥à¹‰à¸§à¸™) */
  get certLevelThai(): string {
    if (this.assessment?.certified_level) {
      return this.assessment.certified_level;
    }
    const score = this.assessment?.total_score || 0;
    if (score >= 90) return 'ðŸ¥‡ à¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œà¸£à¸°à¸”à¸±à¸šà¸—à¸­à¸‡';
    if (score >= 70) return 'ðŸ¥ˆ à¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œà¸£à¸°à¸”à¸±à¸šà¹€à¸‡à¸´à¸™';
    if (score >= 50) return 'ðŸ¥‰ à¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œà¸£à¸°à¸”à¸±à¸šà¸—à¸­à¸‡à¹à¸”à¸‡';
    return 'â€” à¹„à¸¡à¹ˆà¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œ';
  }

  /** backward compatibility */
  get certLevel(): string {
    return this.certLevelThai;
  }

  /** à¸Šà¸·à¹ˆà¸­ Scope à¸ à¸²à¸©à¸²à¹„à¸—à¸¢ */
  getScopeThaiLabel(scope: number): string {
    const labels: Record<number, string> = {
      1: 'à¸—à¸²à¸‡à¸•à¸£à¸‡ (Scope 1)',
      2: 'à¸žà¸¥à¸±à¸‡à¸‡à¸²à¸™ (Scope 2)',
      3: 'à¸—à¸²à¸‡à¸­à¹‰à¸­à¸¡ (Scope 3)',
    };
    return labels[scope] || `Scope ${scope}`;
  }

  /** à¸„à¸³à¸™à¸§à¸“à¹€à¸›à¸­à¸£à¹Œà¹€à¸‹à¹‡à¸™à¸•à¹Œà¹à¸–à¸š scope */
  getScopePercent(emission: number): number {
    if (!this.carbonSummary) return 0;
    const max = Math.max(...this.carbonSummary.scopes.map((s) => s.totalEmission), 1);
    return Math.max((emission / max) * 100, 5);
  }

  print() {
    if (isPlatformBrowser(this.platformId)) {
      window.print();
    }
  }

  goBack() {
    if (isPlatformBrowser(this.platformId)) {
      if (window.history.length > 1 && document.referrer) {
        this.location.back();
      } else {
        window.close(); // Close the tab if there's no history (e.g. opened via _blank)
      }
    }
  }

  formatDate(dateStr: string | undefined): string {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }
}
