import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { OrgService } from '../../../core/services/org.service';
import { OrgBranchesService, OrgBranch } from '../../../core/services/org-branches.service';
import { Organization, OrgType } from '../../../core/models/organization.model';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';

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
  private orgBranchesService = inject(OrgBranchesService);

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

  // For Organization Detail View (Units & Annual Report)
  unitsModalOrg = signal<any>(null);
  detailTab = signal<'UNITS' | 'REPORT'>('UNITS');
  unitsList = signal<OrgBranch[]>([]);
  isUnitsLoading = signal(false);
  isSavingUnit = signal(false);
  showUnitForm = signal(false);
  editingUnitId = signal<number | null>(null);
  private initialUnitSnapshot = '';
  confirmDiscardUnit = signal(false);
  private pendingDetailAction: (() => void) | null = null;
  unitForm = signal<{
    unit_name: string;
    unit_type: string;
    area: number | null;
    parent_unit_id: number | null;
  }>({
    unit_name: '',
    unit_type: 'DEPARTMENT',
    area: null,
    parent_unit_id: null,
  });
  unitToDelete = signal<OrgBranch | null>(null);
  unitTypes = [
    { value: 'HEADQUARTERS', label: 'สำนักงานใหญ่' },
    { value: 'BRANCH', label: 'สาขา' },
    { value: 'DEPARTMENT', label: 'แผนก / ฝ่าย' },
    { value: 'BUILDING', label: 'อาคาร' },
    { value: 'OTHER', label: 'อื่นๆ' },
  ];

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
    const type = this.industryTypes.find((t) => t.value === String(value).toUpperCase());
    return type ? type.label.split(' (')[0] : value || 'ไม่ระบุ';
  }

  exportToCSV() {
    const dataToExport = this.filteredOrganizations();
    if (dataToExport.length === 0) {
      this.toast.warning('ไม่มีข้อมูลให้ส่งออก');
      return;
    }

    const headers = ['Name', 'Tax ID', 'Industry', 'Employees', 'Reduction Target (%)', 'Status'];
    const csvRows = [];
    csvRows.push(headers.join(','));

    for (const org of dataToExport) {
      const row = [
        `"${org.name}"`,
        `"${org.tax_id || '-'}"`,
        `"${org.industry_type || '-'}"`,
        `"${org.number_of_employees}"`,
        `"${org.target_reduction_percent || 0}"`,
        `"${org.is_active ? 'Active' : 'Suspended'}"`,
      ];
      csvRows.push(row.join(','));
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

  // --- Organization Units Management ---

  openUnitsModal(org: Organization, tab: 'UNITS' | 'REPORT' = 'UNITS') {
    this.unitsModalOrg.set(org);
    this.detailTab.set(tab);
    this.showUnitForm.set(false);
    this.resetUnitForm();
    this.loadUnits(org.id);
    if (tab === 'REPORT') {
      this.loadAnnualReport(org.id);
    }
  }

  setDetailTab(tab: 'UNITS' | 'REPORT') {
    if (tab !== this.detailTab() && this.isUnitFormDirty()) {
      this.requestCancelUnitForm(() => this.applyDetailTab(tab));
      return;
    }
    this.applyDetailTab(tab);
  }

  private applyDetailTab(tab: 'UNITS' | 'REPORT') {
    this.detailTab.set(tab);
    const org = this.unitsModalOrg();
    if (tab === 'REPORT' && org && !this.annualReport()) {
      this.loadAnnualReport(org.id);
    }
  }

  closeUnitsModal() {
    if (this.isUnitFormDirty()) {
      this.requestCancelUnitForm(() => this.forceCloseUnitsModal());
      return;
    }
    this.forceCloseUnitsModal();
  }

  private forceCloseUnitsModal() {
    this.unitsModalOrg.set(null);
    this.unitsList.set([]);
    this.annualReport.set(null);
    this.showUnitForm.set(false);
    this.resetUnitForm();
  }

  loadUnits(orgId: number) {
    this.isUnitsLoading.set(true);
    this.orgBranchesService.getBranches(orgId).subscribe({
      next: (data) => {
        this.unitsList.set(data);
        this.isUnitsLoading.set(false);
      },
      error: (err) => {
        console.error('Failed to load units:', err);
        this.toast.error('ไม่สามารถโหลดรายชื่อหน่วยงานย่อยได้');
        this.isUnitsLoading.set(false);
      },
    });
  }

  resetUnitForm() {
    this.editingUnitId.set(null);
    this.unitForm.set({
      unit_name: '',
      unit_type: 'DEPARTMENT',
      area: null,
      parent_unit_id: null,
    });
  }

  openAddUnitForm() {
    this.resetUnitForm();
    this.initialUnitSnapshot = JSON.stringify(this.unitForm());
    this.showUnitForm.set(true);
  }

  isUnitFormDirty(): boolean {
    if (!this.showUnitForm()) return false;
    return JSON.stringify(this.unitForm()) !== this.initialUnitSnapshot;
  }

  requestCancelUnitForm(afterDiscard?: () => void) {
    if (this.isSavingUnit()) return;
    if (this.isUnitFormDirty()) {
      this.pendingDetailAction = afterDiscard || null;
      this.confirmDiscardUnit.set(true);
      return;
    }
    this.cancelUnitForm();
    if (afterDiscard) afterDiscard();
  }

  confirmDiscardUnitChanges() {
    this.confirmDiscardUnit.set(false);
    this.cancelUnitForm();
    const action = this.pendingDetailAction;
    this.pendingDetailAction = null;
    if (action) action();
  }

  cancelUnitForm() {
    this.resetUnitForm();
    this.initialUnitSnapshot = '';
    this.showUnitForm.set(false);
  }

  editUnit(unit: OrgBranch) {
    this.editingUnitId.set(unit.id ?? null);
    this.unitForm.set({
      unit_name: unit.unit_name || '',
      unit_type: unit.unit_type || 'DEPARTMENT',
      area: unit.area ?? null,
      parent_unit_id: unit.parent_unit_id ?? null,
    });
    this.initialUnitSnapshot = JSON.stringify(this.unitForm());
    this.showUnitForm.set(true);
  }

  saveUnit() {
    const org = this.unitsModalOrg();
    if (!org) return;
    const form = this.unitForm();
    const unitName = (form.unit_name || '').trim();
    if (!unitName) {
      this.toast.error('กรุณาระบุชื่อหน่วยงานย่อย');
      return;
    }

    const payload: Partial<OrgBranch> = {
      unit_name: unitName,
      unit_type: form.unit_type || 'DEPARTMENT',
      area: form.area !== null && form.area !== undefined ? Number(form.area) : undefined,
      parent_unit_id: form.parent_unit_id ?? null,
    };

    this.isSavingUnit.set(true);
    const editId = this.editingUnitId();
    if (editId) {
      this.orgBranchesService.updateBranch(editId, payload).subscribe({
        next: () => {
          this.toast.success('แก้ไขหน่วยงานย่อยเรียบร้อยแล้ว');
          this.isSavingUnit.set(false);
          this.cancelUnitForm();
          this.loadUnits(org.id);
        },
        error: (err) => {
          console.error('Failed to update unit:', err);
          this.toast.error('เกิดข้อผิดพลาดในการแก้ไขหน่วยงานย่อย');
          this.isSavingUnit.set(false);
        },
      });
    } else {
      this.orgBranchesService.createBranch(org.id, payload).subscribe({
        next: () => {
          this.toast.success('เพิ่มหน่วยงานย่อยเรียบร้อยแล้ว');
          this.isSavingUnit.set(false);
          this.cancelUnitForm();
          this.loadUnits(org.id);
        },
        error: (err) => {
          console.error('Failed to create unit:', err);
          this.toast.error('เกิดข้อผิดพลาดในการเพิ่มหน่วยงานย่อย');
          this.isSavingUnit.set(false);
        },
      });
    }
  }

  requestDeleteUnit(unit: OrgBranch) {
    this.unitToDelete.set(unit);
  }

  confirmDeleteUnit() {
    const unit = this.unitToDelete();
    const org = this.unitsModalOrg();
    if (!unit?.id || !org) return;
    this.isSavingUnit.set(true);
    this.orgBranchesService.deleteBranch(unit.id).subscribe({
      next: () => {
        this.toast.success('ลบหน่วยงานย่อยเรียบร้อยแล้ว');
        this.unitToDelete.set(null);
        this.isSavingUnit.set(false);
        if (this.editingUnitId() === unit.id) {
          this.resetUnitForm();
        }
        this.loadUnits(org.id);
      },
      error: (err) => {
        console.error('Failed to delete unit:', err);
        this.toast.error('ไม่สามารถลบหน่วยงานย่อยได้');
        this.isSavingUnit.set(false);
      },
    });
  }

  getUnitTypeLabel(type?: string): string {
    const found = this.unitTypes.find((t) => t.value === type);
    return found ? found.label : type || '-';
  }

  getParentUnitName(parentId?: number | null): string {
    if (!parentId) return '-';
    const found = this.unitsList().find((u) => u.id === parentId);
    return found ? found.unit_name : '-';
  }

  availableParentUnits(): OrgBranch[] {
    const editId = this.editingUnitId();
    return this.unitsList().filter((u) => u.id !== editId);
  }

  totalUnitsArea(): number {
    return this.unitsList().reduce((sum, u) => sum + (Number(u.area) || 0), 0);
  }

  isAreaOverOrgLimit(): boolean {
    const orgArea = Number(this.unitsModalOrg()?.total_floor_area || 0);
    return orgArea > 0 && this.totalUnitsArea() > orgArea;
  }

  isUnitExceedingParent(unit: OrgBranch): boolean {
    if (!unit.parent_unit_id || unit.area === null || unit.area === undefined) return false;
    const parent = this.unitsList().find((u) => u.id === unit.parent_unit_id);
    if (!parent || parent.area === null || parent.area === undefined) return false;
    return Number(unit.area) > Number(parent.area);
  }

  addChildUnit(parent: OrgBranch) {
    this.editingUnitId.set(null);
    this.unitForm.set({
      unit_name: '',
      unit_type: 'DEPARTMENT',
      area: null,
      parent_unit_id: parent.id ?? null,
    });
    this.initialUnitSnapshot = JSON.stringify(this.unitForm());
    this.showUnitForm.set(true);
  }

  hierarchicalUnits(): { unit: OrgBranch; depth: number }[] {
    const all = this.unitsList();
    const byId = new Map<number, OrgBranch>();
    for (const u of all) {
      if (u.id !== undefined) byId.set(u.id, u);
    }

    const result: { unit: OrgBranch; depth: number }[] = [];
    const visited = new Set<number>();

    const visit = (unit: OrgBranch, depth: number) => {
      if (unit.id !== undefined) {
        if (visited.has(unit.id)) return;
        visited.add(unit.id);
      }
      result.push({ unit, depth });
      const children = all.filter((c) => c.parent_unit_id === unit.id);
      for (const child of children) {
        visit(child, depth + 1);
      }
    };

    const roots = all.filter((u) => !u.parent_unit_id || !byId.has(u.parent_unit_id));
    for (const root of roots) {
      visit(root, 0);
    }
    for (const u of all) {
      if (u.id === undefined || !visited.has(u.id)) {
        visit(u, 0);
      }
    }
    return result;
  }

  // --- Annual Report ---

  openAnnualReportModal(org: Organization) {
    this.openUnitsModal(org, 'REPORT');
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
