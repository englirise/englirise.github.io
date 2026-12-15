// Englirise: "new version" banner. Shows a small bar when a new version of the site is ready.
(function () {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
  var hadController = !!navigator.serviceWorker.controller;
  var shown = false;
  function en() { return document.documentElement.lang === "en"; }
  function show() {
    if (shown || !document.body) return;
    shown = true;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.setAttribute("role", "status");
    bar.dir = en() ? "ltr" : "rtl";
    var hdr = document.querySelector("header");
    var off = hdr ? Math.round(hdr.getBoundingClientRect().bottom) + 8 : 10;
    bar.style.cssText = "position:fixed;top:" + off + "px;left:50%;transform:translateX(-50%);z-index:99999;max-width:94vw;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;background:#0A1622;color:#F2F7FB;border:1px solid #12C8DC;border-radius:14px;padding:10px 14px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 14px/1.5 Cairo,system-ui,sans-serif";
    var msg = document.createElement("span");
    var inExam = !!document.querySelector(".exam-form");
    msg.textContent = en() ? "A new version is ready" + (inExam ? " (your exam answers are saved)" : "") : "فيه تحديث جديد للمنصة ✨" + (inExam ? " (إجاباتك محفوظة)" : "");
    var go = document.createElement("button");
    go.type = "button";
    go.textContent = en() ? "Update now" : "حدّث دلوقتي";
    go.style.cssText = "background:#12C8DC;color:#04121C;border:0;border-radius:10px;padding:7px 14px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
    go.addEventListener("click", function () { location.reload(); });
    var later = document.createElement("button");
    later.type = "button";
    later.textContent = en() ? "Later" : "بعدين";
    later.style.cssText = "background:transparent;color:#9BB0C2;border:0;padding:7px 6px;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer";
    later.addEventListener("click", function () { bar.remove(); });
    bar.append(msg, go, later);
    document.body.appendChild(bar);
  }
  navigator.serviceWorker.addEventListener("controllerchange", function () { if (hadController) show(); });
  navigator.serviceWorker.getRegistration().then(function (reg) {
    if (!reg) return;
    if (reg.waiting && hadController) show();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
  }).catch(function () {});
})();

// Install guide: small "ازاي أثبته؟" link inside the existing install tip (home page only).
(function () {
  function init() {
    var tip = document.getElementById("pwa-tip");
    if (!tip || document.getElementById("pwa-howto")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "pwa-howto";
    b.textContent = "ازاي أثبته؟";
    b.style.cssText = "background:transparent;color:#12C8DC;border:0;text-decoration:underline;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer;padding:4px 8px";
    b.addEventListener("click", function () {
      if (document.getElementById("pwa-guide")) return;
      var d = document.createElement("div");
      var returnFocus = document.activeElement;
      d.id = "pwa-guide"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "طريقة تثبيت المنصة"); d.tabIndex = -1; d.dir = "rtl";
      d.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px";
      var c = document.createElement("div");
      c.style.cssText = "background:#0B1A28;color:#EAF4FA;border:1px solid #12C8DC;border-radius:16px;max-width:420px;width:100%;padding:18px;font:500 15px/1.8 Cairo,system-ui,sans-serif";
      var steps = [
        ["📱 أندرويد (Chrome)", "دوس على النقط التلاتة ⋮ فوق، وبعدين «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."],
        ["🍎 آيفون (Safari بس)", "افتح الموقع من Safari، دوس على زرار المشاركة ⬆، وبعدين «إضافة إلى الشاشة الرئيسية»."],
        ["✅ بعد كده", "هتلاقي أيقونة EK على موبايلك وتفتح المنصة زي أي تطبيق."]
      ];
      steps.forEach(function (x) {
        var h = document.createElement("div"); h.style.cssText = "font-weight:800;margin-top:8px"; h.textContent = x[0];
        var t = document.createElement("div"); t.textContent = x[1];
        c.append(h, t);
      });
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "تمام";
      x.style.cssText = "margin-top:14px;background:#12C8DC;color:#04121C;border:0;border-radius:10px;padding:8px 18px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
      function closeGuide() {
        d.remove();
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
      }
      x.addEventListener("click", closeGuide);
      d.addEventListener("click", function (e) { if (e.target === d) closeGuide(); });
      d.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); closeGuide(); return; }
        if (e.key === "Tab") { e.preventDefault(); x.focus(); }
      });
      c.appendChild(x); d.appendChild(c); document.body.appendChild(d);
      x.focus();
    });
    tip.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Written (essay) answers. Loaded from here so it is present on every page that
   shows the student exams pane; it renders nothing for an account that has no
   written questions, and it never touches the multiple-choice exam. */
(function () {
  if (document.querySelector("script[data-exam-written]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-written.js";
  s.defer = true;
  s.setAttribute("data-exam-written", "1");
  document.head.appendChild(s);
})();

/* Teacher side of the written exam layer: admin-only marking and authoring.
   Same additive pattern - a separate file, no change to any existing code.
   Teacher controls belong inside the grade pages, so this never loads on the
   public home page (it used to render the marking block under the homepage). */
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.querySelector("script[data-exam-marking]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-marking.js";
  s.defer = true;
  s.setAttribute("data-exam-marking", "1");
  document.head.appendChild(s);
})();

// Small site polish: the logout button is a secondary action, not a second primary CTA.
(function () {
  if (document.getElementById("ek-polish-style")) return;
  var st = document.createElement("style");
  st.id = "ek-polish-style";
  st.textContent = "#signout-button{background:transparent!important;color:var(--muted)!important;border:1px solid var(--edge)!important;box-shadow:none!important;font-weight:600!important}#signout-button:hover{color:var(--ink)!important;border-color:var(--cyan)!important;background:transparent!important}";
  document.head.appendChild(st);
})();
