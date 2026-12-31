/* موبایل: تا وقتی برنامه روی صفحهٔ اصلی نصب نشده، هر بار باز شدن راهنمای نصب نشان داده می‌شود */
(function () {
'use strict';
var ua = navigator.userAgent;
var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
if (window.DESKTOP || !(ios || /Android/.test(ua))) return;
var installed = navigator.standalone === true || !!(window.matchMedia && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
if (installed || /^android-app:/.test(document.referrer)) return;

var offer = null, box = document.createElement('div');
var li = function (steps) { return '<ol><li>' + steps.join('</li><li>') + '</li></ol>'; };
var SHARE = '<svg viewBox="0 0 24 24" aria-label="اشتراک‌گذاری"><path d="M12 15V3M8 6.5 12 3l4 3.500M7 10H5v11h14V10h-2"/></svg>';
function draw() {
  var steps = ios ? li([
      'برنامه را در <b>Safari</b> باز کنید.',
      'دکمهٔ اشتراک‌گذاری ' + SHARE + ' را بزنید. اگر دیده نمی‌شود، اول دکمهٔ <b>⋯</b> را بزنید.',
      'در فهرست پایین بروید و <b dir="ltr">Add to Home Screen</b> را بزنید.',
      'بالا سمت راست <b dir="ltr">Add</b> را بزنید.'
    ]) + '<p class="soft">از داخل تلگرام یا واتساپ باز کرده‌اید؟ نشانی را کپی و در Safari باز کنید.</p><button type="button" class="pill" id="ins-copy">کپی نشانی</button>' +
      '<p class="soft">اگر قبلاً این‌جا یادداشتی ثبت کرده‌اید، اول از «بیشتر» پشتیبان بگیرید.</p>'
    : offer ? '<button type="button" class="main" id="ins-go">نصب همین حالا</button>'
    : li(['منوی <b>⋮</b> مرورگر را بزنید.', '«<b>افزودن به صفحهٔ اصلی</b>» یا «<b>نصب برنامه</b>» را بزنید.', '«نصب» را تأیید کنید.']);
  box.innerHTML = '<div class="card" role="dialog" aria-modal="true" aria-label="نصب برنامه"><img src="icons/sepehr-180.png" alt=""><h2>آوای سپهر را نصب کنید</h2>' +
    '<p>با یک لمس از صفحهٔ گوشی باز می‌شود.</p>' + steps +
    '<p class="soft">قبلاً نصب کرده‌اید؟ از آیکن روی صفحهٔ گوشی باز کنید.</p><button type="button" class="pill" id="ins-later">فعلاً نه</button></div>';
}
box.id = 'ins';
box.addEventListener('click', function (e) {
  e.stopPropagation();
  var b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'ins-later') box.remove();
  else if (b.id === 'ins-go') { offer.prompt(); offer = null; box.remove(); }
  else if (b.id === 'ins-copy') {
    var done = function () { b.textContent = '✓ کپی شد'; }, manual = function () { prompt('این نشانی را کپی کنید', location.href); };
    if (navigator.clipboard) navigator.clipboard.writeText(location.href).then(done, manual); else manual();
  }
});
window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); offer = e; if (box.isConnected) draw(); });
window.addEventListener('appinstalled', function () { box.remove(); });
draw();
document.body.appendChild(box);
})();
