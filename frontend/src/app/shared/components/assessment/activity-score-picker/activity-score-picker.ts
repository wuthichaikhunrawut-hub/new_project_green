import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** One of category 7.2's up-to-5 sub-activities. allowedValues/maxScore come from the API
 * (GreenCriteriaMaster via ScoreTiers.allowedValuesFor on the backend) — never hardcoded here. */
export interface ActivityPickItem {
  detailId: number | null;
  code: string;
  name: string;
  description: string;
  score: number | null;
  allowedValues: number[];
  fileCount: number;
}

export interface ActivityScoreChange {
  detailId: number | null;
  index: number;
  score: number;
}

/**
 * Checkbox-to-select + per-item score buttons for category 7.2. Checked state is derived from
 * score > 0 (not a separate stored boolean) so "selected" and "has a non-zero score" can never
 * drift apart. Unchecking an activity clears its score to 0 (a legitimate, submittable answer —
 * "did not do this activity" — not null/not-yet-answered). minRequired/maxCount both come from
 * the API (category7.activity_min_required/activity_max_count), never computed here.
 */
@Component({
  selector: 'app-activity-score-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  template: `
    <div class="flex flex-col gap-3">
      <div class="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>เลือกแล้ว {{ selectedCount() }}/{{ maxCount() }} (ขั้นต่ำ {{ minRequired() }})</span>
        <span class="text-emerald-700">รวม {{ totalScore() }} คะแนน</span>
      </div>

      @for (item of items(); track item.detailId; let i = $index) {
        <article class="rounded-xl border border-slate-200 bg-white p-4">
          <label class="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              class="mt-1 h-4 w-4"
              [checked]="isSelected(item)"
              [disabled]="readOnly() || (!isSelected(item) && atMax())"
              (change)="toggle(item, i)"
            />
            <div class="flex-1">
              <h4 class="font-medium text-slate-900">{{ item.name }}</h4>
              @if (item.description) {
                <p class="text-sm text-slate-500 mt-0.5">{{ item.description }}</p>
              }
            </div>
          </label>

          @if (isSelected(item)) {
            <div class="mt-3 pl-7 flex flex-col gap-2">
              <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
                >คะแนน</label
              >
              <div class="flex gap-1.5 flex-wrap">
                @for (v of nonZeroValues(item); track v) {
                  <button
                    type="button"
                    (click)="selectScore(item, i, v)"
                    [disabled]="readOnly()"
                    class="h-10 px-3 rounded-lg border-2 font-bold transition-all flex items-center justify-center"
                    [class.bg-green-600]="item.score === v"
                    [class.border-green-600]="item.score === v"
                    [class.text-white]="item.score === v"
                    [class.bg-white]="item.score !== v"
                    [class.border-slate-200]="item.score !== v"
                    [class.text-slate-400]="item.score !== v"
                  >
                    {{ v }}
                  </button>
                }
              </div>
            </div>
          }
        </article>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
})
export class ActivityScorePickerComponent {
  readonly items = input<ActivityPickItem[]>([]);
  readonly minRequired = input<number>(3);
  readonly maxCount = input<number>(0);
  readonly readOnly = input<boolean>(false);
  readonly itemChange = output<ActivityScoreChange>();

  readonly selectedCount = computed(() => this.items().filter((i) => this.isSelected(i)).length);
  readonly totalScore = computed(() => this.items().reduce((sum, i) => sum + (i.score ?? 0), 0));
  readonly atMax = computed(() => this.selectedCount() >= this.maxCount());

  isSelected(item: ActivityPickItem): boolean {
    return (item.score ?? 0) > 0;
  }

  nonZeroValues(item: ActivityPickItem): number[] {
    return item.allowedValues.filter((v) => v > 0);
  }

  toggle(item: ActivityPickItem, index: number): void {
    if (this.readOnly()) return;
    if (this.isSelected(item)) {
      this.itemChange.emit({ detailId: item.detailId, index, score: 0 });
      return;
    }
    if (this.atMax()) return;
    const values = this.nonZeroValues(item);
    const defaultScore = values.length ? values[0] : 0;
    this.itemChange.emit({ detailId: item.detailId, index, score: defaultScore });
  }

  selectScore(item: ActivityPickItem, index: number, score: number): void {
    if (this.readOnly()) return;
    this.itemChange.emit({ detailId: item.detailId, index, score });
  }
}
