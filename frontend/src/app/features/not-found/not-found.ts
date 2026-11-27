import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './not-found.html',
  styleUrls: ['./not-found.css'],
})
export class NotFoundComponent {
  private authService = inject(AuthService);
  private router = inject(Router);

  get isLoggedIn(): boolean {
    return this.authService.isAuthenticated();
  }

  get userRole(): string {
    const role = this.authService.getUser()?.role || '';
    return String(role).trim().toUpperCase().replace(/\s+/g, '_');
  }

  get dashboardLink(): string {
    if (!this.isLoggedIn) return '/login';
    if (this.userRole === 'SYSTEM_ADMIN' || this.userRole === 'ADMIN') {
      return '/admin/dashboard';
    }
    if (this.userRole === 'ASSESSOR') {
      return '/assessor/dashboard';
    }
    return '/dashboard';
  }

  get dashboardLabel(): string {
    if (!this.isLoggedIn) return 'ไปยังหน้าเข้าสู่ระบบ';
    if (this.userRole === 'SYSTEM_ADMIN' || this.userRole === 'ADMIN') {
      return 'กลับสู่ Admin Dashboard';
    }
    if (this.userRole === 'ASSESSOR') {
      return 'กลับสู่ Assessor Dashboard';
    }
    return 'กลับสู่แดชบอร์ดหลัก';
  }

  goBack() {
    window.history.back();
  }
}
