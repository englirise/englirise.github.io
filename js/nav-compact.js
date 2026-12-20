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
    ".ekn .ekn-in{display:none;position:fixed;top:calc(env(safe-area-inset-top,0px) + 58px);inset-inline-start:8px;inset-inline-end:8px;flex-direction:column;align-items:stretch;gap:0;background:#0b1f33;border:1px solid rgba(18,200,220,.35);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.45);padding:6px 8px;max-height:none;overflow:visible;z-index:70;margin:0}",
    ".ekn.is-open .ekn-in{display:flex}",
    ".ekn .ekn-in a{width:100%;padding:8px 12px;border-radius:10px;font-size:15px;line-height:1.3}",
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

    /* القايمة لازم تكون كاملة لوحدها: بحث + الدخول/الحساب، عشان الطالب مايحتاجش
       يدور على لينك بره القايمة (طلب كريم ٢١ ديسمبر). */
    (function fill(inner) {
      if (!inner) return;
      var have = function (sel) { return !!inner.querySelector(sel); };
      if (!have('a[href="search.html"]')) {
        var srch = document.createElement("a");
        srch.href = "search.html";
        srch.textContent = "بحث";
        var loginInMenu = inner.querySelector('a[href^="login.html"]');
        if (loginInMenu) inner.insertBefore(srch, loginInMenu);
        else inner.appendChild(srch);
      }
      if (!have("[data-auth-link]")) {
        var barAuth = nav.querySelector(".ekn-auth");
        var a = document.createElement("a");
        a.href = barAuth ? barAuth.getAttribute("href") || "login.html" : "login.html";
        a.setAttribute("data-auth-link", "");
        a.textContent = barAuth ? barAuth.textContent.trim() : "تسجيل الدخول";
        inner.appendChild(a);
      }
    })(nav.querySelector(".ekn-in"));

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
