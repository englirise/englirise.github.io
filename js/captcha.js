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
    /* الودجت ظاهر دايمًا. كان «interaction-only» (مخفي لحد ما Cloudflare يطلب
       تفاعل)، وده كان بيخلي الطالب في نص شاشة «بنتأكد إنك مش روبوت» من غير أي
       حاجة يضغطها وهو مستني توكن مش جاي. لما يكون ظاهر: لو Cloudflare حلّها
       لوحده مش هيبان، ولو احتاج ضغطة الطالب بيشوف المربع ويضغطه. */
    if (provider() === "turnstile") { o.appearance = "always"; o.size = "flexible"; }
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
        .then(function () { slots.forEach(function (_, i) { renderOne(i); }); warmStart(); })
        .catch(function () {});
    } else {
      ready = loadScript("https://js.hcaptcha.com/1/api.js?render=explicit&onload=engCapReady")
        .then(whenLib)
        .then(function () { slots.forEach(function (_, i) { renderOne(i); }); warmStart(); })
        .catch(function () {});
    }
    return ready;
  }

  /* ------------------------------------------------------------------
     التوكن الجاهز (warm token).

     Turnstile بياخد وقت لحد ما يحل نفسه: اتقاس ١٨٫٨ ثانية على خط بطيء.
     الصفحة كانت بتستنى ٨ ثواني بس لحظة الضغط على «دخول»، وبعدها تبعت الطلب
     من غير توكن — والسيرفر بيرفضه (captcha)، فالدخول بيفشل كذا مرة ورا بعض
     والطالب يشوف «تحقق الأمان خلص صلاحيته». الحل: التحقق يبدأ أول ما الصفحة
     تفتح، والتوكن يبقى جاهز قبل ما الطالب يكتب رقمه وكلمة سره.
     توكن Turnstile بيخلص بعد ٥ دقايق، فبنعمله reset قبل ما يقرب يخلص عشان
     ما نبعتهوش منتهي.
  ------------------------------------------------------------------ */
  var TOKEN_LIFE = 240000; /* أقل من ٣٠٠ ثانية (صلاحية توكن Turnstile) */
  var warm = { tok: null, at: 0, slot: -1, timer: null };

  function libNow() { return provider() === "turnstile" ? window.turnstile : window.hcaptcha; }
  function tokenOf(i) {
    var lib = libNow();
    if (!lib || i == null || ids[i] == null) return null;
    try { return lib.getResponse(ids[i]) || null; } catch (e) { return null; }
  }
  function remember(i, tok) {
    if (!tok) return;
    if (tok !== warm.tok) { warm.tok = tok; warm.at = Date.now(); warm.slot = i; }
  }
  /* بيراقب التوكن في الخلفية: بيسجّل وقت ظهوره، ولو قرب يخلص بيطلبه من جديد. */
  function warmStart() {
    if (warm.timer || !enabled()) return;
    warm.timer = setInterval(function () {
      var i = pickVisible();
      if (i < 0) return;
      var tok = tokenOf(i);
      if (!tok) { warm.tok = null; warm.at = 0; return; }
      if (tok === warm.tok) {
        if (Date.now() - warm.at > TOKEN_LIFE) {
          try { libNow().reset(ids[i]); } catch (e) {}
          warm.tok = null; warm.at = 0;
        }
        return;
      }
      remember(i, tok);
    }, 700);
  }
  window.engCaptchaWarm = function () { if (enabled()) render().then(warmStart); };

  /* التوكن اللي بيتاخد قبل أي نداء تسجيل. بيرجع null لو مفيش حماية متظبطة. */
  window.engCaptchaToken = function (opts) {
    if (!enabled()) return Promise.resolve(null);
    var waitMs = (opts && opts.waitMs) || 8000;
    return render().then(function () {
      var i = pickVisible();
      if (i < 0) return null;
      var lib = libNow();
      if (!lib) return null;
      /* لو الودجت لسه ما اتعملش (المكتبة وصلت متأخر) بنعمله دلوقتي */
      if (ids[i] == null) renderOne(i);
      if (ids[i] == null) return null;
      /* توكن جاهز وطازج من التحضير اللي بدأ مع فتح الصفحة؟ رجّعه على طول */
      var ready = tokenOf(i);
      if (ready && ready === warm.tok && warm.slot === i && Date.now() - warm.at < TOKEN_LIFE) return ready;
      var t0 = Date.now();
      return new Promise(function (res) {
        (function tick() {
          var tok = tokenOf(i);
          if (tok) { remember(i, tok); return res(tok); }
          if (Date.now() - t0 >= waitMs) return res(null);
          setTimeout(tick, 150);
        })();
      });
    });
  };
  window.engCaptchaReset = function () {
    warm.tok = null; warm.at = 0;
    try {
      var lib = libNow();
      var i = pickVisible();
      if (lib && i >= 0 && ids[i] != null) lib.reset(ids[i]);
    } catch (e) {}
  };
  if (enabled()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render);
    else render();
  }
})();
