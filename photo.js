/* عکسِ روزِ شهر؛ همان روندِ CityPhoto.kt: روزی یک عکس، از چند منبعِ آزاد، با نام عکاس و بدون تکرار */
(function (root) {
'use strict';
var STORE = 'avaye-photo', TRIES = 6, ALIKE = 12;
/* رایانه عکسِ بزرگ و روشن می‌خواهد؛ موبایل همان اندازهٔ قبلی */
var SIZE = root.matchMedia && root.matchMedia('(min-width:900px) and (min-height:520px)').matches ? 1280 : 480;
var SIGHTS = {"شیراز": [["باغ ارم", ""], ["بازار وکیل", ""], ["تخت جمشید", ""], ["آرامگاه حافظ", "حافظیه، آرامگاه حافظ؛ غزل‌سرای بزرگ سدهٔ هشتم."], ["آرامگاه سعدی", "سعدیه، آرامگاه سعدی؛ آفرینندهٔ گلستان و بوستان."], ["ارگ کریم‌خان", "ارگ کریم‌خان، یادگار دورهٔ زندیه در مرکز شهر."], ["مسجد نصیرالملک", "مسجد نصیرالملک، نامدار به شیشه‌های رنگی‌اش."]], "تهران": [["کاخ نیاوران", ""], ["پل طبیعت", ""], ["مجموعه سعدآباد", ""], ["دربند", ""], ["برج آزادی", "برج آزادی، نماد تهران در میدان آزادی."], ["کاخ گلستان", "کاخ گلستان، مجموعهٔ تاریخی دورهٔ قاجار."], ["برج میلاد", "برج میلاد، بلندترین برج ایران."]], "اصفهان": [["پل خواجو", ""], ["مسجد شیخ لطف‌الله", ""], ["کاخ چهل‌ستون", ""], ["کلیسای وانک", ""], ["میدان نقش جهان", "میدان نقش جهان، شاهکار دورهٔ صفوی."], ["سی‌وسه‌پل", "سی‌وسه‌پل، پل تاریخی روی زاینده‌رود."], ["بریانی", "بریانی، غذای نامدار اصفهان."]], "مشهد": [["آرامگاه نادرشاه", ""], ["کوهسنگی", ""], ["حرم علی بن موسی رضا", "حرم امام رضا (ع)، قلب شهر مشهد."], ["آرامگاه فردوسی", "آرامگاه فردوسی در توس؛ سرایندهٔ شاهنامه."]], "تبریز": [["مسجد کبود تبریز", ""], ["بازار تبریز", ""], ["ائل‌گلی", ""], ["مقبرةالشعرا", "مقبرةالشعرا، آرامگاه شاعرانی چون شهریار."], ["ارگ تبریز", "ارگ علیشاه، بنای بازمانده از دورهٔ ایلخانی."], ["کوفته تبریزی", "کوفتهٔ تبریزی، غذای پرآوازهٔ تبریز."]], "یزد": [["مسجد جامع یزد", ""], ["آتشکده یزد", ""], ["مجموعه امیرچخماق", "میدان امیرچخماق، از نمادهای شهر یزد."], ["باغ دولت‌آباد", "باغ دولت‌آباد، با بادگیر بلند و نامدارش."], ["قطاب", "قطاب، شیرینی سنتی یزد."]], "همدان": [["گنج‌نامه", ""], ["غار علیصدر", ""], ["آرامگاه بوعلی سینا", "آرامگاه ابن سینا، پزشک و فیلسوف بزرگ."], ["آرامگاه باباطاهر", "آرامگاه باباطاهر، سرایندهٔ دوبیتی‌ها."]], "کرمان": [["باغ شاهزاده ماهان", ""], ["مجموعه گنجعلی‌خان", "مجموعهٔ گنجعلی‌خان، یادگار دورهٔ صفوی."], ["کلمپه", "کلمپه، شیرینی خرمایی کرمان."]], "کرمانشاه": [["تکیه معاون‌الملک", ""], ["بیستون", ""], ["طاق بستان", "طاق بستان، سنگ‌نگاره‌های دورهٔ ساسانی."]], "رشت": [["قلعه رودخان", ""], ["ماسوله", ""], ["میدان شهرداری رشت", "میدان شهرداری، قلب تاریخی رشت."], ["میرزاقاسمی", "میرزاقاسمی، غذای خوشمزهٔ گیلان."]]};
var ENGLISH = {"آرامگاه حافظ": "Tomb of Hafez Shiraz", "آرامگاه سعدی": "Tomb of Saadi Shiraz", "ارگ کریم‌خان": "Arg of Karim Khan", "مسجد نصیرالملک": "Nasir al-Mulk Mosque", "برج آزادی": "Azadi Tower", "کاخ گلستان": "Golestan Palace", "برج میلاد": "Milad Tower", "میدان نقش جهان": "Naqsh-e Jahan Square", "سی‌وسه‌پل": "Si-o-se-pol", "بریانی": "Beryani Isfahan", "حرم علی بن موسی رضا": "Imam Reza Shrine", "آرامگاه فردوسی": "Tomb of Ferdowsi", "مقبرةالشعرا": "Maqbaratoshoara Tabriz", "ارگ تبریز": "Arg of Tabriz", "کوفته تبریزی": "Koofteh Tabrizi", "مجموعه امیرچخماق": "Amir Chakhmaq", "باغ دولت‌آباد": "Dowlatabad Garden Yazd", "قطاب": "Qottab Yazd", "آرامگاه بوعلی سینا": "Avicenna Mausoleum", "آرامگاه باباطاهر": "Baba Taher Hamadan", "مجموعه گنجعلی‌خان": "Ganjali Khan Complex", "کلمپه": "Kolompeh", "طاق بستان": "Taq-e Bostan", "میدان شهرداری رشت": "Rasht Municipality Square", "میرزاقاسمی": "Mirza Ghassemi", "لامرد": "Lamerd Iran", "یاسوج": "Yasuj", "باغ ارم": "Eram Garden Shiraz", "بازار وکیل": "Vakil Bazaar", "تخت جمشید": "Persepolis", "کاخ نیاوران": "Niavaran Palace", "پل طبیعت": "Tabiat Bridge", "مجموعه سعدآباد": "Sadabad Complex", "دربند": "Darband Tehran", "پل خواجو": "Khaju Bridge", "مسجد شیخ لطف‌الله": "Sheikh Lotfollah Mosque", "کاخ چهل‌ستون": "Chehel Sotoun", "کلیسای وانک": "Vank Cathedral", "آرامگاه نادرشاه": "Tomb of Nader Shah", "کوهسنگی": "Kuhsangi Park Mashhad", "مسجد کبود تبریز": "Blue Mosque Tabriz", "بازار تبریز": "Tabriz Bazaar", "ائل‌گلی": "El Goli Tabriz", "مسجد جامع یزد": "Jameh Mosque of Yazd", "آتشکده یزد": "Yazd Atash Behram", "گنج‌نامه": "Ganjnameh", "غار علیصدر": "Ali Sadr Cave", "باغ شاهزاده ماهان": "Shazdeh Garden", "تکیه معاون‌الملک": "Takieh Moaven al-Molk", "بیستون": "Behistun", "قلعه رودخان": "Rudkhan Castle", "ماسوله": "Masuleh"};
var enc = encodeURIComponent;
function json(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
function api(host, query) { return json('https://' + host + '/w/api.php?format=json&formatversion=2&origin=*&' + query); }
function faPage(title, query) { return api('fa.wikipedia.org', 'action=query&redirects=1&' + query + '&titles=' + enc(title)).then(function (d) { return d.query.pages[0]; }); }
var INFO = 'prop=imageinfo&iiprop=url%7Cmime%7Cextmetadata&iiurlwidth=' + SIZE;
function commons(info) {
  if (info.mime !== 'image/jpeg') throw new Error('not a photo');
  var meta = info.extmetadata || {};
  var value = function (n) { return String((meta[n] && meta[n].value) || '').replace(/<[^>]*>/g, '').trim(); };
  return { url: info.thumburl, page: info.descriptionurl, credit: [value('Artist').slice(0, 40), value('LicenseShortName'), 'ویکی‌انبار'].filter(Boolean).join(' · ') };
}
function byName(name) { return api('commons.wikimedia.org', 'action=query&' + INFO + '&titles=' + enc('File:' + name)).then(function (d) { return commons(d.query.pages[0].imageinfo[0]); }); }
var SOURCES = [
  function (title, n) {
    return api('commons.wikimedia.org', 'action=query&generator=search&gsrnamespace=6&gsrlimit=30&' + INFO + '&gsrsearch=' + enc(title)).then(function (d) {
      var list = d.query.pages.sort(function (a, b) { return a.index - b.index; }).map(function (p) { return p.imageinfo[0]; }).filter(function (i) { return i.mime === 'image/jpeg'; });
      return commons(list[n % list.length]);
    });
  },
  function (title) {
    return faPage(title, 'prop=pageimages%7Cextracts&piprop=thumbnail&pithumbsize=' + SIZE + '&exintro=1&explaintext=1').then(function (p) {
      return { url: p.thumbnail.source, page: 'https://fa.wikipedia.org/wiki/' + enc(title.replace(/ /g, '_')), credit: 'ویکی‌پدیا', extract: String(p.extract || '').split('\n')[0].split('. ')[0] };
    });
  },
  function (title, n) {
    return json('https://api.openverse.org/v1/images/?page_size=10&license=by,by-sa,cc0,pdm&q=' + enc(ENGLISH[title] || title)).then(function (d) {
      var p = d.results[n % d.results.length];
      return { url: p.thumbnail, page: p.foreign_landing_url, credit: [String(p.creator || '').slice(0, 40), String(p.license || '').toUpperCase(), 'Openverse'].filter(Boolean).join(' · ') };
    });
  },
  function (title, n) {
    return faPage(title, 'prop=pageprops&ppprop=wikibase_item').then(function (p) {
      return json('https://www.wikidata.org/w/api.php?action=wbgetclaims&format=json&origin=*&property=P18&entity=' + p.pageprops.wikibase_item);
    }).then(function (d) { var c = d.claims.P18; return byName(c[n % c.length].mainsnak.datavalue.value); });
  },
  function (title) {
    return faPage(title, 'prop=langlinks&lllang=en').then(function (p) {
      return api('en.wikipedia.org', 'action=query&redirects=1&prop=pageimages&piprop=name&pilicense=free&titles=' + enc(p.langlinks[0].title));
    }).then(function (d) { return byName(d.query.pages[0].pageimage); });
  }
];
/* عکس کوچک و اثر انگشتِ ظاهرِ آن */
function picture(url) {
  return new Promise(function (ok, no) {
    var img = new Image(), timer = setTimeout(function () { no(new Error('slow')); }, 15000);
    img.crossOrigin = 'anonymous';
    img.onerror = function () { clearTimeout(timer); no(new Error('image')); };
    img.onload = function () {
      clearTimeout(timer);
      try {
        var c = document.createElement('canvas'), w = Math.min(SIZE, img.width);
        c.width = w; c.height = Math.round(img.height * w / img.width);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        var s = document.createElement('canvas'); s.width = 9; s.height = 8;
        var x = s.getContext('2d'); x.drawImage(img, 0, 0, 9, 8);
        var p = x.getImageData(0, 0, 9, 8).data, bits = '';
        var light = function (i) { return p[i] * 3 + p[i + 1] * 6 + p[i + 2]; };
        for (var row = 0; row < 8; row++) for (var col = 0; col < 8; col++) { var i = (row * 9 + col) * 4; bits += light(i) > light(i + 4) ? '1' : '0'; }
        ok({ data: c.toDataURL('image/jpeg', 0.7), look: bits });
      } catch (e) { no(e); }
    };
    img.src = url;
  });
}
function distance(a, b) { var n = 0; for (var i = 0; i < 64; i++) if (a[i] !== b[i]) n++; return n; }

var memory = {}, busy = {}, failed = {};
function all() { try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { return {}; } }
function today() { var d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); }
function load(city, seen) {
  var day = today(), list = SIGHTS[city] || [[city, '']], best = null, tries = 0, round = 0;
  function next() {
    if (tries >= TRIES || (best && best.distance >= ALIKE) || round >= TRIES * 2) return best;
    var item = list[(day + round) % list.length], source = SOURCES[(day + round + Math.floor(round / list.length)) % SOURCES.length];
    var n = day + Math.floor(round / 2);
    round++;
    return source(item[0], n).then(function (found) {
      return picture(found.url).then(function (pic) {
        tries++;
        var d = seen.reduce(function (m, s) { return Math.min(m, distance(pic.look, s)); }, 64);
        if (!best || d > best.distance) best = { distance: d, size: SIZE, day: day, data: pic.data, look: pic.look, caption: String(item[1] || found.extract || item[0]).replace(/\s*\([\s؛،,;]*\)/g, ''), page: found.page, credit: found.credit };
      });
    }).catch(function () { /* منبعِ بعدی */ }).then(next);
  }
  return Promise.resolve(next());
}
/* عکسِ آمادهٔ این مکان را برمی‌گرداند و اگر مال امروز نباشد، یک بار تازه می‌گیرد */
function get(key, city, ready) {
  var have = memory[key] || all()[key];
  if ((!have || have.day !== today() || (have.size || 480) < SIZE) && !busy[key] && !(Date.now() - failed[key] < 3600000)) {
    busy[key] = true;
    var seen = (have && have.seen) || [];
    load(city, seen).then(function (best) {
      delete busy[key];
      if (!best) { failed[key] = Date.now(); return; }
      var store = all();
      best.seen = seen.concat(best.look).slice(-40);
      memory[key] = store[key] = best;
      Object.keys(store).sort(function (a, b) { return store[b].day - store[a].day; }).slice(4).forEach(function (k) { delete store[k]; });
      try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) { /* حافظه پر است */ }
      ready();
    });
  }
  return have || null;
}
root.CityPhoto = { get: get, load: load };
})(typeof window !== 'undefined' ? window : globalThis);
