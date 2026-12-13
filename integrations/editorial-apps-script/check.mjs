import assert from 'node:assert/strict';
import {createHmac, createHash, randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const root = new URL('./', import.meta.url);
const key = randomBytes(32).toString('hex');
const toSigned = buffer => [...buffer].map(b => b > 127 ? b - 256 : b);
// Only cryptographic host primitives are adapted. No Google service behavior is simulated.
const context = vm.createContext({
  PropertiesService: {getScriptProperties: () => ({getProperty: name => name === 'LECTUM_BRIDGE_SECRET' ? key : null})},
  Utilities: {Charset:{UTF_8:'utf8'}, DigestAlgorithm:{SHA_256:'sha256'},
    computeDigest: (algorithm,text) => toSigned(createHash(algorithm).update(text).digest()),
    computeHmacSha256Signature: (text,secret) => toSigned(createHmac('sha256',secret).update(text).digest())}
});
for (const name of ['Core.gs','Approval.gs','Bridge.gs','Calendar.gs']) {
  new vm.Script(readFileSync(new URL(name,root),'utf8'),{filename:name}).runInContext(context);
}
const value = 'response\nnonce\n' + JSON.stringify({name:'João',text:'ação\nexemplo'});
context.value = value;
assert.equal(vm.runInContext('mac_(value)', context), createHmac('sha256',key).update(value).digest('hex'));
assert.equal(vm.runInContext('digest_(value)',context),createHash('sha256').update(value).digest('hex'));
assert.equal(vm.runInContext('equal_("abc","abd")',context),false);
assert.equal(vm.runInContext('equal_("abc","abc")',context),true);
assert.equal(vm.runInContext('fileId_("https://drive.google.com/file/d/approved-file/view?usp=drive_link")',context),'approved-file');
for (const url of ['file:///private','https://drive.google.com.evil.invalid/file/d/x/view','https://evil.invalid/photo.jpg']) {
  context.link = url; assert.throws(() => vm.runInContext('fileId_(link)',context));
}
const manifest = JSON.parse(readFileSync(new URL('appsscript.json',root),'utf8'));
assert(!manifest.oauthScopes.some(s => s.includes('external_request') || s.endsWith('/drive') || s.endsWith('/calendar')));
console.log('Apps Script syntax, cross-runtime HMAC, digest and Drive URL restrictions passed. Google lifecycle E2E still required.');
