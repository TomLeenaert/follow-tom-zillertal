// Offline first: everything the app needs is cached on the first visit, so it works on the mountain without signal.
// 1797176189731 changes with every build; a new build gets a new cache and the old one is removed.
// The sites of the other ski areas share this origin (tomleenaert.github.io), so only this area's caches are touched.
const PREFIX = 'follow-tom-zillertal-';
const CACHE = PREFIX + '1797176189731';
// the Arlberg site's caches from before the split were called follow-tom-<version>
const LEGACY = 'no' === 'yes';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png',
  'zillertal/network.json', 'zillertal/terrain.png', 'zillertal/apres.json', 'zillertal/huts.json',
  'fonts/barlow_condensed_bold.ttf', 'fonts/barlow_condensed_medium.ttf', 'fonts/barlow_condensed_semibold.ttf',
  'fonts/barlow_medium.ttf', 'fonts/barlow_regular.ttf', 'fonts/barlow_semibold.ttf',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE && (k.startsWith(PREFIX) || (LEGACY && /^follow-tom-\d+$/.test(k)))).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// the page and its code: the newest version when there is a network, the cached one on the mountain
const FRESH = /\/(index\.html|app\.js|style\.css|sw\.js)?$/;

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin && (e.request.mode === 'navigate' || FRESH.test(url.pathname))) {
    // weak signal on the mountain: after 3 seconds the cached copy wins
    const late = new Promise((_, no) => setTimeout(() => no(new Error('slow')), 3000));
    e.respondWith(
      Promise.race([fetch(e.request), late]).then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
        return res;
      }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))),
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok && new URL(e.request.url).origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
      }
      return res;
    })),
  );
});
