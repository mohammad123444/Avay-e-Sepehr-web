/* یادآورهای اشتراکی: سازگار با برنامهٔ اندروید (همان جدول‌ها، همان کد دعوت ys1 و همان رمزنگاری AES-256-GCM).
   کلید هر گروه فقط در کد دعوت و روی دستگاه‌های اعضا است و به سرور نمی‌رود. */
(function () {
'use strict';
var C = window.Core, STORE = 'avaye-shared', WINDOW = 6 * 3600000;
var off = function () { return !!(window.AppOff && window.AppOff('shared')); };
var MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
var REPEATS = { none: 'یک بار', daily: 'هر روز', weekly: 'هر هفته', monthly: 'هر ماه', yearly: 'هر سال' };
var fa = function (v) { return String(v).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var two = function (v) { return ('0' + v).slice(-2); };

var data = { url: '', key: '', access: '', refresh: '', uid: '', name: '', ring: true, spaces: [], items: [], fired: {} };
try { Object.assign(data, JSON.parse(localStorage.getItem(STORE)) || {}); } catch (e) { /* حافظه در دسترس نیست */ }
function keep() { try { localStorage.setItem(STORE, JSON.stringify(data)); } catch (e) { alert('ذخیره نشد. حالت مرور خصوصی را ببندید.'); } }
var server = function () { var s = window.SHARED_SERVER || {}; return s.url && s.key ? { url: s.url.replace(/\/+$/, ''), key: s.key, built: true } : { url: data.url, key: data.key }; };
var space = function (id) { return data.spaces.filter(function (s) { return s.id === id; })[0]; };
var item = function (id) { return data.items.filter(function (i) { return i.id === id; })[0]; };
/* ویرایش فقط برای سازنده؛ مدیر (مالک گروه) فقط می‌تواند پیام دیگران را حذف کند */
var canChange = function (i) { return !i.by || i.by === data.uid; };
var canDelete = function (i) { return canChange(i) || (space(i.space) || {}).role === 'owner'; };

/* رمزنگاری: base64url(iv ۱۲ بایتی + متن رمز + برچسب) */
function b64(bytes) { var s = ''; for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
function unb64(t) { return Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), function (c) { return c.charCodeAt(0); }); }
function aes(key) { return crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, ['encrypt', 'decrypt']); }
function encrypt(key, plain) {
  var iv = crypto.getRandomValues(new Uint8Array(12));
  return aes(key).then(function (k) { return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, k, new TextEncoder().encode(plain)); }).then(function (out) {
    var all = new Uint8Array(12 + out.byteLength); all.set(iv); all.set(new Uint8Array(out), 12); return b64(all);
  });
}
function decrypt(key, text) {
  return Promise.resolve().then(function () {
    var all = unb64(text);
    return aes(key).then(function (k) { return crypto.subtle.decrypt({ name: 'AES-GCM', iv: all.slice(0, 12) }, k, all.slice(12)); });
  }).then(function (p) { return JSON.parse(new TextDecoder().decode(p)); }).catch(function () { return null; });
}

/* سرور */
function call(method, path, body, token) {
  var s = server();
  return fetch(s.url + path, { method: method, headers: { apikey: s.key, Authorization: 'Bearer ' + (token || s.key), 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
    .catch(function () { throw new Error('اتصال به سرور برقرار نشد. اینترنت و آدرس سرور را بررسی کنید.'); })
    .then(function (r) { return r.text().then(function (t) { var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) { /* پاسخ متنی */ } return { status: r.status, ok: r.ok, body: j }; }); });
}
function failure(r) {
  var b = r.body || {}, m = b.message || b.msg || b.error_description || '';
  var text = /invite_invalid/.test(m) ? 'کد دعوت نامعتبر، منقضی، لغوشده یا پر شده است.' :
    /forbidden/.test(m) || b.code === '42501' ? 'اجازهٔ این کار را ندارید.' :
    /owner_must/.test(m) ? 'شما مالک گروه هستید و عضو دیگری هم هست؛ اول گروه را حذف کنید یا اعضا را بیرون کنید.' :
    /too_large/.test(m) ? 'متن یادآوری بیش از حد بلند است.' :
    /bad_name/.test(m) ? 'نام گروه باید بین ۱ تا ۸۰ نویسه باشد.' :
    r.status === 429 ? 'درخواست‌ها زیاد بود؛ کمی بعد دوباره امتحان کنید.' : 'درخواست انجام نشد (کد ' + r.status + ').';
  var e = new Error(text); e.status = r.status; return e;
}
function session(j) { data.access = j.access_token; data.refresh = j.refresh_token; data.uid = j.user.id; keep(); }
var renewing = null;
function renew() {
  if (!renewing) renewing = call('POST', '/auth/v1/token?grant_type=refresh_token', { refresh_token: data.refresh }).then(function (r) {
    renewing = null;
    if (r.ok) { session(r.body); return true; }
    if (r.status === 400 || r.status === 401) { data.access = data.refresh = data.uid = ''; keep(); }
    return false;
  }, function (e) { renewing = null; throw e; });
  return renewing;
}
function authed(method, path, body) {
  return call(method, path, body, data.access).then(function (r) {
    if (r.status !== 401) return r;
    return renew().then(function (ok) { return ok ? call(method, path, body, data.access) : r; });
  }).then(function (r) { if (!r.ok) throw failure(r); return r.body; });
}
var nm = function (n) { return (data.alias || {})[n] || n; };
var rpc = function (name, args) { return authed('POST', '/rest/v1/rpc/' + name, args || {}); };
function signIn(name) {
  return call('POST', '/auth/v1/signup', {}).then(function (r) {
    if (r.status === 400 || r.status === 422) throw new Error('ورود بدون ایمیل روی سرور خاموش است (Allow anonymous sign-ins را روشن کنید).');
    if (!r.ok || !r.body.access_token) throw failure(r);
    data.name = name; session(r.body);
  });
}

/* همگام‌سازی */
var running = null, status = '';
function sync() {
  if (running) return running;
  if (!server().url || !data.uid) return Promise.resolve();
  status = 'در حال همگام‌سازی…'; drawStatus();
  running = Promise.all([authed('GET', '/rest/v1/spaces?select=id,name'), authed('GET', '/rest/v1/space_members?user_id=eq.' + data.uid + '&select=space_id,role'), authed('GET', '/rest/v1/space_members?select=*').catch(function () { return []; })]).then(function (got) {
    var roles = {}; got[1].forEach(function (m) { roles[m.space_id] = m.role; });
    var names = {}; got[0].forEach(function (s) { names[s.id] = s.name; });
    data.spaces.forEach(function (s) { s.gone = !(s.id in names); if (!s.gone) { s.name = names[s.id]; s.role = roles[s.id] || 'member'; } });
    /* اسم‌های قبلی هر عضو به اسم تازه‌اش برمی‌گردد */
data.alias = {};
got[2].forEach(function (m) { (m.old_names || []).forEach(function (o) { if (o !== m.display_name) data.alias[o] = m.display_name; }); });
got[2].forEach(function (m) { delete data.alias[m.display_name]; });
data.who = {};
got[2].forEach(function (m) { data.who[m.user_id] = m.display_name; });
data.spaces.forEach(function (s) { var p = got[2].filter(function (m) { return m.space_id === s.id; }).map(function (m) { return m.display_name; }); if (p.length) s.people = p; });
    keep();
    return data.spaces.filter(function (s) { return !s.gone; }).reduce(function (chain, s) { return chain.then(function () { return syncSpace(s); }); }, Promise.resolve());
  }).then(function () {
    var d = new Date(); status = 'همگام شد (' + fa(two(d.getHours()) + ':' + two(d.getMinutes())) + ')';
  }).catch(function (e) {
    var waiting = data.items.filter(function (i) { return i.dirty; }).length;
    status = e.message + (waiting ? ' ' + fa(waiting) + ' تغییر بعداً ارسال می‌شود.' : '');
  }).then(function () { running = null; keep(); redraw(); });
  return running;
}
/* خبر یادآوری تازهٔ دیگران */
function notify(s, r) {
  var el = document.getElementById('toast');
  if (!el) return;
  el.textContent = '🔔 یادآوری تازه در «' + s.name + '»: ' + r.title; el.hidden = false;
  setTimeout(function () { el.hidden = true; }, 8000);
}
function syncSpace(s) {
  var again = false;
  return data.items.filter(function (i) { return i.space === s.id && i.dirty; }).reduce(function (chain, i) {
    var at = i.at;
    return chain.then(function () { return encrypt(s.key, JSON.stringify(i.r)); }).then(function (payload) {
      return rpc('upsert_item', { p_id: i.id, p_space: s.id, p_payload: payload, p_updated_at: at, p_deleted: i.deleted });
    }).then(function (accepted) {
      if (i.at === at) i.dirty = false;
      if (accepted !== true) again = true; /* سرور نسخهٔ تازه‌تری دارد */
      keep();
    });
  }, Promise.resolve()).then(function pull(rev) {
    if (typeof rev !== 'number') rev = again ? 0 : s.rev || 0;
    return authed('GET', '/rest/v1/shared_items?space_id=eq.' + s.id + '&rev=gt.' + rev + '&order=rev.asc&limit=500&select=id,payload,updated_at,deleted,rev,created_by').then(function (batch) {
      return batch.reduce(function (chain, row) {
        return chain.then(function () { return decrypt(s.key, row.payload); }).then(function (r) {
          var old = item(row.id);
          if (r && !(old && old.dirty && old.at > row.updated_at)) {
            if (!old && s.rev && !row.deleted && row.created_by !== data.uid && (!r.to || nm(r.to) === data.name)) notify(s, r);
            if (!old) data.items.push(old = { id: row.id });
            Object.assign(old, { space: s.id, r: r, at: row.updated_at, deleted: row.deleted, dirty: false, by: row.created_by });
          }
          rev = Math.max(rev, row.rev);
        });
      }, Promise.resolve()).then(function () { s.rev = rev; keep(); return batch.length < 500 ? null : pull(rev); });
    });
  }).then(function () {
    /* وضعیت تأیید؛ اگر ستون هنوز روی سرور نباشد همگام‌سازی ادامه می‌یابد */
    return authed('GET', '/rest/v1/shared_items?space_id=eq.' + s.id + '&select=id,status').then(function (rows) {
      rows.forEach(function (row) { var i = item(row.id); if (i) i.st = row.status; });
      keep();
    }, function () {});
  });
}
window.AlarmDone = window.AlarmDone || {};
window.AlarmDone.shared = function (id) {
  var i = item(id);
  if (!i) return;
  if (i.r.rk && i.r.rk !== 'none') { if (change(id, complete)) later(); return; }
  setStatus(id, isLead(i) ? 'done' : 'pending');
};
var tab = 'open';
var byName = function (i) { return !i.by || i.by === data.uid ? data.name : (data.who || {})[i.by] || 'عضو سابق'; };
/* رنگ تاریخ: گذشته قرمز، امروز سبز، آینده سفید */
var dueClass = function (i) {
  if (isDone(i) || i.r.jy == null) return '';
  var n = new Date(), d = C.j2d(i.r.jy, i.r.jm, i.r.jd), t = C.g2d(n.getFullYear(), n.getMonth() + 1, n.getDate());
  return d < t ? ' due-late' : d === t ? ' due-today' : ' due-next';
};
var isDone = function (i) { return i.r.done || i.st === 'done'; };
/* تأیید انجام: ثبت‌کنندهٔ یادآور یا مدیر گروه */
var isOwner = function (i) { return (space(i.space) || {}).role === 'owner'; };
var isLead = function (i) { return isOwner(i) || i.by === data.uid; };
function setStatus(id, value) {
  var i = item(id);
  rpc('set_item_status', { p_item: id, p_status: value }).then(function () { i.st = value; keep(); redraw(); }, function (e) {
    /* سرورِ به‌روزنشده فقط تأیید مدیر را می‌پذیرد */
    if (value === 'done' && e.status >= 400 && !isOwner(i)) return setStatus(id, 'pending');
    redraw(); fail(e);
  });
}
function tick(it, checked, part) {
  /* یادآوری تکراری مثل قبل به نوبت بعد می‌رود؛ بقیه با تأیید تمام می‌شوند */
  if (!part && !(it.r.rk && it.r.rk !== 'none' && canChange(it))) {
    if (it.r.done) { if (canChange(it)) change(it.id, function (r) { r.done = false; delete r.doneAt; }); return later(); }
    return setStatus(it.id, checked ? (isLead(it) ? 'done' : 'pending') : '');
  }
  change(it.id, function (r) {
    if (part) (r.items || []).forEach(function (c) { if (c.id === part) c.d = checked; });
    else if (checked) complete(r);
    else { r.done = false; delete r.doneAt; }
  });
  later();
}
function change(id, edit, deleted) {
  var i = item(id);
  if (!i || !(deleted ? canDelete(i) : canChange(i))) return false;
  edit(i.r); i.at = Math.max(Date.now(), i.at + 1); i.deleted = !!deleted; i.dirty = true; keep();
  return true;
}
function later() { redraw(); Promise.resolve(running).then(sync); }

/* تاریخ و تکرار (هفته از شنبه؛ ماه و سال شمسی) */
function epoch(r) {
  if (r.jy == null || r.h == null) return null;
  var g = C.d2g(C.j2d(r.jy, r.jm, r.jd));
  return new Date(g.gy, g.gm - 1, g.gd, r.h, r.mi || 0).getTime();
}
function nextDate(r, now) {
  var d = new Date(now), today = C.g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()), jdn = C.j2d(r.jy, r.jm, r.jd), every = Math.max(1, r.re || 1), anchor = r.anc || r.jd;
  var y = r.jy, m = r.jm;
  for (var n = 0; n < 20000; n++) {
    if (r.rk === 'weekdays') { jdn++; if (!((every >> C.weekday(jdn)) & 1)) continue; }
    else if (r.rk === 'daily' || r.rk === 'weekly') jdn += every * (r.rk === 'weekly' ? 7 : 1);
    else if (r.rk === 'monthly' || r.rk === 'yearly') {
      var total = y * 12 + m - 1 + every * (r.rk === 'yearly' ? 12 : 1);
      y = Math.floor(total / 12); m = total % 12 + 1; jdn = C.j2d(y, m, Math.min(anchor, C.monthLength(y, m)));
    } else return null;
    var j = C.d2j(jdn), at = epoch({ jy: j.jy, jm: j.jm, jd: j.jd, h: r.h, mi: r.mi });
    if (jdn > today || (jdn === today && (at === null || at > now))) return j;
  }
  return null;
}
/* «انجام شد»: یادآوری تکراری به نوبت بعد می‌رود */
function complete(r) {
  var next = r.rk && r.rk !== 'none' && r.jy != null ? nextDate(r, Date.now()) : null;
  if (next) {
    if (r.anc == null) r.anc = r.jd;
    r.jy = next.jy; r.jm = next.jm; r.jd = next.jd; r.done = false; delete r.doneAt;
    (r.items || []).forEach(function (c) { c.d = false; });
  } else { r.done = true; r.doneAt = Date.now(); }
}

/* زنگ */
function armed() { return !off() && data.ring && data.items.some(function (i) { return !i.deleted && !isDone(i) && !i.st && epoch(i.r) !== null; }); }
function due() {
  if (off() || !data.ring || !window.AppRing) return;
  var now = Date.now(), list = [];
  data.items.forEach(function (i) {
    var s = space(i.space), at = i.deleted || isDone(i) || i.st || (i.r.to && nm(i.r.to) !== data.name) || !s || s.gone ? null : epoch(i.r);
    if (at === null || now < at || now - at > WINDOW || data.fired[i.id] === at) return;
    data.fired[i.id] = at; list.push({ at: two(i.r.h) + ':' + two(i.r.mi || 0), t: i.r.title + ' · ' + s.name, kind: 'shared', ref: i.id });
  });
  if (list.length) { keep(); window.AppRing(list); }
}

/* صفحه */
var page = null, view = { at: 'home' };
function open(join) {
  if (!page) {
    page = document.createElement('div'); page.id = 'sh-page'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', 'یادآورهای اشتراکی');
    ['click', 'change', 'input', 'submit', 'touchstart', 'touchend', 'pointerdown'].forEach(function (type) {
      page.addEventListener(type, function (e) {
        if (type === 'click') clicked(e);
        if (type === 'input' && e.target.hasAttribute('data-find')) page.querySelectorAll('.sh-item').forEach(function (el) { el.style.display = el.textContent.indexOf(e.target.value.trim()) >= 0 ? '' : 'none'; });
        if (type === 'submit') submitted(e);
        if (type === 'change') changed(e);
        if (type !== 'pointerdown') e.stopPropagation(); /* کلیدهای این صفحه به صفحهٔ زیرین نرسد */
      });
    });
    document.body.appendChild(page);
  }
  view = join ? { at: 'join', join: join } : { at: 'home' };
  mark(true);
  draw(); sync();
}
/* در موبایل مثل بقیهٔ صفحه‌ها باز می‌شود: منوی پایین می‌ماند و «اشتراکی» فعال است */
function mark(on) {
  document.body.classList.toggle('sh-on', on);
  document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', on ? !!b.dataset.shared : b.dataset.tab === document.body.dataset.page); });
}
function close() { if (page) { page.remove(); page = null; mark(false); } }
document.addEventListener('click', function (e) { if (e.target.closest('nav button[data-tab]')) close(); });
function say(text) { var el = page && page.querySelector('.sh-msg'); if (el) el.textContent = text; }
function drawStatus() { var el = page && page.querySelector('.sh-status'); if (el) el.textContent = status; }
/* همگام‌سازی نوشتهٔ نیمه‌کارهٔ کاربر را پاک نمی‌کند */
function redraw() {
  if (window.RemRefresh) window.RemRefresh();
  if (!page) return;
  if (view.at === 'edit' || (page.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))) return drawStatus();
  var msg = page.querySelector('.sh-msg'), text = msg ? msg.textContent : '';
  draw(); say(text);
}
var btn = function (act, label, extra, cls) { return '<button type="button" class="' + (cls || 'pill') + '" data-sh="' + act + '"' + (extra || '') + '>' + label + '</button>'; };
var field = function (label, html) { return '<label>' + label + html + '</label>'; };
var card = function (html) { return '<div class="card">' + html + '</div>'; };
function when(r) {
  var parts = [];
  if (r.jy != null) parts.push(fa(r.jd) + ' ' + MONTHS[r.jm - 1] + ' ' + fa(r.jy));
  if (r.h != null) parts.push(fa(two(r.h) + ':' + two(r.mi || 0)));
  if (r.rk && r.rk !== 'none') parts.push(r.rk === 'weekdays' ? 'روزهای انتخابی' : (r.re > 1 ? 'هر ' + fa(r.re) + ' ' + { daily: 'روز', weekly: 'هفته', monthly: 'ماه', yearly: 'سال' }[r.rk] : REPEATS[r.rk] || ''));
  if (r.loc) parts.push(r.loc);
  return esc(parts.join(' · '));
}
var ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';
var tile = function (act, icon, title, sub, extra) {
  return '<button type="button" class="sh-tile" data-sh="' + act + '"' + (extra || '') + '><i>' + icon + '</i><span><b>' + title + '</b><small>' + sub + '</small></span><em>‹</em></button>';
};
var empty = function (icon, title, text) { return '<div class="sh-empty"><i>' + icon + '</i><b>' + title + '</b><p>' + text + '</p></div>'; };
function order(a, b) {
  var key = function (i) { var r = i.r; return r.jy == null ? Infinity : C.j2d(r.jy, r.jm, r.jd) * 1440 + (r.h == null ? 1439 : r.h * 60 + (r.mi || 0)); };
  return key(a) - key(b) || 0;
}
var itemsOf = function (id) { return data.items.filter(function (i) { return i.space === id && !i.deleted; }).sort(order); };
function draw() {
  if (!page) return;
  var s = view.space && space(view.space), title = 'یادآورهای اشتراکی', sub = '', body = '', foot = '';
  if (view.space && (!s || s.gone)) { view = { at: 'home' }; s = null; }
  if (!server().url) {
    body = card('<form data-form="server"><p class="soft">آدرس و کلید پروژهٔ Supabase را وارد کنید (Project Settings ← API).</p>' +
      field('Project URL', '<input name="url" dir="ltr" placeholder="https://….supabase.co">') + field('کلید anon public', '<input name="key" dir="ltr">') + '<button class="main">ذخیره</button></form>');
  } else if (!data.uid) {
    body = empty('👥', 'با هم یادتان بماند', 'برای خانواده، همکاران یا دوستان گروه بسازید. یادآوری‌ها برای همهٔ اعضا دیده می‌شود.') +
      card('<form data-form="login">' + field('اسم شما (دیگران با این نام شما را می‌بینند)', '<input name="name" maxlength="60" required placeholder="مثلاً: علی" value="' + esc(data.name) + '">') + '<button class="main">شروع</button></form><p class="soft center">ایمیل و رمز لازم نیست.</p>') +
      (server().built ? '' : btn('server', 'تغییر سرور'));
  } else if (view.at === 'create') {
    title = 'ساخت گروه'; sub = 'شما مالک گروه می‌شوید';
    body = card('<form data-form="create">' + field('اسم گروه', '<input name="name" maxlength="80" required placeholder="مثلاً: خانواده">') + '<button class="main">ساخت گروه</button></form>') +
      '<p class="soft center">بعد از ساخت، دیگران را دعوت کنید.</p>';
  } else if (view.at === 'join') {
    title = 'پیوستن به گروه'; sub = 'با دعوتی که برایتان فرستاده‌اند';
    body = card('<ol class="sh-steps"><li>پیام دعوت را کامل کپی کنید.</li><li>در کادر زیر بچسبانید.</li><li>«پیوستن» را بزنید.</li></ol>' +
      '<form data-form="join">' + field('پیام دعوت', '<textarea name="code" rows="4" required>' + esc(view.join || '') + '</textarea>') + '<button class="main">پیوستن</button></form>');
  } else if (view.at === 'edit') {
    var i = view.id && item(view.id), r = i ? i.r : {}, now = new Date(), today = C.d2j(C.g2d(now.getFullYear(), now.getMonth() + 1, now.getDate())), start = view.date ? C.d2j(view.date) : today;
    var list = function (name, from, to, sel, text, blank) { var h = blank ? '<option value="">—</option>' : ''; for (var v = from; v <= to; v++) h += '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + (text ? text(v) : fa(v)) + '</option>'; return '<select name="' + name + '">' + h + '</select>'; };
    title = i ? 'ویرایش یادآوری' : 'یادآوری تازه'; sub = 'گروه ' + s.name;
    var years = Math.min(r.jy != null ? r.jy : start.jy, today.jy);
    body = card('<form data-form="item">' + field('چه چیزی را یادآوری کنم؟', '<input name="title" maxlength="300" required placeholder="مثلاً: خرید نان" value="' + esc(r.title || '') + '">') +
      '<div class="sh-row">' + field('روز', list('jd', 1, 31, i ? r.jd : start.jd, null, true)) + field('ماه', list('jm', 1, 12, r.jm || start.jm, function (v) { return MONTHS[v - 1]; })) + field('سال', list('jy', years, today.jy + 5, r.jy || start.jy)) + '</div>' +
      field('ساعت زنگ (خالی = بدون زنگ)', '<input type="time" name="time" value="' + (r.h != null ? two(r.h) + ':' + two(r.mi || 0) : '') + '">') +
      field('تکرار', '<select name="rk">' + Object.keys(REPEATS).concat(r.rk === 'weekdays' ? ['weekdays'] : []).map(function (k) { return '<option value="' + k + '"' + ((r.rk || 'none') === k ? ' selected' : '') + '>' + (REPEATS[k] || 'روزهای انتخابی (از گوشی)') + '</option>'; }).join('') + '</select>') +
      '<div class="sh-row">' + field('برای', '<select name="to"><option value="">همه</option>' + (s.people || []).concat(r.to ? [nm(r.to)] : []).filter(function (n, k, a) { return n && a.indexOf(n) === k; }).map(function (n) { return '<option' + (n === nm(r.to) ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>') +
      field('اهمیت', '<select name="high"><option value="">عادی</option><option value="1"' + (r.high ? ' selected' : '') + '>مهم ❗</option></select>') + '</div>' +
      '<details' + (r.loc || (r.items || []).length ? ' open' : '') + '><summary>مکان و چک‌لیست (اختیاری)</summary>' +
      field('مکان', '<input name="loc" maxlength="200" value="' + esc(r.loc || '') + '">') +
      field('چک‌لیست (هر مورد در یک خط)', '<textarea name="items" rows="4">' + esc((r.items || []).map(function (c) { return c.t; }).join('\n')) + '</textarea>') +
      '</details><button class="main">ذخیره</button></form>');
  } else if (s && view.at === 'members') {
    var owner = s.role === 'owner';
    title = 'اعضا و دعوت'; sub = 'گروه ' + s.name;
    var inviteCard = (owner ? card('<h3>دعوت نفر تازه</h3><p class="soft">دو قدم: اول دعوت‌نامه بسازید، بعد آن را برای طرف مقابل بفرستید. زمان فقط برای دعوت‌نامه است؛ گروه و اعضایش تا وقتی حذف نکنید می‌مانند.</p><form data-form="invite"><div class="sh-row">' +
        field('دعوت‌نامه تا چند روز کار کند؟', '<select name="hours"><option value="24">۱ روز</option><option value="168" selected>۷ روز</option><option value="720">۳۰ روز</option></select>') +
        field('چند نفر می‌توانند با آن عضو شوند؟', '<input name="uses" type="number" min="1" max="100" value="5">') + '</div><button class="main">ساخت دعوت‌نامه</button></form><div id="sh-invite"></div>') :
        '<p class="soft center">فقط مالک گروه می‌تواند دعوت بسازد.</p>');
    var people = card('<h3>اعضای گروه</h3><div id="sh-members"><p class="soft">در حال دریافت…</p></div>') +
      '<details class="card"><summary>تنظیمات گروه</summary>' + (owner ? '<form data-form="rename">' + field('نام گروه', '<input name="name" maxlength="80" required value="' + esc(s.name) + '">') + '<button class="pill">تغییر نام</button></form>' : '') +
        btn('leave', 'خروج از گروه', '', 'sh-danger') + (owner ? btn('drop', 'حذف گروه برای همه', '', 'sh-danger') : '') + '</details>';
    body = window.DESKTOP ? '<div class="sh-cols"><section class="sh-main">' + inviteCard + '</section><aside class="sh-aside">' + people + '</aside></div>' : inviteCard + people;
  } else if (s) {
    title = s.name;
    var mine = itemsOf(s.id);
    var row = function (i) {
      var r = i.r, can = canChange(i), id = ' data-id="' + i.id + '"', at = epoch(r), late = !isDone(i) && at !== null && at < Date.now();
      return '<div class="sh-item' + (isDone(i) || (i.st === 'pending' && window.AlarmMine && window.AlarmMine('shared', i.id) === 'done') ? ' done' : '') + (late ? ' late' : '') + dueClass(i) + '"><input type="checkbox" class="sh-check" data-check="' + i.id + '"' + (isDone(i) || i.st === 'pending' ? ' checked' : '') + (isDone(i) && !isLead(i) ? ' disabled' : '') + ' aria-label="انجام شد"><div><b>' + (r.high ? '❗ ' : '') + esc(r.title) + '</b><small class="sh-by">👤 ثبت‌کننده: ' + esc(byName(i)) + '</small>' + (r.to ? '<small>برای ' + esc(nm(r.to)) + '</small>' : '') +
        (when(r) ? '<small>' + (late ? 'گذشته · ' : '') + when(r) + '</small>' : '') +
        (r.items || []).map(function (c) { return '<label class="sh-sub"><input type="checkbox" data-check="' + i.id + '" data-part="' + esc(c.id) + '"' + (c.d ? ' checked' : '') + (can ? '' : ' disabled') + '><span>' + esc(c.t) + '</span></label>'; }).join('') +
        (i.st === 'pending' && !r.done ? '<small>⏳ انجام شد؛ در انتظار تأیید ثبت‌کننده یا مدیر</small>' + (isLead(i) ? '<div class="sh-actions">' + btn('approve', '✓ تأیید', id, 'sh-link') + btn('reject', '✗ عدم تأیید', id, 'sh-link') + '</div>' : '') : '') +
        (canDelete(i) ? '<div class="sh-actions">' + (can ? btn('edit', '✎ ویرایش', id, 'sh-link') : '') + btn('remove', '🗑 حذف', id, 'sh-link') + '</div>' : '<small>فقط نویسنده می‌تواند ویرایش کند</small>') + '</div></div>';
    };
    mine.sort(function (a, b) { return (b.r.high ? 1 : 0) - (a.r.high ? 1 : 0); });
    var active = mine.filter(function (i) { return !isDone(i); });
    var groups = [active.filter(function (i) { return i.st !== 'pending'; }), active.filter(function (i) { return i.st === 'pending'; }), mine.filter(isDone)];
    var shown = groups[tab === 'wait' ? 1 : tab === 'done' ? 2 : 0];
    var list = '<div class="sh-tabs">' + [['open', 'یادآوری‌ها', groups[0]], ['wait', 'در انتظار تأیید', groups[1]], ['done', 'تأیید شده', groups[2]]].map(function (x) { return btn('tab', x[1] + ' (' + x[2].length + ')', x[0], tab === x[0] ? 'on' : ''); }).join('') + '</div>' + (shown.map(row).join('') || empty('📝', 'موردی در این بخش نیست', ''));
    sub = active.length ? fa(active.length) + ' یادآوری فعال' : '';
    body = tile('members', '👥', s.role === 'owner' ? 'دعوت دیگران' : 'اعضای گروه', s.role === 'owner' ? 'خانواده یا همکاران را اضافه کنید' : 'ببینید چه کسانی هستند', '') +
      (mine.length ? '<input type="search" data-find placeholder="🔎 جست‌وجو" aria-label="جست‌وجو">' : '') +
      list;
    foot = '<div class="sh-foot">' + btn('new', '＋ یادآوری تازه', '', 'main') + '</div>';
    if (window.DESKTOP) {
      /* رایانه: فهرست در ستون اصلی، دکمه‌ها کنار آن */
      body = '<div class="sh-cols"><section class="sh-main">' + (mine.length ? '<input type="search" data-find placeholder="🔎 جست‌وجو" aria-label="جست‌وجو">' : '') +
        list +
        '</section><aside class="sh-side">' + btn('new', '＋ یادآوری تازه', '', 'main') +
        tile('members', '👥', s.role === 'owner' ? 'دعوت دیگران' : 'اعضای گروه', s.role === 'owner' ? 'خانواده یا همکاران را اضافه کنید' : 'ببینید چه کسانی هستند', '') + '</aside></div>';
      foot = '';
    }
  } else {
    var groups = data.spaces.filter(function (g) { return !g.gone; });
    sub = 'سلام ' + data.name;
    body = '<div class="sh-cols"><section class="sh-groups">' + (groups.length ? '<h3 class="sh-title">گروه‌های من</h3>' + groups.map(function (g) {
        var n = itemsOf(g.id).filter(function (i) { return !isDone(i); }).length;
        /* دسکتاپ: حرف اول نام گروه به‌جای شکلک */
        return tile('space', window.DESKTOP ? esc(Array.from(g.name.trim())[0] || '؟') : '👥', esc(g.name), (n ? fa(n) + ' یادآوری فعال' : 'بدون یادآوری فعال') + (g.role === 'owner' ? ' · مالک' : ''), ' data-id="' + g.id + '"');
      }).join('') : empty('👥', 'هنوز گروهی ندارید', 'یک گروه بسازید، یا اگر دعوت‌نامه دارید به گروه بپیوندید.')) +
      '</section><aside class="sh-side"><h3 class="sh-title">افزودن گروه</h3>' + tile('create', '➕', 'ساخت گروه تازه', 'من دیگران را دعوت می‌کنم') + tile('join', '✉️', 'پیوستن با دعوت‌نامه', 'کسی برایم دعوت فرستاده') +
      '<form data-form="myname" class="card">' + field('اسم من', '<input name="me" maxlength="60" required value="' + esc(data.name) + '">') + '<button class="main">تغییر اسم</button></form>' +
'<label class="sh-switch"><span><b>زنگ یادآوری‌ها</b><small>وقتی برنامه باز است</small></span><input type="checkbox" data-ring' + (data.ring ? ' checked' : '') + '></label></aside></div>';
  }
  var top = view.at === 'home' || !data.uid;
  page.innerHTML = '<div class="sh-in' + (view.at === 'home' && data.uid ? ' sh-home' : window.DESKTOP && data.uid ? ' sh-home sh-wide' + (s && (view.at === 'space' || view.at === 'members') ? '' : ' sh-narrow') : '') + '"><header class="sh-head"><button type="button" class="sh-back" data-sh="' + (top ? 'close' : 'up') + '" aria-label="بازگشت">' + ARROW + '</button><div><h2>' + esc(title) + '</h2>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div></header>' + (window.Lan && view.at === 'home' ? '<div class="sh-row"><button type="button" class="main">🌐 اینترنت</button><button type="button" class="pill" data-sh="lan">🖧 شبکهٔ داخلی</button></div>' : '') + body +
    '<p class="sh-msg" role="status"></p>' + (data.uid ? '<button type="button" class="sh-sync" data-sh="sync"><span class="sh-status">' + esc(status) + '</span> 🔄</button>' : '') +
    (view.at === 'home' ? '<p class="soft center sh-note">🔒 متن یادآوری‌ها رمز می‌شود و فقط اعضای گروه می‌توانند بخوانند.</p>' : '') + foot + '</div>';
  if (s && view.at === 'members') members(s);
}
function members(s) {
  authed('GET', '/rest/v1/space_members?space_id=eq.' + s.id + '&select=user_id,role,display_name&order=joined_at.asc').then(function (list) {
    var box = page && page.querySelector('#sh-members');
    if (!box) return;
    box.innerHTML = list.map(function (m) {
      return '<div class="note"><span>' + esc(m.display_name || 'بی‌نام') + (m.role === 'owner' ? ' <small>(مالک)</small>' : '') + (m.user_id === data.uid ? ' <small>(شما)</small>' : '') + '</span>' +
        (s.role === 'owner' && m.user_id !== data.uid ? btn('kick', 'حذف', ' data-id="' + esc(m.user_id) + '"') : '') + '</div>';
    }).join('');
  }).catch(function (e) { say(e.message); });
}
function webLink(full) { return location.href.split('#')[0].replace(/desktop\.html|index\.html|\?.*$/g, '') + '#join=' + full; }
function invite(s, code) {
  var full = 'ys1.' + code + '.' + s.key;
  return 'دعوت به گروه «' + s.name + '» در آوای سپهر\n\nفقط یکی از این دو راه را انجام دهید:\n\n۱) بدون برنامه (در مرورگر): این پیوند را باز کنید:\n' + webLink(full) +
    '\n\n۲) با برنامهٔ اندروید: کل این پیام را کپی کنید، سپس در برنامه بروید به: یادآورهای اشتراکی ← پیوستن با کد\nyadavar://join/' + full;
}
function inviteBox(s, code, days, uses) {
  return '<div class="sh-ready"><b>✅ دعوت‌نامه آماده است</b><small>تا ' + days + ' معتبر است · حداکثر ' + fa(uses) + ' نفر</small>' +
    (navigator.share ? btn('send', 'ارسال دعوت‌نامه', '', 'main') + btn('copy', 'کپی دعوت‌نامه', '', 'sh-second') : btn('copy', 'کپی دعوت‌نامه', '', 'main')) +
    btn('link', 'فقط کپی پیوند وب', ' data-link="' + esc(webLink('ys1.' + code + '.' + s.key)) + '"', 'sh-second') +
    '<details><summary>دیدن متن دعوت‌نامه</summary><textarea readonly rows="10" aria-label="متن دعوت‌نامه">' + esc(invite(s, code)) + '</textarea></details>' +
    '<p class="red">هر کس این دعوت‌نامه را داشته باشد می‌تواند عضو شود. فقط برای افراد مورد اعتماد بفرستید.</p></div>';
}
function fail(e) { if (page) say(e.message); else alert(e.message); }
function clicked(e) {
  var b = e.target.closest('[data-sh]');
  if (!b) return;
  var act = b.dataset.sh, id = b.dataset.id, s = space(view.space);
  if (act === 'close') return close();
  if (act === 'lan') { close(); return window.Lan.open(); }
  if (act === 'up') view = view.at === 'members' || view.at === 'edit' ? { at: 'space', space: view.space } : { at: 'home' };
  else if (act === 'create' || act === 'join') view = { at: act };
  else if (act === 'server') { data.url = data.key = ''; keep(); }
  else if (act === 'space') view = { at: 'space', space: id };
  else if (act === 'members') view.at = 'members';
  else if (act === 'new') view = { at: 'edit', space: view.space };
  else if (act === 'edit') view = { at: 'edit', space: view.space, id: id };
  else if (act === 'sync') return void sync();
  else if (act === 'remove') { if (!confirm('این یادآوری برای همهٔ اعضا حذف شود؟')) return; change(id, function () {}, true); return later(); }
  else if (act === 'copy' || act === 'link') return void navigator.clipboard.writeText(act === 'link' ? b.dataset.link : page.querySelector('#sh-invite textarea').value).then(function () { b.textContent = '✓ کپی شد'; say('کپی شد.'); }, function () { var d = page.querySelector('#sh-invite details'); d.open = true; d.querySelector('textarea').select(); say('متن را دستی کپی کنید.'); });
  else if (act === 'send') return void navigator.share({ text: page.querySelector('#sh-invite textarea').value }).catch(function () {});
  else if (act === 'tab') tab = id;
  else if (act === 'approve' || act === 'reject') return void setStatus(id, act === 'approve' ? 'done' : '');
  else if (act === 'leave' || act === 'drop' || act === 'kick') {
    if (!confirm(act === 'leave' ? 'از گروه خارج می‌شوید؟' : act === 'drop' ? 'گروه برای همه حذف شود؟' : 'این عضو حذف شود؟')) return;
    var job = act === 'kick' ? rpc('remove_member', { p_space: s.id, p_user: id }) : rpc(act === 'leave' ? 'leave_space' : 'delete_space', { p_space: s.id });
    return void job.then(function () {
      if (act !== 'kick') { s.gone = true; keep(); view = { at: 'home' }; }
      draw();
    }).catch(fail);
  }
  draw(); page.scrollTop = 0;
}
function changed(e) {
  var t = e.target;
  if (t.hasAttribute('data-ring')) { data.ring = t.checked; keep(); return; }
  if (!t.dataset.check) return;
  t.blur(); tick(item(t.dataset.check), t.checked, t.dataset.part);
}
function submitted(e) {
  e.preventDefault();
  var form = e.target, f = form.elements, kind = form.dataset.form, s = space(view.space);
  var busy = function (promise) { var b = form.querySelector('button.main, button.pill'); b.disabled = true; say('کمی صبر کنید…'); promise.catch(fail).then(function () { b.disabled = false; }); };
  if (kind === 'server') {
    var url = f.url.value.trim().replace(/\/+$/, ''), key = f.key.value.trim(), role = '';
    try { role = JSON.parse(new TextDecoder().decode(unb64(key.split('.')[1]))).role; } catch (err) { /* کلید از نوع تازه */ }
    if (!/^https:\/\//.test(url)) return say('آدرس باید با https:// شروع شود.');
    if (role === 'service_role' || /^sb_secret_/.test(key)) return say('این کلید محرمانه است و نباید اینجا گذاشته شود! کلید anon public را بگذارید.');
    if (role !== 'anon' && !/^sb_publishable_/.test(key)) return say('این کلید anon public نیست.');
    data.url = url; data.key = key; keep(); draw();
  } else if (kind === 'login') {
    var name = f.name.value.trim();
    if (name) busy(signIn(name).then(function () { draw(); sync(); }));
  } else if (kind === 'create') {
    var title = f.name.value.trim(), groupKey = b64(crypto.getRandomValues(new Uint8Array(32)));
    if (title) busy(rpc('create_space', { p_name: title, p_display: data.name }).then(function (id) {
      data.spaces.push({ id: id, name: title, role: 'owner', key: groupKey, rev: 0 }); keep(); view = { at: 'space', space: id }; draw();
    }));
  } else if (kind === 'join') {
    var m = /ys1\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]{43})/.exec(f.code.value);
    if (!m) return say('کد دعوت در این متن پیدا نشد.');
    busy(rpc('join_space', { p_code: m[1], p_display: data.name }).then(function (rows) {
      var got = rows[0], old = space(got.id);
      if (!old) data.spaces.push(old = { id: got.id, role: 'member' });
      Object.assign(old, { name: got.name, key: m[2], rev: 0, gone: false }); keep(); view = { at: 'space', space: got.id }; draw(); sync();
    }));
  } else if (kind === 'invite') {
    var days = f.hours.options[f.hours.selectedIndex].text, uses = +f.uses.value || 1;
    busy(rpc('create_invite', { p_space: s.id, p_hours: +f.hours.value, p_max_uses: uses }).then(function (code) {
      var box = page.querySelector('#sh-invite');
      box.innerHTML = inviteBox(s, code, days, uses);
      box.scrollIntoView({ block: 'nearest' });
      say('');
    }));
  } else if (kind === 'myname') {
var me = f.me.value.trim();
if (me && me !== data.name) busy(rpc('rename_me', { p_name: me }).then(function () { data.alias = data.alias || {}; data.alias[data.name] = me; delete data.alias[me]; data.name = me; keep(); document.activeElement.blur(); draw(); }));
} else if (kind === 'rename') {
    var n = f.name.value.trim();
    if (n) busy(rpc('rename_space', { p_space: s.id, p_name: n }).then(function () { s.name = n; keep(); draw(); }));
  } else if (kind === 'item') {
    var heading = f.title.value.trim(), day = +f.jd.value, month = +f.jm.value, year = +f.jy.value, time = f.time.value;
    if (!heading) return say('عنوان را بنویسید.');
    if (day && day > C.monthLength(year, month)) return say('این ماه چنین روزی ندارد.');
    if (time && !day) return say('برای زنگ، روز را هم انتخاب کنید.');
    var fill = function (r) {
      var old = r.items || [], used = [];
      r.title = heading; r.loc = f.loc.value.trim();
      r.items = f.items.value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).map(function (t) {
        var same = old.filter(function (c) { return c.t === t && used.indexOf(c) < 0; })[0];
        if (same) used.push(same);
        return same || { id: crypto.randomUUID(), t: t, d: false };
      });
      var moved = r.jy !== (day ? year : undefined) || r.jm !== (day ? month : undefined) || r.jd !== (day || undefined);
      if (day) { r.jy = year; r.jm = month; r.jd = day; } else { delete r.jy; delete r.jm; delete r.jd; }
      if (moved) delete r.anc;
      if (time) { r.h = +time.slice(0, 2); r.mi = +time.slice(3, 5); } else { delete r.h; delete r.mi; }
      if (f.rk.value !== (r.rk || 'none')) r.re = 1;
      r.rk = f.rk.value; r.re = r.re || 1;
      r.to = f.to.value; r.high = !!f.high.value;
    };
    if (JSON.stringify(f.items.value).length + heading.length > 6000) return say('متن یادآوری بیش از حد بلند است.');
    if (view.id) change(view.id, fill);
    else {
      var fresh = { star: false, done: false, created: Date.now() };
      fill(fresh);
      data.items.push({ id: crypto.randomUUID(), space: view.space, r: fresh, at: Date.now(), deleted: false, dirty: true, by: data.uid });
      keep();
    }
    view = { at: 'space', space: view.space }; draw(); sync();
  }
}

/* ورود از «بیشتر» و از پیوند دعوت (#join=…) */
document.addEventListener('click', function (e) { if (e.target.closest('[data-shared]')) { if (window.Lan && location.port === '8080') { close(); window.Lan.open(); } else open(); } });
function fromLink() {
  var m = /#join=(ys1\.[A-Za-z0-9_.-]+)/.exec(location.hash);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  open(m[1]);
}
window.addEventListener('hashchange', fromLink);
fromLink();
window.Shared = { armed: armed, open: function () { open(); },
  /* برای «یادآور جدید»: گروه‌های من و باز کردن مستقیم فرم ثبت در گروه */
  spaces: function () { return data.uid ? data.spaces.filter(function (s) { return !s.gone; }).map(function (s) { return { id: s.id, name: s.name }; }) : []; },
  add: function (id, date) { open(); if (id && space(id)) { view = { at: 'edit', space: id, date: date }; draw(); } },
  sync: function () { if (data.spaces.length) sync(); },
  /* پشتیبان: متن خواندنیِ یادآورها؛ کلید گروه و نشست کاربر عمداً در فایل نمی‌رود */
  backup: function () {
    return data.items.filter(function (i) { var g = space(i.space); return !i.deleted && g && !g.gone; }).map(function (i) {
      var r = i.r;
      return { space: i.space, group: space(i.space).name, jy: r.jy, jm: r.jm, jd: r.jd, t: r.title, done: !!isDone(i), items: (r.items || []).map(function (c) { return { t: c.t, done: !!c.d }; }) };
    });
  },
  /* آیا این کاربر هنوز عضو آن گروه است؟ */
  member: function (id) { var g = space(id); return !!(data.uid && g && !g.gone); },
  /* برای صفحهٔ «یادآوری‌ها»: همان اطلاعات و همان اجازه‌های این بخش */
  list: function () {
  return data.items.filter(function (i) { var g = space(i.space); return !i.deleted && g && !g.gone; }).map(function (i) {
    var r = i.r, can = canChange(i);
    return { key: 'net:' + i.id, t: r.title, jdn: r.jy == null ? null : C.j2d(r.jy, r.jm, r.jd), at: r.h == null ? '' : two(r.h) + ':' + two(r.mi || 0), done: isDone(i), from: space(i.space).name,
      by: byName(i), to: r.to ? nm(r.to) : '', high: !!r.high, loc: r.loc || '', wait: i.st === 'pending' && !isDone(i),
      parts: (r.items || []).map(function (c) { return { id: c.id, t: c.t, done: !!c.d }; }),
      canTick: !isDone(i) || isLead(i), canPart: can, canEdit: can, canDelete: canDelete(i), canApprove: isLead(i),
      tick: function (on) { tick(i, on); }, part: function (id, on) { tick(i, on, id); },
      approve: function (ok) { setStatus(i.id, ok ? 'done' : ''); },
      edit: function () { open(); view = { at: 'edit', space: i.space, id: i.id }; draw(); },
      remove: function () { change(i.id, function () {}, true); later(); } };
  });
} };
setInterval(due, 5000);
setInterval(function () { if (!off() && data.spaces.length && (!document.hidden || data.ring)) sync(); }, 60000);
document.addEventListener('visibilitychange', function () { if (!document.hidden && data.spaces.length) sync(); });
setTimeout(function () { if (data.spaces.length) sync(); }, 1500);
})();
