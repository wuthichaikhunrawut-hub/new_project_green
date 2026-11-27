import {
  Component,
  inject,
  Output,
  EventEmitter,
  OnInit,
  OnDestroy,
  ChangeDetectorRef,
} from '@angular/core';
import { Subscription, filter } from 'rxjs';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../core/services/auth.service';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NotificationService } from '../../../core/services/notification.service';
import { UserSubscriptionsService } from '../../../core/services/user-subscriptions.service';

@Component({
  selector: 'app-header',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './header.html',
  styleUrls: ['./header.css'],
})
export class HeaderComponent implements OnInit, OnDestroy {
  authService = inject(AuthService);
  router = inject(Router);
  notificationService = inject(NotificationService);
  private userSubscriptionsService = inject(UserSubscriptionsService);
  private titleService = inject(Title);
  private cdr = inject(ChangeDetectorRef);

  @Output() toggleSidebarEvent = new EventEmitter<void>();

  user: any = null;
  username = 'Guest';
  role = 'Visitor';
  unreadNotifications = 0;
  currentPageTitle = '';
  aiQuotaUsed: number | null = null;
  aiQuotaLimit: number | null = null;
  private subscription: Subscription = new Subscription();

  get roleKey(): string {
    const r = String(this.role || '')
      .trim()
      .toUpperCase()
      .split(' ')
      .join('_');
    if (r === 'SYSTEM_ADMIN' || r === 'ADMIN') return 'SYSTEM_ADMIN';
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') return 'ORG_ADMIN';
    if (r === 'ASSESSOR') return 'ASSESSOR';
    if (r === 'EXECUTIVE') return 'EXECUTIVE';
    if (r === 'EMPLOYEE') return 'EMPLOYEE';
    if (r === 'USER') return 'USER';
    return '';
  }

  get showAiQuota(): boolean {
    return (
      ['ORG_ADMIN', 'EXECUTIVE', 'EMPLOYEE', 'USER'].includes(this.roleKey) &&
      this.aiQuotaUsed !== null &&
      this.aiQuotaLimit !== null
    );
  }

  get aiQuotaDisplay(): string {
    if (this.aiQuotaLimit === 0 || (this.aiQuotaLimit ?? 0) >= 999999) {
      return `${this.aiQuotaUsed ?? 0}/ไม่จำกัด`;
    }
    return `${this.aiQuotaUsed ?? 0}/${this.aiQuotaLimit ?? 0}`;
  }

  ngOnInit() {
    this.updateCurrentPageTitle();

    this.subscription.add(
      this.router.events
        .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
        .subscribe(() => {
          setTimeout(() => {
            this.updateCurrentPageTitle();
            this.cdr.markForCheck();
          }, 0);
        }),
    );

    this.subscription.add(
      this.authService.currentUser$.subscribe((user) => {
        this.user = user;
        this.username = user?.username || 'Guest';
        this.role = user?.role || 'Visitor';
        if (user) {
          this.fetchUnreadCount();
          this.fetchAiQuota();
        } else {
          this.aiQuotaUsed = null;
          this.aiQuotaLimit = null;
        }
        this.cdr.markForCheck();
      }),
    );

    this.subscription.add(
      this.notificationService.unreadCount$.subscribe((count) => {
        this.unreadNotifications = count;
        this.cdr.markForCheck();
      }),
    );
  }

  private updateCurrentPageTitle() {
    const rawTitle = this.titleService.getTitle() || '';
    const cleaned = rawTitle
      .replace(/\s*-\s*Green\s*Sync$/i, '')
      .replace(/^Green\s*Sync\s*-\s*/i, '')
      .trim();
    this.currentPageTitle = cleaned && cleaned.toLowerCase() !== 'green sync' ? cleaned : '';
  }

  fetchAiQuota() {
    if (!['ORG_ADMIN', 'EXECUTIVE', 'EMPLOYEE', 'USER'].includes(this.roleKey)) {
      this.aiQuotaUsed = null;
      this.aiQuotaLimit = null;
      return;
    }
    this.userSubscriptionsService.getMyQuotas().subscribe({
      next: (quotas) => {
        const aiQuota = (quotas || []).find(
          (q: any) => String(q.feature_code || '').toUpperCase() === 'AI_SCAN',
        );
        if (aiQuota) {
          this.aiQuotaUsed = Number(aiQuota.used ?? 0);
          this.aiQuotaLimit = Number(aiQuota.limit ?? 0);
        } else {
          this.aiQuotaUsed = null;
          this.aiQuotaLimit = null;
        }
        this.cdr.markForCheck();
      },
      error: () => {
        this.aiQuotaUsed = null;
        this.aiQuotaLimit = null;
        this.cdr.markForCheck();
      },
    });
  }

  fetchUnreadCount() {
    this.notificationService.updateUnreadCount();
  }

  ngOnDestroy() {
    this.subscription.unsubscribe();
  }

  toggleSidebar() {
    this.toggleSidebarEvent.emit();
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }
}
