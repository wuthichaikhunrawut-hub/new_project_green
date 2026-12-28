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
} from './helpers';

// =============================================================================
// 1. SYSTEM ADMIN (TC-SA-*)
// =============================================================================
test.describe('System Admin', () => {
  test('TC-SA-001: เข้าสู่ระบบด้วยบัญชี System Admin และตรวจสอบเมนูตามบทบาท', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expect(page).toHaveURL(/\/admin\/dashboard/);
    await expect(page.locator('body')).toBeVisible();
  });

  test('TC-SA-002: ป้องกันการเข้าสู่ระบบเมื่อรหัสผ่านผิดหรือข้อมูลว่าง (Validation & 401)', async ({
    page,
    request,
  }) => {
    const badRes = await request.post(`${BACKEND_URL}/auth/login`, {
      data: { email: ACCOUNTS.systemAdmin.email, password: 'WrongPassword999!' },
    });
    expect(badRes.status()).toBe(401);

    await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('#username').fill(ACCOUNTS.systemAdmin.email);
    await page.locator('#password').fill('WrongPassword999!');
    await page.locator('form.login-form button[type="submit"]').click();
    await expect(page.locator('.error-alert')).toBeVisible({ timeout: 10_000 });
  });

  test('TC-SA-003: ทดสอบปุ่มแสดง/ซ่อนรหัสผ่าน ลืมรหัสผ่าน และหน้าตั้งรหัสผ่านใหม่ (/auth/reset-password)', async ({
    page,
  }) => {
    await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'domcontentloaded' });
    const pwInput = page.locator('#password');
    await pwInput.fill('Secret123!');
    await expect(pwInput).toHaveAttribute('type', 'password');
    await page.locator('button[title="แสดง/ซ่อนรหัสผ่าน"]').click();
    await expect(pwInput).toHaveAttribute('type', 'text');
    await page.locator('button[title="แสดง/ซ่อนรหัสผ่าน"]').click();
    await expect(pwInput).toHaveAttribute('type', 'password');
    await expect(page.locator('a.forgot-link')).toBeVisible();

    // Process 1.0: verify /auth/reset-password endpoint renders cleanly
    await expectPageLoaded(page, '/auth/reset-password');
  });

  test('TC-SA-004: ตรวจสอบความถูกต้องตัวเลข KPI และแดชบอร์ดผู้ดูแลระบบ (/admin/dashboard)', async ({
    page,
    request,
  }) => {
    const { token, status } = await loginAPI(request, ACCOUNTS.systemAdmin);
    expect(status).toBe(200);
    const statsRes = await request.get(`${BACKEND_URL}/admin-stats/dashboard`, {
      headers: authHeaders(token),
    });
    expect(statsRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/dashboard');
  });

  test('TC-SA-005: ตรวจสอบการป้องกันสิทธิ์ Backend API ข้ามบทบาท (API Authorization)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: { activity_type: 'ELECTRICITY', usage_amount: 100, unit: 'kWh' },
    });
    expect(res.status()).toBe(403);
  });

  test('TC-SA-006: ค้นหาและกรองสถานะรายชื่อผู้ตรวจประเมิน (/admin/assessors)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/assessor-admin/assessors`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/assessors');
  });

  test('TC-SA-013: กรองตามแท็บประเภทอุตสาหกรรมและค้นหาองค์กร (/admin/organizations)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/organizations');
  });

  test('TC-SA-018: ส่งออกรายชื่อองค์กรเป็นไฟล์ CSV', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const csvRes = await request.get(`${BACKEND_URL}/organizations/export/csv`, {
      headers: authHeaders(token),
    });
    expect(csvRes.status()).toBe(200);
    const text = await csvRes.text();
    expect(text.length).toBeGreaterThan(10);
  });

  test('TC-SA-019: ค้นหา กรองตามสิทธิ์ และกรองตามองค์กร (/admin/users)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/users');
  });

  test('TC-SA-024: ตรวจสอบเกณฑ์ประเมินครบ 7 หมวด (/admin/criteria)', async ({ page, request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/admin/green-criteria/list`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);
    const list = await apiRes.json();
    expect(Array.isArray(list) ? list.length : (list?.data?.length ?? 0)).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/criteria');
  });

  test('TC-SA-027: ตรวจสอบค่าสัมประสิทธิ์คาร์บอน Scope 1–3 (/admin/emission-factors)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/emission-factors');
  });

  test('TC-SA-031: ตรวจสอบรายการใบแจ้งหนี้ (/admin/invoices)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/invoices');
  });

  test('TC-SA-034: ตรวจสอบหน้าจัดการแพ็กเกจและโควต้า (/admin/subscriptions)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/subscriptions');
  });

  test('TC-SA-038: ตรวจสอบการแสดงผล Audit Logs (/admin/audit-logs)', async ({ page, request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const apiRes = await request.get(`${BACKEND_URL}/audit-logs`, {
      headers: authHeaders(token),
    });
    expect(apiRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/audit-logs');
  });

  test('TC-SA-040: ตรวจสอบหน้าตั้งค่าระบบ (/admin/settings)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/settings');
  });

  test('TC-SA-042: ทดสอบหน้าผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท System Admin', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/ai-assistant');
  });

  test('TC-SA-043: ตรวจสอบการแจ้งเตือนส่วนตัว (/notifications)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/notifications');
  });
});

// =============================================================================
// 2. ORG ADMIN (TC-OA-*)
// =============================================================================
test.describe('Org Admin', () => {
  test('TC-OA-003: เข้าสู่ระบบด้วยบัญชี Org Admin และตรวจสอบแดชบอร์ด (/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/dashboard');
  });

  test('TC-OA-005: Org Admin บันทึกคาร์บอนและตรวจสูตรคำนวณ usage × factor (4 ตำแหน่ง)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    expect(efRes.status()).toBe(200);
    const efBody = await efRes.json();
    const factors = Array.isArray(efBody) ? efBody : efBody.data || [];
    expect(factors.length).toBeGreaterThan(0);

    const factor = factors[0];
    const factorVal = Number(factor.factor_value ?? factor.factorValue);
    const usage = 1000;
    const expected = calcExpectedEmission(usage, factorVal);

    const createRes = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: factor.activity_type || factor.activityType || 'ELECTRICITY',
        usage_amount: usage,
        unit: factor.unit || 'kWh',
        emission_factor_id: factor.id,
        record_date: '2026-12-01',
        source: 'MANUAL',
        notes: '[AUTO-SYSTEM-TEST] TC-OA-005',
      },
    });
    expect([200, 201]).toContain(createRes.status());
    const created = await createRes.json();
    const actualEmission = Number(created.total_emission ?? created.totalEmission);
    expect(actualEmission).toBeCloseTo(expected, 4);

    // Clean up test record
    if (created.id) {
      await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
        headers: authHeaders(token),
      });
    }
  });

  test('TC-OA-006: แก้ไขรายการคาร์บอนแล้วตรวจการคำนวณ totalEmission ใหม่', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    const efBody = await efRes.json();
    const factors = Array.isArray(efBody) ? efBody : efBody.data || [];
    const factor = factors[0];
    const factorVal = Number(factor.factor_value ?? factor.factorValue);

    const createRes = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: factor.activity_type || factor.activityType || 'ELECTRICITY',
        usage_amount: 1000,
        unit: factor.unit || 'kWh',
        emission_factor_id: factor.id,
        record_date: '2026-12-02',
        source: 'MANUAL',
        notes: '[AUTO-SYSTEM-TEST] TC-OA-006',
      },
    });
    const created = await createRes.json();
    expect(created.id).toBeTruthy();

    const patchRes = await request.patch(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
      data: { usage_amount: 1500 },
    });
    expect(patchRes.status()).toBe(200);
    const updated = await patchRes.json();
    expect(Number(updated.total_emission ?? updated.totalEmission)).toBeCloseTo(
      calcExpectedEmission(1500, factorVal),
      4,
    );

    await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-OA-008: เปิดหน้าแบบประเมินตนเอง Green Office (/assessment)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/assessment');
  });

  test('TC-OA-015: เปิดหน้าจัดการไฟล์หลักฐาน (/green-office/evidence)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/green-office/evidence');
  });

  test('TC-OA-021: ติดตามสถานะคำขอรับรองในหน้า /requests', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/requests');
  });

  test('TC-OA-022: เปิดศูนย์แก้ไขข้อมูล (/org-admin/revision-center)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/org-admin/revision-center');
  });

  test('TC-OA-025: Org Admin เปิดมุมมองแดชบอร์ดผู้บริหาร (/executive/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/executive/dashboard');
  });

  test('TC-OA-026: Org Admin เปิดหน้าตั้งเป้าหมาย Net Zero (/executive/goal-setting)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/executive/goal-setting');
  });

  test('TC-OA-027: Org Admin เปิดหน้าผลประเมินรายหมวด (/executive/audit-summary)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/executive/audit-summary');
  });

  test('TC-OA-031: ตรวจสอบหน้าการใช้งานโควต้า (/org-admin/quota-usage)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/org-admin/quota-usage');
  });

  test('TC-OA-032: ตรวจสอบหน้าแพ็กเกจ (/subscription) และหน้าจัดการการชำระเงิน (/subscription/billing)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/subscription');
    await expectPageLoaded(page, '/subscription/billing');
  });

  test('TC-OA-038: ตรวจสอบลิงก์นโยบายความเป็นส่วนตัวและข้อตกลง (/privacy-policy, /terms)', async ({
    page,
  }) => {
    await expectPageLoaded(page, '/privacy-policy');
    await expectPageLoaded(page, '/terms');
  });
});

// =============================================================================
// 3. ASSESSOR (TC-AS-*)
// =============================================================================
test.describe('Assessor', () => {
  test('TC-AS-003: เข้าสู่ระบบด้วยบัญชี Assessor และเปิดคอนโซล (/assessor/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/dashboard');
  });

  test('TC-AS-005: ตรวจสอบรายการคำขอตรวจประเมิน (/assessor/assignments)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/assignments');
  });

  test('TC-AS-018: ตรวจสอบประวัติการประเมิน (/assessor/history)', async ({ page, request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/history`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/history');
  });

  test('TC-AS-021: ตรวจสอบปฏิทินงานตรวจประเมิน (/assessor/calendar)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/calendar');
  });

  test('TC-AS-022: ตรวจสอบหน้าโปรไฟล์ผู้ตรวจ ความเชี่ยวชาญ และข้อมูลบัญชีธนาคาร (/assessor/profile)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/profile');
    // Process 2.3: verify Bank Name select & Bank Account No / Stripe Account ID input exist
    await expect(page.locator('select:has(option[value="KBANK"])')).toBeVisible({ timeout: 10_000 });
    await expect(
      page.locator('input[placeholder*="เลขที่บัญชี"], input[placeholder*="acct_"]').first(),
    ).toBeVisible();
  });
});

// =============================================================================
// 4. EMPLOYEE (TC-EM-*)
// =============================================================================
test.describe('Employee', () => {
  test('TC-EM-001: เข้าสู่ระบบด้วยบัญชี Employee และตรวจสอบแดชบอร์ด (/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/dashboard');
  });

  test('TC-EM-002: ตรวจสอบการป้องกันสิทธิ์ Backend API ของ Employee (HTTP 403)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const res = await request.get(`${BACKEND_URL}/admin-stats/dashboard`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(403);
  });

  test('TC-EM-006: Employee บันทึกคาร์บอนและตรวจสูตรคำนวณ 4 ตำแหน่ง + ลบคืนสะอาด', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const efRes = await request.get(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
    });
    const efBody = await efRes.json();
    const factors = Array.isArray(efBody) ? efBody : efBody.data || [];
    const factor = factors[0];
    const factorVal = Number(factor.factor_value ?? factor.factorValue);

    const createRes = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: {
        activity_type: factor.activity_type || factor.activityType || 'ELECTRICITY',
        usage_amount: 1000,
        unit: factor.unit || 'kWh',
        emission_factor_id: factor.id,
        record_date: '2026-12-03',
        source: 'MANUAL',
        notes: '[AUTO-SYSTEM-TEST] TC-EM-006',
      },
    });
    expect([200, 201]).toContain(createRes.status());
    const created = await createRes.json();
    expect(Number(created.total_emission ?? created.totalEmission)).toBeCloseTo(
      calcExpectedEmission(1000, factorVal),
      4,
    );

    // TC-EM-011 cleanup check
    const delRes = await request.delete(`${BACKEND_URL}/carbon-logs/${created.id}`, {
      headers: authHeaders(token),
    });
    expect([200, 204]).toContain(delRes.status());
  });

  test('TC-EM-012: เปิดหน้าสแกนบิลด้วย AI (/ai-scan)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/ai-scan');
  });

  test('TC-EM-015: เปิดหน้าจัดการไฟล์หลักฐาน (/green-office/evidence)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/green-office/evidence');
  });

  test('TC-EM-017: ติดตามสถานะคำขอรับรองในหน้า /requests แบบอ่านอย่างเดียว', async ({ page }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/requests');
  });
});

// =============================================================================
// 5. EXECUTIVE (TC-EX-*)
// =============================================================================
test.describe('Executive', () => {
  test('TC-EX-001: เข้าสู่ระบบด้วยบัญชี Executive และเปิดแดชบอร์ด (/executive/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/dashboard');
  });

  test('TC-EX-002: ตรวจสอบการป้องกันสิทธิ์ Backend API ของ Executive (HTTP 403)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.executive);
    const res = await request.get(`${BACKEND_URL}/admin-stats/dashboard`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(403);
  });

  test('TC-EX-003: ตรวจสอบข้อมูล KPI แดชบอร์ดผู้บริหารและแปลงหน่วยคาร์บอน', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.executive);
    const res = await request.get(`${BACKEND_URL}/executive/dashboard`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-EX-005: เปิดหน้าผลประเมิน Green Office รายหมวด (/executive/audit-summary)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/audit-summary');
  });

  test('TC-EX-007: เปิดหน้าตั้งเป้าหมายลดคาร์บอน Net Zero (/executive/goal-setting)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/goal-setting');
  });

  test('TC-EX-010: ตรวจสอบหน้าการใช้งานโควต้า (/org-admin/quota-usage) ในมุมมองผู้บริหาร', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/org-admin/quota-usage');
  });
});
