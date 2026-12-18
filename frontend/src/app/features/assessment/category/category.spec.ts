import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { CategoryPageComponent } from './category';
import { GreenCriteriaService } from '../../../core/services/green-criteria.service';
import { RequestsService } from '../../../core/services/requests.service';
import { ToastService } from '../../../core/services/toast.service';
import { ActivatedRoute, Router } from '@angular/router';

// Regression test for the same "0-as-falsy" bug class found at request-evaluate.ts (บั๊กข้อ 5c):
// this page's self_score load/save was found with the identical pattern (`|| 0`), on a different
// page (org applicant's per-category self-assessment view, route assessment/category/:id, not the
// already-fixed green-office/form/form.ts). saveDetail() sends q.selfScore straight through, and
// its single save button saves the comment and score together — so typing only a comment on a
// question never self-scored (self_score=null in DB) and clicking save silently wrote a fake 0.
describe('CategoryPageComponent — self_score null-safety (หน้า assessment/category/:id)', () => {
  let component: CategoryPageComponent;
  let fixture: ComponentFixture<CategoryPageComponent>;
  let updateRequest: ReturnType<typeof vi.fn>;

  function criteria(id: number, category_number: number): any {
    return { id, category_number, criteria_code: `${category_number}.1.${id}`, criteria_name: `เกณฑ์ ${id}`, max_score: 4 };
  }

  function detail(criteriaId: number, self_score: number | null): any {
    return { id: criteriaId * 10, criteria: { id: criteriaId }, self_score, applicant_comment: '', evidence_files: [] };
  }

  beforeEach(async () => {
    updateRequest = vi.fn().mockReturnValue(of({}));
    await TestBed.configureTestingModule({
      imports: [CategoryPageComponent],
      providers: [
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: ActivatedRoute, useValue: { paramMap: of({ get: () => '1' }) } },
        { provide: Router, useValue: {} },
        { provide: GreenCriteriaService, useValue: { getCriteriaList: vi.fn() } },
        { provide: RequestsService, useValue: { getRequests: vi.fn(), getRequestById: vi.fn(), updateRequest } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CategoryPageComponent);
    component = fixture.componentInstance;
  });

  it('keeps selfScore as null for a question never self-scored, instead of defaulting to 0', () => {
    component.allCriteria = [criteria(1, 1)];
    component.activeAssessment = { id: 7, details: [detail(1, null)] } as any;

    component.buildCategoryData(1);

    expect(component.categoryData?.questions[0].selfScore).toBeNull();
  });

  it('saveDetail() sends self_score=null as-is when the question was never scored (ไม่แปลงเป็น 0)', () => {
    component.allCriteria = [criteria(1, 1)];
    component.activeAssessment = { id: 7, details: [detail(1, null)] } as any;
    component.buildCategoryData(1);

    const q = component.categoryData!.questions[0];
    q.applicantComment = 'พิมพ์แค่คำอธิบาย ไม่ได้แตะคะแนน';
    component.saveDetail(q);

    expect(updateRequest).toHaveBeenCalledTimes(1);
    const [, payload] = updateRequest.mock.calls[0];
    expect(payload.details[0]).toEqual(
      expect.objectContaining({ assessment_detail_id: 10, self_score: null }),
    );
  });

  it('still keeps a genuinely-scored 0 as 0, not null (0 is a real answer)', () => {
    component.allCriteria = [criteria(1, 1)];
    component.activeAssessment = { id: 7, details: [detail(1, 0)] } as any;

    component.buildCategoryData(1);

    expect(component.categoryData?.questions[0].selfScore).toBe(0);
  });
});
