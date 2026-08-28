const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  
  const errors = [];
  page.on('console', msg => {
    if (msg.type() === 'error') errors.push('CONSOLE: ' + msg.text());
  });
  page.on('pageerror', err => errors.push('PAGE ERROR: ' + err.message));
  
  console.log('Navigating to login...');
  await page.goto('http://localhost:3000/', { waitUntil: 'networkidle', timeout: 30000 });
  console.log('Page loaded, URL:', page.url());
  
  console.log('Logging in...');
  await page.fill('input[type="email"]', 'admin@crm.ir');
  await page.fill('input[type="password"]', 'admin123');
  await page.click('button[type="submit"]');
  await page.waitForTimeout(5000);
  
  console.log('After login, URL:', page.url());
  const bodyText = await page.textContent('body');
  console.log('Body text length:', bodyText?.length);
  
  // Try to navigate to property-matches
  console.log('Looking for property-matches link...');
  const matchLink = await page.$('text=پیشنهادهای ملک');
  if (matchLink) {
    console.log('Found, clicking...');
    await matchLink.click();
    await page.waitForTimeout(5000);
    console.log('After click, URL:', page.url());
    const bodyText2 = await page.textContent('body');
    console.log('Body text length after click:', bodyText2?.length);
  } else {
    console.log('Could not find property-matches link');
  }
  
  console.log('\n=== ERRORS ===');
  console.log('Total errors:', errors.length);
  errors.forEach(e => console.log(e));
  
  await browser.close();
})();
