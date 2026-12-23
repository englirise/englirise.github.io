/* شاشة «الترم» — تحكم كريم في اللي الطالب بيشوفه: الترم الأول، التاني، أو الاتنين.
   التخزين في site_images بمفتاح terms.config (قراءة للكل، كتابة للأدمن)، وكل
   صف ليه إعداد لوحده. تقسيم الوحدات: 1-6 ترم أول و7-12 ترم تاني، وأي وحدة
   ممكن تتنقل بضغطة لو المنهج اتقسّم غير كده.

   الشاشة دي هي المصدر الوحيد للتعديل — صفحة الكورس وكروت الشهور وصفحة الشهر
   كلهم بيقروا نفس المفتاح عن طريق js/term-gate.js. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var ROW_KEY = "terms.config";
  var GRADES = [
    ["grade9", "تالتة إعدادي"],
    ["grade10", "أولى ثانوي"],
    ["grade11", "تانية ثانوي"],
    ["grade12", "تالتة ثانوي"]
  ];
  var MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];

  function client() { return window.__sb; }

  function normGrade(g) { g = String(g || "").toLowerCase(); return /^\d{1,2}$/.test(g) ? "grade" + g : g; }

  window.ADM_SCREENS.terms = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var state = {
      grade: "grade12",
      cfg: { grades: {} },
      lessons: [],
      titles: {},
      dirty: false
    };

    host.appendChild(el("p", "adm-hint",
      "هنا بتحدد الطالب بيشوف أنهي ترم. الوحدات 1-6 هي الترم الأول و7-12 الترم التاني، وكل شهر وحدتين. " +
      "لما تقفل ترم، كروت شهوره ودروسه وامتحاناته بتختفي من المنصة كلها، والباقي بيتظبط مكانه من غير فراغ. " +
      "الاشتراكات المدفوعة مش بتتأثر: اللي دفع شهر بيفضل محسوب له زي ما هو."));

    var tabs = el("div", "adm-tabs");
    host.appendChild(tabs);
    var body = el("div", "adm-list");
    host.appendChild(body);

    /* ---------------- قراءة ---------------- */
    function loadConfig() {
      return client().from("site_images").select("key,url").eq("key", ROW_KEY).then(function (r) {
        if (!r.error && r.data && r.data[0] && r.data[0].url) {
          try {
            var d = JSON.parse(r.data[0].url);
            if (d && d.grades) state.cfg = d;
          } catch (e) {}
        }
        if (!state.cfg.grades) state.cfg.grades = {};
      }, function () {});
    }

    function loadGrade() {
      var g = state.grade;
      var jobs = [
        client().rpc("course_outline", { p_grade: g }),
        client().from("unit_titles").select("grade,unit,title").eq("grade", g)
      ];
      return Promise.all(jobs).then(function (res) {
        var outline = res[0] && res[0].data;
        if (typeof outline === "string") { try { outline = JSON.parse(outline); } catch (e) { outline = null; } }
        state.lessons = (outline && outline.lessons) || [];
        var rows = (res[1] && !res[1].error && res[1].data) || [];
        state.titles = {};
        rows.forEach(function (x) { state.titles[Number(x.unit)] = x.title; });
      }, function () { state.lessons = []; state.titles = {}; });
    }

    /* ---------------- حساب ---------------- */
    function gcfg() {
      var raw = state.cfg.grades[state.grade];
      if (!raw) { raw = state.cfg.grades[state.grade] = { visible: 0, units: {}, note: "" }; }
      raw.units = raw.units && typeof raw.units === "object" ? raw.units : {};
      raw.visible = Number(raw.visible) || 0;
      return raw;
    }
    function unitTerm(u) {
      var ov = gcfg().units[u];
      if (ov === 1 || ov === 2 || ov === "1" || ov === "2") return Number(ov);
      return Number(u) >= 7 ? 2 : 1;
    }
    function unitLessons(u) {
      return state.lessons.filter(function (l) { return Number(l.unit) === Number(u); }).length;
    }
    function unitsWithContent() {
      var set = {};
      Object.keys(state.titles).forEach(function (k) { set[Number(k)] = 1; });
      state.lessons.forEach(function (l) { if (Number(l.unit)) set[Number(l.unit)] = 1; });
      /* الوحدات الستة الأولى بتظهر دايمًا حتى لو فاضية — عشان تقسيم الترم يبان */
      for (var i = 1; i <= 6; i++) set[i] = 1;
      return Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    }
    function termLessons(t) {
      return state.lessons.filter(function (l) { return Number(l.unit) && unitTerm(l.unit) === t; }).length;
    }
    function visibleUnits(t) {
      var out = [];
      unitsWithContent().forEach(function (u) { if (t ? unitTerm(u) === t : true) out.push(u); });
      return out;
    }
    function monthsOf(t) {
      var ms = {};
      visibleUnits(t).forEach(function (u) { ms[Math.ceil(u / 2)] = 1; });
      return Object.keys(ms).map(Number).sort(function (a, b) { return a - b; });
    }

    /* ---------------- رسم ---------------- */
    function drawTabs() {
      tabs.textContent = "";
      GRADES.forEach(function (g) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "adm-tab" + (g[0] === state.grade ? " on" : "");
        b.textContent = g[1];
        b.addEventListener("click", function () {
          if (state.grade === g[0]) return;
          state.grade = g[0];
          drawTabs();
          body.textContent = "";
          body.appendChild(el("p", "adm-hint", "بنجيب المحتوى…"));
          loadGrade().then(draw);
        });
        tabs.appendChild(b);
      });
    }

    function seg(options, current, onPick) {
      var box = el("div", "adm-tabs");
      box.style.margin = "0";
      options.forEach(function (o) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "adm-tab" + (Number(o[0]) === Number(current) ? " on" : "");
        b.textContent = o[1];
        b.addEventListener("click", function () { onPick(Number(o[0])); });
        box.appendChild(b);
      });
      return box;
    }

    function previewCard() {
      var vis = gcfg().visible;
      var card = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "الظاهر للطلاب"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (vis ? "ok" : ""), vis ? (vis === 1 ? "الترم الأول" : "الترم التاني") : "الترمين مع بعض"));
      head.appendChild(chips);
      card.appendChild(head);

      card.appendChild(seg([[0, "الاتنين"], [1, "الترم الأول"], [2, "الترم التاني"]], vis, function (v) {
        gcfg().visible = v;
        state.dirty = true;
        draw();
      }));

      var t = vis;
      var ms = monthsOf(t);
      var ls = t ? termLessons(t) : state.lessons.length;
      var line = el("p", "adm-sub");
      line.style.marginTop = "12px";
      line.textContent = t
        ? ("الطالب هيشوف: " + (ms.length ? ms.length + " شهر · " : "") + visibleUnits(t).length + " وحدة · " + ls + " درس")
        : ("الطالب هيشوف المنهج كله: " + monthsOf(0).length + " شهور · " + visibleUnits(0).length + " وحدة · " + state.lessons.length + " درس");
      card.appendChild(line);

      if (t && !ls) {
        var warn = el("div", "adm-hint bad");
        warn.style.marginTop = "10px";
        warn.style.borderRadius = "12px";
        warn.style.padding = "10px 12px";
        warn.textContent = "الترم " + (t === 1 ? "الأول" : "التاني") + " مفيهوش دروس منشورة لسه — لو حفظت كده الطالب هيدخل يلاقي المنهج فاضي. الأفضل تسيبه على «الاتنين» لحد ما الدروس تنزل.";
        card.appendChild(warn);
      }
      return card;
    }

    function unitsCard() {
      var card = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "تقسيم الوحدات على الترمين"));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip", "الأول: " + visibleUnits(1).length + " وحدة · " + termLessons(1) + " درس"));
      chips.appendChild(el("span", "adm-chip", "التاني: " + visibleUnits(2).length + " وحدة · " + termLessons(2) + " درس"));
      head.appendChild(chips);
      card.appendChild(head);
      card.appendChild(el("p", "adm-sub", "الافتراضي إن الوحدات 1-6 ترم أول و7-12 ترم تاني (منهج الوزارة). لو منهجك متقسّم غير كده، انقل الوحدة بالضغط على ترمها."));

      var list = el("div", "adm-list");
      unitsWithContent().forEach(function (u) {
        var row = el("div", "adm-item");
        row.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--line,#D7E5EE);border-radius:14px;margin-bottom:8px";
        var info = el("div");
        info.style.cssText = "flex:1 1 190px;min-width:0";
        var b = el("b", null, "الوحدة " + u);
        b.style.cssText = "display:block;font-size:.95rem";
        info.appendChild(b);
        var name = state.titles[u];
        var sub = el("span", null, (name ? name + " · " : "") + unitLessons(u) + " درس");
        sub.style.cssText = "font-size:.78rem;color:var(--muted,#5B7183)";
        if (name) { sub.lang = "en"; sub.dir = "ltr"; sub.style.textAlign = "start"; }
        info.appendChild(sub);
        row.appendChild(info);
        row.appendChild(seg([[1, "الترم الأول"], [2, "الترم التاني"]], unitTerm(u), function (t) {
          if (t === (u >= 7 ? 2 : 1)) delete gcfg().units[u];
          else gcfg().units[u] = t;
          state.dirty = true;
          draw();
        }));
        list.appendChild(row);
      });
      card.appendChild(list);
      return card;
    }

    function draw() {
      body.textContent = "";
      body.appendChild(previewCard());
      body.appendChild(unitsCard());

      var bar = el("div", "adm-bar");
      var save = U.button("احفظ", "", function () { save(); });
      bar.appendChild(save);
      if (state.dirty) bar.appendChild(el("span", "adm-chip", "فيه تغييرات لسه متحفظتش"));
      body.appendChild(bar);

      var note = el("p", "adm-hint");
      note.style.marginTop = "14px";
      note.textContent = "بعد الحفظ، الطالب بيشوف التغيير على طول في «كورساتي» وجوه الكورس وصفحة الشهر. كروت الشهور بتعيد ترتيب نفسها، ومفيش فراغ مكان الترم المخفي.";
      body.appendChild(note);
    }

    function save() {
      var g = gcfg();
      var clean = { visible: Number(g.visible) || 0, units: {}, note: g.note || "" };
      Object.keys(g.units).forEach(function (k) { if (Number(g.units[k])) clean.units[k] = Number(g.units[k]); });
      state.cfg.grades[state.grade] = clean;
      var payload = JSON.stringify(state.cfg);
      client().from("site_images").upsert({ key: ROW_KEY, url: payload }, { onConflict: "key" }).then(function (r) {
        if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
        state.dirty = false;
        try { if (window.engTerm) window.engTerm.refresh(); } catch (e) {}
        toast("اتحفظ — الطالب هيشوف " + (clean.visible ? (clean.visible === 1 ? "الترم الأول" : "الترم التاني") : "الترمين") + " دلوقتي");
        draw();
      }, function (e) {
        toast("مش قادر أحفظ: " + ((e && e.message) || "خطأ في الشبكة"), 1);
      });
    }

    /* ---------------- بداية ---------------- */
    drawTabs();
    body.appendChild(el("p", "adm-hint", "بنجيب المحتوى…"));
    loadConfig().then(function () {
      return loadGrade();
    }).then(function () {
      /* لو الصف مالوش كورس منشور، بنعرض رسالة واضحة بدل شاشة فاضية */
      draw();
    }, function () {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب بيانات الصف. جرّب تحديث الصفحة."));
    });
  };
})();
