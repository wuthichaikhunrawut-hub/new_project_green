import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  SubscriptionsAdminService,
  Invoice,
} from '../../../core/services/subscriptions-admin.service';
import { ToastService } from '../../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../../shared/components/ui/confirm-dialog';

@Component({
  selector: 'app-admin-invoices',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, FormsModule, DatePipe, ConfirmDialogComponent],
  templateUrl: './invoices.html',
  styleUrls: ['./invoices.css'],
})
export class AdminInvoicesComponent implements OnInit {
  private svc = inject(SubscriptionsAdminService);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);

  invoices: Invoice[] = [];
  isLoading = true;
  searchQuery = '';
  statusFilter = 'ALL';
  currentPage = 1;
  pageSize = 10;
  readonly pageSizeOptions = [10, 20, 50];

  confirmDialogOpen = false;
  confirmDialogTitle = '';
  confirmDialogMessage = '';
  confirmDialogVariant: 'primary' | 'danger' = 'primary';
  pendingInvoiceAction: { id: number; status: 'PAID' | 'CANCELLED' } | null = null;

  statusLabels: Record<string, string> = {
    PENDING: 'รอชำระ',
    PAID: 'ชำระแล้ว',
    CANCELLED: 'ยกเลิก',
  };

  statusColors: Record<string, string> = {
    PENDING: 'bg-warning text-dark',
    PAID: 'bg-success',
    CANCELLED: 'bg-danger',
  };

  ngOnInit() {
    setTimeout(() => {
      this.loadInvoices();
    }, 0);
  }

  loadInvoices() {
    this.isLoading = true;
    this.cdr.markForCheck();
    this.svc.getInvoices().subscribe({
      next: (data) => {
        this.invoices = data;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load invoices:', err);
        this.toast.error('ไม่สามารถโหลดข้อมูลใบแจ้งหนี้ได้');
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      complete: () => {
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  // Update status to PAID
  markAsPaid(id: number) {
    const inv = this.invoices.find((i) => i.id === id);
    const hasSlip = Boolean(inv?.slip_url);
    this.pendingInvoiceAction = { id, status: 'PAID' };
    this.confirmDialogTitle = hasSlip ? 'ยืนยันการชำระเงิน' : 'ยืนยันการชำระเงิน (ยังไม่มีสลิป)';
    this.confirmDialogMessage = hasSlip
      ? 'ยืนยันเปลี่ยนสถานะใบแจ้งหนี้เป็น "ชำระแล้ว" และเปิดใช้งานแพ็กเกจให้องค์กร?'
      : 'คำเตือน: ใบแจ้งหนี้นี้ยังไม่มีการแนบสลิปการโอนเงิน คุณแน่ใจหรือไม่ว่าตรวจสอบยอดโอนแล้วและต้องการเปิดใช้งานแพ็กเกจทันที?';
    this.confirmDialogVariant = hasSlip ? 'primary' : 'danger';
    this.confirmDialogOpen = true;
    this.cdr.markForCheck();
  }

  cancel(id: number) {
    this.pendingInvoiceAction = { id, status: 'CANCELLED' };
    this.confirmDialogTitle = 'ยืนยันการยกเลิกบิล';
    this.confirmDialogMessage = 'คุณแน่ใจหรือไม่ว่าต้องการยกเลิกรายการใบแจ้งหนี้นี้?';
    this.confirmDialogVariant = 'danger';
    this.confirmDialogOpen = true;
    this.cdr.markForCheck();
  }

  onConfirmInvoiceAction() {
    if (!this.pendingInvoiceAction) return;
    const { id, status } = this.pendingInvoiceAction;
    this.confirmDialogOpen = false;
    this.pendingInvoiceAction = null;
    this.svc.updateInvoiceStatus(id, status).subscribe({
      next: () => {
        this.toast.success(
          status === 'PAID' ? 'บันทึกสถานะชำระเงินเรียบร้อยแล้ว' : 'ยกเลิกใบแจ้งหนี้เรียบร้อยแล้ว',
        );
        this.loadInvoices();
      },
      error: (err) => {
        this.toast.error(err?.error?.message || 'ไม่สามารถอัปเดตสถานะใบแจ้งหนี้ได้');
      },
    });
  }

  onCancelInvoiceAction() {
    this.confirmDialogOpen = false;
    this.pendingInvoiceAction = null;
    this.cdr.markForCheck();
  }

  onFilterChange() {
    this.currentPage = 1;
  }

  goToPage(page: number) {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
  }

  get filteredInvoices(): Invoice[] {
    const q = this.searchQuery.trim().toLowerCase();
    return (this.invoices || []).filter((inv) => {
      if (this.statusFilter !== 'ALL' && inv.status !== this.statusFilter) return false;
      if (!q) return true;
      const ref = (inv.reference_number || '').toLowerCase();
      const orgName = (inv.organization?.name || '').toLowerCase();
      const planName = (inv.plan?.plan_name || '').toLowerCase();
      return ref.includes(q) || orgName.includes(q) || planName.includes(q);
    });
  }

  get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredInvoices.length / this.pageSize));
  }

  get paginatedInvoices(): Invoice[] {
    const page = Math.min(this.currentPage, this.totalPages);
    const start = (page - 1) * this.pageSize;
    return this.filteredInvoices.slice(start, start + this.pageSize);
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

  exportToCsv() {
    if (!this.filteredInvoices || this.filteredInvoices.length === 0) {
      this.toast.error('ไม่พบรายการข้อมูลสำหรับส่งออก');
      return;
    }
    const headers = [
      'ลำดับ',
      'เลขที่อ้างอิง',
      'วันที่ออกบิล',
      'องค์กร',
      'แพ็กเกจ',
      'ยอดชำระ (บาท)',
      'สถานะ',
    ];
    const rows = this.filteredInvoices.map((inv, index) => [
      index + 1,
      inv.reference_number || '',
      inv.created_at ? new Date(inv.created_at).toLocaleString('th-TH') : '',
      inv.organization?.name || '',
      inv.plan?.plan_name || '',
      inv.amount ?? 0,
      this.statusLabels[inv.status] || inv.status,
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
    link.download = `invoices-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    this.toast.success(`ส่งออก ${this.filteredInvoices.length} รายการเป็นไฟล์ CSV เรียบร้อยแล้ว`);
  }
}
