import { TestBed } from '@angular/core/testing';
import { EMPTY, of } from 'rxjs';

// Registers the Thai locale exactly as the running app does (main.ts / SSR both import it).
import '../../../app.config';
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

// The approved-assessments table formats approvedAt with the 'th-TH' locale. Without the Thai
// locale data the pipe threw NG0701 and the date and certificate-link cells stayed empty.
describe('ExecutiveDashboardComponent approved table dates', () => {
  it('shows the Thai date and the certificate cell for every row', async () => {
    const data = {
      orgId: 1,
      orgName: 'Test Org',
      targetReductionPercent: 0,
      approvedCount: 2,
      avgApprovedScore: 80,
      latestCertifiedLevel: 'ระดับ ทองแดง (Bronze)',
      netZeroProgressPercent: 0,
      approvedAssessments: [
        {
          id: 1,
          assessmentYear: 2026,
          totalScore: 75,
          certifiedLevel: 'ระดับ ทองแดง (Bronze)',
          approvedAt: '2026-12-23T05:00:00Z',
          certificateNo: 'GO-1',
          certificateUrl: 'https://example.test/cert-1.pdf',
        },
        {
          id: 2,
          assessmentYear: 2025,
          totalScore: 93.8,
          certifiedLevel: 'ระดับ ทอง (Gold)',
          approvedAt: '2025-06-15T05:00:00Z',
          certificateNo: 'GO-2',
          certificateUrl: null,
        },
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
      expect(() => fixture.detectChanges()).not.toThrow();

      const rows = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).map((r) =>
        Array.from(r.querySelectorAll('td')).map((td) => td.textContent?.trim() ?? ''),
      );
      expect(rows).toHaveLength(2);
      expect(rows[0][4]).toBe('23 ธันวาคม 2026'); // 05:00Z is the 23rd in any zone from UTC-5 to UTC+18
      expect(rows[0][5]).toContain('ดาวน์โหลด PDF');
      expect(rows[1][4]).toBe('15 มิถุนายน 2025');
      expect(rows[1][5]).toContain('ไม่มีเอกสารอัปโหลด');
    } finally {
      vi.useRealTimers();
    }
  });
});
