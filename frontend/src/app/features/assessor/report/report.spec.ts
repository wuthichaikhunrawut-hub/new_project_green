import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';

import { AssessorReportComponent } from './report';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';

// certified_level is stored by the backend ApprovalEngine (CategoryScoring.resolveCertifiedLevel)
// as e.g. "ระดับ ทอง (Gold)" — the report must show it exactly once, never "ระดับระดับ ...".
describe('AssessorReportComponent certification level', () => {
  let fixture: ComponentFixture<AssessorReportComponent>;
  let assessment: Record<string, unknown>;

  const assessorService = {
    getAssessment: vi.fn(() => of(assessment)),
    getCarbonSummary: vi.fn(() => of(null)),
  };

  async function render(data: Record<string, unknown>) {
    assessment = { assessment_id: 1, details: [], ...data };
    await TestBed.configureTestingModule({
      imports: [AssessorReportComponent],
      providers: [
        { provide: AssessorService, useValue: assessorService },
        { provide: ToastService, useValue: { error: vi.fn(), success: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }), queryParamMap: convertToParamMap({}) } },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(AssessorReportComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function certText(): string {
    const el: HTMLElement | null = fixture.nativeElement.querySelector('.cert-level');
    return (el?.textContent ?? '').trim();
  }

  it.each([
    ['ระดับ ทอง (Gold)', 93.77],
    ['ระดับ เงิน (Silver)', 83.05],
    ['ระดับ ทองแดง (Bronze)', 65],
  ])('shows stored level "%s" once, without a duplicated prefix', async (level, score) => {
    await render({ certified_level: level, total_score: score });
    expect(certText()).toBe(level);
    expect(certText()).not.toContain('ระดับระดับ');
  });

  it.each([
    [96, 'ระดับ ทอง (Gold)'],
    [85, 'ระดับ เงิน (Silver)'],
    [61, 'ระดับ ทองแดง (Bronze)'],
    [40, 'ไม่ผ่านการรับรอง'],
  ])('falls back to the backend wording when certified_level is missing (score %s)', async (score, expected) => {
    await render({ certified_level: null, total_score: score });
    expect(certText()).toBe(expected);
  });
});
