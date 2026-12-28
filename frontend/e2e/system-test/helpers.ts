import { expect, Page, APIRequestContext } from '@playwright/test';

export const FRONTEND_URL =
  process.env['SYSTEM_TEST_FRONTEND_URL'] || 'http://localhost:4200';
export const BACKEND_URL =
  process.env['SYSTEM_TEST_BACKEND_URL'] || 'http://localhost:8080';
export const TEST_ENV: 'local' | 'deploy' =
  process.env['TEST_ENV'] === 'deploy' ? 'deploy' : 'local';

export interface RoleAccount {
  email: string;
  password: string;
}

/**
 * Default accounts can be overridden via environment variables before running:
 *   $env:TEST_ADMIN_EMAIL = "..."
 *   $env:TEST_ADMIN_PASS  = "..."
 */
export const ACCOUNTS: Record<
  'systemAdmin' | 'orgAdmin' | 'orgAdmin2' | 'assessor' | 'employee' | 'executive',
  RoleAccount
> = {
  systemAdmin: {
    email: process.env['TEST_ADMIN_EMAIL'] || 'kkuwutthichai@gmail.com',
    password: process.env['TEST_ADMIN_PASS'] || 'admin2026',
  },
  orgAdmin: {
    email: process.env['TEST_ORG_ADMIN_EMAIL'] || 'orgAdmin@testmail.com',
    password: process.env['TEST_ORG_ADMIN_PASS'] || 'admin123',
  },
  orgAdmin2: {
    email: process.env['TEST_ORG_ADMIN2_EMAIL'] || 'orgadmin2@testmail.com',
    password: process.env['TEST_ORG_ADMIN2_PASS'] || 'admin123',
  },
  assessor: {
    email: process.env['TEST_ASSESSOR_EMAIL'] || 'assessor@testmail.com',
    password: process.env['TEST_ASSESSOR_PASS'] || 'admin123',
  },
  employee: {
    email: process.env['TEST_EMPLOYEE_EMAIL'] || 'employee@testmail.com',
    password: process.env['TEST_EMPLOYEE_PASS'] || 'admin123',
  },
  executive: {
    email: process.env['TEST_EXECUTIVE_EMAIL'] || 'exective@testmail.com',
    password: process.env['TEST_EXECUTIVE_PASS'] || 'admin123',
  },
};

/** Exact mirror of CarbonLogsService.calculateEmission(usageAmount, factorValue) */
export function calcExpectedEmission(usageAmount: number, factorValue: number): number {
  return Math.round(usageAmount * factorValue * 10000) / 10000;
}

/** Log in through the real Angular /login UI form */
export async function loginUI(page: Page, account: RoleAccount): Promise<void> {
  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'domcontentloaded' });
  await page.locator('#username').fill(account.email);
  await page.locator('#password').fill(account.password);
  await page.locator('form.login-form button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 15_000 });
}

/** Log in directly via Quarkus REST API POST /auth/login and return Bearer token + user */
export async function loginAPI(
  request: APIRequestContext,
  account: RoleAccount,
): Promise<{ token: string; user: any; status: number }> {
  const res = await request.post(`${BACKEND_URL}/auth/login`, {
    data: { email: account.email, password: account.password },
  });
  const status = res.status();
  let body: any = {};
  try {
    body = await res.json();
  } catch {
    body = {};
  }
  const token = body.access_token || body.accessToken || body.token || '';
  return { token, user: body.user || body, status };
}

/** Authenticated API helper */
export function authHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

/** Verify a page loads cleanly with no fatal Angular error overlay or 404 */
export async function expectPageLoaded(page: Page, path: string): Promise<void> {
  await page.goto(`${FRONTEND_URL}${path}`, { waitUntil: 'domcontentloaded' });
  await expect(page).not.toHaveURL(/\/404/);
  await expect(page.locator('body')).toBeVisible();
  await page.waitForTimeout(1200);
  const bodyText = await page.locator('body').innerText();
  expect(bodyText.trim().length).toBeGreaterThan(20);
}

/** Click sidebar logout button, confirm the logout dialog, and verify redirect + route protection */
export async function logoutUI(page: Page, protectedPath: string): Promise<void> {
  const logoutBtn = page
    .locator('button.btn-logout, button[aria-label="ออกจากระบบ"], button:has-text("ออกจากระบบ")')
    .first();
  await expect(logoutBtn).toBeVisible({ timeout: 10_000 });
  await logoutBtn.click();

  // Confirm modal dialog if shown
  const confirmBtn = page
    .locator('app-confirm-dialog button:has-text("ออกจากระบบ"), app-confirm-dialog button:has-text("ยืนยัน"), .confirm-modal button.btn-danger, .modal button:has-text("ออกจากระบบ")')
    .first();
  if (await confirmBtn.isVisible({ timeout: 4_000 }).catch(() => false)) {
    await confirmBtn.click();
  }

  await page.waitForURL(/\/login/, { timeout: 10_000 });
  await page.goto(`${FRONTEND_URL}${protectedPath}`, { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveURL(/\/login/);
}
