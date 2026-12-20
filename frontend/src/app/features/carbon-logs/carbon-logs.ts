import { ToastService } from '../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CarbonService, CarbonLog } from '../../core/services/carbon.service';
import { ThaiDatePipe } from '../../shared/pipes/thai-date-pipe';
import { OrgBranchesService, OrgBranch } from '../../core/services/org-branches.service';
import { AuthService } from '../../core/services/auth.service';
import {
  EmissionFactorsService,
  EmissionFactor,
} from '../../core/services/emission-factors.service';
import { UserSubscriptionsService } from '../../core/services/user-subscriptions.service';

import { ConfirmDialogComponent } from '../../shared/components/ui/confirm-dialog';

@Component({
  selector: 'app-carbon-logs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterLink, ThaiDatePipe, ConfirmDialogComponent],
  templateUrl: './carbon-logs.html',
  styleUrl: './carbon-logs.css',
})
export class CarbonLogsComponent implements OnInit {
  private toast = inject(ToastService);
  private carbonService = inject(CarbonService);
  private cdr = inject(ChangeDetectorRef);
  private branchService = inject(OrgBranchesService);
  private authService = inject(AuthService);
  private factorsService = inject(EmissionFactorsService);
  private subscriptionService = inject(UserSubscriptionsService);

  logs: CarbonLog[] = [];
  isLoading = false;
  lastUpdatedAt: Date | null = null;
  branches: OrgBranch[] = [];
  selectedUnitId: number | null = null;
  lockedUnitId: number | null = null;

  get isBranchLocked(): boolean {
    return this.lockedUnitId !== null;
  }

  factors: EmissionFactor[] = [];
  selectedFactorId: number | null = null;
  filteredFactorsForForm: EmissionFactor[] = [];

  quotaWarnings: string[] = [];

  // Real Statistics
  monthlyElectricity = 0;
  monthlyWater = 0;
  totalEmission = 0;
  activityCount = 0;

  prevMonthlyElectricity = 0;
  prevMonthlyWater = 0;
  prevTotalEmission = 0;

  searchQuery = '';
  filterType: 'ALL' | 'Electricity' | 'Water' | 'Diesel' | 'Gasoline' | 'Waste' = 'ALL';
  filterSource: 'ALL' | 'AI_OCR' | 'MANUAL' = 'ALL';
  filterBranchId: number | 'ALL' = 'ALL';

  page = 1;
  pageSize = 8;

  newEntry = {
    activity_type: '',
    month: new Date().getMonth() + 1,
    year: new Date().getFullYear(),
    usage_amount: 0,
    evidence_file: null as File | null,
    evidence_url: '',
  };

  showManualModal = false;
  selectedLogForDetail: CarbonLog | null = null;
  isScanning = false;
  isUploading = false;

  openManualModal() {
    this.showManualModal = true;
    this.cdr.markForCheck();
  }

  closeManualModal() {
    this.showManualModal = false;
    this.cdr.markForCheck();
  }

  viewLogDetails(log: CarbonLog) {
    this.selectedLogForDetail = log;
    this.cdr.markForCheck();
  }

  closeLogDetails() {
    this.selectedLogForDetail = null;
    this.cdr.markForCheck();
  }

  ngOnInit() {
    this.fetchLogs();
    const orgId = this.authService.getOrganizationId();
    const user: any = this.authService.getUser();
    const roleKey = String(user?.role || '').trim().toUpperCase().replace(/\s+/g, '_');
    const myUnitId = user?.org_unit_id ?? user?.orgUnitId ?? null;
    if ((roleKey === 'USER' || roleKey === 'EMPLOYEE') && myUnitId) {
      this.lockedUnitId = Number(myUnitId);
      this.filterBranchId = this.lockedUnitId;
      this.selectedUnitId = this.lockedUnitId;
    }

    if (orgId) {
      this.branchService.getBranches(orgId).subscribe({
        next: (res) => {
          this.branches = res;
          this.cdr.detectChanges();
        },
        error: () => {
          /* ไม่บังคับ */
        },
      });
    }

    this.factorsService.getFactors().subscribe({
      next: (res) => {
        this.factors = res || [];
        this.onActivityTypeChanged();
      },
      error: (err) => console.error('Failed to load emission factors', err),
    });

    if (roleKey === 'ORG_ADMIN' || roleKey === 'EXECUTIVE' || roleKey === 'SYSTEM_ADMIN') {
      this.subscriptionService.getMyQuotas().subscribe({
        next: (quotas) => {
          this.quotaWarnings = [];
          (quotas || []).forEach((q: any) => {
            const used = q.used || 0;
            const limit = q.limit || 0;
            const featName = q.feature_name || q.feature_code || 'โควตา';
            if (limit > 0) {
              const usagePercent = (used / limit) * 100;
              if (usagePercent >= 80) {
                this.quotaWarnings.push(
                  `แจ้งเตือนสิทธิ์การใช้งาน: คุณใช้โควตาสำหรับ "${featName}" ไปแล้ว ${usagePercent.toFixed(0)}% (${used}/${limit})`,
                );
              }
            }
          });
          this.cdr.detectChanges();
        },
        error: () => {
          this.quotaWarnings = [];
        },
      });
    }
  }

  onActivityTypeChanged() {
    const type = this.newEntry.activity_type;
    this.selectedFactorId = null;

    if (type === 'Electricity') {
      this.filteredFactorsForForm = this.factors.filter(
        (f) => f.scope === 2 || f.unit?.toLowerCase() === 'kwh' || f.name?.includes('ไฟฟ้า'),
      );
    } else if (type === 'Water') {
      this.filteredFactorsForForm = this.factors.filter(
        (f) =>
          f.unit?.toLowerCase().includes('m3') ||
          f.unit?.includes('m³') ||
          f.name?.includes('น้ำประปา'),
      );
    } else if (type === 'Diesel') {
      this.filteredFactorsForForm = this.factors.filter(
        (f) => f.name?.toLowerCase().includes('diesel') || f.name?.includes('ดีเซล'),
      );
    } else if (type === 'Gasoline') {
      this.filteredFactorsForForm = this.factors.filter(
        (f) =>
          f.scope === 1 ||
          f.unit?.toLowerCase() === 'liter' ||
          f.unit?.toLowerCase() === 'litre' ||
          f.name?.includes('น้ำมัน'),
      );
    } else if (type === 'Waste') {
      this.filteredFactorsForForm = this.factors.filter(
        (f) =>
          f.unit?.toLowerCase() === 'kg' &&
          (f.name?.includes('ขยะ') || f.name?.toLowerCase().includes('waste')),
      );
    } else {
      this.filteredFactorsForForm = [];
    }

    if (this.filteredFactorsForForm.length > 0) {
      this.selectedFactorId = Number(this.filteredFactorsForForm[0].id);
    }
    this.cdr.markForCheck();
  }

  fetchLogs() {
    this.isLoading = true;
    this.carbonService.getLogs().subscribe({
      next: (data) => {
        this.logs = data;
        this.page = 1;
        const currentMonth = new Date().getMonth() + 1;
        const currentYear = new Date().getFullYear();
        const prevMonthDate = new Date(currentYear, currentMonth - 2, 1);
        const prevMonth = prevMonthDate.getMonth() + 1;
        const prevYear = prevMonthDate.getFullYear();

        this.monthlyElectricity = data
          .filter(
            (l) =>
              l.type === 'Electricity' &&
              l.date.includes(`${currentYear}-${String(currentMonth).padStart(2, '0')}`),
          )
          .reduce((sum, l) => sum + l.amount, 0);

        this.monthlyWater = data
          .filter(
            (l) =>
              l.type === 'Water' &&
              l.date.includes(`${currentYear}-${String(currentMonth).padStart(2, '0')}`),
          )
          .reduce((sum, l) => sum + l.amount, 0);

        this.prevMonthlyElectricity = data
          .filter(
            (l) =>
              l.type === 'Electricity' &&
              l.date.includes(`${prevYear}-${String(prevMonth).padStart(2, '0')}`),
          )
          .reduce((sum, l) => sum + l.amount, 0);

        this.prevMonthlyWater = data
          .filter(
            (l) =>
              l.type === 'Water' &&
              l.date.includes(`${prevYear}-${String(prevMonth).padStart(2, '0')}`),
          )
          .reduce((sum, l) => sum + l.amount, 0);

        this.totalEmission = data.reduce((sum, l) => sum + l.emission, 0);
        this.prevTotalEmission = data
          .filter((l) => l.date.includes(`${prevYear}-${String(prevMonth).padStart(2, '0')}`))
          .reduce((sum, l) => sum + l.emission, 0);

        this.activityCount = data.length;
        this.lastUpdatedAt = new Date();

        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load logs', err);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  get filteredLogs(): CarbonLog[] {
    const q = this.searchQuery.trim().toLowerCase();
    return (this.logs || []).filter((l) => {
      const type = this.normalizeType(l.type);
      const source = this.normalizeSource(l.source);

      if (this.filterType !== 'ALL' && type !== this.filterType) return false;
      if (this.filterSource !== 'ALL' && source !== this.filterSource) return false;
      if (this.filterBranchId !== 'ALL' && l.org_unit_id !== this.filterBranchId) return false;

      if (!q) return true;
      const hay = `${type} ${l.unit} ${source} ${l.amount} ${l.emission} ${l.date}`.toLowerCase();
      return hay.includes(q);
    });
  }

  get pageCount(): number {
    return Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize));
  }

  get pagedLogs(): CarbonLog[] {
    const start = (this.page - 1) * this.pageSize;
    return this.filteredLogs.slice(start, start + this.pageSize);
  }

  goToPage(next: number) {
    const clamped = Math.max(1, Math.min(this.pageCount, next));
    this.page = clamped;
  }

  onFilterChanged() {
    this.page = 1;
  }

  getBranchName(branchId?: number | null): string {
    if (!branchId) return 'สำนักงานใหญ่';
    const found = (this.branches || []).find((b) => b.id === branchId);
    return found ? found.unit_name : `สาขา #${branchId}`;
  }

  exportToCsv() {
    if (!this.filteredLogs || this.filteredLogs.length === 0) {
      this.toast.error('ไม่พบรายการข้อมูลสำหรับส่งออก');
      return;
    }
    const headers = [
      'ลำดับ',
      'วันที่',
      'ประเภทกิจกรรม',
      'ปริมาณการใช้',
      'หน่วย',
      'การปล่อยก๊าซ (kgCO2e)',
      'แหล่งข้อมูล',
      'สาขา/หน่วยงาน',
    ];
    const rows = this.filteredLogs.map((log, index) => [
      index + 1,
      log.date || '',
      log.type || '',
      log.amount || 0,
      log.unit || '',
      log.emission || 0,
      log.source === 'AI_OCR' ? 'AI สแกน' : 'กรอกด้วยตนเอง',
      this.getBranchName(log.org_unit_id),
    ]);

    const csvContent =
      '\uFEFF' +
      [
        headers.map((h) => `"${h.toString().replace(/"/g, '""')}"`).join(','),
        ...rows.map((r) => r.map((c) => `"${(c ?? '').toString().replace(/"/g, '""')}"`).join(',')),
      ].join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `carbon-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    this.toast.success(`ส่งออก ${this.filteredLogs.length} รายการเป็นไฟล์ CSV เรียบร้อยแล้ว`);
  }

  get electricityTrendPercent(): number | null {
    return this.computeTrendPercent(this.monthlyElectricity, this.prevMonthlyElectricity);
  }

  get waterTrendPercent(): number | null {
    return this.computeTrendPercent(this.monthlyWater, this.prevMonthlyWater);
  }

  get emissionTrendPercent(): number | null {
    return this.computeTrendPercent(this.totalEmission, this.prevTotalEmission);
  }

  get aiInsightTitle(): string {
    const e = this.electricityTrendPercent;
    const w = this.waterTrendPercent;

    if (typeof e === 'number' && e >= 10) return `การใช้ไฟฟ้าเพิ่มขึ้น ${e.toFixed(0)}%`;
    if (typeof w === 'number' && w >= 10) return `การใช้น้ำเพิ่มขึ้น ${w.toFixed(0)}%`;
    return 'AI Insight';
  }

  get aiInsightMessage(): string {
    const e = this.electricityTrendPercent;
    const w = this.waterTrendPercent;

    if (typeof e === 'number' && e >= 10) {
      return 'แนะนำให้ตรวจสอบตารางเวลา HVAC/แสงสว่างหลัง 18:00 และตั้งค่าอุณหภูมิแอร์ให้เหมาะสมเพื่อลด Peak Load';
    }
    if (typeof w === 'number' && w >= 10) {
      return 'พบแนวโน้มการใช้น้ำสูงขึ้นผิดปกติ แนะนำให้ตรวจสอบการรั่วไหล และติดตั้งอุปกรณ์ประหยัดน้ำในจุดใช้งานหลัก';
    }
    return 'แนวโน้มการใช้งานอยู่ในระดับปกติ แนะนำให้ติดตามต่อเนื่องและเก็บหลักฐานให้ครบเพื่อใช้ในการตรวจประเมิน';
  }

  private computeTrendPercent(current: number, previous: number): number | null {
    if (!previous || previous === 0) return null;
    return ((current - previous) / previous) * 100;
  }

  private normalizeType(type: string): CarbonLogsComponent['filterType'] {
    const t = (type || '').toLowerCase();
    if (t.includes('electric')) return 'Electricity';
    if (t.includes('water')) return 'Water';
    if (t.includes('diesel')) return 'Diesel';
    if (t.includes('gasoline') || t.includes('gasohol') || t.includes('fuel') || t.includes('oil'))
      return 'Gasoline';
    if (t.includes('waste') || t.includes('ขยะ')) return 'Waste';
    return 'ALL';
  }

  private normalizeSource(source: string): CarbonLogsComponent['filterSource'] {
    const s = (source || '').toLowerCase();
    if (s.includes('ai') || s.includes('ocr')) return 'AI_OCR';
    return 'MANUAL';
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.isScanning = true;
      this.carbonService.scanBill(file).subscribe({
        next: (res) => {
          this.isScanning = false;
          if (res.amount) {
            this.newEntry.usage_amount = res.amount;
            this.newEntry.activity_type = 'Electricity';
            this.toast.success(`AI ตรวจพบปริมาณการใช้: ${res.amount}`);
          }
        },
        error: () => {
          this.isScanning = false;
          this.toast.error('เกิดข้อผิดพลาดในการแปลผล AI');
        },
      });
    }
  }

  onEvidenceFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.isUploading = true;
      this.carbonService.uploadFile(file, 'evidence').subscribe({
        next: (res) => {
          this.isUploading = false;
          this.newEntry.evidence_url = res.file_url;
        },
        error: () => {
          this.isUploading = false;
          this.toast.error('ไม่สามารถอัพโหลดไฟล์หลักฐานได้');
        },
      });
    }
  }

  removeEvidenceFile(fileInput: HTMLInputElement) {
    this.newEntry.evidence_url = '';
    this.newEntry.evidence_file = null;
    if (fileInput) {
      fileInput.value = '';
    }
  }

  saveLog() {
    if (!this.newEntry.activity_type || !this.newEntry.usage_amount) {
      this.toast.warning('กรุณากรอกข้อมูลให้ครบถ้วน');
      return;
    }

    // Find the chosen factor
    const factorObj = this.factors.find((f) => Number(f.id) === this.selectedFactorId);
    if (!factorObj) {
      this.toast.warning('กรุณาเลือก Emission Factor จากฐานข้อมูลก่อนบันทึก');
      return;
    }
    const factorVal = Number(factorObj.factor_value);
    if (!Number.isFinite(factorVal)) {
      this.toast.error('Emission Factor ในฐานข้อมูลไม่ถูกต้อง กรุณาติดต่อผู้ดูแลระบบ');
      return;
    }
    const unit = factorObj.unit;

    const calculatedEmission = this.newEntry.usage_amount * factorVal;

    const payload: any = {
      date: `${this.newEntry.year}-${String(this.newEntry.month).padStart(2, '0')}-01`,
      type: this.newEntry.activity_type,
      amount: this.newEntry.usage_amount,
      unit: unit,
      emission: calculatedEmission,
      source: 'MANUAL',
      evidence_url: this.newEntry.evidence_url,
      org_unit_id: this.selectedUnitId ?? undefined,
      emission_factor_id: this.selectedFactorId ?? undefined,
    };

    this.carbonService.addLog(payload).subscribe({
      next: () => {
        this.toast.success('บันทึกข้อมูลเรียบร้อยแล้ว!');
        this.fetchLogs();
        this.newEntry = {
          activity_type: '',
          month: new Date().getMonth() + 1,
          year: new Date().getFullYear(),
          usage_amount: 0,
          evidence_file: null,
          evidence_url: '',
        };
        this.selectedUnitId = this.lockedUnitId;
        this.selectedFactorId = null;
        this.closeManualModal();
      },
      error: () => {
        this.toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
      },
    });
  }

  confirmOpen = false;
  logIdToDelete: string | null = null;

  deleteLog(id: string | undefined) {
    if (!id) return;
    this.logIdToDelete = id;
    this.confirmOpen = true;
    this.cdr.markForCheck();
  }

  onDeleteCancel(): void {
    this.confirmOpen = false;
    this.logIdToDelete = null;
    this.cdr.markForCheck();
  }

  onDeleteConfirm(): void {
    if (!this.logIdToDelete) return;
    this.confirmOpen = false;
    this.carbonService.deleteLog(this.logIdToDelete).subscribe({
      next: () => {
        this.toast.success('ลบรายการคาร์บอนเรียบร้อยแล้ว');
        this.fetchLogs();
      },
      error: () => {
        this.toast.error('เกิดข้อผิดพลาด ไม่สามารถลบข้อมูลได้');
      },
    });
    this.logIdToDelete = null;
  }
}
