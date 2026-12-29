/* محاسبه‌ها؛ همان روش‌های برنامهٔ اندروید (Jalali.kt، PrayerTimes.kt، QiblaMath.kt، WorkPlan.kt). */
(function (root) {
'use strict';
var div = function (a, b) { return Math.trunc(a / b); };
var mod = function (a, b) { return a - Math.trunc(a / b) * b; };
var fmod = function (a, b) { return ((a % b) + b) % b; };
var BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];

function jalCal(jy) {
  var gy = jy + 621, leapJ = -14, jp = BREAKS[0], jump = 0;
  if (jy < jp || jy >= BREAKS[BREAKS.length - 1]) throw new Error('year');
  for (var i = 1; i < BREAKS.length; i++) {
    var jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  var n = jy - jp;
  leapJ += div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  var march = 20 + leapJ - (div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150);
  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  var leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { leap: leap, gy: gy, march: march };
}
function g2d(gy, gm, gd) {
  var d = div((gy + div(gm - 8, 6) + 100100) * 1461, 4) + div(153 * mod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
}
function d2g(jdn) {
  var j = 4 * jdn + 139361631;
  j += div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  var i = div(mod(j, 1461), 4) * 5 + 308;
  var gm = mod(div(i, 153), 12) + 1;
  return { gy: div(j, 1461) - 100100 + div(8 - gm, 6), gm: gm, gd: div(mod(i, 153), 5) + 1 };
}
function j2d(jy, jm, jd) {
  var r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}
function d2j(jdn) {
  var gy = d2g(jdn).gy, jy = gy - 621, r = jalCal(jy), k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy: jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    k -= 186;
  } else {
    jy -= 1; k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy: jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}
function monthLength(jy, jm) { return jm <= 6 ? 31 : jm <= 11 ? 30 : jalCal(jy).leap === 0 ? 30 : 29; }
/* 0 = شنبه */
function weekday(jdn) { return fmod(jdn + 2, 7); }

/* قمری: جدول ام‌القرای مرورگر؛ مثل گوشی اندروید. */
var hijriFormat = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
function umm(jdn) {
  var g = d2g(jdn), out = {};
  hijriFormat.formatToParts(new Date(Date.UTC(g.gy, g.gm - 1, g.gd, 12))).forEach(function (p) {
    if (p.type === 'month') out.hm = +p.value;
    else if (p.type === 'day') out.hd = +p.value;
    else if (p.type === 'year' || p.type === 'relatedYear') out.hy = parseInt(p.value, 10);
  });
  return out;
}
/* اولِ ماه‌های قمری طبق تقویم رسمی ایران (از داده‌های نسخهٔ اصلی)؛ فایلِ به‌روزرسانی جایگزینش می‌شود. */
var BUILTIN = { '1448-07': '2026-12-11', '1448-08': '2027-01-10', '1448-09': '2027-02-08', '1448-10': '2027-03-10' };
var table = [];
function setHijriTable(starts) {
  try {
    var rows = Object.keys(starts).map(function (k) {
      var m = k.split('-').map(Number), g = String(starts[k]).split('-').map(Number);
      return { key: m[0] * 12 + m[1] - 1, jdn: g2d(g[0], g[1], g[2]) };
    }).sort(function (a, b) { return a.jdn - b.jdn; });
    if (!rows.length) return false;
    for (var i = 1; i < rows.length; i++) {
      var gap = rows[i].jdn - rows[i - 1].jdn;
      if (rows[i].key !== rows[i - 1].key + 1 || gap < 29 || gap > 30) return false;
    }
    table = rows; return true;
  } catch (e) { return false; }
}
function monthOf(key, day) { return { hy: Math.floor(key / 12), hm: key % 12 + 1, hd: day }; }
function hijri(jdn) {
  var first = table[0], last = table[table.length - 1];
  if (!first) return umm(jdn);
  if (jdn >= last.jdn) {
    var guess = Math.round(1948440 + (Math.floor(last.key / 12) - 1) * 354.367 + (last.key % 12) * 29.53), own = null;
    for (var k = -5; k <= 5 && own === null; k++) { var h = umm(guess + k); if (h.hd === 1 && (h.hy * 12 + h.hm - 1) === last.key) own = guess + k; }
    return umm(jdn - (own === null ? 0 : last.jdn - own));
  }
  if (jdn >= first.jdn) {
    var i = table.length - 1;
    while (table[i].jdn > jdn) i--;
    return monthOf(table[i].key, jdn - table[i].jdn + 1);
  }
  var u = umm(jdn);
  if (u.hy * 12 + u.hm - 1 < first.key) return u;
  var before = hijri(jdn - 1);
  return { hy: before.hy, hm: before.hm, hd: before.hd + 1 };
}
function hijriToJdn(hy, hm, hd) {
  var guess = Math.round(1948440 + (hy - 1) * 354.367 + (hm - 1) * 29.53 + hd - 1);
  for (var k = 0; k <= 10; k++) {
    for (var s = -1; s <= 1; s += 2) {
      var h = hijri(guess + s * k);
      if (h.hy === hy && h.hm === hm && h.hd === hd) return guess + s * k;
    }
  }
  return null;
}

function occasions(jdn, data) {
  var j = d2j(jdn), g = d2g(jdn), h = hijri(jdn), out = [];
  data.shamsi.forEach(function (f) { if (f[0] === j.jm && f[1] === j.jd) out.push({ title: f[2], off: !!f[3], kind: 's' }); });
  // اگر صفر ۲۹ روزه باشد، مناسبت روز سی‌ام در روز بیست‌ونهم می‌آید.
  var hd = h.hm === 2 && h.hd === 29 && hijri(jdn + 1).hm !== 2 ? 30 : h.hd;
  data.religious.forEach(function (f) { if (f[0] === h.hm && f[1] === hd) out.push({ title: f[2], off: !!f[3], kind: 'r' }); });
  data.gregorian.forEach(function (f) { if (f[0] === g.gm && f[1] === g.gd) out.push({ title: f[2], off: false, kind: 'g' }); });
  return out;
}

var METHODS = { tehran: { fajr: 17.7, maghrib: 4.5, isha: 14 }, leva: { fajr: 16, maghrib: 4, isha: 14 } };
var SCHOOLS = { shia: { asr: 1 }, shafii: { fajr: 18, isha: 17, asr: 1, sunni: true }, hanafi: { fajr: 18, isha: 18, asr: 2, sunni: true } };
var rad = function (d) { return d * Math.PI / 180; }, deg = function (r) { return r * 180 / Math.PI; };

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  var a = Math.floor(y / 100);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + 2 - a + Math.floor(a / 4) - 1524.5;
}
function sun(jd) {
  var d = jd - 2451545.0, g = fmod(357.529 + 0.98560028 * d, 360), q = fmod(280.459 + 0.98564736 * d, 360);
  var l = fmod(q + 1.915 * Math.sin(rad(g)) + 0.020 * Math.sin(rad(2 * g)), 360), e = 23.439 - 0.00000036 * d;
  var ra = deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(l)), Math.cos(rad(l)))) / 15;
  return { eqt: q / 15 - fmod(ra, 24), decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(l)))) };
}
function angleTime(angle, guess, before, jd, lat) {
  var s = sun(jd + guess / 24), noon = fmod(12 - s.eqt, 24);
  var c = (-Math.sin(rad(angle)) - Math.sin(rad(s.decl)) * Math.sin(rad(lat))) / (Math.cos(rad(s.decl)) * Math.cos(rad(lat)));
  if (c < -1 || c > 1) return NaN;
  var t = deg(Math.acos(c)) / 15;
  return noon + (before ? -t : t);
}
function raw(y, m, d, lat, lon, method, school) {
  var jd = julian(y, m, d) - lon / 360;
  var fajr = angleTime(school.fajr || method.fajr, 5, true, jd, lat);
  var sunrise = angleTime(0.833, 6, true, jd, lat), sunset = angleTime(0.833, 18, false, jd, lat);
  var isha = angleTime(school.isha || method.isha, 18, false, jd, lat);
  if (Math.abs(lat) > 48 && !isNaN(sunrise) && !isNaN(sunset)) {
    var limit = fmod(sunrise - sunset, 24) / 7;
    if (isNaN(fajr) || sunrise - fajr > limit) fajr = sunrise - limit;
    if (isNaN(isha) || isha - sunset > limit) isha = sunset + limit;
  }
  var decl = sun(jd + 15 / 24).decl;
  var asrAngle = -deg(Math.atan(1 / (school.asr + Math.tan(Math.abs(rad(lat - decl))))));
  return {
    fajr: fajr, sunrise: sunrise, dhuhr: fmod(12 - sun(jd + 0.5).eqt, 24), sunset: sunset,
    maghrib: angleTime(school.sunni ? 0.833 : method.maghrib, 18, false, jd, lat),
    asr: angleTime(asrAngle, 15, false, jd, lat), isha: isha
  };
}
/* ساعت‌ها به ساعت محلی؛ مثلاً 5.5 یعنی 05:30 */
function prayer(jdn, lat, lon, methodId, schoolId, zone) {
  var method = METHODS[methodId] || METHODS.tehran, school = SCHOOLS[schoolId] || SCHOOLS.shia;
  var g = d2g(jdn), n = d2g(jdn + 1), shift = zone - lon / 15;
  var a = raw(g.gy, g.gm, g.gd, lat, lon, method, school), b = raw(n.gy, n.gm, n.gd, lat, lon, method, school);
  var out = {};
  Object.keys(a).forEach(function (k) { out[k] = a[k] + shift; });
  out.imsak = out.fajr - 10 / 60;
  out.midnight = (out.sunset + b.fajr + shift + 24) / 2;
  return isNaN(out.fajr + out.sunrise + out.sunset + out.maghrib + out.midnight) ? null : out;
}
function minuteOfDay(h) { return fmod(Math.floor(h * 60 + 0.5), 1440); }

/* روی بیضی‌گونِ WGS84 (وینسنتی)، همان QiblaMath.kt؛ اگر همگرا نشد، کرهٔ ساده. */
function qibla(lat, lon) {
  var KLAT = 21.4225, KLON = 39.8262, F = 1 / 298.257223563;
  var u1 = Math.atan((1 - F) * Math.tan(rad(lat))), u2 = Math.atan((1 - F) * Math.tan(rad(KLAT))), l = rad(KLON - lon), lambda = l;
  var s1 = Math.sin(u1), c1 = Math.cos(u1), s2 = Math.sin(u2), c2 = Math.cos(u2);
  for (var i = 0; i < 100; i++) {
    var sl = Math.sin(lambda), cl = Math.cos(lambda), ss = Math.hypot(c2 * sl, c1 * s2 - s1 * c2 * cl);
    if (ss === 0) break;
    var cs = s1 * s2 + c1 * c2 * cl, sig = Math.atan2(ss, cs), sa = c1 * c2 * sl / ss, ca2 = 1 - sa * sa;
    var m = ca2 !== 0 ? cs - 2 * s1 * s2 / ca2 : 0, c = F / 16 * ca2 * (4 + F * (4 - 3 * ca2)), before = lambda;
    lambda = l + (1 - c) * F * sa * (sig + c * ss * (m + c * cs * (-1 + 2 * m * m)));
    if (Math.abs(lambda - before) < 1e-12) return fmod(deg(Math.atan2(c2 * Math.sin(lambda), c1 * s2 - s1 * c2 * Math.cos(lambda))), 360);
  }
  var y = Math.sin(l) * Math.cos(rad(KLAT)), x = Math.cos(rad(lat)) * Math.sin(rad(KLAT)) - Math.sin(rad(lat)) * Math.cos(rad(KLAT)) * Math.cos(l);
  return fmod(deg(Math.atan2(y, x)), 360);
}
function distanceKm(a, b, c, d) {
  var p1 = rad(a), p2 = rad(c), dp = p2 - p1, dl = rad(d - b);
  var h = Math.pow(Math.sin(dp / 2), 2) + Math.cos(p1) * Math.cos(p2) * Math.pow(Math.sin(dl / 2), 2);
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/* تقویم کاری */
function workDay(plan, jdn, isHoliday) {
  if (!plan.enabled) return null;
  var total = plan.blocks.reduce(function (s, b) { return s + b.days; }, 0);
  if (total <= 0) return null;
  var offset = fmod(jdn - plan.startJdn, total), block = null;
  plan.blocks.some(function (b) { if (offset < b.days) { block = b; return true; } offset -= b.days; return false; });
  var own = plan.exceptions[jdn];
  var work = own ? own.work : block.work;
  if (!own && work && plan.offWeekdays.indexOf(weekday(jdn)) >= 0) work = false;
  if (!own && work && plan.offOnHolidays && isHoliday(jdn)) work = false;
  if (!work) return { work: false, hours: 0, leave: own && own.leave };
  var from = block.work ? block : plan.blocks.filter(function (b) { return b.work; })[0] || { hours: 8, shift: 'day' };
  /* ساعتِ ویژهٔ یک روزِ هفته بر ساعتِ مرحله مقدم است */
  var special = plan.dayHours && plan.dayHours[weekday(jdn)];
  return { work: true, hours: special || from.hours, shift: from.shift, extra: !!(own && own.extra) };
}
function monthSummary(plan, jy, jm, today, isHoliday) {
  return spanSummary(plan, j2d(jy, jm, 1), monthLength(jy, jm), today, isHoliday);
}
function spanSummary(plan, start, length, today, isHoliday) {
  var out = { workDays: 0, planned: 0, done: 0, over: 0, leave: 0, mission: 0 };
  for (var d = 0; d < length; d++) {
    var jdn = start + d, w = workDay(plan, jdn, isHoliday), expected = w && w.work ? w.hours * 60 : 0;
    if (w && w.extra) { out.workDays++; var h = plan.logs[jdn]; if (h != null) { out.done += h; out.over += h; } else if (jdn <= today) { out.done += expected; out.over += expected; } continue; }
    if (expected) { out.workDays++; out.planned += expected; }
    if (w && w.leave) { if (w.leave === 'mission' || w.leave === 'sport') out.mission++; else out.leave++; }
    var log = plan.logs[jdn];
    if (log != null) { out.done += log; out.over += Math.max(0, log - expected); }
    else if (expected && jdn <= today) out.done += expected;
  }
  return out;
}

/* جای خورشید از روی مکان و ساعت، همان SunMath برنامهٔ اندروید (آزیموت از شمال واقعی). */
function sunAt(lat, lon, ms) {
  var R = Math.PI / 180, n = ms / 86400000 + 2440587.5 - 2451545;
  var g = fmod(357.528 + 0.9856003 * n, 360) * R;
  var L = (fmod(280.46 + 0.9856474 * n, 360) + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)) * R;
  var e = (23.439 - 0.0000004 * n) * R;
  var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  var H = fmod(280.46061837 + 360.98564736629 * n + lon, 360) * R - ra, p = lat * R;
  var el = Math.asin(Math.sin(p) * Math.sin(dec) + Math.cos(p) * Math.cos(dec) * Math.cos(H));
  var az = Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(p) - Math.sin(p) * Math.cos(H));
  return { az: fmod(az / R, 360), el: el / R };
}

/* انحراف مغناطیسی (درجه، شرق مثبت) با مدل جهانی WMM2025 (NOAA/BGS، مالکیت عمومی)، معتبر تا پایان ۲۰۲۹. */
var WMM = '-29351.8 0 12 0,-1410.8 4545.4 9.7 -21.5,-2556.6 0 -11.6 0,2951.1 -3133.6 -5.2 -27.7,1649.3 -815.1 -8 -12.1,1361 0 -1.3 0,-2404.1 -56.6 -4.2 4,1243.8 237.5 .4 -.3,453.6 -549.5 -15.6 -4.1,895 0 -1.6 0,799.5 278.6 -2.4 -1.1,55.7 -133.9 -6 4.1,-281.1 212 5.6 1.6,12.1 -375.6 -7 -4.4,-233.2 0 .6 0,368.9 45.4 1.4 -.5,187.2 220.2 0 2.2,-138.7 -122.9 .6 .4,-142 43 2.2 1.7,20.9 106.1 .9 1.9,64.4 0 -.2 0,63.8 -18.4 -.4 .3,76.9 16.8 .9 -1.6,-115.7 48.8 1.2 -.4,-40.9 -59.8 -.9 .9,14.9 10.9 .3 .7,-60.7 72.7 .9 .9,79.5 0 0 0,-77 -48.9 -.1 .6,-8.8 -14.4 -.1 .5,59.3 -1 .5 -.8,15.8 23.4 -.1 0,2.5 -7.4 -.8 -1,-11.1 -25.1 -.8 .6,14.2 -2.3 .8 -.2,23.2 0 -.1 0,10.8 7.1 .2 -.2,-17.5 -12.6 0 .5,2 11.4 .5 -.4,-21.7 -9.7 -.1 .4,16.9 12.7 .3 -.5,15 .7 .2 -.6,-16.8 -5.2 0 .3,.9 3.9 .2 .2,4.6 0 0 0,7.8 -24.8 -.1 -.3,3 12.2 .1 .3,-.2 8.3 .3 -.3,-2.5 -3.3 -.3 .3,-13.1 -5.2 0 .2,2.4 7.2 .3 -.1,8.6 -.6 -.1 -.2,-8.7 .8 .1 .4,-12.9 10 -.1 .1,-1.3 0 .1 0,-6.4 3.3 0 0,.2 0 .1 0,2 2.4 .1 -.2,-1 5.3 0 .1,-.6 -9.1 -.3 -.1,-.9 .4 0 .1,1.5 -4.2 -.1 0,.9 -3.8 -.1 -.1,-2.7 .9 0 .2,-3.9 -9.1 0 0,2.9 0 0 0,-1.5 0 0 0,-2.5 2.9 0 .1,2.4 -.6 0 0,-.6 .2 0 .1,-.1 .5 -.1 0,-.6 -.3 0 0,-.1 -1.2 0 .1,1.1 -1.7 -.1 0,-1 -2.9 -.1 0,-.2 -1.8 -.1 0,2.6 -2.3 -.1 0,-2 0 0 0,-.2 -1.3 0 0,.3 .7 0 0,1.2 1 0 -.1,-1.3 -1.4 0 .1,.6 0 0 0,.6 .6 .1 0,.5 -.1 0 0,-.1 .8 0 0,-.4 .1 0 0,-.2 -1 -.1 0,-1.3 .1 0 0,-.7 .2 -.1 -.1'.split(',').map(function (r) { return r.split(' ').map(Number); });
function declination(lat, lon, ms) {
  var R = Math.PI / 180, t = 1970 + ms / 31556952000 - 2025;
  var a = 6378.137, e2 = 0.00669437999014, sp = Math.sin(lat * R), N = a / Math.sqrt(1 - e2 * sp * sp);
  var x = N * Math.cos(lat * R), z = N * (1 - e2) * sp, r = Math.sqrt(x * x + z * z);
  var c = z / r, s = Math.max(x / r, 1e-10), P = [[1]], dP = [[0]], X = 0, Y = 0, Z = 0, i = 0;
  for (var n = 1; n <= 12; n++) {
    P[n] = []; dP[n] = [];
    var q = Math.pow(6371.2 / r, n + 2);
    for (var m = 0; m <= n; m++) {
      if (m === n) {
        var f = n === 1 ? 1 : Math.sqrt(1 - 1 / (2 * n));
        P[n][m] = f * s * P[n - 1][m - 1]; dP[n][m] = f * (s * dP[n - 1][m - 1] + c * P[n - 1][m - 1]);
      } else {
        var K = Math.sqrt(n * n - m * m), J = 0, p2 = 0, d2 = 0;
        if (m <= n - 2) { J = Math.sqrt((n - 1) * (n - 1) - m * m); p2 = P[n - 2][m]; d2 = dP[n - 2][m]; }
        P[n][m] = ((2 * n - 1) * c * P[n - 1][m] - J * p2) / K;
        dP[n][m] = ((2 * n - 1) * (c * dP[n - 1][m] - s * P[n - 1][m]) - J * d2) / K;
      }
      var w = WMM[i++], g = w[0] + t * w[2], h = w[1] + t * w[3], cm = Math.cos(m * lon * R), sm = Math.sin(m * lon * R);
      X += q * (g * cm + h * sm) * dP[n][m];
      Y += q * m * (g * sm - h * cm) * P[n][m] / s;
      Z -= q * (n + 1) * (g * cm + h * sm) * P[n][m];
    }
  }
  var psi = Math.asin(c) - lat * R;
  return Math.atan2(Y, X * Math.cos(psi) - Z * Math.sin(psi)) / R;
}

setHijriTable(BUILTIN);
var api = { setHijriTable: setHijriTable, g2d: g2d, d2g: d2g, j2d: j2d, d2j: d2j, monthLength: monthLength, weekday: weekday, hijri: hijri, hijriToJdn: hijriToJdn,
  occasions: occasions, prayer: prayer, minuteOfDay: minuteOfDay, qibla: qibla, distanceKm: distanceKm, sun: sunAt, declination: declination, workDay: workDay, monthSummary: monthSummary, spanSummary: spanSummary, fmod: fmod };
if (typeof module !== 'undefined') module.exports = api; else root.Core = api;
})(this);
