/* برنامه بدون اینترنت هم باز می‌شود. با هر تغییر فایل‌ها شمارهٔ زیر را بالا ببرید. */
const CACHE = 'avaye-3.9.1';
/* موتور خواندن برگه (Tesseract) پس از اولین دانلود می‌ماند، حتی با به‌روزرسانی */
const OCR = 'avaye-ocr-5';
const FILES = ['./', 'index.html', 'style.css', 'vazirmatn.woff2', 'data.js', 'fal.js', 'hafez.webp', 'core.js', 'app.js', 'weather.js', 'photo.js', 'moon.webp', 'sky.js', 'manifest.webmanifest', 'lab.css', 'lab-catalog.js', 'lab-core.js', 'lab-reader.js', 'lab-ui.js', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'jbig2.wasm', 'openjpeg.wasm', 'icons/sepehr-180.png', 'icons/sepehr-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== OCR).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (/^https:\/\/cdn\.jsdelivr\.net\/npm\/(tesseract\.js|@tesseract\.js-data)/.test(e.request.url)) {
    e.respondWith(caches.open(OCR).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
