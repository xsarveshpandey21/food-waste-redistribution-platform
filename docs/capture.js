// Visit every tab of the FoodShare app, take a screenshot, and record element boxes for annotation.
const { chromium } = require('C:/Users/sarve/DATA DESCRIBER/frontend/node_modules/playwright-core');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:5173';
const OUT = process.argv[2];
fs.mkdirSync(OUT, { recursive: true });

const PASS = 'Demo@1234';
let n = 0;

async function collect(page) {
  return page.evaluate(() => {
    const sel =
      'h1,h2,h3,button,a,input,select,textarea,label,table,th,[role=tab],.leaflet-container,svg.recharts-surface,[role=alert],nav,aside,header';
    const out = [];
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none') continue;
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.className && el.className.baseVal === undefined ? el.className : '').toString().slice(0, 80),
        text: (el.innerText || el.value || el.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 80),
        aria: el.getAttribute('aria-label') || '',
        href: el.getAttribute('href') || '',
        x: Math.round(r.left + scrollX),
        y: Math.round(r.top + scrollY),
        w: Math.round(r.width),
        h: Math.round(r.height),
      });
    }
    return { url: location.pathname, height: document.documentElement.scrollHeight, els: out };
  });
}

async function shot(page, name) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.mouse.move(5, 895); // park the mouse so no hover tooltip shows
  await page.waitForTimeout(1500);
  n += 1;
  const file = `${String(n).padStart(2, '0')}-${name}`;
  const info = await collect(page);
  const h = Math.min(info.height, 2000);
  // Grow the viewport to the page height so the fixed sidebar spans the whole shot
  await page.setViewportSize({ width: 1440, height: Math.max(900, h) });
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, file + '.png'), clip: { x: 0, y: 0, width: 1440, height: h } });
  await page.setViewportSize({ width: 1440, height: 900 });
  info.height = h;
  fs.writeFileSync(path.join(OUT, file + '.json'), JSON.stringify(info, null, 1));
  console.log('shot', file, info.url);
}

async function go(page, url, name) {
  await page.goto(BASE + url);
  await shot(page, name);
}

async function login(page, email, pass = PASS) {
  await page.evaluate(() => localStorage.clear());
  await page.goto(BASE + '/login');
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[autocomplete=current-password]').fill(pass);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
  await page.waitForTimeout(4500); // let the "Welcome back" toast disappear
}

async function openFirst(page, hrefPrefix, exclude, name) {
  const links = page.locator(`a[href^="${hrefPrefix}"]`);
  const count = await links.count();
  for (let i = 0; i < count; i++) {
    const href = await links.nth(i).getAttribute('href');
    if (href === hrefPrefix || (exclude && href.includes(exclude))) continue;
    if (href.replace(hrefPrefix, '').length < 6) continue;
    await page.goto(BASE + href);
    await shot(page, name);
    return;
  }
  console.log('no link for', name);
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  // Dark UI, captured at 2x pixel density so the screenshots stay sharp when zoomed in the PDF
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('fs-color-mode', 'dark'); } catch {}
  });
  const page = await ctx.newPage();

  // Public
  await go(page, '/', 'public-landing');
  await go(page, '/about', 'public-about');
  await go(page, '/how-it-works', 'public-how-it-works');
  await go(page, '/register', 'auth-register');
  await go(page, '/login', 'auth-login');

  // Donor
  await login(page, 'donor@demo.test');
  await shot(page, 'donor-dashboard');
  await go(page, '/donor/donations/new', 'donor-new-donation');
  await go(page, '/donor/donations', 'donor-my-donations');
  await openFirst(page, '/donor/donations/', '/new', 'donor-donation-detail');
  await go(page, '/donor/requests', 'donor-requests-inbox');
  await go(page, '/donor/nearby-ngos', 'donor-nearby-ngos');
  await go(page, '/notifications', 'shared-notifications');
  await go(page, '/complaints/new', 'shared-report-issue');
  await go(page, '/profile', 'shared-profile');

  // Recipient (NGO)
  await login(page, 'ngo@demo.test');
  await shot(page, 'ngo-dashboard');
  await go(page, '/recipient/browse', 'ngo-find-food');
  await openFirst(page, '/recipient/donations/', null, 'ngo-donation-detail');
  await go(page, '/recipient/requests', 'ngo-my-requests');
  await openFirst(page, '/recipient/requests/', null, 'ngo-request-detail');

  // Volunteer
  await login(page, 'volunteer@demo.test');
  await shot(page, 'volunteer-dashboard');
  await go(page, '/volunteer/available', 'volunteer-available-pickups');
  await go(page, '/volunteer/tasks', 'volunteer-my-tasks');
  await openFirst(page, '/volunteer/tasks/', null, 'volunteer-task-detail');

  // Admin
  await login(page, 'admin@demo.test');
  await shot(page, 'admin-dashboard');
  for (const t of ['users', 'donations', 'requests', 'deliveries', 'complaints']) {
    await go(page, '/admin/' + t, 'admin-' + t);
  }

  await browser.close();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
