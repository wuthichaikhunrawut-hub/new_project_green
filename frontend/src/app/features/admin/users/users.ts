import { ToastService } from '../../../core/services/toast.service';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { UsersService, Role } from '../../../core/services/users.service';
import { User } from '../../../core/models/user.model';
import { OrgService } from '../../../core/services/org.service';
import { AuthService } from '../../../core/services/auth.service';
import { OrgBranchesService, OrgBranch } from '../../../core/services/org-branches.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './users.html',
  styleUrls: ['./users.css'],
})
export class AdminUsersComponent implements OnInit {
  private toast = inject(ToastService);

  private usersService = inject(UsersService);
  private orgService = inject(OrgService);
  private authService = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);
  private branchService = inject(OrgBranchesService);
  private destroyRef = inject(DestroyRef);

  isSystemAdmin = false;
  isOrgAdmin = false;
  currentOrgId: number | null = null;

  users: User[] = [];
  isLoading = true;
  activeTab:
    | 'ALL'
    | 'ADMIN'
    | 'SYSTEM_ADMIN'
    | 'ASSESSOR'
    | 'ADMIN_ORG'
    | 'EXECUTIVE'
    | 'EMPLOYEE'
    | 'MEMBER' = 'ALL';
  searchText: string = '';
  currentPage = 1;
  pageSize = 10;
  pageSizeOptions = [10, 20, 50];

  // For Bulk Import Modal
  showImportModal = false;
  importOrgId: number | null = null;
  importFile: File | null = null;
  isImporting = false;

  get countByRole() {
    return {
      all: this.users.length,
      admin: this.users.filter((u) =>
        ['System Admin', 'SYSTEM_ADMIN'].includes(String(u.role).trim()),
      ).length,
      assessor: this.users.filter((u) => ['Assessor', 'ASSESSOR'].includes(String(u.role).trim()))
        .length,
      adminOrg: this.users.filter((u) =>
        ['Organization Admin', 'ORG_ADMIN', 'ORGANIZATION_ADMIN'].includes(String(u.role).trim()),
      ).length,
      member: this.users.filter(
        (u) =>
          ![
            'System Admin',
            'SYSTEM_ADMIN',
            'Assessor',
            'ASSESSOR',
            'Organization Admin',
            'ORG_ADMIN',
            'ORGANIZATION_ADMIN',
          ].includes(String(u.role).trim()),
      ).length,
    };
  }

  // For Edit Modal
  selectedUser: Partial<User> | null = null;
  isSaving = false;
  private initialUserSnapshot = '';
  showDiscardUserConfirm = false;

  // For Confirm Modals
  userToSuspend: User | null = null;
  userToDelete: User | null = null;
  userToResetPass: User | null = null;
  newPasswordInput: string = '';

  roles: Role[] = [];
  organizations: any[] = [];
  selectedOrgId: number | null = null;
  orgDropdownOpen = false;
  orgSearchText = '';
  branches: OrgBranch[] = [];
  selectedBranchId: number | null = null;

  ngOnInit() {
    this.authService.currentUser$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((user) => {
      if (user) {
        this.checkRoles();
        this.loadUsers();
        this.loadRoles();
        if (this.isSystemAdmin) {
          this.loadOrganizations();
        }
      }
    });
  }

  checkRoles() {
    const user = this.authService.getUser();
    const role = (user?.role || '').toUpperCase().trim().split(' ').join('_');

    // Exact match to prevent Organization Admin from being identified as System Admin
    this.isSystemAdmin = role === 'SYSTEM_ADMIN';
    this.isOrgAdmin = role === 'ORGANIZATION_ADMIN' || role === 'ORG_ADMIN';

    this.currentOrgId = this.authService.getOrganizationId();
  }

  loadOrganizations() {
    this.orgService.getAll().subscribe({
      next: (data) => {
        this.organizations = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load organizations:', err),
    });
  }

  loadBranches(orgId: number) {
    this.branchService.getBranches(orgId).subscribe({
      next: (data) => {
        this.branches = data;
        if (!this.selectedBranchId && this.branches.length > 0) {
          const central =
            this.branches.find((b) => b.unit_name === 'หน่วยงานกลาง') || this.branches[0];
          if (central) {
            this.selectedBranchId = central.id!;
          }
        }
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load branches:', err),
    });
  }

  onOrgChange() {
    this.selectedBranchId = null;
    if (this.selectedOrgId) {
      this.loadBranches(this.selectedOrgId);
    } else {
      this.branches = [];
    }
  }

  onOrgSearchInput(value: string) {
    this.orgSearchText = value;
    this.orgDropdownOpen = true;
    if (!value.trim()) {
      this.selectedOrgId = null;
      this.onOrgChange();
    }
  }

  openOrgDropdown() {
    this.orgDropdownOpen = true;
    this.orgSearchText = '';
  }

  selectOrg(orgId: number | null) {
    this.selectedOrgId = orgId;
    this.orgDropdownOpen = false;
    this.orgSearchText = orgId ? this.getSelectedOrgName() : '';
    this.onOrgChange();
  }

  filteredOrganizations(): any[] {
    const q = this.orgSearchText.trim().toLowerCase();
    if (!q) return this.organizations;
    return this.organizations.filter((o) => (o.name || '').toLowerCase().includes(q));
  }

  getSelectedOrgName(): string {
    if (!this.selectedOrgId) return 'ไม่มีสังกัด';
    const found = this.organizations.find((o) => o.id === this.selectedOrgId);
    return found ? found.name : 'ไม่มีสังกัด';
  }

  loadRoles() {
    this.usersService.getRoles().subscribe({
      next: (data) => {
        this.roles = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load roles:', err);
      },
    });
  }

  loadUsers() {
    this.isLoading = true;
    this.usersService.getUsers({ limit: 200 }).subscribe({
      next: (data) => {
        this.users = data;
        this.currentPage = 1;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load users:', err);
        this.toast.error('ไม่สามารถโหลดรายชื่อผู้ใช้งานได้');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  openEditModal(user?: User) {
    if (user) {
      this.selectedUser = {
        ...user,
        role: this.normalizeRoleKey(user.role),
        user_profile: user.user_profile
          ? { ...user.user_profile }
          : { first_name: '', last_name: '', phone: '' },
      };
      // Set org id for dropdown
      if (this.selectedUser.organization) {
        this.selectedOrgId = this.selectedUser.organization.id;
        this.orgSearchText = this.selectedUser.organization.name || '';
        this.onOrgChange();
      } else {
        this.selectedOrgId = null;
        this.orgSearchText = '';
        this.branches = [];
      }
      this.selectedBranchId = this.selectedUser.org_unit_id || null;
    } else {
      // Setup empty user for creation
      this.selectedOrgId = this.isOrgAdmin ? this.currentOrgId : null;
      if (this.selectedOrgId) {
        this.onOrgChange();
      } else {
        this.branches = [];
      }
      this.selectedBranchId = null;
      this.orgSearchText = '';
      this.orgDropdownOpen = false;
      this.selectedUser = {
        email: '',
        password: '',
        role: 'USER',
        is_active: true,
        user_profile: { first_name: '', last_name: '', phone: '' },
      };
    }
    this.initialUserSnapshot = this.getUserFormSnapshot();
  }

  private getUserFormSnapshot(): string {
    return JSON.stringify({
      user: this.selectedUser,
      orgId: this.selectedOrgId,
      branchId: this.selectedBranchId,
    });
  }

  isUserFormDirty(): boolean {
    if (!this.selectedUser) return false;
    return this.getUserFormSnapshot() !== this.initialUserSnapshot;
  }

  requestCloseEditModal() {
    if (this.isSaving) return;
    if (this.isUserFormDirty()) {
      this.showDiscardUserConfirm = true;
      return;
    }
    this.closeEditModal();
  }

  confirmDiscardUserChanges() {
    this.showDiscardUserConfirm = false;
    this.closeEditModal();
  }

  closeEditModal() {
    this.selectedUser = null;
    this.orgDropdownOpen = false;
    this.orgSearchText = '';
    this.initialUserSnapshot = '';
  }

  onPhoneInput(event: Event) {
    if (!this.selectedUser) return;
    if (!this.selectedUser.user_profile) {
      this.selectedUser.user_profile = { first_name: '', last_name: '', phone: '' };
    }
    const input = event.target as HTMLInputElement;
    const cleaned = (input.value || '').replace(/\D/g, '').slice(0, 10);
    this.selectedUser.user_profile.phone = cleaned;
    if (input.value !== cleaned) {
      input.value = cleaned;
    }
  }

  getPhoneError(): string | null {
    const phone = (this.selectedUser?.user_profile?.phone || '').trim();
    if (!phone || phone === '-') return null;
    if (!phone.startsWith('0')) {
      return 'เบอร์โทรศัพท์ต้องขึ้นต้นด้วยเลข 0';
    }
    if (!/^0[0-9]{9}$/.test(phone)) {
      const remaining = 10 - phone.length;
      return remaining > 0
        ? `เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก (ขาดอีก ${remaining} หลัก)`
        : 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 10 หลัก';
    }
    return null;
  }

  saveUser() {
    if (!this.selectedUser) return;

    const phoneError = this.getPhoneError();
    if (phoneError) {
      this.toast.error(phoneError);
      return;
    }

    this.isSaving = true;

    const payload: any = {
      email: this.selectedUser.email,
      role: this.selectedUser.role,
      is_active: this.selectedUser.is_active,
    };

    if (this.selectedUser.user_profile) {
      payload.user_profile = { ...this.selectedUser.user_profile };
      delete payload.user_profile.userId;
      delete payload.user_profile.created_at;
      delete payload.user_profile.updated_at;
      delete payload.user_profile.id;
    }

    if (this.selectedUser.password) {
      payload.password = this.selectedUser.password;
    }

    if (this.selectedOrgId) {
      payload.organization = { id: Number(this.selectedOrgId) };
    } else if (this.selectedUser.id && this.isSystemAdmin) {
      payload.organization = { id: null };
    }

    if (!this.selectedBranchId && this.branches.length > 0) {
      const central = this.branches.find((b) => b.unit_name === 'หน่วยงานกลาง') || this.branches[0];
      if (central) {
        this.selectedBranchId = central.id!;
      }
    }

    if (this.selectedBranchId) {
      payload.org_unit_id = Number(this.selectedBranchId);
    }

    if (this.selectedUser.id) {
      // Update existing
      this.usersService.updateUser(this.selectedUser.id, payload).subscribe({
        next: () => {
          this.toast.success('บันทึกข้อมูลสำเร็จ');
          this.isSaving = false;
          this.closeEditModal();
          this.loadUsers();
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to update user:', err);
          this.toast.error(
            'เกิดข้อผิดพลาดในการบันทึกข้อมูล: ' + (err.error?.message || err.message),
          );
          this.isSaving = false;
          this.cdr.detectChanges();
        },
      });
    } else {
      // Create new (System Admin or Org Admin)
      this.usersService.createUser(payload).subscribe({
        next: () => {
          this.toast.success('เพิ่มผู้ใช้งานสำเร็จ');
          this.isSaving = false;
          this.closeEditModal();
          this.loadUsers();
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to create user:', err);
          this.toast.error(
            'เกิดข้อผิดพลาดในการเพิ่มผู้ใช้งาน: ' + (err.error?.message || err.message),
          );
          this.isSaving = false;
          this.cdr.detectChanges();
        },
      });
    }
  }

  suspendUser(user: User) {
    this.userToSuspend = user;
  }

  confirmSuspend() {
    if (!this.userToSuspend) return;
    const user = this.userToSuspend;
    const action = user.is_active ? 'ระงับ' : 'เปิดใช้งาน';
    this.isSaving = true;

    this.usersService.updateUser(user.id, { is_active: !user.is_active }).subscribe({
      next: () => {
        this.toast.success(`${action}บัญชีเรียบร้อยแล้ว`);
        this.userToSuspend = null;
        this.isSaving = false;
        this.loadUsers();
      },
      error: (err) => {
        console.error('Failed to toggle active status:', err);
        this.toast.error('เกิดข้อผิดพลาดในการดำเนินการ');
        this.isSaving = false;
      },
    });
  }

  deleteUser(user: User) {
    this.userToDelete = user;
  }

  confirmDelete() {
    if (!this.userToDelete) return;
    this.isSaving = true;
    this.usersService.deleteUser(this.userToDelete.id).subscribe({
      next: () => {
        this.toast.success('ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว');
        this.userToDelete = null;
        this.isSaving = false;
        this.loadUsers();
      },
      error: (err) => {
        console.error('Failed to delete user:', err);
        this.toast.error('เกิดข้อผิดพลาดในการลบผู้ใช้งาน');
        this.isSaving = false;
      },
    });
  }

  resetPassword(user: User) {
    this.userToResetPass = user;
    this.newPasswordInput = '';
  }

  confirmResetPassword() {
    if (!this.userToResetPass) return;
    const trimmedPassword = this.newPasswordInput.trim();
    if (trimmedPassword.length < 6) {
      this.toast.error('กรุณากรอกรหัสผ่านใหม่อย่างน้อย 6 ตัวอักษร');
      return;
    }
    this.isSaving = true;

    this.usersService
      .updateUser(this.userToResetPass.id, { password: trimmedPassword })
      .subscribe({
        next: () => {
          this.toast.success('รีเซ็ตรหัสผ่านเรียบร้อยแล้ว สำรองรหัสผ่านใหม่ให้ผู้ใช้งานด้วยครับ');
          this.userToResetPass = null;
          this.isSaving = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to reset password:', err);
          this.toast.error('เกิดข้อผิดพลาดในการรีเซ็ตรหัสผ่าน');
          this.isSaving = false;
          this.cdr.detectChanges();
        },
      });
  }

  setTab(
    tab:
      | 'ALL'
      | 'ADMIN'
      | 'SYSTEM_ADMIN'
      | 'ASSESSOR'
      | 'ADMIN_ORG'
      | 'EXECUTIVE'
      | 'EMPLOYEE'
      | 'MEMBER',
  ) {
    this.activeTab = tab;
    this.currentPage = 1;
    this.cdr.detectChanges();
  }

  onSearchChange() {
    this.currentPage = 1;
  }

  onPageSizeChange() {
    this.currentPage = 1;
  }

  paginatedUsers(): User[] {
    const list = this.filteredUsers();
    const start = (this.currentPage - 1) * this.pageSize;
    return list.slice(start, start + this.pageSize);
  }

  totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredUsers().length / this.pageSize));
  }

  goToPage(page: number) {
    const total = this.totalPages();
    if (page < 1 || page > total) return;
    this.currentPage = page;
  }

  getPageNumbers(): number[] {
    const total = this.totalPages();
    return Array.from({ length: total }, (_, i) => i + 1);
  }

  openImportModal() {
    this.importOrgId = this.isOrgAdmin ? this.currentOrgId : null;
    this.importFile = null;
    this.showImportModal = true;
  }

  closeImportModal() {
    this.showImportModal = false;
    this.importFile = null;
  }

  onImportFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    this.importFile = input.files && input.files.length > 0 ? input.files[0] : null;
  }

  downloadSampleCsv() {
    const sample = '\uFEFFemail,firstName,lastName,phone\nemployee1@company.com,สมชาย,ใจดี,0812345678\n';
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'users_import_template.csv';
    link.click();
    URL.revokeObjectURL(url);
  }

  submitBulkImport() {
    if (!this.importFile) {
      this.toast.error('กรุณาเลือกไฟล์ CSV');
      return;
    }
    if (this.isSystemAdmin && !this.importOrgId) {
      this.toast.error('กรุณาเลือกองค์กรปลายทางก่อนนำเข้าข้อมูล');
      return;
    }
    this.isImporting = true;
    this.usersService.bulkImportUsers(this.importFile, this.importOrgId).subscribe({
      next: (res) => {
        this.toast.success(`นำเข้าผู้ใช้งานสำเร็จ ${res.count} รายการ`);
        this.isImporting = false;
        this.closeImportModal();
        this.loadUsers();
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to bulk import users:', err);
        this.toast.error(
          'นำเข้าผู้ใช้งานไม่สำเร็จ: ' + (err.error?.message || err.message || 'เกิดข้อผิดพลาด'),
        );
        this.isImporting = false;
        this.cdr.detectChanges();
      },
    });
  }

  filteredUsers(): User[] {
    // First apply tab filter
    let filtered = this.users;

    if (this.activeTab === 'SYSTEM_ADMIN') {
      filtered = filtered.filter((u) =>
        ['System Admin', 'SYSTEM_ADMIN'].includes(String(u.role).trim()),
      );
    } else if (this.activeTab === 'ASSESSOR') {
      filtered = filtered.filter((u) => ['Assessor', 'ASSESSOR'].includes(String(u.role).trim()));
    } else if (this.activeTab === 'ADMIN_ORG') {
      filtered = filtered.filter((u) =>
        ['Organization Admin', 'ORG_ADMIN', 'ORGANIZATION_ADMIN'].includes(String(u.role).trim()),
      );
    } else if (this.activeTab === 'EXECUTIVE') {
      filtered = filtered.filter((u) => ['Executive', 'EXECUTIVE'].includes(String(u.role).trim()));
    } else if (this.activeTab === 'EMPLOYEE') {
      filtered = filtered.filter((u) =>
        ['Employee', 'EMPLOYEE', 'User', 'USER'].includes(String(u.role).trim()),
      );
    } else if (this.activeTab === 'MEMBER') {
      filtered = filtered.filter(
        (u) =>
          ![
            'System Admin',
            'SYSTEM_ADMIN',
            'Assessor',
            'ASSESSOR',
            'Organization Admin',
            'ORG_ADMIN',
            'ORGANIZATION_ADMIN',
          ].includes(String(u.role).trim()),
      );
    }

    // Then apply text filter
    if (!this.searchText) {
      return filtered;
    }

    const lowerSearch = this.searchText.toLowerCase();
    return filtered.filter(
      (u) =>
        (u.email && u.email.toLowerCase().includes(lowerSearch)) ||
        (u.organization?.name && u.organization.name.toLowerCase().includes(lowerSearch)) ||
        (u.user_profile?.first_name &&
          u.user_profile.first_name.toLowerCase().includes(lowerSearch)) ||
        (u.user_profile?.last_name && u.user_profile.last_name.toLowerCase().includes(lowerSearch)),
    );
  }

  exportToCSV() {
    const dataToExport = this.filteredUsers();
    if (dataToExport.length === 0) {
      this.toast.warning('ไม่มีข้อมูลให้ส่งออก');
      return;
    }

    const headers = [
      'อีเมล',
      'ชื่อ-นามสกุล',
      'เบอร์โทรศัพท์',
      'องค์กร',
      'สิทธิ์การใช้งาน',
      'สถานะ',
      'วันที่ลงทะเบียน',
    ];
    const csvRows = [];
    csvRows.push(headers.join(','));

    for (const user of dataToExport) {
      const fullName =
        `${user.user_profile?.first_name || ''} ${user.user_profile?.last_name || ''}`.trim() ||
        '-';
      const row = [
        `"${user.email}"`,
        `"${fullName}"`,
        `"${user.user_profile?.phone || '-'}"`,
        `"${user.organization?.name || '-'}"`,
        `"${this.getRoleLabel(user.role)}"`,
        `"${this.getStatusLabel(user.is_active)}"`,
        `"${user.created_at}"`,
      ];
      csvRows.push(row.join(','));
    }

    const csvString = '\uFEFF' + csvRows.join('\n');
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `users_export_${new Date().getTime()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  }

  normalizeRoleKey(role?: string | null): string {
    const key = String(role || '')
      .trim()
      .toUpperCase()
      .replace(/[\s_]+/g, '_');
    switch (key) {
      case 'SYSTEM_ADMIN':
      case 'ADMIN':
        return 'SYSTEM_ADMIN';
      case 'ORG_ADMIN':
      case 'ORGANIZATION_ADMIN':
      case 'ORGADMIN':
      case 'ORGANIZATIONADMIN':
        return 'ORG_ADMIN';
      case 'ASSESSOR':
        return 'ASSESSOR';
      case 'EXECUTIVE':
        return 'EXECUTIVE';
      case 'EMPLOYEE':
      case 'USER':
        return 'EMPLOYEE';
      default:
        return String(role || '').trim();
    }
  }

  getRoleLabel(role?: string | null): string {
    switch (this.normalizeRoleKey(role)) {
      case 'SYSTEM_ADMIN':
        return 'ผู้ดูแลระบบหลัก';
      case 'ORG_ADMIN':
        return this.isOrgAdmin ? 'แอดมิน' : 'แอดมินองค์กร';
      case 'ASSESSOR':
        return 'ผู้ตรวจประเมิน';
      case 'EXECUTIVE':
        return 'ผู้บริหาร';
      case 'EMPLOYEE':
      case 'USER':
        return 'พนักงานประจำสาขา';
      default:
        return String(role || '-');
    }
  }

  getRoleBadgeClass(role?: string | null): string {
    switch (this.normalizeRoleKey(role)) {
      case 'SYSTEM_ADMIN':
        return 'bg-primary-subtle text-primary';
      case 'ASSESSOR':
        return 'bg-warning-subtle text-warning-emphasis';
      case 'ORG_ADMIN':
        return 'bg-info-subtle text-info';
      default:
        return 'bg-light text-dark border';
    }
  }

  getStatusBadgeClass(active: boolean): string {
    return 'status-badge ' + (active ? 'status-approved' : 'status-rejected');
  }

  getStatusLabel(active: boolean): string {
    return active ? 'เปิดใช้งาน' : 'ระงับการใช้งาน';
  }
}
