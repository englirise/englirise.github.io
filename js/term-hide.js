/* إخفاء ترم كامل في صفحة الكورس: لو «الترم الأول» أو «الترم الثاني» متخفي من
   تاب «المراحل والصفوف»، كروت شهوره (1-3) ووحداته مابتظهرش. نفس مفتاح
   الإعدادات اللي صفحة الصف بتقراه (text.gradepage.<slug>.term1/.term2 = "0"). */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var API = "https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images";
  var SLUG = { grade7: "first-prep", grade8: "second-prep", grade9: "third-prep", grade10: "first-secondary", grade11: "second-secondary", grade12: "third-secondary", azhar3: "third-secondary-azhar" };

  function gradeKey() {
    var g = "";
    try { g = new URLSearchParams(location.search).get("grade") || ""; } catch (e) {}
    g = String(g).toLowerCase();
    if (!g) {
      var parts = location.pathname.split("/").filter(Boolean);
      var i = parts.indexOf("course");
      var s = i >= 0 ? parts[i + 1] : "";
      var m = /^g(\d+)m\d$/.exec(s || "");
      if (m) g = "grade" + m[1];
    }
    if (/^\d+$/.test(g)) g = "grade" + g;
    return g;
  }

  var slug = SLUG[gradeKey()];
  if (!slug) return;

  function get(k) {
    return fetch(API + "?select=key,url&key=eq." + encodeURIComponent("text.gradepage." + slug + "." + k) + "&order=key",
      { cache: "no-store", headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function hide(hideTerm1, hideTerm2) {
    if (hideTerm1) {
      Array.prototype.forEach.call(document.querySelectorAll('.cu-month[data-cu-month="1"],.cu-month[data-cu-month="2"],.cu-month[data-cu-month="3"]'), function (el) {
        el.style.display = "none";
      });
      Array.prototype.forEach.call(document.querySelectorAll(".cu-term"), function (el) {
        if (el.textContent.indexOf("الثاني") < 0) el.style.display = "none";
      });
    }
    if (hideTerm2) {
      Array.prototype.forEach.call(document.querySelectorAll(".cu-unit[data-cu-unit]"), function (el) {
        var u = Number(el.getAttribute("data-cu-unit"));
        if (u >= 7) el.style.display = "none";
      });
      Array.prototype.forEach.call(document.querySelectorAll(".cu-term"), function (el) {
        if (el.textContent.indexOf("الثاني") >= 0) el.style.display = "none";
      });
    }
  }

  Promise.all([get("term1"), get("term2")]).then(function (rows) {
    var h1 = !!(rows[0] && rows[0][0] && rows[0][0].url === "0");
    var h2 = !!(rows[1] && rows[1][0] && rows[1][0].url === "0");
    if (!h1 && !h2) return;
    hide(h1, h2);
    var n = 0;
    var t = setInterval(function () { hide(h1, h2); if (++n > 20) clearInterval(t); }, 400);
    try { new MutationObserver(function () { hide(h1, h2); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  }).catch(function () {});
})();
