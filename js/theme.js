/* الوضع الداكن/الفاتح لكل صفحات الموقع.
   قبل كده كانت 3 صفحات بس اللي بتقرا الاختيار، والباقي بيفضل فاتح دايمًا حتى لو
   الطالب مخلّي الوضع داكن. الملف ده بيطبّق الاختيار المحفوظ على أي صفحة. */
(function () {
  try {
    var saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") {
      document.documentElement.setAttribute("data-theme", saved);
    }
  } catch (e) {}
})();
