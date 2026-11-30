import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-base-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  templateUrl: './base-button.html',
  styleUrls: ['./base-button.css'],
})
export class BaseButtonComponent {
  readonly type = input<'button' | 'submit'>('button');
  readonly color = input<'primary' | 'success' | 'danger' | 'secondary' | 'outline'>('primary');
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly disabled = input(false);
  readonly isLoading = input(false);
  readonly iconClass = input<string>();
  readonly isFullWidth = input(false);

  readonly onClick = output<Event>();

  get buttonClasses(): string {
    const classes = ['btn-base'];

    // Size classes
    const size = this.size();
    if (size === 'sm') classes.push('btn-sm');
    if (size === 'md') classes.push('btn-md');
    if (size === 'lg') classes.push('btn-lg');

    // Color classes (Tailwind inspired)
    const color = this.color();
    if (color === 'primary') classes.push('btn-primary');
    if (color === 'success') classes.push('btn-success');
    if (color === 'danger') classes.push('btn-danger');
    if (color === 'secondary') classes.push('btn-secondary');
    if (color === 'outline') classes.push('btn-outline');

    // Full width
    if (this.isFullWidth()) classes.push('w-100');

    // Loading state
    if (this.isLoading()) classes.push('is-loading');

    return classes.join(' ');
  }
}
