(function () {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
        .then(function (reg) { if (reg && reg.update) return reg.update(); })
        .catch(function () {});
    });
  }
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) return;
  var tip = document.getElementById("pwa-tip"), msg = document.getElementById("pwa-msg");
  var btn = document.getElementById("pwa-install"), closeBtn = document.getElementById("pwa-close");
  var KEY = "englirise_pwa_hint_closed", deferred = null;
  function closed() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function remember() { try { localStorage.setItem(KEY, "1"); } catch (e) {} }
  closeBtn.addEventListener("click", function () { tip.classList.remove("show"); remember(); });
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (closed()) return;
    msg.textContent = document.documentElement.lang === "en" ? "Install Englirise on your phone and use it like an app" : "ثبّت Englirise على موبايلك كأنه تطبيق";
    btn.hidden = false;
    tip.classList.add("show");
  });
  btn.addEventListener("click", function () {
    if (!deferred) return;
    deferred.prompt();
    deferred.userChoice.then(function () { deferred = null; tip.classList.remove("show"); remember(); });
  });
  window.addEventListener("appinstalled", function () { tip.classList.remove("show"); remember(); });
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) && !window.MSStream;
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isIOS && isSafari && !closed()) {
    msg.textContent = document.documentElement.lang === "en" ? "To install: tap Share, then Add to Home Screen" : "للتثبيت: دوس زرار المشاركة ثم «إضافة إلى الشاشة الرئيسية»";
    setTimeout(function () { tip.classList.add("show"); }, 2500);
  }
})();
