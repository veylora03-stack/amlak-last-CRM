const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  
  console.log('Navigating...');
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  console.log('Page loaded, URL:', page.url());
  
  // Login
  await page.fill('input[type="email"]', 'admin@crm.ir');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  console.log('After login, URL:', page.url());
  
  // Get page content
  const bodyText = await page.textContent('body');
  console.log('Body text length:', bodyText?.length);
  console.log('Body text preview:', bodyText?.substring(0, 300));
  
  // Print errors
  console.log('\n=== ERRORS ===');
  console.log('Total:', errors.length);
  errors.forEach(e => console.log(e));
  
  await browser.close();
})();
