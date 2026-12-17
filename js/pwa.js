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
  /* الشريط بيتعمل من الكود لو مش موجود في الصفحة. الصفحة الرئيسية (اللي
     الطالب بيوصل عليها) مكانش فيها الماركب، فالكود كان بيخرج من هنا وماكانش
     بيسجّل أي حاجة — يعني زرار التثبيت عمره ما ظهر. */
  var tip = document.getElementById("pwa-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "pwa-tip";
    tip.setAttribute("role", "region");
    tip.setAttribute("aria-label", "تثبيت التطبيق");
    tip.setAttribute("aria-live", "polite");
    tip.setAttribute("dir", "rtl");
    tip.innerHTML = '<span id="pwa-msg"></span><button type="button" id="pwa-install" hidden>تثبيت</button><button type="button" id="pwa-close" aria-label="إغلاق">\u2715</button>';
    document.body.appendChild(tip);
  }
  var msg = document.getElementById("pwa-msg"), btn = document.getElementById("pwa-install"), closeBtn = document.getElementById("pwa-close");
  if (!msg || !btn || !closeBtn) return;
  /* القفل بيخلص بعد أسبوعين — عشان لو الطالب قفل الشريط ثم شال التطبيق
     ونسي، يرجع يشوفه تاني بدل ما يختفي للأبد. */
  var KEY = "englirise_pwa_hint_closed", TTL = 14 * 24 * 60 * 60 * 1000, deferred = null;
  function closed() {
    try {
      var v = localStorage.getItem(KEY);
      if (!v) return false;
      if (v === "1") return true;
      return (Date.now() - Number(v)) < TTL;
    } catch (e) { return false; }
  }
  function remember() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  function hideTip() { tip.classList.remove("show"); }
  closeBtn.addEventListener("click", function () { hideTip(); remember(); });
  /* بنقيس طول الشريط الفعلي ونحطه في متغير على الصفحة، عشان البادنج تحت
     يبقى بطوله بالظبط (وزرار واتساب يفضل فوقه) مهما كان الخط أو المقاس. */
  function markHeight() {
    var h = Math.round(tip.getBoundingClientRect().height || 0);
    if (h) document.documentElement.style.setProperty("--pwa-tip-h", h + "px");
  }
  window.addEventListener("resize", function () { if (tip.classList.contains("show")) markHeight(); });
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (closed()) return;
    msg.textContent = document.documentElement.lang === "en" ? "Install Englirise on your phone and use it like an app" : "ثبّت Englirise على موبايلك كأنه تطبيق";
    btn.hidden = false;
    tip.classList.add("show");
    markHeight();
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
      if (!closed()) { tip.classList.add("show"); markHeight(); }
    }, 2500);
  }
})();
