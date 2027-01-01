/* گوشی و تبلت: افقی = نسخهٔ دسکتاپ با همهٔ امکاناتش، عمودی = نسخهٔ موبایل. رایانه تغییری نمی‌کند. */
(function () {
'use strict';
/* از روی نوع دستگاه، نه نشانگر: گوشیِ وصل به موس هم می‌چرخد و لپ‌تاپ لمسی رایانه می‌ماند */
var ua = navigator.userAgent, phone = /Android|iPhone|iPad|Mobile/i.test(ua) || /Macintosh|Linux/.test(ua) && navigator.maxTouchPoints > 1;
if (!phone || /[?&]mobile/.test(location.search)) return;
var land = function () { var o = screen.orientation; return o && o.type ? o.type.indexOf('landscape') === 0 : Math.abs(window.orientation || 0) === 90; };
var waiting = 0;
/* نوشتهٔ نیمه‌کاره، پنجرهٔ باز و زنگِ در حال پخش با چرخاندن گوشی از بین نرود */
var busy = function () {
  var a = document.activeElement || {};
  return /INPUT|TEXTAREA|SELECT/.test(a.tagName) && !/search|checkbox/.test(a.type) ||
    !!document.querySelector('#rem-form, #overlay:not([hidden]), #alarmbox');
};
function check() {
  clearTimeout(waiting);
  if (land() === !!window.DESKTOP) return;
  if (busy()) { waiting = setTimeout(check, 1000); return; }
  /* صفحهٔ باز (یادآوری‌ها یا اشتراکی) پس از چرخش دوباره باز می‌شود */
  try { sessionStorage.setItem('avaye-open', document.getElementById('rem-page') ? '[data-rem-nav]' : document.getElementById('sh-page') ? '[data-shared]' : ''); } catch (e) { /* ذخیره نشد */ }
  location.replace((land() ? 'desktop.html' : 'index.html') + location.hash);
}
window.addEventListener('resize', check);
window.addEventListener('orientationchange', function () { setTimeout(check, 300); });
window.addEventListener('pageshow', check);
window.addEventListener('load', function () {
  var open = '';
  try { open = sessionStorage.getItem('avaye-open'); sessionStorage.removeItem('avaye-open'); } catch (e) { /* در دسترس نیست */ }
  var button = open && document.querySelector('#tabs ' + open);
  if (button) button.click();
});
check();
})();
