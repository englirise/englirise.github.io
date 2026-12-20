/* خط الموقع — كريم يختار خط الموقع من لوحة التحكم، والاختيار بيتطبق على كل
   الصفحات لكل الزائرين. الاختيار متخزّن في site_images بمفتاح font.site
   (نفس الجدول اللي نصوص وصور الموقع بتستخدمه، وقراءته متاحة للزوار).
   الافتراضي Cairo = الخط الحالي، فلو مفيش اختيار محفوظ مفيش أي تغيير. */
(function () {
  "use strict";
  var API = "https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var LS = "eg-font";

  /* نفس القايمة اللي في شاشة «الخط» في اللوحة. زوّد خط هنا وهناك. */
  var FONTS = {
    cairo: { n: "Cairo", q: "Cairo:wght@400;600;700;800" },
    tajawal: { n: "Tajawal", q: "Tajawal:wght@400;500;700;800" },
    almarai: { n: "Almarai", q: "Almarai:wght@400;700;800" },
    plex: { n: "IBM Plex Sans Arabic", q: "IBM+Plex+Sans+Arabic:wght@400;500;600;700" },
    kufi: { n: "Noto Kufi Arabic", q: "Noto+Kufi+Arabic:wght@400;600;700" },
    rubik: { n: "Rubik", q: "Rubik:wght@400;500;700" }
  };

  function head() { return document.head || document.getElementsByTagName("head")[0]; }

  function apply(id) {
    var f = FONTS[id];
    if (!f) return;
    try { document.documentElement.setAttribute("data-font", id); } catch (e) {}
    var link = document.getElementById("eg-font-link");
    var css = document.getElementById("eg-font-apply");
    if (id === "cairo") {
      /* الخط الحالي: مفيش أي تحميل ولا تجاوز، الصفحة زي ما هي. */
      if (link) link.parentNode.removeChild(link);
      if (css) css.parentNode.removeChild(css);
      return;
    }
    if (!link) {
      link = document.createElement("link");
      link.id = "eg-font-link";
      link.rel = "stylesheet";
      head().appendChild(link);
    }
    var href = "https://fonts.googleapis.com/css2?family=" + f.q + "&display=swap";
    if (link.getAttribute("href") !== href) link.setAttribute("href", href);
    if (!css) {
      css = document.createElement("style");
      css.id = "eg-font-apply";
      head().appendChild(css);
    }
    /* الخط بيغلب أي خط تاني في الصفحة، ومابيمسّش أيقونات الـSVG. */
    css.textContent = "html body,html body *:not(svg):not(svg *){font-family:'" + f.n + "',Tahoma,'Segoe UI',sans-serif!important}";
  }

  try {
    var saved = localStorage.getItem(LS);
    if (saved && saved !== "cairo") apply(saved);
  } catch (e) {}

  fetch(API + "?select=url&key=eq.font.site", {
    headers: { apikey: KEY, Authorization: "Bearer " + KEY },
    cache: "no-store"
  }).then(function (r) { return r.ok ? r.json() : []; })
    .then(function (rows) {
      var v = (rows && rows[0] && rows[0].url) || "cairo";
      if (!FONTS[v]) v = "cairo";
      try { localStorage.setItem(LS, v); } catch (e) {}
      apply(v);
    })
    .catch(function () {});

  window.EGFont = { apply: apply, fonts: FONTS };
})();
