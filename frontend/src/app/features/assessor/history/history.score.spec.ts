import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AssessorHistoryComponent } from './history';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';
import { UploadService } from '../../../core/services/upload.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// total_score is stored unrounded (e.g. 83.05341880341881); the history page shows 2 decimals like
// the requests list (number: '1.2-2'), display only.
describe('AssessorHistoryComponent score display', () => {
  const item = {
    id: 4,
    orgId: 3,
    orgName: 'สถาบันทดสอบ',
    assessmentYear: 2025,
    status: 'APPROVED',
    totalScore: 83.05341880341881,
    submittedAt: '2025-10-20T00:00:00Z',
    carbonSummary: { totalEmission: 0, scopes: [] },
    hasCertificate: true,
  };

  async function render() {
    const pagedResponse = {
      items: [item],
      total: 1,
      page: 1,
      pageSize: 10,
      kpi: { approvedCount: 1, rejectedCount: 0, revisionCount: 0, avgScore: 83.05341880341881 },
      availableYears: [2025],
    };
    await TestBed.configureTestingModule({
      imports: [AssessorHistoryComponent],
      providers: [
        provideRouter([]),
        {
          provide: AssessorService,
          useValue: stub({
            getHistory: vi.fn(() => of([item])),
            getHistoryPaged: vi.fn(() => of(pagedResponse)),
          }),
        },
        { provide: ToastService, useValue: stub() },
        { provide: UploadService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AssessorHistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('shows 83.05 in the list, not 83.05341880341881', async () => {
    const fixture = await render();
    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('83.05');
    expect(text).not.toContain('83.0534');
  });

  it('keeps the stored totalScore value untouched when opening the certificate dialog', async () => {
    const fixture = await render();
    fixture.componentInstance.openCertModal(fixture.componentInstance.items[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('83.05');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('83.0534');
    expect(fixture.componentInstance.items[0].totalScore).toBe(83.05341880341881);
  });
});
