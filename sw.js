/* برنامه بدون اینترنت هم باز می‌شود. با هر تغییر فایل‌ها شمارهٔ زیر را بالا ببرید. */
const CACHE = 'avaye-5.33.0';
/* فایل‌های سنگین و ثابت فقط یک بار دانلود می‌شوند؛ اگر یکی‌شان عوض شد این شماره را بالا ببرید */
const LIB = 'avaye-lib-1';
const HEAVY = ['vazirmatn.woff2', 'hafez.webp', 'pdf.min.mjs', 'pdf.worker.min.mjs', 'jbig2.wasm', 'openjpeg.wasm'];
/* موتور خواندن برگه (Tesseract) پس از اولین دانلود می‌ماند، حتی با به‌روزرسانی */
const OCR = 'avaye-ocr-5';
const FILES = ['./', 'index.html', 'desktop.html', 'desktop.css', 'desktop-alarm.js', 'rotate.js', 'shared.js', 'shared-config.js', 'shared.css', 'style.css', 'data.js', 'fal.js', 'core.js', 'app.js', 'autobackup.js', 'weather.js', 'photo.js', 'moon.webp', 'sky.js', 'wheel.js', 'install.js', 'lan.js', 'apple-touch-icon.png', 'manifest.webmanifest', 'lab.css', 'lab-catalog.js', 'lab-core.js', 'lab-reader.js', 'lab-ui.js', 'icons/sepehr-180.png', 'icons/sepehr-512.png'];
const fresh = f => new Request(f, { cache: 'reload' });
self.addEventListener('install', e => e.waitUntil(Promise.all([
  caches.open(CACHE).then(c => c.addAll(FILES.map(fresh))),
  caches.open(LIB).then(c => Promise.all(HEAVY.map(f => c.match(f).then(hit => hit || c.add(fresh(f))))))
]).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== LIB && k !== OCR).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (/^https:\/\/cdn\.jsdelivr\.net\/npm\/(tesseract\.js|@tesseract\.js-data)/.test(e.request.url)) {
    e.respondWith(caches.open(OCR).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
