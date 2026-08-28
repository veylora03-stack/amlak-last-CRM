import { test, expect, type Page } from '@playwright/test';

/**
 * Module smoke test — walks every CRM nav item and every quick-add dialog,
 * collecting uncaught page errors, console errors, and failed API responses
 * per module. Fails at the end if anything was recorded (so all modules are
 * exercised in one pass instead of stopping at the first failure).
 */

const ADMIN_EMAIL = 'admin@crm.ir';
const ADMIN_PASSWORD = 'admin123';

// id → label from MENU_ITEMS in src/components/crm/crm-app.tsx
const NAV_ITEMS: Array<[string, string]> = [
  ['dashboard', 'داشبورد'],
  ['sales-dashboard', 'داشبورد فروش'],
  ['leads', 'لیدها'],
  ['pipeline', 'پایپلاین'],
  ['deals', 'قراردادها'],
  ['tasks', 'وظایف'],
  ['activities', 'فعالیت‌ها'],
  ['rental-properties', 'املاک اجاره'],
  ['sale-properties', 'املاک فروش'],
  ['customers', 'مشتریان'],
  ['divar-customers', 'مشتریان دیوار'],
  ['internal-customers', 'مشتریان داخلی'],
  ['requirements', 'درخواست‌های مشتریان'],
  ['property-matches', 'پیشنهادهای ملک'],
  ['contracts', 'قراردادهای اجاره'],
  ['contract-deadlines', 'سررسید قراردادها'],
  ['followups', 'پیگیری‌ها'],
  ['regions', 'مناطق و محله‌ها'],
  ['reports', 'گزارش‌ها'],
  ['exports', 'خروجی‌ها'],
  ['users', 'کاربران'],
  ['settings', 'تنظیمات'],
  ['archive', 'بایگانی'],
  ['audit-logs', 'لاگ فعالیت‌ها'],
];

// Quick-add dialog ids from QuickAddDropdown
const QUICK_ADD_FORMS: Array<[string, string]> = [
  ['add-rental', 'ثبت ملک اجاره'],
  ['add-sale', 'ثبت ملک فروش'],
  ['add-customer', 'ثبت مشتری'],
  ['add-requirement', 'ثبت درخواست'],
  ['add-contract', 'ثبت قرارداد'],
  ['add-lead', 'ایجاد لید'],
  ['add-deal', 'ایجاد قرارداد فروش'],
];

interface Issue {
  module: string;
  kind: 'pageerror' | 'console' | 'api';
  detail: string;
}

test('every CRM module and quick-add dialog renders without errors', async ({ page }) => {
  test.setTimeout(300_000);

  const issues: Issue[] = [];
  const failed: string[] = [];

  // Global capture
  page.on('pageerror', (err) => {
    issues.push({ module: '(global)', kind: 'pageerror', detail: err.message });
  });
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const loc = msg.location();
      issues.push({ module: '(global)', kind: 'console', detail: `${msg.text()} @ ${loc.url}` });
    }
  });
  page.on('response', (res) => {
    if (res.url().includes('/api/') && res.status() >= 400) {
      issues.push({ module: '(global)', kind: 'api', detail: `${res.status()} ${res.url()}` });
    }
  });

  const snapshot = (module: string) => {
    // Move issues attributed to (global) during this module into the module bucket
    for (const i of issues) {
      if (i.module === '(global)') i.module = module;
    }
  };

  // ── Login ──
  await page.goto('/');
  await page.getByPlaceholder('email@example.com').fill(ADMIN_EMAIL);
  await page.getByPlaceholder('رمز عبور').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'ورود به سیستم' }).click();
  await expect(page.getByRole('button', { name: 'داشبورد', exact: true })).toBeVisible({ timeout: 20_000 });

  // ── Walk every nav module ──
  for (const [id, label] of NAV_ITEMS) {
    const navButton = page.getByRole('button', { name: label, exact: true });
    try {
      if (!(await navButton.isVisible())) {
        // Mobile: sidebar is a drawer — open it via the hamburger (first header button)
        await page.locator('header button').first().click();
      }
      await navButton.click();
      // Section swap animation + lazy chunk + first API round-trip
      // (generous timeout: dev server compiles lazy chunks on first request)
      await page.waitForSelector(`[data-section="${id}"]`, { timeout: 30_000 });
      await page.waitForTimeout(2_000);
    } catch (err) {
      failed.push(`${label} — ناوبری/رندر: ${err instanceof Error ? err.message.slice(0, 140) : err}`);
    }
    snapshot(label);
  }

  // ── Walk every quick-add dialog (desktop-only — the quick-add button is
  // hidden on mobile; mobile forms open from within each module) ──
  const quickAddVisible = await page.getByRole('button', { name: 'افزودن سریع' }).isVisible();
  for (const [dialogId, label] of QUICK_ADD_FORMS) {
    if (!quickAddVisible) {
      console.log(`[quick-add] skipped on mobile: ${label}`);
      continue;
    }
    try {
      await page.getByRole('button', { name: 'افزودن سریع' }).click();
      await page.getByRole('menuitem', { name: label }).click();
      // Dialog + lazy form chunk
      await page.waitForTimeout(2_500);
      const dialogOpen = await page.locator('[role="dialog"]').count();
      if (dialogOpen === 0) {
        failed.push(`${label} — دیالوگ باز نشد`);
      }
      await page.keyboard.press('Escape');
      await page.waitForTimeout(500);
    } catch (err) {
      failed.push(`${label} — دیالوگ: ${err instanceof Error ? err.message.slice(0, 140) : err}`);
    }
    snapshot(label);
  }

  // ── Report ──
  const byModule = new Map<string, Issue[]>();
  for (const i of issues) {
    if (!byModule.has(i.module)) byModule.set(i.module, []);
    byModule.get(i.module)!.push(i);
  }
  console.log('\n=== SMOKE REPORT ===');
  for (const [module, modIssues] of byModule) {
    console.log(`\n[${module}] ${modIssues.length} issue(s)`);
    for (const i of modIssues) console.log(`  ${i.kind}: ${i.detail.slice(0, 220)}`);
  }
  console.log(`\n=== navigation failures: ${failed.length} ===`);
  for (const f of failed) console.log(`  ✗ ${f}`);

  // Nothing uncaught, no console errors, no failed API calls, every module navigable
  expect(failed, 'modules/dialogs that failed to open').toEqual([]);
  expect(issues, 'collected page/console/api issues').toEqual([]);
});
