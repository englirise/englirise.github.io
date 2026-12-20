/* حماية التسجيل والدخول من البوتات (hCaptcha أو Cloudflare Turnstile).
   المفاتيح مش في الكود: بتتحط في js/captcha-config.js (ملف صغير بيتغير لوحده).
   لو مفيش مفتاح، الملف ده مابيعمل حاجة خالص — الصفحة بتشتغل زي ما هي بالظبط. */
(function () {
  "use strict";
  var CFG = window.ENG_CAPTCHA || null;
  var ready = null;
  var scriptError = false;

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
      s.onerror = function () { scriptError = true; reject(new Error("captcha_script")); };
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
  function capTheme() {
    var t = "";
    try { t = document.documentElement.getAttribute("data-theme") || ""; } catch (e) {}
    return t === "dark" ? "dark" : (t === "light" ? "light" : "auto");
  }
  function renderOpts() {
    var o = { sitekey: CFG.sitekey, theme: capTheme() };
    /* Turnstile بس: الودجت يفضل مخفي وبيظهر لو Cloudflare احتاج تفاعل فعلي.
       ده بيمنع إنه ياخد مساحة في الفورم وهو شغال في الخلفية. */
    if (provider() === "turnstile") o.appearance = "interaction-only";
    return o;
  }
  function renderOne(i) {
    var el = slots[i];
    if (!el) return;
    if (el.getAttribute("data-cap-rendered") === "1") return;
    try {
      if (provider() === "turnstile") {
        if (!window.turnstile) return;
        ids[i] = window.turnstile.render(el, renderOpts());
      } else {
        if (!window.hcaptcha) return;
        ids[i] = window.hcaptcha.render(el, renderOpts());
      }
      el.setAttribute("data-cap-rendered", "1");
    } catch (e) {}
  }
  /* السكربت بيتحمّل async، فممكن نكون بنعمل render قبل ما window.turnstile
     يوصل — قبل كده كنا بنستسلم ونبعت الدخول من غير توكن، والسيرفر يرفضه
     والطالب يستنى دورة إعادة محاولة كاملة. دلوقتي بنستنى المكتبة. */
  function whenLib() {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function tick() {
        var lib = provider() === "turnstile" ? window.turnstile : window.hcaptcha;
        if (lib) return res(lib);
        /* السكربت نفسه فشل (الشبكة أو حجب): مفيش فايدة نستنى */
        if (scriptError) return res(null);
        if (Date.now() - t0 > 8000) return res(null);
        setTimeout(tick, 100);
      })();
    });
  }
  function render() {
    slots = [].slice.call(document.querySelectorAll("[data-cap-slot]"));
    if (!slots.length) return Promise.resolve();
    var p = provider();
    if (p === "turnstile") {
      ready = loadScript("https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit")
        .then(whenLib)
        .then(function () { slots.forEach(function (_, i) { renderOne(i); }); })
        .catch(function () {});
    } else {
      ready = loadScript("https://js.hcaptcha.com/1/api.js?render=explicit&onload=engCapReady")
        .then(whenLib)
        .then(function () { slots.forEach(function (_, i) { renderOne(i); }); })
        .catch(function () {});
    }
    return ready;
  }

  /* التوكن اللي بيتاخد قبل أي نداء تسجيل. بيرجع null لو مفيش حماية متظبطة. */
  window.engCaptchaToken = function (opts) {
    if (!enabled()) return Promise.resolve(null);
    var waitMs = (opts && opts.waitMs) || 8000;
    return render().then(function () {
      var i = pickVisible();
      if (i < 0) return null;
      var lib = provider() === "turnstile" ? window.turnstile : window.hcaptcha;
      if (!lib) return null;
      /* لو الودجت لسه ما اتعملش (المكتبة وصلت متأخر) بنعمله دلوقتي */
      if (ids[i] == null) renderOne(i);
      if (ids[i] == null) return null;
      var id = ids[i];
      var t0 = Date.now();
      return new Promise(function (res) {
        (function tick() {
          var tok = null;
          try { tok = lib.getResponse(id); } catch (e) {}
          if (tok) return res(tok);
          if (Date.now() - t0 >= waitMs) return res(null);
          setTimeout(tick, 120);
        })();
      });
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
