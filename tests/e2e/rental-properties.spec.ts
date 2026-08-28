import { test, expect, type Locator, type Page } from '@playwright/test';

/**
 * Rental properties module E2E — full CRUD lifecycle.
 *
 * Runs against the production standalone server (see playwright.config.ts
 * webServer) on both desktop and mobile projects, on a freshly seeded e2e
 * database in CI. The test is self-contained: it creates its own property
 * with a unique title, so it is deterministic on any database (fresh CI seed
 * or a local dev copy) and never depends on seeded rows.
 *
 * Covered:
 *   1. login + module navigation (desktop sidebar / mobile drawer)
 *   2. create a rental property through the 4-step wizard
 *   3. search by title → row/card appears
 *   4. detail dialog shows the created data
 *   5. edit via the detail dialog → save → the detail dialog must NOT reopen
 *      (regression guard for the onSaved fix) and the new title is in the list
 *   6. single-property Excel export downloads an .xlsx
 *   7. delete via the row/card action → property disappears from the list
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

async function openRentalModule(page: Page) {
  const navButton = page.getByRole('button', { name: 'املاک اجاره', exact: true });
  if (!(await navButton.isVisible())) {
    // Mobile: the sidebar is a drawer — open it via the hamburger
    // (first button in the header)
    await page.locator('header button').first().click();
  }
  await navButton.click();
  // Lazy chunk + first API round-trip (generous timeout for cold CI)
  await page.waitForSelector('[data-section="rental-properties"]', { timeout: 30_000 });
  await expect(section(page).getByPlaceholder(/جستجو بر اساس/)).toBeVisible({ timeout: 20_000 });
}

function section(page: Page): Locator {
  return page.locator('[data-section="rental-properties"]');
}

// The 4-step wizard dialog (create "ثبت ملک اجاره جدید" or edit "ویرایش ملک اجارهای")
function wizardDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /ثبت ملک اجاره|ویرایش ملک اجاره/ });
}

// The property detail dialog ("جزئیات ملک اجارهای")
function detailDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ hasText: /جزئیات ملک اجاره/ });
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
    const card = sectionEl.getByText(text).first().locator('xpath=ancestor::div[contains(@class, "rounded-2xl")]').first();
    await card.getByRole('button', { name: 'حذف' }).click();
  }
}

/**
 * Fill and submit the 4-step rental property wizard.
 * Step 2 picks the first available region (any region is valid — the test
 * must not depend on seed region names).
 */
async function submitWizard(page: Page, title: string, opts: { saveLabel: RegExp }) {
  const dialog = wizardDialog(page);
  await dialog.locator('#rental-title').fill(title);
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 2: region — click the trigger (placeholder "انتخاب منطقه"), then the
  // first option once the (async-loaded) region list renders
  await dialog.getByText('انتخاب منطقه', { exact: true }).click();
  const regionOption = page.getByRole('option').first();
  await expect(regionOption).toBeVisible({ timeout: 15_000 });
  await regionOption.click();
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 3: building area
  await dialog.locator('#rental-area').fill('120');
  await dialog.getByRole('button', { name: 'مرحله بعد' }).click();

  // Step 4: financial (default transfer type is رهن و اجاره → both required)
  await dialog.locator('#rental-mortgage').fill('500000000');
  await dialog.locator('#rental-rent').fill('15000000');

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

async function clickAddNewButton(page: Page) {
  const btn = section(page).getByRole('button', { name: 'ملک جدید' }).first();
  try {
    await btn.click({ timeout: 15_000 });
  } catch (err) {
    const info = await btn.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      let matches = 0, visible = 0;
      for (const b of document.querySelectorAll('button')) {
        if (b.textContent && b.textContent.includes('ملک جدید')) {
          matches++;
          if (b.offsetParent !== null) visible++;
        }
      }
      return {
        rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
        coveredBy: at === el ? 'none (self)' : at ? at.tagName + '.' + (at.className || '').toString().slice(0, 80) : 'null',
        matches,
        visible,
      };
    });
    console.log('[debug] add-button state:', JSON.stringify(info));
    throw err;
  }
}

function expectNoIssues(issues: Issue[], flushApiFailures: () => void) {
  flushApiFailures();
  const summary = issues.map((i) => `  ${i.kind}: ${i.detail.slice(0, 220)}`).join('\n');
  expect(issues, `Collected page/console/api issues:\n${summary}`).toEqual([]);
}

// ── Test ──

test('rental property full lifecycle: create → detail → edit → export → delete', async ({ page }) => {
  test.setTimeout(240_000);

  const { issues, flushApiFailures } = setupIssueCollector(page);

  const stamp = Date.now();
  const title = `e2e-rental-${stamp}`;
  const editedTitle = `${title}-edited`;

  // ── 1. Login + module ──
  await login(page);
  await openRentalModule(page);

  // ── 2. Create through the wizard ──
  await clickAddNewButton(page);
  await expect(wizardDialog(page).locator('#rental-title')).toBeVisible({ timeout: 15_000 });
  await submitWizard(page, title, { saveLabel: /ثبت ملک/ });

  // ── 3. Search by title → row/card appears with status «آزاد» ──
  await section(page).getByPlaceholder(/جستجو بر اساس/).fill(title);
  const createdRow = section(page).getByText(title).first();
  await expect(createdRow).toBeVisible({ timeout: 15_000 });
  await expect(section(page).getByText('آزاد', { exact: true }).first()).toBeVisible();

  // ── 4. Detail dialog shows the created property ──
  await createdRow.click();
  const detail = detailDialog(page);
  await expect(detail).toBeVisible({ timeout: 15_000 });
  await expect(detail.getByText(title).first()).toBeVisible({ timeout: 30_000 });
  await expect(detail.getByText('آزاد', { exact: true }).first()).toBeVisible();

  // ── 5. Edit from the detail dialog; after saving, the detail dialog must
  //      close and NOT reopen (regression guard), and the list shows the new
  //      title ──
  await detail.getByRole('button', { name: 'ویرایش' }).click();
  await expect(wizardDialog(page).locator('#rental-title')).toBeVisible({ timeout: 15_000 });
  await wizardDialog(page).locator('#rental-title').fill(editedTitle);
  // region/area/financials are pre-filled in edit mode, so advancing is enough
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: 'مرحله بعد' }).click();
  await wizardDialog(page).getByRole('button', { name: /به[\u200C]?روزرسانی/ }).click();

  await expect(wizardDialog(page)).toBeHidden({ timeout: 15_000 });
  // Regression: the detail dialog must stay closed after a successful save
  await expect(detail).toBeHidden({ timeout: 10_000 });

  // The old search no longer matches the edited title — search for the new one
  const searchBox = section(page).getByPlaceholder(/جستجو بر اساس/);
  await searchBox.fill('');
  await searchBox.fill(editedTitle);
  await expect(section(page).getByText(editedTitle).first()).toBeVisible({ timeout: 15_000 });

  // ── 6. Single-property Excel export downloads an .xlsx ──
  await section(page).getByText(editedTitle).first().click();
  await expect(detailDialog(page).getByText(editedTitle).first()).toBeVisible({ timeout: 15_000 });
  const downloadPromise = page.waitForEvent('download');
  await detailDialog(page).getByRole('button', { name: /خروجی Excel/ }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.xlsx$/);

  // ── 7. Delete via the row/card action (module-level flow refreshes the
  //      list) → confirm → gone from the list ──
  await detailDialog(page).getByRole('button', { name: 'بستن' }).first().click();
  await expect(detailDialog(page)).toBeHidden({ timeout: 10_000 });

  await clickRowOrCardDelete(page, editedTitle);
  const confirmDialog = page.getByRole('alertdialog');
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'حذف' }).click();

  await expect(section(page).getByText(editedTitle)).toHaveCount(0, { timeout: 15_000 });

  // ── 8. No uncaught page errors, console errors, or unrecovered API failures ──
  expectNoIssues(issues, flushApiFailures);
});

test('deleting a rental property from the detail dialog refreshes the list', async ({ page }) => {
  test.setTimeout(180_000);

  const { issues, flushApiFailures } = setupIssueCollector(page);

  const title = `e2e-rental-detail-delete-${Date.now()}`;

  // 1. Login + module
  await login(page);
  await openRentalModule(page);

  // 2. Create a property
  await clickAddNewButton(page);
  await expect(wizardDialog(page).locator('#rental-title')).toBeVisible({ timeout: 15_000 });
  await submitWizard(page, title, { saveLabel: /ثبت ملک/ });

  // 3. Find it in the list
  await section(page).getByPlaceholder(/جستجو بر اساس/).fill(title);
  await expect(section(page).getByText(title).first()).toBeVisible({ timeout: 15_000 });

  // 4. Open the detail dialog and delete from there
  await section(page).getByText(title).first().click();
  await expect(detailDialog(page).getByText(title).first()).toBeVisible({ timeout: 30_000 });
  await detailDialog(page).getByRole('button', { name: 'حذف' }).click();
  const confirmDialog = page.getByRole('alertdialog');
  await expect(confirmDialog).toBeVisible();
  await confirmDialog.getByRole('button', { name: 'حذف' }).click();

  // 5. Regression: the detail closes AND the list refreshes on its own —
  //    the deleted property must disappear without any manual refresh
  await expect(detailDialog(page)).toBeHidden({ timeout: 15_000 });
  await expect(section(page).getByText(title)).toHaveCount(0, { timeout: 15_000 });

  // 6. No uncaught page errors, console errors, or unrecovered API failures
  expectNoIssues(issues, flushApiFailures);
});
