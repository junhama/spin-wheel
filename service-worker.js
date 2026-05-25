/* Spin Wheel — Service Worker v1 */
const CACHE = 'spin-wheel-v1';
const ASSETS = [
  '/','/index.html','/style.css','/script.js',
  '/favicon.svg','/icon-192.svg','/icon-512.svg','/manifest.json'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  e.respondWith(
    caches.match(e.request).then(r => r || fetch(e.request).then(nr => {
      if (nr && nr.status===200) {
        const c = nr.clone();
        caches.open(CACHE).then(ca => ca.put(e.request, c));
      }
      return nr;
    }).catch(() => caches.match('/')))
  );
});