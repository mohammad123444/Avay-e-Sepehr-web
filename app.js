/* رابط کاربری. همه‌چیز روی خود گوشی می‌ماند. */
(function () {
'use strict';
var C = Core, KEY = 'avaye-sepehr';
var MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
var HMONTHS = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'];
var GMONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
var WEEK = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
var SHIFTS = { morning: 'صبح‌کار', day: 'روزکار', evening: 'عصرکار', night: 'شب‌کار' };
var ZONES = { 'کابل': 'Asia/Kabul', 'بغداد': 'Asia/Baghdad', 'دبی': 'Asia/Dubai', 'باکو': 'Asia/Baku', 'استانبول': 'Europe/Istanbul', 'آنکارا': 'Europe/Istanbul',
  'دهلی': 'Asia/Kolkata', 'اسلام‌آباد': 'Asia/Karachi', 'جاکارتا': 'Asia/Jakarta', 'قاهره': 'Africa/Cairo', 'لندن': 'Europe/London', 'پاریس': 'Europe/Paris',
  'برلین': 'Europe/Berlin', 'استکهلم': 'Europe/Stockholm', 'تورنتو': 'America/Toronto', 'نیویورک': 'America/New_York', 'لس‌آنجلس': 'America/Los_Angeles', 'سیدنی': 'Australia/Sydney' };

var fa = function (v) { return String(v).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }); };
var latin = function (v) { return String(v).replace(/[۰-۹]/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'.indexOf(d); }).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }); };
var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var clock = function (h) { var m = C.minuteOfDay(h); return fa(('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + m % 60).slice(-2)); };
var hours = function (min) { return fa(Math.floor(min / 60)) + (min % 60 ? ':' + fa(('0' + min % 60).slice(-2)) : '') + ' ساعت'; };

function fresh() {
  return { city: ['تهران', 35.6892, 51.389, 'تهران'], method: 'tehran', school: 'shia',
    plan: { enabled: false, startJdn: today(), blocks: [{ work: true, days: 6, hours: 8, shift: 'day' }, { work: false, days: 1, hours: 0, shift: 'day' }], offWeekdays: [], offOnHolidays: true, exceptions: {}, logs: {} } };
}
/* امروز به ساعت خود گوشی */
function today() { var d = new Date(); return C.g2d(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
function load() {
  var s = fresh();
  try { Object.assign(s, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* حافظه در دسترس نیست */ }
  return s;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch (e) { alert('ذخیره نشد. حالت مرور خصوصی را ببندید.'); }
}

var state = load(), view = document.getElementById('view');
var tab = 'calendar', selected = today(), shown = C.d2j(selected);
var holiday = function (jdn) { return C.occasions(jdn, DATA).some(function (o) { return o.off; }); };

function dates(jdn) {
  var j = C.d2j(jdn), g = C.d2g(jdn), h = C.hijri(jdn);
  return { s: fa(j.jd) + ' ' + MONTHS[j.jm - 1] + ' ' + fa(j.jy), g: fa(g.gd) + ' ' + GMONTHS[g.gm - 1] + ' ' + fa(g.gy), h: fa(h.hd) + ' ' + HMONTHS[h.hm - 1] + ' ' + fa(h.hy) };
}

function monthGrid(withWork) {
  var start = C.j2d(shown.jy, shown.jm, 1), len = C.monthLength(shown.jy, shown.jm), now = today();
  var html = '<div class="row"><button data-go="-1" aria-label="ماه قبل">›</button><h1>' + MONTHS[shown.jm - 1] + ' ' + fa(shown.jy) + '</h1><button data-go="1" aria-label="ماه بعد">‹</button></div><div class="grid">';
  ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].forEach(function (w) { html += '<span class="head">' + w + '</span>'; });
  for (var i = 0; i < C.weekday(start); i++) html += '<span></span>';
  for (var d = 0; d < len; d++) {
    var jdn = start + d, w = withWork ? C.workDay(state.plan, jdn, holiday) : null;
    var cls = 'day' + (C.weekday(jdn) === 6 || holiday(jdn) ? ' off' : '') + (jdn === now ? ' today' : '') + (jdn === selected ? ' sel' : '') + (w && w.work ? ' work' : '');
    var sub = withWork ? (w ? (w.work ? SHIFTS[w.shift].charAt(0) : (w.leave ? 'مرخصی' : '')) : '') : fa(C.d2g(jdn).gd);
    html += '<button class="' + cls + '" data-day="' + jdn + '"><b>' + fa(d + 1) + '</b><small>' + (sub || '&nbsp;') + '</small></button>';
  }
  return '<div class="card">' + html + '</div></div>';
}

var screens = {};
screens.calendar = function () {
  var d = dates(selected), list = C.occasions(selected, DATA);
  return monthGrid(false) +
    '<div class="card"><div class="row"><h2>' + WEEK[C.weekday(selected)] + ' ' + d.s + '</h2><button data-today>امروز</button></div><div class="soft">' + d.g + ' · ' + d.h + '</div>' +
    (list.length ? list.map(function (o) { return '<div' + (o.off ? ' class="red"' : '') + '>• ' + esc(o.title) + (o.off ? ' (تعطیل)' : '') + '</div>'; }).join('') : '<div class="soft">مناسبتی ثبت نشده است.</div>') +
    '</div><div class="card"><h2>تبدیل تاریخ</h2><label>تقویمِ تاریخی که دارید</label><select id="from"><option value="s">شمسی</option><option value="g">میلادی</option><option value="h">قمری</option></select>' +
    '<div class="mini"><input id="cd" inputmode="numeric" placeholder="روز" aria-label="روز"><input id="cm" inputmode="numeric" placeholder="ماه" aria-label="ماه"><input id="cy" inputmode="numeric" placeholder="سال" aria-label="سال"></div>' +
    '<label></label><button class="main" id="convert">تبدیل</button><div id="result"></div></div>';
};

function zoneHours(jdn, name) {
  var g = C.d2g(jdn), at = new Date(Date.UTC(g.gy, g.gm - 1, g.gd, 12)), p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(at).forEach(function (x) { p[x.type] = +x.value; });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at.getTime()) / 3600000;
}
function cityPicker() {
  return '<div class="card"><h2>' + esc(state.city[0]) + ' <span class="soft">' + esc(state.city[3]) + '</span></h2>' +
    '<input id="search" placeholder="جست‌وجوی شهر یا استان" aria-label="جست‌وجوی شهر"><div id="found"></div><label></label><button id="gps">نزدیک‌ترین شهر به من</button></div>';
}
screens.prayer = function () {
  var c = state.city, t = C.prayer(selected, c[1], c[2], state.method, state.school, zoneHours(selected, ZONES[c[0]] || 'Asia/Tehran'));
  var sunni = state.school !== 'shia';
  var rows = !t ? [] : [['امساک', t.imsak], ['اذان صبح', t.fajr], ['طلوع آفتاب', t.sunrise], ['اذان ظهر', t.dhuhr]]
    .concat(sunni ? [['اذان عصر', t.asr]] : [], [['غروب آفتاب', t.sunset], ['اذان مغرب', t.maghrib]], sunni ? [['اذان عشاء', t.isha]] : [], [['نیمه‌شب شرعی', t.midnight]]);
  var opt = function (v, name, now) { return '<option value="' + v + '"' + (v === now ? ' selected' : '') + '>' + name + '</option>'; };
  return cityPicker() + '<div class="card times"><div class="row"><button data-shift="-1" aria-label="روز قبل">›</button><h2>' + WEEK[C.weekday(selected)] + ' ' + dates(selected).s + '</h2><button data-shift="1" aria-label="روز بعد">‹</button></div>' +
    rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + clock(r[1]) + '</b></div>'; }).join('') + '</div>' +
    '<div class="card"><label>مذهب</label><select id="school">' + opt('shia', 'شیعه', state.school) + opt('shafii', 'اهل سنت · شافعی', state.school) + opt('hanafi', 'اهل سنت · حنفی', state.school) + '</select>' +
    '<label>روش محاسبه</label><select id="method">' + opt('tehran', 'مؤسسه ژئوفیزیک دانشگاه تهران', state.method) + opt('leva', 'دفتر آیت‌الله خامنه‌ای (قم)', state.method) + '</select>' +
    '<p class="soft">نسخهٔ وب اذان پخش نمی‌کند.</p></div>';
};

var heading = null, listening = false;
/* انحراف مغناطیسی ایران، تقریبی (درجه به شرق) */
function declination() { var c = state.city; return c[3] === 'خارج از ایران' ? 0 : 4.8 + 0.25 * (c[1] - 35.7); }
screens.qibla = function () {
  var c = state.city;
  return cityPicker() + '<div class="card" style="text-align:center"><h2>قبله: ' + fa(Math.round(C.qibla(c[1], c[2]))) + ' درجه از شمال</h2>' +
    '<div id="compass"><div id="needle">▲</div></div><p id="hint" class="soft">برای قبله‌نما دکمه را بزنید و گوشی را افقی نگه دارید.</p>' +
    '<button class="main" id="start">روشن کردن قبله‌نما</button><p class="soft">دور از فلز و آهن‌ربا. دقت قطب‌نمای مرورگر تقریبی است.</p></div>';
};
function turnNeedle() {
  var needle = document.getElementById('needle');
  if (!needle || heading === null) return;
  var turn = C.fmod(C.qibla(state.city[1], state.city[2]) - heading + 180, 360) - 180;
  needle.style.transform = 'rotate(' + turn + 'deg)';
  var ok = Math.abs(turn) < 4;
  document.getElementById('compass').className = ok ? 'ok' : '';
  document.getElementById('hint').textContent = ok ? 'روبه‌قبله هستید.' : 'بچرخید تا فلش رو به بالا شود.';
}
function onOrientation(e) {
  var h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : (e.absolute && e.alpha !== null ? 360 - e.alpha : null);
  if (h === null) return;
  var screenTurn = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  h = C.fmod(h + screenTurn + declination(), 360);
  heading = heading === null ? h : C.fmod(heading + (C.fmod(h - heading + 180, 360) - 180) * 0.15, 360);
  turnNeedle();
}
function startCompass() {
  var begin = function () {
    if (!listening) {
      listening = true;
      window.addEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', onOrientation);
    }
    setTimeout(function () {
      var hint = document.getElementById('hint');
      if (hint && heading === null) hint.textContent = 'این دستگاه جهت قطب‌نما را نمی‌دهد. از عدد بالا و یک قطب‌نما کمک بگیرید.';
    }, 2000);
  };
  // آیفون فقط با لمس کاربر اجازه می‌گیرد.
  if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)
    DeviceOrientationEvent.requestPermission().then(function (r) {
      if (r === 'granted') begin(); else document.getElementById('hint').textContent = 'اجازهٔ دسترسی به حسگر داده نشد.';
    }).catch(function () { document.getElementById('hint').textContent = 'حسگر در دسترس نیست.'; });
  else begin();
}

screens.work = function () {
  var p = state.plan, m = C.monthSummary(p, shown.jy, shown.jm, today(), holiday);
  var w = p.enabled ? C.workDay(p, selected, holiday) : null, own = p.exceptions[selected];
  var num = function (id, label, v) { return '<label>' + label + '<input id="' + id + '" inputmode="numeric" value="' + fa(v) + '"></label>'; };
  var html = '';
  if (p.enabled) {
    var choice = !own ? '' : own.work ? 'work' : own.leave || 'rest';
    var opt = function (v, t) { return '<option value="' + v + '"' + (v === choice ? ' selected' : '') + '>' + t + '</option>'; };
    html += monthGrid(true) + '<div class="card"><h2>' + dates(selected).s + '</h2><div class="soft">' + (w && w.work ? SHIFTS[w.shift] + '، ' + fa(w.hours) + ' ساعت' : 'استراحت') + '</div>' +
      '<label>وضعیت این روز<select id="own">' + opt('', 'طبق برنامه') + opt('work', 'کاری') + opt('rest', 'استراحت') + opt('entitled', 'مرخصی استحقاقی') + opt('sick', 'مرخصی استعلاجی') + opt('mission', 'ماموریت') + '</select></label>' +
      '<label>ساعت کار واقعی (خالی: طبق برنامه)<input id="log" inputmode="decimal" value="' + (p.logs[selected] != null ? fa(p.logs[selected] / 60) : '') + '"></label></div>' +
      '<div class="card times"><h2>گزارش ' + MONTHS[shown.jm - 1] + '</h2>' +
      [['روز کاری', fa(m.workDays)], ['ساعت برنامه', hours(m.planned)], ['کارکرد تا امروز', hours(m.done)], ['اضافه‌کاری', hours(m.over)], ['مرخصی (روز)', fa(m.leave)], ['ماموریت (روز)', fa(m.mission)]]
        .map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('') + '</div>';
  }
  var a = p.blocks[0], b = p.blocks[1], s = C.d2j(p.startJdn);
  return html + '<div class="card"><h2>برنامهٔ کاری</h2>' + num('on', 'چند روز کار', a.days) + num('rest', 'چند روز استراحت', b.days) + num('len', 'ساعت کار در روز', a.hours) +
    '<label>نوع شیفت<select id="shift">' + Object.keys(SHIFTS).map(function (k) { return '<option value="' + k + '"' + (k === a.shift ? ' selected' : '') + '>' + SHIFTS[k] + '</option>'; }).join('') + '</select></label>' +
    '<label>اولین روزِ یک دورهٔ کاری (سال/ماه/روز)<input id="from-date" value="' + fa(s.jy + '/' + s.jm + '/' + s.jd) + '"></label>' +
    '<label class="check"><input type="checkbox" id="friday"' + (p.offWeekdays.indexOf(6) >= 0 ? ' checked' : '') + '>جمعه‌ها تعطیل</label>' +
    '<label class="check"><input type="checkbox" id="holidays"' + (p.offOnHolidays ? ' checked' : '') + '>تعطیلات رسمی تعطیل</label><label></label><button class="main" id="apply">ثبت برنامه</button></div>';
};

screens.more = function () {
  return '<div class="card"><h2>پشتیبان‌گیری</h2><p class="soft">اطلاعات فقط روی همین گوشی است. گاهی پشتیبان بگیرید.</p><button class="main" id="export">گرفتن فایل پشتیبان</button><label>بازیابی از فایل<input type="file" id="import" accept=".json,application/json"></label></div>' +
    '<div class="card"><h2>نصب روی آیفون</h2><p>در Safari دکمهٔ اشتراک‌گذاری را بزنید و «Add to Home Screen» را انتخاب کنید.</p></div>' +
    '<p class="soft">آوای سپهر · نسخهٔ وب ۱</p>';
};

function render() {
  view.innerHTML = screens[tab]();
  document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === tab); });
  if (tab === 'qibla') turnNeedle();
}
var value = function (id) { return latin(document.getElementById(id).value.trim()); };

function convert() {
  var y = +value('cy'), m = +value('cm'), d = +value('cd'), from = value('from'), out = document.getElementById('result'), jdn = null;
  try {
    if (from === 's' && y >= 1200 && y <= 1600 && m >= 1 && m <= 12 && d >= 1 && d <= C.monthLength(y, m)) jdn = C.j2d(y, m, d);
    if (from === 'g' && y >= 1800 && y <= 2200) { var x = C.g2d(y, m, d), back = C.d2g(x); if (back.gm === m && back.gd === d) jdn = x; }
    if (from === 'h' && y >= 1318 && y <= 1500) jdn = C.hijriToJdn(y, m, d);
  } catch (e) { jdn = null; }
  if (jdn === null) { out.innerHTML = '<p class="red">این تاریخ درست نیست.</p>'; return; }
  var all = dates(jdn);
  out.innerHTML = '<p><b>' + WEEK[C.weekday(jdn)] + '</b><br>شمسی: ' + all.s + '<br>میلادی: ' + all.g + '<br>قمری: ' + all.h + '</p>';
}
function chooseCity(city) { state.city = city.slice(0, 4); save(); render(); }

function applyPlan() {
  var p = state.plan, on = +value('on'), rest = +value('rest'), len = +value('len'), start = value('from-date').split(/[\/\-.]/).map(Number);
  var ok = on >= 1 && on <= 366 && rest >= 0 && rest <= 366 && len >= 1 && len <= 24 && start.length === 3 && start[0] >= 1300 && start[0] <= 1600 && start[1] >= 1 && start[1] <= 12 && start[2] >= 1 && start[2] <= C.monthLength(start[0], start[1]);
  if (!ok) { alert('عددها یا تاریخ شروع را درست وارد کنید.'); return; }
  p.enabled = true;
  p.blocks = [{ work: true, days: on, hours: len, shift: value('shift') }, { work: false, days: rest, hours: 0, shift: 'day' }];
  p.startJdn = C.j2d(start[0], start[1], start[2]);
  p.offWeekdays = document.getElementById('friday').checked ? [6] : [];
  p.offOnHolidays = document.getElementById('holidays').checked;
  save(); render();
}
function exportFile() {
  var file = new Blob([JSON.stringify({ app: KEY, version: 1, data: state })], { type: 'application/json' });
  var link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'avaye-sepehr-backup.json';
  link.click();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
}
/* فقط فیلدهای شناخته‌شده با نوع درست پذیرفته می‌شوند. */
function restore(text) {
  var o = JSON.parse(text), d = o && o.app === KEY && o.data, p = d && d.plan;
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  if (!p || !Array.isArray(d.city) || typeof d.city[0] !== 'string' || !num(d.city[1]) || !num(d.city[2]) || !Array.isArray(p.blocks) || p.blocks.length !== 2 ||
      !p.blocks.every(function (b) { return num(b.days) && b.days >= 0 && num(b.hours) && SHIFTS[b.shift]; }) || !num(p.startJdn) || !Array.isArray(p.offWeekdays) || !p.exceptions || !p.logs) throw new Error('bad');
  state = Object.assign(fresh(), d);
  save(); render();
}

document.addEventListener('click', function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.tab) { tab = b.dataset.tab; if (tab === 'prayer') selected = today(); render(); window.scrollTo(0, 0); }
  else if (b.dataset.day) { selected = +b.dataset.day; render(); }
  else if (b.dataset.go) {
    var t = shown.jy * 12 + shown.jm - 1 + +b.dataset.go;
    shown = { jy: Math.floor(t / 12), jm: C.fmod(t, 12) + 1, jd: 1 }; selected = C.j2d(shown.jy, shown.jm, 1); render();
  }
  else if (b.dataset.shift) { selected += +b.dataset.shift; shown = C.d2j(selected); render(); }
  else if (b.hasAttribute('data-today')) { selected = today(); shown = C.d2j(selected); render(); }
  else if (b.dataset.city) chooseCity(DATA.cities[+b.dataset.city]);
  else if (b.id === 'convert') convert();
  else if (b.id === 'apply') applyPlan();
  else if (b.id === 'start') startCompass();
  else if (b.id === 'export') exportFile();
  else if (b.id === 'gps') {
    if (!navigator.geolocation) { alert('موقعیت مکانی در دسترس نیست.'); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      var la = pos.coords.latitude, lo = pos.coords.longitude;
      chooseCity(DATA.cities.reduce(function (best, c) { return C.distanceKm(la, lo, c[1], c[2]) < C.distanceKm(la, lo, best[1], best[2]) ? c : best; }));
    }, function () { alert('موقعیت دریافت نشد. شهر را از جست‌وجو انتخاب کنید.'); }, { timeout: 15000 });
  }
});
document.addEventListener('input', function (e) {
  if (e.target.id !== 'search') return;
  var fold = function (s) { return s.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]/g, '').replace(/آ/g, 'ا'); };
  var q = fold(e.target.value), list = '';
  if (q) DATA.cities.map(function (c, i) { return [c, i]; }).filter(function (x) { return fold(x[0][0]).indexOf(q) >= 0 || fold(x[0][3]).indexOf(q) >= 0; })
    .slice(0, 8).forEach(function (x) { list += '<label></label><button data-city="' + x[1] + '">' + x[0][0] + ' · ' + x[0][3] + '</button>'; });
  document.getElementById('found').innerHTML = list;
});
document.addEventListener('change', function (e) {
  var id = e.target.id, p = state.plan;
  if (id === 'school' || id === 'method') { state[id] = e.target.value; save(); render(); }
  else if (id === 'own') {
    var v = e.target.value;
    if (!v) delete p.exceptions[selected]; else p.exceptions[selected] = v === 'work' ? { work: true } : { work: false, leave: v === 'rest' ? null : v };
    save(); render();
  } else if (id === 'log') {
    var h = parseFloat(value('log').replace('٫', '.'));
    if (h >= 0 && h <= 24) p.logs[selected] = Math.round(h * 60); else delete p.logs[selected];
    save(); render();
  } else if (id === 'import' && e.target.files[0]) {
    var reader = new FileReader();
    reader.onload = function () {
      if (!confirm('اطلاعات فعلی با اطلاعات فایل عوض شود؟')) return;
      try { restore(reader.result); alert('بازیابی شد.'); } catch (err) { alert('این فایلِ پشتیبانِ نسخهٔ وب نیست.'); }
    };
    reader.readAsText(e.target.files[0]);
  }
});

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
render();
})();
