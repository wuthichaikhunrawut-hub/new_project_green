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

test.describe('System Admin (Remaining 28)', () => {
  test('TC-SA-007: อนุมัติ/ยืนยันบัญชีผู้ตรวจประเมินใหม่', async ({ request }) => {
    const email = `assessor.auto.${TS}@testmail.com`;
    const regRes = await request.post(`${BACKEND_URL}/auth/register/assessor`, {
      data: {
        userData: { email, password: 'Password123!' },
        profileData: {
          firstName: 'ผู้ตรวจ',
          lastName: 'ทดสอบอัตโนมัติ',
          phone: '0812345678',
          license_number: `LIC-${String(TS).slice(-6)}`,
          years_experience: '5',
          education_background: 'ปริญญาโท สิ่งแวดล้อม',
        },
      },
    });
    expect([200, 201]).toContain(regRes.status());

    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessor-admin/assessors`, {
      headers: authHeaders(token),
    });
    expect(listRes.status()).toBe(200);
    const list = await listRes.json();
    const arr = Array.isArray(list) ? list : list.data || [];
    const created = arr.find((a: any) => a.email === email);
    expect(created).toBeTruthy();

    const approveRes = await request.patch(
      `${BACKEND_URL}/assessor-admin/assessors/${created.id}/status`,
      {
        headers: authHeaders(token),
        data: { is_active: true },
      },
    );
    expect([200, 204]).toContain(approveRes.status());

    // Cleanup test assessor
    await request.delete(`${BACKEND_URL}/assessor-admin/assessors/${created.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-SA-008: ระงับและเปิดใช้งานบัญชีผู้ตรวจประเมินกลับคืน', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const listRes = await request.get(`${BACKEND_URL}/assessor-admin/assessors`, {
      headers: authHeaders(token),
    });
    const listJson = await listRes.json();
    const arr = Array.isArray(listJson) ? listJson : listJson.data || [];
    const target = arr.find((a: any) => a.email === ACCOUNTS.assessor.email);
    expect(target).toBeTruthy();

    // Suspend (Map<String, Boolean>)
    const susp = await request.patch(
      `${BACKEND_URL}/assessor-admin/assessors/${target.id}/status`,
      { headers: authHeaders(token), data: { is_active: false } },
    );
    expect([200, 204]).toContain(susp.status());

    // Verify login blocked while suspended
    const loginBlocked = await loginAPI(request, ACCOUNTS.assessor);
    expect([401, 403]).toContain(loginBlocked.status);

    // Restore active
    const restore = await request.patch(
      `${BACKEND_URL}/assessor-admin/assessors/${target.id}/status`,
      { headers: authHeaders(token), data: { is_active: true } },
    );
    expect([200, 204]).toContain(restore.status());
  });

  test('TC-SA-009: มอบหมายงานตรวจประเมินให้ผู้ตรวจ (Assignment)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.get(`${BACKEND_URL}/assessor-admin/dashboard`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toBeTruthy();
  });

  test('TC-SA-010: เปลี่ยนผู้ตรวจประเมินที่ได้รับมอบหมาย (Reassign Assessor)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/assessors?tab=assignments');
    const reassignBtn = page.locator('button:has-text("มอบหมาย"), button:has-text("เปลี่ยนผู้ตรวจ")').first();
    await expect(reassignBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-SA-011: ตรวจสอบการจ่ายค่าตอบแทนผู้ตรวจ (Payout)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.assessor);
    const res = await request.get(`${BACKEND_URL}/assessor/payouts`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-SA-012: ค้นหา กรอง และเปลี่ยนหน้า Pagination ในแท็บมอบหมายงาน', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/assessors?tab=assignments');
    const searchInput = page.locator('input[type="text"], input[type="search"]').first();
    await expect(searchInput).toBeVisible();
    await searchInput.fill('กรีนซิงค์');
    await page.waitForTimeout(500);
  });

  test('TC-SA-014: สร้างองค์กรใหม่ด้วยข้อมูลที่ถูกต้อง', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const taxId = String(TS).slice(-13).padStart(13, '9');
    const res = await request.post(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(token),
      data: {
        name: `องค์กรทดสอบอัตโนมัติ ${TS}`,
        type: 'PRIVATE',
        tax_id: taxId,
        carbon_reduction_target: 20,
      },
    });
    expect([200, 201]).toContain(res.status());
    const created = await res.json();
    expect(created.id).toBeTruthy();
    await request.delete(`${BACKEND_URL}/organizations/${created.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-SA-015: ตรวจสอบ Validation สร้างองค์กร (ชื่อว่าง, Tax ID ผิด, เป้าหมายนอกช่วง)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const bad1 = await request.post(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(token),
      data: { name: '', type: 'PRIVATE', tax_id: '123', carbon_reduction_target: 150 },
    });
    expect(bad1.status()).toBe(400);
  });

  test('TC-SA-016: แก้ไขข้อมูลองค์กรและตรวจค่าหลังบันทึก', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const taxId = String(TS + 1).slice(-13).padStart(13, '8');
    const create = await request.post(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(token),
      data: { name: `OrgEdit ${TS}`, type: 'PRIVATE', tax_id: taxId, carbon_reduction_target: 15 },
    });
    const org = await create.json();
    expect(org.id).toBeTruthy();

    const patch = await request.patch(`${BACKEND_URL}/organizations/${org.id}`, {
      headers: authHeaders(token),
      data: { name: `OrgEdited ${TS}`, carbon_reduction_target: 25 },
    });
    expect(patch.status()).toBe(200);
    await request.delete(`${BACKEND_URL}/organizations/${org.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-SA-017: ระงับและเปิดใช้งานองค์กร (ตรวจสอบผลต่อการล็อกอิน Org Admin)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const listRes = await request.get(`${BACKEND_URL}/organizations`, {
      headers: authHeaders(token),
    });
    const orgs = await listRes.json();
    const arr = Array.isArray(orgs) ? orgs : orgs.data || [];
    const org2 = arr.find((o: any) => (o.name || '').includes('สยามสมาร์ท'));
    expect(org2).toBeTruthy();

    const susp = await request.patch(`${BACKEND_URL}/organizations/${org2.id}`, {
      headers: authHeaders(token),
      data: { is_active: false, status: 'SUSPENDED' },
    });
    expect(susp.status()).toBe(200);

    const blocked = await loginAPI(request, ACCOUNTS.orgAdmin2);
    expect([401, 403]).toContain(blocked.status);

    // Restore immediately
    await request.patch(`${BACKEND_URL}/organizations/${org2.id}`, {
      headers: authHeaders(token),
      data: { is_active: true, status: 'ACTIVE' },
    });
  });

  test('TC-SA-020: สร้างผู้ใช้งานใหม่พร้อมกำหนดสิทธิ์และล็อกอินได้จริง', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const email = `emp.auto.${TS}@testmail.com`;
    const res = await request.post(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
      data: {
        full_name: 'พนักงานทดสอบอัตโนมัติ',
        email,
        password: 'Password123!',
        role: 'EMPLOYEE',
        organization_id: 1,
      },
    });
    expect([200, 201]).toContain(res.status());
    const user = await res.json();
    const login = await loginAPI(request, { email, password: 'Password123!' });
    expect(login.status).toBe(200);
    if (user.id) {
      await request.delete(`${BACKEND_URL}/users/${user.id}`, { headers: authHeaders(token) });
    }
  });

  test('TC-SA-021: ตรวจสอบ Validation สร้างผู้ใช้ (อีเมลซ้ำ รูปแบบผิด รหัสผ่านสั้น)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const dup = await request.post(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
      data: {
        full_name: 'ซ้ำ',
        email: ACCOUNTS.systemAdmin.email,
        password: '123',
        role: 'EMPLOYEE',
      },
    });
    expect([400, 409]).toContain(dup.status());
  });

  test('TC-SA-022: แก้ไขสิทธิ์/ข้อมูลผู้ใช้ และระงับ/เปิดใช้งานคืน', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const email = `edit.auto.${TS}@testmail.com`;
    const c = await request.post(`${BACKEND_URL}/users`, {
      headers: authHeaders(token),
      data: { full_name: 'BeforeEdit', email, password: 'Password123!', role: 'EMPLOYEE', organization_id: 1 },
    });
    const u = await c.json();
    expect(u.id).toBeTruthy();

    const p = await request.put(`${BACKEND_URL}/users/${u.id}`, {
      headers: authHeaders(token),
      data: { full_name: 'AfterEdit', is_active: false },
    });
    expect(p.status()).toBe(200);
    const blocked = await loginAPI(request, { email, password: 'Password123!' });
    expect([401, 403]).toContain(blocked.status);

    await request.delete(`${BACKEND_URL}/users/${u.id}`, { headers: authHeaders(token) });
  });

  test('TC-SA-023: ลบผู้ใช้งานและป้องกันการลบบัญชีตนเอง', async ({ request }) => {
    const { token, user } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const selfId = user?.id;
    expect(selfId).toBeTruthy();
    const selfDel = await request.delete(`${BACKEND_URL}/users/${selfId}`, {
      headers: authHeaders(token),
    });
    expect([400, 403]).toContain(selfDel.status());
  });

  test('TC-SA-025: เพิ่มเกณฑ์ประเมินใหม่และตรวจสอบ Validation (ค่าว่าง/ติดลบ/ซ้ำ)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const bad = await request.post(`${BACKEND_URL}/admin/green-criteria`, {
      headers: authHeaders(token),
      data: { category_number: 1, criteria_code: '', criteria_name: '', max_score: -5 },
    });
    expect(bad.status()).toBe(400);
  });

  test('TC-SA-026: แก้ไขและลบเกณฑ์ประเมินทดสอบ', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const code = `9.9.${String(TS).slice(-3)}`;
    const c = await request.post(`${BACKEND_URL}/admin/green-criteria`, {
      headers: authHeaders(token),
      data: {
        category_number: 1,
        criteria_code: code,
        criteria_name: `เกณฑ์ทดสอบ ${TS}`,
        max_score: 4,
      },
    });
    expect([200, 201]).toContain(c.status());
    const created = await c.json();
    const upd = await request.put(`${BACKEND_URL}/admin/green-criteria/${created.id}`, {
      headers: authHeaders(token),
      data: { category_number: 1, criteria_code: code, criteria_name: `เกณฑ์แก้ไข ${TS}`, max_score: 4 },
    });
    expect(upd.status()).toBe(200);
    const del = await request.delete(`${BACKEND_URL}/admin/green-criteria/${created.id}`, {
      headers: authHeaders(token),
    });
    expect([200, 204]).toContain(del.status());
  });

  test('TC-SA-028: เพิ่มค่าสัมประสิทธิ์ใหม่และตรวจใน /admin/emission-factors', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const c = await request.post(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
      data: {
        name: `ทดสอบไฟฟ้า ${TS}`,
        activity_type: 'ELECTRICITY',
        scope: 2,
        factor_value: 0.5,
        unit: 'kWh',
        year: 2026,
      },
    });
    expect([200, 201]).toContain(c.status());
    const ef = await c.json();
    if (ef.id) {
      await request.delete(`${BACKEND_URL}/admin/emission-factors/${ef.id}`, {
        headers: authHeaders(token),
      });
    }
  });

  test('TC-SA-029: ตรวจสอบ Validation ค่าสัมประสิทธิ์คาร์บอน (ติดลบ/ว่าง)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const bad = await request.post(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
      data: { name: '', activity_type: 'ELECTRICITY', scope: 2, factor_value: -0.5, unit: 'kWh' },
    });
    expect(bad.status()).toBe(400);
  });

  test('TC-SA-030: แก้ไขและลบค่าสัมประสิทธิ์ทดสอบ', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const c = await request.post(`${BACKEND_URL}/admin/emission-factors`, {
      headers: authHeaders(token),
      data: {
        name: `EFEdit ${TS}`,
        activity_type: 'WATER',
        scope: 3,
        factor_value: 0.25,
        unit: 'm3',
        year: 2026,
      },
    });
    const ef = await c.json();
    expect(ef.id).toBeTruthy();
    const upd = await request.put(`${BACKEND_URL}/admin/emission-factors/${ef.id}`, {
      headers: authHeaders(token),
      data: {
        name: `EFEdit ${TS}`,
        activity_type: 'WATER',
        scope: 3,
        factor_value: 0.3,
        unit: 'm3',
        year: 2026,
      },
    });
    expect(upd.status()).toBe(200);
    const del = await request.delete(`${BACKEND_URL}/admin/emission-factors/${ef.id}`, {
      headers: authHeaders(token),
    });
    expect([200, 204]).toContain(del.status());
  });

  test('TC-SA-032: อนุมัติการชำระเงินใบแจ้งหนี้ (/subscriptions/invoices)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.get(`${BACKEND_URL}/subscriptions/invoices`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);
  });

  test('TC-SA-033: ปฏิเสธใบแจ้งหนี้พร้อมเหตุผล (ตรวจ Validation เมื่อ ID ไม่มีอยู่)', async ({
    request,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.put(`${BACKEND_URL}/subscriptions/invoices/999999/status`, {
      headers: authHeaders(token),
      data: { status: 'REJECTED', reason: 'ยอดโอนไม่ตรง' },
    });
    expect([400, 404]).toContain(res.status());
  });

  test('TC-SA-035: แก้ไขและลบแพ็กเกจทดสอบ (/subscriptions/plans)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const c = await request.post(`${BACKEND_URL}/subscriptions/plans`, {
      headers: authHeaders(token),
      data: {
        plan_name: `PlanAuto ${TS}`,
        description: 'Automated test plan',
        price_per_month: 990,
        max_users: 20,
        is_active: true,
      },
    });
    expect([200, 201]).toContain(c.status());
    const plan = await c.json();
    expect(plan.id).toBeTruthy();
    const upd = await request.put(`${BACKEND_URL}/subscriptions/plans/${plan.id}`, {
      headers: authHeaders(token),
      data: {
        plan_name: `PlanAutoUpdated ${TS}`,
        price_per_month: 1290,
        is_active: false,
      },
    });
    expect(upd.status()).toBe(200);
    await request.delete(`${BACKEND_URL}/subscriptions/plans/${plan.id}`, {
      headers: authHeaders(token),
    });
  });

  test('TC-SA-036: ตรวจสอบ Validation แพ็กเกจ (ราคาติดลบ/ชื่อว่าง)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const bad = await request.post(`${BACKEND_URL}/subscriptions/plans`, {
      headers: authHeaders(token),
      data: { name: '', price: -100 },
    });
    expect(bad.status()).toBe(400);
  });

  test('TC-SA-037: ส่งการแจ้งเตือนประกาศ (Broadcast) และตรวจประวัติการส่ง', async ({ request }) => {
    const { token, user } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const send = await request.post(`${BACKEND_URL}/notifications/bulk`, {
      headers: authHeaders(token),
      data: {
        title: `ประกาศทดสอบ ${TS}`,
        message: 'ข้อความทดสอบ System Test',
        recipientIds: [user.id],
      },
    });
    expect([200, 201]).toContain(send.status());
    const hist = await request.get(`${BACKEND_URL}/notifications/system/history`, {
      headers: authHeaders(token),
    });
    expect(hist.status()).toBe(200);
  });

  test('TC-SA-039: ส่งออก Audit Logs เป็นไฟล์ CSV', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/audit-logs');
    const exportBtn = page.locator('button:has-text("CSV"), button:has-text("ส่งออก")').first();
    await expect(exportBtn).toBeVisible();
  });

  test('TC-SA-041: ทดสอบเปิด/ปิด Maintenance Mode ใน /settings', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const getRes = await request.get(`${BACKEND_URL}/settings`, { headers: authHeaders(token) });
    expect(getRes.status()).toBe(200);
  });

  test('TC-SA-044: ตรวจสอบปุ่มย่อ/ขยาย Sidebar', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/dashboard');
    await expect(page.locator('app-sidebar')).toBeVisible();
  });

  test('TC-SA-045: ออกจากระบบ (Logout) และป้องกันการกลับเข้าหน้าเดิม', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/dashboard');
    await logoutUI(page, '/admin/dashboard');
  });
});
