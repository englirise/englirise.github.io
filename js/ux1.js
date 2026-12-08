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
    bar.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:99999;max-width:94vw;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;background:#0A1622;color:#F2F7FB;border:1px solid #12C8DC;border-radius:14px;padding:10px 14px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 14px/1.5 Cairo,system-ui,sans-serif";
    var msg = document.createElement("span");
    var inExam = !!document.querySelector(".exam-form");
    msg.textContent = en() ? "A new version is ready" + (inExam ? " (your exam answers are saved)" : "") : "ÙÙÙ ØªØ­Ø¯ÙØ« Ø¬Ø¯ÙØ¯ ÙÙÙÙØµØ© â¨" + (inExam ? " (Ø¥Ø¬Ø§Ø¨Ø§ØªÙ ÙØ­ÙÙØ¸Ø©)" : "");
    var go = document.createElement("button");
    go.type = "button";
    go.textContent = en() ? "Update now" : "Ø­Ø¯ÙØ« Ø¯ÙÙÙØªÙ";
    go.style.cssText = "background:#12C8DC;color:#04121C;border:0;border-radius:10px;padding:7px 14px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
    go.addEventListener("click", function () { location.reload(); });
    var later = document.createElement("button");
    later.type = "button";
    later.textContent = en() ? "Later" : "Ø¨Ø¹Ø¯ÙÙ";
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

// Install guide: small "Ø§Ø²Ø§Ù Ø£Ø«Ø¨ØªÙØ" link inside the existing install tip (home page only).
(function () {
  function init() {
    var tip = document.getElementById("pwa-tip");
    if (!tip || document.getElementById("pwa-howto")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "pwa-howto";
    b.textContent = "Ø§Ø²Ø§Ù Ø£Ø«Ø¨ØªÙØ";
    b.style.cssText = "background:transparent;color:#12C8DC;border:0;text-decoration:underline;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer;padding:4px 8px";
    b.addEventListener("click", function () {
      if (document.getElementById("pwa-guide")) return;
      var d = document.createElement("div");
      d.id = "pwa-guide"; d.setAttribute("role", "dialog"); d.setAttribute("aria-label", "Ø·Ø±ÙÙØ© ØªØ«Ø¨ÙØª Ø§ÙÙÙØµØ©"); d.dir = "rtl";
      d.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px";
      var c = document.createElement("div");
      c.style.cssText = "background:#0B1A28;color:#EAF4FA;border:1px solid #12C8DC;border-radius:16px;max-width:420px;width:100%;padding:18px;font:500 15px/1.8 Cairo,system-ui,sans-serif";
      var steps = [
        ["ð± Ø£ÙØ¯Ø±ÙÙØ¯ (Chrome)", "Ø¯ÙØ³ Ø¹ÙÙ Ø§ÙÙÙØ· Ø§ÙØªÙØ§ØªØ© â® ÙÙÙØ ÙØ¨Ø¹Ø¯ÙÙ Â«ØªØ«Ø¨ÙØª Ø§ÙØªØ·Ø¨ÙÙÂ» Ø£Ù Â«Ø¥Ø¶Ø§ÙØ© Ø¥ÙÙ Ø§ÙØ´Ø§Ø´Ø© Ø§ÙØ±Ø¦ÙØ³ÙØ©Â»."],
        ["ð Ø¢ÙÙÙÙ (Safari Ø¨Ø³)", "Ø§ÙØªØ­ Ø§ÙÙÙÙØ¹ ÙÙ SafariØ Ø¯ÙØ³ Ø¹ÙÙ Ø²Ø±Ø§Ø± Ø§ÙÙØ´Ø§Ø±ÙØ© â¬Ø ÙØ¨Ø¹Ø¯ÙÙ Â«Ø¥Ø¶Ø§ÙØ© Ø¥ÙÙ Ø§ÙØ´Ø§Ø´Ø© Ø§ÙØ±Ø¦ÙØ³ÙØ©Â»."],
        ["â Ø¨Ø¹Ø¯ ÙØ¯Ù", "ÙØªÙØ§ÙÙ Ø£ÙÙÙÙØ© EK Ø¹ÙÙ ÙÙØ¨Ø§ÙÙÙ ÙØªÙØªØ­ Ø§ÙÙÙØµØ© Ø²Ù Ø£Ù ØªØ·Ø¨ÙÙ."]
      ];
      steps.forEach(function (x) {
        var h = document.createElement("div"); h.style.cssText = "font-weight:800;margin-top:8px"; h.textContent = x[0];
        var t = document.createElement("div"); t.textContent = x[1];
        c.append(h, t);
      });
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "ØªÙØ§Ù";
      x.style.cssText = "margin-top:14px;background:#12C8DC;color:#04121C;border:0;border-radius:10px;padding:8px 18px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
      x.addEventListener("click", function () { d.remove(); });
      d.addEventListener("click", function (e) { if (e.target === d) d.remove(); });
      c.appendChild(x); d.appendChild(c); document.body.appendChild(d);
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
   Same additive pattern - a separate file, no change to any existing code. */
(function () {
  if (document.querySelector("script[data-exam-marking]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-marking.js";
  s.defer = true;
  s.setAttribute("data-exam-marking", "1");
  document.head.appendChild(s);
})();
