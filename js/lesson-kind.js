/* شارة «نوع الحصة» على الدروس في صفحة الكورس: سنتر / تعويض.
   النوع بيتحفظ من محرر الدرس في site_images بمفتاح lesson.kind.<lesson_id>،
   وافتراضي «شرح» (من غير شارة). قراءة بس — مفيش أي كتابة من هنا. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var API = "https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images";
  var PREFIX = "lesson.kind.";
  var kinds = {};
  var CSS = ".lk-badge{display:inline-block;font-size:.66rem;font-weight:800;line-height:1.6;border-radius:999px;padding:1px 8px;margin-inline-start:6px;vertical-align:middle;background:rgba(18,200,220,.14);border:1px solid rgba(18,200,220,.5);color:var(--brand-600,#0A93A6)}" +
    ".lk-badge.center{background:rgba(224,160,48,.16);border-color:rgba(224,160,48,.55);color:#8A6A16}" +
    "[data-theme=\"dark\"] .lk-badge{color:#7FE6F6}[data-theme=\"dark\"] .lk-badge.center{color:#F0C36B}";

  function style() {
    if (document.getElementById("lk-style")) return;
    var s = document.createElement("style");
    s.id = "lk-style";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function decorate() {
    var links = document.querySelectorAll('a[href^="#l-"]');
    Array.prototype.forEach.call(links, function (a) {
      var id = String(a.getAttribute("href")).slice(3);
      var kind = kinds[id];
      if (!kind || kind === "شرح") return;
      var row = a.closest("li, article, .cu-l, .cu-lrow, .cu-lesson, .cu-row") || a;
      if (row.querySelector(".lk-badge")) return;
      var b = document.createElement("span");
      b.className = "lk-badge" + (kind === "سنتر" ? " center" : "");
      b.textContent = kind;
      row.appendChild(b);
    });
  }

  fetch(API + "?select=key,url&key=like." + PREFIX + "*&order=key", { cache: "no-store", headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return;
      rows.forEach(function (x) {
        if (x && x.key && String(x.key).indexOf(PREFIX) === 0 && x.url) kinds[String(x.key).slice(PREFIX.length)] = x.url;
      });
      style();
      decorate();
      var n = 0;
      var t = setInterval(function () { decorate(); if (++n > 20) clearInterval(t); }, 400);
      try { new MutationObserver(decorate).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    }).catch(function () {});
})();
