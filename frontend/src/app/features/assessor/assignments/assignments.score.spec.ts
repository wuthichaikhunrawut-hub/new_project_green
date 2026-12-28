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

// Queue table renders paginated assignments with 2-decimal carbon formatting and never raw floats.
describe('AssessorAssignmentsComponent score display', () => {
  it('renders paginated assignment row with 2-decimal numeric display', async () => {
    const item = {
      id: 4,
      orgId: 3,
      orgName: 'สถาบันทดสอบ',
      assessmentYear: 2025,
      status: 'IN_REVIEW',
      totalScore: 83.05341880341881,
      scoredCount: 5,
      totalCount: 10,
      submittedAt: '2025-10-20T00:00:00Z',
      carbonSummary: { totalEmission: 12345.6789, scopes: [] },
    };
    const pagedResponse = {
      items: [item],
      total: 1,
      page: 1,
      pageSize: 10,
      counts: { all: 1, pending: 0, inReview: 1, revision: 0, urgent: 0 },
    };
    await TestBed.configureTestingModule({
      imports: [AssessorAssignmentsComponent],
      providers: [
        provideRouter([]),
        {
          provide: AssessorService,
          useValue: stub({
            getAssignments: vi.fn(() => of([item])),
            getAssignmentsPaged: vi.fn(() => of(pagedResponse)),
          }),
        },
        { provide: ToastService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AssessorAssignmentsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('สถาบันทดสอบ');
    expect(text).toContain('12.35');
    expect(text).not.toContain('83.0534');
    expect(text).not.toContain('83.1 คะแนน');
  });
});
