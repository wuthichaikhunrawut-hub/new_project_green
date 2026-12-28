import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page-header mb-3">
      <div class="page-header-left">
        <h2 class="page-title">{{ title() }}</h2>
        @if (subtitle()) {
          <p class="page-subtitle mb-0">{{ subtitle() }}</p>
        }
      </div>
      <div class="page-actions d-flex align-items-center gap-2">
        <ng-content></ng-content>
      </div>
    </div>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
}
