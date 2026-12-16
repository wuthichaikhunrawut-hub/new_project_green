import {
  ChangeDetectionStrategy,
  Component,
  Input,
  OnInit,
  PLATFORM_ID,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, finalize, forkJoin, of } from 'rxjs';
import {
  AssessorsAdminService,
  AssessorUser,
} from '../../../core/services/assessors-admin.service';
import { RequestsService } from '../../../core/services/requests.service';
import { ToastService } from '../../../core/services/toast.service';
import { Assessment } from '../../../core/models/assessment.model';

@Component({
  selector: 'app-assessor-admin-dashboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule],
  templateUrl: './assessor-admin-dashboard.html',
  styleUrl: './assessor-admin-dashboard.css',
})
export class AssessorAdminDashboardComponent implements OnInit {
  private adminService = inject(AssessorsAdminService);
  private requestsService = inject(RequestsService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  @Input() embedded = false;

  // Stats
  stats = {
    totalAssessors: 0,
    assigned: 0,
    unassigned: 0,
    inReview: 0,
    completed: 0,
    approved: 0,
    globalApprovalRate: 0,
    recentAssignments: 0,
  };

  assessments: Assessment[] = [];
  assessors: AssessorUser[] = [];

  // Search, Filter & Pagination
  readonly pageSize = 10;
  searchTerm = '';
  statusFilter = 'ALL';
  unassignedPage = 1;
  assignedPage = 1;
  assessorsPage = 1;

  // UI State
  isLoading = true;
  isProcessingAssign = false;
  isProcessingPayout = false;

  // Assignment Modal/Selection state
  selectedAssessmentId: number | null = null;
  selectedAssessorId: number | null = null;
  showAssignModal = false;

  // Payout input states
  payoutAmounts: { [assessorId: string]: number } = {};

  ngOnInit() {
    this.loadAllData();
  }

  loadAllData() {
    if (!isPlatformBrowser(this.platformId)) return;

    this.isLoading = true;
    this.cdr.markForCheck();

    forkJoin({
      stats: this.adminService.getDashboardStats().pipe(
        catchError((err) => {
          console.error('Failed to load dashboard stats', err);
          this.toast.error('ไม่สามารถโหลดข้อมูลสถิติแดชบอร์ดได้');
          return of(this.stats);
        }),
      ),
      assessments: this.requestsService.getRequests().pipe(
        catchError((err) => {
          console.error('Failed to load assessments', err);
          this.toast.error('ไม่สามารถโหลดรายการแบบประเมินได้');
          return of([] as Assessment[]);
        }),
      ),
      assessors: this.adminService.getAssessors().pipe(
        catchError((err) => {
          console.error('Failed to load assessors', err);
          this.toast.error('ไม่สามารถโหลดข้อมูลผู้ประเมินได้');
          return of([] as AssessorUser[]);
        }),
      ),
    })
      .pipe(
        finalize(() => {
          this.isLoading = false;
          this.cdr.markForCheck();
        }),
      )
      .subscribe(({ stats, assessments, assessors }) => {
        this.stats = stats;
        this.assessments = assessments;
        this.assessors = assessors;
        this.assessors.forEach((a) => {
          this.payoutAmounts[a.id] = 1000;
        });
      });
  }

  onFilterChange() {
    this.unassignedPage = 1;
    this.assignedPage = 1;
    this.assessorsPage = 1;
  }

  paginate<T>(items: T[], page: number): T[] {
    const start = (page - 1) * this.pageSize;
    return items.slice(start, start + this.pageSize);
  }

  totalPages(totalItems: number): number {
    return Math.max(1, Math.ceil(totalItems / this.pageSize));
  }

  getAvailableAssessors(): AssessorUser[] {
    return this.assessors.filter((a) => a.assessor_verified && a.is_active);
  }

  openAssignModal(assessmentId: number, currentAssessorId?: number | null) {
    this.selectedAssessmentId = assessmentId;
    const available = this.getAvailableAssessors();
    this.selectedAssessorId =
      currentAssessorId ?? (available.length > 0 ? Number(available[0].id) : null);
    this.showAssignModal = true;
    this.cdr.markForCheck();
  }

  closeAssignModal() {
    this.showAssignModal = false;
    this.selectedAssessmentId = null;
    this.selectedAssessorId = null;
    this.cdr.markForCheck();
  }

  submitAssignment() {
    if (!this.selectedAssessmentId || !this.selectedAssessorId) {
      this.toast.error('กรุณาเลือกผู้ประเมิน');
      return;
    }

    this.isProcessingAssign = true;
    this.cdr.markForCheck();

    this.adminService.assignAssessor(this.selectedAssessmentId, this.selectedAssessorId).subscribe({
      next: () => {
        this.toast.success('มอบหมายผู้ประเมินเรียบร้อยแล้ว');
        this.closeAssignModal();
        this.isProcessingAssign = false;
        this.loadAllData();
      },
      error: (err) => {
        console.error('Assignment failed', err);
        this.toast.error('เกิดข้อผิดพลาดในการมอบหมายผู้ประเมิน');
        this.isProcessingAssign = false;
        this.cdr.markForCheck();
      },
    });
  }

  processPayout(assessorId: string) {
    const amount = this.payoutAmounts[assessorId];
    if (!amount || amount <= 0) {
      this.toast.error('กรุณาระบุจำนวนเงินที่ถูกต้อง');
      return;
    }

    this.isProcessingPayout = true;
    this.cdr.markForCheck();

    this.adminService.processPayout(Number(assessorId), amount).subscribe({
      next: (res) => {
        this.toast.success(
          `ทำรายการ Payout จำนวน ฿${amount.toLocaleString()} สำเร็จ! ID: ${res.id}`,
        );
        this.isProcessingPayout = false;
        this.loadAllData();
      },
      error: (err) => {
        console.error('Payout failed', err);
        const errorMsg = err.error?.message || 'เกิดข้อผิดพลาดในการดำเนิน Payout';
        this.toast.error(errorMsg);
        this.isProcessingPayout = false;
        this.cdr.markForCheck();
      },
    });
  }

  getAssessorName(user: AssessorUser): string {
    if (user.user_profile) {
      return `${user.user_profile.first_name} ${user.user_profile.last_name}`;
    }
    return user.username || user.email;
  }

  getAssessorNameById(id: number | null | undefined): string {
    if (!id) return 'ยังไม่ได้มอบหมาย';
    const assessor = this.assessors.find((a) => Number(a.id) === id);
    return assessor ? this.getAssessorName(assessor) : `Assessor ID: ${id}`;
  }

  getStripeAccountId(assessor: AssessorUser): string | null {
    const stripeAccount = assessor.bank_accounts?.find(
      (b) => b.account_no && b.account_no.startsWith('acct_'),
    );
    return stripeAccount ? stripeAccount.account_no : null;
  }

  getStatusBadgeClass(status: string): string {
    switch (status) {
      case 'PENDING':
        return 'text-gray-700 bg-gray-50 ring-gray-600/20';
      case 'SUBMITTED':
        return 'text-blue-700 bg-blue-50 ring-blue-600/20';
      case 'IN_REVIEW':
        return 'text-indigo-700 bg-indigo-50 ring-indigo-650/20';
      case 'REVISION_REQUESTED':
        return 'text-amber-800 bg-amber-50 ring-amber-600/20';
      case 'APPROVED':
        return 'text-emerald-700 bg-emerald-50 ring-emerald-600/20';
      case 'REJECTED':
        return 'text-rose-700 bg-rose-50 ring-rose-600/10';
      default:
        return 'text-gray-700 bg-gray-50 ring-gray-600/20';
    }
  }

  private matchesSearchAndStatus(a: Assessment): boolean {
    if (this.statusFilter !== 'ALL' && a.status !== this.statusFilter) {
      return false;
    }
    if (!this.searchTerm.trim()) return true;
    const term = this.searchTerm.trim().toLowerCase();
    const orgName = (a.organization?.name || '').toLowerCase();
    const assessorName = this.getAssessorNameById(a.assessor_user_id).toLowerCase();
    return orgName.includes(term) || assessorName.includes(term) || String(a.id).includes(term);
  }

  getUnassignedAssessments(): Assessment[] {
    return this.assessments.filter(
      (a) =>
        !a.assessor_user_id &&
        ['PENDING', 'SUBMITTED'].includes(a.status) &&
        this.matchesSearchAndStatus(a),
    );
  }

  getAssignedAssessments(): Assessment[] {
    return this.assessments.filter(
      (a) =>
        a.assessor_user_id !== null &&
        a.assessor_user_id !== undefined &&
        this.matchesSearchAndStatus(a),
    );
  }

  getFilteredAssessors(): AssessorUser[] {
    if (!this.searchTerm.trim()) return this.assessors;
    const term = this.searchTerm.trim().toLowerCase();
    return this.assessors.filter(
      (a) =>
        this.getAssessorName(a).toLowerCase().includes(term) ||
        (a.email || '').toLowerCase().includes(term),
    );
  }
}
