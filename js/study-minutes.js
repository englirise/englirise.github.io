/* Englirise: تسجيل دقايق المذاكرة بهدوء.
   مفيش أي حاجة ظاهرة للطالب: مفيش شريط ولا زرار ولا هدف. السكربت بيعدّ الوقت
   اللي الطالب فيه فاتح درس حقيقي (خطوة الفيديو موجودة يعني الدرس مفتوح له)،
   وبيكتب في study_sessions كل ١٠ دقايق مرة واحدة، وكمان لما الصفحة تتقفل أو
   الطالب يغيّر الدرس أو يخرّج التاب. مش بيعمل طلب كل ثانية ومش بيأثر على التحميل.

   ليه موجود: النقط (نقطة لكل ٥ دقايق مذاكرة) وتقرير المتابعة («آخر نشاط»)
   بيقروا من الجدول ده، فلو مفيش كتابة فيه الاتنين يفضلوا ناقصين. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__studyMinutes) return;
  window.__studyMinutes = 1;

  var FLUSH_EVERY = 10 * 60 * 1000; /* كتابة واحدة كل ١٠ دقايق */
  var MAX_MINUTES = 120;            /* سقف الجلسة الواحدة */

  var lessonId = null, lastTick = null, accMs = 0, timer = null;

  /* عميل سوبابيز زي ما باقي السكربتات بتجيبه: __sb وإلا db. */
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
  /* الدرس المقفول مش بيتحسب: صفحته مفيهاش خطوة الفيديو أصلًا. */
  function lessonReallyOpen() {
    return !!document.getElementById("ls-video");
  }
  function tick() {
    var now = Date.now();
    if (lastTick !== null && !document.hidden) accMs += now - lastTick;
    lastTick = now;
  }
  function push(minutes) {
    var c = sbClient();
    if (!c || minutes < 1) return;
    c.auth.getUser().then(function (r) {
      var u = r && r.data && r.data.user;
      if (!u) return;
      c.from("study_sessions").insert({ user_id: u.id, minutes: Math.min(MAX_MINUTES, Math.round(minutes)) });
    }).catch(function () {});
  }
  function flush() {
    tick();
    var mins = Math.floor(accMs / 60000);
    if (mins < 1) return;
    accMs -= mins * 60000;
    if (lessonReallyOpen()) push(mins);
  }
  /* الراوتر بيلعب بالهاش كتير وقت الرسم، فالتغيير اللحظي لـnull مش بنعتبره خروج
     من الدرس: بنسيب العدّاد شغال، وبنصفّر بس لما الدرس نفسه يتغيّر. */
  function sync() {
    var id = hashLesson();
    if (!id) { flush(); lastTick = Date.now(); return; }
    /* بنعدّ على مستوى الصفحة مش الدرس: الراوتر بيعيد الرسم وبيلعب بالهاش كتير،
       وأي تصفير هنا كان بيضيّع الوقت. بنصفّر بس لما الصفحة تسيب الدرس (id فاضي). */
    lessonId = id;
    if (lastTick === null) lastTick = Date.now();
    if (!timer) timer = setInterval(function () { if (!document.hidden) flush(); }, FLUSH_EVERY);
  }

  document.addEventListener("visibilitychange", function () {
    /* التاب المخفي مش بيتحسب: tick بتعدّ الوقت الظاهر بس */
    if (document.hidden) flush();
    else lastTick = Date.now();
  });
  window.addEventListener("pagehide", flush);
  window.addEventListener("hashchange", function () { setTimeout(sync, 80); });
  if (window.engOnChange) {
    try { window.engOnChange(function () { setTimeout(sync, 500); }); } catch (e) {}
  }
  window.__studyDebug = function () { return { lesson: lessonId ? lessonId.slice(0, 8) : null, acc: Math.round(accMs / 1000), hidden: document.hidden, lastTick: lastTick !== null }; };
  setTimeout(sync, 1500);
})();
