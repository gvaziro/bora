// Service worker со списком файлов сборки: приложение открывается без сети.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { VOICE } from '../shared/hash.js';
const files = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((d) => d.isFile())
  .map((d) => `${d.parentPath.replace(/\\/g, '/')}/${d.name}`.replace(/^dist/, ''))
  .filter((f) => !f.startsWith('/a/') && f !== '/sw.js' && !/rubik-(arabic|hebrew|cyrillic-ext)/.test(f)).sort();
const h = createHash('sha256');
for (const f of files) h.update(f).update(readFileSync(`dist${f}`));
const list = ['/', ...files.filter((f) => f !== '/index.html')];
writeFileSync('dist/sw.js', `const SHELL = 'bora-${h.digest('hex').slice(0, 12)}', AUDIO = 'bora-audio-v${VOICE}';
const FILES = ${JSON.stringify(list)};
self.addEventListener('install', (e) => e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('bora-') && k !== SHELL && k !== AUDIO).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (u.pathname.startsWith('/a/')) return e.respondWith(caches.open(AUDIO).then(async (c) => {
    const hit = await c.match(u.pathname);
    if (hit) return hit;
    const r = await fetch(u.pathname + '?v=${VOICE}');
    if (r.status === 200) e.waitUntil(c.put(u.pathname, r.clone()));
    return r;
  }));
  const key = e.request.mode === 'navigate' ? '/' : e.request;
  e.respondWith(caches.open(SHELL).then((c) => c.match(key)).then((hit) => hit || fetch(e.request)));
});
`);
console.log(`service worker: ${list.length} файлов`);
