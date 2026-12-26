/* صفحة مرحلة (/stage/prep/ أو /stage/secondary/): كارت المرحلة الكبير فوق،
   وتحته كروت صفوفها. نفس الكروت المستخدمة في الرئيسية. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var root = document.getElementById("stg-root");
  if (!root || !G || !window.EGStageCards) return;

  var id = (function () {
    var parts = location.pathname.split("/").filter(Boolean);
    var i = parts.indexOf("stage");
    var s = i >= 0 ? parts[i + 1] : parts[parts.length - 1];
    s = String(s || "").toLowerCase();
    return s === "secondary" || s === "sec" ? "sec" : (s === "prep" || s === "preparatory" ? "prep" : s);
  })();

  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }

  /* صفحة المرحلة مفيهاش عميل سوبابيز (public-auth.js مش بينشئه هنا)، فبنقرا
     جلسة الطالب من التخزين ونضرب REST مباشرة — عشان شارة «صفّك» تظهر. */
  function myGrade(cb) {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) { cb(""); return; }
      var s2 = JSON.parse(raw);
      var tok = s2 && (s2.access_token || (s2.currentSession && s2.currentSession.access_token));
      var uid = s2 && s2.user && s2.user.id;
      if (!tok || !uid) { cb(""); return; }
      var API = "https://muylazfwejossqxfxgis.supabase.co";
      var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
      fetch(API + "/rest/v1/profiles?select=grade&id=eq." + encodeURIComponent(uid),
        { headers: { apikey: KEY, Authorization: "Bearer " + tok } })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (rows) { cb((rows && rows[0] && rows[0].grade) || ""); })
        .catch(function () { cb(""); });
    } catch (e) { cb(""); }
  }

  function draw(grade) {
    var stage = null;
    for (var i = 0; i < G.STAGES.length; i++) if (G.STAGES[i].id === id) stage = G.STAGES[i];
    if (!stage) {
      root.textContent = "";
      var back = el("a", "gp-back", "← الرئيسية");
      back.href = "/";
      root.appendChild(back);
      root.appendChild(el("p", "gp-sample-note", "المرحلة دي مش موجودة. ارجع للرئيسية واختار مرحلتك."));
      return;
    }
    root.textContent = "";
    var back2 = el("a", "gp-back", "← الرئيسية");
    back2.href = "/";
    root.appendChild(back2);
    /* صفحة المرحلة: كارت كبير من غير شيبس — كروت الصفوف تحته هي الاختيار،
       عشان الصفوف ماتتكررش مرتين في نفس الصفحة. */
    root.appendChild(window.EGStageCards.bigStage(stage, { link: false, chips: false }));
    var sec = el("section", "gp-sec");
    sec.appendChild(el("h2", null, "صفوف " + stage.name));
    var box = el("div", "stg-grades");
    sec.appendChild(box);
    root.appendChild(sec);
    window.EGStageCards.renderGrades(box, stage.id, grade);
  }

  /* الكارت الكبير وكروت الصفوف بيترسموا فورًا من الكتالوج الثابت، وبعدها
     إعدادات المرحلة (إخفاء/ترتيب/صورة) وشارة «صفّي» بتتطبق. */
  draw("");
  G.load().then(function () { myGrade(draw); }, function () { myGrade(draw); });
})();
