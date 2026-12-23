import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AssessorAssignmentsComponent } from './assignments';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// Same total-score format as /requests, history and the executive dashboard: 2 decimals.
describe('AssessorAssignmentsComponent score display', () => {
  it('shows 83.05 คะแนน, not 83.1', async () => {
    const item = {
      id: 4,
      orgId: 3,
      orgName: 'สถาบันทดสอบ',
      assessmentYear: 2025,
      status: 'IN_REVIEW',
      totalScore: 83.05341880341881,
      submittedAt: '2025-10-20T00:00:00Z',
      carbonSummary: { totalEmission: 0, scopes: [] },
    };
    await TestBed.configureTestingModule({
      imports: [AssessorAssignmentsComponent],
      providers: [
        provideRouter([]),
        { provide: AssessorService, useValue: stub({ getAssignments: vi.fn(() => of([item])) }) },
        { provide: ToastService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AssessorAssignmentsComponent);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('83.05 คะแนน');
    expect(text).not.toContain('83.1 คะแนน');
  });
});
