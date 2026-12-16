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

  it('defaults to the legacy 0-5 button set when scoreType is not set (categories 1-6)', () => {
    fixture.detectChanges();
    expect(component.values()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(component.label()).toBe('ระดับคะแนน (0-5)');
  });

  it('keeps the legacy 0-5 buttons for scoreType LEVEL_0_5 even if allowedValues is passed', () => {
    fixture.componentRef.setInput('scoreType', 'LEVEL_0_5');
    fixture.componentRef.setInput('allowedValues', [0, 1, 2, 3, 4]);
    fixture.detectChanges();
    expect(component.values()).toEqual([0, 1, 2, 3, 4, 5]);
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
