/* Englirise admin panel: per-grade organization.
   Pure UI layer: regroups the existing لوحة المدير blocks into grade tabs
   (أولى/تانية/تالتة/عام) and section tabs (المحتوى/الامتحانات/الواجبات والحصص/الطلاب),
   locks grade pickers to the active grade and filters lists/options by it.
   No data or save-logic changes; everything degrades to the old layout on error. */
(function () {
  "use strict";
  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"]];
  var NAMES = GRADES.map(function (g) { return g[1]; });
  var TABS = [["content", "📚 المحتوى"], ["exams", "📝 الامتحانات"], ["asg", "📋 الواجبات والحصص"], ["students", "👥 الطلاب"], ["billing", "💳 الاشتراك الشهري"], ["access", "🧑‍🏫 المساعدون"]];
  var STATIC = {
    "course-form": "content", "lesson-form": "content",
    "weekly-plan-form": "content", "weekly-admin-list": "content", "adm-list": "content"
  };
  var SECTIONS = {
    "exam-manager-title": "exams", "exam-admin-results-title": "exams", "exam-reminder-title": "exams",
    "teacher-dash-title": "students", "weekly-report-title": "students", "follow-up-title": "students",
    "all-reports-title": "students", "qa-inbox-title": "students", "voice-inbox-title": "students",
    "lesson-files-title": "content", "quizq-title": "content", "vocab-title": "content",
    "asg-title": "asg", "ls-title": "asg", "placementq-title": "general"
  };
  var CARD_RULES = [
    ["تصحيحات المساعدين", "access"], ["المساعدون", "access"], ["سجل التغييرات", "access"], ["تصحيح الواجبات", "asg"],
    ["ملخص نصي", "content"], ["استيراد CSV", "content"], ["أكواد تفعيل", "content"],
    ["ورقة عمل", "content"], ["صور المفردات", "content"], ["الأخطاء الشائعة", "content"],
    ["موضوع الكتابة", "content"], ["جدولة نشر", "content"],
    ["صعوبة الأسئلة", "exams"], ["ربط سؤال", "exams"], ["السنين السابقة", "exams"],
    ["تحليلات", "students"], ["أولياء الأمور", "students"], ["غرفة الكتابة", "students"],
    ["الاقتراحات والشكاوى", "students"], ["تقييمات الدروس", "students"], ["مستواهم نازل", "students"],
    ["إجابات جاهزة", "students"], ["تقرير شهري", "students"], ["مراقبة غرفة المذاكرة", "students"],
    ["تذاكر الطلاب", "students"],
    ["لوحة الإعلانات", "general"], ["المساعدين", "general"], ["آراء الطلاب", "general"], ["نسخة احتياطية", "general"]
  ];
  var BOX_IDS = ["extras-box", "extras2-box", "extras4-box", "extras6-box"];
  var LIST_IDS = ["exam-admin-list", "adm-list", "weekly-admin-list", "asg-list", "ls-list"];
  var state = { grade: "grade12", tab: "content" };
  try {
    var sg = localStorage.getItem("ag-grade"), st = localStorage.getItem("ag-tab");
    if (sg === "general" || GRADES.some(function (g) { return g[0] === sg; })) state.grade = sg;
    if (TABS.some(function (t) { return t[0] === st; })) state.tab = st;
  } catch (e) {}
  var applying = false, countsDone = false, countsLoading = false, countsLastAttempt = 0, countsVersion = 0, countsUid = null, countsAuthWatch = false, built = false, lockedGrade = null;

  function gradeName(v) { for (var i = 0; i < GRADES.length; i++) if (GRADES[i][0] === v) return GRADES[i][1]; return ""; }
  function panel() { return document.getElementById("admin-panel"); }

  function classify(p) {
    Object.keys(STATIC).forEach(function (id) {
      var el = document.getElementById(id);
      if (el && !el.dataset.agGroup && p.contains(el)) el.dataset.agGroup = STATIC[id];
    });
    var area = p.querySelector(".exam-admin-area");
    if (area) {
      Array.prototype.forEach.call(area.children, function (ch) {
        if (ch.dataset.agGroup) return;
        if (ch.matches("header.exam-admin-heading, .exam-admin-grid, .exam-question-editor")) { ch.dataset.agGroup = "exams"; return; }
        var key = ch.getAttribute("aria-labelledby");
        if (key && SECTIONS[key]) ch.dataset.agGroup = SECTIONS[key];
      });
    }
    BOX_IDS.forEach(function (bid) {
      var box = document.getElementById(bid);
      if (!box) return;
      box.querySelectorAll(".my-courses").forEach(function (card) {
        if (card.dataset.agGroup) return;
        var h = card.querySelector("h4"), title = h ? h.textContent : "";
        var group = "general";
        for (var i = 0; i < CARD_RULES.length; i++) {
          if (title.indexOf(CARD_RULES[i][0]) >= 0) { group = CARD_RULES[i][1]; break; }
        }
        card.dataset.agGroup = group;
      });
    });
  }

  function isGradePicker(sel) {
    var grades = 0, other = 0;
    for (var i = 0; i < sel.options.length; i++) {
      var v = sel.options[i].value;
      if (v === "") continue;
      if (/^grade1[012]$/.test(v)) grades++; else other++;
    }
    return grades >= 2 && other === 0;
  }

  function lockSelect(sel, curName) {
    if (!sel._agChip) {
      var chip = document.createElement("div");
      chip.className = "ag-lock";
      sel.parentNode.insertBefore(chip, sel);
      sel._agChip = chip;
      if (sel.id) sel._agLabel = document.querySelector('label[for="' + sel.id + '"]');
    }
    sel._agChip.textContent = "🔒 الصف: " + curName;
    sel._agChip.style.display = "";
    sel.style.display = "none";
    if (sel._agLabel) sel._agLabel.style.display = "none";
    if (sel.value !== state.grade) {
      sel.value = state.grade;
      /* مفيش تسجيل دخول = مفيش داعي نبعت change: اللي سامعه بادي اللوحة
         بيحمّل بيانات المدرس كلها (سبع قرايات) لزائر مش مسجل. لو مقدرناش
         نتأكد، بنبعت زي الأول عشان لوحة المدرس ماتتأثرش. */
      var fire = function () { sel.dispatchEvent(new Event("change", { bubbles: true })); };
      var c = window.__sb;
      if (c && c.auth && c.auth.getSession) {
        try {
          c.auth.getSession().then(function (s) {
            if (s && s.data && s.data.session) fire();
          }, function () { fire(); });
        } catch (e) { fire(); }
      } else {
        fire();
      }
    }
  }

  function unlockSelect(sel) {
    if (sel._agChip) sel._agChip.style.display = "none";
    if (sel._agLabel) sel._agLabel.style.display = "";
    sel.style.display = "";
  }

  function filterOptions(sel, curName) {
    var changed = false;
    for (var i = 0; i < sel.options.length; i++) {
      var o = sel.options[i];
      if (o.value === "") { o.hidden = false; o.disabled = false; continue; }
      var txt = o.textContent || "", hide = false;
      if (curName) {
        for (var j = 0; j < NAMES.length; j++) {
          if (NAMES[j] !== curName && txt.indexOf(NAMES[j]) >= 0) { hide = true; break; }
        }
      }
      if (o.hidden !== hide) { o.hidden = hide; o.disabled = hide; }
    }
    var selOpt = sel.selectedOptions && sel.selectedOptions[0];
    if (selOpt && selOpt.hidden) { sel.value = ""; sel.dispatchEvent(new Event("change", { bubbles: true })); changed = true; }
    return changed;
  }

  function filterLists(p, curName) {
    LIST_IDS.forEach(function (id) {
      var c = document.getElementById(id);
      if (!c || !p.contains(c)) return;
      Array.prototype.forEach.call(c.children, function (row) {
        if (row.tagName === "P") { row.style.display = ""; return; }
        var txt = row.textContent || "", hide = false;
        if (curName) {
          for (var j = 0; j < NAMES.length; j++) {
            if (NAMES[j] !== curName && txt.indexOf(NAMES[j]) >= 0) { hide = true; break; }
          }
        }
        row.style.display = hide ? "none" : "";
      });
    });
  }

  function build(p) {
    if (built || document.getElementById("ag-ui")) { built = true; return; }
    built = true;
    var ui = document.createElement("div");
    ui.id = "ag-ui";

    var gtabs = document.createElement("div");
    gtabs.className = "ag-gtabs";
    GRADES.concat([["general", "عام"]]).forEach(function (g) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ag-gtab";
      b.dataset.grade = g[0];
      var span = document.createElement("span");
      span.textContent = g[1];
      var small = document.createElement("small");
      small.className = "ag-count";
      small.textContent = g[0] === "general" ? "إعلانات وأدوات مشتركة" : "";
      b.appendChild(span); b.appendChild(small);
      b.addEventListener("click", function () {
        state.grade = g[0];
        try { localStorage.setItem("ag-grade", g[0]); } catch (e) {}
        apply();
      });
      gtabs.appendChild(b);
    });
    ui.appendChild(gtabs);

    var ctx = document.createElement("div");
    ctx.className = "ag-ctx";
    ctx.id = "ag-ctx";
    ui.appendChild(ctx);

    var stabs = document.createElement("div");
    stabs.className = "ag-stabs";
    stabs.id = "ag-stabs";
    TABS.forEach(function (t) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "ag-stab";
      b.dataset.tab = t[0];
      b.textContent = t[1];
      b.addEventListener("click", function () {
        state.tab = t[0];
        try { localStorage.setItem("ag-tab", t[0]); } catch (e) {}
        apply();
      });
      stabs.appendChild(b);
    });
    ui.appendChild(stabs);

    var h4 = p.querySelector("h4");
    if (h4 && h4.nextSibling) p.insertBefore(ui, h4.nextSibling);
    else p.insertBefore(ui, p.firstChild);
  }

  function loadCounts() {
    var c = window.__sb;
    if (!c || !c.auth || !c.auth.getSession || !c.from) return;
    if (!countsAuthWatch && c.auth.onAuthStateChange) {
      countsAuthWatch = true;
      c.auth.onAuthStateChange(function (_event, session) {
        countsVersion++;
        countsDone = false;
        countsLoading = false;
        countsUid = session && session.user ? session.user.id : null;
        countsLastAttempt = 0;
        GRADES.forEach(function (g) {
          var badge = document.querySelector('.ag-gtab[data-grade="' + g[0] + '"] small');
          if (badge) badge.textContent = "";
        });
        if (countsUid) loadCounts();
      });
    }
    if (countsDone || countsLoading || Date.now() - countsLastAttempt < 30000) return;
    countsLoading = true;
    countsLastAttempt = Date.now();
    var version = ++countsVersion;
    c.auth.getSession().then(function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user ? session.user.id : null;
      if (!uid || version !== countsVersion) {
        if (version === countsVersion) { countsLoading = false; countsUid = null; }
        return;
      }
      countsUid = uid;
      var counts = { grade10: { c: 0, s: 0 }, grade11: { c: 0, s: 0 }, grade12: { c: 0, s: 0 } };
      function render() {
        GRADES.forEach(function (g) {
          var b = document.querySelector('.ag-gtab[data-grade="' + g[0] + '"] small');
          if (b) b.textContent = counts[g[0]].c + " كورسات · " + counts[g[0]].s + " طالب";
        });
      }
      function readAllGrades(table) {
        var rows = [], offset = 0, pageSize = 1000;
        function next() {
          return c.from(table).select("grade")
            .range(offset, offset + pageSize - 1)
            .then(function (r) {
              if (r.error) throw r.error;
              var page = r.data || [];
              rows = rows.concat(page);
              if (page.length === pageSize) {
                offset += pageSize;
                return next();
              }
              return rows;
            });
        }
        return next();
      }
      return Promise.all([readAllGrades("courses"), readAllGrades("profiles")]).then(function (all) {
        return c.auth.getSession().then(function (latest) {
          var current = latest && latest.data && latest.data.session;
          if (version !== countsVersion || !current || !current.user || current.user.id !== uid) return;
          all[0].forEach(function (x) { if (counts[x.grade]) counts[x.grade].c++; });
          all[1].forEach(function (x) { if (counts[x.grade]) counts[x.grade].s++; });
          countsDone = true;
          countsLoading = false;
          render();
        });
      });
    }).catch(function () {
      if (version !== countsVersion) return;
      countsLoading = false;
      c.auth.getSession().then(function (latest) {
        var current = latest && latest.data && latest.data.session;
        if (!current || !current.user || current.user.id !== countsUid) return;
        GRADES.forEach(function (g) {
          var b = document.querySelector('.ag-gtab[data-grade="' + g[0] + '"] small');
          if (b) b.textContent = "تعذر تحميل الأعداد — ستتم إعادة المحاولة";
        });
      }).catch(function () {});
    });
  }

  function apply() {
    if (applying) return;
    applying = true;
    try {
      var p = panel();
      if (!p) return;
      classify(p);
      var general = state.grade === "general";
      var curName = general ? "" : gradeName(state.grade);

      Array.prototype.forEach.call(p.querySelectorAll("[data-ag-group]"), function (el) {
        var g = el.dataset.agGroup;
        var show = general ? (g === "general") : (g !== "general" && g === state.tab);
        el.style.display = show ? "" : "none";
      });
      BOX_IDS.forEach(function (bid) {
        var box = document.getElementById(bid);
        if (!box) return;
        var any = false;
        box.querySelectorAll("[data-ag-group]").forEach(function (el) { if (el.style.display !== "none") any = true; });
        box.style.display = any ? "" : "none";
      });

      Array.prototype.forEach.call(document.querySelectorAll(".ag-gtab"), function (b) {
        b.classList.toggle("on", b.dataset.grade === state.grade);
      });
      Array.prototype.forEach.call(document.querySelectorAll(".ag-stab"), function (b) {
        b.classList.toggle("on", b.dataset.tab === state.tab);
      });
      var onTab = document.querySelector(".ag-stab.on");
      if (onTab && onTab.dataset.tab === "access" && onTab.scrollIntoView) {
        try { onTab.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) {}
      }
      var ctx = document.getElementById("ag-ctx"), stabs = document.getElementById("ag-stabs");
      if (ctx) {
        ctx.style.display = general ? "none" : "";
        ctx.textContent = "";
        ctx.appendChild(document.createTextNode("🔒 شغال دلوقتي على "));
        var b = document.createElement("b");
        b.textContent = curName;
        ctx.appendChild(b);
        ctx.appendChild(document.createTextNode(" — كل الأدوات اللي تحت خاصة بالصف ده بس"));
      }
      if (stabs) stabs.style.display = general ? "none" : "";
      var gt = p.querySelector(".ag-gtabs");
      if (gt) gt.style.display = lockedGrade ? "none" : "";

      Array.prototype.forEach.call(p.querySelectorAll("select"), function (sel) {
        if (isGradePicker(sel)) {
          if (general) unlockSelect(sel); else lockSelect(sel, curName);
        } else {
          filterOptions(sel, general ? "" : curName);
        }
      });
      filterLists(p, general ? "" : curName);
      if (!countsDone) loadCounts();
    } finally {
      applying = false;
    }
  }

  window.__agLockGrade = function (g) {
    if (!GRADES.some(function (x) { return x[0] === g; })) return;
    lockedGrade = g;
    state.grade = g;
    apply();
  };

  var timer = null;
  function scheduleApply() {
    if (timer) return;
    timer = setTimeout(function () { timer = null; apply(); }, 250);
  }

  var initialized = false;
  function init() {
    if (initialized) return;
    var p = panel();
    if (!p || p.hidden) return;
    initialized = true;
    build(p);
    classify(p);
    apply();
    loadCounts();
    new MutationObserver(function () { scheduleApply(); }).observe(p, { childList: true, subtree: true });
  }

  function watchPanel() {
    var p = panel();
    if (!p) return;
    init();
    if (!initialized) {
      try { new MutationObserver(init).observe(p, { attributes: true, attributeFilter: ["hidden"] }); } catch (e) {}
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchPanel);
  else watchPanel();
})();
