import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** 'LEVEL_0_5' (or unset) keeps the exact legacy 0-5 button UI untouched — categories 1-6 must
 * look and behave exactly as before (existing callers never pass scoreType/allowedValues at all,
 * so they get this branch for free). 'NUMERIC_MAX' (7.1) renders its buttons from allowedValues,
 * which must come from the API (GreenCriteriaMaster via ScoreTiers.allowedValuesFor on the
 * backend) — never hardcoded here. 'ACTIVITY_PICK' (7.2.x) is NOT handled by this component at
 * all — those render through the separate activity-score-picker component instead. */
export type ScoreType = 'LEVEL_0_5' | 'NUMERIC_MAX' | 'ACTIVITY_PICK';

@Component({
  selector: 'app-score-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  template: `
    <div class="flex flex-col gap-2">
      <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider">{{
        label()
      }}</label>
      <div class="flex gap-1.5 flex-wrap">
        @for (s of values(); track s) {
          <button
            type="button"
            (click)="selectScore(s)"
            class="h-10 rounded-lg border-2 font-bold transition-all flex items-center justify-center px-3"
            [class.w-10]="scoreType() !== 'NUMERIC_MAX'"
            [class.bg-green-600]="score() === s"
            [class.border-green-600]="score() === s"
            [class.text-white]="score() === s"
            [class.bg-white]="score() !== s"
            [class.border-slate-200]="score() !== s"
            [class.text-slate-400]="score() !== s"
            [class.hover:border-green-200]="score() !== s"
            [class.hover:text-green-600]="score() !== s"
          >
            {{ s }}
          </button>
        }
      </div>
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
export class ScoreSelectorComponent {
  readonly score = input<number | null>(null);
  readonly scoreType = input<ScoreType | null>(null);
  readonly allowedValues = input<number[] | null>(null);
  readonly maxScore = input<number | null>(null);
  readonly scoreChange = output<number>();

  readonly values = computed<number[]>(() => {
    if (this.scoreType() === 'NUMERIC_MAX' && this.allowedValues()?.length) {
      return this.allowedValues()!;
    }
    // LEVEL_0_5 (or scoreType unset entirely) — unchanged legacy behavior, never derived from
    // allowedValues/maxScore, so categories 1-6 cannot regress even if a caller starts passing
    // those inputs for some other reason later.
    return [0, 1, 2, 3, 4, 5];
  });

  readonly label = computed<string>(() => {
    if (this.scoreType() === 'NUMERIC_MAX') {
      return `คะแนน (0-${this.maxScore() ?? this.values()[this.values().length - 1]})`;
    }
    return 'ระดับคะแนน (0-5)';
  });

  selectScore(s: number) {
    this.scoreChange.emit(s);
  }
}
