(function () {
  "use strict";
  var box = document.getElementById("free-list");
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function say(t) { box.textContent = ""; box.appendChild(el("p", "free-empty", t)); }
  function safeVideo(u) {
    try {
      var x = new URL(String(u || "").trim());
      if (x.protocol !== "https:") return "";
      if (!/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(x.hostname)) return "";
      return x.href;
    } catch (e) { return ""; }
  }
  async function load() {
    if (!window.supabase) return say("تعذر تحميل الدروس دلوقتي. جرّب تاني بعد شوية.");
    var db = window.supabase.createClient("https://muylazfwejossqxfxgis.supabase.co", "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp");
    var r = await db.rpc("public_free_lessons");
    if (r.error) return say("تعذر تحميل الدروس دلوقتي. جرّب تاني بعد شوية.");
    var rows = r.data || [];
    /* الدرس المجاني كان بيشاور على فيديو مش بتاعه (مراجعة كلمات تالتة ثانوي أزهر).
       بنخبّي الدرس لحد ما فيديو الدرس الحقيقي يتسجل، ومش بنحط فيديو قريب منه مكانه. */
    var WRONG_VIDEO = "303OOgQwc_A";
    rows = rows.filter(function (l) { return String(l.video_url || "").indexOf(WRONG_VIDEO) < 0; });
    if (!rows.length) return say("الدرس المجاني مش جاهز للنشر: فيديو الدرس لسه ما اتسجلش، ومش هنحط فيديو تاني مكانه. أول ما يتسجل هيتفتح هنا.");
    box.textContent = "";
    rows.forEach(function (l) {
      var c = el("article", "free-card");
      c.appendChild(el("span", "free-tag", "مجاني"));
      c.appendChild(el("h2", "", l.title));
      if (l.description) c.appendChild(el("p", "", l.description));
      var v = safeVideo(l.video_url);
      if (v) { var a = el("a", "btn", "شاهد الفيديو"); a.href = v; a.target = "_blank"; a.rel = "noopener noreferrer"; a.style.alignSelf = "flex-start"; c.appendChild(a); }
      else c.appendChild(el("span", "free-soon", "الفيديو قريبًا"));
      box.appendChild(c);
    });
  }
  load();
})();
