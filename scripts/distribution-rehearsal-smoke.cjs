const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const local = 'http://127.0.0.1:3195';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const external = [], failures = [], flows = [];
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (!['127.0.0.1', 'localhost'].includes(url.hostname)) {
        external.push(url.origin); return route.abort();
      }
      return route.continue();
    });
    const page = await context.newPage();
    const before = await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json();
    page.on('response', async response => {
      if (response.status() >= 400) failures.push([response.status(), response.url().split('?')[0]]);
      if (response.url().includes('/feed/distribution')) flows.push(await response.json().catch(() => null));
      if (response.url().includes('/analytics/distribution-exposure')) console.log('MEASUREMENT', response.status(), await response.json().catch(() => null));
    });
    await page.goto(local, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.locator('video').first().waitFor({ state: 'attached', timeout: 60000 });
    assert.equal(await page.getByText('Carregando feed da comunidade', { exact: true }).count(), 0,
      'Public feed loads before answering cookies or optional themes');
    assert.equal(flows.length, 0, 'No personalized feed request before consent');
    const unmeasured = await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json();
    assert.equal(unmeasured.exposures, before.exposures, 'Contextual feed does not register exposures without consent');
    assert.equal(unmeasured.results, before.results, 'Contextual feed does not register contact results without consent');
    await page.getByRole('button', { name: 'ACEITAR COOKIES', exact: true }).click();
    await page.getByRole('button', { name: 'Pular', exact: true }).click();
    await page.waitForTimeout(4000);
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
    await page.locator('video').first().waitFor({ timeout: 60000 });
    const video = page.locator('video').first();
    await video.scrollIntoViewIfNeeded();
    await video.evaluate(v => { v.muted = true; void v.play().catch(() => {}); });
    await page.waitForFunction(() => [...document.querySelectorAll('video')].some(v => v.currentTime > 0 && v.videoWidth > 0), undefined, { timeout: 90000 });
    await video.evaluate(v => v.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(10000);
    console.log('PLAYBACK', await video.evaluate(v => ({ ready: v.readyState, time: v.currentTime, width: v.videoWidth, error: v.error?.code })));
    console.log('FLOWS', flows.map(v => ({ status: v?.status, keys: Object.keys(v || {}) })));
    console.log('FAILURES', failures);
    console.log('EXTERNAL', external);
    console.log('STATUS', await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json());
    await page.screenshot({ path: '.tmp/task497-mobile.png' });
    assert.equal(external.filter(origin => origin !== 'http://local.adguard.org').length, 0, 'No application external browser calls (machine AdGuard injection blocked separately)');
    assert.ok(await video.evaluate(v => v.currentTime > 0 && v.videoWidth > 0), 'Real video playback');
    const measured = await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json();
    assert.ok(measured.qualified > before.qualified, 'Actual HLS playback qualifies a local exposure');
    await page.locator('[data-community-video-contact]').first().click();
    await page.getByRole('button', { name: 'Entendi, continuar para o WhatsApp' }).click();
    await page.waitForTimeout(7000);
    console.log('CONTACT_PAGES', context.pages().map(p => p.url()));
    console.log('CONTACT_STATUS', await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json());
    console.log('CONTACT_TEXT', (await page.locator('body').innerText()).slice(0,1400));
    assert.ok(context.pages().some(p => p.url() === local + '/rehearsal/contact'), 'WhatsApp intercepted locally');
    const contacted = await (await context.request.get('http://127.0.0.1:3350/rehearsal/status')).json();
    assert.equal(contacted.results, before.results + 1, 'One confirmed local contact result');
    await page.goto(local, { waitUntil: 'domcontentloaded' });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.waitForTimeout(5000);
    await page.screenshot({ path: '.tmp/task497-desktop.png' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No desktop overflow');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
