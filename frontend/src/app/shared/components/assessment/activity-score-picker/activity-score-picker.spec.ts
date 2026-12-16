import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ActivityScorePickerComponent, ActivityPickItem, ActivityScoreChange } from './activity-score-picker';

function items(scores: (number | null)[]): ActivityPickItem[] {
  return scores.map((score, i) => ({
    detailId: i + 1,
    code: `7.2.${i + 1}`,
    name: `กิจกรรม ${i + 1}`,
    description: '',
    score,
    allowedValues: [0, 3, 6, 9, 12],
    fileCount: 0,
  }));
}

describe('ActivityScorePickerComponent', () => {
  let component: ActivityScorePickerComponent;
  let fixture: ComponentFixture<ActivityScorePickerComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActivityScorePickerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(ActivityScorePickerComponent);
    component = fixture.componentInstance;
  });

  it('checking an unselected activity emits the first non-zero allowed value', () => {
    fixture.componentRef.setInput('items', items([null, null, null, null, null]));
    fixture.componentRef.setInput('maxCount', 5);
    fixture.detectChanges();

    const emitted: ActivityScoreChange[] = [];
    component.itemChange.subscribe((e) => emitted.push(e));
    component.toggle(component.items()[0], 0);

    expect(emitted).toEqual([{ detailId: 1, index: 0, score: 3 }]);
  });

  it('unchecking an already-selected activity clears its score to 0 (not null)', () => {
    fixture.componentRef.setInput('items', items([9, null, null, null, null]));
    fixture.componentRef.setInput('maxCount', 5);
    fixture.detectChanges();

    const emitted: ActivityScoreChange[] = [];
    component.itemChange.subscribe((e) => emitted.push(e));
    component.toggle(component.items()[0], 0);

    expect(emitted).toEqual([{ detailId: 1, index: 0, score: 0 }]);
  });

  it('submitting 0 is accepted (0 is not treated as selected/unanswered)', () => {
    fixture.componentRef.setInput('items', items([0, null, null, null, null]));
    fixture.componentRef.setInput('maxCount', 5);
    fixture.detectChanges();

    expect(component.isSelected(component.items()[0])).toBe(false);
    expect(component.selectedCount()).toBe(0);
    expect(component.totalScore()).toBe(0);
  });

  it('disables checking further activities once selectedCount reaches maxCount', () => {
    // maxCount artificially set to 2 (below the 5 items available) to exercise the "at max" gate
    fixture.componentRef.setInput('items', items([6, 9, null, null, null]));
    fixture.componentRef.setInput('maxCount', 2);
    fixture.detectChanges();

    expect(component.atMax()).toBe(true);

    const emitted: ActivityScoreChange[] = [];
    component.itemChange.subscribe((e) => emitted.push(e));
    component.toggle(component.items()[2], 2); // not yet selected, should be blocked

    expect(emitted).toEqual([]);
  });

  it('selecting an explicit score button emits that exact value', () => {
    fixture.componentRef.setInput('items', items([3, null, null, null, null]));
    fixture.componentRef.setInput('maxCount', 5);
    fixture.detectChanges();

    const emitted: ActivityScoreChange[] = [];
    component.itemChange.subscribe((e) => emitted.push(e));
    component.selectScore(component.items()[0], 0, 9);

    expect(emitted).toEqual([{ detailId: 1, index: 0, score: 9 }]);
  });

  it('totalScore sums only the selected (non-zero) items, ignoring null/0', () => {
    fixture.componentRef.setInput('items', items([3, 0, null, 12, 6]));
    fixture.componentRef.setInput('maxCount', 5);
    fixture.detectChanges();

    expect(component.selectedCount()).toBe(3);
    expect(component.totalScore()).toBe(21);
  });
});
