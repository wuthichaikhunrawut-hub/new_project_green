import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { forkJoin } from 'rxjs';
import { OrgBranchesService, OrgBranch } from '../../../core/services/org-branches.service';
import { UsersService } from '../../../core/services/users.service';
import { AuthService } from '../../../core/services/auth.service';
import { User } from '../../../core/models/user.model';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';

@Component({
  selector: 'app-org-branches',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './org-branches.html',
  styleUrls: ['./org-branches.css'],
})
export class OrgBranchesComponent implements OnInit {
  private toast = inject(ToastService);
  private branchesService = inject(OrgBranchesService);
  private usersService = inject(UsersService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  branches: OrgBranch[] = [];
  showDeleteConfirm = false;
  branchToDelete: number | null = null;
  branchToDeleteName = '';
  employees: User[] = [];

  branchEmployeesMap = new Map<number, User[]>();
  unassignedEmployees: User[] = [];

  isLoading = true;
  isSaving = false;

  showModal = false;
  editingBranch: Partial<OrgBranch> | null = null;
  private initialBranchSnapshot = '';
  showDiscardConfirm = false;
  orgId: number | null = null;
  selectedBranchId: number | null = null;
  branchSearch = '';
  memberSearch = '';

  private emptyArray: User[] = [];

  ngOnInit(): void {
    this.orgId = this.authService.getOrganizationId();
    if (this.orgId) {
      this.loadData();
    } else {
      this.isLoading = false;
      this.cdr.detectChanges();
    }
  }

  get totalBranchArea(): number {
    return this.branches.reduce((sum, b) => sum + (Number(b.area) || 0), 0);
  }

  get filteredBranches(): OrgBranch[] {
    const q = this.branchSearch.trim().toLowerCase();
    if (!q) return this.branches;
    return this.branches.filter(
      (b) =>
        (b.unit_name || '').toLowerCase().includes(q) ||
        this.getUnitTypeLabel(b.unit_type).toLowerCase().includes(q),
    );
  }

  get selectedBranch(): OrgBranch | null {
    if (this.branches.length === 0) return null;
    if (this.selectedBranchId != null) {
      const found = this.branches.find((b) => b.id === this.selectedBranchId);
      if (found) return found;
    }
    return this.branches[0];
  }

  get selectedBranchMembers(): User[] {
    const branch = this.selectedBranch;
    if (!branch?.id) return this.emptyArray;
    const list = this.getEmployeesInBranch(branch.id);
    const q = this.memberSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter((emp) => {
      const fullName = `${emp.user_profile?.first_name || ''} ${emp.user_profile?.last_name || ''}`.toLowerCase();
      return (
        fullName.includes(q) ||
        (emp.email || '').toLowerCase().includes(q) ||
        this.getRoleLabel(emp.role).toLowerCase().includes(q)
      );
    });
  }

  selectBranch(branch: OrgBranch): void {
    this.selectedBranchId = branch.id ?? null;
    this.memberSearch = '';
    this.cdr.detectChanges();
  }

  getAreaPercent(area?: number): number {
    if (!area || this.totalBranchArea <= 0) return 0;
    return Math.round((Number(area) / this.totalBranchArea) * 100);
  }

  getRoleLabel(role?: string | null): string {
    const r = String(role || '').trim().toUpperCase().replace(/\s+/g, '_');
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') return 'แอดมิน';
    if (r === 'EXECUTIVE') return 'ผู้บริหาร';
    if (r === 'EMPLOYEE') return 'พนักงาน';
    if (r === 'USER') return 'ผู้ใช้งาน';
    return role || '-';
  }

  getRoleBadgeStyle(role?: string | null): { bg: string; color: string; border: string } {
    const r = String(role || '').trim().toUpperCase().replace(/\s+/g, '_');
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') {
      return { bg: '#ecfdf5', color: '#047857', border: '#d1fae5' };
    }
    if (r === 'EXECUTIVE') {
      return { bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
    }
    return { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
  }

  getUnitTypeLabel(type?: string): string {
    switch ((type || '').trim().toUpperCase()) {
      case 'HEADQUARTER':
      case 'HQ':
        return 'สำนักงานใหญ่';
      case 'FACULTY':
        return 'คณะ / ฝ่าย';
      case 'DEPARTMENT':
        return 'แผนก';
      case 'BUILDING':
        return 'อาคาร';
      case 'ZONE':
        return 'โซน';
      case 'BRANCH':
      default:
        return 'สาขา';
    }
  }

  formatThaiDate(dateStr?: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  isCentralBranch(branch: OrgBranch): boolean {
    return (
      branch.unit_name === 'หน่วยงานกลาง' ||
      (branch.unit_type || '').toUpperCase() === 'HEADQUARTER'
    );
  }

  loadData() {
    this.isLoading = true;
    this.cdr.detectChanges();
    this.branchesService.getBranches(this.orgId!).subscribe({
      next: (branches) => {
        this.branches = branches || [];

        // Auto-create "หน่วยงานกลาง" if at least one branch exists but "หน่วยงานกลาง" doesn't
        if (this.branches.length > 0) {
          const hasCentral = this.branches.some((b) => b.unit_name === 'หน่วยงานกลาง');
          if (!hasCentral) {
            const centralBranch: Partial<OrgBranch> = {
              unit_name: 'หน่วยงานกลาง',
              unit_type: 'HEADQUARTER',
              area: 120,
              org_id: this.orgId!,
            };
            this.branchesService.createBranch(this.orgId!, centralBranch).subscribe({
              next: () => this.loadData(),
              error: (err) => {
                console.error('Failed to auto-create หน่วยงานกลาง branch', err);
                this.loadEmployees();
              },
            });
            return;
          }
        }

        this.loadEmployees();
      },
      error: (err) => {
        console.error('Failed to load branches', err);
        this.toast.error('โหลดข้อมูลสาขาไม่สำเร็จ');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  loadEmployees() {
    this.usersService.getUsers().subscribe({
      next: (users) => {
        this.employees = (users || []).filter((u) => {
          const r = String(u.role || '')
            .trim()
            .toUpperCase();
          return !['SYSTEM_ADMIN', 'ADMIN', 'ASSESSOR'].includes(r);
        });
        this.mapEmployees();
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load employees', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  mapEmployees() {
    this.branchEmployeesMap.clear();
    this.branches.forEach((b) => {
      if (b.id != null) {
        this.branchEmployeesMap.set(b.id, []);
      }
    });

    this.unassignedEmployees = [];

    let mainBranch = this.branches.find((b) => b.unit_name === 'หน่วยงานกลาง');
    if (!mainBranch) {
      mainBranch = this.branches.find(
        (b) => b.unit_name === 'สาขาหลัก' || b.unit_name.includes('หลัก'),
      );
    }
    if (!mainBranch && this.branches.length > 0) {
      mainBranch = this.branches[0];
    }

    const pendingAssignments: { empId: number; branchId: number }[] = [];

    this.employees.forEach((emp) => {
      const currentBranchId = emp.org_unit_id || emp.organization_unit?.id;
      if (currentBranchId) {
        if (!this.branchEmployeesMap.has(currentBranchId)) {
          this.branchEmployeesMap.set(currentBranchId, []);
        }
        this.branchEmployeesMap.get(currentBranchId)!.push(emp);
      } else if (mainBranch && mainBranch.id != null) {
        emp.org_unit_id = mainBranch.id;
        if (emp.organization_unit) {
          emp.organization_unit.id = mainBranch.id;
        } else {
          emp.organization_unit = { id: mainBranch.id } as any;
        }
        if (!this.branchEmployeesMap.has(mainBranch.id)) {
          this.branchEmployeesMap.set(mainBranch.id, []);
        }
        this.branchEmployeesMap.get(mainBranch.id)!.push(emp);
        pendingAssignments.push({ empId: emp.id, branchId: mainBranch.id });
      } else {
        this.unassignedEmployees.push(emp);
      }
    });

    if (pendingAssignments.length > 0) {
      const requests = pendingAssignments.map((a) =>
        this.usersService.updateUser(a.empId, { org_unit_id: a.branchId } as Partial<User>),
      );
      forkJoin(requests).subscribe({
        next: () => this.toast.success(`จัดสังกัดอัตโนมัติ ${pendingAssignments.length} คน สำเร็จ`),
        error: (err) => {
          console.error('Failed to auto-assign employees to central branch', err);
          this.toast.error('จัดสังกัดอัตโนมัติบางส่วนล้มเหลว');
        },
      });
    }
  }

  getEmployeesInBranch(branchId: number): User[] {
    return this.branchEmployeesMap.get(branchId) || this.emptyArray;
  }

  getUnassignedEmployees(): User[] {
    return this.unassignedEmployees;
  }

  openModal(branch?: OrgBranch) {
    if (branch) {
      this.editingBranch = { ...branch };
    } else {
      this.editingBranch = {
        unit_name: '',
        unit_type: 'Branch',
        area: undefined,
        org_id: this.orgId!,
      };
    }
    this.initialBranchSnapshot = JSON.stringify(this.editingBranch);
    this.showDiscardConfirm = false;
    this.showModal = true;
    this.cdr.detectChanges();
  }

  requestCloseModal() {
    if (this.editingBranch && JSON.stringify(this.editingBranch) !== this.initialBranchSnapshot) {
      this.showDiscardConfirm = true;
      this.cdr.detectChanges();
      return;
    }
    this.closeModal();
  }

  confirmDiscardModal() {
    this.showDiscardConfirm = false;
    this.closeModal();
  }

  cancelDiscardModal() {
    this.showDiscardConfirm = false;
    this.cdr.detectChanges();
  }

  closeModal() {
    this.showModal = false;
    this.showDiscardConfirm = false;
    this.editingBranch = null;
    this.initialBranchSnapshot = '';
    this.cdr.detectChanges();
  }

  saveBranch() {
    if (!this.editingBranch || !this.editingBranch.unit_name?.trim()) {
      this.toast.warning('กรุณาระบุชื่อสาขาหรือแผนก');
      return;
    }
    this.isSaving = true;
    this.cdr.detectChanges();

    const payload: Partial<OrgBranch> = {
      ...this.editingBranch,
      unit_name: this.editingBranch.unit_name.trim(),
    };

    if (this.editingBranch.id) {
      this.branchesService.updateBranch(this.editingBranch.id, payload).subscribe({
        next: () => {
          this.isSaving = false;
          this.closeModal();
          this.toast.success('อัปเดตข้อมูลสาขาเรียบร้อยแล้ว');
          this.loadData();
        },
        error: () => {
          this.toast.error('เกิดข้อผิดพลาดในการบันทึกสาขา');
          this.isSaving = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      this.branchesService.createBranch(this.orgId!, payload).subscribe({
        next: () => {
          this.isSaving = false;
          this.closeModal();
          this.toast.success('เพิ่มสาขาใหม่เรียบร้อยแล้ว');
          this.loadData();
        },
        error: () => {
          this.toast.error('เกิดข้อผิดพลาดในการสร้างสาขา');
          this.isSaving = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  deleteBranch(branch: OrgBranch) {
    if (!branch?.id) return;
    if (this.isCentralBranch(branch)) {
      this.toast.warning('ไม่สามารถลบหน่วยงานกลาง (สำนักงานใหญ่) ได้');
      return;
    }
    const memberCount = this.getEmployeesInBranch(branch.id).length;
    if (memberCount > 0) {
      this.toast.warning(
        `ไม่สามารถลบ "${branch.unit_name}" ได้ เนื่องจากยังมีบุคลากรสังกัดอยู่ ${memberCount} คน กรุณาย้ายบุคลากรออกก่อน`,
      );
      return;
    }
    this.branchToDelete = branch.id;
    this.branchToDeleteName = branch.unit_name;
    this.showDeleteConfirm = true;
    this.cdr.detectChanges();
  }

  confirmDelete() {
    if (this.branchToDelete) {
      this.branchesService.deleteBranch(this.branchToDelete).subscribe({
        next: () => {
          this.toast.success('ลบสาขาสำเร็จ');
          this.cancelDelete();
          this.loadData();
        },
        error: (err) => {
          console.error('Failed to delete branch', err);
          this.toast.error('ไม่สามารถลบสาขาได้ กรุณาลองใหม่อีกครั้ง');
          this.cancelDelete();
        },
      });
    }
  }

  cancelDelete() {
    this.showDeleteConfirm = false;
    this.branchToDelete = null;
    this.branchToDeleteName = '';
    this.cdr.detectChanges();
  }

  assignEmployee(userId: number, branchId: number | null) {
    this.usersService
      .updateUser(userId, { org_unit_id: branchId ?? null } as Partial<User>)
      .subscribe({
        next: () => {
          const emp = this.employees.find((e) => e.id === userId);
          if (emp) {
            emp.org_unit_id = branchId ?? undefined;
            if (branchId === null) {
              emp.organization_unit = undefined;
            } else if (emp.organization_unit) {
              emp.organization_unit.id = branchId;
            } else {
              emp.organization_unit = { id: branchId } as any;
            }
          }
          this.mapEmployees();
          this.toast.success('ย้ายสังกัดพนักงานเรียบร้อยแล้ว');
          this.cdr.detectChanges();
        },
        error: () => this.toast.error('ไม่สามารถอัปเดตสังกัดของพนักงานได้'),
      });
  }
}
