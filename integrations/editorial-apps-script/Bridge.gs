function equal_(a,b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0; for (let i=0; i<a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function output_(value) { return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) {
  let request;
  try {
    if (!enabled_() || !e || !e.postData || e.postData.contents.length > 150000) return output_({error:'unavailable'});
    request = JSON.parse(e.postData.contents);
    if (!Number.isSafeInteger(request.timestamp) || Math.abs(Date.now() - request.timestamp) > 60000 ||
        !/^[0-9a-f-]{36}$/.test(request.nonce) || typeof request.payload !== 'string' ||
        !/^[a-f0-9]{64}$/.test(request.mac) ||
        !equal_(request.mac, mac_('request\n' + request.timestamp + '\n' + request.nonce + '\n' + request.payload)))
      return output_({error:'unauthorized'});
    return locked_(() => {
      const cache = CacheService.getScriptCache();
      if (cache.get('nonce:' + request.nonce)) return output_({error:'replay'});
      cache.put('nonce:' + request.nonce, 'used', 120);
      let result;
      try { result = dispatch_(JSON.parse(request.payload)); }
      catch (_) { result = {error:'operation_failed'}; }
      const payload = JSON.stringify(result);
      return output_({ payload, mac: mac_('response\n' + request.nonce + '\n' + payload) });
    });
  } catch (_) { return output_({error:'unavailable'}); }
}
function doGet() { return output_({error:'authenticated_post_required'}); }
function dispatch_(input) {
  const table = table_();
  if (input.op === 'list') {
    return { ids: Array.from(new Set(table.rows.filter(r =>
      /^[a-zA-Z0-9_-]{1,120}$/.test(r.cells[0])).map(r => r.cells[0]))) };
  }
  if (input.op === 'inspect' && /^[a-zA-Z0-9_-]{1,120}$/.test(input.source_id))
    return inspect_(table, input.source_id, input.photo === true);
  if (input.op === 'result' && Array.isArray(input.items) && input.items.length <= 300) {
    input.items.forEach(item => {
      if (!/^[a-zA-Z0-9_-]{1,120}$/.test(item.source_id) || !/^[a-f0-9]{64}$/.test(item.source_revision)) throw new Error('Resultado inválido.');
      const found = table.rows.filter(r => r.cells[0] === item.source_id);
      const state = state_(item.source_id);
      if (found.length !== 1 || !state || state.source_revision !== item.source_revision) return;
      const labels = {scheduled:'Agendado no servidor', published:'Publicado', cancelled:'Cancelado: aguardando dados válidos', blocked:'Bloqueado: revisar dados e horário'};
      if (!labels[item.status]) throw new Error('Resultado inválido.');
      if (item.status === 'published' && !/^https:\/\/(www\.)?lectum\.com\.br\/comunidades\/[a-z0-9-]+\/publicacao\/[a-zA-Z0-9_-]+$/.test(item.published_url || '')) throw new Error('Link inválido.');
      if (item.status === 'published') saveState_(item.source_id,Object.assign({},state,{published:true}));
      const values = [labels[item.status], item.status === 'published' ? item.published_url : ''];
      const range = table.sheet.getRange(found[0].row,12,1,2);
      if (JSON.stringify(range.getDisplayValues()[0]) !== JSON.stringify(values)) range.setValues([values]);
    });
    return {ok:true};
  }
  throw new Error('Operação inválida.');
}
