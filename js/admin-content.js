/* شاشة «المحتوى» — كل حاجة الكورس في مكان واحد: الوحدات، الدروس، الفيديو،
   الملفات والمذكرات، الترتيب، والنشر والإخفاء.
   الكتابة كلها بتعدي على تأكيد لو الحاجة مدمّرة (حذف درس/ملف)، وكل عملية
   محدودة بالكورس اللي هو فاتحه دلوقتي فمستحيل يلمس صف تاني بالغلط. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
/* لما درس يتحدف، ملفاته في الستوريج كانت بتفضل مكانها للأبد (فولدر باسم الدرس
   وبيتراكم). الدالة دي بتشيل ملفات الدرس من الستوريج — بتتنادى بعد نجاح حذف
   الصف نفسه، فلو الحذف فشل الملفات بتفضل زي ما هي. */
window.engDeleteLessonFiles = function (c, lessonId) {
  if (!c || !c.storage || !lessonId) return Promise.resolve();
  var folder = String(lessonId);
  return Promise.resolve(c.storage.from("lesson-files").list(folder, { limit: 200 })).then(function (r) {
    var rows = (r && !r.error && r.data) || [];
    if (!rows.length) return null;
    var paths = rows.map(function (o) { return folder + "/" + o.name; });
    return c.storage.from("lesson-files").remove(paths);
  }, function () { return null; });
};


  function unitsFor(grade) {
    var live = window.__unitNames && window.__unitNames[grade];
    if (live && live.length) return live;
    return UNITS[grade] || [];
  }

  var UNITS = {
    grade10: ["Egypt's Heritage", "Hands Help, Hearts Care", "Truth Vs. Lies", "Save and Shine", "Using Technology at Schools", "Job Hunting"],
    grade11: ["Egypt - Africa Cooperation", "Startups & Young Entrepreneurs", "Sustainable Development Goals (SDGs)", "Natural Disasters", "Media Manipulation", "Soft Skills Vs. Hard Skills"],
    grade12: ["Inside the World of Care", "The Power of Machines", "Protect Nature, Protect Future", "Marine Life", "From Muscles to Mindset", "Let's Hang Out"]
  };
  var GRADES = [["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"], ["azhar3", "ثالثة ثانوي أزهر"]];
  /* المساعد بيشوف صفوفه المفعّلة بس (assistant_grades) — الأدمن بيشوف الكل. */
  function shownGrades() {
    var A = window.ADM_ACCESS;
    if (!A || A.role() !== "assistant") return GRADES;
    var mine = A.grades() || [];
    var list = GRADES.filter(function (g) { return mine.indexOf(g[0]) >= 0; });
    return list.length ? list : GRADES;
  }
  var STORE = "lesson-files";
  var MAX_FILE = 20 * 1024 * 1024;

  function client() { return window.__sb; }
  function ytId(url) {
    var m = String(url || "").match(/(?:youtu\.be\/|v=|embed\/)([A-Za-z0-9_-]{6,})/);
    return m ? m[1] : null;
  }
  function sizeText(n) {
    return n >= 1048576 ? (n / 1048576).toFixed(1) + " ميجا" : Math.max(1, Math.round(n / 1024)) + " كيلو";
  }

  window.ADM_SCREENS.content = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var state = { grade: (shownGrades()[0] || ["grade12"])[0], course: null, courses: [], lessons: [], files: {} };
    var toast = U.toastHost(host);
    var tabs = el("div", "adm-tabs");
    var bar = el("div", "adm-bar");
    var addTop = U.button("+ درس جديد", "", function () { lessonForm(null, null); });
    var listHost = el("div", "adm-list");

    host.appendChild(el("p", "adm-hint", "اختار الصف، وبعدها الوحدة. كل درس تقدر تغيّر فيديوه، ملفاته، ترتيبه، أو تخفيه — والتأكيد بيجي قبل أي حذف."));
    host.appendChild(tabs);
    bar.appendChild(addTop);
    host.appendChild(bar);
    host.appendChild(listHost);

    shownGrades().forEach(function (g) {
      var b = el("button", "adm-tab", g[1]);
      b.type = "button";
      b.dataset.grade = g[0];
      b.addEventListener("click", function () { state.grade = g[0]; paintTabs(); load(); });
      tabs.appendChild(b);
    });

    function paintTabs() {
      Array.prototype.forEach.call(tabs.children, function (b) {
        b.setAttribute("aria-pressed", b.dataset.grade === state.grade ? "true" : "false");
      });
    }

    function load() {
      listHost.textContent = "";
      listHost.appendChild(el("p", "adm-hint", "بنجيب المحتوى…"));
      var c = client();
      c.from("courses").select("id,title,grade,position").eq("grade", state.grade).order("position").then(function (cr) {
        if (cr.error) { listHost.textContent = ""; listHost.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الكورسات: " + cr.error.message)); return; }
        state.courses = cr.data || [];
        if (!state.courses.length) {
          listHost.textContent = "";
          listHost.appendChild(el("p", "adm-hint bad", "مفيش كورس للصف ده لسه."));
          return;
        }
        state.course = state.courses[0];
        c.from("lessons").select("id,course_id,title,youtube_url,unit,position,published,is_free,description,requires_quiz_pass,seo_title,seo_description").eq("course_id", state.course.id).order("position").then(function (lr) {
          state.lessons = (lr && lr.data) || [];
          return c.from("lesson_files").select("id,lesson_id,title,url,position").in("lesson_id", state.lessons.map(function (l) { return l.id; }).concat(["00000000-0000-0000-0000-000000000000"])).order("position");
        }).then(function (fr) {
          state.files = {};
          ((fr && fr.data) || []).forEach(function (f) {
            (state.files[f.lesson_id] = state.files[f.lesson_id] || []).push(f);
          });
          draw();
        });
      });
    }

    function draw() {
      listHost.textContent = "";
      for (var u = 1; u <= 6; u++) listHost.appendChild(unitBlock(u));
      var loose = state.lessons.filter(function (l) { return !l.unit; });
      if (loose.length) {
        var box = el("section", "adm-card");
        box.appendChild(el("h3", null, "دروس من غير وحدة"));
        loose.forEach(function (l) { box.appendChild(lessonRow(l)); });
        listHost.appendChild(box);
      }
    }

    function unitBlock(u) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      var name = unitsFor(state.grade)[u - 1] || "";
      head.appendChild(el("strong", null, "الوحدة " + u + (name ? " — " + name : "")));
      var rows = state.lessons.filter(function (l) { return Number(l.unit) === u; });
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip", rows.length + " درس"));
      head.appendChild(chips);
      var renameRow = el("div", "adm-actions");
      renameRow.appendChild(U.button("تعديل اسم الوحدة", "ghost", function () { renameUnit(u, name); }));
      box.appendChild(head);
      box.appendChild(renameRow);

      rows.sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
      if (!rows.length) box.appendChild(el("p", "adm-hint", "مفيش دروس في الوحدة دي."));
      rows.forEach(function (l, i) { box.appendChild(lessonRow(l, rows, i)); });
      box.appendChild(U.button("+ درس في الوحدة " + u, "ghost", function () { lessonForm(null, u); }));
      return box;
    }

    function lessonRow(l, siblings, idx) {
      var row = el("div", "adm-item");
      var t = el("div", "adm-item-t");
      t.appendChild(el("div", "adm-item-title", l.title));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (l.published ? "ok" : "off"), l.published ? "ظاهر" : "مخفي"));
      if (l.is_free) chips.appendChild(el("span", "adm-chip", "مجاني"));
      /* تصنيف الدرس داخل الوحدة: جرامر · كلمات · قصة · مهارات · واجب · اختبر نفسك.
         ده اللي بيخلي صفحة الكورس تتقري زي الكتاب. */
      var GRPS = [["", "بدون تصنيف"], ["grammar", "جرامر"], ["words", "كلمات"], ["story", "قصة"],
                  ["skills", "مهارات"], ["homework", "واجب"], ["quiz", "اختبر نفسك"]];
      var gsel = document.createElement("select");
      gsel.className = "adm-select";
      gsel.setAttribute("aria-label", "تصنيف الدرس داخل الوحدة");
      gsel.style.cssText = "margin-top:6px;padding:6px 8px;border-radius:8px;font:inherit;font-size:12px";
      GRPS.forEach(function (g) {
        var o = document.createElement("option"); o.value = g[0]; o.textContent = g[1];
        if ((l.grp || "") === g[0]) o.selected = true;
        gsel.appendChild(o);
      });
      gsel.addEventListener("change", function () {
        gsel.disabled = true;
        window.__sb.from("lessons").update({ grp: gsel.value || null }).eq("id", l.id).then(function (r) {
          gsel.disabled = false;
          if (r.error) { gsel.value = l.grp || ""; alert("ماتحفظش التصنيف: " + r.error.message); return; }
          l.grp = gsel.value || null;
        });
      });
      t.appendChild(gsel);
      chips.appendChild(el("span", "adm-chip" + (l.youtube_url ? " ok" : ""), l.youtube_url ? "فيديو ✓" : "مفيش فيديو"));
      var nf = (state.files[l.id] || []).length;
      chips.appendChild(el("span", "adm-chip", nf ? nf + " ملف" : "مفيش ملفات"));
      t.appendChild(chips);
      row.appendChild(t);

      var acts = el("div", "adm-actions");
      if (siblings) {
        var up = U.button("↑", "ghost", function () { move(l, siblings, -1); });
        var dn = U.button("↓", "ghost", function () { move(l, siblings, 1); });
        up.disabled = idx === 0;
        dn.disabled = idx === siblings.length - 1;
        acts.appendChild(up); acts.appendChild(dn);
      }
      acts.appendChild(U.button(l.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("lessons").update({ published: !l.published }).eq("id", l.id).then(function (r) {
          if (r.error) { toast("مش قادر: " + r.error.message, 1); return; }
          l.published = !l.published;
          toast(l.published ? "الدرس بقى ظاهر" : "الدرس اتخفي");
          draw();
        });
      }));
      acts.appendChild(U.button("تحرير", "ghost", function () { lessonForm(l, l.unit); }));
      acts.appendChild(U.button("الملفات (" + nf + ")", "ghost", function () { filesSheet(l); }));
      acts.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف الدرس «" + l.title + "»؟",
          body: "هيمشي معاه ملفاته وأي تقدّم أو نتايج مربوطة بيه. الخطوة دي مالهاش رجوع.",
          onYes: function () {
            client().from("lessons").delete().eq("id", l.id).then(function (r) {
              if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
              if (window.engDeleteLessonFiles) window.engDeleteLessonFiles(client(), l.id);
              state.lessons = state.lessons.filter(function (x) { return x.id !== l.id; });
              toast("الدرس اتمسح");
              draw();
            });
          }
        });
      }));
      row.appendChild(acts);
      return row;
    }

    function move(lesson, siblings, dir) {
      var i = siblings.indexOf(lesson), j = i + dir;
      if (j < 0 || j >= siblings.length) return;
      var other = siblings[j];
      var a = lesson.position == null ? i + 1 : lesson.position;
      var b = other.position == null ? j + 1 : other.position;
      if (a === b) { a = i + 1; b = j + 1; }
      var c = client();
      Promise.all([
        c.from("lessons").update({ position: b }).eq("id", lesson.id).eq("course_id", state.course.id),
        c.from("lessons").update({ position: a }).eq("id", other.id).eq("course_id", state.course.id)
      ]).then(function (rs) {
        var bad = rs.filter(function (r) { return r.error; })[0];
        if (bad) { toast("مش قادر أرتّب: " + bad.error.message, 1); return; }
        lesson.position = b; other.position = a;
        toast("الترتيب اتغيّر");
        draw();
      });
    }

    /* ---------- تعديل اسم الوحدة ---------- */
    function renameUnit(u, current) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "اسم الوحدة " + u + " — " + (window.ADM_UI.grade(state.grade) || state.grade)));
      sheet.appendChild(el("p", "adm-sub", "الاسم ده هو اللي بيظهر للطالب في صفحة الكورس وفي صفحة الوحدات وفي صفحة كورسات."));
      var input = U.input({ value: current || "", placeholder: "اسم الوحدة" });
      sheet.appendChild(U.field("الاسم", input));
      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إلغاء", "ghost", function () { back.remove(); }));
      acts.appendChild(U.button("احفظ الاسم", "go", function () {
        var t = input.value.trim();
        if (!t) { toast("اكتب الاسم الأول", 1); return; }
        client().from("unit_titles").upsert({ grade: state.grade, unit: u, title: t, updated_at: new Date().toISOString() }, { onConflict: "grade,unit" }).then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          window.__unitNames = window.__unitNames || {};
          window.__unitNames[state.grade] = window.__unitNames[state.grade] || [];
          window.__unitNames[state.grade][u - 1] = t;
          back.remove();
          toast("اسم الوحدة اتحدّث");
          draw();
        });
      }));
      sheet.appendChild(acts);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
    }

    /* ---------- شيت الدرس (جديد أو تحرير) ---------- */
    function lessonForm(lesson, presetUnit) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, lesson ? "تحرير الدرس" : "درس جديد"));
      sheet.appendChild(el("p", "adm-sub", "الفيديو بيظهر للطالب من يوتيوب (خلي الفيديو Unlisted). الملفات بتترفع من زرار «الملفات» بعد الحفظ."));

      var title = U.input({ value: lesson ? lesson.title : "", placeholder: "اسم الدرس" });
      var unit = document.createElement("select");
      unit.className = "adm-search";
      var opt0 = document.createElement("option"); opt0.value = ""; opt0.textContent = "من غير وحدة";
      unit.appendChild(opt0);
      for (var i = 1; i <= 6; i++) {
        var o = document.createElement("option");
        o.value = String(i);
        o.textContent = "الوحدة " + i + (unitsFor(state.grade)[i - 1] ? " — " + unitsFor(state.grade)[i - 1] : "");
        unit.appendChild(o);
      }
      var wantUnit = lesson ? (lesson.unit == null ? "" : String(lesson.unit)) : (presetUnit == null ? "" : String(presetUnit));
      unit.value = wantUnit;
      var yt = U.input({ value: lesson ? (lesson.youtube_url || "") : "", placeholder: "رابط فيديو يوتيوب" });
      var desc = U.input({ value: lesson ? (lesson.description || "") : "", placeholder: "وصف قصير يظهر للطالب (اختياري)" });
      var seoT = U.input({ value: lesson ? (lesson.seo_title || "") : "", placeholder: "عنوان الدرس في جوجل (اختياري)" });
      var seoD = U.input({ value: lesson ? (lesson.seo_description || "") : "", placeholder: "وصف الدرس في جوجل (اختياري)" });
      var free = document.createElement("input"); free.type = "checkbox"; free.checked = !!(lesson && lesson.is_free);
      var pub = document.createElement("input"); pub.type = "checkbox"; pub.checked = lesson ? !!lesson.published : true;
      /* نوع الحصة: شرح / سنتر / تعويض — بيتحفظ في site_images بمفتاح
         lesson.kind.<id> عشان مايحتاجش migration، وافتراضي «شرح». */
      var kindSel = document.createElement("select");
      kindSel.className = "adm-search";
      [["شرح", "شرح"], ["سنتر", "سنتر"], ["تعويض", "تعويض"]].forEach(function (o) {
        var op = document.createElement("option"); op.value = o[0]; op.textContent = o[1]; kindSel.appendChild(op);
      });
      kindSel.value = "شرح";
      if (lesson && lesson.id) {
        client().from("site_images").select("key,url").eq("key", "lesson.kind." + lesson.id).then(function (r) {
          var row = r && r.data && r.data[0];
          if (row && row.url) kindSel.value = row.url;
        }, function () {});
      }
      var freeRow = el("label", "adm-check"); freeRow.appendChild(free); freeRow.appendChild(el("span", null, "درس مجاني (يظهر لأي زائر)"));
      var pubRow = el("label", "adm-check"); pubRow.appendChild(pub); pubRow.appendChild(el("span", null, "ظاهر للطلاب"));

      sheet.appendChild(U.field("اسم الدرس", title));
      sheet.appendChild(U.field("الوحدة", unit));
      sheet.appendChild(U.field("رابط الفيديو", yt));
      sheet.appendChild(U.field("الوصف", desc));
      sheet.appendChild(U.field("عنوان جوجل (لو فاضي بنستخدم اسم الدرس)", seoT));
      sheet.appendChild(U.field("وصف جوجل (لو فاضي بنستخدم الوصف)", seoD));
      sheet.appendChild(U.field("نوع الحصة", kindSel));
      sheet.appendChild(freeRow);
      sheet.appendChild(pubRow);

      var acts = el("div", "adm-sheet-actions");
      var save = U.button(lesson ? "احفظ التعديلات" : "أضف الدرس", "go", function () { submit(); });
      var cancel = U.button("إلغاء", "ghost", function () { back.remove(); });
      acts.appendChild(cancel); acts.appendChild(save);
      sheet.appendChild(acts);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);

      function submit() {
        var t = title.value.trim();
        if (!t) { toast("اكتب اسم الدرس", 1); return; }
        var vurl = yt.value.trim();
        if (vurl && !ytId(vurl)) { toast("رابط يوتيوب مش صحيح", 1); return; }
        if (free.checked && !pub.checked) { toast("الدرس المجاني لازم يكون ظاهر", 1); return; }
        var row = {
          title: t,
          unit: unit.value ? Number(unit.value) : null,
          youtube_url: vurl,
          description: desc.value.trim() || null,
          seo_title: seoT.value.trim() || null,
          seo_description: seoD.value.trim() || null,
          is_free: free.checked,
          published: pub.checked
        };
        save.disabled = true;
        var c = client();
        var q = lesson
          ? c.from("lessons").update(row).eq("id", lesson.id).eq("course_id", state.course.id)
          : c.from("lessons").insert(Object.assign({ course_id: state.course.id, position: Math.floor(Date.now() / 1000) }, row)).select("id").single();
        q.then(function (r) {
          save.disabled = false;
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          var id = (lesson && lesson.id) || (r.data && r.data.id) || "";
          var k = kindSel.value;
          var after = function () { back.remove(); toast(lesson ? "الدرس اتحدّث" : "الدرس اتضاف"); load(); };
          if (!id) { after(); return; }
          var kindQ = (k === "شرح")
            ? c.from("site_images").delete().eq("key", "lesson.kind." + id)
            : c.from("site_images").upsert([{ key: "lesson.kind." + id, url: k, updated_at: new Date().toISOString() }], { onConflict: "key" });
          kindQ.then(function (kr) {
            if (kr && kr.error) toast("الدرس اتحفظ بس نوع الحصة ماحفظش: " + kr.error.message, 1);
            after();
          }, function () { after(); });
        });
      }
    }

    /* ---------- شيت الملفات ---------- */
    function filesSheet(lesson) {
      var back = el("div", "adm-sheet-back");
      var sheet = el("div", "adm-sheet");
      sheet.appendChild(el("h3", null, "ملفات «" + lesson.title + "»"));
      sheet.appendChild(el("p", "adm-sub", "PDF أو مذكرة أو ورقة عمل — بتظهر للطالب تحت الفيديو. أقصى حجم 20 ميجا."));
      var listBox = el("div", "adm-list");
      sheet.appendChild(listBox);

      var title = U.input({ placeholder: "اسم الملف (مثال: مذكرة الوحدة الأولى)" });
      var url = U.input({ placeholder: "أو رابط خارجي (Google Drive)" });
      var file = U.fileField({ label: "اختار ملف", empty: "مفيش ملف مختار" });
      file.input.accept = ".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.xls,.xlsx,.txt";
      sheet.appendChild(U.field("اسم الملف", title));
      sheet.appendChild(U.field("رابط خارجي (اختياري)", url));
      sheet.appendChild(U.field("أو ارفع ملف", file.wrap));

      var acts = el("div", "adm-sheet-actions");
      acts.appendChild(U.button("إضافة الملف", "go", function () { add(); }));
      acts.appendChild(U.button("إغلاق", "ghost", function () { back.remove(); load(); }));
      sheet.appendChild(acts);
      back.appendChild(sheet);
      back.addEventListener("click", function (e) { if (e.target === back) back.remove(); });
      document.body.appendChild(back);
      paint();

      function paint() {
        listBox.textContent = "";
        var rows = state.files[lesson.id] || [];
        if (!rows.length) { listBox.appendChild(el("p", "adm-hint", "مفيش ملفات للدرس ده لسه.")); return; }
        rows.forEach(function (f) {
          var row = el("div", "adm-item");
          var t = el("div", "adm-item-t");
          t.appendChild(el("div", "adm-item-title", f.title));
          t.appendChild(el("p", "adm-sub", String(f.url || "").indexOf("storage:") === 0 ? "ملف مرفوع" : "رابط خارجي"));
          row.appendChild(t);
          var a = el("div", "adm-actions");
          a.appendChild(U.button("حذف", "danger", function () {
            U.confirm({
              title: "حذف الملف «" + f.title + "»؟",
              body: "هيتشال من صفحة الدرس. النسخة المرفوعة بتتمسح من التخزين كمان.",
              onYes: function () { removeFile(lesson, f); }
            });
          }));
          row.appendChild(a);
          listBox.appendChild(row);
        });
      }

      function removeFile(lesson2, f) {
        client().from("lesson_files").delete().eq("id", f.id).then(function (r) {
          if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
          state.files[lesson2.id] = (state.files[lesson2.id] || []).filter(function (x) { return x.id !== f.id; });
          var u = String(f.url || "");
          if (u.indexOf("storage:" + STORE + "/") === 0) {
            client().storage.from(STORE).remove([u.slice(("storage:" + STORE + "/").length)]).then(function () {});
          }
          toast("الملف اتمسح");
          paint();
          draw();
        });
      }

      function add() {
        var name = title.value.trim();
        var link = url.value.trim();
        var picked = file.input.files && file.input.files[0];
        if (!name) { toast("اكتب اسم الملف", 1); return; }
        if (!picked && !link) { toast("اختار ملف أو حط رابط", 1); return; }
        if (picked && picked.size > MAX_FILE) { toast("الملف أكبر من 20 ميجا (" + sizeText(picked.size) + ")", 1); return; }
        var c = client();
        var done = function (finalUrl) {
          c.from("lesson_files").insert({ lesson_id: lesson.id, title: name, url: finalUrl, position: (state.files[lesson.id] || []).length }).then(function (r) {
            if (r.error) { toast("مش قادر أحفظ الملف: " + r.error.message, 1); return; }
            title.value = ""; url.value = ""; file.reset();
            toast("الملف اتضاف");
            c.from("lesson_files").select("id,lesson_id,title,url,position").eq("lesson_id", lesson.id).order("position").then(function (fr) {
              state.files[lesson.id] = (fr && fr.data) || [];
              paint(); draw();
            });
          });
        };
        if (!picked) { done(link); return; }
        var path = "lessons/" + lesson.id + "/" + Date.now() + "-" + picked.name.replace(/[^\w.\-]+/g, "_");
        toast("بنرفع الملف…");
        c.storage.from(STORE).upload(path, picked, { contentType: picked.type || "application/octet-stream", upsert: false }).then(function (up) {
          if (up && up.error) { toast("الرفع فشل: " + up.error.message, 1); return; }
          done("storage:" + STORE + "/" + path);
        }, function (e) { toast("الرفع فشل: " + (e && e.message || e), 1); });
      }
    }

    paintTabs();
    load();
  };
})();
