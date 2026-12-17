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

const entry = {cells:['post-1','João Pedro','https://drive.google.com/file/d/photo/view','Título válido',
  'Descrição completa da publicação','TDAH','20/12/2026','10:00','America/Sao_Paulo',''],formulas:Array(12).fill('')};
context.entry=entry;
for (const name of ['Anonimo','Anônimo',' ANÔNIMO ','anonimo','Ano\u0302nimo']) {
  context.name=name;
  assert.equal(vm.runInContext('anonymousName_(name)',context),true);
  context.entry={...entry,cells:[...entry.cells]};context.entry.cells[1]=name;
  const cells=vm.runInContext('publicationCells_(entry)',context);
  assert.equal(cells[1],'Anônimo'); assert.equal(cells[2],'');
}
context.entry=entry;
for (const approval of ['', 'Pendente', 'Aprovado', 'Reprovado']) {
  entry.cells[9]=approval;
  assert.equal(JSON.stringify(vm.runInContext('publicationCells_(entry)',context)),JSON.stringify(entry.cells.slice(0,9)));
}
context.snap={source_revision:'new',scheduled_at:'2026-12-20T13:00:00.000Z'};
context.now='2026-12-16T19:00:00.000Z';
const next=vm.runInContext('eligibilityState_(null,snap,now)',context);
assert.equal(next.status,'processing');assert.equal(next.approved_at,context.now);
context.previous={...next,status:'approved'};
assert.equal(vm.runInContext('eligibilityState_(previous,snap,now)',context),context.previous);
context.snap={...context.snap,source_revision:'changed'};
assert.equal(vm.runInContext('eligibilityState_(previous,snap,now)',context).source_revision,'changed');
context.snap.scheduled_at=context.now;
assert.throws(()=>vm.runInContext('eligibilityState_(previous,snap,now)',context));
console.log('Automatic eligibility: column K ignored, stable revisions preserved, changes reprocessed, past dates blocked, anonymous photo omitted.');

// Validate cross-file helper references used by the installed trigger and web app.
const bundle=['Core.gs','Approval.gs','Bridge.gs','Calendar.gs'].map(name=>readFileSync(new URL(name,root),'utf8')).join('\n');
const defined=new Set([...bundle.matchAll(/function\s+(\w+)\s*\(/g)].map(match=>match[1]));
for (const match of bundle.matchAll(/(?<![.\w])([A-Za-z]\w*_)\s*\(/g)) assert(defined.has(match[1]), 'Missing Apps Script helper: '+match[1]);
for (const name of ['instalarIntegracao','registrarEdicaoLectum','sincronizarLectum','doPost']) assert(defined.has(name), 'Missing Apps Script entry point: '+name);

// Pure cell validation: no Google services or date parsing are simulated.
context.entry={...entry,cells:[...entry.cells],formulas:[...entry.formulas]};
context.entry.cells[2]='   ';
assert.equal(vm.runInContext('validatedPublicationCells_(entry)[2]',context),'');
assert.equal(vm.runInContext('validatedPublicationCells_(entry)[1]',context),'João Pedro');
context.entry.formulas[2]='=HYPERLINK("https://example.test")';
assert.throws(()=>vm.runInContext('validatedPublicationCells_(entry)',context));
context.entry.formulas[2]='';
context.entry.cells[1]='';
assert.throws(()=>vm.runInContext('validatedPublicationCells_(entry)',context));
context.entry.cells[1]='Anônimo';
context.entry.formulas[2]='=IGNORED()';
assert.equal(vm.runInContext('validatedPublicationCells_(entry)[2]',context),'');
console.log('Named authors accept blank photo cells; missing names and used formulas still rejected.');
