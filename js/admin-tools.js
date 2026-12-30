/* أدوات الأدمن المتقدمة — نقل تدريجي لأدوات اللوحة القديمة (اللي كانت جوه course.html)
   لصفحة الأدمن المستقلة. كل أداة بتتنقل لوحدها وبعد ما تتأكد إنها شغالة بتتشال من القديم.
   الشاشة دي بتحتاج صلاحية أدمن، وبتقرا/تكتب بنفس جلسة اللوحة (window.__sb). */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"], ["skills", "مهارات اللغة (مسار مستقل)"]];
  var SKILLS = [["listening", "استماع"], ["reading", "قراءة"], ["writing", "كتابة"], ["speaking", "محادثة"]];

  function select(opts, className) {
    var s = U.input({ tag: "select", className: className || "adm-search" });
    opts.forEach(function (o) {
      var op = document.createElement("option");
      op.value = o[0];
      op.textContent = o[1];
      s.appendChild(op);
    });
    return s;
  }

  function check(label, checked) {
    var w = U.el("label", "adm-check");
    var i = document.createElement("input");
    i.type = "checkbox";
    i.checked = !!checked;
    w.appendChild(i);
    w.appendChild(U.el("span", null, label));
    return { wrap: w, input: i };
  }

  function youtubeId(url) {
    var m = String(url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : null;
  }

  /* ---------- إضافة كورس ---------- */
  function courseCard(c, say, onDone) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "إضافة كورس"));
    var grade = select(GRADES);
    var skill = select([["", "المهارة (لمسار المهارات فقط)"]].concat(SKILLS));
    var skillField = U.field("المهارة", skill);
    skillField.hidden = true;
    var title = U.input({ placeholder: "اسم الكورس" });
    var desc = U.input({ placeholder: "وصف قصير (اختياري)" });
    var pub = check("نشر الكورس للطلاب", true);
    var btn = U.button("إضافة الكورس", "", function () { submit(); });

    grade.addEventListener("change", function () { skillField.hidden = grade.value !== "skills"; });

    box.appendChild(U.field("الصف", grade));
    box.appendChild(skillField);
    box.appendChild(U.field("اسم الكورس", title));
    box.appendChild(U.field("الوصف", desc));
    box.appendChild(pub.wrap);
    box.appendChild(btn);

    function submit() {
      if (!title.value.trim()) { say("اكتب اسم الكورس.", true); return; }
      if (grade.value === "skills" && !skill.value) { say("اختار المهارة لكورس المهارات.", true); return; }
      btn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.from("courses").insert({
        grade: grade.value,
        skill: grade.value === "skills" ? skill.value : null,
        title: title.value.trim(),
        description: desc.value.trim(),
        published: pub.input.checked,
        position: Math.floor(Date.now() / 1000)
      }).then(function (r) {
        btn.disabled = false;
        if (r.error) { say("تعذر الحفظ: " + r.error.message, true); return; }
        title.value = ""; desc.value = "";
        say("تمت إضافة الكورس.", false);
        if (onDone) onDone();
      });
    }
    return box;
  }

  /* ---------- إضافة درس ---------- */
  function lessonCard(say, courses) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "إضافة درس"));
    var course = select(courses.map(function (c) { return [c.id, (U.grade(c.grade) || "") + " — " + c.title]; }));
    var unit = select([["", "الوحدة (اختياري)"]].concat([1, 2, 3, 4, 5, 6].map(function (n) { return [String(n), "الوحدة " + n]; })));
    var title = U.input({ placeholder: "اسم الدرس" });
    var desc = U.input({ placeholder: "وصف الدرس في سطر واحد (اختياري)" });
    var yt = U.input({ placeholder: "رابط فيديو يوتيوب (Unlisted) — اتركه فاضي لو مفيش فيديو" });
    var free = check("درس مجاني (يظهر لأي زائر بدون تسجيل)", false);
    var pub = check("نشر الدرس للطلاب", true);
    var btn = U.button("إضافة الدرس", "", function () { submit(); });

    box.appendChild(U.field("الكورس", course));
    box.appendChild(U.field("اسم الدرس", title));
    box.appendChild(U.field("الوحدة", unit));
    box.appendChild(U.field("الوصف", desc));
    box.appendChild(U.field("رابط اليوتيوب", yt));
    box.appendChild(free.wrap);
    box.appendChild(pub.wrap);
    box.appendChild(btn);

    function submit() {
      if (!course.value) { say("اختار الكورس الأول.", true); return; }
      if (!title.value.trim()) { say("اكتب اسم الدرس.", true); return; }
      var vurl = yt.value.trim();
      if (vurl && !youtubeId(vurl)) { say("رابط يوتيوب غير صحيح.", true); return; }
      if (free.input.checked && !pub.input.checked) { say("الدرس المجاني لازم يكون منشور عشان يظهر للزوار.", true); return; }
      btn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.from("lessons").insert({
        course_id: course.value,
        title: title.value.trim(),
        youtube_url: vurl,
        description: desc.value.trim() || null,
        is_free: free.input.checked,
        unit: unit.value ? Number(unit.value) : null,
        published: pub.input.checked,
        position: Math.floor(Date.now() / 1000)
      }).then(function (r) {
        btn.disabled = false;
        if (r.error) { say("تعذر الحفظ: " + r.error.message, true); return; }
        var keepCourse = course.value, keepUnit = unit.value;
        title.value = ""; desc.value = ""; yt.value = "";
        free.input.checked = false;
        course.value = keepCourse; unit.value = keepUnit;
        say("تمت إضافة الدرس.", false);
      });
    }
    return box;
  }


  /* ---------- ملفات الدروس ---------- */
  var STORE = "lesson-files";
  var MAX_FILE = 20 * 1024 * 1024;

  function sizeText(n) {
    return n >= 1048576 ? (n / 1048576).toFixed(1) + " ميجا" : Math.max(1, Math.round(n / 1024)) + " كيلو";
  }

  function filesCard(courses, lessons, say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "ملفات الدروس (PDF ومذكرات)"));
    box.appendChild(U.el("p", "adm-sub", "الملف اللي ترفعه هنا بيظهر للطالب تحت الفيديو في صفحة الدرس. أقصى حجم 20 ميجا."));

    var course = select(courses.map(function (c) { return [c.id, (U.grade(c.grade) || "") + " — " + c.title]; }));
    var lesson = select([]);
    var title = U.input({ placeholder: "اسم الملف (مثال: مذكرة الوحدة الأولى)" });
    var url = U.input({ placeholder: "أو رابط خارجي (Google Drive أو رابط مباشر)" });
    var pos = U.input({ type: "number", value: "0", min: 0, step: 1 });
    var file = U.fileField({ label: "اختار ملف", empty: "مفيش ملف مختار" });
    file.input.accept = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.xls,.xlsx,.txt,.zip";
    var addBtn = U.button("إضافة الملف", "", function () { submit(); });
    var list = U.el("div", "adm-list");

    function fillLessons() {
      lesson.textContent = "";
      var mine = lessons.filter(function (l) { return l.course_id === course.value; });
      if (!mine.length) {
        var o = document.createElement("option");
        o.value = ""; o.textContent = "مفيش دروس في الكورس ده";
        lesson.appendChild(o);
      }
      mine.forEach(function (l) {
        var op = document.createElement("option");
        op.value = l.id; op.textContent = l.title;
        lesson.appendChild(op);
      });
      loadFiles();
    }

    function loadFiles() {
      list.textContent = "";
      if (!lesson.value) return;
      window.__sb.from("lesson_files").select("id,title,url,position").eq("lesson_id", lesson.value).order("position").then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الملفات: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش ملفات للدرس ده.")); return; }
        rows.forEach(function (f) {
          var row = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, f.title));
          head.appendChild(U.el("p", "adm-sub", String(f.url || "").indexOf("storage:") === 0 ? "ملف مرفوع" : "رابط خارجي"));
          row.appendChild(head);
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button("حذف", "danger", function () { remove(f); }));
          row.appendChild(acts);
          list.appendChild(row);
        });
      });
    }

    function remove(f) {
      U.confirm({ text: "حذف الملف «" + f.title + "»؟", onYes: function () {
        window.__sb.from("lesson_files").delete().eq("id", f.id).then(function (r) {
          if (r.error) { say("تعذر الحذف: " + r.error.message, true); return; }
          var u = String(f.url || "");
          if (u.indexOf("storage:" + STORE + "/") === 0) {
            window.__sb.storage.from(STORE).remove([u.slice(("storage:" + STORE + "/").length)]).then(function (sr) {
              if (sr.error) say("اتشال من القائمة، لكن النسخة المخزنة مااتمسحتش: " + sr.error.message, true);
              loadFiles();
            });
          } else {
            loadFiles();
          }
        });
      } });
    }

    function submit() {
      if (!lesson.value) { say("اختار الكورس والدرس الأول.", true); return; }
      if (!title.value.trim()) { say("اكتب اسم الملف.", true); return; }
      var picked = file.input.files && file.input.files[0];
      var link = url.value.trim();
      if (!picked && !link) { say("اختار ملف أو اكتب رابط.", true); return; }
      if (picked && picked.size > MAX_FILE) { say("الملف أكبر من 20 ميجا (" + sizeText(picked.size) + ").", true); return; }
      addBtn.disabled = true;
      say("جارٍ الحفظ…");
      var lessonId = lesson.value;
      var save = function (finalUrl) {
        window.__sb.from("lesson_files").insert({
          lesson_id: lessonId,
          title: title.value.trim(),
          url: finalUrl,
          position: Number(pos.value || 0)
        }).then(function (r) {
          addBtn.disabled = false;
          if (r.error) { say("تعذر الإضافة: " + r.error.message, true); return; }
          title.value = ""; url.value = ""; pos.value = "0";
          file.reset();
          say("تمت إضافة الملف.", false);
          loadFiles();
        });
      };
      if (!picked) { save(link); return; }
      var ext = (picked.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      var rid = (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2);
      var path = lessonId + "/" + rid + "." + ext;
      window.__sb.storage.from(STORE).upload(path, picked, { contentType: picked.type || "application/octet-stream" }).then(function (up) {
        if (up.error) { addBtn.disabled = false; say("تعذر رفع الملف: " + up.error.message, true); return; }
        save("storage:" + STORE + "/" + path);
      });
    }

    course.addEventListener("change", fillLessons);
    lesson.addEventListener("change", loadFiles);
    file.input.addEventListener("change", function () {
      var f = file.input.files && file.input.files[0];
      if (f && !title.value.trim()) title.value = f.name.replace(/\.[^.]+$/, "");
    });

    box.appendChild(U.field("الكورس", course));
    box.appendChild(U.field("الدرس", lesson));
    box.appendChild(U.field("اسم الملف", title));
    box.appendChild(U.field("رابط خارجي", url));
    box.appendChild(U.field("ملف من الجهاز", file.wrap));
    box.appendChild(U.field("الترتيب", pos));
    box.appendChild(addBtn);
    box.appendChild(list);

    fillLessons();
    return box;
  }


  /* ---------- مركز الامتحانات: إنشاء + قائمة ---------- */
  var EXAM_GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];
  var MONTHS = [["", "تلقائي (من الدرس أو الوحدة)"], ["1", "الشهر الأول (وحدتين 1 و2)"], ["2", "الشهر الثاني (وحدتين 3 و4)"], ["3", "الشهر الثالث (وحدتين 5 و6)"]];

  function examsCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "مركز الامتحانات"));
    box.appendChild(U.el("p", "adm-sub", "الامتحان بيتعمل مسودة الأول. أضف الأسئلة ومفتاح الإجابة بعد كده، وبعدها انشره للطلاب."));

    var grade = select([["", "اختر الصف"]].concat(EXAM_GRADES));
    var title = U.input({ placeholder: "مثال: اختبار الوحدة الأولى" });
    var desc = document.createElement("textarea");
    desc.className = "adm-search";
    desc.rows = 3;
    desc.maxLength = 600;
    desc.placeholder = "موضوعات الامتحان أو تعليمات للطلاب (اختياري)";
    var opens = U.input({ type: "datetime-local" });
    var closes = U.input({ type: "datetime-local" });
    var duration = U.input({ type: "number", placeholder: "مثال: 30", min: 1, max: 600, step: 1 });
    var month = select(MONTHS);
    var shufQ = check("خلط ترتيب الأسئلة لكل طالب", true);
    var shufO = check("خلط ترتيب الاختيارات لكل طالب", true);
    var createBtn = U.button("إنشاء مسودة", "", function () { create(); });

    box.appendChild(U.field("الصف الدراسي", grade));
    box.appendChild(U.field("عنوان الامتحان", title));
    box.appendChild(U.field("وصف مختصر", desc));
    box.appendChild(U.field("يفتح للطلاب (اختياري)", opens));
    box.appendChild(U.field("يغلق أمام الطلاب (اختياري)", closes));
    box.appendChild(U.field("مدة الامتحان بالدقائق (اختياري)", duration));
    box.appendChild(U.field("الشهر", month));
    box.appendChild(shufQ.wrap);
    box.appendChild(shufO.wrap);
    box.appendChild(createBtn);

    var listHead = U.el("div", "adm-card-head");
    listHead.appendChild(U.el("strong", null, "امتحاناتك"));
    box.appendChild(listHead);
    var list = U.el("div", "adm-list");
    box.appendChild(list);

    function create() {
      if (!grade.value) { say("اختار الصف.", true); return; }
      if (!title.value.trim()) { say("اكتب عنوان الامتحان.", true); return; }
      var opensIso = opens.value ? new Date(opens.value).toISOString() : null;
      var closesIso = closes.value ? new Date(closes.value).toISOString() : null;
      if (opensIso && closesIso && new Date(closesIso) <= new Date(opensIso)) { say("موعد الإغلاق لازم يكون بعد موعد الفتح.", true); return; }
      var row = {
        grade: grade.value,
        title: title.value.trim(),
        description: desc.value.trim(),
        published: false,
        position: Math.floor(Date.now() / 1000),
        opens_at: opensIso,
        closes_at: closesIso,
        duration_minutes: duration.value ? Number(duration.value) : null,
        shuffle_questions: shufQ.input.checked,
        shuffle_options: shufO.input.checked
      };
      if (month.value) row.plan_month = Number(month.value);
      createBtn.disabled = true;
      say("جارٍ الإنشاء…");
      window.__sb.from("exams").insert(row).select("id").single().then(function (r) {
        createBtn.disabled = false;
        if (r.error) { say("تعذر إنشاء الامتحان: " + r.error.message, true); return; }
        title.value = ""; desc.value = ""; opens.value = ""; closes.value = ""; duration.value = ""; month.value = "";
        say("اتعملت المسودة. ضيف الأسئلة بعد كده من محرر الأسئلة.", false);
        load();
      });
    }

    function load() {
      list.textContent = "";
      window.__sb.from("exams").select("id,grade,title,published,opens_at,closes_at,duration_minutes,position").order("position", { ascending: false }).then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الامتحانات: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش امتحانات.")); return; }
        window.__sb.from("exam_questions").select("exam_id").then(function (cr) {
          var counts = {};
          ((cr && cr.data) || []).forEach(function (x) { counts[x.exam_id] = (counts[x.exam_id] || 0) + 1; });
          rows.forEach(function (e) {
            var card = U.el("div", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, e.title));
            var chips = U.el("div", "adm-chips");
            chips.appendChild(U.el("span", "adm-chip", U.grade(e.grade)));
            chips.appendChild(U.el("span", "adm-chip " + (e.published ? "ok" : "off"), e.published ? "منشور" : "مسودة"));
            chips.appendChild(U.el("span", "adm-chip", (counts[e.id] || 0) + " سؤال"));
            if (e.duration_minutes) chips.appendChild(U.el("span", "adm-chip", e.duration_minutes + " دقيقة"));
            head.appendChild(chips);
            card.appendChild(head);
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button(e.published ? "إلغاء النشر" : "نشر", "ghost", function () {
              if (!e.published && !(counts[e.id] > 0)) { say("ضيف سؤال واحد على الأقل قبل النشر.", true); return; }
              window.__sb.from("exams").update({ published: !e.published }).eq("id", e.id).then(function (ur) {
                if (ur.error) { say("تعذر التعديل: " + ur.error.message, true); return; }
                say(e.published ? "الامتحان اتخفي من الطلبة." : "الامتحان اتنشر.", false);
                load();
              });
            }));
            acts.appendChild(U.button("حذف", "danger", function () {
              U.confirm({ text: "حذف الامتحان «" + e.title + "» وكل أسئلته؟", onYes: function () {
                window.__sb.from("exams").delete().eq("id", e.id).then(function (dr) {
                  if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                  say("اتحذف.", false);
                  load();
                });
              } });
            }));
            card.appendChild(acts);
            list.appendChild(card);
          });
        });
      });
    }

    load();
    return box;
  }


  /* ---------- محرر الأسئلة ---------- */
  var DIFF = [["", "بدون تحديد"], ["easy", "سهل"], ["medium", "متوسط"], ["hard", "صعب"]];
  var UNITS = [["", "بدون تحديد وحدة"]].concat([1, 2, 3, 4, 5, 6].map(function (n) { return [String(n), "الوحدة " + n]; }));

  function editorCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "محرر الأسئلة"));
    box.appendChild(U.el("p", "adm-sub", "اختار المسودة، ضيف السؤال واختياراته وحدد الإجابة الصحيحة. الإجابة الصحيحة ما بتظهرش للطالب. لازم تلغي نشر الامتحان قبل ما تعدّل أسئلته."));

    var examSel = select([["", "اختار الامتحان"]]);
    var qText = document.createElement("textarea");
    qText.className = "adm-search";
    qText.rows = 3;
    qText.maxLength = 1200;
    qText.placeholder = "نص السؤال";
    var optsWrap = U.el("div", "adm-list");
    var addOpt = U.button("+ إضافة اختيار", "ghost", function () { if (optsWrap.children.length < 8) addOption(); });
    var correct = select([["", "اختار الإجابة الصحيحة"]]);
    var expl = document.createElement("textarea");
    expl.className = "adm-search";
    expl.rows = 2;
    expl.maxLength = 1000;
    expl.placeholder = "شرح قصير للإجابة الصحيحة (اختياري)";
    var unit = select(UNITS);
    var diff = select(DIFF);
    var toBank = check("احفظ السؤال في بنك الأسئلة لاستخدامه لاحقًا", false);
    var saveBtn = U.button("حفظ السؤال", "", function () { save(); });
    var list = U.el("div", "adm-list");

    function addOption(value) {
      var row = U.el("div", "adm-optrow");
      var inp = U.input({ placeholder: "الاختيار " + (optsWrap.children.length + 1) });
      if (value != null) inp.value = value;
      inp.addEventListener("input", syncCorrect);
      var del = U.button("×", "ghost", function () {
        if (optsWrap.children.length <= 2) { say("لازم اختيارين على الأقل.", true); return; }
        row.remove(); syncCorrect();
      });
      row.appendChild(inp);
      row.appendChild(del);
      optsWrap.appendChild(row);
      syncCorrect();
    }

    function optionValues() {
      return [].map.call(optsWrap.querySelectorAll("input"), function (i) { return i.value.trim(); });
    }

    function syncCorrect() {
      var prev = correct.value;
      var vals = optionValues();
      correct.textContent = "";
      var first = document.createElement("option");
      first.value = ""; first.textContent = "اختار الإجابة الصحيحة";
      correct.appendChild(first);
      vals.forEach(function (v, i) {
        var o = document.createElement("option");
        o.value = String(i);
        o.textContent = (i + 1) + ". " + (v || "(فاضي)");
        correct.appendChild(o);
      });
      correct.value = String(prev) && Number(prev) < vals.length ? prev : "";
    }

    function loadExams() {
      window.__sb.from("exams").select("id,title,grade,published").order("position", { ascending: false }).then(function (r) {
        if (r.error) { say("مش قادر أجيب الامتحانات: " + r.error.message, true); return; }
        var prev = examSel.value;
        examSel.textContent = "";
        var first = document.createElement("option");
        first.value = ""; first.textContent = "اختار الامتحان";
        examSel.appendChild(first);
        (r.data || []).forEach(function (e) {
          var o = document.createElement("option");
          o.value = e.id;
          o.textContent = e.title + (e.published ? " (منشور)" : " (مسودة)");
          examSel.appendChild(o);
        });
        var want = window.__admExamPreselect;
        if (want && (r.data || []).some(function (e) { return e.id === want; })) {
          examSel.value = want;
          window.__admExamPreselect = null;
          loadQuestions();
          setTimeout(function () { box.scrollIntoView({ behavior: "smooth", block: "start" }); }, 120);
          return;
        }
        if (prev) examSel.value = prev;
      });
    }

    function loadQuestions() {
      list.textContent = "";
      if (!examSel.value) return;
      window.__sb.from("exam_questions").select("id,position,question,options,unit,difficulty,exam_question_explanations(explanation)").eq("exam_id", examSel.value).order("position").then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأسئلة: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة في الامتحان ده.")); return; }
        var ids = rows.map(function (x) { return x.id; });
        window.__sb.from("exam_answers").select("question_id,correct_index").in("question_id", ids).then(function (ar) {
          var keys = {};
          ((ar && ar.data) || []).forEach(function (k) { keys[k.question_id] = k.correct_index; });
          rows.forEach(function (q, i) {
            var c = U.el("div", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, (i + 1) + ". " + q.question));
            var chips = U.el("div", "adm-chips");
            if (q.unit) chips.appendChild(U.el("span", "adm-chip", "الوحدة " + q.unit));
            if (q.difficulty) chips.appendChild(U.el("span", "adm-chip", { easy: "سهل", medium: "متوسط", hard: "صعب" }[q.difficulty] || q.difficulty));
            var k = keys[q.id];
            var opts = Array.isArray(q.options) ? q.options : [];
            if (k != null && opts[k] != null) chips.appendChild(U.el("span", "adm-chip ok", "الصح: " + opts[k]));
            head.appendChild(chips);
            c.appendChild(head);

            /* شرح السؤال: بيتحفظ في exam_question_explanations (مقفول على الأدمن)
               وبيظهر للطالب بعد التسليم بس. التعديل من هنا. */
            var exRow = q.exam_question_explanations;
            if (Array.isArray(exRow)) exRow = exRow[0];
            var exText = (exRow && exRow.explanation) || "";
            var exBox = U.el("div", exText ? "adm-hint" : "adm-hint", exText ? ("الشرح: " + exText) : "مفيش شرح للسؤال ده.");
            if (!exText) exBox.style.opacity = ".7";
            var exBtn = U.button(exText ? "تعديل الشرح" : "أضف شرح", "ghost", function () {
              var wrap = U.el("div", "adm-field");
              var ta = document.createElement("textarea");
              ta.className = "adm-input";
              ta.rows = 3;
              ta.maxLength = 1000;
              ta.value = exText;
              ta.placeholder = "اكتب شرح مختصر (لحد 1000 حرف) — الطالب بيشوفه بعد ما يسلّم الامتحان.";
              var acts = U.el("div", "adm-actions");
              var saveEx = U.button("احفظ الشرح", "go", function () {
                var val = ta.value.trim();
                saveEx.disabled = true;
                window.__sb.rpc("admin_set_question_explanation", { p_question_id: q.id, p_explanation: val }).then(function (rr) {
                  saveEx.disabled = false;
                  if (rr.error) { exBox.textContent = "تعذر الحفظ: " + rr.error.message; return; }
                  loadQuestions();
                });
              });
              var cancelEx = U.button("إلغاء", "ghost", function () { wrap.remove(); });
              acts.appendChild(cancelEx);
              acts.appendChild(saveEx);
              wrap.appendChild(ta);
              wrap.appendChild(acts);
              c.appendChild(wrap);
              ta.focus();
            });
            var exRow2 = U.el("div", "adm-actions");
            exRow2.appendChild(exBtn);
            c.appendChild(exBox);
            c.appendChild(exRow2);
            list.appendChild(c);
          });
        });
      });
    }

    function save() {
      if (!examSel.value) { say("اختار الامتحان الأول.", true); return; }
      var chosen = examSel.options[examSel.selectedIndex];
      if (chosen && chosen.textContent.indexOf("(منشور)") >= 0) { say("الامتحان ده منشور — الغي نشره الأول قبل إضافة أسئلة.", true); return; }
      var text = qText.value.trim();
      if (!text) { say("اكتب نص السؤال.", true); return; }
      var vals = optionValues();
      if (vals.length < 2 || vals.length > 8 || vals.some(function (v) { return !v; })) { say("اكتب اختيارين على الأقل، وكلهم مليانين.", true); return; }
      if (correct.value === "") { say("حدد الإجابة الصحيحة.", true); return; }
      saveBtn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.rpc("admin_save_exam_question_v2", {
        p_exam_id: examSel.value,
        p_position: list.querySelectorAll(".adm-card").length,
        p_question: text,
        p_options: vals,
        p_correct_index: Number(correct.value),
        p_unit: unit.value ? Number(unit.value) : null,
        p_difficulty: diff.value || null,
        p_explanation: expl.value.trim() || null,
        p_save_to_bank: toBank.input.checked
      }).then(function (r) {
        saveBtn.disabled = false;
        if (r.error) { say("تعذر الحفظ: " + r.error.message, true); return; }
        qText.value = ""; expl.value = ""; correct.value = ""; unit.value = ""; diff.value = "";
        optsWrap.textContent = "";
        addOption(); addOption();
        say("اتحفظ السؤال ومفتاح إجابته.", false);
        loadQuestions();
      });
    }

    examSel.addEventListener("change", loadQuestions);

    box.appendChild(U.field("الامتحان", examSel));
    box.appendChild(U.field("نص السؤال", qText));
    box.appendChild(U.el("span", "adm-label", "الاختيارات (من 2 لـ 8)"));
    box.appendChild(optsWrap);
    box.appendChild(addOpt);
    box.appendChild(U.field("الإجابة الصحيحة", correct));
    box.appendChild(U.field("الشرح", expl));
    box.appendChild(U.field("الوحدة", unit));
    box.appendChild(U.field("الصعوبة", diff));
    box.appendChild(toBank.wrap);
    box.appendChild(saveBtn);

    var listHead = U.el("div", "adm-card-head");
    listHead.appendChild(U.el("strong", null, "أسئلة الامتحان"));
    box.appendChild(listHead);
    box.appendChild(list);

    addOption(); addOption();
    loadExams();
    return box;
  }


  /* ---------- استيراد CSV ---------- */
  function parseCsvRows(text) {
    var rows = [], row = [], field = "", quoted = false, closed = false;
    text = String(text || "").replace(/^\uFEFF/, "");
    for (var i = 0; i < text.length; i += 1) {
      var ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
        else if (ch === '"') { quoted = false; closed = true; }
        else field += ch;
      } else if (closed) {
        if (ch === ",") { row.push(field); field = ""; closed = false; }
        else if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && text[i + 1] === "\n") i += 1;
          row.push(field); field = ""; closed = false;
          if (row.some(function (c) { return String(c).trim() !== ""; })) rows.push(row);
          row = [];
        } else throw new Error("فيه نص بعد إغلاق علامة الاقتباس في السطر " + (rows.length + 1));
      } else if (ch === '"') {
        if (field.length) throw new Error("علامة اقتباس في مكان غلط في السطر " + (rows.length + 1));
        quoted = true;
      } else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i += 1;
        row.push(field); field = "";
        if (row.some(function (c) { return String(c).trim() !== ""; })) rows.push(row);
        row = [];
      } else field += ch;
    }
    if (quoted) throw new Error("فيه حقل مفتوح بعلامة اقتباس ومقفولش.");
    row.push(field);
    if (row.some(function (c) { return String(c).trim() !== ""; })) rows.push(row);
    if (!rows.length) throw new Error("الملف فاضي.");
    return rows;
  }

  function arabicDigits(v) {
    return String(v).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (d) {
      var c = d.charCodeAt(0);
      return String.fromCharCode((c >= 1776 ? c - 1776 : c - 1632) + 48);   /* ١٦٣٢ = ٠ عربي، ١٧٧٦ = ۰ فارسي */
    });
  }

  function questionsFromCsv(text) {
    var rows = parseCsvRows(text);
    var headers = rows[0].map(function (v) { return String(v).trim().toLowerCase(); });
    var col = {};
    headers.forEach(function (h, i) { if (col[h] === undefined) col[h] = i; });
    if (col.question === undefined) throw new Error("رأس الملف لازم يكون فيه question.");
    var optCols = [];
    for (var n = 1; n <= 8; n += 1) if (col["option" + n] !== undefined) optCols.push(n);
    /* نوع السؤال: mcq (افتراضي) أو tf (صح/غلط) أو short (أكمل).
       «أكمل» بياخد عمود answer بدل الاختيارات. */
    var hasType = col.type !== undefined;
    if (!hasType && col.correct_index === undefined) throw new Error("رأس الملف لازم يكون فيه question و correct_index (أو عمود type).");
    if (!hasType && optCols.length < 2) throw new Error("لازم عمودين اختيارات على الأقل: option1 و option2 …");
    if (rows.length - 1 > 100) throw new Error("الحد الأقصى 100 سؤال في المرة.");
    var out = [];
    rows.slice(1).forEach(function (cells, idx) {
      var line = idx + 2;
      var get = function (k) { return col[k] === undefined ? "" : String(cells[col[k]] || "").trim(); };
      var q = get("question");
      if (!q) throw new Error("السطر " + line + ": نص السؤال فاضي.");
      var qtype = (get("type") || "mcq").toLowerCase();
      if (["mcq", "tf", "short"].indexOf(qtype) < 0) throw new Error("السطر " + line + ": type لازم يكون mcq أو tf أو short.");
      var options, correct;
      if (qtype === "short") {
        var ans = get("answer");
        if (!ans) throw new Error("السطر " + line + ": سؤال «أكمل» محتاج عمود answer فيه الإجابة الصح.");
        options = [];
        correct = 0;
      } else if (qtype === "tf") {
        options = ["صح", "غلط"];
        var rawTf = arabicDigits(get("correct_index"));
        if (rawTf === "1" || /^صح$/.test(get("answer"))) correct = 0;
        else if (rawTf === "2" || /^غلط$/.test(get("answer"))) correct = 1;
        else throw new Error("السطر " + line + ": صح/غلط محتاج correct_index 1 (صح) أو 2 (غلط).");
      } else {
        options = optCols.map(function (k) { return get("option" + k); });
        while (options.length && !options[options.length - 1]) options.pop();
        if (options.length < 2 || options.some(function (o) { return !o; })) throw new Error("السطر " + line + ": لازم اختيارين على الأقل وكلهم مليانين.");
        var raw = arabicDigits(get("correct_index"));
        if (!/^[1-8]$/.test(raw)) throw new Error("السطر " + line + ": correct_index رقم الاختيار الصح ويبدأ من 1.");
        correct = Number(raw) - 1;
        if (correct >= options.length) throw new Error("السطر " + line + ": رقم الإجابة أكبر من عدد الاختيارات.");
      }
      var unit = arabicDigits(get("unit"));
      if (unit && unit !== "null" && !/^[1-6]$/.test(unit)) throw new Error("السطر " + line + ": الوحدة من 1 لـ 6 أو فاضية.");
      var diff = get("difficulty").toLowerCase();
      var map = { "سهل": "easy", "متوسط": "medium", "صعب": "hard" };
      diff = map[diff] || diff;
      if (diff && ["easy", "medium", "hard"].indexOf(diff) < 0) throw new Error("السطر " + line + ": الصعوبة easy أو medium أو hard.");
      out.push({
        question: q,
        options: options,
        correct_index: correct,
        qtype: qtype,
        answer_text: qtype === "short" ? get("answer") : null,
        unit: unit && unit !== "null" ? unit : null,
        difficulty: diff || null,
        explanation: get("explanation") || null
      });
    });
    return out;
  }

  function csvCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "استيراد أسئلة من CSV"));
    box.appendChild(U.el("p", "adm-sub", "الأعمدة: question، option1 لحد option8، correct_index (رقم الاختيار الصح من 1)، unit، difficulty (easy/medium/hard)، explanation. الحد الأقصى 100 سؤال. لو سؤال واحد فيه غلط مفيش أي سؤال هيتضاف."));

    var examSel = select([["", "اختار الامتحان"]]);
    var fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".csv,text/csv";
    fileInput.className = "adm-search";
    var toBank = check("ضيف نسخة من الأسئلة لبنك الأسئلة", false);
    var preview = U.el("div", "adm-list");
    var importBtn = U.button("استيراد الأسئلة", "", function () { doImport(); });
    importBtn.disabled = true;
    var parsed = null;

    window.__sb.from("exams").select("id,title,published").order("position", { ascending: false }).then(function (r) {
      (r.data || []).forEach(function (e) {
        var o = document.createElement("option");
        o.value = e.id;
        o.textContent = e.title + (e.published ? " (منشور)" : " (مسودة)");
        examSel.appendChild(o);
      });
    });

    function showPreview(list) {
      preview.textContent = "";
      if (!list) { importBtn.disabled = true; return; }
      var head = U.el("p", "adm-sub", "معاينة " + list.length + " سؤال — راجعهم قبل الاستيراد:");
      preview.appendChild(head);
      list.slice(0, 30).forEach(function (q, i) {
        var c = U.el("div", "adm-card");
        c.appendChild(U.el("strong", null, (i + 1) + ". " + q.question));
        c.appendChild(U.el("p", "adm-sub", q.options.join(" · ") + " — الصح: " + q.options[q.correct_index]));
        preview.appendChild(c);
      });
      if (list.length > 30) preview.appendChild(U.el("p", "adm-sub", "و" + (list.length - 30) + " سؤال كمان."));
      importBtn.disabled = false;
    }

    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      parsed = null;
      if (!f) { preview.textContent = ""; importBtn.disabled = true; return; }
      var reader = new FileReader();
      reader.onload = function () {
        try {
          parsed = questionsFromCsv(String(reader.result || ""));
          showPreview(parsed);
        } catch (err) {
          preview.textContent = "";
          preview.appendChild(U.el("p", "adm-hint bad", "مشكلة في الملف: " + (err && err.message ? err.message : err)));
          importBtn.disabled = true;
        }
      };
      reader.readAsText(f, "utf-8");
    });

    function doImport() {
      if (!examSel.value) { say("اختار الامتحان الأول.", true); return; }
      if (!parsed || !parsed.length) { say("اختار ملف فيه أسئلة.", true); return; }
      importBtn.disabled = true;
      say("جارٍ الاستيراد…");
      window.__sb.rpc("admin_import_exam_questions_v2", {
        p_exam_id: examSel.value,
        p_questions: parsed,
        p_save_to_bank: toBank.input.checked
      }).then(function (r) {
        importBtn.disabled = false;
        if (r.error) { say("تعذر الاستيراد: " + r.error.message, true); return; }
        var n = r.data != null ? r.data : parsed.length;
        parsed = null;
        fileInput.value = "";
        preview.textContent = "";
        say("اتضاف " + n + " سؤال.", false);
      });
    }

    box.appendChild(U.field("الامتحان", examSel));
    box.appendChild(U.field("ملف CSV", fileInput));
    box.appendChild(toBank.wrap);
    box.appendChild(importBtn);
    box.appendChild(preview);
    return box;
  }

  /* ---------- بنك الأسئلة ---------- */
  function bankCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "بنك الأسئلة"));
    box.appendChild(U.el("p", "adm-sub", "أسئلة محفوظة لإعادة الاستخدام. الفلتر حسب الصف والوحدة والصعوبة، وتقدر تضيف أي سؤال لامتحان مسودة."));

    var grade = select([["", "كل الصفوف"]].concat(EXAM_GRADES));
    var unit = select([["", "كل الوحدات"]].concat([1, 2, 3, 4, 5, 6].map(function (n) { return [String(n), "الوحدة " + n]; })));
    var diff = select([["", "كل المستويات"], ["easy", "سهل"], ["medium", "متوسط"], ["hard", "صعب"]]);
    var search = U.input({ type: "search", placeholder: "بحث في نص السؤال" });
    var target = select([["", "اختار امتحان مسودة للإضافة"]]);
    var list = U.el("div", "adm-list");
    var rows = [];

    window.__sb.from("exams").select("id,title,published").eq("published", false).order("position", { ascending: false }).then(function (r) {
      (r.data || []).forEach(function (e) {
        var o = document.createElement("option");
        o.value = e.id; o.textContent = e.title;
        target.appendChild(o);
      });
    });

    function load() {
      list.textContent = "";
      var q = window.__sb.from("exam_question_bank").select("id,grade,unit,difficulty,question,options,correct_index").order("created_at", { ascending: false }).limit(60);
      if (grade.value) q = q.eq("grade", grade.value);
      if (unit.value) q = q.eq("unit", Number(unit.value));
      if (diff.value) q = q.eq("difficulty", diff.value);
      if (search.value.trim()) q = q.ilike("question", "%" + search.value.trim() + "%");
      q.then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب البنك: " + r.error.message)); return; }
        rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة بالفلتر ده.")); return; }
        rows.forEach(function (b, i) {
          var c = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, (i + 1) + ". " + b.question));
          var chips = U.el("div", "adm-chips");
          if (b.grade) chips.appendChild(U.el("span", "adm-chip", U.grade(b.grade)));
          if (b.unit) chips.appendChild(U.el("span", "adm-chip", "الوحدة " + b.unit));
          if (b.difficulty) chips.appendChild(U.el("span", "adm-chip", { easy: "سهل", medium: "متوسط", hard: "صعب" }[b.difficulty] || b.difficulty));
          var opts = Array.isArray(b.options) ? b.options : [];
          if (opts[b.correct_index] != null) chips.appendChild(U.el("span", "adm-chip ok", "الصح: " + opts[b.correct_index]));
          head.appendChild(chips);
          c.appendChild(head);
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button("أضف للامتحان", "ghost", function () {
            if (!target.value) { say("اختار امتحان مسودة الأول.", true); return; }
            window.__sb.rpc("admin_add_bank_question_to_exam", { p_exam_id: target.value, p_bank_question_id: b.id, p_position: 0 }).then(function (ar) {
              if (ar.error) { say("تعذر الإضافة: " + ar.error.message, true); return; }
              say("اتضاف للامتحان.", false);
            });
          }));
          c.appendChild(acts);
          list.appendChild(c);
        });
      });
    }

    function exportCsv() {
      if (!rows.length) { say("مفيش أسئلة تتصدّر.", true); return; }
      var esc = function (v) { v = String(v == null ? "" : v); return '"' + v.replace(/"/g, '""') + '"'; };
      var lines = ["question,option1,option2,option3,option4,option5,option6,option7,option8,correct_index,unit,difficulty,explanation"];
      rows.forEach(function (b) {
        var opts = Array.isArray(b.options) ? b.options.slice(0, 8) : [];
        var cells = [b.question];
        for (var i = 0; i < 8; i += 1) cells.push(opts[i] || "");
        cells.push(Number(b.correct_index) + 1, b.unit || "", b.difficulty || "", b.explanation || "");
        lines.push(cells.map(esc).join(","));
      });
      var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "question-bank.csv";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
      say("اتصدّر " + rows.length + " سؤال.", false);
    }

    grade.addEventListener("change", load);
    unit.addEventListener("change", load);
    diff.addEventListener("change", load);
    search.addEventListener("input", function () { clearTimeout(search._t); search._t = setTimeout(load, 400); });

    box.appendChild(U.field("الصف", grade));
    box.appendChild(U.field("الوحدة", unit));
    box.appendChild(U.field("الصعوبة", diff));
    box.appendChild(U.field("بحث", search));
    box.appendChild(U.field("امتحان مسودة للإضافة", target));
    box.appendChild(U.button("تصدير البنك CSV", "ghost", exportCsv));
    box.appendChild(list);
    load();
    return box;
  }


  /* ---------- الواجبات ---------- */
  function assignmentsCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "الواجبات"));
    box.appendChild(U.el("p", "adm-sub", "واجب بموعد تسليم؛ الطالب يكتب حله أو يرفع ملف، وإنت تصححه وتديله درجة من 100."));

    var grade = select([["", "الصف"]].concat(EXAM_GRADES));
    var title = U.input({ placeholder: "عنوان الواجب" });
    var desc = document.createElement("textarea");
    desc.className = "adm-search"; desc.rows = 3; desc.maxLength = 4000;
    desc.placeholder = "تفاصيل الواجب (اختياري)";
    var due = U.input({ type: "datetime-local" });
    var model = document.createElement("textarea");
    model.className = "adm-search"; model.rows = 3; model.maxLength = 4000;
    model.placeholder = "نموذج الإجابة (الطالب بيشوفه بعد التسليم بس)";
    var solVid = U.input({ type: "url", placeholder: "رابط فيديو الحل (يوتيوب) — اختياري" });
    var grp = select([["", "المجموعة (اختياري)"], ["grammar", "جرامر"], ["words", "كلمات"], ["story", "قصة"], ["skills", "مهارات"], ["homework", "واجب"], ["quiz", "اختبر نفسك"]]);
    var pub = check("منشور للطلاب", true);
    var addBtn = U.button("إضافة الواجب", "", function () { create(); });

    var list = U.el("div", "adm-list");
    var subsSel = select([["", "عرض تسليمات واجب…"]]);
    var subs = U.el("div", "adm-list");

    function create() {
      if (!grade.value) { say("اختار الصف.", true); return; }
      if (!title.value.trim()) { say("اكتب عنوان الواجب.", true); return; }
      addBtn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.from("assignments").insert({
        grade: grade.value,
        title: title.value.trim(),
        description: desc.value.trim() || null,
        due_at: due.value ? new Date(due.value).toISOString() : null,
        published: pub.input.checked,
        model_answer: model.value.trim() || null,
        solution_video_url: solVid.value.trim() || null,
        grp: grp.value || null,
        position: Math.floor(Date.now() / 1000)
      }).then(function (r) {
        addBtn.disabled = false;
        if (r.error) { say("تعذر الإضافة: " + r.error.message, true); return; }
        title.value = ""; desc.value = ""; due.value = ""; model.value = ""; solVid.value = ""; pub.input.checked = true;
        say("اتضاف الواجب.", false);
        load();
      });
    }

    function load() {
      list.textContent = "";
      window.__sb.from("assignments").select("id,grade,title,due_at,published,model_answer,solution_video_url").order("created_at", { ascending: false }).then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الواجبات: " + r.error.message)); return; }
        var rows = r.data || [];
        subsSel.textContent = "";
        var first = document.createElement("option");
        first.value = ""; first.textContent = "عرض تسليمات واجب…";
        subsSel.appendChild(first);
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش واجبات.")); return; }
        rows.forEach(function (a) {
          var o = document.createElement("option");
          o.value = a.id; o.textContent = (U.grade(a.grade) || "") + " — " + a.title;
          subsSel.appendChild(o);

          var c = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, a.title));
          var chips = U.el("div", "adm-chips");
          chips.appendChild(U.el("span", "adm-chip", U.grade(a.grade)));
          chips.appendChild(U.el("span", "adm-chip " + (a.published ? "ok" : "off"), a.published ? "منشور" : "مخفي"));
          if (a.due_at) chips.appendChild(U.el("span", "adm-chip", "التسليم: " + new Date(a.due_at).toLocaleString("ar-EG-u-nu-latn")));
          head.appendChild(chips);
          c.appendChild(head);
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button(a.published ? "إخفاء" : "نشر", "ghost", function () {
            window.__sb.from("assignments").update({ published: !a.published }).eq("id", a.id).then(function (ur) {
              if (ur.error) { say("تعذر التعديل: " + ur.error.message, true); return; }
              load();
            });
          }));
          acts.appendChild(U.button("حذف", "danger", function () {
            U.confirm({ text: "حذف الواجب «" + a.title + "» وكل تسليماته؟", onYes: function () {
              window.__sb.from("assignments").delete().eq("id", a.id).then(function (dr) {
                if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                say("اتحذف.", false); load(); subs.textContent = "";
              });
            } });
          }));
          c.appendChild(acts);
          /* نموذج الإجابة وفيديو الحل لكل واجب: الطالب مابيشوفهمش غير بعد التسليم */
          var mA = document.createElement("textarea");
          mA.className = "adm-search"; mA.rows = 3; mA.maxLength = 4000;
          mA.placeholder = "نموذج الإجابة — الطالب بيشوفه بعد التسليم بس";
          mA.value = a.model_answer || "";
          var vU = U.input({ type: "url", placeholder: "رابط فيديو الحل (يوتيوب) — اختياري" });
          vU.value = a.solution_video_url || "";
          c.appendChild(mA);
          c.appendChild(vU);
          var solActs = U.el("div", "adm-actions");
          solActs.appendChild(U.el("span", "adm-chip " + ((a.model_answer || a.solution_video_url) ? "ok" : "off"), (a.model_answer || a.solution_video_url) ? "فيه نموذج حل" : "مفيش نموذج حل"));
          solActs.appendChild(U.button("حفظ نموذج الحل", "", function () {
            window.__sb.from("assignments").update({
              model_answer: mA.value.trim() || null,
              solution_video_url: vU.value.trim() || null
            }).eq("id", a.id).then(function (ur) {
              if (ur.error) { say("تعذر الحفظ: " + ur.error.message, true); return; }
              say("اتحفظ نموذج الحل.", false); load();
            });
          }));
          c.appendChild(solActs);
          list.appendChild(c);
        });
      });
    }

    function loadSubs() {
      subs.textContent = "";
      var aid = subsSel.value;
      if (!aid) return;
      window.__sb.from("assignment_submissions").select("id,user_id,answer_text,storage_path,score,feedback,submitted_at").eq("assignment_id", aid).order("submitted_at").then(function (r) {
        if (r.error) { subs.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + r.error.message)); return; }
        var rows = r.data || [];
        if (aid !== subsSel.value) return;
        if (!rows.length) { subs.appendChild(U.el("p", "adm-hint", "مفيش تسليمات.")); return; }
        var ids = rows.map(function (x) { return x.user_id; });
        window.__sb.from("profiles").select("id,full_name").in("id", ids).then(function (pr) {
          var names = {};
          ((pr && pr.data) || []).forEach(function (x) { names[x.id] = x.full_name || "طالب"; });
          rows.forEach(function (s) {
            var c = U.el("div", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, names[s.user_id] || "طالب"));
            if (s.submitted_at) head.appendChild(U.el("p", "adm-sub", new Date(s.submitted_at).toLocaleString("ar-EG-u-nu-latn")));
            c.appendChild(head);
            if (s.answer_text) c.appendChild(U.el("p", "adm-sub", s.answer_text));
            if (s.storage_path) {
              window.__sb.storage.from("assignment-submissions").createSignedUrl(s.storage_path, 3600).then(function (sr) {
                if (sr.error || !sr.data) return;
                var a = document.createElement("a");
                a.href = sr.data.signedUrl; a.target = "_blank"; a.rel = "noopener";
                a.className = "adm-btn ghost";
                a.textContent = "افتح الملف المرفوع";
                c.appendChild(a);
              });
            }
            var score = U.input({ type: "number", placeholder: "الدرجة من 100", min: 0, max: 100 });
            if (s.score != null) score.value = s.score;
            var fb = document.createElement("textarea");
            fb.className = "adm-search"; fb.rows = 2; fb.placeholder = "ملاحظات للطالب";
            if (s.feedback) fb.value = s.feedback;
            c.appendChild(U.field("الدرجة", score));
            c.appendChild(U.field("ملاحظات", fb));
            c.appendChild(U.button("حفظ الدرجة", "", function () {
              var sc = score.value === "" ? null : Number(score.value);
              if (sc === null || !Number.isInteger(sc) || sc < 0 || sc > 100) { say("اكتب درجة صحيحة من 0 لـ 100.", true); return; }
              window.__sb.from("assignment_submissions").update({ score: sc, feedback: fb.value.trim() || null, graded_at: new Date().toISOString() }).eq("id", s.id).then(function (ur) {
                if (ur.error) { say("تعذر الحفظ: " + ur.error.message, true); return; }
                say("اتحفظت الدرجة.", false);
              });
            }));
            subs.appendChild(c);
          });
        });
      });
    }

    subsSel.addEventListener("change", loadSubs);

    box.appendChild(U.field("الصف", grade));
    box.appendChild(U.field("عنوان الواجب", title));
    box.appendChild(U.field("التفاصيل", desc));
    box.appendChild(U.field("موعد التسليم (اختياري)", due));
    box.appendChild(U.field("نموذج الإجابة (الطالب بيشوفه بعد التسليم بس)", model));
    box.appendChild(U.field("رابط فيديو الحل (يوتيوب — اختياري)", solVid));
    box.appendChild(U.field("المجموعة (تظهر الواجبات متجمعة تحتها)", grp));
    box.appendChild(pub.wrap);
    box.appendChild(addBtn);

    var lh = U.el("div", "adm-card-head");
    lh.appendChild(U.el("strong", null, "الواجبات الحالية"));
    box.appendChild(lh);
    box.appendChild(list);
    box.appendChild(U.field("تسليمات واجب", subsSel));
    box.appendChild(subs);
    load();
    return box;
  }


  /* ---------- الحصص اللايف ---------- */
  function liveCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "الحصص اللايف"));
    box.appendChild(U.el("p", "adm-sub", "حدد ميعاد حصة لايف لكل صف مع رابط الاجتماع؛ الطلبة يحجزوا أماكنهم، وتقدر تسجل حضور كل طالب بعد الحصة."));

    var grade = select([["", "الصف"]].concat(EXAM_GRADES));
    var title = U.input({ placeholder: "عنوان الحصة (مثال: مراجعة الوحدة الأولى)" });
    var desc = document.createElement("textarea");
    desc.className = "adm-search"; desc.rows = 2; desc.maxLength = 2000;
    desc.placeholder = "تفاصيل (اختياري)";
    var starts = U.input({ type: "datetime-local" });
    var dur = U.input({ type: "number", value: "60", min: 5, max: 600, step: 5 });
    var url = U.input({ type: "url", placeholder: "رابط الاجتماع (Zoom / Meet) — اختياري" });
    var cap = U.input({ type: "number", min: 1, max: 5000, placeholder: "عدد الأماكن (فاضي = مفتوح)" });
    var pub = check("منشور للطلاب", true);
    var addBtn = U.button("إضافة الحصة", "", function () { create(); });
    var list = U.el("div", "adm-list");

    function create() {
      if (!grade.value) { say("اختار الصف.", true); return; }
      if (!title.value.trim()) { say("اكتب عنوان الحصة.", true); return; }
      if (!starts.value) { say("حدد ميعاد الحصة.", true); return; }
      addBtn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.from("live_sessions").insert({
        grade: grade.value,
        title: title.value.trim(),
        description: desc.value.trim() || null,
        starts_at: new Date(starts.value).toISOString(),
        duration_minutes: Number(dur.value || 60),
        meeting_url: url.value.trim() || null,
        capacity: cap.value ? Number(cap.value) : null,
        published: pub.input.checked
      }).then(function (r) {
        addBtn.disabled = false;
        if (r.error) { say("تعذر الإضافة: " + r.error.message, true); return; }
        title.value = ""; desc.value = ""; starts.value = ""; url.value = ""; cap.value = "";
        say("اتضافت الحصة.", false);
        load();
      });
    }

    function load() {
      list.textContent = "";
      window.__sb.from("live_sessions").select("id,grade,title,starts_at,duration_minutes,capacity,published,meeting_url,recording_url,lesson_id").order("starts_at", { ascending: false }).limit(20).then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الحصص: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش حصص.")); return; }
        rows.forEach(function (s) {
          var c = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, s.title));
          var chips = U.el("div", "adm-chips");
          chips.appendChild(U.el("span", "adm-chip", U.grade(s.grade)));
          chips.appendChild(U.el("span", "adm-chip " + (s.published ? "ok" : "off"), s.published ? "منشورة" : "مخفية"));
          chips.appendChild(U.el("span", "adm-chip", new Date(s.starts_at).toLocaleString("ar-EG-u-nu-latn")));
          chips.appendChild(U.el("span", "adm-chip", (s.duration_minutes || 60) + " دقيقة"));
          head.appendChild(chips);
          c.appendChild(head);
          var seats = U.el("p", "adm-sub", "بجيب المحجوز…");
          c.appendChild(seats);
          /* v1104 — تسجيل الحصة (كريم ٣١ ديسمبر): بنحفظ رابط التسجيل على الحصة،
             وزرار واحد بيحوّله لدرس في نفس الصف والوحدة ويربطه بالحصة. */
          var recWrap = U.el("div", "adm-live-rec");
          var rec = U.input({ type: "url", value: s.recording_url || "", placeholder: "رابط تسجيل الحصة (يوتيوب / درايف)" });
          recWrap.appendChild(rec);
          var recSave = U.button("حفظ الرابط", "ghost", function () {
            recSave.disabled = true;
            window.__sb.from("live_sessions").update({ recording_url: rec.value.trim() || null }).eq("id", s.id).then(function (rr) {
              recSave.disabled = false;
              if (rr.error) { say("تعذر حفظ الرابط: " + rr.error.message, true); return; }
              s.recording_url = rec.value.trim() || null;
              say("اتحفظ رابط التسجيل.", false);
            });
          });
          recWrap.appendChild(recSave);
          c.appendChild(recWrap);
          if (s.lesson_id) c.appendChild(U.el("p", "adm-sub", "الدرس اتعمل ومربوط بالحصة ✓"));
          window.__sb.rpc("live_session_seats", { p_session_id: s.id }).then(function (sr) {
            var n = (sr && !sr.error && sr.data != null) ? sr.data : "?";
            seats.textContent = "محجوز: " + n + (s.capacity ? " / " + s.capacity : "");
          });
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button(s.lesson_id ? "الدرس موجود ✓" : "اعمل درس من الحصة", "ghost", function () { makeLesson(s, c); }));
          acts.appendChild(U.button("تسجيل الحضور", "ghost", function () { attendance(s, c); }));
          acts.appendChild(U.button(s.published ? "إخفاء" : "نشر", "ghost", function () {
            window.__sb.from("live_sessions").update({ published: !s.published }).eq("id", s.id).then(function (ur) {
              if (ur.error) { say("تعذر التعديل: " + ur.error.message, true); return; }
              load();
            });
          }));
          acts.appendChild(U.button("حذف", "danger", function () {
            U.confirm({ text: "حذف الحصة «" + s.title + "» وكل حجوزاتها؟", onYes: function () {
              window.__sb.from("live_sessions").delete().eq("id", s.id).then(function (dr) {
                if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                say("اتحذفت.", false); load();
              });
            } });
          }));
          c.appendChild(acts);
          list.appendChild(c);
        });
      });
    }

    /* بيحوّل تسجيل الحصة لدرس عادي في كورس نفس الصف، ويحط lesson_id على الحصة.
       الوحدة بتاخد وحدة آخر درس في الكورس (المستر يقدر ينقل الدرس بعدها). */
    function makeLesson(s, card) {
      var recInput = card.querySelector(".adm-live-rec input");
      var rec = String(s.recording_url || (recInput && recInput.value) || "").trim();
      if (!rec) { say("حط رابط التسجيل الأول واضغط حفظ الرابط.", true); return; }
      if (s.lesson_id) { say("الحصة مربوطة بدرس بالفعل.", true); return; }
      window.__sb.from("courses").select("id,title").eq("grade", s.grade).order("position").limit(1).then(function (cr) {
        if (cr.error) { say("تعذر قراءة كورسات الصف: " + cr.error.message, true); return; }
        var course = (cr.data || [])[0];
        if (!course) { say("مفيش كورس للصف ده — اعمل الكورس الأول.", true); return; }
        window.__sb.from("lessons").select("position,unit").eq("course_id", course.id).order("position", { ascending: false }).limit(1).then(function (lr) {
          var last = ((lr && lr.data) || [])[0] || {};
          var newId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (ch) {
            var r = Math.random() * 16 | 0, v = ch === "x" ? r : (r & 0x3 | 0x8); return v.toString(16);
          });
          window.__sb.from("lessons").insert({
            id: newId,
            course_id: course.id,
            title: s.title,
            youtube_url: rec,
            position: Number(last.position || 0) + 1,
            published: true,
            unit: (last.unit === undefined ? null : last.unit),
            description: "تسجيل حصة لايف — " + new Date(s.starts_at).toLocaleString("ar-EG-u-nu-latn")
          }).then(function (ir) {
            if (ir.error) { say("تعذر إنشاء الدرس: " + ir.error.message, true); return; }
            window.__sb.from("live_sessions").update({ lesson_id: newId }).eq("id", s.id).then(function (ur) {
              if (ur.error) { say("الدرس اتعمل بس الربط فشل: " + ur.error.message, true); return; }
              say("اتعمل الدرس «" + s.title + "» واتربط بالحصة.", false);
              load();
            });
          });
        });
      });
    }

    function attendance(session, card) {
      var old = card.querySelector(".adm-att");
      if (old) { old.remove(); return; }
      var panel = U.el("div", "adm-att");
      panel.appendChild(U.el("p", "adm-sub", "بجيب قائمة الطلبة…"));
      card.appendChild(panel);
      Promise.all([
        window.__sb.from("profiles").select("id,full_name").eq("grade", session.grade).order("full_name").limit(500),
        window.__sb.from("live_attendance").select("user_id,status").eq("session_id", session.id).limit(1000)
      ]).then(function (res) {
        var pr = res[0], ar = res[1];
        panel.textContent = "";
        if (pr.error || ar.error) { panel.appendChild(U.el("p", "adm-hint bad", "تعذر تحميل الحضور: " + ((pr.error || ar.error).message))); return; }
        var students = pr.data || [];
        var st = {};
        ((ar && ar.data) || []).forEach(function (x) { st[x.user_id] = x.status; });
        panel.appendChild(U.el("strong", null, "حضور: " + session.title));
        panel.appendChild(U.el("p", "adm-sub", "اختار حالة كل طالب واضغط حفظ. مفيش حاجة بتتسجل غير لما تدوس حفظ."));
        if (!students.length) { panel.appendChild(U.el("p", "adm-sub", "مفيش طلبة مسجلين في الصف ده.")); return; }
        students.forEach(function (student) {
          var line = U.el("div", "adm-att-row");
          line.appendChild(U.el("span", "adm-att-name", student.full_name || "طالب"));
          var sel = select([["", "لم يُسجل"], ["present", "حاضر"], ["absent", "غائب"], ["excused", "بعذر"]], "adm-att-sel");
          sel.value = st[student.id] || "";
          line.appendChild(sel);
          var save = U.button("حفظ", "ghost", function () {
            save.disabled = true;
            var op;
            if (!sel.value) op = window.__sb.from("live_attendance").delete().eq("session_id", session.id).eq("user_id", student.id);
            else op = window.__sb.from("live_attendance").upsert({ session_id: session.id, user_id: student.id, status: sel.value, updated_at: new Date().toISOString() }, { onConflict: "session_id,user_id" });
            op.then(function (r2) {
              save.disabled = false;
              if (r2.error) { say("تعذر حفظ الحضور: " + r2.error.message, true); return; }
              save.textContent = "تم ✓";
            });
          });
          line.appendChild(save);
          panel.appendChild(line);
        });
      });
    }

    box.appendChild(U.field("الصف", grade));
    box.appendChild(U.field("عنوان الحصة", title));
    box.appendChild(U.field("التفاصيل", desc));
    box.appendChild(U.field("ميعاد الحصة", starts));
    box.appendChild(U.field("المدة بالدقائق", dur));
    box.appendChild(U.field("رابط الاجتماع", url));
    box.appendChild(U.field("عدد الأماكن", cap));
    box.appendChild(pub.wrap);
    box.appendChild(addBtn);

    var lh = U.el("div", "adm-card-head");
    lh.appendChild(U.el("strong", null, "الحصص الحالية"));
    box.appendChild(lh);
    box.appendChild(list);
    load();
    return box;
  }


  /* ---------- تدريب سريع على الدروس ---------- */
  function quizCard(courses, lessons, say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "تدريب سريع على الدروس"));
    box.appendChild(U.el("p", "adm-sub", "أسئلة اختيار من متعدد بتظهر للطالب تحت الدرس وبتتصحح لوحدها. الإجابة الصحيحة ما بتظهرش للطالب."));

    var course = select(courses.map(function (c) { return [c.id, (U.grade(c.grade) || "") + " — " + c.title]; }));
    var lesson = select([]);
    var qText = document.createElement("textarea");
    qText.className = "adm-search"; qText.rows = 2; qText.maxLength = 1200;
    qText.placeholder = "نص السؤال";
    var optsWrap = U.el("div", "adm-list");
    var addOpt = U.button("+ إضافة اختيار", "ghost", function () { if (optsWrap.children.length < 8) addOption(); });
    var correct = select([["", "اختار الإجابة الصحيحة"]]);
    var addBtn = U.button("إضافة السؤال", "", function () { save(); });
    var list = U.el("div", "adm-list");

    function addOption(value) {
      var row = U.el("div", "adm-optrow");
      var inp = U.input({ placeholder: "الاختيار " + (optsWrap.children.length + 1) });
      if (value != null) inp.value = value;
      inp.addEventListener("input", sync);
      var del = U.button("×", "ghost", function () {
        if (optsWrap.children.length <= 2) { say("لازم اختيارين على الأقل.", true); return; }
        row.remove(); sync();
      });
      row.appendChild(inp); row.appendChild(del);
      optsWrap.appendChild(row);
      sync();
    }

    function vals() { return [].map.call(optsWrap.querySelectorAll("input"), function (i) { return i.value.trim(); }); }

    function sync() {
      var prev = correct.value;
      var v = vals();
      correct.textContent = "";
      var f = document.createElement("option");
      f.value = ""; f.textContent = "اختار الإجابة الصحيحة";
      correct.appendChild(f);
      v.forEach(function (x, i) {
        var o = document.createElement("option");
        o.value = String(i); o.textContent = (i + 1) + ". " + (x || "(فاضي)");
        correct.appendChild(o);
      });
      correct.value = prev !== "" && Number(prev) < v.length ? prev : "";
    }

    function fillLessons() {
      lesson.textContent = "";
      var mine = lessons.filter(function (l) { return l.course_id === course.value; });
      if (!mine.length) {
        var o = document.createElement("option");
        o.value = ""; o.textContent = "مفيش دروس في الكورس ده";
        lesson.appendChild(o);
      }
      mine.forEach(function (l) {
        var op = document.createElement("option");
        op.value = l.id; op.textContent = l.title;
        lesson.appendChild(op);
      });
      load();
    }

    function load() {
      list.textContent = "";
      if (!lesson.value) return;
      window.__sb.from("lesson_quiz_questions").select("id,question,options,position").eq("lesson_id", lesson.value).order("position").then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأسئلة: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة للدرس ده.")); return; }
        rows.forEach(function (q, i) {
          var c = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, (i + 1) + ". " + q.question));
          var opts = Array.isArray(q.options) ? q.options : [];
          if (opts.length) head.appendChild(U.el("p", "adm-sub", opts.join(" · ")));
          c.appendChild(head);
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button("حذف", "danger", function () {
            U.confirm({ text: "حذف السؤال؟", onYes: function () {
              window.__sb.from("lesson_quiz_questions").delete().eq("id", q.id).then(function (dr) {
                if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                say("اتحذف.", false); load();
              });
            } });
          }));
          c.appendChild(acts);
          list.appendChild(c);
        });
      });
    }

    function save() {
      if (!lesson.value) { say("اختار الكورس والدرس الأول.", true); return; }
      var text = qText.value.trim();
      if (!text) { say("اكتب نص السؤال.", true); return; }
      var v = vals();
      if (v.length < 2 || v.some(function (x) { return !x; })) { say("اكتب اختيارين على الأقل وكلهم مليانين.", true); return; }
      if (correct.value === "") { say("حدد الإجابة الصحيحة.", true); return; }
      addBtn.disabled = true;
      say("جارٍ الحفظ…");
      var lessonId = lesson.value;
      window.__sb.from("lesson_quiz_questions").select("position").eq("lesson_id", lessonId).then(function (pr) {
        var pos = ((pr && pr.data) || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
        window.__sb.rpc("admin_save_lesson_quiz_question", {
          p_lesson_id: lessonId,
          p_position: pos,
          p_question: text,
          p_options: v,
          p_correct_index: Number(correct.value)
        }).then(function (r) {
          addBtn.disabled = false;
          if (r.error) { say("تعذر الحفظ: " + r.error.message, true); return; }
          qText.value = ""; correct.value = "";
          optsWrap.textContent = ""; addOption(); addOption();
          say("اتضاف السؤال.", false);
          load();
        });
      });
    }

    course.addEventListener("change", fillLessons);
    lesson.addEventListener("change", load);

    box.appendChild(U.field("الكورس", course));
    box.appendChild(U.field("الدرس", lesson));
    box.appendChild(U.field("نص السؤال", qText));
    box.appendChild(U.el("span", "adm-label", "الاختيارات (من 2 لـ 8)"));
    box.appendChild(optsWrap);
    box.appendChild(addOpt);
    box.appendChild(U.field("الإجابة الصحيحة", correct));
    box.appendChild(addBtn);
    var lh = U.el("div", "adm-card-head");
    lh.appendChild(U.el("strong", null, "أسئلة الدرس"));
    box.appendChild(lh);
    box.appendChild(list);

    addOption(); addOption();
    fillLessons();
    return box;
  }


  /* ---------- اختبار تحديد المستوى ---------- */
  function placementCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "اختبار تحديد المستوى"));
    box.appendChild(U.el("p", "adm-sub", "أسئلة اختيار من متعدد بيحلها الطالب عشان نحدد أنسب مستوى يبدأ منه. الإجابة الصحيحة ما بتظهرش للطالب."));

    var qText = document.createElement("textarea");
    qText.className = "adm-search"; qText.rows = 2; qText.maxLength = 1200;
    qText.placeholder = "نص السؤال";
    var optsWrap = U.el("div", "adm-list");
    var addOpt = U.button("+ إضافة اختيار", "ghost", function () { if (optsWrap.children.length < 8) addOption(); });
    var correct = select([["", "اختار الإجابة الصحيحة"]]);
    var addBtn = U.button("إضافة السؤال", "", function () { save(); });
    var list = U.el("div", "adm-list");

    function addOption(value) {
      var row = U.el("div", "adm-optrow");
      var inp = U.input({ placeholder: "الاختيار " + (optsWrap.children.length + 1) });
      if (value != null) inp.value = value;
      inp.addEventListener("input", sync);
      var del = U.button("×", "ghost", function () {
        if (optsWrap.children.length <= 2) { say("لازم اختيارين على الأقل.", true); return; }
        row.remove(); sync();
      });
      row.appendChild(inp); row.appendChild(del);
      optsWrap.appendChild(row); sync();
    }

    function vals() { return [].map.call(optsWrap.querySelectorAll("input"), function (i) { return i.value.trim(); }); }

    function sync() {
      var prev = correct.value, v = vals();
      correct.textContent = "";
      var f = document.createElement("option");
      f.value = ""; f.textContent = "اختار الإجابة الصحيحة";
      correct.appendChild(f);
      v.forEach(function (x, i) {
        var o = document.createElement("option");
        o.value = String(i); o.textContent = (i + 1) + ". " + (x || "(فاضي)");
        correct.appendChild(o);
      });
      correct.value = prev !== "" && Number(prev) < v.length ? prev : "";
    }

    function load() {
      list.textContent = "";
      window.__sb.from("placement_questions").select("id,question,options,position").order("position").then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأسئلة: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة.")); return; }
        rows.forEach(function (q, i) {
          var c = U.el("div", "adm-card");
          var head = U.el("div", "adm-card-head");
          head.appendChild(U.el("strong", null, (i + 1) + ". " + q.question));
          var opts = Array.isArray(q.options) ? q.options : [];
          if (opts.length) head.appendChild(U.el("p", "adm-sub", opts.join(" · ")));
          c.appendChild(head);
          var acts = U.el("div", "adm-actions");
          acts.appendChild(U.button("حذف", "danger", function () {
            U.confirm({ text: "حذف السؤال؟", onYes: function () {
              window.__sb.from("placement_questions").delete().eq("id", q.id).then(function (dr) {
                if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                say("اتحذف.", false); load();
              });
            } });
          }));
          c.appendChild(acts);
          list.appendChild(c);
        });
      });
    }

    function save() {
      var text = qText.value.trim();
      if (!text) { say("اكتب نص السؤال.", true); return; }
      var v = vals();
      if (v.length < 2 || v.some(function (x) { return !x; })) { say("اكتب اختيارين على الأقل وكلهم مليانين.", true); return; }
      if (correct.value === "") { say("حدد الإجابة الصحيحة.", true); return; }
      addBtn.disabled = true;
      say("جارٍ الحفظ…");
      window.__sb.from("placement_questions").select("position").then(function (pr) {
        var pos = ((pr && pr.data) || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
        window.__sb.rpc("admin_save_placement_question", {
          p_position: pos, p_question: text, p_options: v, p_correct_index: Number(correct.value)
        }).then(function (r) {
          addBtn.disabled = false;
          if (r.error) { say("تعذر الحفظ: " + r.error.message, true); return; }
          qText.value = ""; correct.value = "";
          optsWrap.textContent = ""; addOption(); addOption();
          say("اتضاف السؤال.", false);
          load();
        });
      });
    }

    box.appendChild(U.field("نص السؤال", qText));
    box.appendChild(U.el("span", "adm-label", "الاختيارات (من 2 لـ 8)"));
    box.appendChild(optsWrap);
    box.appendChild(addOpt);
    box.appendChild(U.field("الإجابة الصحيحة", correct));
    box.appendChild(addBtn);
    var lh = U.el("div", "adm-card-head");
    lh.appendChild(U.el("strong", null, "أسئلة تحديد المستوى"));
    box.appendChild(lh);
    box.appendChild(list);

    addOption(); addOption();
    load();
    return box;
  }


  /* ---------- أسئلة الطلاب على الدروس ---------- */
  function qaCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "أسئلة الطلاب على الدروس"));
    box.appendChild(U.el("p", "adm-sub", "الأسئلة اللي الطلبة بعتوها من صفحة كل درس. ردك بيظهر للطالب صاحب السؤال بس، والأسئلة اللي مستنية رد بتظهر الأول."));

    var list = U.el("div", "adm-list");
    var refresh = U.button("تحديث", "ghost", function () { load(); });
    box.appendChild(refresh);
    box.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(U.el("p", "adm-hint", "بجيب الأسئلة…"));
      window.__sb.from("lesson_questions").select("id,lesson_id,user_id,question,answer,answered_at,created_at").order("created_at", { ascending: false }).limit(100).then(function (r) {
        if (r.error) { list.textContent = ""; list.appendChild(U.el("p", "adm-hint bad", "تعذر تحميل الأسئلة: " + r.error.message)); return; }
        var rows = r.data || [];
        list.textContent = "";
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة من الطلاب.")); return; }
        var uids = rows.map(function (x) { return x.user_id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        var lids = rows.map(function (x) { return x.lesson_id; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        Promise.all([
          window.__sb.from("profiles").select("id,full_name").in("id", uids),
          window.__sb.from("lessons").select("id,title").in("id", lids)
        ]).then(function (res) {
          var names = {}, titles = {};
          ((res[0] && res[0].data) || []).forEach(function (p) { names[p.id] = p.full_name || "طالب"; });
          ((res[1] && res[1].data) || []).forEach(function (l) { titles[l.id] = l.title; });
          rows.sort(function (a, b) { return (a.answer ? 1 : 0) - (b.answer ? 1 : 0); });
          rows.forEach(function (q) {
            var c = U.el("div", "adm-card");
            var head = U.el("div", "adm-card-head");
            head.appendChild(U.el("strong", null, names[q.user_id] || "طالب"));
            var chips = U.el("div", "adm-chips");
            chips.appendChild(U.el("span", "adm-chip", titles[q.lesson_id] || "درس"));
            chips.appendChild(U.el("span", "adm-chip " + (q.answer ? "ok" : "off"), q.answer ? "تم الرد" : "مستني رد"));
            head.appendChild(chips);
            c.appendChild(head);
            c.appendChild(U.el("p", "adm-sub", q.question));
            if (q.answer) c.appendChild(U.el("p", "adm-sub", "ردك: " + q.answer));
            var ta = document.createElement("textarea");
            ta.className = "adm-search"; ta.rows = 2; ta.maxLength = 2000;
            ta.placeholder = q.answer ? "عدّل الرد" : "اكتب الرد هنا";
            if (q.answer) ta.value = q.answer;
            c.appendChild(ta);
            var acts = U.el("div", "adm-actions");
            acts.appendChild(U.button(q.answer ? "حفظ الرد" : "ابعت الرد", "", function () {
              var text = ta.value.trim();
              if (!text) { say("اكتب الرد الأول.", true); return; }
              window.__sb.from("lesson_questions").update({ answer: text, answered_at: new Date().toISOString() }).eq("id", q.id).then(function (ur) {
                if (ur.error) { say("تعذر حفظ الرد: " + ur.error.message, true); return; }
                say("اتحفظ الرد.", false);
                load();
              });
            }));
            acts.appendChild(U.button("حذف السؤال", "danger", function () {
              U.confirm({ text: "حذف السؤال نهائيًا؟", onYes: function () {
                window.__sb.from("lesson_questions").delete().eq("id", q.id).then(function (dr) {
                  if (dr.error) { say("تعذر الحذف: " + dr.error.message, true); return; }
                  say("اتحذف.", false); load();
                });
              } });
            }));
            c.appendChild(acts);
            list.appendChild(c);
          });
        });
      });
    }

    load();
    return box;
  }


  /* ---------- التقرير الأسبوعي لولي الأمر ---------- */
  function weekKey(offset) {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - offset * 7);
    var day = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() - day);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function weeklyCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "التقرير الأسبوعي لولي الأمر"));
    box.appendChild(U.el("p", "adm-sub", "بيجهّز رسالة لولي الأمر من بيانات الأسبوع (دروس خلّصها، دروس متأخرة، امتحانات سلّمها، امتحانات ). مفيش حاجة بتتبعت لوحدها — إنت اللي بتنقلها أو تفتح واتساب."));

    var grade = select([["", "كل الصفوف"]].concat(EXAM_GRADES));
    var student = select([["", "اختار الطالب"]]);
    var week = select([]);
    for (var i = 0; i < 8; i += 1) week.appendChild(new Option(weekKey(i) + (i === 0 ? " (الأسبوع الحالي)" : ""), weekKey(i)));
    var out = U.el("div", "adm-list");
    var copyBtn = U.button("انسخ التقرير", "ghost", function () {
      var ta = out.querySelector("textarea");
      if (!ta) return;
      try { navigator.clipboard.writeText(ta.value).then(function () { say("اتنسخ.", false); }); }
      catch (e) { ta.select(); document.execCommand("copy"); say("اتنسخ.", false); }
    });
    var waBtn = U.button("افتح واتساب ولي الأمر", "ghost", function () {
      var ta = out.querySelector("textarea");
      var phone = out.getAttribute("data-phone");
      if (!ta) return;
      if (!phone) { say("مفيش رقم ولي أمر مسجل للطالب ده.", true); return; }
      window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(ta.value), "_blank", "noopener");
    });
    var logBtn = U.button("سجّل إن الأسبوع اتبعت", "ghost", function () { logSent(); });

    var data = null;

    function loadAll() {
      out.textContent = "";
      out.appendChild(U.el("p", "adm-hint", "بجيب بيانات الطلبة…"));
      Promise.all([
        window.__sb.from("profiles").select("id,full_name,grade").limit(2000),
        window.__sb.from("lessons").select("id,title").limit(2000),
        window.__sb.from("lesson_progress").select("user_id,lesson_id,completed_at").limit(5000),
        window.__sb.from("exam_results").select("user_id,exam_id,score,total,created_at").limit(5000),
        window.__sb.from("exams").select("id,title,grade,published").limit(500),
        window.__sb.from("weekly_lesson_plan").select("grade,lesson_id,week_start").limit(2000),
        window.__sb.from("parent_contacts").select("student_id,parent_phone").limit(2000),
        window.__sb.from("parent_report_log").select("student_id,week_start,sent_at").limit(2000)
      ]).then(function (res) {
        var err = res.filter(function (r) { return r.error; })[0];
        if (err) { out.textContent = ""; out.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + err.error.message)); return; }
        data = {
          profiles: res[0].data || [], lessons: res[1].data || [], progress: res[2].data || [],
          results: res[3].data || [], exams: res[4].data || [], plan: res[5].data || [],
          phones: res[6].data || [], log: res[7].data || []
        };
        fillStudents();
        render();
      });
    }

    function fillStudents() {
      var prev = student.value;
      student.textContent = "";
      var first = document.createElement("option");
      first.value = ""; first.textContent = "اختار الطالب";
      student.appendChild(first);
      (data.profiles || []).filter(function (p) { return !grade.value || p.grade === grade.value; })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); })
        .forEach(function (p) {
          var o = document.createElement("option");
          o.value = p.id; o.textContent = (p.full_name || "طالب") + (p.grade ? " — " + U.grade(p.grade) : "");
          student.appendChild(o);
        });
      if (prev) student.value = prev;
    }

    function render() {
      out.textContent = "";
      if (!data || !student.value) { out.appendChild(U.el("p", "adm-hint", "اختار الطالب والأسبوع.")); return; }
      var prof = (data.profiles || []).filter(function (p) { return p.id === student.value; })[0];
      if (!prof) return;
      var ws = week.value;
      var startMs = new Date(ws + "T00:00:00").getTime(), endMs = startMs + 7 * 86400000;
      var inWeek = function (iso) { var t = Date.parse(iso); return !isNaN(t) && t >= startMs && t < endMs; };
      var done = {}, doneWeek = 0, lateCount = 0, weekRes = [], takenIds = {};
      (data.progress || []).forEach(function (p) {
        if (p.user_id !== prof.id) return;
        done[p.lesson_id] = true;
        if (inWeek(p.completed_at)) doneWeek += 1;
      });
      var planDue = (data.plan || []).filter(function (x) { return x.grade === prof.grade && x.week_start <= ws; });
      var planWeek = planDue.filter(function (x) { return x.week_start === ws; });
      var planDone = planWeek.filter(function (x) { return done[x.lesson_id]; });
      lateCount = planDue.filter(function (x) { return x.week_start < ws && !done[x.lesson_id]; }).length;
      var mine = (data.results || []).filter(function (r) { return r.user_id === prof.id; });
      mine.forEach(function (r) { takenIds[r.exam_id] = true; if (inWeek(r.created_at)) weekRes.push(r); });
      var notTaken = (data.exams || []).filter(function (e) { return e.published && e.grade === prof.grade && !takenIds[e.id]; });
      var examTitle = {};
      (data.exams || []).forEach(function (e) { examTitle[e.id] = e.title; });

      var L = [];
      L.push("السلام عليكم، تقرير الأسبوع للطالب/ة: " + (prof.full_name || "الطالب"));
      L.push("الأسبوع: " + ws);
      L.push("");
      if (planWeek.length) L.push("✅ دروس خطة الأسبوع: خلّص " + planDone.length + " من " + planWeek.length);
      else L.push("✅ دروس اتعلّم عليها \"خلّصت\" هذا الأسبوع: " + doneWeek);
      if (lateCount) L.push("⏳ دروس متأخرة من أسابيع سابقة: " + lateCount);
      if (weekRes.length) weekRes.forEach(function (r) { L.push("📝 " + (examTitle[r.exam_id] || "امتحان") + ": " + r.score + "/" + r.total); });
      else L.push("📝 لم يسلّم امتحانات هذا الأسبوع");
      if (notTaken.length) L.push("⚠️ امتحانات لم تُسلَّم بعد: " + notTaken.map(function (e) { return e.title; }).join("، "));
      L.push("");
      L.push("مستر كريم فراج - Englirise");

      var stats = U.el("div", "adm-chips");
      stats.appendChild(U.el("span", "adm-chip", planWeek.length ? "الخطة: " + planDone.length + "/" + planWeek.length : "مفيش خطة للأسبوع"));
      stats.appendChild(U.el("span", "adm-chip " + (lateCount ? "off" : ""), "متأخر: " + lateCount));
      stats.appendChild(U.el("span", "adm-chip", "امتحانات الأسبوع: " + weekRes.length));
      stats.appendChild(U.el("span", "adm-chip " + (notTaken.length ? "off" : ""), "لم يُسلَّم: " + notTaken.length));
      out.appendChild(stats);
      var phoneRow = (data.phones || []).filter(function (x) { return x.student_id === prof.id; })[0];
      out.setAttribute("data-phone", phoneRow && phoneRow.parent_phone ? phoneRow.parent_phone : "");
      out.appendChild(U.el("p", "adm-sub", phoneRow && phoneRow.parent_phone ? "رقم ولي الأمر: " + phoneRow.parent_phone : "مفيش رقم ولي أمر مسجل للطالب ده."));
      var sent = (data.log || []).filter(function (x) { return x.student_id === prof.id && x.week_start === ws; })[0];
      out.appendChild(U.el("p", "adm-sub", sent ? "الأسبوع ده متسجل إنه اتبعت في " + new Date(sent.sent_at).toLocaleString("ar-EG-u-nu-latn") : "مفيش تسجيل إن الأسبوع ده اتبعت."));
      var ta = document.createElement("textarea");
      ta.className = "adm-search"; ta.rows = 10; ta.value = L.join("\n");
      out.appendChild(ta);
    }

    function logSent() {
      if (!student.value) { say("اختار الطالب الأول.", true); return; }
      window.__sb.from("parent_report_log").insert({ student_id: student.value, week_start: week.value, sent_at: new Date().toISOString() }).then(function (r) {
        if (r.error) { say("تعذر التسجيل: " + r.error.message, true); return; }
        say("اتسجل.", false);
        loadAll();
      });
    }

    grade.addEventListener("change", function () { if (data) { fillStudents(); render(); } });
    student.addEventListener("change", render);
    week.addEventListener("change", render);

    box.appendChild(U.field("الصف", grade));
    box.appendChild(U.field("الطالب", student));
    box.appendChild(U.field("الأسبوع", week));
    var acts = U.el("div", "adm-actions");
    acts.appendChild(copyBtn); acts.appendChild(waBtn); acts.appendChild(logBtn);
    box.appendChild(acts);
    box.appendChild(out);
    loadAll();
    return box;
  }


  /* ---------- بيانات مشتركة لتقارير الطلبة ---------- */
  var reportCache = null;
  var reportSelfId = "";
  function loadReportData() {
    if (reportCache) return Promise.resolve(reportCache);
    var ready = reportSelfId ? Promise.resolve() : window.__sb.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      if (u && u.id) reportSelfId = u.id;
    }).catch(function () {});
    return ready.then(function () { return Promise.all([
      window.__sb.from("profiles").select("id,full_name,grade").limit(2000),
      window.__sb.from("lessons").select("id,title").limit(2000),
      window.__sb.from("lesson_progress").select("user_id,lesson_id,completed_at").limit(5000),
      window.__sb.from("exam_results").select("user_id,exam_id,score,total,created_at").limit(5000),
      window.__sb.from("exams").select("id,title,grade,published").limit(500),
      window.__sb.from("weekly_lesson_plan").select("grade,lesson_id,week_start").limit(2000),
      window.__sb.from("parent_contacts").select("student_id,parent_phone").limit(2000),
      window.__sb.from("admins").select("user_id").limit(200)
    ]).then(function (res) {
      var err = res.filter(function (r) { return r.error; })[0];
      if (err) throw new Error(err.error.message);
      var adminIds = {};
      ((res[7] && res[7].data) || []).forEach(function (a) { adminIds[a.user_id] = true; });
      adminIds[reportSelfId] = true; // المدرّس نفسه مش طالب
      reportCache = {
        profiles: (res[0].data || []).filter(function (p) {
          // الطلبة بس: اللي ليهم صف، ومش حساب مدرّس
          return !adminIds[p.id] && ["grade10", "grade11", "grade12"].indexOf(p.grade) >= 0;
        }), lessons: res[1].data || [], progress: res[2].data || [],
        results: res[3].data || [], exams: res[4].data || [], plan: res[5].data || [],
        phones: res[6].data || []
      };
      return reportCache;
    });
    });
  }
  function phoneOf(data, id) {
    var row = (data.phones || []).filter(function (x) { return x.student_id === id; })[0];
    return row && row.parent_phone ? row.parent_phone : "";
  }
  function waOpen(phone, text) {
    window.open("https://wa.me/" + phone + "?text=" + encodeURIComponent(text), "_blank", "noopener");
  }
  function copyText(text, btn, say) {
    try {
      navigator.clipboard.writeText(text).then(function () {
        btn.textContent = "تم النسخ ✓";
        setTimeout(function () { btn.textContent = "نسخ"; }, 2000);
      });
    } catch (e) { say("تعذر النسخ، احدد النص وانسخه بإيدك.", true); }
  }

  /* ---------- تذكير بالامتحان ---------- */
  function reminderCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "تذكير بالامتحان"));
    box.appendChild(U.el("p", "adm-sub", "تختار امتحان منشور، وتشوف طلبة صفه اللي ما سلّموه، ورسالة جاهزة لكل طالب. مفيش حاجة بتتبعت لوحدها — إنت اللي تنسخ أو تفتح واتساب."));

    var examSel = select([["", "اختار الامتحان"]]);
    var out = U.el("div", "adm-list");
    var data = null;

    loadReportData().then(function (d) {
      data = d;
      (d.exams || []).filter(function (e) { return e.published; }).forEach(function (e) {
        var o = document.createElement("option");
        o.value = e.id; o.textContent = e.title + " (" + (U.grade(e.grade) || "-") + ")";
        examSel.appendChild(o);
      });
    }).catch(function (err) {
      out.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + err.message));
    });

    function render() {
      out.textContent = "";
      if (!data || !examSel.value) { out.appendChild(U.el("p", "adm-hint", "اختار الامتحان.")); return; }
      var exam = data.exams.filter(function (e) { return e.id === examSel.value; })[0];
      if (!exam) return;
      var taken = {};
      data.results.filter(function (r) { return r.exam_id === exam.id; }).forEach(function (r) { taken[r.user_id] = true; });
      var gradeStudents = data.profiles.filter(function (p) { return p.grade === exam.grade; });
      var todo = gradeStudents.filter(function (p) { return !taken[p.id]; })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
      out.appendChild(U.el("p", "adm-sub", "لم يسلّم: " + todo.length + " من " + gradeStudents.length + " طالب في " + (U.grade(exam.grade) || "") + ". «لم يسلّم» يعني ما حلّهوش — مفيش موعد نهائي."));
      if (!todo.length) return;
      var tpl = document.createElement("textarea");
      tpl.className = "adm-search"; tpl.rows = 4;
      tpl.value = "السلام عليكم، تذكير بسيط إن الطالب/ة {name} ما حلّش امتحان \"" + exam.title + "\" على منصة Englirise. ياريت يحله في أقرب وقت. شكرًا.\nمستر كريم فراج";
      out.appendChild(U.el("span", "adm-label", "نص الرسالة ({name} بيتبدل باسم الطالب)"));
      out.appendChild(tpl);
      todo.forEach(function (p) {
        var c = U.el("div", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, p.full_name || "طالب"));
        c.appendChild(head);
        var msg = function () { return tpl.value.split("{name}").join(p.full_name || "الطالب"); };
        var acts = U.el("div", "adm-actions");
        var copy = U.button("نسخ", "ghost", function () { copyText(msg(), copy, say); });
        acts.appendChild(copy);
        var phone = phoneOf(data, p.id);
        var wa = U.button(phone ? "واتساب لولي الأمر" : "واتساب", "ghost", function () {
          if (!phone) { say("مفيش رقم ولي أمر مسجل للطالب ده.", true); return; }
          waOpen(phone, msg());
        });
        acts.appendChild(wa);
        c.appendChild(acts);
        out.appendChild(c);
      });
    }

    examSel.addEventListener("change", render);
    box.appendChild(U.field("الامتحان", examSel));
    box.appendChild(out);
    return box;
  }

  /* ---------- طلاب محتاجين متابعة ---------- */
  function followupCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "طلاب محتاجين متابعة"));
    box.appendChild(U.el("p", "adm-sub", "الإشارات: مفيش نشاط من 7 أيام أو أكتر، أو آخر امتحان نازل عن مستواه، أو امتحانين+ ما سلّمهم. «نشاط» = ضغط زر إنهاء درس أو تسليم امتحان (المنصة ما بتسجّلش الدخول أو المشاهدة)."));

    var grade = select([["", "كل الصفوف"]].concat(EXAM_GRADES));
    var out = U.el("div", "adm-list");
    var data = null;

    loadReportData().then(function (d) { data = d; render(); })
      .catch(function (err) { out.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + err.message)); });

    function render() {
      out.textContent = "";
      if (!data) return;
      var now = Date.now();
      var lastBy = {}, resBy = {}, takenBy = {};
      data.progress.forEach(function (x) { var t = Date.parse(x.completed_at); if (!isNaN(t) && t > (lastBy[x.user_id] || 0)) lastBy[x.user_id] = t; });
      data.results.forEach(function (r) {
        var t = Date.parse(r.created_at);
        if (!isNaN(t) && t > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = t;
        (takenBy[r.user_id] = takenBy[r.user_id] || {})[r.exam_id] = true;
        if (r.total > 0 && !isNaN(t)) (resBy[r.user_id] = resBy[r.user_id] || []).push({ ts: t, pct: r.score / r.total * 100 });
      });
      var rows = [];
      data.profiles.forEach(function (p) {
        if (grade.value && p.grade !== grade.value) return;
        var flags = [], notes = [];
        var last = lastBy[p.id] || 0;
        var idle = last ? Math.floor((now - last) / 86400000) : null;
        if (!last) { flags.push("idle"); notes.push("لم يبدأ أي درس أو امتحان بعد"); }
        else if (idle >= 7) { flags.push("idle"); notes.push("آخر نشاط من " + idle + " يوم"); }
        var rs = (resBy[p.id] || []).slice().sort(function (a, b) { return a.ts - b.ts; });
        var drop = null;
        if (rs.length >= 2) {
          var prev = rs.slice(0, -1), avg = prev.reduce(function (a, r) { return a + r.pct; }, 0) / prev.length, cur = rs[rs.length - 1].pct;
          if (avg - cur >= 15) { drop = { avg: avg, cur: cur }; flags.push("drop"); notes.push("آخر امتحان " + Math.round(cur) + "% بعد متوسط " + Math.round(avg) + "%"); }
        }
        var taken = takenBy[p.id] || {};
        var missing = data.exams.filter(function (e) { return e.published && e.grade === p.grade && !taken[e.id]; });
        if (missing.length >= 2) { flags.push("missing"); notes.push(missing.length + " امتحانات لم تُسلَّم"); }
        if (flags.length) rows.push({ p: p, flags: flags, notes: notes, last: last, idle: idle, drop: drop, missing: missing });
      });
      rows.sort(function (a, b) { return b.flags.length - a.flags.length || (a.last || 0) - (b.last || 0); });
      out.appendChild(U.el("p", "adm-sub", rows.length ? "عدد الطلبة المحتاجين متابعة: " + rows.length + " — الأكتر إشارات الأول." : "مفيش طلبة محتاجين متابعة دلوقتي."));
      rows.forEach(function (r) {
        var p = r.p;
        var parts = ["السلام عليكم، بخصوص الطالب/ة " + (p.full_name || "الطالب") + " على منصة Englirise:"];
        if (r.flags.indexOf("idle") >= 0) parts.push(r.last ? "- لم يسجّل نشاطًا على المنصة من " + r.idle + " يوم." : "- ما بدأش في الدروس أو الامتحانات على المنصة.");
        if (r.drop) parts.push("- مستواه في آخر امتحان نزل عن المعتاد (" + Math.round(r.drop.cur) + "% بعد متوسط " + Math.round(r.drop.avg) + "%).");
        if (r.flags.indexOf("missing") >= 0) parts.push("- ما سلّمش: " + r.missing.map(function (e) { return e.title; }).join("، ") + ".");
        parts.push("ياريت نتابع معاه الفترة الجاية، وأنا موجود لأي سؤال.", "مستر كريم فراج");
        var c = U.el("div", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, p.full_name || "طالب"));
        var chips = U.el("div", "adm-chips");
        chips.appendChild(U.el("span", "adm-chip", U.grade(p.grade)));
        r.notes.forEach(function (n) { chips.appendChild(U.el("span", "adm-chip off", n)); });
        head.appendChild(chips);
        c.appendChild(head);
        var ta = document.createElement("textarea");
        ta.className = "adm-search"; ta.rows = 8; ta.value = parts.join("\n");
        c.appendChild(ta);
        var acts = U.el("div", "adm-actions");
        var copy = U.button("نسخ", "ghost", function () { copyText(ta.value, copy, say); });
        acts.appendChild(copy);
        var phone = phoneOf(data, p.id);
        acts.appendChild(U.button(phone ? "واتساب لولي الأمر" : "واتساب", "ghost", function () {
          if (!phone) { say("مفيش رقم ولي أمر مسجل للطالب ده.", true); return; }
          waOpen(phone, ta.value);
        }));
        c.appendChild(acts);
        out.appendChild(c);
      });
    }

    grade.addEventListener("change", render);
    box.appendChild(U.field("الصف", grade));
    box.appendChild(out);
    return box;
  }


  /* ---------- تقارير كل الطلاب مرة واحدة ---------- */
  function allReportsCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "تقارير كل الطلاب مرة واحدة"));
    box.appendChild(U.el("p", "adm-sub", "نفس التقرير الأسبوعي لكل طالب في الصف في صفحة واحدة. مفيش حاجة بتتبعت لوحدها — بتنسخ رسالة كل ولي أمر أو تفتح واتساب."));

    var grade = select([["", "كل الصفوف"]].concat(EXAM_GRADES));
    var week = select([]);
    for (var i = 0; i < 8; i += 1) week.appendChild(new Option(weekKey(i) + (i === 0 ? " (الأسبوع الحالي)" : ""), weekKey(i)));
    var out = U.el("div", "adm-list");
    var data = null;

    loadReportData().then(function (d) { data = d; render(); })
      .catch(function (err) { out.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + err.message)); });

    function render() {
      out.textContent = "";
      if (!data) return;
      var ws = week.value;
      var startMs = new Date(ws + "T00:00:00").getTime(), endMs = startMs + 7 * 86400000;
      var inWeek = function (iso) { var t = Date.parse(iso); return !isNaN(t) && t >= startMs && t < endMs; };
      var examTitle = {};
      data.exams.forEach(function (e) { examTitle[e.id] = e.title; });
      var students = data.profiles.filter(function (p) { return !grade.value || p.grade === grade.value; })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
      if (!students.length) { out.appendChild(U.el("p", "adm-hint", "مفيش طلبة في الصف ده.")); return; }
      out.appendChild(U.el("p", "adm-sub", students.length + " طالب — الأسبوع " + ws));
      students.forEach(function (prof) {
        var done = {}, doneWeek = 0;
        data.progress.forEach(function (p) { if (p.user_id !== prof.id) return; done[p.lesson_id] = true; if (inWeek(p.completed_at)) doneWeek += 1; });
        var planDue = data.plan.filter(function (x) { return x.grade === prof.grade && x.week_start <= ws; });
        var planWeek = planDue.filter(function (x) { return x.week_start === ws; });
        var planDone = planWeek.filter(function (x) { return done[x.lesson_id]; });
        var late = planDue.filter(function (x) { return x.week_start < ws && !done[x.lesson_id]; }).length;
        var mine = data.results.filter(function (r) { return r.user_id === prof.id; });
        var taken = {}, weekRes = [];
        mine.forEach(function (r) { taken[r.exam_id] = true; if (inWeek(r.created_at)) weekRes.push(r); });
        var notTaken = data.exams.filter(function (e) { return e.published && e.grade === prof.grade && !taken[e.id]; });
        var L = [];
        L.push("السلام عليكم، تقرير الأسبوع للطالب/ة: " + (prof.full_name || "الطالب"));
        L.push("الأسبوع: " + ws);
        L.push("");
        if (planWeek.length) L.push("✅ دروس خطة الأسبوع: خلّص " + planDone.length + " من " + planWeek.length);
        else L.push("✅ دروس اتعلّم عليها \"خلّصت\" هذا الأسبوع: " + doneWeek);
        if (late) L.push("⏳ دروس متأخرة من أسابيع سابقة: " + late);
        if (weekRes.length) weekRes.forEach(function (r) { L.push("📝 " + (examTitle[r.exam_id] || "امتحان") + ": " + r.score + "/" + r.total); });
        else L.push("📝 لم يسلّم امتحانات هذا الأسبوع");
        if (notTaken.length) L.push("⚠️ امتحانات لم تُسلَّم بعد: " + notTaken.map(function (e) { return e.title; }).join("، "));
        L.push("");
        L.push("مستر كريم فراج - Englirise");

        var c = U.el("div", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, prof.full_name || "طالب"));
        var chips = U.el("div", "adm-chips");
        chips.appendChild(U.el("span", "adm-chip", planWeek.length ? "الخطة: " + planDone.length + "/" + planWeek.length : "مفيش خطة"));
        if (late) chips.appendChild(U.el("span", "adm-chip off", "متأخر: " + late));
        chips.appendChild(U.el("span", "adm-chip", "امتحانات: " + weekRes.length));
        if (notTaken.length) chips.appendChild(U.el("span", "adm-chip off", "لم يُسلَّم: " + notTaken.length));
        head.appendChild(chips);
        c.appendChild(head);
        var ta = document.createElement("textarea");
        ta.className = "adm-search"; ta.rows = 8; ta.value = L.join("\n");
        c.appendChild(ta);
        var acts = U.el("div", "adm-actions");
        var copy = U.button("نسخ", "ghost", function () { copyText(ta.value, copy, say); });
        acts.appendChild(copy);
        var phone = phoneOf(data, prof.id);
        acts.appendChild(U.button(phone ? "واتساب لولي الأمر" : "واتساب", "ghost", function () {
          if (!phone) { say("مفيش رقم ولي أمر مسجل للطالب ده.", true); return; }
          waOpen(phone, ta.value);
        }));
        c.appendChild(acts);
        out.appendChild(c);
      });
    }

    grade.addEventListener("change", render);
    week.addEventListener("change", render);
    box.appendChild(U.field("الصف", grade));
    box.appendChild(U.field("الأسبوع", week));
    box.appendChild(out);
    return box;
  }

  /* ---------- لوحة متابعة الطلاب ---------- */
  function dashboardCard(say) {
    var box = U.el("section", "adm-card");
    box.appendChild(U.el("h3", null, "لوحة متابعة الطلاب"));
    box.appendChild(U.el("p", "adm-sub", "صورة سريعة لكل طالب: عدد الدروس اللي خلّصها، متوسط درجاته، آخر نشاط، وعدد الامتحانات اللي ما سلّمهاش."));

    var grade = select([["", "كل الصفوف"]].concat(EXAM_GRADES));
    var out = U.el("div", "adm-list");
    var data = null;

    loadReportData().then(function (d) { data = d; render(); })
      .catch(function (err) { out.appendChild(U.el("p", "adm-hint bad", "تعذر التحميل: " + err.message)); });

    function render() {
      out.textContent = "";
      if (!data) return;
      var now = Date.now();
      var doneCount = {}, lastBy = {}, pctBy = {}, takenBy = {};
      data.progress.forEach(function (x) {
        doneCount[x.user_id] = (doneCount[x.user_id] || 0) + 1;
        var t = Date.parse(x.completed_at);
        if (!isNaN(t) && t > (lastBy[x.user_id] || 0)) lastBy[x.user_id] = t;
      });
      data.results.forEach(function (r) {
        var t = Date.parse(r.created_at);
        if (!isNaN(t) && t > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = t;
        (takenBy[r.user_id] = takenBy[r.user_id] || {})[r.exam_id] = true;
        if (r.total > 0) (pctBy[r.user_id] = pctBy[r.user_id] || []).push(r.score / r.total * 100);
      });
      var students = data.profiles.filter(function (p) { return !grade.value || p.grade === grade.value; })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
      if (!students.length) { out.appendChild(U.el("p", "adm-hint", "مفيش طلبة في الصف ده.")); return; }
      out.appendChild(U.el("p", "adm-sub", students.length + " طالب"));
      students.forEach(function (p) {
        var pcts = pctBy[p.id] || [];
        var avg = pcts.length ? Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length) : null;
        var last = lastBy[p.id] || 0;
        var idle = last ? Math.floor((now - last) / 86400000) : null;
        var taken = takenBy[p.id] || {};
        var missing = data.exams.filter(function (e) { return e.published && e.grade === p.grade && !taken[e.id]; }).length;
        var c = U.el("div", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, p.full_name || "طالب"));
        var chips = U.el("div", "adm-chips");
        chips.appendChild(U.el("span", "adm-chip", U.grade(p.grade)));
        chips.appendChild(U.el("span", "adm-chip", "دروس خلّصها: " + (doneCount[p.id] || 0)));
        chips.appendChild(U.el("span", "adm-chip", avg === null ? "مفيش درجات" : "متوسط: " + avg + "%"));
        chips.appendChild(U.el("span", "adm-chip " + (idle === null || idle >= 7 ? "off" : ""), idle === null ? "ما بدأش" : (idle === 0 ? "نشط النهارده" : "آخر نشاط من " + idle + " يوم")));
        if (missing) chips.appendChild(U.el("span", "adm-chip off", "لم يُسلَّم: " + missing));
        head.appendChild(chips);
        c.appendChild(head);
        out.appendChild(c);
      });
    }

    grade.addEventListener("change", render);
    box.appendChild(U.field("الصف", grade));
    box.appendChild(out);
    return box;
  }

  window.ADM_SCREENS.tools = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "إدارة المحتوى والامتحانات من مكان واحد: الامتحانات، الكورسات والدروس، وملفات الدروس. باقي الأدوات القديمة (تقارير الطلبة، التسميع…) بتتنقل هنا واحدة واحدة."));

    var wrap = U.el("div", "adm-cards");
    host.appendChild(wrap);

    c.from("courses").select("id,title,grade").order("grade").then(function (r) {
      if (r.error) {
        wrap.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الكورسات: " + r.error.message));
        return;
      }
      var courses = r.data || [];
      wrap.appendChild(examsCard(say));
      wrap.appendChild(editorCard(say));
      wrap.appendChild(csvCard(say));
      wrap.appendChild(bankCard(say));
      wrap.appendChild(assignmentsCard(say));
      wrap.appendChild(liveCard(say));
      wrap.appendChild(courseCard(c, say, function () { reload(); }));
      if (!courses.length) {
        wrap.appendChild(U.el("p", "adm-hint", "مفيش كورسات — أضف كورس الأول وبعدها تقدر تضيف دروس وملفات."));
        return;
      }
      wrap.appendChild(lessonCard(say, courses));
      c.from("lessons").select("id,title,course_id").order("position").then(function (lr) {
        if (lr.error) { wrap.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الدروس: " + lr.error.message)); return; }
        wrap.appendChild(filesCard(courses, lr.data || [], say));
        wrap.appendChild(quizCard(courses, lr.data || [], say));
        wrap.appendChild(placementCard(say));
        wrap.appendChild(qaCard(say));
        wrap.appendChild(weeklyCard(say));
        wrap.appendChild(reminderCard(say));
        wrap.appendChild(followupCard(say));
        wrap.appendChild(allReportsCard(say));
        wrap.appendChild(dashboardCard(say));
      });
    });

    function reload() {
      window.ADM_SCREENS.tools(host);
    }
  };
})();
