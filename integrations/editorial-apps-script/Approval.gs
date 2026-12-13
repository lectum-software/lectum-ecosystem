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
function protected_(sheet, entry) {
  const valid = (label, a1) => {
    const list = managedProtection_(sheet, label);
    return list.length === 1 && !list[0].isWarningOnly() && !list[0].canDomainEdit() &&
      list[0].getRange().getA1Notation() === a1 &&
      list[0].getEditors().every(u => u.getEmail().toLowerCase() === LECTUM.owner);
  };
  return valid('LECTUM-CONTROL', 'K7:M' + sheet.getMaxRows()) &&
    valid('LECTUM-ROW:' + entry.cells[0], 'B' + entry.row + ':J' + entry.row);
}
function enabled_() { return properties_().getProperty('LECTUM_ENABLED') === 'true'; }
function instalarIntegracao() {
  owner_();
  if (!enabled_()) throw new Error('Ative LECTUM_ENABLED somente depois da revisão e configuração.');
  mac_('configuration-check');
  locked_(() => {
    const table = table_(); protect_(table.sheet, 'K7:M' + table.sheet.getMaxRows(), 'LECTUM-CONTROL');
    const existing = ScriptApp.getProjectTriggers();
    const find = (name) => existing.filter(t => t.getHandlerFunction() === name);
    if (find('registrarEdicaoLectum').length > 1 || find('sincronizarLectum').length > 1) throw new Error('Gatilhos duplicados.');
    const edit = find('registrarEdicaoLectum')[0] || ScriptApp.newTrigger('registrarEdicaoLectum').forSpreadsheet(LECTUM.sheet).onEdit().create();
    if (!find('sincronizarLectum').length) ScriptApp.newTrigger('sincronizarLectum').timeBased().everyMinutes(5).create();
    properties_().setProperty('LECTUM_EDIT_TRIGGER', edit.getUniqueId());
  });
  console.log('Gatilhos configurados. Publicação depende da ativação separada do servidor.');
}
function registrarEdicaoLectum(e) {
  if (!enabled_() || !e || String(e.triggerUid) !== properties_().getProperty('LECTUM_EDIT_TRIGGER') ||
      e.source.getId() !== LECTUM.sheet || e.range.getSheet().getName() !== LECTUM.tab) return;
  locked_(() => {
    const table = table_();
    const start = e.range.getRow(); const end = start + e.range.getNumRows() - 1;
    table.rows.filter(row => row.row >= start && row.row <= end).forEach(entry => {
      const id = entry.cells[0]; if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) return;
      const state = state_(id);
      const singleApproval = e.range.getColumn() === 11 && e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
      if (singleApproval && e.value === 'Pendente') {
        if (state) saveState_(id, Object.assign({}, state, { status: 'pending', approved_at: null }));
        managedProtection_(table.sheet, 'LECTUM-ROW:' + id).forEach(p => p.remove());
        table.sheet.getRange(entry.row,12).setValue('Pendente: aguardando preparação');
        return;
      }
      if (!singleApproval || e.value !== 'Aprovado' || e.oldValue !== 'Pendente') {
        if (state && e.range.getColumn() <= 11) saveState_(id, Object.assign({}, state, { status: 'revoked' }));
        return;
      }
      // A cell value alone is not authorization; only the registered human edit event qualifies.
      const actor = e.user && e.user.getEmail().toLowerCase();
      if (actor !== LECTUM.owner || !state || state.status !== 'ready' ||
          table.rows.filter(r => r.cells[0] === id).length !== 1 || !protected_(table.sheet, entry)) {
        table.sheet.getRange(entry.row,12).setValue('Aprovação não confirmada: volte a Pendente'); return;
      }
      const current = snapshot_(entry, false);
      if (current.source_revision !== state.source_revision || new Date(current.scheduled_at) <= new Date()) {
        saveState_(id, Object.assign({}, state, { status: 'revoked' }));
        table.sheet.getRange(entry.row,12).setValue('Dados alterados: volte a Pendente'); return;
      }
      saveState_(id, Object.assign({}, state, { status: 'approved', approved_at: new Date().toISOString() }));
      table.sheet.getRange(entry.row,12).setValue('Aprovado: aguardando confirmação do servidor');
    });
  });
}
function prepare_(table) {
  protect_(table.sheet, 'K7:M' + table.sheet.getMaxRows(), 'LECTUM-CONTROL');
  let prepared = 0;
  table.rows.forEach(entry => {
    if (prepared >= 10) return;
    const id = entry.cells[0];
    if (entry.cells[9] !== 'Pendente' || !/^[a-zA-Z0-9_-]{1,120}$/.test(id) ||
        table.rows.filter(r => r.cells[0] === id).length !== 1) return;
    try {
      const old = state_(id); const metadata = snapshot_(entry, false);
      if (old && old.status === 'ready' && old.source_revision === metadata.source_revision && protected_(table.sheet, entry)) return;
      const snap = snapshot_(entry, true);
      if (new Date(snap.scheduled_at) <= new Date()) return;
      protect_(table.sheet, 'B' + entry.row + ':J' + entry.row, 'LECTUM-ROW:' + id);
      // Re-read after protecting the row. Preparers must not share the owner's Google identity.
      const reread = Object.assign({}, entry, {
        cells: table.sheet.getRange(entry.row,2,1,12).getDisplayValues()[0],
        formulas: table.sheet.getRange(entry.row,2,1,12).getFormulas()[0] });
      const verified = snapshot_(reread, false);
      if (reread.cells[9] !== 'Pendente' || verified.source_revision !== snap.source_revision) throw new Error('Dados alterados.');
      if (old && old.status === 'ready' && old.source_revision === snap.source_revision) return;
      saveState_(id, { status: 'ready', source_revision: snap.source_revision,
        photoHash: snap.photo.sha256, prepared_at: new Date().toISOString() });
      table.sheet.getRange(entry.row,12).setValue('Pronto para sua aprovação'); prepared++;
    } catch (_) { table.sheet.getRange(entry.row,12).setValue('Revisar campos, foto e horário'); }
  });
}
function inspect_(table, id, photo) {
  const found = table.rows.filter(r => r.cells[0] === id);
  if (found.length > 1) return { state: 'duplicate' };
  if (!found.length) return { state: 'missing' };
  const entry = found[0]; const state = state_(id);
  if (!state || state.status !== 'approved' || entry.cells[9] !== 'Aprovado' || !protected_(table.sheet, entry)) return { state: 'pending' };
  const snap = snapshot_(entry, photo);
  if (snap.source_revision !== state.source_revision || (photo && snap.photo.sha256 !== state.photoHash)) {
    saveState_(id, Object.assign({}, state, { status: 'revoked' })); return { state: 'pending' };
  }
  return { state: 'approved', source_id: id, source_revision: snap.source_revision,
    approved_at: state.approved_at, scheduled_at: snap.scheduled_at, cells: snap.cells,
    photo: photo ? snap.photo : { mime: snap.mime, sha256: state.photoHash } };
}
function sincronizarLectum() {
  owner_(); if (!enabled_()) return;
  locked_(() => { const table = table_(); prepare_(table); calendarSync_(table); });
}
