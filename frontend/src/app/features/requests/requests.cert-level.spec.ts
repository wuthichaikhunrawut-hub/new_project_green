import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, EMPTY, of } from 'rxjs';

import { RequestsComponent } from './requests';
import { RequestsService } from '../../core/services/requests.service';
import { AuthService } from '../../core/services/auth.service';
import { AssessorsAdminService } from '../../core/services/assessors-admin.service';
import { ToastService } from '../../core/services/toast.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// The medal icon in the requests list must take exactly one colour, matching the stored level.
describe('RequestsComponent certified level medal', () => {
  async function render(levels: (string | null)[]) {
    const requests = levels.map((certified_level, i) => ({
      assessment_id: i + 1,
      status: 'APPROVED',
      certified_level,
      organization: { name: 'Test Org' },
    }));
    await TestBed.configureTestingModule({
      imports: [RequestsComponent],
      providers: [
        provideRouter([]),
        { provide: RequestsService, useValue: stub({ getRequests: vi.fn(() => of(requests)) }) },
        {
          provide: AuthService,
          useValue: stub({ currentUser$: new BehaviorSubject({ role: 'Organization Admin' }) }),
        },
        { provide: AssessorsAdminService, useValue: stub() },
        { provide: ToastService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RequestsComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function medalColours(el: HTMLElement): string[][] {
    return Array.from(el.querySelectorAll('i.fa-medal')).map((i) =>
      ['text-warning', 'text-secondary', 'text-danger'].filter((c) => i.classList.contains(c)),
    );
  }

  it('gives Gold, Silver and Bronze one colour each', async () => {
    const fixture = await render(['ระดับ ทอง (Gold)', 'ระดับ เงิน (Silver)', 'ระดับ ทองแดง (Bronze)']);
    expect(medalColours(fixture.nativeElement)).toEqual([
      ['text-warning'],
      ['text-secondary'],
      ['text-danger'],
    ]);
  });

  it('handles the older GOLD/SILVER/BRONZE values', async () => {
    const fixture = await render(['GOLD', 'SILVER', 'BRONZE']);
    expect(medalColours(fixture.nativeElement)).toEqual([
      ['text-warning'],
      ['text-secondary'],
      ['text-danger'],
    ]);
  });

  it('gives a failed level no medal colour', async () => {
    const fixture = await render(['ไม่ผ่านการรับรอง']);
    expect(medalColours(fixture.nativeElement)).toEqual([[]]);
  });
});
