/* حالة فتح الكورسات والشهور: لكل كورس مفتاح، وجوه كل كورس مفتاح لكل شهر.
   القيم: all (مفتوح للكل) / sub (حسب الاشتراك — الافتراضي) / off (مقفول للكل).
   الإعداد محفوظ في site_images بمفتاح flag.access_map كـJSON، وقراءته متاحة
   للزوار — نفس مكان الترم والمسار البريطاني، من غير جداول جديدة. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var map = { courses: {} };

  function norm(v) {
    v = String(v == null ? "" : v).trim().toLowerCase();
    if (v === "all" || v === "open") return "all";
    if (v === "off" || v === "closed") return "off";
    return "sub";
  }
  function parse(raw) {
    try {
      var j = typeof raw === "string" ? JSON.parse(raw) : raw;
      if (j && typeof j === "object") {
        map = { courses: (j.courses && typeof j.courses === "object") ? j.courses : {} };
      }
    } catch (e) {}
  }

  try { parse(sessionStorage.getItem("eng_access_map")); } catch (e) {}

  /* الافتراضي دايمًا «حسب الاشتراك» لو مفيش إعداد. */
  window.engAccessCourse = function (courseId) {
    var c = map.courses[String(courseId || "")];
    return norm(c && c.mode);
  };
  window.engAccessMonth = function (courseId, month) {
    var c = map.courses[String(courseId || "")];
    if (!c) return "sub";
    var m = c.months && c.months[String(Number(month) || "")];
    if (m) return norm(m);
    return norm(c.mode);
  };
  window.engAccessMode = function () { return "sub"; }; /* توافق للنسخة القديمة */

  window.engAccessReady = fetch(URL + "/rest/v1/site_images?select=url&key=eq.flag.access_map", {
    headers: { apikey: KEY, Authorization: "Bearer " + KEY }
  }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
    if (Array.isArray(rows) && rows.length) {
      parse(rows[0].url);
      try { sessionStorage.setItem("eng_access_map", JSON.stringify(map)); } catch (e) {}
    }
    return map;
  }).catch(function () { return map; });
})();
