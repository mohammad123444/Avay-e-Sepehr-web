/* پشتیبان خودکار
   ۱) اگر مرورگر اجازه دهد (کروم و اج)، یک فایل انتخاب می‌شود و بعد از هر تغییر خودکار بازنویسی می‌شود.
   ۲) همه‌جا: هر روز یک نسخه داخل خود برنامه (۷ روز آخر). با پاک‌کردن دادهٔ مرورگر، این نسخه‌ها هم پاک می‌شوند.
   ۳) اگر فایل خودکار در دسترس نیست، ماهی یک بار گرفتن فایل یادآوری می‌شود. */
(function () {
'use strict';
var api = window.BackupApi;
if (!api || !window.indexedDB) return;
var LAST = 'avaye-lastbackup', KEEP = 7, MONTH = 30 * 86400000;
var canFile = !!window.showSaveFilePicker;
var handle = null, allowed = false, written = '', days = [], busy = false, fileAt = 0, failed = false;

var db = new Promise(function (ok, no) {
  var open = indexedDB.open('avaye-backup', 1);
  open.onupgradeneeded = function () { open.result.createObjectStore('all'); };
  open.onsuccess = function () { ok(open.result); };
  open.onerror = function () { no(open.error); };
});
function run(mode, work) {
  return db.then(function (d) {
    return new Promise(function (ok, no) {
      var tx = d.transaction('all', mode), req = work(tx.objectStore('all'));
      tx.oncomplete = function () { ok(req && req.result); };
      tx.onerror = tx.onabort = function () { no(tx.error); };
    });
  });
}
var get = function (k) { return run('readonly', function (s) { return s.get(k); }); };
var put = function (k, v) { return run('readwrite', function (s) { return s.put(v, k); }); };
var read = function (k) { try { return +localStorage.getItem(k) || 0; } catch (e) { return 0; } };
var note = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ذخیره نشد */ } };
var fa = function (v) { return String(v).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
var when = function (t) { return new Date(t).toLocaleString('fa-IR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' }); };
function dayKey() { var d = new Date(); return 'day:' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }

/* برنامهٔ خالی هرگز روی پشتیبانِ خوب نوشته نمی‌شود */
function worth(text) {
  var o = JSON.parse(text), d = o.data || {}, p = d.plan || {}, x = o.extra || {};
  var has = function (v) { return !!v && Object.keys(v).length > 0; };
  return has(d.notes) || has(o.lab) || has(p.exceptions) || has(p.logs) || !!p.enabled || has(x.shared) || has(x.keys && x.keys['sky-caught']);
}
function listDays() {
  return run('readonly', function (s) { return s.getAllKeys(); }).then(function (keys) {
    days = keys.filter(function (k) { return k.indexOf('day:') === 0; }).sort().reverse();
  });
}
function snapshot(text) {
  return put(dayKey(), text).then(listDays).then(function () {
    var old = days.slice(KEEP);
    if (old.length) return run('readwrite', function (s) { old.forEach(function (k) { s.delete(k); }); }).then(listDays);
  });
}
function toFile(text) {
  if (!handle || !allowed || text === written) return Promise.resolve();
  return handle.createWritable().then(function (w) { return w.write(text).then(function () { return w.close(); }); }).then(function () {
    written = text; fileAt = Date.now(); failed = false; note(LAST, fileAt); return put('fileAt', fileAt);
  }).catch(function () { failed = true; });
}
var last = '';
function tick() {
  if (busy) return Promise.resolve();
  var text;
  try { text = api.text(); if (!worth(text)) return Promise.resolve(); } catch (e) { return Promise.resolve(); }
  busy = true;
  var changed = text !== last;
  return (changed ? snapshot(text).then(function () { last = text; }) : Promise.resolve())
    .then(function () { return toFile(text); })
    .catch(function () { /* حافظه در دسترس نیست */ })
    .then(function () { busy = false; draw(); remind(); });
}

/* نوار پایین‌تر از بالای صفحه: اجازهٔ فایل یا یادآوری ماهانه */
function bar(html) {
  var el = document.getElementById('bkbar');
  if (!html) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div'); el.id = 'bkbar'; el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;top:calc(64px + env(safe-area-inset-top,0px));inset-inline:16px;max-width:420px;margin:0 auto;z-index:999;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 14px;border-radius:14px;background:var(--gold);color:var(--onGold);box-shadow:0 6px 20px rgba(0,0,0,.35)';
    document.body.appendChild(el);
  }
  if (el.innerHTML !== html) el.innerHTML = html;
}
var btn = function (act, text) { return '<button type="button" data-bk="' + act + '" style="background:var(--onGold);color:#fff;min-height:34px;padding:2px 14px">' + text + '</button>'; };
var later = false;
function remind() {
  if (handle && (!allowed || failed)) return bar(later ? '' : '<span>پشتیبان خودکار متوقف شده است</span><span>' + btn(failed && allowed ? 'choose' : 'allow', 'ادامه') + ' ' + btn('later', 'بعداً') + '</span>');
  if (handle) return bar('');
  var since = read(LAST);
  if (!since) { note(LAST, Date.now()); return bar(''); }
  if (Date.now() - since < MONTH || read('avaye-bk-snooze') > Date.now()) return bar('');
  bar('<span>بیش از یک ماه است فایل پشتیبان نگرفته‌اید</span><span>' + (canFile ? btn('choose', 'پشتیبان خودکار') : btn('download', 'گرفتن پشتیبان')) + ' ' + btn('snooze', 'بعداً') + '</span>');
}

/* بخش «پشتیبان و بازیابی» */
function html() {
  var out = '<div class="card"><b>پشتیبان خودکار</b>';
  if (canFile) {
    out += handle ? '<p>' + (allowed && !failed ? 'روشن: «' : 'متوقف: «') + String(handle.name).replace(/[&<>"]/g, '') + '»' + (fileAt ? ' — آخرین ذخیره ' + when(fileAt) : '') + '</p>' +
      (allowed && !failed ? '' : btn('allow', 'ادامه') + ' ') + btn('choose', 'تغییر فایل') + ' ' + btn('off', 'خاموش‌کردن')
      : '<p>یک بار فایل را انتخاب کنید (بهتر است در پوشهٔ Drive یا OneDrive)؛ بعد از هر تغییر خودکار به‌روز می‌شود. برای برگرداندن فایل قبلی، اول «بازیابی پشتیبان» را بزنید.</p>' + btn('choose', 'انتخاب فایل');
  } else {
    out += '<p>این مرورگر اجازهٔ نوشتنِ خودکار در فایل را نمی‌دهد. نسخهٔ روزانه داخل برنامه نگه داشته می‌شود، ولی با پاک‌کردن دادهٔ مرورگر پاک می‌شود؛ گاهی «گرفتن پشتیبان» را هم بزنید.</p>';
  }
  if (days.length) out += '<p>برگشت به نسخهٔ یک روز:</p>' + days.map(function (k) { return btn('day" data-day="' + k, fa(new Date(k.slice(4) + 'T12:00').toLocaleDateString('fa-IR', { month: 'long', day: 'numeric' }))); }).join(' ');
  return out + '</div>';
}
function draw() {
  var anchor = document.getElementById('export');
  if (!anchor) return;
  var group = anchor.closest('.set-group') || anchor.parentNode, el = document.getElementById('autobk');
  if (!el) { el = document.createElement('div'); el.id = 'autobk'; group.parentNode.insertBefore(el, group.nextSibling); }
  var next = html();
  if (el.dataset.html !== next) { el.dataset.html = next; el.innerHTML = next; }
}
new MutationObserver(function () { if (document.getElementById('export') && !document.getElementById('autobk')) draw(); })
  .observe(document.body, { childList: true, subtree: true });

function choose() {
  window.showSaveFilePicker({ suggestedName: 'avaye-sepehr-auto.json', types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }] }).then(function (h) {
    handle = h; allowed = true; failed = false; written = ''; fileAt = 0;
    return put('handle', h).catch(function () {}).then(tick).then(function () { draw(); remind(); });
  }).catch(function () { /* انصراف */ });
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-bk]');
  if (!b) return;
  var act = b.dataset.bk;
  if (act === 'choose') choose();
  else if (act === 'allow') handle.requestPermission({ mode: 'readwrite' }).then(function (p) { allowed = p === 'granted'; written = ''; tick().then(function () { draw(); remind(); }); });
  else if (act === 'off') { handle = null; allowed = failed = false; run('readwrite', function (s) { s.delete('handle'); }).then(function () { draw(); remind(); }); }
  else if (act === 'later') { later = true; bar(''); }
  else if (act === 'snooze') { note('avaye-bk-snooze', Date.now() + 7 * 86400000); bar(''); }
  else if (act === 'download') { api.download(); bar(''); }
  else if (act === 'day') {
    if (!confirm('اطلاعات فعلی با نسخهٔ این روز عوض شود؟')) return;
    get(b.dataset.day).then(function (text) { api.restore(text); location.reload(); }).catch(function () { alert('بازیابی نشد.'); });
  }
});

Promise.all([get('handle'), get('fileAt'), listDays()]).then(function (got) {
  handle = (canFile && got[0]) || null; fileAt = got[1] || 0;
  if (handle) return handle.queryPermission({ mode: 'readwrite' }).then(function (p) { allowed = p === 'granted'; });
}).catch(function () {}).then(function () {
  setTimeout(tick, 2000);
  setInterval(tick, 20000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) tick(); });
});
})();
