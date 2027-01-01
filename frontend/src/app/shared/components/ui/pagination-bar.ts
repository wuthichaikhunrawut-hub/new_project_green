import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-pagination-bar',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule],
  template: `
    <div class="clean-pagination-bar">
      <div class="d-flex flex-wrap align-items-center gap-3 small text-muted">
        <span>
          แสดง <strong class="text-dark">{{ shownCount() }}</strong> จาก
          <strong class="text-dark">{{ total() }}</strong> รายการ
        </span>
        @if (total() > 10) {
          <div class="d-flex align-items-center gap-2">
            <span>หน้าละ</span>
            <select
              [ngModel]="pageSize()"
              (ngModelChange)="pageSizeChange.emit($event)"
              class="clean-select"
              aria-label="จำนวนรายการต่อหน้า"
            >
              <option [ngValue]="10">10</option>
              <option [ngValue]="20">20</option>
            </select>
          </div>
        }
      </div>

      @if (totalPages() > 1) {
        <div class="d-flex align-items-center gap-1">
          <button
            type="button"
            class="icon-action-btn"
            [disabled]="page() <= 1"
            (click)="pageChange.emit(page() - 1)"
            title="หน้าก่อนหน้า"
            aria-label="หน้าก่อนหน้า"
          >
            <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
          </button>

          @for (p of visiblePages(); track p) {
            <button
              type="button"
              class="btn btn-sm rounded-pill px-3"
              style="min-width: 36px; min-height: 36px;"
              [class.btn-primary]="p === page()"
              [class.btn-outline-secondary]="p !== page()"
              (click)="pageChange.emit(p)"
            >
              {{ p }}
            </button>
          }

          <button
            type="button"
            class="icon-action-btn"
            [disabled]="page() >= totalPages()"
            (click)="pageChange.emit(page() + 1)"
            title="หน้าถัดไป"
            aria-label="หน้าถัดไป"
          >
            <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
          </button>
        </div>
      }
    </div>
  `,
})
export class PaginationBarComponent {
  readonly total = input.required<number>();
  readonly shownCount = input.required<number>();
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();

  readonly pageChange = output<number>();
  readonly pageSizeChange = output<number>();

  readonly totalPages = computed(() => Math.max(1, Math.ceil(this.total() / this.pageSize())));

  readonly visiblePages = computed(() => {
    const pages: number[] = [];
    const totalP = this.totalPages();
    const cur = this.page();
    const start = Math.max(1, cur - 2);
    const end = Math.min(totalP, cur + 2);
    for (let p = start; p <= end; p++) pages.push(p);
    return pages;
  });
}
