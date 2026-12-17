/* Englirise: تسجيل دقايق المذاكرة بهدوء.
   مفيش أي واجهة للطالب: مفيش شريط ولا زرار ولا هدف. السكربت بيعدّ **الوقت الظاهر
   الفعلي** اللي الطالب فيه على درس مفتوح، وبيكتب في study_sessions فرق الدقايق بس
   (مفيش تكرار ومفيش حساب مرتين).

   إيه اللي بيتحسب:
   • التاب لازم يكون ظاهر. مخفي = وقف عدّ.
   • الطالب لازم يكون بيتفاعل (لمس/تمرير/كيبورد). سايب الصفحة من غير حركة = وقف عدّ.
   • درس مفتوح فعلًا (خطوة الفيديو موجودة). الدرس المقفول مش بيتحسب.
   • تغيير الدرس أو الخروج من الصفحة = بنكتب اللي اتجمع ونبدأ من جديد.

   الكتابة مش بتحصل كل ثانية: كل ٥ دقايق مرة، وكمان عند إخفاء التاب أو تغيير الدرس
   أو الخروج. يعني طلب واحد كل ٥ دقايق في أسوأ حالة.

   ليه موجود: النقط (نقطة لكل ٥ دقايق مذاكرة) و«آخر نشاط» في تقرير المتابعة بيقروا
   من الجدول ده. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__studyMinutes) return;
  window.__studyMinutes = 1;

  var MIN_CREDIT_MS = 60 * 1000;      /* أقل حاجة تتسجل: دقيقة */
  var FLUSH_EVERY = 5 * 60 * 1000;    /* كتابة واحدة كل ٥ دقايق */
  var IDLE_MS = 3 * 60 * 1000;        /* ٣ دقايق من غير أي حركة = وقف عدّ */
  var MAX_MINUTES = 120;              /* سقف الحاجة الواحدة */

  var lessonId = null;
  var visibleSince = null;   /* بداية فترة العدّ الحالية */
  var creditedMs = 0;        /* اللي اتجمع في الدرس الحالي */
  var reportedMin = 0;       /* اللي اتكتب منه للداتابيز */
  var lastActivity = Date.now();
  var timer = null, pushes = 0, lastError = null;

  function sbClient() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    try { if (typeof window.db !== "undefined" && window.db && window.db.from) return window.db; } catch (e) {}
    return null;
  }
  function hashLesson() {
    var h = location.hash || "";
    return h.indexOf("#l-") === 0 ? h.slice(3) : null;
  }
  function lessonReallyOpen() {
    return !!document.getElementById("ls-video");
  }
  function counting() {
    return visibleSince !== null;
  }
  function visibleMs() {
    return creditedMs + (visibleSince !== null ? Date.now() - visibleSince : 0);
  }
  function startCounting() {
    if (visibleSince !== null) return;
    if (document.hidden) return;
    if (Date.now() - lastActivity > IDLE_MS) return; /* سايب الصفحة: مش بنعدّ */
    if (!lessonId || !lessonReallyOpen()) return;
    visibleSince = Date.now();
  }
  function stopCounting() {
    if (visibleSince === null) return;
    creditedMs += Date.now() - visibleSince;
    visibleSince = null;
  }
  function push(minutes) {
    var c = sbClient();
    if (!c || minutes < 1) return;
    pushes++;
    c.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user;
      if (!u) return;
      return c.from("study_sessions").insert({ user_id: u.id, minutes: Math.min(MAX_MINUTES, minutes) })
        .then(function (res) { if (res && res.error) lastError = res.error.message; });
    }).catch(function (e) { lastError = String(e && e.message || e); });
  }
  /* بيكتب الفرق بس: floor(الوقت الظاهر / دقيقة) − اللي اتكتب قبل كده */
  function flush() {
    if (!lessonId || !lessonReallyOpen()) return;
    var due = Math.floor(visibleMs() / MIN_CREDIT_MS) - reportedMin;
    if (due < 1) return;
    reportedMin += due;
    push(due);
  }
  function resetCredit() {
    creditedMs = 0;
    reportedMin = 0;
    visibleSince = null;
  }
  function sync() {
    var id = hashLesson();
    if (!id) { stopCounting(); flush(); resetCredit(); lessonId = null; return; }
    if (id === lessonId) { startCounting(); return; }
    /* درس مختلف: نكتب اللي فات على الدرس القديم ونبدأ من صفر */
    stopCounting();
    flush();
    resetCredit();
    lessonId = id;
    lastActivity = Date.now();
    startCounting();
    if (!timer) timer = setInterval(function () { if (!document.hidden) flush(); }, FLUSH_EVERY);
  }

  ["pointerdown", "keydown", "wheel", "touchstart", "scroll"].forEach(function (ev) {
    window.addEventListener(ev, function () {
      lastActivity = Date.now();
      if (visibleSince === null && !document.hidden) startCounting();
    }, { passive: true });
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      stopCounting();
      flush();
    } else {
      lastActivity = Date.now();
      startCounting();
    }
  });
  window.addEventListener("pagehide", function () { stopCounting(); flush(); });
  window.addEventListener("hashchange", function () { setTimeout(sync, 80); });
  if (window.engOnChange) {
    try { window.engOnChange(function () { setTimeout(sync, 500); }); } catch (e) {}
  }

  /* قراءة الحالة بس — مفيش أي تغيير من هنا. مفيدة للاختبار وللتشخيص. */
  window.__studyMinutesDebug = function () {
    return {
      lesson: lessonId ? lessonId.slice(0, 8) : null,
      counting: counting(),
      visibleSec: Math.round(visibleMs() / 1000),
      reportedMin: reportedMin,
      pushes: pushes,
      idleSec: Math.round((Date.now() - lastActivity) / 1000),
      lastError: lastError
    };
  };

  setTimeout(sync, 1200);
})();
