import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-score-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  template: `
    <div class="flex flex-col gap-2">
      <label class="text-xs font-semibold text-slate-500 uppercase tracking-wider"
        >ระดับคะแนน (0-5)</label
      >
      <div class="grid grid-cols-6 gap-1.5">
        @for (s of [0, 1, 2, 3, 4, 5]; track s) {
          <button
            type="button"
            (click)="selectScore(s)"
            class="h-10 rounded-lg border-2 font-bold text-sm transition-all flex items-center justify-center tabular-nums"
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
  readonly scoreChange = output<number>();

  selectScore(s: number) {
    this.scoreChange.emit(s);
  }
}
