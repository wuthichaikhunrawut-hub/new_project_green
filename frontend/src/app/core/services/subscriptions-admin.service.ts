import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Feature {
  id: number;
  feature_code: string;
  feature_name: string;
  description: string;
}

export interface SubscriptionPlan {
  id: number;
  plan_name: string;
  description: string;
  price_per_month: number;
  stripe_price_id?: string | null;
  max_users: number;
  is_active: boolean;
  badge?: 'recommended' | 'popular' | 'enterprise';
  features?: Feature[];
}

export interface Invoice {
  id: number;
  amount: number;
  status: string;
  reference_number: string;
  notes: string;
  slip_url?: string | null;
  created_at: string;
  organization?: { id: number; name: string };
  plan?: SubscriptionPlan | null;
}

@Injectable({ providedIn: 'root' })
export class SubscriptionsAdminService {
  private http = inject(HttpClient);
  private baseUrl = `${environment.apiUrl}/subscriptions`;

  getPlans(): Observable<SubscriptionPlan[]> {
    return this.http.get<SubscriptionPlan[]>(`${this.baseUrl}/plans?includeInactive=true`);
  }
  getFeatures(): Observable<Feature[]> {
    return this.http.get<Feature[]>(`${this.baseUrl}/features`);
  }
  createFeature(data: Partial<Feature>): Observable<Feature> {
    return this.http.post<Feature>(`${this.baseUrl}/features`, data);
  }
  updateFeature(id: number, data: Partial<Feature>): Observable<Feature> {
    return this.http.put<Feature>(`${this.baseUrl}/features/${id}`, data);
  }
  deleteFeature(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/features/${id}`);
  }
  createPlan(data: Partial<SubscriptionPlan>): Observable<SubscriptionPlan> {
    return this.http.post<SubscriptionPlan>(`${this.baseUrl}/plans`, data);
  }
  updatePlan(id: number, data: Partial<SubscriptionPlan>): Observable<SubscriptionPlan> {
    return this.http.put<SubscriptionPlan>(`${this.baseUrl}/plans/${id}`, data);
  }
  deletePlan(id: number): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/plans/${id}`);
  }
  getInvoices(limit = 200): Observable<Invoice[]> {
    return this.http.get<Invoice[]>(`${this.baseUrl}/invoices?limit=${limit}`);
  }
  updateInvoiceStatus(id: number, status: string, reason?: string): Observable<Invoice> {
    return this.http.put<Invoice>(`${this.baseUrl}/invoices/${id}/status`, {
      status,
      ...(reason ? { reason } : {}),
    });
  }
}
