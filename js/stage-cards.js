/* كروت المرحلة الكبيرة وكروت الصفوف — مصدر واحد بيستخدمه الرئيسية وصفحة
   المرحلة عشان الشكل يبقى واحد في كل مكان. الصورة بتيجي من site_images
   (text.gradestage.<id>.img) ولو مفيش صورة بيفضل التدرّج اللوني. */
(function () {
  "use strict";
  var G = window.EGGrade;
  if (!G) return;
  var counts = {};

  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  /* داخل بحساب؟ بنقرا الجلسة من التخزين المحلي على طول (من غير أي انتظار)،
     عشان الروابط تتكتب صح من أول رسم: المسجّل بيفتح الكورس، والزائر بيفتح
     صفحة الصف التعريفية بالسعر والعينة. */
  function signedIn() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return false;
      var s2 = JSON.parse(raw);
      var tok = s2 && (s2.access_token || (s2.currentSession && s2.currentSession.access_token));
      var exp = s2 && (s2.expires_at || (s2.currentSession && s2.currentSession.expires_at));
      if (!tok) return false;
      if (exp && exp * 1000 < Date.now()) return false;
      return true;
    } catch (e) { return false; }
  }
  function gradeHref(g) {
    return signedIn() ? ("/course.html?grade=" + encodeURIComponent(g.grade)) : G.url(g.slug);
  }

  /* جمع عربي صحيح: 1 مفرد، 2 مثنى، 3-10 جمع، 11+ مفرد نصب */
  function plural(n, one, two, few, many) {
    if (n === 1) return one;
    if (n === 2) return two;
    if (n >= 3 && n <= 10) return few;
    return many;
  }

  /* كارت المرحلة الكبير: صورة (لو موجودة) + تظليل + الاسم وعدد الصفوف فوقها */
  function bigStage(stage, opts) {
    opts = opts || {};
    var card = document.createElement("div");
    card.className = "stg-hero";
    card.setAttribute("data-stage-id", stage.id);
    /* الكارت نفسه div لأن جواه لينكات صفوف (chips): اللينك الرئيسي طبقة فوق
       الكارت كله، والشيبس فوقها عشان الضغط عليهم يودّي على الصف. */
    if (opts.link !== false) {
      var hit = document.createElement("a");
      hit.className = "stg-hero-hit";
      hit.href = G.stageUrl(stage.id);
      hit.setAttribute("aria-label", stage.name + " — افتح المرحلة");
      card.appendChild(hit);
    }
    var src = G.stageImage(stage.id);
    if (src) {
      var img = document.createElement("img");
      img.className = "stg-hero-img";
      img.src = src;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      card.className += " has-img";
      card.appendChild(img);
    }
    card.appendChild(el("span", "stg-hero-shade"));
    var body = el("span", "stg-hero-body");
    body.appendChild(el("span", "stg-hero-name", stage.name));
    var list = G.gradesStatic ? G.gradesStatic(stage.id) : G.grades(stage.id);
    body.appendChild(el("span", "stg-hero-meta", list.length + " " + plural(list.length, "صف", "صفان", "صفوف", "صف")));
    if (opts.link !== false) body.appendChild(el("span", "stg-hero-go", "افتح المرحلة ←"));

    /* شيبس الصفوف جوه الكارت: ضغطة واحدة من الرئيسية لصفحة الصف. */
    if (opts.chips !== false && list.length) {
      var chips = el("span", "stg-hero-chips");
      var mine = opts.mineGrade || "";
      if (mine) {
        for (var i = 0; i < list.length; i++) {
          if (list[i].grade === mine) {
            var mineChip = document.createElement("a");
            mineChip.className = "stg-chip is-mine";
            mineChip.href = gradeHref(list[i]);
            mineChip.textContent = "صفّي — " + list[i].name;
            chips.appendChild(mineChip);
            break;
          }
        }
      }
      list.forEach(function (g) {
        if (mine && g.grade === mine) return;
        var c = document.createElement("a");
        c.className = "stg-chip";
        c.href = gradeHref(g);
        c.textContent = g.name;
        c.setAttribute("data-grade", g.grade);
        c.setAttribute("data-name", g.name);
        chips.appendChild(c);
      });
      body.appendChild(chips);
    }
    card.appendChild(body);
    /* لوحة الصفوف اللي بتتفتح جوه الكارت نفسه في الرئيسية (من غير صفحة وسيطة) */
    if (opts.expand) {
      var panel = document.createElement("div");
      panel.className = "stg-hero-panel";
      card.appendChild(panel);
    }
    return card;
  }

  function metaFor(grade, card) {
    var c = counts[grade];
    var meta = card.querySelector(".stg-gmeta");
    if (!meta) return;
    meta.textContent = "";
    if (!c) return;
    if (c.lessons > 0) {
      var s1 = el("span", null, c.lessons + " " + plural(c.lessons, "درس", "درسان", "دروس", "درس"));
      meta.appendChild(s1);
      if (c.units > 0) meta.appendChild(el("span", null, "وحدات: " + c.units));
    }
    /* صف مفيهوش دروس: الكارت بيفضل زي ما هو، من غير كلمة «قريبًا». */
  }

  function gradeCard(g, i, mineGrade) {
    var a = document.createElement("a");
    a.className = "stg-gcard";
    a.href = gradeHref(g);
    if (mineGrade && g.grade === mineGrade) {
      a.className += " is-mine";
      a.appendChild(el("span", "stg-mine-badge", "صفّك"));
    }
    a.appendChild(el("span", "stg-gnum", String(i + 1).padStart(2, "0")));
    a.appendChild(el("span", "stg-gname", g.name));
    a.appendChild(el("span", "stg-gtag", G.tag(g)));
    a.appendChild(el("span", "stg-gmeta"));
    a.appendChild(el("span", "stg-gcta", signedIn() ? "افتح الكورس ←" : "افتح صفحة الصف ←"));
    metaFor(g.grade, a);
    return a;
  }

  /* كارت الصف الكبير في صفحة المرحلة: صورة (لو اترفعت من اللوحة) + تظليل +
     الاسم والوصف وأعداد الدروس والوحدات وزرار «افتح الكورس». الكارت كله لينك
     على صفحة الصف (أو الكورس لو الطالب داخل بحساب). */
  function gradeHero(g, i, mineGrade) {
    var a = document.createElement("a");
    a.className = "grd-card";
    a.href = gradeHref(g);
    a.setAttribute("data-grade", g.grade);
    var src = G.gradeImage ? G.gradeImage(g.slug) : "";
    if (src) {
      a.className += " has-img";
      var img = document.createElement("img");
      img.className = "grd-img";
      img.src = src;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      a.appendChild(img);
    }
    a.appendChild(el("span", "grd-shade"));
    if (mineGrade && g.grade === mineGrade) a.appendChild(el("span", "grd-mine", "صفّك"));
    var body = el("span", "grd-body");
    body.appendChild(el("span", "grd-num", String(i + 1).padStart(2, "0")));
    body.appendChild(el("span", "grd-name", g.name));
    body.appendChild(el("span", "grd-tag", G.tag(g)));
    body.appendChild(el("span", "stg-gmeta"));
    body.appendChild(el("span", "grd-cta", signedIn() ? "افتح الكورس ←" : "افتح صفحة الصف ←"));
    a.appendChild(body);
    metaFor(g.grade, a);
    return a;
  }

  /* يرسم صفوف المرحلة جوه أي كونتينر، ويجيب أعداد الدروس كل ما يوصل رد */
  function renderGrades(box, stageId, mineGrade) {
    box.textContent = "";
    var list = (G.gradesStatic && !G.state.loaded) ? G.gradesStatic(stageId) : G.grades(stageId);
    list.forEach(function (g, i) { box.appendChild(gradeHero(g, i, mineGrade)); });
    list.forEach(function (g) {
      if (counts[g.grade]) return;
      G.curriculum(g.grade).then(function (d) {
        if (!d || typeof d !== "object") return;
        counts[g.grade] = {
          lessons: Number(d.lessons) || 0,
          units: Array.isArray(d.units) ? d.units.length : 0
        };
        Array.prototype.forEach.call(box.children, function (card) {
          if (card.getAttribute("href") === gradeHref(g)) metaFor(g.grade, card);
        });
      });
    });
    return list;
  }

  window.EGStageCards = { bigStage: bigStage, gradeCard: gradeCard, gradeHero: gradeHero, renderGrades: renderGrades, plural: plural };
})();
