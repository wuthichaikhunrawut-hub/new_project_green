import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { UserSubscriptionsService } from '../../../core/services/user-subscriptions.service';
import { AppIconComponent } from '../../../shared/components/ui/icon/icon';

@Component({
  selector: 'app-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, AppIconComponent],
  templateUrl: './header.html',
  styleUrls: ['./header.css'],
})
export class HeaderComponent implements OnInit {
  private authService = inject(AuthService);
  private router = inject(Router);
  private notificationService = inject(NotificationService);
  private userSubscriptionsService = inject(UserSubscriptionsService);
  private titleService = inject(Title);
  private destroyRef = inject(DestroyRef);

  readonly toggleSidebarEvent = output<void>();

  readonly role = signal<string>('');
  readonly unreadNotifications = signal<number>(0);
  readonly currentPageTitle = signal<string>('');
  readonly aiQuotaUsed = signal<number | null>(null);
  readonly aiQuotaLimit = signal<number | null>(null);

  readonly roleKey = computed<string>(() => {
    const r = String(this.role() || '')
      .trim()
      .toUpperCase()
      .split(' ')
      .join('_');
    if (r === 'SYSTEM_ADMIN') return 'SYSTEM_ADMIN';
    if (r === 'ORGANIZATION_ADMIN' || r === 'ORG_ADMIN') return 'ORG_ADMIN';
    if (r === 'ASSESSOR') return 'ASSESSOR';
    if (r === 'EXECUTIVE') return 'EXECUTIVE';
    if (r === 'EMPLOYEE' || r === 'USER') return 'EMPLOYEE';
    return '';
  });

  readonly portalLabel = computed<string>(() => {
    switch (this.roleKey()) {
      case 'SYSTEM_ADMIN':
        return 'System Admin Portal';
      case 'ASSESSOR':
        return 'Assessor Portal';
      case 'ORG_ADMIN':
        return 'Organization Admin Portal';
      case 'EXECUTIVE':
        return 'Executive Portal';
      default:
        return 'Applicant Portal';
    }
  });

  readonly canOpenQuotaPage = computed<boolean>(() =>
    ['ORG_ADMIN', 'EXECUTIVE'].includes(this.roleKey()),
  );

  readonly showAiQuota = computed<boolean>(
    () =>
      ['ORG_ADMIN', 'EXECUTIVE', 'EMPLOYEE'].includes(this.roleKey()) &&
      this.aiQuotaUsed() !== null &&
      this.aiQuotaLimit() !== null,
  );

  readonly aiQuotaDisplay = computed<string>(() => {
    const used = this.aiQuotaUsed() ?? 0;
    const limit = this.aiQuotaLimit() ?? 0;
    if (limit === 0 || limit >= 999999) {
      return `${used}/ไม่จำกัด`;
    }
    return `${used}/${limit}`;
  });

  ngOnInit(): void {
    this.updateCurrentPageTitle();

    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        setTimeout(() => this.updateCurrentPageTitle(), 0);
      });

    this.authService.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        this.role.set(user?.role || '');
        if (user) {
          this.notificationService.updateUnreadCount();
          this.fetchAiQuota();
        } else {
          this.aiQuotaUsed.set(null);
          this.aiQuotaLimit.set(null);
        }
      });

    this.notificationService.unreadCount$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((count) => {
        this.unreadNotifications.set(count);
      });

    this.userSubscriptionsService.quotaUpdated$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        this.fetchAiQuota();
      });
  }

  private updateCurrentPageTitle(): void {
    const rawTitle = this.titleService.getTitle() || '';
    const cleaned = rawTitle
      .replace(/\s*-\s*Green\s*Sync$/i, '')
      .replace(/^Green\s*Sync\s*-\s*/i, '')
      .trim();
    this.currentPageTitle.set(
      cleaned && cleaned.toLowerCase() !== 'green sync' ? cleaned : '',
    );
  }

  private fetchAiQuota(): void {
    if (!['ORG_ADMIN', 'EXECUTIVE'].includes(this.roleKey())) {
      this.aiQuotaUsed.set(null);
      this.aiQuotaLimit.set(null);
      return;
    }
    this.userSubscriptionsService
      .getMyQuotas()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (quotas) => {
          const list = quotas || [];
          const aiQuotas = list.filter((q: any) =>
            ['AI_SCAN', 'AI_ASSISTANCE'].includes(String(q.feature_code || '').toUpperCase()),
          );
          if (aiQuotas.length > 0) {
            const isUnlimited = (limit: number) => limit === 0 || limit >= 999999;
            const totalUsed = aiQuotas.reduce((sum: number, q: any) => sum + Number(q.used ?? 0), 0);
            const allUnlimited = aiQuotas.every((q: any) => isUnlimited(Number(q.limit ?? 0)));
            const totalLimit = allUnlimited
              ? 0
              : aiQuotas.reduce(
                  (sum: number, q: any) =>
                    sum + (isUnlimited(Number(q.limit ?? 0)) ? 0 : Number(q.limit ?? 0)),
                  0,
                );
            this.aiQuotaUsed.set(totalUsed);
            this.aiQuotaLimit.set(totalLimit);
          } else {
            this.aiQuotaUsed.set(null);
            this.aiQuotaLimit.set(null);
          }
        },
        error: () => {
          this.aiQuotaUsed.set(null);
          this.aiQuotaLimit.set(null);
        },
      });
  }

  toggleSidebar(): void {
    this.toggleSidebarEvent.emit();
  }
}
