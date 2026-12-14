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

  // Read-only Assessor filters
  searchText = '';
  selectedCategory: number | 'ALL' = 'ALL';

  // For Confirm Modal
  criteriaToDelete: number | null = null;

  get isSystemAdmin(): boolean {
    const role = String(this.userRole || '')
      .trim()
      .toUpperCase()
      .replace(/[\s_]/g, '');
    return role === 'SYSTEMADMIN' || role === 'ADMIN';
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
        this.groupCriteria();
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load criteria:', err);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  groupCriteria() {
    const groups = new Map<number, GreenCriteria[]>();
    for (const item of this.criteriaList) {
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
          items: items.sort((a, b) => (a.criteria_code || '').localeCompare(b.criteria_code || '')),
          expanded: existingGroup ? existingGroup.expanded : false,
        };
      })
      .sort((a, b) => a.category_number - b.category_number);
  }

  toggleGroup(group: GroupedCriteria) {
    group.expanded = !group.expanded;
  }

  isAnyGroupExpanded(): boolean {
    return this.groupedCriteria.some((g) => g.expanded);
  }

  get filteredGroupedCriteria(): GroupedCriteria[] {
    const q = this.searchText.trim().toLowerCase();
    return this.groupedCriteria
      .filter((g) => this.selectedCategory === 'ALL' || g.category_number === Number(this.selectedCategory))
      .map((g) => {
        if (!q) return g;
        const matched = g.items.filter(
          (item) =>
            (item.criteria_code || '').toLowerCase().includes(q) ||
            (item.criteria_name || '').toLowerCase().includes(q) ||
            (item.description || '').toLowerCase().includes(q),
        );
        return { ...g, items: matched, expanded: matched.length > 0 };
      })
      .filter((g) => g.items.length > 0);
  }

  getCategoryTotalScore(items: GreenCriteria[]): number {
    return items.reduce((sum, item) => sum + (Number(item.max_score) || 0), 0);
  }

  expandAll(expand: boolean): void {
    this.groupedCriteria.forEach((g) => (g.expanded = expand));
  }

  clearAssessorFilters(): void {
    this.searchText = '';
    this.selectedCategory = 'ALL';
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
        year_version: new Date().getFullYear(),
      };
    }
  }

  closeModal() {
    this.selectedCriteria = null;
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
              year_version: Number(this.selectedCriteria.year_version || new Date().getFullYear()),
              description: this.selectedCriteria.description || '',
            }
          : null,
      };

      this.http
        .post(`${environment.apiUrl}/notifications/propose-academic`, proposePayload)
        .subscribe({
          next: () => {
            this.toast.success(
              'ยื่นข้อเสนอแก้ไขเกณฑ์สำนักงานสีเขียวต่อ System Admin เรียบร้อยแล้วครับ',
            );
            this.closeModal();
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

    if (this.selectedCriteria.id) {
      this.criteriaService
        .updateCriteria(this.selectedCriteria.id, this.selectedCriteria)
        .subscribe({
          next: () => {
            this.toast.success('บันทึกข้อมูลสำเร็จ');
            this.closeModal();
            this.loadCriteria();
            this.isSaving = false;
          },
          error: (err) => {
            console.error(err);
            this.toast.error('เกิดข้อผิดพลาดในการบันทึกข้อมูล');
            this.isSaving = false;
          },
        });
    } else {
      this.criteriaService.createCriteria(this.selectedCriteria).subscribe({
        next: () => {
          this.toast.success('เพิ่มเกณฑ์การประเมินสำเร็จ');
          this.closeModal();
          this.loadCriteria();
          this.isSaving = false;
        },
        error: (err) => {
          console.error(err);
          this.toast.error('เกิดข้อผิดพลาดในการเพิ่มข้อมูล');
          this.isSaving = false;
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
        this.toast.error('เกิดข้อผิดพลาดในการลบ');
      },
    });
  }
}
