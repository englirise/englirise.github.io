/* تنظيم قايمة لوحة التحكم: الشاشات المتفرقة بتتجمّع في أقسام منطقية،
   مع بحث سريع فوق القايمة. الأزرار نفسها بتتنقل مكانها (مش بتتعاد) عشان
   كل شاشة تفضل شغالة زي ما هي، والأذونات بتفضل زي ما admin-access بيحددها. */
(function () {
  "use strict";
  var SECTIONS = [
    { id: "content", title: "المحتوى", screens: ["courses", "content", "slots", "shadowing", "reading", "terms", "units", "homework", "exams", "transcripts", "quiz", "words", "weekplan", "voice", "recitation", "termplan"] },
    { id: "skills", title: "كورس المهارات", screens: ["listening", "listeningq", "listenscripts", "grammar", "writing", "skills"] },
    { id: "students", title: "الطلبة", screens: ["students", "followup", "deviceRequests", "logins", "chat", "messagesHub", "tickets"] },
    /* المساعدون والصلاحيات قسم لوحده: كريم كان بيدوّر عليهم جوه «الطلبة» وبيتلخبط.
       الفصل في التنقل بس — نفس الشاشة ونفس الأذونات (admin-access). */
    { id: "staff", title: "المساعدون والصلاحيات", screens: ["assistants"] },
    { id: "money", title: "المال والاشتراكات", screens: ["subs", "invoices", "coupons", "books", "codes", "certificates"] },
    { id: "site", title: "الموقع", screens: ["texts", "covers", "branding", "announcements", "font"] },
    { id: "reports", title: "التقارير", screens: ["analytics", "numbers", "results", "report", "health", "weekly"] },
    { id: "system", title: "النظام", screens: ["features", "dailyPush", "unlock", "tools", "backup"] }
  ];
  var STORE = "adm-nav-open";

  function openSet() {
    try {
      var raw = localStorage.getItem(STORE);
      var a = raw ? JSON.parse(raw) : null;
      return Array.isArray(a) ? a : null;
    } catch (e) { return null; }
  }
  function saveOpen(set) {
    try { localStorage.setItem(STORE, JSON.stringify(Object.keys(set))); } catch (e) {}
  }

  function build() {
    var nav = document.getElementById("adm-nav");
    if (!nav || nav.dataset.grouped === "1") return;
    var btns = Array.prototype.slice.call(nav.querySelectorAll(".adm-navbtn"));
    if (!btns.length) return;
    nav.dataset.grouped = "1";

    var byScreen = {};
    btns.forEach(function (b) { byScreen[b.getAttribute("data-screen")] = b; });

    var used = {};
    var wrap = document.createElement("div");
    wrap.className = "adm-nav-groups";

    var search = document.createElement("input");
    search.type = "search";
    search.className = "adm-search adm-nav-search";
    search.placeholder = "دوّر على شاشة…";
    search.setAttribute("aria-label", "بحث في شاشات اللوحة");
    nav.insertBefore(search, nav.firstChild);

    var scope = document.getElementById("adm-scope");
    if (scope) nav.insertBefore(scope, search.nextSibling);

    var opened = openSet();
    var activeScreen = null;
    try {
      var on = nav.querySelector(".adm-navbtn.on");
      activeScreen = on && on.getAttribute("data-screen");
    } catch (e) {}

    SECTIONS.forEach(function (sec) {
      var box = document.createElement("section");
      box.className = "adm-nav-sec";
      box.setAttribute("data-sec", sec.id);
      var head = document.createElement("button");
      head.type = "button";
      head.className = "adm-nav-sec-h";
      head.innerHTML = '<span>' + sec.title + '</span><i aria-hidden="true">▾</i>';
      var body = document.createElement("div");
      body.className = "adm-nav-sec-b";
      var count = 0;
      sec.screens.forEach(function (s) {
        var b = byScreen[s];
        if (!b) return;
        used[s] = 1;
        body.appendChild(b);
        count++;
      });
      if (!count) return;
      /* مفيش اختيار محفوظ؟ كل الأقسام مفتوحة — عشان محدش يحس إن تاب اختفى. */
      var isOpen = opened ? (opened.length ? opened.indexOf(sec.id) >= 0 : true) : true;
      if (isOpen) box.classList.add("open");
      head.addEventListener("click", function () {
        box.classList.toggle("open");
        var set = {};
        Array.prototype.forEach.call(wrap.querySelectorAll(".adm-nav-sec.open"), function (s) { set[s.getAttribute("data-sec")] = 1; });
        saveOpen(set);
      });
      box.appendChild(head);
      box.appendChild(body);
      wrap.appendChild(box);
    });

    var rest = btns.filter(function (b) { return !used[b.getAttribute("data-screen")]; });
    if (rest.length) {
      var box = document.createElement("section");
      box.className = "adm-nav-sec open";
      box.setAttribute("data-sec", "other");
      var head = document.createElement("button");
      head.type = "button";
      head.className = "adm-nav-sec-h";
      head.innerHTML = '<span>شاشات تانية</span><i aria-hidden="true">▾</i>';
      var body = document.createElement("div");
      body.className = "adm-nav-sec-b";
      rest.forEach(function (b) { body.appendChild(b); });
      head.addEventListener("click", function () { box.classList.toggle("open"); });
      box.appendChild(head);
      box.appendChild(body);
      wrap.appendChild(box);
    }

    nav.appendChild(wrap);
    btns.forEach(function (b) { if (b.parentNode === nav) nav.removeChild(b); });

    /* الأقسام الفاضية (كل شاشاتها مش مسموحة للمساعد) بتختفي */
    function syncVisible() {
      Array.prototype.forEach.call(wrap.querySelectorAll(".adm-nav-sec"), function (sec) {
        var visible = Array.prototype.some.call(sec.querySelectorAll(".adm-navbtn"), function (b) {
          return !b.hidden && b.style.display !== "none";
        });
        sec.style.display = visible ? "" : "none";
      });
    }
    syncVisible();

    var obs = new MutationObserver(syncVisible);
    btns.forEach(function (b) {
      obs.observe(b, { attributes: true, attributeFilter: ["hidden", "style", "class"] });
    });

    search.addEventListener("input", function () {
      var q = search.value.trim();
      Array.prototype.forEach.call(wrap.querySelectorAll(".adm-nav-sec"), function (sec) {
        var any = false;
        Array.prototype.forEach.call(sec.querySelectorAll(".adm-navbtn"), function (b) {
          var hit = !q || (b.textContent || "").indexOf(q) >= 0;
          b.style.visibility = hit ? "" : "hidden";
          b.style.height = hit ? "" : "0";
          b.style.padding = hit ? "" : "0";
          b.style.margin = hit ? "" : "0";
          b.style.overflow = hit ? "" : "hidden";
          if (hit && !b.hidden && b.style.display !== "none") any = true;
        });
        if (q) {
          sec.classList.add("open");
          sec.style.display = any ? "" : "none";
        } else {
          sec.style.display = "";
          Array.prototype.forEach.call(sec.querySelectorAll(".adm-navbtn"), function (b) {
            b.style.visibility = ""; b.style.height = ""; b.style.padding = ""; b.style.margin = ""; b.style.overflow = "";
          });
          syncVisible();
        }
      });
    });
  }

  var CSS = ""
    + ".adm-nav-search{margin:0 0 10px;width:100%}"
    + ".adm-nav-groups{display:flex;flex-direction:column;gap:6px}"
    + ".adm-nav-sec{border:1px solid rgba(255,255,255,.07);border-radius:12px;overflow:hidden;background:rgba(255,255,255,.02)}"
    + ".adm-nav-sec-h{display:flex;align-items:center;justify-content:space-between;width:100%;border:0;background:transparent;color:inherit;font:800 .82rem/1 'Cairo',system-ui;padding:11px 12px;cursor:pointer;letter-spacing:.2px}"
    + ".adm-nav-sec-h i{transition:transform .16s ease;font-style:normal;opacity:.7}"
    + ".adm-nav-sec.open .adm-nav-sec-h i{transform:rotate(180deg)}"
    + ".adm-nav-sec-b{display:none;padding:0 8px 8px}"
    + ".adm-nav-sec.open .adm-nav-sec-b{display:block}"
    + ".adm-nav-sec-b .adm-navbtn{width:100%;text-align:start;margin:2px 0}";

  function inject() {
    if (document.getElementById("adm-nav-css")) return;
    var st = document.createElement("style");
    st.id = "adm-nav-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function boot() {
    inject();
    build();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  /* admin-app بيرسم الشاشة الأولى بعد التحميل — بنعيد المحاولة لو القايمة مش جاهزة */
  setTimeout(build, 1500);
})();
