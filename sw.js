/* People Connector service worker */
const CACHE = 'pc-v1';
const SHELL = ['/network.html', '/manifest.json', '/icon-192.png', '/icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  // Only handle GET — Notion proxy calls are POST and must always hit the network.
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Only cache same-origin + Google Fonts.
  const isFont = url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com');
  if (url.origin !== location.origin && !isFont) return;

  if (url.pathname === '/network.html' || url.pathname === '/') {
    // Network-first: always try for the freshest app; fall back to cache offline.
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('/network.html', copy));
          return res;
        })
        .catch(() => caches.match('/network.html'))
    );
    return;
  }

  // Cache-first for icons, manifest, fonts.
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
      return res;
    }))
  );
});
