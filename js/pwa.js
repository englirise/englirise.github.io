(function () {
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" })
        .then(function (reg) { if (reg && reg.update) return reg.update(); })
        .catch(function () {});
    });
    /* لما نسخة جديدة من الـservice worker تاخد مكان القديمة، الصفحة المفتوحة
       بتفضل شايلة الـHTML والـCSS القديمين لحد ما تتعمل reload. عشان كده أي حد
       فاتح الموقع من قبل النشر كان بيفضل شايف نسخة قديمة (زي سعر قديم).
       بنعمل reload مرة واحدة بس، وبنحط علامة عشان ما يبقاش فيه لوب. */
    try {
      var hadController = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", function () {
        if (!hadController) { hadController = true; return; }
        try { if (sessionStorage.getItem("ek-sw-reload") === "1") return; sessionStorage.setItem("ek-sw-reload", "1"); } catch (e) {}
        location.reload();
      });
      /* بعد ما الصفحة تفتح بالنسخة الجديدة، بنشيل العلامة عشان التحديث اللي بعده يشتغل. */
      setTimeout(function () { try { sessionStorage.removeItem("ek-sw-reload"); } catch (e) {} }, 4000);
    } catch (e) {}
  }
  var standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) return;
  /* الشريط بيتعمل من الكود لو مش موجود في الصفحة. الصفحة الرئيسية (اللي
     الطالب بيوصل عليها) مكانش فيها الماركب، فالكود كان بيخرج من هنا وماكانش
     بيسجّل أي حاجة — يعني زرار التثبيت عمره ما ظهر. */
  /* ستايل الشريط بيتحقن من هنا، عشان الصفحات اللي مش بتحمّل css/styles.css
     (زي التحقق من الشهادة و404 وعدم الاتصال) مايظهرش فيها زرار إغلاق عايم. */
  if (!document.getElementById("pwa-tip-css")) {
    var st = document.createElement("style");
    st.id = "pwa-tip-css";
    st.textContent = "#pwa-tip{position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);z-index:60;max-width:460px;margin:0 auto;display:none;align-items:center;gap:10px;background:var(--panel,var(--ds-card,#fff));color:var(--ink,var(--ds-ink,#0E2130));border:1px solid var(--edge,var(--ds-line,#E4EDF2));border-radius:18px;padding:10px 14px;box-shadow:0 12px 30px rgba(12,27,43,.14);font-size:14px;line-height:1.6;font-family:inherit}#pwa-tip.show{display:flex}#pwa-tip span{flex:1}#pwa-tip button{font:inherit;cursor:pointer;border:0;border-radius:12px;padding:8px 14px}#pwa-tip #pwa-install{background:var(--brand-600,#0A93A6);color:#fff;font-weight:700}#pwa-tip #pwa-close{background:transparent;color:inherit;font-size:16px;padding:6px 10px}body.ek-has-tabs #pwa-tip{bottom:calc(env(safe-area-inset-bottom,0px) + 84px)}body.ek-has-tabs.pwa-tip-open{padding-bottom:calc(var(--ek-tab-pad,76px) + 104px)}";
    document.head.appendChild(st);
  }
  var tip = document.getElementById("pwa-tip");
  if (!tip) {
    tip = document.createElement("div");
    tip.id = "pwa-tip";
    tip.setAttribute("role", "region");
    tip.setAttribute("aria-label", "تثبيت التطبيق");
    tip.setAttribute("aria-live", "polite");
    tip.setAttribute("dir", "rtl");
    tip.innerHTML = '<span id="pwa-msg"></span><button type="button" id="pwa-install" hidden></button><button type="button" id="pwa-close" aria-label="إغلاق">\u2715</button>';
    document.body.appendChild(tip);
  }
  var msg = document.getElementById("pwa-msg"), btn = document.getElementById("pwa-install"), closeBtn = document.getElementById("pwa-close");

  /* نص الشريط وزراره من «نصوص الموقع» (pwa.install.msg / pwa.install.btn) ولو فاضيين بنرجع للنص الأصلي. */
  function tKey(k, fallback) {
    try { var v = window.engText && window.engText(k); if (v && String(v).trim()) return v; } catch (e) {}
    return fallback;
  }
  function installMsg() {
    var en = document.documentElement.lang === "en";
    return tKey("pwa.install.msg", en ? "Install Englirise on your phone and use it like an app" : "ثبّت Englirise على موبايلك كأنه تطبيق");
  }
  function installBtn() {
    var en = document.documentElement.lang === "en";
    return tKey("pwa.install.btn", en ? "Install" : "تثبيت");
  }
  /* نصوص الموقع بتوصل بعد تحميل الصفحة، فبنحدّث نص الشريط لو كان ظاهر. */
  document.addEventListener("eng-text-ready", function () {
    try {
      if (!tip.classList.contains("show")) return;
      msg.textContent = installMsg();
      btn.textContent = installBtn();
    } catch (e) {}
  });

  if (!msg || !btn || !closeBtn) return;
  /* لوحة التحكم أداة شغل على الديسكتوب/الموبايل — شريط التثبيت بيغطي القوايم
     فيها، فمش بنعرضه هناك خالص. */
  if (/admin\.html$/.test(location.pathname)) return;
  /* القفل بيخلص بعد يومين — عشان لو الطالب قفل الشريط ثم شال التطبيق ونسي،
     يرجع يشوفه تاني بسرعة بدل ما يختفي أسبوعين. */
  var KEY = "englirise_pwa_hint_closed", TTL = 2 * 24 * 60 * 60 * 1000, deferred = null;
  function closed() {
    try {
      var v = localStorage.getItem(KEY);
      if (!v) return false;
      if (v === "1") return true;
      return (Date.now() - Number(v)) < TTL;
    } catch (e) { return false; }
  }
  function remember() { try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {} }
  function hideTip() {
    tip.classList.remove("show");
    try { document.body.classList.remove("pwa-tip-open"); } catch (e) {}
    try { document.body.style.paddingBottom = ""; } catch (e) {}
  }
  closeBtn.addEventListener("click", function () { hideTip(); remember(); });
  /* بنقيس طول الشريط الفعلي ونحطه في متغير على الصفحة، عشان البادنج تحت
     يبقى بطوله بالظبط (وزرار واتساب يفضل فوقه) مهما كان الخط أو المقاس. */
  function markHeight() {
    var h = Math.round(tip.getBoundingClientRect().height || 0);
    if (!h) return;
    document.documentElement.style.setProperty("--pwa-tip-h", h + "px");
    try { document.body.classList.add("pwa-tip-open"); } catch (e) {}
    /* صفحات ليها ستايلها الخاص مش بتحمّل styles.css، فبنحجز المساحة هنا
       عشان الشريط ما يغطّيش آخر الصفحة (الفوتر) ولا زرار واتساب. */
    /* الصفحات اللي فيها شريط تنقّل سفلي بتاخد المساحة من الـCSS (فوق الشريط)،
       عشان الشريط ما يغطّيش آخر الصفحة ولا يركب على التنقّل. */
    /* في الصفحات اللي فيها شريط تنقّل سفلي بنحجز مساحة الشريط + الشريط نفسه
       (الـinline بيكسب أي قاعدة في styles.css أو bottom-nav.js). */
    var navPad = document.body.classList.contains("ek-has-tabs")
      ? (parseInt(getComputedStyle(document.documentElement).getPropertyValue("--ek-tab-pad"), 10) || 76)
      : 0;
    try { document.body.style.paddingBottom = (h + navPad + 20) + "px"; } catch (e) {}
  }
  /* الشريط بيقعد شوية وبعدين يقفل لوحده، عشان ما يغطّيش محتوى الصفحة طول الوقت. */
  var autoHideTimer = null;
  function autoHide() {
    try { if (autoHideTimer) clearTimeout(autoHideTimer); } catch (e) {}
    autoHideTimer = setTimeout(function () {
      tip.classList.remove("show");
      document.body.classList.remove("pwa-tip-open");
      try { document.body.style.paddingBottom = ""; } catch (e) {}
    }, 12000);
  }
  window.addEventListener("resize", function () { if (tip.classList.contains("show")) markHeight(); });
  /* الشريط مش بيظهر أول ما الصفحة تفتح (كان بيغطي أول جزء من المحتوى)؛
     بيستنى أول تمرير أو 6 ثواني، أيهما أسرع. */
  var tipArmed = false;
  function armTip() {
    if (tipArmed) return;
    tipArmed = true;
    var shown = false;
    var timer = setTimeout(showTip, 6000);
    function showTip() {
      if (shown) return;
      shown = true;
      try { clearTimeout(timer); } catch (e) {}
      window.removeEventListener("scroll", showTip);
      if (closed()) return;
      tip.classList.add("show");
      autoHide();
      markHeight();
    }
    window.addEventListener("scroll", showTip, { passive: true });
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    if (closed()) return;
    msg.textContent = installMsg();
    btn.textContent = installBtn();
    btn.hidden = false;
    armTip();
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
  /* مدخل ثابت في «المزيد»: بيفتح الشريط في أي وقت حتى لو الطالب قفله قبل كده
     أو قفل التطبيق ونسي، ومش بيتأثر بقفل اليومين. */
  /* خطوات التثبيت اليدوية حسب جهاز الطالب — بتظهر لما المتصفح مبيقدمش
     beforeinstallprompt (آيفون، أو التطبيق متثبت خلاص، أو متصفح مش بيدعمه). */
  function manualSteps() {
    var ua = navigator.userAgent || "";
    var en = document.documentElement.lang === "en";
    var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|Chrome|Chromium/.test(ua);
    if (isIOS) {
      return en ? "To install on iPhone: tap Share (the square with an arrow), then \u201cAdd to Home Screen\u201d."
                : "للتثبيت على الآيفون: دوس زرار المشاركة (المربع اللي فيه سهم) ثم «إضافة إلى الشاشة الرئيسية».";
    }
    /* Brave مبيدعمش beforeinstallprompt في أغلب المواقع، وطريق التثبيت عنده
       مختلف: القائمة ← Save and share ← Install page as app. */
    var isBrave = !!(navigator.brave && navigator.brave.isBrave);
    if (isBrave) {
      return en ? "To install in Brave: open the menu (\u22ee), choose \u201cSave and share\u201d, then \u201cInstall page as app\u201d."
                : "للتثبيت في Brave: افتح القائمة (⋮) واختار «Save and share» (حفظ ومشاركة) ثم «Install page as app» (تثبيت الصفحة كتطبيق).";
    }
    if (isAndroid) {
      return en ? "To install on Android: open the browser menu (\u22ee) and choose \u201cInstall app\u201d or \u201cAdd to Home screen\u201d."
                : "للتثبيت على أندرويد: افتح قائمة المتصفح (⋮) واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».";
    }
    if (isSafari) {
      return en ? "On Safari: open the Share menu and choose \u201cAdd to Dock\u201d or \u201cAdd to Home Screen\u201d."
                : "على سفاري: افتح قائمة المشاركة واختار «إضافة إلى الـDock» أو «إضافة إلى الشاشة الرئيسية».";
    }
    return en ? "To install: click the install icon in the address bar, or open the browser menu and choose \u201cInstall Englirise\u201d."
              : "للتثبيت: دوس أيقونة التثبيت في شريط العنوان، أو افتح قائمة المتصفح واختار «تثبيت Englirise».";
  }
  window.engShowInstallTip = function () {
    if (deferred) {
      msg.textContent = installMsg();
      btn.textContent = installBtn();
    btn.hidden = false;
    } else {
      var standaloneNow = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
      msg.textContent = standaloneNow
        ? (document.documentElement.lang === "en"
            ? "Englirise is already installed on this device — open it from its icon on your home screen."
            : "Englirise متثبت على الجهاز ده بالفعل — افتحه من الأيقونة اللي على شاشتك الرئيسية.")
        : manualSteps();
      btn.hidden = true;
    }
    tip.classList.add("show");
    markHeight();
    return true;
  };
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) && !window.MSStream;
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isIOS && isSafari && !closed()) {
    msg.textContent = document.documentElement.lang === "en" ? "To install: tap Share, then Add to Home Screen" : "للتثبيت: دوس زرار المشاركة ثم «إضافة إلى الشاشة الرئيسية»";
    window.setTimeout(function () {
      if (!closed()) { tip.classList.add("show"); autoHide(); markHeight(); }
    }, 2500);
  }
})();
