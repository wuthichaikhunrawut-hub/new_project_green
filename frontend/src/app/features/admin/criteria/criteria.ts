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
import { GreenCriteriaService, GreenCriteria } from '../../../core/services/green-criteria.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';
import { ModalComponent } from '../../../shared/components/ui/modal';

interface GroupedCriteria {
  category_number: number;
  items: GreenCriteria[];
  expanded: boolean;
}

@Component({
  selector: 'app-admin-criteria',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, ConfirmDialogComponent, ModalComponent],
  templateUrl: './criteria.html',
  styleUrls: ['./criteria.css'],
})
export class AdminCriteriaComponent implements OnInit {
  private toast = inject(ToastService);

  private criteriaService = inject(GreenCriteriaService);
  private cdr = inject(ChangeDetectorRef);
  private authService = inject(AuthService);
  private http = inject(HttpClient);

  criteriaList: GreenCriteria[] = [];
  groupedCriteria: GroupedCriteria[] = [];
  isLoading = true;
  isSaving = false;
  userRole = '';

  selectedCriteria: Partial<GreenCriteria> | null = null;
  private initialCriteriaSnapshot = '';
  confirmDiscardCriteria = false;

  // Filters
  categoryFilter: string = 'ALL';
  yearFilter: string = String(new Date().getFullYear() + 543);
  searchText: string = '';

  readonly categoryTitles: Record<number, string> = {
    1: 'การกำหนดนโยบายและการวางแผน',
    2: 'การสื่อสารและสร้างจิตสำนึก',
    3: 'การใช้ทรัพยากรและพลังงาน',
    4: 'การจัดการของเสีย',
    5: 'สภาพแวดล้อมและความปลอดภัย',
    6: 'การจัดซื้อจัดจ้างที่เป็นมิตรกับสิ่งแวดล้อม',
    7: 'การดำเนินงานเพื่อความต่อเนื่อง',
  };

  // For Confirm Modal
  criteriaToDelete: number | null = null;

  get isSystemAdmin(): boolean {
    const role = String(this.userRole || '')
      .trim()
      .toUpperCase()
      .replace(/[\s_]/g, '');
    return role === 'SYSTEMADMIN';
  }

  ngOnInit() {
    const user = this.authService.getUser();
    this.userRole = user?.role || '';
    this.loadCriteria();
  }

  loadCriteria() {
    this.isLoading = true;
    this.criteriaService.getCriteriaList().subscribe({
      next: (data) => {
        this.criteriaList = data;
        const years = this.availableYears;
        if (years.length > 0 && !years.includes(Number(this.yearFilter))) {
          this.yearFilter = String(years[0]);
        }
        this.groupCriteria();
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load criteria:', err);
        this.toast.error('ไม่สามารถโหลดข้อมูลเกณฑ์ประเมินได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  get availableCategories(): number[] {
    const set = new Set<number>();
    for (const c of this.criteriaList) {
      if (c.category_number) set.add(c.category_number);
    }
    return Array.from(set).sort((a, b) => a - b);
  }

  get availableYears(): number[] {
    const set = new Set<number>();
    for (const c of this.criteriaList) {
      if (c.year_version) set.add(c.year_version);
    }
    if (set.size === 0) {
      set.add(new Date().getFullYear() + 543);
    }
    return Array.from(set).sort((a, b) => b - a);
  }

  groupCriteria() {
    const query = this.searchText.trim().toLowerCase();
    const filtered = this.criteriaList.filter((item) => {
      if (this.categoryFilter !== 'ALL' && String(item.category_number) !== this.categoryFilter) {
        return false;
      }
      if (String(item.year_version) !== this.yearFilter) {
        return false;
      }
      if (!query) return true;
      return (
        (item.criteria_code || '').toLowerCase().includes(query) ||
        (item.criteria_name || '').toLowerCase().includes(query) ||
        (item.description || '').toLowerCase().includes(query)
      );
    });

    const groups = new Map<number, GreenCriteria[]>();
    for (const item of filtered) {
      const cat = item.category_number || 0;
      if (!groups.has(cat)) {
        groups.set(cat, []);
      }
      groups.get(cat)!.push(item);
    }

    this.groupedCriteria = Array.from(groups.entries())
      .map(([category_number, items]) => {
        const existingGroup = this.groupedCriteria.find(
          (g) => g.category_number === category_number,
        );
        return {
          category_number,
          items: items.sort((a, b) =>
            (a.criteria_code || '').localeCompare(b.criteria_code || '', undefined, {
              numeric: true,
            }),
          ),
          expanded: query ? true : existingGroup ? existingGroup.expanded : false,
        };
      })
      .sort((a, b) => a.category_number - b.category_number);
  }

  toggleAllGroups(expand: boolean) {
    this.groupedCriteria = this.groupedCriteria.map((g) => ({ ...g, expanded: expand }));
  }

  exportToCSV() {
    const visibleItems = this.groupedCriteria.flatMap((g) => g.items);
    if (visibleItems.length === 0) {
      this.toast.error('ไม่มีข้อมูลสำหรับส่งออก');
      return;
    }
    const headers = ['หมวดหมู่', 'รหัสข้อ', 'ชื่อเกณฑ์', 'คำอธิบาย', 'คะแนนเต็ม', 'เวอร์ชัน (ปี)'];
    const escapeCsv = (val: any) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = visibleItems.map((c) =>
      [
        c.category_number,
        c.criteria_code,
        c.criteria_name,
        c.description || '',
        c.max_score,
        c.year_version || '',
      ]
        .map(escapeCsv)
        .join(','),
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `green-criteria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  toggleGroup(group: GroupedCriteria) {
    group.expanded = !group.expanded;
  }

  isAnyGroupExpanded(): boolean {
    return this.groupedCriteria.some((g) => g.expanded);
  }

  openModal(item?: GreenCriteria) {
    if (item) {
      this.selectedCriteria = { ...item };
    } else {
      this.selectedCriteria = {
        category_number: 1,
        criteria_code: '',
        criteria_name: '',
        max_score: 5,
        description: '',
        year_version: Number(this.yearFilter) || new Date().getFullYear() + 543,
      };
    }
    this.initialCriteriaSnapshot = JSON.stringify(this.selectedCriteria);
  }

  closeModal() {
    if (this.isSaving) return;
    if (
      this.selectedCriteria &&
      JSON.stringify(this.selectedCriteria) !== this.initialCriteriaSnapshot
    ) {
      this.confirmDiscardCriteria = true;
      this.cdr.markForCheck();
      return;
    }
    this.selectedCriteria = null;
  }

  confirmDiscardChanges() {
    this.confirmDiscardCriteria = false;
    this.selectedCriteria = null;
    this.cdr.markForCheck();
  }

  saveCriteria() {
    if (!this.selectedCriteria) return;
    this.isSaving = true;

    if (!this.isSystemAdmin) {
      // ✅ Assessor Admin / Assessor -> Send Proposal Request instead of direct write
      const originalValue = this.selectedCriteria.id
        ? String(this.criteriaList.find((c) => c.id === this.selectedCriteria?.id)?.max_score || 0)
        : '0';

      const isNew = !this.selectedCriteria.id;
      const proposePayload = {
        targetType: 'CRITERIA',
        targetId: this.selectedCriteria.id || 0,
        name: this.selectedCriteria.criteria_name || 'เพิ่มเกณฑ์การประเมินใหม่',
        oldValue: originalValue,
        newValue: String(this.selectedCriteria.max_score || 0),
        reason: isNew
          ? 'เสนอเพิ่มเกณฑ์การประเมินข้อใหม่เข้าสู่ระบบ เพื่อปรับปรุงความครอบคลุมตามมาตรฐานสำนักงานสีเขียว'
          : 'เสนอแก้ไขปรับปรุงคะแนนเต็มของเกณฑ์ประเมินเดิม',
        details: isNew
          ? {
              category_number: Number(this.selectedCriteria.category_number || 1),
              criteria_code: this.selectedCriteria.criteria_code || '',
              year_version: Number(this.selectedCriteria.year_version || new Date().getFullYear() + 543),
              description: this.selectedCriteria.description || '',
            }
          : null,
      };

      this.http
        .post(`${environment.apiUrl}/notifications/propose-academic`, proposePayload)
        .subscribe({
          next: () => {
            this.toast.success(
              'ส่งข้อเสนอแก้ไขเกณฑ์สำนักงานสีเขียวไปยังผู้ดูแลระบบเรียบร้อยแล้ว',
            );
            this.selectedCriteria = null;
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

    const code = (this.selectedCriteria.criteria_code || '').trim();
    const name = (this.selectedCriteria.criteria_name || '').trim();
    const cat = Number(this.selectedCriteria.category_number || 0);
    const year = this.selectedCriteria.year_version
      ? Number(this.selectedCriteria.year_version)
      : undefined;
    const maxScore = this.selectedCriteria.max_score;

    if (!cat || cat < 1) {
      this.toast.error('กรุณาเลือกหมวดหมู่');
      this.isSaving = false;
      return;
    }
    if (!code) {
      this.toast.error('กรุณาระบุรหัสข้อ');
      this.isSaving = false;
      return;
    }
    if (!name) {
      this.toast.error('กรุณาระบุชื่อเกณฑ์ประเมิน');
      this.isSaving = false;
      return;
    }
    if (maxScore === null || maxScore === undefined || Number(maxScore) < 0) {
      this.toast.error('กรุณาระบุคะแนนเต็มให้ถูกต้อง');
      this.isSaving = false;
      return;
    }

    const dupCode = this.criteriaList.find(
      (c) =>
        c.id !== this.selectedCriteria?.id &&
        c.year_version === year &&
        (c.criteria_code || '').trim().toLowerCase() === code.toLowerCase(),
    );
    if (dupCode) {
      this.toast.error(`รหัสข้อ "${code}" มีอยู่แล้วในปีเวอร์ชันนี้`);
      this.isSaving = false;
      return;
    }

    const dupName = this.criteriaList.find(
      (c) =>
        c.id !== this.selectedCriteria?.id &&
        c.category_number === cat &&
        c.year_version === year &&
        (c.criteria_name || '').trim().toLowerCase() === name.toLowerCase(),
    );
    if (dupName) {
      this.toast.error('ชื่อเกณฑ์ประเมินนี้มีอยู่แล้วในหมวดหมู่และปีเวอร์ชันนี้');
      this.isSaving = false;
      return;
    }

    this.selectedCriteria.criteria_code = code;
    this.selectedCriteria.criteria_name = name;

    if (this.selectedCriteria.id) {
      this.criteriaService
        .updateCriteria(this.selectedCriteria.id, this.selectedCriteria)
        .subscribe({
          next: () => {
            this.toast.success('บันทึกข้อมูลสำเร็จ');
            this.selectedCriteria = null;
            this.isSaving = false;
            this.loadCriteria();
          },
          error: (err) => {
            console.error(err);
            this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
            this.isSaving = false;
            this.cdr.markForCheck();
          },
        });
    } else {
      this.criteriaService.createCriteria(this.selectedCriteria).subscribe({
        next: () => {
          this.toast.success('เพิ่มเกณฑ์การประเมินสำเร็จ');
          this.selectedCriteria = null;
          this.isSaving = false;
          this.loadCriteria();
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

  deleteCriteria(id: number) {
    this.criteriaToDelete = id;
  }

  confirmDelete() {
    if (this.criteriaToDelete === null) return;
    this.criteriaService.deleteCriteria(this.criteriaToDelete).subscribe({
      next: () => {
        this.toast.success('ลบเกณฑ์การประเมินสำเร็จ');
        this.criteriaToDelete = null;
        this.loadCriteria();
      },
      error: (err) => {
        console.error(err);
        this.toast.error(err?.error?.message || 'เกิดข้อผิดพลาดในการลบ');
        this.criteriaToDelete = null;
        this.cdr.markForCheck();
      },
    });
  }
}
