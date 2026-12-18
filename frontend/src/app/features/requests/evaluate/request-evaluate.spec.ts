import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';

import { RequestEvaluateComponent } from './request-evaluate';
import { RequestsService } from '../../../core/services/requests.service';
import { ToastService } from '../../../core/services/toast.service';
import { AuthService } from '../../../core/services/auth.service';
import { ActivatedRoute } from '@angular/router';

// Regression tests for the "0-as-falsy" bug class found via E2E (บั๊กข้อ 5a/5c): a criterion that
// is legitimately scored 0 (e.g. an unselected category 7.2 activity, or "ยังไม่มีการดำเนินการ")
// must still count as "ตรวจแล้ว" (scoredCount), and must never be silently converted to 0 when it
// was actually never reviewed (null) — both bugs permanently blocked or corrupted real approvals.
describe('RequestEvaluateComponent — assessor-side completeness & null-safety (ทาง A)', () => {
  let component: RequestEvaluateComponent;
  let fixture: ComponentFixture<RequestEvaluateComponent>;
  let updateRequest: ReturnType<typeof vi.fn>;

  function detail(id: number, assessor_score: number | null): any {
    return {
      id,
      assessment_id: 1,
      criteria_id: id,
      self_score: null,
      assessor_score,
      auditor_comment: '',
      criteria: { category_number: 7, max_score: 12 },
      evidence_files: [],
    };
  }

  beforeEach(async () => {
    updateRequest = vi.fn().mockReturnValue(of({}));
    await TestBed.configureTestingModule({
      imports: [RequestEvaluateComponent],
      providers: [
        { provide: RequestsService, useValue: { getRequestById: vi.fn(), updateRequest } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: AuthService, useValue: {} },
        { provide: HttpClient, useValue: { get: vi.fn().mockReturnValue(of({})) } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: { get: () => null } } },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RequestEvaluateComponent);
    component = fixture.componentInstance;
  });

  it('counts a criterion scored exactly 0 as "ตรวจแล้ว" so the approve button is not stuck forever (เคส 1)', () => {
    // RENEWAL ครั้งที่ 1: 3 กิจกรรมถูกเลือก (12 each), 2 ข้อถูก "แตะ" แล้วปลด → assessor_score = 0 จริง
    component.request = {
      id: 1,
      details: [
        detail(1, 40), // 7.1
        detail(2, 12), // 7.2.1
        detail(3, 12), // 7.2.2
        detail(4, 12), // 7.2.3
        detail(5, 0), // 7.2.4 ไม่ได้เลือก แต่ assessor ตรวจแล้วว่า = 0 จริง
        detail(6, 0), // 7.2.5 เช่นกัน
      ],
    } as any;
    component.overallComment = 'ผ่านเกณฑ์ครบถ้วน';

    expect(component.scoredCount).toBe(6);
    expect(component.totalCount).toBe(6);
    expect(component.allScoredAndHasComment).toBe(true);
  });

  it('computes completeness correctly for an UPGRADE assessment that has no 7.2 rows at all (เคส 2)', () => {
    // UPGRADE: มีแค่ 7.1 ไม่มี 7.2 เลย — scoredCount ต้องไม่พึ่งพาจำนวนข้อหมวด 7.2 ที่ "ควรจะมี"
    component.request = {
      id: 2,
      details: [detail(1, 40)],
    } as any;
    component.overallComment = 'ผ่านเกณฑ์ขอยกระดับ';

    expect(component.totalCount).toBe(1);
    expect(component.scoredCount).toBe(1);
    expect(component.allScoredAndHasComment).toBe(true);
  });

  it('does not count a criterion that was never reviewed (still null) as scored', () => {
    component.request = {
      id: 3,
      details: [detail(1, 40), detail(2, null)],
    } as any;
    component.overallComment = 'ยังไม่ครบ';

    expect(component.scoredCount).toBe(1);
    expect(component.totalCount).toBe(2);
    expect(component.allScoredAndHasComment).toBe(false);
  });

  it('saveData() sends assessor_score=null as-is for an untouched criterion, never defaulted to 0 (เคส 3)', () => {
    component.request = {
      id: 7,
      status: 'SUBMITTED',
      details: [detail(1, 40), detail(2, null), detail(3, null)],
    } as any;
    component.overallComment = 'กำลังตรวจอยู่';

    (component as any).saveData();

    expect(updateRequest).toHaveBeenCalledTimes(1);
    const [, payload] = updateRequest.mock.calls[0];
    expect(payload.details).toEqual([
      expect.objectContaining({ assessment_detail_id: 1, assessor_score: 40 }),
      expect.objectContaining({ assessment_detail_id: 2, assessor_score: null }),
      expect.objectContaining({ assessment_detail_id: 3, assessor_score: null }),
    ]);
  });
});

// Regression tests for the "ผ่าน" quick-button bug found in this session's post-merge E2E: it
// unconditionally set assessor_score = max_score, which silently inflated a genuinely-0 7.2
// activity (never selected by the org) to full marks the instant an assessor clicked "ผ่าน" to
// move fast through the list — a category-7-miscalculation-class bug, confirmed present on
// origin/dev too. NUMERIC_MAX (7.1) and ACTIVITY_PICK (7.2.x) must mirror the org's own self_score
// instead of defaulting to max; LEVEL_0_5 (categories 1-6) keeps the original pass=max/fail=0
// behavior since it has no org-entered self_score of its own to disagree with at this granularity.
describe('RequestEvaluateComponent.setPassFail — must not inflate a real self_score of 0 (ทาง A)', () => {
  let component: RequestEvaluateComponent;

  function item(score_type: string, max_score: number, self_score: number | null): any {
    return { self_score, assessor_score: null, criteria: { score_type, max_score } };
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RequestEvaluateComponent],
      providers: [
        { provide: RequestsService, useValue: { getRequestById: vi.fn() } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: AuthService, useValue: {} },
        { provide: HttpClient, useValue: { get: vi.fn().mockReturnValue(of({})) } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => null } } } },
      ],
    }).compileComponents();
    component = TestBed.createComponent(RequestEvaluateComponent).componentInstance;
  });

  it('ACTIVITY_PICK (7.2.x): self_score=0 (unselected activity), click ผ่าน → assessor_score stays 0, not 12', () => {
    const it0 = item('ACTIVITY_PICK', 12, 0);
    component.setPassFail(it0, true);
    expect(it0.assessor_score).toBe(0);
  });

  it('ACTIVITY_PICK (7.2.x): self_score=12, click ผ่าน → assessor_score = 12', () => {
    const it12 = item('ACTIVITY_PICK', 12, 12);
    component.setPassFail(it12, true);
    expect(it12.assessor_score).toBe(12);
  });

  it('NUMERIC_MAX (7.1): self_score=null (never answered), click ผ่าน → assessor_score left untouched (null)', () => {
    const it = item('NUMERIC_MAX', 40, null);
    component.setPassFail(it, true);
    expect(it.assessor_score).toBeNull();
  });

  it('LEVEL_0_5 (categories 1-6): click ผ่าน/ไม่ผ่าน still uses max/0 regardless of self_score', () => {
    const pass = item('LEVEL_0_5', 4, 0);
    component.setPassFail(pass, true);
    expect(pass.assessor_score).toBe(4);

    const fail = item('LEVEL_0_5', 4, 4);
    component.setPassFail(fail, false);
    expect(fail.assessor_score).toBe(0);
  });
});
