import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute, Router } from '@angular/router';
import { AssessorService } from '../../../core/services/assessor.service';
import { ScoreReviewItem } from '../../../core/models/assessor.model';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { AuthService } from '../../../core/services/auth.service';

type PendingAction = 'approve' | 'revision' | null;

@Component({
  selector: 'app-assessor-certification-decision',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent],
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

  get totalScore(): number {
    return this.scoreItems.reduce((a, i) => a + (i.assessor_score || 0), 0);
  }
  get totalMaxScore(): number {
    return this.scoreItems.reduce((a, i) => a + (i.max_score || 5), 0);
  }
  get scorePercent(): number {
    return this.totalMaxScore > 0 ? (this.totalScore / this.totalMaxScore) * 100 : 0;
  }

  ngOnInit(): void {
    this.requestId = Number(this.route.snapshot.paramMap.get('id'));
    this.loadRequest();
  }

  loadRequest(): void {
    this.isLoading = true;
    this.assessorService.getAssessment(this.requestId).subscribe({
      next: (req) => {
        this.requestName = req.organization?.name ?? 'à¹„à¸¡à¹ˆà¸žà¸šà¸‚à¹‰à¸­à¸¡à¸¹à¸¥';
        this.overallComment = req.notes ?? '';
        this.scoreItems = (req.details ?? []).map((d) => ({
          assessment_detail_id: d.id,
          criteria_code: d.criteria?.criteria_code,
          criteria_name: d.criteria?.criteria_name ?? 'à¹€à¸à¸“à¸‘à¹Œ',
          assessor_score: d.assessor_score ?? 0,
          max_score: d.criteria?.max_score ?? 5,
          auditor_comment: d.auditor_comment ?? '',
        }));
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoading = false;
        this.toast.error('à¹‚à¸«à¸¥à¸”à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ');
        this.cdr.markForCheck();
      },
    });
  }

  getCertificationLevel(): string {
    /*
    if (this.scorePercent >= 95) return 'à¸£à¸°à¸”à¸±à¸š à¹à¸žà¸¥à¸—à¸´à¸™à¸±à¸¡ (G Platinum)';
    */
    if (this.scorePercent >= 90) return 'à¸£à¸°à¸”à¸±à¸š à¸—à¸­à¸‡ (Gold)';
    if (this.scorePercent >= 80) return 'à¸£à¸°à¸”à¸±à¸š à¹€à¸‡à¸´à¸™ (Silver)';
    if (this.scorePercent >= 60) return 'à¸£à¸°à¸”à¸±à¸š à¸—à¸­à¸‡à¹à¸”à¸‡ (Bronze)';
    return 'à¹„à¸¡à¹ˆà¸œà¹ˆà¸²à¸™à¸à¸²à¸£à¸£à¸±à¸šà¸£à¸­à¸‡';
  }

  openApproveConfirm(): void {
    this.pendingAction = 'approve';
    this.confirmVariant = 'primary';
    this.confirmTitle = 'à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´à¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œ';
    this.confirmMessage = `à¸¢à¸·à¸™à¸¢à¸±à¸™à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´ ${this.requestName} à¸£à¸°à¸”à¸±à¸š ${this.getCertificationLevel()} (${Math.round(this.scorePercent)}% à¸„à¸°à¹à¸™à¸™à¸£à¸§à¸¡)`;
    this.confirmOpen = true;
  }

  openRevisionConfirm(): void {
    if (!this.overallComment.trim()) {
      this.toast.error('à¸à¸£à¸¸à¸“à¸²à¸£à¸°à¸šà¸¸à¹€à¸«à¸•à¸¸à¸œà¸¥', 'à¸•à¹‰à¸­à¸‡à¸à¸£à¸­à¸à¸„à¸§à¸²à¸¡à¹€à¸«à¹‡à¸™à¸à¹ˆà¸­à¸™à¸ªà¹ˆà¸‡à¸à¸¥à¸±à¸šà¹à¸à¹‰à¹„à¸‚');
      return;
    }
    this.pendingAction = 'revision';
    this.confirmVariant = 'danger';
    this.confirmTitle = 'à¸ªà¹ˆà¸‡à¸à¸¥à¸±à¸šà¹„à¸›à¹à¸à¹‰à¹„à¸‚';
    this.confirmMessage = `à¸ªà¹ˆà¸‡à¸„à¸³à¸‚à¸­à¸‚à¸­à¸‡ ${this.requestName} à¸à¸¥à¸±à¸šà¹ƒà¸«à¹‰à¸­à¸‡à¸„à¹Œà¸à¸£à¹à¸à¹‰à¹„à¸‚à¸‚à¹‰à¸­à¸¡à¸¹à¸¥à¹à¸¥à¸°à¸«à¸¥à¸±à¸à¸à¸²à¸™`;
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
      this.cdr.markForCheck();
    }
    if (action === 'revision') this.executeRevision();
  }

  verifyPasswordAndApprove(): void {
    const user = this.authService.getUser();
    if (!user || !user.email) {
      this.toast.error('à¸šà¸±à¸à¸Šà¸µà¸œà¸¹à¹‰à¹ƒà¸Šà¹‰à¹„à¸¡à¹ˆà¸ªà¸¡à¸šà¸¹à¸£à¸“à¹Œ');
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
          this.cdr.markForCheck();
        },
        error: () => {
          this.isVerifyingPassword = false;
          this.passwordError = true;
          this.toast.error('à¸¢à¸·à¸™à¸¢à¸±à¸™à¸£à¸«à¸±à¸ªà¸œà¹ˆà¸²à¸™à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ');
          this.cdr.markForCheck();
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
        total_score: this.totalScore,
        certified_level: this.getCertificationLevel(),
        details: this.buildDetailsPayload(),
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´à¸œà¹ˆà¸²à¸™à¹€à¸à¸“à¸‘à¹Œà¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢');
          this.router.navigate(['/assessor/history']);
        },
        error: (err) => {
          this.isSaving = false;
          const msg = err?.error?.message ?? 'à¹€à¸à¸´à¸”à¸‚à¹‰à¸­à¸œà¸´à¸”à¸žà¸¥à¸²à¸”';
          this.toast.error('à¸­à¸™à¸¸à¸¡à¸±à¸•à¸´à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ', Array.isArray(msg) ? msg.join(', ') : String(msg));
          this.cdr.markForCheck();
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
          this.toast.success('à¸ªà¹ˆà¸‡à¸à¸¥à¸±à¸šà¹à¸à¹‰à¹„à¸‚à¹€à¸£à¸µà¸¢à¸šà¸£à¹‰à¸­à¸¢');
          this.router.navigate(['/assessor/assignments']);
        },
        error: (err) => {
          this.isSaving = false;
          const msg = err?.error?.message ?? 'à¹€à¸à¸´à¸”à¸‚à¹‰à¸­à¸œà¸´à¸”à¸žà¸¥à¸²à¸”';
          this.toast.error('à¸ªà¹ˆà¸‡à¸à¸¥à¸±à¸šà¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ', Array.isArray(msg) ? msg.join(', ') : String(msg));
          this.cdr.markForCheck();
        },
      });
  }

  saveDraft(): void {
    this.isSaving = true;
    this.assessorService
      .saveEvidenceReview(this.requestId, {
        details: this.scoreItems.map((item) => ({
          assessment_detail_id: item.assessment_detail_id,
          result: item.assessor_score >= item.max_score * 0.5 ? 'PASS' : 'FAIL',
          auditor_comment: item.auditor_comment,
          assessor_score: item.assessor_score,
        })),
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('à¸šà¸±à¸™à¸—à¸¶à¸à¸£à¹ˆà¸²à¸‡à¸„à¸°à¹à¸™à¸™à¹à¸¥à¹‰à¸§');
        },
        error: () => {
          this.isSaving = false;
          this.toast.error('à¸šà¸±à¸™à¸—à¸¶à¸à¸£à¹ˆà¸²à¸‡à¹„à¸¡à¹ˆà¸ªà¸³à¹€à¸£à¹‡à¸ˆ');
          this.cdr.markForCheck();
        },
      });
  }

  goBack(): void {
    this.router.navigate(['/assessor/evidence', this.requestId]);
  }
}
