import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { HttpClient } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { BehaviorSubject, Observable, tap } from 'rxjs';
import { User } from '../models/user.model';
import { environment } from '../../../environments/environment';

export interface AuthResponse {
  access_token: string;
  user: User;
  organization: any;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);

  private apiUrl = `${environment.apiUrl}/auth`;
  private currentUserSubject = new BehaviorSubject<User | null>(null);
  private platformId = inject(PLATFORM_ID);
  readonly currentUser = toSignal(this.currentUserSubject.asObservable(), { initialValue: null });

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      const storedUser = localStorage.getItem('currentUser');
      if (storedUser && storedUser !== 'undefined' && storedUser !== 'null') {
        try {
          this.currentUserSubject.next(JSON.parse(storedUser));
        } catch {
          localStorage.removeItem('currentUser');
        }
      }
    }
  }

  public get currentUserValue(): User | null {
    return this.currentUserSubject.value;
  }

  public get currentUser$(): Observable<User | null> {
    return this.currentUserSubject.asObservable();
  }

  login(credentials: any): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/login`, credentials)
      .pipe(tap((response) => this.handleAuthResponse(response)));
  }

  register(payload: any): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register`, payload)
      .pipe(tap((response) => this.handleAuthResponse(response)));
  }

  registerAssessor(payload: any): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/register/assessor`, payload)
      .pipe(tap((response) => this.handleAuthResponse(response)));
  }

  logout() {
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('currentUser');
      localStorage.removeItem('currentOrg');
    }
    this.currentUserSubject.next(null);
  }

  isAuthenticated(): boolean {
    if (isPlatformBrowser(this.platformId)) {
      return !!localStorage.getItem('access_token');
    }
    return false;
  }

  getUser(): User | null {
    return this.currentUserValue;
  }

  getOrganizationId(): number | null {
    if (isPlatformBrowser(this.platformId)) {
      try {
        const orgStr = localStorage.getItem('currentOrg');
        if (!orgStr || orgStr === 'null' || orgStr === 'undefined') return null;
        const org = JSON.parse(orgStr);
        return org?.org_id || org?.id || null;
      } catch (e) {
        return null;
      }
    }
    return null;
  }

  forgotPassword(email: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/forgot-password`, { email });
  }

  resetPassword(token: string, password: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/reset-password`, { token, password });
  }

  private handleAuthResponse(response: AuthResponse) {
    if (response && response.access_token) {
      // Enrich user with organization name for sidebar display
      const enrichedUser = {
        ...response.user,
        organizationName: response.organization?.name || response.user?.username || '',
      };
      if (isPlatformBrowser(this.platformId)) {
        localStorage.setItem('access_token', response.access_token);
        localStorage.setItem('currentUser', JSON.stringify(enrichedUser));
        localStorage.setItem('currentOrg', JSON.stringify(response.organization));
      }
      this.currentUserSubject.next(enrichedUser);
    }
  }
}
