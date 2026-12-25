/* الأدمن مش بيشترك ولا بيدفع: أي زرار اشتراك أو شارة دفع بتختفي من صفحات
   الكورس والأسعار وكروت الكورسات لما الحساب يطلع أدمن. ده تغيير عرض بس —
   الصلاحيات على السيرفر زي ما هي. (طلب كريم 25 ديسمبر) */
(function () {
  "use strict";
  if (!/course\.html|pricing\.html/.test(location.pathname)) return;
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var tok = null;
  try {
    var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
    var s = raw ? JSON.parse(raw) : null;
    tok = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
  } catch (e) {}
  if (!tok) return;

  var PAY = /اشترك|اشتراكك|اشترك وابدأ|مش لصفك|محتاج اشتراك|تفعيل بعد الدفع|ابدأ التجربة|الباقة|جدّد/;
  var CTAS = "a.cta, .cc-go, .gate-btn, .vp-cta, .cc-chip, .badge, .gr-help a, .cc-badge";

  function sweep() {
    Array.prototype.forEach.call(document.querySelectorAll(CTAS), function (el) {
      var t = (el.textContent || "").trim();
      if (!t || !PAY.test(t)) return;
      if (el.classList.contains("cc-go")) { el.textContent = "افتح الكورس"; return; }
      el.style.display = "none";
    });
  }

  fetch("https://muylazfwejossqxfxgis.supabase.co/rest/v1/rpc/am_i_admin", {
    method: "POST",
    headers: { apikey: KEY, Authorization: "Bearer " + tok, "Content-Type": "application/json" },
    body: "{}"
  }).then(function (r) { return r.ok ? r.json() : false; }).then(function (v) {
    if (v !== true) return;
    document.documentElement.classList.add("is-admin-view");
    sweep();
    var n = 0;
    var t = setInterval(function () { sweep(); if (++n > 20) clearInterval(t); }, 400);
    try {
      new MutationObserver(sweep).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
  }).catch(function () {});
})();
