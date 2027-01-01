import { ChangeDetectionStrategy, Component, HostListener, computed, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [],
  template: `
    @if (open()) {
      <div
        class="confirm-dialog-backdrop"
        (click)="onBackdropClick()"
        role="dialog"
        aria-modal="true"
        [attr.aria-labelledby]="'confirm-dialog-title'"
      >
        <div
          class="confirm-dialog-panel"
          (click)="$event.stopPropagation()"
        >
          <div class="confirm-dialog-body">
            <h3 id="confirm-dialog-title" class="confirm-dialog-title">{{ title() }}</h3>
            @if (message()) {
              <p class="confirm-dialog-message">{{ message() }}</p>
            }
          </div>

          <div class="confirm-dialog-actions">
            <button
              type="button"
              class="btn-dialog-cancel"
              (click)="cancel.emit()"
            >
              {{ cancelLabel() }}
            </button>
            <button
              type="button"
              class="btn-dialog-confirm"
              [class.danger]="isDanger()"
              [style.background-color]="isDanger() ? '#dc2626' : 'var(--color-primary, #059669)'"
              (click)="confirm.emit()"
            >
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [
    `
      .confirm-dialog-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(15, 23, 42, 0.45);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
        animation: dialog-fade-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .confirm-dialog-panel {
        width: 100%;
        max-width: 400px;
        background-color: var(--color-surface, #ffffff);
        border: 1px solid var(--color-border, #e2e8f0);
        border-radius: 18px;
        padding: 26px 24px 22px;
        box-shadow: 0 20px 48px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.08);
        animation: dialog-scale-in 0.22s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .confirm-dialog-body {
        text-align: center;
      }

      .confirm-dialog-title {
        font-size: 1.18rem;
        font-weight: 700;
        color: var(--color-text-main, #0f172a);
        margin: 0;
        line-height: 1.35;
        letter-spacing: -0.01em;
      }

      .confirm-dialog-message {
        font-size: 0.92rem;
        color: var(--color-text-body, #475569);
        margin: 10px 0 0;
        line-height: 1.55;
      }

      .confirm-dialog-actions {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 12px;
        margin-top: 24px;
      }

      .btn-dialog-cancel {
        min-width: 100px;
        padding: 9.5px 22px;
        border-radius: 10px;
        border: 1px solid var(--color-border, #e2e8f0);
        background-color: var(--color-surface, #ffffff);
        color: var(--color-text-secondary, #334155);
        font-size: 0.88rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.18s ease;
      }

      .btn-dialog-cancel:hover {
        background-color: var(--color-bg-subtle, #f1f5f9);
        border-color: var(--color-border-strong, #cbd5e1);
        color: var(--color-text-main, #0f172a);
      }

      .btn-dialog-cancel:focus-visible {
        outline: 2px solid var(--color-primary, #059669);
        outline-offset: 2px;
      }

      .btn-dialog-confirm {
        min-width: 115px;
        padding: 9.5px 24px;
        border-radius: 10px;
        border: 1px solid transparent;
        background-color: var(--color-primary, #059669);
        color: #ffffff !important;
        font-size: 0.88rem;
        font-weight: 600;
        cursor: pointer;
        box-shadow: 0 3px 12px rgba(5, 150, 105, 0.28);
        transition: all 0.18s cubic-bezier(0.16, 1, 0.3, 1);
      }

      .btn-dialog-confirm:hover {
        filter: brightness(0.92);
        box-shadow: 0 5px 16px rgba(5, 150, 105, 0.36);
        transform: translateY(-1px);
      }

      .btn-dialog-confirm:focus-visible {
        outline: 2px solid var(--color-primary, #059669);
        outline-offset: 2px;
      }

      .btn-dialog-confirm.danger {
        background-color: #dc2626 !important;
        box-shadow: 0 3px 12px rgba(220, 38, 38, 0.28) !important;
      }

      .btn-dialog-confirm.danger:hover {
        background-color: #b91c1c !important;
        box-shadow: 0 5px 16px rgba(220, 38, 38, 0.38) !important;
      }

      .btn-dialog-confirm.danger:focus-visible {
        outline: 2px solid #dc2626 !important;
      }

      @keyframes dialog-fade-in {
        from {
          opacity: 0;
        }
        to {
          opacity: 1;
        }
      }

      @keyframes dialog-scale-in {
        from {
          opacity: 0;
          transform: scale(0.94) translateY(6px);
        }
        to {
          opacity: 1;
          transform: scale(1) translateY(0);
        }
      }
    `,
  ],
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('ยืนยัน');
  readonly message = input('');
  readonly confirmLabel = input('ยืนยัน');
  readonly cancelLabel = input('ยกเลิก');
  readonly variant = input<'primary' | 'danger'>('danger');
  readonly confirm = output<void>();
  readonly cancel = output<void>();

  readonly isDanger = computed(() => {
    return this.variant() === 'danger' || this.confirmLabel() === 'ออกจากระบบ' || this.confirmLabel().includes('ออก');
  });

  onBackdropClick(): void {
    this.cancel.emit();
  }

  @HostListener('window:keydown.escape', ['$event'])
  onEscapeKey(event: Event): void {
    if (this.open()) {
      event.preventDefault();
      this.cancel.emit();
    }
  }
}

