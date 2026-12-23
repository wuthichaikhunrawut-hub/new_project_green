import { ToastService } from '../../../core/services/toast.service';
import { environment } from '../../../../environments/environment';
import { ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { AuthService } from '../../../core/services/auth.service';
import {
  EmissionFactorsService,
  EmissionFactor,
} from '../../../core/services/emission-factors.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';

@Component({
  selector: 'app-admin-emission-factors',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './emission-factors.html',
  styleUrls: ['./emission-factors.css'],
})
export class AdminEmissionFactorsComponent implements OnInit {
  private toast = inject(ToastService);

  private factorsService = inject(EmissionFactorsService);
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);
  private http = inject(HttpClient);

  factors: EmissionFactor[] = [];
  isLoading = true;
  isSaving = false;
  userRole = '';

  selectedFactor: Partial<EmissionFactor> | null = null;
  private initialFactorSnapshot = '';
  confirmDiscardFactor = false;
  factorToDelete: string | null = null;
  searchText = '';
  activeTab: 'ALL' | 1 | 2 | 3 = 'ALL';
  yearFilter: string = String(new Date().getFullYear());

  // Pagination
  currentPage = 1;
  pageSize = 10;
  pageSizeOptions = [10, 20, 50];

  get isSystemAdmin(): boolean {
    const role = String(this.userRole || '')
      .trim()
      .toUpperCase()
      .replace(/[\s_]/g, '');
    return role === 'SYSTEMADMIN';
  }

  scopes = [1, 2, 3];

  ngOnInit() {
    const user = this.authService.getUser();
    this.userRole = user?.role || '';
    this.loadFactors();
  }

  loadFactors() {
    this.isLoading = true;
    this.factorsService.getFactors().subscribe({
      next: (data) => {
        this.factors = data;
        const years = this.availableYears;
        if (years.length > 0 && !years.includes(Number(this.yearFilter))) {
          this.yearFilter = String(years[0]);
        }
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load emission factors:', err);
        this.toast.error('ไม่สามารถโหลดข้อมูลค่าสัมประสิทธิ์คาร์บอนได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  setTab(tab: 'ALL' | 1 | 2 | 3 | string) {
    this.activeTab = tab === 'ALL' ? 'ALL' : (Number(tab) as 1 | 2 | 3);
    this.currentPage = 1;
  }

  onFilterChange() {
    this.currentPage = 1;
  }

  get availableYears(): number[] {
    const set = new Set<number>();
    for (const f of this.factors) {
      if (f.year) set.add(f.year);
    }
    if (set.size === 0) {
      set.add(new Date().getFullYear());
    }
    return Array.from(set).sort((a, b) => b - a);
  }

  filteredFactors(): EmissionFactor[] {
    let filtered = this.factors;

    // Filter by Scope
    if (this.activeTab !== 'ALL') {
      filtered = filtered.filter((f) => f.scope === Number(this.activeTab));
    }

    // Filter by Year
    filtered = filtered.filter((f) => String(f.year) === this.yearFilter);

    // Filter by Search Text
    if (!this.searchText.trim()) {
      return filtered;
    }
    const lowerSearch = this.searchText.trim().toLowerCase();
    return filtered.filter(
      (f) =>
        f.name.toLowerCase().includes(lowerSearch) ||
        (f.unit && f.unit.toLowerCase().includes(lowerSearch)) ||
        (f.source && f.source.toLowerCase().includes(lowerSearch)),
    );
  }

  totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredFactors().length / this.pageSize));
  }

  paginatedFactors(): EmissionFactor[] {
    const page = Math.min(this.currentPage, this.totalPages());
    const start = (page - 1) * this.pageSize;
    return this.filteredFactors().slice(start, start + this.pageSize);
  }

  pageNumbers(): number[] {
    const total = this.totalPages();
    const cur = Math.min(this.currentPage, total);
    const start = Math.max(1, cur - 2);
    const end = Math.min(total, start + 4);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  onPageSizeChange() {
    this.currentPage = 1;
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages()) return;
    this.currentPage = page;
  }

  exportToCSV() {
    const visibleFactors = this.filteredFactors();
    if (visibleFactors.length === 0) {
      this.toast.error('ไม่มีข้อมูลสำหรับส่งออก');
      return;
    }
    const headers = ['สโคป', 'ชื่อประเภท', 'ค่าตัวคูณ (kgCO2e)', 'หน่วย', 'แหล่งอ้างอิง', 'ปีที่เผยแพร่'];
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = visibleFactors.map((f) =>
      [f.scope, f.name, f.factor_value, f.unit, f.source || '', f.year || '']
        .map(escapeCsv)
        .join(','),
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `emission-factors-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  openModal(item?: EmissionFactor) {
    if (item) {
      this.selectedFactor = { ...item };
    } else {
      this.selectedFactor = {
        scope: 1,
        name: '',
        unit: 'kWh',
        factor_value: 0.0,
        source: 'TGO',
        year: Number(this.yearFilter) || new Date().getFullYear(),
      };
    }
    this.initialFactorSnapshot = JSON.stringify(this.selectedFactor);
  }

  closeModal() {
    if (this.isSaving) return;
    if (
      this.selectedFactor &&
      JSON.stringify(this.selectedFactor) !== this.initialFactorSnapshot
    ) {
      this.confirmDiscardFactor = true;
      this.cdr.markForCheck();
      return;
    }
    this.selectedFactor = null;
  }

  confirmDiscardChanges() {
    this.confirmDiscardFactor = false;
    this.selectedFactor = null;
    this.cdr.markForCheck();
  }

  saveFactor() {
    if (!this.selectedFactor) return;
    this.isSaving = true;

    if (!this.isSystemAdmin) {
      // ✅ Assessor Admin / Assessor -> Send Proposal Request instead of direct write
      const originalValue = this.selectedFactor.id
        ? String(this.factors.find((f) => f.id === this.selectedFactor?.id)?.factor_value || 0)
        : '0';

      const isNew = !this.selectedFactor.id;
      const proposePayload = {
        targetType: 'EMISSION_FACTOR',
        targetId: this.selectedFactor.id || 0,
        name: this.selectedFactor.name || 'เพิ่มปัจจัยการปล่อยก๊าซใหม่',
        oldValue: originalValue,
        newValue: String(this.selectedFactor.factor_value || 0),
        reason: isNew
          ? 'เสนอเพิ่มค่าสัมประสิทธิ์ตัวคูณคาร์บอนฟุตพรินต์ใหม่ เพื่อเพิ่มขีดความสามารถการคำนวณการใช้ทรัพยากร'
          : 'เสนอแก้ไขปรับปรุงตัวคูณคาร์บอนฟุตพรินต์เดิม',
        details: isNew
          ? {
              scope: Number(this.selectedFactor.scope || 1),
              unit: this.selectedFactor.unit || 'kWh',
              source: this.selectedFactor.source || 'TGO',
              year: Number(this.selectedFactor.year || new Date().getFullYear()),
            }
          : null,
      };

      this.http
        .post(`${environment.apiUrl}/notifications/propose-academic`, proposePayload)
        .subscribe({
          next: () => {
            this.toast.success('ส่งข้อเสนอแก้ไขค่าสัมประสิทธิ์คาร์บอนไปยังผู้ดูแลระบบเรียบร้อยแล้ว');
            this.selectedFactor = null;
            this.isSaving = false;
            this.cdr.markForCheck();
          },
          error: (err) => {
            console.error(err);
            this.toast.error('เกิดข้อผิดพลาดในการยื่นส่งคำขออนุมัติ');
            this.isSaving = false;
            this.cdr.markForCheck();
          },
        });
      return;
    }

    const name = (this.selectedFactor.name || '').trim();
    const unit = (this.selectedFactor.unit || '').trim();
    const scope = Number(this.selectedFactor.scope || 0);
    const year = this.selectedFactor.year ? Number(this.selectedFactor.year) : undefined;
    const factorValue = this.selectedFactor.factor_value;

    if (!scope || scope < 1 || scope > 3) {
      this.toast.error('กรุณาเลือกสโคปให้ถูกต้อง');
      this.isSaving = false;
      return;
    }
    if (!name) {
      this.toast.error('กรุณาระบุชื่อประเภทค่าสัมประสิทธิ์');
      this.isSaving = false;
      return;
    }
    if (factorValue === null || factorValue === undefined || Number(factorValue) < 0) {
      this.toast.error('กรุณาระบุค่าตัวคูณให้ถูกต้อง (ไม่ติดลบ)');
      this.isSaving = false;
      return;
    }
    if (!unit) {
      this.toast.error('กรุณาระบุหน่วย');
      this.isSaving = false;
      return;
    }

    const dupFactor = this.factors.find(
      (f) =>
        f.id !== this.selectedFactor?.id &&
        Number(f.scope) === scope &&
        f.year === year &&
        (f.name || '').trim().toLowerCase() === name.toLowerCase(),
    );
    if (dupFactor) {
      this.toast.error(`ค่าสัมประสิทธิ์ "${name}" มีอยู่แล้วในสโคปและปีนี้`);
      this.isSaving = false;
      return;
    }

    this.selectedFactor.name = name;
    this.selectedFactor.unit = unit;

    if (this.selectedFactor.id) {
      this.factorsService.updateFactor(this.selectedFactor.id, this.selectedFactor).subscribe({
        next: () => {
          this.toast.success('บันทึกข้อมูลสำเร็จ');
          this.selectedFactor = null;
          this.loadFactors();
          this.isSaving = false;
        },
        error: (err) => {
          console.error(err);
          this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
          this.isSaving = false;
          this.cdr.markForCheck();
        },
      });
    } else {
      this.factorsService.createFactor(this.selectedFactor).subscribe({
        next: () => {
          this.toast.success('เพิ่มค่าสัมประสิทธิ์สำเร็จ');
          this.selectedFactor = null;
          this.loadFactors();
          this.isSaving = false;
        },
        error: (err) => {
          console.error(err);
          this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการเพิ่มข้อมูล');
          this.isSaving = false;
          this.cdr.markForCheck();
        },
      });
    }
  }

  deleteFactor(id: string) {
    this.factorToDelete = id;
  }

  confirmDelete() {
    if (!this.factorToDelete) return;
    this.factorsService.deleteFactor(this.factorToDelete).subscribe({
      next: () => {
        this.toast.success('ลบรายการสำเร็จ');
        this.factorToDelete = null;
        this.loadFactors();
      },
      error: (err) => {
        console.error(err);
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการลบ');
        this.factorToDelete = null;
        this.cdr.markForCheck();
      },
    });
  }
}
