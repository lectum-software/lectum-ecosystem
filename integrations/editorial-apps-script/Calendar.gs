function marker_(id) { return 'LECTUM-SHEET:' + LECTUM.sheet + ':' + id; }
function eventDescription_(row) {
  return marker_(row.source_id) + '\nPlanejamento: este evento não publica na Lectum.\n' +
    'Nome público: ' + row.cells[1] + '\nTítulo: ' + row.cells[3] + '\nDescrição: ' + row.cells[4] +
    '\nComunidade: ' + row.cells[5] + '\nFoto: ' + row.cells[2] +
    '\nPlanilha: https://docs.google.com/spreadsheets/d/' + LECTUM.sheet + '/edit\n' +
    'B:J=' + JSON.stringify(row.cells) + '\nRevisão=' + row.source_revision + '\nValidação=' + row.approved_at;
}
function eventProjection_(event) {
  return JSON.stringify([event.summary, event.description, event.start && event.start.dateTime,
    event.end && event.end.dateTime, event.visibility, event.transparency,
    event.reminders && event.reminders.useDefault, (event.reminders && event.reminders.overrides) || []]);
}
function calendarSync_(table) {
  if (properties_().getProperty('LECTUM_CALENDAR_ENABLED') !== 'true') return;
  const now = new Date(); let max = new Date(now);
  const approved = new Map(); const blocked = new Set();
  table.rows.forEach(entry => {
    if (table.rows.filter(r => r.cells[0] === entry.cells[0]).length > 1) { blocked.add(entry.cells[0]); return; }
    try {
      const date = new Date(schedule_(entry.cells[6], entry.cells[7]));
      if (date > max) max = date;
      const row = inspect_(table, entry.cells[0], false);
      if (row.state === 'duplicate') blocked.add(entry.cells[0]);
      else if (row.state === 'approved') approved.set(row.source_id, row);
    } catch (_) { console.warn('Programação não confirmada: ' + entry.cells[0]); }
  });
  const end = new Date(max); end.setUTCFullYear(end.getUTCFullYear()+1);
  let start = new Date('2026-12-01T00:00:00-03:00');
  if (end.getUTCFullYear() - start.getUTCFullYear() > 10) throw new Error('Horizonte de calendário excedido: revise as datas.');
  const managed = new Map();
  // Complete bounded searches before any mutations; pagination failure aborts the run.
  while (start < end) {
    const next = new Date(start); next.setUTCFullYear(next.getUTCFullYear()+1);
    const stop = next < end ? next : end; let page;
    do {
      const response = Calendar.Events.list(LECTUM.owner, { q: 'LECTUM-SHEET:' + LECTUM.sheet + ':',
        timeMin: start.toISOString(), timeMax: stop.toISOString(), timeZone: LECTUM.zone,
        maxResults: 250, singleEvents: true, pageToken: page });
      (response.items || []).forEach(event => {
        const line = String(event.description || '').split('\n')[0];
        const prefix = 'LECTUM-SHEET:' + LECTUM.sheet + ':';
        if (!line.startsWith(prefix)) return;
        const id = line.slice(prefix.length);
        if (!/^[a-zA-Z0-9_-]{1,120}$/.test(id) || line !== marker_(id)) return;
        const list = managed.get(id) || [];
        if (!list.some(old => old.id === event.id)) list.push(event);
        managed.set(id,list);
      });
      page = response.nextPageToken;
    } while(page);
    start = stop;
  }
  const ids = new Set([...managed.keys(), ...approved.keys()]);
  let changed = 0;
  ids.forEach(id => {
    if (changed >= 20) return;
    const existing = managed.get(id) || []; const row = approved.get(id);
    if (blocked.has(id) || existing.length > 1) { console.warn('Conflito no calendário: ' + id); return; }
    const event = existing[0];
    if (event && (new Date(event.start.dateTime || event.start.date) < now)) return;
    if (event && ((event.attendees || []).length || event.conferenceData || event.recurringEventId)) {
      console.warn('Evento gerenciado exige revisão: ' + id); return;
    }
    if (!row || new Date(row.scheduled_at) <= now) {
      if (!event || event.summary.startsWith('Lectum | Revisão pendente |')) return;
      const title = event.summary.replace(/^Lectum \| [^|]+ \| /,'');
      const patch = {summary: 'Lectum | Revisão pendente | ' + title,
        description: event.description + '\nProgramação não confirmada. Confira os dados e o horário na planilha.'};
      Calendar.Events.patch(patch, LECTUM.owner, event.id, {sendUpdates:'none'});
      const read = Calendar.Events.get(LECTUM.owner,event.id);
      if (read.summary !== patch.summary || read.description !== patch.description) throw new Error('Calendário não confirmado.');
      changed++; return;
    }
    const startDate = new Date(row.scheduled_at);
    const desired = {summary: 'Lectum | ' + row.cells[5] + ' | ' + row.cells[3],
      description: eventDescription_(row), start:{dateTime:startDate.toISOString(),timeZone:LECTUM.zone},
      end:{dateTime:new Date(startDate.getTime()+900000).toISOString(),timeZone:LECTUM.zone},
      visibility:'private',transparency:'transparent',attendees:[],reminders:{useDefault:false,overrides:[]}};
    // Normalize Google's equivalent timezone offsets for comparison.
    const comparable = event && Object.assign({},event, {
      start:{dateTime:new Date(event.start.dateTime).toISOString()}, end:{dateTime:new Date(event.end.dateTime).toISOString()}});
    if (event && eventProjection_(comparable) === eventProjection_(desired)) return;
    let eventId = event ? event.id : digest_(marker_(id));
    if (event) Calendar.Events.patch(desired,LECTUM.owner,eventId,{sendUpdates:'none'});
    else {
      try { Calendar.Events.insert(Object.assign({id:eventId},desired),LECTUM.owner,{sendUpdates:'none'}); }
      catch (_) {
        // An uncertain insertion is recovered by deterministic ID, never by a second new ID.
        const found = Calendar.Events.get(LECTUM.owner,eventId);
        if (String(found.description || '').split('\n')[0] !== marker_(id)) throw new Error('Conflito de evento.');
      }
    }
    const read = Calendar.Events.get(LECTUM.owner,eventId);
    const normalized = Object.assign({},read, {start:{dateTime:new Date(read.start.dateTime).toISOString()},end:{dateTime:new Date(read.end.dateTime).toISOString()}});
    if (eventProjection_(normalized) !== eventProjection_(desired)) throw new Error('Calendário não confirmado.');
    changed++;
  });
}
