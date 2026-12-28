/* Englirise — دمج نداءات site_images المتكررة (2026-12-29).
   الصفحة كانت بتعمل ٧ نداءات متطابقة لنفس الجدول (نصوص الموقع + الصور).
   الملف ده بيتحمّل أول حاجة في الهيد، قبل supabase.min.js، عشان عميل
   سوبابيز ياخد النسخة المدموجة. النداء الجاري واحد، والنتيجة بتفضل ٣ ثواني
   بس بعد ما تخلص — كفاية تدمج نداءات تحميل الصفحة، ومش بتخزّن قديم للوحة. */
(function () {
  if (window.__engSiteImagesDedupe) return;
  window.__engSiteImagesDedupe = 1;
  var orig = window.fetch;
  if (typeof orig !== "function") return;
  var live = {};
  window.fetch = function (input, init) {
    var url = "";
    try { url = typeof input === "string" ? input : (input && input.url) || ""; } catch (e) { url = ""; }
    if (!/\/rest\/v1\/site_images(\?|$)/.test(url)) return orig.apply(this, arguments);
    var key = url;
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
