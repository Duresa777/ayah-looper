// Ayah Looper service worker
// Pages and code: network first, so updates reach people right away.
// Fonts, icons and images: cache first, for speed. Everything works offline once visited.
const VERSION = 'ayah-looper-v21-2026-12';
const CORE = ['/', '/index.html', '/library.html', '/faq.html', '/app.js', '/i18n.js', '/saved.js', '/mushaf-split.js', '/whatsnew.js', '/mushaf.html', '/mushaf.js', '/mushaf.css', '/mushaf-core.js', '/player-mushaf.js', '/perf.js', '/guide.js', '/theme.js', '/player.js', '/library.js', '/faq.js', '/styles.css',
              '/icons/icons.css', '/icons/Phosphor.woff2?v=33', '/icons/Phosphor-Fill.woff2?v=33', '/icons/Phosphor-Bold.woff2?v=33', '/favicon.png', '/favicon-96.png', '/favicon.ico', '/crest-128.png', '/crest-256.png', '/icon-192.png', '/icon-512.png', '/manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never cache recitation audio or API/auth traffic (large, and handled by the browser)
  if (/quranicaudio\.com|alquran\.cloud|api\.quran\.com|googleapis\.com\/(identitytoolkit|firestore)|firebase/i.test(url.href)) return;
  if (req.headers.get('range')) return;

  const sameOrigin = url.origin === self.location.origin;
  const isCode = sameOrigin && /(\.html|\.js|\.css|\.json|\/)$/.test(url.pathname);

  if (req.mode === 'navigate' || isCode) {
    // Network first
    e.respondWith(
      fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); const key = sameOrigin ? url.origin + url.pathname : req; caches.open(VERSION).then((c) => c.put(key, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || caches.match('/index.html')))
    );
    return;
  }

  // Cache first for static assets (same-origin images, Google Fonts, icon font)
  if (sameOrigin || /fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      }))
    );
  }
});
