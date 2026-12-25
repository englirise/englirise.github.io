/* الصفحة الرئيسية: كروت المراحل الكبيرة. الضغط على المرحلة بيفتح صفحتها
   (/stage/prep/ أو /stage/secondary/) اللي فيها كروت صفوفها. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var pick = document.getElementById("stagePick");
  if (!pick || !G || !window.EGStageCards) return;

  function draw() {
    pick.textContent = "";
    var stages = G.stages();
    if (!stages.length) {
      var layer = document.getElementById("stageLayer");
      if (layer) layer.hidden = true;
      return;
    }
    stages.forEach(function (s) { pick.appendChild(window.EGStageCards.bigStage(s)); });
  }

  G.load().then(draw, draw);
})();
