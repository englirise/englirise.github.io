/* الصفحة الرئيسية: كروت المراحل الكبيرة. الضغط على المرحلة بيفتح صفحتها
   (/stage/prep/ أو /stage/secondary/) اللي فيها كروت صفوفها. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var pick = document.getElementById("stagePick");
  if (!pick || !G || !window.EGStageCards) return;

  function myGrade(cb) {
    var sb = window.__sb;
    if (!sb) { cb(""); return; }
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

  function draw(mine) {
    pick.textContent = "";
    var stages = G.stages();
    if (!stages.length) {
      var layer = document.getElementById("stageLayer");
      if (layer) layer.hidden = true;
      return;
    }
    stages.forEach(function (s) { pick.appendChild(window.EGStageCards.bigStage(s, { mineGrade: mine })); });
  }

  G.load().then(function () { myGrade(function (g) { draw(g); }); }, function () { draw(""); });
})();
