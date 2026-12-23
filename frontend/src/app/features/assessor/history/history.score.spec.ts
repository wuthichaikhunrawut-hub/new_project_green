import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY, of } from 'rxjs';

import { AssessorHistoryComponent } from './history';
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

// total_score is stored unrounded (e.g. 83.05341880341881); the history page shows 2 decimals like
// the requests list (number: '1.2-2'), display only.
describe('AssessorHistoryComponent score display', () => {
  const item = {
    id: 4,
    orgId: 3,
    orgName: 'สถาบันทดสอบ',
    assessmentYear: 2025,
    status: 'APPROVED',
    totalScore: 83.05341880341881,
    submittedAt: '2025-10-20T00:00:00Z',
    carbonSummary: { totalEmission: 0, scopes: [] },
    hasCertificate: true,
  };

  async function render() {
    await TestBed.configureTestingModule({
      imports: [AssessorHistoryComponent],
      providers: [
        provideRouter([]),
        { provide: AssessorService, useValue: stub({ getHistory: vi.fn(() => of([item])) }) },
        { provide: ToastService, useValue: stub() },
        { provide: UploadService, useValue: stub() },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(AssessorHistoryComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('shows 83.05 in the list, not 83.05341880341881', async () => {
    const fixture = await render();
    const score = (fixture.nativeElement as HTMLElement).querySelector('.cert-score')?.textContent?.trim();
    expect(score).toBe('83.05 คะแนน');
  });

  it('shows 83.05 in the certificate dialog and keeps the stored value untouched', async () => {
    const fixture = await render();
    fixture.componentInstance.openCertModal(fixture.componentInstance.history[0]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('83.05');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('83.0534');
    expect(fixture.componentInstance.history[0].totalScore).toBe(83.05341880341881);
  });
});
