const fs = require('node:fs');
const path = require('node:path');
const { API, DATABASE, assertDatabase, allowedPublic, assetId, professional } = require('./distribution-rehearsal-policy.cjs');
const root = path.resolve(__dirname, '..');
const backend = path.join(root, 'backend');
const snapshotFile = path.join(root, '.tmp/distribution-rehearsal.json');
const rawFetch = globalThis.fetch;

async function read(url, json = true) {
  if (!allowedPublic(url)) throw Error('Public read denied');
  const response = await rawFetch(url, { method: 'GET', redirect: 'error', signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error('Public source unavailable: ' + response.status);
  return json ? response.json() : response.text();
}
async function durationOf(url) {
  for (let depth = 0; depth < 3; depth++) {
    const text = await read(url, false);
    const lengths = [...text.matchAll(/#EXTINF:([\d.]+)/g)].map(m => Number(m[1]));
    if (lengths.length) return lengths.reduce((a, b) => a + b, 0);
    const next = text.split('\n').find(line => line.trim() && !line.startsWith('#'));
    if (!next) return null;
    url = new URL(next.trim(), url).href;
  }
  return null;
}
async function main() {
  assertDatabase(process.env.DATABASE_URL ?? '');
  if (process.env.DATABASE_URL !== DATABASE) throw Error('Use dedicated local database');
  require(path.join(backend, 'node_modules/dotenv')).config = () => ({ parsed: {} });
  const db = require(path.join(backend, 'dist/infra/database/prisma')).default;
  try {
    if (await db.user.count()) throw Error('Import requires an empty rehearsal database; no reset is performed');
    const profiles = new Map(), posts = [], assets = new Map(), communities = new Map();
    for (let page = 1; page <= 4; page++) {
      const data = (await read(API + '/api/private/directory/psychologists?limit=30&page=' + page)).data;
      for (const p of data.data) profiles.set(p.id, professional(p));
      if (page >= data.pages) break;
    }
    const communityData = (await read(API + '/api/private/community?limit=50&page=1')).data;
    for (const c of communityData.data) communities.set(c.id, { id: c.id, slug: c.slug, name: c.name, description: c.description ?? '' });
    for (let page = 1; page <= 4; page++) {
      const data = (await read(API + '/api/private/community/feed/posts?limit=20&page=' + page)).data;
      for (const p of data.data) {
        if (posts.some(x => x.id === p.id) || !p.community) continue;
        const ownVideo = p.author?.role === 'psicologo' && profiles.has(p.author.id) && assetId(p.media_url);
        if (!ownVideo && !p.highlighted_professional_reply?.media_url) continue;
        const replies = [];
        for (let rp = 1; rp <= 2; rp++) {
          const data = (await read(API + '/api/private/posts/' + p.id + '/replies?limit=30&page=' + rp)).data;
          for (const r of data.data) if (r.author?.role === 'psicologo' && profiles.has(r.author.id) && assetId(r.media_url) && !r.parent_reply_id)
            replies.push({ id: r.id, author_id: r.author.id, content: r.content ?? '', title: r.title ?? null, media_url: r.media_url, created_at: r.created_at });
          if (rp >= data.pages) break;
        }
        if (!ownVideo && !replies.length) continue;
        communities.set(p.community.id, { id: p.community.id, slug: p.community.slug, name: p.community.name, description: p.community.description ?? '' });
        // No patient identity, avatar, account ID or contact is retained.
        posts.push({ id: p.id, title: p.title, content: p.content, community_id: p.community.id,
          author_id: profiles.has(p.author?.id) ? p.author.id : 'rehearsal-anonymous',
          media_url: ownVideo ? p.media_url : null, created_at: p.created_at, replies });
        if (posts.length >= 45) break;
      }
      if (posts.length >= 45 || page >= data.pages) break;
    }
    async function video(reference, owner, purpose, context) {
      const id = assetId(reference);
      if (!id) return null;
      if (assets.has(id)) return reference;
      try {
        const data = (await read(API + reference)).data;
        if (!data?.hls_url || !allowedPublic(data.hls_url)) return null;
        const duration = await durationOf(data.hls_url);
        if (!duration || !Number.isFinite(duration)) return null;
        assets.set(id, { id, owner_id: owner, purpose, context_id: context, duration_seconds: duration });
        return reference;
      } catch { console.log('One unavailable public video omitted'); return null; }
    }
    for (const p of profiles.values()) p.video_url = await video(p.video_url, p.id, 'profile_presentation', 'rehearsal-profile-' + p.id);
    for (const p of posts) {
      p.media_url = await video(p.media_url, p.author_id, 'community_post', communities.get(p.community_id).slug);
      for (const r of p.replies) r.media_url = await video(r.media_url, r.author_id, 'community_reply', p.id);
      p.replies = p.replies.filter(r => r.media_url);
    }
    const selectedPosts = posts.filter(p => p.media_url || p.replies.length);
    if (!selectedPosts.length || assets.size < 5) throw Error('Insufficient actual public videos');
    await db.$transaction(async tx => {
      await tx.subscription_plan.create({ data: { id: 'rehearsal-plan', slug: 'rehearsal-local', name: 'Elegibilidade local de ensaio - sem cobranca' } });
      await tx.user.create({ data: { id: 'rehearsal-anonymous', name: 'Participante', email: 'anonymous@rehearsal.invalid', role: 'paciente' } });
      for (const p of profiles.values()) await tx.user.create({ data: {
        id: p.id, name: p.name, avatar: p.avatar, email: p.id + '@rehearsal.invalid', role: 'psicologo',
        psychologist_profile: { create: { id: 'rehearsal-profile-' + p.id,
          published: true, crp_status: p.verified ? 'aprovado' : 'pendente', crp: p.crp,
          headline: p.headline, bio: p.bio, gender: p.gender, modality: p.modality,
          languages: p.languages, video_url: p.video_url,
          whatsapp: '11999990000', whatsapp_verified_at: new Date(),
          ...(p.verified ? { subscriptions: { create: { plan_id: 'rehearsal-plan', status: 'ativa' } } } : {}),
        } },
      } });
      for (const c of communities.values()) await tx.community.upsert({ where: { id: c.id }, create: c, update: c });
      for (const p of selectedPosts) {
        await tx.community_post.create({ data: { id: p.id, author_id: p.author_id, community_id: p.community_id,
          title: p.title, content: p.content, anonymous: p.author_id === 'rehearsal-anonymous',
          createdAt: new Date(p.created_at), media_url: p.media_url, media_type: p.media_url ? 'video' : null,
          replies_count: p.replies.length } });
        for (const r of p.replies) await tx.post_reply.create({ data: { id: r.id, post_id: p.id, author_id: r.author_id,
          title: r.title, content: r.content, media_url: r.media_url, media_type: 'video', createdAt: new Date(r.created_at) } });
      }
      for (const a of assets.values()) await tx.video_asset.create({ data: { ...a, provider_uid: 'rehearsal-' + a.id,
        status: 'ready', mime_type: 'video/mp4', size_bytes: 0, upload_expires_at: new Date() } });
    }, { timeout: 120000 });
    const { DistributionActivationInventory } = require(path.join(backend, 'dist/modules/video-distribution/activation-inventory'));
    const { runActivationOperation } = require(path.join(backend, 'dist/modules/video-distribution/activation-operation'));
    const inventory = await new DistributionActivationInventory(db).read();
    await runActivationOperation(db, { apply: true, expectedCount: inventory.professionalIds.length }, {});
    const report = { capturedAt: new Date().toISOString(), professionals: profiles.size, eligible: inventory.professionalIds.length,
      posts: selectedPosts.length, replies: selectedPosts.reduce((n, p) => n + p.replies.length, 0),
      communities: communities.size, videos: assets.size, assetIds: [...assets.keys()],
      avatars: [...profiles.values()].map(p => p.avatar).filter(Boolean) };
    fs.writeFileSync(snapshotFile, JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ...report, assetIds: undefined, avatars: undefined }));
  } finally { await db.$disconnect(); }
}
if (require.main === module) main().catch(e => { console.error('Import failed:', e.message); process.exitCode = 1; });
