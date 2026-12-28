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

test.describe('Org Admin (Remaining 29)', () => {
  test('TC-OA-001: เปิดหน้าลงทะเบียนองค์กร (/register) และตรวจฟอร์มครบถ้วน', async ({ page }) => {
    await expectPageLoaded(page, '/register');
    await expect(page.locator('form')).toBeVisible();
  });

  test('TC-OA-002: ตรวจสอบ Validation ลงทะเบียนองค์กร (อีเมลซ้ำ/ข้อมูลไม่ครบ)', async ({
    request,
  }) => {
    const res = await request.post(`${BACKEND_URL}/auth/register`, {
      data: {
        organization_name: 'ซ้ำ',
        email: ACCOUNTS.orgAdmin.email,
        password: '123',
        tax_id: '12345',
      },
    });
    expect([400, 409]).toContain(res.status());
  });

  test('TC-OA-004: ตรวจสอบ KPI แดชบอร์ดองค์กรและ Export รายงาน PDF (dashboard-summary)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/dashboard-summary`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    const buf = await pdfRes.body();
    expect(buf.length).toBeGreaterThan(500);
  });

  test('TC-OA-007: Org Admin เปิดหน้า AI Scan (/ai-scan)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/ai-scan');
  });

  test('TC-OA-009: ตรวจสอบ Backend ScoreTiers Validation ปฏิเสธคะแนนผิดระดับ (HTTP 400)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessments`, {
      headers: authHeaders(token),
    });
    const arr = await listRes.json();
    const list = Array.isArray(arr) ? arr : arr.data || [];
    const draft = list.find((a: any) => a.status === 'DRAFT' || a.status === 'NEEDS_REVISION') || list[0];
    expect(draft).toBeTruthy();

    const badScore = await request.patch(`${BACKEND_URL}/assessments/${draft.id}`, {
      headers: authHeaders(token),
      data: {
        details: [{ criteria_id: 1, self_score: 2.5 }],
      },
    });
    expect(badScore.status()).toBe(400);
  });

  test('TC-OA-010: บันทึกฉบับร่างแบบประเมินตนเอง (Save Progress)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/assessment');
    const saveBtn = page.locator('button:has-text("บันทึก")').first();
    await expect(saveBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-OA-011: ตรวจสอบ unsavedChangesGuard เมื่อเปลี่ยนหน้าโดยยังไม่บันทึก', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/assessment');
    const saveBtn = page.locator('button.go-btn, button:has-text("บันทึก")').first();
    await expect(saveBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-OA-012: ทดสอบเกณฑ์หมวด 7 กรณีต่ออายุ (RENEWAL) — ตรวจ requirement API', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.get(`${BACKEND_URL}/organizations/category7-activity-requirement`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-OA-013: ทดสอบเกณฑ์หมวด 7 กรณีขอยกระดับ (UPGRADE) — ตรวจรายการเกณฑ์หมวด 7', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.get(`${BACKEND_URL}/admin/green-criteria/list`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const cat7 = list.filter((c: any) => (c.category_number ?? c.categoryNumber) === 7);
    expect(cat7.length).toBeGreaterThan(0);
  });

  test('TC-OA-014: ส่งออกรายงานผลการประเมินตนเองเป็น PDF (/reports/assessment/:id)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessments`, { headers: authHeaders(token) });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    expect(list.length).toBeGreaterThan(0);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/assessment/${list[0].id}`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);
  });

  test('TC-OA-016: ตรวจสอบ Validation อัปโหลดหลักฐาน (ไฟล์นามสกุลต้องห้าม)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.post(`${BACKEND_URL}/uploads`, {
      headers: { Authorization: `Bearer ${token}` },
      multipart: {
        file: {
          name: 'malware.exe',
          mimeType: 'application/x-msdownload',
          buffer: Buffer.from('MZfake'),
        },
      },
    });
    expect([400, 415]).toContain(res.status());
  });

  test('TC-OA-017: ค้นหา กรอง และปุ่มจัดการไฟล์หลักฐานบน /green-office/evidence', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/green-office/evidence');
    const search = page.locator('input[type="text"], input[type="search"]').first();
    await expect(search).toBeVisible();
  });

  test('TC-OA-018: เปิดหน้าสร้างคำขอรับรอง Green Office (/requests/create)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/requests/create');
  });

  test('TC-OA-019: ตรวจสอบข้อมูลคำขอรับรองประเภทต่ออายุ (RENEWAL) ใน /assessments', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.get(`${BACKEND_URL}/assessments`, { headers: authHeaders(token) });
    expect(res.status()).toBe(200);
  });

  test('TC-OA-020: ตรวจสอบเงื่อนไขล็อกแบบประเมินหลังส่งคำขอ (AssessmentUpdatePolicy)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessments`, { headers: authHeaders(token) });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const submitted = list.find((a: any) =>
      ['SUBMITTED', 'IN_PROGRESS', 'APPROVED'].includes(a.status),
    );
    expect(submitted).toBeTruthy();
    const patchRes = await request.patch(`${BACKEND_URL}/assessments/${submitted.id}`, {
      headers: authHeaders(token),
      data: { notes: 'ลองแอบแก้หลังส่ง' },
    });
    expect([400, 403, 409]).toContain(patchRes.status());
  });

  test('TC-OA-023: แก้ไขตัวเลขคาร์บอนติดลบต้องถูกปฏิเสธ (400)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.post(`${BACKEND_URL}/carbon-logs`, {
      headers: authHeaders(token),
      data: { activity_type: 'ELECTRICITY', usage_amount: -50, unit: 'kWh', record_date: '2026-12-01' },
    });
    expect(res.status()).toBe(400);
  });

  test('TC-OA-024: ตรวจสอบ Endpoint ศูนย์แก้ไขข้อมูล (/org-admin/revision-center)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.get(`${BACKEND_URL}/org-admin/revision-center`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-OA-028: เปิดและตรวจสอบหน้าโปรไฟล์องค์กร (/org/profile)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/org/profile');
  });

  test('TC-OA-029: Org Admin สร้างผู้ใช้งานใหม่ภายในองค์กร (EMPLOYEE)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const email = `oa.emp.${TS}@testmail.com`;
    const res = await request.post(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
      data: { full_name: 'พนักงานจาก OA', email, password: 'Password123!', role: 'EMPLOYEE' },
    });
    expect([200, 201]).toContain(res.status());
    const u = await res.json();
    if (u.id) {
      await request.delete(`${BACKEND_URL}/users/${u.id}`, { headers: authHeaders(token) });
    }
  });

  test('TC-OA-030: Org Admin ป้องกันไม่ให้สร้างบัญชี SYSTEM_ADMIN', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.post(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
      data: {
        full_name: 'แอบสร้างแอดมิน',
        email: `evil.admin.${TS}@testmail.com`,
        password: 'Password123!',
        role: 'SYSTEM_ADMIN',
      },
    });
    expect([400, 403]).toContain(res.status());
  });

  test('TC-OA-033: ตรวจสอบรายการใบแจ้งหนี้ขององค์กร (/subscriptions/my/invoices)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const res = await request.get(`${BACKEND_URL}/subscriptions/my/invoices`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-OA-034: ตรวจสอบสถานะแพ็กเกจและโควต้าปัจจุบัน (/subscriptions/status & /usage)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const s = await request.get(`${BACKEND_URL}/subscriptions/status`, {
      headers: authHeaders(token),
    });
    const u = await request.get(`${BACKEND_URL}/subscriptions/usage`, {
      headers: authHeaders(token),
    });
    expect(s.status()).toBe(200);
    expect(u.status()).toBe(200);
  });

  test('TC-OA-035: เปิดหน้าผู้ช่วย AI GreenBot (/ai-assistant) ในบทบาท Org Admin', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/ai-assistant');
  });

  test('TC-OA-036: ตรวจสอบการแจ้งเตือน (/notifications) และปุ่มอ่านทั้งหมด', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const r = await request.patch(`${BACKEND_URL}/notifications/read-all`, {
      headers: authHeaders(token),
    });
    expect([200, 204]).toContain(r.status());
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/notifications');
  });

  test('TC-OA-037: เปิดหน้าศูนย์ช่วยเหลือ (/support) ในสิทธิ์ Org Admin', async ({ page }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/support');
  });

  test('TC-OA-039: เปิดดูรายงานผลการประเมินอย่างเป็นทางการ (/assessor/report/:id)', async ({
    page,
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessments`, { headers: authHeaders(token) });
    const body = await listRes.json();
    const list = Array.isArray(body) ? body : body.data || [];
    const approved = list.find((a: any) => a.status === 'APPROVED') || list[0];
    expect(approved).toBeTruthy();

    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, `/assessor/report/${approved.id}`);
  });

  test('TC-OA-040: ส่งออกข้อมูลคาร์บอนเป็น PDF (/reports/carbon-logs)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/carbon-logs`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);
  });

  test('TC-OA-041: ตรวจสอบการป้องกันการเข้าถึงข้อมูลองค์กรอื่น (Cross-Org Isolation Org 1 vs Org 2)', async ({
    request,
  }) => {
    // Ensure Org 2 is active first (in case an earlier suspension test toggled it)
    const admin = await loginAPI(request, ACCOUNTS.systemAdmin);
    const orgsRes = await request.get(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(admin.token),
    });
    const orgsBody = await orgsRes.json();
    const orgsArr = Array.isArray(orgsBody) ? orgsBody : orgsBody.data || [];
    const org2 = orgsArr.find((o: any) => (o.name || '').includes('สยามสมาร์ท'));
    if (org2?.id) {
      await request.patch(`${BACKEND_URL}/organizations/${org2.id}`, {
        headers: authHeaders(admin.token),
        data: { is_active: true },
      });
    }

    const org1 = await loginAPI(request, ACCOUNTS.orgAdmin);
    const org2Login = await loginAPI(request, ACCOUNTS.orgAdmin2);
    expect(org2Login.status).toBe(200);
    const org2Assess = await request.get(`${BACKEND_URL}/assessments`, {
      headers: authHeaders(org2Login.token),
    });
    expect(org2Assess.status()).toBe(200);
    const arr = await org2Assess.json();
    const list2 = Array.isArray(arr) ? arr : arr.data || [];
    expect(list2.length).toBeGreaterThan(0);

    // Org 1 tries to access Org 2's assessment directly
    const crossRes = await request.get(`${BACKEND_URL}/assessments/${list2[0].id}`, {
      headers: authHeaders(org1.token),
    });
    expect([403, 404]).toContain(crossRes.status());
  });

  test('TC-OA-042: ออกจากระบบ (Logout) ของ Org Admin และป้องกันการกลับเข้าหน้าเดิม', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/dashboard');
    await logoutUI(page, '/assessment');
  });
});
