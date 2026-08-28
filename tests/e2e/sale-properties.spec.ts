import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Sale properties module E2E — full CRUD lifecycle with a status change.
 *
 * Runs against the production standalone server (see playwright.config.ts
 * webServer) on both desktop and mobile projects, on a freshly seeded e2e
 * database in CI. The test is self-contained: it creates its own property
 * with a unique title, so it is deterministic on any database (fresh CI seed
 * or a local dev copy) and never depends on seeded rows.
 *
 * Covered:
 *   1. login + module navigation (desktop sidebar / mobile drawer)
 *   2. create a sale property through the 4-step wizard
 *   3. search by title → row/card appears with status «آزاد»
 *   4. status change via the group-actions bar: AVAILABLE → NEGOTIATING
 *      («در مذاکره») and the row/card reflects it
 *   5. detail dialog shows the created property
 *   6. edit via the detail dialog → save → the detail dialog must NOT reopen
 *      (regression guard for the onSaved fix) and the new title is in the list
 *   7. delete via the row/card action → confirm → property disappears
 *   8. no uncaught page errors, no console errors, no failed API calls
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

async function openSaleModule(page: Page) {
  const navButton = page.getByRole('button', { name: 'املاک فروش', exact: true });
  if (!(await navButton.isVisible())) {
    // Mobile: the sidebar is a drawer — open it via the hamburger
    await page.locator('header button').first().click();
  }
  await navButton.click();
  await page.waitForSelector('[data-section="sale-properties"]', { timeout: 30_000 });
  await expect(section(page).getByPlaceholder(/جستجو بر اساس/)).toBeVisible({ timeout: 20_000 });
}

function section(page: Page): Locator {
  return page.locator('[data-section="sale-properties"]');
}

// The 4-step wizard dialog (create "ایجاد ملک فروش جدید" or edit "ویرایش ملک فروش")
function wizardDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /ایجاد ملک فروش|ویرایش ملک فروش/ });
}

// The property detail dialog ("جزئیات ملک فروش")
function detailDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /جزئیات ملک فروش/ });
}

/**
 * Click the delete action of the row (desktop table: icon-only trash button,
 * last button in the row) or card (mobile: named «حذف» button).
 */
async function clickRowOrCardDelete(page: Page, text: string) {
  const sectionEl = section(page);
  if ((await sectionEl.locator('table').count()) > 0) {
    await sectionEl.locator('tr', { hasText: text }).locator('button').last().click();
  } else {
    const card = sectionEl.getByText(text).first().locator('xpath=ancestor::div[contains(@class, "rounded-xl")]').first();
    await card.getByRole('button', { name: 'حذف' }).click();
  }
}

/** Select the checkbox of the row/card containing `text` (opens the group-actions bar). */
async function selectRow(page: Page, text: string) {
  const sectionEl = section(page);
  if ((await sectionEl.locator('table').count()) > 0) {
    await sectionEl.locator('tr', { hasText: text }).locator('input[type="checkbox"]').first().click();
  } else {
    const card = sectionEl.getByText(text).first().locator('xpath=ancestor::div[contains(@class, "rounded-xl")]').first();
    await card.locator('input[type="checkbox"]').first().click();
  }
}

/**
 * Fill and submit the 4-step sale property wizard.
 * Step 2 picks the first available region (any region is valid — the test
 * must not depend on seed region names).
 */
async function submitWizard(page: Page, title: string, opts: { saveLabel: RegExp }) {
  const dialog = wizardDialog(page);

  // Step 1: title
  await dialog.locator('#sale-title').fill(title);
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 2: region — click the trigger (first combobox), then the first
  // option once the (async-loaded) region list renders
  await dialog.getByRole('combobox').first().click();
  const regionOption = page.getByRole('option').first();
  await expect(regionOption).toBeVisible({ timeout: 15_000 });
  await regionOption.click();
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 3: building area
  await dialog.locator('#sale-area').fill('120');
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 4: total price
  await dialog.locator('#sale-price').fill('2500000000');

  await dialog.getByRole('button', { name: opts.saveLabel }).click();
  await expect(dialog).toBeHidden({ timeout: 15_000 });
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

test('sale property full lifecycle: create → status change → edit → delete', async ({ page }) => {
  test.setTimeout(240_000);

  const { issues, flushApiFailures } = setupIssueCollector(page);

  const stamp = Date.now();
  const title = `e2e-sale-${stamp}`;
  const editedTitle = `${title}-edited`;

  // ── 1. Login + module ──
  await login(page);
  await openSaleModule(page);

  // ── 2. Create through the wizard ──
  await section(page).getByRole('button', { name: 'ملک جدید' }).first().click();
  await expect(wizardDialog(page).locator('#sale-title')).toBeVisible({ timeout: 15_000 });
  await submitWizard(page, title, { saveLabel: /ایجاد ملک فروش/ });

  // ── 3. Search by title → row/card appears with status «آزاد» ──
  await section(page).getByPlaceholder(/جستجو بر اساس/).fill(title);
  await expect(section(page).getByText(title).first()).toBeVisible({ timeout: 15_000 });
  await expect(section(page).getByText('آزاد', { exact: true }).first()).toBeVisible();

  // ── 4. Status change via the group-actions bar: AVAILABLE → NEGOTIATING ──
  await selectRow(page, title);
  await section(page).getByRole('button', { name: 'تغییر وضعیت' }).click();
  const statusDialog = page.getByRole('dialog').filter({ hasText: 'تغییر وضعیت' });
  await expect(statusDialog).toBeVisible({ timeout: 15_000 });
  await statusDialog.getByRole('combobox').click();
  await page.getByRole('option').filter({ hasText: 'در مذاکره' }).click();
  await statusDialog.getByRole('button', { name: 'اعمال' }).click();
  await expect(statusDialog).toBeHidden({ timeout: 15_000 });
  await expect(section(page).getByText('در مذاکره', { exact: true }).first()).toBeVisible({ timeout: 15_000 });

  // ── 5. Detail dialog shows the created property ──
  await section(page).getByText(title).first().click();
  const detail = detailDialog(page);
  await expect(detail).toBeVisible({ timeout: 15_000 });
  await expect(detail.getByText(title).first()).toBeVisible({ timeout: 30_000 });
  await expect(detail.getByText('در مذاکره', { exact: true }).first()).toBeVisible();

  // ── 6. Edit from the detail dialog; after saving, the detail dialog must
  //      close and NOT reopen (regression guard), and the list shows the new
  //      title ──
  await detail.getByRole('button', { name: 'ویرایش' }).click();
  await expect(wizardDialog(page).locator('#sale-title')).toBeVisible({ timeout: 15_000 });
  await wizardDialog(page).locator('#sale-title').fill(editedTitle);
  // region/area/price are pre-filled in edit mode, so advancing is enough
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: /به[\u200C]?روزرسانی ملک فروش/ }).click();

  await expect(wizardDialog(page)).toBeHidden({ timeout: 15_000 });
  // Regression: the detail dialog must stay closed after a successful save
  await expect(detail).toBeHidden({ timeout: 10_000 });

  // The old search no longer matches the edited title — search for the new one
  const searchBox = section(page).getByPlaceholder(/جستجو بر اساس/);
  await searchBox.fill('');
  await searchBox.fill(editedTitle);
  await expect(section(page).getByText(editedTitle).first()).toBeVisible({ timeout: 15_000 });

  // ── 7. Delete via the row/card action (module-level flow refreshes the
  //      list) → confirm → gone from the list ──
  await clickRowOrCardDelete(page, editedTitle);
  const confirmDialog = page.getByRole('alertdialog');
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'حذف' }).click();
  // Wait for the (modal) confirm dialog to fully close before moving on —
  // while it is animating out the app root stays aria-hidden
  await expect(confirmDialog).toBeHidden({ timeout: 15_000 });
  await expect(section(page).getByText(editedTitle)).toHaveCount(0, { timeout: 15_000 });

  // ── 8. No uncaught page errors, console errors, or unrecovered API failures ──
  expectNoIssues(issues, flushApiFailures);
});
