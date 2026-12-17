import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { Observable } from 'rxjs';
import { AuthService } from './auth.service';
import { User, UserRole } from '../models/user.model';
import { environment } from '../../../environments/environment';

export interface Role {
  id: number;
  role_name: string;
}

@Injectable({
  providedIn: 'root',
})
export class UsersService {
  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private platformId = inject(PLATFORM_ID);
  private apiUrl = `${environment.apiUrl}/users`;

  private getHeaders(): HttpHeaders {
    let headers = new HttpHeaders();
    if (isPlatformBrowser(this.platformId)) {
      const token = localStorage.getItem('access_token');
      const currentUser = this.authService.getUser();
      const orgId = this.authService.getOrganizationId();

      if (orgId) headers = headers.set('x-org-id', String(orgId));
      if (currentUser?.role) headers = headers.set('x-user-role', String(currentUser.role));
      if (currentUser?.id) headers = headers.set('x-user-id', String(currentUser.id));
    }
    return headers;
  }

  getUsers(params?: { role?: string; page?: number; limit?: number }): Observable<User[]> {
    let httpParams = new HttpParams();
    if (params?.role) httpParams = httpParams.set('role', params.role);
    if (params?.page !== undefined) httpParams = httpParams.set('page', String(params.page));
    if (params?.limit !== undefined) httpParams = httpParams.set('limit', String(params.limit));
    return this.http.get<User[]>(this.apiUrl, { headers: this.getHeaders(), params: httpParams });
  }

  bulkImportUsers(
    file: File,
    orgId?: number | null,
  ): Observable<{ success: boolean; count: number }> {
    const formData = new FormData();
    formData.append('file', file);
    if (orgId !== null && orgId !== undefined) {
      formData.append('orgId', String(orgId));
    }
    return this.http.post<{ success: boolean; count: number }>(
      `${this.apiUrl}/bulk-import`,
      formData,
      { headers: this.getHeaders() },
    );
  }

  getRoles(): Observable<Role[]> {
    return this.http.get<Role[]>(`${this.apiUrl}/roles`, { headers: this.getHeaders() });
  }

  getUser(id: number): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/${id}`, { headers: this.getHeaders() });
  }

  createUser(userData: Partial<User>): Observable<User> {
    return this.http.post<User>(this.apiUrl, userData, { headers: this.getHeaders() });
  }

  updateUser(id: number, userData: Partial<User>): Observable<User> {
    return this.http.put<User>(`${this.apiUrl}/${id}`, userData, { headers: this.getHeaders() });
  }

  deleteUser(id: number): Observable<any> {
    return this.http.delete(`${this.apiUrl}/${id}`, { headers: this.getHeaders() });
  }
}
