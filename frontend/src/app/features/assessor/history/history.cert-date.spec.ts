import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AssessorHistoryComponent, toThaiDateInput } from './history';
import { AssessorService } from '../../../core/services/assessor.service';
import { ToastService } from '../../../core/services/toast.service';
import { UploadService } from '../../../core/services/upload.service';

/** Any method not listed returns an Observable that never emits. */
function stub(overrides: Record<string, unknown> = {}) {
  return new Proxy(overrides, {
    get: (target, prop) =>
      prop in target ? target[prop as string] : prop === 'then' ? undefined : vi.fn(() => EMPTY),
  });
}

// The backend (DateInputs) stores a picked day as 00:00 Asia/Bangkok, so "2026-12-23" comes back
// as "2026-12-22T17:00:00Z". The certificate dialog must show the day the assessor picked.
describe('toThaiDateInput', () => {
  it.each([
    ['2026-12-22T17:00:00Z', '2026-12-23'], // 00:00 Thai time
    ['2029-12-21T17:00:00Z', '2029-12-22'],
    ['2026-12-23T16:59:59Z', '2026-12-23'], // 23:59:59 Thai time, still the same day
    ['2025-10-20T00:00:00Z', '2025-10-20'], // older rows stored at 00:00 UTC keep their day
  ])('%s → %s', (stored, expected) => {
    expect(toThaiDateInput(stored)).toBe(expected);
  });
});

describe('AssessorHistoryComponent certificate dialog dates', () => {
  it('prefills the dates the assessor entered, not the day before', async () => {
    const assessment = {
      certificates: [
        {
          certificate_no: 'GO-3',
          issued_at: '2026-12-22T17:00:00Z', // saved from "2026-12-23"
          expired_at: '2029-12-21T17:00:00Z', // saved from "2029-12-22"
        },
      ],
    };
    await TestBed.configureTestingModule({
      imports: [AssessorHistoryComponent],
      providers: [
        provideRouter([]),
        {
          provide: AssessorService,
          useValue: stub({ getHistory: vi.fn(() => of([])), getAssessment: vi.fn(() => of(assessment)) }),
        },
        { provide: ToastService, useValue: stub() },
        { provide: UploadService, useValue: stub() },
      ],
    }).compileComponents();
    const component = TestBed.createComponent(AssessorHistoryComponent).componentInstance;
    component.openCertModal({ id: 3, status: 'APPROVED' } as never);
    expect(component.certNo).toBe('GO-3');
    expect(component.issuedAt).toBe('2026-12-23');
    expect(component.expiredAt).toBe('2029-12-22');
  });
});
