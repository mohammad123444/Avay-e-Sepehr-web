/* شکار آسمان: دوربین + حسگر جهت. محاسبات همان نسخهٔ اندروید است. */
(function () {
var STARS = `شباهنگ|6.752|-16.72|-1.46|سگ بزرگ · ۸٫۶ سال نوری · پرنورترین ستارهٔ شب
سهیل|6.399|-52.70|-0.74|شاه‌تخته · ۳۱۰ سال نوری
سماک رامح|14.261|19.18|-0.05|گاوران · ۳۷ سال نوری · غول نارنجی
نسر واقع|18.616|38.78|0.03|چنگ · ۲۵ سال نوری
عیوق|5.278|46.00|0.08|ارابه‌ران · ۴۳ سال نوری
رِجل|5.242|-8.20|0.13|جبار · ۸۶۰ سال نوری · ابرغول آبی
شِعرای شامی|7.655|5.22|0.34|سگ کوچک · ۱۱ سال نوری
ابط‌الجوزا|5.919|7.41|0.50|جبار · حدود ۵۵۰ سال نوری · ابرغول سرخ
نسر طایر|19.846|8.87|0.77|عقاب · ۱۷ سال نوری
دَبَران|4.599|16.51|0.86|ثور · ۶۵ سال نوری
قلب‌العقرب|16.490|-26.43|1.06|عقرب · حدود ۵۵۰ سال نوری
سماک اعزل|13.420|-11.16|0.98|سنبله · ۲۵۰ سال نوری
رأس پسین|7.755|28.03|1.14|دوپیکر · ۳۴ سال نوری
فم‌الحوت|22.961|-29.62|1.16|ماهی جنوبی · ۲۵ سال نوری
دَنَب|20.690|45.28|1.25|دجاجه · بیش از ۱۴۰۰ سال نوری
قلب‌الاسد|10.139|11.97|1.35|اسد · ۷۹ سال نوری
رأس پیشین|7.577|31.89|1.58|دوپیکر · ۵۱ سال نوری
بلاتریکس|5.419|6.35|1.64|جبار
النیلام|5.604|-1.20|1.69|کمربند جبار
النطاق|5.679|-1.94|1.77|کمربند جبار
منطقه|5.533|-0.30|2.23|کمربند جبار
سیف|5.796|-9.67|2.07|جبار
دُبّه|11.062|61.75|1.79|دب اکبر
مِراق|11.031|56.38|2.37|دب اکبر
فَخِذ|11.897|53.69|2.44|دب اکبر
مَغرِز|12.257|57.03|3.31|دب اکبر
جَون|12.900|55.96|1.77|دب اکبر
عَناق|13.399|54.93|2.23|دب اکبر
قائد|13.792|49.31|1.86|دب اکبر
ستارهٔ قطبی|2.530|89.26|1.98|دب اصغر · شمال را نشان می‌دهد
صدر|0.675|56.54|2.24|ذات‌الکرسی
کف‌الخضیب|0.153|59.15|2.28|ذات‌الکرسی
گامای ذات‌الکرسی|0.945|60.72|2.47|ذات‌الکرسی
رُکبه|1.430|60.24|2.68|ذات‌الکرسی
سِگین|1.907|63.67|3.37|ذات‌الکرسی
خوشهٔ پروین|3.790|24.12|1.6|ثور · خوشهٔ باز · ۴۴۰ سال نوری
سحابی جبار|5.588|-5.39|4.0|زادگاه ستاره‌ها · ۱۳۴۰ سال نوری
کهکشان آندرومدا|0.712|41.27|3.4|۲٫۵ میلیون سال نوری
آخرالنهر|1.629|-57.24|.46|رود
کُرسی|5.131|-5.09|2.8|رود
رِجل قنطورس|14.660|-60.83|-.27|قنطورس
حَضار|14.064|-60.37|.61|قنطورس
مَنکِب قنطورس|14.111|-36.37|2.06|قنطورس
نعیم|12.443|-63.10|.77|صلیب جنوبی
بِکروکس|12.795|-59.69|1.25|صلیب جنوبی
گاکروکس|12.519|-57.11|1.63|صلیب جنوبی
عَذارا|6.977|-28.97|1.5|سگ بزرگ
وَزَن|7.140|-26.39|1.83|سگ بزرگ
مِرزَم|6.378|-17.96|1.98|سگ بزرگ
شَوله|17.560|-37.10|1.62|عقرب
سارگاس|17.622|-43.00|1.86|عقرب
جَبهه|16.005|-22.62|2.3|عقرب
نَطح|5.438|28.61|1.65|ثور
مَنکِب ذی‌العنان|5.992|44.95|1.9|ارابه‌ران
هَنعه|6.629|16.40|1.93|دوپیکر
میاپلاسیدوس|9.220|-69.72|1.69|شاه‌تخته
رِگور|8.159|-47.34|1.78|کشتی
سُهَیل‌الوزن|9.133|-43.43|2.21|کشتی
فَرد|9.460|-8.66|1.98|مار باریک
حَمَل|2.120|23.46|2.0|حمل
ذَنَب قیطوس|0.727|-17.99|2.04|قیطوس
میرا|2.322|-2.98|3.0|قیطوس
کاوس جنوبی|18.403|-34.38|1.85|کمان
نونکی|18.921|-26.30|2.05|کمان
الجَبهه|10.333|19.84|2.08|اسد
صَرفه|11.818|14.57|2.13|اسد
سُرّةالفرس|0.140|29.09|2.06|آندرومدا
مِراق المسلسله|1.162|35.62|2.05|آندرومدا
عِناق‌الارض|2.065|42.33|2.1|آندرومدا
مِرفَق|3.405|49.86|1.79|برساوش
رأس‌الغول|3.136|40.96|2.1|برساوش
مَرکَب|23.079|15.21|2.48|فرس اعظم
ساعد|23.063|28.08|2.42|فرس اعظم
جَنب|0.220|15.18|2.83|فرس اعظم
اَنف|21.736|9.88|2.39|فرس اعظم
صدرالدجاجه|20.370|40.26|2.23|دجاجه
جَناح|20.770|33.97|2.48|دجاجه
منقار|19.512|27.96|3.1|دجاجه
کوکب|14.845|74.16|2.08|دب اصغر
رأس‌التنین|17.943|51.49|2.23|اژدها
رأس‌الحوّا|17.582|12.56|2.08|مارافسای
فَکّه|15.578|26.71|2.22|اکلیل شمالی
اِزار|14.750|27.07|2.37|گاوران
زُبانای جنوبی|14.848|-16.04|2.75|ترازو
زُبانای شمالی|15.283|-9.38|2.61|ترازو
سَعدالمُلک|22.096|-.32|2.95|دلو
سَعدالسُّعود|21.526|-5.57|2.9|دلو
دَنَب جدی|21.784|-16.13|2.85|جدی
نَیِّر|22.137|-46.96|1.74|درنا
طاووس|20.427|-56.74|1.94|طاووس
آتریا|16.811|-69.03|1.91|مثلث جنوبی
سِیف‌الجبار|5.590|-5.91|2.77|جبار
مِقدَم‌القَطاف|13.036|10.96|2.83|سنبله
${MORE_STARS.trim()}`.split('\n').map(function (l) { var p = l.split('|'); return { name: p[0], ra: +p[1], dec: +p[2], mag: +p[3], info: p[4] || '' }; });
var D = Math.PI / 180, cos = Math.cos, sin = Math.sin;
function eq(name, v, mag, info) {
  var e = 23.4393 * D, y = v[1] * cos(e) - v[2] * sin(e), z = v[1] * sin(e) + v[2] * cos(e);
  return { name: name, ra: (Math.atan2(y, v[0]) / D / 15 + 24) % 24, dec: Math.atan2(z, Math.hypot(v[0], y)) / D, mag: mag, info: info };
}
function moving(d) {
  var t = d / 36525;
  function helio(v) {
    var a = v[0], e = v[1], i = v[2] * D, peri = v[5] + v[6] * t, node = v[7] + v[8] * t;
    var m = ((v[3] + v[4] * t - peri) % 360) * D, E = m;
    for (var n = 0; n < 6; n++) E -= (E - e * sin(E) - m) / (1 - e * cos(E));
    var x = a * (cos(E) - e), y = a * Math.sqrt(1 - e * e) * sin(E), w = (peri - node) * D, o = node * D;
    var u = x * cos(w) - y * sin(w), s = x * sin(w) + y * cos(w);
    return [u * cos(o) - s * cos(i) * sin(o), u * sin(o) + s * cos(i) * cos(o), s * sin(i)];
  }
  var earth = helio([1.000003, .016711, 0, 100.46457, 35999.37245, 102.93768, .32327, 0, 0]);
  var m = (134.963 + 13.064993 * d) * D, g = (357.529 + .9856 * d) * D, el = (297.85 + 12.190749 * d) * D, f = (93.272 + 13.22935 * d) * D;
  var lon = (218.316 + 13.176396 * d) * D + D * (6.289 * sin(m) + 1.274 * sin(2 * el - m) + .658 * sin(2 * el) + .214 * sin(2 * m) - .186 * sin(g) - .114 * sin(2 * f));
  var lat = D * (5.128 * sin(f) + .281 * sin(m + f) + .278 * sin(m - f) + .173 * sin(2 * el - f));
  var list = [eq('ماه', [cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)], -10, 'قمر زمین'),
    eq('خورشید', [-earth[0], -earth[1], -earth[2]], -26, 'هرگز مستقیم به آن نگاه نکنید')];
  [['عطارد', .2, [.387099, .205636, 7.005, 252.25032, 149472.67411, 77.4578, .16048, 48.33077, -.12534]],
   ['زهره', -4.2, [.723336, .006777, 3.3947, 181.9791, 58517.81539, 131.60247, .00268, 76.67984, -.27769]],
   ['مریخ', .5, [1.52371, .093394, 1.8497, -4.55343, 19140.30268, -23.94363, .44441, 49.55954, -.29257]],
   ['مشتری', -2.4, [5.202887, .048386, 1.3044, 34.39644, 3034.74613, 14.72848, .21253, 100.47391, .20469]],
   ['زحل', .7, [9.536676, .053862, 2.4859, 49.95424, 1222.49362, 92.59888, -.41897, 113.66242, -.28868]]
  ].forEach(function (p) { var h = helio(p[2]); list.push(eq(p[0], [h[0] - earth[0], h[1] - earth[1], h[2] - earth[2]], p[1], 'سیاره')); });
  return list;
}
var box, video, canvas, ctx, stream, frame, S;
var fa = function (n) { return String(n).replace(/\d/g, function (c) { return '۰۱۲۳۴۵۶۷۸۹'[c]; }); };
function caught() { try { return JSON.parse(localStorage.getItem('sky-caught')) || []; } catch (e) { return []; } }

/* جهت هر جرم: شرق، شمال (مغناطیسی)، بالا */
function sky() {
  var d = Date.now() / 86400000 - 10957.5, lat = S.lat * D;
  S.at = Date.now();
  S.bodies = moving(d).concat(STARS).map(function (b) {
    var h = (280.46061837 + 360.98564736629 * d + S.lon - b.ra * 15) * D, dec = b.dec * D;
    var e = -cos(dec) * sin(h), n = sin(dec) * cos(lat) - cos(dec) * sin(lat) * cos(h), u = sin(dec) * sin(lat) + cos(dec) * cos(lat) * cos(h);
    var az = Math.atan2(e, n) - S.decl * D, r = Math.hypot(e, n);
    return { name: b.name, mag: b.mag, info: b.info, v: [r * sin(az), r * cos(az), u] };
  });
}
/* محورهای صفحه (راست، بالا، جلو) در دستگاه زمین */
function axes() {
  var a, b, g, t = 0;
  if (S.sensor) {
    a = S.sensor[0] * D; b = S.sensor[1] * D; g = S.sensor[2] * D;
    t = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * D;
  } else { a = -S.look[0] * D; b = (90 + S.look[1]) * D; g = 0; }
  a += S.fix * D;
  var X = [cos(a) * cos(g) - sin(a) * sin(b) * sin(g), sin(a) * cos(g) + cos(a) * sin(b) * sin(g), -cos(b) * sin(g)];
  var Y = [-sin(a) * cos(b), cos(a) * cos(b), sin(b)];
  var Z = [cos(a) * sin(g) + sin(a) * sin(b) * cos(g), sin(a) * sin(g) - cos(a) * sin(b) * cos(g), cos(b) * cos(g)];
  var mix = function (p, q) { return [0, 1, 2].map(function (i) { return X[i] * p + Y[i] * q; }); };
  return [mix(cos(t), -sin(t)), mix(sin(t), cos(t)), [-Z[0], -Z[1], -Z[2]]];
}
var dot = function (p, q) { return p[0] * q[0] + p[1] * q[1] + p[2] * q[2]; };
function target() { return S.bodies.filter(function (b) { return b.name === S.name; })[0]; }

function draw() {
  frame = requestAnimationFrame(draw);
  if (Date.now() - S.at > 10000) sky();
  var W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  var long = video.videoWidth ? Math.max(video.videoWidth, video.videoHeight) * Math.max(W / video.videoWidth, H / video.videoHeight) : Math.max(W, H);
  var f = long / 2 / Math.tan(33 * D), A = axes(), cx = W / 2, cy = H / 2;
  ctx.clearRect(0, 0, W, H);
  ctx.font = '14px Vazirmatn, sans-serif'; ctx.textAlign = 'center';
  S.bodies.forEach(function (b) {
    var z = dot(b.v, A[2]); if (z < .3 || b.v[2] < -.02) return;
    var x = cx + f * dot(b.v, A[0]) / z, y = cy - f * dot(b.v, A[1]) / z;
    ctx.fillStyle = b.name === S.name ? '#ffd54a' : '#fff';
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, Math.min(9, 4.5 - b.mag)), 0, 7); ctx.fill();
    if (b.mag < 1.6 || b.name === S.name) ctx.fillText(b.name, x, y - 12);
  });
  ctx.strokeStyle = '#ffd54a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 34, 0, 7); ctx.stroke();
  var b = target(), say = '';
  if (b) {
    var x = dot(b.v, A[0]), y = dot(b.v, A[1]), off = Math.acos(Math.max(-1, Math.min(1, dot(b.v, A[2])))) / D;
    if (b.v[2] < 0) say = b.name + ' الان زیر افق است.';
    else if (off > 6) {
      var k = Math.atan2(y, x);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(-k); ctx.fillStyle = '#ffd54a';
      ctx.beginPath(); ctx.moveTo(78, 0); ctx.lineTo(54, -13); ctx.lineTo(54, 13); ctx.fill(); ctx.restore();
      say = b.name + ': ' + fa(Math.round(off)) + ' درجه فاصله. دنبال فلش بروید.';
      S.since = 0;
    } else {
      S.since = S.since || Date.now();
      var part = Math.min(1, (Date.now() - S.since) / 1500);
      ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + part * 2 * Math.PI); ctx.stroke();
      say = part < 1 ? 'نگه دارید…' : '✓ ' + b.name + ' شکار شد! ' + b.info;
      var list = caught();
      if (part === 1 && list.indexOf(b.name) < 0) {
        list.push(b.name);
        try { localStorage.setItem('sky-caught', JSON.stringify(list)); } catch (e) {}
        if (navigator.vibrate) navigator.vibrate(120);
        options();
      }
    }
  }
  var el = box.querySelector('p'); if (el.textContent !== say + S.note + S.cam) el.textContent = say + S.note + S.cam;
}
function options() {
  var done = caught();
  var up = S.bodies.filter(function (b) { return b.v[2] > .09; }).sort(function (a, b) { return a.mag - b.mag; });
  if (!S.name && up.length) S.name = (up[0].name === 'خورشید' && up[1] ? up[1] : up[0]).name;
  var sel = box.querySelector('select');
  sel.innerHTML = up.map(function (b) { return '<option value="' + b.name + '">' + (done.indexOf(b.name) < 0 ? '' : '✓ ') + b.name + '</option>'; }).join('');
  sel.value = S.name;
}
function onTurn(e) {
  if (e.alpha === null) return;
  var a = e.alpha;
  if (e.webkitCompassHeading !== undefined) { /* آیفون: alpha نسبی است */
    if (Math.abs(e.beta) < 60) S.ios = 360 - e.webkitCompassHeading - e.alpha;
    if (S.ios === null) { S.note = ' — برای قطب‌نما، گوشی را یک لحظه افقی بگیرید.'; return; }
    a += S.ios;
  } else if (!e.absolute) return;
  S.note = '';
  S.sensor = [a, e.beta, e.gamma];
}
var EVENTS = ['deviceorientationabsolute', 'deviceorientation'];
/* خطای دوربین جدا نگه داشته می‌شود تا پیام قطب‌نما آن را پاک نکند */
function camera() {
  var mine = box, retry = box.querySelector('[data-s=cam]');
  var fail = function (why) { if (box !== mine) return; S.cam = ' — دوربین باز نشد: ' + why; retry.hidden = false; };
  S.cam = ''; retry.hidden = true;
  if (!window.isSecureContext) return fail('نشانی سایت باید با https باز شود.');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia)
    return fail('این مرورگر دسترسی به دوربین ندارد. سایت را در Chrome یا Safari باز کنید.');
  navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }).then(function (s) {
    if (box !== mine) return s.getTracks().forEach(function (t) { t.stop(); });
    stream = s; video.srcObject = s;
    var p = video.play(); if (p) p.catch(function () { fail('تصویر پخش نشد.'); });
  }).catch(function (e) {
    fail(({ NotAllowedError: 'اجازهٔ دوربین داده نشده است. در تنظیمات سایت، دوربین را «مجاز» کنید.',
      NotFoundError: 'دوربینی پیدا نشد.', NotReadableError: 'دوربین در برنامهٔ دیگری باز است؛ آن را ببندید.' }[e.name] || 'خطای ناشناخته') + ' (' + e.name + ')');
  });
}
function close() {
  cancelAnimationFrame(frame);
  EVENTS.forEach(function (n) { window.removeEventListener(n, onTurn); });
  if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
  stream = null; box.remove(); box = null;
}
function open(btn) {
  if (box) return;
  S = { lat: +btn.dataset.lat, lon: +btn.dataset.lon, decl: +btn.dataset.decl, sensor: null, look: [180, 30], fix: 0, ios: null, note: '', cam: '', name: '' };
  box = document.createElement('div'); box.id = 'skyhunt';
  box.innerHTML = '<video autoplay playsinline muted></video><canvas></canvas><div class="top"><select aria-label="هدف"></select><button data-s="close">بستن</button></div>' +
    '<div class="bottom"><p></p><button data-s="cam" hidden>تلاش دوباره برای دوربین</button><button data-s="align">هدف را وسط دایره آورده‌ام (تنظیم قطب‌نما)</button></div>';
  document.body.appendChild(box);
  video = box.querySelector('video'); canvas = box.querySelector('canvas'); ctx = canvas.getContext('2d');
  var listen = function () { EVENTS.forEach(function (n) { window.addEventListener(n, onTurn); }); };
  if (window.DeviceOrientationEvent && DeviceOrientationEvent.requestPermission)
    DeviceOrientationEvent.requestPermission().then(function (r) { if (r === 'granted') listen(); }).catch(function () {});
  else listen();
  var retry = box.querySelector('[data-s=cam]');
  retry.onclick = camera; camera();
  box.querySelector('select').onchange = function () { S.name = this.value; S.since = 0; };
  box.querySelector('[data-s=close]').onclick = close;
  box.querySelector('[data-s=align]').onclick = function () {
    var b = target(), F = axes()[2]; if (!b) return;
    S.fix += (Math.atan2(F[0], F[1]) - Math.atan2(b.v[0], b.v[1])) / D;
  };
  var last;
  canvas.onpointerdown = function (e) { last = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointerup = canvas.onpointercancel = function () { last = null; };
  canvas.onpointermove = function (e) {
    if (!last) return;
    var dx = e.clientX - last[0], dy = e.clientY - last[1]; last = [e.clientX, e.clientY];
    if (S.sensor) S.fix += dx * .1;
    else { S.look[0] -= dx * .2; S.look[1] = Math.max(-10, Math.min(89, S.look[1] + dy * .2)); }
  };
  sky(); options(); draw();
}
document.addEventListener('click', function (e) { var b = e.target.closest('#sky-open'); if (b) open(b); });
})();
