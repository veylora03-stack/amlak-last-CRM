import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Rental contracts module E2E — full lifecycle.
 *
 * Runs against the production standalone server (see playwright.config.ts
 * webServer) on both desktop and mobile projects, on a freshly seeded e2e
 * database in CI. The test is self-contained: it creates its own landlord /
 * tenant customers and a rental property via the same-origin API, so it is
 * deterministic on any database and never depends on seeded rows.
 *
 * Covered (in the order the app's mechanics allow):
 *   1. create a contract through the 3-step wizard (property → tenant+dates → financial)
 *   2. renew it: ACTIVE → NEAR_END → EXPIRED → EXTENDED (تمدید شده) via the
 *      group status action (the strict status-transition map requires the chain)
 *   3. archive it: EXTENDED → TERMINATED → ARCHIVED (بایگانی) — it then
 *      disappears from the default list
 *   4. delete it: view the ARCHIVED status via the filter, delete (soft
 *      delete) — it now appears in the archive module
 *   5. restore it from the archive — back in the main list as ACTIVE (فعال)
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

async function openModule(page: Page, navLabel: string | RegExp, sectionId: string) {
  const navButton = page.getByRole('button', { name: navLabel, exact: true });
  if (!(await navButton.isVisible())) {
    // Mobile: the sidebar is a drawer — open it via the hamburger
    await page.locator('header button').first().click();
  }
  await navButton.click();
  await page.waitForSelector(`[data-section="${sectionId}"]`, { timeout: 30_000 });
}

function section(page: Page): Locator {
  return page.locator('[data-section="contracts"]');
}

function archiveSection(page: Page): Locator {
  return page.locator('[data-section="archive"]');
}

// The 3-step contract wizard (create "قرارداد جدید" or edit "ویرایش قرارداد")
function wizardDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /قرارداد جدید|ویرایش قرارداد/ });
}

// The contract detail dialog ("جزئیات قرارداد")
function detailDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /جزئیات قرارداد/ });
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

function pickId(resp: { data: any }): string {
  const d = resp.data;
  return d?.id || d?.data?.id || '';
}

/** Fill and submit the 3-step contract wizard. */
async function submitContractWizard(page: Page, opts: { propTitle: string; tenantName: string }) {
  const dialog = wizardDialog(page);

  // Step 1: pick the fixture property (auto-fills landlord + financials)
  await dialog.locator('#contract-property').click();
  await page.getByRole('option').filter({ hasText: opts.propTitle }).click();
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 2: tenant (search + select) and a start date (Jalali, manual input)
  await dialog.locator('#contract-tenant').fill(opts.tenantName);
  await page.getByRole('option').filter({ hasText: opts.tenantName }).first().click({ timeout: 15_000 });
  await dialog.locator('.jalali-datepicker-input').first().fill('1404/01/01');
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 3: financials are pre-filled from the property → create
  await dialog.getByRole('button', { name: 'ایجاد قرارداد' }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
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

/** Change a contract's status via the group-actions «تغییر وضعیت» dialog. */
async function changeContractStatus(page: Page, rowText: string, statusLabel: string) {
  await selectRow(page, rowText);
  await section(page).getByRole('button', { name: 'تغییر وضعیت' }).click();
  const dialog = page.getByRole('dialog').filter({ hasText: 'تغییر وضعیت' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('combobox').click();
  await page.getByRole('option').filter({ hasText: statusLabel }).click();
  await dialog.getByRole('button', { name: 'اعمال' }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
  // Let the refreshed list settle before the next step
  await page.waitForTimeout(500);
}

// ── Issue collection (shared by every test) — see rental-properties.spec.ts ──
function setupIssueCollector(page: Page) {
  const issues: Issue[] = [];
  const apiFailures = new Map<string, number>();
  page.on('response', (res) => {
    if (!res.url().includes('/api/')) return;
    if (res.status() >= 400) apiFailures.set(res.url(), res.status());
    else apiFailures.delete(res.url());
  });
  page.on('pageerror', (err) => issues.push({ kind: 'pageerror', detail: err.message }));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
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

test('contract lifecycle: create → renew → archive → delete → restore', async ({ page }) => {
  test.setTimeout(300_000);

  const { issues, flushApiFailures } = setupIssueCollector(page);

  const stamp = Date.now();
  const suffix = String(stamp).slice(-7);
  // Two distinct 11-digit Iranian mobile numbers (09XXXXXXXXX)
  const landlordPhone = `0913${suffix}`;
  const tenantPhone = `0913${String((parseInt(suffix, 10) + 137) % 10_000_000).padStart(7, '0')}`;
  const landlordName = `e2e-landlord-${suffix}`;
  const tenantName = `e2e-tenant-${suffix}`;
  const propTitle = `e2e-prop-contract-${suffix}`;

  // ── 0. Login + deterministic fixtures (landlord, tenant, rental property) ──
  await login(page);

  const regions = await api(page, 'GET', '/api/regions');
  const regionList = Array.isArray(regions.data) ? regions.data : (regions.data?.data || []);
  expect(regionList.length, 'regions available').toBeGreaterThan(0);
  const regionId = regionList[0].id;

  const landlord = await api(page, 'POST', '/api/customers', {
    firstName: landlordName, lastName: 't', phonePrimary: landlordPhone,
  });
  expect(landlord.ok, `landlord created: ${JSON.stringify(landlord.data)}`).toBeTruthy();
  const tenant = await api(page, 'POST', '/api/customers', {
    firstName: tenantName, lastName: 't', phonePrimary: tenantPhone,
  });
  expect(tenant.ok, `tenant created: ${JSON.stringify(tenant.data)}`).toBeTruthy();
  const property = await api(page, 'POST', '/api/properties', {
    title: propTitle, propertyType: 'APARTMENT', regionId, listingType: 'rental',
    landlordId: pickId(landlord),
    rentalInfo: { mortgageAmount: '500000000', rentAmount: '15000000', fileStatus: 'AVAILABLE' },
  });
  expect(property.ok, `property created: ${JSON.stringify(property.data)}`).toBeTruthy();

  // ── 1. Create a contract through the wizard ──
  // NB: the nav item «قراردادها» opens the sales DEALS module; rental
  // contracts live under «قراردادهای اجاره» (id: contracts).
  await openModule(page, 'قراردادهای اجاره', 'contracts');
  await expect(section(page).getByPlaceholder(/جستجو بر اساس/)).toBeVisible({ timeout: 20_000 });
  await section(page).getByRole('button', { name: 'قرارداد جدید' }).click();
  await expect(wizardDialog(page).locator('#contract-property')).toBeVisible({ timeout: 15_000 });
  await submitContractWizard(page, { propTitle, tenantName });

  // Find it in the list and read its code from the detail dialog
  await section(page).getByPlaceholder(/جستجو بر اساس/).fill(tenantName);
  await expect(section(page).getByText(tenantName).first()).toBeVisible({ timeout: 15_000 });
  await section(page).getByText(tenantName).first().click();
  const detail = detailDialog(page);
  const codeEl = detail.locator('h2').filter({ hasText: /^CN-/ });
  await expect(codeEl).toBeVisible({ timeout: 30_000 });
  const contractCode = (await codeEl.textContent())?.trim() || '';
  expect(contractCode).toMatch(/^CN-/);
  await page.keyboard.press('Escape');
  await expect(detail).toBeHidden({ timeout: 10_000 });

  // ── 2. Renew: ACTIVE → NEAR_END → EXPIRED → EXTENDED (تمدید شده) ──
  await changeContractStatus(page, tenantName, 'نزدیک پایان');
  await changeContractStatus(page, tenantName, 'منقضی');
  await changeContractStatus(page, tenantName, 'تمدید شده');
  await expect(section(page).getByText('تمدید شده', { exact: true }).first()).toBeVisible();

  // ── 3. Archive: EXTENDED → TERMINATED → ARCHIVED (بایگانی) ──
  await changeContractStatus(page, tenantName, 'فسخ شده');
  await changeContractStatus(page, tenantName, 'بایگانی');
  // ARCHIVED contracts are hidden from the default list
  await expect(section(page).getByText(tenantName)).toHaveCount(0, { timeout: 15_000 });

  // ── 4. Delete: show the ARCHIVED status via the filter, then delete ──
  await section(page).getByRole('button', { name: 'فیلتر' }).click();
  await section(page).getByText('وضعیت', { exact: true }).click();
  await page.getByRole('option').filter({ hasText: 'بایگانی' }).click();
  await expect(section(page).getByText(tenantName).first()).toBeVisible({ timeout: 15_000 });

  // row/card delete (table: last icon button; card: named «حذف» button)
  const sectionEl = section(page);
  if ((await sectionEl.locator('table').count()) > 0) {
    await sectionEl.locator('tr', { hasText: tenantName }).locator('button').last().click();
  } else {
    const card = sectionEl.getByText(tenantName).first().locator('xpath=ancestor::div[contains(@class, "rounded-2xl")]').first();
    await card.getByRole('button', { name: 'حذف' }).click();
  }
  const confirmDialog = page.getByRole('alertdialog');
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'حذف' }).click();
  await expect(confirmDialog).toBeHidden({ timeout: 15_000 });
  await expect(section(page).getByText(tenantName)).toHaveCount(0, { timeout: 15_000 });

  // ── 5. Restore from the archive ──
  await openModule(page, 'بایگانی', 'archive');
  await archiveSection(page).getByRole('tab', { name: 'قراردادها' }).click();
  await expect(archiveSection(page).getByText(contractCode).first()).toBeVisible({ timeout: 15_000 });
  if ((await archiveSection(page).locator('table').count()) > 0) {
    await archiveSection(page).locator('tr', { hasText: contractCode }).getByRole('button', { name: 'بازیابی' }).click();
  } else {
    const card = archiveSection(page).getByText(contractCode).first().locator('xpath=ancestor::div[contains(@class, "crm-mobile-card")]').first();
    await card.getByRole('button', { name: 'بازیابی' }).click();
  }
  // Gone from the archive after restore
  await expect(archiveSection(page).getByText(contractCode)).toHaveCount(0, { timeout: 15_000 });

  // ── 6. Restored contract is back in the main list as ACTIVE (فعال) ──
  await openModule(page, 'قراردادهای اجاره', 'contracts');
  await section(page).getByPlaceholder(/جستجو بر اساس/).fill(tenantName);
  await expect(section(page).getByText(tenantName).first()).toBeVisible({ timeout: 15_000 });
  await expect(section(page).getByText('فعال', { exact: true }).first()).toBeVisible();

  // ── 7. No uncaught page errors, console errors, or unrecovered API failures ──
  expectNoIssues(issues, flushApiFailures);
});
