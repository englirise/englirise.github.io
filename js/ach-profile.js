/* Englirise: تاب «إنجازاتي» في صفحة الكورس كصفحة ملف طالب حقيقية.
   المشكلة قبل كده: التاب كان بيستقبل ~١٣ صندوق من ملفات مختلفة (نقاطك، شاراتي،
   تحليلات، متصدرين، تقارير…) وبيحطهم فوق بعض بترتيب وصولهم، فبيبان عشوائي.
   الملف ده بيعيد ترتيبهم في أقسام واضحة (نظرة عامة · الشارات · النشاط · التقارير)،
   وبيضيف هيدر هوية الطالب وأرقامه الأساسية، وأي قسم فاضي بياخد سطر مفهوم بدل
   ما يبان مكسور. مفيش أي صندوق بيتشال — كله بيفضل موجود، بس مرتب.
   البيانات بتتقرا من اللي الصفحة عرضته أصلاً (مفيش نداءات زيادة للداتابيز). */
(function () {
  "use strict";

  var SECTIONS = [
    { key: "overview", title: "نظرة عامة", hints: ["نقاطك", "مستواي", "ملفي الشخصي"] },
    { key: "badges", title: "الشارات والشهادات", hints: ["شاراتي", "شهادات الوحدات"] },
    { key: "progress", title: "تطوري وتحليلاتي", hints: ["تطوري", "تحليلات", "متصدرين"] },
    { key: "activity", title: "نشاطي", hints: [] },
    { key: "reports", title: "تقارير ومتابعة", hints: ["تقرير ولي الأمر", "روابط أولياء الأمور", "ادعُ", "تقرير شهري لطالب", "طلاب مستواهم نازل"] }
  ];

  function txt(el) { return ((el && el.textContent) || "").replace(/\s+/g, " ").trim(); }

  function titleOf(node) {
    var h = node.querySelector("h1,h2,h3,h4,h5,b,strong");
    return txt(h).slice(0, 80) || txt(node).slice(0, 80);
  }

  function sectionFor(title) {
    for (var i = 0; i < SECTIONS.length; i++) {
      var s = SECTIONS[i];
      for (var j = 0; j < s.hints.length; j++) {
        if (title.indexOf(s.hints[j]) > -1) return s.key;
      }
    }
    return null;
  }

  function num(re) {
    var m = re.exec(txt(document.body));
    return m ? m[1] : null;
  }

  function build() {
    var pane = document.getElementById("pane-ach");
    if (!pane || pane.dataset.apReady) return;
    var note = pane.querySelector(".pane-empty") || pane.querySelector(".id-note");
    var host = pane.querySelector(".pane-dyn") || pane;

    /* الكروت اللي اتظبطت قبل كده (لو ده إعادة بناء بعد ما الصفحة رتّبت
       صناديق جديدة) بتتجمع تاني، والأقسام القديمة بتتشال — من غير تكرار. */
    var placedCards = [].slice.call(host.querySelectorAll(".ap-card"));
    var loose = [].slice.call(host.children).filter(function (c) {
      return c !== note && !c.classList.contains("ap-sec") && !c.classList.contains("ap-hero");
    });
    [].slice.call(host.querySelectorAll(".ap-sec,.ap-hero")).forEach(function (n) { n.remove(); });
    var kids = placedCards.concat(loose).filter(function (c) { return c && c.parentNode !== null || placedCards.indexOf(c) > -1; });
    if (!kids.length) return;
    pane.dataset.apReady = "1";

    /* ---- هيدر الهوية + الأرقام ---- */
    var hero = document.createElement("div");
    hero.className = "ap-hero";

    var who = document.createElement("div");
    who.className = "ap-who";
    var av = document.createElement("span");
    av.className = "ap-av";
    var name = "";
    try {
      var full = (window.__engProfile && window.__engProfile.full_name) || "";
      name = full || (document.querySelector("[data-auth-link]") || {}).textContent || "";
      name = String(name).replace(/^أهلًا،\s*/, "").trim();
    } catch (e) {}
    av.textContent = name ? name.charAt(0) : "E";
    var id = document.createElement("div");
    var h = document.createElement("h3");
    h.className = "ap-name";
    h.textContent = name || "ملفي";
    var sub = document.createElement("p");
    sub.className = "ap-sub";
    var gradeEl = document.querySelector('select[id="signup-grade"]');
    var gradeTxt = "";
    try {
      var g = (window.__engProfile && window.__engProfile.grade) || "";
      gradeTxt = ({ grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر" })[g] || "";
    } catch (e) {}
    sub.textContent = gradeTxt ? ("الصف " + gradeTxt) : "ملفك الدراسي";
    id.appendChild(h); id.appendChild(sub);
    who.appendChild(av); who.appendChild(id);
    hero.appendChild(who);

    /* الأرقام: بنقراها من الكروت اللي الصفحة عرضتها، ومابنكررهاش */
    var streakEl = document.getElementById("ach-streak-num");
    var stats = [
      { k: "نقاطي", v: num(/نقاطك[^\d]{0,40}(\d{1,6})/) },
      { k: "مستواي", v: num(/المستوى\s*(\d{1,2})/) },
      { k: "أيام متتالية", v: streakEl ? txt(streakEl) : null },
      { k: "دروسي", v: num(/(\d{1,4})\s*درس(?:ًا|اً)?\s*(?:مكتمل|خلص|اتعمل)/) }
    ].filter(function (s) { return s.v != null && String(s.v) !== ""; });
    if (stats.length) {
      var row = document.createElement("div");
      row.className = "ap-stats";
      stats.forEach(function (s) {
        var b = document.createElement("div");
        b.className = "ap-stat";
        var v = document.createElement("strong"); v.textContent = s.v;
        var l = document.createElement("span"); l.textContent = s.k;
        b.appendChild(v); b.appendChild(l);
        row.appendChild(b);
      });
      hero.appendChild(row);
    }
    host.insertBefore(hero, host.firstChild);

    /* ---- توزيع الكروت على أقسام ---- */
    var buckets = {};
    var haveStats = stats.length > 0;
    kids.forEach(function (c) {
      var t = titleOf(c);
      /* كارت النقاط والمستوى بيكرر أرقام الهيدر — بيتشال (قرار كريم ٢١ ديسمبر)
         وبيفضل مكانه لو الأرقام ماقريناهاش لأي سبب. */
      if (haveStats && /نقاطك|مستواك/.test(t)) { c.remove(); return; }
      var key = sectionFor(t) || "activity";
      (buckets[key] = buckets[key] || []).push(c);
    });

    var frag = document.createDocumentFragment();
    var anyCard = false;
    SECTIONS.forEach(function (s) {
      var list = buckets[s.key] || [];
      if (!list.length) return; /* قسم فاضي = مفيش عنوان فاضي */
      anyCard = true;
      var sec = document.createElement("section");
      sec.className = "ap-sec";
      var hd = document.createElement("h4");
      hd.className = "ap-sec-t";
      hd.textContent = s.title;
      sec.appendChild(hd);
      var grid = document.createElement("div");
      grid.className = "ap-grid";
      list.forEach(function (c) {
        c.classList.add("ap-card");
        grid.appendChild(c);
      });
      sec.appendChild(grid);
      frag.appendChild(sec);
    });
    if (!anyCard) {
      var sec0 = document.createElement("section");
      sec0.className = "ap-sec";
      var p0 = document.createElement("p");
      p0.className = "ap-empty";
      p0.textContent = "لسه مفيش إنجازات — أول ما تخلّص أول درس وتفتح امتحان، هتلاقي هنا شاراتك ونقاطك وتطورك.";
      sec0.appendChild(p0);
      frag.appendChild(sec0);
    }
    /* أي حاجة مالقيتش لها قسم تفضل في الآخر — مفيش حاجة بتضيع */
    var placed = {};
    SECTIONS.forEach(function (s) { (buckets[s.key] || []).forEach(function (c) { placed[c] = 1; }); });
    kids.forEach(function (c) { if (!placed[c] && c.parentNode) c.parentNode.removeChild(c); });
    host.appendChild(frag);
  }

  function boot() {
    build();
    /* التاب بيتبني بعد ما بيانات الطالب توصل، فبنعيد المحاولة مرة كمان */
    setTimeout(build, 1500);
    setTimeout(function () {
      var pane = document.getElementById("pane-ach");
      if (pane) pane.dataset.apReady = "";
      build();
    }, 4000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
