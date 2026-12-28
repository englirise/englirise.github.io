/* Englirise — دمج النداءات المتكررة (2026-12-29).
   الصفحة كانت بتعمل نداءات متطابقة لنفس الجدول/الدالة في نفس اللحظة:
   site_images ٧ مرات، read_bundle ٩، read_bundle_rpcs ٧، my_month_access ٧.
   الملف ده بيتحمّل أول حاجة في الهيد قبل supabase.min.js عشان عميل سوبابيز
   ياخد النسخة المدموجة. بنلمّ النداء الجاري الواحد فقط: مفتاح = الرابط +
   البادي، والنتيجة بتفضل ٣ ثواني بس بعد ما تخلص. أي دالة بتكتب (insert/
   update/delete) مش بتتلمس. */
(function () {
  if (window.__engFetchDedupe2) return;
  window.__engFetchDedupe2 = 1;
  var orig = window.fetch;
  if (typeof orig !== "function") return;
  var live = {};
  /* دوال قراءة بس: أي حاجة تانية بتعدي زي ما هي. */
  var READ_RPC = /\/rest\/v1\/rpc\/(read_bundle|read_bundle_rpcs|my_month_access|public_pricing|public_counts|course_outline|monthly_board|student_month_board|review_due|top_wrong_questions|room_feed|am_assistant)$/;
  function keyOf(url, init) {
    if (/\/rest\/v1\/site_images(\?|$)/.test(url)) return "si|" + url;
    if (READ_RPC.test(url)) return "rpc|" + url + "|" + ((init && init.body) || "");
    return null;
  }
  window.fetch = function (input, init) {
    var url = "";
    try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { url = ""; }
    var method = ((init && init.method) || (input && input.method) || "GET").toUpperCase();
    if (method !== "GET" && method !== "POST") return orig.apply(this, arguments);
    var key = keyOf(url, init);
    if (!key) return orig.apply(this, arguments);
    if (live[key]) return live[key].then(function (r) { return r.clone(); });
    var p = orig.apply(this, arguments).then(function (r) {
      if (!r || !r.ok) { delete live[key]; return r; }
      setTimeout(function () { delete live[key]; }, 3000);
      return r;
    }, function (e) { delete live[key]; throw e; });
    live[key] = p;
    return p.then(function (r) { return r.clone(); });
  };
})();
