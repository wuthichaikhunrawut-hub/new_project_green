import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-score-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './score-selector.html',
  styleUrl: './score-selector.css',
})
export class ScoreSelectorComponent {
  readonly score = input<number | null>(null);
  readonly maxScore = input<number>(4);
  readonly scoreChange = output<number>();

  readonly scoreTiers = computed(() => {
    const max = this.maxScore() > 0 ? this.maxScore() : 4;
    const step = max / 4;
    return [0, step, 2 * step, 3 * step, max].map((v) => Number(v.toFixed(4)));
  });

  selectScore(s: number) {
    this.scoreChange.emit(s);
  }
}
