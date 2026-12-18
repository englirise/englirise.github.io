/* أسماء الوحدات من الداتابيز (unit_titles). لو الجدول لسه مش موجود أو الصف
   مالوش صفوف، الصفحات بترجع للأسماء المكتوبة في الكود زي الأول.
   بننشر النتيجة على window.__unitNames وبنبعت حدث unitnames عشان أي صفحة
   تكون رسمت قبل ما البيانات توصل تقدر تحدّث. */
(function () {
  "use strict";
  if (window.__unitNamesLoaded) return;
  window.__unitNamesLoaded = 1;
  /* بنقرا بـ fetch مباشر على REST بدل ما نستنى عميل Supabase، لأن الصفحات
     العامة مش كلها بتحمّل المكتبة. المفتاح عام والقراءة مسموحة للزوار. */
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  function run() {
    if (!window.fetch) return;
    var req = fetch(URL + "/rest/v1/unit_titles?select=grade,unit,title", { headers: { apikey: KEY, Authorization: "Bearer " + KEY } })
      .then(function (res) { return res.ok ? res.json() : []; })
      .then(function (rows) {
      rows = rows || [];
      if (!rows.length) return;
      var map = {};
      rows.forEach(function (x) {
        if (!x || !x.grade || !x.unit || !x.title) return;
        (map[x.grade] = map[x.grade] || [])[Number(x.unit) - 1] = x.title;
      });
      window.__unitNames = map;
      try { document.dispatchEvent(new CustomEvent("unitnames", { detail: map })); } catch (e) {}
    }).catch(function () {});
    /* وعد بنستناه في الصفحات اللي بترسم على طول (كورس الصف) قبل ما تقرا
       الأسماء، عشان ما ترسمش بالـfallback وهي لسه مستنية. */
    window.__unitNamesReady = req.catch(function () {});
  }
  run();
})();
