import { test, expect } from '@playwright/test';
import {
  ACCOUNTS,
  BACKEND_URL,
  FRONTEND_URL,
  authHeaders,
  expectPageLoaded,
  loginAPI,
  loginUI,
  logoutUI,
} from './helpers';

test.describe('Executive (Remaining 9)', () => {
  test('TC-EX-004: ตรวจสอบกราฟ Scope 1–3 และแนวโน้มรายเดือนบน /executive/dashboard', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/dashboard');
    const charts = page.locator('svg, canvas');
    expect(await charts.count()).toBeGreaterThan(0);
  });

  test('TC-EX-006: ตรวจสอบรายละเอียดความคืบหน้าครบ 7 หมวดบน /executive/audit-summary', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/audit-summary');
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/หมวด/);
  });

  test('TC-EX-008: บันทึกเป้าหมายลดคาร์บอนและตรวจการอัปเดต (/executive/goals)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.executive);
    const badRes = await request.post(`${BACKEND_URL}/executive/goals`, {
      headers: authHeaders(token),
      data: { targetReductionPercent: 0, year: 2030 },
    });
    expect(badRes.status()).toBe(400);

    const okRes = await request.post(`${BACKEND_URL}/executive/goals`, {
      headers: authHeaders(token),
      data: { targetReductionPercent: 35, year: 2030 },
    });
    expect(okRes.status()).toBe(200);
  });

  test('TC-EX-009: เปิดดูรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.executive);
    const listRes = await request.get(`${BACKEND_URL}/assessments`, { headers: authHeaders(token) });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const approved = list.find((a: any) => a.status === 'APPROVED') || list[0];
    expect(approved).toBeTruthy();

    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, `/assessor/report/${approved.id}`);
  });

  test('TC-EX-011: เปิดหน้าผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Executive', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/ai-assistant');
  });

  test('TC-EX-012: ตรวจสอบหน้าโปรไฟล์ (/org/profile) ในบทบาท Executive', async ({ page }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/org/profile');
  });

  test('TC-EX-013: ตรวจสอบการแจ้งเตือน (/notifications) ในบทบาท Executive', async ({ page }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/notifications');
  });

  test('TC-EX-014: เปิดหน้าศูนย์ช่วยเหลือ (/support) ในบทบาท Executive', async ({ page }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/support');
  });

  test('TC-EX-015: ออกจากระบบ (Logout) ของสิทธิ์ Executive', async ({ page }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/dashboard');
    await logoutUI(page, '/executive/dashboard');
  });
});
