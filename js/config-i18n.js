var CONFIG = {
  whatsapp: "https://wa.me/201558582141?text=%D8%B9%D8%A7%D9%8A%D8%B2%20%D8%A3%D8%B9%D8%B1%D9%81%20%D8%AA%D9%81%D8%A7%D8%B5%D9%8A%D9%84%20%D8%A7%D9%84%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83%20%D9%81%D9%8A%20%D9%83%D9%88%D8%B1%D8%B3%D8%A7%D8%AA%20Englirise",
  telegram: "https://t.me/+201558582141",
  youtube: "https://youtube.com/@englirisekareemfarrag?si=IuMA9s7EIcxjmHI4",
  facebook: "https://www.facebook.com/share/1NAsK1J85s/",
  instagram: "https://www.instagram.com/englirise__kareem_farrag?evlk=ajA2Ym0wcTlweXg2",
  stats: []
};

(function () {

  var currentLang = "ar";
  var arToEn = window.__ENG_DICT || {};
  /* تحميل القاموس عند الحاجة بس (تبديل اللغة أو فتح الموقع بإنجليزي). */
  var __dictLoading = false, __dictWaiters = [];
  function ensureDict(cb) {
    if (window.__ENG_DICT) { arToEn = window.__ENG_DICT; buildEnToAr(); cb(); return; }
    __dictWaiters.push(cb);
    if (__dictLoading) return;
    __dictLoading = true;
    var v = "";
    try {
      var ref = document.querySelector('script[src*="?v="]');
      var m = ref && ref.getAttribute("src").match(/\?v=[^&]+/);
      if (m) v = m[0];
    } catch (e) {}
    function flush() {
      __dictLoading = false;
      if (window.__ENG_DICT) { arToEn = window.__ENG_DICT; buildEnToAr(); }
      var w = __dictWaiters; __dictWaiters = [];
      w.forEach(function (f) { try { f(); } catch (e) {} });
    }
    var el = document.createElement("script");
    el.src = "js/i18n-dict.js" + v;
    el.onload = flush;
    el.onerror = flush;
    document.head.appendChild(el);
  }
  var enToAr = {};
  function buildEnToAr() {
    enToAr = {};
    Object.keys(arToEn).forEach(function (key) { enToAr[arToEn[key]] = key; });
  }
  buildEnToAr();
  /* ترجمة العبارات اللي فيها أرقام بتتغيّر (عدّ الدروس والملفات...) */
  var AR_NOUN = { "درس": "lesson", "دروس": "lessons", "ملف": "file", "ملفات": "files", "تدريب": "practice",
    "تدريبات": "practice", "امتحان": "exam", "امتحانات": "exams", "سؤال": "question", "أسئلة": "questions",
    "وحدة": "unit", "وحدات": "units", "جزء": "part", "أجزاء": "parts", "كلمة": "word" };
  function ARD(v) {
    var map = { "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9" };
    return String(v).replace(/[0-9]/g, function (d) { return map[d]; });
  }
  var EN_DAYS = { "السبت":"Sat", "الأحد":"Sun", "الاثنين":"Mon", "الثلاثاء":"Tue", "الأربعاء":"Wed", "الخميس":"Thu", "الجمعة":"Fri" };
  var EN_MONTHS = { "يناير":"January", "فبراير":"February", "مارس":"March", "أبريل":"April", "مايو":"May", "يونيو":"June", "يوليو":"July", "أغسطس":"August", "سبتمبر":"September", "أكتوبر":"October", "نوفمبر":"November", "ديسمبر":"December" };
  /* «السبت 19 ديسمبر» ← «Sat 19 December» */
  function weekdayDate(t) {
    var m = t.match(/^(السبت|الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة)\s+(\S+)\s+(\S+)$/);
    if (!m) return null;
    var mon = EN_MONTHS[m[3]];
    if (!mon) return null;
    return EN_DAYS[m[1]] + " " + ARD(m[2]) + " " + mon;
  }
  function enPattern(t) {
    /* الأرقام العربية بتيجي محاطة بعلامات عزل اتجاه (U+2066..U+2069) فبتخلي
       المطابقة تفشل. بنشيلها قبل أي مطابقة. */
    t = t.replace(/[\u2066-\u2069\u200e\u200f]/g, "");
    var m;
    if ((m = t.match(/^كتبت\s*([0-9\u0660-\u0669]+)\s*من\s*([0-9\u0660-\u0669]+)$/))) { var ax = function (v) { return v.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); }; return "Typed " + ax(m[1]) + " of " + ax(m[2]); }
    if ((m = t.match(/^(.*?)\s*·\s*جزء\s*([0-9\u0660-\u0669]+)$/))) { var pn = m[2].replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); return m[1] + " · Part " + pn; }
    /* اسم المستوى في هيدر صفحة المستوى: النص ممكن يجي «فوق المتوسط» لوحده أو « · فوق المتوسط» أو «B2 · فوق المتوسط». */
    var LN = { "مبتدئ":"Beginner", "أساسي":"Elementary", "متوسط":"Intermediate", "فوق المتوسط":"Upper-intermediate", "متقدم":"Advanced", "إتقان":"Mastery" };
    var t2 = t.replace(/^[\s·]+/, "").trim();
    if (LN[t2]) return t.replace(t2, LN[t2]);
    if ((m = t2.match(/^([A-C][12])\s*·\s*(.+)$/)) && LN[m[2].trim()]) return t.replace(m[2].trim(), LN[m[2].trim()]);
    if ((m = t.match(/^الوحدة\s*(\d+)\s*[—-]\s*(.+)$/))) return "Unit " + m[1] + " — " + m[2];
    if ((m = t.match(/^([0-9\d\u0660-\u0669]+)\s*درس$/))) { var ln = m[1].replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); return ln === "1" ? "1 lesson" : ln + " lessons"; }
    if ((m = t.match(/^([0-9\d\u0660-\u0669]+)\s*(مستوى|مستويات)$/))) { var lvn = m[1].replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); return lvn === "1" ? "1 level" : lvn + " levels"; }
    if ((m = t.match(/^([0-9\d\u0660-\u0669]+)\s*(وحدة|وحدات)$/))) { var un = m[1].replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }); return un === "1" ? "1 unit" : un + " units"; }
    if (/^افتح المرحلة\s*←$/.test(t.trim())) return "Open the stage →";
    if (t.trim() === "افتح المرحلة") return "Open the stage";
    if ((m = t.match(/^الشهر\s*(الأول|الثاني|الثالث|الرابع|الخامس|السادس)$/))) return ({ "الأول": "Month one", "الثاني": "Month two", "الثالث": "Month three", "الرابع": "Month four", "الخامس": "Month five", "السادس": "Month six" })[m[1]];
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " and " + m[2];
    if ((m = t.match(/^([0-9\d]+)\s*دروس في الشهر$/))) return ARD(m[1]) + " lessons a month";
    if ((m = t.match(/^([0-9\d]+)\s*دروس$/))) return ARD(m[1]) + " lessons";
    if ((m = t.match(/^([0-9\d]+)\s*وحدات$/))) return ARD(m[1]) + " units";
    if ((m = t.match(/^([0-9\d]+)\s*سؤالًا$/))) return ARD(m[1]) + " questions";
    if ((m = t.match(/^([0-9\d]+)\s*ملفات$/))) return ARD(m[1]) + " files";
    if ((m = t.match(/^([0-9\d]+)\s*جنيه$/))) return ARD(m[1]) + " EGP";
    if ((m = t.match(/^(\d+)\s*(درس|دروس|ملف|ملفات|تدريب|تدريبات|امتحان|امتحانات|سؤال|أسئلة|وحدة|وحدات|جزء|أجزاء)$/))) {
      var w = AR_NOUN[m[2]];
      return w ? (m[1] + " " + w) : null;
    }
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)\s*درس$/))) return "Completed " + m[1] + " of " + m[2] + " lessons";
    if ((m = t.match(/^(\d+)\/(\d+)\s*درس$/))) return m[1] + "/" + m[2] + " lessons";
    if ((m = t.match(/^فاضلك\s*(\d+)\s*دروس/))) return m[1] + " lessons left";
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)$/))) return "Completed " + m[1] + " of " + m[2];
    if ((m = t.match(/^(\d+)\s*محاضرة\s*·\s*(\d+)\s*تدريب\s*·\s*(\d+)\s*ملف$/)))
      return m[1] + " lectures · " + m[2] + " practice · " + m[3] + " files";
    if ((m = t.match(/^(\d+)\s*جنيه$/))) return m[1] + " EGP";
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " & " + m[2];
    if ((m = t.match(/^اختبار نهاية الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " final test";
    if ((m = t.match(/^الدرس\s*(\d+)$/))) return "Lesson " + m[1];
    if ((m = t.match(/^الوحدة\s*(\d+)$/))) return "Unit " + m[1];
    if ((m = t.match(/^دروس الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " lessons";
    if ((m = t.match(/^حوالي\s*(\d+)\s*دقيقة$/))) return "About " + m[1] + " minutes";
    if ((m = t.match(/^تمارين\s*\((\d+)\)$/))) return "Exercises (" + m[1] + ")";
    if ((m = t.match(/^خلصت\s*(\d+)\s*من\s*(\d+)\s*مهمة$/))) return "Completed " + m[1] + " of " + m[2] + " tasks";
    if ((m = t.match(/^خطة\s*(\d+)\s*يوم من النهاردة$/))) return m[1] + "-day plan from today";
    if ((m = t.match(/^فاضل\s*(\d+)\s*يوم على أقرب امتحان$/))) return m[1] + " days to the next exam";
    if ((m = t.match(/^الخطة كلها\s*\((\d+)\s*مهمة جاية\)$/))) return "The whole plan (" + m[1] + " tasks ahead)";
    if ((m = t.match(/^⏰ عليك\s*(\d+)\s*مهمة متراكمة$/))) return "⏰ You have " + m[1] + " tasks behind";
    if ((m = t.match(/^📖 ذاكر:\s*(.+)$/))) return "📖 Study: " + m[1];
    if ((m = t.match(/^✍️ اختبر نفسك:\s*(.+)$/))) return "✍️ Test yourself: " + m[1];
    if ((m = t.match(/^كمّل مذاكرتك:\s*(.+)$/))) return "Carry on: " + m[1];
    if ((m = t.match(/^النهاردة\s*—\s*(.+)$/))) return "Today — " + (weekdayDate(m[1]) || m[1]);
    if ((m = t.match(/^تقدّمك:\s*(\d+)\s*من\s*(\d+)\s*درس\s*\((\d+)%\)$/))) return "Your progress: " + m[1] + " of " + m[2] + " lessons (" + m[3] + "%)";
    if ((m = t.match(/^الجزء\s*(\d+)\s*من\s*(\d+)$/))) return "Part " + m[1] + " of " + m[2];
    if ((m = t.match(/^جرّب تاني$/))) return "Try again";
    if ((m = weekdayDate(t))) return m;
    return null;
  }
  function translatePage(lang) {
    var toEnglish = lang === "en";
    /* مفيش قاموس لسه؟ نجيبه وبعدها نترجم. */
    if (toEnglish && !window.__ENG_DICT && !Object.keys(arToEn).length) {
      ensureDict(function () { translatePage("en"); });
      return;
    }
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var raw = node.nodeValue;
      var trimmed = raw.trim();
      /* بنحفظ النص العربي الأصلي على العُقدة وقت الترجمة، عشان الرجوع للعربي
         يرجّعه زي ما كان بالظبط — الجمل اللي بتترجم بقاعدة (زي «Unit 1
         lessons») مالهاش مقابل في القاموس فكانت بتفضل إنجليزي. */
      if (!toEnglish && node.__en && raw === node.__en && node.__ar != null) {
        node.nodeValue = node.__ar;
        return;
      }
      var translated = (toEnglish ? arToEn : enToAr)[trimmed];
      if (!translated && toEnglish) translated = enPattern(trimmed);
      if (!translated && toEnglish && /^الوحدات المعلّمة «مجاني»/.test(trimmed)) {
        /* السطر ده بيتكتب من جديد بعد الترجمة (بيتحدّث بالسعر)، فمش بيطابق
           القاموس بالحرف. بنترجمه من أوله مهما كانت الأرقام. */
        translated = "Units marked “Free” are available without an activation code. Prices and plans are all on the pricing page.";
      }
      if (translated) {
        var out = raw.replace(trimmed, translated);
        if (toEnglish) { node.__ar = raw; node.__en = out; }
        node.nodeValue = out;
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[placeholder], [title], [aria-label]"), function (element) {
      ["placeholder", "title", "aria-label"].forEach(function (attribute) {
        var value = element.getAttribute(attribute);
        var translated = value && (toEnglish ? arToEn : enToAr)[value.trim()];
        if (translated) element.setAttribute(attribute, translated);
      });
    });
    currentLang = lang;
    document.documentElement.lang = toEnglish ? "en" : "ar";
    document.documentElement.dir = toEnglish ? "ltr" : "rtl";
    document.title = toEnglish ? "EngliriseKareemFarrag | Raise Your English" : "EngliriseKareemFarrag | Raise Your English";
    var languageButton = document.getElementById("langButton");
    if (languageButton) {
      languageButton.textContent = toEnglish ? "AR" : "EN";
      languageButton.setAttribute("aria-label", toEnglish ? "AR — Switch to Arabic" : "EN — Switch to English");
      languageButton.title = toEnglish ? "العربية" : "English";
    }
    var menu = document.getElementById("menu");
    if (menu) menu.setAttribute("aria-label", toEnglish ? "Main menu" : "القائمة");
    try { localStorage.setItem("site-language", lang); } catch (e) {}
    /* نصوص الموقع اللي ليها ترجمة محفوظة من اللوحة بتتكتب بعد الترجمة. */
    try { if (window.engApplyText) window.engApplyText(); } catch (e) {}
  }
  /* بعض الأجزاء بتترسم بعد تحميل الصفحة (زرار التثبيت مثلًا)، فبنعيد الترجمة بعد ما تظهر. */
  window.translatePage = translatePage;
  function retranslate() { if (currentLang === "en") translatePage("en"); }
  window.addEventListener("load", retranslate);
  setTimeout(retranslate, 3200);
  /* أجزاء كتير بتترسم بعد الترجمة (القائمة، الكروت، أزرار تحت الصفحة)، فكانت
     تفضل عربي وسط صفحة إنجليزي. بنراقب الصفحة ونترجم أي جزء جديد بيظهر. */
  (function () {
    if (!window.MutationObserver) return;
    var queued = false;
    var obs = new MutationObserver(function () {
      if (currentLang !== "en" || queued) return;
      queued = true;
      setTimeout(function () { queued = false; if (currentLang === "en") translatePage("en"); }, 150);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  })();

  var root = document.documentElement;
  var themeButton = document.getElementById("tb");
  var menuButton = document.getElementById("mb");
  var menu = document.getElementById("menu");

  try {
    var savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      root.setAttribute("data-theme", savedTheme);
    }
  } catch (e) {}

  function updateThemeLabel() {
    if (!themeButton) return;
    var isLight = root.getAttribute("data-theme") === "light";
    themeButton.setAttribute("aria-label", isLight ? "تفعيل الوضع الداكن" : "تفعيل الوضع الفاتح");
    themeButton.setAttribute("title", isLight ? "الوضع الداكن" : "الوضع الفاتح");
  }
  updateThemeLabel();
  var languageButton = document.getElementById("langButton");
  if (languageButton) languageButton.addEventListener("click", function () { translatePage(currentLang === "ar" ? "en" : "ar"); });
  try { if (localStorage.getItem("site-language") === "en") translatePage("en"); } catch (e) {}

  if (themeButton) themeButton.addEventListener("click", function () {
    var nextTheme = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", nextTheme);
    try { localStorage.setItem("theme", nextTheme); } catch (e) {}
    updateThemeLabel();
  });

  function closeMenu() {
    if (!menu || !menuButton) return;
    menu.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }

  if (menuButton && menu) menuButton.addEventListener("click", function () {
    var isOpen = menu.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  if (menu) menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenu();
  });

  Array.prototype.forEach.call(document.querySelectorAll(".tgl"), function (button) {
    button.addEventListener("click", function () {
      var units = document.getElementById(button.getAttribute("aria-controls"));
      var isOpen = units.classList.toggle("open");
      button.setAttribute("aria-expanded", String(isOpen));
      button.querySelector("span").textContent = isOpen ? "إخفاء الدروس" : "شوف الدروس";
    });
  });

  function makeLink(label, href, className) {
    var anchor = document.createElement("a");
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    if (className) anchor.className = className;
    anchor.setAttribute("aria-label", label);
    return anchor;
  }

  /* الصفحات اللي مش الرئيسية (زي صفحة الدخول) مفيهاش #actions ولا #stats
     ولا #note، فبنتخطاها بدل ما السكربت يقع على عنصر مش موجود. */
  var actions = document.getElementById("actions");
  if (actions) {
    [
      [currentLang === "en" ? "Facebook" : "فيسبوك", CONFIG.facebook],
      [currentLang === "en" ? "Instagram" : "إنستجرام", CONFIG.instagram],
      [currentLang === "en" ? "YouTube" : "يوتيوب", CONFIG.youtube],
      [currentLang === "en" ? "Telegram" : "تيليجرام", (window.engTg ? window.engTg() : "") || CONFIG.telegram],
      [currentLang === "en" ? "WhatsApp" : "واتساب", (window.engWa ? window.engWa() : "") || CONFIG.whatsapp]
    ].forEach(function (item) {
      if (!item[1]) return;
      var anchor = makeLink(item[0], item[1], "btn");
      var span = document.createElement("span");
      span.textContent = item[0];
      anchor.appendChild(span);
      actions.appendChild(anchor);
    });
  }

  var noteEl = document.getElementById("note");
  if (noteEl && (CONFIG.whatsapp || CONFIG.telegram || CONFIG.youtube)) {
    noteEl.textContent =
      "للاستفسار عن الكورسات وطريقة الاشتراك، اختار وسيلة التواصل المناسبة.";
  }

  var stats = document.getElementById("stats");
  if (stats) CONFIG.stats.forEach(function (item) {
    if (!Array.isArray(item) || item.length < 2) return;
    var wrapper = document.createElement("div");
    var value = document.createElement("b");
    var label = document.createElement("small");
    value.textContent = item[1];
    label.textContent = item[0];
    wrapper.appendChild(value);
    wrapper.appendChild(label);
    stats.appendChild(wrapper);
  });

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
