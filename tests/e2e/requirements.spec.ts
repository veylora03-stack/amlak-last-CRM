import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Customer requirements module E2E — create → assign consultant → status change.
 *
 * Runs against the production standalone server (see playwright.config.ts
 * webServer) on both desktop and mobile projects, on a freshly seeded e2e
 * database in CI. The test is self-contained: it creates its own customer
 * (unique name) and requirement, so it is deterministic on any database and
 * never depends on seeded rows.
 *
 * Covered:
 *   1. login + module navigation (desktop sidebar / mobile drawer)
 *   2. create a unique customer via the API, then a requirement through the
 *      4-step wizard (customer search + type «خرید»)
 *   3. search by customer name → row/card appears with status «جدید»
 *   4. assign a consultant via the group-actions bar («تخصیص مشاور» on
 *      desktop, «مشاور» under «بیشتر» on mobile) → the detail dialog shows
 *      the assigned consultant
 *   5. status change via the group-actions bar: NEW → UNDER_REVIEW («در بررسی»)
 *      and the row/card reflects it
 *   6. no uncaught page errors, no console errors, no failed API calls
 */

const ADMIN_EMAIL = 'admin@crm.ir';
const ADMIN_PASSWORD = 'admin123';

interface Issue {
  kind: 'pageerror' | 'console' | 'api';
  detail: string;
}

// ── Helpers ──

async function login(page: Page) {
  await page.goto('/');
  await page.getByPlaceholder('email@example.com').fill(ADMIN_EMAIL);
  await page.getByPlaceholder('رمز عبور').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'ورود به سیستم' }).click();
  await expect(page.getByRole('button', { name: 'داشبورد', exact: true })).toBeVisible({ timeout: 20_000 });
}

async function openRequirementsModule(page: Page) {
  const navButton = page.getByRole('button', { name: 'درخواست‌های مشتریان', exact: true });
  if (!(await navButton.isVisible())) {
    // Mobile: the sidebar is a drawer — open it via the hamburger
    await page.locator('header button').first().click();
  }
  await navButton.click();
  await page.waitForSelector('[data-section="requirements"]', { timeout: 30_000 });
  await expect(section(page).getByRole('button', { name: 'درخواست جدید' }).first()).toBeVisible({ timeout: 20_000 });
}

function section(page: Page): Locator {
  return page.locator('[data-section="requirements"]');
}

// The 4-step wizard dialog (create "درخواست جدید" or edit "ویرایش درخواست")
function wizardDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /درخواست جدید|ویرایش درخواست/ });
}

// The requirement detail dialog ("جزئیات درخواست")
function detailDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /جزئیات درخواست/ });
}

/** Same-origin fetch inside the page (avoids the API's origin check on page.request). */
async function api(page: Page, method: string, path: string, body?: unknown) {
  return page.evaluate(
    async ({ method, path, body }) => {
      const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let data: unknown = null;
      try { data = text ? JSON.parse(text) : null; } catch { data = null; }
      return { status: res.status, ok: res.ok, data };
    },
    { method, path, body },
  );
}

/** Select the checkbox of the row/card containing `text` (opens the group-actions bar). */
async function selectRow(page: Page, text: string) {
  const sectionEl = section(page);
  if ((await sectionEl.locator('table').count()) > 0) {
    await sectionEl.locator('tr', { hasText: text }).locator('input[type="checkbox"]').first().click();
  } else {
    const card = sectionEl.getByText(text).first().locator('xpath=ancestor::div[contains(@class, "rounded-2xl")]').first();
    await card.locator('input[type="checkbox"]').first().click();
  }
}

/**
 * Open the consultant-assignment dialog. Desktop shows «تخصیص مشاور» directly;
 * on mobile it is collapsed under the «بیشتر» overflow button as «مشاور».
 */
async function openConsultantDialog(page: Page) {
  const sectionEl = section(page);
  const desktopBtn = sectionEl.getByRole('button', { name: 'تخصیص مشاور' });
  if (await desktopBtn.isVisible()) {
    await desktopBtn.click();
  } else {
    await sectionEl.getByRole('button', { name: 'بیشتر' }).click();
    await sectionEl.getByRole('button', { name: 'مشاور' }).click();
  }
}

/**
 * Fill and submit the 4-step requirement wizard.
 * Step 1 searches the unique customer and picks type «خرید»; steps 2–4 are
 * optional (no required fields), so they are advanced through.
 */
async function submitWizard(page: Page, customerName: string, opts: { saveLabel: RegExp }) {
  const dialog = wizardDialog(page);

  await dialog.locator('#req-customer-search').fill(customerName);
  const customerOption = page.getByRole('option').filter({ hasText: customerName }).first();
  await expect(customerOption).toBeVisible({ timeout: 15_000 });
  await customerOption.click();

  await dialog.getByRole('combobox', { name: 'نوع درخواست' }).click();
  await page.getByRole('option').filter({ hasText: 'خرید' }).click();

  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  await dialog.getByRole('button', { name: opts.saveLabel }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
}

/** Switch the toolbar search to «نام مشتری» so the unique customer name is searchable. */
async function switchSearchToCustomer(page: Page) {
  const searchBySelect = section(page).getByRole('combobox').filter({ hasText: 'کد درخواست' });
  await searchBySelect.click();
  await page.getByRole('option').filter({ hasText: 'نام مشتری' }).click();
}

// ── Issue collection (shared by every test) ──
//
// A failed API call that is retried successfully (e.g. a first-hit route
// compilation 500 in dev) is NOT reported — only failures that never recover
// are. In CI (production build) there is no compile step, so this stays
// strict there.
function setupIssueCollector(page: Page) {
  const issues: Issue[] = [];
  const apiFailures = new Map<string, number>(); // url → last status
  page.on('response', (res) => {
    if (!res.url().includes('/api/')) return;
    if (res.status() >= 400) apiFailures.set(res.url(), res.status());
    else apiFailures.delete(res.url());
  });
  page.on('pageerror', (err) => issues.push({ kind: 'pageerror', detail: err.message }));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    // Chrome echoes HTTP errors as "Failed to load resource" — the actual
    // status/URL is captured via the response events above
    if (msg.text().startsWith('Failed to load resource')) return;
    issues.push({ kind: 'console', detail: msg.text() });
  });
  const flushApiFailures = () => {
    for (const [url, status] of apiFailures) issues.push({ kind: 'api', detail: `${status} ${url}` });
  };
  return { issues, flushApiFailures };
}

function expectNoIssues(issues: Issue[], flushApiFailures: () => void) {
  flushApiFailures();
  const summary = issues.map((i) => `  ${i.kind}: ${i.detail.slice(0, 220)}`).join('\n');
  expect(issues, `Collected page/console/api issues:\n${summary}`).toEqual([]);
}

// ── Test ──

test('requirement flow: create → assign consultant → status change', async ({ page }) => {
  test.setTimeout(240_000);

  const { issues, flushApiFailures } = setupIssueCollector(page);

  const stamp = Date.now();
  const suffix = String(stamp).slice(-7);
  const customerName = `e2e-req-customer-${suffix}`;
  const customerPhone = `0913${suffix}`;

  // ── 1. Login + module ──
  await login(page);
  await openRequirementsModule(page);

  // ── 2. Fixture customer + create the requirement through the wizard ──
  const customer = await api(page, 'POST', '/api/customers', {
    firstName: customerName, lastName: 't', phonePrimary: customerPhone,
  });
  expect(customer.ok, `customer created: ${JSON.stringify(customer.data)}`).toBeTruthy();

  await switchSearchToCustomer(page);
  await section(page).getByRole('button', { name: 'درخواست جدید' }).first().click();
  await expect(wizardDialog(page).locator('#req-customer-search')).toBeVisible({ timeout: 15_000 });
  await submitWizard(page, customerName, { saveLabel: /ایجاد درخواست/ });

  // ── 3. Search by the unique customer name → row/card appears with «جدید» ──
  await section(page).getByPlaceholder(/جستجو با نام مشتری/).fill(customerName);
  await expect(section(page).getByText(customerName).first()).toBeVisible({ timeout: 15_000 });
  await expect(section(page).getByText('جدید', { exact: true }).first()).toBeVisible();

  // ── 4. Assign a consultant via the group-actions bar ──
  await selectRow(page, customerName);
  await openConsultantDialog(page);
  const consultantDialog = page.getByRole('dialog').filter({ hasText: 'تخصیص مشاور' });
  await expect(consultantDialog).toBeVisible({ timeout: 15_000 });
  await consultantDialog.getByRole('combobox').click();
  // Any user is a valid consultant — read the chosen name so the assertion
  // does not depend on seed data
  const consultantOption = page.getByRole('option').first();
  await expect(consultantOption).toBeVisible({ timeout: 15_000 });
  const consultantName = (await consultantOption.textContent())?.trim() || '';
  expect(consultantName.length).toBeGreaterThan(0);
  await consultantOption.click();
  await consultantDialog.getByRole('button', { name: 'اعمال' }).click();
  await expect(consultantDialog).toBeHidden({ timeout: 15_000 });

  // Verify in the detail dialog
  await section(page).getByText(customerName).first().click();
  const detail = detailDialog(page);
  await expect(detail).toBeVisible({ timeout: 15_000 });
  await expect(detail.getByText(consultantName).first()).toBeVisible({ timeout: 30_000 });
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden({ timeout: 10_000 });

  // ── 5. Status change via the group-actions bar: NEW → UNDER_REVIEW ──
  await selectRow(page, customerName);
  await section(page).getByRole('button', { name: 'تغییر وضعیت' }).click();
  const statusDialog = page.getByRole('dialog').filter({ hasText: 'تغییر وضعیت' });
  await expect(statusDialog).toBeVisible({ timeout: 15_000 });
  await statusDialog.getByRole('combobox').click();
  await page.getByRole('option').filter({ hasText: 'در بررسی' }).click();
  await statusDialog.getByRole('button', { name: 'اعمال' }).click();
  await expect(statusDialog).toBeHidden({ timeout: 15_000 });
  await expect(section(page).getByText('در بررسی', { exact: true }).first()).toBeVisible({ timeout: 15_000 });

  // ── 6. No uncaught page errors, console errors, or unrecovered API failures ──
  expectNoIssues(issues, flushApiFailures);
});
