import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface AdminStats {
  totalOrganizations: number;
  activeOrganizations: number;
  totalUsers: number;
  assessmentRequests: number;
  carbonReduction: number;
  assessorCount: number;
  verifiedAssessors: number;
  pendingAssessors: number;
  subscriptionRevenue: number;
  revenueMonth: number;
  planDistribution: { name: string; count: number }[];
  assessmentStats: {
    total: number;
    approved: number;
    pending: number;
    rejected: number;
  };
  storageUsageGb: number;
  totalFiles: number;
  successRate: number;
  version?: string;
}

export interface RevenueTrendPoint {
  month: string;
  amount: number;
}

export interface RevenueStats {
  trend: RevenueTrendPoint[];
  totalRevenue: number;
}

@Injectable({
  providedIn: 'root',
})
export class AdminAnalyticsService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/admin-stats`;

  getAdminDashboardStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${this.apiUrl}/dashboard`);
  }

  getRevenueStats(): Observable<RevenueStats> {
    return this.http.get<RevenueStats>(`${this.apiUrl}/revenue`);
  }
}
