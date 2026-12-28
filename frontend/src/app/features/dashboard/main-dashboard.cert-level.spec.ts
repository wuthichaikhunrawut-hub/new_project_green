import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { DashboardComponent } from './main-dashboard';
import { GreenOfficeService } from '../../core/services/green-office.service';
import { CarbonService } from '../../core/services/carbon.service';
import { OrgService } from '../../core/services/org.service';
import { AuthService } from '../../core/services/auth.service';
import { RequestsService } from '../../core/services/requests.service';
import { InsightsService } from '../../core/services/insights.service';
import { UserSubscriptionsService } from '../../core/services/user-subscriptions.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// The org-admin certificate banner must show the level ApprovalEngine actually stored.
describe('DashboardComponent certified level banner', () => {
  async function render(certifiedLevel: string | null, totalScore: number) {
    const approved = {
      assessment_id: 7,
      status: 'APPROVED',
      certified_level: certifiedLevel,
      total_score: totalScore,
      updated_at: '2026-12-01T00:00:00Z',
      certificates: [{ certificate_no: 'GO-TEST-7' }],
    };
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: GreenOfficeService, useValue: stub() },
        { provide: CarbonService, useValue: stub() },
        { provide: OrgService, useValue: stub() },
        { provide: InsightsService, useValue: stub() },
        { provide: UserSubscriptionsService, useValue: stub() },
        { provide: RequestsService, useValue: stub({ getRequests: vi.fn(() => of([approved])) }) },
        {
          provide: AuthService,
          useValue: stub({
            getUser: vi.fn(() => ({ role: 'Organization Admin', org_id: 1 })),
            getOrganizationId: vi.fn(() => 1),
          }),
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it.each([
    ['ระดับ ทอง (Gold)', 93.8, 'GOLD', 'Gold G', 'G Gold'],
    ['ระดับ เงิน (Silver)', 83.1, 'SILVER', 'Silver G', 'G Silver'],
    ['ระดับ ทองแดง (Bronze)', 70, 'BRONZE', 'Bronze G', 'G Bronze'],
    ['BRONZE', 70, 'BRONZE', 'Bronze G', 'G Bronze'],
  ])('"%s" (score %s) → %s medal', async (level, score, key, medalAlt, label) => {
    const fixture = await render(level, score);
    const el: HTMLElement = fixture.nativeElement;
    expect(fixture.componentInstance.certifiedLevel).toBe(key);
    const medals = Array.from(el.querySelectorAll('.medal-shield img')).map((i) => i.getAttribute('alt'));
    expect(medals).toEqual([medalAlt]);
    expect(el.textContent).toContain(label);
  });

  it('falls back to the score when the level is missing', async () => {
    const fixture = await render(null, 70);
    expect(fixture.componentInstance.certifiedLevel).toBe('BRONZE');
  });
});
