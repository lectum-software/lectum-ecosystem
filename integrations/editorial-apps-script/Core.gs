/** Standalone private project; never share this project with the drafting AI. */
const LECTUM = Object.freeze({
  sheet: '1tg6Q5fmo-KGz9SSmTJjhfq4K-KTHktMCUJMdzpkD-t0',
  folder: '1EK6LzkvHtR-QHPjPZID73IB_W2r8z6tY',
  owner: PropertiesService.getScriptProperties().getProperty('LECTUM_OWNER_EMAIL') || '', zone: 'America/Sao_Paulo', tab: 'Publicações',
  headers: ['ID','Nome público','Foto (link)','Título','Descrição','Comunidade',
    'Data de publicação','Horário','Fuso','Aprovação','Situação Lectum','Link publicado']
});
function properties_() { return PropertiesService.getScriptProperties(); }
function hex_(bytes) { return bytes.map(b => ('0' + ((b + 256) % 256).toString(16)).slice(-2)).join(''); }
function digest_(value) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)); }
function binaryDigest_(bytes) { return hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)); }
function mac_(text) {
  const key = properties_().getProperty('LECTUM_BRIDGE_SECRET') || '';
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Error('Configure a chave exclusiva da integração.');
  return hex_(Utilities.computeHmacSha256Signature(text, key, Utilities.Charset.UTF_8));
}
function owner_() {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(LECTUM.owner) || Session.getEffectiveUser().getEmail().toLowerCase() !== LECTUM.owner) throw new Error('Conta incorreta.');
}
function locked_(fn) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try { return fn(); } finally { lock.releaseLock(); }
}
function state_(id) { const value = properties_().getProperty('row:' + id); return value ? JSON.parse(value) : null; }
function saveState_(id, state) { properties_().setProperty('row:' + id, JSON.stringify(state)); }
function validationError_(message) { const error = new Error(message); error.lectumValidation = true; return error; }
function table_() {
  owner_();
  const source = Drive.Files.get(LECTUM.sheet, { fields: 'trashed,owners(emailAddress)' });
  if (source.trashed || !(source.owners || []).some(o => String(o.emailAddress).toLowerCase() === LECTUM.owner))
    throw new Error('Propriedade da planilha alterada.');
  const ss = SpreadsheetApp.openById(LECTUM.sheet);
  const sheet = ss.getSheetByName(LECTUM.tab);
  if (!sheet || ss.getSpreadsheetTimeZone() !== LECTUM.zone || sheet.getMaxColumns() < 13 ||
      sheet.getMaxRows() > 5000) throw new Error('Confira a estrutura e o fuso da planilha.');
  if (JSON.stringify(sheet.getRange('B6:M6').getDisplayValues()[0]) !== JSON.stringify(LECTUM.headers))
    throw new Error('Cabeçalhos divergentes.');
  const rows = [];
  const last = Math.min(sheet.getLastRow(), sheet.getMaxRows());
  for (let start = 7; start <= last; start += 250) {
    const count = Math.min(250, last - start + 1);
    const range = sheet.getRange(start, 2, count, 12);
    const values = range.getDisplayValues(); const formulas = range.getFormulas();
    values.forEach((cells, i) => {
      if (!cells[0] && !cells[3]) return;
      rows.push({ row: start + i, cells, formulas: formulas[i] });
    });
  }
  if (rows.length > 300) throw new Error('Limite inicial de 300 linhas atingido.');
  return { sheet, rows };
}
function fileId_(link) {
  const match = /^https:\/\/drive\.google\.com\/(?:file\/d\/([\w-]+)(?:\/view)?(?:\?[^#]*)?|open\?id=([\w-]+))$/.exec(link);
  if (!match) throw validationError_('Use o link de um arquivo da pasta de fotos.');
  return match[1] || match[2];
}
function schedule_(date, time) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date);
  const iso = match ? match[3] + '-' + match[2] + '-' + match[1] : date;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso) || !/^\d{2}:\d{2}(?::00)?$/.test(time)) throw validationError_('Data ou horário inválido.');
  const text = iso + ' ' + time.slice(0,5);
  let result;
  try { result = Utilities.parseDate(text, LECTUM.zone, 'yyyy-MM-dd HH:mm'); }
  catch (_) { throw validationError_('Data inválida.'); }
  if (Utilities.formatDate(result, LECTUM.zone, 'yyyy-MM-dd HH:mm') !== text) throw validationError_('Data inválida.');
  return result.toISOString();
}
function anonymousName_(name) {
  return String(name).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase() === 'anonimo';
}
function publicationCells_(entry) {
  const cells = entry.cells.slice(0,9);
  if (anonymousName_(cells[1])) { cells[1] = 'Anônimo'; cells[2] = ''; }
  else cells[2] = cells[2].trim();
  return cells;
}
function validatedPublicationCells_(entry) {
  const cells = publicationCells_(entry);
  const anonymous = anonymousName_(cells[1]);
  if (entry.formulas.slice(0,9).some((v,i) => v && !(anonymous && i === 2)) || cells.some((v,i) => !v.trim() && i !== 2) ||
    !/^[a-zA-Z0-9_-]{1,120}$/.test(cells[0]) || cells[1].length < 2 || cells[1].length > 120 ||
    cells[3].length < 5 || cells[3].length > 200 || cells[4].length < 10 || cells[4].length > 10000 ||
    cells[8] !== LECTUM.zone) throw validationError_('Linha incompleta ou inválida.');
  return cells;
}
function snapshot_(entry, bytes) {
  const cells = validatedPublicationCells_(entry);
  const anonymous = anonymousName_(cells[1]);
  if (anonymous || !cells[2]) return { cells, source_id:cells[0], source_revision:digest_(JSON.stringify([cells,anonymous ? 'anonymous' : 'no-photo'])),
    scheduled_at:schedule_(cells[6],cells[7]), photo:null };
  const fileId = fileId_(cells[2]);
  const file = Drive.Files.get(fileId, { fields: 'id,mimeType,trashed,size,version,md5Checksum,parents,modifiedTime' });
  if (file.trashed || !(file.parents || []).includes(LECTUM.folder) ||
    !['image/jpeg','image/png','image/webp'].includes(file.mimeType) || !file.md5Checksum ||
    !file.version || Number(file.size) <= 0 || Number(file.size) > 5242880) throw validationError_('Foto inválida.');
  const revision = digest_(JSON.stringify([cells, fileId, file.version, file.md5Checksum]));
  const value = { cells, source_id: cells[0], source_revision: revision,
    scheduled_at: schedule_(cells[6], cells[7]), fileId, mime: file.mimeType, photo_modified_at: file.modifiedTime };
  if (bytes) {
    const data = DriveApp.getFileById(fileId).getBlob().getBytes();
    if (data.length > 5242880 || hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, data)) !== file.md5Checksum)
      throw new Error('A foto mudou durante a leitura.');
    value.photo = { mime: file.mimeType, sha256: binaryDigest_(data), base64: Utilities.base64Encode(data) };
  }
  return value;
}
