import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ScoreSelectorComponent } from './score-selector';

describe('ScoreSelectorComponent', () => {
  let component: ScoreSelectorComponent;
  let fixture: ComponentFixture<ScoreSelectorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ScoreSelectorComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ScoreSelectorComponent);
    component = fixture.componentInstance;
  });

  it('renders no buttons and logs an error when allowedValues is missing — never guesses a tier set', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    fixture.detectChanges();
    expect(component.values()).toEqual([]);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('renders buttons 0..max_score (not a fixed 0-5) for LEVEL_0_5 — categories 1-6 real max_score is 4', () => {
    fixture.componentRef.setInput('scoreType', 'LEVEL_0_5');
    fixture.componentRef.setInput('allowedValues', [0, 1, 2, 3, 4]);
    fixture.componentRef.setInput('maxScore', 4);
    fixture.detectChanges();
    expect(component.values()).toEqual([0, 1, 2, 3, 4]);
    expect(component.label()).toBe('ระดับคะแนน (0-4)');
  });

  it('renders buttons from allowedValues and the dynamic label for NUMERIC_MAX (7.1)', () => {
    fixture.componentRef.setInput('scoreType', 'NUMERIC_MAX');
    fixture.componentRef.setInput('allowedValues', [0, 10, 20, 30, 40]);
    fixture.componentRef.setInput('maxScore', 40);
    fixture.detectChanges();
    expect(component.values()).toEqual([0, 10, 20, 30, 40]);
    expect(component.label()).toBe('คะแนน (0-40)');
  });

  it('emits the selected score on click', () => {
    const emitted: number[] = [];
    component.scoreChange.subscribe((v) => emitted.push(v));
    component.selectScore(3);
    expect(emitted).toEqual([3]);
  });
});
