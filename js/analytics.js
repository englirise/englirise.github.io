/* عدّاد الزيارات والتحويلات (كريم، ١ يناير ٢٠٢٧).
   كل حاجة بتتكتب في جدول page_views جوه سوبابيز. مفيش كوكيز، مفيش طرف تالت،
   ومفيش أي بيانات شخصية: معرّف الزائر رقم عشوائي بيتولد في المتصفح وبس.
   الكتابة للزوار مسموحة، والقراءة للأدمن بس (analytics_summary). */
(function () {
  "use strict";
  /* مرة واحدة بس لكل صفحة: بعض الصفحات بتحمّل العدّاد من سكربت مشترك
     وبتحمّله كمان بوسم مباشر — الجارد ده بيمنع الزيارة تتعد مرتين. */
  if (window.__engPV) return;
  window.__engPV = true;
  var BASE = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var VID = "eng_vid";
  var ONCE = "eng_ev_once";
  var PENDING = "eng_signup_pending";

  function ls(fn, d) { try { return fn(); } catch (e) { return d; } }

  function visitor() {
    return ls(function () {
      var v = localStorage.getItem(VID);
      if (!v) {
        v = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem(VID, v);
      }
      return v;
    }, null);
  }

  function onceKey(name) { return ONCE + ":" + name; }
  function doneOnce(name) { return ls(function () { return localStorage.getItem(onceKey(name)) === "1"; }, false); }
  function markOnce(name) { ls(function () { localStorage.setItem(onceKey(name), "1"); }); }

  function device() {
    var w = window.innerWidth || 1024;
    if (w < 600) return "mobile";
    if (w < 1024) return "tablet";
    return "desktop";
  }

  function signedIn() {
    return ls(function () {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > 0) {
          var raw = localStorage.getItem(k);
          if (raw && raw.length > 20) return true;
        }
      }
      return false;
    }, false);
  }

  function path() {
    var p = location.pathname || "/";
    /* مسارات الدروس فيها uuid — بنجمعهم تحت اسم واحد عشان الأرقام تبقى مفهومة. */
    if (/^\/lesson\/[^/]+\.html$/.test(p)) return "/lesson/*";
    if (/^\/grade\/[^/]+\/?$/.test(p)) return p;
    return p;
  }

  function send(event) {
    var vid = visitor();
    if (!vid) return;
    var body = {
      event: event,
      path: path().slice(0, 300),
      visitor_id: vid.slice(0, 60),
      referrer: (document.referrer || "").slice(0, 300),
      device: device(),
      is_auth: signedIn()
    };
    try {
      var payload = JSON.stringify(body);
      /* keepalive عشان الزيارة تتسجل حتى لو الزائر قفل الصفحة على طول. */
      fetch(BASE + "/rest/v1/page_views", {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          apikey: KEY,
          Authorization: "Bearer " + KEY,
          Prefer: "return=minimal"
        },
        body: payload
      }).catch(function () {});
    } catch (e) {}
  }

  function once(name) {
    if (doneOnce(name)) return;
    markOnce(name);
    send(name);
  }

  /* زيارة صفحة: مرة واحدة لكل تحميل صفحة. */
  send("page_view");

  /* أول دخول لكورس / أول درس مفتوح: مرة واحدة لكل زائر. */
  var p = location.pathname || "";
  if (signedIn()) {
    if (/\/course(\.html)?\/?$/.test(p) || p === "/course.html") once("first_course_open");
    if (/^\/lesson\//.test(p) || p === "/read.html") once("first_lesson_open");
  }

  /* إتمام التسجيل: بنعلّم على بداية التسجيل، وأول ما تظهر جلسة بعد كده نعدّه. */
  if (signedIn() && ls(function () { return localStorage.getItem(PENDING) === "1"; }, false)) {
    ls(function () { localStorage.removeItem(PENDING); });
    if (!doneOnce("signup_complete")) { markOnce("signup_complete"); send("signup_complete"); }
  }

  document.addEventListener("submit", function (e) {
    var f = e.target;
    if (f && f.id === "signup-form") {
      ls(function () { localStorage.setItem(PENDING, "1"); });
      if (!doneOnce("signup_start")) { markOnce("signup_start"); send("signup_start"); }
    }
  }, true);

  /* بعض نماذج التسجيل بتتبعت بزرار type=button، فبنسمع للضغطة كمان. */
  document.addEventListener("click", function (e) {
    var b = e.target && e.target.closest ? e.target.closest("#signup-form button[type=submit], #signup-form .auth-submit") : null;
    if (!b) return;
    ls(function () { localStorage.setItem(PENDING, "1"); });
    if (!doneOnce("signup_start")) { markOnce("signup_start"); send("signup_start"); }
  }, true);
})();
