/* الصفحة الرئيسية: طبقة «اختار مرحلتك الدراسية» ثم الصفوف.
   ضغطة على المرحلة بتفتح صفوفها في نفس الصفحة، وضغطة على الصف بتفتح صفحته
   (/grade/<slug>/) اللي فيها السعر والمنهج. الأعداد بتتجاب من نفس الداتابيز
   اللي صفحة الكورس بتقرا منها، ولو الصف لسه فاضي بيتكتب «قريبًا» بدل الأرقام. */
(function () {
  "use strict";
  var G = window.EGGrade;
  var root = document.getElementById("stageLayer");
  if (!root || !G) return;

  var pick = document.getElementById("stagePick");
  var panel = document.getElementById("stagePanel");
  var box = document.getElementById("stageGrades");
  var titleEl = document.getElementById("stageTitle");
  var backBtn = document.getElementById("stageBack");
  var hintEl = document.getElementById("stageHint");
  var openStage = null;
  var counts = {};

  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  function stageCards() {
    return Array.prototype.slice.call(pick.querySelectorAll("[data-stage]"));
  }

  function applyConfig() {
    var shown = G.stages().map(function (s) { return s.id; });
    stageCards().forEach(function (b) {
      var on = shown.indexOf(b.getAttribute("data-stage")) >= 0;
      b.hidden = !on;
      var cnt = b.querySelector("[data-stage-count]");
      if (cnt && on) {
        var n = G.grades(b.getAttribute("data-stage")).length;
        cnt.textContent = n ? n + " صفوف" : "";
      }
    });
    /* لو مرحلة اتخفيت من اللوحة وهي مفتوحة، نقفلها */
    if (openStage && shown.indexOf(openStage) < 0) close();
    if (!shown.length) root.hidden = true;
  }

  function close() {
    openStage = null;
    panel.hidden = true;
    stageCards().forEach(function (b) { b.setAttribute("aria-selected", "false"); });
  }

  function metaFor(grade, card) {
    var c = counts[grade];
    var meta = card.querySelector(".stg-gmeta");
    if (!meta) return;
    meta.textContent = "";
    if (!c) return;
    if (c.lessons > 0) {
      addChip(meta, c.lessons + " " + plural(c.lessons, "درس", "درسان", "دروس", "درس"));
      if (c.units > 0) addChip(meta, "وحدات: " + c.units);
    } else {
      var soon = document.createElement("span");
      soon.className = "stg-soon";
      soon.textContent = "قريبًا";
      meta.appendChild(soon);
    }
  }

  /* جمع عربي صحيح: 1 مفرد، 2 مثنى، 3-10 جمع، 11+ مفرد منصوب */
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  function addChip(parent, text) {
    var s = document.createElement("span");
    s.textContent = text;
    parent.appendChild(s);
  }

  function gradeCard(g, i, mineGrade) {
    var a = document.createElement("a");
    a.className = "stg-gcard";
    a.href = G.url(g.slug);
    if (mineGrade && g.grade === mineGrade) {
      a.className += " is-mine";
      var badge = document.createElement("span");
      badge.className = "stg-mine-badge";
      badge.textContent = "صفّك";
      a.appendChild(badge);
    }
    var num = document.createElement("span");
    num.className = "stg-gnum";
    num.textContent = String(i + 1).padStart(2, "0");
    a.appendChild(num);
    var name = document.createElement("span");
    name.className = "stg-gname";
    name.textContent = g.name;
    a.appendChild(name);
    var tag = document.createElement("span");
    tag.className = "stg-gtag";
    tag.textContent = G.tag(g);
    a.appendChild(tag);
    var meta = document.createElement("span");
    meta.className = "stg-gmeta";
    a.appendChild(meta);
    var cta = document.createElement("span");
    cta.className = "stg-gcta";
    cta.textContent = "افتح صفحة الصف ←";
    a.appendChild(cta);
    metaFor(g.grade, a);
    return a;
  }

  function open(stageId, mineGrade) {
    var list = G.grades(stageId);
    if (!list.length) return;
    openStage = stageId;
    store("eg_stage", stageId);
    stageCards().forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-stage") === stageId ? "true" : "false");
    });
    titleEl.textContent = G.stageName(stageId);
    box.textContent = "";
    list.forEach(function (g, i) { box.appendChild(gradeCard(g, i, mineGrade)); });
    panel.hidden = false;
    /* الأعداد: طلب واحد لكل صف، وبنحدّث الكارت أول ما يوصل */
    list.forEach(function (g) {
      if (counts[g.grade]) return;
      G.curriculum(g.grade).then(function (d) {
        if (!d || typeof d !== "object") return;
        counts[g.grade] = {
          lessons: Number(d.lessons) || 0,
          units: Array.isArray(d.units) ? d.units.length : 0
        };
        if (openStage === stageId) {
          Array.prototype.forEach.call(box.children, function (card) {
            if (card.getAttribute("href") === G.url(g.slug)) metaFor(g.grade, card);
          });
        }
      });
    });
  }

  function myGrade(cb) {
    var sb = window.__sb;
    if (!sb) { cb(""); return; }
    sb.auth.getSession().then(function (s) {
      var u = s && s.data && s.data.session && s.data.session.user;
      if (!u) { cb(""); return; }
      /* الأدمن مش «صفّه» صف واحد — بيشوف كل الصفوف، فمفيش شارة «صفّك» ليه. */
      sb.from("admins").select("user_id").eq("user_id", u.id).maybeSingle().then(function (a) {
        if (a && a.data && !a.error) { cb(""); return; }
        sb.from("profiles").select("grade").eq("id", u.id).maybeSingle().then(function (p) {
          cb((p && p.data && p.data.grade) || "");
        }, function () { cb(""); });
      }, function () { cb(""); });
    }, function () { cb(""); });
  }

  function start() {
    applyConfig();
    pick.addEventListener("click", function (e) {
      var b = e.target.closest("[data-stage]");
      if (!b) return;
      var id = b.getAttribute("data-stage");
      if (openStage === id) { close(); return; }
      open(id);
    });
    backBtn.addEventListener("click", function () { close(); });

    myGrade(function (grade) {
      var g = grade ? G.byGrade(grade) : null;
      if (g && G.grades(g.stage).length) { open(g.stage, grade); return; }
      var last = store("eg_stage");
      if (last && G.grades(last).length) open(last);
    });
  }

  G.load().then(start, start);
})();
