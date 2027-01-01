/* رابط کاربری. همه‌چیز روی خود گوشی می‌ماند. */
(function () {
'use strict';
var C = Core, KEY = 'avaye-sepehr';
var MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
var HMONTHS = ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'];
var GMONTHS = ['ژانویه', 'فوریه', 'مارس', 'آوریل', 'مه', 'ژوئن', 'ژوئیه', 'اوت', 'سپتامبر', 'اکتبر', 'نوامبر', 'دسامبر'];
var WEEK = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
var SHIFTS = { morning: 'صبح‌کار', day: 'روزکار', office: 'اداری', evening: 'عصرکار', night: 'شب‌کار' };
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
    plan: { enabled: false, startJdn: today(), blocks: [{ work: true, days: 6, hours: 8, shift: 'day' }, { work: false, days: 1, hours: 0, shift: 'day' }], offWeekdays: [], offOnHolidays: true, exceptions: {}, logs: {} }, notes: {}, theme: 'auto' };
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
var tab = (function () { try { return sessionStorage.getItem('avaye-tab') || 'calendar'; } catch (e) { return 'calendar'; } })(), selected = today(), shown = C.d2j(selected);
var opened = {}, installEvent = null, numeric = state.numeric || {};
var icon = function (d) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>'; };
var RIGHT = icon('M9 5l7 7-7 7'), LEFT = icon('M15 5l-7 7 7 7');
var holiday = function (jdn) { return C.occasions(jdn, DATA).some(function (o) { return o.off; }); };

function dates(jdn) {
  var j = C.d2j(jdn), g = C.d2g(jdn), h = C.hijri(jdn);
  return { s: fa(j.jd) + ' ' + MONTHS[j.jm - 1] + ' ' + fa(j.jy), g: fa(g.gd) + ' ' + GMONTHS[g.gm - 1] + ' ' + fa(g.gy), h: fa(h.hd) + ' ' + HMONTHS[h.hm - 1] + ' ' + fa(h.hy) };
}

/* چه بخشی از امروز گذشته است (۰ تا ۱) */
function dayPart() { var d = new Date(); return (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400; }
function tickDay() {
  drawSun();
  var el = document.querySelector('.day.today');
  if (!el || document.hidden) return;
  if (+el.dataset.day !== today()) render(); else el.style.setProperty('--p', dayPart());
}
/* تقویم اصلیِ انتخابی: s شمسی، g میلادی، h قمری. تقویم کار همیشه شمسی است. */
function mainCal() { return state.mainCal === 'g' || state.mainCal === 'h' ? state.mainCal : 's'; }
function dayOf(cal, jdn) { return cal === 'g' ? C.d2g(jdn).gd : cal === 'h' ? C.hijri(jdn).hd : C.d2j(jdn).jd; }
function monthOfCal(cal, jdn) {
  var start = jdn - dayOf(cal, jdn) + 1, len = 28;
  if (cal === 's') { var j = C.d2j(start); return { start: start, len: C.monthLength(j.jy, j.jm), name: MONTHS[j.jm - 1], year: j.jy }; }
  while (dayOf(cal, start + len) !== 1) len++;
  if (cal === 'g') { var g = C.d2g(start); return { start: start, len: len, name: GMONTHS[g.gm - 1], year: g.gy }; }
  var h = C.hijri(start); return { start: start, len: len, name: HMONTHS[h.hm - 1], year: h.hy };
}
function dayName(jdn) { var p = partsOf(mainCal(), jdn); return fa(p.d) + ' ' + (p.cal === 'g' ? GMONTHS : p.cal === 'h' ? HMONTHS : MONTHS)[p.m - 1]; }
function numDate(jdn) { var p = partsOf(mainCal(), jdn); return fa(p.y + '/' + p.m + '/' + p.d); }
function toJdn(y, m, d) {
  var cal = mainCal(), jdn = null;
  if (y > 0 && m >= 1 && m <= 12 && d >= 1) jdn = cal === 'g' ? C.g2d(y, m, d) : cal === 'h' ? C.hijriToJdn(y, m, d) : y >= 1300 && y <= 1600 ? C.j2d(y, m, d) : null;
  if (jdn === null) return null;
  var p = partsOf(cal, jdn);
  return p.y === y && p.m === m && p.d === d ? jdn : null;
}
/* دوازده ماهِ سالی که دیده می‌شود، در تقویم اصلی */
function shownMonthAt(jdn) { return monthOfCal(mainCal(), jdn); }
function yearMonths() {
  var cal = mainCal(), mo = shownMonth(cal), list = [];
  while (partsOf(cal, mo.start).m !== 1) mo = monthOfCal(cal, mo.start - 1);
  for (var i = 0; i < 12; i++) { list.push(mo); mo = monthOfCal(cal, mo.start + mo.len); }
  return list;
}
function shownMonth(cal) { return monthOfCal(cal, C.j2d(shown.jy, shown.jm, cal === 's' ? 1 : shown.jd || 1)); }
function monthGrid(withWork) {
  var cal = mainCal(), mo = shownMonth(cal), start = mo.start, len = mo.len, now = today();
  var html = '<div class="card month"><div class="row"><button class="icon" data-go="-1" aria-label="ماه قبل">' + RIGHT + '</button><h1>' + mo.name + ' ' + fa(mo.year) +
    '</h1><button class="icon" data-go="1" aria-label="ماه بعد">' + LEFT + '</button></div>' + '<div class="calsw">' + [['s', 'شمسی'], ['g', 'میلادی'], ['h', 'قمری']].map(function (c) {
      return '<button type="button" data-maincal="' + c[0] + '" aria-pressed="' + (cal === c[0]) + '">' + c[1] + '</button>';
    }).join('') + '</div><div class="grid">';
  ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].forEach(function (w, i) { html += '<span class="head' + (i === 6 ? ' off' : '') + '">' + w + '</span>'; });
  for (var i = 0; i < C.weekday(start); i++) html += '<span></span>';
  for (var d = 0; d < len; d++) {
    var jdn = start + d, w = withWork ? C.workDay(state.plan, jdn, holiday) : null;
    var cls = 'day' + (C.weekday(jdn) === 6 || holiday(jdn) ? ' off' : '') + (jdn === now ? ' today' : jdn < now ? ' past' : '') + (jdn === selected ? ' sel' : '') +
      (w && w.work ? ' work' : '') + (w && w.leave ? ' leave' : '');
    /* در تقویم کاری فقط روزی که کارکرد دارد قاب پررنگ می‌گیرد */
    if (withWork) {
      var log = state.plan.logs[jdn];
      if (!(log != null ? log > 0 : jdn <= now && w && w.work && w.hours > 0)) cls += ' nowork';
    }
    var sub = !withWork ? fa(dayOf(cal === 's' ? 'g' : 's', jdn)) : !w ? '' : w.work ? SHORT[w.shift] : w.leave ? LEAVE[w.leave] || '' : '';
    var dot = !withWork && notesOf(jdn).some(function (n) { return !n.done; }) ? '<i></i>' : '';
    html += '<button class="' + cls + '" data-day="' + jdn + '"' + (jdn === now ? ' style="--p:' + dayPart() + '"' : '') + '>' + dot + '<b>' + fa(d + 1) + '</b><small' + (withWork ? '' : ' class="g"') + '>' + (sub || '&nbsp;') + '</small></button>';
  }
  return html + '</div>' + (withWork ? '<div class="legend"><span style="--c:var(--work)">کاری</span><span style="--c:var(--leave)">مرخصی و ماموریت</span></div>' : '') + '</div>';
}
var SHORT = { morning: 'صبح', day: 'روز', office: 'اداری', evening: 'عصر', night: 'شب' }, LEAVE = { entitled: 'مرخصی', sick: 'استعلاجی', bonus: 'ارفاقی', mission: 'ماموریت', sport: 'ورزشی' };
function notesOf(jdn) { return (state.notes && state.notes[jdn]) || []; }

/* تاریخ و ساعتِ همین لحظه در شهرِ انتخاب‌شده */
function cityNow() {
  var p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: ZONES[state.city[0]] || 'Asia/Tehran', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(new Date()).forEach(function (x) { p[x.type] = +x.value; });
  return { jdn: C.g2d(p.year, p.month, p.day), h: p.hour + p.minute / 60 + p.second / 3600 };
}
function timesOf(jdn) { var c = state.city; return C.prayer(jdn, c[1], c[2], state.method, state.school, zoneHours(jdn, ZONES[c[0]] || 'Asia/Tehran')); }
function nextPrayer() {
  var now = cityNow();
  var keys = state.school === 'shia' ? ['fajr', 'sunrise', 'dhuhr', 'maghrib'] : ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var names = { fajr: 'اذان صبح', sunrise: 'طلوع آفتاب', dhuhr: 'اذان ظهر', asr: 'اذان عصر', maghrib: 'اذان مغرب', isha: 'اذان عشاء' };
  for (var day = 0; day < 2; day++) {
    var t = timesOf(now.jdn + day);
    if (!t) return null;
    for (var i = 0; i < keys.length; i++) {
      var left = (t[keys[i]] + day * 24 - now.h) * 3600;
      if (left > 0) return { key: keys[i], name: names[keys[i]], at: t[keys[i]], jdn: now.jdn + day, left: left };
    }
  }
  return null;
}
function span(sec) {
  var s = Math.ceil(sec), two = function (v) { return ('0' + v).slice(-2); };
  return fa(Math.floor(s / 3600) + ':' + two(Math.floor(s / 60) % 60) + ':' + two(s % 60));
}
function skyName() {
  var now = cityNow(), t = timesOf(now.jdn), h = now.h;
  if (!t) return 'night';
  if (h < t.fajr || h > t.maghrib + 0.5) return 'night';
  if (h < t.sunrise + 0.75) return 'dawn';
  if (h < t.sunset - 1) return 'day';
  return 'dusk';
}
/* همان لایه‌ها و رنگ‌های drawSun و cloudSprite در نسخهٔ اندروید */
function sunArt(high) {
  var mixC = function (a, b, t) { return 'rgb(' + a.map(function (v, i) { return Math.round(v + (b[i] - v) * t); }).join(',') + ')'; };
  var warm = mixC([255, 122, 43], [255, 231, 160], high), core = mixC([255, 162, 74], [255, 253, 242], Math.min(1, high * 1.5));
  var grad = function (id, list) { return '<radialGradient id="' + id + '">' + list.map(function (x) { return '<stop offset="' + x[0] + '" stop-color="' + x[1] + '" stop-opacity="' + x[2] + '"/>'; }).join('') + '</radialGradient>'; };
  var rays = '', i, pt = function (a) { return (30 + 130 * Math.cos(a)).toFixed(1) + ' ' + (30 + 130 * Math.sin(a)).toFixed(1); };
  for (i = 0; i < 10; i++) { var a = i * Math.PI / 5, h = i % 2 ? 0.04 : 0.07; rays += 'M30 30L' + pt(a - h) + 'L' + pt(a + h) + 'Z'; }
  var r = 17 - 4 * high;
  return '<svg class="orb sun" viewBox="0 0 60 60"><defs>' +
    grad('s-halo', [[0, warm, 0.55], [0.12, warm, 0.38], [0.3, warm, 0.17], [0.55, warm, 0.06], [1, warm, 0]]) +
    '<radialGradient id="s-ray" gradientUnits="userSpaceOnUse" cx="30" cy="30" r="130"><stop offset="0" stop-color="' + warm + '" stop-opacity=".12"/><stop offset=".6" stop-color="' + warm + '" stop-opacity=".04"/><stop offset="1" stop-color="' + warm + '" stop-opacity="0"/></radialGradient>' +
    grad('s-glow', [[0, core, 0.95], [0.28, core, 0.6], [0.6, warm, 0.18], [1, warm, 0]]) +
    grad('s-disk', [[0, '#fff', 1], [0.7, core, 1], [0.9, warm, 0.9], [1, warm, 0]]) + '</defs>' +
    '<circle cx="30" cy="30" r="125" fill="url(#s-halo)"/><path d="' + rays + '" fill="url(#s-ray)"/><circle cx="30" cy="30" r="' + (r * 3.2) + '" fill="url(#s-glow)"/><circle cx="30" cy="30" r="' + (r * 1.12) + '" fill="url(#s-disk)"/></svg>';
}
/* عکسِ واقعیِ ماه (از نسخهٔ اصلی) با هلالِ همان روز */
function moonArt(jdn) {
  var phase = (C.hijri(jdn).hd - 1) / 29.5, k = Math.cos(2 * Math.PI * phase), wax = phase < 0.5, lit = (1 - k) / 2;
  var path = 'M30 8 A22 22 0 0 ' + (wax ? 1 : 0) + ' 30 52 A' + (Math.abs(k) * 22).toFixed(1) + ' 22 0 0 ' + ((k > 0) === wax ? 0 : 1) + ' 30 8';
  var photo = '<image href="moon.webp" x="8" y="8" width="44" height="44"';
  return '<svg class="orb moon" viewBox="0 0 60 60"><defs><radialGradient id="m-halo"><stop offset=".25" stop-color="#dde8ff" stop-opacity="' + (0.08 + 0.3 * lit).toFixed(2) + '"/><stop offset="1" stop-color="#dde8ff" stop-opacity="0"/></radialGradient>' +
    '<filter id="m-light" color-interpolation-filters="sRGB"><feComponentTransfer><feFuncR type="gamma" amplitude="1.15" exponent=".55"/><feFuncG type="gamma" amplitude="1.14" exponent=".55"/><feFuncB type="gamma" amplitude="1.1" exponent=".55"/></feComponentTransfer></filter>' +
    '<filter id="m-soft"><feGaussianBlur stdDeviation=".7"/></filter><mask id="m-lit"><path d="' + path + '" fill="#fff" filter="url(#m-soft)"/></mask></defs>' +
    '<circle cx="30" cy="30" r="70" fill="url(#m-halo)"/>' + photo + ' opacity=".16"/><g mask="url(#m-lit)">' + photo + ' filter="url(#m-light)"/></g></svg>';
}
var clouds_ = {};
function cloudArt(i, dull) {
  var key = i + (dull ? 'd' : '');
  if (clouds_[key]) return clouds_[key];
  var flat = i === 2, W = 512, H = 200, c = document.createElement('canvas');
  c.width = W; c.height = H;
  var g = c.getContext && c.getContext('2d');
  if (!g) return '';
  var seed = 11 + i * 13, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  var n = flat ? 12 : 17, blobs = [], j, base = H * 0.74;
  for (j = 0; j < n; j++) {
    var u = (j + rnd() * 0.7) / n, hump = Math.sin(Math.PI * u);
    var r = flat ? H * (0.15 + 0.08 * hump * rnd()) : H * (0.12 + 0.24 * hump * (0.65 + 0.35 * rnd()));
    blobs.push([W * (0.1 + 0.8 * u), base - r * (flat ? 0.5 : 0.45 + 0.75 * hump * rnd()), r]);
  }
  if (!flat) for (j = 0; j < 5; j++) { var b = blobs[1 + Math.floor(rnd() * (n - 2))]; blobs.push([b[0] + (rnd() - 0.5) * b[2] * 1.2, b[1] - b[2] * (0.55 + 0.3 * rnd()), b[2] * (0.45 + 0.25 * rnd())]); }
  var blob = function (x, y, r, rgb, a) {
    g.save(); g.translate(x, y); g.scale(flat ? 2.3 : 1, 1);
    var p = g.createRadialGradient(0, 0, 0, 0, 0, r);
    p.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); p.addColorStop(0.55, 'rgba(' + rgb + ',' + a * 0.7 + ')'); p.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = p; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore();
  };
  blobs.forEach(function (b) { blob(b[0], b[1] + b[2] * 0.12, b[2] * 1.05, dull ? '104,116,134' : '154,166,182', 0.85); });
  blobs.forEach(function (b) { blob(b[0], b[1] - b[2] * 0.14, b[2] * 0.8, dull ? '190,198,210' : '255,255,255', 0.95); });
  g.globalCompositeOperation = 'destination-in';
  [[0, H, [[0, 1], [0.72, 1], [0.86, 0]]], [W, 0, [[0, 0], [0.08, 1], [0.92, 1], [1, 0]]]].forEach(function (f) {
    var p = g.createLinearGradient(0, 0, f[0], f[1]);
    f[2].forEach(function (s) { p.addColorStop(s[0], 'rgba(0,0,0,' + s[1] + ')'); });
    g.fillStyle = p; g.fillRect(0, 0, W, H);
  });
  return (clouds_[key] = c.toDataURL());
}
/* آسمانِ سربرگ مثل نسخهٔ اصلی: خورشید و ماه از راست وارد و از چپ خارج می‌شوند و هوا دیده می‌شود */
function orbits() {
  var now = cityNow(), t = timesOf(now.jdn), out = { sun: null, moon: null };
  if (!t) return out;
  var lat = state.city[1], g = C.d2g(now.jdn), decl = 23.44 * Math.sin(2 * Math.PI * (g.gm * 30.4 + g.gd - 111) / 365);
  var at = function (k) { return 'left:calc(' + (88 - 76 * k).toFixed(1) + '% - 21px);top:' + (58 - 50 * Math.sin(Math.PI * k)).toFixed(0) + 'px'; };
  var k = (now.h - t.sunrise) / (t.sunset - t.sunrise);
  if (k >= 0 && k <= 1) {
    out.sun = at(k);
    out.high = Math.min(1, Math.sin(Math.PI * k) * (90 - Math.abs(lat - decl)) / 45);
  }
  /* طلوعِ ماه تقریبی است: ماهِ نو همراه خورشید، و هر شب حدود ۵۰ دقیقه دیرتر */
  var age = (C.hijri(now.jdn).hd - 1) / 29.5, m = C.fmod(now.h - t.sunrise - age * 24, 24) / 12;
  if (m <= 1) out.moon = at(m);
  return out;
}
function scene(code) {
  var o = orbits(), html = '', i;
  var wet = code !== null && code >= 51, snow = wet && ((code >= 71 && code <= 77) || code === 85 || code === 86);
  var clouds = code === null || code === 0 ? 0 : code === 1 ? 1 : code === 2 ? 2 : 4;
  if (o.moon) html += moonArt(today()).replace('<svg ', '<svg style="' + o.moon + '" ');
  if (o.sun) html += sunArt(o.high).replace('<svg ', '<svg style="' + o.sun + '" ');
  for (i = 0; i < clouds; i++) html += '<div class="cloud" style="top:' + [-6, 58, 24, 100][i] + 'px;animation-duration:' + (90 + i * 23) + 's;animation-delay:-' + [48, 92, 22, 118][i] + 's"><img alt="" src="' + cloudArt(i, code >= 3) + '" style="width:' + [230, 180, 270, 200][i] + 'px;opacity:' + [0.95, 0.75, 0.85, 0.7][i] + '"></div>';
  if (wet) for (i = 0; i < (snow ? 18 : 24); i++) html += '<b class="' + (snow ? 'flake' : 'drop') + '" style="left:' + (i * 37 % 100) + '%;animation-delay:-' + (i * 0.23).toFixed(2) + 's;animation-duration:' + (snow ? 4 + i % 4 : 0.8 + (i % 4) / 10) + 's"></b>';
  return '<div class="fx" aria-hidden="true">' + html + '</div>';
}
/* منوی خاموش‌شده هیچ اثری در برنامه ندارد (در موبایل حداکثر ۳ منو خاموش می‌شود) */
/* رایانه حسگر جهت ندارد: قبله‌نما آن‌جا پیش‌فرض خاموش است (گوشیِ افقی که صفحهٔ دسکتاپ را می‌بیند رایانه حساب نمی‌شود) */
function isPC() { return !!window.DESKTOP && !!window.matchMedia && matchMedia('(pointer:fine)').matches; }
function offTabs() {
  var h = state.hiddenTabs || [];
  if (window.LAN_MODE) h = h.concat('weather'); /* هوا بدون اینترنت کار نمی‌کند */
  if (isPC()) return h.filter(function (x) { return x !== 'qibla'; }).concat(state.pcQibla ? [] : ['qibla']);
  return window.DESKTOP ? h : h.slice(0, 3); /* تنظیم قدیمی هم کمتر از ۵ منو نگذارد */
}
function isOff(id) { return offTabs().indexOf(id) >= 0; }
window.AppOff = isOff;
function hero() {
  var now = today(), j = C.d2j(now), sky = skyName(), n = isOff('prayer') ? null : nextPrayer(), list = occasionsOn(now);
  var chips = list.slice(0, 3).map(function (o) { return '<span' + (o.off ? ' class="off"' : '') + '>' + esc(o.title) + '</span>'; });
  var open = notesOf(now).filter(function (x) { return !x.done; }).length;
  if (open) chips.push('<span>' + fa(open) + ' یادداشتِ امروز</span>');
  var two = function (v) { return ('0' + v).slice(-2); }, h = C.hijri(now), g = C.d2g(now);
  var date = function (key, words, y, m, d, cls) {
    return '<button type="button" class="' + cls + '" data-num="' + key + '">' + (numeric[key] ? '<bdi dir="ltr">' + fa(y + '/' + two(m) + '/' + two(d)) + '</bdi>' : words) + '</button>';
  };
  var three = (mainCal() === 'g' ? ['g', 's', 'h'] : mainCal() === 'h' ? ['h', 's', 'g'] : ['s', 'h', 'g']).map(function (k, i) {
    var p = partsOf(k, now);
    return date(k, dates(now)[k], p.y, p.m, p.d, i ? '' : 'main-date');
  });
  var code = isOff('weather') ? null : Weather.sky(state.city, function () { if (tab === 'calendar' && !/INPUT|SELECT/.test(document.activeElement.tagName)) render(); });
  var grey = code !== null && code >= 3 ? ' grey' : '';
  return '<section class="hero sky-' + sky + grey + '">' + scene(code) + '<div class="today-line">امروز ' + WEEK[C.weekday(now)] + ' ' + three[0] + '</div>' +
    '<div class="others">' + three[1] + three[2] + '</div>' + (chips.length ? '<div class="chips">' + chips.join('') + '</div>' : '') +
    (n ? '<div class="next"><span>تا <em id="next-name" style="font-style:normal">' + n.name + '</em> · ' + esc(state.city[0]) + '</span><b id="left">' + span(n.left) + '</b></div>' : '') + '</section>';
}
/* چیدمان رایانه؛ همان شرطِ style.css */
var WIDE = { matches: !!window.DESKTOP };
/* رایانه: مناسبت‌های همان ماهی که در تقویم دیده می‌شود */
function monthCard() {
  var mo = shownMonth(mainCal()), start = mo.start, len = mo.len, rows = '';
  for (var d = 0; d < len; d++) occasionsOn(start + d).forEach(function (o) {
    rows += '<button type="button" class="occ' + (o.off ? ' red' : '') + (start + d === selected ? ' on' : '') + '" data-jump="' + (start + d) + '"><em>' + fa(d + 1) + '</em><span>' + esc(o.title) + '</span></button>';
  });
  return '<div class="card month-occ"><h2>مناسبت‌های ' + mo.name + '</h2>' + (rows || '<p class="soft">مناسبتی ثبت نشده است.</p>') + '</div>';
}
/* کارهای تیک‌خورده در بخش «انجام شده»؛ شمارهٔ هر کار همان جایش در فهرست اصلی است */
var doneShut = false;
var REPEAT_NAMES = { DAILY: 'هر روز', WEEKLY: 'هر هفته', MONTHLY: 'هر ماه', YEARLY: 'هر سال' };
/* نوبت بعدیِ زنگ تکراری؛ ماه و سال شمسی‌اند. anc روزِ اولیهٔ ماه است تا ۳۱ بعد از ماه ۳۰روزه برگردد */
function nextRepeat(jdn, rk, anc) {
  if (rk === 'DAILY') return jdn + 1;
  if (rk === 'WEEKLY') return jdn + 7;
  var j = C.d2j(jdn), total = j.jy * 12 + j.jm - 1 + (rk === 'YEARLY' ? 12 : 1), y = Math.floor(total / 12), m = total % 12 + 1;
  return C.j2d(y, m, Math.min(anc || j.jd, C.monthLength(y, m)));
}
function noteRow(n, i) {
  return '<div class="note' + (n.done ? ' done' : '') + '"><input type="checkbox" data-done="' + i + '"' + (n.done ? ' checked' : '') + ' aria-label="انجام شد"><span>' + esc(n.t) + (n.at ? ' <small>⏰ ' + (n.on ? dayName(n.on) + ' · ' : '') + fa(n.at) + (REPEAT_NAMES[n.rk] ? ' · ' + REPEAT_NAMES[n.rk] : '') + '</small>' : '') + '</span><button type="button" data-ics="' + i + '" aria-label="افزودن به تقویم گوشی">🔔</button><button data-del="' + i + '" aria-label="پاک کردن">✕</button></div>';
}
function doneBox(notes) {
  var rows = notes.map(function (n, i) { return n.done ? noteRow(n, i) : ''; }).join(''), count = notes.filter(function (n) { return n.done; }).length;
  return count ? '<details class="done-box"' + (doneShut ? '' : ' open') + '><summary>✅ انجام شده (' + fa(count) + ')</summary>' + rows + '</details>' : '';
}
document.addEventListener('toggle', function (e) { if (e.target.className === 'done-box') doneShut = !e.target.open; }, true);
function dayCard() {
  var d = dates(selected), list = occasionsOn(selected), notes = notesOf(selected);
  var upcoming = Object.keys(state.notes).map(Number).filter(function (k) { return k >= today() && k !== selected; }).sort(function (a, b) { return a - b; })
    .reduce(function (all, k) { return all.concat(notesOf(k).filter(function (n) { return !n.done; }).map(function (n) { return [k, n]; })); }, []).slice(0, 4);
  var occ = list.map(function (o) { return '<div class="occ' + (o.off ? ' red' : '') + '">• ' + esc(o.title) + (o.off ? ' (تعطیل)' : '') + '</div>'; }).join('');
  /* رایانه: فقط مناسبت‌های روز، بدون سه تاریخ */
  var head = WIDE.matches ? '<div class="card"><h2>مناسبت‌های روز</h2>' + (occ || '<p class="soft">مناسبتی ثبت نشده است.</p>') : '<div class="card"><div class="row"><h2>' + WEEK[C.weekday(selected)] + ' ' + d[mainCal()] + '</h2>' + (selected === today() ? '' : '<button class="pill" data-today>امروز</button>') + '</div><div class="soft">' + ['s', 'g', 'h'].filter(function (k) { return k !== mainCal(); }).map(function (k) { return d[k]; }).join(' · ') + '</div>' + occ;
  head += '</div>';
  var title = WIDE.matches ? '<div class="row"><h2>یادداشت و کارها · ' + WEEK[C.weekday(selected)] + ' ' + dayName(selected) + '</h2>' + (selected === today() ? '' : '<button class="pill" data-today>امروز</button>') + '</div>' : '<h2>یادداشت و کارها</h2>';
  /* دسکتاپ: این‌جا فقط نام یادآوری‌ها؛ همهٔ کارها در منوی «یادآوری‌ها» */
  if (WIDE.matches) return head + '<div class="card">' + title + (notes.map(function (n) { return '<button type="button" class="day-name' + (n.done ? ' done' : '') + '" data-remopen>' + esc(n.t) + '</button>'; }).join('') || '<p class="soft">یادآوری ندارد.</p>') +
    (upcoming.length ? '<p class="soft gap">پیشِ رو</p>' + upcoming.map(function (x) { return '<button class="link" data-jump="' + x[0] + '">' + dayName(x[0]) + ' · ' + esc(x[1].t) + '</button>'; }).join('') : '') + '</div>';
  return head + (WIDE.matches || notes.length || upcoming.length ? '<div class="card">' + title : '') +
    (WIDE.matches ? '<form class="add"><input id="note" maxlength="200" placeholder="یادآوری تازه برای این روز" aria-label="متن یادآوری"><button type="button" data-bellnew aria-label="تنظیم زنگ" title="تنظیم زنگ">🔔</button><button type="submit">افزودن</button></form>' : '') +
    notes.map(function (n, i) { return n.done ? '' : noteRow(n, i); }).join('') +
    doneBox(notes) +
    (upcoming.length ? '<p class="soft gap">پیشِ رو</p>' + upcoming.map(function (x) {
      return '<button class="link" data-jump="' + x[0] + '">' + dayName(x[0]) + ' · ' + esc(x[1].t) + '</button>';
    }).join('') : '') + (WIDE.matches || notes.length || upcoming.length ? '</div>' : '');
}
/* سالنماها: همان دسته‌بندی نسخهٔ اندروید */
var ALMANACS = [['official', 'سالنمای رسمی و تعطیلات', 'عیدها و تعطیلی‌های رسمی'], ['holy', 'سالنمای مذهبی', 'ولادت‌ها، شهادت‌ها و مناسبت‌های قمری'], ['revolution', 'سالنمای انقلاب و دفاع مقدس', 'انقلاب، شهدا و نیروهای مسلح'], ['ancient', 'سالنمای جشن‌های ایرانی', 'جشن‌های کهن، یلدا و چهارشنبه‌سوری'], ['people', 'سالنمای مشاهیر', 'زادروز و درگذشت چهره‌ها'], ['culture', 'سالنمای فرهنگ و هنر', 'بزرگداشت‌ها، ادب، کتاب و هنر'], ['science', 'سالنمای علم و مشاغل', 'روز پزشک، معلم، مهندس و مانند آن'], ['nature', 'سالنمای محیط زیست و سلامت', 'طبیعت، آب، بهداشت و سلامت'], ['social', 'سالنمای خانواده و جامعه', 'خانواده، جوانان و روزهای اجتماعی'], ['world', 'سالنمای جهانی', 'مناسبت‌های میلادی و روزهای جهانی'], ['history', 'سالنمای تاریخ', 'رویدادهای تاریخی'], ['other', 'سایر مناسبت‌ها', 'آنچه در گروه‌های دیگر جا نمی‌گیرد']];
var ALM_WORDS = {people: 'زادروز|درگذشت|زادهٔ|زاده', world: 'روز جهانی|هفته جهانی|هفتهٔ جهانی|بین المللی', ancient: 'جشن|یلدا|سده|چهارشنبه سوری|سیزده به در|زرتشت|مهرگان|تیرگان|سپندارمذگان|نوروز', revolution: 'انقلاب|شهادت|شهید|شهدا|شهدای|دفاع مقدس|امام خمینی|بسیج|سپاه|قیام|ارتش|نیروی دریایی|نیروی هوایی|نیروی زمینی|مقاومت|آزادسازی|آزادگان|استکبار|جانباز|عملیات|ولایت|بصیرت|تروریسم|خلیج فارس|سربازان گمنام|حماسهٔ|سلاح', science: 'پزشک|دندانپزشک|دندان پزشکی|دامپزشکی|داروساز|پرستار|ماما|مهندس|معلم|کارگر|خبرنگار|صنعت|صنعتی|معدن|فناوری|علم|علوم|پژوهش|آمار|آتش نشانی|اصناف|کشاورزی|ارتباطات|حمل و نقل|حمل ونقل|روابط عمومی|استاندارد|بانکداری|بیمه|وکیل|حسابدار|معماری|ریاضیات|بهره وری', nature: 'محیط زیست|زیستی|زمین پاک|آب|هوای پاک|درختکاری|طبیعت|منابع طبیعی|سلامت|سلامتی|بهداشت|سرطان|دیابت|ایدز|اهدای خون|دخانیات|مواد مخدر|تالاب|جنگل|حیات وحش', social: 'خانواده|مادر|پدر|زن|مرد|دختر|پسر|کودک|جوان|سالمند|سالمندان|معلولان|دانش آموز|دانشجو|دوستی|شادی|شادباش نویسی|حقوق بشر|صلح|جمعیت|ازدواج|تعاون|احسان|نیکوکاری|ولنتاین|سال تحصیلی', culture: 'ادب|ادبیات|شعر|نثر|بزرگداشت|هنر|هنرهای|سینما|تئاتر|کتاب|کتابخوانی|قلم|موسیقی|آواها|موزه|فرش|فرهنگ|زبان|خط|خوشنویسی|میراث|صنایع دستی|گردشگری|عکاسی', history: 'تأسیس|تاسیس|کشف|اختراع|فرمان|امضای|امضا|سقوط|کودتا|پایان|آغاز|ملی شدن|مشروطیت|زلزله|جنگ|استقلال|پیمان|قرارداد|بازگشت|حمله|اشغال|انحلال|افتتاح|پرتاب'};
function almanacOf(o) {
  if (o.off) return 'official';
  if (o.kind === 'r') return 'holy';
  var t = ' ' + o.title.replace(/\u200c/g, ' ').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[()\[\]«»،؛,.:\-–ـ]/g, ' ').trim().split(/\s+/).join(' ') + ' ';
  var has = function (key) { return ALM_WORDS[key].split('|').some(function (w) { return t.indexOf(' ' + w + ' ') >= 0; }); };
  if (has('people')) return 'people';
  if (o.kind === 'g' || has('world')) return 'world';
  return ['ancient', 'revolution', 'science', 'nature', 'social', 'culture', 'history'].filter(has)[0] || 'other';
}
function hiddenAlm() { return state.hiddenAlm || []; }
/* مناسبت‌های دیدنی؛ رنگ تعطیلی و محاسبهٔ کار از فهرست کامل می‌آید */
function occasionsOn(jdn) { return C.occasions(jdn, DATA).filter(function (o) { return hiddenAlm().indexOf(almanacOf(o)) < 0; }); }
function almanacCard() {
  var groups = {};
  yearMonths().forEach(function (mo) {
    for (var d = 0; d < mo.len; d++) C.occasions(mo.start + d, DATA).forEach(function (o) {
      var id = almanacOf(o);
      (groups[id] = groups[id] || []).push('<div class="occ' + (o.off ? ' red' : '') + '"><em>' + fa(d + 1) + ' ' + mo.name + '</em><span>' + esc(o.title) + '</span></div>');
    });
  });
  var rows = ALMANACS.filter(function (a) { return groups[a[0]]; }).map(function (a) {
    var id = 'alm-' + a[0];
    return '<div class="alm"><input type="checkbox" data-alm="' + a[0] + '"' + (hiddenAlm().indexOf(a[0]) < 0 ? ' checked' : '') + ' aria-label="نمایش ' + a[1] + '">' +
      '<details data-fold="' + id + '"' + (opened[id] ? ' open' : '') + '><summary>' + a[1] + '<small>' + a[2] + ' · ' + fa(groups[a[0]].length) + ' مناسبت</small></summary>' + groups[a[0]].join('') + '</details></div>';
  }).join('');
  return folded('alms', 'دسته‌بندی مناسبت‌ها', '<div class="row"><button type="button" class="pill" data-almset="all">نمایش همه</button><button type="button" class="pill" data-almset="official">فقط رسمی</button></div>' + rows);
}
document.addEventListener('change', function (e) {
  var id = e.target.dataset && e.target.dataset.alm;
  if (!id) return;
  state.hiddenAlm = hiddenAlm().filter(function (x) { return x !== id; });
  if (!e.target.checked) state.hiddenAlm.push(id);
  save(); render();
});
function folded(id, title, body, open) {
  if (opened[id] === undefined) opened[id] = !!open;
  return '<details class="card" data-fold="' + id + '"' + (opened[id] ? ' open' : '') + '><summary>' + title + '</summary>' + body + '</details>';
}
var norm = function (t) { return latin(t).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]/g, '').replace(/آ/g, 'ا'); };
var SEARCH = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.500 4.500"/></svg>';
function monthOccasions() {
  var rows = '';
  yearMonths().forEach(function (mo, index) {
    var m = index + 1, start = mo.start, len = mo.len;
    for (var d = 0; d < len; d++) occasionsOn(start + d).forEach(function (o) {
      var when = fa(d + 1) + ' ' + mo.name;
      rows += '<div class="occ' + (o.off ? ' red' : '') + '" data-m="' + m + '" data-q="' + esc(norm(when + o.title)) + '"><em>' + when + '</em><span>' + esc(o.title) + '</span></div>';
    });
  });
  return folded('occ', 'همهٔ مناسبت‌ها', '<div class="seek">' + SEARCH + '<input id="occ-q" type="search" placeholder="جست‌وجوی مناسبت" aria-label="جست‌وجوی مناسبت"></div><div id="occ-list">' + rows + '<p class="soft" id="occ-none" hidden>مناسبتی پیدا نشد.</p></div>');
}

/* تبدیل تاریخ: روز چرخان، ماه و سال جدولی */
var pick = null;
function partsOf(cal, jdn) {
  if (cal === 's') { var j = C.d2j(jdn); return { cal: cal, y: j.jy, m: j.jm, d: j.jd }; }
  if (cal === 'g') { var g = C.d2g(jdn); return { cal: cal, y: g.gy, m: g.gm, d: g.gd }; }
  var h = C.hijri(jdn); return { cal: cal, y: h.hy, m: h.hm, d: h.hd };
}
var RANGE = { s: [1200, 1600], g: [1800, 2200], h: [1318, 1500] };
function lengthOf(p) { return p.cal === 's' ? C.monthLength(p.y, p.m) : p.cal === 'g' ? new Date(p.y, p.m, 0).getDate() : 30; }
function pickerHtml() {
  var p = pick || (pick = partsOf(mainCal(), today())), names = p.cal === 's' ? MONTHS : p.cal === 'g' ? GMONTHS : HMONTHS;
  p.d = Math.min(p.d, lengthOf(p));
  if (p.page === undefined) p.page = p.y - 4;
  var cell = function (key, v, text, on) { return '<button type="button" class="' + (on ? 'on' : '') + '" data-' + key + '="' + v + '">' + text + '</button>'; };
  var days = '', months = '', years = '';
  for (var d = 1; d <= lengthOf(p); d++) days += cell('pd', d, fa(d), d === p.d);
  names.forEach(function (n, i) { months += cell('pm', i + 1, n, i + 1 === p.m); });
  for (var y = p.page; y < p.page + 12; y++) if (y >= RANGE[p.cal][0] && y <= RANGE[p.cal][1]) years += cell('py', y, fa(y), y === p.y);
  var head = function (key, label, value) { return '<button type="button" class="' + (p.open === key ? 'on' : '') + '" data-open="' + key + '" aria-expanded="' + (p.open === key) + '"><small>' + label + '</small><b>' + value + '</b></button>'; };
  var panel = p.open === 'd' ? '<div class="wheel gap" id="wheel">' + days + '</div>' : p.open === 'm' ? '<div class="pk">' + months + '</div>' : p.open !== 'y' ? '' :
    '<div class="row gap"><button type="button" class="icon" data-yp="-12" aria-label="سال‌های قبل">' + RIGHT + '</button><span class="soft">سال</span><button type="button" class="icon" data-yp="12" aria-label="سال‌های بعد">' + LEFT + '</button></div><div class="pk years">' + years + '</div>';
  return '<div class="dmy">' + head('d', 'روز', fa(p.d)) + head('m', 'ماه', names[p.m - 1]) + head('y', 'سال', fa(p.y)) + '</div>' + panel;
}
function placeWheel() {
  var w = document.getElementById('wheel');
  if (w && w.clientHeight) w.scrollTop = (pick.d - 1) * 44;
}
function drawPicker() {
  document.getElementById('picker').innerHTML = pickerHtml();
  placeWheel(); convert();
}
document.addEventListener('scroll', function (e) {
  var w = e.target;
  if (w.id !== 'wheel' || !w.clientHeight) return;
  var d = Math.max(1, Math.min(w.children.length, Math.round(w.scrollTop / 44) + 1));
  if (d === pick.d) return;
  pick.d = d;
  document.querySelector('[data-open="d"] b').textContent = fa(d);
  Array.prototype.forEach.call(w.children, function (b, i) { b.className = i === d - 1 ? 'on' : ''; });
  convert();
}, true);
document.addEventListener('toggle', function (e) {
  if (!e.target.open) return;
  if (e.target.dataset.fold === 'conv') { placeWheel(); convert(); }
  if (e.target.dataset.fold === 'occ') {
    var list = document.getElementById('occ-list'), first = list.querySelector('[data-m="' + partsOf(mainCal(), shownMonth(mainCal()).start).m + '"]');
    if (first) list.scrollTop += first.getBoundingClientRect().top - list.getBoundingClientRect().top;
  }
}, true);
document.addEventListener('input', function (e) {
  if (e.target.id !== 'occ-q') return;
  var q = norm(e.target.value), found = 0;
  document.querySelectorAll('#occ-list .occ').forEach(function (r) { r.hidden = r.dataset.q.indexOf(q) < 0; if (!r.hidden) found++; });
  document.getElementById('occ-none').hidden = found > 0;
  document.getElementById('occ-list').scrollTop = 0;
});

var screens = {};
screens.calendar = function () {
  var top = hero() + monthGrid(false), day = dayCard(), all = almanacCard() + monthOccasions(),
    conv = folded('conv', 'تبدیل تاریخ', '<label>تقویمِ تاریخی که دارید<select id="from">' + [['s', 'شمسی'], ['g', 'میلادی'], ['h', 'قمری']].map(function (o) { return '<option value="' + o[0] + '"' + (pick && pick.cal === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<div id="picker">' + pickerHtml() + '</div><div id="result"></div>');
  return WIDE.matches ? top + '<div class="cal-side"><div>' + day + '</div><div>' + monthCard() + '</div></div><div class="cal-tools">' + all + conv + '</div>' : top + day + all + conv;
};

function zoneHours(jdn, name) {
  var g = C.d2g(jdn), at = new Date(Date.UTC(g.gy, g.gm - 1, g.gd, 12)), p = {};
  new Intl.DateTimeFormat('en-US', { timeZone: name, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(at).forEach(function (x) { p[x.type] = +x.value; });
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - at.getTime()) / 3600000;
}
/* دو مکانِ اضافهٔ آب‌وهوا؛ شهرِ اصلی (اوقات و قبله) همان state.city می‌ماند */
var slot = 0, SLOTS = ['شهر اصلی', 'مکان دوم', 'مکان سوم'];
function place(i) { return i ? (state.places && state.places[i - 1]) || null : state.city; }
function cityPicker(city, empty) {
  if (city === undefined) city = state.city;
  return '<div class="card"><h2>' + (city ? esc(city[0]) + (city[3] !== city[0] ? ' <span class="soft">' + esc(city[3]) + '</span>' : '') : empty) + '</h2>' +
    '<div class="find"><input id="search" placeholder="شهر، بخش یا روستا" aria-label="جست‌وجوی شهر"><button class="icon" id="gps" aria-label="نزدیک‌ترین شهر به من" title="نزدیک‌ترین شهر به من"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button></div><div id="found"></div></div>';
}
screens.prayer = function () {
  var t = timesOf(selected), n = nextPrayer();
  var sunni = state.school !== 'shia';
  var rows = !t ? [] : [['fajr', 'اذان صبح'], ['sunrise', 'طلوع آفتاب'], ['dhuhr', 'اذان ظهر']]
    .concat(sunni ? [['asr', 'اذان عصر']] : [], [['sunset', 'غروب آفتاب'], ['maghrib', 'اذان مغرب']], sunni ? [['isha', 'اذان عشاء']] : [], [['midnight', 'نیمه‌شب شرعی']]);
  var opt = function (v, name, now) { return '<option value="' + v + '"' + (v === now ? ' selected' : '') + '>' + name + '</option>'; };
  return cityPicker() + '<div class="card times"><div class="row"><button class="icon" data-shift="-1" aria-label="روز قبل">' + RIGHT + '</button><h2>' + WEEK[C.weekday(selected)] + ' ' + dates(selected)[mainCal()] + '</h2><button class="icon" data-shift="1" aria-label="روز بعد">' + LEFT + '</button></div>' +
    (n ? '<p class="soft center">تا <em id="next-name" style="font-style:normal">' + n.name + '</em>: <b id="left">' + span(n.left) + '</b></p>' : '') +
    rows.map(function (r) { return '<div class="t' + (n && n.jdn === selected && n.key === r[0] ? ' nxt' : '') + '"><span>' + r[1] + '</span><b>' + clock(t[r[0]]) + '</b></div>'; }).join('') + '</div>' +
    '<div class="card"><label>مذهب<select id="school">' + opt('shia', 'شیعه', state.school) + opt('shafii', 'اهل سنت · شافعی', state.school) + opt('hanafi', 'اهل سنت · حنفی', state.school) + '</select></label>' +
    '<label>روش محاسبه<select id="method">' + opt('tehran', 'مؤسسه ژئوفیزیک دانشگاه تهران', state.method) + opt('leva', 'دفتر آیت‌الله خامنه‌ای (قم)', state.method) + '</select></label>' +
    '<p class="soft gap">نسخهٔ وب اذان پخش نمی‌کند.</p></div>';
};

screens.weather = function () {
  var city = place(slot);
  return '<div class="wx-places">' + SLOTS.map(function (name, i) {
    var c = place(i);
    return '<button type="button" data-slot="' + i + '"' + (i === slot ? ' class="on" aria-pressed="true"' : '') + '><small>' + name + '</small>' + (c ? esc(c[0]) : '＋ افزودن') + '</button>';
  }).join('') + '</div>' + cityPicker(city, SLOTS[slot]) +
    (city ? '<div id="wx"></div>' + (slot ? '<button type="button" class="pill gap" data-forget="' + slot + '">حذف این مکان</button>' : '') : '<p class="soft center">شهر، بخش یا روستای موردنظر را جست‌وجو کنید.</p>');
};

var heading = null, listening = false;
/* کالیبراسیون، مثل QiblaCalibration.kt: یک عدد (درجه) که به همهٔ خوانده‌ها اضافه می‌شود.
   حالت ۰ خودکار، ۱ با خورشید، ۲ دستی. rawHeading جهت بدون تصحیح است. */
var rawHeading = null, calOpen = false, calWay = 0, calBusy = false, calMsg = '';
function calib() { return state.cal || (state.cal = { mode: 0, sun: 0, manual: 0 }); }
function calOffset() { var c = calib(); return c.mode === 1 ? c.sun : c.mode === 2 ? c.manual : 0; }
function signed(v) { return Math.abs(v) < 0.05 ? fa(0) + '°' : (v > 0 ? '+' : '−') + fa(Math.abs(v).toFixed(1)).replace('.', '٫') + '°'; }
function sunTimes() {
  var day = new Date(); day.setHours(0, 0, 0, 0);
  var find = function (lo, hi) {
    var out = [], from = null, last = null;
    for (var i = 0; i <= 289; i++) {
      var t = day.getTime() + i * 300000, el = C.sun(state.city[1], state.city[2], t).el;
      if (i < 289 && el >= lo && el <= hi) { if (from === null) from = t; last = t; }
      else if (from !== null) { out.push([from, last]); from = null; }
    }
    return out;
  };
  var w = find(20, 65); if (!w.length) w = find(8, 80);
  if (!w.length) return 'امروز خورشید به اندازهٔ کافی بالا نمی‌آید؛ یک روز دیگر امتحان کنید.';
  var hm = function (ms) { var d = new Date(ms); return fa(('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)); };
  return 'بهترین زمان امروز ' + w.map(function (x) { return 'از ساعت ' + hm(x[0]) + ' تا ' + hm(x[1]); }).join(' و ') + ' است.';
}
function calButton(key, v, label, on) { return '<button type="button" class="pill' + (on ? ' on' : '') + '" aria-pressed="' + !!on + '" data-' + key + '="' + v + '">' + label + '</button>'; }
function calPanel() {
  if (!calOpen) return '';
  var c = calib(), h = '<div class="calrow">' + ['خودکار', 'با خورشید', 'دستی'].map(function (n, i) { return calButton('calmode', i, n, c.mode === i); }).join('') + '</div>';
  var go = function (label, off) { return '<button type="button" class="main gap" data-calgo="1"' + (calBusy || off ? ' disabled' : '') + '>' + (calBusy ? 'در حال اندازه‌گیری… ثابت نگه دارید' : label) + '</button>'; };
  if (c.mode === 0) h += '<p>کاری لازم نیست! برنامه انحراف مغناطیسیِ تقریبیِ محل را حساب می‌کند و از حسگر گوشی استفاده می‌کند. اگر هنوز چند درجه اختلاف می‌بینید، «با خورشید» یا «دستی» را امتحان کنید.</p>';
  else if (c.mode === 1) {
    var el = C.sun(state.city[1], state.city[2], Date.now()).el, dark = el < 8 || el > 80;
    h += '<p>۱. جایی بایستید که آفتاب مستقیم بتابد و گوشی را کاملاً صاف و افقی بگیرید.<br>۲. یک خودکار را عمودی روی گوشی نگه دارید.<br>۳. گوشی را بچرخانید تا سایهٔ خودکار هم‌راستای گوشی شود و به سمت پایین آن بیفتد.<br>۴. «ثبت» را بزنید و دو ثانیه ثابت بمانید.</p>' +
      (dark ? '<p class="calwarn">' + sunTimes() + '</p>' : '') + go('ثبت', dark);
  } else {
    h += '<div class="calrow">' + calButton('calway', 0, 'کنار قطب‌نمای دیگر', calWay === 0) + calButton('calway', 1, 'روبه‌روی محراب مسجد', calWay === 1) + '</div>';
    h += calWay === 0
      ? '<p>۱. قطب‌نما را روی سطح صاف و دور از آهن، آهن‌ربا و وسایل برقی بگذارید.<br>۲. گوشی را کنارش بگذارید و بچرخانید تا بالای گوشی همان سمتی باشد که عقربه شمال را نشان می‌دهد.<br>۳. «تنظیم شمال» را بزنید و دو ثانیه دست نزنید.</p>' + go('تنظیم شمال')
      : '<p>۱. در مسجدی که از محرابش مطمئنید، درست روبه‌روی محراب بایستید.<br>۲. گوشی را صاف و افقی بگیرید و بالای آن را به سمت محراب نگه دارید.<br>۳. دکمهٔ زیر را بزنید و دو ثانیه ثابت بمانید.</p>' + go('الان روبه‌روی قبله‌ام');
  }
  if (c.mode) {
    var saved = c.mode === 1 ? c.sun : c.manual;
    h += '<p><b>تصحیح ثبت‌شده: <bdi>' + signed(saved) + '</bdi></b></p>' +
      (Math.abs(saved) >= 0.05 ? '<button type="button" class="pill" data-calreset="1">حذف تصحیح</button>' : '') +
      '<p class="soft">این تصحیح خطای حسگر خود گوشی است و برای همیشه می‌ماند، حتی در شهر دیگر.</p>';
  }
  return h + (calMsg ? '<p role="status"><b>' + calMsg + '</b></p>' : '');
}
function drawCal() {
  var el = document.getElementById('calbox'), sky = document.getElementById('sky-open');
  if (el) el.innerHTML = calPanel();
  if (sky) sky.dataset.off = calOffset(); /* «شکار آسمان» همیشه آخرین تصحیح را بگیرد */
}
/* دو ثانیه خواندن و میانگین‌گیری؛ اگر گوشی تکان بخورد، ثبت نمی‌شود. */
function calMeasure() {
  if (calBusy) return;
  var mode = calib().mode, way = calWay;
  calBusy = true; calMsg = ''; rawHeading = null;
  startCompass(); /* همین‌جا، چون آیفون فقط با لمس کاربر اجازه می‌دهد */
  drawCal();
  var samples = [], waited = 0;
  var done = function (msg) { clearInterval(timer); calBusy = false; calMsg = msg; drawCal(); turnNeedle(); };
  var timer = setInterval(function () {
    if (tab !== 'qibla' || document.hidden) return done('اندازه‌گیری نیمه‌کاره ماند؛ دوباره امتحان کنید.');
    if (rawHeading === null) { if ((waited += 50) > 5000) done('قطب‌نما خوانده نشد؛ اجازهٔ حسگر را بررسی کنید.'); return; }
    samples.push(rawHeading);
    if (samples.length < 40) return;
    var R = Math.PI / 180, s = 0, c = 0;
    samples.forEach(function (a) { s += Math.sin(a * R); c += Math.cos(a * R); });
    var mean = C.fmod(Math.atan2(s, c) / R, 360);
    var diff = function (a, b) { return C.fmod(b - a + 180, 360) - 180; };
    if (samples.some(function (a) { return Math.abs(diff(mean, a)) > 8; })) return done('گوشی تکان خورد؛ ثابت‌تر نگه دارید و دوباره امتحان کنید.');
    var lat = state.city[1], lon = state.city[2];
    var known = mode === 1 ? C.sun(lat, lon, Date.now()).az : way === 0 ? declination() : C.qibla(lat, lon);
    var off = Math.round(diff(mean, known) * 10) / 10;
    if (Math.abs(off) > 45) return done('اختلاف خیلی زیاد بود. گوشی را به شکل ۸ بچرخانید، از فلز و آهن‌ربا دور کنید و دوباره امتحان کنید.');
    calib()[mode === 1 ? 'sun' : 'manual'] = off; save(); heading = null;
    done('ثبت شد (<bdi>' + signed(off) + '</bdi>)');
  }, 50);
}
/* انحراف مغناطیسی محل (درجه به شرق)، برای همه‌جای جهان؛ یک بار برای هر شهر در روز حساب می‌شود. */
var declKey = '', declValue = 0;
function declination() {
  var c = state.city, key = c[1] + ',' + c[2] + ',' + Math.floor(Date.now() / 86400000);
  if (key !== declKey) { declKey = key; declValue = C.declination(c[1], c[2], Date.now()); }
  return declValue;
}
/* قبله از روی خورشید، مثل sunGuide نسخهٔ اندروید؛ بدون قطب‌نما. */
function sunGuide() {
  var lat = state.city[1], lon = state.city[2], s = C.sun(lat, lon, Date.now()), q = C.qibla(lat, lon);
  if (s.el < 8 || s.el > 80) return '<p class="soft">راهنمای خورشید وقتی نمایش داده می‌شود که خورشید نه خیلی پایین و نه بالای سر باشد.</p>';
  var side = function (from) {
    var a = C.fmod(q - from + 180, 360) - 180, v = Math.abs(a);
    return v < 1 ? 'درست جلوی شما' : v > 179 ? 'درست پشت سر شما' : fa(Math.round(v)) + '° سمت ' + (a > 0 ? 'راست' : 'چپ');
  };
  return '<p><b>☀️ قبله از روی خورشید</b><br>رو به خورشید: قبله ' + side(s.az) + '<br>پشت به خورشید (سایه جلوی شماست): قبله ' + side(s.az + 180) +
    '</p><p class="soft">مستقیم به خورشید نگاه نکنید.</p>';
}
function drawSun() { var el = document.getElementById('sunguide'); if (el) el.innerHTML = sunGuide(); }
screens.qibla = function () {
  var c = state.city, q = C.qibla(c[1], c[2]), marks = '';
  var turn = function (a) { return ' transform="rotate(' + a + ' 130 130)"'; };
  for (var a = 0; a < 360; a += 5) marks += '<line class="tick' + (a % 30 ? '' : ' big') + '" x1="130" y1="17" x2="130" y2="' + (a % 30 ? 22 : 27) + '"' + turn(a) + '/>';
  for (var n = 30; n < 360; n += 30) if (n % 90) marks += '<text class="deg" x="130" y="38"' + turn(n) + '>' + fa(n) + '</text>';
  [['شمال', 130, 43], ['شرق', 213, 130], ['جنوب', 130, 217], ['غرب', 47, 130]].forEach(function (x, i) {
    marks += '<text class="card-dir' + (i ? '' : ' north') + '" x="' + x[1] + '" y="' + x[2] + '">' + x[0] + '</text>';
  });
  for (var k = 0; k < 8; k++) {
    var len = k % 2 ? 100 : 78, w = k % 2 ? 7 : 11;
    marks += '<g class="rose"' + turn(k * 45) + '><path d="M130 ' + len + 'L' + (130 - w) + ' 130H130Z"/><path class="half" d="M130 ' + len + 'L' + (130 + w) + ' 130H130Z"/></g>';
  }
  return cityPicker() + '<div class="card center"><h2>قبله: ' + fa(Math.round(q)) + ' درجه از شمال</h2>' +
    '<svg id="compass" viewBox="0 0 260 260" role="img" aria-label="قبله‌نما"><defs>' +
    '<linearGradient id="bezel" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe3a0"/><stop offset=".45" stop-color="#b9852b"/><stop offset=".7" stop-color="#f7d680"/><stop offset="1" stop-color="#8a5d14"/></linearGradient>' +
    '<radialGradient id="face" cx=".4" cy=".32" r=".75"><stop offset="0" stop-color="#2d3770"/><stop offset="1" stop-color="#0d1233"/></radialGradient></defs>' +
    '<circle cx="130" cy="130" r="127" fill="url(#bezel)"/><circle class="ring" cx="130" cy="130" r="117" fill="url(#face)"/>' +
    '<g id="dial">' + marks + '<g' + turn(q.toFixed(1)) + '><path d="M130 74L137 130H123Z" fill="url(#bezel)"/>' +
    '<circle cx="130" cy="62" r="23" fill="#e8c66a" opacity=".22"/>' +
    '<g transform="translate(114 47)"><rect width="32" height="30" rx="4" fill="#0b0a10" stroke="#f1d183" stroke-width="1.5"/><rect y="7" width="32" height="5" fill="#f1d183"/><rect x="19" y="17" width="7" height="13" fill="#f1d183"/></g></g></g>' +
    '<path d="M130 17l-9-15h18z" fill="#ff5a67" stroke="#fff" stroke-width="1.5"/>' +
    '<circle cx="130" cy="130" r="11" fill="url(#bezel)"/><circle cx="130" cy="130" r="4" fill="#0d1233"/></svg>' +
    '<p id="hint" class="soft">بالای صفحه شمال است. برای چرخیدنِ خودکار، قبله‌نما را روشن کنید و گوشی را افقی نگه دارید.</p>' +
    '<button class="main gap" id="start">روشن کردن قبله‌نما</button><button class="main gap" id="sky-open" data-lat="' + state.city[1] + '" data-lon="' + state.city[2] + '" data-off="' + calOffset() + '" data-decl="' + declination() + '">✨ شکار آسمان (دوربین)</button><div id="sunguide">' + sunGuide() + '</div><button type="button" class="pill gap" data-calopen="1">🧭 کالیبراسیون قطب‌نما</button><div id="calbox">' + calPanel() + '</div><p class="soft gap">دور از فلز و آهن‌ربا. دقت قطب‌نمای مرورگر تقریبی است.</p></div>';
};
var aligned = false;
function turnNeedle() {
  var dial = document.getElementById('dial');
  if (!dial || heading === null) return;
  var turn = C.fmod(C.qibla(state.city[1], state.city[2]) - heading + 180, 360) - 180;
  dial.setAttribute('transform', 'rotate(' + (-heading).toFixed(1) + ' 130 130)');
  var ok = Math.abs(turn) < (aligned ? 6 : 3);
  if (ok && !aligned && navigator.vibrate) navigator.vibrate(60);
  aligned = ok;
  document.getElementById('compass').setAttribute('class', ok ? 'ok' : '');
  document.getElementById('hint').textContent = ok ? 'روبه‌قبله هستید ✓' : 'به سمت ' + (turn > 0 ? 'راست' : 'چپ') + ' بچرخید (' + fa(Math.round(Math.abs(turn))) + ' درجه)';
}
function onOrientation(e) {
  var h = typeof e.webkitCompassHeading === 'number' ? e.webkitCompassHeading : (e.absolute && e.alpha !== null ? 360 - e.alpha : null);
  if (h === null) return;
  var screenTurn = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  rawHeading = C.fmod(h + screenTurn + declination(), 360);
  h = C.fmod(rawHeading + calOffset(), 360);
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

/* رایانه: روزِ انتخاب‌شده و کارکردِ سال */
function workDayCard() {
  var p = state.plan, w = C.workDay(p, selected, holiday), log = p.logs[selected];
  var what = w && w.work ? (SHIFTS[w.shift] || 'کاری') + ' · ' + hours(w.hours * 60) : w && w.leave ? LEAVE[w.leave] || 'مرخصی' : 'استراحت';
  return '<div class="card"><h2>' + WEEK[C.weekday(selected)] + ' ' + dates(selected)[mainCal()] + '</h2><p>' + what + '</p>' +
    (log != null ? '<p class="soft">کارکرد ثبت‌شده: ' + hours(log * 60) + '</p>' : '') + '<button type="button" class="main gap" data-workopen>ثبت مرخصی، ماموریت یا ساعت</button></div>';
}
function yearCard() {
  var short = function (v) { return hours(v).replace(' ساعت', ''); };
  var now = shownMonth(mainCal()), year = yearMonths();
  var rows = year.map(function (mo) {
    var name = mo.name, m = C.spanSummary(state.plan, mo.start, mo.len, today(), holiday);
    return '<tr' + (mo.start === now.start ? ' class="on"' : '') + '><th>' + name + '</th>' + [fa(m.workDays), short(m.planned), short(m.done), short(m.over), fa(m.leave), fa(m.mission)].map(function (v) { return '<td>' + v + '</td>'; }).join('') + '</tr>';
  }).join('');
  return folded('wkyear', 'کارکرد سال ' + fa(now.year), '<table><thead><tr>' + ['ماه', 'روز موظفی', 'ساعت موظفی', 'کارکرد تا امروز', 'اضافه‌کاری', 'مرخصی', 'ماموریت'].map(function (t) { return '<th>' + t + '</th>'; }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>').replace('class="card"', 'class="card wk-year"');
}
screens.work = function () {
  var p = state.plan, mo = shownMonth(mainCal()), m = C.spanSummary(p, mo.start, mo.len, today(), holiday);
  var w = p.enabled ? C.workDay(p, selected, holiday) : null, own = p.exceptions[selected];
  var num = function (id, label, v) { return '<label>' + label + '<input id="' + id + '" inputmode="numeric" value="' + fa(v) + '"></label>'; };
  var html = '';
  if (p.enabled) {
    var choice = !own ? '' : own.work ? (own.extra ? 'extra' : 'work') : own.leave || 'rest';
    var opt = function (v, t) { return '<option value="' + v + '"' + (v === choice ? ' selected' : '') + '>' + t + '</option>'; };
    html += monthGrid(true) +
      '<div class="card"><h2>گزارش ' + mo.name + '</h2><div class="tiles">' +
      [['روز موظفی', fa(m.workDays)], ['ساعت موظفی', hours(m.planned).replace(' ساعت', '')], ['ساعت تا امروز', hours(m.done).replace(' ساعت', '')], ['اضافه‌کاری', hours(m.over).replace(' ساعت', '')], ['روز مرخصی', fa(m.leave)], ['روز ماموریت', fa(m.mission)]]
        .map(function (r) { return '<div><b>' + r[1] + '</b><span>' + r[0] + '</span></div>'; }).join('') + '</div></div>';
  }
  if (!stages) stages = p.blocks.map(function (b) { return { type: b.work ? b.shift : 'rest', days: b.days, hours: b.work ? b.hours : 12 }; });
  var plan = folded('plan', 'برنامهٔ کاری', (p.enabled ? '' : '<p class="soft">الگوی شیفت خود را یک بار ثبت کنید تا تقویم کاری و گزارش ماه ساخته شود.</p>') +
    '<div class="stage head"><span>مرحله</span><span>روز</span><span>ساعت</span><span></span></div>' +
    stages.map(function (x, i) {
      var opts = Object.keys(SHIFTS).concat('rest').map(function (k) { return '<option value="' + k + '"' + (k === x.type ? ' selected' : '') + '>' + (SHIFTS[k] || 'استراحت') + '</option>'; }).join('');
      var n = fa(i + 1);
      return '<div class="stage"><select class="st-type" aria-label="نوع مرحلهٔ ' + n + '">' + opts + '</select><input class="st-days" inputmode="numeric" aria-label="تعداد روز مرحلهٔ ' + n + '" value="' + fa(x.days) + '">' +
        '<input class="st-hours" inputmode="numeric" aria-label="ساعت مرحلهٔ ' + n + '" value="' + (x.type === 'rest' ? '—' : fa(x.hours)) + '"' + (x.type === 'rest' ? ' disabled' : '') + '>' +
        '<button type="button" data-drop="' + i + '" aria-label="حذف مرحلهٔ ' + n + '"' + (stages.length < 2 ? ' disabled' : '') + '>✕</button></div>';
    }).join('') +
    (stages.length < 12 ? '<button type="button" class="pill gap" id="add-stage">＋ افزودن مرحله</button>' : '') +
    '<p class="soft gap">ساعتِ متفاوت برای روزهای هفته (خالی = ساعتِ مرحله)</p><div class="weekhours">' + WEEK.map(function (name, i) {
      var v = dayDraft ? dayDraft[i] : p.dayHours && p.dayHours[i] ? fa(p.dayHours[i]) : '';
      return '<label>' + ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'][i] + '<input aria-label="' + name + '" placeholder="–" id="wd' + i + '" inputmode="decimal" value="' + esc(v) + '"></label>';
    }).join('') + '</div>' +
    '<label>شروعِ مرحلهٔ ۱ (برای انتخاب لمس کنید)<input id="from-date" readonly inputmode="none" value="' + (startText !== null ? esc(startText) : numDate(p.startJdn)) + '"></label>' +
    '<label class="check"><input type="checkbox" id="thursday"' + (p.offWeekdays.indexOf(5) >= 0 ? ' checked' : '') + '>پنجشنبه‌ها تعطیل</label>' +
    '<label class="check"><input type="checkbox" id="friday"' + (p.offWeekdays.indexOf(6) >= 0 ? ' checked' : '') + '>جمعه‌ها تعطیل</label>' +
    '<label class="check"><input type="checkbox" id="holidays"' + (p.offOnHolidays ? ' checked' : '') + '>تعطیلات رسمی تعطیل</label><button class="main gap" id="apply">ثبت برنامه</button>', !p.enabled);
  if (!WIDE.matches || !p.enabled) return html + plan;
  var cut = html.indexOf('<div class="card"><h2>گزارش ');
  return html.slice(0, cut) + '<div class="wk-side">' + html.slice(cut) + workDayCard() + plan + '</div>' + yearCard();
};

screens.lab = function () {
  return window.LabUI ? LabUI.html() : '<div class="card"><p>این بخش روی این مرورگر اجرا نمی‌شود. گوشی یا مرورگر را به‌روز کنید.</p></div>';
};

screens.more = function () {
  var theme = function (v, t) { return '<option value="' + v + '"' + (v === state.theme ? ' selected' : '') + '>' + t + '</option>'; };
  var standalone = navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);
  var ios = /iP(hone|ad|od)/.test(navigator.userAgent);
  var row = function (tag, attrs, ic, title, sub, end) {
    return '<' + tag + ' class="set" ' + attrs + '><i>' + ic + '</i><span><b>' + title + '</b><small>' + sub + '</small></span>' + (end || '<em>‹</em>') + '</' + tag + '>';
  };
  var group = function (name, body) {
    var html = '<h3 class="set-title">' + name + '</h3><div class="set-group">' + body + '</div>';
    return WIDE.matches ? '<section class="set-box' + (name === 'اطلاعات من' ? ' wide' : name === 'منوها' ? ' menus' : '') + '">' + html + '</section>' : html;
  };
  var menus = [['calendar', '📅', 'تقویم'], ['prayer', '🕌', 'اوقات'], ['qibla', '🧭', 'قبله'], ['weather', '⛅', 'هوا'], ['shared', '🔔', 'اشتراکی'], ['work', '💼', 'کار'], ['lab', '🧪', 'آزمایش']].filter(function (m) { return !(window.LAN_MODE && m[0] === 'weather'); });
  if (window.DESKTOP) {
    menus.push(['rem', '📋', 'یادآوری‌ها']);
    var order = menuOrder();
    menus.sort(function (a, b) { return order.indexOf(a[0]) - order.indexOf(b[0]); });
  }
  menus = menus.map(function (m) {
    var move = window.DESKTOP ? '<span class="menu-move"><button type="button" data-move="-1" aria-label="بالا بردن ' + m[2] + '">▲</button><button type="button" data-move="1" aria-label="پایین بردن ' + m[2] + '">▼</button></span>' : '';
    var attrs = window.DESKTOP ? 'draggable="true" data-order="' + m[0] + '"' : '';
    if (m[0] === 'rem') return row('div', attrs, m[1], m[2], 'همیشه در منو', move);
    return row('label', attrs, m[1], m[2], 'نمایش در منو', move + '<input type="checkbox" class="menusw" data-menu="' + m[0] + '"' + (offTabs().indexOf(m[0]) < 0 ? ' checked' : '') + '>');
  }).join('');
  return '<header class="set-head"><img src="icons/sepehr-180.png" alt=""><div><h2>آوای سپهر</h2><p>نسخهٔ وب ۵.۳۲.۱۷</p></div></header>' +
    (location.protocol === 'file:' ? '' : group('برنامه', row('button', 'type="button" id="update"', '🔄', 'دریافت آخرین نسخه', 'یادداشت‌ها و تنظیمات پاک نمی‌شوند'))) +
    /* دسکتاپ: آلارم و راهنما این‌جا هستند، نه در ستون منوها */
    (window.DESKTOP ? group('ابزارها', row('button', 'type="button" data-tool="al-open"', '⏰', 'آلارم', 'تنظیم زنگ و انتخاب صدا') +
      row('button', 'type="button" data-tool="guide-open"', '📘', window.LAN_MODE ? 'راهنما' : 'راهنمای نصب', window.LAN_MODE ? 'اتصال در شبکهٔ داخلی' : 'نصب و اجرای همیشگی')) : '') +
    group('سرگرمی', row('button', 'type="button" id="fal"', '📖', 'فال حافظ', 'نیت کنید و یک غزل بگیرید')) +
    group('ظاهر', row('label', '', '🎨', 'پوسته', 'رنگ برنامه', '<select id="theme">' + theme('auto', 'خودکار') + theme('light', 'روشن') + theme('dark', 'تیره') + '</select>')) +
    folded('menus', 'منوها', '<p class="soft">هر منویی را نمی‌خواهید خاموش کنید.' + (window.DESKTOP ? ' برای جابه‌جایی، بکشید و رها کنید یا از ▲▼ استفاده کنید.' : '') + '</p><div class="set-group">' + menus + '</div>') +
    folded('mydata', 'پشتیبان و بازیابی', '<div class="set-group">' + row('button', 'type="button" id="export"', '💾', 'گرفتن پشتیبان', 'ذخیرهٔ همهٔ اطلاعات در یک فایل') +
      row('label', '', '♻️', 'بازیابی پشتیبان', 'برگرداندن اطلاعات از فایل', '<em>‹</em><input type="file" id="import" accept=".json,application/json" hidden>') + '</div>') +
    (standalone || window.LAN_MODE ? '' : group('نصب', installEvent ? row('button', 'type="button" id="install"', '📲', 'نصب برنامه', 'افزودن به صفحهٔ اصلی') :
      row('div', '', '📲', 'نصب روی صفحهٔ اصلی', ios ? 'در Safari: اشتراک‌گذاری ← Add to Home Screen' : 'منوی ⋮ مرورگر ← «افزودن به صفحهٔ اصلی»', ' '))) +
    '<p class="soft center gap">🔒 اطلاعات فقط روی همین ' + (isPC() ? 'سیستم' : 'موبایل') + ' می‌ماند.</p>';
};

/* دسکتاپ: ترتیب دلخواه منوها؛ «بیشتر» همیشه آخر می‌ماند و موبایل تغییری نمی‌کند */
function menuOrder() {
  var base = ['calendar', 'rem', 'prayer', 'qibla', 'weather', 'shared', 'work', 'lab'], saved = [];
  try { saved = JSON.parse(localStorage.getItem('avaye-menu-order')) || []; } catch (e) { /* ترتیب پیش‌فرض */ }
  if (!Array.isArray(saved)) saved = [];
  saved = saved.filter(function (x, i) { return base.indexOf(x) >= 0 && saved.indexOf(x) === i; });
  base.forEach(function (x, i) { if (saved.indexOf(x) < 0) saved.splice(i, 0, x); });
  return saved;
}
function applyMenuOrder() {
  var nav = document.getElementById('tabs');
  if (!window.DESKTOP || !nav) return;
  var more = nav.querySelector('[data-tab="more"]');
  menuOrder().forEach(function (id) {
    var b = nav.querySelector(id === 'rem' ? '[data-rem-nav]' : id === 'shared' ? '[data-shared]' : '[data-tab="' + id + '"]');
    if (b) b.parentNode.insertBefore(b, more && more.parentNode === b.parentNode ? more : null);
  });
}
function moveMenu(id, target) {
  var order = menuOrder(), from = order.indexOf(id), to = order.indexOf(target);
  if (from < 0 || to < 0 || from === to) return;
  order.splice(to, 0, order.splice(from, 1)[0]);
  try { localStorage.setItem('avaye-menu-order', JSON.stringify(order)); } catch (e) { toast('ترتیب ذخیره نشد'); }
  applyMenuOrder(); render();
}
(function () {
  if (!window.DESKTOP) return;
  var dragged = '';
  var row = function (e) { return e.target.closest && e.target.closest('[data-order]'); };
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-move]');
    if (!b) return;
    e.preventDefault();
    var item = b.closest('[data-order]'), step = b.dataset.move === '1' ? 'nextElementSibling' : 'previousElementSibling', next = item[step];
    /* منوی خاموش در ستون دیده نمی‌شود؛ از روی آن می‌پریم تا جابه‌جایی همیشه اثر داشته باشد */
    while (next && next.querySelector('.menusw:not(:checked)')) next = next[step];
    if (next) moveMenu(item.dataset.order, next.dataset.order);
  });
  document.addEventListener('dragstart', function (e) { var r = row(e); if (r) { dragged = r.dataset.order; e.dataTransfer.setData('text/plain', dragged); } });
  document.addEventListener('dragover', function (e) { if (dragged && row(e)) e.preventDefault(); });
  document.addEventListener('drop', function (e) { var r = row(e); if (dragged && r) { e.preventDefault(); moveMenu(dragged, r.dataset.order); } dragged = ''; });
  document.addEventListener('dragend', function () { dragged = ''; });
})();

document.addEventListener('click', function (e) {
  var nav = e.target.closest('[data-remopen]') && document.querySelector('[data-rem-nav]');
  if (nav) nav.click();
});

document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-tool]'), target = b && document.getElementById(b.dataset.tool);
  if (target) target.click();
});

document.addEventListener('change', function (e) {
  var id = e.target.dataset && e.target.dataset.menu;
  if (!id) return;
  /* انتخاب قبله‌نمای رایانه جدا نگه داشته می‌شود و روی گوشی اثری ندارد */
  if (id === 'qibla' && isPC()) { state.pcQibla = e.target.checked; save(); render(); return; }
  state.hiddenTabs = (state.hiddenTabs || []).filter(function (x) { return x !== id; });
  if (!e.target.checked) {
    /* در موبایل همیشه دست‌کم ۵ منو می‌ماند (۷ منوی قابل‌حذف + «بیشتر») */
    if (!window.DESKTOP && state.hiddenTabs.length >= 3) { e.target.checked = true; toast('دست‌کم ۵ منو باید بماند'); }
    else state.hiddenTabs.push(id);
  }
  save(); render();
});

/* دسکتاپ: صفحه‌ای که کمی بلندتر از پنجره است کوچک می‌شود تا یک‌جا دیده شود؛ صفحهٔ بلند همان اسکرول را دارد */
var fitHeight = -1;
function fitScreen() {
  if (!window.DESKTOP) return;
  /* مقیاس پایه: صفحهٔ طراحی ۱۴۴۰×۸۰۰ در هر پنجره‌ای جا می‌افتد */
  var k = Math.min(2.7, Math.max(0.45, Math.min(window.innerWidth / 1440, window.matchMedia('(pointer:coarse)').matches ? Infinity : window.innerHeight / 800)));
  var root = document.documentElement;
  root.style.setProperty('--k', k);
  root.style.setProperty('--vh', window.innerHeight / 100 / k + 'px');
  root.style.setProperty('--r', 1);
  view.style.zoom = k;
  var z = k, full = view.getBoundingClientRect().height, over = root.scrollHeight - window.innerHeight;
  if (over > 0 && over <= window.innerHeight * 0.3) {
    for (var i = 0; i < 4 && over > 0; i++) {
      z = Math.max(0.72 * k, z * (1 - (over + 2) / full));
      root.style.setProperty('--r', k / z);
      view.style.zoom = z;
      full = view.getBoundingClientRect().height;
      over = root.scrollHeight - window.innerHeight;
    }
    if (over > 0) { root.style.setProperty('--r', 1); view.style.zoom = k; }
  }
  fitHeight = view.getBoundingClientRect().height;
}
if (window.DESKTOP) {
  var refit = function () { requestAnimationFrame(function () { if (Math.abs(view.getBoundingClientRect().height - fitHeight) > 1) fitScreen(); }); };
  new MutationObserver(refit).observe(view, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden', 'class'] });
  view.addEventListener('load', refit, true);
  window.addEventListener('resize', fitScreen);
  fitScreen();
}

function applyTheme() {
  var light = state.theme === 'light' || (state.theme !== 'dark' && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches);
  document.documentElement.setAttribute('data-theme', light ? 'light' : 'dark');
  document.querySelector('meta[name=theme-color]').content = light ? '#f6f1e6' : '#0d1230';
}
/* پیام نسخهٔ تازه جدا از پیام‌های کوتاه است تا با آن‌ها پاک نشود */
function updateBar() {
  if (document.getElementById('newver')) return;
  var bar = document.createElement('div');
  bar.id = 'newver'; bar.setAttribute('role', 'status');
  bar.style.cssText = 'position:fixed;top:calc(8px + env(safe-area-inset-top,0px));inset-inline:16px;max-width:420px;margin:0 auto;z-index:1000;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 14px;border-radius:14px;background:var(--gold);color:var(--onGold);box-shadow:0 6px 20px rgba(0,0,0,.35)';
  bar.innerHTML = '<span>نسخهٔ تازه آماده است</span><button type="button" id="reload" style="background:var(--onGold);color:#fff;min-height:34px;padding:2px 14px">به‌روزرسانی</button>';
  document.body.appendChild(bar);
}
function toast(html, keep) {
  var t = document.getElementById('toast');
  t.innerHTML = html; t.hidden = false;
  clearTimeout(toast.timer);
  if (!keep) toast.timer = setTimeout(function () { t.hidden = true; }, 2500);
}
var lastFal = -1;
function showFal(result) {
  var box = document.getElementById('overlay'), body;
  if (!result) body = '<h2>فال حافظ</h2><p class="gap">چشم‌ها را ببندید، نیت کنید و سپس دکمه را بزنید.</p><div class="two"><button class="main" data-fal="draw">نیت کردم</button><button data-fal="close">بستن</button></div>';
  else {
    var i = Math.floor(Math.random() * FALS.length);
    if (i === lastFal) i = (i + 1) % FALS.length;
    lastFal = i;
    var f = FALS[i];
    body = '<div class="verse">' + f.v.map(function (c) { return '<div><p>' + esc(c[0]) + '</p><p>' + esc(c[1]) + '</p></div>'; }).join('') + '</div><p class="mean">' + esc(f.t) + '</p>' +
      '<div class="two"><button class="main" data-fal="draw">فال دوباره</button><button data-fal="close">بستن</button></div>';
  }
  box.innerHTML = '<div class="fal" role="dialog" aria-modal="true" aria-label="فال حافظ"><div class="veil">' + body + '</div></div>';
  box.hidden = false;
}

function render() {
  applyTheme();
  var off = offTabs();
  document.querySelectorAll('nav button').forEach(function (b) { b.hidden = off.indexOf(b.dataset.shared ? 'shared' : b.dataset.tab) >= 0; });
  if (off.indexOf(tab) >= 0) tab = document.querySelector('nav button[data-tab]:not([hidden])').dataset.tab;
  if (!screens[tab]) tab = 'calendar';
  try { sessionStorage.setItem('avaye-tab', tab); } catch (e) { /* ذخیره نشد */ }
  view.innerHTML = screens[tab]();
  if (document.body.dataset.page !== tab) { document.body.dataset.page = tab; view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
  document.querySelectorAll('nav button').forEach(function (b) { b.classList.toggle('on', document.body.classList.contains('sh-on') ? !!b.dataset.shared : b.dataset.tab === tab); });
  if (tab === 'qibla') turnNeedle();
  if (tab === 'weather' && place(slot)) Weather.show(place(slot));
  if (tab !== 'qibla' && listening) {
    window.removeEventListener('ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation', onOrientation);
    listening = false; heading = null; aligned = false;
  }
  if (tab === 'calendar') { placeWheel(); if (opened.conv) convert(); }
}
var value = function (id) { return latin(document.getElementById(id).value.trim()); };

function convert() {
  var out = document.getElementById('result'), jdn = null;
  if (!out || !pick) return;
  var y = pick.y, m = pick.m, d = pick.d;
  try {
    if (pick.cal === 's') jdn = C.j2d(y, m, d);
    else if (pick.cal === 'g') jdn = C.g2d(y, m, d);
    else { var x = C.hijriToJdn(y, m, d), back = x === null ? null : C.hijri(x); if (back && back.hm === m && back.hd === d) jdn = x; }
  } catch (e) { jdn = null; }
  if (jdn === null) { out.innerHTML = '<p class="red">این تاریخ درست نیست.</p>'; return; }
  var all = dates(jdn);
  out.innerHTML = '<p><b>' + WEEK[C.weekday(jdn)] + '</b><br>شمسی: ' + all.s + '<br>میلادی: ' + all.g + '<br>قمری: ' + all.h + '</p>';
}
function chooseCity(city) {
  if (tab === 'weather' && slot) (state.places = state.places || [null, null])[slot - 1] = city.slice(0, 4);
  else state.city = city.slice(0, 4);
  save(); render();
}

var stages = null, startText = null, dayDraft = null;
/* انتخاب تاریخ شروع از روی تقویم */
var startView = null, startSel = 0;
function drawStart() {
  var mo = shownMonthAt(startView), first = mo.start, html = '';
  ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].forEach(function (w, i) { html += '<span class="head' + (i === 6 ? ' off' : '') + '">' + w + '</span>'; });
  for (var i = 0; i < C.weekday(first); i++) html += '<span></span>';
  for (var d = 0; d < mo.len; d++) {
    var j = first + d;
    html += '<button type="button" class="day' + (C.weekday(j) === 6 || holiday(j) ? ' off' : '') + (j === today() ? ' today' : '') + (j === startSel ? ' sel' : '') + '" data-sd="' + j + '"><b>' + fa(d + 1) + '</b></button>';
  }
  var box = document.getElementById('overlay');
  box.innerHTML = '<div class="card month startpick" role="dialog" aria-modal="true" aria-label="تاریخ شروع"><div class="row"><button type="button" class="icon" data-sg="-1" aria-label="ماه قبل">' + RIGHT + '</button><h2>' + mo.name + ' ' + fa(mo.year) +
    '</h2><button type="button" class="icon" data-sg="1" aria-label="ماه بعد">' + LEFT + '</button></div><div class="grid">' + html + '</div><button type="button" class="main gap" data-sc>بستن</button></div>';
  box.hidden = false;
}
document.addEventListener('click', function (e) {
  if (e.target.id === 'from-date') {
    var v = latin(e.target.value).split('/').map(Number);
    startSel = (v.length === 3 && toJdn(v[0], v[1], v[2])) || today();
    startView = startSel;
    e.target.blur();
    drawStart();
    return;
  }
  var b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.sg) {
    var mo = shownMonthAt(startView);
    startView = +b.dataset.sg > 0 ? mo.start + mo.len : mo.start - 1; drawStart();
  } else if (b.dataset.sd) {
    startText = numDate(+b.dataset.sd);
    document.getElementById('from-date').value = startText;
    document.getElementById('overlay').hidden = true;
  } else if (b.hasAttribute('data-sc')) document.getElementById('overlay').hidden = true;
});
/* آنچه در فرم نوشته شده پیش از بازسازیِ صفحه نگه داشته می‌شود */
function readStages() {
  dayDraft = [0, 1, 2, 3, 4, 5, 6].map(function (i) { return document.getElementById('wd' + i).value; });
  var hoursIn = document.querySelectorAll('.st-hours'), days = document.querySelectorAll('.st-days');
  document.querySelectorAll('.st-type').forEach(function (t, i) {
    var h = latin(hoursIn[i].value.trim());
    stages[i] = { type: t.value, days: latin(days[i].value.trim()), hours: h === '—' || h === '' ? stages[i].hours : h };
  });
  var from = document.getElementById('from-date');
  if (from) startText = from.value;
}
function applyPlan() {
  readStages();
  var p = state.plan, start = value('from-date').split(/[\/\-.]/).map(Number);
  var blocks = stages.map(function (x) { var work = x.type !== 'rest'; return { work: work, days: +x.days, hours: work ? +x.hours : 0, shift: work ? x.type : 'day' }; });
  var from = start.length === 3 ? toJdn(start[0], start[1], start[2]) : null;
  var ok = blocks.every(function (b) { return b.days >= 1 && b.days <= 366 && Math.floor(b.days) === b.days && (!b.work || (b.hours >= 1 && b.hours <= 24)); }) && blocks.some(function (b) { return b.work; }) && from !== null;
  if (!ok) { alert('روزها، ساعت‌ها یا تاریخ شروع را درست وارد کنید. دست‌کم یک مرحلهٔ کاری لازم است.'); return; }
  var dayHours = {}, wrong = dayDraft.some(function (text, i) {
    var t = latin(text.trim()).replace('٫', '.'), h = Number(t);
    if (!t) return false;
    if (!(h >= 1 && h <= 24)) return true;
    dayHours[i] = h;
    return false;
  });
  if (wrong) { alert('ساعتِ روزهای هفته باید بین ۱ تا ۲۴ باشد یا خالی بماند.'); return; }
  p.dayHours = dayHours;
  p.enabled = true;
  p.blocks = blocks;
  p.startJdn = from;
  p.offWeekdays = [['thursday', 5], ['friday', 6]].filter(function (x) { return document.getElementById(x[0]).checked; }).map(function (x) { return x[1]; });
  p.offOnHolidays = document.getElementById('holidays').checked;
  stages = null; startText = null; dayDraft = null; save(); render();
}
/* یادآوری با تقویم خود گوشی: یک فایل ‎.ics با زنگ در همان ساعت */
function askTime(button) {
  var row = button.closest('.note'), next = row.nextElementSibling;
  if (next && next.className === 'icsrow') { next.remove(); return; }
  var box = document.createElement('div');
  box.className = 'icsrow';
  var i = button.dataset.ics;
  var pill = function (attr, label) { return '<button type="button" class="pill" data-' + attr + '="' + i + '">' + label + '</button>'; };
  var pick = function (name, label, list) { return '<label>' + label + ' <select data-opt="' + name + '">' + list.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select></label>'; };
  var head = function (t) { return '<h3>' + t + '</h3>'; };
  box.innerHTML = '<div class="ics-fields"><label>ساعت یادآوری <input type="time" value="' + (notesOf(selected)[+i].at || '09:00') + '"></label>' +
    pick('repeat', 'تکرار', [['', 'یک بار'], ['DAILY', 'هر روز'], ['WEEKLY', 'هر هفته'], ['MONTHLY', 'هر ماه'], ['YEARLY', 'هر سال']]) + '</div>' +
    /* رایانه: دکمه‌های تقویم گوشی و گوگل نشان داده نمی‌شوند */
    (isPC() ? '' : head('ثبت در تقویم') + '<div class="ics-cals">' + pill('icsgo', '<b>📱</b>تقویم گوشی<small>با فایل</small>') + pill('gcal', '<b>📅</b>تقویم گوگل<small>بدون دانلود</small>') + '</div>') +
    head('زنگ') + (isIOS() ? pill('alclock', '⏰ آلارم ساعت آیفون<small>با برنامهٔ بسته هم زنگ می‌زند · تا ۲۴ ساعت آینده</small>') + clockHelp() + pill('short', '⏰ یادآور آیفون (میان‌بر)') + shortcutHelp() : '') +
    (window.DESKTOP || !/Android|iPhone|iPad/.test(navigator.userAgent) ? '<label>مدت زنگ (ثانیه) <input type="number" data-sec min="1" max="600" value="' + ringSeconds() + '"></label>' : '') +
    pill('alarm', '⏰ زنگ همین برنامه<small>وقتی برنامه باز است</small>') +
    '<details><summary>تنظیمات بیشتر</summary>' +
    pick('before', 'زنگ زودتر', [[0, 'سر وقت'], [5, '۵ دقیقه قبل'], [15, '۱۵ دقیقه قبل'], [30, '۳۰ دقیقه قبل'], [60, '۱ ساعت قبل'], ['other', 'زمانی دیگر…']]) +
    '<p class="soft other-note" hidden><span></span> <button type="button" class="link" data-otheredit>تغییر</button></p>' +
    pill('outlook', 'تقویم Outlook') + '</details><span class="soft icsmsg" role="status"></span>';
  if (isPC()) {
    /* رایانه: «زنگ زودتر» و Outlook از «تنظیمات بیشتر» بیرون می‌آیند تا کنار بقیه بنشینند */
    var more = box.querySelector('details'), alarm = box.querySelector('[data-alarm]');
    box.insertBefore(box.querySelector('[data-opt="before"]').parentNode, alarm);
    box.insertBefore(box.querySelector('.other-note'), alarm);
    box.insertBefore(box.querySelector('[data-outlook]'), alarm.nextSibling);
    more.remove();
  }
  box.querySelector('[data-opt="repeat"]').value = notesOf(selected)[+i].rk || '';
  row.after(box);
  if (GOOGLE_CLIENT_ID) loadGoogle();
}
function icsFile(jdn, text, time, repeat, before) {
  var two = function (n) { return ('0' + n).slice(-2); };
  /* ظهر UTCِ همان روز؛ شمارهٔ روز ژولیوسی ۲۴۴۰۵۸۸ برابر ۱ ژانویهٔ ۱۹۷۰ است */
  var d = new Date((jdn - 2440588) * 86400000 + 43200000);
  var start = d.getUTCFullYear() + two(d.getUTCMonth() + 1) + two(d.getUTCDate()) + 'T' + time.replace(':', '') + '00';
  var clean = text.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  /* خط‌های بلند طبق RFC 5545 شکسته می‌شوند (حداکثر ۷۵ بایت) */
  var fold = function (line) {
    var out = '', size = 0;
    Array.from(line).forEach(function (ch) {
      var n = new Blob([ch]).size;
      if (size + n > 74) { out += '\r\n '; size = 1; }
      out += ch; size += n;
    });
    return out;
  };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Avaye Sepehr//FA', 'BEGIN:VEVENT',
    'UID:' + jdn + '-' + Date.now() + '@avaye-sepehr', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART:' + start, 'DURATION:PT15M', 'SUMMARY:' + clean].concat(repeat ? ['RRULE:FREQ=' + repeat] : [], [
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean, 'TRIGGER:' + (+before ? '-PT' + +before + 'M' : 'PT0S'), 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR']).map(fold).join('\r\n') + '\r\n';
}
/* آیفون و آیپد (آیپدِ تازه خود را Mac معرفی می‌کند) */
function isIOS() { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1); }
function installed() { return navigator.standalone === true || !!(window.matchMedia && matchMedia('(display-mode: standalone)').matches); }
/* «زمانی دیگر»: تاریخ و ساعت تازهٔ یادآوری در صفحه‌ای جدا */
function reminderAt(button, early) {
  var row = button.closest('.icsrow'), time = row.querySelector('input[type=time]').value.slice(0, 5), before = calendarOpt(button, 'before');
  if (before === 'other') return { jdn: +row.dataset.otherDay, time: row.dataset.otherTime, before: 0 };
  if (early || !/^\d\d:\d\d$/.test(time)) return { jdn: selected, time: time, before: +before };
  /* زنگ خود برنامه: دقیقه‌های «زودتر» از ساعت کم می‌شود و اگر لازم شد به روز قبل می‌رود */
  var minutes = +time.slice(0, 2) * 60 + +time.slice(3) - +before, back = minutes < 0 ? 1 : 0, two = function (n) { return ('0' + n).slice(-2); };
  minutes += back * 1440;
  return { jdn: selected - back, time: two(Math.floor(minutes / 60)) + ':' + two(minutes % 60), before: 0 };
}
function openOther(select) {
  var row = select.closest('.icsrow'), day = +row.dataset.otherDay || selected, j = C.d2j(day), first = Math.min(j.jy, C.d2j(today()).jy);
  var list = function (id, from, to, value, text) {
    var h = '';
    for (var v = from; v <= to; v++) h += '<option value="' + v + '"' + (v === value ? ' selected' : '') + '>' + (text ? text(v) : fa(v)) + '</option>';
    return '<select id="' + id + '">' + h + '</select>';
  };
  var page = document.createElement('div');
  page.id = 'otherwhen';
  page.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="زمانی دیگر"><h2>🗓 زمان تازهٔ یادآوری</h2>' +
    '<div class="ow-date"><label>روز' + list('ow-d', 1, 31, j.jd) + '</label><label>ماه' + list('ow-m', 1, 12, j.jm, function (v) { return MONTHS[v - 1]; }) + '</label><label>سال' + list('ow-y', first, first + 5, j.jy) + '</label></div>' +
    '<label>ساعت<input type="time" id="ow-t" value="' + (row.dataset.otherTime || row.querySelector('input[type=time]').value.slice(0, 5)) + '"></label>' +
    '<p class="red" role="alert"></p><button type="button" class="main" id="ow-ok">ثبت زمان</button><button type="button" class="pill" id="ow-no">انصراف</button></div>';
  document.body.appendChild(page);
  var note = row.querySelector('.other-note');
  page.querySelector('#ow-ok').onclick = function () {
    var value = function (id) { return +page.querySelector(id).value; }, y = value('#ow-y'), m = value('#ow-m'), d = value('#ow-d');
    var time = page.querySelector('#ow-t').value.slice(0, 5), error = page.querySelector('.red');
    if (d > C.monthLength(y, m)) return void (error.textContent = 'این ماه چنین روزی ندارد.');
    if (!/^\d\d:\d\d$/.test(time)) return void (error.textContent = 'ساعت را وارد کنید.');
    var jdn = C.j2d(y, m, d), g = C.d2g(jdn);
    if (new Date(g.gy, g.gm - 1, g.gd, +time.slice(0, 2), +time.slice(3)) <= new Date()) return void (error.textContent = 'این زمان گذشته است.');
    row.dataset.otherDay = jdn; row.dataset.otherTime = time;
    note.querySelector('span').textContent = '🗓 ' + WEEK[C.weekday(jdn)] + ' ' + fa(d) + ' ' + MONTHS[m - 1] + ' ' + fa(y) + '، ساعت ' + fa(time) + ' — حالا دکمهٔ زنگ یا تقویم را بزنید.';
    note.hidden = false; page.remove();
  };
  page.querySelector('#ow-no').onclick = function () {
    if (!row.dataset.otherDay) select.value = '0';
    else note.hidden = false; /* زمان قبلی همچنان انتخاب است؛ دیده شود */
    page.remove();
  };
}
document.addEventListener('change', function (e) {
  if (!e.target.matches('.icsrow [data-opt=before]')) return;
  if (e.target.value === 'other') openOther(e.target);
  else e.target.closest('.icsrow').querySelector('.other-note').hidden = true;
});
document.addEventListener('click', function (e) {
  if (e.target.closest('[data-otheredit]')) openOther(e.target.closest('.icsrow').querySelector('[data-opt=before]'));
});
function calendarOpt(button, name) { return button.closest('.icsrow').querySelector('[data-opt="' + name + '"]').value; }
function calendarSaid(button, text) { button.closest('.icsrow').querySelector('.icsmsg').textContent = text; }
/* آیفون: در برنامهٔ نصب‌شده منوی اشتراک‌گذاری، در Safari خودِ فایل تقویم؛ بقیه: دانلود */
function addToCalendar(button) {
  var note = notesOf(selected)[+button.dataset.icsgo], when = reminderAt(button, true), time = when.time;
  if (!note || !/^\d\d:\d\d/.test(time)) return;
  var ics = icsFile(when.jdn, note.t, time.slice(0, 5), calendarOpt(button, 'repeat'), when.before), name = 'avaye-sepehr-reminder.ics';
  var openData = function () {
    window.location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
    calendarSaid(button, 'اگر صفحهٔ تقویم باز نشد، دکمهٔ «تقویم گوگل» را بزنید.');
  };
  if (isIOS()) {
    if (installed() && navigator.share && navigator.canShare && window.File) {
      var file = ['text/calendar', 'text/plain'].map(function (type) { return new File([ics], name, { type: type }); })
        .filter(function (f) { return navigator.canShare({ files: [f] }); })[0];
      if (file) {
        navigator.share({ files: [file] }).then(function () {
          calendarSaid(button, 'اگر رویداد اضافه نشد، دکمهٔ «تقویم گوگل» را بزنید.');
        }).catch(function (e) {
          if (e.name !== 'AbortError') calendarSaid(button, 'اشتراک‌گذاری نشد؛ دکمهٔ «تقویم گوگل» را بزنید.');
        });
        return;
      }
    }
    return openData();
  }
  var link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  link.download = name;
  link.click();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 60000);
  calendarSaid(button, 'فایل ساخته شد. آن را باز کنید و «افزودن» را بزنید.');
}
/* لینک iCloud میان‌بر «زنگ سپهر» را اینجا بگذارید تا کاربران با یک دکمه نصبش کنند */
var SHORTCUT_LINK = '';
/* آیفون منوی فارسی ندارد؛ توضیح فارسی و نام منوها انگلیسی است */
function shortcutHelp() {
  var en = function (t) { return '<bdi dir="ltr"><b>' + t + '</b></bdi>'; };
  var steps = [
    'برنامهٔ ' + en('Shortcuts') + ' را باز کنید و ' + en('+') + ' را بزنید.',
    'نام میان‌بر را دقیقاً «زنگ سپهر» بگذارید (' + en('Rename') + ').',
    en('Add Action') + ' ← ' + en('Split Text') + '؛ ورودی آن ' + en('Shortcut Input') + ' و جداکننده ' + en('New Lines') + '.',
    en('Get Item from List') + ' ← ' + en('First Item') + ' از ' + en('Split Text') + '.',
    en('Get Dates from Input') + ' ← از مورد مرحلهٔ قبل.',
    'دوباره ' + en('Get Item from List') + ' ← ' + en('Last Item') + ' از ' + en('Split Text') + '.',
    en('Add New Reminder') + ' ← متن: مورد مرحلهٔ ۶؛ ' + en('Alert') + ': تاریخِ مرحلهٔ ۵.',
    en('Done') + ' را بزنید. بار اول اگر اجازه خواست، ' + en('Allow') + ' را بزنید.'
  ];
  return '<details><summary>آموزش نصب میان‌بر (فقط یک بار)</summary>' +
    (SHORTCUT_LINK ? '<p><a class="pill" href="' + SHORTCUT_LINK + '">نصب آماده</a> سپس ' + en('Add Shortcut') + ' را بزنید.</p><p>اگر نشد، دستی بسازید:</p>' : '') +
    '<ol><li>' + steps.join('</li><li>') + '</li></ol></details>';
}
/* آیفون: میان‌بر «زنگ سپهر» (یک بار در برنامهٔ Shortcuts ساخته می‌شود) یادآور را می‌سازد. ورودی: خط اول تاریخ و ساعت، خط دوم متن */
function iosShortcut(button) {
  var note = notesOf(selected)[+button.dataset.short], when2 = reminderAt(button), time = when2.time;
  if (!note || !/^\d\d:\d\d/.test(time)) return;
  var when = icsFile(when2.jdn, note.t, time.slice(0, 5)).match(/DTSTART:(\d{8}T\d{4})/)[1].replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/, '$1-$2-$3 $4:$5');
  window.location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent('زنگ سپهر') + '&input=text&text=' + encodeURIComponent(when + '\n' + note.t.replace(/\r?\n/g, ' '));
  calendarSaid(button, 'اگر چیزی باز نشد، اول میان‌بر «زنگ سپهر» را بسازید.');
}
/* آیفون: آلارم واقعی برنامهٔ Clock با میان‌بر «آلارم سپهر». ورودی: خط اول ساعت، خط دوم عنوان.
   Clock فقط ساعت می‌گیرد، پس زمان باید در ۲۴ ساعت آینده باشد وگرنه روزِ اشتباه زنگ می‌زند. */
function clockHelp() {
  var en = function (t) { return '<bdi dir="ltr"><b>' + t + '</b></bdi>'; };
  var steps = [
    'برنامهٔ ' + en('Shortcuts') + ' را باز کنید و ' + en('+') + ' را بزنید.',
    'نام میان‌بر را دقیقاً «آلارم سپهر» بگذارید (' + en('Rename') + ').',
    en('Add Action') + ' ← ' + en('Split Text') + '؛ ورودی آن ' + en('Shortcut Input') + ' و جداکننده ' + en('New Lines') + '.',
    en('Get Item from List') + ' ← ' + en('First Item') + ' از ' + en('Split Text') + '.',
    en('Get Dates from Input') + ' ← از مورد مرحلهٔ قبل.',
    'دوباره ' + en('Get Item from List') + ' ← ' + en('Last Item') + ' از ' + en('Split Text') + '.',
    en('Create Alarm') + ' (برنامهٔ ' + en('Clock') + ') ← ساعت: تاریخِ مرحلهٔ ۵؛ ' + en('Label') + ': مورد مرحلهٔ ۶.',
    en('Done') + ' را بزنید. بار اول اگر اجازه خواست، ' + en('Allow') + ' را بزنید.'
  ];
  return '<details><summary>آموزش میان‌بر «آلارم سپهر» (فقط یک بار)</summary><ol><li>' + steps.join('</li><li>') + '</li></ol>' +
    '<p>صدای آلارم را در برنامهٔ ' + en('Clock') + ' عوض کنید: ' + en('Alarms') + ' ← آلارم ← ' + en('Sound') + '.</p></details>';
}
function iosClock(button) {
  var note = notesOf(selected)[+button.dataset.alclock], when = reminderAt(button), time = when.time;
  if (!note || !/^\d\d:\d\d$/.test(time)) return calendarSaid(button, 'ساعت را وارد کنید.');
  var p = time.split(':'), g = C.d2g(when.jdn), left = new Date(g.gy, g.gm - 1, g.gd, +p[0], +p[1]) - new Date();
  if (left <= 0) return calendarSaid(button, 'این زمان گذشته است؛ ساعت یا روز دیگری انتخاب کنید.');
  if (left > 86400000) return calendarSaid(button, 'آلارم ساعت آیفون تاریخ نمی‌گیرد. برای بیش از ۲۴ ساعت دیگر، «یادآور آیفون» را بزنید.');
  window.location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent('آلارم سپهر') + '&input=text&text=' + encodeURIComponent(time + '\n' + note.t.replace(/[\r\n]+/g, ' '));
  calendarSaid(button, 'در برنامهٔ Clock بررسی کنید که آلارم ' + fa(time) + ' ساخته شده باشد.' + (calendarOpt(button, 'repeat') ? ' این آلارم یک بار است و تکرار ندارد.' : ''));
}
/* ثبت مستقیم در تقویم گوگل. شناسهٔ OAuth (نوع Web application) را بین دو گیومه بگذارید؛
   تا خالی باشد، دکمه صفحهٔ آمادهٔ تقویم گوگل را باز می‌کند. */
var GOOGLE_CLIENT_ID = '';
var googleToken = null, googleUntil = 0;
function loadGoogle() {
  if (document.getElementById('gsi')) return;
  var tag = document.createElement('script');
  tag.id = 'gsi'; tag.src = 'https://accounts.google.com/gsi/client';
  tag.onerror = function () { tag.remove(); };
  document.head.appendChild(tag);
}
function googleSave(button, event) {
  var say = function (text) { calendarSaid(button, text); };
  var done = function (text) { button.disabled = false; say(text); };
  var send = function () {
    say('در حال ثبت…');
    fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
      method: 'POST', headers: { Authorization: 'Bearer ' + googleToken, 'Content-Type': 'application/json' }, body: JSON.stringify(event)
    }).then(function (r) {
      if (r.status === 401) googleToken = null;
      if (!r.ok) throw new Error(r.status);
      say('✅ در تقویم گوگل ثبت شد.');
    }).catch(function (e) { done('ثبت نشد (' + e.message + '). دوباره بزنید.'); });
  };
  button.disabled = true;
  if (googleToken && Date.now() < googleUntil) return send();
  if (!window.google || !google.accounts) { loadGoogle(); return done('اتصال به گوگل آماده نیست؛ چند ثانیه بعد دوباره بزنید.'); }
  google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE_CLIENT_ID, scope: 'https://www.googleapis.com/auth/calendar.events',
    callback: function (r) {
      if (!r.access_token || !google.accounts.oauth2.hasGrantedAllScopes(r, 'https://www.googleapis.com/auth/calendar.events')) return done('اجازهٔ تقویم داده نشد.');
      googleToken = r.access_token; googleUntil = Date.now() + (r.expires_in - 60) * 1000; send();
    },
    error_callback: function () { done('ورود به گوگل کامل نشد.'); }
  }).requestAccessToken({ prompt: '' });
}
/* راه دوم: صفحهٔ آمادهٔ رویداد در تقویم گوگل (اینترنت می‌خواهد) */
function googleCalendar(button) {
  var note = notesOf(selected)[+button.dataset.gcal], when = reminderAt(button, true), time = when.time;
  if (!note || !/^\d\d:\d\d/.test(time)) return;
  var start = icsFile(when.jdn, note.t, time.slice(0, 5)).match(/DTSTART:(\d{8}T\d{6})/)[1];
  var end = new Date(Date.UTC(+start.slice(0, 4), +start.slice(4, 6) - 1, +start.slice(6, 8), +start.slice(9, 11), +start.slice(11, 13) + 15))
    .toISOString().replace(/[-:]|\.\d+Z/g, '');
  if (GOOGLE_CLIENT_ID) {
    var iso = function (v) { return v.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)/, '$1-$2-$3T$4:$5:$6'); };
    var zone = Intl.DateTimeFormat().resolvedOptions().timeZone, repeat = calendarOpt(button, 'repeat');
    var event = { summary: note.t, start: { dateTime: iso(start), timeZone: zone }, end: { dateTime: iso(end), timeZone: zone },
      reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: when.before }] } };
    if (repeat) event.recurrence = ['RRULE:FREQ=' + repeat];
    return googleSave(button, event);
  }
  window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(note.t) + '&dates=' + start + '/' + end + (calendarOpt(button, 'repeat') ? '&recur=' + encodeURIComponent('RRULE:FREQ=' + calendarOpt(button, 'repeat')) : ''), '_blank', 'noopener');
}

/* زنگ داخلی: تا وقتی برنامه یا زبانهٔ آن باز است کار می‌کند. ساعت و تاریخ، ساعتِ همین دستگاه است. */
var audio = null;
function unlockSound() {
  var A = window.AudioContext || window.webkitAudioContext;
  if (A && !audio) audio = new A();
  if (audio && audio.state === 'suspended') audio.resume();
}
document.addEventListener('pointerdown', function () {
  if (Object.keys(state.notes).some(function (k) { return notesOf(k).some(function (n) { return n.at && !n.rang; }); }) || (window.Shared && Shared.armed())) unlockSound();
});
function ringSeconds() {
  var v = 0;
  try { v = +localStorage.getItem('avaye-ringsec'); } catch (e) { /* ذخیره در دسترس نیست */ }
  return v >= 1 && v <= 600 ? v : 60;
}
/* همهٔ بوق‌ها از پیش زمان‌بندی می‌شوند تا کند شدن زبانهٔ پنهان مدت زنگ را به هم نزند */
var bell = null;
function silence() { if (window.DeskQuiet) window.DeskQuiet(); if (bell) { bell.disconnect(); bell = null; } }
function playBell(seconds) {
  silence();
  if (!audio) return;
  audio.resume();
  bell = audio.createGain(); bell.connect(audio.destination);
  for (var t = 0; t < seconds; t += 0.25) {
    if (Math.round(t * 4) % 6 > 2) continue; /* سه بوق و مکث */
    var o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t;
    o.frequency.value = 880; g.gain.setValueAtTime(0.25, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.2);
    o.connect(g); g.connect(bell); o.start(at); o.stop(at + 0.2);
  }
}
/* پنجرهٔ کوچکِ همیشه‌رو (Chrome و Edge دسکتاپ): روی برنامه‌های دیگر می‌ماند و تایپ را قطع نمی‌کند */
var floating = null;
function floatShow(title, text, ringingNow) {
  if (!floating || floating.closed) return;
  var doc = floating.document, body = doc.body;
  body.textContent = ''; body.dir = 'rtl';
  body.style.cssText = 'margin:0;padding:12px;height:100vh;box-sizing:border-box;text-align:center;font:16px Tahoma,sans-serif;color:#fff;background:' + (ringingNow ? '#c62828' : '#4a3f8f');
  [['h3', title], ['p', text]].forEach(function (x) { var el = doc.createElement(x[0]); el.textContent = x[1]; body.appendChild(el); });
  if (ringingNow) {
    var stop = doc.createElement('button'); stop.textContent = 'خاموش'; stop.style.cssText = 'font:inherit;padding:8px 32px';
    stop.onclick = silence; /* فقط صدا؛ انتخاب وضعیت در خود برنامه */ body.appendChild(stop);
  }
}
function floatOpen(text) {
  var pip = window.documentPictureInPicture;
  if (!pip) return;
  var ready = function () { floatShow('⏰ زنگ آماده است', text + ' — این پنجره را نبندید', false); };
  if (floating && !floating.closed) return ready();
  pip.requestWindow({ width: 300, height: 180 }).then(function (w) { floating = w; ready(); }).catch(function () { toast('پنجرهٔ همیشه‌رو باز نشد.'); });
}
function setAlarm(button) {
  var note = notesOf(selected)[+button.dataset.alarm], when = reminderAt(button), time = when.time;
  if (!note || !/^\d\d:\d\d$/.test(time)) return;
  var sec = button.closest('.icsrow').querySelector('[data-sec]');
  if (sec) { try { localStorage.setItem('avaye-ringsec', Math.min(600, Math.max(1, Math.round(+sec.value) || 60))); } catch (e) { /* ذخیره نشد */ } }
  var p = time.split(':'), g = C.d2g(when.jdn);
  var rk = calendarOpt(button, 'repeat'), jdn = when.jdn, anc = C.d2j(jdn).jd;
  var past = function (k) { var d = C.d2g(k); return new Date(d.gy, d.gm - 1, d.gd, +p[0], +p[1]) <= new Date(); };
  if (rk) while (past(jdn)) jdn = nextRepeat(jdn, rk, anc); /* تکراری: از نوبت بعد شروع می‌شود */
  else if (past(jdn)) return calendarSaid(button, 'این زمان گذشته است؛ ساعت یا روز دیگری انتخاب کنید.');
  if (button.closest('#overlay')) document.getElementById('overlay').hidden = true;
  if (rk) { note.rk = rk; note.anc = anc; } else { delete note.rk; delete note.anc; }
  note.at = time; delete note.rang; if (jdn === selected) delete note.on; else note.on = jdn; note.done = false; save(); unlockSound();
  floatOpen(time + ' — ' + note.t);
  if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
  render();
  toast('زنگ تنظیم شد. تا زمان زنگ، برنامه را باز نگه دارید.');
}
function checkAlarms() {
  var now = new Date(), due = [];
  var jdn = C.g2d(now.getFullYear(), now.getMonth() + 1, now.getDate());
  Object.keys(state.notes).forEach(function (key) {
    notesOf(key).forEach(function (n) {
      var k = n.on || +key; /* روز زنگ می‌تواند با روز یادداشت فرق کند */
      if (!n.at || n.rang || n.done) return;
      /* برنامه چند روز بسته بوده: نوبت‌های قدیمیِ تکراری بی‌صدا رد می‌شوند */
      var moved = false;
      while (n.rk && k < jdn - 1) { k = nextRepeat(k, n.rk, n.anc); n.on = k; moved = true; }
      if (moved) save();
      if (n.pre && n.preOn !== k) {
        var q = n.at.split(':'), g = C.d2g(k), main = new Date(g.gy, g.gm - 1, g.gd, +q[0], +q[1]);
        if (now < main && now >= main - n.pre * 60000) { n.preOn = k; save(); due.push({ at: n.at, t: 'پیش‌آگهی: ' + n.t, kind: 'note', ref: [key, n.t, n.at] }); }
      }
      if (k !== jdn && k !== jdn - 1) return;
      var p = n.at.split(':'), at = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (jdn - k), +p[0], +p[1]);
      if (at <= now) { if (n.rk) n.on = nextRepeat(k, n.rk, n.anc); else n.rang = true; due.push({ at: n.at, t: n.t, kind: 'note', ref: [key, n.t, n.at] }); }
    });
  });
  if (due.length) { save(); ring(due); }
}
/* وضعیت زنگ برای همین کاربر و همین دستگاه: انجام شد / تعویق / انتظار */
window.AlarmDone = window.AlarmDone || {};
window.AlarmDone.note = function (ref) {
  notesOf(ref[0]).forEach(function (n) { if (n.t === ref[1] && n.at === ref[2] && !n.rk) n.done = true; });
  save(); render();
};
var mineStore = {};
try { mineStore = JSON.parse(localStorage.getItem('avaye-mine')) || {}; } catch (e) { /* ذخیره در دسترس نیست */ }
function mineKeep() { try { localStorage.setItem('avaye-mine', JSON.stringify(mineStore)); } catch (e) { /* ذخیره نشد */ } }
window.AlarmMine = function (kind, ref) { var m = mineStore[kind + ':' + JSON.stringify(ref)]; return m ? m.s : ''; };
function clock(ts) { return new Date(ts).toLocaleString('fa-IR', { weekday: 'short', hour: '2-digit', minute: '2-digit' }); }
function choose(n, state, minutes) {
  var key = n.kind + ':' + JSON.stringify(n.ref), at = minutes ? Date.now() + minutes * 60000 : 0;
  mineStore[key] = { s: state, at: at, n: n }; mineKeep();
  if (state === 'done' && window.AlarmDone[n.kind]) window.AlarmDone[n.kind](n.ref);
  if (state === 'snooze') toast('یادآوری بعدی: ' + clock(at));
  waitingBox();
}
function choices(n, after) {
  var row = document.createElement('div'); row.className = 'al-row';
  [['✓ انجام شد', 'done'], ['۱۰ دقیقه بعد', 'snooze', 10], ['۱ ساعت بعد', 'snooze', 60], ['فردا', 'snooze', 1440], ['⏸ انتظار', 'wait']].forEach(function (x) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = x[0]; b.className = 'al-' + x[1];
    b.onclick = function () { choose(n, x[1], x[2]); if (after) after(); };
    row.appendChild(b);
  });
  return row;
}
/* کادر همیشگی: «انتظار» قرمز و بی‌صدا؛ «تعویق» با زمان تازه */
function waitingBox() {
  var keys = Object.keys(mineStore).filter(function (k) { return mineStore[k].s !== 'done'; });
  var box = document.getElementById('al-wait');
  if (box) box.remove();
  if (!keys.length) return;
  box = document.createElement('details'); box.id = 'al-wait'; box.dir = 'rtl'; box.open = true;
  var head = document.createElement('summary'); head.textContent = '🔴 یادآوری‌های در انتظار و تعویق (' + keys.length + ')'; box.appendChild(head);
  keys.forEach(function (k) {
    var m = mineStore[k], item = document.createElement('div'), title = document.createElement('b');
    item.className = m.s === 'wait' ? 'al-item al-red' : 'al-item';
    title.textContent = m.n.t + (m.s === 'wait' ? ' — در انتظار' : ' — یادآوری بعدی: ' + clock(m.at));
    item.appendChild(title); item.appendChild(choices(m.n)); box.appendChild(item);
  });
  document.body.appendChild(box);
}
function snoozed() {
  var list = [];
  Object.keys(mineStore).forEach(function (k) {
    var m = mineStore[k];
    if (m.s === 'snooze' && m.at <= Date.now()) { list.push(m.n); delete mineStore[k]; }
  });
  if (list.length) { mineKeep(); waitingBox(); ring(list); }
}
setInterval(snoozed, 5000);
var alStyle = document.createElement('style');
alStyle.textContent = '.al-row{display:flex;flex-wrap:wrap;gap:6px;justify-content:center;margin:6px 0}.al-row button{font:inherit;font-size:13px;padding:7px 12px;border:0;border-radius:8px;background:#e9e7f5;color:#222;cursor:pointer}.al-row .al-done{background:#1b7f46;color:#fff}.al-row .al-wait{background:#c62828;color:#fff}#al-wait{position:fixed;left:10px;bottom:90px;z-index:900;width:min(360px,calc(100vw - 20px));max-height:45vh;overflow:auto;background:#fff;color:#222;border:2px solid #c62828;border-radius:12px;padding:8px 10px;box-shadow:0 6px 24px #0004}#al-wait summary{cursor:pointer;font-weight:700;color:#c62828}.al-item{padding:8px;margin-top:6px;border-radius:8px;background:#f3f2f8}.al-red{background:#c62828;color:#fff}';
document.head.appendChild(alStyle);
setTimeout(waitingBox, 0);
function ring(list) {
  var box = document.getElementById('alarmbox');
  if (!box) {
    box = document.createElement('div'); box.id = 'alarmbox'; box.setAttribute('role', 'alertdialog');
    box.innerHTML = '<div><h2>⏰ یادآوری</h2><div class="list"></div></div>';
    document.body.appendChild(box);
  }
  list.forEach(function (n) {
    var line = document.createElement('div'), title = document.createElement('p');
    n.kind = n.kind || 'other'; n.ref = n.ref || n.t;
    title.textContent = n.at + ' — ' + n.t; line.appendChild(title);
    line.appendChild(choices(n, function () { line.remove(); if (!box.querySelector('.list').children.length) stopAlarm(); }));
    box.querySelector('.list').appendChild(line);
    try {
      if (window.Notification && Notification.permission === 'granted') {
        var options = { body: n.t, icon: 'icons/sepehr-180.png' };
        if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(function (r) { r.showNotification('یادآوری', options); });
        else new Notification('یادآوری', options);
      }
    } catch (e) { /* اعلان در دسترس نیست */ }
  });
  (window.DeskRing || playBell)(ringSeconds());
  floatShow('⏰ یادآوری', list.map(function (n) { return n.at + ' — ' + n.t; }).join('، '), true);
}
function stopAlarm() {
  silence();
  if (floating && !floating.closed) floating.close();
  var box = document.getElementById('alarmbox');
  if (box) box.remove();
}
/* زمان‌سنج در Worker: در زبانهٔ پنهان کند نمی‌شود */
try { new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},1000)']))).onmessage = checkAlarms; }
catch (e) { setInterval(checkAlarms, 10000); }
setTimeout(checkAlarms, 1000);
window.AppRing = ring;
/* منوی «یادآوری‌ها»: همه / شخصی / اشتراکی */
var remTab = 'all';
function personalList() {
  var out = [];
  Object.keys(state.notes).forEach(function (key) {
    notesOf(key).forEach(function (n) { out.push({ t: n.t, jdn: +(n.on || key), at: n.at || '', done: !!n.done, from: 'شخصی', note: n, key: key }); });
  });
  return out;
}
var remMine = [];
var remWhen = '', remQ = '', remLast = '', remDoneOpen = false, remShared = [];
var REM_MONTHS = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
/* «یادآور جدید»: اول شخصی یا اشتراکی */
function remAsk(date) {
  var groups = [];
  (window.LAN_MODE ? ['Lan'] : ['Shared', 'Lan']).forEach(function (kind) {
    var x = window[kind];
    if (x && x.spaces) x.spaces().forEach(function (g) { groups.push({ kind: kind, id: g.id, name: g.name + (kind === 'Lan' && !window.LAN_MODE ? ' (شبکهٔ داخلی)' : '') }); });
  });
  if (!groups.length) groups.push({ kind: window.LAN_MODE ? 'Lan' : 'Shared', id: '', name: '' });
  var box = document.createElement('div');
  box.id = 'rem-form'; box.dir = 'rtl'; box.className = 'rf-ask';
  box.innerHTML = '<div class="rf-card" role="dialog" aria-modal="true" aria-label="نوع یادآور"><h2>یادآور جدید کجا ثبت شود؟</h2>' +
    '<button type="button" data-kind="mine">👤 شخصی<small>فقط خودم می‌بینم</small></button>' +
    groups.map(function (g, i) { return '<button type="button" data-kind="' + i + '">👥 اشتراکی' + (g.name ? ' · ' + esc(g.name) : '') + '<small>' + (g.id ? 'همهٔ اعضای گروه می‌بینند' : 'ساخت گروه یا پیوستن به آن') + '</small></button>'; }).join('') +
    '<button type="button" data-kind="cancel">انصراف</button></div>';
  box.addEventListener('click', function (e) {
    var b = e.target.closest('[data-kind]');
    if (!b && e.target !== box) return;
    e.stopPropagation();
    var k = b ? b.dataset.kind : 'cancel';
    box.remove();
    if (k === 'mine') return remForm(null, null, date);
    if (k !== 'cancel') { remClose(); window[groups[+k].kind].add(groups[+k].id, date); }
  });
  document.body.appendChild(box);
  remPlace();
}

/* فرم ثبت و ویرایش یادآور شخصی */
function remForm(note, key, date) {
  var old = document.getElementById('rem-form');
  if (old) old.remove();
  var day = note ? note.on || +key : date || Math.max(selected, today()), j = C.d2j(day), n = note || {};
  var pick = { pre: n.pre || 0, rk: n.rk || '' }, items = (n.items || []).map(function (x) { return { t: x.t, done: x.done }; });
  var range = function (a, b, sel, text) { var h = ''; for (var v = a; v <= b; v++) h += '<option value="' + v + '"' + (v === sel ? ' selected' : '') + '>' + (text ? text(v) : fa(v)) + '</option>'; return h; };
  var chips = function (name, list) { return list.map(function (x) { return '<button type="button" data-' + name + '="' + x[0] + '" aria-pressed="' + (String(pick[name]) === String(x[0])) + '">' + x[1] + '</button>'; }).join(''); };
  var pres = [[0, 'سر وقت'], [15, '۱۵ دقیقه'], [30, '۳۰ دقیقه'], [60, '۱ ساعت'], [1440, '۱ روز']];
  if (pick.pre && !pres.some(function (x) { return x[0] === pick.pre; })) pres.push([pick.pre, fa(pick.pre) + ' دقیقه']);
  var box = document.createElement('div');
  box.id = 'rem-form'; box.dir = 'rtl'; box.className = window.DESKTOP ? 'rf-pc' : 'm';
  box.innerHTML = '<div class="rf-in"><header><button type="button" data-rf="close" aria-label="بستن">✕</button><h2>' + (note ? 'ویرایش یادآور' : 'یادآور جدید') + '</h2></header>' +
    '<section class="rf-main"><div class="rf-line"><input id="rf-title" maxlength="200" placeholder="عنوان" aria-label="عنوان">' + '</div>' +
    '<div class="rf-line"><input id="rf-item" maxlength="100" placeholder="' + (window.DESKTOP ? 'موارد افزودنی' : 'مورد چک‌لیست (اختیاری)') + '" aria-label="مورد">' + '<button type="button" data-rf="add">افزودن</button></div><ul id="rf-items"></ul>' +
    '<div class="rf-date"><select id="rf-d" aria-label="روز">' + range(1, 31, j.jd) + '</select><select id="rf-m" aria-label="ماه">' + range(1, 12, j.jm, function (v) { return REM_MONTHS[v - 1]; }) + '</select><select id="rf-y" aria-label="سال">' + range(Math.min(j.jy, C.d2j(today()).jy), C.d2j(today()).jy + 5, j.jy) + '</select></div>' +
    '<label class="rf-time">ساعت <input type="time" id="rf-at"></label></section>' +
    '<div class="rf-side"><section><h3>اطلاع قبل از موعد</h3><div class="rf-chips" id="rf-pre">' + chips('pre', pres) + '</div><p id="rf-hint">برای اطلاع قبل از موعد، اول ساعت را انتخاب کنید.</p></section>' +
    '<section><h3>تکرار</h3><div class="rf-chips">' + chips('rk', [['', 'بدون تکرار']].concat(Object.keys(REPEAT_NAMES).map(function (k) { return [k, REPEAT_NAMES[k]]; }))) + '</div></section></div>' +
    '<footer><p id="rf-error" role="alert"></p><button type="button" data-rf="save">ذخیرهٔ یادآور</button></footer></div>';
  document.body.appendChild(box);
  remPlace();
  var $ = function (id) { return document.getElementById(id); };
  $('rf-title').value = n.t || ''; $('rf-at').value = n.at || '';
  var draw = function () { $('rf-items').innerHTML = items.map(function (x, i) { return '<li><span>' + esc(x.t) + '</span><button type="button" data-drop="' + i + '" aria-label="حذف مورد">✕</button></li>'; }).join(''); };
  var add = function () { var v = $('rf-item').value.trim(); if (v) items.push({ t: v, done: false }); $('rf-item').value = ''; draw(); };
  var timed = function () { var on = !!$('rf-at').value; $('rf-pre').querySelectorAll('button').forEach(function (b) { b.disabled = !on; }); $('rf-hint').hidden = on; };
  var store = function () {
    add();
    var title = $('rf-title').value.trim(), at = $('rf-at').value, jy = +$('rf-y').value, jm = +$('rf-m').value, jd = +$('rf-d').value;
    var fail = function (m) { $('rf-error').textContent = m; };
    if (!title) return fail('عنوان را بنویسید.');
    var jdn = C.j2d(jy, jm, jd);
    if (C.d2j(jdn).jm !== jm) return fail('این روز در آن ماه نیست.');
    var moved = !note || jdn !== day || at !== (n.at || '') || pick.rk !== (n.rk || '');
    if (moved && at && !pick.rk) {
      var p = at.split(':'), g = C.d2g(jdn);
      if (new Date(g.gy, g.gm - 1, g.gd, +p[0], +p[1]) <= new Date()) return fail('این زمان گذشته است.');
    }
    var x = note || { done: false };
    x.t = title;
    if (items.length) x.items = items; else delete x.items;
    if (moved || pick.pre !== (n.pre || 0)) delete x.preOn;
    if (at && pick.pre) x.pre = pick.pre; else delete x.pre;
    if (moved) {
      if (note) remRemove(note, key);
      delete x.on; delete x.rang; delete x.rk; delete x.anc; x.done = false;
      if (at) x.at = at; else delete x.at;
      if (pick.rk && at) { x.rk = pick.rk; x.anc = C.d2j(jdn).jd; }
      (state.notes[jdn] = notesOf(jdn)).push(x);
    }
    save(); unlockSound();
    if (at && window.Notification && Notification.permission === 'default') Notification.requestPermission();
    box.remove(); render(); remDraw();
    if (!document.getElementById('rem-page')) toast('یادآوری ثبت شد.');
  };
  box.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var d = b.dataset;
    if (d.rf === 'close') return box.remove();
    if (d.rf === 'add') return add();
    if (d.rf === 'save') return store();
    if (d.drop) { items.splice(+d.drop, 1); return draw(); }
    ['pre', 'rk'].forEach(function (name) {
      if (d[name] === undefined) return;
      pick[name] = name === 'pre' ? +d[name] : d[name];
      b.parentNode.querySelectorAll('button').forEach(function (o) { o.setAttribute('aria-pressed', o === b); });
    });
    if (pick.rk && !$('rf-at').value) $('rf-error').textContent = 'برای تکرار، ساعت را هم انتخاب کنید.';
  });
  box.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'rf-item') { e.preventDefault(); add(); } });
  $('rf-at').addEventListener('input', timed);
  draw(); timed();
  if (date) $('rf-title').focus();
}
function remRemove(note, key) {
  var list = notesOf(key), i = list.indexOf(note);
  if (i >= 0) list.splice(i, 1);
  if (!list.length) delete state.notes[key];
}
var remOpen = null;
function remFilter(page) {
  var q = remQ.trim();
  page.querySelectorAll('.rem-item').forEach(function (r) { r.hidden = r.textContent.indexOf(q) < 0; });
  page.querySelectorAll('.rem-group').forEach(function (g) { g.hidden = !g.querySelector('.rem-item:not([hidden])'); });
}
/* دسکتاپ: ستون منوی برنامه سر جایش می‌ماند؛ صفحه فقط کنار آن باز می‌شود */
function remPlace() {
  var nav = document.getElementById('tabs'), page = document.getElementById('rem-page');
  if (!nav || !page) return;
  if (!window.DESKTOP) { /* موبایل: منوی پایین برنامه دیده می‌شود */
    /* در «نمایش دسکتاپ» صفحه بزرگ‌نمایی شده است (--dz) */
    var zoom = +document.documentElement.style.getPropertyValue('--dz') || 1, gap = Math.max(0, window.innerHeight - nav.getBoundingClientRect().top) / zoom;
    nav.style.zIndex = 805; page.style.paddingBottom = gap + 'px'; page.style.setProperty('--fab', (gap + 14) + 'px');
    nav.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.hasAttribute('data-rem-nav')); });
    return;
  }
  var space = (window.innerWidth - nav.getBoundingClientRect().left + 8) + 'px', form = document.getElementById('rem-form');
  page.style.right = space;
  if (form) form.style.right = space;
  nav.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.hasAttribute('data-rem-nav')); });
}
function remClose() {
  ['rem-page', 'rem-form'].forEach(function (id) { var x = document.getElementById(id); if (x) x.remove(); });
  var nav = document.getElementById('tabs');
  if (nav) nav.style.zIndex = '';
  render();
}
window.addEventListener('resize', function () { setTimeout(remDraw, 100); });
document.addEventListener('click', function (e) {
  var b = e.target.closest('#tabs button');
  if (b && !b.hasAttribute('data-rem-nav') && document.getElementById('rem-page')) remClose();
}, true);
function remDraw() {
  var page = document.getElementById('rem-page');
  if (!page) return;
  page.classList.toggle('wide', !!window.DESKTOP && window.innerWidth >= 900);
  page.classList.toggle('m', !window.DESKTOP);
  remPlace();
  var d = new Date(), now = C.g2d(d.getFullYear(), d.getMonth() + 1, d.getDate());
  var mine = personalList(), shared = [];
  [window.Shared, window.Lan].forEach(function (x) { if (x && x.list) shared = shared.concat(x.list()); });
  mine.forEach(function (i, n) { i.mine = true; i.idx = n; });
  shared.forEach(function (i, n) { i.idx = n; });
  remMine = mine; remShared = shared;
  var sets = { all: mine.concat(shared), mine: mine, shared: shared };
  var list = sets[remTab].slice().sort(function (a, b) { return (a.jdn || 9e9) - (b.jdn || 9e9) || a.at.localeCompare(b.at); });
  var kind = function (i) { return i.done ? 'done' : i.wait ? 'wait' : i.jdn === null ? 'none' : i.jdn < now ? 'late' : i.jdn === now ? 'today' : 'next'; };
  var of = function (k) { return list.filter(function (i) { return kind(i) === k; }); };
  var card = function (i) {
    var j = i.jdn === null ? null : C.d2j(i.jdn), gap = j ? i.jdn - now : 0;
    var rel = !j ? 'بدون تاریخ' : gap === 0 ? 'امروز' : gap === 1 ? 'فردا' : gap === -1 ? 'دیروز' : fa(Math.abs(gap)) + (gap < 0 ? ' روز پیش' : ' روز دیگر');
    var when = j ? fa(j.jd) + ' ' + REM_MONTHS[j.jm - 1] : rel;
    if (j && Math.abs(gap) > 1 && !i.done) when += ' (' + rel + ')';
    else if (j && Math.abs(gap) <= 1) when = rel;
    var check = i.mine ? '<button type="button" class="rem-check" data-check="' + i.idx + '" aria-pressed="' + i.done + '" aria-label="' + (i.done ? 'برگرداندن به انجام‌نشده' : 'انجام شد') + '">' + (i.done ? '✓' : '') + '</button>'
      : '<button type="button" class="rem-check" data-sa="tick" data-s="' + i.idx + '" aria-pressed="' + !!(i.done || i.wait) + '" aria-label="' + (i.done || i.wait ? 'برگرداندن به انجام‌نشده' : 'انجام شد') + '"' + (i.canTick ? '' : ' disabled') + '>' + (i.done ? '✓' : i.wait ? '⏳' : '') + '</button>';
    var act = function (name, label) { return '<button type="button" data-sa="' + name + '" data-s="' + i.idx + '">' + label + '</button>'; };
    var info = i.mine ? '' : '👤 ثبت‌کننده: ' + esc(i.by) + ' · برای ' + esc(i.to || 'همه') + (i.loc ? ' · ' + esc(i.loc) : '');
    var sub = (i.mine ? i.note.items : i.parts) || [];
    var extra = i.mine ? '<div class="rem-more">' + sub.map(function (x, k) { return '<button type="button" data-item="' + i.idx + ':' + k + '">' + (x.done ? '☑ ' : '☐ ') + esc(x.t) + '</button>'; }).join('') +
      '<span><button type="button" data-edit="' + i.idx + '">✎ ویرایش</button><button type="button" data-ring="' + i.idx + '">🔔 زنگ و تقویم</button><button type="button" data-del="' + i.idx + '">🗑 حذف</button></span></div>'
      : '<div class="rem-more"><small>' + info + '</small>' + sub.map(function (x, k) { return '<button type="button" data-sa="part" data-s="' + i.idx + '" data-p="' + k + '"' + (i.canPart ? '' : ' disabled') + '>' + (x.done ? '☑ ' : '☐ ') + esc(x.t) + '</button>'; }).join('') +
        '<span>' + (i.canEdit ? act('edit', '✎ ویرایش') : '') + (i.canDelete ? act('del', '🗑 حذف') : '') + '</span>' + (i.canEdit ? '' : '<small>فقط نویسنده می‌تواند ویرایش کند</small>') + '</div>';
    if (i.wait) extra = '<div class="rem-appr"><small>⏳ انجام شد؛ در انتظار تأیید ثبت‌کننده یا مدیر</small>' + (i.canApprove ? act('approve', '✓ تأیید') + act('reject', '✗ عدم تأیید') : '') + '</div>' + extra;
    return '<article data-i="' + (i.mine ? i.idx : '') + '" data-k="' + (i.mine ? '' : esc(i.key)) + '" class="rem-item' + ((i.mine ? i.note === remOpen : i.key === remOpen) ? ' rem-full' : '') + ' rem-' + (!j || i.jdn > now ? 'next' : i.jdn === now ? 'today' : 'late') + (i.done ? ' rem-done' : '') + '">' + check +
      '<div class="rem-body"><b>' + (i.high ? '❗ ' : '') + esc(i.t) + '</b>' + '<small>' + when + (i.at ? ' · ' + fa(i.at) : '') + (sub.length ? ' · ☑ ' + fa(sub.filter(function (x) { return x.done; }).length) + '/' + fa(sub.length) : '') + (i.mine ? '' : ' · ' + esc(i.from) + ' · 👤 ' + esc(i.by)) + '</small>' + '</div>' +
      '<span class="rem-src">' + (i.mine ? 'شخصی' : esc(i.from) + ' · ' + esc(i.by)) + '</span><small class="rem-when">' + when + (i.at ? ' · ' + fa(i.at) : '') + (sub.length ? ' · ☑ ' + fa(sub.filter(function (x) { return x.done; }).length) + '/' + fa(sub.length) : '') + '</small>' + extra + '</article>';
  };
  var groups = [['wait', 'در انتظار تأیید'], ['today', 'امروز'], ['late', 'عقب‌افتاده'], ['next', 'پیش رو'], ['none', 'بدون تاریخ']]
    .filter(function (g) { return !remWhen || remWhen === g[0]; })
    .map(function (g) { var x = of(g[0]); return x.length ? '<section class="rem-group"><h3>' + g[1] + '</h3><div class="rem-cols"><span></span><span>عنوان</span><span>دسته</span><span>زمان</span></div><div class="rem-grid">' + x.map(card).join('') + '</div></section>' : ''; }).join('');
  var done = of('done').reverse();
  var doneOnly = remWhen === 'done';
  var shownDone = !remWhen || doneOnly ? done : [];
  var html = '<div class="rem-in"><aside class="rem-side"><header class="rem-head"><div><h2>یادآوری‌ها</h2><p>' + esc(fa(C.d2j(now).jd) + ' ' + REM_MONTHS[C.d2j(now).jm - 1] + ' ' + fa(C.d2j(now).jy)) + '</p></div><div class="rem-actions"><button type="button" class="rem-new" data-new>＋ یادآور جدید</button><button type="button" data-rem="close" aria-label="بستن">✕</button></div></header>' +
    '<div class="rem-tabs">' + [['all', 'همه'], ['mine', 'شخصی'], ['shared', 'اشتراکی']].map(function (x) { return '<button type="button" data-rem="' + x[0] + '"' + (remTab === x[0] ? ' class="on"' : '') + '>' + x[1] + ' <em>' + fa(sets[x[0]].filter(function (i) { return !i.done; }).length) + '</em></button>'; }).join('') + '</div>' +
    '<div class="rem-stats"><button type="button" data-when="" class="rem-all" aria-pressed="' + !remWhen + '"><strong>' + fa(list.length - done.length) + '</strong><span>همهٔ باز</span></button>' + [['late', 'عقب‌افتاده'], ['today', 'امروز'], ['next', 'پیش رو'], ['wait', 'منتظر تأیید'], ['done', 'انجام‌شده']].map(function (x) { return '<button type="button" data-when="' + x[0] + '" aria-pressed="' + (remWhen === x[0]) + '" class="rem-' + (x[0] === 'done' ? 'ok' : x[0]) + '"><strong>' + fa(of(x[0]).length) + '</strong><span>' + x[1] + '</span></button>'; }).join('') + '</div>' +
    '</aside><div class="rem-main"><input type="search" class="rem-search" placeholder="جست‌وجو در یادآوری‌ها" aria-label="جست‌وجو">' +
    (groups || (shownDone.length ? '' : '<p class="rem-empty">' + (remWhen ? 'در این بخش موردی نیست. دوباره روی همان عدد بزنید تا همه را ببینید.' : 'هنوز یادآوری ندارید. با «یادآور جدید» یکی ثبت کنید.') + '</p>')) +
    (shownDone.length ? '<details class="rem-group"' + (remDoneOpen || doneOnly ? ' open' : '') + '><summary>انجام‌شده‌ها (' + fa(done.length) + ')</summary><div class="rem-grid">' + shownDone.map(card).join('') + '</div></details>' : '') + '</div></div>';
  if (html === remLast && page.firstChild) return;
  var typing = document.activeElement && document.activeElement.className === 'rem-search';
  page.innerHTML = remLast = html;
  var input = page.querySelector('.rem-search');
  input.value = remQ;
  if (typing) input.focus();
  var details = page.querySelector('details');
  if (details && !doneOnly) details.addEventListener('toggle', function () { remDoneOpen = details.open; });
  remFilter(page);
}
(function () {
  var nav = document.getElementById('tabs');
  if (!nav) return;
  var button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('data-rem-nav', '');
  button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" stroke-linecap="round"/></svg><span>یادآوری‌ها</span>';
  nav.insertBefore(button, nav.querySelector('[data-tab="prayer"]')); /* کنار تقویم تا در موبایل دیده شود */
  button.addEventListener('click', function () {
    var page = document.getElementById('rem-page');
    if (!page) {
      page = document.createElement('div'); page.id = 'rem-page'; page.dir = 'rtl';
      page.addEventListener('click', function (e) {
        var sa = e.target.closest('[data-sa]');
        if (sa) {
          var it2 = remShared[+sa.dataset.s], name = sa.dataset.sa;
          if (!it2) return;
          if (name === 'tick') it2.tick(!(it2.done || it2.wait));
          else if (name === 'part') { var p = it2.parts[+sa.dataset.p]; it2.part(p.id, !p.done); }
          else if (name === 'approve' || name === 'reject') it2.approve(name === 'approve');
          else if (name === 'edit') { remClose(); return it2.edit(); }
          else if (!sa.dataset.sure) { sa.dataset.sure = '1'; sa.textContent = 'برای حذف از همهٔ اعضا دوباره بزنید'; return; }
          else it2.remove();
          return remDraw();
        }
        var w = e.target.closest('[data-when]');
        if (w) { remWhen = remWhen === w.dataset.when ? '' : w.dataset.when; return remDraw(); }
        var c = e.target.closest('[data-check]');
        if (c) { var note = remMine[+c.dataset.check].note; note.done = !note.done; save(); render(); return remDraw(); }
        if (e.target.closest('[data-new]')) return remAsk();
        var it = e.target.closest('[data-item]');
        if (it) { var at = it.dataset.item.split(':'), x = remMine[+at[0]].note.items[+at[1]]; x.done = !x.done; save(); return remDraw(); }
        var ed = e.target.closest('[data-edit]');
        if (ed) { var m = remMine[+ed.dataset.edit]; return remForm(m.note, m.key); }
        var ring = e.target.closest('[data-ring]');
        if (ring) {
          var r = remMine[+ring.dataset.ring], n = notesOf(r.key).indexOf(r.note);
          selected = +r.key; render();
          sheet(esc(r.t), '<div class="note"><span>' + esc(r.t) + '</span><button type="button" data-ics="' + n + '" aria-label="تنظیم زنگ">🔔</button></div>');
          document.getElementById('overlay').style.zIndex = 820;
          var open = document.querySelector('#overlay [data-ics="' + n + '"]');
          if (open) askTime(open);
          return;
        }
        var del = e.target.closest('[data-del]');
        if (del) {
          if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'برای حذف دوباره بزنید'; return; }
          var gone = remMine[+del.dataset.del]; remRemove(gone.note, gone.key); save(); render(); return remDraw();
        }
        var row = e.target.closest('.rem-item');
        if (row) { var open = row.classList.toggle('rem-full'); remOpen = !open ? null : row.dataset.i !== '' ? remMine[+row.dataset.i].note : row.dataset.k; return; }
        var b = e.target.closest('[data-rem]');
        if (!b) return;
        if (b.dataset.rem === 'close') return remClose();
        remTab = b.dataset.rem; remDraw();
      });
      page.addEventListener('input', function (e) { remQ = e.target.value; remFilter(page); });
      document.body.appendChild(page);
    }
    remDraw();
    if (window.Shared && Shared.sync) Shared.sync();
  });
  window.RemRefresh = function () { setTimeout(remDraw, 0); };
  applyMenuOrder();
  setInterval(remDraw, 15000);
  var css = document.createElement('style');
  css.textContent = `#rem-page{position:fixed;inset:0;z-index:800;overflow:auto;color:var(--text);background:radial-gradient(120% 50% at 100% 0,color-mix(in srgb,var(--a) 28%,transparent),transparent),radial-gradient(100% 45% at 0 55%,color-mix(in srgb,var(--b) 20%,transparent),transparent),var(--bg);padding:calc(12px + env(safe-area-inset-top,0px)) 12px 0}
#rem-page [hidden]{display:none!important}
#rem-page button{font:inherit;color:var(--text);border:0;cursor:pointer;background:var(--card);min-height:0;margin:0}
#rem-page :focus-visible{outline:2px solid var(--a);outline-offset:2px}
.rem-in{max-width:640px;margin:auto;padding-bottom:84px}
.rem-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
#rem-page h2{margin:0;font-size:22px;line-height:1.3;color:var(--text)}
.rem-head p{margin:0;font-size:12px;color:var(--soft)}
#rem-page .rem-head [data-rem=close]{width:36px;height:36px;padding:0;border-radius:50%}
#rem-page .rem-new{position:fixed;left:16px;bottom:var(--fab,16px);z-index:2;height:50px;padding:0 20px;border-radius:16px;background:linear-gradient(135deg,var(--a),var(--b));color:#fff;font-weight:700;box-shadow:0 6px 18px #0004}
.rem-tabs{display:flex;background:var(--card);border-radius:12px;padding:3px;box-shadow:var(--shadow)}
#rem-page .rem-tabs button{flex:1;padding:6px;border-radius:9px;background:none;font-size:13px}
#rem-page .rem-tabs button.on{background:var(--a);color:#fff;font-weight:700}
.rem-tabs em{font-style:normal;opacity:.75;margin-inline-start:5px}
.rem-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:8px 0}
#rem-page .rem-stats button{border-radius:14px;padding:7px 2px;border:2px solid transparent;box-shadow:var(--shadow);line-height:1.35}
#rem-page .rem-stats button[aria-pressed=true]{border-color:currentColor}
.rem-stats strong{display:block;font-size:20px}
.rem-stats span{display:block;font-size:11px}
#rem-page .rem-stats .rem-all,.rem-cols,.rem-src,.rem-when{display:none}
#rem-page .rem-search{display:block;width:100%;box-sizing:border-box;min-height:0;margin:0;font:inherit;font-size:14px;color:var(--text);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:8px 12px}
#rem-page h3,#rem-page summary{font-size:13px;color:var(--soft);margin:14px 4px 6px}
#rem-page summary{cursor:pointer}
.rem-item{display:flex;gap:10px;align-items:center;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:7px 12px;margin-bottom:6px;box-shadow:var(--shadow);cursor:pointer}
.rem-body{flex:1;min-width:0}
.rem-body b,.rem-body small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.55}
.rem-body b{font-size:14px;color:var(--text)}
.rem-body small{font-size:11px;color:var(--soft)}
.rem-full .rem-body b,.rem-full .rem-body small{white-space:normal;overflow-wrap:anywhere}
#rem-page .rem-check{flex:none;width:24px;height:24px;padding:0;border-radius:50%;border:2px solid currentColor;background:none;display:grid;place-items:center;font-size:13px;box-sizing:border-box}
#rem-page .rem-lock{border-color:transparent;font-size:12px}
#rem-page .rem-late,#rem-page .rem-late .rem-check,#rem-page .rem-late .rem-body small{color:var(--red)}
#rem-page .rem-today,#rem-page .rem-today .rem-check,#rem-page .rem-ok{color:var(--ok)}
#rem-page .rem-done{opacity:.65}.rem-done .rem-body b{text-decoration:line-through}
.rem-empty{text-align:center;color:var(--soft);padding:32px 12px}
#rem-page.wide{padding:24px 32px 0}
.wide .rem-in{max-width:1080px;padding-bottom:32px}
.wide .rem-side{display:flex;flex-direction:column}
#rem-page.wide .rem-head{margin-bottom:16px;padding-inline-start:0;position:relative}
.wide .rem-head>div:first-child{display:flex;align-items:baseline;gap:12px}
#rem-page.wide h2{font-size:26px}
#rem-page.wide .rem-new{position:static;height:40px;border-radius:12px;box-shadow:none}
.wide .rem-stats{order:1;grid-template-columns:repeat(6,1fr);gap:12px;margin:0 0 16px}
#rem-page.wide .rem-stats .rem-all{display:block}
#rem-page.wide .rem-stats button{text-align:start;padding:12px 18px}
.wide .rem-stats strong{font-size:28px}.wide .rem-stats span{font-size:13px}
.wide .rem-tabs{order:2;width:360px;margin-bottom:10px}
#rem-page.wide .rem-search{padding:10px 16px}
.wide .rem-cols,.wide .rem-item{display:grid;grid-template-columns:24px minmax(0,1fr) 190px 190px;column-gap:16px;align-items:center}
.wide .rem-cols{padding:0 17px 4px;font-size:11px;color:var(--soft)}
.wide .rem-item{border-radius:10px;margin-bottom:4px;padding:6px 16px}
.wide .rem-item:hover{border-color:var(--a)}
.wide .rem-body small{display:none}
.wide .rem-src,.wide .rem-when{display:block;font-size:13px;color:var(--soft);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wide .rem-more{grid-column:2/-1}
#rem-page .rem-stats .rem-wait{color:var(--a)}
.rem-item:has(.rem-appr){flex-wrap:wrap}
.rem-appr{flex-basis:100%;grid-column:2/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:12px;color:var(--soft)}
#rem-page .rem-appr button{background:var(--card2);border-radius:8px;padding:4px 14px;font-size:13px}
.rem-more small{font-size:12px;color:var(--soft)}
#rem-page .rem-item button:disabled{opacity:.45;cursor:default}`;
  css.textContent += '#rem-form.rf-ask{display:grid;place-items:center;background:#0007}.rf-card{width:min(360px,100%);background:var(--card);border-radius:22px;padding:18px;display:grid;gap:10px}#rem-form .rf-card h2{font-size:17px;text-align:center}#rem-form .rf-card button{border-radius:14px;padding:10px 14px;overflow-wrap:anywhere}.rf-card small{display:block;font-size:12px;color:var(--soft)}' +
    '#rem-page .rem-check{min-height:0;min-width:0;aspect-ratio:1;line-height:1}.rem-actions{display:flex;gap:8px;align-items:center}#rem-page .rem-head .rem-new{width:auto;height:34px;padding:0 14px;border-radius:99px;background:var(--a);color:#fff}.rem-more{display:none}.rem-item.rem-full{flex-wrap:wrap}.rem-full .rem-more{display:flex;flex-direction:column;align-items:flex-start;gap:4px;flex-basis:100%;padding-block:4px}#rem-page .rem-more button{background:var(--card2);border-radius:8px;padding:3px 10px;font-size:13px}.rem-more span{display:flex;gap:6px}' +
    '#rem-form{position:fixed;inset:0;z-index:810;overflow:auto;background:var(--bg);color:var(--text);padding:calc(10px + env(safe-area-inset-top,0px)) 12px calc(20px + env(safe-area-inset-bottom,0px))}#rem-form [hidden]{display:none}.rf-in{max-width:520px;margin:auto;display:grid;gap:12px}.rf-in header{display:flex;align-items:center;gap:12px}#rem-form h2{margin:0;font-size:20px;color:var(--text)}#rem-form h3{margin:0 0 8px;font-size:15px}.rf-side{display:grid;gap:12px;align-content:start}#rem-form section{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:14px;min-width:0}.rf-main{display:grid;gap:10px;align-content:start}' +
    '#rem-form input,#rem-form select{box-sizing:border-box;min-width:0;min-height:46px;margin:0;font:inherit;font-size:16px;color:var(--text);background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:6px 12px}#rem-form button{font:inherit;color:var(--text);background:none;border:1px solid var(--line);border-radius:99px;padding:6px 14px;cursor:pointer}#rem-form button[aria-pressed=true],#rem-form footer button{background:var(--a);border-color:var(--a);color:#fff}#rem-form button:disabled{opacity:.4;cursor:default}#rem-form :focus-visible{outline:2px solid var(--a);outline-offset:2px}' +
    '.rf-line{display:flex;gap:6px;align-items:center}.rf-line input{flex:1}#rf-items{list-style:none;margin:0;padding:0}#rf-items li{display:flex;justify-content:space-between;gap:8px;overflow-wrap:anywhere;padding:3px 0}.rf-date{display:grid;grid-template-columns:1fr 1.5fr 1.2fr;gap:6px}.rf-time{display:flex;align-items:center;gap:10px}.rf-time input{flex:1}.rf-chips{display:flex;flex-wrap:wrap;gap:6px}#rf-hint{margin:8px 0 0;font-size:12px;color:var(--soft)}#rf-error{margin:0 0 6px;color:var(--red);text-align:center}#rem-form footer button{width:100%;padding:12px;font-weight:700}' +
    '@media (min-width:900px){.rf-pc .rf-in{max-width:860px;grid-template-columns:1fr 1fr;padding-top:24px}.rf-pc .rf-in header,.rf-pc .rf-in footer{grid-column:1/-1}}';
  /* ظاهر موبایل «یادآور جدید» و «یادآوری‌ها» */
  css.textContent += `
#rem-form.m{padding:calc(8px + env(safe-area-inset-top,0px)) 12px 0}
#rem-form.m .rf-in{gap:10px;grid-template-columns:minmax(0,1fr)}
#rem-form.m header{justify-content:space-between;flex-direction:row-reverse;padding:2px 4px}
#rem-form.m header button{width:36px;height:36px;padding:0;background:var(--card)}
#rem-form.m h2{font-size:19px}
#rem-form.m h3{font-size:13px;color:var(--soft);margin-bottom:8px}
#rem-form.m section{border-radius:18px;padding:12px;box-shadow:var(--shadow)}
#rem-form.m .rf-side{display:contents}
#rem-form.m input,#rem-form.m select{min-height:44px;width:100%;border-radius:12px;font-size:15px}
#rem-form.m #rf-title{font-size:17px;font-weight:700}
#rem-form.m select{padding:0 10px;text-align:center;text-align-last:center}
#rem-form.m .rf-line button{flex:none;min-height:44px;border-radius:12px;background:var(--card2)}
#rem-form.m .rf-date{grid-template-columns:1fr 1.5fr 1.2fr}
#rem-form.m .rf-time{font-size:14px;color:var(--soft)}
#rem-form.m .rf-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
#rem-form.m .rf-chips button{border-radius:12px;padding:8px 2px;font-size:13px;background:var(--card2);border-color:transparent}
#rem-form.m .rf-chips button[aria-pressed=true]{background:var(--a);color:#fff;font-weight:700}
#rem-form.m footer{position:sticky;bottom:0;padding:8px 0 calc(12px + env(safe-area-inset-bottom,0px));background:linear-gradient(transparent,var(--bg) 30%)}
#rem-form.m footer button{min-height:50px;border-radius:16px;font-size:16px}
#rem-form.m #rf-error:empty{display:none}
#rem-page.m .rem-head h2{font-size:24px}
#rem-page.m .rem-tabs{border-radius:14px;padding:4px}
#rem-page.m .rem-tabs button{padding:8px;border-radius:11px}
#rem-page.m .rem-stats{gap:0;background:var(--card);border-radius:18px;box-shadow:var(--shadow);padding:4px;margin:10px 0}
#rem-page.m .rem-stats button{background:none;box-shadow:none;border:0;border-radius:14px;padding:8px 0;min-width:0}
#rem-page.m .rem-stats button[aria-pressed=true]{background:color-mix(in srgb,currentColor 14%,transparent)}
.m .rem-stats strong{font-size:19px}.m .rem-stats span{font-size:10px;white-space:nowrap}
#rem-page.m .rem-search{border-radius:14px;padding:11px 14px}
#rem-page.m .rem-item{border-radius:16px;padding:11px 12px;border:0;border-inline-start:4px solid currentColor;margin-bottom:8px}
#rem-page.m .rem-appr button{flex:1;padding:8px}
#rem-page.m .rem-new{left:12px;right:12px;height:48px;border-radius:16px;font-size:15px}
#rem-page.m .rem-head .rem-new{position:fixed;width:auto;height:48px;border-radius:16px}
#rem-page.m .rem-in{padding-bottom:76px}
`;
  document.addEventListener('keydown', function (e) { var p = document.getElementById('rem-page'); var f = document.getElementById('rem-form'); if (e.key !== 'Escape') return; if (f) f.remove(); else if (p) remClose(); });
  document.head.appendChild(css);
})(); /* زنگ یادآورهای اشتراکی (shared.js) */
/* پل برای desktop-alarm.js */
if (window.DESKTOP) window.AlarmApp = {
  C: C, fa: fa, esc: esc, dates: dates, today: today, notesOf: notesOf, save: save, render: render, sheet: sheet,
  ringSeconds: ringSeconds, unlockSound: unlockSound, silence: silence, playBell: playBell, floatOpen: floatOpen,
  state: function () { return state; }, selected: function () { return selected; }, audio: function () { return audio; }
};
/* تقویم Outlook روی وب (حساب مایکروسافت) */
function outlookCalendar(button) {
  var note = notesOf(selected)[+button.dataset.outlook], when = reminderAt(button), time = when.time;
  if (!note || !/^\d\d:\d\d$/.test(time)) return;
  var p = time.split(':'), g = C.d2g(when.jdn), start = new Date(g.gy, g.gm - 1, g.gd, +p[0], +p[1]);
  window.open('https://outlook.live.com/calendar/0/deeplink/compose?path=%2Fcalendar%2Faction%2Fcompose&rru=addevent&subject=' + encodeURIComponent(note.t) +
    '&startdt=' + start.toISOString() + '&enddt=' + new Date(start.getTime() + 900000).toISOString(), '_blank', 'noopener');
}

/* فقط فایل‌های ذخیره‌شدهٔ برنامه تازه می‌شوند؛ اول مطمئن می‌شویم سرور در دسترس است تا برنامه بی‌فایل نماند */
function forceUpdate() {
  toast('در حال دریافت آخرین نسخه…');
  fetch('sw.js?check=' + Date.now(), { cache: 'no-store' }).then(function (r) {
    if (!r.ok) throw new Error('offline');
    var sw = navigator.serviceWorker ? navigator.serviceWorker.getRegistration().then(function (g) { return g && g.unregister(); }) : Promise.resolve();
    var files = window.caches ? caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return /^avaye-\d/.test(k); }).map(function (k) { return caches.delete(k); }));
    }) : null;
    return Promise.all([sw, files]).then(function () {
      return Promise.all(['./', 'index.html', 'desktop.html', 'desktop.css', 'desktop-alarm.js', 'shared.js', 'shared-config.js', 'shared.css', 'index.html', 'lab.css', 'photo.js', 'autobackup.js', 'style.css', 'app.js', 'core.js', 'sky.js', 'weather.js'].map(function (f) { return fetch(f, { cache: 'reload' }); }));
    }).then(function () { location.reload(); });
  }).catch(function () { toast('اتصال برقرار نشد؛ بعداً دوباره امتحان کنید.'); });
}

function backupText() { return JSON.stringify({ app: KEY, version: 1, data: state, lab: window.LabUI ? LabUI.backup() : [], extra: extraBackup() }); }
window.BackupApi = { text: backupText, restore: function (t) { return restore(t); }, download: function () { exportFile(); } };
function exportFile() {
  var file = new Blob([backupText()], { type: 'application/json' });
  try { localStorage.setItem('avaye-lastbackup', Date.now()); } catch (e) { /* ذخیره نشد */ }
  var link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = 'avaye-sepehr-backup.json';
  link.click();
  setTimeout(function () { URL.revokeObjectURL(link.href); }, 1000);
}
/* چیزهایی که بیرون از state ذخیره می‌شوند */
var EXTRA_KEYS = ['sky-caught', 'avaye-menu-order', 'avaye-ringsec'];
function extraBackup() {
  var keys = {};
  EXTRA_KEYS.forEach(function (k) { try { var v = localStorage.getItem(k); if (v !== null) keys[k] = v; } catch (e) { /* ذخیره در دسترس نیست */ } });
  return { keys: keys, shared: window.Shared ? Shared.backup() : [] };
}
function textList(text) { try { var a = JSON.parse(text); return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string'; }) : []; } catch (e) { return []; } }
function restoreKeys(keys) {
  EXTRA_KEYS.forEach(function (k) {
    if (!keys || typeof keys[k] !== 'string') return;
    try {
      var v = keys[k];
      /* شکارهای قبلی پاک نمی‌شوند */
      if (k === 'sky-caught') v = JSON.stringify(textList(localStorage.getItem(k)).concat(textList(v)).filter(function (x, i, a) { return a.indexOf(x) === i; }));
      localStorage.setItem(k, v);
    } catch (e) { /* حافظه پر است */ }
  });
}
/* یادآور گروهی که دیگر عضوش نیستیم، یادداشت شخصی می‌شود تا متنش از دست نرود */
function restoreShared(items) {
  var added = 0;
  (Array.isArray(items) ? items : []).forEach(function (i) {
    if (!i || typeof i.t !== 'string' || i.done || (window.Shared && Shared.member(i.space))) return;
    var day = i.jy > 0 && i.jm > 0 && i.jd > 0 ? C.j2d(+i.jy, +i.jm, +i.jd) : today();
    var note = cleanNotes((function () { var o = {}; o[day] = [{ t: '«' + String(i.group || 'گروه') + '» ' + i.t, items: i.items }]; return o; })())[day];
    if (!note || notesOf(day).some(function (n) { return n.t === note[0].t; })) return;
    if (!state.notes) state.notes = {};
    state.notes[day] = notesOf(day).concat(note);
    added++;
  });
  return added;
}
function cleanNotes(all) {
  var out = {};
  Object.keys(all && typeof all === 'object' ? all : {}).forEach(function (k) {
    if (!/^\d+$/.test(k) || !Array.isArray(all[k])) return;
    var list = all[k].filter(function (n) { return n && typeof n.t === 'string'; }).map(function (n) { var x = { t: n.t.slice(0, 200), done: n.done === true };
      if (Array.isArray(n.items)) x.items = n.items.filter(function (y) { return y && typeof y.t === 'string'; }).map(function (y) { return { t: y.t.slice(0, 100), done: y.done === true }; });
      if (n.pre > 0) { x.pre = +n.pre; if (Number.isInteger(n.preOn)) x.preOn = n.preOn; }
      if (/^\d\d:\d\d$/.test(n.at)) { x.at = n.at; if (n.rang === true) x.rang = true; if (Number.isInteger(n.on)) x.on = n.on; if (REPEAT_NAMES[n.rk]) { x.rk = n.rk; x.anc = +n.anc || undefined; } }
      return x; });
    if (list.length) out[k] = list;
  });
  return out;
}
/* فقط فیلدهای شناخته‌شده با نوع درست پذیرفته می‌شوند. */
function restore(text) {
  var o = JSON.parse(text), d = o && o.app === KEY && o.data, p = d && d.plan;
  var num = function (v) { return typeof v === 'number' && isFinite(v); };
  if (!p || !Array.isArray(d.city) || typeof d.city[0] !== 'string' || !num(d.city[1]) || !num(d.city[2]) || !Array.isArray(p.blocks) || !p.blocks.length ||
      !p.blocks.every(function (b) { return num(b.days) && b.days >= 0 && num(b.hours) && SHIFTS[b.shift]; }) || !num(p.startJdn) || !Array.isArray(p.offWeekdays) || !p.exceptions || !p.logs) throw new Error('bad');
  state = Object.assign(fresh(), d);
  state.notes = cleanNotes(d.notes);
  state.places = [0, 1].map(function (i) { var c = Array.isArray(d.places) && d.places[i]; return Array.isArray(c) && typeof c[0] === 'string' && num(c[1]) && num(c[2]) ? c.slice(0, 4) : null; });
  if (['auto', 'light', 'dark'].indexOf(state.theme) < 0) state.theme = 'auto';
  if (window.LabUI && Array.isArray(o.lab)) LabUI.restore(o.lab);
  var extra = o.extra || {};
  restoreKeys(extra.keys);
  var added = restoreShared(extra.shared);
  save(); render();
  return added;
}

function turnMonth(by) {
  var cal = mainCal();
  if (cal !== 's') {
    var mo = shownMonth(cal);
    selected = monthOfCal(cal, by > 0 ? mo.start + mo.len : mo.start - 1).start; shown = C.d2j(selected); render(); return;
  }
  var t = shown.jy * 12 + shown.jm - 1 + by;
  shown = { jy: Math.floor(t / 12), jm: C.fmod(t, 12) + 1, jd: 1 }; selected = C.j2d(shown.jy, shown.jm, 1); render();
}
var touch = null;
/* تقویم کاری: ثبت مرخصی، ماموریت و کار در استراحت برای یک بازه */
var KINDS = { entitled: 'مرخصی استحقاقی', sick: 'مرخصی استعلاجی', bonus: 'مرخصی ارفاقی', mission: 'ماموریت اداری', sport: 'ماموریت ورزشی', extra: 'کار در استراحت', hours: 'ثبت ساعت بیشتر / کمتر', clear: 'حذف ثبت (طبق برنامه)' };
var range = null, press = null;
function sheet(title, body) {
  var box = document.getElementById('overlay');
  box.innerHTML = '<div class="card startpick" role="dialog" aria-modal="true" aria-label="' + title + '"><h2>' + title + '</h2>' + body + '<button type="button" class="pill gap" data-sc>بستن</button></div>';
  box.hidden = false;
}
var choiceButton = function (key, text) { return '<button type="button" class="opt k-' + key + '" data-wk="' + key + '"><i>' + (ICONS[key] || '') + '</i><span>' + text + '</span><em>‹</em></button>'; };
var ICONS = { leave: '🌴', trip: '💼', extra: '⏱', hours: '±', clear: '🗑', entitled: '🌴', sick: '🩺', bonus: '🎁', mission: '🏢', sport: '🏅' };
function openWork(jdn) {
  selected = jdn; render();
  range = { a: jdn, b: jdn, open: true, at: jdn };
  sheet(dates(jdn)[mainCal()], (C.workDay(Object.assign({}, state.plan, { exceptions: {} }), jdn, holiday).work ? choiceButton('leave', 'مرخصی') + choiceButton('trip', 'ماموریت') : choiceButton('extra', KINDS.extra)) + choiceButton('hours', KINDS.hours) + (state.plan.exceptions[jdn] || state.plan.logs[jdn] != null ? choiceButton('clear', KINDS.clear) : ''));
}
function scheduled() { var w = C.workDay(state.plan, selected, holiday); return w && w.work ? w.hours * 60 : 0; }
function openHours() {
  var field = function (id, label) { return '<label>' + label + '<input id="' + id + '" inputmode="numeric" placeholder="۰"></label>'; };
  sheet('ساعت ' + dates(selected)[mainCal()], '<p class="soft">موظفی این روز: ' + hours(scheduled()) + '</p>' + field('hr-h', 'ساعت') + field('hr-m', 'دقیقه') +
    '<button type="button" class="main gap" data-hr="1">ثبت ساعت بیشتر</button><button type="button" class="main gap" data-hr="-1">ثبت ساعت کمتر</button>');
}
function saveHours(sign) {
  var read = function (id) { return Number(latin(document.getElementById(id).value || '0')); };
  var h = read('hr-h'), m = read('hr-m'), delta = h * 60 + m, base = scheduled();
  if (!(h >= 0 && m >= 0 && m < 60 && delta > 0 && delta <= 1440)) { toast('ساعت و دقیقه را درست وارد کنید.'); return; }
  if (sign < 0 && delta > base) { toast('کمتر از صفر نمی‌شود.'); return; }
  state.plan.logs[selected] = base + sign * delta;
  document.getElementById('overlay').hidden = true;
  save(); render(); toast('ساعت ثبت شد.');
}
function drawRange() {
  var mo = shownMonthAt(range.at), first = mo.start, html = '';
  ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'].forEach(function (w, i) { html += '<span class="head' + (i === 6 ? ' off' : '') + '">' + w + '</span>'; });
  for (var i = 0; i < C.weekday(first); i++) html += '<span></span>';
  for (var d = 0; d < mo.len; d++) {
    var j = first + d, w = C.workDay(state.plan, j, holiday);
    html += '<button type="button" class="day' + (C.weekday(j) === 6 || holiday(j) ? ' off' : '') + (w && w.work ? ' work' : '') + '" data-rd="' + j + '"><b>' + fa(d + 1) + '</b></button>';
  }
  sheet(KINDS[range.kind], '<p class="soft">روز اول و آخر را لمس کنید، یا انگشت را روی روزها بکشید.</p><div class="month"><div class="row"><button type="button" class="pill" data-rg="-1">ماه قبل</button><b>' + mo.name + ' ' + fa(mo.year) +
    '</b><button type="button" class="pill" data-rg="1">ماه بعد</button></div><div class="grid rg">' + html + '</div></div><p id="range-text" class="gap"></p><button type="button" class="main gap" data-save>ثبت</button>');
  paintRange();
}
function paintRange() {
  var lo = Math.min(range.a, range.b), hi = Math.max(range.a, range.b);
  Array.prototype.forEach.call(document.querySelectorAll('[data-rd]'), function (el) { el.classList.toggle('picked', +el.dataset.rd >= lo && +el.dataset.rd <= hi); });
  document.getElementById('range-text').textContent = 'از ' + dayName(lo) + ' تا ' + dayName(hi) + ' (' + fa(hi - lo + 1) + ' روز)';
}
function saveRange() {
  var p = state.plan, lo = Math.min(range.a, range.b), hi = Math.max(range.a, range.b), count = 0;
  var base = Object.assign({}, p, { exceptions: {} }), kind = range.kind;
  if (hi - lo > 366) { toast('بازه حداکثر یک سال باشد.'); return; }
  for (var j = lo; j <= hi; j++) {
    var w = C.workDay(base, j, holiday), trip = kind === 'mission' || kind === 'sport';
    if (!trip && (kind === 'extra' ? w.work : !w.work)) continue;
    p.exceptions[j] = kind === 'extra' ? { work: true, extra: true } : { work: false, leave: kind };
    count++;
  }
  document.getElementById('overlay').hidden = true;
  save(); render();
  toast(count ? fa(count) + ' روز ثبت شد.' : 'در این بازه روزی برای ثبت نبود.');
}
document.addEventListener('click', function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  var k = b.dataset.wk;
  if (k === 'leave') sheet('مرخصی', ['entitled', 'sick', 'bonus'].map(function (x) { return choiceButton(x, KINDS[x]); }).join(''));
  else if (k === 'trip') sheet('ماموریت', ['mission', 'sport'].map(function (x) { return choiceButton(x, KINDS[x]); }).join(''));
  else if (k === 'hours') openHours();
  else if (b.dataset.hr) saveHours(+b.dataset.hr);
  else if (k === 'clear') { delete state.plan.exceptions[selected]; delete state.plan.logs[selected]; document.getElementById('overlay').hidden = true; save(); render(); }
  else if (k) { range.kind = k; drawRange(); }
  else if (b.dataset.rg) { var mo = shownMonthAt(range.at); range.at = +b.dataset.rg > 0 ? mo.start + mo.len : mo.start - 1; drawRange(); }
  else if (b.hasAttribute('data-save')) saveRange();
});
document.addEventListener('pointerdown', function (e) {
  var d = e.target.closest('[data-rd]');
  press = d ? { day: +d.dataset.rd, dragged: false } : null;
});
document.addEventListener('pointermove', function (e) {
  if (!press) return;
  var el = document.elementFromPoint(e.clientX, e.clientY), d = el && el.closest('[data-rd]');
  if (!d || (!press.dragged && +d.dataset.rd === press.day)) return;
  press.dragged = true; range.a = press.day; range.b = +d.dataset.rd; range.open = false; paintRange();
});
document.addEventListener('pointerup', function () {
  if (!press) return;
  if (!press.dragged) {
    if (range.open) { range.b = press.day; range.open = false; }
    else { range.a = range.b = press.day; range.open = true; }
    paintRange();
  }
  press = null;
});
document.addEventListener('pointercancel', function () { press = null; });
/* نگه‌داشتن انگشت روی روز: افزودن یادآوری */
var hold = null, held = false, quickDay = 0;
function addQuick() {
  var t = document.getElementById('quick-note').value.trim();
  if (!t) return;
  (state.notes[quickDay] = notesOf(quickDay)).push({ t: t, done: false });
  document.getElementById('overlay').hidden = true;
  save(); render(); toast('یادآوری ثبت شد.');
}
function openQuick(jdn) {
  selected = jdn; render();
  /* بدون گروه اشتراکی، فرم شخصی مستقیم باز می‌شود؛ وگرنه اول «شخصی یا اشتراکی» */
  var grouped = [window.Shared, window.Lan].some(function (x) { return x && x.spaces && x.spaces().length; });
  if (grouped) remAsk(jdn); else remForm(null, null, jdn);
}
/* زنگوله در فرم افزودن: یادآوری ثبت می‌شود و تنظیم زنگ همان‌جا باز می‌شود */
function bellNew(button) {
  var inSheet = button.closest('#quick'), input = document.getElementById(inSheet ? 'quick-note' : 'note'), t = input.value.trim();
  if (!t) { toast('اول متن یادآوری را بنویسید.'); input.focus(); return; }
  if (inSheet) selected = quickDay;
  (state.notes[selected] = notesOf(selected)).push({ t: t, done: false });
  var i = notesOf(selected).length - 1;
  save(); render();
  if (inSheet) sheet(WEEK[C.weekday(selected)] + ' ' + dates(selected)[mainCal()], '<div class="note"><span>' + esc(t) + '</span><button type="button" data-ics="' + i + '" aria-label="تنظیم زنگ">🔔</button></div>');
  var open = document.querySelector((inSheet ? '#overlay ' : '') + '[data-ics="' + i + '"]');
  if (open) askTime(open);
}
function dropHold() { clearTimeout(hold); }
document.addEventListener('pointerdown', function (e) {
  held = false; dropHold();
  var d = (tab === 'calendar' || tab === 'work') && e.target.closest('.month [data-day]');
  if (!d || e.button > 0) return;
  var x = e.clientX, y = e.clientY;
  hold = setTimeout(function () { held = true; touch = null; (tab === 'work' ? openWork : openQuick)(+d.dataset.day); }, 600);
  document.onpointermove = function (m) { if (Math.abs(m.clientX - x) > 10 || Math.abs(m.clientY - y) > 10) dropHold(); };
});
document.addEventListener('pointerup', function () { dropHold(); setTimeout(function () { held = false; }, 50); });
document.addEventListener('pointercancel', dropHold);
document.addEventListener('click', function (e) { if (held) { held = false; e.stopPropagation(); e.preventDefault(); } }, true);
document.addEventListener('contextmenu', function (e) {
  /* در لپ‌تاپ لمسی منوی مرورگر بعد از نگه‌داشتن می‌آید، وقتی فرم زیر انگشت باز شده */
  if (held) return e.preventDefault();
  if (!e.target.closest('.month')) return;
  e.preventDefault();
  /* موبایل و رایانه: کلیک راست روی روز همان کارِ نگه‌داشتن را می‌کند */
  var d = (tab === 'calendar' || tab === 'work') && e.target.closest('.month [data-day]');
  if (!d) return;
  dropHold();
  if (e.button !== 2) held = true;
  (tab === 'work' ? openWork : openQuick)(+d.dataset.day);
});
document.addEventListener('touchstart', function (e) { touch = e.target.closest('.month') && !e.target.closest('.startpick') ? [e.touches[0].clientX, e.touches[0].clientY] : null; }, { passive: true });
document.addEventListener('touchend', function (e) {
  if (!touch) return;
  var dx = e.changedTouches[0].clientX - touch[0], dy = e.changedTouches[0].clientY - touch[1];
  touch = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) turnMonth(dx > 0 ? 1 : -1);
});
document.addEventListener('submit', function (e) {
  e.preventDefault();
  if (e.target.id === 'quick') { addQuick(); return; }
  var text = document.getElementById('note').value.trim();
  if (!text) return;
  (state.notes[selected] = notesOf(selected)).push({ t: text, done: false });
  save(); render();
});
document.addEventListener('toggle', function (e) { if (e.target.dataset && e.target.dataset.fold) opened[e.target.dataset.fold] = e.target.open; }, true);
document.addEventListener('click', function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.slot) { slot = +b.dataset.slot; render(); }
  else if (b.dataset.forget) { if (!confirm('این مکان حذف شود؟')) return; state.places[+b.dataset.forget - 1] = null; save(); render(); }
  else if (b.dataset.tab) { slot = 0; tab = b.dataset.tab; if (tab === 'prayer') selected = today(); shown = C.d2j(selected); render(); window.scrollTo(0, 0); }
  else if (b.dataset.fal) { if (b.dataset.fal === 'draw') showFal(true); else document.getElementById('overlay').hidden = true; }
  else if (b.id === 'fal') showFal(false);
  else if (b.dataset.jump) { selected = +b.dataset.jump; shown = C.d2j(selected); render(); }
  else if (b.dataset.del) {
    var list = notesOf(selected);
    if (!confirm('این یادداشت پاک شود؟')) return;
    list.splice(+b.dataset.del, 1);
    if (!list.length) delete state.notes[selected];
    save(); render();
  }
  else if (b.id === 'install' && installEvent) { installEvent.prompt(); installEvent = null; render(); }
  else if (b.id === 'reload') location.reload();
  else if (b.hasAttribute('data-workopen')) openWork(selected);
  else if (b.dataset.day) { selected = +b.dataset.day; render(); }
  else if (b.dataset.num) { numeric[b.dataset.num] = !numeric[b.dataset.num]; state.numeric = numeric; save(); render(); }
  else if (b.dataset.almset) { state.hiddenAlm = b.dataset.almset === 'all' ? [] : ALMANACS.map(function (a) { return a[0]; }).filter(function (x) { return x !== 'official'; }); save(); render(); }
  else if (b.dataset.maincal) { state.mainCal = b.dataset.maincal; startText = null; pick = null; save(); shown = C.d2j(selected); render(); }
  else if (b.dataset.go) turnMonth(+b.dataset.go);
  else if (b.dataset.shift) { selected += +b.dataset.shift; shown = C.d2j(selected); render(); }
  else if (b.hasAttribute('data-today')) { selected = today(); shown = C.d2j(selected); render(); }
  else if (b.dataset.city) chooseCity(DATA.cities[+b.dataset.city]);
  else if (b.id === 'online') searchOnline();
  else if (b.dataset.place) chooseCity(found[+b.dataset.place].slice(0, 4));
  else if (b.dataset.open) { pick.open = pick.open === b.dataset.open ? null : b.dataset.open; if (pick.open === 'y') pick.page = pick.y - 4; drawPicker(); }
  else if (b.dataset.pd) { pick.d = +b.dataset.pd; pick.open = null; drawPicker(); }
  else if (b.dataset.pm) { pick.m = +b.dataset.pm; pick.open = null; drawPicker(); }
  else if (b.dataset.py) { pick.y = +b.dataset.py; pick.open = null; drawPicker(); }
  else if (b.dataset.yp) { var next = pick.page + +b.dataset.yp; if (next <= RANGE[pick.cal][1] && next + 11 >= RANGE[pick.cal][0]) { pick.page = next; drawPicker(); } }
  else if (b.id === 'apply') applyPlan();
  else if (b.id === 'add-stage') { readStages(); stages.push({ type: 'rest', days: 1, hours: 12 }); render(); }
  else if (b.dataset.drop) { readStages(); stages.splice(+b.dataset.drop, 1); render(); }
  else if (b.id === 'start') startCompass();
  else if (b.dataset.calopen) { calOpen = !calOpen; calMsg = ''; drawCal(); }
  else if (b.dataset.calmode) { if (!calBusy) { calib().mode = +b.dataset.calmode; save(); calMsg = ''; heading = null; drawCal(); } }
  else if (b.dataset.calway) { if (!calBusy) { calWay = +b.dataset.calway; calMsg = ''; drawCal(); } }
  else if (b.dataset.calgo) calMeasure();
  else if (b.dataset.calreset) { calib()[calib().mode === 1 ? 'sun' : 'manual'] = 0; save(); heading = null; calMsg = 'تصحیح حذف شد'; drawCal(); }
  else if (b.id === 'export') exportFile();
  else if (b.id === 'update') forceUpdate();
  else if (b.hasAttribute('data-bellnew')) bellNew(b);
  else if (b.dataset.ics) askTime(b);
  else if (b.dataset.icsgo) addToCalendar(b);
  else if (b.dataset.short) iosShortcut(b);
  else if (b.dataset.alclock) iosClock(b);
  else if (b.dataset.gcal) googleCalendar(b);
  else if (b.dataset.alarm) setAlarm(b);
  else if (b.dataset.outlook) outlookCalendar(b);
  else if (b.dataset.alarmstop) stopAlarm();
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
  if (e.target.value.trim().length > 1) list += '<button type="button" class="main gap" id="online">جست‌وجوی بخش و روستا (آنلاین)</button><div id="places"></div>';
  document.getElementById('found').innerHTML = list;
});
/* بخش‌ها و روستاها مثل نسخهٔ اصلی، از Open-Meteo؛ فقط با زدن دکمه */
var found = [], asked = {}, lastAsk = 0;
function showPlaces(list) {
  var box = document.getElementById('places');
  if (!box) return;
  found = list;
  box.innerHTML = list.length ? list.map(function (c, i) { return '<button type="button" class="link" data-place="' + i + '">' + esc(c[0]) + ' <span class="soft">' + esc(c[4]) + '</span></button>'; }).join('') + '<p class="soft">داده‌ها: Open-Meteo / GeoNames</p>' : '<p class="soft">جایی با این نام پیدا نشد.</p>';
}
function searchOnline() {
  var q = document.getElementById('search').value.trim(), box = document.getElementById('places');
  if (q.length < 2 || !box) return;
  if (asked[q]) return showPlaces(asked[q]);
  if (Date.now() - lastAsk < 1100) return;
  lastAsk = Date.now();
  box.innerHTML = '<p class="soft">در حال جست‌وجو…</p>';
  fetch('https://geocoding-api.open-meteo.com/v1/search?count=15&language=fa&format=json&countryCode=IR&name=' + encodeURIComponent(q))
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(function (data) {
      asked[q] = (data.results || []).map(function (x) {
        var county = x.admin2 && x.admin2 !== x.name ? x.admin2 : '', province = (x.admin1 || 'ایران').replace(/^استان /, '');
        return [county ? x.name + ' (' + county + ')' : x.name, x.latitude, x.longitude, province, province];
      });
      if (document.getElementById('search') && document.getElementById('search').value.trim() === q) showPlaces(asked[q]);
    })
    .catch(function () { var b = document.getElementById('places'); if (b) b.innerHTML = '<p class="red">جست‌وجوی آنلاین انجام نشد. اینترنت را بررسی کنید.</p>'; });
}
document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.id === 'search') searchOnline(); });
document.addEventListener('change', function (e) {
  var id = e.target.id, p = state.plan;
  if (e.target.classList.contains('st-type')) { readStages(); render(); }
  else if (id === 'from') { pick = partsOf(e.target.value, today()); drawPicker(); }
  else if (id === 'school' || id === 'method' || id === 'theme') { state[id] = e.target.value; save(); render(); }
  else if (e.target.dataset.done) { notesOf(selected)[+e.target.dataset.done].done = e.target.checked; save(); render(); }
  else if (id === 'own') {
    var v = e.target.value;
    if (!v) delete p.exceptions[selected]; else p.exceptions[selected] = v === 'work' ? { work: true } : v === 'extra' ? { work: true, extra: true } : { work: false, leave: v === 'rest' ? null : v };
    save(); render();
  } else if (id === 'log') {
    var h = parseFloat(value('log').replace('٫', '.'));
    if (h >= 0 && h <= 24) p.logs[selected] = Math.round(h * 60); else delete p.logs[selected];
    save(); render();
  } else if (id === 'import' && e.target.files[0]) {
    var reader = new FileReader();
    reader.onload = function () {
      if (!confirm('اطلاعات فعلی با اطلاعات فایل عوض شود؟')) return;
      var added;
      try { added = restore(reader.result); } catch (err) { alert('این فایلِ پشتیبانِ نسخهٔ وب نیست.'); return; }
      alert('بازیابی شد.' + (added ? ' ' + String(added).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }) + ' یادآور گروهی به یادداشت‌ها اضافه شد. برای همگام‌شدن دوباره، با دعوت‌نامهٔ تازه به گروه بپیوندید.' : ''));
      location.reload();
    };
    reader.readAsText(e.target.files[0]);
  }
});

var checkUpdate = function () {};
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  var had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
    checkUpdate = function () { if (!document.hidden) reg.update().catch(function () {}); };
    checkUpdate();
  });
  var updating = false;
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!had || updating) { had = true; return; }
    updating = true;
    if (inUse()) updateBar(); else location.reload();
  });
}
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvent = e; if (tab === 'more') render(); });
if (window.matchMedia && matchMedia('(prefers-color-scheme: light)').addEventListener) matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme);
/* شمارش معکوس؛ صفحه فقط وقتی وقتِ شرعی رد شود یا روز عوض شود از نو ساخته می‌شود. */
var seen = null;
/* تاریخ قمری و مناسبت‌ها از همان فایلِ نسخهٔ اصلی به‌روز می‌شود؛ آخرین نسخهٔ سالم روی گوشی می‌ماند. */
var refreshCalendar = (function () {
  var STORE = 'avaye-remote-cal';
  var SOURCES = [
    'https://raw.githubusercontent.com/mohammad123444/download-Avay-e.Sepehr/main/calendar/occasions.json',
    'https://cdn.jsdelivr.net/gh/mohammad123444/download-Avay-e.Sepehr@main/calendar/occasions.json'];
  function apply(d) {
    var used = false;
    if (d && d.hijriMonthStarts) used = C.setHijriTable(d.hijriMonthStarts);
    ['religious', 'shamsi', 'gregorian'].forEach(function (name) {
      var list = d && d[name];
      if (Array.isArray(list) && list.length && list.every(function (x) { return x && x.m >= 1 && x.m <= 12 && x.d >= 1 && x.d <= 31 && typeof x.title === 'string'; })) {
        DATA[name] = list.map(function (x) { return [x.m, x.d, x.title, x.off ? 1 : 0]; }); used = true;
      }
    });
    return used;
  }
  try { if (apply(JSON.parse(localStorage.getItem(STORE)))) render(); } catch (e) { /* هنوز چیزی ذخیره نشده */ }
  function load() {
    (function next(i) {
      if (i >= SOURCES.length) return;
      var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 8000);
      fetch(SOURCES[i], { cache: 'no-cache', signal: stop.signal }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (d) {
          clearTimeout(timer);
          var text = JSON.stringify(d), old = null;
          try { old = localStorage.getItem(STORE); } catch (e) { /* بی‌حافظه */ }
          if (text !== old && apply(d)) { try { localStorage.setItem(STORE, text); } catch (e) { /* حافظه پر است */ } if (!inUse()) render(); }
        })
        .catch(function () { clearTimeout(timer); next(i + 1); });
    })(0);
  }
  load();
  return load;
})();
function tickLeft() {
  var el = document.getElementById('left');
  if (!el || document.hidden) return;
  var n = nextPrayer();
  if (!n) return;
  var mark = n.key + n.jdn + ':' + today();
  var typing = document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName);
  if (seen && seen !== mark && !typing) { seen = mark; render(); return; }
  seen = mark;
  if (new Date().getSeconds() === 0) {
    var o = orbits();
    ['sun', 'moon'].forEach(function (name) { var e = document.querySelector('.fx .' + name); if (e && o[name]) e.setAttribute('style', o[name]); });
  }
  el.textContent = span(n.left);
  document.getElementById('next-name').textContent = n.name;
}
/* در پس‌زمینه همه‌چیز می‌ایستد تا باتری مصرف نشود؛ با برگشتن، همان لحظه به‌روز می‌شود */
function inUse() {
  return (window.LabUI && LabUI.busy()) || !!document.getElementById('sh-page') || !document.getElementById('overlay').hidden || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
}
var timers = [], asleep = false;
var compassEvent = 'ondeviceorientationabsolute' in window ? 'deviceorientationabsolute' : 'deviceorientation';
function startClocks() { if (!timers.length) timers = [setInterval(tickDay, 30000), setInterval(tickLeft, 1000), setInterval(tickWeather, 60000)]; }
/* آب‌وهوا مثل نسخهٔ اصلی: هنگام باز شدن، و تا وقتی برنامه باز است هر ربع ساعت، همهٔ مکان‌ها */
var weatherRun = 0;
function freshWeather(force) {
  if (!window.Weather || isOff('weather')) return;
  weatherRun = Date.now();
  Weather.all(SLOTS.map(function (n, i) { return place(i); }).filter(Boolean), force);
}
function tickWeather() { if (!document.hidden && Date.now() - weatherRun >= 15 * 60000) freshWeather(true); }
function sleep() {
  asleep = true;
  timers.forEach(clearInterval); timers = [];
  if (listening) window.removeEventListener(compassEvent, onOrientation);
}
function wake() {
  if (document.hidden) return;
  asleep = false;
  startClocks();
  if (listening) { heading = null; window.addEventListener(compassEvent, onOrientation); }
  if (window.Weather) Weather.expire();
  freshWeather(false);
  if (!inUse()) render();
  refreshCalendar();
  checkUpdate();
}
document.addEventListener('visibilitychange', function () { if (document.hidden) sleep(); else wake(); });
window.addEventListener('pagehide', sleep);
window.addEventListener('pageshow', function (e) { if (e.persisted) wake(); });
window.addEventListener('online', wake);
if (!document.hidden) { startClocks(); if (window.Weather) Weather.expire(); freshWeather(false); }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
render();
})();
