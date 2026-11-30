import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-info-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  templateUrl: './info-card.html',
  styleUrls: ['./info-card.css'],
})
export class InfoCardComponent {
  readonly title = input<string>('');
  readonly subtitle = input<string>('');
  readonly value = input<string | number | null>();
  readonly unit = input<string | undefined>('');

  // Theme styling (e.g. 'emerald', 'sky', 'amber', 'rose', 'slate')
  readonly theme = input<string>('emerald');
  readonly iconClass = input<string>('fa-solid fa-chart-bar');

  // Trend indicator
  readonly trendValue = input<string>();
  readonly trendLabel = input<string>();
  readonly trendType = input<'up' | 'down' | 'neutral'>('neutral');

  // Display style
  readonly isGlass = input<boolean>(false);

  get cardClasses(): string {
    const classes = ['info-card'];

    if (this.isGlass()) {
      classes.push('glass-card');
      classes.push(`bg-${this.theme()}-500`);
      classes.push('text-white');
    } else {
      classes.push('solid-card');
    }

    return classes.join(' ');
  }
}
