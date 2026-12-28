const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const https = require('node:https');
const { Readable } = require('node:stream');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { API, DATABASE, assertDatabase, allowedPublic, rewriteManifest } = require('./distribution-rehearsal-policy.cjs');
const root = path.resolve(__dirname, '..'), backend = path.join(root, 'backend'), frontend = path.join(root, 'frontend');
const API_LOCAL = 'http://127.0.0.1:3350', WEB_LOCAL = 'http://127.0.0.1:3195';
const rawFetch = globalThis.fetch;
const snapshot = JSON.parse(fs.readFileSync(path.join(root, '.tmp/distribution-rehearsal.json'), 'utf8'));
assertDatabase(process.env.DATABASE_URL ?? '');
const assets = new Set(snapshot.assetIds), resources = new Map(), resourceIds = new Map();
const os = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|USERPROFILE|APPDATA|LOCALAPPDATA|COMSPEC|PATHEXT)$/i.test(k)));
for (const key of Object.keys(process.env)) delete process.env[key];
Object.assign(process.env, os, { DATABASE_URL: DATABASE, NODE_ENV: 'test', PORT: '3350',
  JWT_SECRET_KEY: 'local-rehearsal-only-no-production-secret', WEB_URL: WEB_LOCAL, BASE: API_LOCAL,
  VIDEO_DISTRIBUTION_RESULTS_ENABLED: 'true', VIDEO_DISTRIBUTION_EXPOSURES_ENABLED: 'true',
  VIDEO_DISTRIBUTION_FEED_ENABLED: 'true', VIDEO_DISTRIBUTION_DIRECTORY_ENABLED: 'true',
  VIDEO_DISTRIBUTION_POST_ENABLED: 'true', VIDEO_DISTRIBUTION_RETENTION_ENABLED: 'false' });
require(path.join(backend, 'node_modules/dotenv')).config = () => ({ parsed: {} });

// Only the closed public-media gateway retains a remote GET capability.
globalThis.fetch = (input, init) => {
  const u = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') return Promise.reject(Error('External request disabled in rehearsal'));
  return rawFetch(input, init);
};
for (const transport of [http, https]) {
  const request = transport.request;
  transport.request = function(input, ...args) {
    const host = typeof input === 'string' || input instanceof URL ? new URL(input).hostname : input.hostname ?? input.host ?? 'localhost';
    if (!['localhost', '127.0.0.1'].includes(String(host).split(':')[0])) throw Error('External transport disabled in rehearsal');
    return request.call(this, input, ...args);
  };
  transport.get = function(...args) { const request = transport.request(...args); request.end(); return request; };
}
async function publicGet(url, headers = {}) {
  if (!allowedPublic(url)) throw Error('Public resource denied');
  const response = await rawFetch(url, { method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(60000) });
  if (!response.ok) { await response.body?.cancel(); throw Error('Public resource unavailable'); }
  return response;
}
function register(url) {
  if (!allowedPublic(url)) throw Error('Unapproved media origin');
  if (resourceIds.has(url)) return API_LOCAL + '/rehearsal/media/' + resourceIds.get(url);
  if (resources.size >= 20000) throw Error('Media registry full; restart local rehearsal');
  const id = randomUUID();
  resources.set(id, url); resourceIds.set(url, id);
  return API_LOCAL + '/rehearsal/media/' + id;
}
function localize(value) {
  if (value instanceof Date) return value;
  if (typeof value === 'string') {
    if (/^https?:\/\/(?:wa\.me|api\.whatsapp\.com|web\.whatsapp\.com)\//i.test(value)) return WEB_LOCAL + '/rehearsal/contact';
    if (value.startsWith(API + '/public/files/')) return register(value);
    return value;
  }
  if (Array.isArray(value)) return value.map(localize);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, localize(v)]));
  return value;
}
const express = require(path.join(backend, 'node_modules/express'));
process.chdir(backend);
const product = require(path.join(backend, 'dist/main/server/app')).default;
const db = require(path.join(backend, 'dist/infra/database/prisma')).default;
const app = express();
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && ![WEB_LOCAL, API_LOCAL].includes(origin)) return res.sendStatus(403);
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && origin !== WEB_LOCAL) return res.sendStatus(403);
  res.setHeader('Access-Control-Allow-Origin', WEB_LOCAL);
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-device, X-Requested-With');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  const json = res.json.bind(res);
  res.json = value => json(localize(value));
  next();
});
app.get('/rehearsal/status', async (_req, res) => res.json({
  mode: 'local-public-rehearsal', sourceCapturedAt: snapshot.capturedAt,
  professionals: snapshot.professionals, videos: snapshot.videos, posts: snapshot.posts,
  exposures: await db.distribution_video_exposure.count(),
  qualified: await db.distribution_video_exposure.count({ where: { qualified: true } }),
  results: await db.distribution_contact_result.count(),
}));
const playbackCache = new Map();
app.get(['/api/private/video-assets/:id/playback', '/api/public/video-assets/:id/playback'], async (req, res) => {
  if (!assets.has(req.params.id)) return res.sendStatus(404);
  try {
    let cached = playbackCache.get(req.params.id);
    if (!cached || cached.until < Date.now()) {
      const body = await (await publicGet(API + '/api/private/video-assets/' + req.params.id + '/playback')).json();
      if (!body.data?.hls_url) return res.sendStatus(404);
      body.data.hls_url = register(body.data.hls_url);
      if (body.data.thumbnail_url) body.data.thumbnail_url = register(body.data.thumbnail_url);
      cached = { body, until: Date.now() + 60000 }; playbackCache.set(req.params.id, cached);
    }
    res.json(cached.body);
  } catch { res.status(502).json({ error: 'Video publico temporariamente indisponivel' }); }
});
app.get('/rehearsal/media/:id', async (req, res) => {
  const url = resources.get(req.params.id);
  if (!url) return res.sendStatus(404);
  try {
    const range = req.headers.range;
    if (range && !/^bytes=\d+-\d*$/.test(range)) return res.sendStatus(416);
    const remote = await publicGet(url, range ? { Range: range } : {});
    const type = remote.headers.get('content-type') ?? 'application/octet-stream';
    if (type.includes('mpegurl') || new URL(url).pathname.endsWith('.m3u8')) {
      const text = await remote.text();
      if (text.length > 2000000) throw Error('Manifest limit');
      res.type('application/vnd.apple.mpegurl').send(rewriteManifest(text, url, register));
      return;
    }
    res.status(remote.status).type(type);
    for (const key of ['content-length', 'content-range', 'accept-ranges']) if (remote.headers.has(key)) res.setHeader(key, remote.headers.get(key));
    const body = Readable.fromWeb(remote.body);
    body.on('error', () => res.destroy());
    res.on('close', () => body.destroy());
    body.pipe(res);
  } catch { if (!res.headersSent) res.sendStatus(502); else res.destroy(); }
});
// No billing, auth, uploads, publishing or administrative mutations in this harness.
app.use((req, res, next) => {
  if (/\/api\/(admin|public\/(billing|google|auth))/.test(req.path)) return res.sendStatus(403);
  if (req.method === 'PUT' && /^\/api\/private\/account\/content-preferences(?:\/(?:theme-selection|theme-interest))?$/.test(req.path)) return next();
  const allowed = /^\/api\/private\/(community\/feed\/(distribution|delivery|preferences)|community\/[^/]+\/posts\/preferences|directory\/psychologists\/[^/]+\/(contact|contact-click|presentation-delivery|profile-entry|view|search-impression|video-watch)|marketing\/consent\/(browser|touch)|account\/whatsapp-pricing|video-distribution|analytics|content-preferences|posts\/[^/]+\/(delivery|replies\/[^/]+\/delivery))/.test(req.path) || /^\/api\/public\/(analytics|privacy|contact|marketing\/attribution\/capture)/.test(req.path);
  if (!['GET', 'HEAD'].includes(req.method) && !allowed) return res.status(403).json({ error: 'Acao desabilitada no ensaio local' });
  next();
});
app.use(product.listeners('request')[0]);
const apiServer = app.listen(3350, '127.0.0.1');

const env = { ...os };
const dotenv = require(path.join(backend, 'node_modules/dotenv'));
for (const file of ['.env', '.env.local', '.env.development', '.env.development.local']) {
  const location = path.join(frontend, file);
  if (fs.existsSync(location)) for (const name of Object.keys(dotenv.parse(fs.readFileSync(location)))) env[name] = '';
}
Object.assign(env, { NODE_ENV: 'development', NEXT_PUBLIC_API_URL: API_LOCAL,
  NEXT_PUBLIC_LOCAL_REHEARSAL_CONTACT: 'true',
  NEXT_PUBLIC_EXPERIENCE_PREVIEW: 'true', NEXT_PUBLIC_EXPERIENCE_ENABLED: 'false',
  NEXT_PUBLIC_META_PIXEL_ENABLED: 'false', NEXT_PUBLIC_GOOGLE_ANALYTICS_ENABLED: 'false',
  NEXT_TELEMETRY_DISABLED: '1' });
const next = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'dev', '--webpack', '--hostname', '127.0.0.1', '--port', '3194'], {
  cwd: frontend, env, windowsHide: true, stdio: ['ignore', 'inherit', 'inherit'],
});
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: " + API_LOCAL + "; media-src 'self' blob: " + API_LOCAL + "; connect-src 'self' " + API_LOCAL + " ws://127.0.0.1:3195; font-src 'self' data:; worker-src 'self' blob:; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
const guard = `<script>(()=>{const ok=u=>{try{return ['${WEB_LOCAL}','${API_LOCAL}'].includes(new URL(u,location.href).origin)}catch{return false}};const open=window.open;window.open=function(u,...a){return ok(u)?open.call(window,u,...a):null};document.addEventListener('click',e=>{const a=e.target.closest?.('a[href]');if(a&&!ok(a.href)){e.preventDefault();e.stopImmediatePropagation()}},true)})();</script>`;
const web = http.createServer(async (req, res) => {
  const requested = new URL(req.url, WEB_LOCAL);
  if (requested.pathname.startsWith('/rehearsal/login')) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Security-Policy', csp);
    if (req.headers.host !== '127.0.0.1:3195') { res.writeHead(403); res.end(); return; }
    if (requested.pathname === '/rehearsal/login/device-runtime.js' && req.method === 'GET') {
      res.setHeader('Content-Type', 'text/javascript');
      res.end(fs.readFileSync(path.join(frontend, 'node_modules/@fingerprintjs/fingerprintjs/dist/fp.esm.js'))); return;
    }
    if (requested.pathname !== '/rehearsal/login') { res.writeHead(404); res.end(); return; }
    if (req.method === 'POST') {
      if (req.headers.origin !== WEB_LOCAL) { res.writeHead(403); res.end(); return; }
      const device = req.headers['x-device'];
      if (typeof device !== 'string' || !/^[a-zA-Z0-9-]{8,100}$/.test(device)) { res.writeHead(400); res.end(); return; }
      try {
        const id = 'rehearsal-preferences-tester';
        const email = 'preferences@rehearsal.invalid';
        await db.user.upsert({ where: { id }, update: {}, create: { id, email, name: 'Visitante de teste', role: 'paciente', confirmed: true, active: true } });
        const token = require(path.join(backend, 'node_modules/jsonwebtoken')).sign(
          { id, email, type: 'user', device_id: device }, process.env.JWT_SECRET_KEY,
          { algorithm: 'HS256', expiresIn: '8h' });
        await db.user_token.create({ data: { user_id: id, device_id: device, token } });
        res.setHeader('Set-Cookie', `lectum.token=${token}; Path=/; SameSite=Strict; Max-Age=28800`);
        res.writeHead(204); res.end();
      } catch { res.writeHead(500); res.end('Nao foi possivel abrir o acesso local.'); }
      return;
    }
    if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(`<title>Acesso local Lectum</title><h1>Acesso de teste</h1><p>Conta exclusiva deste computador. Nenhum dado de producao sera alterado.</p><button id="enter">Entrar nas preferencias</button><p id="status"></p><script type="module">
      document.querySelector('#enter').onclick = async () => {
        const button = document.querySelector('#enter'); button.disabled = true;
        try {
          let device;
          try {
            const { default: FingerprintJS } = await import('/rehearsal/login/device-runtime.js');
            const result = await Promise.race([FingerprintJS.load().then(a => a.get()), new Promise((_, reject) => setTimeout(reject, 3000))]);
            const keys = ['platform','deviceMemory','hardwareConcurrency','osCpu','cpuClass','vendor','vendorFlavors'];
            device = FingerprintJS.hashComponents(Object.fromEntries(keys.filter(k => result.components[k]).map(k => [k,result.components[k]])));
          } catch {
            device = localStorage.getItem('lectum.device') || 'device-' + crypto.randomUUID(); localStorage.setItem('lectum.device', device);
          }
          const response = await fetch('/rehearsal/login', {method:'POST', headers:{'x-device':device}});
          if (!response.ok) throw Error();
          location.href = '/app/perfil/preferencias-de-conteudo';
        } catch { document.querySelector('#status').textContent = 'Falha no acesso local. Tente novamente.'; button.disabled = false; }
      };
    </script>`); return;
  }
  if (requested.pathname === '/_next/image') {
    const image = requested.searchParams.get('url') || '';
    if (image.startsWith(API_LOCAL + '/rehearsal/media/') && resources.has(image.split('/').pop())) {
      res.writeHead(307, { Location: image, 'Cache-Control': 'no-store' }); res.end(); return;
    }
  }
  if (req.url === '/rehearsal/contact') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': csp });
    res.end('<title>Contato local</title><h1>Contato registrado somente no teste local</h1><p>Nenhuma conversa foi aberta ou mensagem enviada.</p><a href="/">Voltar ao feed</a>'); return;
  }
  const upstream = http.request({ hostname: '127.0.0.1', port: 3194, path: req.url, method: req.method,
    headers: { ...req.headers, host: '127.0.0.1:3195', 'accept-encoding': 'identity' } }, response => {
    const headers = { ...response.headers, 'content-security-policy': csp, 'x-robots-tag': 'noindex, nofollow' };
    if (String(headers['content-type']).includes('text/html')) {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('end', () => {
        delete headers['content-length']; delete headers['content-encoding'];
        res.writeHead(response.statusCode, headers);
        res.end(Buffer.concat(chunks).toString().replace('<head>', '<head>' + guard));
      });
    } else { res.writeHead(response.statusCode, headers); response.pipe(res); }
  });
  upstream.on('error', () => { if (!res.headersSent) res.writeHead(503); res.end('Frontend local iniciando'); });
  req.pipe(upstream);
});
web.on('upgrade', (req, socket, head) => {
  socket.on('error', () => socket.destroy());
  const upstream = http.request({ hostname: '127.0.0.1', port: 3194, path: req.url, headers: req.headers });
  upstream.on('upgrade', (response, other, buffer) => {
    other.on('error', () => { socket.destroy(); other.destroy(); });
    socket.on('close', () => other.destroy());
    socket.write('HTTP/1.1 101 Switching Protocols\r\n' + Object.entries(response.headers).map(([k,v]) => k + ': ' + v).join('\r\n') + '\r\n\r\n');
    if (buffer.length) socket.write(buffer); if (head.length) other.write(head);
    socket.pipe(other).pipe(socket);
  });
  upstream.on('error', () => socket.destroy()); upstream.end();
});
web.listen(3195, '127.0.0.1', () => console.log('Local rehearsal: ' + WEB_LOCAL));
async function stop() { next.kill(); apiServer.closeAllConnections(); web.closeAllConnections(); apiServer.close(); web.close(); await db.$disconnect(); process.exit(0); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
