import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  inject,
} from '@angular/core';
import { CommonModule, Location, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, finalize, of, timeout } from 'rxjs';
import { RequestsService } from '../../../core/services/requests.service';
import { AssessorService } from '../../../core/services/assessor.service';
import { AuthService } from '../../../core/services/auth.service';
import { ToastService } from '../../../core/services/toast.service';
import { Assessment, AssessmentDetail } from '../../../core/models/assessment.model';
import { ThaiDatePipe } from '../../../shared/pipes/thai-date-pipe';
import { weightedCategoryTotal } from '../../../core/utils/category-scoring';
import { environment } from '../../../../environments/environment';

interface CarbonScope {
  scope: number;
  label: string;
  totalEmission: number;
  logCount: number;
}

interface CarbonSummary {
  orgId: number;
  orgName: string;
  scopes: CarbonScope[];
  totalEmission: number;
}

interface CategoryGroup {
  categoryNumber: number;
  categoryName: string;
  details: AssessmentDetail[];
}

export type CriterionStatusKey = 'PASS' | 'FAIL' | 'REVISION' | 'IN_PROGRESS' | 'UNSCORED';

@Component({
  selector: 'app-request-evaluate',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ThaiDatePipe],
  templateUrl: './request-evaluate.html',
  styleUrl: './request-evaluate.css',
})
export class RequestEvaluateComponent implements OnInit, OnDestroy {
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly requestsService = inject(RequestsService);
  private readonly assessorService = inject(AssessorService);
  private readonly authService = inject(AuthService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly platformId = inject(PLATFORM_ID);

  request: Assessment | null = null;
  isLoading = true;
  loadError = false;
  isSaving = false;
  saveState: 'idle' | 'saving' | 'saved' | 'error' = 'idle';
  hasUnsavedChanges = false;
  overallComment = '';

  // Navigation & Filtering (Left Panel)
  categoryGroups: CategoryGroup[] = [];
  expandedCategories: Record<number, boolean> = {};
  activeCategoryIndex = 0;
  activeDetailIndex = 0;
  searchQuery = '';
  statusFilter: 'ALL' | CriterionStatusKey = 'ALL';

  // Responsive Drawers & Right Panel Tab (Right Panel is Evidence-first)
  mobileLeftOpen = false;
  mobileRightOpen = false;
  rightPanelTab: 'evidence' | 'carbon' = 'evidence';

  // Carbon Summary (optional real data from backend)
  carbonSummary: CarbonSummary | null = null;
  carbonLoading = false;

  // Document Preview Modal
  previewFile: any | null = null;
  previewSafeUrl: SafeResourceUrl | null = null;
  previewKind: 'image' | 'pdf' | 'other' = 'other';
  previewFullscreen = false;

  // Request Additional Evidence Modal
  showEvidenceRequestModal = false;
  evidenceRequestDoc = '';
  evidenceRequestNote = '';

  // Unsaved Criterion Switch Guard
  pendingNavigation: (() => void) | null = null;
  showUnsavedSwitchModal = false;

  // Final Decision Modal & Incomplete Confirm Dialog
  showDecisionModal = false;
  showIncompleteDecisionConfirm = false;
  confirmAction: 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED' | null = null;
  showConfirm = false;
  confirmTitle = '';
  confirmMsg = '';
  showLeaveConfirm = false;

  private autoSaveTimer: ReturnType<typeof setInterval> | null = null;

  readonly CATEGORY_NAMES: Record<number, string> = {
    1: 'การกำหนดนโยบายและการวางแผน',
    2: 'การสื่อสารและสร้างจิตสำนึก',
    3: 'การใช้ทรัพยากรและพลังงาน',
    4: 'การจัดการของเสีย',
    5: 'สภาพแวดล้อมและความปลอดภัย',
    6: 'การจัดซื้อจัดจ้างที่เป็นมิตรกับสิ่งแวดล้อม',
    7: 'การดำเนินงานเพื่อความต่อเนื่อง',
  };

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.hasUnsavedChanges && this.canEdit) {
      event.preventDefault();
    }
  }

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (this.isLoading || !this.request) return;

    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
      if (this.canEdit && !this.isSaving) {
        event.preventDefault();
        this.saveEvaluation();
      }
      return;
    }

    if (event.key === 'Escape') {
      if (this.previewFile) {
        this.closePreview();
      } else if (this.showEvidenceRequestModal) {
        this.showEvidenceRequestModal = false;
      } else if (this.showUnsavedSwitchModal) {
        this.cancelSwitch();
      } else if (this.showConfirm) {
        this.onConfirmCancel();
      } else if (this.showLeaveConfirm) {
        this.showLeaveConfirm = false;
      } else if (this.showIncompleteDecisionConfirm) {
        this.showIncompleteDecisionConfirm = false;
      } else if (this.showDecisionModal) {
        this.showDecisionModal = false;
      }
      return;
    }

    const anyModalOpen =
      !!this.previewFile ||
      this.showEvidenceRequestModal ||
      this.showDecisionModal ||
      this.showIncompleteDecisionConfirm ||
      this.showUnsavedSwitchModal ||
      this.showConfirm ||
      this.showLeaveConfirm;

    if (anyModalOpen) return;

    if (event.altKey && event.key === 'ArrowRight' && this.hasNextCriterion) {
      event.preventDefault();
      this.nextCriterion();
    } else if (event.altKey && event.key === 'ArrowLeft' && this.hasPrevCriterion) {
      event.preventDefault();
      this.prevCriterion();
    }
  }

  canDeactivate(): boolean {
    if (!this.hasUnsavedChanges || !this.canEdit) return true;
    return confirm('มีการเปลี่ยนแปลงที่ยังไม่บันทึก ต้องการออกจากหน้านี้หรือไม่?');
  }

  get hasAssessorPermission(): boolean {
    if (typeof this.authService.getUser !== 'function') return true;
    const role = String(this.authService.getUser()?.role || '').toUpperCase();
    return role === 'ASSESSOR' || role === 'SYSTEM_ADMIN' || role === 'ADMIN';
  }

  get canEdit(): boolean {
    if (!this.hasAssessorPermission) return false;
    return this.request?.status !== 'APPROVED' && this.request?.status !== 'REJECTED';
  }

  get totalCount(): number {
    return this.request?.details?.length ?? 0;
  }

  get scoredCount(): number {
    return (
      this.request?.details?.filter(
        (d) => d.assessor_score !== null && d.assessor_score !== undefined,
      ).length ?? 0
    );
  }

  get unscoredCount(): number {
    return Math.max(0, this.totalCount - this.scoredCount);
  }

  get progressPercent(): number {
    if (!this.totalCount) return 0;
    return Math.round((this.scoredCount / this.totalCount) * 100);
  }

  get unifiedStatusBadge(): { label: string; cssClass: string } {
    const reqStatus = this.request?.status;
    if (reqStatus === 'APPROVED') {
      return { label: 'อนุมัติแล้ว', cssClass: 'ws-status-done' };
    }
    if (reqStatus === 'REJECTED') {
      return { label: 'ปฏิเสธ', cssClass: 'ws-status-rejected' };
    }
    if (reqStatus === 'REVISION_REQUESTED') {
      return { label: 'รอองค์กรแก้ไข', cssClass: 'ws-status-ready' };
    }
    if (this.totalCount > 0 && this.scoredCount >= this.totalCount) {
      return { label: 'ตรวจครบแล้ว', cssClass: 'ws-status-done' };
    }
    if (this.scoredCount > 0 || reqStatus === 'IN_REVIEW') {
      return { label: 'กำลังตรวจ', cssClass: 'ws-status-progress' };
    }
    return { label: 'รอตรวจ', cssClass: 'ws-status-idle' };
  }

  get allScoredAndHasComment(): boolean {
    if (!this.overallComment.trim()) return false;
    return this.scoredCount === this.totalCount && this.totalCount > 0;
  }

  get canFinalizeDecision(): boolean {
    return (
      this.canEdit &&
      this.allScoredAndHasComment &&
      !this.hasUnsavedChanges &&
      !this.isSaving
    );
  }

  get currentGroup(): CategoryGroup | null {
    return this.categoryGroups[this.activeCategoryIndex] ?? null;
  }

  get currentDetail(): AssessmentDetail | null {
    const group = this.currentGroup;
    if (!group || !group.details.length) return null;
    const safeIdx = Math.min(this.activeDetailIndex, group.details.length - 1);
    return group.details[safeIdx] ?? null;
  }

  get hasPrevCriterion(): boolean {
    return this.activeCategoryIndex > 0 || this.activeDetailIndex > 0;
  }

  get hasNextCriterion(): boolean {
    const group = this.currentGroup;
    if (!group) return false;
    return (
      this.activeCategoryIndex < this.categoryGroups.length - 1 ||
      this.activeDetailIndex < group.details.length - 1
    );
  }

  get canOpenDecisionModal(): boolean {
    return this.canEdit && this.totalCount > 0 && this.unscoredCount === 0;
  }

  openDecisionModal(): void {
    if (!this.canEdit) return;
    if (this.unscoredCount > 0) {
      this.showIncompleteDecisionConfirm = true;
      this.cdr.detectChanges();
      return;
    }
    this.showDecisionModal = true;
    this.cdr.detectChanges();
  }

  proceedIncompleteDecision(): void {
    this.showIncompleteDecisionConfirm = false;
    this.showDecisionModal = true;
    this.cdr.detectChanges();
  }

  saveAndNextCriterion(): void {
    if (this.hasUnsavedChanges && this.canEdit) {
      this.saveData(undefined, false, () => this.moveNextCriterion());
      return;
    }
    this.moveNextCriterion();
  }

  private moveNextCriterion(): void {
    const group = this.currentGroup;
    if (!group) return;
    if (this.activeDetailIndex < group.details.length - 1) {
      this.activeDetailIndex++;
    } else if (this.activeCategoryIndex < this.categoryGroups.length - 1) {
      this.activeCategoryIndex++;
      const nextGroup = this.categoryGroups[this.activeCategoryIndex];
      this.openOnlyCategory(nextGroup.categoryNumber);
      this.activeDetailIndex = 0;
    }
    this.scrollCenterToTop();
    this.scrollActiveSidebarIntoView();
  }

  get firstUnscoredInfo(): { code: string; catIndex: number; detailIndex: number } | null {
    const totalGroups = this.categoryGroups.length;
    for (let offset = 0; offset < totalGroups; offset++) {
      const gi = (this.activeCategoryIndex + offset) % totalGroups;
      const group = this.categoryGroups[gi];
      const startIdx = offset === 0 ? this.activeDetailIndex + 1 : 0;
      for (let di = startIdx; di < group.details.length; di++) {
        const d = group.details[di];
        if (d.assessor_score === null || d.assessor_score === undefined) {
          return {
            code: d.criteria?.criteria_code || `ข้อ ${di + 1}`,
            catIndex: gi,
            detailIndex: di,
          };
        }
      }
    }
    const curGroup = this.categoryGroups[this.activeCategoryIndex];
    if (curGroup) {
      for (let di = 0; di <= this.activeDetailIndex; di++) {
        const d = curGroup.details[di];
        if (d && (d.assessor_score === null || d.assessor_score === undefined)) {
          return {
            code: d.criteria?.criteria_code || `ข้อ ${di + 1}`,
            catIndex: this.activeCategoryIndex,
            detailIndex: di,
          };
        }
      }
    }
    return null;
  }

  get categoryEvidenceFiles(): any[] {
    const catNum = this.currentGroup?.categoryNumber;
    if (!catNum) return [];
    const all: any[] = (this.request as any)?.org_evidence_files ?? [];
    return all.filter((f) => {
      const cat = String(f.category ?? '').trim();
      if (!cat) return false;
      const match = cat.match(/(\d+)/);
      return match ? Number(match[1]) === catNum : false;
    });
  }

  get criterionEvidenceFiles(): any[] {
    return this.currentDetail?.evidence_files ?? [];
  }

  get uniqueCategoryEvidenceFiles(): any[] {
    const seenIds = new Set<number>();
    for (const f of this.criterionEvidenceFiles) {
      if (f?.id) seenIds.add(f.id);
    }
    return this.categoryEvidenceFiles.filter((f) => !(f?.id && seenIds.has(f.id)));
  }

  get allEvidenceForCurrentView(): Array<{ file: any; scope: 'criterion' | 'category' }> {
    const list: Array<{ file: any; scope: 'criterion' | 'category' }> = [];
    for (const f of this.criterionEvidenceFiles) {
      list.push({ file: f, scope: 'criterion' });
    }
    for (const f of this.uniqueCategoryEvidenceFiles) {
      list.push({ file: f, scope: 'category' });
    }
    return list;
  }

  get currentEvidenceWarning(): string | null {
    const item = this.currentDetail;
    if (!item) return null;
    if (this.allEvidenceForCurrentView.length > 0) {
      return null;
    }
    const max = Number(item.criteria?.max_score) || 5;
    if (
      item.self_score !== null &&
      item.self_score !== undefined &&
      Number(item.self_score) > 0
    ) {
      return `องค์กรประเมินตนเอง ${item.self_score}/${max} คะแนน แต่ยังไม่มีเอกสารหลักฐานสำหรับเกณฑ์หรือหมวดนี้ กรุณาตรวจสอบข้อมูลก่อนให้คะแนน`;
    }
    return 'ยังไม่มีเอกสารหลักฐานสำหรับเกณฑ์หรือหมวดนี้';
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.goBack();
      return;
    }
    if (isPlatformBrowser(this.platformId)) {
      this.loadRequest(id);
      this.autoSaveTimer = setInterval(() => {
        if (this.canEdit && this.request && this.hasUnsavedChanges && !this.isSaving) {
          this.saveData(undefined, true);
        }
      }, 30000);
    }
  }

  ngOnDestroy(): void {
    if (this.autoSaveTimer) clearInterval(this.autoSaveTimer);
  }

  loadRequest(id: string): void {
    this.isLoading = true;
    this.loadError = false;
    this.cdr.detectChanges();

    this.requestsService
      .getRequestById(id)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isLoading = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (data: Assessment) => {
          this.request = data;
          if (!Array.isArray(this.request.details)) this.request.details = [];
          this.request.details.forEach((item) => {
            item.auditor_comment = item.auditor_comment ?? '';
            if (!Array.isArray(item.evidence_files)) item.evidence_files = [];
          });
          this.overallComment = this.request.notes ?? '';
          this.hasUnsavedChanges = false;
          this.saveState = 'idle';
          this.buildCategoryGroups();
          this.cdr.detectChanges();

          if (this.request.org_id) {
            this.loadCarbonSummary(this.request.org_id);
          }
        },
        error: () => {
          this.loadError = true;
          this.toast.error('ไม่สามารถโหลดข้อมูลคำขอประเมินได้');
        },
      });
  }

  reloadCurrentRequest(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) this.loadRequest(id);
  }

  private loadCarbonSummary(orgId: number): void {
    this.carbonLoading = true;
    this.http
      .get<CarbonSummary>(`${environment.apiUrl}/assessor/organizations/${orgId}/carbon-summary`)
      .pipe(
        timeout(10000),
        catchError(() => of(null)),
      )
      .subscribe((data) => {
        this.carbonSummary = data;
        this.carbonLoading = false;
        this.cdr.detectChanges();
      });
  }

  private buildCategoryGroups(): void {
    if (!this.request?.details) return;
    const map = new Map<number, CategoryGroup>();

    for (const detail of this.request.details) {
      const cat = detail.criteria?.category_number ?? 1;
      if (!map.has(cat)) {
        map.set(cat, {
          categoryNumber: cat,
          categoryName:
            detail.criteria?.category_name || this.CATEGORY_NAMES[cat] || `หมวด ${cat}`,
          details: [],
        });
      }
      map.get(cat)!.details.push(detail);
    }

    this.categoryGroups = Array.from(map.values())
      .sort((a, b) => a.categoryNumber - b.categoryNumber)
      .map((group) => ({
        ...group,
        details: [...group.details].sort((a, b) => {
          const codeA = a.criteria?.criteria_code ?? '';
          const codeB = b.criteria?.criteria_code ?? '';
          const cmp = codeA.localeCompare(codeB, undefined, { numeric: true, sensitivity: 'base' });
          return cmp !== 0 ? cmp : (a.criteria_id ?? a.id) - (b.criteria_id ?? b.id);
        }),
      }));
    const firstCat = this.categoryGroups[0]?.categoryNumber;
    this.expandedCategories = firstCat !== undefined ? { [firstCat]: true } : {};
    this.activeCategoryIndex = 0;
    this.activeDetailIndex = 0;
  }

  // Left Panel Filtering & Accordion
  private openOnlyCategory(catNum: number): void {
    this.expandedCategories = { [catNum]: true };
  }

  toggleCategoryExpand(catNum: number): void {
    if (this.expandedCategories[catNum]) {
      this.expandedCategories[catNum] = false;
    } else {
      this.openOnlyCategory(catNum);
    }
  }

  isCategoryExpanded(group: CategoryGroup): boolean {
    const hasFilter = this.searchQuery.trim() !== '' || this.statusFilter !== 'ALL';
    if (hasFilter) {
      return this.getFilteredDetailsForGroup(group).length > 0;
    }
    return !!this.expandedCategories[group.categoryNumber];
  }

  getFilteredDetailsForGroup(group: CategoryGroup): AssessmentDetail[] {
    const q = this.searchQuery.trim().toLowerCase();
    return group.details.filter((d) => {
      const code = (d.criteria?.criteria_code ?? '').toLowerCase();
      const name = (d.criteria?.criteria_name ?? '').toLowerCase();
      const matchQuery = !q || code.includes(q) || name.includes(q);
      const status = this.getCriterionStatus(d);
      const matchStatus = this.statusFilter === 'ALL' || status === this.statusFilter;
      return matchQuery && matchStatus;
    });
  }

  // Safe Navigation with Unsaved-Changes Guard
  private runWithUnsavedGuard(action: () => void): void {
    if (this.hasUnsavedChanges && this.canEdit) {
      this.pendingNavigation = action;
      this.showUnsavedSwitchModal = true;
      return;
    }
    action();
  }

  confirmSwitchSaveAndGo(): void {
    const action = this.pendingNavigation;
    this.showUnsavedSwitchModal = false;
    this.pendingNavigation = null;
    this.saveData(undefined, false, () => {
      if (action) action();
    });
  }

  confirmSwitchDiscardAndGo(): void {
    const action = this.pendingNavigation;
    this.showUnsavedSwitchModal = false;
    this.pendingNavigation = null;
    this.hasUnsavedChanges = false;
    this.saveState = 'idle';
    if (action) action();
  }

  cancelSwitch(): void {
    this.showUnsavedSwitchModal = false;
    this.pendingNavigation = null;
  }

  selectCriterionByRef(catIndex: number, detail: AssessmentDetail): void {
    const group = this.categoryGroups[catIndex];
    if (!group) return;
    const idx = group.details.indexOf(detail);
    if (idx === -1) return;
    if (catIndex === this.activeCategoryIndex && idx === this.activeDetailIndex) {
      this.mobileLeftOpen = false;
      return;
    }
    this.runWithUnsavedGuard(() => {
      this.activeCategoryIndex = catIndex;
      this.activeDetailIndex = idx;
      this.openOnlyCategory(group.categoryNumber);
      this.mobileLeftOpen = false;
      this.scrollCenterToTop();
      this.scrollActiveSidebarIntoView();
    });
  }

  prevCriterion(): void {
    if (!this.hasPrevCriterion) return;
    this.runWithUnsavedGuard(() => {
      if (this.activeDetailIndex > 0) {
        this.activeDetailIndex--;
      } else if (this.activeCategoryIndex > 0) {
        this.activeCategoryIndex--;
        const prevGroup = this.categoryGroups[this.activeCategoryIndex];
        this.openOnlyCategory(prevGroup.categoryNumber);
        this.activeDetailIndex = Math.max(0, prevGroup.details.length - 1);
      }
      this.scrollCenterToTop();
      this.scrollActiveSidebarIntoView();
    });
  }

  nextCriterion(): void {
    if (!this.hasNextCriterion) return;
    this.runWithUnsavedGuard(() => {
      const group = this.currentGroup;
      if (!group) return;
      if (this.activeDetailIndex < group.details.length - 1) {
        this.activeDetailIndex++;
      } else if (this.activeCategoryIndex < this.categoryGroups.length - 1) {
        this.activeCategoryIndex++;
        const nextGroup = this.categoryGroups[this.activeCategoryIndex];
        this.openOnlyCategory(nextGroup.categoryNumber);
        this.activeDetailIndex = 0;
      }
      this.scrollCenterToTop();
      this.scrollActiveSidebarIntoView();
    });
  }

  jumpToFirstUnscored(bypassGuard = false): void {
    const target = this.firstUnscoredInfo;
    if (!target) {
      this.toast.info('ตรวจประเมินครบทุกเกณฑ์แล้ว');
      return;
    }
    const doJump = () => {
      this.showDecisionModal = false;
      this.activeCategoryIndex = target.catIndex;
      this.activeDetailIndex = target.detailIndex;
      const group = this.categoryGroups[target.catIndex];
      if (group) this.openOnlyCategory(group.categoryNumber);
      this.mobileLeftOpen = false;
      this.scrollCenterToTop();
      this.scrollActiveSidebarIntoView();
    };
    if (bypassGuard) {
      doJump();
    } else {
      this.runWithUnsavedGuard(doJump);
    }
  }

  private scrollCenterToTop(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => {
      const center = document.querySelector('.ws-center-scroll');
      if (center) center.scrollTo({ top: 0, behavior: 'smooth' });
    }, 0);
  }

  private scrollActiveSidebarIntoView(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    setTimeout(() => {
      const activeEl = document.querySelector('.ws-crit-item.ws-crit-active');
      if (activeEl) activeEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }, 0);
  }

  // Status & Scoring Helpers
  getCriterionStatus(detail: AssessmentDetail): CriterionStatusKey {
    if (detail.assessor_score === null || detail.assessor_score === undefined) {
      if (this.request?.status === 'REVISION_REQUESTED' && detail.auditor_comment?.trim()) {
        return 'REVISION';
      }
      if (detail === this.currentDetail && this.request?.status === 'IN_REVIEW') {
        return 'IN_PROGRESS';
      }
      return 'UNSCORED';
    }
    if (detail.auditor_comment?.includes('[ขอหลักฐานเพิ่มเติม]') || this.request?.status === 'REVISION_REQUESTED') {
      return 'REVISION';
    }
    return this.isPass(detail) ? 'PASS' : 'FAIL';
  }

  getCriterionStatusLabel(status: CriterionStatusKey): string {
    const map: Record<CriterionStatusKey, string> = {
      PASS: 'ตรวจผ่าน',
      FAIL: 'ไม่ผ่าน',
      REVISION: 'ต้องดำเนินการเพิ่มเติม',
      IN_PROGRESS: 'กำลังตรวจ',
      UNSCORED: 'ยังไม่ได้ตรวจ',
    };
    return map[status];
  }

  getCriterionStatusIcon(status: CriterionStatusKey): string {
    const map: Record<CriterionStatusKey, string> = {
      PASS: 'fa-solid fa-circle-check',
      FAIL: 'fa-solid fa-circle-xmark',
      REVISION: 'fa-solid fa-triangle-exclamation',
      IN_PROGRESS: 'fa-solid fa-circle-dot',
      UNSCORED: 'fa-regular fa-circle',
    };
    return map[status];
  }

  isPass(item: AssessmentDetail): boolean {
    if (item.assessor_score === null || item.assessor_score === undefined) return false;
    const max = Number(item.criteria?.max_score) || 5;
    return Number(item.assessor_score) >= max / 2;
  }

  isFailing(item: AssessmentDetail): boolean {
    if (item.assessor_score === null || item.assessor_score === undefined) return false;
    const max = Number(item.criteria?.max_score) || 5;
    return Number(item.assessor_score) < max / 2;
  }

  getGroupScoredCount(group: CategoryGroup): number {
    return group.details.filter(
      (d) => d.assessor_score !== null && d.assessor_score !== undefined,
    ).length;
  }

  getGroupProgressPercent(group: CategoryGroup): number {
    if (!group.details.length) return 0;
    return Math.round((this.getGroupScoredCount(group) / group.details.length) * 100);
  }

  getAllowedScoreOptions(item: AssessmentDetail): number[] {
    if (item.criteria?.allowed_values && item.criteria.allowed_values.length > 0) {
      return item.criteria.allowed_values;
    }
    const max = Number(item.criteria?.max_score) || 5;
    if (max <= 5) {
      return Array.from({ length: max + 1 }, (_, i) => i);
    }
    return [];
  }

  selectScoreValue(item: AssessmentDetail, value: number): void {
    if (!this.canEdit) return;
    item.assessor_score = value;
    this.markDirty();
  }

  applySelfScore(item: AssessmentDetail): void {
    if (!this.canEdit) return;
    if (item.self_score === null || item.self_score === undefined) return;
    const max = Number(item.criteria?.max_score) || 5;
    item.assessor_score = Math.min(max, Math.max(0, Number(item.self_score)));
    this.markDirty();
  }

  setPassFail(item: any, pass: boolean): void {
    if (!this.canEdit) return;
    const max = Number(item.criteria?.max_score) || 5;
    const scoreType = item.criteria?.score_type;
    if (pass && (scoreType === 'NUMERIC_MAX' || scoreType === 'ACTIVITY_PICK')) {
      if (item.self_score === null || item.self_score === undefined) return;
      item.assessor_score = Number(item.self_score);
      this.markDirty();
      return;
    }
    item.assessor_score = pass ? max : 0;
    this.markDirty();
  }

  onScoreInputChange(item: AssessmentDetail, event: Event): void {
    if (!this.canEdit) return;
    const raw = (event.target as HTMLInputElement).value;
    if (raw === '') {
      item.assessor_score = null;
    } else {
      const max = Number(item.criteria?.max_score) || 5;
      item.assessor_score = Math.min(max, Math.max(0, Number(raw)));
    }
    this.markDirty();
  }

  onCommentChange(item: AssessmentDetail, value: string): void {
    item.auditor_comment = value;
    this.markDirty();
  }

  onOverallCommentChange(value: string): void {
    this.overallComment = value;
    this.markDirty();
  }

  private markDirty(): void {
    this.hasUnsavedChanges = true;
    this.saveState = 'idle';
  }

  calculateTotalAssessorScore(): number {
    if (!this.request?.details?.length) return 0;
    return weightedCategoryTotal(
      this.request.details.map((d) => ({
        categoryNumber: d.criteria?.category_number,
        score: Number(d.assessor_score) || 0,
        maxScore: Number(d.criteria?.max_score) || 0,
      })),
    );
  }

  getCertificationLevel(): { level: string; percent: number; bg: string } {
    if (!this.request?.details?.length) {
      return { level: 'ยังไม่มีข้อมูล', percent: 0, bg: '#64748b' };
    }
    const percent = Math.round(this.calculateTotalAssessorScore());
    if (percent >= 90) return { level: 'ระดับทอง', percent, bg: '#d97706' };
    if (percent >= 80) return { level: 'ระดับเงิน', percent, bg: '#475569' };
    if (percent >= 60) return { level: 'ระดับทองแดง', percent, bg: '#b45309' };
    return { level: 'ไม่ผ่านเกณฑ์', percent, bg: '#dc2626' };
  }

  get headerLevelBadge(): { label: string; bg: string; color: string } {
    if (!this.totalCount || this.unscoredCount > 0) {
      return { label: 'รอสรุปผล', bg: '#e2e8f0', color: '#475569' };
    }
    const cert = this.getCertificationLevel();
    return { label: cert.level, bg: cert.bg, color: '#ffffff' };
  }

  // Evidence Helpers & In-App Document Preview
  getFileName(f: any): string {
    return f?.name ?? f?.file_name ?? 'ไฟล์แนบ';
  }

  getFileUrl(f: any): string {
    return f?.url ?? f?.file_url ?? '#';
  }

  getFileTypeLabel(f: any): string {
    const raw = String(f?.file_type ?? '').trim();
    if (raw) {
      if (raw.includes('pdf')) return 'PDF';
      if (raw.includes('image') || raw.includes('png') || raw.includes('jpg') || raw.includes('jpeg')) {
        return raw.split('/').pop()?.toUpperCase() || 'IMAGE';
      }
      return raw.toUpperCase();
    }
    const name = this.getFileName(f);
    const ext = name.includes('.') ? name.split('.').pop()?.toUpperCase() : '';
    return ext || 'FILE';
  }

  getFileIconClass(f: any): string {
    const label = this.getFileTypeLabel(f).toLowerCase();
    if (label.includes('pdf')) return 'fa-solid fa-file-pdf ws-file-icon-pdf';
    if (/(png|jpg|jpeg|webp|gif|image)/.test(label)) return 'fa-solid fa-file-image ws-file-icon-img';
    if (/(xls|xlsx|csv)/.test(label)) return 'fa-solid fa-file-excel ws-file-icon-xls';
    if (/(doc|docx)/.test(label)) return 'fa-solid fa-file-word ws-file-icon-doc';
    return 'fa-solid fa-file-lines ws-file-icon-default';
  }

  formatFileSize(bytes?: number | null): string {
    const size = Number(bytes) || 0;
    if (size <= 0) return '-';
    if (size < 1024) return `${size} B`;
    if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`;
    return `${(size / (1024 * 1024)).toFixed(2)} MB`;
  }

  private isSafePreviewUrl(url: string): boolean {
    const trimmed = (url || '').trim();
    if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return false;
    const lower = trimmed.toLowerCase();
    return (
      lower.startsWith('https://') ||
      lower.startsWith('http://') ||
      (trimmed.startsWith('/api/uploads/') && !trimmed.startsWith('//'))
    );
  }

  openPreview(f: any): void {
    const url = this.getFileUrl(f);
    if (!url || url === '#' || !this.isSafePreviewUrl(url)) return;
    const type = this.getFileTypeLabel(f).toLowerCase();
    const lowerUrl = url.toLowerCase();
    if (type.includes('pdf') || lowerUrl.includes('.pdf')) {
      this.previewKind = 'pdf';
    } else if (
      type.includes('png') ||
      type.includes('jpg') ||
      type.includes('jpeg') ||
      type.includes('webp') ||
      type.includes('image') ||
      /\.(png|jpe?g|webp|gif)(\?|$)/i.test(lowerUrl)
    ) {
      this.previewKind = 'image';
    } else {
      this.previewKind = 'other';
    }
    this.previewFile = f;
    this.previewFullscreen = false;
    this.previewSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(url);
  }

  closePreview(): void {
    this.previewFile = null;
    this.previewSafeUrl = null;
    this.previewFullscreen = false;
  }

  downloadFile(f: any): void {
    const url = this.getFileUrl(f);
    if (url && url !== '#' && isPlatformBrowser(this.platformId)) {
      window.open(url, '_blank', 'noopener');
    }
  }

  // Request Additional Evidence (Uses real PATCH /assessor/assessments/:id/request-revision)
  openEvidenceRequestModal(): void {
    if (!this.canEdit) return;
    this.evidenceRequestDoc = '';
    this.evidenceRequestNote = '';
    this.showEvidenceRequestModal = true;
  }

  submitEvidenceRequest(): void {
    if (!this.request?.id || !this.currentDetail || this.isSaving) return;
    const doc = this.evidenceRequestDoc.trim();
    const note = this.evidenceRequestNote.trim();
    if (!doc && !note) {
      this.toast.warning('กรุณาระบุเอกสารหรือรายละเอียดที่ต้องการเพิ่มเติม');
      return;
    }

    const code = this.currentDetail.criteria?.criteria_code ?? '';
    const prefix = `[ขอหลักฐานเพิ่มเติม${code ? ' ' + code : ''}]`;
    const combinedComment = [prefix, doc ? `เอกสาร: ${doc}` : '', note]
      .filter(Boolean)
      .join(' — ');

    this.currentDetail.auditor_comment = this.currentDetail.auditor_comment
      ? `${this.currentDetail.auditor_comment}\n${combinedComment}`
      : combinedComment;

    const overallNotes = this.overallComment.trim()
      ? `${this.overallComment.trim()}\n${combinedComment}`
      : combinedComment;

    this.isSaving = true;
    this.saveState = 'saving';
    this.cdr.detectChanges();

    this.assessorService
      .requestRevision(this.request.id, {
        notes: overallNotes,
        details: [
          {
            assessment_detail_id: this.currentDetail.id,
            auditor_comment: this.currentDetail.auditor_comment,
          },
        ],
      })
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isSaving = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (updated) => {
          this.request!.status = updated?.status ?? 'REVISION_REQUESTED';
          this.overallComment = overallNotes;
          this.showEvidenceRequestModal = false;
          this.hasUnsavedChanges = false;
          this.saveState = 'saved';
          this.toast.success('ส่งคำขอหลักฐานเพิ่มเติมไปยังองค์กรแล้ว');
          this.cdr.detectChanges();
        },
        error: () => {
          this.saveState = 'error';
          this.toast.error('ส่งคำขอหลักฐานเพิ่มเติมไม่สำเร็จ');
        },
      });
  }

  // Save Draft vs Save Current Evaluation vs Final Decision
  saveDraft(): void {
    this.saveData(undefined, false);
  }

  saveEvaluation(): void {
    this.saveData(undefined, false);
  }

  openConfirm(action: 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED'): void {
    if (!this.canEdit) return;
    if (this.hasUnsavedChanges) {
      this.toast.warning('กรุณาบันทึกการเปลี่ยนแปลงที่ค้างอยู่ก่อนสรุปผล');
      return;
    }
    if (action === 'APPROVED' && !this.allScoredAndHasComment) {
      this.toast.warning('กรุณาตรวจให้คะแนนครบทุกเกณฑ์และระบุข้อคิดเห็นภาพรวมก่อนอนุมัติ');
      return;
    }
    this.confirmAction = action;
    if (action === 'APPROVED') {
      const cert = this.getCertificationLevel();
      this.confirmTitle = 'ยืนยันการอนุมัติคำขอ';
      this.confirmMsg = `ท่านกำลังอนุมัติคำขอนี้ด้วยระดับ ${cert.level} (${cert.percent}%) ยืนยันหรือไม่?`;
    } else if (action === 'REVISION_REQUESTED') {
      this.confirmTitle = 'ยืนยันการส่งกลับแก้ไข';
      this.confirmMsg = 'ระบบจะส่งคำขอนี้กลับให้องค์กรแก้ไขข้อมูลหรือแนบหลักฐานเพิ่มเติม ยืนยันหรือไม่?';
    } else {
      this.confirmTitle = 'ยืนยันการปฏิเสธคำขอ';
      this.confirmMsg = 'คำขอนี้จะถูกปฏิเสธและไม่สามารถแก้ไขคะแนนได้อีก ยืนยันหรือไม่?';
    }
    this.showConfirm = true;
  }

  onConfirmOk(): void {
    this.showConfirm = false;
    if (this.confirmAction) {
      this.saveData(this.confirmAction, false);
    }
    this.confirmAction = null;
  }

  onConfirmCancel(): void {
    this.showConfirm = false;
    this.confirmAction = null;
  }

  private saveData(
    newStatus?: 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED',
    silent = false,
    onSuccess?: () => void,
  ): void {
    if (!this.request?.id || !this.canEdit || this.isSaving) return;

    this.isSaving = true;
    this.saveState = 'saving';
    this.cdr.detectChanges();

    const payload: Partial<Assessment> = {
      status: newStatus ?? undefined,
      notes: this.overallComment,
      total_score: this.calculateTotalAssessorScore(),
      certified_level: newStatus === 'APPROVED' ? this.getCertificationLevel().level : undefined,
      details: (this.request.details ?? []).map((d) => ({
        assessment_detail_id: d.id,
        assessor_score:
          d.assessor_score === null || d.assessor_score === undefined ? null : d.assessor_score,
        auditor_comment: d.auditor_comment,
      })) as any[],
    };

    this.requestsService
      .updateRequest(this.request.id, payload)
      .pipe(
        timeout(15000),
        finalize(() => {
          this.isSaving = false;
          this.cdr.detectChanges();
        }),
      )
      .subscribe({
        next: (updated) => {
          if (updated?.status && this.request) {
            this.request.status = updated.status;
          }
          this.hasUnsavedChanges = false;
          this.saveState = 'saved';
          if (newStatus) {
            this.showDecisionModal = false;
            this.toast.success(
              newStatus === 'APPROVED'
                ? 'อนุมัติคำขอเรียบร้อยแล้ว'
                : newStatus === 'REVISION_REQUESTED'
                  ? 'ส่งกลับให้องค์กรแก้ไขแล้ว'
                  : 'ปฏิเสธคำขอเรียบร้อยแล้ว',
            );
            this.location.back();
          } else if (!silent) {
            this.toast.success('บันทึกผลการตรวจประเมินเรียบร้อยแล้ว');
          }
          if (onSuccess) onSuccess();
          this.cdr.detectChanges();
        },
        error: () => {
          this.saveState = 'error';
          if (!silent) {
            this.toast.error('บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
          }
        },
      });
  }

  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      PENDING: 'รอตรวจ',
      SUBMITTED: 'ส่งคำขอแล้ว',
      IN_REVIEW: 'อยู่ระหว่างดำเนินการ',
      REVISION_REQUESTED: 'รอแก้ไข',
      APPROVED: 'อนุมัติแล้ว',
      REJECTED: 'ปฏิเสธ',
      DRAFT: 'ร่าง',
    };
    return map[status] ?? status;
  }

  getStatusClass(status: string): string {
    const map: Record<string, string> = {
      PENDING: 'status-pending',
      SUBMITTED: 'status-submitted',
      IN_REVIEW: 'status-in-review',
      REVISION_REQUESTED: 'status-revision',
      APPROVED: 'status-approved',
      REJECTED: 'status-rejected',
    };
    return map[status] ?? 'status-pending';
  }

  formatYearBE(year?: number | null): number {
    const y = Number(year) || new Date().getFullYear();
    return y < 2400 ? y + 543 : y;
  }

  goBack(): void {
    if (this.hasUnsavedChanges && this.canEdit) {
      this.showLeaveConfirm = true;
      return;
    }
    this.location.back();
  }

  confirmLeave(): void {
    this.showLeaveConfirm = false;
    this.hasUnsavedChanges = false;
    this.location.back();
  }
}
