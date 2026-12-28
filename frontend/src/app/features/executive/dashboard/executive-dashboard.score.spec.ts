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

// total_score is stored unrounded (ApprovalEngine weights give e.g. 83.05341880341881). Every page
// that shows the total uses 2 decimals (number: '1.2-2'), like /requests and the assessor history.
describe('ExecutiveDashboardComponent approved table score', () => {
  it('shows the total score with 2 decimals', async () => {
    const data = {
      orgId: 3,
      orgName: 'Test Org',
      targetReductionPercent: 0,
      approvedCount: 2,
      avgApprovedScore: 79.03,
      latestCertifiedLevel: 'ระดับ เงิน (Silver)',
      netZeroProgressPercent: 0,
      approvedAssessments: [
        // approvedAt null keeps the date pipe out of this test (covered in executive-dashboard.date.spec)
        { id: 4, assessmentYear: 2025, totalScore: 83.05341880341881, certifiedLevel: 'ระดับ เงิน (Silver)', approvedAt: null, certificateNo: null, certificateUrl: null },
        { id: 3, assessmentYear: 2026, totalScore: 75, certifiedLevel: 'ระดับ ทองแดง (Bronze)', approvedAt: null, certificateNo: null, certificateUrl: null },
      ],
      carbonByScope: [],
    };
    vi.useFakeTimers(); // keep the chart timer from firing after the test
    try {
      await TestBed.configureTestingModule({
        imports: [ExecutiveDashboardComponent],
        providers: [
          { provide: ExecutiveService, useValue: stub({ getDashboard: vi.fn(() => of(data)) }) },
          { provide: InsightsService, useValue: stub() },
        ],
      }).compileComponents();
      const fixture = TestBed.createComponent(ExecutiveDashboardComponent);
      fixture.detectChanges();

      const scores = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).map(
        (r) => r.querySelectorAll('td')[1]?.textContent?.trim(),
      );
      expect(scores).toEqual(['83.05 คะแนน', '75.00 คะแนน']);
      expect(data.approvedAssessments[0].totalScore).toBe(83.05341880341881); // display only
    } finally {
      vi.useRealTimers();
    }
  });
});
