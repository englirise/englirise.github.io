/* أدوات الأدمن المتقدمة — نقل تدريجي لأدوات اللوحة القديمة (اللي كانت جوه course.html)
   لصفحة الأدمن المستقلة. كل أداة بتتنقل لوحدها وبعد ما تتأكد إنها شغالة بتتشال من القديم.
   الشاشة دي بتحتاج صلاحية أدمن، وبتقرا/تكتب بنفس جلسة اللوحة (window.__sb). */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["skills", "مهارات اللغة (مسار مستقل)"]];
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
    var yt = U.input({ placeholder: "رابط فيديو يوتيوب (Unlisted) — اتركه فاضي لو لسه مفيش فيديو" });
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
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش ملفات للدرس ده لسه.")); return; }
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
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش امتحانات لسه.")); return; }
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
        if (prev) examSel.value = prev;
      });
    }

    function loadQuestions() {
      list.textContent = "";
      if (!examSel.value) return;
      window.__sb.from("exam_questions").select("id,position,question,options,unit,difficulty").eq("exam_id", examSel.value).order("position").then(function (r) {
        if (r.error) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الأسئلة: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(U.el("p", "adm-hint", "مفيش أسئلة في الامتحان ده لسه.")); return; }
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
      wrap.appendChild(courseCard(c, say, function () { reload(); }));
      if (!courses.length) {
        wrap.appendChild(U.el("p", "adm-hint", "مفيش كورسات لسه — أضف كورس الأول وبعدها تقدر تضيف دروس وملفات."));
        return;
      }
      wrap.appendChild(lessonCard(say, courses));
      c.from("lessons").select("id,title,course_id").order("position").then(function (lr) {
        if (lr.error) { wrap.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الدروس: " + lr.error.message)); return; }
        wrap.appendChild(filesCard(courses, lr.data || [], say));
      });
    });

    function reload() {
      window.ADM_SCREENS.tools(host);
    }
  };
})();
