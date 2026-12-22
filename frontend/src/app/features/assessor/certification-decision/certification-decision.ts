import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { ScoreReviewItem } from '../../../core/models/assessor.model';
import { Category7Result } from '../../../core/models/assessment.model';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';
import { AuthService } from '../../../core/services/auth.service';
import { weightedCategoryTotal } from '../../../core/utils/category-scoring';

type PendingAction = 'approve' | 'revision' | null;

@Component({
  selector: 'app-assessor-certification-decision',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './certification-decision.html',
})
export class AssessorCertificationDecisionComponent implements OnInit {
  private readonly assessorService = inject(AssessorService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  requestId = 0;
  requestName = '';
  scoreItems: ScoreReviewItem[] = [];
  // Additive (Phase 3) — category 7's own result, read-only here: reads the frozen
  // category7_detail snapshot once APPROVED (is_final=true), a live preview otherwise. Never
  // recomputed on the frontend.
  category7: Category7Result | null = null;
  overallComment = '';
  isSaving = false;
  isLoading = true;

  confirmOpen = false;
  pendingAction: PendingAction = null;
  confirmTitle = '';
  confirmMessage = '';
  confirmVariant: 'primary' | 'danger' = 'primary';

  // Double Check Password States
  passwordConfirmOpen = false;
  passwordConfirmText = '';
  passwordError = false;
  isVerifyingPassword = false;

  // Raw (unweighted) point count — only for the "คะแนน X/Y" display, never for the
  // certification decision itself (see weightedScore).
  get totalScore(): number {
    return this.scoreItems.reduce((a, i) => a + (i.assessor_score || 0), 0);
  }
  get totalMaxScore(): number {
    return this.scoreItems.reduce((a, i) => a + (i.max_score || 5), 0);
  }

  // Category-weighted score out of 100 — same formula as form.ts / CategoryScoring.java.
  // This, not the raw totalScore above, is what decides the certification level and what
  // gets persisted as assessment.total_score.
  get weightedScore(): number {
    return weightedCategoryTotal(
      this.scoreItems.map((i) => ({
        categoryNumber: i.category_number,
        score: i.assessor_score,
        maxScore: i.max_score,
      })),
    );
  }
  get scorePercent(): number {
    return this.weightedScore;
  }

  ngOnInit(): void {
    this.requestId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadRequest();
  }

  loadRequest(): void {
    this.isLoading = true;
    this.assessorService.getAssessment(this.requestId).subscribe({
      next: (req) => {
        this.requestName = req.organization?.name ?? 'ไม่พบข้อมูล';
        this.category7 = req.category7 ?? null;
        this.overallComment = req.notes ?? '';
        this.scoreItems = (req.details ?? []).map((d) => ({
          assessment_detail_id: d.id,
          criteria_code: d.criteria?.criteria_code,
          criteria_name: d.criteria?.criteria_name ?? 'เกณฑ์',
          category_number: d.criteria?.category_number,
          assessor_score: d.assessor_score ?? null,
          max_score: d.criteria?.max_score ?? 5,
          auditor_comment: d.auditor_comment ?? '',
        }));
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('โหลดข้อมูลไม่สำเร็จ');
        this.cdr.detectChanges();
      },
    });
  }

  // Categories 1-6's own Gold/Silver/Bronze scale, based on the weighted 1-6 score — unrelated to
  // category 7's NONE/PLUS/PLATINUM result (see category7Badge below), which is its own separate
  // 100-point scale per Category7Scoring. A platinum tier was previously sketched here as
  // `scorePercent >= 95`, but that compared category 7's PLATINUM tier against the WRONG score
  // (categories 1-6's weighted total, not category 7's own score) — removed rather than fixed,
  // since the correct result now has its own dedicated display below.
  getCertificationLevel(): string {
    if (this.scorePercent >= 90) return 'ระดับทอง';
    if (this.scorePercent >= 80) return 'ระดับเงิน';
    if (this.scorePercent >= 60) return 'ระดับทองแดง';
    return 'ไม่ผ่านการรับรอง';
  }

  get category7LevelLabel(): string {
    switch (this.category7?.level) {
      case 'PLATINUM':
        return 'ระดับแพลทินัม';
      case 'PLUS':
        return 'ระดับพลัส';
      default:
        return 'ยังไม่ผ่านเกณฑ์';
    }
  }

  get category7BadgeClass(): string {
    switch (this.category7?.level) {
      case 'PLATINUM':
        return 'bg-slate-800 bg-opacity-10 text-slate-800 border-slate-800 border-opacity-25';
      case 'PLUS':
        return 'bg-emerald-600 bg-opacity-10 text-emerald-700 border-emerald-600 border-opacity-25';
      default:
        return 'bg-slate-400 bg-opacity-10 text-slate-500 border-slate-400 border-opacity-25';
    }
  }

  openApproveConfirm(): void {
    this.pendingAction = 'approve';
    this.confirmVariant = 'primary';
    this.confirmTitle = 'อนุมัติผ่านเกณฑ์';
    this.confirmMessage = `ยืนยันอนุมัติ ${this.requestName} · ${this.getCertificationLevel()} · คะแนนรวม ${Math.round(this.scorePercent)}%`;
    this.confirmOpen = true;
  }

  openRevisionConfirm(): void {
    if (!this.overallComment.trim()) {
      this.toast.error('กรุณาระบุเหตุผล', 'ต้องกรอกความเห็นก่อนส่งกลับแก้ไข');
      return;
    }
    this.pendingAction = 'revision';
    this.confirmVariant = 'danger';
    this.confirmTitle = 'ส่งกลับแก้ไข';
    this.confirmMessage = `ส่งคำขอของ ${this.requestName} กลับให้องค์กรแก้ไขข้อมูลและหลักฐาน`;
    this.confirmOpen = true;
  }

  onConfirmCancel(): void {
    this.confirmOpen = false;
    this.pendingAction = null;
  }

  onConfirmOk(): void {
    const action = this.pendingAction;
    this.confirmOpen = false;
    this.pendingAction = null;
    if (action === 'approve') {
      this.passwordConfirmOpen = true;
      this.passwordConfirmText = '';
      this.passwordError = false;
      this.cdr.detectChanges();
    }
    if (action === 'revision') this.executeRevision();
  }

  verifyPasswordAndApprove(): void {
    const user = this.authService.getUser();
    if (!user || !user.email) {
      this.toast.error('บัญชีผู้ใช้ไม่สมบูรณ์');
      return;
    }

    this.isVerifyingPassword = true;
    this.passwordError = false;

    // Verify password via login api
    this.authService
      .login({
        email: user.email,
        password: this.passwordConfirmText,
      })
      .subscribe({
        next: () => {
          this.passwordConfirmOpen = false;
          this.isVerifyingPassword = false;
          this.executeApprove();
          this.cdr.detectChanges();
        },
        error: () => {
          this.isVerifyingPassword = false;
          this.passwordError = true;
          this.toast.error('ยืนยันรหัสผ่านไม่สำเร็จ');
          this.cdr.detectChanges();
        },
      });
  }

  private buildDetailsPayload() {
    return this.scoreItems.map((item) => ({
      assessment_detail_id: item.assessment_detail_id,
      assessor_score: item.assessor_score,
      auditor_comment: item.auditor_comment,
    }));
  }

  executeApprove(): void {
    this.isSaving = true;
    this.assessorService
      .approve(this.requestId, {
        notes: this.overallComment,
        total_score: this.weightedScore,
        certified_level: this.getCertificationLevel(),
        details: this.buildDetailsPayload(),
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('อนุมัติผ่านเกณฑ์เรียบร้อย');
          this.router.navigate(['/assessor/history']);
        },
        error: (err) => {
          this.isSaving = false;
          const msg = err?.error?.message ?? 'เกิดข้อผิดพลาด';
          this.toast.error('อนุมัติไม่สำเร็จ', Array.isArray(msg) ? msg.join(', ') : String(msg));
          this.cdr.detectChanges();
        },
      });
  }

  executeRevision(): void {
    this.isSaving = true;
    this.assessorService
      .requestRevision(this.requestId, {
        notes: this.overallComment,
        details: this.buildDetailsPayload().map((d) => ({
          assessment_detail_id: d.assessment_detail_id,
          auditor_comment: d.auditor_comment,
        })),
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('ส่งกลับแก้ไขเรียบร้อย');
          this.router.navigate(['/assessor/assignments']);
        },
        error: (err) => {
          this.isSaving = false;
          const msg = err?.error?.message ?? 'เกิดข้อผิดพลาด';
          this.toast.error('ส่งกลับไม่สำเร็จ', Array.isArray(msg) ? msg.join(', ') : String(msg));
          this.cdr.detectChanges();
        },
      });
  }

  saveDraft(): void {
    this.isSaving = true;
    this.assessorService
      .saveEvidenceReview(this.requestId, {
        details: this.scoreItems.map((item) => ({
          assessment_detail_id: item.assessment_detail_id,
          result:
            item.assessor_score === null || item.assessor_score === undefined
              ? null
              : item.assessor_score >= item.max_score * 0.5
                ? 'PASS'
                : 'FAIL',
          auditor_comment: item.auditor_comment,
          assessor_score: item.assessor_score,
        })),
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('บันทึกร่างคะแนนแล้ว');
        },
        error: () => {
          this.isSaving = false;
          this.toast.error('บันทึกร่างไม่สำเร็จ');
          this.cdr.detectChanges();
        },
      });
  }

  goBack(): void {
    this.router.navigate(['/assessor/evidence', this.requestId]);
  }
}
