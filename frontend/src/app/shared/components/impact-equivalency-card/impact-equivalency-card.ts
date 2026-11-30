import { CommonModule } from '@angular/common';
import { Component, input, inject } from '@angular/core';
import { CarbonEquivalencyService } from '../../../core/services/carbon-equivalency.service';

@Component({
  selector: 'app-impact-equivalency-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './impact-equivalency-card.html',
  styleUrls: ['./impact-equivalency-card.css'],
})
export class ImpactEquivalencyCardComponent {
  private carbonEq = inject(CarbonEquivalencyService);

  readonly reducedTco2e = input.required<number>();
  readonly title = input('Impact Equivalency');
  readonly subtitle = input('เชื่อมโยงเป้าหมาย Carbon Neutrality (1.6.1)');

  get eq() {
    return this.carbonEq.toEquivalency(this.reducedTco2e());
  }
}
