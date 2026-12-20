/* حماية التسجيل والدخول من البوتات (hCaptcha أو Cloudflare Turnstile).
   المفاتيح مش في الكود: بتتحط في js/captcha-config.js (ملف صغير بيتغير لوحده).
   لو مفيش مفتاح، الملف ده مابيعمل حاجة خالص — الصفحة بتشتغل زي ما هي بالظبط. */
(function () {
  "use strict";
  var CFG = window.ENG_CAPTCHA || null;
  var ready = null;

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

  /* الفورمين (دخول/تسجيل) كل واحد فيه مكان للودجت، وكل مكان بياخد ودجت لوحده:
     اللوجن والتسجيل مش ظاهرين في نفس الوقت، فودجت واحد مش كفاية — التوكن بتاع
     الفورم المخفي مش بيتحسب، والتسجيل كان بيتبعت من غير توكن. */
  var slots = [];
  var ids = [];
  function pickVisible() {
    for (var i = 0; i < slots.length; i++) {
      var el = slots[i];
      if (el && el.offsetParent !== null) return i;
    }
    return slots.length ? 0 : -1;
  }
  function renderOne(i) {
    var el = slots[i];
    if (!el) return;
    if (el.getAttribute("data-cap-rendered") === "1") return;
    try {
      if (provider() === "turnstile") {
        if (!window.turnstile) return;
        ids[i] = window.turnstile.render(el, { sitekey: CFG.sitekey, theme: "light" });
      } else {
        if (!window.hcaptcha) return;
        ids[i] = window.hcaptcha.render(el, { sitekey: CFG.sitekey, theme: "light" });
      }
      el.setAttribute("data-cap-rendered", "1");
    } catch (e) {}
  }
  function render() {
    slots = [].slice.call(document.querySelectorAll("[data-cap-slot]"));
    if (!slots.length) return Promise.resolve();
    var p = provider();
    if (p === "turnstile") {
      ready = loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit").then(function () {
        slots.forEach(function (_, i) { renderOne(i); });
      }).catch(function () {});
    } else {
      ready = loadScript("https://js.hcaptcha.com/1/api.js?render=explicit&onload=engCapReady").then(function () {
        return new Promise(function (res) {
          window.engCapReady = function () {
            slots.forEach(function (_, i) { renderOne(i); });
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
      var i = pickVisible();
      if (i < 0) return null;
      try {
        var lib = provider() === "turnstile" ? window.turnstile : window.hcaptcha;
        if (lib && ids[i] != null) return lib.getResponse(ids[i]) || null;
      } catch (e) {}
      return null;
    });
  };
  window.engCaptchaReset = function () {
    try {
      var lib = provider() === "turnstile" ? window.turnstile : window.hcaptcha;
      var i = pickVisible();
      if (lib && i >= 0 && ids[i] != null) lib.reset(ids[i]);
    } catch (e) {}
  };
  window.engCaptchaOn = enabled;
  if (enabled()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
    else render();
  }
})();
