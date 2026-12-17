// Englirise: "new version" banner. Shows a small bar when a new version of the site is ready.
(function () {
  if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost")) return;
  var hadController = !!navigator.serviceWorker.controller;
  var shown = false;
  function en() { return document.documentElement.lang === "en"; }
  function show() {
    if (shown || !document.body) return;
    shown = true;
    var bar = document.createElement("div");
    bar.id = "update-bar";
    bar.setAttribute("role", "status");
    bar.dir = en() ? "ltr" : "rtl";
    var hdr = document.querySelector("header");
    var off = hdr ? Math.round(hdr.getBoundingClientRect().bottom) + 8 : 10;
    bar.style.cssText = "position:fixed;top:" + off + "px;left:50%;transform:translateX(-50%);z-index:99999;max-width:94vw;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;background:var(--navy-900);color:#F2F7FB;border:1px solid var(--brand-500);border-radius:14px;padding:10px 14px;box-shadow:0 8px 30px rgba(0,0,0,.45);font:600 14px/1.5 Cairo,system-ui,sans-serif";
    var msg = document.createElement("span");
    var inExam = Array.prototype.some.call(document.querySelectorAll(".exam-form"), function (f) { return f.offsetParent !== null; });
    msg.textContent = en() ? "A new version is ready" + (inExam ? " (your exam answers are saved)" : "") : "فيه تحديث جديد للمنصة ✨" + (inExam ? " (إجاباتك محفوظة)" : "");
    var go = document.createElement("button");
    go.type = "button";
    go.textContent = en() ? "Update now" : "حدّث دلوقتي";
    go.style.cssText = "background:var(--brand-500);color:#04121C;border:0;border-radius:10px;padding:7px 14px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
    go.addEventListener("click", function () { location.reload(); });
    var later = document.createElement("button");
    later.type = "button";
    later.textContent = en() ? "Later" : "بعدين";
    later.style.cssText = "background:transparent;color:#9BB0C2;border:0;padding:7px 6px;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer";
    later.addEventListener("click", function () { bar.remove(); });
    bar.append(msg, go, later);
    document.body.appendChild(bar);
  }
  navigator.serviceWorker.addEventListener("controllerchange", function () { if (hadController) show(); });
  navigator.serviceWorker.getRegistration().then(function (reg) {
    if (!reg) return;
    if (reg.waiting && hadController) show();
    document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
  }).catch(function () {});
})();

// Install guide: small "ازاي أثبته؟" link inside the existing install tip (home page only).
(function () {
  function init() {
    var tip = document.getElementById("pwa-tip");
    if (!tip || document.getElementById("pwa-howto")) return;
    var b = document.createElement("button");
    b.type = "button"; b.id = "pwa-howto";
    b.textContent = "ازاي أثبته؟";
    b.style.cssText = "background:transparent;color:var(--brand-500);border:0;text-decoration:underline;font:600 13px Cairo,system-ui,sans-serif;cursor:pointer;padding:4px 8px";
    b.addEventListener("click", function () {
      if (document.getElementById("pwa-guide")) return;
      var d = document.createElement("div");
      var returnFocus = document.activeElement;
      d.id = "pwa-guide"; d.setAttribute("role", "dialog"); d.setAttribute("aria-modal", "true"); d.setAttribute("aria-label", "طريقة تثبيت المنصة"); d.tabIndex = -1; d.dir = "rtl";
      d.style.cssText = "position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.6);display:flex;align-items:center;justify-content:center;padding:16px";
      var c = document.createElement("div");
      c.style.cssText = "background:#0B1A28;color:#EAF4FA;border:1px solid var(--brand-500);border-radius:16px;max-width:420px;width:100%;padding:18px;font:500 15px/1.8 Cairo,system-ui,sans-serif";
      var steps = [
        ["📱 أندرويد (Chrome)", "دوس على النقط التلاتة ⋮ فوق، وبعدين «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»."],
        ["🍎 آيفون (Safari بس)", "افتح الموقع من Safari، دوس على زرار المشاركة ⬆، وبعدين «إضافة إلى الشاشة الرئيسية»."],
        ["✅ بعد كده", "هتلاقي أيقونة EK على موبايلك وتفتح المنصة زي أي تطبيق."]
      ];
      steps.forEach(function (x) {
        var h = document.createElement("div"); h.style.cssText = "font-weight:800;margin-top:8px"; h.textContent = x[0];
        var t = document.createElement("div"); t.textContent = x[1];
        c.append(h, t);
      });
      var x = document.createElement("button");
      x.type = "button"; x.textContent = "تمام";
      x.style.cssText = "margin-top:14px;background:var(--brand-500);color:#04121C;border:0;border-radius:10px;padding:8px 18px;font:700 14px Cairo,system-ui,sans-serif;cursor:pointer";
      function closeGuide() {
        d.remove();
        if (returnFocus && typeof returnFocus.focus === "function") returnFocus.focus();
      }
      x.addEventListener("click", closeGuide);
      d.addEventListener("click", function (e) { if (e.target === d) closeGuide(); });
      d.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); closeGuide(); return; }
        if (e.key === "Tab") { e.preventDefault(); x.focus(); }
      });
      c.appendChild(x); d.appendChild(c); document.body.appendChild(d);
      x.focus();
    });
    tip.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* Written (essay) answers. Loaded from here so it is present on every page that
   shows the student exams pane; it renders nothing for an account that has no
   written questions, and it never touches the multiple-choice exam. */
(function () {
  if (document.querySelector("script[data-exam-written]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-written.js";
  s.defer = true;
  s.setAttribute("data-exam-written", "1");
  document.head.appendChild(s);
})();

/* Teacher side of the written exam layer: admin-only marking and authoring.
   Same additive pattern - a separate file, no change to any existing code.
   Teacher controls belong inside the grade pages, so this never loads on the
   public home page (it used to render the marking block under the homepage). */
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.querySelector("script[data-exam-marking]")) return;
  var s = document.createElement("script");
  s.src = "js/exam-marking.js";
  s.defer = true;
  s.setAttribute("data-exam-marking", "1");
  document.head.appendChild(s);
})();

// Small site polish: the logout button is a secondary action, not a second primary CTA.
(function () {
  if (document.getElementById("ek-polish-style")) return;
  var st = document.createElement("style");
  st.id = "ek-polish-style";
  st.textContent = "#signout-button{background:transparent!important;color:var(--muted)!important;border:1px solid var(--edge)!important;box-shadow:none!important;font-weight:600!important}#signout-button:hover{color:var(--ink)!important;border-color:var(--cyan)!important;background:transparent!important}";
  document.head.appendChild(st);
})();

// Rank pane: skeleton while loading, a real empty state, and a retry on failure.
(function () {
  var CSS = [
    '.ek-rank-skel{display:flex;flex-direction:column;gap:10px;padding:6px 0 2px}',
    '.ek-rank-skel i{display:block;height:56px;border-radius:14px;background:linear-gradient(90deg,rgba(155,176,194,.10) 0%,rgba(18,200,220,.18) 50%,rgba(155,176,194,.10) 100%);background-size:200% 100%;animation:ekSkel 1.3s ease-in-out infinite}',
    '@keyframes ekSkel{0%{background-position:200% 0}100%{background-position:-200% 0}}',
    '.ek-empty{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:32px 18px;margin:8px auto;max-width:520px;border:1px dashed var(--edge,var(--navy-700));border-radius:18px;background:rgba(155,176,194,.06)}',
    '.ek-empty-ico{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;background:rgba(18,200,220,.14);color:var(--cyan,var(--brand-500));font-size:24px;line-height:1}',
    '.ek-empty b{font-size:17px;color:var(--ink,#F2F7FB)}',
    '.ek-empty span{color:var(--muted,#9BB0C2);font-size:14px;line-height:1.75;max-width:36ch}',
    '.ek-empty a,.ek-empty button{margin-top:6px;background:var(--cyan,var(--brand-500));color:#04121C;border:0;text-decoration:none;font:800 14px Cairo,system-ui,sans-serif;padding:10px 20px;border-radius:12px;cursor:pointer}',
    '@media (prefers-reduced-motion:reduce){.ek-rank-skel i{animation:none}}'
  ].join('');
  function ensureStyle() {
    if (document.getElementById('ek-rank-style')) return;
    var s = document.createElement('style'); s.id = 'ek-rank-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function panel() { return document.getElementById('tab-rank'); }
  function build(kind) {
    if (kind === 'load') {
      var sk = document.createElement('div'); sk.className = 'ek-rank-skel';
      sk.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < 3; i++) sk.appendChild(document.createElement('i'));
      return sk;
    }
    var box = document.createElement('div'); box.className = 'ek-empty';
    var ico = document.createElement('div'); ico.className = 'ek-empty-ico';
    ico.textContent = kind === 'empty' ? '\uD83C\uDFC6' : '\u26A0\uFE0F';
    var t = document.createElement('b');
    var d = document.createElement('span');
    if (kind === 'empty') {
      t.textContent = 'الترتيب لسه فاضي';
      d.textContent = 'أول ما تخلص دروس وامتحانات هتظهر هنا نقاطك وترتيبك بين زمايلك.';
    } else {
      t.textContent = 'مش قادرين نحمّل الترتيب';
      d.textContent = 'اتأكد إن النت شغال وجرّب تاني.';
    }
    box.append(ico, t, d);
    if (kind === 'empty') {
      var a = document.createElement('a'); a.href = '#tab-lessons'; a.textContent = 'ابدأ أول درس';
      box.appendChild(a);
    } else {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'جرّب تاني';
      b.addEventListener('click', function () {
        var link = document.querySelector('a[href="#tab-rank"]');
        if (link) link.click(); else location.reload();
      });
      box.appendChild(b);
    }
    return box;
  }
  function scan() {
    var nodes = document.querySelectorAll('p.pane-empty');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i], txt = (el.textContent || '').trim();
      var kind = /جارٍ تحميل الترتيب/.test(txt) ? 'load'
        : /لسه مفيش نتائج/.test(txt) ? 'empty'
        : /تعذر تحميل الترتيب/.test(txt) ? 'error' : '';
      if (!kind) continue;
      el.replaceWith(build(kind));
      return;
    }
  }
  function start() {
    ensureStyle();
    scan();
    var pending = null;
    function schedule() {
      if (pending) return;
      pending = setTimeout(function () { pending = null; scan(); }, 120);
    }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
})();

// Course tabs: when a section is opened from the tab strip, bring its pane into view.
(function () {
  document.addEventListener('click', function (e) {
    var btn = e.target && e.target.closest ? e.target.closest('.ctab') : null;
    if (!btn || !btn.id || btn.id.indexOf('tab-') !== 0) return;
    setTimeout(function () {
      var pane = document.getElementById('pane-' + btn.id.slice(4));
      if (!pane || getComputedStyle(pane).display === 'none') return;
      var hdr = document.querySelector('header');
      var offset = (hdr ? hdr.getBoundingClientRect().height : 0) + 12;
      var top = pane.getBoundingClientRect().top + window.scrollY - offset;
      if (Math.abs(top - window.scrollY) < 40) return;
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }, 140);
  }, true);
})();

// Course header: the one-line subtitle under the course title should describe the
// section that is open, not always the lessons list.
(function () {
  var SUBS = {
    plan: 'خطتك وهدفك الأسبوعي',
    exams: 'امتحاناتك ونتايجها',
    grades: 'درجاتك في كل حاجة سلّمتها',
    assign: 'واجباتك ولفائفك',
    ach: 'إنجازاتك ونقاطك',
    tools: 'أدواتك على المنصة',
    words: 'كلماتك وأخطاؤك',
    rank: 'ترتيبك بين زمايلك',
    groups: 'مجموعاتك',
    extra: 'تدريب وإضافات',
    more: 'حاجات تانية'
  };
  var base = null;
  function captureBase() {
    if (base !== null) return;
    var el = headerSub();
    if (el) base = el.textContent;
  }
  function headerSub() {
    var bars = document.querySelectorAll('.ctabs');
    var bar = null;
    for (var i = 0; i < bars.length; i++) { if (bars[i].offsetParent !== null) { bar = bars[i]; break; } }
    if (!bar) bar = bars[0];
    if (!bar || !bar.parentElement) return null;
    var subs = bar.parentElement.querySelectorAll(':scope > .sub');
    return subs.length ? subs[0] : null;
  }
  function apply(key) {
    var el = headerSub();
    if (!el) return;
    captureBase();
    if (key === 'lessons') { if (base !== null) el.textContent = base; return; }
    if (SUBS[key]) el.textContent = SUBS[key];
  }
  function fromHash() {
    var m = /^#tab-([a-z]+)$/.exec(location.hash || '');
    return m ? m[1] : null;
  }
  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('.ctab') : null;
    if (!b || !b.id || b.id.indexOf('tab-') !== 0) return;
    var key = b.id.slice(4);
    setTimeout(function () { apply(key); }, 160);
    setTimeout(function () { apply(key); }, 700);
  }, true);
  window.addEventListener('hashchange', function () {
    var k = fromHash();
    if (k) setTimeout(function () { apply(k); }, 300);
  });
  function boot() {
    setTimeout(function () { captureBase(); var k = fromHash(); if (k) apply(k); }, 800);
    setTimeout(captureBase, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

// Course list: on desktop the grade cards become a 3-up grid instead of
// three full-width bars. Only applies to the grade chooser (<=3 rows, each a
// grade name), so unit lists and search results keep their normal layout.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-grades-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-grades-style';
  st.textContent = '@media (min-width:900px){.course-list.ek-grades{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}#app .course-list.ek-grades>a.row{width:auto;min-height:104px;padding:22px 20px;border-radius:16px}#app .course-list.ek-grades>a.row .t{font-size:18px}}';
  (document.head || document.documentElement).appendChild(st);
  function mark() {
    var l = document.querySelector('.course-list');
    if (!l) return;
    var rows = [].filter.call(l.children, function (c) { return c.tagName === 'A'; });
    var ok = rows.length > 0 && rows.length <= 3 && rows.every(function (r) {
      return /\u062b\u0627\u0646\u0648\u064a/.test(r.getAttribute('data-title') || '');
    });
    l.classList.toggle('ek-grades', ok);
  }
  function boot() {
    mark();
    var l = document.querySelector('.course-list');
    if (l && window.MutationObserver) {
      var t = null;
      new MutationObserver(function () { clearTimeout(t); t = setTimeout(mark, 120); })
        .observe(l, { childList: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
  window.addEventListener('hashchange', function () { setTimeout(mark, 500); });
})();

// Grade lessons: the month cards were 2-up with the summary box taking one
// cell, leaving a hole under it on desktop. Make the summary a full-width
// strip and let the month cards flow 2-3 up depending on the width.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-cu-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-cu-style';
  st.textContent = '@media (min-width:1200px){#app .pane-dyn>.cu-wrap>.cu-wrap{grid-template-columns:repeat(auto-fit,minmax(320px,1fr))!important}#app .pane-dyn>.cu-wrap>.cu-wrap>.cu-sum{grid-column:1/-1}}';
  (document.head || document.documentElement).appendChild(st);
})();

// Lesson page: title, then the video, then the PDF card (it used to sit above
// the title and push the video down), and the homework steps stay inside the card.
(function () {
  if (!/\/course\.html$/.test(location.pathname)) return;
  if (document.getElementById('ek-lesson-style')) return;
  var st = document.createElement('style');
  st.id = 'ek-lesson-style';
  st.textContent = '#app .hw-card ol.hw-steps{list-style:none!important;counter-reset:ekhw;margin:10px 0;padding:0}#app .hw-card ol.hw-steps>li{list-style:none!important}#app .hw-card ol.hw-steps>li::marker{content:""}#app .hw-card ol.hw-steps>li{counter-increment:ekhw;position:relative;unicode-bidi:plaintext;text-align:right;margin:0 0 10px;padding:0 34px 0 6px}#app .hw-card ol.hw-steps>li::before{content:counter(ekhw) ".";position:absolute;right:6px;top:0;direction:ltr;font-weight:700;color:var(--cyan,var(--brand-500))}';
  (document.head || document.documentElement).appendChild(st);
  var timer = null;
  function place() {
    if ((location.hash || '').indexOf('#l-') !== 0) return;
    var app = document.getElementById('app');
    var card = document.getElementById('lpdf-card');
    if (!app || !card || card.parentNode !== app) return;
    var tools = document.getElementById('vtools');
    var video = app.querySelector(':scope > iframe.video');
    var anchor = tools && tools.parentNode === app ? tools : video;
    if (!anchor || anchor.parentNode !== app) return;
    if (anchor.nextElementSibling === card) return;
    anchor.insertAdjacentElement('afterend', card);
  }
  function later() { clearTimeout(timer); timer = setTimeout(place, 150); }
  function boot() {
    var app = document.getElementById('app');
    if (app && window.MutationObserver) new MutationObserver(later).observe(app, { childList: true });
    window.addEventListener('hashchange', function () { setTimeout(place, 400); });
    place();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();

/* تاب «الترتيب»: منصة تتويج لأول 3 فوق القايمة (js/rank-podium.js).
   بيتحمّل في course.html بس، وبيرجع يسيب التاب زي ما هو لو حصل أي خطأ. */
(function () {
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__rankPodium || document.getElementById('rank-podium-js')) return;
  var s = document.createElement('script');
  s.id = 'rank-podium-js';
  s.src = 'js/rank-podium.js';
  s.defer = true;
  s.onerror = function () { /* الصفحة بتشتغل عادي من غير المنصة */ };
  document.head.appendChild(s);
})();

/* تاب «كورساتي»: كروت الكورسات (js/courses-cards.js) — غلاف مولّد، عدد الدروس،
   نسبة التقدم، وبحث بيفلتر الكروت. بيحمّل نفسه في course.html بس. */
(function () {
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__engCourseCards || document.getElementById('courses-cards-js')) return;
  var s = document.createElement('script');
  s.id = 'courses-cards-js';
  s.src = 'js/courses-cards.js';
  s.defer = true;
  s.onerror = function () { /* القايمة القديمة بتشتغل عادي */ };
  document.head.appendChild(s);
})();
