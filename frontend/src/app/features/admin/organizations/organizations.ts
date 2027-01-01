import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { buildCsvRow } from '../../../core/utils/csv-export';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { OrgService } from '../../../core/services/org.service';
import { Organization, OrgType } from '../../../core/models/organization.model';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';
import { certLevelKey } from '../../../core/utils/cert-level';

@Component({
  selector: 'app-admin-organizations',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, RouterModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './organizations.html',
})
export class AdminOrganizationsComponent implements OnInit {
  toast = inject(ToastService);

  private orgService = inject(OrgService);

  /** current_green_status is upper case when a system admin sets it here but lower case when
   * chosen at registration, so the template switches on the normalized key. */
  readonly certLevelKey = certLevelKey;

  organizations = signal<Organization[]>([]);
  isLoading = signal(true);
  searchText = signal('');
  activeTab = signal<'ALL' | OrgType | 'OTHERS'>('ALL');

  industryTypes = [
    { value: 'GOVERNMENT', label: 'หน่วยงานภาครัฐ' },
    { value: 'STATE_ENTERPRISE', label: 'รัฐวิสาหกิจ' },
    { value: 'PRIVATE', label: 'ภาคเอกชน' },
    { value: 'EDUCATION', label: 'สถาบันการศึกษา' },
    { value: 'INDUSTRIAL_OFFICE', label: 'สำนักงานในโรงงาน' },
    { value: 'LOCAL_ADMIN', label: 'องค์กรปกครองส่วนท้องถิ่น' },
    { value: 'OTHERS', label: 'อื่นๆ' },
  ];

  selectedOrg = signal<Partial<Organization> | null>(null);
  isSaving = signal(false);
  private initialOrgSnapshot = '';
  confirmDiscardOrg = signal(false);

  // For Confirm Modal
  orgToSuspend = signal<any>(null);

  // For Organization Detail View (Annual Report)
  unitsModalOrg = signal<any>(null);

  // For Annual Report Modal
  reportModalOrg = signal<Organization | null>(null);
  annualReport = signal<any>(null);
  isReportLoading = signal(false);

  ngOnInit() {
    this.loadOrganizations();
  }

  loadOrganizations() {
    this.isLoading.set(true);
    this.orgService.getAll().subscribe({
      next: (data: Organization[]) => {
        this.organizations.set(data);
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load orgs:', err);
        this.toast.error('ไม่สามารถโหลดรายชื่อองค์กรได้');
        this.isLoading.set(false);
      },
    });
  }

  setTab(tab: any) {
    this.activeTab.set(tab);
  }

  filteredOrganizations(): any[] {
    let filtered = this.organizations();

    // Filter by Tab
    const tab = this.activeTab();
    if (tab !== 'ALL') {
      filtered = filtered.filter((o) => {
        const type = String(o.industry_type || '').toUpperCase();
        if (tab === 'OTHERS') {
          return !this.industryTypes.some((it) => it.value === type && it.value !== 'OTHERS');
        }
        return type === tab;
      });
    }

    // Filter by Search Text
    const search = this.searchText().trim();
    if (!search) {
      return filtered;
    }
    const lowerSearch = search.toLowerCase();
    return filtered.filter(
      (o: any) =>
        o.name.toLowerCase().includes(lowerSearch) ||
        (o.industry_type && o.industry_type.toLowerCase().includes(lowerSearch)) ||
        (o.tax_id && o.tax_id.toLowerCase().includes(lowerSearch)),
    );
  }

  openEditModal(org?: Organization) {
    if (org) {
      this.selectedOrg.set({ ...org });
    } else {
      this.selectedOrg.set({
        name: '',
        tax_id: '',
        industry_type: 'PRIVATE',
        number_of_employees: null as any,
        total_floor_area: null as any,
        base_year: new Date().getFullYear(),
        target_reduction_percent: null as any,
        current_green_status: 'NONE',
        is_active: true,
      });
    }
    this.initialOrgSnapshot = JSON.stringify(this.selectedOrg());
  }

  isOrgFormDirty(): boolean {
    const current = this.selectedOrg();
    if (!current) return false;
    return JSON.stringify(current) !== this.initialOrgSnapshot;
  }

  requestCloseEditModal() {
    if (this.isSaving()) return;
    if (this.isOrgFormDirty()) {
      this.confirmDiscardOrg.set(true);
      return;
    }
    this.closeEditModal();
  }

  confirmDiscardOrgChanges() {
    this.confirmDiscardOrg.set(false);
    this.closeEditModal();
  }

  closeEditModal() {
    this.selectedOrg.set(null);
    this.initialOrgSnapshot = '';
  }

  onTaxIdInput(event: Event) {
    const org = this.selectedOrg();
    if (!org) return;
    const input = event.target as HTMLInputElement;
    const cleaned = (input.value || '').replace(/\D/g, '').slice(0, 13);
    org.tax_id = cleaned;
    if (input.value !== cleaned) {
      input.value = cleaned;
    }
  }

  getTaxIdError(): string | null {
    const current = this.selectedOrg();
    const taxId = (current?.tax_id || '').trim();
    if (!taxId) return null;
    if (!/^[0-9]{13}$/.test(taxId)) {
      const remaining = 13 - taxId.length;
      return remaining > 0
        ? `เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก (ขาดอีก ${remaining} หลัก)`
        : 'เลขประจำตัวผู้เสียภาษีต้องเป็นตัวเลข 13 หลัก';
    }
    const duplicate = this.organizations().some(
      (o) => o.id !== current?.id && (o.tax_id || '').trim() === taxId,
    );
    if (duplicate) {
      return 'เลขประจำตัวผู้เสียภาษีนี้ถูกใช้งานแล้วในระบบ';
    }
    return null;
  }

  saveOrganization() {
    const org = this.selectedOrg();
    if (!org) return;

    const orgName = (org.name || '').trim();
    if (!orgName) {
      this.toast.error('กรุณาระบุชื่อองค์กร');
      return;
    }

    const taxIdError = this.getTaxIdError();
    if (taxIdError) {
      this.toast.error(taxIdError);
      return;
    }

    const targetPercent = Number(org.target_reduction_percent ?? 0);
    if (targetPercent < 0 || targetPercent > 100) {
      this.toast.error('เป้าหมายลดคาร์บอนต้องอยู่ระหว่าง 0 ถึง 100%');
      return;
    }

    this.isSaving.set(true);
    const taxIdClean = (org.tax_id || '').trim();

    // Create a clean payload with only allowed fields
    const payload: any = {
      name: orgName,
      tax_id: taxIdClean ? taxIdClean : null,
      industry_type: org.industry_type,
      number_of_employees: Number(org.number_of_employees ?? 0),
      total_floor_area: Number(org.total_floor_area ?? 0),
      base_year: org.base_year,
      target_reduction_percent: targetPercent,
      current_green_status: org.current_green_status,
      is_active: org.is_active,
    };

    if (org.id) {
      this.orgService.updateOrganization(org.id, payload).subscribe({
        next: (updated: any) => {
          this.toast.success('บันทึกข้อมูลสำเร็จ');
          this.isSaving.set(false);
          if (this.unitsModalOrg()?.id === org.id) {
            this.unitsModalOrg.set({ ...this.unitsModalOrg(), ...updated });
          }
          this.closeEditModal();
          this.loadOrganizations();
        },
        error: (err: any) => {
          console.error('Failed to update org:', err);
          this.toast.error(
            'เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + (err.error?.message || err.message || ''),
          );
          this.isSaving.set(false);
        },
      });
    } else {
      this.orgService.create(payload).subscribe({
        next: () => {
          this.toast.success('สร้างองค์กรใหม่สำเร็จ');
          this.isSaving.set(false);
          this.closeEditModal();
          this.loadOrganizations();
        },
        error: (err: any) => {
          console.error('Failed to create org:', err);
          this.toast.error(
            'เกิดข้อผิดพลาดในการสร้างองค์กร: ' + (err.error?.message || err.message || ''),
          );
          this.isSaving.set(false);
        },
      });
    }
  }

  suspendOrganization(org: any) {
    this.orgToSuspend.set(org);
  }

  confirmSuspend() {
    const org = this.orgToSuspend();
    if (!org) return;
    const action = org.is_active ? 'ระงับ' : 'เปิดใช้งาน';
    this.isSaving.set(true);

    this.orgService.updateOrganization(org.id, { is_active: !org.is_active }).subscribe({
      next: () => {
        this.toast.success(`${action}องค์กรเรียบร้อยแล้ว`);
        if (this.unitsModalOrg()?.id === org.id) {
          this.unitsModalOrg.set({ ...this.unitsModalOrg(), is_active: !org.is_active });
        }
        this.orgToSuspend.set(null);
        this.isSaving.set(false);
        this.loadOrganizations();
      },
      error: (err: any) => {
        console.error('Failed to toggle active status:', err);
        this.toast.error('เกิดข้อผิดพลาดในการดำเนินการ');
        this.isSaving.set(false);
      },
    });
  }

  getIndustryLabel(value: string): string {
    const clean = String(value || '').trim();
    if (!clean || /^\?+$/.test(clean)) return 'ไม่ระบุ';
    const type = this.industryTypes.find((t) => t.value === clean.toUpperCase());
    return type ? type.label.split(' (')[0] : clean;
  }

  exportToCSV() {
    const dataToExport = this.filteredOrganizations();
    if (dataToExport.length === 0) {
      this.toast.warning('ไม่มีข้อมูลให้ส่งออก');
      return;
    }

    const headers = ['Name', 'Tax ID', 'Industry', 'Employees', 'Reduction Target (%)', 'Status'];
    const csvRows = [buildCsvRow(headers)];

    for (const org of dataToExport) {
      csvRows.push(
        buildCsvRow([
          org.name,
          org.tax_id || '-',
          org.industry_type || '-',
          org.number_of_employees,
          org.target_reduction_percent || 0,
          org.is_active ? 'Active' : 'Suspended',
        ]),
      );
    }

    const csvString = '\uFEFF' + csvRows.join('\r\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `orgs_export_${new Date().getTime()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  getStatusBadgeClass(active: boolean): string {
    return 'status-badge ' + (active ? 'status-approved' : 'status-rejected');
  }

  getStatusLabel(active: boolean): string {
    return active ? 'เปิดใช้งาน' : 'ระงับการใช้งาน';
  }

  // --- Organization Detail & Annual Report ---

  openUnitsModal(org: Organization) {
    this.unitsModalOrg.set(org);
    this.loadAnnualReport(org.id);
  }

  closeUnitsModal() {
    this.unitsModalOrg.set(null);
    this.annualReport.set(null);
  }

  openAnnualReportModal(org: Organization) {
    this.openUnitsModal(org);
  }

  loadAnnualReport(orgId: number) {
    this.annualReport.set(null);
    this.isReportLoading.set(true);
    this.orgService.getAnnualReport(orgId).subscribe({
      next: (data) => {
        this.annualReport.set(data);
        this.isReportLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load annual report:', err);
        this.toast.error('ไม่สามารถโหลดรายงานประจำปีได้');
        this.isReportLoading.set(false);
      },
    });
  }

  closeAnnualReportModal() {
    this.reportModalOrg.set(null);
    this.annualReport.set(null);
  }

  getReportStatusLabel(status?: string): string {
    if (!status) return '-';
    switch (status.toUpperCase()) {
      case 'PRELIMINARY':
        return 'ข้อมูลเบื้องต้น';
      case 'FINAL':
      case 'APPROVED':
        return 'ยืนยันแล้ว';
      default:
        return status;
    }
  }
}
