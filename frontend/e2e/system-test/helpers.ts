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

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing required environment variable "${name}" for system tests. ` +
        `Provide test account credentials via environment variables (never hardcode them in source).`,
    );
  }
  return value;
}

function envAccount(emailVar: string, passVar: string): RoleAccount {
  return {
    get email(): string {
      return requireEnv(emailVar);
    },
    get password(): string {
      return requireEnv(passVar);
    },
  };
}

/**
 * Test accounts MUST be supplied via environment variables before running E2E system tests.
 * No fallback emails or passwords are stored in the repository:
 *   TEST_ADMIN_EMAIL / TEST_ADMIN_PASS
 *   TEST_ORG_ADMIN_EMAIL / TEST_ORG_ADMIN_PASS
 *   TEST_ORG_ADMIN2_EMAIL / TEST_ORG_ADMIN2_PASS
 *   TEST_ASSESSOR_EMAIL / TEST_ASSESSOR_PASS
 *   TEST_EMPLOYEE_EMAIL / TEST_EMPLOYEE_PASS
 *   TEST_EXECUTIVE_EMAIL / TEST_EXECUTIVE_PASS
 */
export const ACCOUNTS: Record<
  'systemAdmin' | 'orgAdmin' | 'orgAdmin2' | 'assessor' | 'employee' | 'executive',
  RoleAccount
> = {
  systemAdmin: envAccount('TEST_ADMIN_EMAIL', 'TEST_ADMIN_PASS'),
  orgAdmin: envAccount('TEST_ORG_ADMIN_EMAIL', 'TEST_ORG_ADMIN_PASS'),
  orgAdmin2: envAccount('TEST_ORG_ADMIN2_EMAIL', 'TEST_ORG_ADMIN2_PASS'),
  assessor: envAccount('TEST_ASSESSOR_EMAIL', 'TEST_ASSESSOR_PASS'),
  employee: envAccount('TEST_EMPLOYEE_EMAIL', 'TEST_EMPLOYEE_PASS'),
  executive: envAccount('TEST_EXECUTIVE_EMAIL', 'TEST_EXECUTIVE_PASS'),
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
