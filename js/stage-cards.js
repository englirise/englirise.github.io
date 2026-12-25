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
  /* جمع عربي صحيح: 1 مفرد، 2 مثنى، 3-10 جمع، 11+ مفرد منصوب */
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
    body.appendChild(el("span", "stg-hero-note", stage.note));
    var list = G.grades(stage.id);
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
            mineChip.href = G.url(list[i].slug);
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
        c.href = G.url(g.slug);
        c.textContent = g.name;
        chips.appendChild(c);
      });
      body.appendChild(chips);
    }
    card.appendChild(body);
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
    } else {
      meta.appendChild(el("span", "stg-soon", "قريبًا"));
    }
  }

  function gradeCard(g, i, mineGrade) {
    var a = document.createElement("a");
    a.className = "stg-gcard";
    a.href = G.url(g.slug);
    if (mineGrade && g.grade === mineGrade) {
      a.className += " is-mine";
      a.appendChild(el("span", "stg-mine-badge", "صفّك"));
    }
    a.appendChild(el("span", "stg-gnum", String(i + 1).padStart(2, "0")));
    a.appendChild(el("span", "stg-gname", g.name));
    a.appendChild(el("span", "stg-gtag", G.tag(g)));
    a.appendChild(el("span", "stg-gmeta"));
    a.appendChild(el("span", "stg-gcta", "افتح صفحة الصف ←"));
    metaFor(g.grade, a);
    return a;
  }

  /* يرسم صفوف المرحلة جوه أي كونتينر، ويجيب أعداد الدروس كل ما يوصل رد */
  function renderGrades(box, stageId, mineGrade) {
    box.textContent = "";
    var list = G.grades(stageId);
    list.forEach(function (g, i) { box.appendChild(gradeCard(g, i, mineGrade)); });
    list.forEach(function (g) {
      if (counts[g.grade]) return;
      G.curriculum(g.grade).then(function (d) {
        if (!d || typeof d !== "object") return;
        counts[g.grade] = {
          lessons: Number(d.lessons) || 0,
          units: Array.isArray(d.units) ? d.units.length : 0
        };
        Array.prototype.forEach.call(box.children, function (card) {
          if (card.getAttribute("href") === G.url(g.slug)) metaFor(g.grade, card);
        });
      });
    });
    return list;
  }

  window.EGStageCards = { bigStage: bigStage, gradeCard: gradeCard, renderGrades: renderGrades, plural: plural };
})();
