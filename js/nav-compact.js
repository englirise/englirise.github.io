/* شريط التنقل في الصفحات العامة على الموبايل.
   على ٣٦٠–٣٩٠px كان اللينكات بتتقص ورا لينك الحساب (شكوى كريم). بقى الشريط
   على الموبايل: زرار ☰ + لينك الحساب، والقايمة بتتفتح تحته بالكامل — مفيش
   لينك بيتقص. على الشاشات الكبيرة الشريط زي ما هو بالحرف. */
(function () {
  "use strict";
  var MQ = "(max-width: 640px)";

  var CSS = [
    ".ekn .ekn-toggle{display:none;align-items:center;justify-content:center;width:34px;height:34px;flex:0 0 auto;padding:0;border-radius:999px;border:1px solid rgba(18,200,220,.45);background:rgba(18,200,220,.12);color:#fff;cursor:pointer}",
    ".ekn .ekn-toggle svg{width:18px;height:18px;display:block}",
    "@media(max-width:640px){",
    ".ekn{position:relative;gap:8px;padding-inline:10px}",
    ".ekn .ekn-in{display:none;position:absolute;top:100%;inset-inline-start:0;inset-inline-end:0;flex-direction:column;align-items:stretch;gap:2px;background:#0b1f33;border-bottom:1px solid rgba(18,200,220,.35);box-shadow:0 16px 30px rgba(0,0,0,.35);padding:8px 12px 12px;max-height:min(70vh,420px);overflow:auto;z-index:70;margin:0;max-width:none}",
    ".ekn.is-open .ekn-in{display:flex}",
    ".ekn .ekn-in a{width:100%;padding:11px 12px;border-radius:12px;font-size:14.5px}",
    ".ekn .ekn-auth{margin-inline-start:auto;height:32px;padding:0 11px;font-size:12.5px}",
    ".ekn .ekn-toggle{display:inline-flex}",
    "}"
  ].join("");

  function injectCss() {
    if (document.getElementById("ekn-compact-css")) return;
    var s = document.createElement("style");
    s.id = "ekn-compact-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function setup(nav) {
    if (nav.dataset.eknReady) return;
    nav.dataset.eknReady = "1";
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ekn-toggle";
    btn.setAttribute("aria-label", "القائمة");
    btn.setAttribute("aria-expanded", "false");
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
    nav.insertBefore(btn, nav.firstChild);

    function close() { nav.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = nav.classList.toggle("is-open");
      btn.setAttribute("aria-expanded", String(open));
    });
    nav.querySelectorAll(".ekn-in a").forEach(function (a) { a.addEventListener("click", close); });
    document.addEventListener("click", function (e) { if (!nav.contains(e.target)) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
    var mq = window.matchMedia(MQ);
    var onChange = function () { if (!mq.matches) close(); };
    if (mq.addEventListener) mq.addEventListener("change", onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  function boot() {
    injectCss();
    Array.prototype.forEach.call(document.querySelectorAll("nav.ekn"), setup);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
