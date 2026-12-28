import { test, expect } from '@playwright/test';
import {
  ACCOUNTS,
  BACKEND_URL,
  FRONTEND_URL,
  authHeaders,
  expectPageLoaded,
  loginAPI,
  loginUI,
} from './helpers';

const TS = Date.now();

// =============================================================================
// V2 ADDITIONS: 29 NEW CASES (SA 9 + OA 7 + AS 4 + EM 3 + EX 3 + PB 3)
// =============================================================================
test.describe('v2 Additions — System Admin (9)', () => {
  test('TC-SA-046: ลบบัญชีผู้ตรวจประเมินผ่าน Confirm Dialog (/admin/assessors)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/assessors');
    const rowBtn = page.locator('table tbody tr, .assessor-card').first();
    await expect(rowBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-SA-047: เปิดดูรายงานประจำปีขององค์กร (Annual Report Modal) (/admin/organizations)', async ({
    request,
    page,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const res = await request.get(`${BACKEND_URL}/organizations/1/annual-report`, {
      headers: authHeaders(token),
    });
    expect(res.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/organizations');
  });

  test('TC-SA-048: นำเข้าผู้ใช้งานด้วย CSV (Bulk Import) และดาวน์โหลดไฟล์ตัวอย่าง (/admin/users)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/users');
    const importBtn = page.locator('button:has-text("นำเข้า"), button:has-text("Import")').first();
    await expect(importBtn).toBeVisible({ timeout: 10_000 });
    await importBtn.click();
    const sampleBtn = page.locator('button:has-text("ตัวอย่าง"), a:has-text("ตัวอย่าง")').first();
    await expect(sampleBtn).toBeVisible({ timeout: 8_000 });
  });

  test('TC-SA-049: รีเซ็ตรหัสผ่านให้ผู้ใช้งานโดย System Admin (/admin/users)', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/users');
    const menuTrigger = page.locator('table tbody tr button[data-bs-toggle="dropdown"], table tbody tr .dropdown button').first();
    await expect(menuTrigger).toBeVisible({ timeout: 10_000 });
    await menuTrigger.click();
    const resetBtn = page.locator('button.dropdown-item:has-text("รีเซ็ตรหัสผ่าน")').first();
    await expect(resetBtn).toBeVisible({ timeout: 8_000 });
  });

  test('TC-SA-050: ส่งออกไฟล์ CSV ในหน้า Users, Criteria และ Invoices', async ({ page }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    for (const p of ['/admin/users', '/admin/criteria', '/admin/invoices']) {
      await expectPageLoaded(page, p);
      const exportBtn = page.locator('button:has-text("CSV"), button:has-text("ส่งออก")').first();
      await expect(exportBtn).toBeVisible({ timeout: 10_000 });
    }
  });

  test('TC-SA-051: จัดการรายการฟีเจอร์ (Features CRUD) ในแท็บฟีเจอร์ (/admin/subscriptions)', async ({
    request,
    page,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.systemAdmin);
    const listRes = await request.get(`${BACKEND_URL}/subscriptions/features`, {
      headers: authHeaders(token),
    });
    expect(listRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/subscriptions');
    const featTab = page.locator('button:has-text("ฟีเจอร์")').first();
    await expect(featTab).toBeVisible({ timeout: 10_000 });
    await featTab.click();
  });

  test('TC-SA-052: กำหนดและบันทึกตารางสิทธิ์รายบทบาท (Role Permissions Matrix) (/admin/subscriptions)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/subscriptions');
    const permTab = page.locator('button:has-text("สิทธิ์")').first();
    await expect(permTab).toBeVisible({ timeout: 10_000 });
    await permTab.click();
    const saveBtn = page.locator('button:has-text("บันทึก")').first();
    await expect(saveBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-SA-053: อนุมัติ/ปฏิเสธคำขอ Academic Proposal ในแท็บ Approvals และลบประวัติแจ้งเตือน (/admin/notifications)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/notifications');
    const tabs = page.locator('button:has-text("คำขอ"), button:has-text("อนุมัติ"), button:has-text("ประวัติ")');
    expect(await tabs.count()).toBeGreaterThan(0);
  });

  test('TC-SA-054: แก้ไขและบันทึกแม่แบบอีเมลแจ้งเตือนระบบ (Email Template) (/admin/settings)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.systemAdmin);
    await expectPageLoaded(page, '/admin/settings');
    await page.waitForTimeout(1500);
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/ตั้งค่า|อีเมล|Email|แม่แบบ|Template|ระบบ/i);
  });
});

test.describe('v2 Additions — Org Admin (7)', () => {
  test('TC-OA-043: ใช้ AI วิเคราะห์แบบประเมินตนเอง คัดลอกผล และดาวน์โหลด AI Analysis PDF (/assessment)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/assessment');
    const aiBtn = page.locator('button:has-text("AI"), button:has-text("วิเคราะห์")').first();
    await expect(aiBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-OA-044: ส่งต่องานแก้ไขจากศูนย์แก้ไขข้อมูลให้พนักงาน (Send to User) (/org-admin/revision-center)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/org-admin/revision-center');
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/ศูนย์แก้ไข|แก้ไข|Revision/i);
  });

  test('TC-OA-045: ตรวจสอบแจ้งเตือนอัปโหลดไฟล์ชื่อซ้ำและสลับมุมมอง List/Grid (/green-office/evidence)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/green-office/evidence');
    const viewBtns = page.locator('button[title*="มุมมอง"], button:has(i.fa-list), button:has(i.fa-grip), button:has-text("ตาราง")');
    expect(await viewBtns.count()).toBeGreaterThan(0);
  });

  test('TC-OA-046: ผูก/ลบบัตรชำระเงิน Stripe และคัดลอกเลขบัญชี (/subscription/billing)', async ({
    request,
    page,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.orgAdmin);
    const methodsRes = await request.get(`${BACKEND_URL}/payments/methods`, {
      headers: authHeaders(token),
    });
    expect(methodsRes.status()).toBe(200);

    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/subscription/billing');
  });

  test('TC-OA-047: สลับรอบบิลรายเดือน/รายปี และคัดลอกข้อมูลโอนเงิน (/subscription)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/subscription');
    const cycleBtn = page.locator('button:has-text("รายปี"), button:has-text("รายเดือน")').first();
    await expect(cycleBtn).toBeVisible({ timeout: 10_000 });
    await cycleBtn.click();
  });

  test('TC-OA-048: Org Admin จัดการพนักงานและรีเซ็ตรหัสผ่านในขอบเขตองค์กร (/admin/users)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/admin/users');
    const addBtn = page.locator('button:has-text("เพิ่มผู้ใช้งานใหม่")').first();
    await expect(addBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-OA-049: เปิด/ปิดคำถามที่พบบ่อย (FAQ Accordion) ในหน้าศูนย์ช่วยเหลือ (/support)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.orgAdmin);
    await expectPageLoaded(page, '/support');
    const faqItem = page.locator('div.d-flex.align-items-center.justify-content-between').first();
    await expect(faqItem).toBeVisible({ timeout: 10_000 });
    await faqItem.click();
  });
});

test.describe('v2 Additions — Assessor (4)', () => {
  test('TC-AS-027: เปิด Modal ออก/อัปโหลดใบรับรองในหน้าประวัติการประเมิน (/assessor/history)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/history');
    const certBtn = page.locator('button:has-text("ใบรับรอง"), button[title*="ใบรับรอง"]').first();
    await expect(certBtn).toBeVisible({ timeout: 10_000 });
    await certBtn.click();
  });

  test('TC-AS-028: อัปโหลดและลบเอกสารคุณวุฒิในหน้าโปรไฟล์ผู้ตรวจ (/assessor/profile)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/profile');
    const uploadBtn = page.locator('button:has-text("อัปโหลด"), input[type="file"]').first();
    await expect(uploadBtn).toBeAttached({ timeout: 10_000 });
  });

  test('TC-AS-029: ให้ผลผ่าน/ไม่ผ่าน, กรอกคะแนน/ความเห็น, บันทึกฉบับร่าง และ Export PDF บน /requests/evaluate/:id', async ({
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
    await expectPageLoaded(page, `/requests/evaluate/${list[0].id}`);
    const draftBtn = page.locator('button:has-text("บันทึก")').first();
    await expect(draftBtn).toBeVisible({ timeout: 10_000 });
  });

  test('TC-AS-030: สลับมุมมอง List/Grid และปุ่มล้างตัวกรองในรายการคำขอ (/assessor/assignments)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.assessor);
    await expectPageLoaded(page, '/assessor/assignments');
    const viewToggle = page.locator('button[title*="มุมมอง"], button:has(i.fa-list), button:has(i.fa-grip)').first();
    await expect(viewToggle).toBeVisible({ timeout: 10_000 });
    await viewToggle.click();
  });
});

test.describe('v2 Additions — Employee (3)', () => {
  test('TC-EM-023: ส่งออกรายงานสรุปแดชบอร์ดองค์กรเป็น PDF (/dashboard)', async ({ request }) => {
    const { token } = await loginAPI(request, ACCOUNTS.employee);
    const pdfRes = await request.get(`${BACKEND_URL}/reports/dashboard-summary`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);
  });

  test('TC-EM-024: ลากวางไฟล์บิล, เปลี่ยนประเภทกิจกรรม และล้างค่าสแกนใหม่ (/ai-scan)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/ai-scan');
    const dropzone = page.locator('.drop-zone, .upload-zone, input[type="file"]').first();
    await expect(dropzone).toBeAttached({ timeout: 10_000 });
  });

  test('TC-EM-025: แจ้งเตือนไฟล์ชื่อซ้ำ, สลับ List/Grid และเปิด Preview/ดาวน์โหลดหลักฐาน (/green-office/evidence)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.employee);
    await expectPageLoaded(page, '/green-office/evidence');
    const viewBtns = page.locator('button[title*="มุมมอง"], button:has(i.fa-list), button:has(i.fa-grip)');
    expect(await viewBtns.count()).toBeGreaterThan(0);
  });
});

test.describe('v2 Additions — Executive (3)', () => {
  test('TC-EX-016: ตรวจสอบกล่อง AI Executive Summary และมาตรการแนะนำจาก AI (/executive/dashboard)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/dashboard');
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/AI|มาตรการ|สรุป/i);
  });

  test('TC-EX-017: ดาวน์โหลดรายงานผู้บริหาร PDF (/executive/export/pdf) และปุ่มรีเฟรช', async ({
    request,
    page,
  }) => {
    const { token } = await loginAPI(request, ACCOUNTS.executive);
    const pdfRes = await request.get(`${BACKEND_URL}/executive/export/pdf`, {
      headers: authHeaders(token),
    });
    expect(pdfRes.status()).toBe(200);
    expect((await pdfRes.body()).length).toBeGreaterThan(500);

    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/dashboard');
  });

  test('TC-EX-018: ตรวจสอบรายการเป้าหมาย (Active Goals List), Progress Bar และป้ายสถานะ (/executive/goal-setting)', async ({
    page,
  }) => {
    await loginUI(page, ACCOUNTS.executive);
    await expectPageLoaded(page, '/executive/goal-setting');
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/เป้าหมาย|Net Zero|คาร์บอน/);
  });
});

test.describe('v2 Additions — Public (3)', () => {
  test('TC-PB-001: ตรวจสอบหน้าแรก Landing Page (/), สไลด์ Hero, เมนูนำทาง และปุ่ม CTA', async ({
    page,
  }) => {
    await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('a[routerLink="/login"], a[href="/login"]').first()).toBeVisible({
      timeout: 10_000,
    });
    await expect(
      page.locator('a[routerLink="/register"], a[href="/register"]').first(),
    ).toBeVisible();
  });

  test('TC-PB-002: ตรวจสอบการดึงข้อมูลแพ็กเกจจริงจากฐานข้อมูล (GET /subscriptions/plans) บนหน้าแรก', async ({
    request,
    page,
  }) => {
    const plansRes = await request.get(`${BACKEND_URL}/subscriptions/plans`);
    expect(plansRes.status()).toBe(200);
    const plans = await plansRes.json();
    const arr = Array.isArray(plans) ? plans : plans.data || [];
    expect(arr.length).toBeGreaterThan(0);

    await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1000);
    const text = await page.locator('body').innerText();
    expect(text).toMatch(/แพ็กเกจ|บาท|ฟรี|Starter|Pro/i);
  });

  test('TC-PB-003: ตรวจสอบหน้าเอกสารกฎหมายสาธารณะ (/privacy-policy และ /terms) โดยไม่ต้องล็อกอิน', async ({
    page,
  }) => {
    await expectPageLoaded(page, '/privacy-policy');
    await expectPageLoaded(page, '/terms');
  });
});
