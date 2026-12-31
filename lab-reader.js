/* خواندنِ عکس یا PDF برگه روی خود گوشی. PDF با pdf.js (کنار همین فایل) و عکس با Tesseract.js خوانده می‌شود.
   موتور Tesseract بار اول از jsDelivr دانلود و روی گوشی نگه داشته می‌شود؛ خودِ برگه هیچ‌جا فرستاده نمی‌شود. */
var LabReader = (function () {
'use strict';
var SIDE = 2400, MAX_PAGES = 10, SMALL_AFTER = 3, SMALL_SIDE = 1600, MAX_AGAIN = 12, TEXT_PAGE = 40;
var TESSERACT = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
var L = LabCore, loading = null;
/* شبکهٔ داخلی بدون اینترنت: موتور از پوشهٔ ocr روی رایانهٔ اصلی خوانده می‌شود */
var LOCAL = typeof window !== 'undefined' && window.LAN_MODE ? new URL('ocr', location.href).href : '';
if (LOCAL) TESSERACT = LOCAL + '/tesseract.min.js';

function fail(code) { var e = new Error(code); e.code = code; return e; }
function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function pen(c) { return c.getContext('2d', { willReadFrequently: true }); }
function blank(w, h) { var c = canvas(w, h), x = pen(c); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return c; }

function library() {
  if (window.Tesseract) return Promise.resolve();
  if (!loading) loading = new Promise(function (ok, no) {
    var s = document.createElement('script');
    s.src = TESSERACT; s.crossOrigin = 'anonymous';
    s.onload = ok;
    s.onerror = function () { loading = null; s.remove(); no(fail('engine')); };
    document.head.appendChild(s);
  });
  return loading;
}
function oneWorker() {
  return window.Tesseract.createWorker('eng', 1, LOCAL ? { workerPath: LOCAL + '/worker.min.js', corePath: LOCAL, langPath: LOCAL } : {})
    .then(function (w) { return w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '300' }).then(function () { return w; }); });
}
/* چند خواننده کنار هم کار می‌کنند تا خواندن‌ها پشت سر هم نماند؛ گوشیِ ضعیف‌تر خوانندهٔ کمتری می‌گیرد */
function howMany() {
  var cores = navigator.hardwareConcurrency || 2, memory = navigator.deviceMemory || 0;
  if (cores < 4 || (memory && memory < 4)) return 1;
  return cores >= 8 && memory >= 8 ? 3 : 2;
}
var ready = null, resting = null;
function engine() {
  clearTimeout(resting);
  if (!ready) ready = library().then(oneWorker).then(function (first) {
    // خوانندهٔ اول کافی است؛ اگر بقیه ساخته نشدند با همان ادامه می‌دهیم
    var more = [];
    for (var i = 1; i < howMany(); i++) more.push(oneWorker().catch(function () { return null; }));
    return Promise.all(more).then(function (rest) { return pool([first].concat(rest.filter(Boolean))); });
  }).catch(function () { ready = null; throw fail('engine'); });
  return ready;
}
function pool(workers) {
  var free = workers.slice(), waiting = [];
  function next() {
    while (free.length && waiting.length) (function (worker, job) {
      // تصویر همین‌جا ساخته می‌شود تا همهٔ نسخه‌ها یک‌جا حافظه نگیرند
      Promise.resolve().then(function () { return recognize(worker, job.picture()); })
        .then(job.ok, job.no).then(function () { free.push(worker); next(); });
    })(free.shift(), waiting.shift());
  }
  return {
    read: function (picture) { return new Promise(function (ok, no) { waiting.push({ picture: picture, ok: ok, no: no }); next(); }); },
    close: function () { workers.forEach(function (w) { w.terminate(); }); }
  };
}
function close() {
  clearTimeout(resting);
  var old = ready; ready = null;
  if (old) old.then(function (p) { p.close(); }, function () {});
}
/* موتور چند دقیقه آماده می‌ماند تا برگهٔ بعدی زودتر خوانده شود */
var reading = 0;
function rest() { clearTimeout(resting); if (!reading) resting = setTimeout(close, 180000); }
function warm() { engine().then(rest, function () {}); }
/* در پس‌زمینه موتور خواندن، اگر بیکار است، بسته می‌شود */
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', function () { if (document.hidden && !reading) close(); });

/* عکس کمی کج است: پیش از ساختن سطرها با شیبِ معمولِ خط‌ها راست می‌شود */
function words(data) {
  var lines = [];
  (data.blocks || []).forEach(function (b) { (b.paragraphs || []).forEach(function (p) { (p.lines || []).forEach(function (l) { lines.push(l); }); }); });
  if (!lines.length) lines = data.lines || [];
  var slants = lines.filter(function (l) { return l.baseline && l.baseline.x1 - l.baseline.x0 > 60; })
    .map(function (l) { return Math.atan2(l.baseline.y1 - l.baseline.y0, l.baseline.x1 - l.baseline.x0); }).sort(function (a, b) { return a - b; });
  var angle = slants.length ? slants[Math.floor(slants.length / 2)] : 0, cos = Math.cos(angle), sin = Math.sin(angle), out = [];
  lines.forEach(function (l) {
    var found = (l.words || []).filter(function (w) { return w.text && w.text.trim() && !/^[|_\[\]—=~.\-]+$/.test(w.text.trim()) || /^[-–—~]$/.test((w.text || '').trim()); });
    // بلندیِ حرف‌ها در یک سطر یکی گرفته می‌شود تا خط‌تیره و نقطه سطر را جدا نکند
    var tall = found.map(function (w) { return w.bbox.y1 - w.bbox.y0; }).sort(function (a, b) { return a - b; });
    var height = tall.length ? tall[Math.floor(tall.length * 0.75)] : 0;
    var mid = found.filter(function (w) { return w.bbox.y1 - w.bbox.y0 >= height * 0.6; });
    found.forEach(function (w) {
      var box = w.bbox, x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2;
      if (box.y1 - box.y0 < height * 0.6 && mid.length) y = mid.reduce(function (s, m) { return s + (m.bbox.y0 + m.bbox.y1) / 2 - sin / (cos || 1) * ((m.bbox.x0 + m.bbox.x1) / 2 - x); }, 0) / mid.length;
      out.push({ text: w.text.trim(), x: x * cos + y * sin, y: y * cos - x * sin, height: Math.max(height, 1), box: { left: box.x0, top: box.y0, right: box.x1, bottom: box.y1 } });
    });
  });
  return out;
}
function recognize(worker, picture) {
  return worker.recognize(picture, {}, { blocks: true, text: true }).then(function (r) { return words(r.data); });
}

/* ---------- تصویرهای کمکی ---------- */
function greyOf(source, channel) {
  var d = pen(source).getImageData(0, 0, source.width, source.height).data, g = new Uint8ClampedArray(source.width * source.height);
  for (var i = 0, p = 0; i < g.length; i++, p += 4) g[i] = channel === undefined ? (d[p] * 30 + d[p + 1] * 59 + d[p + 2] * 11) / 100 : d[p + channel];
  return g;
}
function fromGrey(g, w, h) {
  var c = canvas(w, h), x = pen(c), img = x.createImageData(w, h), d = img.data;
  for (var i = 0, p = 0; i < g.length; i++, p += 4) { d[p] = d[p + 1] = d[p + 2] = g[i]; d[p + 3] = 255; }
  x.putImageData(img, 0, 0);
  return c;
}
function contrasted(source, channel) {
  var g = greyOf(source, channel);
  for (var i = 0; i < g.length; i++) g[i] = g[i] * 1.6 - 76.8;
  return fromGrey(g, source.width, source.height);
}
function filtered(source, filter) { return fromGrey(filter(greyOf(source), source.width, source.height), source.width, source.height); }
function inks(source) {
  var d = pen(source).getImageData(0, 0, source.width, source.height).data, red = 0, blue = 0, w = source.width;
  for (var y = 0; y < source.height; y += 4) for (var x = 0; x < w; x += 4) {
    var p = (y * w + x) * 4, r = d[p], g = d[p + 1], b = d[p + 2];
    if (r - Math.max(g, b) > 60) red++;
    if (b - r > 45 && b - g > 15) blue++;
  }
  return [red > 20, blue > 20];
}

/* ردیفی که بی‌نتیجه یا مشکوک است بریده، بزرگ و دوباره خوانده می‌شود */
function enlarged(page, line) {
  var pad = Math.floor((line.bottom - line.top) / 3);
  var left = Math.min(Math.max(line.left - pad * 3, 0), page.width - 1), top = Math.min(Math.max(line.top - pad, 0), page.height - 1);
  var width = Math.min(Math.max(line.right + pad * 3 - left, 1), page.width - left), height = Math.min(Math.max(line.bottom + pad - top, 1), page.height - top);
  var k = Math.max(Math.min(3, 3600 / width), 1), out = blank(width * k + 80, height * k + 80);
  pen(out).drawImage(page, left, top, width, height, 40, 40, width * k, height * k);
  return out;
}
async function again(reader, page, rows, readings, tick) {
  var values = {};
  rows.forEach(function (f) { if (f.row.value !== null) values[f.row.test.id] = f.row.value; });
  var doubts = L.cbc(values);
  var poor = rows.filter(function (f) {
    var row = f.row;
    return (row.value === null && row.positive === null && row.text === '') || row.disputed || L.looksMisread(row.value, row.low, row.high) || row.test.id in doubts;
  }).slice(0, MAX_AGAIN);
  var done = 0;
  var redone = await Promise.all(poor.map(async function (old) {
    var row = old.row, strip = enlarged(page, old.line);
    var views = [function () { return strip; }, function () { return contrasted(strip); }, function () { return filtered(strip, L.blackWhite); }];
    var seen = await Promise.all(views.map(function (v) { return reader.read(v); }));
    tick('بررسی سطرهای مشکوک ' + (++done) + ' از ' + poor.length);
    var closer = [];
    seen.forEach(function (words) { L.foundIn(words).forEach(function (f) { if (f.row.test.id === row.test.id) closer.push(f.row); }); });
    if (!closer.length) return old;
    var earlier = readings.filter(function (f) { return f.row.test.id === row.test.id && Math.abs(f.line.top - old.line.top) < old.line.bottom - old.line.top; }).map(function (f) { return f.row; });
    return Object.assign({}, old, { row: L.settledCloseUp(L.merge(earlier.concat(closer)), closer) });
  }));
  return rows.map(function (f) { var i = poor.indexOf(f); return i < 0 ? f : redone[i]; });
}
async function readPicture(reader, picture, tick) {
  var has = inks(picture);
  var views = [function () { return picture; }, function () { return contrasted(picture); }, function () { return filtered(picture, L.blackWhite); }, function () { return filtered(picture, L.bold); }];
  if (has[0]) views.push(function () { return contrasted(picture, 0); });
  if (has[1]) views.push(function () { return contrasted(picture, 2); });
  var done = 0;
  tick('خواندن برگه');
  var seen = await Promise.all(views.map(function (v) {
    return reader.read(v).then(function (w) { tick('خواندن ' + (++done) + ' از ' + views.length); return w; });
  }));
  var readings = [];
  seen.forEach(function (w) { readings = readings.concat(L.foundIn(w)); });
  var m = L.mergeReadings(readings);
  return { found: await again(reader, picture, m.merged, m.named, tick), first: seen[0] };
}

/* ---------- PDF ---------- */
function pdfWords(content, viewport, lib) {
  var out = [];
  content.items.forEach(function (item) {
    if (!item.str || !item.str.trim()) return;
    var t = lib.Util.transform(viewport.transform, item.transform);
    var height = Math.hypot(t[2], t[3]);
    if (Math.abs(t[1]) > Math.abs(t[0]) * 0.2) return;
    var width = item.width * viewport.scale, each = width / item.str.length, base = t[5];
    // مثل نسخهٔ اندروید، حرف‌های فارسی به ترتیبی که دیده می‌شوند (چپ به راست) کنار هم گذاشته می‌شوند
    var seen = item.dir === 'rtl' ? Array.from(item.str).reverse().join('') : item.str;
    var re = /\S+/g, m;
    while ((m = re.exec(seen))) out.push({ text: m[0], left: t[4] + m.index * each, right: t[4] + (m.index + m[0].length) * each, base: base, h: height * 0.72, head: m.index === 0, tail: m.index + m[0].length === seen.length });
  });
  // تکه‌هایی که PDF جدا نوشته ولی یک واژه‌اند به هم می‌چسبند
  out.sort(function (a, b) { return Math.abs(a.base - b.base) > 2 ? a.base - b.base : a.left - b.left; });
  var joined = [];
  out.forEach(function (w) {
    var last = joined[joined.length - 1];
    if (last && last.tail && w.head && Math.abs(last.base - w.base) <= 2 && w.left - last.right < w.h * 0.18 && w.left - last.right > -w.h * 0.3) {
      last.text += w.text; last.right = w.right; last.tail = w.tail;
    } else joined.push(w);
  });
  return joined.map(function (w) {
    return { text: w.text, x: (w.left + w.right) / 2, y: w.base - w.h / 2, height: w.h, box: { left: Math.round(w.left), top: Math.round(w.base - w.h), right: Math.round(w.right), bottom: Math.round(w.base) } };
  });
}
var pdfLib = null;
function pdfjs() {
  if (!pdfLib) pdfLib = import('./pdf.min.mjs').then(function (lib) { lib.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs'; return lib; })
    .catch(function (e) { pdfLib = null; throw e; });
  return pdfLib;
}

/* ---------- عکس ---------- */
async function photo(file) {
  var img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    img = await new Promise(function (ok, no) {
      var i = new Image(), url = URL.createObjectURL(file);
      i.onload = function () { URL.revokeObjectURL(url); ok(i); };
      i.onerror = function () { URL.revokeObjectURL(url); no(fail('picture')); };
      i.src = url;
    });
  }
  var k = SIDE / Math.max(img.width, img.height), c = blank(img.width * k, img.height * k), x = pen(c);
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  if (img.close) img.close();
  return c;
}
function shrink(page) {
  var k = SMALL_SIDE / Math.max(page.picture.width, page.picture.height);
  if (k >= 1) return page;
  var c = canvas(page.picture.width * k, page.picture.height * k);
  pen(c).drawImage(page.picture, 0, 0, c.width, c.height);
  var small = function (b) { return { left: Math.round(b.left * k), top: Math.round(b.top * k), right: Math.round(b.right * k), bottom: Math.round(b.bottom * k) }; };
  return Object.assign({}, page, { picture: c, found: page.found.map(function (f) { return Object.assign({}, f, { line: small(f.line), label: small(f.label) }); }) });
}

/* [{picture, found, header, unread}] */
async function read(file, progress) {
  var isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  var reader = null, doc = null, lib = null, seen = new Set(), pages = [], good = false;
  reading++; clearTimeout(resting);
  var need = async function () { if (!reader) { progress('آماده‌کردن موتور خواندن (بار اول کمی طول می‌کشد)'); reader = await engine(); } return reader; };
  try {
    var total = 1;
    if (isPdf) {
      lib = await pdfjs();
      try { doc = await lib.getDocument({ data: await file.arrayBuffer(), wasmUrl: './', isEvalSupported: false }).promise; }
      catch (e) { throw fail(e && e.name === 'PasswordException' ? 'password' : 'pdf'); }
      total = doc.numPages;
    }
    var count = Math.min(total, MAX_PAGES), texts = [];
    var say = function (n) { return function (t) { progress((count > 1 ? 'صفحهٔ ' + (n + 1) + ' از ' + count + ' · ' : '') + t); }; };
    var draw = async function (n) {
      var p = await doc.getPage(n + 1), base = p.getViewport({ scale: 1 });
      var viewport = p.getViewport({ scale: SIDE / Math.max(base.width, base.height) });
      var picture = blank(viewport.width, viewport.height);
      await p.render({ canvas: picture, canvasContext: pen(picture), viewport: viewport }).promise;
      return picture;
    };
    // اول نوشتهٔ خود PDF برای همهٔ صفحه‌ها خوانده می‌شود؛ خیلی سریع است
    if (isPdf) for (var t = 0; t < count; t++) {
      say(t)('خواندن نوشته‌های PDF');
      var one = await doc.getPage(t + 1), written = [];
      if (one.rotate === 0) {
        var whole = one.getViewport({ scale: 1 });
        written = pdfWords(await one.getTextContent(), one.getViewport({ scale: SIDE / Math.max(whole.width, whole.height) }), lib);
      }
      var exact = L.exactRows(written);
      if (exact.length) good = true;
      texts.push({ written: written, exact: exact });
    }
    for (var n = 0; n < count; n++) {
      say(n)('باز کردن برگه');
      var text = isPdf ? texts[n] : { written: [], exact: [] };
      var picture = isPdf ? await draw(n) : await photo(file);
      var page;
      if (text.exact.length) page = { picture: picture, found: text.exact, header: L.readHeader(L.rows(text.written)) };
      // صفحهٔ پُرنوشته‌ای که آزمایشی ندارد (توضیحات، امضا) وقتی بقیهٔ فایل درست خوانده شده، دوباره مثل عکس خوانده نمی‌شود
      else if (good && text.written.length >= TEXT_PAGE) page = { picture: picture, found: [], header: L.readHeader(L.rows(text.written)) };
      else {
        var got = await readPicture(await need(), picture, say(n));
        page = { picture: picture, found: got.found, header: L.headerOr(L.readHeader(L.rows(text.written)), L.readHeader(L.rows(got.first))) };
      }
      page.found = page.found.filter(function (f) { if (seen.has(f.row.test.id)) return false; seen.add(f.row.test.id); return true; });
      page.unread = n === 0 && total > count ? total - count : 0;
      pages.push(count > SMALL_AFTER ? shrink(page) : page);
    }
    return pages;
  } catch (e) {
    if (reader) { close(); reader = null; }
    throw e;
  } finally {
    if (doc) doc.loadingTask.destroy();
    reading--;
    if (ready) rest();
  }
}
return { read: read, warm: warm, MAX_PAGES: MAX_PAGES };
})();
