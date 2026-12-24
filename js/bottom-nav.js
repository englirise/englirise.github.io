/* Englirise: شريط التابات اللي تحت في صفحة الطالب.
   أربع تابات زي اللي في More English: الترتيب، الباقات، كورساتي، ملف الطالب.
   كل تاب لينك لصفحة موجودة أصلًا، فالتنقل بيتسجّل في الهيستوري والرجوع بيرجّع
   للتاب اللي قبله.

   - بيظهر للطالب المسجّل بس؛ الزائر مش بيشوفه.
   - ثابت تحت على الموبايل، وعلى الديسكتوب بيقف في النص فوق الحرف (dock) عشان
     ما يغطّيش محتوى الصفحة العريض.
   - الصفحة بتاخد مساحة تحته بتتقاس من ارتفاعه الفعلي، وأي عنصر عايم تحت
     (واتساب، أدوات الصف، تنبيه التحميل) بيتزحزح فوقه.

   قراءة وعرض بس: مابيكتبش أي بيانات ومابيبعتش أي حاجة. */
(function () {
  "use strict";
  if (window.__ekTabs) return;
  window.__ekTabs = true;

  /* الترتيب هنا هو ترتيب الـ DOM: أول عنصر بيقف على اليمين في صفحة RTL،
     فالنتيجة على الشاشة من الشمال: الترتيب، الباقات، كورساتي، ملف الطالب. */
  var TABS = [
    { key: "profile", label: "ملف الطالب", textKey: "nav.tab.profile", href: "profile.html", icon: "M12 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7M5 20a7 7 0 0 1 14 0" },
    { key: "courses", label: "كورساتي", textKey: "nav.tab.courses", href: "course.html", icon: "M5 4.5h8.5A3.5 3.5 0 0 1 17 8v12H8.5A3.5 3.5 0 0 1 5 16.5zM17 8h2v12h-2" },
    { key: "plans", label: "الباقات", textKey: "nav.tab.plans", href: "pricing.html", icon: "M4 8.5 8.5 4h7L20 8.5V20H4zM8.5 4v4.5h7V4M9.5 14h5" },
    { key: "rank", label: "الترتيب", textKey: "nav.tab.rank", href: "course.html#tab-rank", icon: "M4 20h4v-6H4zM10 20h4V7h-4zM16 20h4v-9h-4z" },
    { key: "extras", label: "إضافات", textKey: "nav.tab.extras", href: "extras.html", icon: "M12 3.5v4M12 16.5v4M3.5 12h4M16.5 12h4M6.5 6.5l2.8 2.8M14.7 14.7l2.8 2.8M17.5 6.5l-2.8 2.8M9.3 14.7l-2.8 2.8" },
    { key: "search", label: "بحث", textKey: "nav.tab.search", href: "search.html", icon: "M10.5 4a6.5 6.5 0 1 1-4.6 11.1l-3.2 3.2 1.4 1.4 3.2-3.2A6.5 6.5 0 0 1 10.5 4m0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9" }
  ];

  var CSS =
    ".ek-tabs{--ek-accent:var(--brand-500);--ek-bg:rgba(10,22,34,.97);--ek-line:var(--navy-700);--ek-ink:#F2F7FB;--ek-muted:#9BB0C2;" +
    "position:fixed;inset-inline:0;bottom:0;z-index:80;display:flex;align-items:stretch;gap:2px;" +
    "padding:6px max(6px,env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left));" +
    "background:var(--ek-bg);border-top:1px solid var(--ek-line);box-shadow:0 -8px 24px rgba(0,0,0,.28);" +
    "font-family:Cairo,Tahoma,\"Segoe UI\",sans-serif;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}" +
    ".ek-tabs[data-tone=light]{--ek-accent:var(--brand-600);--ek-bg:rgba(255,255,255,.98);--ek-line:#C6DAE7;--ek-ink:#0B1A28;--ek-muted:#5B7183;box-shadow:0 -8px 24px rgba(11,26,40,.14)}" +
    ".ek-tab{position:relative;flex:1 1 0;min-width:0;min-height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
    "gap:3px;padding:6px 2px;border-radius:12px;color:var(--ek-muted);text-decoration:none;font-size:11.5px;line-height:1.2;font-weight:600;" +
    "-webkit-tap-highlight-color:transparent;transition:color .15s ease,background .15s ease}" +
    ".ek-tab svg{width:23px;height:23px;display:block;stroke:currentColor;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}" +
    ".ek-tab.is-on{color:var(--ek-accent)}" +
    ".ek-tab.is-on::before{content:\"\";position:absolute;top:-6px;inset-inline:24%;height:3px;border-radius:0 0 3px 3px;background:var(--ek-accent)}" +
    ".ek-tab:active{transform:scale(.97)}" +
    ".ek-tab:focus-visible{outline:2px solid var(--ek-accent);outline-offset:-2px}" +
    "body.ek-has-tabs{padding-bottom:var(--ek-tab-pad,76px)}" +
    "html.ek-has-tabs{scroll-padding-bottom:var(--ek-tab-pad,76px)}" +
    "body.ek-has-tabs #wa-float,body.ek-has-tabs #route-pill,body.ek-has-tabs .ag-fab,body.ek-has-tabs #ds-toggle{bottom:calc(var(--ek-tab-pad,76px) + 10px)!important}" +
    "body.ek-has-tabs #pwa-tip{bottom:calc(var(--ek-tab-pad,76px) + 6px)}" +
    "@media(min-width:900px){.ek-tabs{left:50%;right:auto;inset-inline:auto;transform:translateX(-50%);bottom:16px;" +
    "width:min(520px,calc(100vw - 32px));border:1px solid var(--ek-line);border-radius:18px;padding:8px;box-shadow:0 14px 34px rgba(0,0,0,.34)}"+
    ".ek-tabs[data-tone=light]{box-shadow:0 14px 34px rgba(11,26,40,.16)}" +
    ".ek-tab{flex-direction:row;gap:8px;min-height:44px;font-size:13.5px;padding:8px 10px}" +
    ".ek-tab svg{width:20px;height:20px}" +
    ".ek-tab.is-on{background:rgba(18,200,220,.14)}" +
    ".ek-tabs[data-tone=light] .ek-tab.is-on{background:rgba(10,147,166,.12)}"+
    ".ek-tabs[data-tone=light]{box-shadow:0 -8px 24px rgba(11,26,40,.16)}" +
    ".ek-tab.is-on::before{display:none}}\n"+
    /* على الديسكتوب الشريط العايم ده كان بيقف فوق آخر كارت من المحتوى. الهيدر
       فيه التنقل خلاص، فبيتشال على الشاشات الكبيرة. */
    "@media(min-width:900px){.ek-tabs{display:none!important}body.ek-has-tabs{padding-bottom:0!important}}";

  function hasSession() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf("-auth-token") < 0) continue;
        var v = JSON.parse(localStorage.getItem(k) || "null");
        if (v && v.access_token) return true;
      }
    } catch (e) {}
    return false;
  }

  function currentKey() {
    var path = (location.pathname || "").toLowerCase();
    var file = path.substring(path.lastIndexOf("/") + 1) || "index.html";
    var h = (location.hash || "").replace("#", "").toLowerCase();
    if (file === "pricing.html") return "plans";
    if (file === "profile.html") return "profile";
    if (file === "course.html") {
      if (h === "tab-rank") return "rank";
      if (h === "tab-ach") return "profile";
      return "courses";
    }
    return "";
  }

  /* لون الشريط بيتبع الصفحة: صفحات فاتحة (زي صفحة الأسعار) بياخدوا نسخة فاتحة
     عشان مايبقاش مستطيل غامق على خلفية بيضة. */
  function tone() {
    try {
      var bg = getComputedStyle(document.body).backgroundColor || "";
      var m = bg.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)/i);
      if (!m) return "dark";
      var lum = (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
      return lum > 0.6 ? "light" : "dark";
    } catch (e) { return "dark"; }
  }

  var nav = null;

  /* التاب المفتوح بيتغيّر كمان من غير تحميل صفحة جديدة: نفس الصفحة بهاش مختلف
     (course.html#tab-rank وانت أصلًا في course.html). ساعتها المتصفح مابيعملش
     reload، فبنحدّث التحديد بنفسنا بدل ما يفضل على التاب القديم. */
  function syncActive() {
    if (!nav) return;
    var active = currentKey();
    [].forEach.call(nav.children, function (a) {
      var on = a.getAttribute("data-key") === active;
      a.className = "ek-tab" + (on ? " is-on" : "");
      if (on) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  }

  function measure() {
    if (!nav) return;
    var h = nav.getBoundingClientRect().height || 64;
    /* Leave room beyond the fixed navigation bar so the last item can scroll clear of it. */
    var pad = Math.round(h + 48);
    document.documentElement.style.setProperty("--ek-tab-pad", pad + "px");
  }

  function mount() {
    if (nav || document.querySelector(".ek-tabs")) return;
    if (!document.getElementById("ek-tabs-css")) {
      var st = document.createElement("style");
      st.id = "ek-tabs-css";
      st.textContent = CSS;
      document.head.appendChild(st);
    }
    nav = document.createElement("nav");
    nav.className = "ek-tabs";
    nav.setAttribute("aria-label", "تنقل الطالب");
    var active = currentKey();
    TABS.forEach(function (t) {
      var a = document.createElement("a");
      a.className = "ek-tab" + (t.key === active ? " is-on" : "");
      a.href = t.href;
      a.setAttribute("data-key", t.key);
      if (t.key === active) a.setAttribute("aria-current", "page");
      a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + t.icon + '"/></svg>';
      var lb = document.createElement("span");
      lb.textContent = (window.engText && window.engText(t.textKey)) || t.label;
      lb.setAttribute("data-txt", t.textKey);
      a.appendChild(lb);
      nav.appendChild(a);
    });
    nav.setAttribute("data-tone", tone());
    document.body.appendChild(nav);
    document.body.classList.add("ek-has-tabs");
    document.documentElement.classList.add("ek-has-tabs");
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("orientationchange", measure);
    window.addEventListener("hashchange", syncActive);
    window.addEventListener("pageshow", syncActive);
    setTimeout(measure, 400);
  }

  /* صفحات الدخول والتوثيق مش صفحات طالب: مفيش شريط تابات فيها ولا المساحة
     اللي بتحت الشريط. (كريم شاف الشريط على صفحة الدخول.) */
  var NO_TABS = { "login.html": 1, "verify.html": 1, "404.html": 1, "offline.html": 1, "admin.html": 1 };
  function blockedPage() {
    var path = (location.pathname || "").toLowerCase();
    var file = path.substring(path.lastIndexOf("/") + 1) || "index.html";
    return !!NO_TABS[file];
  }

  function boot() {
    if (blockedPage()) return;
    if (hasSession()) { mount(); return; }
    /* الجلسة بتيجي بعد الدخول من غير إعادة تحميل، فبنبصّ تاني بهدوء لحد ما
       تظهر (وبنسيب الفحص أول ما الشريط يتركب). */
    var tries = 0;
    var tick = setInterval(function () {
      if (nav || hasSession()) { clearInterval(tick); mount(); return; }
      if (++tries > 900) clearInterval(tick);
    }, 2000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
