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
function approvalCellsHash_(entry) {
  return digest_(JSON.stringify([entry.cells.slice(0,9), entry.formulas.slice(0,10)]));
}
function approvalRequest_(entry, actor, approvedAt) {
  if (actor !== LECTUM.owner || !actor || entry.cells[9] !== 'Aprovado' ||
      !/^[a-zA-Z0-9_-]{1,120}$/.test(entry.cells[0])) throw new Error('Evento de aprovação inválido.');
  return { status:'processing', cells_hash:approvalCellsHash_(entry), approved_at:approvedAt,
    source_revision:null, photoHash:null, last_attempt_at:null };
}
// These checks are shared by immediate processing and timer retries.
function approvalProblem_(state, entry, snapshot) {
  if (!state || state.status !== 'processing' || !state.approved_at || !state.cells_hash) return 'unauthorized';
  if (entry.cells[9] !== 'Aprovado') return 'withdrawn';
  if (approvalCellsHash_(entry) !== state.cells_hash) return 'changed';
  if (!snapshot) return null;
  if (state.source_revision && snapshot.source_revision !== state.source_revision) return 'changed';
  const photoTime = Date.parse(snapshot.photo_modified_at);
  if (!Number.isFinite(photoTime)) return 'photo_unverified';
  if (photoTime > Date.parse(state.approved_at)) return 'changed';
  if (Date.parse(snapshot.scheduled_at) <= Date.parse(state.approved_at)) return 'invalid_schedule';
  return null;
}
function rereadEntry_(sheet, entry) {
  const range = sheet.getRange(entry.row,2,1,12);
  return { row:entry.row, cells:range.getDisplayValues()[0], formulas:range.getFormulas()[0] };
}
function status_(sheet, entry, message) {
  const range = sheet.getRange(entry.row,12);
  if (range.getDisplayValue() !== message) range.setValue(message);
}
function stopApproval_(table, entry, state, problem) {
  if (problem === 'photo_unverified') {
    status_(table.sheet,entry,'Aprovado: conferência da foto pendente. Nova tentativa automática.'); return;
  }
  const messages = {
    unauthorized:'Aprovação não registrada. Confira o acesso da conta responsável.',
    withdrawn:'Pendente: aguardando sua aprovação',
    changed:'Dados alterados após a aprovação. Revise e aprove a nova versão.',
    photo_unverified:'Aprovado: não foi possível conferir a versão da foto.',
    invalid_schedule:'Horário inválido: a data deve ser posterior à sua aprovação.',
    duplicate:'ID duplicado: corrija o ID e aprove a linha novamente.',
    expired:'Horário vencido durante o processamento. Defina um novo horário e aprove.'
  };
  saveState_(entry.cells[0], Object.assign({},state,{status:problem === 'withdrawn' ? 'pending' : 'revoked'}));
  status_(table.sheet,entry,messages[problem]);
}
function processApproval_(table, entry) {
  const id = entry.cells[0]; let state = state_(id);
  if (!state || state.status !== 'processing') return;
  state = Object.assign({},state,{last_attempt_at:new Date().toISOString()});
  saveState_(id,state);
  try {
    if (table.rows.filter(row => row.cells[0] === id).length !== 1) {
      stopApproval_(table,entry,state,'duplicate'); return;
    }
    let current = rereadEntry_(table.sheet,entry);
    let problem = approvalProblem_(state,current);
    if (problem) { stopApproval_(table,entry,state,problem); return; }
    protect_(table.sheet,'B' + entry.row + ':J' + entry.row,'LECTUM-ROW:' + id);
    current = rereadEntry_(table.sheet,entry);
    problem = approvalProblem_(state,current);
    if (problem) { stopApproval_(table,entry,state,problem); return; }
    const metadata = snapshot_(current,false);
    problem = approvalProblem_(state,current,metadata);
    if (problem) { stopApproval_(table,entry,state,problem); return; }
    // Persist the file revision before downloading. A failed download retries this same revision.
    state = Object.assign({},state,{source_revision:metadata.source_revision});
    saveState_(id,state);
    const snap = snapshot_(current,true);
    problem = approvalProblem_(state,current,snap);
    if (problem) { stopApproval_(table,entry,state,problem); return; }
    current = rereadEntry_(table.sheet,entry);
    const verified = snapshot_(current,false);
    problem = approvalProblem_(state,current,verified);
    if (problem) { stopApproval_(table,entry,state,problem); return; }
    if (!protected_(table.sheet,current)) throw new Error('Proteção indisponível.');
    if (Date.parse(snap.scheduled_at) <= Date.now()) { stopApproval_(table,entry,state,'expired'); return; }
    saveState_(id,Object.assign({},state,{status:'approved',photoHash:snap.photo.sha256}));
    status_(table.sheet,entry,'Aprovado: aguardando confirmação do servidor');
  } catch (error) {
    // Provider errors keep the human receipt. Never require another click for a transient failure.
    if (error.lectumValidation) {
      saveState_(id,Object.assign({},state,{status:'invalid'}));
      status_(table.sheet,entry,'Aprovado com pendência: ' + error.message + ' Corrija os dados e aprove a nova versão.');
    } else {
      status_(table.sheet,entry,'Aprovado: processamento pendente. Nova tentativa automática.');
    }
  }
}
function registrarEdicaoLectum(e) {
  const approvedAt = new Date().toISOString();
  if (!enabled_() || !e || String(e.triggerUid) !== properties_().getProperty('LECTUM_EDIT_TRIGGER') ||
      e.source.getId() !== LECTUM.sheet || e.range.getSheet().getName() !== LECTUM.tab) return;
  locked_(() => {
    const table = table_();
    const start = e.range.getRow(); const end = start + e.range.getNumRows() - 1;
    const singleApproval = e.range.getColumn() === 11 && e.range.getNumRows() === 1 && e.range.getNumColumns() === 1;
    table.rows.filter(row => row.row >= start && row.row <= end).forEach(entry => {
      const id = entry.cells[0]; if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id)) return;
      const state = state_(id);
      if (singleApproval && e.value === 'Pendente' && entry.cells[9] === 'Pendente') {
        if (state) saveState_(id,Object.assign({},state,{status:'pending',approved_at:null}));
        managedProtection_(table.sheet,'LECTUM-ROW:' + id).forEach(p => p.remove());
        status_(table.sheet,entry,'Pendente: aguardando sua aprovação'); return;
      }
      if (!singleApproval || e.value !== 'Aprovado') {
        if (state && e.range.getColumn() <= 11) {
          saveState_(id,Object.assign({},state,{status:'revoked'}));
          status_(table.sheet,entry,entry.cells[9] === 'Reprovado' ? 'Reprovado' :
            'Dados alterados após a aprovação. Revise e aprove a nova versão.');
        }
        return;
      }
      // API writes and timer polling cannot create a human receipt.
      const actor = e.user && e.user.getEmail().toLowerCase();
      if (entry.cells[9] !== 'Aprovado') return;
      if (actor !== LECTUM.owner) {
        status_(table.sheet,entry,'Não foi possível identificar quem aprovou. Confira a conta responsável.'); return;
      }
      if (table.rows.filter(row => row.cells[0] === id).length !== 1) {
        status_(table.sheet,entry,'ID duplicado: corrija o ID e aprove a linha novamente.'); return;
      }
      if (state && (state.status === 'approved' || state.status === 'processing') &&
          state.cells_hash === approvalCellsHash_(entry)) return;
      // No "ready" state or prior preparation is required. Save before slow Google work.
      saveState_(id,approvalRequest_(entry,actor,approvedAt));
      status_(table.sheet,entry,'Aprovado: processando agendamento');
      processApproval_(table,entry);
    });
  });
}
function processApprovals_(table) {
  protect_(table.sheet,'K7:M' + table.sheet.getMaxRows(),'LECTUM-CONTROL');
  const waiting = table.rows.filter(entry => {
    const state = state_(entry.cells[0]); return state && state.status === 'processing';
  });
  // Failed rows cannot starve later approvals in a batch.
  waiting.sort((a,b) => String(state_(a.cells[0]).last_attempt_at || '').localeCompare(String(state_(b.cells[0]).last_attempt_at || '')));
  waiting.slice(0,10).forEach(entry => processApproval_(table,entry));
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
  locked_(() => { const table = table_(); processApprovals_(table); calendarSync_(table); });
}
