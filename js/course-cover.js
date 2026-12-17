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

  function load() {
    sb.from("courses").select("grade,cover_url,published").eq("published", true).then(function (r) {
      if (r.error) return;
      var by = {};
      (r.data || []).forEach(function (c) {
        if (c.cover_url && !by[c.grade]) by[c.grade] = c.cover_url;
      });
      Array.prototype.forEach.call(CARDS, function (card) {
        var g = gradeOf(card);
        if (g) apply(card, by[g] || "");
      });
    }, function () {});
  }

  load();
  if (sb.auth && sb.auth.onAuthStateChange) sb.auth.onAuthStateChange(function () { setTimeout(load, 0); });
})();
