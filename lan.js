/* یادآورهای شبکهٔ داخلی (نسخهٔ دسکتاپ): داده روی رایانهٔ سرور می‌ماند، بدون اینترنت */
(function () {
'use strict';
/* فقط رایانه: روی موبایل و تبلت (حتی در حالت افقی) شبکهٔ داخلی وجود ندارد */
var MOBILE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (/Macintosh|Linux/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (!window.DESKTOP || MOBILE) return;
var C = window.Core, page = null, db = { groups: [], items: [] }, group = null, editing = null, startDay = 0, online = false, last = '';
var get = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ذخیره نشد */ } };
var esc = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var two = function (v) { return ('0' + v).slice(-2); };
var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
var raw = db;
try { raw = JSON.parse(get('avaye-lan-cache')) || db; } catch (e) { /* کش خالی */ }
var known = null;
var mine = function (i) { return !i.to || i.to === get('avaye-lan-name'); };
var num = function (i) { return i.jy * 10000 + i.jm * 100 + i.jd; };
var off = function () { return !!(window.AppOff && window.AppOff('shared')); };
function notify(j) {
  if (off()) return;
  var fresh = known ? j.items.filter(function (i) { return !known[i.id] && mine(i) && i.by !== get('avaye-lan-name'); }) : [];
  known = {}; j.items.forEach(function (i) { known[i.id] = 1; });
  var el = document.getElementById('toast');
  if (!fresh.length || !el) return;
  el.textContent = '🔔 یادآوری تازه از ' + fresh[0].by + ': ' + fresh[0].title; el.hidden = false;
  setTimeout(function () { el.hidden = true; }, 8000);
}
/* قفل گروه: رمزگذاری در خود مرورگر (crypto.subtle روی http در دسترس نیست). سرور فقط متن رمزشده را می‌بیند. */
var K = [], H0 = [];
(function () {
  for (var n = 2; K.length < 64; n++) {
    var prime = true;
    for (var d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (!prime) continue;
    if (H0.length < 8) H0.push((Math.sqrt(n) % 1) * 4294967296 >>> 0);
    K.push((Math.cbrt(n) % 1) * 4294967296 >>> 0);
  }
})();
function sha256(m) {
  var b = m.slice(), bits = m.length * 8, h = H0.slice(), w = [], i, t;
  var r = function (x, n) { return (x >>> n) | (x << (32 - n)); };
  b.push(128); while (b.length % 64 !== 56) b.push(0);
  for (i = 7; i >= 0; i--) b.push(Math.floor(bits / Math.pow(256, i)) & 255);
  for (i = 0; i < b.length; i += 64) {
    for (t = 0; t < 64; t++) w[t] = t < 16 ? (b[i + 4 * t] << 24 | b[i + 4 * t + 1] << 16 | b[i + 4 * t + 2] << 8 | b[i + 4 * t + 3]) :
      (w[t - 16] + (r(w[t - 15], 7) ^ r(w[t - 15], 18) ^ (w[t - 15] >>> 3)) + w[t - 7] + (r(w[t - 2], 17) ^ r(w[t - 2], 19) ^ (w[t - 2] >>> 10))) | 0;
    var a = h.slice();
    for (t = 0; t < 64; t++) {
      var x = (a[7] + (r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25)) + ((a[4] & a[5]) ^ (~a[4] & a[6])) + K[t] + w[t]) | 0;
      var y = ((r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22)) + ((a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]))) | 0;
      a.pop(); a.unshift((x + y) | 0); a[4] = (a[4] + x) | 0;
    }
    for (t = 0; t < 8; t++) h[t] = (h[t] + a[t]) | 0;
  }
  var out = [];
  h.forEach(function (v) { out.push(v >>> 24, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); });
  return out;
}
function hmac(key, msg) {
  var k = key.length > 64 ? sha256(key) : key.slice(); while (k.length < 64) k.push(0);
  return sha256(k.map(function (v) { return v ^ 92; }).concat(sha256(k.map(function (v) { return v ^ 54; }).concat(msg))));
}
var bytes = function (s) { return unescape(encodeURIComponent(s)).split('').map(function (c) { return c.charCodeAt(0); }); };
var hex = function (a) { return a.map(function (v) { return (v < 16 ? '0' : '') + v.toString(16); }).join(''); };
var unhex = function (s) { return (s.match(/../g) || []).map(function (v) { return parseInt(v, 16); }); };
var random = function () { return Array.prototype.slice.call(window.crypto.getRandomValues(new Uint8Array(16))); };
/* PBKDF2: دو کلید ۳۲ بایتی (رمزگذاری و امضا) */
function derive(pass, salt) {
  var p = bytes(pass), all = [];
  for (var block = 1; block <= 2; block++) {
    var u = hmac(p, unhex(salt).concat([0, 0, 0, block])), sum = u.slice();
    for (var i = 1; i < 20000; i++) { u = hmac(p, u); for (var j = 0; j < 32; j++) sum[j] ^= u[j]; }
    all = all.concat(sum);
  }
  return hex(all);
}
function stream(key, iv, data) {
  var pad;
  return data.map(function (v, i) {
    if (i % 32 === 0) { var n = i / 32; pad = hmac(key, iv.concat([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255])); }
    return v ^ pad[i % 32];
  });
}
function seal(key, value) {
  var k = unhex(key), iv = random(), c = stream(k.slice(0, 32), iv, bytes(JSON.stringify(value)));
  return hex(iv.concat(c, hmac(k.slice(32), iv.concat(c))));
}
function unseal(key, text) {
  try {
    var k = unhex(key), a = unhex(text), body = a.slice(0, -32);
    if (hex(hmac(k.slice(32), body)) !== hex(a.slice(-32))) return null;
    var plain = stream(k.slice(0, 32), body.slice(0, 16), body.slice(16));
    return JSON.parse(decodeURIComponent(escape(String.fromCharCode.apply(null, plain))));
  } catch (e) { return null; }
}
/* شناسهٔ پنهان این مرورگر؛ سرور از روی آن نویسندهٔ پیام و مدیر گروه را تشخیص می‌دهد */
var secret = get('avaye-lan-secret');
if (!secret) { secret = hex(random()); put('avaye-lan-secret', secret); }
var me = hex(sha256(bytes(secret)));
var own = function (i) { return i.owner ? i.owner === me : i.by === get('avaye-lan-name'); };
var tab = 'open';
var isDone = function (i) { return i.done || i.status === 'done'; };
/* تأیید انجام: ثبت‌کنندهٔ یادآور یا مدیر گروه */
var lead = function (i) { var o = (groupOf(i.group) || {}).owner; return !o || o === me || i.owner === me; };
function setStatus(id, value) { api('op', { type: 'status', id: id, status: value }).then(draw); }
window.AlarmDone = window.AlarmDone || {};
window.AlarmDone.lan = function (id) { var i = db.items.filter(function (x) { return x.id === id; })[0]; if (i) setStatus(id, lead(i) ? 'done' : 'pending'); };
var boss = function (i) { return (groupOf(i.group) || {}).owner === me; };
var keys = {};
try { keys = JSON.parse(get('avaye-lan-keys')) || {}; } catch (e) { /* کلیدی ذخیره نشده */ }
var keep = function () { put('avaye-lan-keys', JSON.stringify(keys)); };
var groupOf = function (id) { return db.groups.filter(function (g) { return g.id === id; })[0]; };
var locked = function (g) { return !!(g && g.salt && !(keys[g.id] && unseal(keys[g.id], g.check) === 'ok')); };
/* فقط یادآورهای بازشده نمایش داده می‌شوند و زنگ می‌زنند */
function decoded(j) {
  var items = [];
  j.items.forEach(function (i) {
    if (!i.enc) return items.push(i);
    var v = keys[i.group] && unseal(keys[i.group], i.enc);
    if (v) { v.id = i.id; v.group = i.group; v.owner = i.owner; v.status = i.status; items.push(v); }
  });
  var out = {}; Object.keys(j).forEach(function (k) { out[k] = j[k]; }); out.items = items;
  return out;
}
/* اسم تازهٔ هر کاربر روی پیام‌های قبلی او هم نشان داده می‌شود */
function view(data) {
  var out = decoded(data), names = (data && data.names) || {}, alias = {}, all = Object.keys(names).map(function (k) { return [].concat(names[k]); });
  all.forEach(function (h) { h.slice(0, -1).forEach(function (o) { alias[o] = h[h.length - 1]; }); });
  all.forEach(function (h) { delete alias[h[h.length - 1]]; });
  out.items = out.items.map(function (i) {
    var c = Object.assign({}, i), mine = [].concat(names[i.owner] || []);
    c.by = mine.length ? mine[mine.length - 1] : alias[c.by] || c.by;
    if (c.to) c.to = alias[c.to] || c.to;
    return c;
  });
  return out;
}
db = view(raw);
var SERVER = location.protocol === 'http:' && location.port === '8080';
/* «192.168.1.5» (با رقم فارسی یا انگلیسی) را به نشانی کامل تبدیل می‌کند */
function address(v) {
  v = String(v || '').replace(/[۰-۹٠-٩]/g, function (d) { return d.charCodeAt(0) & 15; });
  var found = v.match(/(\d{1,3}\.){3}\d{1,3}/);
  if (found) v = found[0];
  v = v
    .replace(/[٫،,]/g, '.').replace(/\s/g, '').replace(/^https?:\/\//i, '').split(/[\/#?]/)[0].replace(/:8080$/, '');
  /* عدد خالی مثل 8080 را مرورگر نشانی 0.0.31.144 می‌خواند؛ پس فقط IP کامل یا نام دارای حرف */
  if (/^[\d.]+$/.test(v)) {
    var p = v.split('.');
    return p.length === 4 && p.every(function (n) { return n !== '' && +n < 256; }) && +p[0] > 0 && +p[0] < 224 ? v : '';
  }
  return /^(?=.*[a-z])[a-z0-9-]+(\.local)?$/i.test(v) ? v : '';
}
var OFFLINE = '<div class="card"><p><b>⚠️ این رایانه به هیچ شبکه‌ای وصل نیست.</b></p><p>کابل شبکه (فیبر نوری) و روشن بودن تجهیزات شبکه را بررسی کنید. این صفحه خودش به‌روز می‌شود.</p></div>';
/* مرورگر از صفحهٔ امن (https) اجازهٔ درخواست به شبکهٔ داخلی نمی‌دهد؛ پس خودِ صفحهٔ سرور باز می‌شود */
function connect(v, hash) { location.href = 'http://' + v + ':8080/desktop.html' + (hash || '#lan'); }
function saved() { return address(get('avaye-lan-ip')) || address(window.LAN_SERVER); }
function connectCard() {
  var ip = saved();
  if (!navigator.onLine && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) return OFFLINE;
  if (SERVER) return '<div class="card"><p>به رایانهٔ اصلی وصل نشد. روشن بودن آن و وصل بودن کابل شبکه را بررسی کنید.</p>' + btn('retry', 'تلاش دوباره', '', 'main') + '</div>';
  return '<p class="ln-lead">هنوز وصل نیستید. <b>یکی</b> از این دو را انتخاب کنید:</p><div class="ln-two">' +
    '<div class="card"><h3>👤 من مدیر هستم</h3><p>روی رایانهٔ اصلی و بعد از «راه‌اندازی»، این دکمه را بزنید.</p>' + btn('boss', 'ورود مدیر و ساخت گروه', '', 'main') +
    '<p class="ln-note">اگر صفحهٔ خطا آمد: «راه‌اندازی» روی این رایانه اجرا نشده است. دکمهٔ برگشت را بزنید.</p></div>' +
    '<div class="card"><h3>✉️ دعوت‌نامه دارم</h3><form data-f="ip">' + field('کل پیام دعوت را اینجا بچسبانید', '<input name="v" required placeholder="Ctrl + V">') + '<button class="main">پیوستن به گروه</button></form>' +
    (ip ? btn('go', 'ورود دوباره به ' + esc(ip), '', 'sh-link') : '') + '</div></div>';
}
/* عددی که همین رایانه با آن وصل شده مطمئن‌تر است */
function code() {
  var h = location.hostname;
  return /^(\d{1,3}\.){3}\d{1,3}$/.test(h) && h.indexOf('127.') !== 0 ? h : [].concat(db.ips || [])[0] || db.pc || h;
}
function inviteText() {
  var g = group && groupOf(group), link = 'http://' + code() + ':8080';
  if (g && !locked(g)) link += '/#lanjoin=' + g.id + (g.salt ? '.' + keys[g.id] : '');
  return 'دعوت به ' + (g ? 'گروه «' + g.name + '» در ' : '') + '«آوای سپهر»\n۱) روی این پیوند کلیک کنید:\n' + link + '\n۲) اسم خود را بنویسید. تمام!';
}
function inviteCard() {
  var g = group && groupOf(group);
  if (!g || locked(g)) return '';
  return '<div class="card"><p><b>دعوت همکاران به گروه «' + esc(g.name) + '»</b></p>' + btn('copy', '📋 کپی دعوت‌نامه', '', 'main') +
    '<p>آن را در پیام‌رسان داخلی بچسبانید. هر کس این پیوند را داشته باشد عضو می‌شود.</p></div>';
}
var today = function () { var n = new Date(); return C.d2j(C.g2d(n.getFullYear(), n.getMonth() + 1, n.getDate())); };

/* همه با یک نشانی (نام رایانهٔ اصلی) کار کنند؛ مرورگر دادهٔ «عدد» و «نام» را جدا نگه می‌دارد.
   فقط وقتی هنوز چیزی ذخیره نشده و نام در این شبکه باز می‌شود. */
var tried = false;
function sameAddress(pc) {
  if (tried || !SERVER || !pc) return;
  tried = true;
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(location.hostname) || get('avaye-lan-name')) return;
  var s = {};
  try { s = JSON.parse(get('avaye-sepehr')) || {}; } catch (e) { /* خالی */ }
  if (Object.keys(s.notes || {}).length || (s.plan && s.plan.enabled)) return;
  var test = new Image();
  test.onload = function () {
    if (!get('avaye-lan-name') && !(page && page.contains(document.activeElement) && document.activeElement.value)) location.replace('http://' + pc + ':8080/desktop.html#lan');
  };
  test.src = 'http://' + pc + ':8080/icons/sepehr-180.png';
}
function api(path, body) {
  return fetch('/lan/' + path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'X-Lan': '1', 'X-Uid': secret, 'X-Name': encodeURIComponent(get('avaye-lan-name')), 'X-Key': encodeURIComponent(get('avaye-lan-key')) }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { if (r.status === 401) throw new Error('key'); if (r.status === 403) { alert('اجازهٔ این کار را ندارید.'); return api('data'); } if (!r.ok) throw new Error('net'); return r.json(); })
    .then(function (j) { if (!j) return; sameAddress(j.pc); raw = j; db = view(j); online = true; put('avaye-lan-cache', JSON.stringify(j)); notify(db); due(); refresh(); })
    .catch(function (e) { online = e.message === 'key' ? 'key' : false; refresh(); });
}
var send = function (op) {
  var g = op.type === 'item' && groupOf(op.value.group);
  if (g && g.salt) {
    if (locked(g)) return;
    var v = op.value; op = { type: 'item', value: { id: v.id, group: v.group, enc: seal(keys[g.id], v) } };
  }
  return api('op', op);
};
/* گروهِ بدون رمزِ قبلی: رمز می‌گیرد و یادآورهایش دوباره، رمزشده، ذخیره می‌شوند */
function secure(g) {
  if (!g || g.salt || online !== true) return;
  var pass = prompt('رمز تازهٔ گروه (دست‌کم ۸ حرف). اگر فراموش شود، یادآورها باز نمی‌شوند.') || '';
  if (!pass) return;
  if (pass.length < 8) return alert('رمز باید دست‌کم ۸ حرف باشد.');
  var salt = hex(random()), key = derive(pass, salt);
  var old = db.items.filter(function (i) { return i.group === g.id; });
  keys[g.id] = key; keep();
  api('op', { type: 'group', value: { id: g.id, name: g.name, salt: salt, check: seal(key, 'ok') } }).then(function () {
    return old.reduce(function (p, i) { return p.then(function () { return send({ type: 'item', value: i }); }); }, Promise.resolve());
  }).then(draw);
}
/* نوشتهٔ نیمه‌کاره با همگام‌سازی پاک نشود */
function refresh() {
  if (window.RemRefresh) window.RemRefresh();
  var now = JSON.stringify([online, db]);
  if (!page || now === last) return;
  if (page.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName) && online === true) return;
  draw();
}
var field = function (label, html) { return '<label>' + label + html + '</label>'; };
var btn = function (act, label, id, cls) { return '<button type="button" class="' + (cls || 'sh-link') + '" data-l="' + act + '" data-id="' + esc(id) + '">' + label + '</button>'; };
function draw() {
  if (!page) return;
  last = JSON.stringify([online, db]);
  var body = '';
  if (SERVER ? online === false && !db.groups.length : online !== true) body = connectCard();
  else if (online === 'key') body = '<div class="card"><form data-f="key">' + field('رمز سرور', '<input name="v" type="password" required>') + '<button class="main">ورود</button></form></div>';
  else if (!get('avaye-lan-name')) body = '<div class="card"><form data-f="name">' + field('اسم شما (همکاران شما را با این اسم می‌بینند)', '<input name="v" maxlength="60" required autofocus placeholder="مثلاً: رضایی - حسابداری">') + '<button class="main">شروع</button></form><p>💡 برای دفعهٔ بعد: کلیدهای <b dir="ltr">Ctrl + D</b> را بزنید تا این صفحه در مرورگر نشان شود.</p></div>';
  else if (!db.groups.some(function (g) { return g.id === group; })) {
    body = '<div class="ln-two"><div class="card"><h3>➕ ساخت گروه تازه</h3><p>شما مدیر این گروه می‌شوید.</p><form data-f="group">' + field('نام گروه', '<input name="v" maxlength="80" required placeholder="مثلاً: واحد مالی">') + '<button class="main">ساخت گروه</button></form></div>' +
      '<div class="card"><h3>✉️ پیوستن با دعوت‌نامه</h3><p>پیام مدیر گروه را بچسبانید.</p><form data-f="join">' + field('دعوت‌نامه', '<input name="v" required placeholder="Ctrl + V">') + '<button class="main">پیوستن</button></form></div></div>';
  } else if (locked(groupOf(group)) && groupOf(group).auto) {
    body = btn('back', '‹ همهٔ گروه‌ها', '') + '<div class="card"><p>برای ورود به این گروه، روی پیوند دعوت‌نامه کلیک کنید.</p></div>';
  } else if (locked(groupOf(group))) {
    body = btn('back', '‹ همهٔ گروه‌ها', '') + '<div class="card"><form data-f="unlock">' + field('رمز گروه «' + esc(groupOf(group).name) + '»', '<input name="v" type="password" required>') + '<button class="main">باز کردن</button></form></div>';
  } else {
    var t = today(), s = startDay ? C.d2j(startDay) : t, e = editing && db.items.filter(function (i) { return i.id === editing; })[0] || { jy: s.jy, jm: s.jm, jd: s.jd };
    var num = function (name, label, v, min, max) { return field(label, '<input type="number" name="' + name + '" min="' + min + '" max="' + max + '" value="' + v + '" required>'); };
    var day = num(t), list = db.items.filter(function (i) { return i.group === group; }).sort(function (x, y) { return (y.high ? 1 : 0) - (x.high ? 1 : 0) || num(x) - num(y) || String(x.time).localeCompare(String(y.time)); });
    var row = function (i) {
      var late = !isDone(i) && !repeatOf(i) && num(i) < day;
      return '<div class="sh-item' + (isDone(i) || (i.status === 'pending' && window.AlarmMine && window.AlarmMine('lan', i.id) === 'done') ? ' done' : '') + (late ? ' late' : '') + (isDone(i) ? '' : (repeatOf(i) ? fallsOn(i, t) : num(i) === day) ? ' due-today' : late ? ' due-late' : ' due-next') + '"><input type="checkbox" class="sh-check" data-done="' + esc(i.id) + '"' + (isDone(i) || i.status === 'pending' ? ' checked' : '') + (isDone(i) && !lead(i) ? ' disabled' : '') + '><div><b>' + (i.high ? '❗ ' : '') + esc(i.title) + '</b><small class="sh-by">👤 ثبت‌کننده: ' + esc(i.by) + '</small><small>' +
        esc((late ? 'عقب‌افتاده · ' : '') + i.jy + '/' + i.jm + '/' + i.jd + (i.time ? ' · ' + i.time : '') + (repeatOf(i) ? ' · ' + EVERY[repeatOf(i)] : '') + ' · برای ' + (i.to || 'همه')) + '</small>' + (i.status === 'pending' && !i.done ? '<small>⏳ انجام شد؛ در انتظار تأیید ثبت‌کننده یا مدیر</small>' + (lead(i) ? '<div class="sh-actions">' + btn('approve', '✓ تأیید', i.id) + btn('reject', '✗ عدم تأیید', i.id) + '</div>' : '') : '') + '<div class="sh-actions">' + (own(i) ? btn('edit', '✎ ویرایش', i.id) : '') + (own(i) || boss(i) ? btn('del', '🗑 حذف', i.id) : '') + '</div></div></div>';
    };
    var groups = [list.filter(function (i) { return !isDone(i) && i.status !== 'pending'; }), list.filter(function (i) { return !isDone(i) && i.status === 'pending'; }), list.filter(isDone)];
    var shown = groups[tab === 'wait' ? 1 : tab === 'done' ? 2 : 0];
    var people = (db.users || []).concat(e.to ? [e.to] : []).filter(function (n, k, a) { return a.indexOf(n) === k; });
    body = '<h3 class="ln-title">' + esc(groupOf(group).name) + '</h3>' + btn('copy', '📋 کپی دعوت‌نامه برای اعضا', '', 'sh-link') + (groupOf(group).salt ? btn('lock', '🔒 قفل کردن گروه روی این رایانه', '') : btn('secure', '🔐 رمزگذاری این گروه', '', 'main')) + '<input type="search" data-find placeholder="🔎 جست‌وجو">' +
      '<div class="sh-tabs">' + [['open', 'یادآوری‌ها', groups[0]], ['wait', 'در انتظار تأیید', groups[1]], ['done', 'تأیید شده', groups[2]]].map(function (x) { return btn('tab', x[1] + ' (' + x[2].length + ')', x[0], tab === x[0] ? 'on' : ''); }).join('') + '</div>' + (shown.map(row).join('') || '<p class="ln-none">موردی در این بخش نیست.</p>') +
      '<div class="card"><form data-f="item">' + field(editing ? 'ویرایش یادآوری' : 'یادآوری تازه', '<input name="title" maxlength="300" required value="' + esc(e.title) + '">') +
      '<div class="sh-row">' + num('jd', 'روز', e.jd, 1, 31) + num('jm', 'ماه', e.jm, 1, 12) + num('jy', 'سال', e.jy, 1400, 1500) + field('ساعت زنگ', '<input type="time" name="time" value="' + esc(e.time) + '">') + '</div>' +
      field('تکرار', '<select name="rep"><option value="">یک بار</option>' + Object.keys(EVERY).map(function (k) { return '<option value="' + k + '"' + (repeatOf(e) === k ? ' selected' : '') + '>' + EVERY[k] + '</option>'; }).join('') + '</select>') +
      '<div class="sh-row">' + field('برای', '<select name="to"><option value="">همه</option>' + people.map(function (n) { return '<option' + (n === e.to ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>') +
      field('اهمیت', '<select name="high"><option value="">عادی</option><option value="1"' + (e.high ? ' selected' : '') + '>مهم ❗</option></select>') + '</div>' + '<button class="main">ذخیره</button></form></div>';
  }
  var name = get('avaye-lan-name'), ready = name && (SERVER ? online === true || db.groups.length > 0 : online === true);
  if (ready) {
    var side = db.groups.map(function (g) { return btn('open', '<i>' + (locked(g) ? '🔒' : '👥') + '</i><span>' + esc(g.name) + '</span><em>' + db.items.filter(function (i) { return i.group === g.id && !isDone(i); }).length + '</em>', g.id, 'ln-group' + (g.id === group ? ' on' : '')); }).join('');
    body = '<div class="ln-app"><aside><h4>گروه‌ها</h4>' + side +
      btn('back', '＋ گروه تازه / پیوستن', '', 'main') +
      '<h4>حاضر در شبکه</h4><p class="ln-users">' + esc((db.users || []).join('، ') || '—') + '</p>' + (SERVER ? btn('rename', '👤 ' + esc(name) + ' · تغییر اسم', '', 'ln-me') : '') + '</aside><main>' + body + '</main></div>';
  }
  page.className = 'lan';
  page.innerHTML = '<div class="sh-in' + (ready ? '' : ' ln-narrow') + '"><header class="sh-head"><button type="button" class="sh-back" data-l="close" aria-label="بستن">›</button><div><h2>یادآورهای اشتراکی</h2><small>شبکهٔ داخلی</small></div><b class="ln-state' + (online === true ? ' ok' : '') + '">' + (online === true ? 'متصل' : 'قطع') + '</b></header>' +
    (window.LAN_MODE ? '' : '<div class="sh-row ln-tabs">' + btn('net', '🌐 اینترنت', '', 'pill') + btn('', '🖧 شبکهٔ داخلی', '', 'main') + '</div>') + body + '</div>';
}
function open() {
  if (!page) {
    page = document.createElement('div'); page.id = 'sh-page';
    page.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-l]'); if (!b) return;
      var act = b.dataset.l, id = b.dataset.id;
      if (act === 'close' || act === 'net') { page.remove(); page = null; mark(false); if (act === 'net') window.Shared.open(); return; }
      if (act === 'rename') { var n = (prompt('اسم شما', get('avaye-lan-name')) || '').trim(); if (n) { put('avaye-lan-name', n.slice(0, 60)); api('data'); draw(); } return; }
      if (act === 'copy') {
        var box = document.createElement('textarea'), ok = false;
        box.value = inviteText();
        page.appendChild(box); box.select();
        try { ok = document.execCommand('copy'); } catch (x) { /* کپی نشد */ }
        box.remove();
        if (ok) alert('پیام دعوت کپی شد. در پیام‌رسان داخلی بچسبانید و بفرستید.');
        else prompt('این متن را کپی کنید و برای همکاران بفرستید', box.value);
        return;
      }
      if (act === 'lock') { delete keys[group]; keep(); db = view(raw); group = null; editing = null; }
      if (act === 'secure') return secure(groupOf(group));
      if (act === 'boss') return connect('localhost');
      if (act === 'go') return navigator.onLine ? connect(saved()) : draw();
      if (act === 'retry') return api('data');
      if (act === 'open') group = id;
      if (act === 'back') { group = null; editing = null; }
      if (act === 'approve' || act === 'reject') return setStatus(id, act === 'approve' ? 'done' : '');
      if (act === 'tab') tab = id;
      if (act === 'edit') { editing = id; }
      if (act === 'del') { if (confirm('برای همه حذف شود؟')) send({ type: 'del', id: id }); return; }
      draw();
    });
    page.addEventListener('change', function (e) {
      var id = e.target.dataset.done; if (!id) return;
      var i = db.items.filter(function (x) { return x.id === id; })[0];
      if (!i) return;
      tick(i, e.target.checked);
    });
    page.addEventListener('input', function (e) {
      if (!e.target.hasAttribute('data-find')) return;
      page.querySelectorAll('.sh-item').forEach(function (r) { r.style.display = r.textContent.indexOf(e.target.value.trim()) >= 0 ? '' : 'none'; });
    });
    page.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, kind = f.dataset.f, v = f.elements.v && f.elements.v.value.trim();
      if (kind === 'join') {
        e.preventDefault();
        var m = v.match(/#lanjoin=([a-z0-9]+)(?:\.([0-9a-f]{128}))?/);
        if (!m || !db.groups.some(function (g) { return g.id === m[1]; })) return alert('این دعوت‌نامه برای گروه‌های این شبکه نیست. کل پیام را بچسبانید.');
        if (m[2]) { keys[m[1]] = m[2]; keep(); db = view(raw); }
        group = m[1]; editing = null; document.activeElement.blur(); return draw();
      }
      document.activeElement.blur();
      if (kind === 'ip') {
        var ip = address(v);
        if (!ip) return alert('نشانی درست نیست. نمونه: 192.168.1.5');
        put('avaye-lan-ip', ip);
        if (navigator.onLine) connect(ip, (v.match(/#lanjoin=[a-z0-9]+(\.[0-9a-f]{128})?/) || [])[0]); else draw();
      }
      else if (kind === 'key') { put('avaye-lan-key', v); api('data'); }
      else if (kind === 'name') { put('avaye-lan-name', v); draw(); }
      else if (kind === 'group') {
        /* کلید تصادفی: رمزی لازم نیست؛ کلید فقط در دعوت‌نامه و مرورگر اعضا است */
        var g = { id: uid(), name: v, auto: true, salt: hex(random()) };
        keys[g.id] = hex(random().concat(random(), random(), random())); g.check = seal(keys[g.id], 'ok'); keep();
        group = g.id;
        send({ type: 'group', value: g });
      }
      else if (kind === 'unlock') {
        var target = groupOf(group), key = derive(f.elements.v.value, target.salt);
        if (unseal(key, target.check) !== 'ok') return alert('رمز درست نیست.');
        keys[group] = key; keep(); db = view(raw); draw();
      }
      else {
        var q = f.elements, item = { id: editing || uid(), group: group, title: q.title.value.trim(), jy: +q.jy.value, jm: +q.jm.value, jd: +q.jd.value, time: q.time.value, daily: q.rep.value === 'daily', rep: q.rep.value, to: q.to.value, high: !!q.high.value, done: false, by: get('avaye-lan-name') };
        editing = null; send({ type: 'item', value: item });
      }
    });
    document.body.appendChild(page);
  }
  mark(true); draw(); api('data');
}
function tick(i, on) {
  if (i.done) { if (own(i)) { i.done = false; send({ type: 'item', value: i }); } else draw(); return; }
  setStatus(i.id, on ? (lead(i) ? 'done' : 'pending') : '');
}
/* نزدیک‌ترین نوبت یادآوری تکراری از امروز */
function nextDay(i, now) {
  var from = C.j2d(+i.jy, +i.jm, +i.jd);
  if (repeatOf(i)) for (var d = Math.max(from, now); d < now + 400; d++) if (fallsOn(i, C.d2j(d))) return d;
  return from;
}
function mark(on) {
  document.body.classList.toggle('sh-on', on);
  document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', on ? !!b.dataset.shared : b.dataset.tab === document.body.dataset.page); });
}
document.addEventListener('click', function (e) { if (page && e.target.closest('nav button[data-tab]')) { page.remove(); page = null; mark(false); } });
var EVERY = { daily: 'هر روز', weekly: 'هر هفته', monthly: 'هر ماه', yearly: 'هر سال' };
function repeatOf(i) { return i.rep || (i.daily ? 'daily' : ''); }
/* آیا امروز نوبت این یادآوری است؟ ۳۱ یا ۳۰ اسفند در ماه کوتاه‌تر، آخرین روز ماه حساب می‌شود */
function fallsOn(i, t) {
  var rep = repeatOf(i), from = C.j2d(i.jy, i.jm, i.jd), now = C.j2d(t.jy, t.jm, t.jd), last = Math.min(i.jd, C.monthLength(t.jy, t.jm));
  if (!rep) return from === now;
  if (now < from) return false;
  if (rep === 'daily') return true;
  if (rep === 'weekly') return (now - from) % 7 === 0;
  return t.jd === last && (rep === 'monthly' || t.jm === i.jm);
}
/* زنگ: فقط وقتی برنامه باز است */
function due() {
  if (off()) return;
  var n = new Date(), t = today(), hm = two(n.getHours()) + ':' + two(n.getMinutes()), day = t.jy + '/' + t.jm + '/' + t.jd;
  db.items.forEach(function (i) {
    var key = i.id + '@' + day + ' ' + hm, fired = get('avaye-lan-fired');
    if (isDone(i) || i.status === 'pending' || !mine(i) || i.time !== hm || !fallsOn(i, t) || fired.indexOf(key) >= 0) return;
    put('avaye-lan-fired', (key + '|' + fired).slice(0, 3000));
    if (window.AppRing) window.AppRing([{ at: i.time, t: i.title, kind: 'lan', ref: i.id }]);
  });
}
/* پیوند دعوت: #lanjoin=شناسه.کلید (بخش بعد از # به سرور فرستاده نمی‌شود) */
function join() {
  var m = location.hash.match(/^#lanjoin=([a-z0-9]+)(?:\.([0-9a-f]{128}))?$/);
  if (!m) return false;
  if (m[2]) { keys[m[1]] = m[2]; keep(); db = view(raw); }
  group = m[1]; editing = null; tried = true;
  history.replaceState(null, '', location.pathname + '#lan');
  return true;
}
window.addEventListener('hashchange', function () { if (SERVER && join()) open(); });
if (SERVER) join();
window.Lan = { open: open,
  spaces: function () { return db.groups.map(function (g) { return { id: g.id, name: g.name }; }); },
  add: function (id, date) { open(); if (id) { group = id; editing = null; startDay = date || 0; draw(); startDay = 0; var input = page && page.querySelector('input[name=title]'); if (input) input.focus(); } },
  list: function () {
  var t = today(), now = C.j2d(t.jy, t.jm, t.jd);
  return db.items.map(function (i) {
    var online_ = function (act) { return function () { if (online !== true) return alert('به شبکهٔ داخلی وصل نیست.'); act.apply(null, arguments); }; };
    return { key: 'lan:' + i.id, t: i.title, jdn: nextDay(i, now), at: i.time || '', done: isDone(i), from: (groupOf(i.group) || {}).name || '',
      by: i.by, to: i.to || '', high: !!i.high, loc: '', wait: i.status === 'pending' && !isDone(i), parts: [],
      canTick: !isDone(i) || lead(i), canPart: false, canEdit: own(i), canDelete: own(i) || boss(i), canApprove: lead(i),
      tick: online_(function (on) { tick(i, on); }), part: function () {},
      approve: online_(function (ok) { setStatus(i.id, ok ? 'done' : ''); }),
      edit: function () { open(); group = i.group; editing = i.id; draw(); var input = page.querySelector('input[name=title]'); if (input) { input.scrollIntoView({ block: 'center' }); input.focus(); } },
      remove: online_(function () { send({ type: 'del', id: i.id }); }) };
  });
} };
['online', 'offline'].forEach(function (n) { window.addEventListener(n, function () { if (page) draw(); }); });
if (SERVER && !off()) {
  open();
}
if (location.protocol === 'http:') { api('data'); setInterval(function () { if (!off()) api('data'); }, 5000); }
})();
