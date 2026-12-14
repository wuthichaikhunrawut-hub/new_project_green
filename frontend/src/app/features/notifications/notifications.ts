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

  get unreadCount() {
    return this.notifications.filter((n) => !n.is_read).length;
  }

  get filteredNotifications() {
    return this.activeTab === 'unread'
      ? this.notifications.filter((n) => !n.is_read)
      : this.notifications;
  }

  ngOnInit() {
    this.loadNotifications();
  }

  loadNotifications() {
    this.isLoading = true;
    this.notificationService.getNotifications().subscribe({
      next: (data) => {
        this.notifications = data;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: (err) => {
        console.error('Failed to load notifications:', err);
        this.isLoading = false;
        this.cdr.markForCheck();
      },
    });
  }

  markAsRead(n: Notification) {
    if (n.is_read) return;
    this.notificationService.markAsRead(n.id).subscribe(() => {
      n.is_read = true;
      this.cdr.markForCheck();
    });
  }

  viewDetails(n: Notification) {
    this.markAsRead(n);
    if (n.link) {
      this.navigateSafely(n.link);
    }
  }

  navigateSafely(link: string) {
    if (!link) return;
    let targetLink = link.trim();

    // Handle external links
    if (targetLink.startsWith('http://') || targetLink.startsWith('https://')) {
      window.open(targetLink, '_blank');
      return;
    }

    // Ensure internal links start with /
    if (!targetLink.startsWith('/')) {
      targetLink = '/' + targetLink;
    }

    // Navigate using Angular router, handle unknown routes
    this.router.navigateByUrl(targetLink).catch((err) => {
      console.error('Navigation error:', err);
      this.toast.warning('ไม่พบหน้ารายละเอียดดังกล่าวในระบบ หรือลิงก์ไม่ถูกต้อง');
    });
  }

  markAllRead() {
    this.notificationService.markAllAsRead().subscribe(() => {
      this.notifications.forEach((n) => (n.is_read = true));
      this.cdr.markForCheck();
    });
  }

  getTypeIcon(type: string): string {
    switch (type) {
      case 'DEADLINE':
        return 'fa-clock';
      case 'ASSESSMENT':
        return 'fa-clipboard-check';
      case 'ACCOUNT':
        return 'fa-user-shield';
      case 'URGENT':
        return 'fa-triangle-exclamation';
      case 'REQUEST':
        return 'fa-file-lines';
      default:
        return 'fa-circle-info';
    }
  }

  getTypeClass(type: string): string {
    switch (type) {
      case 'DEADLINE':
        return 'text-warning';
      case 'ASSESSMENT':
        return 'text-primary';
      case 'ACCOUNT':
        return 'text-success';
      case 'URGENT':
        return 'text-danger';
      case 'REQUEST':
        return 'text-primary';
      default:
        return 'text-info';
    }
  }
}
