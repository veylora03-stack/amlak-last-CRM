import { test, expect, type Page } from '@playwright/test';

// ── Test credentials (from prisma/seed-e2e.ts) ──
const ADMIN_EMAIL = 'admin@crm.ir';
const ADMIN_PASSWORD = 'admin123';

// Funnel stage labels — must match FUNNEL_STAGE_CONFIG in
// src/features/dashboard/types/dashboard-ui.ts
const FUNNEL_STAGES = [
  'جدید',
  'تماس‌گرفته',
  'واجد شرایط',
  'بازدید برنامه‌ریزی شده',
  'مذاکره',
  'تبدیل شده',
  'از دست رفته',
];

// ── Helpers ──

async function login(page: Page) {
  await page.goto('/');
  await page.getByPlaceholder('email@example.com').fill(ADMIN_EMAIL);
  await page.getByPlaceholder('رمز عبور').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'ورود به سیستم' }).click();
  // Main dashboard (sidebar) becomes visible after login
  await expect(page.getByRole('button', { name: 'داشبورد', exact: true })).toBeVisible({ timeout: 15_000 });
}

async function openSalesDashboard(page: Page) {
  const navButton = page.getByRole('button', { name: 'داشبورد فروش' });
  if (!(await navButton.isVisible())) {
    // Mobile: the sidebar is a drawer — open it via the hamburger
    // (first button in the header)
    await page.locator('header button').first().click();
  }
  await navButton.click();
}

// Scope assertions to the funnel Card: CardTitle (div) → CardHeader → Card
function funnelCard(page: Page) {
  return page.getByText('قیف فروش', { exact: true }).locator('..').locator('..');
}

// ── Tests ──

test.describe('Sales Dashboard & SalesFunnelChart', () => {
  let pageErrors: string[] = [];
  let consoleErrors: string[] = [];

  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    consoleErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
  });

  test('funnel renders after the loading→loaded transition without page errors', async ({ page }) => {
    await login(page);
    await openSalesDashboard(page);

    // Sales dashboard header
    await expect(page.getByRole('heading', { name: 'داشبورد فروش' })).toBeVisible();

    // Regression: before the fix, the loading→loaded transition crashed with
    // "Rendered more hooks than during the previous render" and the chart
    // never appeared. The funnel card must become visible after loading.
    const card = funnelCard(page);
    await expect(card).toBeVisible({ timeout: 15_000 });

    // All 7 funnel stages render with their labels
    for (const stage of FUNNEL_STAGES) {
      await expect(card.getByText(stage, { exact: true })).toBeVisible();
    }

    // Legend
    await expect(card.getByText('نرخ تبدیل از مرحله قبل')).toBeVisible();

    // KPI cards render (exact text — 'ارزش پایپلاین' also appears in the
    // 'ارزش پایپلاین بر اساس مرحله' chart title)
    await expect(page.getByText('معامله فعال', { exact: true })).toBeVisible();
    await expect(page.getByText('ارزش پایپلاین', { exact: true })).toBeVisible();

    // The crash would surface as an uncaught page error
    expect(pageErrors, `Uncaught page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  });

  test('refresh cycles loading again and the funnel stays rendered without errors', async ({ page }) => {
    await login(page);
    await openSalesDashboard(page);

    const card = funnelCard(page);
    await expect(card).toBeVisible({ timeout: 15_000 });

    // Icon-only refresh button (RefreshCw icon) in the dashboard header
    const refreshButton = page.locator('main button', { has: page.locator('svg.lucide-refresh-cw') });
    await refreshButton.click();

    // Data reloads (loading → loaded transition again) and the funnel re-renders
    await expect(card).toBeVisible({ timeout: 15_000 });
    for (const stage of FUNNEL_STAGES) {
      await expect(card.getByText(stage, { exact: true })).toBeVisible();
    }

    expect(pageErrors, `Uncaught page errors:\n${pageErrors.join('\n')}`).toEqual([]);
  });
});
