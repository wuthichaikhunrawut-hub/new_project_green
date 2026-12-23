import { TestBed } from '@angular/core/testing';
import { EMPTY, of } from 'rxjs';

import { ExecutiveDashboardComponent } from './executive-dashboard';
import { ExecutiveService } from '../services/executive.service';
import { InsightsService } from '../../../core/services/insights.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// The approved-assessments table colours each row by the level ApprovalEngine stored.
describe('ExecutiveDashboardComponent certified level badge', () => {
  async function render(levels: (string | null)[]) {
    const data = {
      orgId: 1,
      orgName: 'Test Org',
      targetReductionPercent: 0,
      approvedCount: levels.length,
      avgApprovedScore: 80,
      latestCertifiedLevel: levels[0],
      netZeroProgressPercent: 0,
      approvedAssessments: levels.map((certifiedLevel, i) => ({
        id: i + 1,
        assessmentYear: 2569,
        totalScore: 80,
        certifiedLevel,
        approvedAt: null, // the date pipe is not under test here
      })),
      carbonByScope: [],
    };
    vi.useFakeTimers(); // keep the chart timer from firing after the test
    await TestBed.configureTestingModule({
      imports: [ExecutiveDashboardComponent],
      providers: [
        { provide: ExecutiveService, useValue: stub({ getDashboard: vi.fn(() => of(data)) }) },
        { provide: InsightsService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ExecutiveDashboardComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => vi.useRealTimers());

  function badgeClasses(el: HTMLElement): string[][] {
    return Array.from(el.querySelectorAll('.impact-badge')).map((b) =>
      ['low', 'medium', 'high'].filter((c) => b.classList.contains(c)),
    );
  }

  it('colours Gold, Silver and Bronze as stored by the backend', async () => {
    const fixture = await render(['ระดับ ทอง (Gold)', 'ระดับ เงิน (Silver)', 'ระดับ ทองแดง (Bronze)']);
    expect(badgeClasses(fixture.nativeElement)).toEqual([['low'], ['medium'], ['high']]);
  });

  it('keeps accepting the older GOLD/SILVER/BRONZE values', async () => {
    const fixture = await render(['GOLD', 'SILVER', 'BRONZE']);
    expect(badgeClasses(fixture.nativeElement)).toEqual([['low'], ['medium'], ['high']]);
  });

  it('gives no level colour to a failed or missing level', async () => {
    const fixture = await render(['ไม่ผ่านการรับรอง', null]);
    expect(badgeClasses(fixture.nativeElement)).toEqual([[], []]);
  });
});
