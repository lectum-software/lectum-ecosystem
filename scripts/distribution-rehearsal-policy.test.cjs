const assert = require('node:assert/strict');
const test = require('node:test');
const p = require('./distribution-rehearsal-policy.cjs');
test('local contact exception requires development, opt-in and exact local browser origin', () => {
  const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
  const ts = require('../frontend/node_modules/typescript');
  const source = fs.readFileSync(path.join(__dirname, '../frontend/src/utils/external-url.ts'), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  const url = 'http://127.0.0.1:3195/rehearsal/contact';
  for (const [mode, enabled, origin, accepted] of [
    ['development', 'true', 'http://127.0.0.1:3195', true],
    ['production', 'true', 'http://127.0.0.1:3195', false],
    ['development', 'false', 'http://127.0.0.1:3195', false],
    ['development', 'true', 'https://www.lectum.com.br', false],
  ]) {
    const context = { exports: {}, URL, process: { env: { NODE_ENV: mode, NEXT_PUBLIC_LOCAL_REHEARSAL_CONTACT: enabled } }, window: { location: { origin } } };
    vm.runInNewContext(code, context);
    const normalize = context.exports.normalizeTrustedWhatsAppUrl;
    assert.equal(normalize(url), accepted ? url : null);
    assert.equal(normalize(url + '?redirect=https://evil.test'), null);
    assert.equal(normalize('https://evil.test'), null);
    assert.equal(normalize('https://wa.me/123'), 'https://wa.me/123');
  }
});
test('only the dedicated loopback database is accepted', () => {
  p.assertDatabase(p.DATABASE);
  for (const value of [p.DATABASE.replace('127.0.0.1', 'prod'), p.DATABASE.replace('public_rehearsal', 'distribution_test'), p.DATABASE + '?host=prod'])
    assert.throws(() => p.assertDatabase(value));
});
test('public reads cannot target arbitrary hosts, credentials or write endpoints', () => {
  assert.ok(p.allowedPublic(p.API + '/api/private/community/feed/posts?page=1'));
  for (const value of ['http://127.0.0.1/secrets', p.API + '/api/admin/users', p.API + '/api/private/directory/psychologists/a/contact', 'https://api.lectum.com.br.evil.test/public/files/a', 'https://u:p@api.lectum.com.br/public/files/a'])
    assert.equal(p.allowedPublic(value), false);
});
test('profile projection discards contact and private fields', () => {
  const value = p.professional({ id: 'a', name: 'Public', email: 'private', whatsapp_url: 'secret', cpf: 'secret', verified: true });
  assert.equal(value.verified, true);
  assert.equal(JSON.stringify(value).includes('secret'), false);
  assert.equal('email' in value, false);
});
test('HLS resources including keys use registered local URLs', () => {
  const urls = [];
  const body = p.rewriteManifest('#EXTM3U\n#EXT-X-KEY:URI="key"\nsegment.ts\n', 'https://' + p.CDN + '/v/index.m3u8', u => { urls.push(u); return '/local/' + urls.length; });
  assert.equal(urls.length, 2);
  assert.ok(body.includes('URI="/local/1"'));
  assert.ok(body.includes('/local/2'));
});
