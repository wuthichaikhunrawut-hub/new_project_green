import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { OrgAdminService } from '../services/org-admin.service';
import { CarbonService } from '../../../core/services/carbon.service';
import { Assessment } from '../../../core/models/assessment.model';
import { CarbonLog } from '../../../core/models/carbon-log.model';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';

type ActionType = 'sendToUser' | 'resubmit' | null;

const THAI_MONTHS = [
  '',
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

@Component({
  selector: 'app-org-admin-revision-center',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent],
  templateUrl: './revision-center.html',
})
export class OrgAdminRevisionCenterComponent implements OnInit {
  private readonly orgAdminService = inject(OrgAdminService);
  private readonly carbonService = inject(CarbonService);
  private readonly toast = inject(ToastService);
  private readonly cdr = inject(ChangeDetectorRef);

  isLoading = true;
  isSaving = false;
  revisions: Assessment[] = [];
  carbonLogs: CarbonLog[] = [];
  activeRevision: Assessment | null = null;
  actionNote = '';
  carbonSearch = '';
  showCarbonTable = false;

  confirmOpen = false;
  pendingAction: ActionType = null;
  confirmTitle = '';
  confirmMessage = '';

  editingLogId: number | null = null;
  editingUsageAmount: number | null = null;

  get filteredCarbonLogs(): CarbonLog[] {
    const activeYear = this.activeRevision?.assessment_year;
    const base = activeYear
      ? this.carbonLogs.filter((log) => Number(log.year) === Number(activeYear))
      : this.carbonLogs;
    const q = this.carbonSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((log) => {
      const label = this.getActivityLabel(log.activity_type).toLowerCase();
      const raw = (log.activity_type || '').toLowerCase();
      const period = this.formatThaiPeriod(log.year, log.month).toLowerCase();
      return label.includes(q) || raw.includes(q) || period.includes(q);
    });
  }

  toggleCarbonTable(): void {
    this.showCarbonTable = !this.showCarbonTable;
    this.cdr.detectChanges();
  }

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.isLoading = true;
    this.cdr.detectChanges();
    this.orgAdminService.getRevisionCenter().subscribe({
      next: (response) => {
        this.revisions = response.revisions || [];
        this.carbonLogs = response.carbonLogs || [];
        this.activeRevision = this.revisions[0] ?? null;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.toast.error('โหลดข้อมูลศูนย์แก้ไขข้อมูลไม่สำเร็จ');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  getActivityLabel(type?: string): string {
    switch ((type || '').toLowerCase()) {
      case 'electricity':
        return 'ไฟฟ้า';
      case 'water':
        return 'น้ำประปา';
      case 'diesel':
        return 'น้ำมันดีเซล';
      case 'gasoline':
        return 'น้ำมันเบนซิน';
      case 'waste':
        return 'ขยะทั่วไป';
      case 'fuel':
        return 'เชื้อเพลิง';
      default:
        return type || '-';
    }
  }

  formatYearBE(year?: number | null): string {
    if (!year) return '-';
    return String(year > 2400 ? year : year + 543);
  }

  formatThaiPeriod(year?: number, month?: number): string {
    const m = month && month >= 1 && month <= 12 ? THAI_MONTHS[month] : '-';
    const y = this.formatYearBE(year);
    return `${m} ${y}`;
  }

  selectRevision(item: Assessment): void {
    this.activeRevision = item;
    this.actionNote = '';
    this.cancelEditCarbon();
    this.cdr.detectChanges();
  }

  openSendToUser(): void {
    if (!this.activeRevision) return;
    this.pendingAction = 'sendToUser';
    this.confirmTitle = 'ส่งต่อให้พนักงานแก้ไข';
    this.confirmMessage = 'ยืนยันการส่งรายการนี้ต่อให้พนักงานในองค์กรดำเนินการแก้ไขข้อมูล?';
    this.confirmOpen = true;
    this.cdr.detectChanges();
  }

  openResubmit(): void {
    if (!this.activeRevision) return;
    this.pendingAction = 'resubmit';
    this.confirmTitle = 'ส่งกลับให้ผู้ตรวจประเมิน';
    this.confirmMessage = 'ยืนยันการส่งรายการนี้กลับไปให้ผู้ตรวจประเมินตรวจสอบซ้ำ?';
    this.confirmOpen = true;
    this.cdr.detectChanges();
  }

  onConfirmCancel(): void {
    this.confirmOpen = false;
    this.pendingAction = null;
    this.cdr.detectChanges();
  }

  onConfirmOk(): void {
    if (!this.activeRevision || !this.pendingAction) return;
    this.confirmOpen = false;
    this.isSaving = true;
    const assessmentId = this.activeRevision.id;
    const action = this.pendingAction;
    this.pendingAction = null;
    this.cdr.detectChanges();

    if (action === 'sendToUser') {
      this.orgAdminService.sendToUser(assessmentId, this.actionNote).subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('ส่งต่อให้พนักงานแก้ไขเรียบร้อยแล้ว');
          this.load();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.detectChanges();
          this.toast.error('ส่งต่อให้พนักงานไม่สำเร็จ');
        },
      });
    } else {
      this.orgAdminService.resubmit(assessmentId, this.actionNote).subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('ส่งกลับให้ผู้ตรวจประเมินเรียบร้อยแล้ว');
          this.load();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.detectChanges();
          this.toast.error('ส่งกลับให้ผู้ตรวจประเมินไม่สำเร็จ');
        },
      });
    }
  }

  startEditCarbon(log: CarbonLog): void {
    this.editingLogId = log.id || null;
    this.editingUsageAmount = Number(log.usage_amount);
    this.cdr.detectChanges();
  }

  cancelEditCarbon(): void {
    this.editingLogId = null;
    this.editingUsageAmount = null;
    this.cdr.detectChanges();
  }

  saveCarbon(log: CarbonLog): void {
    if (
      this.editingUsageAmount === null ||
      !Number.isFinite(this.editingUsageAmount) ||
      this.editingUsageAmount <= 0
    ) {
      this.toast.error('ปริมาณการใช้งานต้องมากกว่า 0');
      return;
    }
    this.isSaving = true;
    this.cdr.detectChanges();
    this.carbonService
      .updateLog(String(log.id), {
        usage_amount: this.editingUsageAmount,
      })
      .subscribe({
        next: () => {
          this.isSaving = false;
          this.toast.success('อัปเดตข้อมูลคาร์บอนเรียบร้อยแล้ว');
          this.cancelEditCarbon();
          this.load();
        },
        error: () => {
          this.isSaving = false;
          this.cdr.detectChanges();
          this.toast.error('แก้ไขข้อมูลคาร์บอนไม่สำเร็จ');
        },
      });
  }
}
