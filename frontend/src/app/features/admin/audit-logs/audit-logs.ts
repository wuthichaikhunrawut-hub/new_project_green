import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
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

  logs: AuditLog[] = [];
  isLoading = true;
  searchQuery = '';
  actionFilter = 'ALL';

  ngOnInit() {
    this.loadLogs();
  }

  loadLogs() {
    this.isLoading = true;
    this.auditLogsService.getLogs().subscribe({
      next: (data) => {
        this.logs = data;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load audit logs:', err);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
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
