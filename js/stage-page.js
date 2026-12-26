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

  function myGrade(cb) {
    var sb = window.__sb;
    /* العميل بيتجهّز في public-auth.js بعدنا بشوية — بنستناه بدل ما الشارة
       تضيع (صفّك مكانتش بتظهر في صفحة المرحلة). */
    if (!sb) {
      var tries = 0;
      var iv = setInterval(function () {
        if (window.__sb || ++tries > 12) { clearInterval(iv); myGrade(cb); }
      }, 250);
      return;
    }
    sb.auth.getSession().then(function (s) {
      var u = s && s.data && s.data.session && s.data.session.user;
      if (!u) { cb(""); return; }
      sb.from("admins").select("user_id").eq("user_id", u.id).maybeSingle().then(function (a) {
        if (a && a.data && !a.error) { cb(""); return; }
        sb.from("profiles").select("grade").eq("id", u.id).maybeSingle().then(function (p) {
          cb((p && p.data && p.data.grade) || "");
        }, function () { cb(""); });
      }, function () { cb(""); });
    }, function () { cb(""); });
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
