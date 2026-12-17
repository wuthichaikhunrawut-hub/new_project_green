import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

/** 'LEVEL_0_5' (categories 1-6, and 7.1 is internally validated the same way though labeled
 * NUMERIC_MAX — see ScoreTiers.scoreTypeFor) and 'NUMERIC_MAX' both render their buttons from
 * allowedValues, which must come from the API (GreenCriteriaMaster via ScoreTiers.allowedValuesFor
 * on the backend) — never hardcoded here. A previous version of this component hardcoded
 * [0,1,2,3,4,5] for "LEVEL_0_5", letting a user pick 5 on a categories-1-6 criterion whose real
 * max_score is 4 (backend already rejected it with a 400, but the button itself should never have
 * been offered — found in review). 'ACTIVITY_PICK' (7.2.x) is NOT handled by this component at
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
            class="h-10 rounded-lg border-2 font-bold text-sm transition-all flex items-center justify-center tabular-nums px-3"
            [class.w-10]="scoreType() !== 'NUMERIC_MAX'"
            [class.bg-emerald-600]="score() === s"
            [class.border-emerald-600]="score() === s"
            [class.text-white]="score() === s"
            [class.bg-white]="score() !== s"
            [class.border-slate-200]="score() !== s"
            [class.text-slate-500]="score() !== s"
            [class.hover:border-emerald-300]="score() !== s"
            [class.hover:text-emerald-700]="score() !== s"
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

  // No fallback: a missing/empty allowedValues must never silently render the wrong tier set
  // (that was exactly the bug — [0,1,2,3,4,5] shown regardless of the criterion's real max_score).
  // Render nothing and log loudly instead, so a missing API field is caught immediately rather
  // than quietly letting a user submit a score the backend will reject anyway.
  readonly values = computed<number[]>(() => {
    const allowed = this.allowedValues();
    if (allowed && allowed.length > 0) return allowed;
    console.error(
      'app-score-selector: allowedValues was empty/missing — refusing to guess a tier set. ' +
        'The caller must pass criteria.allowed_values from the API.',
    );
    return [];
  });

  readonly label = computed<string>(() => {
    const max = this.maxScore() ?? (this.values().length ? this.values()[this.values().length - 1] : null);
    const maxLabel = max ?? '?';
    return this.scoreType() === 'NUMERIC_MAX' ? `คะแนน (0-${maxLabel})` : `ระดับคะแนน (0-${maxLabel})`;
  });

  selectScore(s: number) {
    this.scoreChange.emit(s);
  }
}
