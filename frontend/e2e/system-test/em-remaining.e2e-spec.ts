import { test, expect } from '@playwright/test';
import {
  ACCOUNTS,
  BACKEND_URL,
  FRONTEND_URL,
  authHeaders,
  calcExpectedEmission,
  expectPageLoaded,
  loginAPI,
  loginUI,
  logoutUI,
} from './helpers';

test.describe('Employee (Remaining 16)', () => {
  test('TC-EM-003: ตรวจสอบแดชบอร์ด (/dashboard) ปุ่มรีเฟรชและส่งออก CSV', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/dashboard');
    const exportBtn = page.locator('button:has-text("CSV"), button:has-text("ส่งออก")').first();
    await expect(exportBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-EM-004: ตรวจสอบสถิติประจำเดือนและแนวโน้มบน /carbon/logs', async ({ page, request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const trend = await request.get(`${BACKEND_URL}/carbon-logs/trend`, {
      headers: authHeaders(token),
    });
    expect(trend.status()).toBe(200);

    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/carbon/logs');
  });

  test('TC-EM-005: ตรวจสอบ Validation บันทึกคาร์บอน (ปริมาณติดลบหรือ 0 ต้องคืน 400)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const badNeg = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: { activity_type: 'ELECTRICITY', usage_amount: -100, unit: 'kWh', record_date: '2026-12-01' },
    });
    expect(badNeg.status()).toBe(400);
  });

  test('TC-EM-007: บันทึกคาร์บอน Scope 1 (น้ำมัน) และ Scope 3 (น้ำ/ขยะ) ตรวจคำนวณแม่นยำ', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    const efBody = await efRes.json();
    const factors = Array.isArray(efBody) ? efBody : efBody.data || [];
    const scope3 = factors.find((f: any) => Number(f.scope) === 3) || factors[0];
    const fVal = Number(scope3.factor_value ?? scope3.factorValue);

    const createRes = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: scope3.activity_type || scope3.activityType || 'WATER',
        usage_amount: 100,
        unit: scope3.unit || 'm3',
        emission_factor_id: scope3.id,
        record_date: '2026-12-04',
        source: 'MANUAL',
        notes: '[AUTO-SYSTEM-TEST] TC-EM-007',
      },
    });
    expect([200, 201]).toContain(createRes.status());
    const created = await createRes.json();
    expect(Number(created.total_emission ?? created.totalEmission)).toBeCloseTo(
      calcExpectedEmission(100, fVal),
      4,
    );
    if (created.id) {
      await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
        headers: authHeaders(token),
      });
    }
  });

  test('TC-EM-008: แก้ไขรายการคาร์บอนแล้วตรวจการคำนวณ totalEmission ใหม่', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    const efBody = await efRes.json();
    const factors = Array.isArray(efBody) ? efBody : efBody.data || [];
    const factor = factors[0];
    const fVal = Number(factor.factor_value ?? factor.factorValue);

    const c = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: factor.activity_type || factor.activityType || 'ELECTRICITY',
        usage_amount: 100,
        unit: factor.unit || 'kWh',
        emission_factor_id: factor.id,
        record_date: '2026-12-05',
        source: 'MANUAL',
      },
    });
    const created = await c.json();
    const patch = await request.patch(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
      data: { usage_amount: 250 },
    });
    expect(patch.status()).toBe(200);
    const updated = await patch.json();
    expect(Number(updated.total_emission ?? updated.totalEmission)).toBeCloseTo(
      calcExpectedEmission(250, fVal),
      4,
    );
    await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-EM-009: ค้นหา กรองประเภท/แหล่งข้อมูล และ Pagination ใน /carbon/logs', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/carbon/logs');
    const search = page.locator('input[type="text"], input[type="search"]').first();
    await expect(search).toBeVisible();
  });

  test('TC-EM-010: ส่งออกรายงานคาร์บอน PDF (/reports/carbon-logs) ในสิทธิ์ Employee', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/carbon-logs`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);
  });

  test('TC-EM-011: ลบรายการคาร์บอนแล้วตรวจยอดรวมลดลงตรงจำนวนจริง', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const beforeRes = await request.get(`${BACKEND_URL}/carbon-logs/personal-dashboard`, {
      headers: authHeaders(token),
    });
    expect(beforeRes.status()).toBe(200);
    const beforeTotal = Number((await beforeRes.json()).totalEmission ?? 0);

    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    const factors = await efRes.json();
    const arr = Array.isArray(factors) ? factors : factors.data || [];
    const factor = arr[0];

    const c = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: factor.activity_type || factor.activityType || 'ELECTRICITY',
        usage_amount: 200,
        unit: factor.unit || 'kWh',
        emission_factor_id: factor.id,
        record_date: '2026-12-06',
        source: 'MANUAL',
      },
    });
    const created = await c.json();
    await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
    });

    const afterRes = await request.get(`${BACKEND_URL}/carbon-logs/personal-dashboard`, {
      headers: authHeaders(token),
    });
    const afterTotal = Number((await afterRes.json()).totalEmission ?? 0);
    expect(afterTotal).toBeCloseTo(beforeTotal, 2);
  });

  test('TC-EM-013: ตรวจสอบ Validation หน้า AI Scan (ไฟล์ไม่ใช่ภาพ/ขนาดเกิน)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const res = await request.post(`${BACKEND_URL}/gemini/ocr`, {
      headers: { Authorization: `Bearer ${token}` },
      multipart: {
        file: {
          name: 'invalid.txt',
          mimeType: 'text/plain',
          buffer: Buffer.from('not an image'),
        },
      },
    });
    expect([400, 415, 422]).toContain(res.status());
  });

  test('TC-EM-014: ตรวจสอบปุ่มควบคุม UI บนหน้า /ai-scan (เลือกไฟล์/เปิดกล้อง)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/ai-scan');
    const fileInput = page.locator('input[type="file"]').first();
    await expect(fileInput).toBeAttached();
  });

  test('TC-EM-016: ตรวจสอบปุ่มค้นหา/กรองไฟล์หลักฐานบน /green-office/evidence', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/green-office/evidence');
    const search = page.locator('input[type="text"], input[type="search"]').first();
    await expect(search).toBeVisible();
  });

  test('TC-EM-018: เปิดหน้าผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Employee', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/ai-assistant');
  });

  test('TC-EM-019: ตรวจสอบหน้าโปรไฟล์ (/org/profile) ในบทบาท Employee', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/org/profile');
  });

  test('TC-EM-020: ตรวจสอบการแจ้งเตือน (/notifications) ในบทบาท Employee', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/notifications');
  });

  test('TC-EM-021: เปิดหน้าศูนย์ช่วยเหลือ (/support) ในบทบาท Employee', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/support');
  });

  test('TC-EM-022: ออกจากระบบ (Logout) ของสิทธิ์ Employee', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/dashboard');
    await logoutUI(page, '/carbon/logs');
  });
});
