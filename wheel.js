/* منوی چرخان پایین: هر بار ۵ دکمه دیده می‌شود و با کشیدن، بقیه می‌چرخند و جلو می‌آیند */
(function () {
'use strict';
var nav = document.getElementById('tabs');
if (!nav || window.DESKTOP) return;
var SHOW = 5, pos = 2, drag = null, moved = false, active = null;
var all = [].slice.call(nav.querySelectorAll('button'));
/* پرکاربردها: هر بار که برنامه باز می‌شود، ۵ منوی پراستفاده جلو هستند (ترتیب در همان نشست ثابت می‌ماند) */
var STORE = 'avaye-menu-use', uses = {};
try { uses = JSON.parse(localStorage.getItem(STORE)) || {}; } catch (e) { /* ذخیره‌ای نیست */ }
var id = function (b) { return b.dataset.tab || 'shared'; };
all.slice().sort(function (a, b) { return (uses[id(b)] || 0) - (uses[id(a)] || 0) || all.indexOf(a) - all.indexOf(b); })
  .forEach(function (b) { nav.appendChild(b); });
all = [].slice.call(nav.querySelectorAll('button'));
nav.addEventListener('click', function (e) {
  var b = e.target.closest('button');
  if (!b) return;
  uses[id(b)] = (uses[id(b)] || 0) + 1;
  try { localStorage.setItem(STORE, JSON.stringify(uses)); } catch (x) { /* ذخیره نشد */ }
});
var list = function () { return all.filter(function (b) { return !b.hidden; }); };
var mod = function (v, n) { return ((v % n) + n) % n; };
/* فاصلهٔ دکمه از وسط منو، روی حلقه */
var offset = function (i, n) { return mod(i - pos + n / 2, n) - n / 2; };
var step = function () { return (nav.clientWidth - 8) / Math.min(SHOW, list().length || 1); };

function layout() {
  var items = list(), n = items.length, w = step(), turns = n > SHOW;
  if (!turns) pos = (n - 1) / 2;
  items.forEach(function (b, i) {
    var d = turns ? offset(i, n) : i - pos, far = Math.abs(d);
    var seen = !turns || far < 2.999;
    b.style.width = w + 'px';
    /* راست به چپ: اولین دکمه سمت راست */
    b.style.transform = 'translateX(' + (-d * w) + 'px) scale(' + (turns ? 1 - Math.min(far, 3) * 0.05 : 1) * (b.classList.contains('on') ? 1.08 : 1) + ')';
    b.style.opacity = !turns || far <= 2 ? 1 : Math.max(0, 1 - (far - 2) * 1.6);
    b.style.visibility = seen ? '' : 'hidden';
  });
}

/* منوی صفحهٔ فعال همیشه به اول منو (سمت راست) می‌آید */
function reveal(b) {
  var items = list(), n = items.length, i = items.indexOf(b);
  if (i < 0 || n <= SHOW) return;
  pos = Math.round(pos + offset(i, n) + 2);
}

function update() {
  var on = nav.querySelector('button.on');
  if (on && on !== active) { active = on; reveal(on); }
  layout();
}

nav.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, pos: pos, id: e.pointerId }; moved = false; });
nav.addEventListener('pointermove', function (e) {
  if (!drag || e.pointerId !== drag.id || list().length <= SHOW) return;
  var zoom = +document.documentElement.style.getPropertyValue('--dz') || 1, dx = (e.clientX - drag.x) / zoom;
  if (!moved && Math.abs(dx) < 8) return;
  if (!moved) { moved = true; nav.classList.add('dragging'); try { nav.setPointerCapture(e.pointerId); } catch (x) { /* پشتیبانی نمی‌شود */ } }
  pos = drag.pos + dx / step();
  layout();
});
function end() {
  if (!drag) return;
  drag = null;
  if (moved) { nav.classList.remove('dragging'); pos = Math.round(pos); layout(); setTimeout(function () { moved = false; }, 50); }
}
nav.addEventListener('pointerup', end);
nav.addEventListener('pointercancel', end);
/* کشیدن، دکمه‌ای را باز نکند */
nav.addEventListener('click', function (e) { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
/* لمس دوبارهٔ منوی فعال (مثلاً بعد از چرخاندن) آن را به اول برمی‌گرداند */
nav.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b && b === active) { reveal(b); layout(); } });
/* دکمهٔ «بیشتر» و مانند آن با صفحه‌کلید */
nav.addEventListener('focusin', function (e) { if (!drag && e.target.matches(':focus-visible')) { reveal(e.target); layout(); } });

nav.classList.add('spin');
new MutationObserver(update).observe(nav, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden'] });
window.addEventListener('resize', layout);
update();

/* هنگام بازشدن، منو یک دور آرام می‌چرخد تا همه دیده شوند و دوباره به پرکاربردها برمی‌گردد؛ با لمس منو می‌ایستد */
var timer = null, left = list().length;
/* این چرخش معرفی فقط در اولین باز شدن برنامه است */
var SPUN = 'avaye-menu-spun';
try { if (localStorage.getItem(SPUN)) left = 0; else localStorage.setItem(SPUN, '1'); } catch (e) { left = 0; }
function stop() { clearTimeout(timer); left = 0; nav.classList.remove('auto'); }
function turn() {
  if (left <= 0) { stop(); if (active) reveal(active); return layout(); }
  left--; pos++; layout();
  timer = setTimeout(turn, 1300);
}
if (left > SHOW && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  nav.addEventListener('pointerdown', stop);
  nav.addEventListener('keydown', stop);
  timer = setTimeout(function () { nav.classList.add('auto'); turn(); }, 1200);
}
})();
