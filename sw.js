/* برنامه بدون اینترنت هم باز می‌شود. با هر تغییر فایل‌ها شمارهٔ زیر را بالا ببرید. */
const CACHE = 'avaye-3.6.2';
const FILES = ['./', 'index.html', 'style.css', 'vazirmatn.woff2', 'data.js', 'fal.js', 'hafez.webp', 'core.js', 'app.js', 'sky.js', 'manifest.webmanifest', 'icons/sepehr-180.png', 'icons/sepehr-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
