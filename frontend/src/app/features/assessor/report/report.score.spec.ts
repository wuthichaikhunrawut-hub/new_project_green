import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AssessorReportComponent } from './report';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// The assessor report shows the total twice (score block and the table's total row); both use the
// same 2-decimal total-score format as the other pages.
describe('AssessorReportComponent total score display', () => {
  it('shows 83.05 in the score block and the total row', async () => {
    const assessment = {
      assessment_id: 4,
      org_id: null, // skip the carbon summary request
      assessment_year: 2025,
      status: 'APPROVED',
      total_score: 83.05341880341881,
      organization: { name: 'สถาบันทดสอบ' },
      details: [],
    };
    await TestBed.configureTestingModule({
      imports: [AssessorReportComponent],
      providers: [
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '4' }), queryParamMap: convertToParamMap({}) } },
        },
        { provide: AssessorService, useValue: stub({ getAssessment: vi.fn(() => of(assessment)) }) },
        { provide: ToastService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AssessorReportComponent);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.sc-num')?.textContent?.trim()).toBe('83.05');
    expect(el.querySelector('.row-total .c-score')?.textContent?.trim()).toBe('83.05');
  });
});
