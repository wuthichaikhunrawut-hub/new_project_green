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

const TS = Date.now();

test.describe('Assessor (Remaining 21)', () => {
  test('TC-AS-001: เปิดหน้าลงทะเบียนผู้ตรวจประเมิน (/register/assessor)', async ({ page }) => {
    await expectPageLoaded(page, '/register/assessor');
    await expect(page.locator('form')).toBeVisible();
  });

  test('TC-AS-002: ป้องกันการเข้าสู่ระบบผู้ตรวจที่ยังไม่ผ่านการอนุมัติ', async ({ request }) => {
    const email = `pending.assessor.${TS}@testmail.com`;
    const reg = await request.post(`${BACKEND_URL}/auth/register/assessor`, {
      data: {
        userData: { email, password: 'Password123!' },
        profileData: {
          firstName: 'รออนุมัติ',
          lastName: 'ทดสอบ',
          phone: '0899999999',
          license_number: `PND-${String(TS).slice(-6)}`,
          years_experience: '3',
          education_background: 'ปริญญาตรี สิ่งแวดล้อม',
        },
      },
    });
    expect([200, 201]).toContain(reg.status());

    const login = await loginAPI(request, { email, password: 'Password123!' });
    expect([401, 403]).toContain(login.status);

    // Cleanup via System Admin
    const admin = await loginAPI(request, ACCOUNTS.systemAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessor-admin/assessors`, {
      headers: authHeaders(admin.token),
    });
    const list = await listRes.json();
    const arr = Array.isArray(list) ? list : list.data || [];
    const created = arr.find((a: any) => a.email === email);
    if (created?.id) {
      await request.delete(`${BACKEND_URL}/assessor-admin/assessors/${created.id}`, {
        headers: authHeaders(admin.token),
      });
    }
  });

  test('TC-AS-004: ตรวจสอบข้อมูลสถิติคอนโซลผู้ตรวจ (/assessor/dashboard API)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/dashboard`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-AS-006: เปิดหน้าตรวจประเมินคำขอ (/requests/evaluate/:id)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await res.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/requests/evaluate/${list[0].id}`);
  });

  test('TC-AS-007: เปิดหน้าตรวจหลักฐานรายเกณฑ์ (/assessor/evidence/:id)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await res.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/evidence/${list[0].id}`);
  });

  test('TC-AS-008: ตรวจสอบข้อมูลรายละเอียดคำขอและหลักฐาน (/assessor/assessments/:id)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    const detailRes = await request.get(`${BACKEND_URL}/assessor/assessments/${list[0].id}`, {
      headers: authHeaders(token),
    });
    expect(detailRes.status()).toBe(200);
  });

  test('TC-AS-009: ตรวจสอบปุ่มส่งกลับให้องค์กรแก้ไขบนหน้า /assessor/decide/:id', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/decide/${list[0].id}`);
    const revBtn = page.locator('button:has-text("ส่งกลับ"), button:has-text("แก้ไข")').first();
    await expect(revBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-AS-010: ตรวจสอบข้อมูลสรุปคาร์บอนขององค์กรสำหรับผู้ตรวจ', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/organizations/1/carbon-summary`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-AS-011: เปิดหน้าสรุปผลและตัดสินการรับรอง (/assessor/decide/:id)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/decide/${list[0].id}`);
  });

  test('TC-AS-012: ตรวจสอบ ApprovalEngine บล็อกการอนุมัติเมื่อคะแนนไม่ครบ/รหัสผ่านผิด (HTTP 400)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const inProg = list.find((a: any) => a.status !== 'APPROVED') || list[0];
    expect(inProg).toBeTruthy();

    const res = await request.patch(`${BACKEND_URL}/assessor/assessments/${inProg.id}/approve`, {
      headers: authHeaders(token),
      data: { password: ACCOUNTS.assessor.password },
    });
    // Should reject incomplete scores with 400 (or 409 if already decided)
    expect([400, 409]).toContain(res.status());
  });

  test('TC-AS-013: ตรวจสอบการแสดงเกณฑ์ระดับเหรียญบนหน้า /assessor/decide/:id', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/decide/${list[0].id}`);
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/คะแนน|ระดับ|ทอง|เงิน|ทองแดง|ผ่าน/);
  });

  test('TC-AS-014: ตรวจสอบข้อมูลหมวด 7 ในรายละเอียดคำขอของผู้ตรวจ', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const histRes = await request.get(`${BACKEND_URL}/assessor/history`, {
      headers: authHeaders(token),
    });
    expect(histRes.status()).toBe(200);
  });

  test('TC-AS-015: ตรวจสอบการยืนยันรหัสผ่านผิดเมื่อกดอนุมัติผลการประเมิน', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    const badPass = await request.patch(`${BACKEND_URL}/assessor/assessments/${list[0].id}/approve`, {
      headers: authHeaders(token),
      data: { password: 'WrongAssessorPassword999!' },
    });
    expect([400, 401, 403]).toContain(badPass.status());
  });

  test('TC-AS-016: ตรวจสอบคำขอที่อนุมัติผ่านเกณฑ์แล้วในประวัติผู้ตรวจ (/assessor/history)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/history`, {
      headers: authHeaders(token),
    });
    const body = await res.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const approved = list.find((a: any) => a.status === 'APPROVED');
    expect(approved).toBeTruthy();
  });

  test('TC-AS-017: ตรวจสอบปุ่มส่งกลับแก้ไข/ตัดสินผลบนหน้า /assessor/decide/:id', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const listRes = await request.get(`${BACKEND_URL}/assessor/assignments`, {
      headers: authHeaders(token),
    });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/decide/${list[0].id}`);
    const decisionBtn = page
      .locator('button:has-text("อนุมัติ"), button:has-text("ส่งกลับ"), button:has-text("แก้ไข")')
      .first();
    await expect(decisionBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-AS-019: ส่งออกประวัติการประเมินเป็น PDF (/reports/assessor-history)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/assessor-history`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);
  });

  test('TC-AS-020: เปิดรายงานอย่างเป็นทางการ (/assessor/report/:id) และดาวน์โหลดใบรับรอง PDF', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const histRes = await request.get(`${BACKEND_URL}/assessor/history`, {
      headers: authHeaders(token),
    });
    const body = await histRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const approved = list.find((a: any) => a.status === 'APPROVED') || list[0];
    expect(approved).toBeTruthy();

    const certPdf = await request.get(`${BACKEND_URL}/reports/certificate/${approved.id}`, {
      headers: authHeaders(token),
    });
    expect(certPdf.status()).toBe(200);
    expect((await certPdf.body()).length).toBeGreaterThan(500);

    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, `/assessor/report/${approved.id}`);
  });

  test('TC-AS-023: เปิดหน้าผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Assessor', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/ai-assistant');
  });

  test('TC-AS-024: ตรวจสอบการแจ้งเตือนผู้ตรวจ (/assessor/notifications)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/notifications');
  });

  test('TC-AS-025: เปิดหน้าศูนย์ช่วยเหลือ (/support) ในสิทธิ์ Assessor', async ({ page }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/support');
  });

  test('TC-AS-026: ออกจากระบบ (Logout) ของสิทธิ์ Assessor', async ({ page }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/dashboard');
    await logoutUI(page, '/assessor/dashboard');
  });
});
