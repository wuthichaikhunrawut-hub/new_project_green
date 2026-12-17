import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClient } from '@angular/common/http';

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
