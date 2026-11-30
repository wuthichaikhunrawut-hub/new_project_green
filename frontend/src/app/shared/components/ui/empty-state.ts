import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-empty-state',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="flex flex-col items-center justify-center text-center py-12 px-6 bg-white rounded-xl border border-dashed border-slate-200"
    >
      <div
        class="w-12 h-12 rounded-xl bg-slate-50 border border-slate-200 text-slate-400 flex items-center justify-center mb-3.5"
      >
        <i [class]="icon()" class="text-lg" aria-hidden="true"></i>
      </div>
      <h3 class="text-sm font-bold text-slate-800 mb-1">{{ title() }}</h3>
      @if (description()) {
        <p class="text-xs text-slate-500 max-w-sm mb-0 leading-relaxed">{{ description() }}</p>
      }
      @if (actionLabel()) {
        <button
          type="button"
          (click)="action.emit()"
          class="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
        >
          @if (actionIcon()) {
            <i [class]="actionIcon()" aria-hidden="true"></i>
          }
          {{ actionLabel() }}
        </button>
      }
    </div>
  `,
})
export class EmptyStateComponent {
  readonly icon = input<string>('fa-regular fa-folder-open');
  readonly title = input<string>('ยังไม่มีข้อมูล');
  readonly description = input<string>('');
  readonly actionLabel = input<string>('');
  readonly actionIcon = input<string>('');

  readonly action = output<void>();
}
