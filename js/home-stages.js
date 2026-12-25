/* الصفحة الرئيسية: كروت المراحل الكبيرة. بترسم فورًا من الكتالوج الثابت
   (من غير أي انتظار شبكة)، وبعد كده إعدادات المراحل (إخفاء/ترتيب/صورة)
   وشارة «صفّي» بتتطبق على نفس الكروت — من غير إعادة رسم ومن غير قفزة. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var pick = document.getElementById("stagePick");
  if (!pick || !G || !window.EGStageCards) return;
  var SC = window.EGStageCards;

  function layer() { return document.getElementById("stageLayer"); }

  function applyConfig() {
    var shown = G.stages().map(function (s) { return s.id; });
    Array.prototype.forEach.call(pick.querySelectorAll("[data-stage-id]"), function (card) {
      var id = card.getAttribute("data-stage-id");
      if (shown.indexOf(id) < 0) { card.remove(); return; }
      /* صورة الغلاف: اللي كريم يرفعها من اللوحة الأول، وإلا الغلاف الافتراضي للمرحلة. */
      var DEFAULT_COVER = { prep: "assets/prep-cover.jpg?v=5", sec: "assets/secondary-cover.jpg?v=5" };
      var img = G.stageImage(id) || DEFAULT_COVER[id] || "";
      if (img) {
        var el = card.querySelector(".stg-hero-img");
        if (!el) {
          el = document.createElement("img");
          el.className = "stg-hero-img";
          el.alt = "";
          el.decoding = "async";
          card.insertBefore(el, card.firstChild);
          card.classList.add("has-img");
        }
        if (el.getAttribute("src") !== img) el.src = img;
      }
    });
    shown.forEach(function (id) {
      var c = pick.querySelector('[data-stage-id="' + id + '"]');
      if (c) pick.appendChild(c);
    });
    if (!shown.length && layer()) layer().hidden = true;
  }

  /* شارة «صفّي» بتتعلّم على الشيب الموجود نفسه (مفيش عنصر جديد) */
  function applyMine(mine) {
    if (!mine) return;
    Array.prototype.forEach.call(pick.querySelectorAll(".stg-chip"), function (a) {
      if (a.getAttribute("data-grade") === mine) {
        a.className = "stg-chip is-mine";
        a.textContent = "صفّي — " + a.getAttribute("data-name");
        a.parentNode.insertBefore(a, a.parentNode.firstChild);
      }
    });
  }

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

  /* أول رسم: فوري */
  G.STAGES.forEach(function (s) { pick.appendChild(SC.bigStage(s)); });
  applyConfig();

  /* بعد كده: الإعدادات والصف الشخصي */
  G.load().then(function () { applyConfig(); }, function () {});
  myGrade(function (g) { applyMine(g); });
})();
