import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AssessmentCardComponent } from './assessment-card';
import { UploadService } from '../../../../core/services/upload.service';
import { AuthService } from '../../../../core/services/auth.service';
import { ToastService } from '../../../../core/services/toast.service';

// Regression test for a merge (unify-all-roles) that reintroduced a hardcoded 0-5 scale into
// onStateChange/onScoreChange. For categories 1-6 (LEVEL_0_5, max_score=4) that happened to
// still work since 4 is the real max, but it silently broke 7.1 (NUMERIC_MAX, max_score=40):
// clicking a status button there forced the score to 2 or 4 instead of leaving the real 0-40
// value alone, and a score like 10/40 was reported as "complete" status.
describe('AssessmentCardComponent — onStateChange / onScoreChange', () => {
  let component: AssessmentCardComponent;
  let fixture: ComponentFixture<AssessmentCardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AssessmentCardComponent],
      providers: [
        { provide: UploadService, useValue: {} },
        { provide: AuthService, useValue: {} },
        { provide: ToastService, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AssessmentCardComponent);
    component = fixture.componentInstance;
  });

  describe('LEVEL_0_5 (categories 1-6, max_score=4) — must match the legacy 0/2/4 behavior', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('scoreType', 'LEVEL_0_5');
      fixture.componentRef.setInput('maxScore', 4);
    });

    it.each([0, 1, 2, 3, 4])('onScoreChange(%i) resolves the same status as the old hardcoded thresholds', (v) => {
      component.onScoreChange(v);
      const expected = v <= 0 ? 'none' : v <= 3 ? 'partial' : 'complete';
      expect(component.implementationStatus()).toBe(expected);
    });

    it('onStateChange("partial") auto-sets score to 2 only when the current score is out of [1,3]', () => {
      component.score.set(null);
      component.onStateChange('partial');
      expect(component.score()).toBe(2);

      component.score.set(2);
      component.onStateChange('partial');
      expect(component.score()).toBe(2); // left alone, already in range

      component.score.set(4);
      component.onStateChange('partial');
      expect(component.score()).toBe(2); // out of range, reset
    });

    it('onStateChange("complete") auto-sets score to max_score (4)', () => {
      component.score.set(1);
      component.onStateChange('complete');
      expect(component.score()).toBe(4);
    });

    it('onStateChange("none") sets score to 0', () => {
      component.score.set(3);
      component.onStateChange('none');
      expect(component.score()).toBe(0);
    });
  });

  describe('NUMERIC_MAX (7.1, max_score=40) — must never auto-set the score from status buttons', () => {
    beforeEach(() => {
      fixture.componentRef.setInput('scoreType', 'NUMERIC_MAX');
      fixture.componentRef.setInput('maxScore', 40);
    });

    it.each([
      [0, 'none'],
      [10, 'partial'],
      [40, 'complete'],
    ])('onScoreChange(%i) resolves status %s using the real max_score, not a 0-5 scale', (v, expected) => {
      component.onScoreChange(v);
      expect(component.implementationStatus()).toBe(expected);
    });

    it('clicking a status button never changes the score', () => {
      component.score.set(10);
      component.onStateChange('complete');
      expect(component.score()).toBe(10);

      component.onStateChange('none');
      expect(component.score()).toBe(10);

      component.onStateChange('partial');
      expect(component.score()).toBe(10);
    });
  });

  // statusLabel (the badge shown to the user) used to short-circuit to "เสร็จสมบูรณ์" for ANY
  // non-null score once a status button had been touched, regardless of maxScore — e.g. 7.1
  // score=10/40 displayed as complete. It must track the same none/partial/complete thresholds
  // as onScoreChange above, not just "score !== null && status !== 'none'".
  describe('statusLabel — must reflect score vs the real maxScore, not just "status !== none"', () => {
    describe('LEVEL_0_5 (categories 1-6, max_score=4)', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scoreType', 'LEVEL_0_5');
        fixture.componentRef.setInput('maxScore', 4);
      });

      it.each([
        [0, 'ยังไม่เริ่ม'],
        [1, 'กำลังดำเนินการ'],
        [2, 'กำลังดำเนินการ'],
        [3, 'กำลังดำเนินการ'],
        [4, 'เสร็จสมบูรณ์'],
      ])('score=%i shows label %s', (v, expected) => {
        component.onScoreChange(v);
        expect(component.statusLabel).toBe(expected);
      });
    });

    describe('NUMERIC_MAX (7.1, max_score=40)', () => {
      beforeEach(() => {
        fixture.componentRef.setInput('scoreType', 'NUMERIC_MAX');
        fixture.componentRef.setInput('maxScore', 40);
      });

      it.each([
        [0, 'ยังไม่เริ่ม'],
        [10, 'กำลังดำเนินการ'],
        [40, 'เสร็จสมบูรณ์'],
      ])(
        'score=%i shows label %s (previously showed "เสร็จสมบูรณ์" for any non-null score)',
        (v, expected) => {
          component.onScoreChange(v);
          expect(component.statusLabel).toBe(expected);
        },
      );
    });
  });
});
