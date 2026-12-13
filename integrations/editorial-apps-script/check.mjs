import assert from 'node:assert/strict';
import {createHmac, createHash, randomBytes} from 'node:crypto';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const root = new URL('./', import.meta.url);
const key = randomBytes(32).toString('hex');
const toSigned = buffer => [...buffer].map(b => b > 127 ? b - 256 : b);
// Only cryptographic host primitives are adapted. No Google service behavior is simulated.
const context = vm.createContext({
  PropertiesService: {getScriptProperties: () => ({getProperty: name => name === 'LECTUM_BRIDGE_SECRET' ? key : name === 'LECTUM_OWNER_EMAIL' ? 'owner@example.test' : null})},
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

const entry = {
  cells:['post-1','Nome autorizado','https://drive.google.com/file/d/photo/view','Título revisado',
    'Descrição revisada pela pessoa responsável','TDAH','20/12/2026','10:00','America/Sao_Paulo','Aprovado','',''],
  formulas:Array(12).fill('')
};
context.entry = entry;
context.actor = 'owner@example.test';
context.approvedAt = '2026-12-13T19:00:00.000Z';
const request = vm.runInContext('approvalRequest_(entry,actor,approvedAt)',context);
assert.equal(request.status,'processing');
assert.equal(request.approved_at,context.approvedAt);
assert.equal(request.source_revision,null);
context.request = request;
assert.equal(vm.runInContext('approvalProblem_(request,entry)',context),null);
context.actor = 'preparer@example.test';
assert.throws(() => vm.runInContext('approvalRequest_(entry,actor,approvedAt)',context));
context.actor = '';
assert.throws(() => vm.runInContext('approvalRequest_(entry,actor,approvedAt)',context));
assert.equal(vm.runInContext('approvalProblem_(null,entry)',context),'unauthorized');
const check = (state,row,snapshot) => {
  context.stateToCheck=state; context.rowToCheck=row; context.snapshotToCheck=snapshot;
  return vm.runInContext('approvalProblem_(stateToCheck,rowToCheck,snapshotToCheck)',context);
};
const snap = {source_revision:'revision-at-approval',photo_modified_at:'2026-12-12T19:00:00.000Z',
  scheduled_at:'2026-12-20T13:00:00.000Z'};
assert.equal(check(request,entry,snap),null);
const retry = {...request,source_revision:snap.source_revision,last_attempt_at:'2026-12-13T19:05:00.000Z'};
assert.equal(check(retry,entry,snap),null);
assert.equal(retry.approved_at,request.approved_at);
assert.equal(check(retry,entry,{...snap,source_revision:'other-photo-version'}),'changed');
assert.equal(check(request,entry,{...snap,photo_modified_at:'2026-12-13T19:01:00.000Z'}),'changed');
assert.equal(check(request,entry,{...snap,photo_modified_at:undefined}),'photo_unverified');
assert.equal(check(request,entry,{...snap,scheduled_at:context.approvedAt}),'invalid_schedule');
for (const column of [0,1,2,3,4,5,6,7,8]) {
  const changed = structuredClone(entry); changed.cells[column] += ' changed';
  assert.equal(check(request,changed,snap),'changed');
}
const formula = structuredClone(entry); formula.formulas[3]='="Título revisado"';
assert.equal(check(request,formula,snap),'changed');
const withdrawn = structuredClone(entry); withdrawn.cells[9]='Pendente';
assert.equal(check(request,withdrawn,snap),'withdrawn');
const returnFields = structuredClone(entry); returnFields.cells[10]='Processando'; returnFields.cells[11]='https://example.test';
assert.equal(check(request,returnFields,snap),null);
for (const status of ['pending','invalid','revoked','ready']) {
  assert.equal(check({...request,status},entry,snap),'unauthorized');
}
console.log('Approval policy passed: one human action, retry without a new approval, changed content/photo, withdrawal and API-only values rejected.');
