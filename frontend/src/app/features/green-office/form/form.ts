import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AssessmentCardComponent } from '../../../shared/components/assessment/assessment-card/assessment-card';
import { ScoreType } from '../../../shared/components/assessment/score-selector/score-selector';
import {
  ActivityScorePickerComponent,
  ActivityPickItem,
  ActivityScoreChange,
} from '../../../shared/components/assessment/activity-score-picker/activity-score-picker';
import { timeout } from 'rxjs';
import { AssessmentDataService } from '../services/assessment-data.service';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../environments/environment';
import { clampNumber, escapeHtml } from '../../../shared/security/html-escape';
import { CATEGORY_WEIGHTS } from '../../../core/utils/category-scoring';

interface Category {
  id: number;
  title: string;
  progress: number;
  status: string;
  totalWeight: number;
  currentScore: number;
}

interface Question {
  detailId: number;
  id: string;
  title: string;
  description: string;
  implementationStatus: string;
  score: number | null;
  details: string;
  fileCount: number;
  status: string;
  max_score: number;
  // Additive (Phase 3) — from criteria.score_type/allowed_values, never hardcoded here.
  scoreType: ScoreType;
  allowedValues: number[];
}

@Component({
  selector: 'app-green-office-form',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, AssessmentCardComponent, ActivityScorePickerComponent],
  templateUrl: './form.html',
  styleUrl: './form.css',
})
export class GreenOfficeFormComponent implements OnInit {
  private assessmentData = inject(AssessmentDataService);

  private toast = inject(ToastService);
  private platformId = inject(PLATFORM_ID);

  // ชื่อหมวด (title) hardcode ไว้เพราะ DB ไม่มีเก็บ
  private categoryTitles: { [key: number]: string } = {
    1: 'หมวดที่ 1 การกำหนดนโยบายและการวางแผน',
    2: 'หมวดที่ 2 การสื่อสารและสร้างจิตสำนึก',
    3: 'หมวดที่ 3 การใช้ทรัพยากรและพลังงาน',
    4: 'หมวดที่ 4 การจัดการของเสีย',
    5: 'หมวดที่ 5 สภาพแวดล้อมและความปลอดภัย',
    6: 'หมวดที่ 6 การจัดซื้อจัดจ้างที่เป็นมิตรกับสิ่งแวดล้อม',
    7: 'หมวดที่ 7 การดำเนินงานเพื่อความต่อเนื่อง',
  };

  private categoryWeights: { [key: number]: number } = {
    1: 25,
    2: 15,
    3: 15,
    4: 15,
    5: 15,
    6: 15,
    7: 10,
  };

  categories: Category[] = [];
  allQuestions: { [key: number]: Question[] } = {};

  activeCategory = 1;
  isLoading = true;
  errorMsg = '';
  assessmentId: number | null = null;
  showAIModal = false;
  aiLoading = false;
  aiResult: any = null;
  private http = inject(HttpClient);

  questions: Question[] = [];
  activeSubCategory: string = '';
  subCategories: string[] = [];

  // Additive (Phase 3) — read from the draft API response, never computed on the frontend.
  certificationType: string | null = null;
  category7MinRequired = 3;
  category7MaxCount = 0;

  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.loadCriteria();
  }

  loadCriteria(): void {
    this.isLoading = true;
    this.errorMsg = '';
    this.assessmentData
      .getDraft()
      .pipe(timeout(8000))
      .subscribe({
        next: (data: any) => {
          try {
            if (!data || !data.details || data.details.length === 0) {
              this.errorMsg = 'ไม่พบข้อมูลแบบร่างประเมินในระบบ';
              this.isLoading = false;
              return;
            }
            this.assessmentId = data.id;
            this.certificationType = data.organization?.certification_type ?? null;
            this.category7MinRequired = data.category7?.activity_min_required ?? 3;
            this.category7MaxCount = data.category7?.activity_max_count ?? 0;
            this.buildFromApiData(data.details);
            this.cdr.markForCheck();
          } catch (e: any) {
            console.error('Error parsing assessment data:', e);
            this.errorMsg = 'เกิดข้อผิดพลาดในการประมวลผลข้อมูล: ' + e.message;
          } finally {
            this.isLoading = false;
            this.cdr.markForCheck();
          }
        },
        error: (err) => {
          console.error('Failed to load assessment draft', err);
          if (err.name === 'TimeoutError') {
            this.errorMsg =
              'การเชื่อมต่อล่าช้าเกินไป กรุณาตรวจสอบอินเทอร์เน็ตหรือติดต่อผู้ดูแลระบบ';
          } else {
            this.errorMsg =
              'ไม่สามารถโหลดข้อมูลแบบร่างได้ (' +
              (err.message || err.statusText || 'Unknown Error') +
              ')';
          }
          this.isLoading = false;
          this.cdr.markForCheck();
        },
      });
  }

  private buildFromApiData(details: any[]): void {
    // สร้าง allQuestions โดยจัดกลุ่มตาม category_number
    const grouped: { [key: number]: Question[] } = {};
    const catNums = new Set<number>();

    for (const detail of details) {
      const item = detail.criteria;
      const catNum = item.category_number ?? 1;
      catNums.add(catNum);
      if (!grouped[catNum]) grouped[catNum] = [];
      // No silent fallback for max_score — a guessed default (the old code used "?? 5") let a
      // category 1-6 criterion whose real max_score is 4 quietly look like it could score 5. If
      // the API ever omits it, surface that loudly instead of rendering a wrong-but-plausible UI;
      // score-selector independently refuses to render any button when allowedValues is empty.
      if (item.max_score == null) {
        console.error(
          `[GreenOfficeForm] criteria ${item.criteria_code ?? item.id} is missing max_score from the API`,
        );
      }
      // Same none/partial/complete thresholds as assessment-card's onScoreChange/statusLabel —
      // hardcoded ">=4"/">=1" here used to assume every criterion is LEVEL_0_5 (max=4), which
      // made 7.1 (max=40) show "complete" on initial load for any self_score >= 4.
      const implMax = item.max_score ?? (item.score_type === 'LEVEL_0_5' || item.score_type == null ? 4 : null);
      grouped[catNum].push({
        detailId: detail.id,
        id: item.criteria_code || String(item.id),
        title: item.criteria_name,
        description: item.description || '',
        implementationStatus:
          detail.self_score == null || detail.self_score <= 0
            ? 'none'
            : implMax != null && detail.self_score >= implMax
              ? 'complete'
              : 'partial',
        // 0 is a legitimately-answered score (e.g. "not done" or an unselected 7.2 activity),
        // not "unanswered" — must stay null only when truly absent, same bug class as
        // recalculateProgress() below.
        score: detail.self_score ?? null,
        details: detail.applicant_comment || '',
        fileCount: detail.evidence_files ? detail.evidence_files.length : 0,
        status: detail.self_score > 0 ? 'ดำเนินการแล้ว' : 'ยังไม่เริ่ม',
        max_score: item.max_score,
        scoreType: (item.score_type as ScoreType) ?? 'LEVEL_0_5',
        allowedValues: item.allowed_values ?? [],
      });
    }
    this.allQuestions = grouped;

    // สร้าง categories จาก catNums ที่มีจริงใน DB
    const sortedCatNums = Array.from(catNums).sort((a, b) => a - b);
    this.categories = sortedCatNums.map((num) => ({
      id: num,
      title: this.categoryTitles[num] ?? `หมวดที่ ${num}`,
      progress: 0,
      status: 'pending',
      totalWeight: this.categoryWeights[num] ?? 10,
      currentScore: 0,
    }));

    // อัปเดต Radar Chart Labels
    this.radarChartLabels = this.categories.map((c) => `หมวด ${c.id}`);

    // เลือก category แรกเป็นค่าเริ่มต้น
    if (this.categories.length > 0) {
      this.selectCategory(this.categories[0].id);
      this.recalculateAllCategoriesProgress();
    }
  }

  // No silent "|| 5" fallback — a missing max_score must shrink the computed total (contributes
  // 0) rather than silently assume a plausible-looking but wrong value. Logs once per call so a
  // persistently-missing field from the API is impossible to miss during testing.
  private safeMaxScore(q: Question): number {
    if (q.max_score == null) {
      console.error(`[GreenOfficeForm] criteria ${q.id} has no max_score — excluded from totals`);
      return 0;
    }
    return q.max_score;
  }

  recalculateAllCategoriesProgress() {
    this.categories.forEach((cat) => {
      const questions = this.allQuestions[cat.id] ?? [];
      // score !== null only — 0 is a legitimately answered value, not "unanswered" (same bug
      // class as the backend's self_score fix; this must match recalculateProgress() below).
      const answeredCount = questions.filter((q) => q.score !== null).length;
      cat.progress =
        questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

      const sumScores = questions.reduce((acc, q) => acc + (q.score || 0), 0);
      const maxPossible = questions.reduce((acc, q) => acc + this.safeMaxScore(q), 0);
      cat.currentScore =
        maxPossible > 0 ? Number(((sumScores / maxPossible) * cat.totalWeight).toFixed(2)) : 0;

      if (cat.progress === 100) cat.status = 'completed';
      else if (cat.progress > 0) cat.status = 'in-progress';
      else cat.status = 'pending';
    });

    this.renderRadarChart();
  }

  private radarChartInstance: any = null;
  private async renderRadarChart() {
    if (!isPlatformBrowser(this.platformId)) return;
    const el = document.querySelector('#radarChart');
    if (!el) return;

    try {
      const ApexCharts = (await import('apexcharts')).default;
      const seriesData = this.categories.map((c) =>
        Math.round((c.currentScore / c.totalWeight) * 100),
      );
      const categoriesLabels = this.categories.map((c) => `หมวด ${c.id}`);

      const options = {
        series: [{ name: 'คะแนนประเมิน (%)', data: seriesData }],
        chart: {
          height: 220,
          type: 'radar',
          fontFamily: "'IBM Plex Sans Thai', sans-serif",
          toolbar: { show: false },
        },
        xaxis: { categories: categoriesLabels },
        colors: ['#059669'],
        fill: { opacity: 0.25 },
        markers: { size: 3, colors: ['#059669'] },
      };

      if (this.radarChartInstance) {
        this.radarChartInstance.updateOptions(options);
      } else {
        this.radarChartInstance = new ApexCharts(el, options);
        this.radarChartInstance.render();
      }
    } catch {
      // Non-critical chart rendering fallback
    }
  }

  get filteredQuestions(): Question[] {
    if (!this.activeSubCategory) return this.questions;
    // "7.1" is both a subcategory AND its own single leaf criterion (no "7.1.N" children), so
    // a plain startsWith(sub + '.') check excludes it entirely — it must also match by equality.
    return this.questions.filter(
      (q) => q.id === this.activeSubCategory || q.id.startsWith(this.activeSubCategory + '.'),
    );
  }

  // 7.2.x's codes ("7.2.1".."7.2.5") all fall under subcategory "7.2" — 7.1 is its own
  // subcategory ("7.1") and never mixes in here, so this check alone is enough to isolate the
  // ACTIVITY_PICK group without re-checking each question's scoreType individually.
  get isActivityPickGroup(): boolean {
    return this.activeCategory === 7 && this.activeSubCategory === '7.2';
  }

  get activityPickItems(): ActivityPickItem[] {
    return this.filteredQuestions.map((q) => ({
      detailId: q.detailId,
      code: q.id,
      name: q.title,
      description: q.description,
      score: q.score,
      allowedValues: q.allowedValues,
      fileCount: q.fileCount,
    }));
  }

  onActivityChanged(event: ActivityScoreChange): void {
    const changedQ = this.filteredQuestions[event.index];
    const realIndex = this.questions.findIndex((q) => q.id === changedQ.id);
    if (realIndex > -1) {
      this.questions[realIndex] = {
        ...this.questions[realIndex],
        score: event.score,
        implementationStatus: event.score > 0 ? 'implemented' : 'none',
        status: event.score > 0 ? 'ดำเนินการแล้ว' : 'ยังไม่เริ่ม',
      };
    }
    this.recalculateProgress();
  }

  // UPGRADE-only applicants see just 7.1 (already filtered server-side) — warn, don't block, when
  // its score is below the 30-point upgrade_eligible threshold (Category7Scoring.isUpgradeEligible).
  get showUpgradeWarning(): boolean {
    if (this.certificationType !== 'UPGRADE') return false;
    const q71 = (this.allQuestions[7] ?? []).find((q) => q.id === '7.1');
    return !!q71 && q71.score !== null && q71.score < 30;
  }

  // Page 69's requirement box: how many of 7.2's 5 activities are currently selected (score > 0)
  // — same "score > 0 counts as selected" rule as the backend's Category7Breakdown.activitiesSelected().
  get category7ActivitiesSelected(): number {
    return (this.allQuestions[7] ?? []).filter(
      (q) => q.id.startsWith('7.2.') && q.score !== null && q.score > 0,
    ).length;
  }

  // RENEWAL applicants who submit with fewer than category7MinRequired activities selected will
  // score NONE for category 7 (backend's determineCategory7Level, page 69) — warn, don't block,
  // same non-blocking pattern as showUpgradeWarning above.
  get show72IncompleteWarning(): boolean {
    if (this.certificationType !== 'RENEWAL') return false;
    return this.category7ActivitiesSelected < this.category7MinRequired;
  }

  get activeCategoryTitle(): string {
    const category = this.categories.find((c) => c.id === this.activeCategory);
    return category ? category.title : '';
  }

  get activeCategoryData(): Category {
    return this.categories.find((c) => c.id === this.activeCategory) ?? this.categories[0];
  }

  // Category 7 (renewal/upgrade applicants only) is excluded here: per the official ปี 2569
  // criteria document it is a separate 100-point score (7.1=40 + 7.2=60) deciding the "Green
  // Office plus"/"platinum" upgrade tier, not part of the 1-6 core total shown here. It still
  // appears as its own category card above (categoryWeights[7] is display-only), it just isn't
  // summed into the Gold/Silver/Bronze total. Must stay in sync with the backend's
  // CategoryScoring.CATEGORY_WEIGHTS (greensync-backend-quarkus), which is the source of truth.
  get totalScore(): number {
    return Number(
      this.categories
        .filter((cat) => CATEGORY_WEIGHTS[cat.id] !== undefined)
        .reduce((acc, cat) => acc + cat.currentScore, 0)
        .toFixed(2),
    );
  }

  get assessmentLevel(): string {
    const score = this.totalScore;
    if (score >= 90) return 'ดีเยี่ยม';
    if (score >= 80) return 'ดีมาก';
    if (score >= 60) return 'ดี';
    return 'ควรปรับปรุง';
  }

  get levelClass(): string {
    const level = this.assessmentLevel;
    if (level.includes('Gold')) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    if (level.includes('Silver')) return 'bg-slate-200 text-slate-700 border-slate-300';
    if (level.includes('Bronze')) return 'bg-orange-100 text-orange-700 border-orange-200';
    return 'bg-red-100 text-red-700 border-red-200';
  }

  public radarChartLabels: string[] = [];

  selectCategory(id: number) {
    this.activeCategory = id;
    this.questions = this.allQuestions[id] ?? [];

    const subSet = new Set<string>();
    this.questions.forEach((q) => {
      const parts = q.id.split('.');
      if (parts.length >= 2) subSet.add(`${parts[0]}.${parts[1]}`);
    });
    this.subCategories = Array.from(subSet).sort();
    this.activeSubCategory = this.subCategories.length > 0 ? this.subCategories[0] : '';
  }

  selectSubCategory(subId: string) {
    this.activeSubCategory = subId;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  nextSubCategory() {
    const currentIndex = this.subCategories.indexOf(this.activeSubCategory);
    if (currentIndex < this.subCategories.length - 1) {
      this.selectSubCategory(this.subCategories[currentIndex + 1]);
    } else {
      const catIndex = this.categories.findIndex((c) => c.id === this.activeCategory);
      if (catIndex < this.categories.length - 1) {
        this.selectCategory(this.categories[catIndex + 1].id);
      }
    }
  }

  prevSubCategory() {
    const currentIndex = this.subCategories.indexOf(this.activeSubCategory);
    if (currentIndex > 0) {
      this.selectSubCategory(this.subCategories[currentIndex - 1]);
    } else {
      const catIndex = this.categories.findIndex((c) => c.id === this.activeCategory);
      if (catIndex > 0) {
        this.selectCategory(this.categories[catIndex - 1].id);
        this.activeSubCategory = this.subCategories[this.subCategories.length - 1];
      }
    }
  }

  onCardChanged(index: number, event: any) {
    // หา index จริงใน this.questions จาก filteredQuestions
    const changedQ = this.filteredQuestions[index];
    const realIndex = this.questions.findIndex((q) => q.id === changedQ.id);
    if (realIndex > -1) {
      this.questions[realIndex] = { ...this.questions[realIndex], ...event };
    }
    this.recalculateProgress();
  }

  recalculateProgress() {
    const catIndex = this.categories.findIndex((c) => c.id === this.activeCategory);
    if (catIndex > -1) {
      const cat = this.categories[catIndex];
      const questions = this.allQuestions[cat.id] ?? [];

      // score !== null only — 0 is a legitimately answered value (e.g. "ยังไม่มีการดำเนินการ" on
      // 7.1, or an explicitly-unselected 7.2 activity), not "unanswered"; must match
      // recalculateAllCategoriesProgress() above, which already gets this right.
      const answeredCount = questions.filter((q) => q.score !== null).length;
      cat.progress =
        questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

      const sumScores = questions.reduce((acc, q) => acc + (q.score || 0), 0);
      const maxPossible = questions.reduce((acc, q) => acc + this.safeMaxScore(q), 0);
      cat.currentScore =
        maxPossible > 0 ? Number(((sumScores / maxPossible) * cat.totalWeight).toFixed(2)) : 0;

      if (cat.progress === 100) cat.status = 'completed';
      else if (cat.progress > 0) cat.status = 'in-progress';
      else cat.status = 'pending';
    }

    this.renderRadarChart();
  }

  private buildDetailsPayload(): any[] {
    const detailsToUpdate: any[] = [];
    for (const catId in this.allQuestions) {
      this.allQuestions[catId].forEach((q) => {
        detailsToUpdate.push({
          assessment_detail_id: q.detailId,
          // q.score, not "q.score || 0" — null means "not yet answered" and must stay null so
          // the backend doesn't record it as a real, legitimately-answered 0 (same null-vs-zero
          // bug class fixed in ScoreTiers.findIncompleteDetails on the backend).
          self_score: q.score,
          applicant_comment: q.details || '',
        });
      });
    }
    return detailsToUpdate;
  }

  saveProgress() {
    if (!this.assessmentId) return;

    const payload = {
      total_score: this.totalScore,
      details: this.buildDetailsPayload(),
    };

    this.toast.success('กำลังบันทึกข้อมูลแบบร่าง...');
    this.assessmentData.updateDraft(this.assessmentId, payload).subscribe({
      next: () => this.toast.success('บันทึกฉบับร่างเรียบร้อยแล้ว!'),
      error: () => this.toast.error('ไม่สามารถบันทึกแบบร่างได้ กรุณาลองใหม่อีกครั้ง'),
    });
  }

  async downloadPDF() {
    this.toast.success('กำลังสร้างรายงานประเมินตนเอง (PDF)... กรุณารอสักครู่');

    try {
      const { jsPDF } = await import('jspdf');
      const { default: html2canvas } = await import('html2canvas');

      const printContainer = document.createElement('div');
      printContainer.style.position = 'absolute';
      printContainer.style.left = '-9999px';
      printContainer.style.top = '-9999px';
      printContainer.style.width = '800px';
      printContainer.style.padding = '0';
      printContainer.style.background = '#ffffff';
      printContainer.style.color = '#1e293b';

      // This report is assembled as an HTML string for html2canvas. Escape
      // every dynamic text value and normalize numeric values before they are
      // inserted into markup or inline styles.
      const assessmentLevel = escapeHtml(this.assessmentLevel);
      const assessmentId = escapeHtml(this.assessmentId || 'NEW-001');
      const totalScore = clampNumber(this.totalScore, 0, 100);
      const reportDate = escapeHtml(
        new Date().toLocaleDateString('th-TH', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        }),
      );

      let htmlContent = `
        <div style="font-family: 'Sarabun', 'Inter', sans-serif; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background: #ffffff; box-shadow: 0 4px 20px rgba(0,0,0,0.05);">
          <!-- Top Premium Banner -->
          <div style="background: linear-gradient(135deg, #064e3b 0%, #022c22 100%); padding: 40px; color: #ffffff; border-bottom: 4px solid #10b981; position: relative;">
            <div style="display: flex; justify-content: space-between; align-items: center;">
              <div>
                <h4 style="color: #34d399; margin: 0 0 5px 0; font-size: 13px; font-weight: 800; letter-spacing: 1.5px; text-transform: uppercase;">Green Sync Platform</h4>
                <h1 style="color: #ffffff; margin: 0; font-size: 26px; font-weight: 800; line-height: 1.2;">รายงานผลการประเมินตนเองอย่างเป็นทางการ</h1>
                <p style="color: #a7f3d0; margin: 8px 0 0 0; font-size: 14px;">โครงการประเมินสำนักงานสีเขียวที่เป็นมิตรกับสิ่งแวดล้อม (Green Office)</p>
              </div>
              <div style="border: 2px double #34d399; padding: 12px; border-radius: 8px; text-align: center; background: rgba(255,255,255,0.05); min-width: 130px;">
                <div style="color: #a7f3d0; font-size: 10px; font-weight: bold; text-transform: uppercase; margin-bottom: 2px;">ระดับผลการประเมิน</div>
                <div style="color: #ffffff; font-size: 16px; font-weight: 800;">${assessmentLevel}</div>
              </div>
            </div>
          </div>

          <div style="padding: 40px;">
            <!-- Document Meta Details Grid -->
            <div style="display: flex; justify-content: space-between; margin-bottom: 35px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px;">
              <div>
                <span style="display: block; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px;">ข้อมูลองค์กรและสิทธิ์</span>
                <span style="display: block; font-size: 15px; font-weight: bold; color: #0f172a; margin-bottom: 12px;">บัญชีผู้ดูแลระบบองค์กร (Organization Admin)</span>
                
                <span style="display: block; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px;">รหัสการประเมิน</span>
                <span style="display: block; font-size: 14px; font-family: monospace; font-weight: bold; color: #334155;">GS-SELF-${assessmentId}</span>
              </div>
              <div style="text-align: right;">
                <span style="display: block; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px;">วันที่จัดทำรายงาน</span>
                <span style="display: block; font-size: 15px; font-weight: bold; color: #0f172a; margin-bottom: 12px;">${reportDate}</span>
                
                <span style="display: block; font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: bold; margin-bottom: 4px;">มาตรฐานอ้างอิง</span>
                <span style="display: block; font-size: 14px; font-weight: bold; color: #047857;">Green Office 2569</span>
              </div>
            </div>

            <!-- Side-by-Side Premium Summary Cards -->
            <div style="display: flex; justify-content: space-between; gap: 24px; margin-bottom: 40px;">
              <!-- Score Showcase Card -->
              <div style="flex: 1; background: linear-gradient(135deg, #ecfdf5 0%, #d1fae5 100%); border: 1px solid #a7f3d0; border-radius: 12px; padding: 24px; text-align: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.02);">
                <span style="display: block; font-size: 12px; font-weight: 700; color: #065f46; text-transform: uppercase; margin-bottom: 8px;">คะแนนรวมที่ได้</span>
                <span style="font-size: 40px; font-weight: 900; color: #047857;">${totalScore}</span>
                <span style="font-size: 16px; color: #065f46; font-weight: 700;">/ 100</span>
                <span style="display: block; font-size: 11px; color: #065f46; margin-top: 8px; opacity: 0.8;">*คะแนนถ่วงน้ำหนักเฉลี่ยสมบูรณ์</span>
              </div>

              <!-- Status Grade Card -->
              <div style="flex: 1; background: linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%); border: 1px solid #bfdbfe; border-radius: 12px; padding: 24px; text-align: center; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.02);">
                <span style="display: block; font-size: 12px; font-weight: 700; color: #1e40af; text-transform: uppercase; margin-bottom: 8px;">เกณฑ์ประเมินเบื้องต้น</span>
                <span style="display: block; font-size: 26px; font-weight: 900; color: #1d4ed8; margin: 10px 0 5px 0;">ผ่านเกณฑ์มาตรฐาน</span>
                <span style="display: block; font-size: 12px; color: #1e40af; opacity: 0.8;">พร้อมสำหรับการยื่นขอรับตรวจประเมินจริง</span>
              </div>
            </div>

            <!-- Table Section -->
            <h5 style="font-size: 16px; color: #0f172a; font-weight: 800; border-left: 4px solid #10b981; padding-left: 12px; margin-bottom: 20px;">
              รายละเอียดและผลคะแนนจำแนกตามหมวดหมู่
            </h5>

            <table style="width: 100%; border-collapse: collapse; margin-bottom: 45px;">
              <thead>
                <tr style="background: #f1f5f9; text-align: left;">
                  <th style="padding: 14px 16px; font-size: 12px; font-weight: bold; color: #475569; border-radius: 8px 0 0 8px;">หมวดหมู่การประเมิน (Green Office Criteria)</th>
                  <th style="padding: 14px 16px; font-size: 12px; font-weight: bold; color: #475569; text-align: center; width: 100px;">สัดส่วน</th>
                  <th style="padding: 14px 16px; font-size: 12px; font-weight: bold; color: #475569; text-align: left; width: 180px;">ความคืบหน้า</th>
                  <th style="padding: 14px 16px; font-size: 12px; font-weight: bold; color: #475569; text-align: right; border-radius: 0 8px 8px 0; width: 110px;">คะแนนประเมิน</th>
                </tr>
              </thead>
              <tbody>
      `;

      this.categories.forEach((cat) => {
        const title = escapeHtml(cat.title);
        const progress = clampNumber(cat.progress, 0, 100);
        const currentScore = clampNumber(cat.currentScore, 0, 100);
        const totalWeight = clampNumber(cat.totalWeight, 0, 100);
        const isComplete = progress === 100;
        htmlContent += `
          <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 16px; font-size: 13px; font-weight: bold; color: #1e293b;">${title}</td>
            <td style="padding: 16px; font-size: 13px; text-align: center; color: #64748b;">${totalWeight} คะแนน</td>
            <td style="padding: 16px; vertical-align: middle;">
              <div style="display: flex; align-items: center; gap: 8px;">
                <span style="font-size: 11px; font-weight: bold; color: ${isComplete ? '#047857' : '#b45309'};">${progress}%</span>
                <div style="flex: 1; background-color: #f1f5f9; height: 6px; border-radius: 9999px; overflow: hidden; min-width: 100px; border: 1px solid #e2e8f0;">
                  <div style="background-color: ${isComplete ? '#10b981' : '#f59e0b'}; height: 6px; border-radius: 9999px; width: ${progress}%;"></div>
                </div>
              </div>
            </td>
            <td style="padding: 16px; font-size: 13px; text-align: right; font-weight: bold; color: #047857;">${currentScore} / ${totalWeight}</td>
          </tr>
        `;
      });

      htmlContent += `
              </tbody>
            </table>

            <!-- Signatures and Digital Stamp Seal Row -->
            <div style="display: flex; justify-content: space-between; align-items: flex-end; margin-top: 50px; border-top: 1px solid #f1f5f9; padding-top: 40px; margin-bottom: 15px;">
              <!-- Official Stamp (Left) -->
              <div style="text-align: left; flex: 1;">
                <div style="border: 3px double #059669; padding: 12px 18px; color: #059669; font-weight: 900; font-size: 13px; letter-spacing: 2px; text-transform: uppercase; border-radius: 8px; transform: rotate(-4deg); display: inline-block; background: #f0fdf4; border-style: double;">
                  <i class="fa-solid fa-circle-check" style="margin-right: 4px;"></i> GREEN SYNC CERTIFIED
                  <div style="font-size: 9px; font-weight: bold; margin-top: 4px; letter-spacing: 0px; text-align: center; color: #047857;">DIGITAL SUBMISSION SEAL</div>
                </div>
              </div>

              <!-- Audited & Approved Line (Right) -->
              <div style="text-align: right; min-width: 250px;">
                <div style="margin-bottom: 45px; border-bottom: 1px dashed #94a3b8; width: 100%; height: 20px;"></div>
                <div style="font-size: 13px; font-weight: bold; color: #334155;">ผู้รับผิดชอบการประเมินตนเอง</div>
                <div style="font-size: 11px; color: #64748b; margin-top: 4px;">แอดมินผู้ดูแลระบบความยั่งยืนขององค์กร</div>
              </div>
            </div>

          </div>

          <!-- Premium Corporate Footer -->
          <div style="background: #f8fafc; border-top: 1px solid #e2e8f0; padding: 20px 40px; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-size: 10px; color: #94a3b8;">เอกสารรายงานประเมินอย่างเป็นทางการเลขที่: GS-REP-${assessmentId}</span>
            <span style="font-size: 10px; color: #94a3b8;">ลิขสิทธิ์ © ${new Date().getFullYear()} Green Sync. All Rights Reserved.</span>
          </div>
        </div>
      `;

      printContainer.innerHTML = htmlContent;
      document.body.appendChild(printContainer);

      const canvas = await html2canvas(printContainer, {
        scale: 2,
        useCORS: true,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      const imgWidth = 210;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
      const safeFileId = String(this.assessmentId || 'Report').replace(/[^A-Za-z0-9_-]/g, '_');
      pdf.save(`GreenSync_Self_Assessment_${safeFileId}.pdf`);

      document.body.removeChild(printContainer);
      this.toast.success('ดาวน์โหลดรายงาน PDF สำเร็จแล้ว!');
    } catch (error) {
      console.error('Error generating PDF:', error);
      this.toast.error('ไม่สามารถดาวน์โหลด PDF ได้ในขณะนี้');
    }
  }

  submitAssessment() {
    const isAllComplete = this.categories.every((c) => c.progress === 100);

    if (isAllComplete) {
      if (!this.assessmentId) return;
      const payload = {
        status: 'SUBMITTED',
        total_score: this.totalScore,
        details: this.buildDetailsPayload(),
      };
      this.assessmentData.updateDraft(this.assessmentId, payload).subscribe({
        next: (res: any) => {
          const typeLabel =
            res?.certification_type_at_submission === 'UPGRADE'
              ? 'ขอยกระดับ (Upgrade)'
              : res?.certification_type_at_submission === 'RENEWAL'
                ? `ต่ออายุ (เคยต่ออายุมาแล้ว ${res?.renewal_count_at_submission ?? 0} ครั้ง)`
                : '';
          this.toast.success(
            `ส่งแบบประเมินเรียบร้อยแล้ว! คณะกรรมการจะดำเนินการตรวจประเมินในลำดับถัดไป${typeLabel ? ` (ใช้ประเภท: ${typeLabel})` : ''}`,
          );
        },
        error: (err) => {
          // Surface the backend's own Thai validation message (e.g. which criterion is still
          // incomplete) instead of a generic string that hides exactly what's wrong.
          const msg = err?.error?.message ?? 'เกิดข้อผิดพลาดในการส่งแบบประเมิน';
          this.toast.error(Array.isArray(msg) ? msg.join(', ') : String(msg));
        },
      });
    } else {
      this.toast.warning('กรุณากรอกข้อมูลให้ครบทุกหมวดก่อนส่งแบบประเมิน');
    }
  }

  formatImpactLabel(impact: any): string {
    const v = String(impact || '').trim().toUpperCase();
    if (v === 'HIGH' || v === 'สูง') return 'สูง';
    if (v === 'MEDIUM' || v === 'ปานกลาง') return 'ปานกลาง';
    if (v === 'LOW' || v === 'ต่ำ') return 'ต่ำ';
    return String(impact || '-');
  }

  analyzeAI() {
    const scoredWeak: any[] = [];
    const unanswered: any[] = [];

    Object.keys(this.allQuestions).forEach((catId: any) => {
      const qs = this.allQuestions[catId] || [];
      qs.forEach((q) => {
        if (q.score !== null && q.score > 0 && q.score < q.max_score) {
          scoredWeak.push({
            id: q.id,
            title: q.title,
            score: q.score,
            maxScore: q.max_score,
            comment: q.details,
          });
        } else if (q.score === null || q.score === 0) {
          unanswered.push({
            id: q.id,
            title: q.title,
            score: 0,
            maxScore: q.max_score,
            comment: q.details || 'ยังไม่ได้ดำเนินการ/ยังไม่ได้กรอกคะแนน',
          });
        }
      });
    });

    // Prioritize lowest scored items first, then fill with unanswered criteria (max 15 items for focused AI prompt)
    scoredWeak.sort((a, b) => a.score / (a.maxScore || 5) - b.score / (b.maxScore || 5));
    const weakPoints = [...scoredWeak, ...unanswered].slice(0, 15);

    this.aiLoading = true;
    this.showAIModal = true;
    this.aiResult = null;
    this.cdr.markForCheck();

    this.http
      .post<any>(`${environment.apiUrl}/gemini/recommendations`, { weakPoints })
      .pipe(timeout(25000))
      .subscribe({
        next: (res) => {
          this.aiResult = res;
          this.aiLoading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('AI Recommendations call failed:', err);
          if (err?.name === 'TimeoutError') {
            this.toast.warning('AI ใช้เวลานานเกินกำหนด (25 วินาที) กรุณาลองใหม่อีกครั้ง');
          } else {
            this.toast.error('ไม่สามารถดึงข้อมูลวิเคราะห์จาก AI ได้ในขณะนี้');
          }
          this.aiLoading = false;
          this.showAIModal = false;
          this.cdr.detectChanges();
        },
      });
  }
}
