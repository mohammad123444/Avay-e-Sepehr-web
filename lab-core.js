/* منطق تحلیل آزمایش؛ برگردانِ مستقیمِ پوشهٔ lab در نسخهٔ اندروید. اینجا چیزی به صفحه دست نمی‌زند. */
var LabCore = (function (TESTS) {
'use strict';
var byId = {};
TESTS.forEach(function (t) { if (!byId[t.id]) byId[t.id] = t; });
var known = function (id) { return byId[id]; };

function row(test, value, low, high, more) {
  return Object.assign({ test: test, value: value, low: low, high: high, positive: null, disputed: false, written: '', sign: '', tiers: [], unit: '', text: '', check: false, abnormal: false }, more || {});
}
var copy = function (o, more) { return Object.assign({}, o, more); };
function toNumber(s) { return /^\s*[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?\s*$/.test(s) ? Number(s) : null; }
function trimChars(s, chars) {
  var a = 0, b = s.length;
  while (a < b && chars.indexOf(s[a]) >= 0) a++;
  while (b > a && chars.indexOf(s[b - 1]) >= 0) b--;
  return s.slice(a, b);
}
var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
var abs = Math.abs;

/* ---------- واحدها ---------- */
function u(usual, other) { return { usual: usual, other: other || {} }; }
var sugar = u(['mg/dl'], { 'mmol/l': 18.02 }), chol = u(['mg/dl'], { 'mmol/l': 38.67 }), bili = u(['mg/dl'], { 'umol/l': 1 / 17.1 }),
  protein = u(['g/dl'], { 'g/l': 0.1 }), salt = u(['mmol/l', 'meq/l']);
var UNITS = {
  fbs: sugar, bs: sugar, '2hpp': sugar, eag: sugar, chol: chol, ldl: chol, hdl: chol,
  tg: u(['mg/dl'], { 'mmol/l': 88.57 }), bun: u(['mg/dl'], { 'mmol/l': 2.8 }), cr: u(['mg/dl'], { 'umol/l': 1 / 88.4 }),
  ua: u(['mg/dl'], { 'umol/l': 1 / 59.48 }), ca: u(['mg/dl'], { 'mmol/l': 4.008 }), mg: u(['mg/dl'], { 'mmol/l': 2.43 }),
  phos: u(['mg/dl'], { 'mmol/l': 3.097 }), bili: bili, dbili: bili, ibili: bili,
  hb: u(['g/dl'], { 'g/l': 0.1, 'mmol/l': 1.611 }), mchc: protein, alb: protein, tp: protein, na: salt, k: salt, cl: salt,
  t3: u(['ng/dl'], { 'nmol/l': 65.1 }), t4: u(['ug/dl'], { 'nmol/l': 1 / 12.87 }), ft4: u(['ng/dl'], { 'pmol/l': 1 / 12.87 }),
  testo: u(['ng/dl'], { 'nmol/l': 28.84, 'ng/ml': 100.0 }), e2: u(['pg/ml', 'ng/l'], { 'pmol/l': 1 / 3.671 }),
  '17ohp': u(['ng/ml', 'ug/l'], { 'ng/dl': 0.01, 'nmol/l': 1 / 3.03 }), b12: u(['pg/ml'], { 'pmol/l': 1.355 }),
  ferritin: u(['ng/ml', 'ug/l']), prl: u(['ng/ml', 'ug/l'], { 'miu/l': 1 / 21.2 })
};
var findUnitRx = /(?<![a-z])(mmol|umol|nmol|pmol|miu|meq|mg|ug|ng|pg|g)\s*\/\s*(dl|ml|l)(?![a-z])/;
function findUnit(text) {
  var m = findUnitRx.exec(text.toLowerCase().replace(/µ/g, 'u').replace(/μ/g, 'u').replace(/mo1/g, 'mol'));
  return m ? m[1] + '/' + m[2] : '';
}
var general = function (id) { return rangeOf(id, 30, false); };
function implausible(test, value) {
  if (isCritical(test, value)) return true;
  var g = general(test.id);
  if (!g) return false;
  var low = g[0], high = g[1];
  return (high !== null && value > high * 3) || (low !== null && value < low / 3) || (low === null && high !== null && value < high / 8);
}
var notNull = function (v) { return v !== null; };
function factor(r) {
  var units = UNITS[r.test.id];
  if (!units) return 1;
  if (r.unit !== '') return units.usual.indexOf(r.unit) >= 0 ? 1 : (r.unit in units.other ? units.other[r.unit] : null);
  var others = Object.keys(units.other).map(function (k) { return units.other[k]; });
  var all = [1].concat(others);
  var printed = [r.low, r.high].filter(notNull), g = general(r.test.id), usual = g ? g.filter(notNull) : [];
  if (printed.length && usual.length) {
    var top = Math.max.apply(null, printed), most = Math.max.apply(null, usual);
    var fit = all.find(function (k) { var q = top * k / most; return q >= 0.6 && q <= 1.6; });
    if (fit !== undefined) return fit;
    return !others.length || (top / most >= 0.2 && top / most <= 5) ? 1 : null;
  }
  var value = r.value;
  if (value === null) return 1;
  return implausible(r.test, value) && others.some(function (k) { return !implausible(r.test, value * k); }) ? null : 1;
}

/* ---------- ردیف‌های برچسب‌دارِ برگه ---------- */
var TIER_WORDS = [
  ['near(?:\\s*/\\s*above)?[\\s\\-]*optimal', 'نزدیک به مطلوب'], ['border[\\s\\-]*line[\\s\\-]*high', 'مرزیِ بالا'], ['border[\\s\\-]*line', 'مرزی'],
  ['very[\\s\\-]*high', 'خیلی بالا'], ['high[\\s\\-]*risk', 'پرخطر'], ['low[\\s\\-]*risk', 'کم‌خطر'],
  ['(?:moderate|average|intermediate)(?:[\\s\\-]*risk)?', 'متوسط'], ['(?:potential[\\s\\-]*)?(?:in)?toxic(?:ity|ation)?', 'سمی'],
  ['defic(?:iency|ient)', 'کمبود'], ['insuffic(?:iency|ient)', 'ناکافی'], ['suffic(?:iency|ient)', 'کافی'],
  ['pre[\\s\\-]*diabet(?:es|ic)', 'پیش‌دیابت'], ['non[\\s\\-]*diabet(?:es|ic)', 'غیردیابتی'], ['diabet(?:es|ic)', 'دیابت'],
  ['good[\\s\\-]*control', 'کنترل خوب'], ['fair[\\s\\-]*control', 'کنترل متوسط'], ['poor[\\s\\-]*control', 'کنترل ضعیف'],
  ['desirable', 'مطلوب'], ['optimal', 'بهینه'], ['normal', 'طبیعی'], ['high', 'بالا'], ['low', 'پایین']
];
var goodRx = /^(?:desirable|optimal|near|normal|suffic|non[\s\-]*diabet|good|low[\s\-]*risk)/;
var N = '(\\d+(?:\\.\\d+)?)';
var LABEL = '(?<![A-Za-z])(' + TIER_WORDS.map(function (w) { return '(?:' + w[0] + ')'; }).join('|') + ')(?![A-Za-z])';
var SPEC = '(?:' + N + '\\s*(?:-|–|—|~|to)\\s*' + N +
  '|(<=|>=|≤|≥|<|>|up\\s*to|less\\s+than|below|under|more\\s+than|greater\\s+than|above|over)\\s*' + N +
  '|' + N + '\\s*(\\+|(?:and|or)\\s+(?:above|higher|more|below|less|lower)))';
var labelFirstSrc = LABEL + '\\s*(?:level|is highly possible)?\\s*(?:\\([^)\\d]*\\))?\\s*[:=\\-]?\\s*' + SPEC;
var specFirstSrc = SPEC + '\\s*[:=\\-]?\\s*' + LABEL;
function tier(label, low, high, lowOpen, highOpen) { return { label: label, low: low, high: high, lowOpen: !!lowOpen, highOpen: !!highOpen }; }
var holds = function (t, v) { return (t.low === null || v > t.low || (!t.lowOpen && v === t.low)) && (t.high === null || v < t.high || (!t.highOpen && v === t.high)); };
var tierGood = function (t) { return goodRx.test(t.label.toLowerCase()); };
var tierBelow = function (t) { var k = t.label.toLowerCase(); return k.startsWith('low') || k.startsWith('defic') || k.startsWith('insuf'); };
var tierPersian = function (t) {
  var k = t.label.toLowerCase(), w = TIER_WORDS.find(function (x) { return new RegExp('^(?:' + x[0] + ')$').test(k); });
  return w ? w[1] : t.label;
};
function makeTier(name, g) {
  var from = g[0], to = g[1], sign = g[2], limit = g[3], edge = g[4], more = g[5];
  if (from) return tier(name, Number(from), Number(to));
  if (edge) return /below|less|lower/i.test(more) ? tier(name, null, Number(edge)) : tier(name, Number(edge), null);
  var s = sign.toLowerCase(), n = Number(limit);
  var upper = s.startsWith('<') || s === '≤' || s.startsWith('up') || s.startsWith('less') || s === 'below' || s === 'under';
  var open = s !== '<=' && s !== '≤' && s !== '>=' && s !== '≥' && !s.startsWith('up');
  return upper ? tier(name, null, n, false, open) : tier(name, n, null, open, false);
}
function findTiers(text) {
  var first = Array.from(text.matchAll(new RegExp(labelFirstSrc, 'gi'))), second = Array.from(text.matchAll(new RegExp(specFirstSrc, 'gi')));
  var strings = function (a) { return a.map(function (x) { return x || ''; }); };
  var a = first.map(function (m) { return makeTier(m[1].trim(), strings(m.slice(2))); });
  var b = second.map(function (m) { return makeTier(m[7].trim(), strings(m.slice(1, 7))); });
  var i = first.length ? first[0].index : Infinity, j = second.length ? second[0].index : Infinity;
  var best = b.length > a.length || (b.length === a.length && j < i) ? b : a;
  return best.length >= 2 ? best : [];
}

/* ---------- محدوده‌های عمومی ---------- */
var BYSEX = ['e2', 'fsh', 'lh', 'prl', 'testo', '17ohp'], CYCLIC = ['e2', 'fsh', 'lh', '17ohp'];
function r(a, b) { return [a, b]; }
function hormone(id, age, f) {
  if (f) switch (id) {
    case 'e2': return age >= 55 ? r(null, 55) : age >= 45 ? r(null, 498) : r(12.5, 498);
    case 'fsh': return age >= 55 ? r(25.8, 134.8) : age >= 45 ? r(1.7, 134.8) : r(1.7, 21.5);
    case 'lh': return age >= 55 ? r(7.7, 58.5) : r(1, 95.6);
    case 'prl': return r(2, 29);
    case 'testo': return r(8, 90);
    case '17ohp': return age >= 55 ? r(null, 0.5) : r(0.1, 2.9);
    default: return null;
  }
  switch (id) {
    case 'e2': return r(8, 43); case 'fsh': return r(1.5, 12.4); case 'lh': return r(1.7, 8.6);
    case 'prl': return r(2, 18); case 'testo': return r(230, 1000); case '17ohp': return r(null, 2);
    default: return null;
  }
}
function adult(id, f) {
  var t = {
    wbc: r(4.5, 11), rbc: f ? r(4, 5.2) : r(4.5, 5.9), hb: f ? r(12, 16) : r(13.5, 17.5), hct: f ? r(33, 51) : r(37, 53),
    mcv: r(80, 100), mch: r(26, 34), mchc: r(32, 36), plt: r(150, 450), mpv: r(7, 12), pdw: r(9, 18), neut: r(40, 75),
    plcr: r(13, 43), plcc: r(30, 90), rdwcv: r(11.5, 14.5), rdwsd: r(37, 54), nrbc: r(null, 0), eag: r(null, 116),
    pt: r(11, 13.5), inr: r(0.8, 1.2), fbs: r(70, 99), bun: r(7, 20), a1c: r(null, 5.6), cr: f ? r(0.6, 1.1) : r(0.7, 1.3),
    ua: f ? r(2.4, 6) : r(3.4, 7), alt: f ? r(7, 35) : r(10, 40), chol: r(null, 200), tg: r(null, 150), ldl: r(null, 130),
    hdl: r(f ? 50 : 40, null), tsh: r(0.4, 4), ft4: r(0.8, 1.8), t4: r(5, 12), t3: r(80, 200), ferritin: r(12, 300),
    pth: r(10, 65), ck: f ? r(38, 176) : r(52, 336), na: r(136, 145), k: r(3.5, 5), cl: r(98, 106), ca: r(8.6, 10.2),
    phos: r(3, 4.5), mg: r(1.5, 2.4), alb: r(3.5, 5.5), tp: r(6, 7.8), alp: r(30, 120), ast: r(null, 35),
    ggt: f ? r(8, 40) : r(9, 50), amy: r(25, 125), lip: r(13, 60), bili: r(0.3, 1), dbili: r(0.1, 0.3), ibili: r(0.2, 0.7),
    b12: r(200, 800), ptt: r(25, 35), fib: r(200, 400), lymph: r(16, 47), mono: r(0, 9), eos: r(0, 6), baso: r(0, 3)
  };
  return Object.prototype.hasOwnProperty.call(t, id) ? t[id] : null;
}
function child(id, age, f) {
  var teen = age >= 12;
  switch (id) {
    case 'wbc': return age <= 8 ? r(5, 14.5) : !teen ? r(4.5, 13.5) : r(4.5, 13);
    case 'rbc': return !teen ? r(4, 5.2) : f ? r(3.8, 5.2) : r(4.5, 5.3);
    case 'hb': return !teen ? r(11.5, 15.5) : f ? r(12, 16) : r(13, 16);
    case 'hct': return !teen ? r(35, 45) : f ? r(36, 46) : r(36, 51);
    case 'mcv': return !teen ? r(77, 95) : f ? r(78, 100) : r(78, 98);
    case 'mch': return !teen ? r(25, 33) : r(25, 35);
    case 'mchc': return r(32, 36);
    case 'plt': return r(150, 450);
    case 'rdwcv': case 'rdwsd': case 'nrbc': case 'eag': case 'pt': case 'inr': return adult(id, f);
    default: return null;
  }
}
function rangeOf(id, age, female) {
  if (id === 'nrbc' && age >= 1) return r(null, 0);
  if (id === 'hdl' && age >= 2 && age <= 17) return r(40, null);
  if (id === 'eag' && age >= 1) return r(null, 116);
  if (age >= 18 && BYSEX.indexOf(id) >= 0) return hormone(id, age, female);
  if (age >= 18 && id === 'zn') return r(70, 120);
  if (age >= 18 && id === 'ratio') return r(null, female ? 4.4 : 5);
  if (age >= 18 && id === 'ldlhdl') return r(null, female ? 3.2 : 3.6);
  var fixed = { s_vol: r(1.4, null), s_conc: r(16, null), s_total: r(39, null), s_motile: r(42, null), s_prog: r(30, null), s_morph: r(4, null),
    s_vital: r(54, null), s_ph: r(7.2, null), usg: r(1.005, 1.03), uph: r(4.5, 8), uro: r(0.1, 1) };
  if (Object.prototype.hasOwnProperty.call(fixed, id)) return fixed[id];
  if (id === 'esr' && age >= 18) return r(null, (female ? 20 : 15) + (age < 50 ? 0 : female ? 10 : 5));
  if (age >= 18) return adult(id, female);
  if (age >= 6) return child(id, age, female);
  return null;
}

/* ---------- خواندنِ سطرها ---------- */
function rows(words) {
  var out = [];
  words.slice().sort(function (a, b) { return a.x - b.x; }).forEach(function (w) {
    var best = null, d = Infinity;
    out.forEach(function (row) { var e = abs(row[row.length - 1].y - w.y); if (e < d) { d = e; best = row; } });
    if (best && d < w.height * 0.7) best.push(w); else out.push([w]);
  });
  return out.sort(function (a, b) { return a[0].y - b[0].y; });
}
var textOf = function (row) { return row.map(function (w) { return w.text; }).join(' '); };
var looksMisread = function (v, low, high) { return v !== null && ((high !== null && high > 0 && v > high * 3) || (low !== null && v < low / 3)); };
var answerSrc = '\\b(?:(non[\\s\\-]*reactive|not[\\s\\-]*detected|negative|neg|no[\\s\\-]*growth)|(positive|reactive|detected|pos))\\b';
var answerRx = new RegExp(answerSrc, 'i');
var isAnswer = function (w) { var k = w.toLowerCase(); return k === 'non' || k === 'not' || answerRx.test(w); };
var titreTests = ['wright', 'widal', 'me2', 'coombsw', 'vdrl', 'ana', 'anca', 'cAnca', 'pAnca', 'ema', 'asma', 'ama'];
var geneTests = ['her2', 'er', 'pr', 'brca', 'kras', 'nras', 'braf', 'egfrm', 'alk', 'pdl1', 'dpyd', 'ugt'];
var wordTests = ['pap', 'ucx', 'bcx', 'ob'].concat(geneTests, ['gbs', 'hpv', 'nipt', 'tpha', 'hev', 'hevm', 'hevg', 'hdv']);
var noChangeRx = /no\s+(?:[A-Za-z]+\s+){0,3}detected|wild[\s\-]*type/gi;
var procalUnit = /(?:n\s*g\s*\/\s*m\s*[lL1I]|[µμu]\s*g\s*\/\s*[lL])(?![A-Za-z])/;
var pctId = function (line, tail) { return tail.toLowerCase().indexOf('calciton') >= 0 || procalUnit.test(tail) ? 'pctn' : line.indexOf('%') >= 0 ? 'pct' : 'pct_q'; };
var settlePct = function (ids) { return ids.has('pctn') ? 'pctn' : ['pct', 'mpv', 'pdw', 'plcr'].some(function (i) { return ids.has(i); }) ? 'pct' : 'pct_q'; };
var latinDigit = function (c) {
  var n = c.charCodeAt(0);
  if (n >= 0x06F0 && n <= 0x06F9) return String(n - 0x06F0);
  if (n >= 0x0660 && n <= 0x0669) return String(n - 0x0660);
  if (n >= 0xFF10 && n <= 0xFF19) return String(n - 0xFF10);
  return c;
};
function decimals(text, titre) {
  var dotted = Array.from(text, latinDigit).join('')
    .replace(/(?<=[\s<>=*(↑↓])\.(?=\d)/g, '0.')
    .replace(/(\d)\s*[·•٫]\s*(?=\d)/g, '$1.')
    .replace(/(\d)(?:\s+\.\s*|\.\s+)(?=\d)/g, '$1.')
    .replace(/(\d)[,٬](?=\d{3}(?!\d))/g, '$1')
    .replace(/(\d)\s*[,،]\s*(?=\d)/g, '$1.')
    .replace(/(\d)\s*[.·•∙‧٫]\s*(?=\d)/g, '$1.');
  return titre ? dotted : dotted.replace(/(?<![\d\/.])(\d+)\s*\/\s*(\d+)(?![\d\/])/g, '$1.$2');
}
var NUM = '\\d+(?:\\.\\d+)?';
var rangeRx = new RegExp('(' + NUM + ')\\s*(?:-|–|—|−|‐|‑|~|to)\\s*(' + NUM + ')');
var upToRx = new RegExp('(?:up\\s*-?\\s*to|less\\s+than|≤|<)\\s*[:=]?\\s*(?:<|≤)?\\s*(' + NUM + ')', 'i');
var moreThanRx = new RegExp('(?:>|≥|more\\s+than)\\s*(' + NUM + ')', 'i');
var groupRx = /new\s*born|infant|adolescent|(?<![A-Za-z])(?:child(?:ren)?|men|women|males?|females?)\s*:/i;
var sexRx = /(?:^|\s)[MF]\s*:/i;

var lookAlike = function (c, loose) {
  if (loose && c.toLowerCase() === 'o') return '[o0]';
  if (loose && 'il'.indexOf(c.toLowerCase()) >= 0) return '[il1|]';
  return esc(c);
};
var _names = null;
function names() {
  if (_names) return _names;
  var all = [];
  TESTS.forEach(function (t) { t.aliases.forEach(function (a) { all.push([a, t]); }); });
  all.sort(function (a, b) { return b[0].length - a[0].length; });
  _names = all.map(function (p) {
    var alias = p[0], loose = (alias.match(/\p{L}/gu) || []).length >= 3;
    var dots = alias.length >= 3 && /^[A-Z]+$/.test(alias) ? '(?:\\.\\s?)?' : '';
    var body = alias.split(' ').map(function (part) { return Array.from(part, function (c) { return lookAlike(c, loose); }).join(dots); }).join('[\\s._\\-#%]*');
    var end = /\d$/.test(alias) ? '(?![A-Za-z0-9])' : '(?![A-Za-z])';
    return [new RegExp('^[^A-Za-z0-9]*(?:\\d{1,2}\\s*[.)\\-]\\s+)?(?:(?:serum|plasma|s\\.|abs(?:olute)?(?![A-Za-z])\\.?)[\\s_\\-]*)?' + body + end, 'i'), p[1]];
  });
  return _names;
}
function firstName(line, list) {
  for (var i = 0; i < list.length; i++) { var m = list[i][0].exec(line); if (m) return { match: m[0], end: m.index + m[0].length, test: list[i][1] }; }
  return null;
}
var cellTypes = ['neut', 'lymph', 'mono', 'eos', 'baso', 'ig'];
var absBefore = /#|(?<![A-Za-z])abs(?:olute)?(?![A-Za-z])/i;
var absAfter = /^[\s._,\-]*\(?\s*(?:#|abs(?:olute)?(?![A-Za-z]))/i;
var footnoteRx = /\(\s*\*\s*\d{0,2}\s*\)/g;
var tHormoneRx = /(?<![A-Za-z0-9])T[34](?![A-Za-z0-9.])/g;
var titreAnswerRx = /^[^\d<>≤≥]*1\s*\/\s*\d+\s*[(\[]?\s*(?:(negative|neg)|(positive|pos))\b/i;
var powerSrc = '(?:[x×*]\\s*)?10\\s*[\\^*]\\s*\\d{1,2}|[x×]\\s*10(?:00(?:000)?|[369])(?!\\d)';
var powerRx = new RegExp(powerSrc, 'i'), powerAll = new RegExp(powerSrc, 'gi');
var stuckRx = /^([*↑↓<>=(\[]*(?:HH|LL|H|L)?[*↑↓<>=]*)(.*?)((?:HH|LL|H|L)?[*↑↓)\]|]*)$/;
function digitsOnly(text) {
  return text.split(' ').map(function (w) {
    var m = stuckRx.exec(w);
    if (!m) return w;
    var core = m[2];
    return /\d/.test(core) && /^[\dOoIl|.,\/\-]*$/.test(core) ? m[1] + core.replace(/[Oo]/g, '0').replace(/[Il|]/g, '1') + m[3] : w;
  }).join(' ');
}
var hctRx = /^([^A-Za-z0-9]*)(?:Het|Hot|Hcl)(?![A-Za-z])/;
var mpvRx = /^([^A-Za-z0-9]*)(?:MPY|MPI'|MP1'|MPl'|MPU)(?![A-Za-z])/;
var fixNames = function (line) {
  return line.replace(hctRx, function (m, a) { return a + 'Hct'; }).replace(mpvRx, function (m, a) { return a + 'MPV'.padEnd(m.length - a.length); });
};
var RH = '(positive|negative|pos(?![a-z])|neg(?![a-z])|\\+|-|–|—|−)';
var groupAnswer = new RegExp('^[^A-Za-z0-9]*(?:(?:ABO|group)[\\s:]+)?(AB|A|B|O|0)(?![A-Za-z0-9])[\\s:]*(?:Rh\\s*)?' + RH + '?', 'i');
var rhAnswer = new RegExp('^(?:\\s*\\(\\s*D\\s*\\))?[\\s:.=]*' + RH, 'i');

function nameEnd(line) { var f = firstName(fixNames(line), names()); return f ? f.end : null; }

function parseLine(read) {
  var line = fixNames(read), f = firstName(line, names());
  if (!f) return null;
  var test = f.test, tail = line.substring(f.end);
  if ((test.id === 'pt' || test.id === 'ptt') && tail.toLowerCase().indexOf('control') >= 0) {
    if (test.id === 'ptt') return null;
    test = known('ptc');
    tail = tail.replace(/^.*?control\s*\.?\s*(?:time)?\s*\)?\s*:?/i, ' ');
  }
  if (test.id === 'pct' && /PCT$/i.test(f.match.replace(/[^\p{L}]/gu, ''))) test = known(pctId(line, tail));
  if (test.id === 'pacp' && /^[\s\-.]*sm(?:ea|e)?r?/i.test(tail)) return null;
  var slash = /^\s*\/\s*([A-Za-z]+)/.exec(tail);
  if (slash && !test.aliases.some(function (a) { return a.toLowerCase().startsWith(slash[1].toLowerCase()); })) return null;
  var countUnit = powerRx.test(tail) && line.indexOf('%') < 0;
  var count = cellTypes.indexOf(test.id) >= 0 && (absBefore.test(f.match) || absAfter.test(tail) || countUnit);
  var found = count ? copy(test, { id: test.id + '_abs', name: test.name + ' (تعداد مطلق #)' }) : test;
  var sharp = /^\s*[#%]/.exec(tail);
  var written = (f.match.replace(/^[^A-Za-z0-9#]*(?:\d{1,2}\s*[.)\-]\s+)?/, '') + (sharp ? sharp[0] : '')).trim();
  if (test.id === 'bg' || test.id === 'rh') {
    var answer = (test.id === 'bg' ? groupAnswer : rhAnswer).exec(tail);
    if (!answer) return null;
    var s = (answer[answer.length - 1] || '').toLowerCase();
    var rh = s === '' ? '' : s.startsWith('p') || s === '+' ? '+' : '-';
    var txt = test.id === 'bg' ? answer[1].toUpperCase().replace(/0/g, 'O') + rh : rh === '+' ? 'مثبت' : 'منفی';
    return row(found, null, null, null, { written: written, text: txt });
  }
  var unit = findUnit(tail);
  var rest = tail.replace(footnoteRx, ' ').replace(tHormoneRx, ' ').replace(/^\s*\((?!\s*[<>]?\s*[\d.,]+\s*[*HL]*\))[^)]*\)/, ' ');
  rest = decimals(digitsOnly(rest.replace(powerAll, ' ')), titreTests.indexOf(test.id) >= 0);
  rest = rest.replace(/1\s*st\s*h(?:ou)?r\.?/gi, ' ');
  var numberAll = new RegExp(NUM, 'g');
  var first = numberAll.exec(rest);
  var lead = rangeRx.exec(rest);
  var leading = lead && first && lead.index === first.index ? lead : null;
  var next = null;
  if (leading) { numberAll.lastIndex = leading.index + leading[0].length; next = numberAll.exec(rest); }
  var value = next || first;
  var before = next ? leading : null;
  if (titreTests.indexOf(test.id) >= 0) {
    var t = titreAnswerRx.exec(rest);
    if (t) return row(found, null, null, null, { positive: t[1] === undefined, written: written });
  }
  if (geneTests.indexOf(test.id) >= 0) rest = rest.replace(noChangeRx, 'Not Detected');
  var ans = answerRx.exec(rest);
  if (ans && (!value || ans.index < value.index)) return row(found, null, null, null, { positive: ans[1] === undefined, written: written });
  if (wordTests.indexOf(test.id) >= 0 || !value) return null;
  if (leading && !next && !sexRx.test(rest) && !groupRx.test(rest)) {
    var from = Number(leading[1]), to = Number(leading[2]);
    if (from < to) return row(found, null, from, to, { written: written, unit: unit });
  }
  var end = value.index + value[0].length;
  if (value[0].length === 1 && /^\s?\+/.test(rest.substring(end))) return row(found, null, null, null, { positive: true, written: written });
  var lastBefore = rest.substring(0, value.index).trimEnd().slice(-1);
  var sign = lastBefore && '<>≤≥'.indexOf(lastBefore) >= 0 ? lastBefore : '';
  if (/^\s*\/\s*\d/.test(rest.substring(end))) return null;
  var after = rest.substring(end), low = null, high = null;
  if (!sexRx.test(after) && !groupRx.test(after)) {
    var range = before || rangeRx.exec(after);
    if (range) {
      low = Number(range[1]); high = Number(range[2]);
      if (low > high) { low = null; high = null; }
    } else {
      var up = upToRx.exec(after), more = moreThanRx.exec(after);
      high = up ? Number(up[1]) : null;
      low = more ? Number(more[1]) : null;
    }
  }
  return row(found, Number(value[0]), low, high, { written: written, sign: sign, unit: unit });
}

var decimalRx = /\d[.,·٫]\d/, nameUnitRx = /%|\/[dµu]?[lL](?![A-Za-z])|^(?:fl|pg|sec)\.?$/i;
function endsName(word) {
  if (word.indexOf('%') >= 0) return true;
  var m = /[\p{L}\p{Nd}]/u.exec(word);
  if (!m) return false;
  return /\p{Nd}/u.test(m[0]) || decimalRx.test(word) || nameUnitRx.test(word) || isAnswer(word);
}
var INFORMATIVE = ['ptc', 'uvol', 'bg', 'rh'];
var flag = function (v, low, high) {
  return v === null || (low === null && high === null) ? 'UNKNOWN' : low !== null && v < low ? 'LOW' : high !== null && v > high ? 'HIGH' : 'NORMAL';
};
function isCritical(test, value) {
  var v = value;
  if (v === null) return false;
  if ((test.id === 'plt' || test.id === 'wbc') && v >= 2000) v /= 1000;
  return (test.cl !== null && v < test.cl) || (test.ch !== null && v > test.ch);
}
function missingPoint(v, low, high) {
  if (v === null || low === null || high === null || low < 0 || v % 1 !== 0) return null;
  var ok = [v / 10, v / 100].filter(function (x) { return x >= low && x <= high; });
  return ok.length === 1 ? ok[0] : null;
}
function arrowAsDigit(v, low, high) {
  if (v === null || high === null || high <= 0 || v <= high * 3) return null;
  if (missingPoint(v, low, high) !== null) return null;
  var written = String(v);
  if ('147'.indexOf(written[0]) < 0) return null;
  var tail = written.slice(1);
  if (!/^\d/.test(tail)) return null;
  var rest = Number(tail), lo = low === null ? 0 : low;
  var off = function (n) { return Math.max(lo - n, n - high, 0); };
  return rest >= lo * 0.7 && rest <= high * 1.3 && rest > 0 && off(rest) < off(v / 10) ? rest : null;
}
var foreignRange = function (v, low, high, g) { return !!g && looksMisread(v, low, high) && flag(v, g[0], g[1]) === 'NORMAL'; };

function variant(big, small) {
  var b = big.value, v = small.value;
  if (b === null || v === null) return false;
  var lost = v % 1 !== 0 && b % 1 === 0 && [10, 100].some(function (k) { return abs(v * k - b) < 1e-6; });
  return lost || arrowAsDigit(b, small.low, small.high) === v;
}
function repair(row) {
  var v = row.value;
  if (v === null) return row;
  var most = { pdw: 40, mpv: 30, mch: 60, mcv: 200, rdwcv: 45 }[row.test.id];
  if (most !== undefined && v % 1 === 0 && v > most) {
    var k = [10, 100].find(function (k) { return v / k <= most; });
    if (k) return copy(row, { value: v / k });
  }
  var low = row.low, high = row.high;
  if (low !== null && high !== null && v % 1 !== 0 && low % 1 === 0 && high % 1 === 0 && looksMisread(v, low, high) && v >= low / 10 && v <= high / 10)
    return copy(row, { low: low / 10, high: high / 10 });
  if (row.test.id === 'hb' && row.unit.toLowerCase() === 'g/dl' && v >= 40 && v % 1 === 0 && v / 10 >= 3 && v / 10 <= 25) {
    var scaled = low !== null && low >= 40;
    return copy(row, { value: v / 10, low: scaled ? low / 10 : low, high: scaled ? (high === null ? null : high / 10) : high });
  }
  return row;
}
var isRead = function (r) { return r.value !== null || r.positive !== null || r.text !== ''; };
function merge(readings) {
  var score = function (r) { return (isRead(r) ? 16 : 0) + (looksMisread(r.value, r.low, r.high) ? 0 : 8) + (r.tiers.length ? 3 : 0) + [r.low, r.high].filter(notNull).length; };
  var same = function (a, b) { return a.value === b.value && a.positive === b.positive && a.text === b.text; };
  var times = function (r) { return readings.filter(function (x) { return same(r, x); }).length; };
  var top = readings[0];
  readings.forEach(function (r) { var d = score(r) - score(top); if (d > 0 || (d === 0 && times(r) > times(top))) top = r; });
  var best = null;
  readings.forEach(function (r) { if (variant(top, r) && !looksMisread(r.value, r.low, r.high) && (!best || score(r) > score(best))) best = r; });
  best = best || top;
  var found = readings.filter(isRead);
  var agree = found.filter(function (x) { return same(x, best) || variant(x, best); }).length, against = found.length - agree;
  var withUnit = readings.find(function (x) { return x.unit !== ''; });
  return copy(best, { unit: best.unit || (withUnit ? withUnit.unit : ''), disputed: against > 0 && !(agree >= 3 && agree >= against * 3) });
}
function settledCloseUp(merged, closer) {
  var found = closer.filter(function (x) { return x.value !== null; });
  return found.length >= 3 && found.every(function (x) { return x.value === merged.value; }) ? copy(merged, { disputed: false }) : merged;
}
var nonPregnantRx = /non[\s\-]*pregnant[^\d;]*?(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/i;
function withTiers(row, text) {
  if ((row.test.id === 'prot' || row.test.id === 'upro') && row.low === null && row.high === null) {
    var m = nonPregnantRx.exec(decimals(text, false));
    if (m) return copy(row, { low: Number(m[1]), high: Number(m[2]) });
  }
  if (row.positive !== null || sexRx.test(text) || groupRx.test(text)) return row;
  var tiers = findTiers(decimals(text.replace(powerAll, ' '), false));
  if (!tiers.length) return row;
  var good = tiers.filter(tierGood);
  var lows = good.map(function (t) { return t.low; }).filter(notNull), highs = good.map(function (t) { return t.high; }).filter(notNull);
  return copy(row, {
    low: lows.length === good.length && lows.length ? Math.min.apply(null, lows) : null,
    high: highs.length === good.length && highs.length ? Math.max.apply(null, highs) : null, tiers: tiers
  });
}

/* ---------- ستون‌ها ---------- */
function kindOf(word) {
  switch (trimChars(word.toLowerCase(), ':.()')) {
    case 'test': case 'tests': case 'analyte': case 'parameter': case 'investigation': return 'TEST';
    case 'result': case 'results': case 'value': return 'RESULT';
    case 'unit': case 'units': return 'UNIT';
    case 'reference': case 'refrence': case 'ref': case 'normal': case 'range': case 'ranges': return 'REF';
    case 'method': case 'previous': case 'flag': return 'OTHER';
    default: return null;
  }
}
function headers(row) {
  var found = [], before = null, last = '';
  row.forEach(function (w) {
    var name = trimChars(w.text.toLowerCase(), ':.()'), k = kindOf(w.text);
    if (name === 'value' && before === 'REF') k = 'REF';
    if (k === 'RESULT' && last === 'previous') k = 'OTHER';
    if (k) found.push({ kind: k, x: w.x });
    before = k; last = name;
  });
  return found.some(function (h) { return h.kind === 'RESULT'; }) && found.some(function (h) { return h.kind === 'REF'; }) ? found : null;
}
var bare = function (w) { return trimChars(w.text, ':').toLowerCase(); };
var is = function (word) { return function (w) { return w.text.toLowerCase() === word; }; };
function split(all) {
  var cut = null, left = [], right = [];
  all.forEach(function (row, at) {
    var micro = row.some(function (w) { return bare(w) === 'macroscopic'; }) ? row.find(function (w) { return bare(w) === 'microscopic'; }) : undefined;
    var title = micro || row.find(function (w) { return bare(w) === 'differential'; });
    if (title) {
      var edge = title.box.right > title.box.left ? title.x - (title.box.right - title.box.left) / 2 - title.height : title.x - title.height * 3;
      var list = false, near = all.slice(at + 1, at + 7);
      for (var i = 0; i < near.length; i++) {
        if (near[i].some(is('test'))) break;
        var beside = near[i].filter(function (w) { return w.x >= edge; });
        if (beside.length && nameEnd(textOf(beside)) !== null) { list = true; break; }
      }
      cut = micro || list || !row.some(is('result')) ? edge : null;
    } else if (row.some(is('test'))) cut = null;
    var a = row.filter(function (w) { return cut === null || w.x < cut; }), b = row.filter(function (w) { return !(cut === null || w.x < cut); });
    if (a.length) left.push(a);
    if (b.length) right.push(b);
  });
  return left.concat(right);
}
var alone = /^[*↑↓<>≤≥]*(?:H|L)?\d+(?:[.,٫·]\d+)?(?:H|L)?[*↑↓]*$/, dash = /^(?:-|–|—|~|to)$/i;
function afterName(row) {
  var end = nameEnd(textOf(row));
  if (end === null) return null;
  var at = 0;
  return row.filter(function (w) { var from = at; at += w.text.length + 1; return from >= end; });
}
function resultColumn(all) {
  var numbers = all.map(function (row) {
    var words = afterName(row);
    return words ? words.filter(function (w, i) {
      return alone.test(w.text) && !(i > 0 && dash.test(words[i - 1].text)) && !(i + 1 < words.length && dash.test(words[i + 1].text));
    }) : [];
  }).filter(function (a) { return a.length; });
  var flat = [].concat.apply([], numbers);
  if (!flat.length) return null;
  var reach = flat.map(function (w) { return w.height; }).sort(function (a, b) { return a - b; })[Math.floor(flat.length / 2)] * 2;
  var support = function (x) { return numbers.filter(function (row) { return row.some(function (w) { return abs(w.x - x) <= reach; }); }).length; };
  var best = null, count = -1;
  flat.map(function (w) { return w.x; }).sort(function (a, b) { return a - b; }).forEach(function (x) { var c = support(x); if (c > count) { count = c; best = x; } });
  return count >= 4 && count * 10 >= numbers.length * 6 ? { x: best, reach: reach } : null;
}
function byPosition(row, column) {
  var plain = textOf(row);
  if (!column) return plain;
  var after = afterName(row);
  if (!after) return plain;
  var result = null;
  after.forEach(function (w) { if (alone.test(w.text) && abs(w.x - column.x) <= column.reach && (!result || abs(w.x - column.x) < abs(result.x - column.x))) result = w; });
  if (!result) return plain;
  var stray = after.slice(0, after.indexOf(result)).filter(function (w) { return /\d/.test(w.text); });
  if (!stray.length) return plain;
  var rest = row.filter(function (w) { return stray.indexOf(w) < 0; }), cut = rest.indexOf(result) + 1;
  return textOf(rest.slice(0, cut).concat(stray, rest.slice(cut)));
}
function arrange(row, columns) {
  var sorted = { TEST: [], RESULT: [], UNIT: [], REF: [], OTHER: [] };
  row.forEach(function (w) {
    var best = columns[0];
    columns.forEach(function (c) { if (abs(c.x - w.x) < abs(best.x - w.x)) best = c; });
    var k = best.kind;
    if (k === 'RESULT' && !/[\p{Nd}<>]/u.test(w.text) && !isAnswer(w.text)) k = 'TEST';
    sorted[k].push(w);
  });
  return sorted.RESULT.length ? textOf(sorted.TEST.concat(sorted.RESULT, sorted.UNIT, sorted.REF)) : textOf(row);
}
function texts(all) {
  var columns = null, result = resultColumn(all);
  return all.map(function (row) {
    var header = headers(row);
    if (header) columns = header;
    else if (row.some(function (w) { var k = w.text.toLowerCase(); return k === 'test' || k === 'differential'; })) columns = null;
    return header ? textOf(row) : columns ? arrange(row, columns) : byPosition(row, result);
  });
}

/* ---------- ادرار، مدفوع، مایع منی ---------- */
function section(lines, start, stop) {
  var inside = false;
  return lines.map(function (l) { if (start.test(l)) inside = true; else if (stop.test(l)) inside = false; return inside; });
}
var urineSection = function (l) { return section(l, /urine\s*(?:analysis|exam)|urinalysis|macroscopic|microscopic/i, /h(?:a)?ematology|biochemistry|thyroid|serology|immunology|hormone|coagulation|stool|parasit|semen|culture|24\s*h|C\.\s?B\.\s?C/i); };
var stoolSection = function (l) { return section(l, /parasitology|stool\s*(?:exam|analysis|test|culture)|s\/e(?![A-Za-z])|[o0]va\s*(?:of|&|and)\s*parasit/i, /h(?:a)?ematology|biochemistry|thyroid|serology|immunology|hormone|coagulation|urin|semen/i); };
var semenSection = function (l) { return section(l, /semen|sperm(?:i?ogram)|seminal/i, /h(?:a)?ematology|biochemistry|thyroid|serology|immunology|hormone|coagulation|urin|stool|parasit/i); };
function own(id, name, about, high, low) { return { id: id, name: name, aliases: [], about: about, low: low || 'طبیعی است', high: high, cl: null, ch: null }; }
var found = function (line, list) { return firstName(line, list); };
var URINE = [
  ['Colou?r', own('ucolor', 'رنگ ادرار', 'رنگ ادرار.', 'قرمز: شاید خون یا دارو. قهوه‌ای یا تیره: کم‌آبی یا مشکل کبد.')],
  ['Appearance|Clarity|Turbidity', own('uclar', 'شفافیت ادرار', 'شفاف یا کدر بودن ادرار.', 'کدر: شاید عفونت، چرک یا رسوب.')],
  ['Specific\\s*Gravity|Sp\\.?\\s*Gr(?:av(?:ity)?)?|S\\.?\\s?G', 'usg'], ['p\\.?\\s?H', 'uph'],
  ['Protein|Pro', own('uprot', 'پروتئین ادرار', 'وجود پروتئین در ادرار.', 'شاید مشکل کلیه یا فشار خون.')],
  ['Glucose|Glu|Sugar', 'uglu'],
  ['Ketones?(?:\\s*Bod(?:y|ies))?|Ket', own('uket', 'کتون ادرار', 'ماده‌ای که از سوختن چربی ساخته می‌شود.', 'روزه‌داری، رژیم کم‌کربوهیدرات یا دیابت کنترل‌نشده.')],
  ['Bilirubin|Bili', own('ubili', 'بیلی‌روبین ادرار', 'ماده‌ای مربوط به کبد و صفرا.', 'شاید مشکل کبد یا مجاری صفرا.')],
  ['Urobilinogen|Uro', 'uro'], ['(?:Occult\\s*)?Blood|Bld', 'ublood'], ['Nitrites?', 'nit'], ['Leu[ck]ocytes?\\s*Esterase', 'leue'],
  ['W\\.?\\s?B\\.?\\s?C\\.?|Pus\\s*Cells?|White\\s*Cells?', own('uwbc', 'گلبول سفید ادرار', 'گلبول سفید دیده‌شده زیر میکروسکوپ.', 'شاید عفونت یا التهاب.')],
  ['R\\.?\\s?B\\.?\\s?C\\.?|Red\\s*Cells?', own('urbc', 'گلبول قرمز ادرار', 'گلبول قرمز دیده‌شده زیر میکروسکوپ.', 'شاید عفونت، سنگ، ضربه یا قاعدگی.')],
  ['Epithelial\\s*Cells?|Epi(?:\\.?\\s*Cells?)?|E\\.?\\s?P\\.?\\s?Cells?', own('uepi', 'سلول اپیتلیال', 'سلول‌های پوششی مجاری ادرار.', 'تعداد زیاد بیشتر وقت‌ها از آلودگی نمونه است.')],
  ['Bacteria', own('ubact', 'باکتری ادرار', 'وجود باکتری در ادرار.', 'شاید عفونت ادرار یا آلودگی نمونه.')],
  ['Mucus|Mucous(?:\\s*Threads?)?', own('umuc', 'موکوس ادرار', 'رشته‌های مخاطی.', 'مقدار زیاد: شاید التهاب یا آلودگی نمونه.')],
  ['Yeasts?(?:\\s*Cells?)?', own('uyeast', 'قارچ ادرار', 'وجود مخمر در ادرار.', 'شاید عفونت قارچی.')],
  ['Casts?', 'cast'], ['Crystals?', 'crys']
].map(function (p) { return [new RegExp('^[^A-Za-z0-9]*(?:' + p[0] + ')(?![A-Za-z])(?:\\s*\\([A-Za-z.\\/ ]*\\)|\\s*\\/\\s*(?:Hgb|Hb|Clarity))?[\\s:.=]*', 'i'), p[1]]; });
var uNegative = /^(?:negative|neg|nil|none|not\s*(?:seen|found|detected)|absent)(?![A-Za-z])/i;
var uPositive = /^(?:positive|pos(?![A-Za-z])|\++|[1-4]\s*\+)/i;
var uWords = /^(?:(?:light|pale|dark)\s+)?(?:yellow|amber|straw|red|brown|orange|clear|cloudy|turbid|semi\s*-?\s*clear|semi\s*-?\s*turbid|acidic|acid|alkaline|normal|trace|rare|few|some|moderate|many|numerous|plenty)(?![A-Za-z])/i;
var chemical = ['uprot', 'uglu', 'uket', 'ubili', 'ublood', 'nit', 'leue', 'uro'], numeric = ['usg', 'uph', 'uro'], cells = { uwbc: 5, urbc: 2, uepi: 5 };
function usualWord(id, w) {
  switch (id) {
    case 'ucolor': return w.endsWith('yellow') || w.endsWith('amber') || w.endsWith('straw');
    case 'uclar': return w === 'clear';
    case 'uph': return w.startsWith('acid');
    case 'uepi': case 'umuc': return w === 'rare' || w === 'few';
    case 'ubact': return w === 'rare';
    default: return w === 'normal';
  }
}
function parseUrine(line) {
  var f = found(line, URINE);
  if (!f) return null;
  var test = typeof f.test === 'string' ? known(f.test) : f.test, tail = line.substring(f.end).trim(), written = trimChars(f.match, ' :.=');
  var neg = uNegative.exec(tail);
  if (neg) return chemical.indexOf(test.id) >= 0 ? row(test, null, null, null, { positive: false, written: written }) : row(test, null, null, null, { written: written, text: neg[0] });
  if (chemical.indexOf(test.id) >= 0 && uPositive.test(tail)) return row(test, null, null, null, { positive: true, written: written });
  var word = uWords.exec(tail);
  if (word) return row(test, null, null, null, { written: written, text: word[0], check: !usualWord(test.id, word[0].toLowerCase()) });
  var cell = /^(\d+)\s*[-–—]\s*(\d+)/.exec(tail);
  if (cell && numeric.indexOf(test.id) < 0) {
    var most = cells[test.id];
    return row(test, null, null, null, { written: written, text: cell[0], check: !(most !== undefined && Number(cell[2]) <= most) });
  }
  if (numeric.indexOf(test.id) < 0) return null;
  var value = /^\d+(?:[.,٫]\d+)?/.exec(tail);
  if (!value) return null;
  var range = /(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/.exec(tail.substring(value[0].length));
  var n = toNumber(value[0].replace(',', '.').replace('٫', '.'));
  if (n === null) return null;
  if (test.id === 'usg' && n >= 1000 && n <= 1060) n /= 1000;
  return row(test, n, range ? Number(range[1]) : null, range ? Number(range[2]) : null, { written: written });
}
var st = function (id, name, about, high) { return own(id, name, about, high || 'با پزشک بررسی کنید.'); };
var STOOL = [
  ['[O0]va\\s*(?:&|and|\\/|of)\\s*(?:the\\s*)?(?:Parasite?s?|proto[sz]o?a)', st('st_ova', 'انگل و تخم انگل', 'جست‌وجوی انگل در مدفوع.', 'انگل دیده شده است؛ برای درمان به پزشک مراجعه کنید.')],
  ['Protozoa\\s*Cysts?|Cysts?\\s*of\\s*proto[sz]o?a', st('st_cyst', 'کیست تک‌یاخته', 'شکل مقاوم انگل تک‌یاخته.', 'دیده شده است؛ پزشک نوع آن و نیاز به درمان را بررسی می‌کند.')],
  ['Troph(?:ozoites?)?\\s*(?:of\\s*)?proto[sz]o?a|Protozoa\\s*Troph(?:ozoites?)?', st('st_troph', 'تروفوزوئیت تک‌یاخته', 'شکل فعال انگل تک‌یاخته.', 'دیده شده است؛ به پزشک مراجعه کنید.')],
  ['Others?[\\s:]*p\\.?H', st('st_ph', 'pH مدفوع', 'اسیدی یا قلیایی بودن نمونه.')],
  ['Colou?r', st('st_color', 'رنگ مدفوع', 'رنگ نمونه.', 'قرمز، سیاه یا سفید را زود به پزشک بگویید.')],
  ['Consistency', st('st_form', 'قوام مدفوع', 'سفت یا شل بودن نمونه.', 'مدفوع آبکی یا خیلی شل: اسهال.')],
  ['Mucus|Mucous', st('st_mucus', 'بلغم (موکوس)', 'مخاط در مدفوع.', 'مقدار زیاد: التهاب یا عفونت روده.')],
  ['(?:Gross\\s*)?Blood', st('st_blood', 'خون در مدفوع', 'خونی که در نمونه دیده می‌شود.', 'زود به پزشک مراجعه کنید.')],
  ['W\\.?\\s?B\\.?\\s?C\\.?|Pus\\s*Cells?', st('st_wbc', 'گلبول سفید مدفوع', 'نشانهٔ التهاب روده.', 'شاید عفونت یا التهاب روده.')],
  ['R\\.?\\s?B\\.?\\s?C\\.?', st('st_rbc', 'گلبول قرمز مدفوع', 'خون زیر میکروسکوپ.', 'شاید خون‌ریزی یا عفونت.')],
  ['p\\.?\\s?H', st('st_ph', 'pH مدفوع', 'اسیدی یا قلیایی بودن نمونه.')],
  ['Bacteria(?:l\\s*Flora)?', st('st_bact', 'باکتری‌های مدفوع', 'باکتری‌های معمول روده.')],
  ['Yeasts?(?:\\s*Cells?)?|Candida', st('st_yeast', 'قارچ (مخمر)', 'وجود مخمر در نمونه.')],
  ['Fat(?:\\s*(?:Drops?|Droplets?|Globules?))?|Sudan(?:\\s*III)?', st('st_fat', 'چربی مدفوع', 'چربی هضم‌نشده.', 'شاید مشکل جذب یا هضم چربی.')],
  ['Undigested\\s*(?:Foods?|Materials?)|(?:Muscle|Vegetable)\\s*Fib(?:er|re)s?|Starch', st('st_food', 'غذای هضم‌نشده', 'باقی‌ماندهٔ غذا.')],
  ['Reduc(?:e|ing)\\s*(?:Sub[a-z]*|Sugars?)(?:\\s*in\\s*stool)?(?:\\s*(?:&|and)\\s*p\\.?H)?', st('st_sugar', 'قند احیاکننده', 'قند جذب‌نشده در مدفوع.', 'شاید روده قند را خوب جذب نمی‌کند.')],
  ['Rota\\s*virus(?:\\s*(?:Ag|Antigen))?', st('st_rota', 'روتاویروس', 'ویروس اسهال.', 'آب بدن را جبران کنید و به پزشک مراجعه کنید.')],
  ['Adeno\\s*virus(?:\\s*(?:Ag|Antigen))?', st('st_adeno', 'آدنوویروس', 'ویروس اسهال.', 'آب بدن را جبران کنید و به پزشک مراجعه کنید.')],
  ['(?:C(?:\\.|lostridium)?\\s*)?Difficile(?:\\s*Toxins?(?:\\s*A\\s*(?:&|\\/|and)?\\s*B)?)?', st('st_cdiff', 'سم کلستریدیوم دیفیسیل', 'میکروبی که گاهی بعد از آنتی‌بیوتیک اسهال می‌دهد.')],
  ['Scotch(?:\\s*Tape)?(?:\\s*Test)?', st('st_pin', 'تست چسب (کرمک)', 'جست‌وجوی تخم کرمک.', 'کرمک دیده شد؛ پزشک معمولاً همهٔ خانواده را درمان می‌کند.')],
  ['(?:Stool\\s*)?Culture', st('st_cult', 'کشت مدفوع', 'جست‌وجوی میکروب بیماری‌زا.')]
].map(function (p) { return [new RegExp('^[^A-Za-z0-9]*(?:' + p[0] + ')(?![A-Za-z])[\\s:.=]*', 'i'), p[1]]; });
var notSeen = /^(?:not\s*(?:seen|found|detected)|negative|neg|nil|none|absent)(?![A-Za-z])/i;
var usualStool = ['brown', 'light brown', 'dark brown', 'yellow', 'formed', 'soft', 'semi formed', 'semi-formed'];
var isDiarrhoea = function (id, word) { return id === 'st_form' && /diarr|watery|liquid|loose/i.test(word); };
var yesNo = ['st_cyst', 'st_troph', 'st_blood', 'st_sugar', 'st_rota', 'st_adeno', 'st_cdiff', 'st_pin'];
function isUsualStool(id, tail) {
  var w = tail.toLowerCase(), m = /^\d+\s*[-–—]\s*(\d+)/.exec(w), most = m ? Number(m[1]) : null;
  switch (id) {
    case 'st_wbc': return notSeen.test(w) || (most !== null && most <= 5);
    case 'st_rbc': return notSeen.test(w) || (most !== null && most <= 2);
    case 'st_mucus': case 'st_fat': case 'st_food': case 'st_yeast': return notSeen.test(w) || w === 'rare' || w === 'few';
    case 'st_ph': var n = toNumber(w); return n !== null && n >= 5.5 && n <= 7.5;
    case 'st_bact': return w.startsWith('normal');
    case 'st_cult': return w.startsWith('no ') || w.startsWith('negative') || w.startsWith('normal flora');
    default: return usualStool.indexOf(w) >= 0;
  }
}
function parasiteLine(line) {
  var m = /giardia|entamoeba|blastocystis|enterobius|oxyuris|ascaris|hymenolepis|taenia|trichomonas|cryptosporidium|strongyloides|trichuris|endolimax|iodamoeba|chilomastix/i.exec(line);
  if (!m) return null;
  var none = /not\s*(?:seen|found|detected)|negative/i.test(line.substring(m.index + m[0].length)), name = m[0].toLowerCase();
  return row(st('st_p_' + name, 'انگل ' + name, 'انگل روده.', 'برای درمان به پزشک مراجعه کنید.'), null, null, null, { positive: !none, written: m[0] });
}
function parseStool(line) {
  var f = found(line, STOOL);
  if (!f) return parasiteLine(line);
  var test = f.test, tail = line.substring(f.end).trim();
  if (!tail) return null;
  var written = trimChars(f.match, ' :.=');
  if (test.id === 'st_ova' || yesNo.indexOf(test.id) >= 0) return row(test, null, null, null, { positive: !notSeen.test(tail), written: written });
  var d = isDiarrhoea(test.id, tail);
  return row(test, null, null, null, { written: written, text: tail, check: !d && !isUsualStool(test.id, tail), abnormal: d });
}
var SEMEN = [
  ['Total\\s*Sperm\\s*(?:Count|Number)', 's_total', 'تعداد کل اسپرم', 'تعداد اسپرم در کل نمونه (میلیون).'],
  ['(?:Sperm\\s*)?(?:Concentration|Count|Density)', 's_conc', 'غلظت اسپرم', 'تعداد اسپرم در هر میلی‌لیتر (میلیون).'],
  ['Total\\s*Motility', 's_motile', 'تحرک کل اسپرم', 'درصد اسپرم‌های متحرک.'],
  ['Progressive(?:\\s*Motility)?', 's_prog', 'تحرک پیش‌رونده', 'درصد اسپرم‌هایی که رو به جلو حرکت می‌کنند.'],
  ['(?:Normal\\s*(?:Forms?|Morphology)|Morphology)', 's_morph', 'شکل طبیعی اسپرم', 'درصد اسپرم‌های با شکل طبیعی.'],
  ['Vitality|Viability', 's_vital', 'زنده بودن اسپرم', 'درصد اسپرم‌های زنده.'],
  ['Volume', 's_vol', 'حجم مایع منی', 'حجم نمونه (میلی‌لیتر).'],
  ['p\\.?\\s?H', 's_ph', 'pH مایع منی', 'اسیدی یا قلیایی بودن نمونه.'],
  ['Liquefaction(?:\\s*Time)?', 's_liq', 'زمان مایع شدن', 'زمان روان شدن نمونه (دقیقه).'],
  ['Viscosity', 's_visc', 'غلظت ظاهری (ویسکوزیته)', 'چسبندگی نمونه.']
].map(function (p) {
  return [new RegExp('^[^A-Za-z0-9]*(?:' + p[0] + ')(?![A-Za-z])(?:\\s*\\([^)]*\\))?[\\s:.=]*', 'i'),
    own(p[1], p[2], p[3], 'با پزشک بررسی کنید.', 'به‌تنهایی تشخیص ناباروری نیست؛ با پزشک بررسی کنید.')];
});
function parseSemen(line) {
  var f = found(line, SEMEN);
  if (!f) return null;
  var tail = line.substring(f.end).replace(/(?:[x×*]\s*)?10\s*[\^*]\s*\d|[x×]\s*106(?!\d)/gi, ' ').trim(), written = trimChars(f.match, ' :.=');
  var word = /^(?:normal|abnormal|increased|high|low|complete|incomplete)(?![A-Za-z])/i.exec(tail);
  if (word) { var k = word[0].toLowerCase(); return row(f.test, null, null, null, { written: written, text: word[0], check: k !== 'normal' && k !== 'complete' }); }
  var value = /\d+(?:\.\d+)?/.exec(tail);
  if (!value) return null;
  var after = tail.substring(value.index + value[0].length);
  var both = /(\d+(?:\.\d+)?)\s*[-–—]\s*(\d+(?:\.\d+)?)/.exec(after), least = /(?:>|≥)\s*=?\s*(\d+(?:\.\d+)?)/.exec(after);
  var low = both ? both[1] : least ? least[1] : null;
  return row(f.test, Number(value[0]), low === null ? null : Number(low), both ? Number(both[2]) : null, { written: written });
}

/* ---------- سطرهای یک صفحه ---------- */
var join = function (a, b) { return { left: Math.min(a.left, b.left), top: Math.min(a.top, b.top), right: Math.max(a.right, b.right), bottom: Math.max(a.bottom, b.bottom) }; };
function foundRow(words, lines, index, urine, semen, stool) {
  var text = lines[index];
  var mine = semen ? parseSemen(text) : stool ? parseStool(text) || parseLine(text) : urine ? parseUrine(text) : parseLine(text);
  if (!mine) return null;
  var below = [];
  for (var i = index + 1; i < Math.min(lines.length, index + 7) && !parseLine(lines[i]); i++) below.push(lines[i]);
  var r = urine || semen || mine.test.id.startsWith('st_') ? mine : repair(withTiers(mine, [text].concat(below).join(' ; ')));
  var start = Math.max(0, words.findIndex(function (w) { return /\p{L}/u.test(w.text); }));
  var name = [];
  for (var k = start + 1; k < words.length; k++) {
    var w = words[k].text;
    if (endsName(w) || (r.text !== '' && r.text.toLowerCase().startsWith(w.toLowerCase())) ||
      (r.test.id === 'bg' && ['A', 'B', 'AB', 'O', '0'].indexOf(trimChars(w, ':+-').toUpperCase()) >= 0)) break;
    name.push(words[k]);
  }
  return { row: r, line: words.map(function (w) { return w.box; }).reduce(join), label: [words[start]].concat(name).map(function (w) { return w.box; }).reduce(join) };
}
function foundIn(words) {
  var lines = split(rows(words)), t = texts(lines), ur = urineSection(t), se = semenSection(t), so = stoolSection(t);
  return lines.map(function (l, i) { return foundRow(l, t, i, ur[i], se[i], so[i]); }).filter(Boolean);
}
function settle(readings) {
  var pct = known(settlePct(new Set(readings.map(function (f) { return f.row.test.id; }))));
  return readings.map(function (f) { return f.row.test.id === 'pct_q' ? copy(f, { row: copy(f.row, { test: pct }) }) : f; });
}
function group(list, key) {
  var map = new Map();
  list.forEach(function (x) { var k = key(x); if (!map.has(k)) map.set(k, []); map.get(k).push(x); });
  return Array.from(map.values());
}
var sameRow = function (a, b) { return ['value', 'low', 'high', 'positive', 'written', 'sign', 'unit', 'text', 'check', 'abnormal'].every(function (k) { return a[k] === b[k]; }) && a.test.id === b.test.id; };
/* چند بار خواندنِ یک صفحه را یکی می‌کند */
function mergeReadings(readings) {
  var named = settle(readings);
  var merged = group(named, function (f) { return f.row.test.id; }).map(function (all) {
    var place = all[0].line;
    var same = all.filter(function (f) { return abs(f.line.top - place.top) < place.bottom - place.top; });
    var r = merge(same.map(function (f) { return f.row; }));
    var pick = same.find(function (f) { return sameRow(copy(f.row, { unit: r.unit }), copy(r, { disputed: false })); }) || same[0];
    return copy(pick, { row: r });
  }).sort(function (a, b) { return a.line.top - b.line.top; });
  return { merged: merged, named: named };
}
/* متنِ خودِ PDF دقیق است */
function exactRows(words) {
  return group(settle(foundIn(words)), function (f) { return f.row.test.id; }).map(function (all) {
    return all.find(function (f) { return isRead(f.row); }) || all[0];
  }).sort(function (a, b) { return a.line.top - b.line.top; });
}

/* ---------- عددهای آزمایش خون یکدیگر را می‌سنجند ---------- */
var percent = ['neut', 'lymph', 'mono', 'eos', 'baso'];
var near = function (a, b, part, least) { return abs(a - b) <= Math.max(abs(b) * part, least || 0); };
var round = function (v, d) { var k = d === 2 ? 100 : 10; return Math.round(v * k) / k; };
function cbc(v) {
  var has = function (k) { return v[k] !== undefined; };
  var out = {}, rules = [];
  var rbc = v.rbc > 0 && v.rbc < 20 ? v.rbc : null, hb = v.hb > 0 ? v.hb : null, hct = v.hct > 0 ? v.hct : null;
  if (rbc !== null && hct !== null && has('mcv')) rules.push({ ids: ['mcv', 'hct', 'rbc'], ok: near(v.mcv, hct * 10 / rbc, 0.05), exp: function (i) { return i === 'mcv' ? round(hct * 10 / rbc, 1) : i === 'hct' ? round(v.mcv * rbc / 10, 1) : round(hct * 10 / v.mcv, 2); } });
  if (rbc !== null && hb !== null && has('mch')) rules.push({ ids: ['mch', 'hb', 'rbc'], ok: near(v.mch, hb * 10 / rbc, 0.05), exp: function (i) { return i === 'mch' ? round(hb * 10 / rbc, 1) : i === 'hb' ? round(v.mch * rbc / 10, 1) : round(hb * 10 / v.mch, 2); } });
  if (hb !== null && hct !== null && has('mchc')) rules.push({ ids: ['mchc', 'hb', 'hct'], ok: near(v.mchc, hb * 100 / hct, 0.05), exp: function (i) { return i === 'mchc' ? round(hb * 100 / hct, 1) : i === 'hb' ? round(v.mchc * hct / 100, 1) : round(hb * 100 / v.mchc, 1); } });
  var bad = rules.filter(function (x) { return !x.ok; }), good = rules.filter(function (x) { return x.ok; });
  if (bad.length) {
    var culprit = bad[0].ids.filter(function (i) { return bad.every(function (x) { return x.ids.indexOf(i) >= 0; }) && !good.some(function (x) { return x.ids.indexOf(i) >= 0; }); });
    if (culprit.length === 1) out[culprit[0]] = bad[0].exp(culprit[0]);
    else bad.forEach(function (x) { x.ids.forEach(function (i) { out[i] = null; }); });
  }
  var parts = percent.filter(has), sum = parts.reduce(function (s, i) { return s + v[i]; }, 0);
  if (sum > 103 || (['neut', 'lymph', 'mono', 'eos'].every(has) && sum < 90)) parts.forEach(function (i) { out[i] = null; });
  if (has('wbc')) {
    var wbc = v.wbc >= 1000 ? v.wbc / 1000 : v.wbc;
    var wrong = percent.filter(function (i) {
      if (!has(i) || !has(i + '_abs')) return false;
      var c = v[i + '_abs'] >= 100 ? v[i + '_abs'] / 1000 : v[i + '_abs'];
      return !near(c, wbc * v[i] / 100, 0.1, 0.15);
    });
    if (wrong.length >= 3) out.wbc = null; else wrong.forEach(function (i) { out[i] = null; out[i + '_abs'] = null; });
  }
  [['dbili', 'bili'], ['fpsa', 'psa'], ['alb', 'tp'], ['hdl', 'chol'], ['ldl', 'chol']].forEach(function (p) {
    if (has(p[0]) && has(p[1]) && v[p[0]] > v[p[1]]) { out[p[0]] = null; out[p[1]] = null; }
  });
  if (has('chol') && has('ldl') && has('hdl') && has('tg') && v.tg < 400 && !near(v.chol, v.ldl + v.hdl + v.tg / 5, 0.2, 25))
    ['chol', 'ldl', 'hdl', 'tg'].forEach(function (i) { out[i] = null; });
  return out;
}

/* ---------- نام، تاریخ و پزشک ---------- */
var emptyHeader = function () { return { person: '', date: '', doctor: '' }; };
var headerOr = function (a, b) { return { person: a.person || b.person, date: a.date || b.date, doctor: a.doctor || b.doctor }; };
function bestHeader(pages) {
  var pick = function (values) {
    var clean = values.filter(function (v) { return v.trim() !== '' && /^[\p{L}\p{Nd} .\/\-\u200c]*$/u.test(v); });
    var groups = group(clean, function (v) { return v.replace(/[ \u200c]/g, '').toLowerCase(); });
    if (!groups.length) return '';
    var top = Math.max.apply(null, groups.map(function (g) { return g.length; })), best = null, at = -2;
    groups.filter(function (g) { return g.length === top; }).forEach(function (g) { var i = clean.lastIndexOf(g[g.length - 1]); if (i > at) { at = i; best = g; } });
    return best[best.length - 1];
  };
  var of = function (k) { return pick(pages.map(function (p) { return p[k]; })); };
  return { person: of('person'), date: of('date'), doctor: of('doctor') };
}
var END = '(?=\\s+(?:سن|تاریخ|پزشک|شماره|کد|جنسیت|جنس|سابقه|صفحه|Age|Sex|Date|Doctor|Sample|ID)(?![\\p{L}])|\\s{3,}|$)';
var hNames = [
  new RegExp('(?<![\\p{L}])(?:نام\\s*و\\s*نام\\s*خانوادگی(?:\\s*بیمار)?|نام\\s*(?:بیمار|مراجعه[\\s\u200c]*کننده))(?![\\p{L}])\\s*:?\\s*(.+?)' + END, 'u'),
  new RegExp('(?<![\\p{L}])(?:بیمار|مراجعه[\\s\u200c]*کننده)\\s*:\\s*(.+?)' + END, 'u'),
  new RegExp('(?<![\\p{L}])نام(?:\\s*و\\s*نام\\s*خانوادگی|\\s*بیمار)?\\s*:\\s*(.+?)' + END, 'u'),
  new RegExp('(?<!Doctor )(?<!Lab )(?<![A-Za-z])(?:Patient(?:\'s)?\\s*Name|Name|Patient)\\s*:\\s*([A-Za-z][A-Za-z .]*?)' + END, 'iu')
];
var titled = /^\s*(?:سرکار\s+|جناب\s+)?(?:خانم|آقای)\s+(\p{L}+(?:\s+\p{L}+){1,3})\s*$/u;
var mixed = new RegExp('(?<!Doctor )(?<!Lab )(?<![A-Za-z])(?:Patient(?:\'s)?\\s*Name|Name|Patient)\\s*:\\s*([\\u0600-\\u06FF][\\u0600-\\u06FF\u200c .]*?)' + END, 'iu');
var hDoctors = [
  new RegExp('پزشک(?:\\s*معالج)?\\s*:\\s*(.+?)' + END, 'u'),
  new RegExp('(?<![A-Za-z])(?:Doctor(?:\\s*Name)?|Physician|Referred\\s*by)\\s*:\\s*([A-Za-z][A-Za-z .]*?)' + END, 'iu')
];
var arabic = /[\u0600-\u06FF\uFB50-\uFEFF]/;
var honorifics = /^(?:(?:جناب|سرکار|آقای|اقای|آقا|خانم|خردسال|کودک|Mr\.?|Mrs\.?|Ms\.?)\s+)+/i;
var plain = function (t) { return Array.from(t.normalize('NFKC'), function (c) { return c === 'ي' ? 'ی' : c === 'ك' ? 'ک' : latinDigit(c); }).join(''); };
function readings(row) {
  var words = row.slice().sort(function (a, b) { return a.x - b.x; }).map(function (w) { return w.text; }), back = words.slice().reverse();
  var persian = function (w) { return Array.from(w).some(function (c) { return /\p{L}/u.test(c) && arabic.test(c); }); };
  var variants = words.some(persian) ? [back.map(function (w) { return persian(w) ? Array.from(plain(w)).reverse().join('') : w; }), back] : [words];
  return variants.map(function (v) { return plain(v.join(' ')); });
}
function pickValue(all, patterns) {
  for (var i = 0; i < all.length; i++) {
    var m = null;
    for (var j = 0; j < patterns.length && !m; j++) m = patterns[j].exec(all[i]);
    if (!m) continue;
    var v = trimChars(m[1], ' :-.').replace(honorifics, '');
    if ((v.match(/\p{L}/gu) || []).length >= 3 && v.indexOf('درخواست') < 0 && v.toLowerCase() !== 'none') return v.slice(0, 40);
  }
  return '';
}
function days(line) {
  var a = Array.from(line.matchAll(/(?<!\d)(1[34]\d\d)\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(\d{1,2})(?!\d)/g), function (m) { return [m[1], m[2], m[3]]; });
  var b = Array.from(line.matchAll(/(?<!\d)(\d{1,2})\s*[\/\-.]\s*(\d{1,2})\s*[\/\-.]\s*(1[34]\d\d)(?!\d)/g), function (m) { return [m[3], m[2], m[1]]; });
  return a.concat(b).filter(function (p) { return +p[0] >= 1380 && +p[0] <= 1450 && +p[1] >= 1 && +p[1] <= 12 && +p[2] >= 1 && +p[2] <= 31; })
    .map(function (p) { return p[0] + '/' + p[1].padStart(2, '0') + '/' + p[2].padStart(2, '0'); });
}
function readHeader(all) {
  var lines = [].concat.apply([], all.map(readings));
  var noBirth = function (l) { return l.indexOf('تولد') < 0; };
  var dated = lines.filter(function (l) { return (l.indexOf('پذیرش') >= 0 || l.indexOf('تاریخ') >= 0 || l.toLowerCase().indexOf('date') >= 0) && noBirth(l); });
  var date = [].concat.apply([], dated.map(days))[0];
  if (!date) { var only = Array.from(new Set([].concat.apply([], lines.filter(noBirth).map(days)))); date = only.length === 1 ? only[0] : ''; }
  var straight = [].concat.apply([], all.map(function (r) { return readings(r).reverse(); }));
  return { person: pickValue(lines, hNames) || pickValue(straight, [mixed, titled]), date: date, doctor: pickValue(lines, hDoctors) };
}

/* ---------- خلاصهٔ برگه ---------- */
function pictures(items, who) {
  var by = {};
  items.forEach(function (i) { by[i.id] = i; });
  var get = function (id) { return Object.prototype.hasOwnProperty.call(by, id) ? by[id] : null; };
  var state = function (id) { var x = get(id); return x ? x.state : null; };
  var low = function (id) { return state(id) === 'LOW'; }, high = function (id) { return state(id) === 'HIGH'; }, fine = function (id) { return state(id) === 'FINE'; };
  var abnormal = function () { return Array.from(arguments).filter(function (i) { return low(i) || high(i); }); };
  var raised = function () { return Array.from(arguments).filter(function (i) { return state(i) === 'HIGH' || state(i) === 'POSITIVE'; }); };
  var list = [], add = function (ids, text, next) { list.push({ ids: ids, text: text, next: next || [] }); };
  var value = function (id) { var x = get(id); return x ? x.value : null; };

  var small = low('mcv') || low('mch');
  if (low('hb') || small) {
    var ids = abnormal('hb', 'hct', 'mcv', 'mch', 'mchc', 'rdwcv', 'rdwsd');
    var what = low('hb') ? 'شما کم‌خونی دارید' : 'گلبول‌های قرمز شما کوچک یا کم‌رنگ‌اند، ولی هنوز کم‌خونی ندارید';
    var rbc = value('rbc'), mcv = value('mcv');
    var index = rbc !== null && mcv !== null && rbc > 0 && rbc < 20 ? mcv / rbc : null;
    if (small) {
      var cause = index !== null && index < 13 ? 'ممکن است تالاسمی مینور (یک ویژگی ارثی خون) داشته باشید؛ کمبود آهن هم ممکن است.'
        : high('rdwcv') || (index !== null && index > 13) ? 'به احتمال بیشتر بدن شما آهن کم دارد. با این حال فقط با این آزمایش نمی‌شود مطمئن شد.'
          : 'علت معمول آن کمبود آهن یا تالاسمی مینور (یک ویژگی ارثی خون) است.';
      add(ids, what + '. ' + cause, ['آزمایش آهن و ذخیرهٔ آهن بدن (فریتین و TIBC)', 'اگر آهن طبیعی بود، آزمایش تالاسمی']);
    } else if (high('mcv')) add(ids, what + ' و گلبول‌ها درشت‌تر از معمول‌اند. شاید ویتامین ب۱۲ یا اسید فولیک کم باشد، یا مشکل از تیروئید یا کبد باشد.', ['آزمایش ویتامین ب۱۲ و اسید فولیک', 'آزمایش تیروئید (TSH)']);
    else add(ids, what + '. علتش می‌تواند خون‌ریزی، شروع کمبود آهن، مشکل کلیه یا یک بیماری طولانی باشد.', ['آزمایش ذخیرهٔ آهن (فریتین) و گلبول‌های تازه‌ساخته‌شده', 'آزمایش کلیه (کراتینین)']);
  }
  if (low('hb') && !who.child && who.age !== null && (who.male || who.age > 55)) add([], 'در آقایان و در خانم‌های بعد از یائسگی، کم‌خونی باید جدی پیگیری شود؛ یکی از علت‌های مهم آن خون‌ریزی پنهان از معده یا روده است.', ['ویزیت پزشک برای بررسی معده و روده']);
  if (low('hb') && who.female === true && who.fertile) add([], 'در خانم‌ها در این سن، خون‌ریزی زیاد قاعدگی و بارداری از علت‌های شایع کم‌خونی است.');
  if (fine('st_ova')) add([], 'در این نمونهٔ مدفوع انگل یا تخم انگل دیده نشد. یک نمونه همیشه کافی نیست؛ اگر دل‌درد، اسهال یا خارش مقعد ادامه دارد، پزشک ممکن است سه نمونه در روزهای مختلف بخواهد.');
  var worms = items.filter(function (i) { return i.state === 'POSITIVE' && (['st_ova', 'st_pin', 'st_cyst', 'st_troph'].indexOf(i.id) >= 0 || i.id.startsWith('st_p_')); });
  if (worms.length) add(worms.map(function (i) { return i.id; }), 'در مدفوع انگل گزارش شده است. همهٔ انگل‌ها درمان لازم ندارند؛ برگه را به پزشک نشان دهید و خودسرانه دارو نخورید.', ['ویزیت پزشک']);
  var gut = items.filter(function (i) { return i.state === 'POSITIVE' && ['st_rota', 'st_adeno', 'st_cdiff', 'st_blood'].indexOf(i.id) >= 0; });
  if (gut.length) add(gut.map(function (i) { return i.id; }), 'در مدفوع نشانهٔ عفونت یا خون دیده شده است (' + gut.map(function (i) { return i.name; }).join('، ') + '). به پزشک مراجعه کنید. اگر بی‌حالی، کم‌ادراری، تب بالا یا خون زیاد هست، فوراً به اورژانس بروید.');
  if (high('wbc')) add(abnormal('wbc', 'neut', 'lymph'), 'سلول‌های دفاعی بدن (گلبول سفید) زیاد شده‌اند' + (high('neut') ? '. شاید عفونت میکروبی، التهاب یا فشار و استرس بدن داشته باشید.' : high('lymph') ? '. به احتمال بیشتر یک بیماری ویروسی است.' : '. اگر تب یا درد دارید، ممکن است از عفونت یا التهاب باشد.'), ['معاینه، و اگر تب دارید آزمایش التهاب (CRP)']);
  if (low('wbc')) add(abnormal('wbc', 'neut', 'lymph'), 'سلول‌های دفاعی بدن (گلبول سفید) کم‌اند. بیشتر وقت‌ها بعد از بیماری ویروسی یا به‌خاطر بعضی داروهاست.', ['تکرار آزمایش خون']);
  if (low('plt')) add(abnormal('plt', 'mpv', 'pdw', 'plcr', 'plcc', 'pct'), 'پلاکت (سلولی که خون را بند می‌آورد) کم است. اگر کبودی یا خون‌ریزی دارید، زود به پزشک مراجعه کنید.', ['تکرار آزمایش خون و دیدن خون زیر میکروسکوپ']);
  if (fine('plt') && abnormal('mpv', 'pdw', 'plcr', 'plcc', 'pct').length) add(abnormal('mpv', 'pdw', 'plcr', 'plcc', 'pct'), 'پلاکت (سلولی که خون را بند می‌آورد) به تعداد کافی است. فرق کوچک در اندازهٔ آن معمولاً جای نگرانی نیست.');
  if (high('fbs') || high('a1c')) add(abnormal('fbs', 'a1c'), 'قند خون بالاست. باید معلوم شود دیابت یا مرحلهٔ قبل از آن هست یا نه.', ['تکرار قند ناشتا و قند سه‌ماهه (HbA1c)']);
  if (high('chol') || high('ldl') || high('tg') || low('hdl')) add(abnormal('chol', 'ldl', 'tg', 'hdl', 'vldl', 'nonhdl'), 'چربی خون خوب نیست و می‌تواند به قلب و رگ‌ها آسیب بزند. غذای سالم و ورزش کمک می‌کند.', ['اندازه‌گیری فشار خون و بررسی قلب']);
  if (high('alt') || high('ast')) add(abnormal('alt', 'ast', 'ggt'), 'کبد تحت فشار است. علتش می‌تواند کبد چرب، بعضی داروها یا التهاب کبد باشد.', ['سونوگرافی کبد و آزمایش هپاتیت']);
  if (high('cr')) add(abnormal('cr', 'urea', 'bun'), 'ممکن است کلیه‌ها خوب کار نکنند و باید بررسی شوند.', ['تکرار آزمایش کلیه و آزمایش ادرار']);
  if (high('tsh') || low('tsh')) add(abnormal('tsh'), high('tsh') ? 'شاید تیروئید شما کم‌کار باشد.' : 'شاید تیروئید شما پرکار باشد.', ['آزمایش کامل‌تر تیروئید (T3 و T4)']);
  if (low('vitd')) add(abnormal('vitd'), 'ویتامین D بدن کم است.', ['مشورت با پزشک دربارهٔ مکمل']);
  if (high('neut') && !high('wbc')) add(abnormal('neut'), 'نوتروفیل بالاست. نوتروفیل نوعی گلبول سفید و سرباز اول بدن در برابر میکروب است. چون تعداد کل گلبول سفید بالا گزارش نشده، معمولاً نگرانی بزرگی نیست؛ عفونت خفیف، التهاب، استرس، ورزش سنگین یا داروی کورتون می‌تواند علت آن باشد. اگر تب، گلودرد، سوزش ادرار یا درد دارید حتماً به پزشک بگویید.');
  if (low('urea')) add(abnormal('urea'), 'اوره پایین است. اوره ماده‌ای است که از مصرف پروتئین ساخته می‌شود و کلیه آن را دفع می‌کند. پایین بودنش بیشتر وقت‌ها مهم نیست و با کم خوردن پروتئین (گوشت، لبنیات، حبوبات)، نوشیدن آب زیاد' + (who.fertile ? ' یا بارداری' : '') + ' دیده می‌شود. گاهی هم به کار کبد مربوط است.');
  if (high('alp')) add(abnormal('alp'), 'آلکالین فسفاتاز بالاست. این آنزیم بیشتر در استخوان و کبد و راه صفرا ساخته می‌شود. ' + (who.child ? 'در این سن به‌خاطر رشد استخوان معمولاً بالاتر از بزرگسالان است. ' : who.fertile ? 'در بارداری بالا بودنش طبیعی است. ' : '') + 'ممکن است از استخوان (مثلاً کمبود ویتامین D یا جوش خوردن شکستگی) یا از کبد و کیسهٔ صفرا باشد.', ['آزمایش‌های کبد (GGT) و ویتامین D']);
  var joint = raised('rf', 'ccp', 'amcv');
  if (joint.length) add(joint, 'آزمایش روماتیسم مفصلی مثبت یا بالاست. ' + (joint.indexOf('ccp') >= 0 || joint.indexOf('amcv') >= 0 ? 'این پادتن بیشتر در آرتریت روماتوئید دیده می‌شود. اگر درد، ورم یا خشکی صبحگاهی مفاصل دارید حتماً به متخصص روماتولوژی مراجعه کنید.' : 'فاکتور روماتوئید به‌تنهایی یعنی بیماری نیست و گاهی در عفونت‌ها' + (who.age === null || who.age >= 60 ? ' یا سن بالا' : '') + ' هم مثبت می‌شود.'), ['ویزیت متخصص روماتولوژی']);
  var auto = raised('ana', 'dsdna', 'sm', 'rnp', 'ro', 'lab_', 'scl', 'jo1', 'cenp', 'hist', 'nucl', 'ribp', 'ena', 'acl', 'b2gp', 'anca', 'cAnca', 'pAnca');
  if (auto.length) add(auto, 'پادتنی پیدا شده که علیه خود بدن است. این می‌تواند نشانهٔ یک بیماری خودایمنی باشد، ولی در افراد سالم هم گاهی مثبت می‌شود. تشخیص فقط با علائم و معاینهٔ پزشک ممکن است.', ['ویزیت متخصص روماتولوژی']);
  var say = function (ids, text, next) { if (ids.length) add(ids, text, next); };
  say(raised('esr', 'crp', 'hscrp'), 'نشانهٔ التهاب در خون بالاست. التهاب علت‌های زیادی دارد، مثل عفونت یا بیماری‌های روماتیسمی، و این آزمایش محل آن را نشان نمی‌دهد.');
  say(raised('ua'), 'اسید اوریک بالاست. می‌تواند باعث نقرس (درد و ورم ناگهانی مفصل، بیشتر شست پا) یا سنگ کلیه شود. آب کافی و کم کردن گوشت قرمز و نوشابه کمک می‌کند.');
  say(raised('hlab27'), 'ژن HLA-B27 مثبت است. بیشتر کسانی که آن را دارند سالم‌اند، ولی اگر کمردرد طولانی با خشکی صبحگاهی دارید به پزشک بگویید.');
  say(raised('cea', 'ca199', 'ca724', 'ca153', 'ca125', 'he4', 'afp', 'psa', 'tgn', 'calcit', 'cyfra', 'nse', 'cga'), 'یک یا چند «نشانگر تومور» بالاتر از محدوده است. این به‌تنهایی یعنی سرطان نیست؛ التهاب، بیماری‌های خوش‌خیم، سیگار' + (who.fertile ? ' و بارداری' : '') + ' هم می‌توانند آن را بالا ببرند. برگه را به پزشک نشان دهید تا تصمیم بگیرد بررسی بیشتری لازم است یا نه.', ['مراجعه به پزشک برای بررسی نشانگر تومور']);
  say(raised('her2', 'er', 'pr', 'brca', 'kras', 'nras', 'braf', 'egfrm', 'alk', 'pdl1', 'bcrabl', 'dpyd', 'ugt'), 'نتیجهٔ یک آزمایش ژنی یا بافتی مثبت است. این نتیجه‌ها برای انتخاب درمان‌اند و خوب یا بد بودنشان را پزشک معالج توضیح می‌دهد.');
  var anc = [get('anc'), get('neut_abs')].find(function (i) { return i && i.value !== null && (i.value >= 100 ? i.value < 1500 : i.value < 1.5); });
  if (anc || low('wbc')) add(anc ? [anc.id] : [], 'دفاع بدن در برابر میکروب ممکن است کم شده باشد. اگر شیمی‌درمانی می‌شوید و تب ۳۸ درجه یا بیشتر یا لرز دارید، فوراً به اورژانس بروید.');
  say(raised('trop'), 'تروپونین بالاست؛ این می‌تواند نشانهٔ آسیب قلب باشد. همین الان با ۱۱۵ تماس بگیرید یا به اورژانس بروید.');
  say(raised('ck', 'ckmb'), 'آنزیم عضله بالاست. ورزش سنگین، ضربه یا آمپول می‌تواند علت باشد. اگر درد قفسهٔ سینه دارید فوراً با ۱۱۵ تماس بگیرید.');
  say(raised('bnp'), 'BNP بالاست و ممکن است قلب زیر فشار باشد. با پزشک قلب مشورت کنید. اگر تنگی نفس دارید فوراً به اورژانس بروید.', ['ویزیت پزشک قلب و اکوی قلب']);
  say(raised('nit', 'leue'), 'نشانهٔ عفونت ادرار دیده می‌شود. اگر سوزش، تکرر ادرار، تب یا درد پهلو دارید زود به پزشک مراجعه کنید.', ['کشت ادرار']);
  say(raised('ublood'), 'در ادرار خون دیده شده است. عفونت' + (who.fertile ? '، سنگ کلیه یا قاعدگی' : ' یا سنگ کلیه') + ' از علت‌های آن است؛' + (who.male && (who.age || 0) >= 40 ? ' در آقایان بالای ۴۰ سال حتی یک بار دیدن خون را به متخصص اورولوژی نشان دهید؛' : '') + ' اگر تکرار شد حتماً پیگیری کنید.', ['تکرار آزمایش ادرار']);
  if (low('egfr')) add(abnormal('egfr'), 'توان تصفیهٔ کلیه (eGFR) کمتر از معمول است. باید تکرار و پیگیری شود.', ['ویزیت پزشک و تکرار آزمایش کلیه']);
  if (who.male) say(raised('bhcg'), 'بتا hCG بالاست. این برای آقایان طبیعی نیست؛ زود به پزشک مراجعه کنید.');
  else say(raised('bhcg'), 'آزمایش بارداری (بتا hCG) مثبت یا بالاست و معمولاً یعنی بارداری. در بارداری محدودهٔ طبیعی بسیاری از آزمایش‌ها (خون، تیروئید، قند) فرق می‌کند؛ برگه را به متخصص زنان نشان دهید.');
  say(raised('amy', 'lip'), 'آنزیم لوزالمعده بالاست. اگر درد شدید بالای شکم دارید فوراً به اورژانس بروید.');
  say(raised('bili', 'dbili', 'ibili'), 'بیلی‌روبین بالاست و ممکن است پوست یا چشم زرد شود. کبد و راه صفرا باید بررسی شوند.');
  say(raised('hbsag', 'hcv'), 'آزمایش هپاتیت مثبت است. ویروس می‌تواند به کبد آسیب بزند؛ به متخصص گوارش و کبد مراجعه کنید.');
  say(raised('hpag', 'hpylori'), 'میکروب معده (هلیکوباکتر) مطرح است. اگر درد یا سوزش معده دارید با پزشک دربارهٔ درمان صحبت کنید.');
  say(raised('fit', 'ob'), 'در مدفوع خون مخفی دیده شده است. حتی اگر حالتان خوب است باید متخصص گوارش علت را بررسی کند.');
  say(raised('prl'), 'هورمون پرولاکتین بالاست. استرس' + (who.fertile ? '، شیردهی' : '') + ' و بعضی داروها علت‌های شایع‌اند' + (who.fertile && !who.child ? ' و می‌تواند قاعدگی را نامنظم کند' : '') + '.');
  say(raised('testo', 'ftesto', 'dheas'), 'هورمون مردانه بالاتر از محدوده است. ' + (who.male ? 'پزشک علت آن را بررسی می‌کند.' : 'در خانم‌ها تنبلی تخمدان یکی از علت‌های شایع آن است.'));
  say(raised('rubg', 'toxg', 'cmvg'), 'ایمنی (IgG) مثبت است. این معمولاً یعنی قبلاً با بیماری روبه‌رو شده‌اید یا واکسن زده‌اید، نه اینکه الان بیمارید. ' + (who.fertile ? 'در بارداری به پزشک نشان دهید.' : ''));
  return list;
}
var fit = function (reason, who) { return who.fertile ? reason : reason.replace(/، بارداری یا /g, ' یا ').replace(/، بارداری/g, '').replace(/ یا بارداری/g, '').replace(/ و بارداری/g, ''); };
function writeSummary(items, age, female) {
  if (age === undefined) age = null;
  if (female === undefined) female = null;
  var who = { age: age, female: female, child: age !== null && age < 18, fertile: female !== false && (age === null || (age >= 10 && age <= 55)), male: female === false };
  if (!items.length) return '';
  var names = function (l) { return l.map(function (i) { return i.name; }).join('، '); };
  var by = function (s) { return items.filter(function (i) { return i.state === s; }); };
  var urgent = items.filter(function (i) { return i.urgent; });
  var out = items.filter(function (i) { return ['LOW', 'HIGH', 'POSITIVE', 'ABNORMAL'].indexOf(i.state) >= 0; });
  var unchecked = by('UNCHECKED'), fine = by('FINE'), skipped = by('SKIPPED');
  var head = age !== null && female !== null ? 'تحلیل برای ' + (female ? 'خانم ' : 'آقای ') + age + ' ساله\n\n' : '';
  var pics = pictures(items, who), explained = new Set([].concat.apply([], pics.map(function (p) { return p.ids; })));
  var others = out.filter(function (i) { return i.id === '' || !explained.has(i.id); });
  var parts = [];
  if (urgent.length) parts.push('عددی خیلی دور از حد معمول دیده شد (' + names(urgent) + '). همین امروز با پزشک تماس بگیرید.');
  if (pics.length) parts.push(pics.map(function (p) { return p.text.trim(); }).join(' '));
  else if (!urgent.length && !others.length) parts.push(unchecked.length || skipped.length ? 'در موارد بررسی‌شده مشکلی دیده نشد، ولی بررسی کامل نیست.' : 'در آزمایش‌های خوانده‌شده، مورد خارج از محدوده‌ای دیده نشد.');
  if (others.length) {
    var said = others.map(function (i) {
      var s = i.state === 'LOW' ? 'پایین‌تر از محدوده' : i.state === 'HIGH' ? 'بالاتر از محدوده' : i.state === 'ABNORMAL' ? 'غیرطبیعی' : 'مثبت';
      var cause = fit(i.reason, who).trim().replace(/\.+$/, '');
      return i.name + ' ' + s + ' است' + (cause.trim() ? ' (علت‌های معمول: ' + cause + ')' : '');
    });
    parts.push((pics.length ? 'همچنین ' : '') + said.join('؛ ') + '.');
  }
  var next = Array.from(new Set([].concat.apply([], pics.map(function (p) { return p.next; }))));
  if (next.length) parts.push('پیشنهاد می‌شود با نظر پزشک این موارد انجام شود: ' + next.join('، ') + '.');
  if (unchecked.length) parts.push('این موارد هنوز بررسی نشده‌اند: ' + names(unchecked) + '.');
  if (fine.length && out.length) parts.push('سایر آزمایش‌های بررسی‌شده طبیعی‌اند.');
  return head + parts.join('\n\n');
}

/* ---------- ذخیره، مقایسه و تازه‌سازی ---------- */
var FINE = 0, LOW = -1, HIGH = 1, LOOK = 2;
var order = function (l) { return l.date + '|' + String(l.key).padStart(19, '0'); };
var newest = function (a, b) { var x = order(a), y = order(b); return x < y ? 1 : x > y ? -1 : 0; };
var nameKey = function (n) { return n.replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]/g, '').toLowerCase(); };
var samePerson = function (a, b) { return a.female === b.female && nameKey(a.person) === nameKey(b.person); };
var number = function (s) { return toNumber(Array.from(String(s).trim(), function (c) { return '٫,،/'.indexOf(c) >= 0 ? '.' : latinDigit(c); }).join('')); };
function previous(all, lab, id) {
  var older = all.filter(function (o) { return samePerson(o, lab) && order(o) < order(lab); }).sort(newest);
  for (var i = 0; i < older.length; i++) { var it = older[i].items.find(function (x) { return x.id === id; }); if (it) return it.value; }
  return null;
}
var CHANGES = ['WORSE', 'STILL', 'BETTER', 'NORMAL'];
function table(tests) {
  if (!tests.length) return { labs: [], lines: [] };
  var labs = tests.filter(function (t) { return samePerson(tests[0], t); }).sort(newest);
  var maps = labs.map(function (l) { var m = new Map(); l.items.forEach(function (i) { m.set(i.id, i); }); return m; });
  var ids = Array.from(new Set([].concat.apply([], maps.map(function (m) { return Array.from(m.keys()); }))));
  var lines = ids.map(function (id) {
    var cellsOf = maps.map(function (m) { return m.get(id) || null; }), got = cellsOf.filter(Boolean);
    var now = got[0].mark !== FINE, was = got[got.length - 1].mark !== FINE;
    return { name: got[0].name, cells: cellsOf, change: now && !was ? 'WORSE' : now ? 'STILL' : was ? 'BETTER' : 'NORMAL', problem: got.some(function (c) { return c.mark !== FINE; }) };
  }).sort(function (a, b) { return CHANGES.indexOf(a.change) - CHANGES.indexOf(b.change); });
  return { labs: labs, lines: lines };
}
var encode = function (all) {
  return all.map(function (l) { return { k: l.key, p: l.person, a: l.age, f: l.female, s: l.summary, i: l.items.map(function (i) { return { id: i.id, n: i.name, v: i.value, l: i.low, h: i.high, m: i.mark }; }), d: l.date, dr: l.doctor }; });
};
function decode(list) {
  var need = function (v, type) { if (typeof v !== type) throw new Error('bad'); return v; };
  if (!Array.isArray(list)) throw new Error('bad');
  return list.map(function (o) {
    return { key: need(o.k, 'number'), person: need(o.p, 'string'), age: need(o.a, 'number'), female: need(o.f, 'boolean'), summary: need(o.s, 'string'),
      date: typeof o.d === 'string' ? o.d : '', doctor: typeof o.dr === 'string' ? o.dr : '',
      items: o.i.map(function (t) { return { id: need(t.id, 'string'), name: need(t.n, 'string'), value: need(t.v, 'string'), low: need(t.l, 'string'), high: need(t.h, 'string'), mark: need(t.m, 'number') }; }) };
  });
}
var addedRanges = ['eag', 'nrbc', 'zn', 'ratio', 'ldlhdl'];
function savedFactor(test, item, value, female) {
  return test.id === 'testo' ? (value < (female ? 3 : 15) ? 100 : 1) : factor(row(test, value, number(item.low), number(item.high)));
}
function judge(item, age, female) {
  if (item.mark === LOW && (item.id === 'ratio' || item.id === 'ldlhdl')) return copy(item, { mark: FINE });
  var bySex = age >= 18 && BYSEX.indexOf(item.id) >= 0;
  var unjudged = item.mark === LOOK && item.low === '' && item.high === '' && addedRanges.indexOf(item.id) >= 0;
  if (!bySex && !unjudged) return item;
  var test = known(item.id), value = number(item.value);
  if (!test || value === null) return item;
  var f = savedFactor(test, item, value, female);
  if (f === null) return item;
  var range = rangeOf(item.id, age, female);
  if (!range) return item;
  var low = range[0] === null ? null : range[0] / f, high = range[1] === null ? null : range[1] / f;
  if (looksMisread(value, low, high)) return item;
  var fl = flag(value, low, high);
  if (fl === 'UNKNOWN') return item;
  var mark = fl === 'LOW' ? (item.id === 'ratio' || item.id === 'ldlhdl' ? FINE : LOW) : fl === 'HIGH' ? HIGH : FINE;
  var show = function (n) { return n === null ? '' : String(Math.round(n * 100) / 100); };
  return copy(item, { low: show(low), high: show(high), mark: mark });
}
function refresh(lab) {
  var items = lab.items.map(function (i) { return judge(i, lab.age, lab.female); });
  var summary = writeSummary(items.map(function (item) {
    var test = known(item.id);
    var state = item.mark === FINE ? 'FINE' : item.mark === LOW ? 'LOW' : item.mark === HIGH ? 'HIGH' : item.value === 'مثبت' ? 'POSITIVE' : isDiarrhoea(item.id, item.value) ? 'ABNORMAL' : 'UNCHECKED';
    var reason = !test ? '' : state === 'LOW' ? test.low : state === 'HIGH' || state === 'POSITIVE' || state === 'ABNORMAL' ? test.high : '';
    var value = number(item.value), urgent = false;
    if (test && value !== null) {
      var f = savedFactor(test, item, value, lab.female);
      urgent = f !== null && !looksMisread(value, number(item.low), number(item.high)) && isCritical(test, value * f);
    }
    return { name: (test ? test.name : item.name).split(' (')[0], state: state, reason: reason.split('.')[0], urgent: urgent, id: item.id, value: value };
  }), lab.age, lab.female);
  return copy(lab, { items: items, summary: summary });
}

/* ---------- صافی‌های تصویر ---------- */
function blackWhite(grey, w, h) {
  var row = w + 1, sum = new Float64Array(row * (h + 1)), out = new Uint8ClampedArray(w * h);
  for (var y = 0; y < h; y++) for (var x = 0, line = 0; x < w; x++) { line += grey[y * w + x]; sum[(y + 1) * row + x + 1] = sum[y * row + x + 1] + line; }
  var reach = Math.max(8, Math.floor(Math.max(w, h) / 80));
  for (var i = 0; i < w * h; i++) {
    var px = i % w, py = (i - px) / w, l = Math.max(0, px - reach), rt = Math.min(w, px + reach + 1), t = Math.max(0, py - reach), b = Math.min(h, py + reach + 1);
    var total = sum[b * row + rt] - sum[t * row + rt] - sum[b * row + l] + sum[t * row + l];
    out[i] = grey[i] * (rt - l) * (b - t) * 100 < total * 88 ? 0 : 255;
  }
  return out;
}
function bold(grey, w, h) {
  var out = new Uint8ClampedArray(w * h);
  for (var i = 0; i < w * h; i++) {
    var right = i % w < w - 1 ? 1 : 0, down = Math.floor(i / w) < h - 1 ? w : 0;
    out[i] = Math.min(grey[i], grey[i + right], grey[i + down], grey[i + down + right]);
  }
  return out;
}

return {
  tests: TESTS, known: known, BYSEX: BYSEX, CYCLIC: CYCLIC, INFORMATIVE: INFORMATIVE, FINE: FINE, LOW: LOW, HIGH: HIGH, LOOK: LOOK,
  factor: factor, findTiers: findTiers, holds: holds, tierGood: tierGood, tierBelow: tierBelow, tierPersian: tierPersian, rangeOf: rangeOf,
  rows: rows, texts: texts, split: split, parseLine: parseLine, parseUrine: parseUrine, parseStool: parseStool, parseSemen: parseSemen,
  nameEnd: nameEnd, endsName: endsName, looksMisread: looksMisread, flag: flag, isCritical: isCritical, missingPoint: missingPoint,
  arrowAsDigit: arrowAsDigit, foreignRange: foreignRange, merge: merge, settledCloseUp: settledCloseUp, repair: repair, withTiers: withTiers,
  foundIn: foundIn, mergeReadings: mergeReadings, exactRows: exactRows, cbc: cbc, emptyHeader: emptyHeader, headerOr: headerOr,
  bestHeader: bestHeader, readHeader: readHeader, writeSummary: writeSummary, order: order, newest: newest, nameKey: nameKey,
  number: number, previous: previous, table: table, encode: encode, decode: decode, refresh: refresh, blackWhite: blackWhite, bold: bold,
  latinDigit: latinDigit
};
})(typeof LAB_TESTS !== 'undefined' ? LAB_TESTS : require('./lab-catalog.js'));
if (typeof module !== 'undefined') module.exports = LabCore;
