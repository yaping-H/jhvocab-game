// 單字王 冒險版：離線快取（快取名稱都用 game- 開頭，跟原本的單字王完全分開，不會互相清掉）
const VERSION = '__VERSION__';
const CORE = __CORE__;
const PACKS = __PACKS__;
const CORE_CACHE = 'game-core-' + VERSION;
const AUDIO_CACHE = 'game-audio';

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CORE_CACHE);
    await Promise.all(CORE.map(async u => {
      const res = await fetch(new Request(u + (u.includes('?') ? '&' : '?') + 'v=' + VERSION, { cache: 'reload' }));
      if (!res.ok) throw new Error(u + ' ' + res.status);
      await c.put(u, res);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('game-core-') && k !== CORE_CACHE) await caches.delete(k);
    const ac = await caches.open(AUDIO_CACHE);
    const keep = new Set(PACKS.map(p => new URL(p, self.registration.scope).href));
    for (const req of await ac.keys()) if (!keep.has(req.url)) await ac.delete(req);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/duel/')) return;   // 聽寫遊戲（iframe）：不經過快取，不然會被換成首頁而打不開（2026-12-18）
  if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (url.pathname.includes('/audio/')) {
    e.respondWith((async () => {
      const ac = await caches.open(AUDIO_CACHE);
      const hit = await ac.match(e.request);
      if (hit) return hit;
      const res = await fetch(e.request);
      if (res.ok) await ac.put(e.request, res.clone());
      return res;
    })());
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(CORE_CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true }) || (e.request.mode === 'navigate' ? await c.match('index.html') : null);
    return hit || fetch(e.request);
  })());
});
