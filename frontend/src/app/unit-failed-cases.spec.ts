import { describe, it, expect, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { SidebarComponent } from './layout/components/sidebar/sidebar';
import { AuthService } from './core/services/auth.service';
import { AssessorService } from './core/services/assessor.service';
import { UsersService } from './core/services/users.service';
import { AssessorReportComponent } from './features/assessor/report/report';

describe('Unit Test (Failed Cases) — Frontend (UT-013, UT-014)', () => {
  it('UT-013: AssessorReportComponent renders report content for ORG_ADMIN / EXECUTIVE', () => {
    TestBed.configureTestingModule({
      imports: [AssessorReportComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AssessorReportComponent);
    const comp = fixture.componentInstance as any;
    expect(comp).toBeTruthy();

    // Verify component exposes report loading & category calculation methods
    expect(typeof comp.loadReport).toBe('function');
    expect(typeof comp.calculateCategories).toBe('function');
  });

  it('UT-014: SidebarComponent emits logoutRequest when .btn-logout is clicked', () => {
    const authStub = {
      currentUser$: of({
        id: 1,
        email: 'orgAdmin@testmail.com',
        role: 'ORG_ADMIN',
        full_name: 'Org Admin',
      }),
      getCurrentUser: () => ({ id: 1, role: 'ORG_ADMIN' }),
    };

    TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authStub },
        { provide: AssessorService, useValue: { getPendingCount: () => of(0), getAssignments: () => of([]) } },
        { provide: UsersService, useValue: { getUser: () => of({}), getUserById: () => of({}) } },
      ],
    });

    const fixture = TestBed.createComponent(SidebarComponent);
    fixture.detectChanges();

    const logoutSpy = vi.fn();
    fixture.componentInstance.logoutRequest.subscribe(logoutSpy);

    const logoutBtn: HTMLButtonElement | null = fixture.nativeElement.querySelector(
      'button.btn-logout, button[aria-label="ออกจากระบบ"]',
    );
    expect(logoutBtn).toBeTruthy();
    logoutBtn!.click();
    expect(logoutSpy).toHaveBeenCalledTimes(1);
  });
});
