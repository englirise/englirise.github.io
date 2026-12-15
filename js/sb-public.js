/* عميل Supabase خفيف للصفحات اللي مفيش فيها بوابة دخول (الصفحة الرئيسية).
   نفس المشروع والمفتاح العام اللي portal.js بيستخدمه، من غير تحميل البوابة
   كلها: الأجزاء اللي بتقرأ بيانات عامة (أسماء الكورسات وحالة الدخول) محتاجة
   window.__sb بس. القراءة والكتابة كلها بتحترم RLS زي العادي. */
(function () {
  "use strict";
  if (window.__sb || !window.supabase) return;
  try {
    window.__sb = window.supabase.createClient(
      "https://muylazfwejossqxfxgis.supabase.co",
      "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp",
      { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage } }
    );
  } catch (e) {}
})();
