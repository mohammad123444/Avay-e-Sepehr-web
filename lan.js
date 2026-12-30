/* یادآورهای شبکهٔ داخلی (نسخهٔ دسکتاپ): داده روی رایانهٔ سرور می‌ماند، بدون اینترنت */
(function () {
'use strict';
if (!window.DESKTOP) return;
var C = window.Core, page = null, db = { groups: [], items: [] }, group = null, editing = null, online = false, last = '';
var get = function (k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
var put = function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ذخیره نشد */ } };
var esc = function (s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var two = function (v) { return ('0' + v).slice(-2); };
var uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); };
try { db = JSON.parse(get('avaye-lan-cache')) || db; } catch (e) { /* کش خالی */ }
var known = null;
var mine = function (i) { return !i.to || i.to === get('avaye-lan-name'); };
var num = function (i) { return i.jy * 10000 + i.jm * 100 + i.jd; };
function notify(j) {
  var fresh = known ? j.items.filter(function (i) { return !known[i.id] && mine(i) && i.by !== get('avaye-lan-name'); }) : [];
  known = {}; j.items.forEach(function (i) { known[i.id] = 1; });
  var el = document.getElementById('toast');
  if (!fresh.length || !el) return;
  el.textContent = '🔔 یادآوری تازه از ' + fresh[0].by + ': ' + fresh[0].title; el.hidden = false;
  setTimeout(function () { el.hidden = true; }, 8000);
}
var SERVER = location.protocol === 'http:' && location.port === '8080';
/* «192.168.1.5» (با رقم فارسی یا انگلیسی) را به نشانی کامل تبدیل می‌کند */
function address(v) {
  v = String(v || '').replace(/[۰-۹٠-٩]/g, function (d) { return d.charCodeAt(0) & 15; })
    .replace(/[٫،,]/g, '.').replace(/\s/g, '').replace(/^https?:\/\//i, '').split(/[\/#?]/)[0].replace(/:8080$/, '');
  return /^(\d{1,3}(\.\d{1,3}){3}|[a-z0-9-]+(\.local)?)$/i.test(v) ? v : '';
}
/* مرورگر از صفحهٔ امن (https) اجازهٔ درخواست به شبکهٔ داخلی نمی‌دهد؛ پس خودِ صفحهٔ سرور باز می‌شود */
function connect(v) { location.href = 'http://' + v + ':8080/desktop.html#lan'; }
function saved() { return get('avaye-lan-ip') || address(window.LAN_SERVER); }
function connectCard() {
  var ip = saved();
  if (SERVER) return '<div class="card"><p>سرور پاسخ نمی‌دهد. پنجرهٔ سرور روی رایانه باز باشد.</p>' + btn('retry', 'تلاش دوباره', '', 'main') + '</div>';
  return '<div class="card">' + (ip ? btn('go', '🔗 اتصال با یک کلیک', '', 'main') + '<p>سرور: <b dir="ltr">' + esc(ip) + '</b></p>' : '') +
    '<form data-f="ip">' + field(ip ? 'تغییر نشانی سرور' : 'نشانی سرور (فقط بار اول)', '<input name="v" dir="ltr" inputmode="decimal" placeholder="192.168.1.5" required>') + '<button class="main">اتصال</button></form>' +
    '<p>روی رایانه فایل «راه‌اندازی» را یک بار اجرا کنید؛ عدد را نشان می‌دهد.</p></div>';
}
var today = function () { var n = new Date(); return C.d2j(C.g2d(n.getFullYear(), n.getMonth() + 1, n.getDate())); };

function api(path, body) {
  return fetch('/lan/' + path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'X-Lan': '1', 'X-Name': encodeURIComponent(get('avaye-lan-name')), 'X-Key': encodeURIComponent(get('avaye-lan-key')) }, body: body ? JSON.stringify(body) : undefined })
    .then(function (r) { if (r.status === 401) throw new Error('key'); if (!r.ok) throw new Error('net'); return r.json(); })
    .then(function (j) { db = j; online = true; put('avaye-lan-cache', JSON.stringify(j)); notify(j); due(); refresh(); })
    .catch(function (e) { online = e.message === 'key' ? 'key' : false; refresh(); });
}
var send = function (op) { return api('op', op); };
/* نوشتهٔ نیمه‌کاره با همگام‌سازی پاک نشود */
function refresh() {
  var now = JSON.stringify([online, db]);
  if (!page || now === last) return;
  if (page.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName) && online === true) return;
  draw();
}
var field = function (label, html) { return '<label>' + label + html + '</label>'; };
var btn = function (act, label, id, cls) { return '<button type="button" class="' + (cls || 'sh-link') + '" data-l="' + act + '" data-id="' + esc(id) + '">' + label + '</button>'; };
function draw() {
  last = JSON.stringify([online, db]);
  var body = '';
  if (SERVER ? online === false && !db.groups.length : online !== true) body = connectCard();
  else if (online === 'key') body = '<div class="card"><form data-f="key">' + field('رمز سرور', '<input name="v" type="password" required>') + '<button class="main">ورود</button></form></div>';
  else if (!get('avaye-lan-name')) body = '<div class="card"><form data-f="name">' + field('اسم شما', '<input name="v" maxlength="60" required>') + '<button class="main">شروع</button></form></div>';
  else if (!db.groups.some(function (g) { return g.id === group; })) {
    body = db.groups.map(function (g) { return btn('open', '👥 ' + esc(g.name), g.id, 'sh-tile'); }).join('') +
      '<div class="card"><form data-f="group">' + field('گروه تازه', '<input name="v" maxlength="80" required>') + '<button class="main">ساخت گروه</button></form></div>';
  } else {
    var t = today(), e = editing && db.items.filter(function (i) { return i.id === editing; })[0] || { jy: t.jy, jm: t.jm, jd: t.jd };
    var num = function (name, label, v, min, max) { return field(label, '<input type="number" name="' + name + '" min="' + min + '" max="' + max + '" value="' + v + '" required>'); };
    var day = num(t), list = db.items.filter(function (i) { return i.group === group; }).sort(function (x, y) { return (y.high ? 1 : 0) - (x.high ? 1 : 0) || num(x) - num(y) || String(x.time).localeCompare(String(y.time)); });
    var row = function (i) {
      var late = !i.done && !i.daily && num(i) < day;
      return '<div class="sh-item' + (i.done ? ' done' : '') + (late ? ' late' : '') + '"><input type="checkbox" class="sh-check" data-done="' + esc(i.id) + '"' + (i.done ? ' checked' : '') + '><div><b>' + (i.high ? '❗ ' : '') + esc(i.title) + '</b><small>' +
        esc((late ? 'عقب‌افتاده · ' : '') + i.jy + '/' + i.jm + '/' + i.jd + (i.time ? ' · ' + i.time : '') + (i.daily ? ' · هر روز' : '') + ' · از ' + i.by + ' · برای ' + (i.to || 'همه')) + '</small><div class="sh-actions">' + btn('edit', '✎ ویرایش', i.id) + btn('del', '🗑 حذف', i.id) + '</div></div></div>';
    };
    var done = list.filter(function (i) { return i.done; });
    var people = (db.users || []).concat(e.to ? [e.to] : []).filter(function (n, k, a) { return a.indexOf(n) === k; });
    body = btn('back', '‹ همهٔ گروه‌ها', '') + '<input type="search" data-find placeholder="🔎 جست‌وجو">' +
      list.filter(function (i) { return !i.done; }).map(row).join('') +
      (done.length ? '<details class="sh-done"><summary>انجام‌شده‌ها (' + done.length + ')</summary>' + done.map(row).join('') + '</details>' : '') +
      '<div class="card"><form data-f="item">' + field(editing ? 'ویرایش یادآوری' : 'یادآوری تازه', '<input name="title" maxlength="300" required value="' + esc(e.title) + '">') +
      '<div class="sh-row">' + num('jd', 'روز', e.jd, 1, 31) + num('jm', 'ماه', e.jm, 1, 12) + num('jy', 'سال', e.jy, 1400, 1500) + field('ساعت زنگ', '<input type="time" name="time" value="' + esc(e.time) + '">') + '</div>' +
      field('تکرار', '<select name="daily"><option value="">بدون تکرار</option><option value="1"' + (e.daily ? ' selected' : '') + '>هر روز</option></select>') +
      '<div class="sh-row">' + field('برای', '<select name="to"><option value="">همه</option>' + people.map(function (n) { return '<option' + (n === e.to ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>') +
      field('اهمیت', '<select name="high"><option value="">عادی</option><option value="1"' + (e.high ? ' selected' : '') + '>مهم ❗</option></select>') + '</div>' + '<button class="main">ذخیره</button></form></div>';
  }
  page.innerHTML = '<div class="sh-in"><header class="sh-head"><button type="button" class="sh-back" data-l="close" aria-label="بستن">›</button><div><h2>یادآورهای اشتراکی</h2><small>شبکهٔ داخلی · ' + (online === true ? '🟢 متصل · حاضر: ' + esc((db.users || []).join('، ')) : '🔴 قطع') + '</small></div></header>' +
    '<div class="sh-row">' + btn('net', '🌐 اینترنت', '', 'pill') + btn('', '🖧 شبکهٔ داخلی', '', 'main') + '</div>' + (SERVER ? btn('rename', '👤 ' + esc(get('avaye-lan-name')) + ' · تغییر اسم', '') : '') + body + '</div>';
}
function open() {
  if (!SERVER && saved()) {
    try { if (!sessionStorage.getItem('avaye-lan-auto')) { sessionStorage.setItem('avaye-lan-auto', '1'); return connect(saved()); } } catch (e) { /* دکمهٔ اتصال هست */ }
  }
  if (!page) {
    page = document.createElement('div'); page.id = 'sh-page';
    page.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-l]'); if (!b) return;
      var act = b.dataset.l, id = b.dataset.id;
      if (act === 'close' || act === 'net') { page.remove(); page = null; mark(false); if (act === 'net') window.Shared.open(); return; }
      if (act === 'rename') { var n = (prompt('اسم شما', get('avaye-lan-name')) || '').trim(); if (n) { put('avaye-lan-name', n.slice(0, 60)); api('data'); draw(); } return; }
      if (act === 'go') return connect(saved());
      if (act === 'retry') return api('data');
      if (act === 'open') group = id;
      if (act === 'back') { group = null; editing = null; }
      if (act === 'edit') editing = id;
      if (act === 'del') { if (confirm('برای همه حذف شود؟')) send({ type: 'del', id: id }); return; }
      draw();
    });
    page.addEventListener('change', function (e) {
      var id = e.target.dataset.done; if (!id) return;
      var i = db.items.filter(function (x) { return x.id === id; })[0];
      if (i) { i.done = e.target.checked; send({ type: 'item', value: i }); }
    });
    page.addEventListener('input', function (e) {
      if (!e.target.hasAttribute('data-find')) return;
      page.querySelectorAll('.sh-item').forEach(function (r) { r.style.display = r.textContent.indexOf(e.target.value.trim()) >= 0 ? '' : 'none'; });
    });
    page.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, kind = f.dataset.f, v = f.elements.v && f.elements.v.value.trim();
      document.activeElement.blur();
      if (kind === 'ip') {
        var ip = address(v);
        if (!ip) return alert('نشانی درست نیست. نمونه: 192.168.1.5');
        put('avaye-lan-ip', ip); connect(ip);
      }
      else if (kind === 'key') { put('avaye-lan-key', v); api('data'); }
      else if (kind === 'name') { put('avaye-lan-name', v); draw(); }
      else if (kind === 'group') send({ type: 'group', value: { id: uid(), name: v } });
      else {
        var q = f.elements, item = { id: editing || uid(), group: group, title: q.title.value.trim(), jy: +q.jy.value, jm: +q.jm.value, jd: +q.jd.value, time: q.time.value, daily: !!q.daily.value, to: q.to.value, high: !!q.high.value, done: false, by: get('avaye-lan-name') };
        editing = null; send({ type: 'item', value: item });
      }
    });
    document.body.appendChild(page);
  }
  mark(true); draw(); api('data');
}
function mark(on) {
  document.body.classList.toggle('sh-on', on);
  document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', on ? !!b.dataset.shared : b.dataset.tab === document.body.dataset.page); });
}
document.addEventListener('click', function (e) { if (page && e.target.closest('nav button[data-tab]')) { page.remove(); page = null; mark(false); } });
/* زنگ: فقط وقتی برنامه باز است */
function due() {
  var n = new Date(), t = today(), hm = two(n.getHours()) + ':' + two(n.getMinutes()), day = t.jy + '/' + t.jm + '/' + t.jd;
  db.items.forEach(function (i) {
    var key = i.id + '@' + day + ' ' + hm, fired = get('avaye-lan-fired');
    if (i.done || !mine(i) || i.time !== hm || (!i.daily && i.jy + '/' + i.jm + '/' + i.jd !== day) || fired.indexOf(key) >= 0) return;
    put('avaye-lan-fired', (key + '|' + fired).slice(0, 3000));
    setTimeout(function () { alert('⏰ یادآوری: ' + i.title); }, 0);
  });
}
window.Lan = { open: open };
if (SERVER) {
  if (!get('avaye-lan-name')) put('avaye-lan-name', 'همکار ' + (100 + Math.floor(Math.random() * 900)));
  open();
}
if (location.protocol === 'http:') { api('data'); setInterval(function () { api('data'); }, 5000); }
})();
