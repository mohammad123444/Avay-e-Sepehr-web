/* صفحهٔ «تحلیل آزمایش»؛ مثل LabScreen نسخهٔ اندروید. */
var LabUI = (function () {
'use strict';
var L = LabCore, C = Core, KEY = 'avaye-lab';
var GROUPS = ['سلول‌های خون', 'قند و چربی', 'کبد', 'کلیه و املاح', 'تیروئید', 'ویتامین‌ها و آهن', 'انعقاد خون', 'سایر آزمایش‌ها'];
var GROUP_IDS = [
  'wbc rbc hb hct mcv mch mchc rdwcv rdwsd plt mpv pdw pct plcr plcc pct_q neut lymph mono eos baso nrbc ig band blast retic esr bg rh',
  'fbs bs 2hpp a1c insulin homa chol tg ldl hdl vldl nonhdl ratio ldlhdl eag', 'alt ast alp ggt bili dbili ibili alb tp glob agr ldh fib4',
  'urea bun ucolor uclar usg uph uprot uglu uket ubili uro ublood nit leue uwbc urbc uepi ubact umuc uyeast cast crys cr ua egfr crcl na k cl ca ica phos mg uvol ma',
  'tsh t3 t4 ft3 ft4 t3ru tpo atg tgn', 'vitd b12 fol ferritin iron tibc tsat trf zn cu', 'pt ptc ptt inr fib ddim bt tt clot fdp'
].map(function (s) { return s.split(' '); });
var UNIT_DOUBT = 'واحد این آزمایش روشن نیست؛ برگه را ببینید و از پزشک بپرسید.';
var URGENT = ' خیلی دور از حد معمول است. همین امروز با پزشک تماس بگیرید.';

var S;
function reset() { S = { pages: [], edits: [], age: 0, female: false, view: 0, filter: 'ALL', key: 0, saved: false, message: '' }; }
reset();
var busy = '', job = 0, modal = null, person = null;

var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
var ltr = function (s) { return '\u2066' + s + '\u2069'; };
var readNumber = function (s) { return L.number(String(s).replace(/·/g, '.')); };
var show = function (n) { return n === null || n === undefined ? '' : String(n); };
var tidy = function (n) { return Math.round(n * 100) / 100; };
var groupOf = function (id) { var k = id.replace(/_abs$/, ''); var i = GROUP_IDS.findIndex(function (g) { return g.indexOf(k) >= 0; }); return GROUPS[i < 0 ? 7 : i]; };
var shortName = function (n) { return n.split(' (')[0]; };

/* یک ردیفِ پیداشده، آن‌طور که کاربر می‌بیند و اصلاح می‌کند */
function edit(f, age, female, page, at) {
  var row = f.row;
  var scale = (row.test.id === 'wbc' || row.test.id === 'plt') && (row.value || 0) >= 1000 ? 1000 : 1;
  var factor = L.factor(row), usual = null;
  if (row.positive === null && factor !== null) {
    var g = L.rangeOf(row.test.id, age, female);
    if (g) usual = g.map(function (v) { return v === null ? null : tidy(v * scale / factor); });
  }
  var foreign = L.foreignRange(row.value, row.low, row.high, usual);
  var general = foreign || L.BYSEX.indexOf(row.test.id) >= 0 || (row.low === null && row.high === null) ? usual : null;
  return {
    i: at, page: page, row: row, line: f.line, label: f.label, factor: factor, fromTable: !!general,
    value: row.positive !== null ? (row.positive ? 'مثبت' : 'منفی') : row.text || show(row.value),
    low: show(general ? general[0] : row.low), high: show(general ? general[1] : row.high),
    confirmed: false, dismissed: false, cyclic: female && age < 55 && L.CYCLIC.indexOf(row.test.id) >= 0
  };
}
function doubts() {
  var v = {};
  S.edits.forEach(function (e) { var n = readNumber(e.value); if (n !== null) v[e.row.test.id] = n * (e.factor === null ? 1 : e.factor); });
  return L.cbc(v);
}
var doubtMap = {};
/* همهٔ چیزهایی که از عددِ فعلیِ یک ردیف نتیجه می‌شود */
function state(e) {
  var row = e.row, v = readNumber(e.value), lo = readNumber(e.low), hi = readNumber(e.high);
  var doubted = !e.confirmed && Object.prototype.hasOwnProperty.call(doubtMap, row.test.id);
  var misread = !e.confirmed && L.looksMisread(v, lo, hi);
  var suspect = misread || doubted || (!e.confirmed && row.disputed && row.positive === null);
  var tier = suspect || v === null ? null : row.tiers.find(function (t) { return L.holds(t, v); }) || null;
  var flag;
  if (tier) flag = L.tierGood(tier) ? 'NORMAL' : L.tierBelow(tier) ? 'LOW' : 'HIGH';
  else if (row.positive !== null) flag = row.positive ? 'POSITIVE' : 'NEGATIVE';
  else if (row.text) flag = row.abnormal ? 'ABNORMAL' : row.check ? 'UNKNOWN' : 'NORMAL';
  else if (suspect) flag = 'UNKNOWN';
  else if (L.INFORMATIVE.indexOf(row.test.id) >= 0 && v !== null) flag = 'NORMAL';
  else { flag = L.flag(v, lo, hi); if (flag === 'LOW' && (row.test.id === 'ratio' || row.test.id === 'ldlhdl')) flag = 'NORMAL'; }
  var critical = !misread && e.factor !== null && v !== null && L.isCritical(row.test, v * e.factor);
  var unitDoubt = e.factor === null && row.positive === null && !row.text;
  var problem = flag === 'POSITIVE' ? row.test.id !== 'hbsab' : flag !== 'NORMAL' && flag !== 'NEGATIVE';
  var off = flag === 'LOW' || flag === 'HIGH' || flag === 'ABNORMAL';
  var missing = row.positive === null && !String(e.value).trim();
  var color = critical ? 'crit' : row.positive !== null ? 'info' : off ? 'out' : flag === 'NORMAL' ? 'fine' : 'check';
  var rank = critical ? 0 : off ? 1 : problem && flag === 'POSITIVE' ? 2 : flag === 'UNKNOWN' ? 3 : 4;
  var status = critical ? 'فوری' : missing ? 'خوانده نشد' : { LOW: 'پایین', HIGH: 'بالا', NORMAL: L.INFORMATIVE.indexOf(row.test.id) >= 0 ? 'اطلاعی' : 'طبیعی', UNKNOWN: 'بررسی', POSITIVE: 'مثبت', NEGATIVE: 'منفی', ABNORMAL: 'توجه' }[flag];
  var first = function (s) { return s.split('.')[0]; };
  var short = unitDoubt ? UNIT_DOUBT : flag === 'LOW' ? 'پایین: ' + first(row.test.low) : flag === 'HIGH' ? 'بالا: ' + first(row.test.high)
    : flag === 'ABNORMAL' ? 'اسهال (مدفوع آبکی یا شل): ' + ltr(row.text) : flag === 'POSITIVE' ? 'مثبت: ' + first(row.test.high) : flag === 'NEGATIVE' ? 'منفی: ' + first(row.test.low)
      : flag === 'NORMAL' ? (row.text ? 'اطلاعی: ' + ltr(row.text) : e.cyclic ? 'طبیعی (به روز دورهٔ قاعدگی بستگی دارد)' : 'طبیعی')
        : row.text ? 'با پزشک بررسی کنید: ' + ltr(row.text) : missing ? 'عدد خوانده نشد؛ از روی برگه وارد کنید' : 'عدد یا محدوده را با برگه مقایسه کنید';
  var tip = null;
  if (suspect) {
    var p = L.missingPoint(v, lo, hi), a = L.arrowAsDigit(v, lo, hi);
    if (p !== null) tip = [p, 'شاید ممیز جا افتاده است.'];
    else if (a !== null) tip = [a, 'شاید فلش کنار عدد، رقم خوانده شده است.'];
    else if (doubted && doubtMap[row.test.id] !== null) tip = [tidy(doubtMap[row.test.id] / (e.factor || 1)), 'با عددهای دیگرِ آزمایش خون جور نیست؛ از روی آن‌ها این عدد حساب می‌شود.'];
  }
  return { flag: flag, suspect: suspect, tier: tier, critical: critical, unitDoubt: unitDoubt, problem: problem, missing: missing, color: color, rank: rank, status: status, short: short, tip: tip, v: v, lo: lo, hi: hi };
}
/* فهرست‌ها؛ مشکوک‌ها و خوانده‌نشده‌ها اول */
function lists() {
  doubtMap = doubts();
  S.edits.forEach(function (e) { e.s = state(e); });
  var all = S.edits.filter(function (e) { return !e.dismissed; }).sort(function (a, b) { return a.s.rank - b.s.rank; });
  return {
    all: all, skipped: S.edits.filter(function (e) { return e.dismissed; }),
    pending: all.filter(function (e) { return e.s.suspect || e.s.missing; }),
    check: all.filter(function (e) { return e.s.flag === 'UNKNOWN'; }),
    out: all.filter(function (e) { return e.s.problem && e.s.flag !== 'UNKNOWN'; }),
    fine: all.filter(function (e) { return !e.s.problem; })
  };
}
function summaryText(l) {
  var items = l.all.map(function (e) {
    var f = e.s.flag;
    var st = f === 'UNKNOWN' ? 'UNCHECKED' : !e.s.problem ? 'FINE' : f === 'ABNORMAL' ? 'ABNORMAL' : f === 'LOW' ? 'LOW' : f === 'HIGH' ? 'HIGH' : 'POSITIVE';
    var reason = st === 'LOW' ? e.row.test.low : st === 'HIGH' || st === 'POSITIVE' || st === 'ABNORMAL' ? e.row.test.high : '';
    return { name: shortName(e.row.test.name), state: st, reason: reason.split('.')[0], urgent: e.s.critical, id: e.row.test.id, value: readNumber(e.value) };
  }).concat(l.skipped.map(function (e) { return { name: shortName(e.row.test.name), state: 'SKIPPED', reason: '', urgent: e.s.critical, id: '', value: null }; }));
  return L.writeSummary(items, S.age, S.female);
}

/* ---------- ذخیره ---------- */
function stored() {
  var text = localStorage.getItem(KEY);
  return text ? L.decode(JSON.parse(text)) : [];
}
/* null یعنی فایل خوانده نشد؛ در این حالت هرگز رویش نوشته نمی‌شود */
function saved() {
  try { return stored().map(function (x) { try { return L.refresh(x); } catch (e) { return x; } }); } catch (e) { return null; }
}
function write(all) { localStorage.setItem(KEY, JSON.stringify(L.encode(all.sort(L.newest)))); }

/* ---------- تکه‌های صفحه ---------- */
function btn(action, text, cls, i, off) { return '<button type="button" class="' + (cls || 'pill') + '" data-lab="' + action + '"' + (i === undefined ? '' : ' data-i="' + esc(i) + '"') + (off ? ' disabled' : '') + '>' + text + '</button>'; }
var notice = function (t) { return '<div class="lab-notice" role="alert">⚠️ <span>' + esc(t) + '</span></div>'; };
var disclaimer = '<p class="soft center lab-small">این صفحه تشخیص پزشکی نیست. عددها را با برگه مقایسه کنید و نتیجه را به پزشک نشان دهید.</p>';
function strip(e) {
  if (!e.strip) {
    var sheet = S.pages[e.page].picture, b = e.line, pad = Math.floor((b.bottom - b.top) / 3);
    var left = Math.min(Math.max(b.left - pad, 0), sheet.width - 1), top = Math.min(Math.max(b.top - pad, 0), sheet.height - 1);
    var w = Math.min(Math.max(b.right + pad - left, 1), sheet.width - left), h = Math.min(Math.max(b.bottom + pad - top, 1), sheet.height - top);
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(sheet, left, top, w, h, 0, 0, w, h);
    e.strip = c.toDataURL('image/jpeg', 0.85);
  }
  return '<div class="lab-strip" dir="ltr"><img src="' + e.strip + '" alt="سطر برگه"></div>';
}
function rangeText(e) {
  var s = e.s;
  return s.lo !== null && s.hi !== null ? ltr(e.low + ' – ' + e.high) : s.hi !== null ? 'تا ' + ltr(e.high) : s.lo !== null ? 'از ' + ltr(e.low) : '';
}
var shown = function (e) { var sign = e.s.v === e.row.value ? e.row.sign : ''; return e.s.missing ? '؟' : sign ? ltr(sign + e.value) : esc(e.row.text ? ltr(e.value) : e.value); };
var pill = function (e) { return '<span class="lab-tag">' + e.s.status + '</span>'; };
var tipBlock = function (e) { return e.s.tip ? '<p class="lab-tip">' + e.s.tip[1] + '</p>' + btn('use', 'عدد برگه ' + ltr(show(e.s.tip[0])) + ' است', 'pill', e.i) : ''; };
function card(e, picture, skip) {
  var range = rangeText(e) + (e.fromTable ? ' (محدودهٔ عمومی)' : '');
  var html = '<div class="card lab-row c-' + e.s.color + '"><button type="button" class="lab-head" data-lab="open" data-i="' + e.i + '"><span class="lab-name"><b>' + esc(e.row.test.name) + '</b>' + (range ? '<small>' + range + '</small>' : '') + '</span><span class="lab-value">' + shown(e) + '</span>' + pill(e) + '</button>';
  if (e.s.problem || e.s.unitDoubt) html += '<p class="lab-line">' + esc(e.s.short) + '</p>';
  if (picture) {
    html += strip(e);
    if (e.s.suspect) html += '<div class="two">' + btn('ok', 'عدد درست است', 'main', e.i) + btn('open', 'اصلاح', 'pill', e.i) + '</div>';
    else if (e.s.missing) html += btn('open', 'وارد کردن عدد', 'main', e.i);
  }
  html += tipBlock(e) + '</div>';
  return skip ? '<div class="lab-cell">' + html + btn('skip', 'متوجه نمی‌شوم؛ رد شود', 'lab-text', e.i) + '</div>' : html;
}
var heading = function (title, count, color) { return '<h3 class="lab-heading c-' + color + '"><i></i>' + title + ' <small>' + count + '</small></h3>'; };
function grouped(list) {
  var out = [];
  list.forEach(function (e) { var g = groupOf(e.row.test.id); var hit = out.find(function (x) { return x[0] === g; }); if (!hit) out.push(hit = [g, []]); hit[1].push(e); });
  return out;
}
function startView() {
  var all = saved();
  var file = function (kind, text, attrs, cls) { return '<label class="' + cls + '">' + text + '<input type="file" class="lab-file" data-kind="' + kind + '" ' + attrs + '></label>'; };
  var pc = !!window.DESKTOP && !!window.matchMedia && matchMedia('(pointer:fine)').matches;
  return '<div class="lab-home"><div class="card center"><h2>برگهٔ آزمایش را ساده بخوانید</h2><p class="soft">هر آزمایش به زبان ساده توضیح داده می‌شود و موارد خارج از محدوده جدا نشان داده می‌شوند.</p>' +
    /* رایانه: یک دکمه برای PDF و عکس؛ گوشی مثل قبل */
    (pc ? file('any', '📄 دریافت فایل آزمایش (PDF یا عکس)', 'accept="application/pdf,.pdf,image/*"', 'lab-pick main') :
    file('camera', '📷 عکس گرفتن از برگه', 'accept="image/*" capture="environment"', 'lab-pick main') +
    '<div class="two">' + file('photo', '🖼 عکس از گالری', 'accept="image/*"', 'lab-pick') + file('pdf', '📄 فایل PDF', 'accept="application/pdf,.pdf"', 'lab-pick') + '</div>') +
    '<p class="soft lab-small">' + (pc ? '🔒 برگه روی همین رایانه خوانده می‌شود و ارسال نمی‌شود؛ نتیجه فقط با «ذخیره» می‌ماند.</p></div>' : '🔒 برگه روی همین گوشی خوانده می‌شود و ارسال نمی‌شود؛ نتیجه فقط با «ذخیره» می‌ماند. برای خواندن عکس، بار اول موتور خواندن (چند مگابایت) دانلود می‌شود.</p></div>') +
    btn('history', 'آزمایش‌های ذخیره‌شده (' + (all ? all.length : '؟') + ')', 'main lab-wide') +
    '<div class="card"><h2>برای خواندن دقیق‌تر</h2><ol class="lab-tips"><li>برگه را صاف بگذارید و از روبه‌رو عکس بگیرید.</li><li>نور کافی باشد و سایه روی برگه نیفتد.</li><li>همهٔ سطرها و ستون‌ها داخل کادر باشند.</li></ol></div></div>';
}
function summaryCard(l) {
  var out = l.out.length, check = l.check.length, fine = l.fine.length, critical = l.all.some(function (e) { return e.s.critical; });
  var head = critical ? ['یک نتیجه به رسیدگی فوری نیاز دارد', 'crit'] : out ? [out + ' مورد نیازمند توجه است', 'out'] : check ? [check + ' مورد را با برگه مقایسه کنید', 'check'] : ['مورد خارج از محدوده‌ای دیده نشد', 'fine'];
  var parts = [[out, 'نیازمند توجه', 'out'], [check, 'نیاز به بررسی', 'check'], [fine, 'بدون مشکل', 'fine']];
  return '<div class="card"><p class="lab-title c-' + head[1] + '"><b>' + head[0] + '</b><small>' + (out + check + fine) + ' آزمایش خوانده شد</small></p><div class="lab-bar">' +
    parts.filter(function (p) { return p[0]; }).map(function (p) { return '<i class="c-' + p[2] + '" style="flex:' + p[0] + '"></i>'; }).join('') + '</div><div class="lab-counts">' +
    parts.map(function (p) { return '<span class="c-' + p[2] + '">' + p[1] + ': ' + p[0] + '</span>'; }).join('') + '</div></div>';
}
function sheetPages() {
  return S.pages.map(function (p, n) {
    if (!p.url) p.url = p.picture.toDataURL('image/jpeg', 0.85);
    var w = p.picture.width, h = p.picture.height, pct = function (v, of) { return (v / of * 100).toFixed(3) + '%'; };
    // کادرها کمی بلندتر از خود نوشته کشیده می‌شوند تا خط دورشان روی عددها نیفتد
    var at = function (b) { var pad = (b.bottom - b.top) * 0.3; return 'left:' + pct(b.left, w) + ';top:' + pct(b.top - pad, h) + ';width:' + pct(b.right - b.left, w) + ';height:' + pct(b.bottom - b.top + 2 * pad, h); };
    var marks = S.edits.filter(function (e) { return e.page === n && !e.dismissed; }).map(function (e) {
      return '<button type="button" class="lab-mark c-' + e.s.color + '" style="' + at(e.line) + '" data-lab="open" data-i="' + e.i + '" aria-label="' + esc(e.row.test.name) + '"></button>' +
        '<button type="button" class="lab-label c-' + e.s.color + '" tabindex="-1" style="' + at(e.label) + ';font-size:' + ((e.label.bottom - e.label.top) / w * 75).toFixed(3) + 'cqw" data-lab="open" data-i="' + e.i + '">' + esc(shortName(e.row.test.name)) + '</button>';
    }).join('');
    return '<div class="card"><div class="lab-scroll" dir="ltr"><div class="lab-sheet" style="width:' + (p.zoom || 1) * 100 + '%"><img src="' + p.url + '" alt="برگهٔ آزمایش">' + marks + '</div></div>' +
      btn('zoom', p.zoom === 3 ? 'اندازهٔ اول' : 'بزرگ‌نمایی', 'pill lab-wide', n) + '</div>';
  }).join('');
}
function resultsView() {
  var l = lists(), another = btn('another', 'خواندن برگهٔ دیگر', 'pill lab-wide');
  var urgent = function (list) { return list.filter(function (e) { return e.s.critical; }).map(function (e) { return notice(e.row.test.name + URGENT); }).join(''); };
  if (l.pending.length) {
    return notice('اول ' + l.pending.length + ' مورد زیر را با برگه مقایسه کنید. بعد بقیهٔ نتایج و خلاصه نشان داده می‌شود.') + urgent(l.all.concat(l.skipped)) +
      btn('review', 'بررسی یکی‌یکی (' + l.pending.length + ')', 'main lab-wide') + l.pending.map(function (e) { return card(e, true, true); }).join('') + another + disclaimer;
  }
  var html = l.all.length ? summaryCard(l) : '';
  if (l.skipped.length) html += notice(l.skipped.length + ' مورد رد شده و در نتیجه حساب نشده است.') + btn('unskip', 'برگرداندن ردشده‌ها', 'lab-text') + urgent(l.skipped);
  html += btn('save', S.saved ? 'ذخیره شد ✓ (ذخیرهٔ دوباره)' : 'ذخیرهٔ این آزمایش', 'main lab-wide');
  html += '<div class="lab-switch">' + ['نتایج', 'خلاصه', 'برگهٔ من'].map(function (t, i) { return btn('view', t, i === S.view ? 'on' : '', i); }).join('') + '</div>';
  if (S.view === 0) {
    var f = S.filter;
    html += '<div class="lab-chips">' + [['ALL', 'همه', l.all], ['OUT', 'توجه', l.out], ['CHECK', 'بررسی', l.check], ['FINE', 'طبیعی', l.fine]].map(function (x) { return btn('filter', x[1] + ' (' + x[2].length + ')', f === x[0] ? 'on' : '', x[0], !x[2].length && f !== x[0]); }).join('') + '</div>' + urgent(l.all);
    if (f === 'ALL' || f === 'OUT') {
      if (l.out.length) html += heading('نیازمند توجه', l.out.length, 'out');
      grouped(l.out).forEach(function (g) { html += '<p class="soft lab-group">' + g[0] + '</p>' + g[1].map(function (e) { return card(e); }).join(''); });
    }
    if (f === 'ALL' || f === 'CHECK') {
      if (l.check.length) html += heading('با برگه مقایسه کنید', l.check.length, 'check');
      var doubtful = l.check.filter(function (e) { return e.s.suspect || e.s.missing; });
      if (doubtful.length) html += btn('review', 'بررسی یکی‌یکی (' + doubtful.length + ')', 'main lab-wide');
      html += l.check.map(function (e) { return card(e, true, true); }).join('');
    }
    if (f === 'ALL' || f === 'FINE') grouped(l.fine).sort(function (a, b) { return GROUPS.indexOf(a[0]) - GROUPS.indexOf(b[0]); })
      .forEach(function (g) { html += heading(g[0], g[1].length, 'fine') + g[1].map(function (e) { return card(e); }).join(''); });
  } else if (S.view === 1) {
    html += '<div class="card"><p class="lab-summary">' + esc(summaryText(l)) + '</p><p class="soft lab-small">این متن جای نظر پزشک را نمی‌گیرد.</p>' + btn('copy', 'کپی خلاصه', 'main lab-wide') + '</div>';
  } else html += sheetPages();
  return html + another + disclaimer;
}
function page() {
  var html = S.message ? notice(S.message) : '';
  if (busy) return html + '<div class="card center"><div class="lab-spin" role="status"></div><h2>در حال خواندن برگه…</h2><p class="soft" id="lab-progress">' + esc(busy) + '</p><p class="soft lab-small">برگه چند بار و با حالت‌های مختلف خوانده می‌شود. کمی صبر کنید.</p>' + btn('cancel', 'انصراف', 'pill') + '</div>';
  return html + (S.edits.length ? resultsView() : startView());
}

/* ---------- پنجره‌ها ---------- */
function box() {
  var b = document.getElementById('lab-modal');
  if (!b) { b = document.createElement('div'); b.id = 'lab-modal'; b.hidden = true; document.body.appendChild(b); }
  return b;
}
function open(m) { modal = m; drawModal(); }
function close() { modal = null; drawModal(); }
function drawModal() {
  var b = box();
  if (!modal) { b.hidden = true; b.innerHTML = ''; return; }
  var scroll = b.firstChild && !modal.fresh ? b.firstChild.scrollTop : 0;
  modal.fresh = false;
  b.innerHTML = '<div class="card lab-dialog' + (modal.full ? ' full' : '') + (modal.kind ? ' lab-' + modal.kind : '') + '" role="dialog" aria-modal="true">' + modal.draw() + '</div>';
  b.hidden = false;
  b.firstChild.scrollTop = scroll;
}
function update() {
  var root = document.getElementById('lab-root');
  if (root) root.innerHTML = page();
  drawModal();
}

function askPerson(file) {
  var age = '', female = null;
  person = {
    fresh: true,
    draw: function () {
      return '<h2>صاحب آزمایش</h2><p class="soft">محدودهٔ طبیعی خیلی از آزمایش‌ها به سن و جنسیت بستگی دارد.</p><label>سن (سال)<input id="lab-age" inputmode="numeric" value="' + esc(age) + '"></label>' +
        '<div class="lab-switch">' + btn('sex', 'زن', female === true ? 'on' : '', 1) + btn('sex', 'مرد', female === false ? 'on' : '', 0) + '</div>' +
        '<button type="button" class="main lab-wide" data-lab="go" id="lab-go"' + (valid() ? '' : ' disabled') + '>ادامه</button>' + btn('close', 'انصراف', 'lab-text');
    }
  };
  var years = function () { var n = readNumber(age); return n === null || Math.trunc(n) < 0 || Math.trunc(n) > 120 ? null : Math.trunc(n); };
  var valid = function () { return years() !== null && female !== null; };
  person.type = function (v) { age = v; document.getElementById('lab-go').disabled = !valid(); };
  person.sex = function (v) { female = v; drawModal(); };
  person.go = function () { if (!valid()) return; var y = years(); close(); load(file, y, female); };
  open(person);
}
async function load(file, age, female) {
  var mine = ++job;
  reset(); S.age = age; S.female = female; busy = 'باز کردن برگه'; update();
  try {
    var pages = await LabReader.read(file, function (t) {
      if (mine !== job) return;
      busy = t;
      var p = document.getElementById('lab-progress');
      if (p) p.textContent = t;
    });
    if (mine !== job) return;
    S.pages = pages;
    pages.forEach(function (p, n) { p.found.forEach(function (f) { S.edits.push(edit(f, age, female, n, S.edits.length)); }); });
    S.key = Date.now();
    var unread = pages.reduce(function (a, p) { return a + p.unread; }, 0);
    if (!S.edits.length) S.message = 'آزمایش آشنایی پیدا نشد. از روبه‌رو و در نور کافی عکس بگیرید.';
    else if (unread) S.message = 'فقط ' + LabReader.MAX_PAGES + ' صفحهٔ اول خوانده شد؛ ' + unread + ' صفحهٔ دیگر را جداگانه بدهید.';
  } catch (err) {
    if (mine !== job) return;
    console.error(err);
    S.message = err.code === 'picture' ? 'این قالب عکس باز نمی‌شود. آن را به JPG یا PNG تبدیل کنید.'
      : err.code === 'engine' && window.LAN_MODE ? 'خواندن عکس روی رایانهٔ اصلی آماده نیست. به مسئول برنامه بگویید «دریافت موتور خواندن عکس» را اجرا کند.'
      : err.code === 'engine' ? 'موتور خواندن متن دریافت نشد. اینترنت (یا فیلترشکن) را بررسی کنید و دوباره امتحان کنید.'
      : err.code === 'password' ? 'این PDF رمز دارد و باز نمی‌شود.' : err instanceof RangeError ? 'فایل خیلی بزرگ است.' : 'خواندن برگه انجام نشد. یک عکس یا فایل دیگر امتحان کنید.';
  }
  busy = ''; update();
}

/* پنجرهٔ توضیح یک ردیف */
function section(title, body) { return '<h3 class="lab-section">' + title + '</h3><p>' + esc(body) + '</p>'; }
function bars(e) {
  var s = e.s;
  if (s.suspect || s.v === null || s.hi === null) return '';
  var at, green, labels;
  if (s.lo !== null && s.hi > s.lo) {
    var span = s.hi - s.lo; at = (s.v - (s.lo - span / 2)) / (span * 2); green = 'left:25%;width:50%'; labels = '<span style="left:25%">' + s.lo + '</span><span style="left:75%">' + s.hi + '</span>';
  } else if (s.lo === null && s.hi > 0) {
    at = s.v / (s.hi * 1.5); green = 'left:0;width:66.6%'; labels = '<span style="left:2%">0</span><span style="left:66.6%">' + s.hi + '</span>';
  } else return '';
  at = Math.min(1, Math.max(0, at));
  return '<div class="lab-range" dir="ltr"><div class="track"><i style="' + green + '"></i><b style="left:calc((100% - 14px) * ' + at + ')"></b></div><div class="nums">' + labels + '</div></div>';
}
function tiers(e) {
  var cur = e.s.tier;
  return (cur ? '<h3 class="lab-title-small">طبق برگه: ' + esc(L.tierPersian(cur)) + '</h3>' : '') + '<ul class="lab-tiers">' + e.row.tiers.map(function (t) {
    var range = t.low !== null && t.high !== null ? 'از ' + t.low + ' تا ' + t.high : t.low !== null ? (t.lowOpen ? 'بالاتر از ' + t.low : t.low + ' و بالاتر') : t.high !== null ? (t.highOpen ? 'پایین‌تر از ' + t.high : 'تا ' + t.high) : '';
    return '<li class="' + (t === cur ? 'on' : '') + '">' + range + ': ' + esc(L.tierPersian(t)) + '</li>';
  }).join('') + '</ul>';
}
function details(i) {
  open({
    fresh: true, kind: 'detail',
    draw: function () {
      lists();
      var e = S.edits[i], s = e.s, t = e.row.test;
      var range = s.lo !== null && s.hi !== null ? 'محدوده: ' + ltr(e.low + ' – ' + e.high) : s.hi !== null ? 'محدوده: تا ' + ltr(e.high) : s.lo !== null ? 'محدوده: از ' + ltr(e.low) + ' به بالا' : '';
      var h = '<div class="c-' + s.color + '"><div class="lab-head"><span class="lab-name"><h2>' + esc(t.name) + '</h2><small>در برگه: ' + esc(ltr(e.row.written)) + '</small></span>' + pill(e) + '</div>' +
        '<div class="lab-head"><span class="lab-big">' + shown(e) + '</span><span class="lab-name soft end">' + range + '</span></div>' + bars(e) + '</div><div class="lab-columns">';
      if (e.fromTable) h += '<p class="lab-tip">محدودهٔ عمومی است، نه محدودهٔ آزمایشگاه شما. واحد برگه را هم مقایسه کنید.</p>';
      h += '<h3 class="lab-section">سطر برگهٔ شما</h3>' + strip(e);
      if (s.critical) h += notice('خیلی دور از حد معمول است. همین امروز با پزشک تماس بگیرید.');
      if (s.unitDoubt) h += notice(UNIT_DOUBT);
      if (s.suspect) h += '<p class="red">این عدد شاید اشتباه خوانده شده است. با برگه مقایسه کنید.</p>' + btn('ok', 'عدد درست است', 'pill', i);
      h += tipBlock(e);
      if (e.row.tiers.length) h += tiers(e);
      if (s.flag === 'ABNORMAL') h += section('معنی این نتیجه', 'مدفوع آبکی یا شل ثبت شده است؛ یعنی اسهال. علت‌های رایج: عفونت ویروسی یا میکروبی، انگل، غذا یا دارو.') + section('چه کنم؟', 'آب و مایعات کافی بنوشید. اگر خون دیده شد، تب بالا دارید، نشانهٔ کم‌آبی هست یا بیش از دو روز ادامه داشت، به پزشک مراجعه کنید.');
      h += section('این آزمایش چیست؟', t.about + (/_abs$/.test(t.id) ? ' این عدد تعداد واقعی سلول است، نه درصد.' : ''));
      if (e.row.positive !== null) h += section('معنی این نتیجه', e.row.positive ? t.high : t.low) + section('چه کنم؟', 'با برگه مقایسه کنید. معنی مثبت یا منفی در هر آزمایش فرق دارد؛ نتیجه را به پزشک نشان دهید.');
      if (s.flag === 'LOW') h += section('معمولاً چرا پایین می‌آید؟', t.low);
      if (s.flag === 'HIGH') h += section('معمولاً چرا بالا می‌رود؟', t.high);
      if (s.flag === 'LOW' || s.flag === 'HIGH') h += section('چه کنم؟', 'نتیجه را به پزشک نشان دهید. خودسرانه دارو یا مکمل شروع یا قطع نکنید.');
      if (e.row.positive === null && !e.row.text) {
        var cell = function (k, title) { return '<label>' + title + '<input class="lab-num" data-field="' + k + '" data-i="' + i + '" inputmode="decimal" dir="ltr" value="' + esc(e[k]) + '"></label>'; };
        h += '<h3 class="lab-section">اصلاح عدد یا محدوده</h3><div class="lab-cells">' + cell('value', 'نتیجه') + cell('low', 'از') + cell('high', 'تا') + '</div>';
      }
      return h + '</div>' + disclaimer + btn('close', 'بستن', 'pill lab-wide');
    }
  });
}
/* عددهای مشکوک یکی‌یکی کنار سطر برگه */
function review(ids) {
  var at = 0;
  var m = {
    fresh: true,
    draw: function () {
      lists();
      var e = S.edits[ids[at]];
      return '<p class="soft">' + (at + 1) + ' از ' + ids.length + '</p><h2>' + esc(e.row.test.name) + '</h2>' + strip(e) +
        '<label>نتیجه (مطابق برگه)<input id="lab-typed" inputmode="decimal" dir="ltr" value="' + esc(e.value) + '"></label>' +
        '<button type="button" class="main lab-wide" data-lab="accept" id="lab-accept"' + (readNumber(e.value) === null ? ' disabled' : '') + '>درست است</button>' +
        btn('later', 'بعداً', 'lab-text') + btn('drop', 'متوجه نمی‌شوم؛ رد شود', 'lab-text');
    },
    next: function () { if (at + 1 < ids.length) { at++; m.fresh = true; drawModal(); } else { close(); update(); } },
    type: function (v) {
      var b = document.getElementById('lab-accept');
      b.disabled = readNumber(v) === null;
      b.textContent = v === S.edits[ids[at]].value ? 'درست است' : 'ثبت عدد';
    },
    accept: function () {
      var e = S.edits[ids[at]], v = document.getElementById('lab-typed').value;
      if (readNumber(v) === null) return;
      e.value = v; e.confirmed = true; S.saved = false; m.next();
    },
    drop: function () { S.edits[ids[at]].dismissed = true; S.saved = false; m.next(); }
  };
  open(m);
}

/* ذخیره: برای چه کسی است تا با آزمایش‌های بعدی مقایسه شود */
var day = function (y, m, d) { return y + '/' + ('0' + m).slice(-2) + '/' + ('0' + d).slice(-2); };
function saveDialog() {
  var all = saved();
  if (all === null) { alert('فایل آزمایش‌ها خوانده نشد؛ چیزی روی آن نوشته نمی‌شود.'); return; }
  var head = L.bestHeader(S.pages.map(function (p) { return p.header; }));
  var earlier = all.find(function (x) { return x.key === S.key; });
  var v = { person: (earlier || head).person || '', doctor: (earlier || head).doctor || '', date: (earlier || head).date || '' };
  var d = new Date(), today = C.d2j(C.g2d(d.getFullYear(), d.getMonth() + 1, d.getDate())), now = day(today.jy, today.jm, today.jd);
  var names = Array.from(new Set(all.map(function (x) { return x.person; }))).slice(0, 4);
  var months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
  var ready = function () { return !!v.person.trim() && !!v.date && v.date <= now; };
  var m = {
    fresh: true,
    draw: function () {
      var p = v.date ? v.date.split('/').map(Number) : [0, 0, 0];
      var select = function (k, title, from, to, chosen, label) {
        var o = '<option value="">' + title + '</option>';
        for (var i = from; i <= to; i++) o += '<option value="' + i + '"' + (i === chosen ? ' selected' : '') + '>' + (label ? label(i) : i) + '</option>';
        return '<select class="lab-date" data-part="' + k + '" aria-label="' + title + '">' + o + '</select>';
      };
      return '<h2>ذخیرهٔ آزمایش</h2><p class="soft">برای مقایسه با آزمایش‌های بعدی</p><label>نام بیمار<input id="lab-person" maxlength="30" value="' + esc(v.person) + '"></label>' +
        (names.length ? '<div class="lab-chips">' + names.map(function (n) { return btn('name', esc(n), v.person === n ? 'on' : '', n); }).join('') + '</div>' : '') +
        '<label>تاریخ آزمایش</label><div class="lab-cells">' + select(2, 'روز', 1, 31, p[2]) + select(1, 'ماه', 1, 12, p[1], function (i) { return months[i - 1]; }) + select(0, 'سال', Math.min(1380, p[0] || 1380), today.jy, p[0]) + '</div>' +
        (v.date > now ? '<p class="red">تاریخ آینده است.</p>' : '') +
        '<label>نام پزشک (اختیاری)<input id="lab-doctor" maxlength="40" value="' + esc(v.doctor) + '"></label>' +
        (head.person || head.date || head.doctor ? '<p class="soft lab-small">موارد خوانده‌شده از برگه را بررسی کنید.</p>' : '') +
        '<p class="soft lab-small">🔒 فقط عددها و خلاصه روی همین گوشی می‌ماند؛ عکس برگه ذخیره نمی‌شود.</p>' +
        '<button type="button" class="main lab-wide" data-lab="store" id="lab-store"' + (ready() ? '' : ' disabled') + '>ذخیره</button>' + btn('close', 'انصراف', 'lab-text');
    },
    type: function (id, value) { v[id] = value; document.getElementById('lab-store').disabled = !ready(); },
    name: function (n) { v.person = n; drawModal(); },
    date: function () {
      var parts = [0, 0, 0];
      document.querySelectorAll('.lab-date').forEach(function (s) { parts[+s.dataset.part] = +s.value; });
      // هر کدام که انتخاب نشده، از امروز گرفته می‌شود
      var y = parts[0] || today.jy, mo = parts[1] || today.jm, dd = Math.min(parts[2] || today.jd, C.monthLength(y, mo));
      v.date = day(y, mo, dd); drawModal();
    },
    store: function () {
      if (!ready()) return;
      var l = lists();
      var lab = { key: S.key, person: v.person.trim(), age: S.age, female: S.female, date: v.date, doctor: v.doctor.trim(), summary: summaryText(l), items: l.all.map(function (e) {
        var f = e.s.flag, mark = f === 'UNKNOWN' ? L.LOOK : !e.s.problem ? L.FINE : f === 'LOW' ? L.LOW : f === 'HIGH' ? L.HIGH : L.LOOK;
        return { id: e.row.test.id, name: e.row.test.name, value: e.value, low: e.low, high: e.high, mark: mark };
      }) };
      try { write([lab].concat(stored().filter(function (x) { return x.key !== lab.key; }))); S.saved = true; close(); update(); }
      catch (err) { alert('ذخیره انجام نشد. حالت مرور خصوصی را ببندید.'); }
    }
  };
  open(m);
}

/* آزمایش‌های ذخیره‌شده */
function history() {
  var toggled = {}, lab = null, removing = false;
  var people = function (all) {
    var out = [];
    all.slice().sort(L.newest).forEach(function (x) {
      var k = L.nameKey(x.person) + '|' + x.female, hit = out.find(function (g) { return g.k === k; });
      if (!hit) out.push(hit = { k: k, tests: [] });
      hit.tests.push(x);
    });
    return out;
  };
  var m = {
    fresh: true, kind: 'history',
    draw: function () {
      var all = saved();
      if (all === null) return '<h2>آزمایش‌های من</h2><p>فایل آزمایش‌ها خوانده نشد.</p>' + btn('close', 'بستن', 'pill lab-wide');
      var current = lab && all.find(function (x) { return x.key === lab; });
      if (!current) {
        var h = '<h2>آزمایش‌های من</h2>' + (all.length ? '' : '<p class="soft">هنوز آزمایشی ذخیره نشده است.</p>') + '<div class="lab-people">';
        people(all).forEach(function (g, i) {
          var openGroup = g.k in toggled ? toggled[g.k] : i === 0, t = g.tests;
          h += '<div class="card"><button type="button" class="lab-head" data-lab="person" data-i="' + i + '" aria-expanded="' + openGroup + '"><span class="lab-name"><b>👤 ' + esc(t[0].person) + '</b><small>' + t.length + ' آزمایش · آخرین: ' + t[0].date + '</small></span><span>' + (openGroup ? '▲' : '▼') + '</span></button>';
          if (openGroup) h += btn('compare', 'مقایسهٔ آزمایش‌ها', 'main lab-wide', i) + t.map(function (x) {
            var bad = x.items.filter(function (it) { return it.mark !== L.FINE; }).length;
            return '<button type="button" class="lab-head lab-item" data-lab="one" data-i="' + x.key + '"><span class="lab-name"><b>' + x.date + '</b><small>' + x.items.length + ' مورد</small></span><span class="' + (bad ? 'c-out lab-colored' : 'soft') + '">' + (bad ? bad + ' نیازمند توجه' : 'طبیعی') + '</span></button>';
          }).join('');
          h += '</div>';
        });
        return h + '</div>' + btn('close', 'بستن', 'pill lab-wide');
      }
      var rows = current.items.slice().sort(function (a, b) { return (a.mark === L.FINE) - (b.mark === L.FINE); }).map(function (it) {
        var sign = it.mark === L.LOW ? '🔻 ' : it.mark === L.HIGH ? '🔺 ' : it.mark === L.LOOK ? '● ' : '';
        var before = L.previous(all, current, it.id);
        var more = [it.low || it.high ? 'محدوده ' + ltr(it.low) + ' تا ' + ltr(it.high) : '', before !== null ? 'قبلی: ' + ltr(before) : ''].filter(Boolean).join(' · ');
        return '<p class="' + (it.mark === L.FINE ? '' : 'red') + '">' + sign + esc(it.name) + ': ' + esc(it.value) + (more ? '<br><small class="soft">' + esc(more) + '</small>' : '') + '</p>';
      }).join('');
      return '<h2>' + esc(current.person) + ' · ' + current.date + '</h2>' + (current.doctor ? '<p>پزشک: ' + esc(current.doctor) + '</p>' : '') + '<div class="lab-rows">' + rows + '</div><p class="lab-summary">' + esc(current.summary) + '</p>' +
        btn('send', 'فرستادن برای پزشک', 'main lab-wide') + btn('remove', removing ? 'برای حذف دوباره بزنید' : 'حذف', 'lab-text red') + btn('back', 'بازگشت', 'pill lab-wide');
    },
    person: function (i) { var g = people(saved())[i]; toggled[g.k] = !(g.k in toggled ? toggled[g.k] : i === 0); drawModal(); },
    one: function (key) { lab = key; removing = false; m.fresh = true; drawModal(); },
    back: function () { lab = null; removing = false; m.fresh = true; drawModal(); },
    compare: function (i) { compare(people(saved())[i].tests, m); },
    send: function () {
      var x = saved().find(function (y) { return y.key === lab; });
      send(x.person + ' · ' + x.date + (x.doctor ? '\nپزشک: ' + x.doctor : '') + '\n' + x.items.map(function (i) { return i.name + ': ' + i.value; }).join('\n') + '\n\n' + x.summary);
    },
    remove: function () {
      if (!removing) { removing = true; drawModal(); return; }
      try { write(stored().filter(function (x) { return x.key !== lab; })); } catch (e) { alert('حذف انجام نشد.'); }
      if (lab === S.key) S.saved = false;
      m.back(); update();
    }
  };
  open(m);
}
function compare(tests, back) {
  var chosen = new Set(tests.map(function (t) { return t.key; })), only = 'ALL';
  var m = {
    fresh: true, full: true,
    draw: function () {
      var t = L.table(tests.filter(function (x) { return chosen.has(x.key); }));
      var lines = t.lines.filter(function (l) { return only === 'ALL' || (only === 'PROBLEM' ? l.problem : l.change === 'WORSE' || l.change === 'BETTER'); });
      var cell = function (item, older) {
        if (!item) return '<td>—</td>';
        var now = L.number(item.value), was = older ? L.number(older.value) : null;
        var arrow = now === null || was === null || now === was ? '' : now > was ? ' ▲' : ' ▼';
        return '<td class="' + (item.mark === L.FINE ? '' : 'bad') + '">' + esc(item.value) + arrow + '</td>';
      };
      return '<div class="lab-head"><h2 class="lab-name">مقایسه · ' + esc(tests[0].person) + '</h2>' + btn('leave', '✕', 'icon') + '</div>' +
        '<div class="lab-chips">' + btn('all', 'همهٔ آزمایش‌ها', chosen.size === tests.length ? 'on' : '') + tests.map(function (x) { return btn('pick', x.date, chosen.has(x.key) ? 'on' : '', x.key); }).join('') + '</div>' +
        '<div class="lab-chips">' + [['ALL', 'همه'], ['PROBLEM', 'نیازمند توجه'], ['CHANGED', 'تغییر وضعیت']].map(function (x) { return btn('only', x[1], only === x[0] ? 'on' : '', x[0]); }).join('') + '</div>' +
        '<div class="lab-table"><table><thead><tr><th>آزمایش</th>' + t.labs.map(function (x) { return '<th>' + x.date + '</th>'; }).join('') + '</tr></thead><tbody>' +
        (lines.length ? lines.map(function (l) { return '<tr><th>' + esc(l.name) + '</th>' + l.cells.map(function (c, i) { return cell(c, l.cells.slice(i + 1).find(Boolean)); }).join('') + '</tr>'; }).join('') : '<tr><th>موردی نیست.</th></tr>') +
        '</tbody></table></div><p class="soft lab-small">▲▼ نسبت به آزمایش قبلی؛ قرمز یعنی خارج از محدوده. واحد آزمایشگاه‌ها ممکن است فرق کند.</p>';
    },
    leave: function () { back.fresh = true; open(back); },
    all: function () { tests.forEach(function (t) { chosen.add(t.key); }); drawModal(); },
    pick: function (k) { if (!chosen.has(k)) chosen.add(k); else if (chosen.size > 1) chosen.delete(k); drawModal(); },
    only: function (v) { only = v; drawModal(); }
  };
  open(m);
}
function copyText(text) {
  var done = function () { alert('کپی شد.'); };
  var old = function () { var a = document.createElement('textarea'); a.value = text; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); done(); } catch (e) { alert('کپی نشد.'); } a.remove(); };
  if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, old); else old();
}
function send(text) {
  if (navigator.share) navigator.share({ text: text }).catch(function () {});
  else copyText(text);
}

/* ---------- رویدادها ---------- */
var actions = {
  close: close,
  sex: function (i) { modal.sex(i === '1'); },
  go: function () { modal.go(); },
  cancel: function () { job++; busy = ''; reset(); update(); },
  another: function () { reset(); update(); window.scrollTo(0, 0); },
  view: function (i) { S.view = +i; update(); },
  filter: function (i) { S.filter = i; update(); },
  open: function (i) { details(+i); },
  ok: function (i) { S.edits[+i].confirmed = true; S.saved = false; update(); },
  use: function (i) { lists(); var e = S.edits[+i]; if (e.s.tip) { e.value = show(e.s.tip[0]); e.confirmed = true; S.saved = false; } update(); },
  skip: function (i) { S.edits[+i].dismissed = true; S.saved = false; update(); },
  unskip: function () { S.edits.forEach(function (e) { e.dismissed = false; }); S.saved = false; update(); },
  review: function () { var l = lists(); var ids = (l.pending.length ? l.pending : l.check.filter(function (e) { return e.s.suspect || e.s.missing; })).map(function (e) { return e.i; }); if (ids.length) review(ids); },
  later: function () { modal.next(); },
  accept: function () { modal.accept(); },
  drop: function () { modal.drop(); },
  zoom: function (n) { var p = S.pages[+n]; p.zoom = (p.zoom || 1) % 3 + 1; update(); },
  copy: function () { copyText(summaryText(lists())); },
  save: saveDialog,
  name: function (n) { modal.name(n); },
  store: function () { modal.store(); },
  history: history,
  person: function (i) { modal.person(+i); },
  one: function (k) { modal.one(+k); },
  back: function () { modal.back(); },
  compare: function (i) { modal.compare(+i); },
  send: function () { modal.send(); },
  remove: function () { modal.remove(); },
  leave: function () { modal.leave(); },
  all: function () { modal.all(); },
  pick: function (k) { modal.pick(+k); },
  only: function (v) { modal.only(v); }
};
document.addEventListener('click', function (e) {
  var b = e.target.closest('[data-lab]');
  if (b) actions[b.dataset.lab](b.dataset.i);
});
document.addEventListener('change', function (e) {
  var t = e.target;
  if (t.classList.contains('lab-file')) {
    var file = t.files[0];
    t.value = '';
    if (file) {
      // تا سن و جنسیت پرسیده می‌شود، موتور خواندنِ عکس آماده می‌شود
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) LabReader.warm();
      askPerson(file);
    }
  } else if (t.classList.contains('lab-num')) {
    var row = S.edits[+t.dataset.i];
    row[t.dataset.field] = t.value;
    if (t.dataset.field === 'value') row.confirmed = true;
    S.saved = false; update();
  } else if (t.classList.contains('lab-date')) modal.date();
});
document.addEventListener('input', function (e) {
  var id = e.target.id;
  if (id === 'lab-age' || id === 'lab-typed') modal.type(e.target.value);
  else if (id === 'lab-person') modal.type('person', e.target.value);
  else if (id === 'lab-doctor') modal.type('doctor', e.target.value);
});
document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal) close(); });

return {
  html: function () { return '<div id="lab-root">' + page() + '</div>'; },
  /* برای اینکه به‌روزرسانیِ برنامه، برگهٔ خوانده‌شده را از بین نبرد */
  busy: function () { return !!(busy || S.edits.length || modal); },
  /* همراهِ فایل پشتیبانِ برنامه */
  backup: function () { try { return L.encode(stored()); } catch (e) { return []; } },
  restore: function (list) {
    var add = L.decode(list), have = stored(), keys = new Set(add.map(function (x) { return x.key; }));
    write(add.concat(have.filter(function (x) { return !keys.has(x.key); })));
  }
};
})();
