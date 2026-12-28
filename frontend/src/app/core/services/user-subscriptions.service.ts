import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class UserSubscriptionsService {
  private http = inject(HttpClient);
  public quotaUpdated$ = new Subject<void>();
  private apiUrl = `${environment.apiUrl}/subscriptions`;

  private platformId = inject(PLATFORM_ID);

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders({ 'Content-Type': 'application/json' });
    if (isPlatformBrowser(this.platformId)) {
      const token = localStorage.getItem('access_token');
      if (token) {
      }
    }
    return headers;
  }

  getMySubscription(): Observable<any> {
    return this.http.get<any>(`${this.apiUrl}/my`, { headers: this.getHeaders() });
  }

  getMyUsage(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my/usage`, { headers: this.getHeaders() });
  }

  getMyQuotas(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my/quotas`, { headers: this.getHeaders() });
  }

  getMyPayments(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my/payments`, { headers: this.getHeaders() });
  }

  getMyInvoices(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/my/invoices`, { headers: this.getHeaders() });
  }

  createMyInvoice(payload: {
    planId?: number;
    billingCycle?: 'monthly' | 'yearly' | string;
    amount?: number;
    referenceNumber?: string;
    notes?: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/my/invoices`, payload, {
      headers: this.getHeaders(),
    });
  }

  cancelMyInvoice(invoiceId: number): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/my/invoices/${invoiceId}/cancel`, {}, {
      headers: this.getHeaders(),
    });
  }

  attachInvoiceSlip(invoiceId: number, slipUrl: string): Observable<any> {
    return this.http.patch<any>(
      `${this.apiUrl}/my/invoices/${invoiceId}/slip`,
      { slipUrl },
      { headers: this.getHeaders() },
    );
  }

  getPlans(): Observable<any[]> {
    return this.http.get<any[]>(`${this.apiUrl}/plans`, { headers: this.getHeaders() });
  }

  cancelSubscription(): Observable<any> {
    return this.http.delete<any>(`${this.apiUrl}/my/cancel`, { headers: this.getHeaders() });
  }

  resumeSubscription(): Observable<any> {
    return this.http.patch<any>(`${this.apiUrl}/my/resume`, {}, { headers: this.getHeaders() });
  }

  subscribeToPlan(planId: number): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/my/subscribe`,
      { planId },
      { headers: this.getHeaders() },
    );
  }

  subscribeToPaidPlan(planId: number, paymentMethodId: string): Observable<any> {
    return this.http.post<any>(
      `${this.apiUrl}/my/subscribe-paid`,
      { planId, paymentMethodId },
      { headers: this.getHeaders() },
    );
  }
}
