/* برنامه بدون اینترنت هم باز می‌شود. با هر تغییر فایل‌ها شمارهٔ زیر را بالا ببرید. */
const CACHE = 'avaye-web-4';
const FILES = ['./', 'index.html', 'style.css', 'data.js', 'fal.js', 'hafez.webp', 'core.js', 'app.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
/* فونت یک بار دانلود و برای حالت بدون اینترنت نگه داشته می‌شود */
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request).then(res => {
  if (res.ok && e.request.url.startsWith('https://cdn.jsdelivr.net/')) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
  return res;
}))));
