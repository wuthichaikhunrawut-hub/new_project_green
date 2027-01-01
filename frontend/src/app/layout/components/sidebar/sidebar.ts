import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  OnInit,
  PLATFORM_ID,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { AssessorService } from '../../../core/services/assessor.service';
import { UsersService } from '../../../core/services/users.service';
import { AppIconComponent } from '../../../shared/components/ui/icon/icon';
import { IconName } from '../../../shared/components/ui/icon/icon-registry';
import { BrandLogoComponent } from '../../../shared/components/ui/brand-logo/brand-logo';
import { environment } from '../../../../environments/environment';

export interface SidebarNavItem {
  label: string;
  link: string;
  icon: IconName;
  iconClass?: string;
  exact?: boolean;
  badgeText?: string;
  badgeVariant?: 'ai' | 'amber';
  badgeCount?: number;
}

export interface SidebarNavSection {
  label: string;
  items: SidebarNavItem[];
  collapsible?: boolean;
  defaultOpen?: boolean;
  dividerBefore?: boolean;
  categoryIcon?: IconName;
}

const COMMON_AI_ASSISTANT_ITEM: SidebarNavItem = {
  label: 'ผู้ช่วย AI GreenBot',
  link: '/ai-assistant',
  icon: 'robot',
  badgeText: 'AI',
  badgeVariant: 'ai',
};

const COMMON_SUPPORT_SECTION: SidebarNavSection = {
  label: 'ช่วยเหลือและสนับสนุน',
  items: [{ label: 'ศูนย์ช่วยเหลือ', link: '/support', icon: 'headset' }],
};

@Component({
  selector: 'app-sidebar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterModule, AppIconComponent, BrandLogoComponent],
  templateUrl: './sidebar.html',
  styleUrls: ['./sidebar.css'],
})
export class SidebarComponent implements OnInit {
  authService = inject(AuthService);
  router = inject(Router);
  private assessorService = inject(AssessorService);
  private usersService = inject(UsersService);
  private destroyRef = inject(DestroyRef);
  private platformId = inject(PLATFORM_ID);

  readonly isCollapsed = input(false);
  readonly toggleCollapseRequest = output<void>();
  readonly logoutRequest = output<void>();

  // Reactive Signals
  readonly mobileMenuOpen = signal(false);
  readonly edgeHandleVisible = signal(false);
  readonly activeFlyoutSection = signal<string | null>(null);
  readonly userMenuOpen = signal(false);
  readonly user = signal<any>(null);
  readonly pendingCount = signal(0);
  readonly avatarLoadError = signal(false);
  readonly currentUrl = signal(this.router.url);
  readonly openSections = signal<Record<string, boolean>>({});

  private hideEdgeTimer: ReturnType<typeof setTimeout> | null = null;

  readonly roleKey = computed<string>(() => {
    const r = String(this.user()?.role || '')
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

  readonly isSystemAdmin = computed(() => this.roleKey() === 'SYSTEM_ADMIN');
  readonly isOrgAdmin = computed(() => this.roleKey() === 'ORG_ADMIN');
  readonly isAssessor = computed(() => this.roleKey() === 'ASSESSOR');
  readonly isExecutive = computed(() => this.roleKey() === 'EXECUTIVE');
  readonly isOrgMember = computed(() =>
    ['EMPLOYEE', 'EXECUTIVE', 'ORG_ADMIN'].includes(this.roleKey()),
  );

  readonly homeRoute = computed<string>(() => {
    switch (this.roleKey()) {
      case 'SYSTEM_ADMIN':
        return '/admin/dashboard';
      case 'ASSESSOR':
        return '/assessor/dashboard';
      case 'EXECUTIVE':
        return '/executive/dashboard';
      default:
        return '/dashboard';
    }
  });

  readonly profileRoute = computed<string>(() => {
    switch (this.roleKey()) {
      case 'SYSTEM_ADMIN':
        return '/admin/settings';
      case 'ASSESSOR':
        return '/assessor/profile';
      case 'EMPLOYEE':
        return '/dashboard';
      default:
        return '/org/profile';
    }
  });

  readonly roleSubtitle = computed<string>(() => {
    if (this.roleKey() === 'SYSTEM_ADMIN') {
      return 'ผู้ดูแลระบบ';
    }
    if (this.roleKey() === 'ASSESSOR') {
      return 'ผู้ตรวจประเมิน';
    }
    const org = this.user()?.organizationName;
    if (org) return org;
    switch (this.roleKey()) {
      case 'ORG_ADMIN':
        return 'ผู้ดูแลองค์กร';
      case 'ASSESSOR':
        return 'ผู้ตรวจประเมิน';
      case 'EXECUTIVE':
        return 'ผู้บริหาร';
      case 'EMPLOYEE':
        return 'พนักงาน';
      default:
        return 'GreenSync';
    }
  });

  readonly initials = computed<string>(() => {
    const u = this.user();
    if (u?.user_profile?.first_name) {
      return u.user_profile.first_name.charAt(0).toUpperCase();
    }
    return (u?.username || u?.email || 'G').charAt(0).toUpperCase();
  });

  readonly avatarUrl = computed<string | null>(() => {
    if (this.avatarLoadError()) return null;
    const u = this.user();
    const img = u?.user_profile?.profile_image || u?.profile_image;
    if (!img) return null;
    if (img.startsWith('http') || img.startsWith('data:') || img.startsWith('blob:')) {
      return img;
    }
    const normalizedPath = img.startsWith('/') ? img : `/${img}`;
    const base = normalizedPath.startsWith('/api/')
      ? environment.apiUrl.replace(/\/api\/?$/, '')
      : environment.apiUrl.replace(/\/$/, '');
    return `${base}${normalizedPath}`;
  });

  readonly displayName = computed<string>(() => {
    const u = this.user();
    if (u?.user_profile?.first_name) {
      const first = u.user_profile.first_name;
      const last = u.user_profile.last_name || '';
      return `${first} ${last}`.trim();
    }
    return u?.username || u?.email?.split('@')[0] || 'ผู้ใช้งาน';
  });

  readonly menuSections = computed<SidebarNavSection[]>(() => {
    const role = this.roleKey();
    const pending = this.pendingCount();

    if (role === 'SYSTEM_ADMIN') {
      return [
        {
          label: 'ภาพรวม',
          items: [
            { label: 'แดชบอร์ดผู้ดูแลระบบ', link: '/admin/dashboard', icon: 'dashboard' },
            COMMON_AI_ASSISTANT_ITEM,
          ],
        },
        {
          label: 'ปฏิบัติการหลัก',
          items: [
            { label: 'จัดการผู้ตรวจประเมิน', link: '/admin/assessors', icon: 'user-check' },
            { label: 'จัดการองค์กร', link: '/admin/organizations', icon: 'building' },
            { label: 'จัดการผู้ใช้งาน', link: '/admin/users', icon: 'users' },
          ],
        },
        {
          label: 'เกณฑ์และข้อมูลอ้างอิง',
          items: [
            { label: 'เกณฑ์ประเมิน Green Office', link: '/admin/criteria', icon: 'checklist' },
            { label: 'ค่าสัมประสิทธิ์คาร์บอน', link: '/admin/emission-factors', icon: 'leaf' },
          ],
        },
        {
          label: 'การเงินและแพ็กเกจ',
          collapsible: true,
          defaultOpen: false,
          dividerBefore: true,
          categoryIcon: 'credit-card',
          items: [
            { label: 'ประวัติการชำระเงิน', link: '/admin/invoices', icon: 'invoice' },
            { label: 'จัดการแพ็กเกจและโควตา', link: '/admin/subscriptions', icon: 'tags' },
          ],
        },
        {
          label: 'การสื่อสารและระบบ',
          collapsible: true,
          defaultOpen: false,
          categoryIcon: 'settings',
          items: [
            { label: 'ส่งการแจ้งเตือน', link: '/admin/notifications', icon: 'send' },
            { label: 'ประวัติการใช้งานระบบ', link: '/admin/audit-logs', icon: 'history' },
            { label: 'ตั้งค่าระบบ', link: '/admin/settings', icon: 'settings' },
          ],
        },
      ];
    }

    if (role === 'ORG_ADMIN') {
      return [
        {
          label: 'แดชบอร์ดภาพรวม',
          items: [
            { label: 'แดชบอร์ดองค์กร', link: '/dashboard', icon: 'dashboard' },
            COMMON_AI_ASSISTANT_ITEM,
          ],
        },
        {
          label: 'การรับรอง Green Office',
          collapsible: true,
          defaultOpen: true,
          categoryIcon: 'checklist',
          items: [
            { label: 'แบบประเมินตนเอง', link: '/assessment', icon: 'checklist' },
            { label: 'จัดการไฟล์หลักฐาน', link: '/green-office/evidence', icon: 'folder' },
            { label: 'ติดตามผลประเมิน', link: '/requests', icon: 'certificate', exact: true },
            { label: 'สร้างคำขอรับรอง', link: '/requests/create', icon: 'plus-circle', exact: true },
            {
              label: 'ศูนย์แก้ไขข้อมูล',
              link: '/org-admin/revision-center',
              icon: 'revision',
              exact: true,
              badgeText: 'แก้ไข',
              badgeVariant: 'amber',
            },
          ],
        },
        {
          label: 'คาร์บอนฟุตพรินต์',
          collapsible: true,
          defaultOpen: true,
          categoryIcon: 'bolt',
          items: [
            { label: 'บันทึกข้อมูลคาร์บอน', link: '/carbon/logs', icon: 'bolt' },
            {
              label: 'สแกนบิลด้วย AI',
              link: '/ai-scan',
              icon: 'ai-spark',
              badgeText: 'AI',
              badgeVariant: 'ai',
            },
          ],
        },
        {
          label: 'ภาพรวมผู้บริหาร',
          collapsible: true,
          defaultOpen: false,
          categoryIcon: 'chart-line',
          items: [
            { label: 'แดชบอร์ดผู้บริหาร', link: '/executive/dashboard', icon: 'chart-line' },
            { label: 'ผลประเมินรายหมวด', link: '/executive/audit-summary', icon: 'checklist' },
          ],
        },
        {
          label: 'จัดการข้อมูลองค์กร',
          collapsible: true,
          defaultOpen: false,
          dividerBefore: true,
          categoryIcon: 'building',
          items: [
            { label: 'โปรไฟล์องค์กร', link: '/org/profile', icon: 'id-card' },
            { label: 'จัดการผู้ใช้งาน', link: '/admin/users', icon: 'users' },
          ],
        },
        {
          label: 'การเงินและสมาชิก',
          items: [
            { label: 'แพ็กเกจและการเงิน', link: '/subscription', icon: 'credit-card' },
          ],
        },
        COMMON_SUPPORT_SECTION,
      ];
    }

    if (role === 'EXECUTIVE') {
      return [
        {
          label: 'แดชบอร์ดภาพรวม',
          items: [
            { label: 'แดชบอร์ดผู้บริหาร', link: '/executive/dashboard', icon: 'chart-line' },
            COMMON_AI_ASSISTANT_ITEM,
          ],
        },
        {
          label: 'วิเคราะห์และติดตามผล',
          items: [
            {
              label: 'ผลประเมินรายหมวด',
              link: '/executive/audit-summary',
              icon: 'checklist',
            },
            { label: 'ติดตามผลประเมิน', link: '/requests', icon: 'certificate', exact: true },
          ],
        },
        COMMON_SUPPORT_SECTION,
      ];
    }

    if (role === 'ASSESSOR') {
      return [
        {
          label: 'แดชบอร์ดภาพรวม',
          items: [
            { label: 'แดชบอร์ดผู้ตรวจประเมิน', link: '/assessor/dashboard', icon: 'dashboard' },
            COMMON_AI_ASSISTANT_ITEM,
          ],
        },
        {
          label: 'งานตรวจประเมิน',
          items: [
            {
              label: 'รายการคำขอรับรอง',
              link: '/assessor/assignments',
              icon: 'checklist',
              badgeCount: pending,
            },
            { label: 'ประวัติการประเมิน', link: '/assessor/history', icon: 'history' },
            { label: 'ปฏิทินงานตรวจประเมิน', link: '/assessor/calendar', icon: 'calendar' },
          ],
        },
        COMMON_SUPPORT_SECTION,
      ];
    }

    if (role === 'EMPLOYEE') {
      return [
        {
          label: 'ภาพรวมและ AI',
          items: [
            { label: 'แดชบอร์ดองค์กร', link: '/dashboard', icon: 'dashboard' },
            COMMON_AI_ASSISTANT_ITEM,
          ],
        },
        {
          label: 'งานคาร์บอนองค์กร',
          items: [
            { label: 'บันทึกข้อมูลคาร์บอน', link: '/carbon/logs', icon: 'bolt' },
            {
              label: 'สแกนบิลด้วย AI',
              link: '/ai-scan',
              icon: 'ai-spark',
              badgeText: 'AI',
              badgeVariant: 'ai',
            },
          ],
        },
        {
          label: 'หลักฐานและสถานะรับรอง',
          items: [
            { label: 'เกณฑ์ประเมินตนเอง', link: '/assessment', icon: 'checklist' },
            { label: 'จัดการไฟล์หลักฐาน', link: '/green-office/evidence', icon: 'folder' },
            { label: 'ติดตามผลประเมิน', link: '/requests', icon: 'certificate', exact: true },
          ],
        },
        COMMON_SUPPORT_SECTION,
      ];
    }

    return [COMMON_SUPPORT_SECTION];
  });

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => {
      if (this.hideEdgeTimer) {
        clearTimeout(this.hideEdgeTimer);
        this.hideEdgeTimer = null;
      }
    });

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((e) => {
        const url = e.urlAfterRedirects;
        this.currentUrl.set(url);
        this.expandSectionForUrl(url);
      });

    this.authService.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((currentUser) => {
        this.user.set(currentUser);
        this.avatarLoadError.set(false);

        // Fetch full profile only when first_name is missing and user has permission
        if (
          currentUser?.id &&
          !currentUser.user_profile?.first_name &&
          (this.isSystemAdmin() || this.isOrgAdmin())
        ) {
          this.usersService
            .getUser(currentUser.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (fullUser) => {
                if (fullUser?.user_profile?.first_name) {
                  this.user.update((u) => ({
                    ...u,
                    user_profile: fullUser.user_profile,
                    username: fullUser.username,
                  }));
                }
              },
              error: () => {
                // Keep fallback username/email silently
              },
            });
        }

        if (currentUser && this.isAssessor()) {
          this.loadPendingCount();
        } else {
          this.pendingCount.set(0);
        }
      });
  }

  loadPendingCount(): void {
    this.assessorService
      .getDashboard()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.pendingCount.set((data.stats.pending ?? 0) + (data.stats.inReview ?? 0));
        },
        error: () => {
          this.pendingCount.set(0);
        },
      });
  }

  hasRole(roles: string[]): boolean {
    return roles.includes(this.roleKey());
  }

  private matchesUrl(link: string, url: string): boolean {
    const cleanUrl = url.split(/[?#]/)[0];
    return cleanUrl === link || cleanUrl.startsWith(`${link}/`);
  }

  private expandSectionForUrl(url: string): void {
    const matching = this.menuSections().find(
      (s) => s.collapsible && s.items.some((item) => this.matchesUrl(item.link, url)),
    );
    if (matching && !this.isSectionOpen(matching)) {
      this.openSections.update((state) => ({ ...state, [matching.label]: true }));
    }
  }

  isSectionOpen(section: SidebarNavSection): boolean {
    if (!section.collapsible) return true;
    const overrides = this.openSections();
    if (section.label in overrides) {
      return overrides[section.label];
    }
    const url = this.currentUrl();
    if (section.items.some((item) => this.matchesUrl(item.link, url))) {
      return true;
    }
    return section.defaultOpen ?? false;
  }

  isSectionActive(section: SidebarNavSection): boolean {
    const url = this.currentUrl();
    return section.items.some((item) => this.matchesUrl(item.link, url));
  }

  toggleSection(section: SidebarNavSection): void {
    if (!section.collapsible) return;
    const next = !this.isSectionOpen(section);
    this.openSections.update((state) => ({ ...state, [section.label]: next }));
  }

  showEdgeHandle(): void {
    if (this.hideEdgeTimer) {
      clearTimeout(this.hideEdgeTimer);
      this.hideEdgeTimer = null;
    }
    this.edgeHandleVisible.set(true);
  }

  scheduleHideEdgeHandle(): void {
    if (this.hideEdgeTimer) {
      clearTimeout(this.hideEdgeTimer);
    }
    this.hideEdgeTimer = setTimeout(() => {
      this.edgeHandleVisible.set(false);
      this.hideEdgeTimer = null;
    }, 650);
  }

  onEdgeToggleClick(): void {
    this.toggleCollapseRequest.emit();
    this.showEdgeHandle();
  }

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  toggleFlyoutSection(label: string, event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.activeFlyoutSection.update((current) => (current === label ? null : label));
  }

  closeFlyout(): void {
    if (this.activeFlyoutSection()) {
      this.activeFlyoutSection.set(null);
    }
  }

  toggleUserMenu(event?: Event): void {
    if (event) {
      event.stopPropagation();
    }
    this.userMenuOpen.update((v) => !v);
  }

  closeUserMenu(): void {
    if (this.userMenuOpen()) {
      this.userMenuOpen.set(false);
    }
  }

  onUserMenuItemClick(): void {
    this.closeUserMenu();
    this.onNavItemClick();
  }

  onLogoutFromMenu(): void {
    this.closeUserMenu();
    this.logoutRequest.emit();
  }

  @HostListener('document:click')
  onDocumentClick(): void {
    this.closeFlyout();
    this.closeUserMenu();
  }

  onNavItemClick(): void {
    if (isPlatformBrowser(this.platformId) && window.innerWidth < 992) {
      this.mobileMenuOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscapePress(): void {
    if (this.mobileMenuOpen()) {
      this.mobileMenuOpen.set(false);
    }
  }

  @HostListener('window:resize')
  onResize(): void {
    if (isPlatformBrowser(this.platformId) && window.innerWidth >= 992 && this.mobileMenuOpen()) {
      this.mobileMenuOpen.set(false);
    }
  }
}
