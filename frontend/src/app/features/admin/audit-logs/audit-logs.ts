import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef, PLATFORM_ID } from '@angular/core';
import { CommonModule, DatePipe, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuditLogsService, AuditLog } from '../services/audit-logs.service';
import { ToastService } from '../../../core/services/toast.service';
import { SkeletonTableComponent } from '../../../shared/components/ui/skeleton-table';
import { EmptyStateComponent } from '../../../shared/components/ui/empty-state';

@Component({
  selector: 'app-admin-audit-logs',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, SkeletonTableComponent, EmptyStateComponent],
  providers: [DatePipe],
  templateUrl: './audit-logs.html',
  styleUrls: ['./audit-logs.css'],
})
export class AdminAuditLogsComponent implements OnInit {
  private auditLogsService = inject(AuditLogsService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);
  private platformId = inject(PLATFORM_ID);

  logs: AuditLog[] = [];
  isLoading = true;
  searchQuery = '';
  actionFilter = 'ALL';
  currentPage = 1;
  pageSize = 10;
  readonly pageSizeOptions = [10, 20, 50];

  ngOnInit() {
    if (isPlatformBrowser(this.platformId)) {
      setTimeout(() => {
        this.loadLogs();
      }, 0);
    }
  }

  loadLogs() {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.auditLogsService.getLogs().subscribe({
      next: (data) => {
        this.logs = data || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load audit logs:', err);
        this.toast.error('ไม่สามารถโหลดประวัติการใช้งานระบบได้');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  onFilterChange() {
    this.currentPage = 1;
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
  }

  get filteredLogs(): AuditLog[] {
    const q = this.searchQuery.trim().toLowerCase();
    return (this.logs || []).filter((log) => {
      if (this.actionFilter !== 'ALL' && log.action !== this.actionFilter) return false;
      if (!q) return true;
      const userStr = `${log.user?.username || ''} ${log.user?.email || ''}`.toLowerCase();
      const action = (log.action || '').toLowerCase();
      const comment = (log.comment || '').toLowerCase();
      return userStr.includes(q) || action.includes(q) || comment.includes(q);
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredLogs.length / this.pageSize));
  }

  get paginatedLogs(): AuditLog[] {
    const page = Math.min(this.currentPage, this.totalPages);
    const start = (page - 1) * this.pageSize;
    return this.filteredLogs.slice(start, start + this.pageSize);
  }

  get pageNumbers(): number[] {
    const total = this.totalPages;
    const cur = Math.min(this.currentPage, total);
    const start = Math.max(1, cur - 2);
    const end = Math.min(total, start + 4);
    const pages: number[] = [];
    for (let i = start; i <= end; i++) pages.push(i);
    return pages;
  }

  get uniqueActions(): string[] {
    const set = new Set<string>();
    (this.logs || []).forEach((l) => {
      if (l.action) set.add(l.action);
    });
    return Array.from(set).sort();
  }

  exportToCsv() {
    if (!this.filteredLogs || this.filteredLogs.length === 0) {
      this.toast.error('ไม่พบรายการข้อมูลสำหรับส่งออก');
      return;
    }
    const headers = ['ลำดับ', 'วัน-เวลา', 'ผู้ทำรายการ', 'อีเมล', 'การกระทำ', 'รายละเอียด'];
    const rows = this.filteredLogs.map((log, index) => [
      index + 1,
      log.created_at ? new Date(log.created_at).toLocaleString('th-TH') : '',
      log.user ? log.user.username || log.user.email : 'System',
      log.user ? log.user.email || '' : '',
      log.action || '',
      log.comment || '',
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
    link.download = `audit-logs-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    this.toast.success(`ส่งออก ${this.filteredLogs.length} รายการเป็นไฟล์ CSV เรียบร้อยแล้ว`);
  }
}
