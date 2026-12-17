(function () {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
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
  if (!tip || !msg || !btn || !closeBtn) return;
  var KEY = "englirise_pwa_hint_closed", deferred = null;
  function closed() { try { return localStorage.getItem(KEY) === "1"; } catch (e) { return false; } }
  function remember() { try { localStorage.setItem(KEY, "1"); } catch (e) {} }
  function hideTip() { tip.classList.remove("show"); }
  closeBtn.addEventListener("click", function () { hideTip(); remember(); });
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
    var promptEvent = deferred;
    deferred = null;
    try {
      var choice = promptEvent.prompt();
      if (choice && typeof choice.then === "function") {
        choice.then(function () {
          return promptEvent.userChoice;
        }).then(function () {
          hideTip();
          remember();
        }).catch(function () {
          deferred = promptEvent;
        });
      } else {
        Promise.resolve(promptEvent.userChoice).then(function () {
          hideTip();
          remember();
        }).catch(function () {
          deferred = promptEvent;
        });
      }
    } catch (e) {
      deferred = promptEvent;
    }
  });
  window.addEventListener("appinstalled", function () { hideTip(); remember(); });
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) && !window.MSStream;
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isIOS && isSafari && !closed()) {
    msg.textContent = document.documentElement.lang === "en" ? "To install: tap Share, then Add to Home Screen" : "للتثبيت: دوس زرار المشاركة ثم «إضافة إلى الشاشة الرئيسية»";
    window.setTimeout(function () {
      if (!closed()) tip.classList.add("show");
    }, 2500);
  }
})();
