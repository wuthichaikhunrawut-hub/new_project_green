import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  computed,
  input,
  output,
} from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    @if (open()) {
      <div
        class="app-modal-backdrop"
        (click)="onBackdropClick()"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="title() || 'หน้าต่าง'"
      >
        <div
          class="bg-white rounded-2xl shadow-2xl w-full border border-slate-100 flex flex-col max-h-[90vh] overflow-hidden my-auto animate-in"
          [ngClass]="maxWidthClass()"
          (click)="$event.stopPropagation()"
        >
          <!-- Modal Header -->
          <div
            class="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0"
          >
            <div class="flex-1 min-w-0 pr-3">
              @if (title()) {
                <h3 class="text-base sm:text-lg font-bold text-slate-800 mb-0 truncate flex items-center gap-2">
                  <ng-content select="[modal-icon]" />
                  <span>{{ title() }}</span>
                </h3>
              }
              @if (subtitle()) {
                <p class="text-xs text-slate-400 mb-0 mt-0.5 truncate">{{ subtitle() }}</p>
              }
              <ng-content select="[modal-header-extra]" />
            </div>

            @if (showCloseButton()) {
              <button
                type="button"
                class="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 flex items-center justify-center transition-colors shrink-0"
                (click)="close.emit()"
                aria-label="ปิดหน้าต่าง"
              >
                <i class="fa-solid fa-xmark text-lg"></i>
              </button>
            }
          </div>

          <!-- Modal Body -->
          <div class="p-6 overflow-y-auto flex-1">
            <ng-content />
          </div>

          <!-- Modal Footer (Optional) -->
          <div class="shrink-0 empty:hidden">
            <ng-content select="[modal-footer]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class ModalComponent {
  readonly open = input(false);
  readonly title = input('');
  readonly subtitle = input('');
  readonly maxWidth = input<'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl' | '5xl'>('lg');
  readonly showCloseButton = input(true);
  readonly closeOnBackdrop = input(true);
  readonly close = output<void>();

  readonly maxWidthClass = computed(() => {
    switch (this.maxWidth()) {
      case 'sm':
        return 'max-w-sm';
      case 'md':
        return 'max-w-md';
      case 'lg':
        return 'max-w-lg';
      case 'xl':
        return 'max-w-xl';
      case '2xl':
        return 'max-w-2xl';
      case '4xl':
        return 'max-w-4xl';
      case '5xl':
        return 'max-w-5xl';
      default:
        return 'max-w-lg';
    }
  });

  onBackdropClick(): void {
    if (this.closeOnBackdrop()) {
      this.close.emit();
    }
  }

  @HostListener('window:keydown.escape', ['$event'])
  onEscapeKey(event: Event): void {
    if (this.open()) {
      event.preventDefault();
      this.close.emit();
    }
  }
}
