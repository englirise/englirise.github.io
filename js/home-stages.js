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
      var DEFAULT_COVER = { prep: "assets/prep-cover.webp?v=7", sec: "assets/secondary-cover.webp?v=7" };
      var img = G.stageImage(id) || DEFAULT_COVER[id] || "";
      if (img) {
        var el = card.querySelector(".stg-hero-img");
        if (!el) {
          el = document.createElement("img");
          el.className = "stg-hero-img";
          el.alt = "";
          el.decoding = "async";
          /* لو المتصفح مش داعم WebP، رجّع الأصل jpg بدل ما الصورة تختفي */
          el.addEventListener("error", function () {
            if (/\.webp(\?|$)/.test(el.src)) el.src = el.src.replace(/\.webp/, ".jpg");
          });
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
      var sess = s && s.data && s.data.session;
      var u = sess && sess.user;
      if (!u) { cb(""); return; }
      /* ٣١ ديسمبر: جلسة منتهية = زائر — مفيش داعي نسأل admins/profiles ونجيب 401. */
      if (sess.expires_at && sess.expires_at * 1000 <= Date.now() + 30000) { cb(""); return; }
      sb.from("admins").select("user_id").eq("user_id", u.id).maybeSingle().then(function (a) {
        if (a && a.data && !a.error) { cb(""); return; }
        sb.from("profiles").select("grade").eq("id", u.id).maybeSingle().then(function (p) {
          cb((p && p.data && p.data.grade) || "");
        }, function () { cb(""); });
      }, function () { cb(""); });
    }, function () { cb(""); });
  }

  /* كارت المرحلة بيفتح صفوفه جواه على طول، بدل ما يودّي على صفحة المرحلة
     الوسيطة (كريم 26 ديسمبر). الشيبس تحت بتودّي على الصف مباشرة. */
  var MINE = "";
  function fillPanel(card, mine) {
    var panel = card.querySelector(".stg-hero-panel");
    if (!panel) return;
    var id = card.getAttribute("data-stage-id");
    panel.textContent = "";
    var box = document.createElement("div");
    box.className = "stg-grades";
    G.grades(id).forEach(function (g, i) { box.appendChild(SC.gradeCard(g, i, mine)); });
    panel.appendChild(box);
    var more = document.createElement("a");
    more.className = "stg-hero-more";
    more.href = G.stageUrl(id);
    more.textContent = "صفحة المرحلة كاملة ←";
    panel.appendChild(more);
  }
  function wire(card) {
    var hit = card.querySelector(".stg-hero-hit");
    var panel = card.querySelector(".stg-hero-panel");
    if (!hit || !panel) return;
    hit.setAttribute("role", "button");
    hit.setAttribute("aria-expanded", "false");
    hit.addEventListener("click", function (ev) {
      ev.preventDefault();
      var open = !card.classList.contains("is-open");
      card.classList.toggle("is-open", open);
      hit.setAttribute("aria-expanded", open ? "true" : "false");
      var go = card.querySelector(".stg-hero-go");
      if (open && !panel.children.length) fillPanel(card, MINE);
      if (go) go.textContent = open ? "اخفي الصفوف ↑" : "اعرض الصفوف ←";
    });
  }

  /* أول رسم: فوري */
  G.STAGES.forEach(function (s) { pick.appendChild(SC.bigStage(s, { expand: true })); });
  applyConfig();
  Array.prototype.forEach.call(pick.querySelectorAll(".stg-hero"), wire);

  /* بعد كده: الإعدادات والصف الشخصي */
  G.load().then(function () {
    applyConfig();
    Array.prototype.forEach.call(pick.querySelectorAll(".stg-hero"), function (c) {
      if (c.classList.contains("is-open")) fillPanel(c, MINE);
    });
  }, function () {});
  myGrade(function (g) {
    MINE = g || "";
    applyMine(g);
    Array.prototype.forEach.call(pick.querySelectorAll(".stg-hero"), function (c) {
      if (c.classList.contains("is-open")) fillPanel(c, MINE);
    });
  });
})();
