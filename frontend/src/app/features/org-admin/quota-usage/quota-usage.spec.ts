import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EMPTY } from 'rxjs';

import { aiQuotaDisplay, QuotaUsageComponent } from './quota-usage';
import { UserSubscriptionsService } from '../../../core/services/user-subscriptions.service';

describe('aiQuotaDisplay', () => {
  it('limit = null → unlimited, ring not filled', () => {
    expect(aiQuotaDisplay(17, null)).toEqual({
      unlimited: true,
      percent: 0,
      value: 'ไม่จำกัด',
      caption: 'ใช้ไป 17 ครั้ง',
    });
  });

  it('limit = undefined → unlimited', () => {
    expect(aiQuotaDisplay(17, undefined).value).toBe('ไม่จำกัด');
  });

  // The backend sends 0 when no quota is set for the plan (SubscriptionsService.getQuotaLimit)
  // and treats it as unlimited — it must not become "17 / 50" (the old `limit || 50`).
  it('limit = 0 → unlimited, never "17 / 50"', () => {
    const ai = aiQuotaDisplay(17, 0);
    expect(ai).toEqual({ unlimited: true, percent: 0, value: 'ไม่จำกัด', caption: 'ใช้ไป 17 ครั้ง' });
    expect(ai.value).not.toContain('50');
  });

  it('limit = 50 → "17 / 50" and 34%', () => {
    expect(aiQuotaDisplay(17, 50)).toEqual({
      unlimited: false,
      percent: 34,
      value: '17 / 50',
      caption: 'โควตาสแกนบิล AI',
    });
  });

  it('limit >= 999999 → unlimited (same rule as the backend and the quota table)', () => {
    expect(aiQuotaDisplay(17, 999999).unlimited).toBe(true);
  });

  it('caps the ring at 100% when usage is over the limit', () => {
    expect(aiQuotaDisplay(60, 50).percent).toBe(100);
  });

  it('treats a missing used count as 0', () => {
    expect(aiQuotaDisplay(undefined, 50).value).toBe('0 / 50');
  });
});

describe('QuotaUsageComponent AI ring', () => {
  /** Captures the options the component passes to ApexCharts. */
  function fakeApex() {
    const created: any[] = [];
    class FakeApexCharts {
      constructor(_el: Element, public options: any) {
        created.push(options);
      }
      render() {}
      destroy() {}
    }
    return { FakeApexCharts, created };
  }

  it.each([
    [null, [0], 'ไม่จำกัด', 'ใช้ไป 17 ครั้ง'],
    [0, [0], 'ไม่จำกัด', 'ใช้ไป 17 ครั้ง'],
    [50, [34], '17 / 50', 'โควตาสแกนบิล AI'],
  ])('limit = %j shows %j "%s"', async (limit, series, value, caption) => {
    await TestBed.configureTestingModule({
      imports: [QuotaUsageComponent],
      providers: [
        provideRouter([]),
        {
          provide: UserSubscriptionsService,
          useValue: { getMySubscription: () => EMPTY, getMyQuotas: () => EMPTY, quotaUpdated$: EMPTY },
        },
      ],
    }).compileComponents();
    const component = TestBed.createComponent(QuotaUsageComponent).componentInstance;
    const host = document.createElement('div');
    host.id = 'aiRadialChart';
    document.body.appendChild(host);
    try {
      const { FakeApexCharts, created } = fakeApex();
      (component as any).renderAiChart(FakeApexCharts, aiQuotaDisplay(17, limit));
      expect(created).toHaveLength(1);
      const options = created[0];
      expect(options.series).toEqual(series);
      expect(options.plotOptions.radialBar.dataLabels.value.formatter()).toBe(value);
      expect(options.labels).toEqual([caption]);
    } finally {
      host.remove();
    }
  });
});
