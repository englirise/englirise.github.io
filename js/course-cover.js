/* صورة غلاف الكورس على بطاقات الصفحة الرئيسية.
   الصورة بتتظبط من لوحة التحكم وتتخزن في courses.cover_url.
   لو مفيش صورة، البطاقة بتفضل بشكلها الحالي بالظبط. */
(function () {
  var sb = window.__sb;
  if (!sb) return;
  var CARDS = document.querySelectorAll("#courses .course.gcard");
  if (!CARDS.length) return;

  function gradeOf(card) {
    var b = card.querySelector(".go-grade[data-grade], .explore-grade[data-grade]");
    return b ? b.getAttribute("data-grade") : "";
  }

  function apply(card, url) {
    var img = card.querySelector(".gcover img");
    if (!url) {
      if (img && img.parentNode && img.parentNode.parentNode) img.parentNode.parentNode.removeChild(img.parentNode);
      return;
    }
    if (!img) {
      var wrap = document.createElement("div");
      wrap.className = "gcover";
      img = document.createElement("img");
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      wrap.appendChild(img);
      card.insertBefore(wrap, card.firstChild);
    }
    if (img.getAttribute("src") !== url) img.src = url;
  }

  function paint(rows) {
    var by = {};
    (rows || []).forEach(function (c) {
      if (c.cover_url && !by[c.grade]) by[c.grade] = c.cover_url;
    });
    Array.prototype.forEach.call(CARDS, function (card) {
      var g = gradeOf(card);
      if (g) apply(card, by[g] || "");
    });
  }

  /* الأغلفة بتيجي من دالة public_course_covers(): الصف والرابط بس، للكورسات
     المنشورة. لازم كده لأن سياسة القراءة على جدول courses للطالب المسجل بترجّع
     صف صفه بس، فكانت صور الصفوف التانية بتفضل فاضية للطالب المسجل. */
  function load() {
    if (sb.rpc) {
      sb.rpc("public_course_covers").then(function (r) {
        if (!r.error && r.data && r.data.length) { paint(r.data); return; }
        fromTable();
      }, function () { fromTable(); });
      return;
    }
    fromTable();
  }

  function fromTable() {
    sb.from("courses").select("grade,cover_url,published").eq("published", true).then(function (r) {
      if (r.error) return;
      paint(r.data);
    }, function () {});
  }

  load();

  /* صور الموقع اللي المستر بيرفعها من اللوحة (البانر وصورته).
     طلب واحد صغير (صفّين بالكتير) وبس في الصفحة الرئيسية. لو مفيش صورة
     مرفوعة، الصورة الأصلية اللي في الريبو بتفضل زي ما هي. */
  function loadSiteImages() {
    sb.from("site_images").select("key,url").then(function (r) {
      if (r.error || !r.data) return;
      r.data.forEach(function (row) {
        if (!row.url) return;
        if (row.key === "teacher") {
          var hero = document.querySelector(".hero-photo");
          if (hero && hero.getAttribute("src") !== row.url) hero.src = row.url;
        } else if (row.key === "skills") {
          /* صورة قسم الكورسات: بتتعمل هنا بس لو مرفوعة، فلو مش مرفوعة
             القسم بيفضل زي ما هو من غير أي فراغ */
          var sec = document.querySelector("#courses .wrap");
          if (!sec) return;
          var img = document.getElementById("courses-image");
          if (!img) {
            img = document.createElement("img");
            img.id = "courses-image";
            img.className = "courses-image";
            img.loading = "lazy";
            img.decoding = "async";
            img.alt = "مهارات اللغة في Englirise";
            var intro = sec.querySelector(".courses-intro");
            if (intro && intro.nextSibling) sec.insertBefore(img, intro.nextSibling);
            else sec.insertBefore(img, sec.firstChild);
          }
          if (img.getAttribute("src") !== row.url) img.src = row.url;
        }
      });
    }, function () {});
  }
  loadSiteImages();

  if (sb.auth && sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(function () { setTimeout(load, 0); });
})();
