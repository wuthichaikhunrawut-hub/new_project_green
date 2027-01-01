import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, PLATFORM_ID, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  AssessorsAdminService,
  AssessorPerformance,
  AssessorUser,
} from '../../../core/services/assessors-admin.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';
import { AssessorAdminDashboardComponent } from '../../assessor-admin/dashboard/assessor-admin-dashboard';
import { ThaiDatePipe } from '../../../shared/pipes/thai-date-pipe';

@Component({
  selector: 'app-admin-assessors',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    FormsModule,
    ConfirmDialogComponent,
    ModalComponent,
    AssessorAdminDashboardComponent,
    ThaiDatePipe,
  ],
  templateUrl: './assessors.html',
  styleUrls: ['./assessors.css'],
})
export class AdminAssessorsComponent implements OnInit {
  private toast = inject(ToastService);

  private svc = inject(AssessorsAdminService);
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);

  activeTab: 'accounts' | 'assignments' = 'accounts';

  assessors: AssessorUser[] = [];
  filteredData: AssessorUser[] = [];
  isLoading = true;
  searchText = '';
  filterStatus = 'ALL';

  // For Confirm Modals
  assessorToVerify: AssessorUser | null = null;
  verifyActionTargetState: boolean = false;
  assessorToSuspend: AssessorUser | null = null;
  assessorToDelete: AssessorUser | null = null;

  selectedPerformance: AssessorPerformance | null = null;
  isLoadingPerformance = false;

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      if (params['tab'] === 'assignments') {
        this.activeTab = 'assignments';
        this.cdr.markForCheck();
      }
    });
    this.loadAssessors();
  }

  setTab(tab: 'accounts' | 'assignments') {
    this.activeTab = tab;
  }

  loadAssessors() {
    if (!isPlatformBrowser(this.platformId)) return;
    this.isLoading = true;
    this.svc.getAssessors().subscribe({
      next: (data) => {
        this.assessors = data;
        this.isLoading = false;
        this.applyFilters();
      },
      error: () => {
        this.toast.error('ไม่สามารถโหลดรายชื่อผู้ตรวจประเมินได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  applyFilters() {
    let result = this.assessors;

    if (this.filterStatus === 'APPROVED') {
      result = result.filter((a) => a.assessor_verified);
    } else if (this.filterStatus === 'REJECTED') {
      result = result.filter((a) => a.assessor_profile?.verification_status === 'Rejected');
    } else if (this.filterStatus === 'PENDING') {
      result = result.filter(
        (a) =>
          !a.assessor_verified &&
          a.assessor_profile?.verification_status !== 'Rejected' &&
          a.is_active,
      );
    } else if (this.filterStatus === 'SUSPENDED') {
      result = result.filter((a) => !a.is_active);
    }

    if (this.searchText) {
      const lowerSearch = this.searchText.toLowerCase();
      result = result.filter(
        (a) =>
          (a.username && a.username.toLowerCase().includes(lowerSearch)) ||
          (a.email && a.email.toLowerCase().includes(lowerSearch)),
      );
    }

    this.filteredData = result;
    this.cdr.markForCheck();
  }

  verify(user: AssessorUser) {
    this.assessorToVerify = user;
    this.verifyActionTargetState = !user.assessor_verified;
  }

  confirmVerify() {
    if (!this.assessorToVerify) return;
    this.svc.verifyAssessor(this.assessorToVerify.id, this.verifyActionTargetState).subscribe({
      next: () => {
        this.toast.success(`ดำเนินการเรียบร้อยแล้ว`);
        this.assessorToVerify = null;
        this.loadAssessors();
      },
      error: () => {
        this.toast.error(`เกิดข้อผิดพลาด ไม่สามารถดำเนินการได้`);
      },
    });
  }

  suspend(user: AssessorUser) {
    this.assessorToSuspend = user;
  }

  confirmSuspend() {
    if (!this.assessorToSuspend) return;
    const action = this.assessorToSuspend.is_active ? 'ระงับ' : 'เปิดใช้งาน';

    this.svc
      .suspendAssessor(this.assessorToSuspend.id, !this.assessorToSuspend.is_active)
      .subscribe({
        next: () => {
          this.toast.success(`${action}บัญชี ${this.assessorToSuspend!.username} เรียบร้อยแล้ว`);
          this.assessorToSuspend = null;
          this.loadAssessors();
        },
        error: () => {
          this.toast.error(`เกิดข้อผิดพลาด ไม่สามารถ${action}ได้`);
        },
      });
  }

  // Modal logic
  selectedAssessor: AssessorUser | null = null;

  openModal(user: AssessorUser) {
    this.selectedAssessor = user;
    this.selectedPerformance = null;
    this.isLoadingPerformance = true;
    this.svc.getAssessorPerformance(user.id).subscribe({
      next: (perf) => {
        this.selectedPerformance = perf;
        this.isLoadingPerformance = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.isLoadingPerformance = false;
        this.cdr.markForCheck();
      },
    });
  }

  closeModal() {
    this.selectedAssessor = null;
    this.selectedPerformance = null;
  }

  deleteAssessor(user: AssessorUser) {
    this.assessorToDelete = user;
  }

  confirmDelete() {
    if (!this.assessorToDelete) return;
    const targetName = this.assessorToDelete.username;
    this.svc.deleteAssessor(this.assessorToDelete.id).subscribe({
      next: () => {
        this.toast.success(`ลบผู้ตรวจประเมิน ${targetName} เรียบร้อยแล้ว`);
        this.assessorToDelete = null;
        this.loadAssessors();
      },
      error: () => {
        this.toast.error('เกิดข้อผิดพลาด ไม่สามารถลบผู้ตรวจประเมินได้');
      },
    });
  }

  verifyFromModal(verified: boolean) {
    if (!this.selectedAssessor) return;
    this.assessorToVerify = this.selectedAssessor;
    this.verifyActionTargetState = verified;
    this.closeModal(); // Close details modal and open confirm modal
  }

  suspendFromModal() {
    if (!this.selectedAssessor) return;
    this.assessorToSuspend = this.selectedAssessor;
    this.closeModal();
  }

  deleteFromModal() {
    if (!this.selectedAssessor) return;
    this.assessorToDelete = this.selectedAssessor;
    this.closeModal();
  }
}
