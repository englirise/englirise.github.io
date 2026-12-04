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
