/* آب‌وهوا: همان منبع و همان روشِ ترکیبِ WeatherData.kt در نسخهٔ اندروید (Open-Meteo، سه مدل). */
(function (root) {
'use strict';
var STORE = 'avaye-weather', FRESH = 15 * 60000, STALE = 3 * 3600000, SKIP = 2 * 60000;
var W = { ecmwf_ifs025: 0.5, icon_seamless: 0.3, gfs_seamless: 0.2 }, MODELS = Object.keys(W);
var WEEK = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
var TEXT = { 0: 'آسمان صاف', 1: 'تقریباً صاف', 2: 'نیمه‌ابری', 3: 'ابری', 45: 'مه', 48: 'مه یخ‌زده', 51: 'نم‌نم باران ضعیف', 53: 'نم‌نم باران', 55: 'نم‌نم باران شدید', 56: 'نم‌نم باران یخ‌زده', 57: 'نم‌نم باران یخ‌زده',
  61: 'باران ضعیف', 63: 'باران', 65: 'باران شدید', 66: 'باران یخ‌زده', 67: 'باران یخ‌زده', 71: 'برف ضعیف', 73: 'برف', 75: 'برف شدید', 77: 'دانه‌های برف', 80: 'رگبار ضعیف', 81: 'رگبار', 82: 'رگبار شدید', 85: 'رگبار برف', 86: 'رگبار برف شدید', 95: 'رعد و برق', 96: 'رعد و برق با تگرگ', 97: 'رعد و برق شدید', 99: 'رعد و برق با تگرگ' };
function emoji(c, day) {
  if (c === 0) return day ? '☀️' : '🌙';
  if (c === 1) return day ? '🌤️' : '🌙';
  if (c === 2) return day ? '⛅' : '☁️';
  if (c === 3) return '☁️';
  if (c === 45 || c === 48) return '🌫️';
  if (c <= 57) return '🌦️';
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) return '❄️';
  return c >= 95 ? '⛈️' : '🌧️';
}

function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
function mode(codes) {
  var n = {}, best = codes[0];
  codes.forEach(function (c) { n[c] = (n[c] || 0) + 1; });
  codes.forEach(function (c) { if (n[c] > n[best]) best = c; });
  return best;
}
/* باران و برف فقط وقتی بیشترِ مدل‌ها ببینند */
function skyCode(codes) {
  var wet = codes.filter(function (c) { return c >= 51; });
  return mode(wet.length * 2 > codes.length ? wet : codes.filter(function (c) { return c < 51; }));
}
function blend(pairs) {
  var s = 0, w = 0;
  pairs.forEach(function (p) { s += W[p[0]] * p[1]; w += W[p[0]]; });
  return s / w;
}
function consensus(sec, current) {
  var out = {}, bases = {};
  Object.keys(sec).forEach(function (k) {
    var m = MODELS.filter(function (x) { return k.slice(-x.length - 1) === '_' + x; })[0];
    if (m) bases[k.slice(0, -m.length - 1)] = true; else out[k] = sec[k];
  });
  Object.keys(bases).forEach(function (base) {
    var have = MODELS.filter(function (m) { return sec[base + '_' + m] !== undefined; });
    function join(get) {
      var pairs = [];
      have.forEach(function (m) { var v = get(sec[base + '_' + m]); if (num(v) !== null) pairs.push([m, v]); });
      if (!pairs.length) return null;
      var vals = pairs.map(function (p) { return p[1]; });
      return base === 'weather_code' ? (current ? mode(vals) : skyCode(vals)) : blend(pairs);
    }
    var first = sec[base + '_' + have[0]];
    if (Array.isArray(first)) {
      out[base] = typeof first.filter(function (v) { return v !== null; })[0] === 'string' ? first : first.map(function (_, i) { return join(function (a) { return a[i]; }); });
    } else out[base] = typeof first === 'string' ? first : join(function (v) { return v; });
  });
  return out;
}
/* کدِ صاف تا ابری با پوشش ابر سنجیده می‌شود */
function byCloud(code, cloud) {
  if (code > 3 || cloud === null) return code;
  return cloud <= 12 ? 0 : cloud <= 37 ? 1 : cloud <= 87 ? 2 : 3;
}
function realCode(code, mm, chance) {
  return [51, 53, 61, 80].indexOf(code) >= 0 && mm !== null && mm < 0.2 && (chance === null || chance < 40) ? 3 : code;
}

function parse(raw, air) {
  var c = consensus(raw.current, true), h = consensus(raw.hourly), d = consensus(raw.daily);
  if (num(c.temperature_2m) === null) throw new Error('no temperature');
  var start = Math.max(0, h.time.indexOf(String(c.time).slice(0, 13) + ':00'));
  var clouds = {};
  h.time.forEach(function (t, i) {
    var hr = +t.slice(11, 13), v = num(h.cloud_cover[i]);
    if (hr >= 6 && hr <= 18 && v !== null) (clouds[t.slice(0, 10)] = clouds[t.slice(0, 10)] || []).push(v);
  });
  var mean = function (a) { return a ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
  var a = air && air.current;
  return {
    offset: raw.utc_offset_seconds || 0,
    past: h.time.slice(Math.max(0, start - 4), start + 2).map(function (t, i) { return [t, num(h.temperature_2m[Math.max(0, start - 4) + i])]; }),
    now: { temp: c.temperature_2m, feels: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), wind: num(c.wind_speed_10m), dir: num(c.wind_direction_10m), gust: num(c.wind_gusts_10m),
      pressure: num(c.pressure_msl), cloud: num(c.cloud_cover), dew: num(c.dew_point_2m), code: byCloud(num(c.weather_code) || 0, num(c.cloud_cover)), day: c.is_day !== 0 && c.is_day !== null,
      uv: num(h.uv_index[start]), visibility: num(h.visibility[start]) },
    hours: h.time.map(function (t, i) {
      var p = num(h.precipitation_probability[i]);
      return { t: t, temp: num(h.temperature_2m[i]), rain: p, code: byCloud(realCode(num(h.weather_code[i]) || 0, num(h.precipitation[i]), p), num(h.cloud_cover[i])), day: h.is_day[i] > 0.5 };
    }).slice(start).filter(function (x) { return x.temp !== null; }),
    days: d.time.map(function (date, i) {
      return { date: date, code: byCloud(num(d.weather_code[i]) || 0, mean(clouds[date])), max: num(d.temperature_2m_max[i]), min: num(d.temperature_2m_min[i]), sunrise: d.sunrise[i], sunset: d.sunset[i],
        uv: num(d.uv_index_max[i]), mm: num(d.precipitation_sum[i]), rain: num(d.precipitation_probability_max[i]), wind: num(d.wind_speed_10m_max[i]) };
    }).filter(function (x) { return x.max !== null && x.min !== null; }),
    air: a && num(a.us_aqi) !== null ? { aqi: Math.round(a.us_aqi), pm25: num(a.pm2_5), pm10: num(a.pm10) } : null
  };
}

var fa = function (v) { return String(v).replace(/\d/g, function (d) { return '۰۱۲۳۴۵۶۷۸۹'[d]; }).replace('.', '٫'); };
var whole = function (v) { return fa(Math.round(v)); };
var deg = function (v) { var r = Math.round(v); return '<bdi dir="ltr">' + (r < 0 ? '−' : '') + fa(Math.abs(r)) + '°</bdi>'; };
var hhmm = function (s) { return s ? fa(s.slice(11, 16)) : '—'; };
var uvLevel = function (v) { return v < 3 ? 'کم' : v < 6 ? 'متوسط' : v < 8 ? 'زیاد' : v < 11 ? 'بسیار زیاد' : 'خطرناک'; };
var AQI = [[50, 'پاک', '#3fb950'], [100, 'قابل قبول', '#e3b341'], [150, 'ناسالم برای گروه‌های حساس', '#f0883e'], [200, 'ناسالم', '#f85149'], [300, 'بسیار ناسالم', '#a371f7'], [1e9, 'خطرناک', '#8b1a2b']];
var DIRS = ['شمال', 'شمال شرقی', 'شرق', 'جنوب شرقی', 'جنوب', 'جنوب غربی', 'غرب', 'شمال غربی'];

function strip(hours, nowFirst) {
  return '<div class="wx-hours">' + hours.map(function (h, i) {
    return '<div><small>' + (nowFirst && !i ? 'اکنون' : fa(h.t.slice(11, 13))) + '</small><span>' + emoji(h.code, h.day) + '</span><b>' + deg(h.temp) + '</b><i>' + (h.rain >= 20 ? whole(h.rain) + '٪' : '&nbsp;') + '</i></div>';
  }).join('') + '</div>';
}
function view(r, at) {
  var local = new Date(Date.now() + r.offset * 1000).toISOString(), date = local.slice(0, 10), hour = local.slice(0, 13);
  var days = r.days.filter(function (d) { return d.date >= date; }), hours = r.hours.filter(function (h) { return h.t.slice(0, 13) >= hour; });
  var n = r.now, today = days[0], old = Date.now() - at > 3 * 3600000, tiles = [];
  if (!today) return '<div class="card"><p class="red">اطلاعات ذخیره‌شده قدیمی است؛ به اینترنت وصل شوید.</p><button class="main gap" data-wx="refresh">تلاش دوباره</button></div>';
  var tile = function (icon, title, val, sub) { tiles.push('<div><small>' + icon + ' ' + title + '</small><b>' + val + '</b>' + (sub ? '<i>' + sub + '</i>' : '') + '</div>'); };
  if (n.humidity !== null) tile('💧', 'رطوبت', whole(n.humidity) + '٪', n.dew !== null ? 'نقطهٔ شبنم ' + deg(n.dew) : '');
  if (n.wind !== null) tile('💨', 'باد', whole(n.wind) + ' <u>km/h</u>', [n.dir !== null ? 'از ' + DIRS[Math.round(n.dir / 45) % 8] : '', n.gust !== null ? 'تندباد ' + whole(n.gust) : ''].filter(Boolean).join(' · '));
  if (n.pressure !== null) tile('🧭', 'فشار هوا', whole(n.pressure) + ' <u>hPa</u>');
  if (n.uv !== null) tile('🕶️', 'فرابنفش', whole(n.uv) + ' <u>' + uvLevel(n.uv) + '</u>', today.uv !== null ? 'بیشینهٔ امروز ' + whole(today.uv) : '');
  if (n.visibility !== null) tile('👁️', 'دید افقی', n.visibility >= 1000 ? whole(n.visibility / 1000) + ' <u>کیلومتر</u>' : whole(n.visibility) + ' <u>متر</u>');
  if (n.cloud !== null) tile('☁️', 'پوشش ابر', whole(n.cloud) + '٪');
  if (today.mm !== null) tile('🌧️', 'بارش امروز', fa(today.mm.toFixed(1)) + ' <u>میلی‌متر</u>', today.rain !== null ? 'احتمال ' + whole(today.rain) + '٪' : '');
  var level = r.air && AQI.filter(function (x) { return r.air.aqi <= x[0]; })[0];
  var warn = (old ? '<div class="card"><p class="red">این اطلاعات قدیمی است؛ به اینترنت وصل شوید.</p></div>' : '');
  var now = '<section class="card wx-now"><span>' + emoji(n.code, n.day) + '</span><b>' + deg(n.temp) + '</b><p>' + (TEXT[n.code] || 'نامشخص') + '</p><p class="soft">' + (n.feels !== null ? 'احساس واقعی ' + deg(n.feels) + ' · ' : '') + 'بیشینه ' + deg(today.max) + ' · کمینه ' + deg(today.min) + '</p></section>';
  var hourly = '<div class="card"><h2>پیش‌بینی ساعتی</h2>' + strip(hours.slice(0, 24), true) + '</div>';
  var detail = '<div class="card"><h2>جزئیات هوا</h2><div class="wx-tiles">' + tiles.join('') + '</div></div>';
  var air = (r.air ? '<div class="card"><h2>کیفیت هوا (AQI)</h2><p><b class="wx-aqi" style="background:' + level[2] + '">' + fa(r.air.aqi) + '</b> ' + level[1] + '</p><p class="soft">' + [r.air.pm25 !== null ? 'PM2.5: ' + whole(r.air.pm25) : '', r.air.pm10 !== null ? 'PM10: ' + whole(r.air.pm10) : ''].filter(Boolean).join(' · ') + ' میکروگرم بر مترمکعب</p></div>' : '');
  var sun = '<div class="card"><h2>طلوع و غروب</h2><div class="row"><span>🌅 ' + hhmm(today.sunrise) + '</span><span>🌇 ' + hhmm(today.sunset) + '</span></div></div>';
  var week = '<div class="card wx-days"><h2>پیش‌بینی ' + fa(days.length) + ' روز آینده</h2>' + days.map(function (d, i) {
      var p = d.date.split('-'), dt = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
      var label = i === 0 ? 'امروز' : i === 1 ? 'فردا' : WEEK[dt.getUTCDay()];
      return '<details class="wx-day" data-date="' + d.date + '"><summary><span>' + label + '<small>' + dt.toLocaleDateString('fa-IR-u-ca-persian', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + '</small></span><em>' + emoji(d.code, true) + '</em><i>' + (d.rain >= 20 ? whole(d.rain) + '٪' : '') + '</i><b>' + deg(d.max) + '</b><span class="soft">' + deg(d.min) + '</span></summary>' +
        '<p class="soft">' + (TEXT[d.code] || '') + (d.wind !== null ? ' · باد تا ' + whole(d.wind) + ' km/h' : '') + ' · طلوع ' + hhmm(d.sunrise) + ' · غروب ' + hhmm(d.sunset) + '</p>' + '</details>';
    }).join('') + '</div>';
  /* رایانه: عکسِ بزرگ کنارِ روزهای آینده، سپس ساعتی و جزئیات در تمام عرض */
  if (root.DESKTOP) return warn + '<div class="wx-top">' + now + week + '</div>' + hourly + '<div class="wx-bottom">' + detail + '<div>' + air + sun + '</div></div>';
  return warn + now + hourly + detail + air + sun + week;
}

function fill(box) {
  var data = current && (memory[current.key] || stored()[current.key]);
  if (!data || !box.open || box.querySelector('.wx-hours')) return;
  var hour = new Date(Date.now() + data.report.offset * 1000).toISOString().slice(0, 13);
  var own = data.report.hours.filter(function (h) { return h.t.slice(0, 10) === box.dataset.date && h.t.slice(0, 13) >= hour; });
  if (own.length) box.insertAdjacentHTML('beforeend', strip(own));
}
function address(lat, lon) {
  var at = '?latitude=' + lat.toFixed(4) + '&longitude=' + lon.toFixed(4) + '&timezone=auto';
  return ['https://api.open-meteo.com/v1/forecast' + at +
    '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,dew_point_2m' +
    '&hourly=temperature_2m,precipitation,precipitation_probability,weather_code,is_day,uv_index,visibility,cloud_cover' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max' +
    '&forecast_days=10&models=' + MODELS.join(','), 'https://air-quality-api.open-meteo.com/v1/air-quality' + at + '&current=us_aqi,pm2_5,pm10'];
}
var memory = {}, busy = {}, failed = {}, current = null, expired = 0;
/* پس از برگشتن به برنامه، دادهٔ قدیمی‌تر از یک دقیقه دوباره گرفته می‌شود */
function expire() { expired = Date.now() - SKIP; failed = {}; busy = {}; shared = null; }
function stored() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
function keep(key, data) {
  memory[key] = data;
  var all = stored();
  all[key] = data;
  Object.keys(all).sort(function (a, b) { return all[b].at - all[a].at; }).slice(4).forEach(function (k) { delete all[k]; });
  try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { /* حافظه پر است؛ فقط همین‌بار نشان داده می‌شود */ }
}
/* بالای صفحه نشان می‌دهد دما از فرودگاه آمده یا نه، و اگر نه چرا */
function airNote(r) {
  if (r.station) {
    var min = Math.max(0, Math.round((Date.now() / 1000 - r.obs) / 60));
    return '✈️ اندازه‌گیری فرودگاه ' + r.station + ' (' + fa(r.km) + ' کیلومتر)' + (has(r.obs) ? ' · ' + fa(min) + ' دقیقه پیش' + (min > 60 ? '؛ ترکیب با پیش‌بینی' : '') : '');
  }
  if (r.air_note === 'wait') return 'در حال دریافت گزارش فرودگاه…';
  return r.air_note === 'nofile' ? '⚠️ فایل گزارش فرودگاه‌ها دریافت نشد؛ فقط پیش‌بینی است.' : 'گزارش تازه‌ای از فرودگاه نزدیک نیست؛ فقط پیش‌بینی است.';
}
function draw() {
  var box = document.getElementById('wx');
  if (!box || !current) return;
  var key = current.key, data = memory[key] || stored()[key];
  var open = [].map.call(box.querySelectorAll('details'), function (d) { return d.open; });
  var note = busy[key] ? 'در حال دریافت آب‌وهوا…' : failed[key] ? (data ? 'به‌روزرسانی انجام نشد؛ آخرین اطلاعات ذخیره‌شده نمایش داده می‌شود.' : 'دریافت آب‌وهوا ممکن نشد. اینترنت را بررسی کنید.') : '';
  box.innerHTML = (note ? '<div class="card"><p class="soft">' + note + '</p></div>' : '') + (data && !busy[key] && Date.now() - data.at > STALE ? '<div class="card"><p class="red">این اطلاعات بیش از سه ساعت قدیمی است.</p></div>' : '') + (data ? '<div class="card"><p class="soft">' + airNote(data.report) + '</p></div>' + view(data.report, data.at) : '') +
    (busy[key] ? '' : '<button class="main" data-wx="refresh">به‌روزرسانی</button>') +
    '<p class="soft center gap">' + (data ? 'آخرین دریافت: ' + new Date(data.at).toLocaleString('fa-IR', { dateStyle: 'short', timeStyle: 'short' }) + '<br>' : '') + 'داده: Open-Meteo.com (CC BY 4.0) · برآورد مدل هواشناسی</p>';
  box.querySelectorAll('details').forEach(function (d, i) { d.open = !!open[i]; fill(d); });
  paint(box);
}
/* عکسِ شهر کم‌رنگ پشتِ کارتِ دما، با توضیح و نام عکاس */
function paint(box) {
  var card = box.querySelector('.wx-now');
  if (!card || !root.CityPhoto) return;
  var p = root.CityPhoto.get(current.key, current.city[0], draw);
  if (!p) return;
  var veil = 'color-mix(in srgb,var(--card) 70%,transparent)';
  if (root.DESKTOP) veil = 'transparent 30%,rgba(5,10,30,.82)';
  else veil = veil + ',' + veil;
  card.classList.add('has-photo');
  card.style.background = 'linear-gradient(' + veil + '),url("' + p.data + '") center/cover';
  var note = document.createElement('p'), link = document.createElement('a');
  note.className = 'wx-photo';
  note.textContent = p.caption;
  link.textContent = 'تصویر: ' + p.credit;
  if (/^https:/.test(p.page)) { link.href = p.page; link.target = '_blank'; link.rel = 'noopener'; }
  note.appendChild(link);
  card.appendChild(note);
}
function get(url, ms) {
  var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, ms || 15000);
  return fetch(url, { signal: stop.signal }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).finally(function () { clearTimeout(timer); });
}
/* مثل نسخهٔ اصلی: هر درخواست یک بار و هر مکان تا سه بار دوباره امتحان می‌شود */
/* گزارش فرودگاه‌ها؛ همان داده و همان قاعدهٔ نسخهٔ اصلی (WeatherMetar) */
var METAR = 'https://raw.githubusercontent.com/mohammad123444/download-Avay-e.Sepehr/metar-data/metar.json';
var COVER = { CLR: 0, SKC: 0, FEW: 18, SCT: 43, BKN: 75, OVC: 100, OVX: 100 };
function has(v) { return typeof v === 'number' && isFinite(v); }
/* گزارش هر فرودگاه تا سه ساعت (از زمان اندازه‌گیری) نگه داشته می‌شود؛ اگر در دریافت بعدی نبود یا دریافت نشد، همان قبلی به کار می‌رود */
/* دما تا یک ساعت کامل اثر دارد و تا سه ساعت کم‌کم کم می‌شود؛ باد و ابر و پدیده‌ها زود عوض می‌شوند و فقط تا نود دقیقه */
var KEEP = 3 * 3600, FULL = 3600, SKY = 90 * 60, SAVED = 'avaye-metar';
function remember(list) {
  var old = [], newest = {};
  try { old = JSON.parse(localStorage.getItem(SAVED)) || []; } catch (e) { /* خراب است؛ از نو */ }
  old.concat(list || []).forEach(function (r) {
    if (!r || Date.now() / 1000 - r.obsTime > KEEP) return;
    if (!newest[r.icaoId] || r.obsTime >= newest[r.icaoId].obsTime) newest[r.icaoId] = r;
  });
  var kept = Object.keys(newest).map(function (k) { return newest[k]; });
  try { localStorage.setItem(SAVED, JSON.stringify(kept)); } catch (e) { /* حافظه پر است */ }
  return kept.length ? kept : list;
}
function old(r) { return Date.now() / 1000 - r.obsTime > SKY ? 1 : 0; }
/* دمای پیش‌بینی در لحظهٔ اندازه‌گیری، تا فقط «خطای پیش‌بینی» به دمای الان منتقل شود */
function modelAt(report, sec) {
  var x = sec + report.offset, list = report.past || [];
  for (var i = 1; i < list.length; i++) {
    var a = Date.parse(list[i - 1][0] + ':00Z') / 1000, b = Date.parse(list[i][0] + ':00Z') / 1000;
    if (x >= a && x <= b && has(list[i - 1][1]) && has(list[i][1])) return list[i - 1][1] + (list[i][1] - list[i - 1][1]) * (x - a) / (b - a);
  }
  return null;
}
function station(list, lat, lon, elev) {
  var R = Math.PI / 180, newest = {};
  list.forEach(function (r) { if (!newest[r.icaoId] || r.obsTime > newest[r.icaoId].obsTime) newest[r.icaoId] = r; });
  return Object.keys(newest).map(function (k) {
    var r = newest[k];
    var c = Math.sin(lat * R) * Math.sin(r.lat * R) + Math.cos(lat * R) * Math.cos(r.lat * R) * Math.cos((r.lon - lon) * R);
    return { r: r, km: Math.acos(Math.max(-1, Math.min(1, c))) * 6371 };
  }).filter(function (x) {
    return x.km <= 60 && has(x.r.temp) && Date.now() / 1000 - x.r.obsTime <= KEEP && !(has(elev) && has(x.r.elev) && Math.abs(elev - x.r.elev) > 300);
  }).sort(function (a, b) { return (old(a.r) - old(b.r)) || a.km - b.km; })[0];
}
function measure(report, found) {
  if (!found) return report;
  var r = found.r, n = report.now, was = n.temp;
  var age = Math.max(0, Date.now() / 1000 - r.obsTime), weight = Math.min(1, Math.max(0, (KEEP - age) / (KEEP - FULL)));
  var then = modelAt(report, r.obsTime);
  var shift = (r.temp - (then === null ? was : then)) * weight;
  report.station = r.icaoId; report.km = Math.round(found.km); report.obs = r.obsTime;
  n.temp = was + shift;
  if (has(n.feels)) n.feels += shift;
  var bias = Math.abs(shift) <= 10 ? shift : 0;
  report.hours.slice(0, 6).forEach(function (h, i) { h.temp += bias * (1 - i / 6); });
  if (age > SKY) return report;
  var covers = (r.clouds || []).map(function (l) { return COVER[l.cover]; }).filter(has);
  var cloud = covers.length ? Math.max.apply(null, covers) : has(COVER[r.cover]) ? COVER[r.cover] : null;
  if (cloud === null && /\b(CAVOK|NSC|NCD)\b/.test((r.rawOb || '') + ' ' + (r.cover || ''))) cloud = Math.min(has(n.cloud) ? n.cloud : 25, 25);
  var w = (r.wxString || '').split(' ').filter(function (x) { return x.indexOf('VC') !== 0; }).join(' ');
  var wmo = /TS/.test(w) ? 95 : /SN|SG/.test(w) ? 73 : /SH/.test(w) && /RA/.test(w) ? 80 : /RA/.test(w) ? 61 : /DZ/.test(w) ? 51 : /FG/.test(w) ? 45 : null;
  if (has(r.dewp)) {
    var e = function (x) { return Math.exp(17.625 * x / (243.04 + x)); };
    n.dew = r.dewp;
    n.humidity = Math.max(1, Math.min(100, Math.round(100 * e(r.dewp) / e(r.temp))));
  }
  if (cloud !== null) n.cloud = cloud;
  if (has(r.wspd)) n.wind = r.wspd * 1.852;
  if (has(r.wgst)) n.gust = r.wgst * 1.852;
  if (has(r.wdir)) n.dir = r.wdir;
  if (has(r.altim)) n.pressure = r.altim;
  n.code = wmo !== null ? wmo : byCloud(n.code >= 51 ? 3 : n.code, cloud);
  return report;
}
var done = {};
function keyOf(city) { return city[1].toFixed(4) + ',' + city[2].toFixed(4); }
function load(city, force) {
  var key = keyOf(city), data = memory[key] || stored()[key];
  /* پس از خطا تا یک دقیقه خودکار دوباره نمی‌پرسد */
  var wait = failed[key] && Date.now() - failed[key] < 60000;
  if (busy[key]) return;
  if (!force && (wait || (data && data.report.air_note !== 'wait' && Date.now() - data.at <= FRESH && !(data.at < expired)))) return;
  busy[key] = true;
  delete failed[key];
  var urls = address(city[1], city[2]), limits = [8000, 12000, 15000];
  /* پیش‌بینی همین که رسید نشان داده می‌شود؛ کیفیت هوا و فرودگاه منتظرش نمی‌گذارند */
  (function attempt(n) {
    get(urls[0], limits[n]).then(function (raw) {
      var air = null, list, at = Date.now();
      function put() {
        var report = parse(raw, air);
        report.air_note = list === undefined ? 'wait' : list ? 'none' : 'nofile';
        try { if (list) report = measure(report, station(list, city[1], city[2], raw.elevation)); } catch (e) { /* گزارش خراب است؛ همان پیش‌بینی */ }
        keep(key, { at: at, report: report });
      }
      put(); finish();
      var more = function () { try { put(); } catch (e) { return; } draw(); };
      get(urls[1], 10000).then(function (x) { air = x; more(); }, function () {});
      airports().then(function (x) { list = x; more(); });
    }).catch(function () {
      if (n < 2 && !document.hidden) return setTimeout(function () { attempt(n + 1); }, (n + 1) * 2000);
      failed[key] = Date.now(); finish();
    });
  })(0);
  function finish() {
    delete busy[key]; draw();
    var waiting = done[key]; delete done[key];
    if (waiting && !failed[key]) waiting();
  }
}
/* یک بار برای همهٔ مکان‌ها؛ اگر GitHub کند بود از آینهٔ دوم */
var shared = null, sharedAt = 0;
function airports() {
  if (shared && Date.now() - sharedAt < 60000) return shared;
  sharedAt = Date.now();
  var mirror = 'https://cdn.jsdelivr.net/gh/mohammad123444/download-Avay-e.Sepehr@metar-data/metar.json';
  shared = get(METAR + '?t=' + Math.floor(Date.now() / 300000), 6000)
    .catch(function () { return get(mirror, 6000); })
    .catch(function () { shared = null; return null; })
    .then(remember);
  return shared;
}
/* پس از هر بار ساخت صفحه صدا زده می‌شود */
function show(city, force) {
  current = { key: keyOf(city), city: city };
  load(city, force);
  draw();
}
/* همهٔ مکان‌ها با هم تازه می‌شوند */
function all(cities, force) { cities.forEach(function (c) { load(c, force); }); draw(); }
if (root.document) {
  document.addEventListener('click', function (e) { if (e.target.closest('[data-wx="refresh"]') && current) show(current.city, true); });
  document.addEventListener('toggle', function (e) { if (e.target.classList && e.target.classList.contains('wx-day')) fill(e.target); }, true);
}
/* هوای همین ساعت برای آسمانِ سربرگ؛ از همان نسخهٔ ذخیره‌شده، و اگر کهنه بود یک بار تازه می‌شود */
function sky(city, ready) {
  var key = keyOf(city), data = memory[key] || stored()[key];
  if (!data || Date.now() - data.at > FRESH || data.at < expired) { done[key] = ready; load(city, false); }
  if (!data || Date.now() - data.at > 6 * 3600000) return null;
  var hour = new Date(Date.now() + data.report.offset * 1000).toISOString().slice(0, 13);
  var now = data.report.hours.filter(function (h) { return h.t.slice(0, 13) === hour; })[0];
  return now ? now.code : null;
}
root.Weather = { sky: sky, show: show, expire: expire, all: all, parse: parse, view: view };
})(typeof window !== 'undefined' ? window : globalThis);
