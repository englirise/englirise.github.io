/* Englirise — استوديو الدرس (Lesson Studio)
   شاشة واحدة لإضافة درس كامل: بيانات الدرس + رابط الفيديو + الملفات + أسئلة الكويز،
   وكويز سريع: لصق مجموعة أسئلة مرة واحدة، تعديلها، ثم حفظها.
   Admin/assistant only UI. No student-facing markup and no schema change: it writes to the
   existing tables (lessons, lesson_files, lesson_quiz_questions + lesson_quiz_answers via the
   existing admin_save_lesson_quiz_question RPC), so nothing new is needed on the server. */
(function () {
  "use strict";

  var MAX_OPTIONS = 8, MAX_Q = 1200, MAX_OPT = 300, MAX_FILE_MB = 20;
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };
  var LS = {
    built: false, mode: "new", busy: false,
    courses: [], lessons: [],
    files: [], links: [], items: [],
    lessonId: "",
    existing: { files: [], questions: [], answers: {} }
  };
  var ui = {}, root = null;

  function db() { return window.__sb || null; }

  function isAdminOrAssistant() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    return !!(P && (P.isAdmin() || P.isAssistant()));
  }

  function mk(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }
  function byId(id) { return document.getElementById(id); }
  function activeGrade() {
    try {
      var g = localStorage.getItem("ag-grade");
      if (g === "grade10" || g === "grade11" || g === "grade12") return g;
    } catch (e) {}
    return "";
  }
  function say(msg, kind) {
    if (!ui.status) return;
    ui.status.textContent = msg;
    ui.status.className = "ls-status" + (kind ? " " + kind : "");
  }
  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return Date.now() + "-" + Math.random().toString(36).slice(2);
  }
  function sizeText(n) {
    if (n >= 1048576) return (n / 1048576).toFixed(1) + " ميجا";
    return Math.max(1, Math.round(n / 1024)) + " كيلو";
  }
  function youtubeId(url) {
    var m = String(url || "").trim().match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(String(url || "").trim())) return String(url).trim();
    return "";
  }

  /* ---------------- markup ---------------- */

  function build() {
    if (LS.built) return;
    var panel = byId("admin-panel");
    if (!panel) return;

    root = mk("section", "exam-results-admin ls-section");
    root.id = "ls-studio";
    root.setAttribute("aria-labelledby", "studio-title");
    root.dataset.agGroup = "content";

    var head = mk("div", "exam-library-heading");
    var headInner = mk("div");
    var headCopy = mk("div");
    headCopy.appendChild(mk("h5", "", "استوديو الدرس — كله من شاشة واحدة"));
    headCopy.firstChild.id = "studio-title";
    headCopy.appendChild(mk("p", "exam-muted", "الفيديو والملفات وأسئلة الكويز مع بعض. تحفظ كمسودة وتكمّل، أو تحفظ وتنشر على طول."));
    headInner.appendChild(headCopy);
    head.appendChild(headInner);
    root.appendChild(head);

    /* mode switch */
    var modes = mk("div", "ls-modes");
    ui.modeNew = mk("button", "ls-mode on", "درس جديد");
    ui.modeNew.type = "button";
    ui.modeEx = mk("button", "ls-mode", "إضافة لدرس موجود");
    ui.modeEx.type = "button";
    modes.appendChild(ui.modeNew);
    modes.appendChild(ui.modeEx);
    root.appendChild(modes);

    /* lesson basics (new) */
    var basics = mk("div", "adm-form ls-card");
    basics.id = "ls-basics";
    basics.appendChild(mk("b", "", "١) بيانات الدرس"));
    ui.course = mk("select", "");
    ui.course.id = "ls-course";
    ui.course.required = true;
    basics.appendChild(ui.course);
    ui.title = mk("input", "");
    ui.title.id = "ls-title"; ui.title.maxLength = 120; ui.title.placeholder = "اسم الدرس";
    basics.appendChild(ui.title);
    ui.unit = mk("select", "");
    ui.unit.id = "ls-unit";
    [["", "الوحدة (اختياري)"], ["1", "الوحدة 1"], ["2", "الوحدة 2"], ["3", "الوحدة 3"], ["4", "الوحدة 4"], ["5", "الوحدة 5"], ["6", "الوحدة 6"]].forEach(function (o) {
      var op = mk("option", "", o[1]); op.value = o[0]; ui.unit.appendChild(op);
    });
    basics.appendChild(ui.unit);
    ui.desc = mk("input", "");
    ui.desc.id = "ls-desc"; ui.desc.maxLength = 200; ui.desc.placeholder = "وصف الدرس في سطر (اختياري)";
    basics.appendChild(ui.desc);
    ui.yt = mk("input", "");
    ui.yt.id = "ls-yt"; ui.yt.type = "url"; ui.yt.placeholder = "رابط فيديو يوتيوب (Unlisted) — سيبه فاضي لو لسه مفيش فيديو";
    basics.appendChild(ui.yt);
    var freeWrap = mk("label", "chk");
    ui.free = mk("input", ""); ui.free.type = "checkbox";
    freeWrap.appendChild(ui.free);
    freeWrap.appendChild(mk("span", "", "درس مجاني (يظهر لأي زائر بدون تسجيل)"));
    basics.appendChild(freeWrap);
    var pubWrap = mk("label", "chk");
    ui.pub = mk("input", ""); ui.pub.type = "checkbox"; ui.pub.checked = true;
    pubWrap.appendChild(ui.pub);
    pubWrap.appendChild(mk("span", "", "منشور للطلاب (شيل العلامة لو مسودة)"));
    basics.appendChild(pubWrap);
    root.appendChild(basics);

    /* lesson picker (existing) */
    var pick = mk("div", "adm-form ls-card");
    pick.id = "ls-pick";
    pick.hidden = true;
    pick.appendChild(mk("b", "", "١) اختار الدرس"));
    ui.pickCourse = mk("select", ""); ui.pickCourse.id = "ls-pick-course";
    pick.appendChild(ui.pickCourse);
    ui.pickLesson = mk("select", ""); ui.pickLesson.id = "ls-pick-lesson";
    pick.appendChild(ui.pickLesson);
    pick.appendChild(mk("p", "exam-muted", "هتضيف ملفات وأسئلة على الدرس ده. تقدر تصدّر أسئلته كنص وتعدلها بره وتلزقها تاني."));
    root.appendChild(pick);

    /* files */
    var filesCard = mk("div", "adm-form ls-card");
    filesCard.appendChild(mk("b", "", "٢) الملفات (PDF / ورد / بوربوينت / صور)"));
    ui.fileInput = mk("input", ""); ui.fileInput.type = "file"; ui.fileInput.multiple = true;
    ui.fileInput.accept = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.xls,.xlsx,.txt,.zip,application/pdf";
    ui.fileInput.style.display = "none";
    filesCard.appendChild(ui.fileInput);
    ui.drop = mk("div", "ls-drop");
    ui.drop.setAttribute("role", "button"); ui.drop.tabIndex = 0;
    ui.drop.appendChild(mk("span", "", "اسحب الملفات هنا أو دوس عشان تختارها (لحد 20 ميجا للملف)"));
    filesCard.appendChild(ui.drop);
    ui.fileRows = mk("div", "ls-rows");
    filesCard.appendChild(ui.fileRows);
    var linkRow = mk("div", "ls-link-add");
    ui.linkTitle = mk("input", ""); ui.linkTitle.placeholder = "اسم الرابط (مثال: مذكرة الوحدة الأولى)"; ui.linkTitle.maxLength = 120;
    ui.linkUrl = mk("input", ""); ui.linkUrl.type = "url"; ui.linkUrl.placeholder = "رابط خارجي (Drive أو رابط مباشر)";
    ui.linkAdd = mk("button", "exam-text-button", "+ أضف رابط");
    ui.linkAdd.type = "button";
    linkRow.appendChild(ui.linkTitle); linkRow.appendChild(ui.linkUrl); linkRow.appendChild(ui.linkAdd);
    filesCard.appendChild(linkRow);
    ui.linkRows = mk("div", "ls-rows");
    filesCard.appendChild(ui.linkRows);
    ui.existingFiles = mk("div", "ls-existing");
    filesCard.appendChild(ui.existingFiles);
    root.appendChild(filesCard);

    /* quiz */
    var quizCard = mk("div", "adm-form ls-card");
    quizCard.appendChild(mk("b", "", "٣) أسئلة الكويز (اختيار من متعدد)"));
    var help = mk("details", "ls-help");
    help.appendChild(mk("summary", "", "إزاي أكتب الأسئلة؟ (دوس هنا)"));
    help.appendChild(mk("p", "", "كل سؤال في بلوك لوحده، وبين كل سؤال والتاني سطر فاضي. أول سطر هو السؤال، واللي بعده الاختيارات. حط * قبل الاختيار الصح، أو اكتب سطر Answer: B."));
    var sample = mk("pre", "ls-sample");
    sample.textContent = "1) She ___ to school every day.\nA) go\nB) goes\n*C) went\n\n2) They ___ playing now. | is | *are | am";
    help.appendChild(sample);
    help.appendChild(mk("p", "", "تقدر كمان تكتب السؤال كله في سطر واحد: السؤال | اختيار | *الاختيار الصح | اختيار"));
    quizCard.appendChild(help);
    ui.paste = mk("textarea", "");
    ui.paste.id = "ls-paste"; ui.paste.rows = 8; ui.paste.placeholder = "الصق الأسئلة هنا…";
    quizCard.appendChild(ui.paste);
    var quizBtns = mk("div", "ls-btns");
    ui.parseBtn = mk("button", "btn", "حلّل الأسئلة");
    ui.parseBtn.type = "button";
    ui.clearBtn = mk("button", "exam-text-button", "امسح");
    ui.clearBtn.type = "button";
    ui.addEmpty = mk("button", "exam-text-button", "+ سؤال فاضي");
    ui.addEmpty.type = "button";
    ui.exportBtn = mk("button", "exam-text-button", "صدّر أسئلة الدرس كنص");
    ui.exportBtn.type = "button";
    ui.exportBtn.hidden = true;
    quizBtns.appendChild(ui.parseBtn); quizBtns.appendChild(ui.clearBtn); quizBtns.appendChild(ui.addEmpty); quizBtns.appendChild(ui.exportBtn);
    quizCard.appendChild(quizBtns);
    ui.summary = mk("p", "ls-summary");
    quizCard.appendChild(ui.summary);
    ui.itemsBox = mk("div", "ls-items");
    quizCard.appendChild(ui.itemsBox);
    quizCard.appendChild(mk("p", "exam-muted", "توليد الأسئلة من الفيديو نفسه محتاج خدمة ذكاء اصطناعي بتشتغل على سيرفر — الموقع ثابت ومش بيعمل نداءات زي دي من المتصفح. الطريقة اللي شغالة هنا: تجهّز الأسئلة بره وتلزقها."));
    root.appendChild(quizCard);

    /* actions */
    var actions = mk("div", "ls-actions");
    ui.saveDraft = mk("button", "btn", "حفظ كمسودة");
    ui.saveDraft.type = "button";
    ui.savePublish = mk("button", "btn ls-publish", "حفظ ونشر");
    ui.savePublish.type = "button";
    ui.status = mk("p", "ls-status");
    actions.appendChild(ui.saveDraft); actions.appendChild(ui.savePublish); actions.appendChild(ui.status);
    root.appendChild(actions);

    var anchor = byId("ag-ui");
    if (anchor && anchor.parentNode === panel) panel.insertBefore(root, anchor.nextSibling);
    else panel.appendChild(root);

    style();
    wire();
    LS.built = true;
    loadCourses();
  }

  function style() {
    if (byId("ls-style")) return;
    var s = document.createElement("style");
    s.id = "ls-style";
    s.textContent = [
      ".ls-section{margin-top:18px}",
      ".ls-section [hidden]{display:none!important}",
      ".ls-modes{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 2px}",
      ".ls-mode{padding:8px 14px;border-radius:999px;border:1px solid var(--edge);background:transparent;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}",
      ".ls-mode.on{border-color:var(--cyan);color:var(--cyan);background:rgba(18,200,220,.10)}",
      ".ls-card{gap:10px}",
      ".ls-drop{border:2px dashed var(--cyan);border-radius:14px;padding:16px;text-align:center;cursor:pointer;color:var(--muted);font-size:13px}",
      ".ls-drop:hover{background:rgba(18,200,220,.08)}",
      ".ls-rows{display:grid;gap:8px}",
      ".ls-file-row,.ls-link-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--edge);border-radius:12px}",
      ".ls-file-row input,.ls-link-row input{flex:1 1 160px;min-width:120px;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit;font-size:13px}",
      ".ls-file-row small{color:var(--muted);font-size:12px}",
      ".ls-x{padding:5px 10px;border-radius:999px;border:1px solid var(--edge);background:transparent;color:#e58b8b;font:inherit;font-size:12px;cursor:pointer}",
      ".ls-link-add{display:grid;gap:8px}",
      ".ls-link-add input{padding:10px 12px;border-radius:12px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit}",
      ".ls-help{border:1px solid var(--edge);border-radius:12px;padding:10px 12px;font-size:13px;color:var(--muted)}",
      ".ls-help summary{cursor:pointer;color:var(--cyan);font-weight:700}",
      ".ls-help p{margin:8px 0;line-height:1.7}",
      ".ls-sample{margin:8px 0 0;padding:10px;border-radius:10px;background:var(--bg);border:1px solid var(--edge);color:var(--ink);font-size:12px;white-space:pre-wrap;direction:ltr;text-align:left}",
      ".ls-card textarea{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit;resize:vertical}",
      ".ls-btns{display:flex;gap:8px;flex-wrap:wrap}",
      ".ls-summary{margin:0;font-size:13px;color:var(--muted)}",
      ".ls-summary.bad{color:#e58b8b}",
      ".ls-items{display:grid;gap:10px}",
      ".ls-item{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;display:grid;gap:8px;background:var(--bg)}",
      ".ls-item.bad{border-color:#e58b8b}",
      ".ls-item-head{display:flex;gap:8px;align-items:center;justify-content:space-between}",
      ".ls-item-head b{font-size:13px;color:var(--cyan)}",
      ".ls-item textarea{min-height:52px}",
      ".ls-opt{display:flex;gap:8px;align-items:center}",
      ".ls-opt input[type=text]{flex:1 1 auto;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:var(--panel);color:var(--ink);font:inherit;font-size:13px}",
      ".ls-opt input[type=radio]{width:auto;flex:0 0 auto}",
      ".ls-opt .ls-x{flex:0 0 auto}",
      ".ls-item-foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
      ".ls-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:14px 0 4px}",
      ".ls-publish{border-color:var(--cyan);color:var(--cyan)}",
      ".ls-status{margin:0;font-size:13px;color:var(--muted);flex:1 1 220px}",
      ".ls-status.success{color:#35c995}",
      ".ls-status.error{color:#e58b8b}",
      ".ls-existing{display:grid;gap:6px;margin-top:6px}",
      ".ls-existing .adm-row span{font-size:13px}",
      ".ls-busy{opacity:.6;pointer-events:none}"
    ].join("\n");
    document.head.appendChild(s);
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    ui.modeNew.addEventListener("click", function () { setMode("new"); });
    ui.modeEx.addEventListener("click", function () { setMode("existing"); });

    ui.drop.addEventListener("click", function () { ui.fileInput.click(); });
    ui.drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.fileInput.click(); }
    });
    ui.drop.addEventListener("dragover", function (e) { e.preventDefault(); ui.drop.classList.add("over"); });
    ui.drop.addEventListener("dragleave", function () { ui.drop.classList.remove("over"); });
    ui.drop.addEventListener("drop", function (e) {
      e.preventDefault();
      ui.drop.classList.remove("over");
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });
    ui.fileInput.addEventListener("change", function () { addFiles(ui.fileInput.files); });

    ui.linkAdd.addEventListener("click", function () {
      var t = ui.linkTitle.value.trim(), u = ui.linkUrl.value.trim();
      if (!t || !u) { say("اكتب اسم الرابط والرابط.", "error"); return; }
      LS.links.push({ title: t, url: u });
      ui.linkTitle.value = ""; ui.linkUrl.value = "";
      renderLinks();
    });

    ui.parseBtn.addEventListener("click", function () { runParse(); });
    ui.clearBtn.addEventListener("click", function () {
      ui.paste.value = ""; LS.items = []; renderItems(); ui.summary.textContent = ""; ui.summary.className = "ls-summary";
    });
    ui.addEmpty.addEventListener("click", function () {
      LS.items.push({ q: "", opts: ["", ""], correct: -1, err: "" });
      renderItems();
    });
    ui.exportBtn.addEventListener("click", exportQuestions);

    ui.pickCourse.addEventListener("change", function () {
      fillLessonSelect();
      ui.pickLesson.value = "";
      clearExisting();
    });
    ui.pickLesson.addEventListener("change", function () {
      if (ui.pickLesson.value) loadExisting(ui.pickLesson.value);
      else clearExisting();
    });

    ui.saveDraft.addEventListener("click", function () { save(false); });
    ui.savePublish.addEventListener("click", function () { save(true); });
  }

  function setMode(mode) {
    LS.mode = mode;
    ui.modeNew.classList.toggle("on", mode === "new");
    ui.modeEx.classList.toggle("on", mode === "existing");
    byId("ls-basics").hidden = mode !== "new";
    byId("ls-pick").hidden = mode !== "existing";
    ui.exportBtn.hidden = mode !== "existing";
    if (mode === "new") clearExisting();
    say("");
  }

  /* ---------------- data ---------------- */

  function loadCourses() {
    var d = db();
    if (!d) return;
    d.from("courses").select("id, grade, title, published").order("grade").order("position").then(function (r) {
      LS.courses = (r && r.data) || [];
      return d.from("lessons").select("id, course_id, title, published, unit").order("position");
    }).then(function (r) {
      LS.lessons = (r && r.data) || [];
      fillCourseSelect(ui.course);
      fillCourseSelect(ui.pickCourse);
      preselectGrade();
    }).catch(function () {});
  }

  function courseLabel(c) {
    return (GRADES[c.grade] || "مهارات اللغة") + " — " + c.title + (c.published ? "" : " (مخفى)");
  }

  function fillCourseSelect(sel) {
    var prev = sel.value;
    sel.textContent = "";
    var first = mk("option", "", "اختر الكورس"); first.value = "";
    sel.appendChild(first);
    LS.courses.forEach(function (c) {
      var o = mk("option", "", courseLabel(c));
      o.value = c.id;
      sel.appendChild(o);
    });
    if (LS.courses.some(function (c) { return c.id === prev; })) sel.value = prev;
  }

  function preselectGrade() {
    var g = activeGrade();
    if (!g || ui.course.value) return;
    var c = LS.courses.filter(function (x) { return x.grade === g; })[0];
    if (c) ui.course.value = c.id;
  }

  function fillLessonSelect() {
    var prev = ui.pickLesson.value;
    ui.pickLesson.textContent = "";
    var first = mk("option", "", "اختر الدرس"); first.value = "";
    ui.pickLesson.appendChild(first);
    LS.lessons.filter(function (l) { return l.course_id === ui.pickCourse.value; }).forEach(function (l) {
      var o = mk("option", "", l.title + (l.published ? "" : " (مسودة)") + (l.unit ? " · وحدة " + l.unit : ""));
      o.value = l.id;
      ui.pickLesson.appendChild(o);
    });
    if (LS.lessons.some(function (l) { return l.id === prev; })) ui.pickLesson.value = prev;
  }

  /* ---------------- files ---------------- */

  function addFiles(list) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        say("الملف " + f.name + " أكبر من 20 ميجا، مش هينفع.", "error");
        continue;
      }
      LS.files.push({ file: f, title: f.name.replace(/\.[^.]+$/, "") });
    }
    ui.fileInput.value = "";
    renderFiles();
  }

  function renderFiles() {
    ui.fileRows.textContent = "";
    LS.files.forEach(function (item, i) {
      var row = mk("div", "ls-file-row");
      var input = mk("input", "");
      input.value = item.title;
      input.maxLength = 120;
      input.placeholder = "اسم الملف";
      input.addEventListener("input", function () { item.title = input.value; });
      row.appendChild(input);
      row.appendChild(mk("small", "", sizeText(item.file.size)));
      var x = mk("button", "ls-x", "شيل");
      x.type = "button";
      x.addEventListener("click", function () { LS.files.splice(i, 1); renderFiles(); });
      row.appendChild(x);
      ui.fileRows.appendChild(row);
    });
  }

  function renderLinks() {
    ui.linkRows.textContent = "";
    LS.links.forEach(function (item, i) {
      var row = mk("div", "ls-link-row");
      row.appendChild(mk("span", "", "🔗 " + item.title));
      row.appendChild(mk("small", "", item.url.length > 48 ? item.url.slice(0, 48) + "…" : item.url));
      var x = mk("button", "ls-x", "شيل");
      x.type = "button";
      x.addEventListener("click", function () { LS.links.splice(i, 1); renderLinks(); });
      row.appendChild(x);
      ui.linkRows.appendChild(row);
    });
  }

  function clearExisting() {
    LS.lessonId = "";
    LS.existing = { files: [], questions: [], answers: {} };
    ui.existingFiles.textContent = "";
    ui.itemsBox.querySelectorAll(".ls-existing-q").forEach(function (n) { n.remove(); });
  }

  function loadExisting(lessonId) {
    var d = db();
    if (!d) return;
    LS.lessonId = lessonId;
    ui.existingFiles.textContent = "";
    ui.existingFiles.appendChild(mk("p", "exam-muted", "جارٍ تحميل ملفات الدرس وأسئلته…"));
    d.from("lesson_files").select("id, title, url, position").eq("lesson_id", lessonId).order("position").then(function (r) {
      LS.existing.files = (r && r.data) || [];
      return d.from("lesson_quiz_questions").select("id, question, options, position").eq("lesson_id", lessonId).order("position");
    }).then(function (r) {
      LS.existing.questions = (r && r.data) || [];
      var ids = LS.existing.questions.map(function (q) { return q.id; });
      if (!ids.length) return null;
      return d.from("lesson_quiz_answers").select("question_id, correct_index").in("question_id", ids);
    }).then(function (r) {
      LS.existing.answers = {};
      ((r && r.data) || []).forEach(function (a) { LS.existing.answers[a.question_id] = a.correct_index; });
      renderExisting();
    }).catch(function () { renderExisting(); });
  }

  function renderExisting() {
    ui.existingFiles.textContent = "";
    var filesHead = mk("p", "exam-muted", "الملفات الحالية: " + LS.existing.files.length + " · أسئلة الكويز: " + LS.existing.questions.length);
    ui.existingFiles.appendChild(filesHead);
    LS.existing.files.forEach(function (f) {
      var row = mk("div", "adm-row");
      row.appendChild(mk("span", "", "📄 " + f.title));
      var x = mk("button", "ls-x", "حذف");
      x.type = "button";
      x.addEventListener("click", function () { removeExistingFile(f, x); });
      row.appendChild(x);
      ui.existingFiles.appendChild(row);
    });
    ui.itemsBox.querySelectorAll(".ls-existing-q").forEach(function (n) { n.remove(); });
    if (!LS.existing.questions.length) return;
    var box = mk("div", "ls-existing-q");
    box.appendChild(mk("p", "exam-muted", "أسئلة موجودة بالفعل على الدرس ده:"));
    LS.existing.questions.forEach(function (q, i) {
      var row = mk("div", "adm-row");
      row.appendChild(mk("span", "", (i + 1) + ". " + q.question));
      var x = mk("button", "ls-x", "حذف");
      x.type = "button";
      x.addEventListener("click", function () { removeExistingQuestion(q, row); });
      row.appendChild(x);
      box.appendChild(row);
    });
    ui.itemsBox.insertBefore(box, ui.itemsBox.firstChild);
  }

  function removeExistingFile(f, btn) {
    var d = db();
    if (!d || !window.confirm("حذف الملف؟")) return;
    btn.disabled = true;
    d.from("lesson_files").delete().eq("id", f.id).then(function (r) {
      if (r && r.error) { btn.disabled = false; say("تعذر الحذف: " + r.error.message, "error"); return; }
      if (typeof f.url === "string" && f.url.indexOf("storage:lesson-files/") === 0) {
        d.storage.from("lesson-files").remove([f.url.slice("storage:lesson-files/".length)]).then(function () {}, function () {});
      }
      say("اتحذف الملف.", "success");
      loadExisting(LS.lessonId);
    });
  }

  function removeExistingQuestion(q, row) {
    var d = db();
    if (!d || !window.confirm("حذف السؤال؟")) return;
    d.from("lesson_quiz_questions").delete().eq("id", q.id).then(function (r) {
      if (r && r.error) { say("تعذر الحذف: " + r.error.message, "error"); return; }
      say("اتحذف السؤال.", "success");
      loadExisting(LS.lessonId);
    });
  }

  /* ---------------- quiz parsing ---------------- */

  var ANSWER_RE = /^(?:answer|correct|ans|الإجابة|الاجابة|الجواب|الصح|الصحيحة)\s*[:：\-]\s*(.+)$/i;
  var OPT_RE = /^(\*)?\s*(?:([A-Ha-h]|[\u0660-\u0669\d]{1,2}|[أ-ي])\s*[\)\.\-:]\s*|[-•]\s*)?(.*)$/;
  var AR_LETTERS = { "أ": "A", "ا": "A", "ب": "B", "ج": "C", "د": "D", "ه": "E", "هـ": "E", "و": "F" };

  function toLatinDigits(v) {
    return String(v || "").replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); });
  }

  function stripQNum(s) {
    return String(s || "").replace(/^\s*(?:Q\s*)?[\u0660-\u0669\d]{1,3}\s*[\)\.\-:]\s*/i, "").trim();
  }

  function setCorrect(item, raw) {
    var v = toLatinDigits(String(raw || "").trim().replace(/[\)\.\:،,]/g, ""));
    if (AR_LETTERS[v]) v = AR_LETTERS[v];
    if (/^[A-Ha-h]$/.test(v)) { item.correct = v.toUpperCase().charCodeAt(0) - 65; return; }
    if (/^\d{1,2}$/.test(v)) { item.correct = Number(v) - 1; return; }
    var idx = item.opts.findIndex(function (o) { return o.trim().toLowerCase() === v.toLowerCase(); });
    if (idx >= 0) item.correct = idx;
  }

  function parseBlock(lines, out) {
    var cur = null;
    function close() { if (cur) { out.push(cur); cur = null; } }
    lines.forEach(function (t) {
      var am = t.match(ANSWER_RE);
      if (am && cur) { setCorrect(cur, am[1]); return; }
      var om = t.match(OPT_RE);
      var marked = !!(om && (om[1] || om[2] || /^[-•]/.test(t)));
      if (cur && marked) {
        var text = (om[3] || "").trim();
        var starInText = false;
        if (text.charAt(0) === "*") { starInText = true; text = text.slice(1).trim(); }
        if (text) {
          cur.opts.push(text);
          if (om[1] || starInText) cur.correct = cur.opts.length - 1;
        }
        return;
      }
      if (t.indexOf("|") >= 0 && t.split("|").length >= 3) {
        close();
        var parts = t.split("|").map(function (p) { return p.trim(); });
        var item = { q: stripQNum(parts[0]), opts: [], correct: -1, err: "" };
        parts.slice(1).forEach(function (p) {
          var starred = p.charAt(0) === "*";
          var txt = (starred ? p.slice(1) : p).trim();
          if (!txt) return;
          item.opts.push(txt);
          if (starred && item.correct < 0) item.correct = item.opts.length - 1;
        });
        out.push(item);
        return;
      }
      if (!cur) { cur = { q: stripQNum(t), opts: [], correct: -1, err: "" }; return; }
      if (cur.opts.length >= 2) { close(); cur = { q: stripQNum(t), opts: [], correct: -1, err: "" }; return; }
      cur.q = cur.q ? cur.q + " " + stripQNum(t) : stripQNum(t);
    });
    close();
  }

  function parseQuiz(text) {
    var out = [];
    var block = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (line) {
      var t = String(line || "").replace(/[\u200e\u200f]/g, "").trim();
      if (!t || /^[-=*_]{3,}$/.test(t)) {
        if (block.length) { parseBlock(block, out); block = []; }
        return;
      }
      block.push(t);
    });
    if (block.length) parseBlock(block, out);
    out.forEach(validateItem);
    return out;
  }

  function validateItem(item) {
    item.err = "";
    var q = String(item.q || "").trim();
    var opts = item.opts.filter(function (o) { return String(o || "").trim(); });
    if (!q) item.err = "السؤال فاضي";
    else if (q.length > MAX_Q) item.err = "السؤال أطول من " + MAX_Q + " حرف";
    else if (opts.length < 2) item.err = "محتاج اختيارين على الأقل";
    else if (opts.length > MAX_OPTIONS) item.err = "أقصى " + MAX_OPTIONS + " اختيارات";
    else if (opts.some(function (o) { return o.length > MAX_OPT; })) item.err = "اختيار أطول من " + MAX_OPT + " حرف";
    else if (item.opts.some(function (o) { return !String(o || "").trim(); })) item.err = "فيه اختيار فاضي";
    else if (item.correct < 0 || item.correct >= item.opts.length || !String(item.opts[item.correct] || "").trim()) item.err = "مفيش إجابة صحيحة محددة";
    return !item.err;
  }

  function sentenceLikeWarnings(items) {
    var out = [];
    items.forEach(function (it, i) {
      var suspect = it.opts.filter(function (o) {
        var t = String(o || "").trim();
        return t.length > 15 && /[.?!]$/.test(t) && /^[A-Za-z\u0600-\u06FF]/.test(t);
      });
      if (suspect.length) out.push(i + 1);
    });
    return out;
  }

  function runParse() {
    var items = parseQuiz(ui.paste.value);
    if (!items.length) {
      ui.summary.textContent = "مفيش أسئلة اتقرأت. اتأكد إن كل سؤال في بلوك لوحده وبينهم سطر فاضي.";
      ui.summary.className = "ls-summary bad";
      return;
    }
    items.forEach(function (it) {
      if (it.opts.length < 2) it.opts = it.opts.concat(["", ""]).slice(0, 2);
    });
    LS.items = items;
    renderItems();
    var suspect = sentenceLikeWarnings(items);
    if (suspect.length) {
      ui.summary.textContent = LS.items.length + " سؤال · خد بالك: سؤال " + suspect.join(" و") + " فيه اختيار طويل شبه سؤال — لو سؤالين التزقوا في بعض، سيب سطر فاضي بينهم وحلّل تاني";
      ui.summary.className = "ls-summary bad";
    }
  }

  function renderItems() {
    ui.itemsBox.querySelectorAll(".ls-item").forEach(function (n) { n.remove(); });
    LS.items.forEach(function (item, i) { ui.itemsBox.appendChild(itemCard(item, i)); });
    var bad = LS.items.filter(function (it) { return it.err; }).length;
    if (!LS.items.length) { ui.summary.textContent = ""; ui.summary.className = "ls-summary"; return; }
    ui.summary.textContent = LS.items.length + " سؤال · " + (bad ? bad + " فيهم مشكلة لازم تتصلح" : "كله تمام");
    ui.summary.className = "ls-summary" + (bad ? " bad" : "");
  }

  function itemCard(item, index) {
    var card = mk("div", "ls-item" + (item.err ? " bad" : ""));
    var head = mk("div", "ls-item-head");
    head.appendChild(mk("b", "", "سؤال " + (index + 1)));
    var tag = mk("small", item.err ? "ls-summary bad" : "ls-summary", item.err || "جاهز");
    head.appendChild(tag);
    var x = mk("button", "ls-x", "شيل");
    x.type = "button";
    x.addEventListener("click", function () { LS.items.splice(index, 1); renderItems(); });
    head.appendChild(x);
    card.appendChild(head);

    var ta = mk("textarea", "");
    ta.value = item.q;
    ta.maxLength = MAX_Q;
    ta.placeholder = "نص السؤال";
    ta.addEventListener("input", function () { item.q = ta.value; validateItem(item); paint(); });
    card.appendChild(ta);

    var optsBox = mk("div", "ls-rows");
    item.opts.forEach(function (opt, oi) {
      var row = mk("label", "ls-opt");
      var radio = mk("input", "");
      radio.type = "radio";
      radio.name = "ls-correct-" + index;
      radio.checked = item.correct === oi;
      radio.addEventListener("change", function () { item.correct = oi; validateItem(item); paint(); });
      row.appendChild(radio);
      var input = mk("input", "");
      input.type = "text";
      input.value = opt;
      input.maxLength = MAX_OPT;
      input.placeholder = "اختيار " + (oi + 1);
      input.addEventListener("input", function () { item.opts[oi] = input.value; validateItem(item); paint(); });
      row.appendChild(input);
      if (item.opts.length > 2) {
        var rm = mk("button", "ls-x", "×");
        rm.type = "button";
        rm.addEventListener("click", function (e) {
          e.preventDefault();
          item.opts.splice(oi, 1);
          if (item.correct === oi) item.correct = -1;
          else if (item.correct > oi) item.correct -= 1;
          validateItem(item);
          renderItems();
        });
        row.appendChild(rm);
      }
      optsBox.appendChild(row);
    });
    card.appendChild(optsBox);

    var foot = mk("div", "ls-item-foot");
    if (item.opts.length < MAX_OPTIONS) {
      var add = mk("button", "exam-text-button", "+ اختيار");
      add.type = "button";
      add.addEventListener("click", function () { item.opts.push(""); renderItems(); });
      foot.appendChild(add);
    }
    foot.appendChild(mk("small", "ls-summary", "الإجابة الصح = الدايرة اللي جنبها"));
    card.appendChild(foot);

    function paint() {
      card.classList.toggle("bad", !!item.err);
      tag.textContent = item.err || "جاهز";
      tag.className = item.err ? "ls-summary bad" : "ls-summary";
      var badCount = LS.items.filter(function (it) { return it.err; }).length;
      ui.summary.textContent = LS.items.length + " سؤال · " + (badCount ? badCount + " فيهم مشكلة لازم تتصلح" : "كله تمام");
      ui.summary.className = "ls-summary" + (badCount ? " bad" : "");
    }
    return card;
  }

  function exportQuestions() {
    if (!LS.existing.questions.length) { say("مفيش أسئلة على الدرس ده تصدّرها.", "error"); return; }
    var lines = [];
    LS.existing.questions.forEach(function (q, i) {
      var opts = Array.isArray(q.options) ? q.options : [];
      var correct = LS.existing.answers[q.id];
      lines.push((i + 1) + ") " + q.question);
      opts.forEach(function (o, oi) {
        lines.push((oi === correct ? "*" : "") + String.fromCharCode(65 + oi) + ") " + o);
      });
      lines.push("");
    });
    ui.paste.value = lines.join("\n");
    say("اتصدّرت " + LS.existing.questions.length + " أسئلة في خانة اللصق. عدّلها وبعدين دوس حلّل الأسئلة.", "success");
    try { ui.paste.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  /* ---------------- saving ---------------- */

  function busy(on) {
    LS.busy = on;
    ui.saveDraft.disabled = on;
    ui.savePublish.disabled = on;
    root.classList.toggle("ls-busy", on);
  }

  function save(publish) {
    if (LS.busy) return;
    var d = db();
    if (!d) { say("المنصة لسه بتفتح، جرّب تاني بعد لحظة.", "error"); return; }
    var problems = [];
    var id = LS.mode === "existing" ? ui.pickLesson.value : "";
    if (LS.mode === "new") {
      if (!ui.course.value) problems.push("اختار الكورس");
      if (!ui.title.value.trim()) problems.push("اكتب اسم الدرس");
      var yt = ui.yt.value.trim();
      if (yt && !youtubeId(yt)) problems.push("رابط يوتيوب غير صحيح");
      if (ui.free.checked && !publish) problems.push("الدرس المجاني لازم يكون منشور");
    } else if (!id) {
      problems.push("اختار الدرس");
    }
    LS.files.forEach(function (f) { if (!f.title.trim()) problems.push("ملف من غير اسم"); });
    var bad = LS.items.filter(function (it) { return it.err; }).length;
    if (bad) problems.push(bad + " سؤال فيه مشكلة");
    if (LS.mode === "existing" && !LS.files.length && !LS.links.length && !LS.items.length) {
      problems.push("مفيش حاجة جديدة تضيفها");
    }
    if (problems.length) { say(problems.join(" · "), "error"); return; }

    var log = [];
    busy(true);
    say("جارٍ الحفظ…");

    var chain = Promise.resolve();
    if (LS.mode === "new") {
      chain = d.from("lessons").insert({
        course_id: ui.course.value,
        title: ui.title.value.trim(),
        youtube_url: ui.yt.value.trim(),
        description: ui.desc.value.trim() || null,
        is_free: ui.free.checked,
        unit: ui.unit.value ? Number(ui.unit.value) : null,
        published: publish,
        position: Math.floor(Date.now() / 1000)
      }).select("id").single().then(function (r) {
        if (r.error || !r.data) throw new Error("تعذر حفظ الدرس: " + (r.error ? r.error.message : "مفيش رد"));
        id = r.data.id;
        log.push("✓ الدرس اتحفظ" + (publish ? " واتنشر" : " كمسودة"));
      });
    } else if (publish) {
      chain = d.from("lessons").update({ published: true }).eq("id", id).then(function (r) {
        if (r.error) throw new Error("تعذر النشر: " + r.error.message);
        log.push("✓ الدرس اتنشر");
      });
    }

    LS.files.forEach(function (item) {
      chain = chain.then(function () {
        var ext = (item.file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
        var path = id + "/" + uuid() + "." + ext;
        return d.storage.from("lesson-files").upload(path, item.file, { contentType: item.file.type || "application/octet-stream" }).then(function (up) {
          if (up.error) { log.push("✗ ملف " + item.file.name + ": " + up.error.message); return null; }
          return d.from("lesson_files").insert({ lesson_id: id, title: item.title.trim(), url: "storage:lesson-files/" + path, position: 0 }).then(function (ins) {
            if (ins.error) {
              log.push("✗ ملف " + item.title.trim() + ": " + ins.error.message);
              return d.storage.from("lesson-files").remove([path]);
            }
            log.push("✓ ملف: " + item.title.trim());
          });
        });
      });
    });

    LS.links.forEach(function (item) {
      chain = chain.then(function () {
        return d.from("lesson_files").insert({ lesson_id: id, title: item.title, url: item.url, position: 0 }).then(function (ins) {
          if (ins.error) log.push("✗ رابط " + item.title + ": " + ins.error.message);
          else log.push("✓ رابط: " + item.title);
        });
      });
    });

    chain = chain.then(function () {
      if (!LS.items.length) return null;
      return d.from("lesson_quiz_questions").select("position").eq("lesson_id", id).then(function (r) {
        var base = ((r && r.data) || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
        var seq = Promise.resolve();
        LS.items.forEach(function (item, i) {
          seq = seq.then(function () {
            return d.rpc("admin_save_lesson_quiz_question", {
              p_lesson_id: id,
              p_position: base + i,
              p_question: item.q.trim(),
              p_options: item.opts.map(function (o) { return o.trim(); }),
              p_correct_index: item.correct
            }).then(function (res) {
              if (res.error) log.push("✗ سؤال " + (i + 1) + ": " + res.error.message);
              else log.push("✓ سؤال " + (i + 1));
            });
          });
        });
        return seq;
      });
    });

    chain.then(function () {
      busy(false);
      var fails = log.filter(function (l) { return l.charAt(0) === "✗"; });
      var okCount = log.length - fails.length;
      var head = (publish ? "تم الحفظ والنشر" : "تم الحفظ") + ": " + okCount + " بند";
      say(head + (fails.length ? " · " + fails.length + " فشل — " + fails.join(" | ") : " · " + log.join(" · ")), fails.length ? "error" : "success");
      LS.files = []; LS.links = []; LS.items = [];
      renderFiles(); renderLinks(); renderItems();
      ui.paste.value = "";
      var wasNew = LS.mode === "new";
      if (wasNew) {
        ui.title.value = ""; ui.desc.value = ""; ui.yt.value = ""; ui.unit.value = ""; ui.free.checked = false; ui.pub.checked = true;
      }
      loadCourses();
      refreshAfterSave(id);
    }).catch(function (e) {
      busy(false);
      say("وقف في النص: " + (e && e.message ? e.message : e) + " · " + log.join(" · "), "error");
    });
  }

  function refreshAfterSave(id) {
    var d = db();
    if (!d) return;
    d.from("lessons").select("id, course_id, title, published, unit").order("position").then(function (r) {
      LS.lessons = (r && r.data) || [];
      var lesson = LS.lessons.filter(function (l) { return l.id === id; })[0];
      if (!lesson) return;
      setMode("existing");
      ui.pickCourse.value = lesson.course_id;
      fillLessonSelect();
      ui.pickLesson.value = id;
      loadExisting(id);
    }).catch(function () {});
  }

  /* ---------------- start ---------------- */

  function init() {
    if (LS.built) return;
    var panel = byId("admin-panel");
    if (!panel || panel.hidden) return;
    if (!isAdminOrAssistant()) return;
    build();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.setInterval(init, 800);
})();    try {
      var g = localStorage.getItem("ag-grade");
      if (g === "grade10" || g === "grade11" || g === "grade12") return g;
    } catch (e) {}
    return "";
  }
  function say(msg, kind) {
    if (!ui.status) return;
    ui.status.textContent = msg;
    ui.status.className = "ls-status" + (kind ? " " + kind : "");
  }
  function uuid() {
    if (window.crypto && window.crypto.randomUUID) return window.crypto.randomUUID();
    return Date.now() + "-" + Math.random().toString(36).slice(2);
  }
  function sizeText(n) {
    if (n >= 1048576) return (n / 1048576).toFixed(1) + " ميجا";
    return Math.max(1, Math.round(n / 1024)) + " كيلو";
  }
  function youtubeId(url) {
    var m = String(url || "").trim().match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    if (/^[A-Za-z0-9_-]{11}$/.test(String(url || "").trim())) return String(url).trim();
    return "";
  }

  /* ---------------- markup ---------------- */

  function build() {
    if (LS.built) return;
    var panel = byId("admin-panel");
    if (!panel) return;

    root = mk("section", "exam-results-admin ls-section");
    root.id = "ls-studio";
    root.setAttribute("aria-labelledby", "studio-title");
    root.dataset.agGroup = "content";

    var head = mk("div", "exam-library-heading");
    var headInner = mk("div");
    var headCopy = mk("div");
    headCopy.appendChild(mk("h5", "", "استوديو الدرس — كله من شاشة واحدة"));
    headCopy.firstChild.id = "studio-title";
    headCopy.appendChild(mk("p", "exam-muted", "الفيديو والملفات وأسئلة الكويز مع بعض. تحفظ كمسودة وتكمّل، أو تحفظ وتنشر على طول."));
    headInner.appendChild(headCopy);
    head.appendChild(headInner);
    root.appendChild(head);

    /* mode switch */
    var modes = mk("div", "ls-modes");
    ui.modeNew = mk("button", "ls-mode on", "درس جديد");
    ui.modeNew.type = "button";
    ui.modeEx = mk("button", "ls-mode", "إضافة لدرس موجود");
    ui.modeEx.type = "button";
    modes.appendChild(ui.modeNew);
    modes.appendChild(ui.modeEx);
    root.appendChild(modes);

    /* lesson basics (new) */
    var basics = mk("div", "adm-form ls-card");
    basics.id = "ls-basics";
    basics.appendChild(mk("b", "", "١) بيانات الدرس"));
    ui.course = mk("select", "");
    ui.course.id = "ls-course";
    ui.course.required = true;
    basics.appendChild(ui.course);
    ui.title = mk("input", "");
    ui.title.id = "ls-title"; ui.title.maxLength = 120; ui.title.placeholder = "اسم الدرس";
    basics.appendChild(ui.title);
    ui.unit = mk("select", "");
    ui.unit.id = "ls-unit";
    [["", "الوحدة (اختياري)"], ["1", "الوحدة 1"], ["2", "الوحدة 2"], ["3", "الوحدة 3"], ["4", "الوحدة 4"], ["5", "الوحدة 5"], ["6", "الوحدة 6"]].forEach(function (o) {
      var op = mk("option", "", o[1]); op.value = o[0]; ui.unit.appendChild(op);
    });
    basics.appendChild(ui.unit);
    ui.desc = mk("input", "");
    ui.desc.id = "ls-desc"; ui.desc.maxLength = 200; ui.desc.placeholder = "وصف الدرس في سطر (اختياري)";
    basics.appendChild(ui.desc);
    ui.yt = mk("input", "");
    ui.yt.id = "ls-yt"; ui.yt.type = "url"; ui.yt.placeholder = "رابط فيديو يوتيوب (Unlisted) — سيبه فاضي لو لسه مفيش فيديو";
    basics.appendChild(ui.yt);
    var freeWrap = mk("label", "chk");
    ui.free = mk("input", ""); ui.free.type = "checkbox";
    freeWrap.appendChild(ui.free);
    freeWrap.appendChild(mk("span", "", "درس مجاني (يظهر لأي زائر بدون تسجيل)"));
    basics.appendChild(freeWrap);
    var pubWrap = mk("label", "chk");
    ui.pub = mk("input", ""); ui.pub.type = "checkbox"; ui.pub.checked = true;
    pubWrap.appendChild(ui.pub);
    pubWrap.appendChild(mk("span", "", "منشور للطلاب (شيل العلامة لو مسودة)"));
    basics.appendChild(pubWrap);
    root.appendChild(basics);

    /* lesson picker (existing) */
    var pick = mk("div", "adm-form ls-card");
    pick.id = "ls-pick";
    pick.hidden = true;
    pick.appendChild(mk("b", "", "١) اختار الدرس"));
    ui.pickCourse = mk("select", ""); ui.pickCourse.id = "ls-pick-course";
    pick.appendChild(ui.pickCourse);
    ui.pickLesson = mk("select", ""); ui.pickLesson.id = "ls-pick-lesson";
    pick.appendChild(ui.pickLesson);
    pick.appendChild(mk("p", "exam-muted", "هتضيف ملفات وأسئلة على الدرس ده. تقدر تصدّر أسئلته كنص وتعدلها بره وتلزقها تاني."));
    root.appendChild(pick);

    /* files */
    var filesCard = mk("div", "adm-form ls-card");
    filesCard.appendChild(mk("b", "", "٢) الملفات (PDF / ورد / بوربوينت / صور)"));
    ui.fileInput = mk("input", ""); ui.fileInput.type = "file"; ui.fileInput.multiple = true;
    ui.fileInput.accept = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.xls,.xlsx,.txt,.zip,application/pdf";
    ui.fileInput.style.display = "none";
    filesCard.appendChild(ui.fileInput);
    ui.drop = mk("div", "ls-drop");
    ui.drop.setAttribute("role", "button"); ui.drop.tabIndex = 0;
    ui.drop.appendChild(mk("span", "", "اسحب الملفات هنا أو دوس عشان تختارها (لحد 20 ميجا للملف)"));
    filesCard.appendChild(ui.drop);
    ui.fileRows = mk("div", "ls-rows");
    filesCard.appendChild(ui.fileRows);
    var linkRow = mk("div", "ls-link-add");
    ui.linkTitle = mk("input", ""); ui.linkTitle.placeholder = "اسم الرابط (مثال: مذكرة الوحدة الأولى)"; ui.linkTitle.maxLength = 120;
    ui.linkUrl = mk("input", ""); ui.linkUrl.type = "url"; ui.linkUrl.placeholder = "رابط خارجي (Drive أو رابط مباشر)";
    ui.linkAdd = mk("button", "exam-text-button", "+ أضف رابط");
    ui.linkAdd.type = "button";
    linkRow.appendChild(ui.linkTitle); linkRow.appendChild(ui.linkUrl); linkRow.appendChild(ui.linkAdd);
    filesCard.appendChild(linkRow);
    ui.linkRows = mk("div", "ls-rows");
    filesCard.appendChild(ui.linkRows);
    ui.existingFiles = mk("div", "ls-existing");
    filesCard.appendChild(ui.existingFiles);
    root.appendChild(filesCard);

    /* quiz */
    var quizCard = mk("div", "adm-form ls-card");
    quizCard.appendChild(mk("b", "", "٣) أسئلة الكويز (اختيار من متعدد)"));
    var help = mk("details", "ls-help");
    help.appendChild(mk("summary", "", "إزاي أكتب الأسئلة؟ (دوس هنا)"));
    help.appendChild(mk("p", "", "كل سؤال في بلوك لوحده، وبين كل سؤال والتاني سطر فاضي. أول سطر هو السؤال، واللي بعده الاختيارات. حط * قبل الاختيار الصح، أو اكتب سطر Answer: B."));
    var sample = mk("pre", "ls-sample");
    sample.textContent = "1) She ___ to school every day.\nA) go\nB) goes\n*C) went\n\n2) They ___ playing now. | is | *are | am";
    help.appendChild(sample);
    help.appendChild(mk("p", "", "تقدر كمان تكتب السؤال كله في سطر واحد: السؤال | اختيار | *الاختيار الصح | اختيار"));
    quizCard.appendChild(help);
    ui.paste = mk("textarea", "");
    ui.paste.id = "ls-paste"; ui.paste.rows = 8; ui.paste.placeholder = "الصق الأسئلة هنا…";
    quizCard.appendChild(ui.paste);
    var quizBtns = mk("div", "ls-btns");
    ui.parseBtn = mk("button", "btn", "حلّل الأسئلة");
    ui.parseBtn.type = "button";
    ui.clearBtn = mk("button", "exam-text-button", "امسح");
    ui.clearBtn.type = "button";
    ui.addEmpty = mk("button", "exam-text-button", "+ سؤال فاضي");
    ui.addEmpty.type = "button";
    ui.exportBtn = mk("button", "exam-text-button", "صدّر أسئلة الدرس كنص");
    ui.exportBtn.type = "button";
    ui.exportBtn.hidden = true;
    quizBtns.appendChild(ui.parseBtn); quizBtns.appendChild(ui.clearBtn); quizBtns.appendChild(ui.addEmpty); quizBtns.appendChild(ui.exportBtn);
    quizCard.appendChild(quizBtns);
    ui.summary = mk("p", "ls-summary");
    quizCard.appendChild(ui.summary);
    ui.itemsBox = mk("div", "ls-items");
    quizCard.appendChild(ui.itemsBox);
    quizCard.appendChild(mk("p", "exam-muted", "توليد الأسئلة من الفيديو نفسه محتاج خدمة ذكاء اصطناعي بتشتغل على سيرفر — الموقع ثابت ومش بيعمل نداءات زي دي من المتصفح. الطريقة اللي شغالة هنا: تجهّز الأسئلة بره وتلزقها."));
    root.appendChild(quizCard);

    /* actions */
    var actions = mk("div", "ls-actions");
    ui.saveDraft = mk("button", "btn", "حفظ كمسودة");
    ui.saveDraft.type = "button";
    ui.savePublish = mk("button", "btn ls-publish", "حفظ ونشر");
    ui.savePublish.type = "button";
    ui.status = mk("p", "ls-status");
    actions.appendChild(ui.saveDraft); actions.appendChild(ui.savePublish); actions.appendChild(ui.status);
    root.appendChild(actions);

    var anchor = byId("ag-ui");
    if (anchor && anchor.parentNode === panel) panel.insertBefore(root, anchor.nextSibling);
    else panel.appendChild(root);

    style();
    wire();
    LS.built = true;
    loadCourses();
  }

  function style() {
    if (byId("ls-style")) return;
    var s = document.createElement("style");
    s.id = "ls-style";
    s.textContent = [
      ".ls-section{margin-top:18px}",
      ".ls-section [hidden]{display:none!important}",
      ".ls-modes{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0 2px}",
      ".ls-mode{padding:8px 14px;border-radius:999px;border:1px solid var(--edge);background:transparent;color:var(--ink);font:inherit;font-size:13px;cursor:pointer}",
      ".ls-mode.on{border-color:var(--cyan);color:var(--cyan);background:rgba(18,200,220,.10)}",
      ".ls-card{gap:10px}",
      ".ls-drop{border:2px dashed var(--cyan);border-radius:14px;padding:16px;text-align:center;cursor:pointer;color:var(--muted);font-size:13px}",
      ".ls-drop:hover{background:rgba(18,200,220,.08)}",
      ".ls-rows{display:grid;gap:8px}",
      ".ls-file-row,.ls-link-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border:1px solid var(--edge);border-radius:12px}",
      ".ls-file-row input,.ls-link-row input{flex:1 1 160px;min-width:120px;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit;font-size:13px}",
      ".ls-file-row small{color:var(--muted);font-size:12px}",
      ".ls-x{padding:5px 10px;border-radius:999px;border:1px solid var(--edge);background:transparent;color:#e58b8b;font:inherit;font-size:12px;cursor:pointer}",
      ".ls-link-add{display:grid;gap:8px}",
      ".ls-link-add input{padding:10px 12px;border-radius:12px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit}",
      ".ls-help{border:1px solid var(--edge);border-radius:12px;padding:10px 12px;font-size:13px;color:var(--muted)}",
      ".ls-help summary{cursor:pointer;color:var(--cyan);font-weight:700}",
      ".ls-help p{margin:8px 0;line-height:1.7}",
      ".ls-sample{margin:8px 0 0;padding:10px;border-radius:10px;background:var(--bg);border:1px solid var(--edge);color:var(--ink);font-size:12px;white-space:pre-wrap;direction:ltr;text-align:left}",
      ".ls-card textarea{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:12px;border:1px solid var(--edge);background:var(--bg);color:var(--ink);font:inherit;resize:vertical}",
      ".ls-btns{display:flex;gap:8px;flex-wrap:wrap}",
      ".ls-summary{margin:0;font-size:13px;color:var(--muted)}",
      ".ls-summary.bad{color:#e58b8b}",
      ".ls-items{display:grid;gap:10px}",
      ".ls-item{border:1px solid var(--edge);border-radius:14px;padding:10px 12px;display:grid;gap:8px;background:var(--bg)}",
      ".ls-item.bad{border-color:#e58b8b}",
      ".ls-item-head{display:flex;gap:8px;align-items:center;justify-content:space-between}",
      ".ls-item-head b{font-size:13px;color:var(--cyan)}",
      ".ls-item textarea{min-height:52px}",
      ".ls-opt{display:flex;gap:8px;align-items:center}",
      ".ls-opt input[type=text]{flex:1 1 auto;padding:8px 10px;border-radius:10px;border:1px solid var(--edge);background:var(--panel);color:var(--ink);font:inherit;font-size:13px}",
      ".ls-opt input[type=radio]{width:auto;flex:0 0 auto}",
      ".ls-opt .ls-x{flex:0 0 auto}",
      ".ls-item-foot{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
      ".ls-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:14px 0 4px}",
      ".ls-publish{border-color:var(--cyan);color:var(--cyan)}",
      ".ls-status{margin:0;font-size:13px;color:var(--muted);flex:1 1 220px}",
      ".ls-status.success{color:#35c995}",
      ".ls-status.error{color:#e58b8b}",
      ".ls-existing{display:grid;gap:6px;margin-top:6px}",
      ".ls-existing .adm-row span{font-size:13px}",
      ".ls-busy{opacity:.6;pointer-events:none}"
    ].join("\n");
    document.head.appendChild(s);
  }

  /* ---------------- wiring ---------------- */

  function wire() {
    ui.modeNew.addEventListener("click", function () { setMode("new"); });
    ui.modeEx.addEventListener("click", function () { setMode("existing"); });

    ui.drop.addEventListener("click", function () { ui.fileInput.click(); });
    ui.drop.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ui.fileInput.click(); }
    });
    ui.drop.addEventListener("dragover", function (e) { e.preventDefault(); ui.drop.classList.add("over"); });
    ui.drop.addEventListener("dragleave", function () { ui.drop.classList.remove("over"); });
    ui.drop.addEventListener("drop", function (e) {
      e.preventDefault();
      ui.drop.classList.remove("over");
      if (e.dataTransfer && e.dataTransfer.files) addFiles(e.dataTransfer.files);
    });
    ui.fileInput.addEventListener("change", function () { addFiles(ui.fileInput.files); });

    ui.linkAdd.addEventListener("click", function () {
      var t = ui.linkTitle.value.trim(), u = ui.linkUrl.value.trim();
      if (!t || !u) { say("اكتب اسم الرابط والرابط.", "error"); return; }
      LS.links.push({ title: t, url: u });
      ui.linkTitle.value = ""; ui.linkUrl.value = "";
      renderLinks();
    });

    ui.parseBtn.addEventListener("click", function () { runParse(); });
    ui.clearBtn.addEventListener("click", function () {
      ui.paste.value = ""; LS.items = []; renderItems(); ui.summary.textContent = ""; ui.summary.className = "ls-summary";
    });
    ui.addEmpty.addEventListener("click", function () {
      LS.items.push({ q: "", opts: ["", ""], correct: -1, err: "" });
      renderItems();
    });
    ui.exportBtn.addEventListener("click", exportQuestions);

    ui.pickCourse.addEventListener("change", function () {
      fillLessonSelect();
      ui.pickLesson.value = "";
      clearExisting();
    });
    ui.pickLesson.addEventListener("change", function () {
      if (ui.pickLesson.value) loadExisting(ui.pickLesson.value);
      else clearExisting();
    });

    ui.saveDraft.addEventListener("click", function () { save(false); });
    ui.savePublish.addEventListener("click", function () { save(true); });
  }

  function setMode(mode) {
    LS.mode = mode;
    ui.modeNew.classList.toggle("on", mode === "new");
    ui.modeEx.classList.toggle("on", mode === "existing");
    byId("ls-basics").hidden = mode !== "new";
    byId("ls-pick").hidden = mode !== "existing";
    ui.exportBtn.hidden = mode !== "existing";
    if (mode === "new") clearExisting();
    say("");
  }

  /* ---------------- data ---------------- */

  function loadCourses() {
    var d = db();
    if (!d) return;
    d.from("courses").select("id, grade, title, published").order("grade").order("position").then(function (r) {
      LS.courses = (r && r.data) || [];
      return d.from("lessons").select("id, course_id, title, published, unit").order("position");
    }).then(function (r) {
      LS.lessons = (r && r.data) || [];
      fillCourseSelect(ui.course);
      fillCourseSelect(ui.pickCourse);
      preselectGrade();
    }).catch(function () {});
  }

  function courseLabel(c) {
    return (GRADES[c.grade] || "مهارات اللغة") + " — " + c.title + (c.published ? "" : " (مخفى)");
  }

  function fillCourseSelect(sel) {
    var prev = sel.value;
    sel.textContent = "";
    var first = mk("option", "", "اختر الكورس"); first.value = "";
    sel.appendChild(first);
    LS.courses.forEach(function (c) {
      var o = mk("option", "", courseLabel(c));
      o.value = c.id;
      sel.appendChild(o);
    });
    if (LS.courses.some(function (c) { return c.id === prev; })) sel.value = prev;
  }

  function preselectGrade() {
    var g = activeGrade();
    if (!g || ui.course.value) return;
    var c = LS.courses.filter(function (x) { return x.grade === g; })[0];
    if (c) ui.course.value = c.id;
  }

  function fillLessonSelect() {
    var prev = ui.pickLesson.value;
    ui.pickLesson.textContent = "";
    var first = mk("option", "", "اختر الدرس"); first.value = "";
    ui.pickLesson.appendChild(first);
    LS.lessons.filter(function (l) { return l.course_id === ui.pickCourse.value; }).forEach(function (l) {
      var o = mk("option", "", l.title + (l.published ? "" : " (مسودة)") + (l.unit ? " · وحدة " + l.unit : ""));
      o.value = l.id;
      ui.pickLesson.appendChild(o);
    });
    if (LS.lessons.some(function (l) { return l.id === prev; })) ui.pickLesson.value = prev;
  }

  /* ---------------- files ---------------- */

  function addFiles(list) {
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f.size > MAX_FILE_MB * 1024 * 1024) {
        say("الملف " + f.name + " أكبر من 20 ميجا، مش هينفع.", "error");
        continue;
      }
      LS.files.push({ file: f, title: f.name.replace(/\.[^.]+$/, "") });
    }
    ui.fileInput.value = "";
    renderFiles();
  }

  function renderFiles() {
    ui.fileRows.textContent = "";
    LS.files.forEach(function (item, i) {
      var row = mk("div", "ls-file-row");
      var input = mk("input", "");
      input.value = item.title;
      input.maxLength = 120;
      input.placeholder = "اسم الملف";
      input.addEventListener("input", function () { item.title = input.value; });
      row.appendChild(input);
      row.appendChild(mk("small", "", sizeText(item.file.size)));
      var x = mk("button", "ls-x", "شيل");
      x.type = "button";
      x.addEventListener("click", function () { LS.files.splice(i, 1); renderFiles(); });
      row.appendChild(x);
      ui.fileRows.appendChild(row);
    });
  }

  function renderLinks() {
    ui.linkRows.textContent = "";
    LS.links.forEach(function (item, i) {
      var row = mk("div", "ls-link-row");
      row.appendChild(mk("span", "", "🔗 " + item.title));
      row.appendChild(mk("small", "", item.url.length > 48 ? item.url.slice(0, 48) + "…" : item.url));
      var x = mk("button", "ls-x", "شيل");
      x.type = "button";
      x.addEventListener("click", function () { LS.links.splice(i, 1); renderLinks(); });
      row.appendChild(x);
      ui.linkRows.appendChild(row);
    });
  }

  function clearExisting() {
    LS.lessonId = "";
    LS.existing = { files: [], questions: [], answers: {} };
    ui.existingFiles.textContent = "";
    ui.itemsBox.querySelectorAll(".ls-existing-q").forEach(function (n) { n.remove(); });
  }

  function loadExisting(lessonId) {
    var d = db();
    if (!d) return;
    LS.lessonId = lessonId;
    ui.existingFiles.textContent = "";
    ui.existingFiles.appendChild(mk("p", "exam-muted", "جارٍ تحميل ملفات الدرس وأسئلته…"));
    d.from("lesson_files").select("id, title, url, position").eq("lesson_id", lessonId).order("position").then(function (r) {
      LS.existing.files = (r && r.data) || [];
      return d.from("lesson_quiz_questions").select("id, question, options, position").eq("lesson_id", lessonId).order("position");
    }).then(function (r) {
      LS.existing.questions = (r && r.data) || [];
      var ids = LS.existing.questions.map(function (q) { return q.id; });
      if (!ids.length) return null;
      return d.from("lesson_quiz_answers").select("question_id, correct_index").in("question_id", ids);
    }).then(function (r) {
      LS.existing.answers = {};
      ((r && r.data) || []).forEach(function (a) { LS.existing.answers[a.question_id] = a.correct_index; });
      renderExisting();
    }).catch(function () { renderExisting(); });
  }

  function renderExisting() {
    ui.existingFiles.textContent = "";
    var filesHead = mk("p", "exam-muted", "الملفات الحالية: " + LS.existing.files.length + " · أسئلة الكويز: " + LS.existing.questions.length);
    ui.existingFiles.appendChild(filesHead);
    LS.existing.files.forEach(function (f) {
      var row = mk("div", "adm-row");
      row.appendChild(mk("span", "", "📄 " + f.title));
      var x = mk("button", "ls-x", "حذف");
      x.type = "button";
      x.addEventListener("click", function () { removeExistingFile(f, x); });
      row.appendChild(x);
      ui.existingFiles.appendChild(row);
    });
    ui.itemsBox.querySelectorAll(".ls-existing-q").forEach(function (n) { n.remove(); });
    if (!LS.existing.questions.length) return;
    var box = mk("div", "ls-existing-q");
    box.appendChild(mk("p", "exam-muted", "أسئلة موجودة بالفعل على الدرس ده:"));
    LS.existing.questions.forEach(function (q, i) {
      var row = mk("div", "adm-row");
      row.appendChild(mk("span", "", (i + 1) + ". " + q.question));
      var x = mk("button", "ls-x", "حذف");
      x.type = "button";
      x.addEventListener("click", function () { removeExistingQuestion(q, row); });
      row.appendChild(x);
      box.appendChild(row);
    });
    ui.itemsBox.insertBefore(box, ui.itemsBox.firstChild);
  }

  function removeExistingFile(f, btn) {
    var d = db();
    if (!d || !window.confirm("حذف الملف؟")) return;
    btn.disabled = true;
    d.from("lesson_files").delete().eq("id", f.id).then(function (r) {
      if (r && r.error) { btn.disabled = false; say("تعذر الحذف: " + r.error.message, "error"); return; }
      if (typeof f.url === "string" && f.url.indexOf("storage:lesson-files/") === 0) {
        d.storage.from("lesson-files").remove([f.url.slice("storage:lesson-files/".length)]).then(function () {}, function () {});
      }
      say("اتحذف الملف.", "success");
      loadExisting(LS.lessonId);
    });
  }

  function removeExistingQuestion(q, row) {
    var d = db();
    if (!d || !window.confirm("حذف السؤال؟")) return;
    d.from("lesson_quiz_questions").delete().eq("id", q.id).then(function (r) {
      if (r && r.error) { say("تعذر الحذف: " + r.error.message, "error"); return; }
      say("اتحذف السؤال.", "success");
      loadExisting(LS.lessonId);
    });
  }

  /* ---------------- quiz parsing ---------------- */

  var ANSWER_RE = /^(?:answer|correct|ans|الإجابة|الاجابة|الجواب|الصح|الصحيحة)\s*[:：\-]\s*(.+)$/i;
  var OPT_RE = /^(\*)?\s*(?:([A-Ha-h]|[\u0660-\u0669\d]{1,2}|[أ-ي])\s*[\)\.\-:]\s*|[-•]\s*)?(.*)$/;
  var AR_LETTERS = { "أ": "A", "ا": "A", "ب": "B", "ج": "C", "د": "D", "ه": "E", "هـ": "E", "و": "F" };

  function toLatinDigits(v) {
    return String(v || "").replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); });
  }

  function stripQNum(s) {
    return String(s || "").replace(/^\s*(?:Q\s*)?[\u0660-\u0669\d]{1,3}\s*[\)\.\-:]\s*/i, "").trim();
  }

  function setCorrect(item, raw) {
    var v = toLatinDigits(String(raw || "").trim().replace(/[\)\.\:،,]/g, ""));
    if (AR_LETTERS[v]) v = AR_LETTERS[v];
    if (/^[A-Ha-h]$/.test(v)) { item.correct = v.toUpperCase().charCodeAt(0) - 65; return; }
    if (/^\d{1,2}$/.test(v)) { item.correct = Number(v) - 1; return; }
    var idx = item.opts.findIndex(function (o) { return o.trim().toLowerCase() === v.toLowerCase(); });
    if (idx >= 0) item.correct = idx;
  }

  function parseBlock(lines, out) {
    var cur = null;
    function close() { if (cur) { out.push(cur); cur = null; } }
    lines.forEach(function (t) {
      var am = t.match(ANSWER_RE);
      if (am && cur) { setCorrect(cur, am[1]); return; }
      var om = t.match(OPT_RE);
      var marked = !!(om && (om[1] || om[2] || /^[-•]/.test(t)));
      if (cur && marked) {
        var text = (om[3] || "").trim();
        if (text) {
          cur.opts.push(text);
          if (om[1]) cur.correct = cur.opts.length - 1;
        }
        return;
      }
      if (t.indexOf("|") >= 0 && t.split("|").length >= 3) {
        close();
        var parts = t.split("|").map(function (p) { return p.trim(); });
        var item = { q: stripQNum(parts[0]), opts: [], correct: -1, err: "" };
        parts.slice(1).forEach(function (p) {
          var starred = p.charAt(0) === "*";
          var txt = (starred ? p.slice(1) : p).trim();
          if (!txt) return;
          item.opts.push(txt);
          if (starred && item.correct < 0) item.correct = item.opts.length - 1;
        });
        out.push(item);
        return;
      }
      if (!cur) { cur = { q: stripQNum(t), opts: [], correct: -1, err: "" }; return; }
      if (cur.opts.length >= 2) { close(); cur = { q: stripQNum(t), opts: [], correct: -1, err: "" }; return; }
      cur.q = cur.q ? cur.q + " " + stripQNum(t) : stripQNum(t);
    });
    close();
  }

  function parseQuiz(text) {
    var out = [];
    var block = [];
    String(text || "").replace(/\r/g, "").split("\n").forEach(function (line) {
      var t = String(line || "").replace(/[\u200e\u200f]/g, "").trim();
      if (!t || /^[-=*_]{3,}$/.test(t)) {
        if (block.length) { parseBlock(block, out); block = []; }
        return;
      }
      block.push(t);
    });
    if (block.length) parseBlock(block, out);
    out.forEach(validateItem);
    return out;
  }

  function validateItem(item) {
    item.err = "";
    var q = String(item.q || "").trim();
    var opts = item.opts.filter(function (o) { return String(o || "").trim(); });
    if (!q) item.err = "السؤال فاضي";
    else if (q.length > MAX_Q) item.err = "السؤال أطول من " + MAX_Q + " حرف";
    else if (opts.length < 2) item.err = "محتاج اختيارين على الأقل";
    else if (opts.length > MAX_OPTIONS) item.err = "أقصى " + MAX_OPTIONS + " اختيارات";
    else if (opts.some(function (o) { return o.length > MAX_OPT; })) item.err = "اختيار أطول من " + MAX_OPT + " حرف";
    else if (item.opts.some(function (o) { return !String(o || "").trim(); })) item.err = "فيه اختيار فاضي";
    else if (item.correct < 0 || item.correct >= item.opts.length || !String(item.opts[item.correct] || "").trim()) item.err = "مفيش إجابة صحيحة محددة";
    return !item.err;
  }

  function sentenceLikeWarnings(items) {
    var out = [];
    items.forEach(function (it, i) {
      var suspect = it.opts.filter(function (o) {
        var t = String(o || "").trim();
        return t.length > 15 && /[.?!]$/.test(t) && /^[A-Za-z\u0600-\u06FF]/.test(t);
      });
      if (suspect.length) out.push(i + 1);
    });
    return out;
  }

  function runParse() {
    var items = parseQuiz(ui.paste.value);
    if (!items.length) {
      ui.summary.textContent = "مفيش أسئلة اتقرأت. اتأكد إن كل سؤال في بلوك لوحده وبينهم سطر فاضي.";
      ui.summary.className = "ls-summary bad";
      return;
    }
    items.forEach(function (it) {
      if (it.opts.length < 2) it.opts = it.opts.concat(["", ""]).slice(0, 2);
    });
    LS.items = items;
    renderItems();
    var suspect = sentenceLikeWarnings(items);
    if (suspect.length) {
      ui.summary.textContent = LS.items.length + " سؤال · خد بالك: سؤال " + suspect.join(" و") + " فيه اختيار طويل شبه سؤال — لو سؤالين التزقوا في بعض، سيب سطر فاضي بينهم وحلّل تاني";
      ui.summary.className = "ls-summary bad";
    }
  }

  function renderItems() {
    ui.itemsBox.querySelectorAll(".ls-item").forEach(function (n) { n.remove(); });
    LS.items.forEach(function (item, i) { ui.itemsBox.appendChild(itemCard(item, i)); });
    var bad = LS.items.filter(function (it) { return it.err; }).length;
    if (!LS.items.length) { ui.summary.textContent = ""; ui.summary.className = "ls-summary"; return; }
    ui.summary.textContent = LS.items.length + " سؤال · " + (bad ? bad + " فيهم مشكلة لازم تتصلح" : "كله تمام");
    ui.summary.className = "ls-summary" + (bad ? " bad" : "");
  }

  function itemCard(item, index) {
    var card = mk("div", "ls-item" + (item.err ? " bad" : ""));
    var head = mk("div", "ls-item-head");
    head.appendChild(mk("b", "", "سؤال " + (index + 1)));
    var tag = mk("small", item.err ? "ls-summary bad" : "ls-summary", item.err || "جاهز");
    head.appendChild(tag);
    var x = mk("button", "ls-x", "شيل");
    x.type = "button";
    x.addEventListener("click", function () { LS.items.splice(index, 1); renderItems(); });
    head.appendChild(x);
    card.appendChild(head);

    var ta = mk("textarea", "");
    ta.value = item.q;
    ta.maxLength = MAX_Q;
    ta.placeholder = "نص السؤال";
    ta.addEventListener("input", function () { item.q = ta.value; validateItem(item); paint(); });
    card.appendChild(ta);

    var optsBox = mk("div", "ls-rows");
    item.opts.forEach(function (opt, oi) {
      var row = mk("label", "ls-opt");
      var radio = mk("input", "");
      radio.type = "radio";
      radio.name = "ls-correct-" + index;
      radio.checked = item.correct === oi;
      radio.addEventListener("change", function () { item.correct = oi; validateItem(item); paint(); });
      row.appendChild(radio);
      var input = mk("input", "");
      input.type = "text";
      input.value = opt;
      input.maxLength = MAX_OPT;
      input.placeholder = "اختيار " + (oi + 1);
      input.addEventListener("input", function () { item.opts[oi] = input.value; validateItem(item); paint(); });
      row.appendChild(input);
      if (item.opts.length > 2) {
        var rm = mk("button", "ls-x", "×");
        rm.type = "button";
        rm.addEventListener("click", function (e) {
          e.preventDefault();
          item.opts.splice(oi, 1);
          if (item.correct === oi) item.correct = -1;
          else if (item.correct > oi) item.correct -= 1;
          validateItem(item);
          renderItems();
        });
        row.appendChild(rm);
      }
      optsBox.appendChild(row);
    });
    card.appendChild(optsBox);

    var foot = mk("div", "ls-item-foot");
    if (item.opts.length < MAX_OPTIONS) {
      var add = mk("button", "exam-text-button", "+ اختيار");
      add.type = "button";
      add.addEventListener("click", function () { item.opts.push(""); renderItems(); });
      foot.appendChild(add);
    }
    foot.appendChild(mk("small", "ls-summary", "الإجابة الصح = الدايرة اللي جنبها"));
    card.appendChild(foot);

    function paint() {
      card.classList.toggle("bad", !!item.err);
      tag.textContent = item.err || "جاهز";
      tag.className = item.err ? "ls-summary bad" : "ls-summary";
      var badCount = LS.items.filter(function (it) { return it.err; }).length;
      ui.summary.textContent = LS.items.length + " سؤال · " + (badCount ? badCount + " فيهم مشكلة لازم تتصلح" : "كله تمام");
      ui.summary.className = "ls-summary" + (badCount ? " bad" : "");
    }
    return card;
  }

  function exportQuestions() {
    if (!LS.existing.questions.length) { say("مفيش أسئلة على الدرس ده تصدّرها.", "error"); return; }
    var lines = [];
    LS.existing.questions.forEach(function (q, i) {
      var opts = Array.isArray(q.options) ? q.options : [];
      var correct = LS.existing.answers[q.id];
      lines.push((i + 1) + ") " + q.question);
      opts.forEach(function (o, oi) {
        lines.push((oi === correct ? "*" : "") + String.fromCharCode(65 + oi) + ") " + o);
      });
      lines.push("");
    });
    ui.paste.value = lines.join("\n");
    say("اتصدّرت " + LS.existing.questions.length + " أسئلة في خانة اللصق. عدّلها وبعدين دوس حلّل الأسئلة.", "success");
    try { ui.paste.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {}
  }

  /* ---------------- saving ---------------- */

  function busy(on) {
    LS.busy = on;
    ui.saveDraft.disabled = on;
    ui.savePublish.disabled = on;
    root.classList.toggle("ls-busy", on);
  }

  function save(publish) {
    if (LS.busy) return;
    var d = db();
    if (!d) { say("المنصة لسه بتفتح، جرّب تاني بعد لحظة.", "error"); return; }
    var problems = [];
    var id = LS.mode === "existing" ? ui.pickLesson.value : "";
    if (LS.mode === "new") {
      if (!ui.course.value) problems.push("اختار الكورس");
      if (!ui.title.value.trim()) problems.push("اكتب اسم الدرس");
      var yt = ui.yt.value.trim();
      if (yt && !youtubeId(yt)) problems.push("رابط يوتيوب غير صحيح");
      if (ui.free.checked && !publish) problems.push("الدرس المجاني لازم يكون منشور");
    } else if (!id) {
      problems.push("اختار الدرس");
    }
    LS.files.forEach(function (f) { if (!f.title.trim()) problems.push("ملف من غير اسم"); });
    var bad = LS.items.filter(function (it) { return it.err; }).length;
    if (bad) problems.push(bad + " سؤال فيه مشكلة");
    if (LS.mode === "existing" && !LS.files.length && !LS.links.length && !LS.items.length) {
      problems.push("مفيش حاجة جديدة تضيفها");
    }
    if (problems.length) { say(problems.join(" · "), "error"); return; }

    var log = [];
    busy(true);
    say("جارٍ الحفظ…");

    var chain = Promise.resolve();
    if (LS.mode === "new") {
      chain = d.from("lessons").insert({
        course_id: ui.course.value,
        title: ui.title.value.trim(),
        youtube_url: ui.yt.value.trim(),
        description: ui.desc.value.trim() || null,
        is_free: ui.free.checked,
        unit: ui.unit.value ? Number(ui.unit.value) : null,
        published: publish,
        position: Math.floor(Date.now() / 1000)
      }).select("id").single().then(function (r) {
        if (r.error || !r.data) throw new Error("تعذر حفظ الدرس: " + (r.error ? r.error.message : "مفيش رد"));
        id = r.data.id;
        log.push("✓ الدرس اتحفظ" + (publish ? " واتنشر" : " كمسودة"));
      });
    } else if (publish) {
      chain = d.from("lessons").update({ published: true }).eq("id", id).then(function (r) {
        if (r.error) throw new Error("تعذر النشر: " + r.error.message);
        log.push("✓ الدرس اتنشر");
      });
    }

    LS.files.forEach(function (item) {
      chain = chain.then(function () {
        var ext = (item.file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
        var path = id + "/" + uuid() + "." + ext;
        return d.storage.from("lesson-files").upload(path, item.file, { contentType: item.file.type || "application/octet-stream" }).then(function (up) {
          if (up.error) { log.push("✗ ملف " + item.file.name + ": " + up.error.message); return null; }
          return d.from("lesson_files").insert({ lesson_id: id, title: item.title.trim(), url: "storage:lesson-files/" + path, position: 0 }).then(function (ins) {
            if (ins.error) {
              log.push("✗ ملف " + item.title.trim() + ": " + ins.error.message);
              return d.storage.from("lesson-files").remove([path]);
            }
            log.push("✓ ملف: " + item.title.trim());
          });
        });
      });
    });

    LS.links.forEach(function (item) {
      chain = chain.then(function () {
        return d.from("lesson_files").insert({ lesson_id: id, title: item.title, url: item.url, position: 0 }).then(function (ins) {
          if (ins.error) log.push("✗ رابط " + item.title + ": " + ins.error.message);
          else log.push("✓ رابط: " + item.title);
        });
      });
    });

    chain = chain.then(function () {
      if (!LS.items.length) return null;
      return d.from("lesson_quiz_questions").select("position").eq("lesson_id", id).then(function (r) {
        var base = ((r && r.data) || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
        var seq = Promise.resolve();
        LS.items.forEach(function (item, i) {
          seq = seq.then(function () {
            return d.rpc("admin_save_lesson_quiz_question", {
              p_lesson_id: id,
              p_position: base + i,
              p_question: item.q.trim(),
              p_options: item.opts.map(function (o) { return o.trim(); }),
              p_correct_index: item.correct
            }).then(function (res) {
              if (res.error) log.push("✗ سؤال " + (i + 1) + ": " + res.error.message);
              else log.push("✓ سؤال " + (i + 1));
            });
          });
        });
        return seq;
      });
    });

    chain.then(function () {
      busy(false);
      var fails = log.filter(function (l) { return l.charAt(0) === "✗"; });
      var okCount = log.length - fails.length;
      var head = (publish ? "تم الحفظ والنشر" : "تم الحفظ") + ": " + okCount + " بند";
      say(head + (fails.length ? " · " + fails.length + " فشل — " + fails.join(" | ") : " · " + log.join(" · ")), fails.length ? "error" : "success");
      LS.files = []; LS.links = []; LS.items = [];
      renderFiles(); renderLinks(); renderItems();
      ui.paste.value = "";
      var wasNew = LS.mode === "new";
      if (wasNew) {
        ui.title.value = ""; ui.desc.value = ""; ui.yt.value = ""; ui.unit.value = ""; ui.free.checked = false; ui.pub.checked = true;
      }
      loadCourses();
      refreshAfterSave(id);
    }).catch(function (e) {
      busy(false);
      say("وقف في النص: " + (e && e.message ? e.message : e) + " · " + log.join(" · "), "error");
    });
  }

  function refreshAfterSave(id) {
    var d = db();
    if (!d) return;
    d.from("lessons").select("id, course_id, title, published, unit").order("position").then(function (r) {
      LS.lessons = (r && r.data) || [];
      var lesson = LS.lessons.filter(function (l) { return l.id === id; })[0];
      if (!lesson) return;
      setMode("existing");
      ui.pickCourse.value = lesson.course_id;
      fillLessonSelect();
      ui.pickLesson.value = id;
      loadExisting(id);
    }).catch(function () {});
  }

  /* ---------------- start ---------------- */

  function init() {
    if (LS.built) return;
    var panel = byId("admin-panel");
    if (!panel || panel.hidden) return;
    if (!isAdminOrAssistant()) return;
    build();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  window.setInterval(init, 800);
})();
