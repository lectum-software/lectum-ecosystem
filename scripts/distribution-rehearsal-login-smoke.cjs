const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = 'http://127.0.0.1:3195';
(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto(base + '/rehearsal/login');
    await page.getByRole('button', { name: 'Entrar nas preferencias' }).click();
    await page.waitForURL('**/app/perfil/preferencias-de-conteudo', { timeout: 120000 });
    await page.getByRole('heading', { name: 'Temas de interesse', exact: true }).waitFor({ timeout: 60000 });
    const cookies = await context.cookies(base);
    const token = cookies.find(c => c.name === 'lectum_user_session')?.value ?? cookies.find(c => c.name === 'lectum.token')?.value;
    assert.ok(token);
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
    assert.equal(payload.id, 'rehearsal-preferences-tester');
    const headers = { Origin: base, Authorization: `Bearer ${token}`, 'x-device': payload.device_id };
    const api = 'http://127.0.0.1:3350';
    const url = api + '/api/private/account/content-preferences';
    const before = await context.request.get(url, { headers });
    assert.equal(before.status(), 200);
    const original = (await before.json()).data;
    const saved = await context.request.put(url + '/theme-selection', { headers, data: { communityIds: original.communityIds } });
    assert.equal(saved.status(), 200);
    const read = await context.request.get(url, { headers });
    assert.deepEqual((await read.json()).data.communityIds, original.communityIds);
    const blocked = await context.request.post(api + '/api/private/account/delete', { headers, data: {} });
    assert.equal(blocked.status(), 403);
    const crossOrigin = await context.request.post(base + '/rehearsal/login', { headers: { Origin: 'https://example.invalid', 'x-device': 'test-device' } });
    assert.equal(crossOrigin.status(), 403);
    await page.screenshot({ path: '.tmp/rehearsal-preferences-mobile.png', fullPage: true });
    await page.setViewportSize({ width: 1440, height: 1000 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    console.log('PASS: local account, preferences read/write, cross-origin and unrelated writes blocked');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
