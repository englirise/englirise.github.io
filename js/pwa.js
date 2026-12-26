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
  /* شريط التثبيت: شريط رفيع فوق الهيدر في مساره الطبيعي (مش عايم)، فمستحيل
     يغطّي محتوى ولا يركب على شريط التابات ولا على آخر الصفحة.
     بيظهر بس لما المتصفح يعلن إن التطبيق قابل للتثبيت (beforeinstallprompt)،
     وبيختفي لو التطبيق متثبت أصلًا. */
  if (!document.getElementById("pwa-tip-css")) {
    var st = document.createElement("style");
    st.id = "pwa-tip-css";
    st.textContent =
      "#pwa-tip{display:none;align-items:center;gap:10px;width:100%;box-sizing:border-box;" +
      "padding:8px 14px;background:var(--brand-50,#E7F6F8);color:var(--ink,#0E2130);" +
      "border-bottom:1px solid var(--edge,#DCE9EF);" +
      "font:600 12.5px/1.55 Cairo,Tahoma,system-ui,sans-serif;direction:rtl;text-align:start}" +
      "#pwa-tip.show{display:flex}" +
      "#pwa-tip #pwa-msg{order:1;flex:1 1 auto;min-width:0}" +
      "#pwa-tip button{flex:none;cursor:pointer;border:0;border-radius:999px;font:inherit}" +
      /* لينك «ازاي أثبته؟» بتحطه layers/ux1 جوه الشريط — بنرتّبه ونظبّطه هنا
         بدل ما يبان كلام ملزوق. */
      "#pwa-tip #pwa-howto{order:2;background:transparent!important;border:0!important;color:inherit!important;" +
      "opacity:.72;text-decoration:underline;text-underline-offset:3px;" +
      "font:600 11.5px/1.4 Cairo,Tahoma,system-ui,sans-serif!important;padding:4px 2px!important;white-space:nowrap}" +
      "#pwa-tip #pwa-install{order:3;background:#0A7C8C;color:#fff;font-weight:800;height:34px;padding:0 15px;white-space:nowrap}" +
      "#pwa-tip #pwa-close{order:4;background:transparent;color:inherit;opacity:.65;font-size:15px;padding:6px;line-height:1}" +
      "html[data-theme=dark] #pwa-tip{background:#0F2A38;border-bottom-color:#1B3448;color:#F2F7FB}" +
      "@media(max-width:430px){#pwa-tip{padding:6px 10px;gap:8px;font-size:12px}" +
      "#pwa-tip #pwa-msg{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
      "#pwa-tip #pwa-howto{display:none}" +
      "#pwa-tip #pwa-install{height:30px;padding:0 12px;font-size:12px}" +
      "#pwa-tip #pwa-close{padding:4px;font-size:14px}}";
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
  }
  /* مكانه أول الصفحة دايماً — لو الصفحة فيها ماركب قديم (login.html) بننقله
     فوق بدل ما يفضل مركون تحت. */
  try { if (document.body && document.body.firstChild !== tip) document.body.insertBefore(tip, document.body.firstChild); } catch (e) {}
  var msg = document.getElementById("pwa-msg"), btn = document.getElementById("pwa-install"), closeBtn = document.getElementById("pwa-close");

  /* نص الشريط وزراره من «نصوص الموقع» (pwa.install.msg / pwa.install.btn) ولو فاضيين بنرجع للنص الأصلي. */
  function tKey(k, fallback) {
    try { var v = window.engText && window.engText(k); if (v && String(v).trim()) return v; } catch (e) {}
    return fallback;
  }
  function installMsg() {
    var en = document.documentElement.lang === "en";
    /* على الموبايل الشريط بيبقى مزحوم لو النص طويل — بنستخدم سطر قصير. */
    var narrow = (window.innerWidth || 0) <= 430;
    if (narrow) return tKey("pwa.install.msg.short", en ? "Install the app on your phone" : "ثبّت التطبيق على موبايلك");
    return tKey("pwa.install.msg", en ? "Install Englirise on your phone and use it like an app" : "ثبّت Englirise على موبايلك كأنه تطبيق");
  }
  function installBtn() {
    var en = document.documentElement.lang === "en";
    return tKey("pwa.install.btn", en ? "Install" : "تثبيت التطبيق");
  }
  /* نصوص الموقع بتوصل بعد تحميل الصفحة، فبنحدّث نص الشريط لو كان ظاهر. */
  document.addEventListener("eng-text-ready", function () {
    try {
      if (!tip.classList.contains("show") || !deferred) return;
      msg.textContent = installMsg();
      btn.textContent = installBtn();
    } catch (e) {}
  });

  if (!msg || !btn || !closeBtn) return;
  /* لوحة التحكم أداة شغل — شريط التثبيت مالوش لازمة فيها. */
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
  function hideTip() { try { tip.classList.remove("show"); } catch (e) {} }
  function showTip() { if (closed()) return; try { tip.classList.add("show"); } catch (e) {} }
  closeBtn.addEventListener("click", function () { hideTip(); remember(); });

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    msg.textContent = installMsg();
    btn.textContent = installBtn();
    btn.hidden = false;
    showTip();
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

  /* خطوات التثبيت اليدوية حسب جهاز الطالب — بتظهر لما المتصفح مبيقدمش
     beforeinstallprompt (آيفون، أو متصفح مش بيدعمه). */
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
  /* مدخل «المزيد» جوه صفحة الكورس بينده الدالة دي في أي وقت. */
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
    return true;
  };
  /* آيفون/آيباد: مفيش beforeinstallprompt خالص، فبنوري خطوات المشاركة في نفس
     الشريط بدل ما نسيب المستخدم من غير أي طريق للتثبيت. */
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) && !window.MSStream;
  var isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (isIOS && isSafari && !closed()) {
    msg.textContent = manualSteps();
    btn.hidden = true;
    showTip();
  }
})();
