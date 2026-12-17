import { ChangeDetectionStrategy, Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { NotificationService, Notification } from '../../core/services/notification.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-notifications',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule, RouterModule],
  templateUrl: './notifications.html',
  styleUrls: ['./notifications.css'],
})
export class NotificationsComponent implements OnInit {
  private notificationService = inject(NotificationService);
  private cdr = inject(ChangeDetectorRef);
  private router = inject(Router);
  private toast = inject(ToastService);

  activeTab: 'all' | 'unread' = 'all';
  notifications: Notification[] = [];
  isLoading = false;

  get unreadCount(): number {
    return this.notifications.filter((n) => !n.is_read).length;
  }

  get filteredNotifications(): Notification[] {
    return this.activeTab === 'unread'
      ? this.notifications.filter((n) => !n.is_read)
      : this.notifications;
  }

  ngOnInit() {
    this.loadNotifications();
  }

  setTab(tab: 'all' | 'unread') {
    this.activeTab = tab;
    this.cdr.detectChanges();
  }

  loadNotifications() {
    this.isLoading = true;
    this.cdr.detectChanges();
    this.notificationService.getNotifications().subscribe({
      next: (data) => {
        this.notifications = Array.isArray(data) ? data : [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load notifications:', err);
        this.toast.error('โหลดการแจ้งเตือนไม่สำเร็จ');
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  markAsRead(n: Notification, event?: Event) {
    event?.stopPropagation();
    if (n.is_read) return;
    this.notificationService.markAsRead(n.id).subscribe({
      next: () => {
        n.is_read = true;
        this.cdr.detectChanges();
      },
      error: () => this.toast.error('ไม่สามารถอัปเดตสถานะการอ่านได้'),
    });
  }

  viewDetails(n: Notification) {
    if (!n.is_read) {
      this.markAsRead(n);
    }
    if (n.link) {
      this.navigateSafely(n.link);
    }
  }

  navigateSafely(link: string) {
    if (!link) return;
    let targetLink = link.trim();

    if (targetLink.startsWith('http://') || targetLink.startsWith('https://')) {
      window.open(targetLink, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!targetLink.startsWith('/')) {
      targetLink = '/' + targetLink;
    }

    this.router.navigateByUrl(targetLink).catch((err) => {
      console.error('Navigation error:', err);
      this.toast.warning('ไม่พบหน้ารายละเอียดดังกล่าวในระบบ หรือลิงก์ไม่ถูกต้อง');
    });
  }

  markAllRead() {
    if (this.unreadCount === 0) return;
    this.notificationService.markAllAsRead().subscribe({
      next: () => {
        this.notifications.forEach((n) => (n.is_read = true));
        this.toast.success('ทำเครื่องหมายอ่านทั้งหมดเรียบร้อยแล้ว');
        this.cdr.detectChanges();
      },
      error: () => this.toast.error('ไม่สามารถอัปเดตการแจ้งเตือนทั้งหมดได้'),
    });
  }

  formatThaiDateTime(dateStr?: string): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    const datePart = d.toLocaleDateString('th-TH', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    const timePart = d.toLocaleTimeString('th-TH', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return `${datePart} ${timePart}`;
  }

  getTypeIcon(type: string): string {
    switch ((type || '').toUpperCase()) {
      case 'DEADLINE':
        return 'fa-clock';
      case 'ASSESSMENT':
        return 'fa-file-circle-check';
      case 'ACCOUNT':
        return 'fa-user-shield';
      default:
        return 'fa-bell';
    }
  }

  getTypeStyle(type: string): { bg: string; color: string } {
    switch ((type || '').toUpperCase()) {
      case 'DEADLINE':
        return { bg: '#fef3c7', color: '#d97706' };
      case 'ASSESSMENT':
        return { bg: '#ecfdf5', color: '#059669' };
      case 'ACCOUNT':
        return { bg: '#f0f9ff', color: '#0284c7' };
      default:
        return { bg: '#ecfdf5', color: '#059669' };
    }
  }
}
