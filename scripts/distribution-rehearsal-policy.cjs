const API = 'https://api.lectum.com.br';
const CDN = 'customer-yo2w6dljg98r9kdq.cloudflarestream.com';
const DATABASE = 'postgresql://postgres@127.0.0.1:55461/lectum_public_rehearsal';
function assertDatabase(value) {
  const u = new URL(value);
  if (u.protocol !== 'postgresql:' || u.hostname !== '127.0.0.1' || u.port !== '55461' ||
      u.pathname !== '/lectum_public_rehearsal' || u.search || u.hash) throw Error('Isolated database required');
}
function allowedPublic(value) {
  const u = new URL(value);
  if (u.protocol !== 'https:' || u.port || u.username || u.password || u.hash) return false;
  if (u.hostname === CDN) return true;
  return u.origin === API && (
    /^\/api\/private\/directory\/psychologists(?:\/[a-z0-9_-]+)?$/.test(u.pathname) ||
    /^\/api\/private\/community(?:\/feed\/posts)?$/.test(u.pathname) ||
    /^\/api\/private\/posts\/[a-z0-9_-]+\/replies$/.test(u.pathname) ||
    /^\/api\/private\/video-assets\/[a-z0-9_-]+\/playback$/.test(u.pathname) ||
    u.pathname.startsWith('/public/files/'));
}
const assetId = value => typeof value === 'string'
  ? value.match(/^\/api\/private\/video-assets\/([a-z0-9_-]+)\/playback$/)?.[1] ?? null : null;
function professional(source) {
  return {
    id: source.id, name: source.name, avatar: source.avatar ?? null,
    headline: source.headline ?? null, bio: source.bio ?? null, crp: source.crp ?? null,
    verified: source.verified === true, video_url: source.video_url ?? null,
    gender: source.gender ?? null, modality: source.modality ?? null,
    languages: Array.isArray(source.languages) ? source.languages : [],
  };
}
function rewriteManifest(text, base, register) {
  return text.split('\n').map(line => {
    if (!line.trim()) return line;
    if (!line.startsWith('#')) return register(new URL(line.trim(), base).href);
    return line.replace(/URI="([^"]+)"/g, (_, uri) => `URI="${register(new URL(uri, base).href)}"`);
  }).join('\n');
}
module.exports = { API, CDN, DATABASE, assertDatabase, allowedPublic, assetId, professional, rewriteManifest };
