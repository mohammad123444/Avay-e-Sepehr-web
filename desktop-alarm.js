/* آلارم نسخهٔ دسکتاپ: دکمهٔ «آلارم» روی صفحهٔ اصلی و انتخاب صدای زنگ از فایل‌های رایانه.
   فقط desktop.html این فایل را می‌خواند. آلارم‌ها همان یادآوری‌های روز هستند (note.at). */
(function () {
  var A = window.AlarmApp, C = A.C, fa = A.fa, esc = A.esc, dates = A.dates, today = A.today, notesOf = A.notesOf, save = A.save, render = A.render;
  var sheet = A.sheet, ringSeconds = A.ringSeconds, unlockSound = A.unlockSound, silence = A.silence, floatOpen = A.floatOpen;
  var DB = 'avaye-tones', TONE = 'avaye-tone', tones = {}, playing = null, turn = 0;

  /* صداهای انتخاب‌شده در IndexedDB همین مرورگر می‌مانند */
  function store(mode, work) {
    return new Promise(function (ok, no) {
      var open = indexedDB.open(DB, 1);
      open.onupgradeneeded = function () { open.result.createObjectStore('t'); };
      open.onerror = function () { no(open.error); };
      open.onsuccess = function () {
        var tx = open.result.transaction('t', mode), out = work(tx.objectStore('t'));
        tx.oncomplete = function () { open.result.close(); ok(out); };
        tx.onerror = tx.onabort = function () { open.result.close(); no(tx.error); };
      };
    });
  }
  /* آلارم پیش‌فرض ویندوز (Alarm01.wav)، اگر کاربر آن را اضافه کرده باشد */
  function windowsTone() { return Object.keys(tones).filter(function (n) { return /^alarm01\.wav$/i.test(n); })[0] || ''; }
  function current() {
    var n = null;
    try { n = localStorage.getItem(TONE); } catch (e) { /* ذخیره در دسترس نیست */ }
    if (n === null) n = windowsTone(); /* هنوز چیزی انتخاب نشده: آلارم ویندوز */
    return tones[n] ? n : '';
  }
  function choose(name) { try { localStorage.setItem(TONE, name); } catch (e) { /* ذخیره نشد */ } }
  var loaded = store('readonly', function (s) {
    s.openCursor().onsuccess = function (e) { var c = e.target.result; if (c) { tones[c.key] = c.value; c.continue(); } };
  }).catch(function () { /* فقط بوق برنامه */ });

  /* زنگ: فایل انتخابی تا پایان «مدت زنگ» تکرار می‌شود؛ اگر پخش نشد همان بوق قبلی */
  window.DeskQuiet = function () {
    turn++;
    if (playing) { playing.stop(); playing = null; }
  };
  window.DeskRing = function (seconds) {
    silence();
    var mine = turn;
    loaded.then(function () {
      if (mine !== turn) return;
      var name = current(), audio = A.audio();
      if (!name || !audio) return A.playBell(seconds);
      audio.resume();
      return audio.decodeAudioData(tones[name].slice(0)).then(function (buffer) {
        if (mine !== turn) return;
        playing = audio.createBufferSource(); playing.buffer = buffer; playing.loop = true;
        playing.connect(audio.destination); playing.start(); playing.stop(audio.currentTime + seconds);
      }, function () { if (mine === turn) A.playBell(seconds); });
    });
  };

  function addFiles(files) {
    unlockSound();
    var audio = A.audio(), list = [].slice.call(files), last = '', bad = [];
    Promise.all(list.map(function (f) {
      if (f.size > 15e6 || !audio) { bad.push(f.name); return null; }
      return f.arrayBuffer().then(function (data) {
        return audio.decodeAudioData(data.slice(0)).then(function () { tones[f.name] = data; last = f.name; return store('readwrite', function (s) { s.put(data, f.name); }); });
      }).catch(function () { bad.push(f.name); });
    })).then(function () {
      /* اگر Alarm01 بین فایل‌ها باشد همان انتخاب می‌شود */
      var main = list.map(function (f) { return f.name; }).filter(function (n) { return /^alarm01\.wav$/i.test(n) && tones[n]; })[0];
      if (last) choose(main || last);
      fillTones();
      if (bad.length) say('این فایل‌ها پخش‌شدنی نبودند یا ذخیره نشدند: ' + bad.join('، '));
      else say('صدا اضافه و انتخاب شد.');
    });
  }

  var $ = function (id) { return document.getElementById(id); };
  function say(text) { var el = $('al-msg'); if (el) el.textContent = text; }
  function fillTones() {
    var box = $('al-tone');
    if (!box) return;
    box.innerHTML = '<option value="">بوق خود برنامه</option>' + Object.keys(tones).sort().map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('');
    box.value = current();
    $('al-remove').hidden = !box.value;
    $('al-windows').hidden = !!windowsTone();
  }
  function pending() {
    var out = [];
    Object.keys(A.state().notes).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) {
      notesOf(k).forEach(function (n, i) { var day = n.on || k; if (n.at && !n.rang && !n.done && day >= today()) out.push({ day: day, key: k, i: i, n: n }); });
    });
    return out.sort(function (a, b) { return a.day - b.day || a.n.at.localeCompare(b.n.at); });
  }
  function fillList() {
    var box = $('al-list');
    if (!box) return;
    box.innerHTML = pending().map(function (x) {
      return '<div class="note"><span><b>' + fa(x.n.at) + '</b> · ' + (x.day === today() ? 'امروز' : esc(dates(x.day).s)) + ' · ' + esc(x.n.t) + '</span><button type="button" data-al-off="' + x.key + ':' + x.i + '" aria-label="لغو آلارم">✕</button></div>';
    }).join('') || '<p class="soft">آلارمی تنظیم نشده است.</p>';
  }

  function openPanel() {
    var next = new Date(Date.now() + 5 * 60000), two = function (v) { return ('0' + v).slice(-2); };
    sheet('⏰ آلارم',
      '<form id="al-form">' +
      '<div id="al-windows" hidden><button type="button" class="main" id="al-win">🔔 آلارم پیش‌فرض ویندوز</button>' +
      '<p class="soft">فقط یک بار: در پنجرهٔ بازشده به <bdi dir="ltr">C:\\Windows\\Media</bdi> بروید و <bdi dir="ltr">Alarm01.wav</bdi> را انتخاب کنید.</p></div>' +
      '<label>ساعت <input type="time" id="al-time" required value="' + two(next.getHours()) + ':' + two(next.getMinutes()) + '"></label>' +
      '<label>روز <select id="al-day"><option value="0">امروز</option><option value="1">فردا</option>' +
      (A.selected() > today() + 1 ? '<option value="s">' + esc(dates(A.selected()).s) + '</option>' : '') + '</select></label>' +
      '<label>عنوان <input id="al-title" maxlength="200" placeholder="آلارم"></label>' +
      '<label>صدای زنگ <select id="al-tone"></select></label>' +
      '<div class="al-row"><button type="button" class="pill" id="al-pick">📂 تغییر از رایانه</button><button type="button" class="pill" id="al-test">▶ پخش</button>' +
      '<button type="button" class="pill" id="al-stop">■ قطع</button><button type="button" class="pill" id="al-remove" hidden>حذف صدا</button></div>' +
      '<input type="file" id="al-file" accept="audio/*,.wav,.mp3,.m4a,.ogg,.flac" multiple hidden>' +
      '<label>مدت زنگ (ثانیه) <input type="number" id="al-sec" min="1" max="600" value="' + ringSeconds() + '"></label>' +
      '<button type="submit" class="main">تنظیم آلارم</button></form>' +
      '<p class="soft" id="al-msg" role="status"></p><div id="al-list"></div>' +
      '<p class="soft">آلارم فقط وقتی زنگ می‌زند که برنامه باز و رایانه بیدار باشد.</p>');
    loaded.then(fillTones);
    fillList();
  }

  var button = document.createElement('button');
  button.type = 'button'; button.id = 'al-open'; button.innerHTML = '<b>⏰</b><span>آلارم</span>';
  button.onclick = function () { unlockSound(); openPanel(); };
  document.getElementById('tabs').appendChild(button);

  document.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-sc') && $('al-form')) silence();
    else if (b.id === 'al-pick' || b.id === 'al-win') $('al-file').click();
    else if (b.id === 'al-test') { unlockSound(); window.DeskRing(8); }
    else if (b.id === 'al-stop') silence();
    else if (b.id === 'al-remove') {
      var name = current();
      silence(); delete tones[name]; choose('');
      store('readwrite', function (s) { s.delete(name); }).catch(function () {});
      fillTones();
    } else if (b.dataset.alOff) {
      var p = b.dataset.alOff.split(':'), note = notesOf(+p[0])[+p[1]];
      if (note) { delete note.at; delete note.on; delete note.rk; delete note.anc; save(); render(); fillList(); }
    }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'al-file') { addFiles(e.target.files); e.target.value = ''; }
    else if (e.target.id === 'al-tone') { silence(); choose(e.target.value); $('al-remove').hidden = !e.target.value; }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id !== 'al-form') return;
    e.preventDefault();
    var time = $('al-time').value.slice(0, 5), when = $('al-day').value, day = when === 's' ? A.selected() : today() + +when;
    if (!/^\d\d:\d\d$/.test(time)) return say('ساعت را وارد کنید.');
    var p = time.split(':'), g = C.d2g(day);
    if (new Date(g.gy, g.gm - 1, g.gd, +p[0], +p[1]) <= new Date()) return say('این زمان گذشته است؛ ساعت یا روز دیگری انتخاب کنید.');
    try { localStorage.setItem('avaye-ringsec', Math.min(600, Math.max(1, Math.round(+$('al-sec').value) || 60))); } catch (err) { /* ذخیره نشد */ }
    var title = $('al-title').value.trim() || 'آلارم';
    silence(); unlockSound();
    (A.state().notes[day] = notesOf(day)).push({ t: title, done: false, at: time });
    save(); render(); fillList();
    floatOpen(time + ' — ' + title);
    if (window.Notification && Notification.permission === 'default') Notification.requestPermission();
    say('آلارم تنظیم شد.');
  });
})();

/* آموزش نصب و اجرای همیشگی: دکمهٔ «راهنما» بالای منو و داخل پیام بازشدن */
(function () {
  var en = function (t) { return '<bdi dir="ltr"><b>' + t + '</b></bdi>'; };
  var part = function (title, steps) { return '<h3>' + title + '</h3><ol><li>' + steps.join('</li><li>') + '</li></ol>'; };
  window.DeskGuide = '<div class="guide">' +
    part('۱. نصب', [
      'سایت را با ' + en('Chrome') + ' یا ' + en('Edge') + ' باز کنید.',
      'در سمت راست نوار نشانی، آیکون نصب را بزنید و ' + en('Install') + ' را تأیید کنید.',
      'اگر آیکون نبود: در ' + en('Chrome') + ' منوی ⋮ ← ' + en('Cast, save and share') + ' ← ' + en('Install page as app') + '؛ در ' + en('Edge') + ' منوی ⋯ ← ' + en('Apps') + ' ← ' + en('Install this site as an app') + '.'
    ]) +
    part('۲. اجرای همیشگی با روشن‌شدن رایانه', [
      en('Chrome') + ': در نوار نشانی ' + en('chrome://apps') + ' را باز کنید، روی «آوای سپهر» راست‌کلیک کنید و ' + en('Start app when you sign in') + ' را بزنید.',
      en('Edge') + ': ' + en('edge://apps') + ' را باز کنید ← ' + en('Details') + ' ← ' + en('Auto-start on device login') + '.',
      'اگر در ویندوز این گزینه نبود: ' + en('Win + R') + '، بنویسید ' + en('shell:startup') + ' و میان‌بر «آوای سپهر» را در آن پوشه کپی کنید.'
    ]) +
    part('۳. بررسی', [
      'رایانه را دوباره راه‌اندازی کنید و وارد حساب خود شوید.',
      'در پیام «آوای سپهر آماده است» دکمهٔ «بازکردن تمام‌صفحه» را بزنید. خروج: کلید ' + en('Esc') + '.'
    ]) +
    '<p class="soft">برای زنگ‌خوردن آلارم، برنامه را نبندید (کوچک‌کردن اشکالی ندارد) و رایانه نباید در حالت خواب باشد.</p></div>';

  if (window.LAN_MODE) window.DeskGuide = '<div class="guide">' +
    part('رایانه‌های همکاران', [
      'پوشهٔ «برای همکاران» را از رایانهٔ اصلی بگیرید.',
      'روی «اینجا کلیک کنید» دوبار کلیک کنید. میان‌بر روی دسکتاپ می‌آید و با روشن شدن رایانه باز می‌شود.',
      'بار اول اسم خود را بنویسید.'
    ]) +
    part('اگر وصل نشد', [
      'رایانهٔ اصلی روشن باشد.',
      'کابل شبکه وصل باشد.',
      'اگر باز هم نشد، به مسئول شبکه بگویید.'
    ]) +
    '<p class="soft">برای زنگ خوردن: صفحه را نبندید (کوچک کردن اشکالی ندارد) و بعد از باز شدن یک بار داخل آن کلیک کنید تا صدا فعال شود.</p></div>';

  var install = null;
  window.addEventListener('beforeinstallprompt', function (e) { install = e; });
  var button = document.createElement('button');
  button.type = 'button'; button.id = 'guide-open'; button.innerHTML = '<b>📘</b><span>' + (window.LAN_MODE ? 'راهنما' : 'راهنمای نصب') + '</span>';
  button.onclick = function () {
    window.AlarmApp.sheet(window.LAN_MODE ? '📘 راهنمای شبکهٔ داخلی' : '📘 نصب و راه‌اندازی', (install ? '<button type="button" class="main" id="guide-install">نصب همین حالا</button>' : '') + window.DeskGuide);
    var now = document.getElementById('guide-install');
    if (now) now.onclick = function () { install.prompt(); install = null; now.remove(); };
  };
  document.getElementById('tabs').appendChild(button);
})();

/* برنامهٔ نصب‌شده: هنگام بازشدن (مثلاً همراه روشن‌شدن رایانه) پیام «بازکردن» و تمام‌صفحه.
   مرورگر تمام‌صفحه و پخش صدا را فقط بعد از کلیک کاربر اجازه می‌دهد. */
(function () {
  if (!window.matchMedia || !matchMedia('(pointer:fine)').matches) return;
  if (!matchMedia('(display-mode: standalone)').matches) return;
  try { if (sessionStorage.getItem('avaye-welcome')) return; sessionStorage.setItem('avaye-welcome', '1'); } catch (e) { /* ذخیره در دسترس نیست */ }
  var box = document.createElement('div');
  box.id = 'welcome'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'بازکردن آوای سپهر');
  box.innerHTML = '<div><img src="icons/sepehr-180.png" alt=""><h2>آوای سپهر آماده است</h2>' +
    '<button type="button" class="main" id="welcome-open">بازکردن تمام‌صفحه</button>' +
    '<button type="button" class="pill" id="welcome-skip">ادامه در همین اندازه</button>' +
    '<p class="soft">خروج از تمام‌صفحه: کلید Esc</p>' +
    '<details><summary>آموزش نصب و اجرای همیشگی</summary>' + window.DeskGuide + '</details></div>';
  document.body.appendChild(box);
  var close = function () {
    window.AlarmApp.unlockSound(); box.remove();
    /* آلارمی که پیش از کلیک رسیده بود حالا صدا می‌دهد */
    if (document.getElementById('alarmbox')) window.DeskRing(window.AlarmApp.ringSeconds());
  };
  box.querySelector('#welcome-open').onclick = function () {
    var root = document.documentElement;
    if (root.requestFullscreen) root.requestFullscreen().catch(function () { /* تمام‌صفحه اجازه داده نشد */ });
    close();
  };
  box.querySelector('#welcome-skip').onclick = close;
  box.querySelector('#welcome-open').focus();
})();

/* دکمهٔ بالای صفحه: برنامه را نمی‌بندد؛ فقط از تمام‌صفحه بیرون می‌آورد تا نوار بالای ویندوز و تسک‌بار دیده شوند.
   در حالت پنجره‌ای همان دکمه دوباره تمام‌صفحه می‌کند. */
(function () {
  if (!window.matchMedia || !matchMedia('(pointer:fine)').matches || !document.documentElement.requestFullscreen) return;
  var bar = document.createElement('div');
  bar.id = 'winbar';
  bar.innerHTML = '<button type="button" id="win-full"><svg viewBox="0 0 16 16" aria-hidden="true"><path></path></svg></button>';
  document.body.appendChild(bar);
  var button = bar.querySelector('button');
  var f11 = function () { return !document.fullscreenElement && matchMedia('(display-mode: fullscreen)').matches; };
  var full = function () { return !!document.fullscreenElement || f11(); };
  var show = function () {
    var on = full() || matchMedia('(display-mode: standalone)').matches, label = full() ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه';
    bar.hidden = !on; document.body.classList.toggle('winbar', on);
    button.setAttribute('aria-label', label); button.setAttribute('data-tip', label);
    button.querySelector('path').setAttribute('d', full() ? 'M4 4l8 8M12 4l-8 8' : 'M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3');
  };
  button.onclick = function () {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (!f11()) return void document.documentElement.requestFullscreen().catch(function () { /* اجازه داده نشد */ });
    var t = document.getElementById('toast');
    t.textContent = 'برای خروج از تمام‌صفحه کلید F11 را بزنید.'; t.hidden = false;
    setTimeout(function () { t.hidden = true; }, 6000);
  };
  document.addEventListener('fullscreenchange', show);
  window.addEventListener('resize', show);
  show();
})();
