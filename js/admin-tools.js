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
        wrap.appendChild(U.el("p", "adm-hint", "مفيش كورسات لسه — أضف كورس الأول وبعدها تقدر تضيف دروس."));
        return;
      }
      wrap.appendChild(lessonCard(say, courses));
    });

    function reload() {
      window.ADM_SCREENS.tools(host);
    }
  };
})();
