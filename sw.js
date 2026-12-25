// glassnote service worker: lets the app open offline.
// glassnote's own files: network first, so a new deploy shows up right away,
// with the cached copy used when offline. Fonts, icons and the Firebase SDK
// (versioned URLs that never change): served from cache. Sign-in and sync requests
// (Firebase, Google APIs) are never touched.
const CACHE = 'glassnote-v7';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest',
  'css/base.css', 'css/theme.css', 'css/components.css', 'css/overrides.css', 'css/mobile.css',
  'js/icons.js', 'js/core.js', 'js/tasks.js', 'js/events.js', 'js/drag.js', 'js/looks.js', 'js/notes.js', 'js/media.js', 'js/menus.js', 'js/changelog.js',
  'js/files.js', 'js/main.js', 'js/page.js', 'js/palette.js', 'js/note-to-tasks.js', 'js/mobile.js', 'js/appicon.js',
  'manifest-dark.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-dark-192.png', 'icon-dark-512.png'
];
const CDN = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const fresh = (req, cache) => fetch(req).then(res => {
  if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
  return res;
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  const firebaseSdk = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (!same && !firebaseSdk && !CDN.includes(url.hostname)) return;
  if (same && url.pathname.startsWith('/.well-known/')) return;
  // Firebase sign-in pages, served through this site (vercel.json rewrites): never cached
  if (same && url.pathname.startsWith('/__/')) return;

  if (same) {
    e.respondWith(caches.open(CACHE).then(c => fresh(req, c).catch(() =>
      c.match(req, { ignoreSearch: req.mode === 'navigate' })
        .then(r => r || (req.mode === 'navigate' ? c.match('index.html') : Response.error())))));
    return;
  }
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fresh(req, c))));
});
