/* حماية التسجيل والدخول من البوتات (hCaptcha أو Cloudflare Turnstile).
   المفاتيح مش في الكود: بتتحط في js/captcha-config.js (ملف صغير بيتغير لوحده).
   لو مفيش مفتاح، الملف ده مابيعمل حاجة خالص — الصفحة بتشتغل زي ما هي بالظبط. */
(function () {
  "use strict";
  var CFG = window.ENG_CAPTCHA || null;
  var ready = null;
  var widgetId = null;
  var slot = null;

  function provider() { return CFG && CFG.sitekey ? String(CFG.provider || "hcaptcha").toLowerCase() : ""; }
  function enabled() { return !!provider(); }

  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (document.querySelector('script[data-cap="' + src + '"]')) return resolve();
      var s = document.createElement("script");
      s.src = src;
      s.async = true;
      s.defer = true;
      s.setAttribute("data-cap", src);
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error("captcha_script")); };
      document.head.appendChild(s);
    });
  }

  /* الفورمين (دخول/تسجيل) كل واحد فيه مكان للودجت، بنرسم في الظاهر منهم. */
  function pickSlot() {
    var all = [].slice.call(document.querySelectorAll("[data-cap-slot]"));
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.offsetParent !== null && el.getBoundingClientRect().height >= 0) return el;
    }
    return all[0] || null;
  }
  function render() {
    slot = pickSlot();
    if (!slot) return Promise.resolve();
    if (ready && slot.getAttribute("data-cap-rendered") === "1") return ready;
    var p = provider();
    if (p === "turnstile") {
      ready = loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit").then(function () {
        return new Promise(function (res) {
          if (!window.turnstile) return res();
          widgetId = window.turnstile.render(slot, { sitekey: CFG.sitekey, theme: "light" });
          slot.setAttribute("data-cap-rendered", "1");
          res();
        });
      }).catch(function () {});
    } else {
      ready = loadScript("https://js.hcaptcha.com/1/api.js?render=explicit&onload=engCapReady").then(function () {
        return new Promise(function (res) {
          window.engCapReady = function () {
            if (!window.hcaptcha) return res();
            widgetId = window.hcaptcha.render(slot, { sitekey: CFG.sitekey, theme: "light" });
            slot.setAttribute("data-cap-rendered", "1");
            res();
          };
          if (window.hcaptcha) window.engCapReady();
        });
      }).catch(function () {});
    }
    return ready;
  }

  /* التوكن اللي بيتاخد قبل أي نداء تسجيل. بيرجع null لو مفيش حماية متظبطة. */
  window.engCaptchaToken = function () {
    if (!enabled()) return Promise.resolve(null);
    return render().then(function () {
      try {
        if (provider() === "turnstile" && window.turnstile && widgetId != null) return window.turnstile.getResponse(widgetId) || null;
        if (window.hcaptcha && widgetId != null) return window.hcaptcha.getResponse(widgetId) || null;
      } catch (e) {}
      return null;
    });
  };
  window.engCaptchaReset = function () {
    try {
      if (provider() === "turnstile" && window.turnstile && widgetId != null) window.turnstile.reset(widgetId);
      else if (window.hcaptcha && widgetId != null) window.hcaptcha.reset(widgetId);
    } catch (e) {}
  };
  window.engCaptchaOn = enabled;
  if (enabled()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
    else render();
  }
})();
