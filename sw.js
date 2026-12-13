/* AİDO service worker — kabuk dosyaları önbelleğe alır (çevrimdışı açılış).
   İndirilen medya IndexedDB'de durur; burada ağ önbelleği kullanılmaz. */
const CACHE = 'aido-shell-v19';
const SHELL = [
  './',
  './index.html',
  './style.css',
  './auth.js',
  './library.js',
  './icon.js',
  './js/core.js',
  './js/lists.js',
  './js/audio-fx.js',
  './js/player.js',
  './js/views.js',
  './js/assistant.js',
  './js/app.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192-v2.png',
  './icon-512-v2.png',
  './icon-192-maskable-v2.png',
  './icon-512-maskable-v2.png',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => null))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== location.origin) return;
  if (/^\/(search|stream|download|health)\b/.test(u.pathname)) return;

  /* Kabuk: önce ağ, düşerse önbellek (güncelleme anında görünür). */
  e.respondWith(
    fetch(req)
      .then(resp => {
        if (resp && resp.ok && resp.type === 'basic') {
          const clone = resp.clone();
          caches.open(CACHE).then(c => c.put(req, clone)).catch(() => {});
        }
        return resp;
      })
      .catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))),
  );
});
