import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { AssessorAssessment, OrgCarbonSummary } from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';
import { weightedCategoryBreakdown, CategoryScoreRow } from '../../../core/utils/category-scoring';
import { openPdfBlob } from '../../../core/utils/pdf-download';

interface CategorySummary {
  categoryId: number;
  name: string;
  weight: number;
  score: number;
}

@Component({
  selector: 'app-assessor-report',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, BrandLogoComponent],
  templateUrl: './report.html',
  styleUrl: './report.css',
})
export class AssessorReportComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private assessorService = inject(AssessorService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);
  private location = inject(Location);

  assessmentId!: number;
  assessment: AssessorAssessment | null = null;
  categories: CategorySummary[] = [];
  totalWeight = 0;
  isLoading = true;
  carbonSummary: OrgCarbonSummary | null = null;
  currentYear = new Date().getFullYear() + 543; // พ.ศ.
  isDownloadingPdf = false;

  ngOnInit() {
    this.assessmentId = Number(this.route.snapshot.paramMap.get('id'));
    if (this.assessmentId) {
      this.loadReport();
    }
  }

  getIndustryThaiLabel(type?: string | null): string {
    const key = String(type || '').trim().toLowerCase();
    const map: Record<string, string> = {
      office: 'สำนักงาน',
      factory: 'โรงงานอุตสาหกรรม',
      education: 'สถานศึกษา',
      healthcare: 'สถานพยาบาล',
      private: 'เอกชน',
      government: 'ภาครัฐ',
      other: 'ทั่วไป / อื่นๆ',
    };
    return map[key] || (key && !/^\?+$/.test(key) ? type! : '-');
  }

  loadReport() {
    this.isLoading = true;
    this.assessorService.getAssessment(this.assessmentId).subscribe({
      next: (data) => {
        this.assessment = data;
        this.calculateCategories();

        // โหลดข้อมูลคาร์บอนขององค์กร
        if (data.org_id) {
          this.loadCarbonSummary(data.org_id);
        }

        this.isLoading = false;
        this.cdr.detectChanges();

        // Auto print if query param is set
        if (this.route.snapshot.queryParamMap.get('print') === 'true') {
          setTimeout(() => {
            this.print();
          }, 500);
        }
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('โหลดรายงานไม่สำเร็จ');
        this.cdr.detectChanges();
      },
    });
  }

  loadCarbonSummary(orgId: number) {
    this.assessorService.getCarbonSummary(orgId).subscribe({
      next: (summary) => {
        this.carbonSummary = summary;
        this.cdr.detectChanges();
      },
      error: () => {
        // ข้อมูลคาร์บอนเป็นทางเลือก ไม่ต้องแจ้ง error
        this.carbonSummary = null;
      },
    });
  }

  // Weighted per-category breakdown — same formula as form.ts / CategoryScoring.java, via the
  // shared category-scoring util. A raw (unweighted) sum was previously computed here
  // independently and disagreed with assessment.total_score once that field was fixed to be
  // weighted, so this must stay on the same scale (out of each category's point weight, out of
  // 100 overall) as everywhere else.
  calculateCategories() {
    if (!this.assessment || !this.assessment.details) return;

    const rows: CategoryScoreRow[] = weightedCategoryBreakdown(
      this.assessment.details
        .filter((d) => d.criteria)
        .map((d) => ({
          categoryNumber: d.criteria!.category_number ?? d.criteria!.category_id,
          score: d.assessor_score,
          maxScore: d.criteria!.max_score,
        })),
    );

    this.categories = rows.map((row) => ({
      categoryId: row.categoryNumber,
      name: row.name,
      weight: row.weight,
      score: row.score,
    }));
    this.totalWeight = rows.reduce((sum, row) => sum + row.weight, 0);
  }

  /** ผลการรับรอง (ภาษาไทยล้วน) */
  get certLevelThai(): string {
    const raw = (this.assessment?.certified_level || '').trim();
    if (raw) {
      const upper = raw.toUpperCase();
      if (upper === 'GOLD' || raw === 'ทอง') return 'ผ่านเกณฑ์ระดับทอง';
      if (upper === 'SILVER' || raw === 'เงิน') return 'ผ่านเกณฑ์ระดับเงิน';
      if (upper === 'BRONZE' || raw === 'ทองแดง') return 'ผ่านเกณฑ์ระดับทองแดง';
      if (upper === 'PLATINUM') return 'ผ่านเกณฑ์ระดับแพลทินัม';
      if (upper === 'PLUS') return 'ผ่านเกณฑ์ระดับพลัส';
      if (upper === 'NONE' || upper === 'FAILED') return 'ไม่ผ่านเกณฑ์';
      return raw;
    }
    // Fallback for an assessment that has no certified_level yet. Thresholds and wording match
    // CategoryScoring.resolveCertifiedLevel on the backend, which is what ApprovalEngine stores —
    // the value already starts with "ระดับ", so the template must not add its own prefix.
    const score = this.assessment?.total_score || 0;
    if (score >= 90) return 'ระดับ ทอง (Gold)';
    if (score >= 80) return 'ระดับ เงิน (Silver)';
    if (score >= 60) return 'ระดับ ทองแดง (Bronze)';
    return 'ไม่ผ่านการรับรอง';
  }

  /** backward compatibility */
  get certLevel(): string {
    return this.certLevelThai;
  }

  /** ชื่อ Scope ภาษาไทย */
  getScopeThaiLabel(scope: number): string {
    const labels: Record<number, string> = {
      1: 'ทางตรง · Scope 1',
      2: 'พลังงาน · Scope 2',
      3: 'ทางอ้อม · Scope 3',
    };
    return labels[scope] || `Scope ${scope}`;
  }

  /** คำนวณเปอร์เซ็นต์แถบ scope */
  getScopePercent(emission: number): number {
    if (!this.carbonSummary) return 0;
    const max = Math.max(...this.carbonSummary.scopes.map((s) => s.totalEmission), 1);
    return Math.max((emission / max) * 100, 5);
  }

  print() {
    if (!isPlatformBrowser(this.platformId) || this.isDownloadingPdf) return;
    this.isDownloadingPdf = true;
    this.assessorService.downloadAssessorReportPdf(this.assessmentId).subscribe({
      next: (blob) => {
        openPdfBlob(blob);
        this.isDownloadingPdf = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.toast.error('สร้างรายงาน PDF ไม่สำเร็จ');
        this.isDownloadingPdf = false;
        this.cdr.detectChanges();
      },
    });
  }

  goBack() {
    if (isPlatformBrowser(this.platformId)) {
      if (window.history.length > 1 && document.referrer) {
        this.location.back();
      } else {
        this.router.navigate(['/assessor/assignments']);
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
