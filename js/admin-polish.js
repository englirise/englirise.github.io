/* Englirise admin polish: toast confirmations and smooth tab switching
   for لوحة المدير. Pure UI layer; no data or save-logic changes.
   Sources of confirmations: #adm-msg (course/lesson/exam forms) and the
   "ag-status" event fired by msg() inside admin cards (extras*.js).
   Toasts only appear for elements inside #admin-panel, so students
   never see them. */
(function () {
  "use strict";

  function toast(text, kind) {
    if (!text) return;
    text = String(text).replace(/\s+/g, " ").trim();
    if (!text) return;
    var wrap = document.querySelector(".ag-toasts");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "ag-toasts";
      wrap.setAttribute("aria-live", "polite");
      document.body.appendChild(wrap);
    }
    while (wrap.children.length >= 3) wrap.firstChild.remove();
    var t = document.createElement("div");
    t.className = "ag-toast" + (kind === "error" ? " ag-toast-err" : kind === "success" ? " ag-toast-ok" : "");
    t.textContent = text;
    wrap.appendChild(t);
    requestAnimationFrame(function () { t.classList.add("show"); });
    setTimeout(function () {
      t.classList.remove("show");
      setTimeout(function () { t.remove(); }, 320);
    }, 3600);
  }
  window.__agToast = toast;

  function init() {
    // 1) Mirror the admin status line (#adm-msg) into toasts.
    var last = "";
    var m = document.getElementById("adm-msg");
    if (m) {
      new MutationObserver(function () {
        var tx = m.textContent.replace(/\s+/g, " ").trim();
        if (!tx || tx === last) return;
        last = tx;
        var kind = /\bsuccess\b/.test(m.className) ? "success" : /\berror\b/.test(m.className) ? "error" : "";
        toast(tx, kind);
      }).observe(m, { childList: true, characterData: true, subtree: true });
    }

    // 2) msg() calls from cards inside the admin panel (extras*.js).
    document.addEventListener("ag-status", function (e) {
      var d = e.detail || {};
      if (!d.el || !d.el.closest || !d.el.closest("#admin-panel")) return;
      toast(d.text, d.bad ? "error" : "success");
    });

    // 3) Smooth fade when switching grade or section tabs.
    document.addEventListener("click", function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest(".ag-stab,.ag-gtab") : null;
      if (!b) return;
      var p = document.getElementById("admin-panel");
      if (!p) return;
      setTimeout(function () {
        p.classList.remove("ag-swap");
        void p.offsetWidth;
        p.classList.add("ag-swap");
      }, 40);
    }, true);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* Admin panel lives only inside grade pages (course.html), never on the homepage. */
(function () {
  var p = location.pathname;
  if (!(p === '/' || /index\.html$/.test(p))) return;
  var s = document.createElement('style');
  s.textContent = '#admin-panel{display:none!important}';
  document.head.appendChild(s);
})();

/* استوديو الدرس: loads js/lesson-studio.js (one-screen lesson upload + quiz quick-add).
   Kept as a loader so the studio file can ship without touching course.html. */
(function () {
  function loadStudio() {
    if (document.getElementById("ls-studio-script")) return;
    var s = document.createElement("script");
    s.id = "ls-studio-script";
    s.src = "js/lesson-studio.js";
    s.defer = true;
    document.head.appendChild(s);
  }
  /* استوديو الدرس أداة مدرّس: مبيتحمّلش غير لما portal.js يعلن إن الحساب أدمن. */
  if (window.__engIsAdmin === true) return loadStudio();
  if (window.__engIsAdmin === false) return;
  var n = 0;
  var iv = setInterval(function () {
    n++;
    if (window.__engIsAdmin === true) { clearInterval(iv); loadStudio(); }
    else if (window.__engIsAdmin === false || n > 120) clearInterval(iv);
  }, 250);
})();

/* Batch Dec 7: وضع البيانات الأقل + تنبيهات المنصة + تقرير المتابعة.
   Small separate files, loaded as loaders so they ship without touching course.html. */
(function () {
  // Don't fetch modules whose own pathname guard immediately exits.
  var onCourse = /course\.html$/.test(location.pathname);
  var onHome = /(?:\/|index\.html)$/.test(location.pathname);
  function add(id, src) {
    if (document.getElementById(id)) return;
    var s = document.createElement("script");
    s.id = id;
    s.src = src;
    s.defer = true;
    document.head.appendChild(s);
  }
  if (onCourse) add("lpdf-script", "js/lesson-pdf.js");
  if (onCourse) add("la-card-script", "js/live-attendance-card.js");
  if (onHome) add("qt-teaser-script", "js/quiz-teaser.js");
  if (onCourse) add("vr-script", "js/voice-reply.js");
  if (onCourse) add("cm-script", "js/class-mission.js");
  if (onCourse) add("cx-script", "js/cosmetics.js");
  if (onCourse) add("pl-script", "js/points-level.js");
  if (onCourse) add("lt-script", "js/lesson-transcript.js");
  if (onCourse) add("mb2-script", "js/mistakes-bank.js");
  if (onCourse) add("gl2-script", "js/grammar-link.js");
  if (onCourse) add("wl2-script", "js/writing-link.js");
  if (onCourse) add("ws-script", "js/weekly-story.js");
  if (onCourse) add("rv2-script", "js/revision-link.js");
  if (onCourse) add("stq-script", "js/short-task.js");
  if (onCourse) add("rvq-script", "js/review-queue.js");
  if (onCourse) add("dw-script", "js/daily-word.js");
  if (onCourse) add("aex-script", "js/audio-explain.js");
  if (onCourse) add("ppv-script", "js/parent-preview.js");
  if (onCourse) add("dgl-script", "js/diagnostic-link.js");
  add("nc-bell-script", "js/notify-center.js");
  add("ps-store-script", "js/points-store.js");
  /* أدوات المدرّس: مش بتتحمّل غير لو الحساب أدمن. portal.js بيعلن الحالة في
     window.__engIsAdmin؛ لو ماعلنهاش (زائر أو ) مانحمّلش حاجة — دي شاشات
     إدارية وملهاش لازمة على جهاز الطالب. */
  function loadAdminModules() {
    add("adm-console-script", "js/admin-console.js");
    add("gx-xlsx-script", "js/xlsx-lite.js");
    add("gx-export-script", "js/grades-export.js");
    add("ba-admin-script", "js/bank-admin.js");
    add("sn-notes-script", "js/student-notes.js");
    add("qq-quiz-script", "js/quick-quiz.js");
    add("pe-sim-script", "js/practice-exam.js");
  if (onCourse) add("ab-book-script", "js/accounts-book.js");
  if (onCourse) add("cq-script", "js/correction-queue.js");
  if (onCourse) add("asb-script", "js/assistant-board.js");
  add("me-missed-script", "js/missed-exams.js");
  add("lem-script", "js/live-exam-monitor.js");
  add("bb-script", "js/bank-browse.js");
  }
  if (onCourse) {
    (function waitAdmin(tries) {
      if (window.__engIsAdmin === true) return loadAdminModules();
      if (window.__engIsAdmin === false) return;
      if (tries <= 0) return;
      setTimeout(function () { waitAdmin(tries - 1); }, 250);
    })(120);
        add("ca-class-script", "js/class-average.js");
    add("pp-script", "js/past-papers.js");
    add("sa-script", "js/skill-analysis.js");
    add("sp30-script", "js/study-plan-30.js");
    add("sg-script", "js/study-groups.js");
    }
})();

/* QR للدرس: يتحمّل بس لما استوديو الدرس يبان، عشان باقي الصفحات ما تنزّلش حاجة زيادة. */
(function () {
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (document.getElementById("ls-pick-lesson")) {
      clearInterval(iv);
      if (!document.getElementById("lq-qr-script")) {
        var s = document.createElement("script");
        s.id = "lq-qr-script";
        s.src = "js/lesson-qr.js";
        s.defer = true;
        document.head.appendChild(s);
      }
    }
    if (tries > 240) clearInterval(iv);
  }, 500);
})();

/* طباعة ورقة الامتحان: يتحمّل بس لما قسم الامتحانات يبان. */
(function () {
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    if (document.getElementById("adm-exam-select")) {
      clearInterval(iv);
      if (!document.getElementById("ep-print-script")) {
        var s = document.createElement("script");
        s.id = "ep-print-script";
        s.src = "js/exam-print.js";
        s.defer = true;
        document.head.appendChild(s);
      }
    }
    if (tries > 240) clearInterval(iv);
  }, 500);
})();

/* تنبيه الامتحانات الفايتة: يتحمّل بس لما قسم الامتحانات يبان. */
(function () {
  var tries = 0;
  var iv = setInterval(function () {
    tries++;
    var adminPanel = document.getElementById("admin-panel");
    if (adminPanel && !adminPanel.hidden && document.getElementById("exam-admin-list")) {
      clearInterval(iv);
      if (!document.getElementById("ma-alerts-script")) {
        var s = document.createElement("script");
        s.id = "ma-alerts-script";
        s.src = "js/missed-alerts.js";
        s.defer = true;
        document.head.appendChild(s);
      }
    }
    if (tries > 240) clearInterval(iv);
  }, 500);
})();

/* The tool cards these loaders create land directly in #app before dockTools()
   moves them into أدواتي. While a card is still loose it must not sit on top of
   the page: a visitor has no أدواتي pane at all, and for a student the docking
   can miss a card that arrives late. Hide loose tool cards in CSS, and ask
   dockTools() to retry whenever one appears. */
(function () {
  var st = document.createElement('style');
  st.id = 'loose-tool-cards';
  st.textContent = '#app > .card[id$="-card"]{display:none!important}';
  (document.head || document.documentElement).appendChild(st);

  function looseCards() {
    var app = document.getElementById('app');
    if (!app) return [];
    return Array.prototype.filter.call(app.children, function (n) {
      return n.classList && n.classList.contains('card') && n.id && /-card$/.test(n.id);
    });
  }
  var queued = false;
  function check() {
    if (queued) return;
    queued = true;
    setTimeout(function () {
      queued = false;
      if (!looseCards().length) return;
      if (typeof window.dockTools === 'function') window.dockTools();
    }, 60);
  }
  var app = document.getElementById('app');
  if (app && typeof MutationObserver === 'function') {
    new MutationObserver(check).observe(app, { childList: true });
  }
  check();
  window.addEventListener('load', check);
})();
