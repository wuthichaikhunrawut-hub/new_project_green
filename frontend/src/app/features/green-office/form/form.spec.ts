import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';
import { of } from 'rxjs';

import { GreenOfficeFormComponent } from './form';
import { AssessmentDataService } from '../services/assessment-data.service';
import { ToastService } from '../../../core/services/toast.service';

// Regression test for a bug the E2E review found: criterion "7.1" has no "7.1.N" children (it IS
// the leaf), so filteredQuestions' old `q.id.startsWith(sub + '.')` check excluded it entirely —
// the 7.1 score-selector never rendered in the real UI for any RENEWAL/UPGRADE applicant.
describe('GreenOfficeFormComponent — filteredQuestions', () => {
  let component: GreenOfficeFormComponent;
  let fixture: ComponentFixture<GreenOfficeFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreenOfficeFormComponent],
      providers: [
        { provide: AssessmentDataService, useValue: {} },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: HttpClient, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GreenOfficeFormComponent);
    component = fixture.componentInstance;
  });

  function question(id: string): any {
    return {
      detailId: 1,
      id,
      title: id,
      description: '',
      implementationStatus: 'none',
      score: null,
      details: '',
      fileCount: 0,
      status: '',
      max_score: 4,
      scoreType: 'LEVEL_0_5',
      allowedValues: [0, 1, 2, 3, 4],
    };
  }

  it('includes criterion "7.1" itself when its own subcategory "7.1" is active (the leaf-vs-parent bug)', () => {
    component.allQuestions = { 7: [question('7.1'), question('7.2.1'), question('7.2.2')] };
    component.selectCategory(7);
    component.selectSubCategory('7.1');

    expect(component.filteredQuestions.map((q) => q.id)).toEqual(['7.1']);
  });

  it('still groups "7.2.N" children under subcategory "7.2"', () => {
    component.allQuestions = { 7: [question('7.1'), question('7.2.1'), question('7.2.2')] };
    component.selectCategory(7);
    component.selectSubCategory('7.2');

    expect(component.filteredQuestions.map((q) => q.id)).toEqual(['7.2.1', '7.2.2']);
  });

  it('still groups "1.1.N" children under subcategory "1.1" (categories 1-6 unaffected)', () => {
    component.allQuestions = { 1: [question('1.1.1'), question('1.1.2'), question('1.2.1')] };
    component.selectCategory(1);
    component.selectSubCategory('1.1');

    expect(component.filteredQuestions.map((q) => q.id)).toEqual(['1.1.1', '1.1.2']);
  });
});

// Regression test: a merge (unify-all-roles) silently dropped the CATEGORY_WEIGHTS filter here,
// making totalScore sum category 7's currentScore in too. Per the official ปี 2569 criteria
// document (see CategoryScoring.java on the backend, the source of truth), category 7 is a
// separate 100-point renewal/upgrade score and must never be summed into the 1-6 core total.
describe('GreenOfficeFormComponent — totalScore', () => {
  let component: GreenOfficeFormComponent;
  let fixture: ComponentFixture<GreenOfficeFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreenOfficeFormComponent],
      providers: [
        { provide: AssessmentDataService, useValue: {} },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: HttpClient, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GreenOfficeFormComponent);
    component = fixture.componentInstance;
  });

  function category(id: number, currentScore: number): any {
    return { id, title: `หมวดที่ ${id}`, progress: 100, status: 'completed', totalWeight: 10, currentScore };
  }

  it('excludes category 7 from the total regardless of its score', () => {
    component.categories = [
      category(1, 25),
      category(2, 15),
      category(3, 15),
      category(4, 15),
      category(5, 15),
      category(6, 15),
      category(7, 0),
    ];
    expect(component.totalScore).toBe(100);

    component.categories[6].currentScore = 10; // category 7 maxed out
    expect(component.totalScore).toBe(100); // must not change
  });

  it('matches the backend CategoryScoring weighted-sum formula for the same category data', () => {
    // Mirrors CategoryScoring.weightedTotal: only categories 1-6 contribute, each weighted.
    component.categories = [
      category(1, 20), // 25 * 0.8
      category(2, 7.5), // 15 * 0.5
      category(3, 15),
      category(4, 0),
      category(5, 12),
      category(6, 9),
      category(7, 60), // must be ignored
    ];
    expect(component.totalScore).toBe(63.5);
  });
});

// Non-blocking warning for page 69's 7.2 minimum-selection rule, mirroring showUpgradeWarning's
// pattern. Submitting below the minimum must still be allowed (backend scores it NONE) — this
// getter only decides whether to show a warning banner, never whether submit is enabled.
describe('GreenOfficeFormComponent — show72IncompleteWarning', () => {
  let component: GreenOfficeFormComponent;
  let fixture: ComponentFixture<GreenOfficeFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [GreenOfficeFormComponent],
      providers: [
        { provide: AssessmentDataService, useValue: {} },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn() } },
        { provide: HttpClient, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GreenOfficeFormComponent);
    component = fixture.componentInstance;
  });

  function activity(code: string, score: number | null): any {
    return {
      detailId: 1,
      id: code,
      title: code,
      description: '',
      implementationStatus: score ? 'implemented' : 'none',
      score,
      details: '',
      fileCount: 0,
      status: '',
      max_score: 12,
      scoreType: 'ACTIVITY_PICK',
      allowedValues: [0, 3, 6, 9, 12],
    };
  }

  it('warns when renewal ครั้งที่ 1 (min 3) has only 2 activities selected', () => {
    component.certificationType = 'RENEWAL';
    component.category7MinRequired = 3;
    component.allQuestions = {
      7: [
        activity('7.2.1', 12),
        activity('7.2.2', 12),
        activity('7.2.3', null),
        activity('7.2.4', null),
        activity('7.2.5', null),
      ],
    };
    expect(component.category7ActivitiesSelected).toBe(2);
    expect(component.show72IncompleteWarning).toBe(true);
  });

  it('does not warn when renewal ครั้งที่ 1 (min 3) has exactly 3 activities selected', () => {
    component.certificationType = 'RENEWAL';
    component.category7MinRequired = 3;
    component.allQuestions = {
      7: [
        activity('7.2.1', 12),
        activity('7.2.2', 6),
        activity('7.2.3', 3),
        activity('7.2.4', null),
        activity('7.2.5', null),
      ],
    };
    expect(component.show72IncompleteWarning).toBe(false);
  });

  it('warns when renewal ครั้งที่ 2 (min 4) has only 3 activities selected', () => {
    component.certificationType = 'RENEWAL';
    component.category7MinRequired = 4;
    component.allQuestions = {
      7: [
        activity('7.2.1', 12),
        activity('7.2.2', 6),
        activity('7.2.3', 3),
        activity('7.2.4', null),
        activity('7.2.5', null),
      ],
    };
    expect(component.show72IncompleteWarning).toBe(true);
  });

  it('never warns for UPGRADE applicants (they never do 7.2 at all)', () => {
    component.certificationType = 'UPGRADE';
    component.category7MinRequired = 3;
    component.allQuestions = { 7: [activity('7.2.1', null)] };
    expect(component.show72IncompleteWarning).toBe(false);
  });
});

// Regression test for an E2E-discovered bug: recalculateProgress() required "score !== null &&
// score > 0" to count a question as answered, so a criterion legitimately scored 0 (e.g.
// "ยังไม่มีการดำเนินการ" on 7.1, or a 7.2 activity explicitly unselected via the checkbox toggle,
// which the backend requires to be an explicit 0 rather than left null) could never push a
// category's progress to 100%, permanently blocking submitAssessment() for any applicant whose
// answers legitimately include a 0. recalculateAllCategoriesProgress() already used the correct
// "score !== null" check; recalculateProgress() (run on every live edit) must match it.
describe('GreenOfficeFormComponent — 0 is a legitimately-answered score', () => {
  let component: GreenOfficeFormComponent;
  let fixture: ComponentFixture<GreenOfficeFormComponent>;
  let updateDraft: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    updateDraft = vi.fn().mockReturnValue(of({}));
    await TestBed.configureTestingModule({
      imports: [GreenOfficeFormComponent],
      providers: [
        { provide: AssessmentDataService, useValue: { updateDraft } },
        { provide: ToastService, useValue: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } },
        { provide: HttpClient, useValue: {} },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(GreenOfficeFormComponent);
    component = fixture.componentInstance;
  });

  function activity(code: string, score: number | null): any {
    return {
      detailId: 1,
      id: code,
      title: code,
      description: '',
      implementationStatus: 'none',
      score,
      details: '',
      fileCount: 0,
      status: '',
      max_score: 12,
      scoreType: 'ACTIVITY_PICK',
      allowedValues: [0, 3, 6, 9, 12],
    };
  }

  it('reaches 100% progress when every question in the category is explicitly scored 0', () => {
    component.allQuestions = {
      7: [activity('7.1', 0), activity('7.2.1', 0), activity('7.2.2', 0), activity('7.2.3', 0)],
    };
    component.categories = [
      { id: 7, title: 'หมวดที่ 7', progress: 0, status: 'pending', totalWeight: 0, currentScore: 0 } as any,
    ];
    component.activeCategory = 7;

    component.recalculateProgress();

    expect(component.categories[0].progress).toBe(100);
    expect(component.categories[0].status).toBe('completed');
  });

  it('allows submitAssessment() to go through when every category is complete with all-zero scores', () => {
    component.assessmentId = 14;
    component.categories = [
      { id: 1, title: 'หมวดที่ 1', progress: 100, status: 'completed', totalWeight: 25, currentScore: 0 } as any,
      { id: 7, title: 'หมวดที่ 7', progress: 100, status: 'completed', totalWeight: 0, currentScore: 0 } as any,
    ];
    component.allQuestions = { 1: [], 7: [] };

    component.submitAssessment();

    expect(updateDraft).toHaveBeenCalledWith(14, expect.objectContaining({ status: 'SUBMITTED' }));
  });
});
