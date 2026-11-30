import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-skeleton-table',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="bg-white rounded-xl border border-slate-200 overflow-hidden animate-pulse"
      role="status"
      aria-label="กำลังโหลดข้อมูล"
    >
      <div class="bg-slate-50 border-b border-slate-200 px-5 py-3.5 flex gap-4">
        @for (col of columnArray(); track col) {
          <div class="h-3.5 bg-slate-200 rounded flex-1"></div>
        }
      </div>
      <div class="divide-y divide-slate-100">
        @for (row of rowArray(); track row) {
          <div class="px-5 py-4 flex items-center gap-4">
            @for (col of columnArray(); track col) {
              <div
                class="h-3.5 bg-slate-100 rounded flex-1"
                [class.max-w-[120px]]="col === 0"
              ></div>
            }
          </div>
        }
      </div>
      <span class="sr-only">กำลังโหลดข้อมูล...</span>
    </div>
  `,
})
export class SkeletonTableComponent {
  readonly rows = input<number>(5);
  readonly columns = input<number>(5);

  readonly rowArray = computed(() => Array.from({ length: this.rows() }, (_, i) => i));
  readonly columnArray = computed(() => Array.from({ length: this.columns() }, (_, i) => i));
}
