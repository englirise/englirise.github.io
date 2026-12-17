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

  window.ADM_SCREENS.tools = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "أدوات إدارة المحتوى: إضافة الكورسات والدروس. الأدوات القديمة (الامتحانات، تقارير الطلبة، الملفات، التسميع…) بتتنقل هنا واحدة واحدة."));

    var wrap = U.el("div", "adm-cards");
    host.appendChild(wrap);

    c.from("courses").select("id,title,grade").order("grade").then(function (r) {
      if (r.error) {
        wrap.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب الكورسات: " + r.error.message));
        return;
      }
      var courses = r.data || [];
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
