import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AdminOrganizationsComponent } from './organizations';
import { OrgService } from '../../../core/services/org.service';
import { ToastService } from '../../../core/services/toast.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// current_green_status is GOLD/SILVER/BRONZE when set by a system admin but gold/silver/bronze
// when chosen at registration (register.html) — both must show the same badge.
describe('AdminOrganizationsComponent green status badge', () => {
  async function render(statuses: (string | null)[]) {
    const orgs = statuses.map((current_green_status, i) => ({
      id: i + 1,
      name: `Org ${i + 1}`,
      is_active: true,
      current_green_status,
    }));
    await TestBed.configureTestingModule({
      imports: [AdminOrganizationsComponent],
      providers: [
        provideRouter([]),
        { provide: OrgService, useValue: stub({ getAll: vi.fn(() => of(orgs)) }) },
        { provide: ToastService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AdminOrganizationsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function badges(el: HTMLElement): string[] {
    return Array.from(el.querySelectorAll('tbody tr')).map((row) => {
      const text = row.textContent ?? '';
      return ['G-Gold', 'G-Silver', 'G-Bronze', 'ยังไม่ได้รับรอง'].find((b) => text.includes(b)) ?? '?';
    });
  }

  it.each([[['GOLD', 'SILVER', 'BRONZE', 'NONE']], [['gold', 'silver', 'bronze', 'none']]])(
    'shows the right badge for %j',
    async (statuses) => {
      const fixture = await render(statuses);
      expect(badges(fixture.nativeElement)).toEqual(['G-Gold', 'G-Silver', 'G-Bronze', 'ยังไม่ได้รับรอง']);
    },
  );
});
