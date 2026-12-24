/* حالة الكورسات العامة: مفتوح للكل / حسب الاشتراك / مقفول للكل.
   الإعداد محفوظ في site_images بمفتاح flag.course_access (زي الترم والمسار
   البريطاني) — قراءته متاحة للزوار، والقيمة الافتراضية «حسب الاشتراك».
   الصفحات بتستنى window.engAccessReady قبل ما تقرر، والقراءة المتزامنة
   window.engAccessMode() بترجّع آخر قيمة معروفة. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var mode = "sub";
  var ttl = 0;
  try {
    var raw = sessionStorage.getItem("eng_access_mode");
    if (raw) { mode = raw; }
  } catch (e) {}

  function norm(v) {
    v = String(v == null ? "" : v).trim().toLowerCase();
    if (v === "all" || v === "open") return "all";
    if (v === "off" || v === "closed" || v === "none") return "off";
    return "sub";
  }

  window.engAccessMode = function () { return mode; };

  window.engAccessReady = fetch(URL + "/rest/v1/site_images?select=url&key=eq.flag.course_access", {
    headers: { apikey: KEY, Authorization: "Bearer " + KEY }
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
    if (Array.isArray(rows) && rows.length) mode = norm(rows[0].url);
    ttl = Date.now();
    try { sessionStorage.setItem("eng_access_mode", mode); } catch (e) {}
    return mode;
  }).catch(function () { return mode; });

  window.engAccessLabel = function () {
    return mode === "all" ? "مفتوح للكل" : (mode === "off" ? "مقفول للكل" : "حسب الاشتراك");
  };
})();
