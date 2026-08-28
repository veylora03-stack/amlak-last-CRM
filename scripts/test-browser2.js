const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  
  console.log('Navigating via Caddy proxy (port 81)...');
  await page.goto('http://localhost:81/', { waitUntil: 'networkidle', timeout: 30000 });
  console.log('Page loaded, URL:', page.url());
  
  // Login
  await page.fill('input[type="email"]', 'admin@crm.ir');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  console.log('After login, URL:', page.url());
  const bodyText = await page.textContent('body');
  console.log('Body text length:', bodyText?.length);
  console.log('Body preview:', bodyText?.substring(0, 200));
  
  // Try to navigate to property-matches
  const matchLink = await page.$('text=پیشنهادهای ملک');
  if (matchLink) {
    console.log('Found property-matches link, clicking...');
    await matchLink.click();
    await page.waitForTimeout(5000);
    const bodyText2 = await page.textContent('body');
    console.log('After click, body length:', bodyText2?.length);
    console.log('After click, preview:', bodyText2?.substring(0, 200));
  } else {
    console.log('Could not find property-matches link');
  }
  
  // Print errors
  console.log('\n=== ERRORS ===');
  console.log('Total:', errors.length);
  errors.forEach(e => console.log(e));
  
  await browser.close();
})();
