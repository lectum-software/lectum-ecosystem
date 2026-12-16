function managedProtection_(sheet, label) {
  return sheet.getProtections(SpreadsheetApp.ProtectionType.RANGE).filter(p => p.getDescription() === label);
}
function protect_(sheet, a1, label) {
  const existing = managedProtection_(sheet, label);
  if (existing.length > 1) throw new Error('Proteções duplicadas.');
  const protection = existing[0] || sheet.getRange(a1).protect().setDescription(label);
  protection.setRange(sheet.getRange(a1)).setWarningOnly(false).addEditor(LECTUM.owner);
  const others = protection.getEditors().filter(u => u.getEmail().toLowerCase() !== LECTUM.owner);
  if (others.length) protection.removeEditors(others);
  if (protection.canDomainEdit()) protection.setDomainEdit(false);
  return protection;
}
function enabled_() { return properties_().getProperty('LECTUM_ENABLED') === 'true'; }
function instalarIntegracao() {
  owner_();
  if (!enabled_()) throw new Error('Ative LECTUM_ENABLED somente depois da revisão e configuração.');
  mac_('configuration-check');
  locked_(() => {
    const table = table_(); protect_(table.sheet, 'L7:M' + table.sheet.getMaxRows(), 'LECTUM-CONTROL');
    const existing = ScriptApp.getProjectTriggers();
    const find = (name) => existing.filter(t => t.getHandlerFunction() === name);
    if (find('registrarEdicaoLectum').length > 1 || find('sincronizarLectum').length > 1) throw new Error('Gatilhos duplicados.');
    const edit = find('registrarEdicaoLectum')[0] || ScriptApp.newTrigger('registrarEdicaoLectum').forSpreadsheet(LECTUM.sheet).onEdit().create();
    if (!find('sincronizarLectum').length) ScriptApp.newTrigger('sincronizarLectum').timeBased().everyMinutes(5).create();
    properties_().setProperty('LECTUM_EDIT_TRIGGER', edit.getUniqueId());
  });
  console.log('Gatilhos configurados. Publicação depende da ativação separada do servidor.');
}
/** Eligibility follows valid sheet content. Column K is retained only for layout compatibility. */
function rereadEntry_(sheet, entry) {
  const range = sheet.getRange(entry.row,2,1,12);
  return { row:entry.row, cells:range.getDisplayValues()[0], formulas:range.getFormulas()[0] };
}
function status_(sheet, entry, message) {
  const range = sheet.getRange(entry.row,12);
  if (range.getDisplayValue() !== message) range.setValue(message);
}
function sameRevision_(state, snap) {
  return Boolean(state && state.status === 'approved' && state.source_revision === snap.source_revision);
}
function eligibilityState_(previous, snap, now) {
  if (sameRevision_(previous,snap)) return previous;
  if (Date.parse(snap.scheduled_at) <= Date.parse(now)) throw validationError_('Horário vencido. Defina uma data futura.');
  // Legacy wire fields now mean validated revision and validation time, not a human approval.
  return { status:'processing', source_revision:snap.source_revision, approved_at:now, photoHash:null };
}
function processRow_(table, entry) {
  const id = entry.cells[0]; const previous = state_(id);
  if (entry.cells[10] === 'Publicado' || (previous && previous.published)) return;
  try {
    if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) throw validationError_('ID inválido.');
    if (table.rows.filter(r => r.cells[0] === id).length !== 1) throw validationError_('ID duplicado.');
    // Old per-row approval locks must no longer prevent drafting edits.
    managedProtection_(table.sheet,'LECTUM-ROW:' + id).forEach(p => p.remove());
    const current = rereadEntry_(table.sheet,entry);
    const metadata = snapshot_(current,false);
    if (sameRevision_(previous,metadata)) return;
    const next = eligibilityState_(previous,metadata,new Date().toISOString());
    saveState_(id,next);
    const snap = snapshot_(current,true);
    const verified = snapshot_(rereadEntry_(table.sheet,entry),false);
    if (metadata.source_revision !== snap.source_revision || snap.source_revision !== verified.source_revision)
      throw new Error('Linha alterada durante a leitura.');
    if (Date.parse(snap.scheduled_at) <= Date.now()) throw validationError_('Horário vencido. Defina uma data futura.');
    saveState_(id,Object.assign({},next,{status:'approved',photoHash:snap.photo ? snap.photo.sha256 : null}));
    status_(table.sheet,entry,'Aguardando agendamento no servidor');
  } catch(error) {
    if (/^[a-zA-Z0-9_-]{1,120}$/.test(id)) saveState_(id,Object.assign({},previous,{status:'pending',last_attempt_at:new Date().toISOString()}));
    status_(table.sheet,entry,error.lectumValidation ? error.message : 'Processamento pendente. Nova tentativa automática.');
  }
}
// Keep the installed handler compatible. Timer processing also covers connector/API writes.
function registrarEdicaoLectum(e) {
  if (!enabled_() || !e || !e.source || e.source.getId() !== LECTUM.sheet || e.range.getSheet().getName() !== LECTUM.tab) return;
  if (e.range.getColumn() > 10 || e.range.getLastColumn() < 2) return;
  sincronizarLectum();
}
function processApprovals_(table) {
  protect_(table.sheet,'L7:M' + table.sheet.getMaxRows(),'LECTUM-CONTROL');
  const waiting = table.rows.filter(entry => entry.cells[10] !== 'Publicado');
  waiting.sort((a,b) => String((state_(a.cells[0]) || {}).last_attempt_at || '').localeCompare(String((state_(b.cells[0]) || {}).last_attempt_at || '')));
  let prepared = 0;
  for (const entry of waiting) {
    if (prepared >= 10) break;
    processRow_(table,entry);
    const state = state_(entry.cells[0]);
    if (state) saveState_(entry.cells[0],Object.assign({},state,{last_attempt_at:new Date().toISOString()}));
    prepared++;
  }
}
function inspect_(table, id, photo) {
  const found = table.rows.filter(r => r.cells[0] === id);
  if (found.length > 1) return { state:'duplicate' };
  if (!found.length) return { state:'missing' };
  const state = state_(id);
  if (!state || state.status !== 'approved') return { state:'pending' };
  let snap;
  try { snap = snapshot_(found[0],photo); }
  catch(error) { if (error.lectumValidation) return {state:'pending'}; throw error; }
  if (!sameRevision_(state,snap) || (photo && snap.photo && snap.photo.sha256 !== state.photoHash)) return {state:'pending'};
  return {state:'approved',source_id:id,source_revision:snap.source_revision,approved_at:state.approved_at,
    scheduled_at:snap.scheduled_at,cells:snap.cells,
    photo:anonymousName_(snap.cells[1]) ? null : photo ? snap.photo : {mime:snap.mime,sha256:state.photoHash}};
}
function sincronizarLectum() {
  owner_(); if (!enabled_()) return;
  locked_(() => { const table = table_(); processApprovals_(table); calendarSync_(table); });
}
