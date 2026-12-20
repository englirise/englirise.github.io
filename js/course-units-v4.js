/* Englirise: course page v4 — units, weeks, four sections, unit review and a unit-end exam.

   Read-only. It draws the lessons the page already loaded, plus the lesson files,
   exams, practice quizzes and assignments for that grade. Nothing here writes,
   sends or changes data.

   Structure per unit: weeks (from the lesson order), and inside each week four
   collapsible sections — شرح المحاضرة، حل الواجب، الامتحانات والإجابات، الملفات
   والمذكرات — then a unit review row and a unit-end exam row.

   Optional metadata, when a lesson/exam/assignment carries it: lesson.week (1-4),
   lesson.kind ('review' | 'lecture'), exam.unit, assignment.unit / assignment.week.
   Without it the page derives weeks from the order and matches exams by unit
   number in the title. */
(function () {
  "use strict";
  if (window.__engCourseUnitsV4) return;
  window.__engCourseUnitsV4 = 1;

  var CSS = [
    ".cu-wrap{display:flex;flex-direction:column;gap:14px;margin-top:6px}",
    ".cu-sum{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;background:var(--ds-card,#fff);border:1px solid var(--ds-line,#E4EDF2);border-radius:var(--ds-r-card,20px);padding:14px 16px;box-shadow:var(--ds-shadow-sm,0 2px 8px rgba(12,27,43,.05))}",
    ".cu-sum-nums{display:flex;gap:14px;flex-wrap:wrap;font-size:.86rem;color:var(--muted)}",
    ".cu-sum-nums b{color:var(--text);font-weight:700}",
    ".cu-sum-prog{display:flex;align-items:center;gap:10px;min-width:180px;flex:1 1 180px}",
    ".cu-sum-bar{flex:1 1 auto;height:8px;border-radius:99px;background:#12253A;overflow:hidden}",
    ".cu-sum-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22B8CF,var(--brand-300))}",
    ".cu-sum-pct{color:var(--brand-300);font-size:.85rem;min-width:40px;text-align:end}",
    ".cu-unit{background:var(--ds-card,#fff);border:1px solid var(--ds-line,#E4EDF2);border-radius:var(--ds-r-card,20px);overflow:hidden;padding:0;margin:0;box-shadow:var(--ds-shadow,0 8px 24px rgba(12,27,43,.06))}",
    ".cu-uhead{width:100%;display:flex;align-items:center;gap:12px;padding:14px;background:none;border:0;color:inherit;font:inherit;text-align:start;cursor:pointer}",
    ".cu-unum{flex:0 0 auto;min-width:52px;height:52px;border-radius:14px;display:grid;place-items:center;font-weight:800;font-size:.78rem;line-height:1.1;text-align:center;background:var(--ds-brand-soft,rgba(18,200,220,.12));border:1px solid var(--ds-brand-line,rgba(18,200,220,.35));color:var(--ds-brand,#0A93A6)}",
    ".cu-unum span{display:block;font-size:.62rem;color:#9FC4D6;font-weight:600}",
    ".cu-unum b{font-size:1.1rem}",
    ".cu-utitle{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:2px}",
    ".cu-ulabel{font-weight:700;font-size:1.02rem}",
    ".cu-uname{font-size:.78rem;color:var(--muted);direction:ltr;text-align:start;unicode-bidi:isolate}",
    ".cu-umeta{flex:0 0 auto;font-size:.78rem;color:var(--muted);text-align:end;line-height:1.5}",
    ".cu-umeta b{display:block;color:var(--brand-300);font-size:.9rem}",
    ".cu-chev{flex:0 0 auto;color:var(--brand-300);font-size:1rem;transition:transform .2s ease}",
    ".cu-uhead-static{cursor:default}",
    ".cu-unum-ico{font-size:.66rem;color:var(--brand-500);letter-spacing:.06em}",
    ".cu-unit.closed .cu-chev{transform:rotate(-90deg)}",
    ".cu-ubar{height:3px;background:#0B1A28}",
    ".cu-ubar i{display:block;height:100%;background:linear-gradient(90deg,#22B8CF,var(--brand-300))}",
    ".cu-body{padding:10px 12px 14px;display:flex;flex-direction:column;gap:10px}",
    ".cu-unit.closed .cu-body{display:none}",
    ".cu-unit .cu-body{animation:cu-open .26s ease both}",
    "@keyframes cu-open{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:none}}",
    "@media(prefers-reduced-motion:reduce){.cu-unit .cu-body{animation:none}}",
    ".cu-week{border:1px solid var(--ds-line,#E4EDF2);border-radius:var(--ds-r-item,14px);overflow:hidden;background:var(--ds-card-2,#F2F7F9)}",
    ".cu-wplan{border:1px solid var(--line);border-radius:14px;padding:10px 12px;background:rgba(9,20,31,.35)}",
    ".cu-wplan-h{display:flex;align-items:center;gap:8px;font-weight:700;font-size:.95rem;margin:0 0 8px}",
    ".cu-wplan video{width:100%;max-width:560px;border-radius:12px;display:block;background:#000}",
    ".cu-wplan-empty{margin:0;font-size:.85rem;color:var(--muted)}",
    ".cu-whead{display:flex;align-items:center;gap:10px;padding:10px 12px;background:linear-gradient(90deg,rgba(34,184,207,.16),rgba(34,184,207,.02));border-bottom:1px solid var(--line)}",
    ".cu-whead b{font-size:.92rem}",
    ".cu-whead small{color:var(--muted);font-size:.76rem}",
    ".cu-whead .cu-wtag{margin-inline-start:auto;font-size:.72rem;color:#9FC4D6;border:1px solid rgba(94,224,245,.25);border-radius:99px;padding:1px 8px}",
    ".cu-sec{border-bottom:1px solid var(--line)}",
    ".cu-sec:last-child{border-bottom:0}",
    ".cu-sec>summary{display:flex;align-items:center;gap:8px;padding:10px 12px;cursor:pointer;list-style:none;font-size:.88rem;color:var(--text);min-width:0}",
    ".cu-sec>summary::-webkit-details-marker{display:none}",
    ".cu-sec>summary::after{content:'عرض ▾';margin-inline-start:auto;color:#9FC4D6;font-size:.76rem;white-space:nowrap}",
    ".cu-sec[open]>summary::after{content:'إخفاء ▴'}",
    ".cu-sec-ico{font-size:.95rem}",
    ".cu-sec-name{font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cu-sec-count{font-size:.72rem;color:var(--muted);border:1px solid var(--line);border-radius:99px;padding:0 7px;margin-inline-start:2px}",
    ".cu-sec>summary::after{margin-inline-start:6px}",
    ".cu-items{list-style:none;margin:0;padding:0 10px 10px}",
    ".cu-item{display:flex;align-items:center;gap:12px;padding:12px 16px;border:1px solid var(--ds-line,#E4EDF2);border-radius:var(--ds-r-item,14px);background:var(--ds-card-2,#F2F7F9);margin-top:8px;text-decoration:none;color:var(--ds-ink,#0E2130);font-size:.95rem;min-height:56px}",
    "a.cu-item:hover{border-color:rgba(94,224,245,.45)}",
    ".cu-item .cu-n{flex:0 0 auto;min-width:1.4em;text-align:center;color:var(--brand-300);font-size:.76rem;font-weight:700}",
    ".cu-item .cu-t{flex:1 1 auto;min-width:0;line-height:1.5}",
    ".cu-item .cu-t small{display:block;color:var(--muted);font-size:.74rem}",
    ".cu-item .cu-go{flex:0 0 auto;font-size:.76rem;color:#9FC4D6;white-space:nowrap}",
    ".cu-item.locked{opacity:.65}",
    ".cu-item .cu-tag{flex:0 0 auto;font-size:.68rem;border-radius:99px;padding:1px 7px}",
    ".cu-tag.new{background:rgba(18,200,220,.18);color:var(--brand-500)}",
    ".cu-tag.ok{background:rgba(52,199,89,.16);color:#4ADE80}",
    ".cu-tag.lock{background:rgba(255,95,95,.14);color:#FF8A8A}",
    ".cu-empty{margin:0;padding:8px 12px 12px;color:var(--muted);font-size:.8rem}",
    ".cu-end{display:flex;flex-wrap:wrap;gap:8px;padding-top:2px}",
    ".cu-end-row{flex:1 1 180px;display:flex;align-items:center;gap:8px;padding:10px 12px;border:1px solid rgba(94,224,245,.3);border-radius:12px;background:rgba(34,184,207,.07);color:var(--text);text-decoration:none;font-size:.86rem;min-height:44px}",
    ".cu-end-row b{font-weight:700}",
    ".cu-end-row span{margin-inline-start:auto;color:#9FC4D6;font-size:.76rem}",
    ".cu-end-row.off{border-style:dashed;border-color:var(--line);background:transparent;color:var(--muted);cursor:default}",
    ".cu-end-row.off span{color:var(--muted)}",
    ":root[data-theme=\"light\"] .cu-unit{background:linear-gradient(180deg,#FFFFFF,#F4FAFD);border-color:#CFE0EA}",
    ":root[data-theme=\"light\"] .cu-sum-bar{background:#D7E5EE}",
    ":root[data-theme=\"light\"] .cu-week{background:#F8FCFE}",
    ":root[data-theme=\"light\"] .cu-wplan{background:#F1F8FC}",
    ":root[data-theme=\"light\"] .cu-item{background:#fff}",
    ":root[data-theme=\"light\"] .cu-unum{color:#0B5A69;border-color:rgba(10,147,166,.35)}",
    ":root[data-theme=\"light\"] .cu-umeta b,:root[data-theme=\"light\"] .cu-chev,:root[data-theme=\"light\"] .cu-sum-pct{color:var(--brand-600)}",
    "@media(max-width:520px){.cu-sec>summary{padding:11px 10px;gap:6px}.cu-sec-name{font-size:.86rem}.cu-sec-count{flex:0 0 auto}.cu-sec-ico{flex:0 0 auto}.cu-uhead{padding:12px;gap:10px}.cu-unum{min-width:44px;height:44px}.cu-ulabel{font-size:.96rem}.cu-umeta{font-size:.72rem}.cu-body{padding:10px 10px 14px}.cu-item{font-size:.84rem}}"
  ].join("\n");

  function style() {
    if (document.getElementById("eng-cu4")) return;
    var s = document.createElement("style");
    s.id = "eng-cu4";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function client() {
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }

  var WEEK_NAMES = ["الأسبوع الأول", "الأسبوع الثاني", "الأسبوع الثالث", "الأسبوع الرابع"];

  /* خطة الأسبوع: فيديو قصير أول حاجة في كل أسبوع، من مخزن الدروس تحت week-plan/.
     دلوقتي تالتة ثانوي بس عندها فيديوهات؛ أي أسبوع لسه من غير فيديو بيعرض مكانه
     فاضي من غير مشغل خالص. */
  var WEEK_VIDEOS = {
    "1-1": "g12-u1-w1.mp4", "1-2": "g12-u1-w2.mp4",
    "2-1": "g12-u2-w1.mp4", "2-2": "g12-u2-w2.mp4",
    "3-1": "g12-u3-w1.mp4",
    "4-1": "g12-u4-w1.mp4", "4-2": "g12-u4-w2.mp4",
    "5-1": "g12-u5-w1.mp4",
    "6-1": "g12-u6-w1.mp4"
  };

  function splitWeeks(list) {
    var n = list.length;
    if (!n) return [];
    var count = n >= 3 ? 2 : 1;
    var per = Math.ceil(n / count);
    var out = [];
    for (var i = 0; i < n; i += per) out.push(list.slice(i, i + per));
    return out;
  }

  function unitOfExam(e) {
    if (e && e.unit) return Number(e.unit);
    var s = ((e && e.title) || "") + " " + ((e && e.description) || "");
    var m = s.match(/(?:unit|الوحدة|يونت|وحده)\s*([1-61-6])/i);
    if (!m) return 0;
    var map = { "1": 1, "2": 2, "3": 3, "4": 4, "5": 5, "6": 6 };
    return map[m[1]] || Number(m[1]) || 0;
  }

  function loadExtras(opts, state) {
    var d = client();
    if (!d) return Promise.resolve();
    var ids = (opts.lessons || []).map(function (x) { return x.id; });
    if (!ids.length) return Promise.resolve();
    var jobs = [
      d.from("lesson_files").select("id,lesson_id,title,url,position").in("lesson_id", ids),
      d.from("lesson_quiz_questions").select("lesson_id").in("lesson_id", ids),
      opts.grade ? d.from("exams").select("id,title,published,opens_at,duration_minutes,description").eq("grade", opts.grade).eq("published", true) : Promise.resolve({ data: [] }),
      opts.grade ? d.from("assignments").select("id,title,due_at,published,description").eq("grade", opts.grade).eq("published", true) : Promise.resolve({ data: [] }),
      opts.grade ? d.from("vocab_words").select("unit,word,meaning,position").eq("grade", opts.grade) : Promise.resolve({ data: [] })
    ];
    return Promise.all(jobs).then(function (r) {
      var files = (!r[0].error && r[0].data) || [];
      files.forEach(function (f) { (state.files[f.lesson_id] = state.files[f.lesson_id] || []).push(f); });
      ((!r[1].error && r[1].data) || []).forEach(function (q) { state.quizzes[q.lesson_id] = true; });
      state.exams = (!r[2].error && r[2].data) || [];
      state.assignments = (!r[3].error && r[3].data) || [];
      ((!r[4].error && r[4].data) || []).forEach(function (w) {
        var un = Number(w.unit) || 0;
        (state.vocab[un] = state.vocab[un] || []).push(w);
      });
    }).catch(function () {});
  }

  function build(opts) {
    style();
    opts = opts || {};
    var state = { files: {}, quizzes: {}, exams: [], assignments: [], vocab: {} };
    var ui = { units: {}, secs: {} };
    var wrap = el("div", "cu-wrap");
    var first = true;


    function openFile(ev, file) {
      ev.preventDefault();
      var url = String(file.url || "");
      if (opts.openFile) return opts.openFile(file);
      var d = client();
      if (!d || url.indexOf("storage:") !== 0) { if (/^https?:/i.test(url)) window.open(url, "_blank", "noopener"); return; }
      var w = window.open("", "_blank");
      var fpath = url.replace("storage:lesson-files/", "");
      var fask = window.engSignedUrl
        ? window.engSignedUrl(d, "lesson-files", fpath, 300)
        : d.storage.from("lesson-files").createSignedUrl(fpath, 300).then(function (r) { return r && r.data ? r.data.signedUrl : null; }, function () { return null; });
      fask.then(function (surl) {
        if (!surl) { if (w) w.close(); alert("الملف مش متاح دلوقتي، جرّب بعد شوية."); return; }
        if (w) w.location = surl; else location.href = surl;
      });
    }

    function itemRow(o) {
      var a = el(o.href ? "a" : "div", "cu-item" + (o.locked ? " locked" : ""));
      if (o.href) a.href = o.href;
      a.dataset.title = o.title || "";
      a.dataset.done = String(!!o.done);
      a.dataset.new = String(!!o.isNew);
      if (o.locked && o.lockText) a.title = o.lockText;
      if (o.num != null) a.appendChild(el("span", "cu-n", String(o.num)));
      var t = el("span", "cu-t", o.title || "");
      if (o.sub) t.appendChild(el("small", "", o.sub));
      a.appendChild(t);
      if (o.isNew) a.appendChild(el("span", "cu-tag new", "جديد"));
      /* شريحة الحالة زي الفيديو: «تم» أو «لم تتم المشاهدة» */
      if (o.done) a.appendChild(el("span", "cu-tag ok", "تم ✓"));
      else if (o.locked) a.appendChild(el("span", "cu-tag lock", "مقفول"));
      else a.appendChild(el("span", "cu-tag todo", "لم تتم المشاهدة"));
      if (o.go) a.appendChild(el("span", "cu-go", o.go));
      if (o.onClick) a.addEventListener("click", o.onClick);
      return a;
    }

    function section(key, icon, name, rows) {
      var det = document.createElement("details");
      det.className = "cu-sec";
      det.setAttribute("data-cu-sec", key);
      var st = ui.secs[key];
      if (st === undefined ? rows.length > 0 : st) det.open = true;
      var sum = document.createElement("summary");
      sum.addEventListener("click", function () { ui.secs[key] = !det.open; });
      sum.appendChild(el("span", "cu-sec-ico", icon));
      sum.appendChild(el("span", "cu-sec-name", name));
      sum.appendChild(el("span", "cu-sec-count", String(rows.length)));
      det.appendChild(sum);
      if (!rows.length) {
        det.appendChild(el("p", "cu-empty", "لسه مفيش هنا"));
        return det;
      }
      var ul = el("ul", "cu-items");
      rows.forEach(function (r) { var li = document.createElement("li"); li.appendChild(r); ul.appendChild(li); });
      det.appendChild(ul);
      return det;
    }

    function render() {
      var lessons = (opts.lessons || []).slice();
      var doneSet = opts.doneSet || new Set();
      var lockMap = opts.lockMap || new Map();
      var isNew = opts.isNew || function () { return false; };
      var units = opts.units || [];
      var gotoTab = opts.gotoTab || function () {};

      lessons.sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
      var groups = {}, order = [];
      lessons.forEach(function (x) {
        var u = (x.unit >= 1 && x.unit <= 6) ? Number(x.unit) : 0;
        if (!groups[u]) { groups[u] = []; order.push(u); }
        groups[u].push(x);
      });
      /* كريم عايز الشهور مقلوبة: الأحدث فوق، والشهر الأول آخر الصفحة تحت. */
      order.sort(function (a, b) { return (b === 0 ? -99 : b) - (a === 0 ? -99 : a); });
      /* رقم الوحدة = ترتيبها في الصف مش اسمها: أول وحدة منشورة 1، اللي بعدها 2 */
      var ord = {};
      order.filter(function (x) { return x !== 0; })
        .slice().sort(function (a, b) { return a - b; })
        .forEach(function (u, i) { ord[u] = i + 1; });

      var totalFiles = 0, totalExams = state.exams.length, totalQuizzes = 0;
      Object.keys(state.files).forEach(function (k) { totalFiles += state.files[k].length; });
      Object.keys(state.quizzes).forEach(function (k) { if (state.quizzes[k]) totalQuizzes++; });

      var doneAll = lessons.filter(function (x) { return doneSet.has(x.id); }).length;
      var pctAll = lessons.length ? Math.round(doneAll * 100 / lessons.length) : 0;

      var sum = el("div", "cu-sum");
      var nums = el("div", "cu-sum-nums");
      nums.appendChild(el("span", "", ""));
      nums.lastChild.innerHTML = "<b>" + lessons.length + "</b> درس";
      var n2 = el("span", ""); n2.innerHTML = "<b>" + totalFiles + "</b> ملف"; nums.appendChild(n2);
      var n3 = el("span", ""); n3.innerHTML = "<b>" + totalQuizzes + "</b> تدريب"; nums.appendChild(n3);
      var n4 = el("span", ""); n4.innerHTML = "<b>" + totalExams + "</b> امتحان"; nums.appendChild(n4);
      var prog = el("div", "cu-sum-prog");
      var bar = el("div", "cu-sum-bar"); var fill = el("i"); fill.style.width = pctAll + "%"; bar.appendChild(fill);
      prog.appendChild(bar);
      prog.appendChild(el("span", "cu-sum-pct", doneAll + "/" + lessons.length));
      sum.appendChild(nums); sum.appendChild(prog);

      var box = el("div", "cu-wrap");
      box.appendChild(sum);

      order.slice().reverse().forEach(function (u, ui_) {
        var g = groups[u];
        var name = u ? String(units[u - 1] || "") : "";
        var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
        var gPct = g.length ? Math.round(gDone * 100 / g.length) : 0;

        var card = el("article", "cu-unit");
        var uid = String(u || "x");
        card.setAttribute("data-cu-unit", uid);
        var unitOpen = ui.units[uid] === undefined ? (ui_ === 0) : ui.units[uid];
        if (!unitOpen) card.classList.add("closed");

        var head = el("button", "cu-uhead");
        head.type = "button";
        head.setAttribute("aria-expanded", String(!card.classList.contains("closed")));
        var num = el("span", "cu-unum");
        num.appendChild(el("span", "", u ? "UNIT" : "—"));
        num.appendChild(el("b", "", u ? String(ord[u] || u) : "•"));
        head.appendChild(num);
        var tb = el("span", "cu-utitle");
        tb.appendChild(el("span", "cu-ulabel", u ? "الوحدة " + (ord[u] || u) : "دروس من غير وحدة"));
        if (name) { var nm = el("span", "cu-uname", name); nm.lang = "en"; nm.dir = "ltr"; tb.appendChild(nm); }
        head.appendChild(tb);
        var meta = el("span", "cu-umeta");
        var mb = el("b", "", gDone + "/" + g.length);
        meta.appendChild(mb);
        meta.appendChild(document.createTextNode("درس"));
        head.appendChild(meta);
        head.appendChild(el("span", "cu-chev", "▾"));
        card.appendChild(head);
        var ub = el("div", "cu-ubar"); var uf = el("i"); uf.style.width = gPct + "%"; ub.appendChild(uf); card.appendChild(ub);

        var body = el("div", "cu-body");

        // review lesson, when one is marked or titled مراجعة
        var reviewLesson = null;
        var weekLessons = g.filter(function (x) {
          if (x.kind === "review") { reviewLesson = reviewLesson || x; return false; }
          if (!reviewLesson && !x.kind && /مراجعة|review/i.test(x.title || "")) { reviewLesson = x; return false; }
          return true;
        });

        var weeks = splitWeeks(weekLessons);
        weeks.forEach(function (wl, wi) {
          var wk = el("section", "cu-week");
          var wh = el("div", "cu-whead");
          var wFiles = 0, wQuizzes = 0;
          wl.forEach(function (x) { wFiles += (state.files[x.id] || []).length; if (state.quizzes[x.id]) wQuizzes++; });
          wh.appendChild(el("b", "", WEEK_NAMES[wi] || ("الأسبوع " + (wi + 1))));
          wh.appendChild(el("small", "", wl.length + " محاضرة" + (wQuizzes ? " · " + wQuizzes + " تدريب" : "") + (wFiles ? " · " + wFiles + " ملف" : "")));
          wk.appendChild(wh);

          // 0) خطة الأسبوع — أول عنصر في الأسبوع
          if (opts.grade === "grade12" && u) {
            var vfile = WEEK_VIDEOS[String(u) + "-" + (wi + 1)];
            var wplan = el("section", "cu-wplan");
            var wph = el("div", "cu-wplan-h");
            wph.appendChild(el("span", "", "🎯"));
            wph.appendChild(el("span", "", "خطة الأسبوع"));
            wplan.appendChild(wph);
            if (vfile) {
              var vid = el("video");
              vid.controls = true;
              vid.preload = "metadata";
              vid.playsInline = true;
              vid.setAttribute("controlsList", "nodownload");
              vid.setAttribute("aria-label", "فيديو خطة الأسبوع");
              /* Sign only when the student asks for it, and only once: signing
                 every week's video on page load flooded the sign endpoint. */
              var vc = client();
              var vArmed = false;
              var vArm = function () {
                if (vArmed) return;
                vArmed = true;
                if (!vc) return;
                var ask = window.engSignedUrl
                  ? window.engSignedUrl(vc, "lesson-files", (window.wpPath ? window.wpPath(vfile) : ("week-plan/" + vfile)), 604800)
                  : vc.storage.from("lesson-files").createSignedUrl((window.wpPath ? window.wpPath(vfile) : ("week-plan/" + vfile)), 604800).then(function (r) { return r && r.data ? r.data.signedUrl : null; }, function () { return null; });
                ask.then(function (url) { if (url) vid.src = url; });
              };
              vid.addEventListener("play", vArm);
              var vBtn = el("button", "btn", "▶ شغّل فيديو خطة الأسبوع");
              vBtn.type = "button";
              vBtn.addEventListener("click", function () { vBtn.remove(); vArm(); });
              wplan.appendChild(vBtn);
              wplan.appendChild(vid);
            } else {
              wplan.appendChild(el("p", "cu-wplan-empty", "فيديو خطة الأسبوع لسه مش متاح."));
            }
            wk.appendChild(wplan);
          }

          // 1) شرح المحاضرة
          /* دروس الوحدة بتتجمّع في مجموعات (جرامر/كلمات/قصة/مهارات/واجب/اختبر نفسك)
             وبتترتب بنفس ترتيب المجموعات ده. الدرس اللي ملهوش مجموعة بيفضل زي
             ما هو في الآخر. مفيش أي طلب زيادة: الليبل جاي مع صف الدرس. */
          var GRP_ORDER = ["grammar", "words", "story", "skills", "homework", "quiz"];
          var GRP_NAME = { grammar: "جرامر", words: "كلمات", story: "قصة", skills: "مهارات", homework: "واجب", quiz: "اختبر نفسك" };
          function grpRank(x) {
            var k = x.grp ? GRP_ORDER.indexOf(x.grp) : -1;
            return k < 0 ? GRP_ORDER.length : k;
          }
          var lecRows = wl.map(function (x, i) { return { x: x, i: i }; })
            .sort(function (a, b) { return (grpRank(a.x) - grpRank(b.x)) || (a.i - b.i); });
          var lecNodes = [], lastGrp = null;
          lecRows.forEach(function (o) {
            var x = o.x;
            var g = (x.grp && GRP_NAME[x.grp]) ? x.grp : "";
            if (g !== lastGrp) {
              if (g) lecNodes.push(el("div", "cu-grp-h", GRP_NAME[g]));
              lastGrp = g;
            }
            var locked = lockMap.has(x.id);
            lecNodes.push(itemRow({
              href: "#l-" + x.id, num: o.i + 1, title: x.title, locked: locked,
              lockText: locked && lockMap.get(x.id) ? lockMap.get(x.id).text : "",
              done: doneSet.has(x.id), isNew: isNew(x),
              sub: (x.has_video === false ? "شرح مكتوب" : "فيديو") + (state.files[x.id] ? " · " + state.files[x.id].length + " ملف" : ""),
              go: locked ? "" : "شاهد"
            }));
          });
          wk.appendChild(section("u" + u + "w" + wi + "-lec", "🎬", "شرح المحاضرة", lecNodes));

          // 2) حل الواجب
          var hw = [];
          state.assignments.forEach(function (a) {
            if (a.unit && Number(a.unit) !== u) return;
            if (a.week && Number(a.week) !== wi + 1) return;
            if (!a.unit) return;
            hw.push(itemRow({ title: a.title, sub: a.due_at ? "التسليم: " + new Date(a.due_at).toLocaleDateString("ar-EG-u-nu-latn") : "", go: "افتح", onClick: function (ev) { ev.preventDefault(); gotoTab("assign"); } }));
          });
          wk.appendChild(section("u" + u + "w" + wi + "-hw", "📝", "حل الواجب", hw));

          // 3) الامتحانات والإجابات
          var ex = wl.filter(function (x) { return state.quizzes[x.id]; }).map(function (x) {
            return itemRow({ href: "#l-" + x.id, title: "تدريب على «" + x.title + "»", sub: "أسئلة على الدرس بتصحيح فوري", go: "ابدأ" });
          });
          wk.appendChild(section("u" + u + "w" + wi + "-ex", "📊", "الامتحانات والإجابات", ex));

          // 4) الملفات والمذكرات
          var fl = [];
          wl.forEach(function (x) {
            (state.files[x.id] || []).forEach(function (f) {
              fl.push(itemRow({ title: f.title || "ملف", sub: "من «" + x.title + "»", go: "فتح الملف", onClick: function (ev) { openFile(ev, f); } }));
            });
          });
          wk.appendChild(section("u" + u + "w" + wi + "-fl", "📄", "الملفات والمذكرات", fl));

          body.appendChild(wk);
        });

        var end = el("div", "cu-end");
        if (reviewLesson) {
          var rv = el("a", "cu-end-row");
          rv.href = "#l-" + reviewLesson.id;
          rv.appendChild(el("b", "", "مراجعة الوحدة " + (ord[u] || u || "")));
          rv.appendChild(el("span", "", "شاهد"));
          end.appendChild(rv);
        } else {
          var rvOff = el("div", "cu-end-row off");
          rvOff.appendChild(el("b", "", "مراجعة الوحدة " + (u || "")));
          rvOff.appendChild(el("span", "", "لسه"));
          end.appendChild(rvOff);
        }
        var unitExams = state.exams.filter(function (e) { return u && unitOfExam(e) === u; });
        if (unitExams.length) {
          var eRow = el("a", "cu-end-row");
          eRow.href = "#";
          eRow.appendChild(el("b", "", "اختبار نهاية الوحدة " + u));
          eRow.appendChild(el("span", "", unitExams.length === 1 ? "امتحان واحد" : unitExams.length + " امتحانات"));
          eRow.addEventListener("click", function (ev) { ev.preventDefault(); gotoTab("exams"); });
          end.appendChild(eRow);
        } else {
          var eOff = el("div", "cu-end-row off");
          eOff.appendChild(el("b", "", "اختبار نهاية الوحدة " + (u || "")));
          eOff.appendChild(el("span", "", "لسه"));
          end.appendChild(eOff);
        }
        body.appendChild(end);

        // words that belong to this unit
        var words = (state.vocab[u] || []).slice(0, 12);
        if (words.length) {
          body.appendChild(section("u" + u + "-voc", "🔤", "كلمات الوحدة", words.map(function (w) {
            return itemRow({ title: w.word, sub: w.meaning || "", go: "" });
          })));
        }
        head.addEventListener("click", function () {
          card.classList.toggle("closed");
          head.setAttribute("aria-expanded", String(!card.classList.contains("closed")));
          ui.units[uid] = !card.classList.contains("closed");
          if (!card.classList.contains("closed")) {
            try { card.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
          }
        });

        card.appendChild(body);
        box.appendChild(card);
        first = false;
      });

      // exams that belong to the grade but to no single unit
      var loose = state.exams.filter(function (e) { return !unitOfExam(e); });
      if (loose.length) {
        var ec = el("section", "cu-unit cu-exams");
        var eh = el("div", "cu-uhead cu-uhead-static");
        var ebadge = el("span", "cu-unum cu-unum-ico"); ebadge.appendChild(el("span", "", "EXAM")); eh.appendChild(ebadge);
        var etb = el("span", "cu-utitle");
        etb.appendChild(el("span", "cu-ulabel", "امتحانات الصف"));
        etb.appendChild(el("span", "cu-uname", "امتحانات على المنهج كله، مش مربوطة بوحدة"));
        eh.appendChild(etb);
        ec.appendChild(eh);
        var eb = el("div", "cu-body");
        var eul = el("ul", "cu-items");
        loose.forEach(function (e) {
          var li = document.createElement("li");
          li.appendChild(itemRow({
            title: e.title, sub: (e.duration_minutes ? e.duration_minutes + " دقيقة" : "امتحان") + (e.opens_at ? " · " + new Date(e.opens_at).toLocaleDateString("ar-EG-u-nu-latn") : ""),
            go: "افتح", onClick: function (ev) { ev.preventDefault(); gotoTab("exams"); }
          }));
          eul.appendChild(li);
        });
        eb.appendChild(eul);
        ec.appendChild(eb);
        box.appendChild(ec);
      }

      wrap.replaceChildren(box);
    }

    render();
    loadExtras(opts, state).then(function () { render(); });

    return wrap;
  }

  function filter(root, term, mode) {
    if (!root) return;
    var t = String(term || "").trim().toLocaleLowerCase();
    var cards = root.querySelectorAll(".cu-unit");
    Array.prototype.forEach.call(cards, function (card) {
      var shown = 0;
      Array.prototype.forEach.call(card.querySelectorAll(".cu-week"), function (wk) {
        var wshown = 0;
        Array.prototype.forEach.call(wk.querySelectorAll(".cu-item"), function (row) {
          var title = (row.dataset.title || "").toLocaleLowerCase();
          var ok = (!t || title.indexOf(t) >= 0) &&
            (mode === "all" || !mode || (mode === "done" && row.dataset.done === "true") || (mode === "todo" && row.dataset.done !== "true") || (mode === "new" && row.dataset.new === "true"));
          row.parentNode.hidden = !ok;
          if (ok) wshown++;
        });
        wk.hidden = wshown === 0;
        shown += wshown;
      });
      card.hidden = shown === 0 && !!t;
    });
  }

  function enabled() {
    return /course\.html$/.test(location.pathname);
  }

  window.EngCourseUnits = { enabled: enabled, build: build, filter: filter };
})();
