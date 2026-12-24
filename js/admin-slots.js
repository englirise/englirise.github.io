/* شاشة «محتوى الدروس» — كل اللي الطالب بيشوفه جوه الدرس بيتعدل من هنا من غير كود:
   عناصر الدرس (كلمات وتعبيرات، استماع + ملف الصوت، تدريب صوتي، ملزمة PDF، فيديو، كويز)
   وأسئلة الكويز نفسها: السؤال، الاختيارات، الإجابة الصح، والشرح اللي بيظهر بعد التسليم.
   البيانات من نفس الجداول اللي المنصة بتقرا منها: lesson_slots + lesson_quiz_questions
   + lesson_quiz_answers + lesson_quiz_explanations. مفيش منطق جديد ومفيش نسخة تانية من المحتوى. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var STORE = "lesson-files";
  var MAX_FILE = 20 * 1024 * 1024;
  var KINDS = [
    ["words", "كلمات وتعبيرات"],
    ["listening", "استماع"],
    ["speaking", "تدريب صوتي"],
    ["handout", "ملزمة PDF"],
    ["video", "فيديو"],
    ["quiz", "كويز"]
  ];
  var KIND_LABEL = {};
  KINDS.forEach(function (k) { KIND_LABEL[k[0]] = k[1]; });

  function client() { return window.__sb; }
  function sizeText(n) {
    return n >= 1048576 ? (n / 1048576).toFixed(1) + " ميجا" : Math.max(1, Math.round(n / 1024)) + " كيلو";
  }
  function clone(o) { try { return JSON.parse(JSON.stringify(o || {})); } catch (e) { return {}; } }

  /* الجسم الافتراضي لكل نوع، عشان الإضافة تبدأ بشكل مفهوم للمدرس */
  function emptyBody(kind) {
    if (kind === "words") return { items: [{ en: "", ar: "" }] };
    if (kind === "listening") return { lines: [{ who: "", text: "" }] };
    if (kind === "speaking") return { prompt: "", questions: [{ en: "", ar: "" }] };
    if (kind === "handout") return { note: "" };
    if (kind === "video") return { note: "" };
    return {};
  }

  window.ADM_SCREENS.slots = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);

    var state = {
      courses: [], course: null, lessons: [], lesson: null,
      slots: [], quiz: [], quizDeleted: [], tab: "slots"
    };

    host.appendChild(el("p", "adm-hint", "كل اللي الطالب بيشوفه جوه الدرس: عناصر الدرس (كلمات، استماع، تدريب صوتي، ملزمة، فيديو) وأسئلة الكويز بخياراتها والإجابة الصح والشرح. أي حفظ هنا بيظهر على المنصة فورًا."));

    var pickers = el("div", "adm-bar");
    var courseSel = document.createElement("select");
    courseSel.className = "adm-search";
    var lessonSel = document.createElement("select");
    lessonSel.className = "adm-search";
    pickers.appendChild(U.field("الكورس", courseSel));
    pickers.appendChild(U.field("الدرس", lessonSel));
    host.appendChild(pickers);

    var tabs = el("div", "adm-tabs");
    var tabSlots = el("button", "adm-tab", "عناصر الدرس");
    var tabQuiz = el("button", "adm-tab", "أسئلة الكويز");
    tabSlots.type = "button"; tabQuiz.type = "button";
    tabs.appendChild(tabSlots); tabs.appendChild(tabQuiz);
    host.appendChild(tabs);

    var body = el("div");
    host.appendChild(body);

    var preview = el("p", "adm-hint");
    host.appendChild(preview);

    tabSlots.addEventListener("click", function () { state.tab = "slots"; paintTabs(); draw(); });
    tabQuiz.addEventListener("click", function () { state.tab = "quiz"; paintTabs(); draw(); });

    function paintTabs() {
      tabSlots.setAttribute("aria-pressed", state.tab === "slots" ? "true" : "false");
      tabQuiz.setAttribute("aria-pressed", state.tab === "quiz" ? "true" : "false");
    }

    /* ---------- تحميل ---------- */
    function loadCourses() {
      courseSel.textContent = "";
      courseSel.appendChild(el("option", null, "بنجيب الكورسات…"));
      client().from("courses").select("id,title,grade,position,published").order("position").then(function (r) {
        if (r.error) { courseSel.textContent = ""; toast("مش قادر أجيب الكورسات: " + r.error.message, 1); return; }
        state.courses = r.data || [];
        courseSel.textContent = "";
        if (!state.courses.length) { courseSel.appendChild(el("option", null, "مفيش كورسات")); return; }
        state.courses.forEach(function (c) {
          var o = document.createElement("option");
          o.value = c.id;
          o.textContent = (U.grade(c.grade) || c.grade || "") + " — " + (c.title || "كورس") + (c.published ? "" : " (مخفي)");
          courseSel.appendChild(o);
        });
        var keep = state.course && state.courses.filter(function (c) { return c.id === state.course.id; })[0];
        state.course = keep || state.courses[0];
        courseSel.value = state.course.id;
        loadLessons();
      });
    }

    function loadLessons() {
      lessonSel.textContent = "";
      lessonSel.appendChild(el("option", null, "بنجيب الدروس…"));
      if (!state.course) { draw(); return; }
      client().from("lessons").select("id,title,unit,position,published").eq("course_id", state.course.id).order("unit").order("position").then(function (r) {
        if (r.error) { lessonSel.textContent = ""; toast("مش قادر أجيب الدروس: " + r.error.message, 1); return; }
        state.lessons = r.data || [];
        lessonSel.textContent = "";
        if (!state.lessons.length) { lessonSel.appendChild(el("option", null, "مفيش دروس في الكورس ده")); state.lesson = null; draw(); return; }
        state.lessons.forEach(function (l) {
          var o = document.createElement("option");
          o.value = l.id;
          o.textContent = "و" + (l.unit == null ? "—" : l.unit) + " · درس " + (l.position == null ? "" : l.position) + " — " + (l.title || "درس") + (l.published ? "" : " (مخفي)");
          lessonSel.appendChild(o);
        });
        var keep = state.lesson && state.lessons.filter(function (l) { return l.id === state.lesson.id; })[0];
        state.lesson = keep || state.lessons[0];
        lessonSel.value = state.lesson.id;
        loadLesson();
      });
    }

    function loadLesson() {
      state.quizDeleted = [];
      body.textContent = "";
      if (!state.lesson) { preview.textContent = ""; return; }
      preview.textContent = "";
      var a = document.createElement("a");
      a.href = "course.html#l-" + state.lesson.id;
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "افتح الدرس على المنصة في تاب جديد ↗";
      preview.appendChild(a);

      var c = client();
      body.appendChild(el("p", "adm-hint", "بنجيب محتوى الدرس…"));
      Promise.all([
        c.from("lesson_slots").select("id,lesson_id,kind,title,body,url,position,published").eq("lesson_id", state.lesson.id).order("position"),
        c.from("lesson_quiz_questions").select("id,position,question,options").eq("lesson_id", state.lesson.id).order("position")
      ]).then(function (r) {
        state.slots = ((r[0] && r[0].data) || []).map(function (s) { return s; });
        var qs = (r[1] && r[1].data) || [];
        state.quiz = qs.map(function (q) {
          return { id: q.id, position: q.position, question: q.question, options: (Array.isArray(q.options) ? q.options.slice() : []), correct_index: 0, explanation: "" };
        });
        if (!qs.length) { draw(); return; }
        var ids = qs.map(function (q) { return q.id; });
        Promise.all([
          c.from("lesson_quiz_answers").select("question_id,correct_index").in("question_id", ids),
          c.from("lesson_quiz_explanations").select("question_id,explanation").in("question_id", ids)
        ]).then(function (rr) {
          var ans = {}, exp = {};
          ((rr[0] && rr[0].data) || []).forEach(function (x) { ans[x.question_id] = x.correct_index; });
          ((rr[1] && rr[1].data) || []).forEach(function (x) { exp[x.question_id] = x.explanation; });
          state.quiz.forEach(function (q) {
            if (ans[q.id] != null) q.correct_index = ans[q.id];
            if (exp[q.id] != null) q.explanation = exp[q.id] || "";
          });
          draw();
        }, function () { draw(); });
      }, function (e) {
        body.textContent = "";
        body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب المحتوى: " + (e && e.message || e)));
      });
    }

    courseSel.addEventListener("change", function () {
      state.course = state.courses.filter(function (c) { return c.id === courseSel.value; })[0] || null;
      state.lesson = null;
      loadLessons();
    });
    lessonSel.addEventListener("change", function () {
      state.lesson = state.lessons.filter(function (l) { return l.id === lessonSel.value; })[0] || null;
      loadLesson();
    });

    /* ---------- الرسم ---------- */
    function draw() {
      paintTabs();
      body.textContent = "";
      if (!state.lesson) { body.appendChild(el("p", "adm-hint", "اختار كورس ودرس الأول.")); return; }
      if (state.tab === "slots") drawSlots(); else drawQuiz();
    }

    /* ===== عناصر الدرس ===== */
    function drawSlots() {
      var bar = el("div", "adm-bar");
      var kindSel = document.createElement("select");
      kindSel.className = "adm-search";
      KINDS.forEach(function (k) {
        var o = document.createElement("option");
        o.value = k[0]; o.textContent = k[1];
        kindSel.appendChild(o);
      });
      bar.appendChild(U.field("نوع العنصر الجديد", kindSel));
      bar.appendChild(U.button("+ أضف عنصر", "", function () { addSlot(kindSel.value); }));
      body.appendChild(bar);

      if (!state.slots.length) { body.appendChild(el("p", "adm-hint", "مفيش عناصر في الدرس ده لسه — ضيف أول عنصر من فوق.")); return; }

      state.slots.forEach(function (s, i) { body.appendChild(slotCard(s, i)); });
    }

    function slotCard(s, idx) {
      var draft = clone(s.body);
      var box = el("section", "adm-card");

      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, (KIND_LABEL[s.kind] || s.kind) + (s.published === false ? " (مخفي)" : "")));
      var chips = el("div", "adm-chips");
      var up = U.button("↑", "ghost", function () { moveSlot(idx, -1); });
      var dn = U.button("↓", "ghost", function () { moveSlot(idx, 1); });
      var vis = U.button(s.published === false ? "إظهار" : "إخفاء", "ghost", function () { toggleSlot(s); });
      var del = U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف عنصر «" + (KIND_LABEL[s.kind] || s.kind) + "» من الدرس؟",
          body: "هيتشال من صفحة الدرس للطلبة.",
          onYes: function () { removeSlot(s); }
        });
      });
      chips.appendChild(up); chips.appendChild(dn); chips.appendChild(vis); chips.appendChild(del);
      head.appendChild(chips);
      box.appendChild(head);

      var title = U.input({ placeholder: "عنوان العنصر زي ما يظهر للطالب" });
      title.value = s.title || "";
      box.appendChild(U.field("العنوان", title));

      var urlInput = null;
      if (s.kind === "listening" || s.kind === "handout" || s.kind === "video") {
        urlInput = U.input({ placeholder: "رابط الملف أو الفيديو (https://…)" });
        urlInput.dir = "ltr";
        urlInput.value = /^https?:/i.test(s.url || "") ? s.url : "";
        box.appendChild(U.field("الرابط", urlInput));

        var up2 = U.fileField({ label: "ارفع ملف من الجهاز", empty: "مفيش ملف مختار" });
        up2.input.accept = s.kind === "listening" ? "audio/*" : (s.kind === "handout" ? ".pdf" : "video/*,.mp4");
        box.appendChild(up2.wrap);
        if (String(s.url || "").indexOf("storage:") === 0) box.appendChild(el("p", "adm-hint", "الملف الحالي مرفوع على المنصة."));
      }

      box.appendChild(bodyEditor(s.kind, draft));

      var save = U.button("احفظ التغييرات", "go", function () {
        var picked = box.querySelector('input[type="file"]');
        var file = picked && picked.files && picked.files[0];
        save.disabled = true;
        var apply = function (finalUrl) {
          var patch = { title: title.value.trim(), body: draft, published: s.published !== false };
          if (urlInput) patch.url = finalUrl != null ? finalUrl : (urlInput.value.trim() || null);
          client().from("lesson_slots").update(patch).eq("id", s.id).then(function (r) {
            save.disabled = false;
            if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
            s.title = patch.title; s.body = draft; s.url = patch.url;
            toast("العنصر اتحفظ");
            draw();
          }, function (e) { save.disabled = false; toast("مش قادر أحفظ: " + (e && e.message || e), 1); });
        };
        if (!file) { apply(null); return; }
        if (file.size > MAX_FILE) { save.disabled = false; toast("الملف أكبر من 20 ميجا (" + sizeText(file.size) + ")", 1); return; }
        var path = "lessons/" + state.lesson.id + "/" + Date.now() + "-" + file.name.replace(/[^\w.\-]+/g, "_");
        toast("بنرفع الملف…");
        client().storage.from(STORE).upload(path, file, { contentType: file.type || "application/octet-stream", upsert: false }).then(function (upr) {
          if (upr && upr.error) { save.disabled = false; toast("الرفع فشل: " + upr.error.message, 1); return; }
          apply("storage:" + STORE + "/" + path);
        }, function (e) { save.disabled = false; toast("الرفع فشل: " + (e && e.message || e), 1); });
      });
      box.appendChild(el("div", "adm-bar")).appendChild(save);
      return box;
    }

    /* محرّر جسم العنصر حسب نوعه */
    function bodyEditor(kind, draft) {
      var wrap = el("div", "adm-list");

      function rowBox(row, fields, onRemove) {
        var r = el("div", "adm-item");
        fields.forEach(function (f) {
          var inp = U.input({ placeholder: f.ph });
          inp.value = row[f.key] || "";
          if (f.ltr) inp.dir = "ltr";
          inp.addEventListener("input", function () { row[f.key] = inp.value; });
          r.appendChild(inp);
        });
        if (onRemove) r.appendChild(U.button("حذف", "ghost", onRemove));
        wrap.appendChild(r);
        return r;
      }

      if (kind === "words") {
        if (!Array.isArray(draft.items)) draft.items = [];
        draft.items.forEach(function (it, i) {
          rowBox(it, [{ key: "en", ph: "English", ltr: true }, { key: "ar", ph: "المعنى بالعربي" }], function () { draft.items.splice(i, 1); redraw(); });
        });
        wrap.appendChild(U.button("+ كلمة", "ghost", function () { draft.items.push({ en: "", ar: "" }); redraw(); }));
      } else if (kind === "listening") {
        if (!Array.isArray(draft.lines)) draft.lines = [];
        draft.lines.forEach(function (ln, i) {
          rowBox(ln, [{ key: "who", ph: "المتحدث" }, { key: "text", ph: "السطر بالإنجليزي", ltr: true }], function () { draft.lines.splice(i, 1); redraw(); });
        });
        wrap.appendChild(U.button("+ سطر حوار", "ghost", function () { draft.lines.push({ who: "", text: "" }); redraw(); }));
        wrap.appendChild(el("p", "adm-hint", "نص الحوار ده اللي الطالب بيشوفه تحت الصوت، وبيتحوّل لسكربت الدرس."));
      } else if (kind === "speaking") {
        var pr = document.createElement("textarea");
        pr.className = "adm-search"; pr.rows = 2;
        pr.placeholder = "تعليمات التدريب (تظهر فوق الأسئلة)";
        pr.value = draft.prompt || "";
        pr.addEventListener("input", function () { draft.prompt = pr.value; });
        wrap.appendChild(U.field("تعليمات التدريب", pr));
        if (!Array.isArray(draft.questions)) draft.questions = [];
        draft.questions.forEach(function (q, i) {
          rowBox(q, [{ key: "en", ph: "السؤال بالإنجليزي", ltr: true }, { key: "ar", ph: "الترجمة (اختياري)" }], function () { draft.questions.splice(i, 1); redraw(); });
        });
        wrap.appendChild(U.button("+ سؤال", "ghost", function () { draft.questions.push({ en: "", ar: "" }); redraw(); }));
      } else if (kind === "handout" || kind === "video") {
        var note = document.createElement("textarea");
        note.className = "adm-search"; note.rows = 2;
        note.placeholder = "وصف قصير (اختياري)";
        note.value = draft.note || "";
        note.addEventListener("input", function () { draft.note = note.value; });
        wrap.appendChild(U.field("وصف قصير", note));
      } else if (kind === "quiz") {
        wrap.appendChild(el("p", "adm-hint", "أسئلة الكويز بتتعدل من تبويب «أسئلة الكويز» فوق."));
      }
      return wrap;

      function redraw() {
        var parent = wrap.parentNode;
        var fresh = bodyEditor(kind, draft);
        if (parent) parent.replaceChild(fresh, wrap);
        wrap = fresh;
      }
    }

    function addSlot(kind) {
      if (!state.lesson) return;
      var pos = state.slots.reduce(function (m, s) { return Math.max(m, Number(s.position) || 0); }, 0) + 1;
      client().from("lesson_slots").insert({
        lesson_id: state.lesson.id, kind: kind, title: KIND_LABEL[kind] || kind,
        body: emptyBody(kind), url: null, position: pos, published: true
      }).then(function (r) {
        if (r.error) { toast("مش قادر أضيف: " + r.error.message, 1); return; }
        toast("العنصر اتضاف");
        loadLesson();
      });
    }

    function removeSlot(s) {
      client().from("lesson_slots").delete().eq("id", s.id).then(function (r) {
        if (r.error) { toast("مش قادر أحذف: " + r.error.message, 1); return; }
        state.slots = state.slots.filter(function (x) { return x.id !== s.id; });
        toast("العنصر اتمسح");
        draw();
      });
    }

    function toggleSlot(s) {
      var next = s.published === false;
      client().from("lesson_slots").update({ published: next }).eq("id", s.id).then(function (r) {
        if (r.error) { toast("مش قادر أغيّر: " + r.error.message, 1); return; }
        s.published = next;
        draw();
      });
    }

    function moveSlot(idx, dir) {
      var j = idx + dir;
      if (j < 0 || j >= state.slots.length) return;
      var a = state.slots[idx], b = state.slots[j];
      var pa = Number(a.position) || idx + 1, pb = Number(b.position) || j + 1;
      client().from("lesson_slots").update({ position: pb }).eq("id", a.id).then(function () {
        return client().from("lesson_slots").update({ position: pa }).eq("id", b.id);
      }).then(function () {
        a.position = pb; b.position = pa;
        state.slots[idx] = b; state.slots[j] = a;
        draw();
      }, function (e) { toast("مش قادر أرتّب: " + (e && e.message || e), 1); });
    }

    /* ===== أسئلة الكويز ===== */
    function drawQuiz() {
      var bar = el("div", "adm-bar");
      bar.appendChild(U.button("+ سؤال جديد", "", function () {
        state.quiz.push({ id: null, position: state.quiz.length + 1, question: "", options: ["", "", ""], correct_index: 0, explanation: "" });
        draw();
      }));
      bar.appendChild(U.button("احفظ الكويز", "go", saveQuiz));
      body.appendChild(bar);
      body.appendChild(el("p", "adm-hint", "الإجابة الصح بتتحدد بالدايرة اللي جانب الاختيار. الشرح سطر أو سطرين بيظهر للطالب بعد ما يسلّم، جانب إجابته والإجابة الصح."));

      if (!state.quiz.length) { body.appendChild(el("p", "adm-hint", "مفيش أسئلة كويز في الدرس ده لسه.")); return; }
      state.quiz.forEach(function (q, i) { body.appendChild(quizCard(q, i)); });
    }

    function quizCard(q, idx) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "سؤال " + (idx + 1)));
      var chips = el("div", "adm-chips");
      chips.appendChild(U.button("↑", "ghost", function () { swapQ(idx, -1); }));
      chips.appendChild(U.button("↓", "ghost", function () { swapQ(idx, 1); }));
      chips.appendChild(U.button("حذف", "danger", function () {
        U.confirm({
          title: "حذف السؤال " + (idx + 1) + "؟",
          body: "هيتشال من كويز الدرس نهائيًا مع إجابته وشرحه.",
          onYes: function () {
            if (q.id) state.quizDeleted.push(q.id);
            state.quiz.splice(idx, 1);
            draw();
          }
        });
      }));
      head.appendChild(chips);
      box.appendChild(head);

      var qIn = document.createElement("textarea");
      qIn.className = "adm-search"; qIn.rows = 2; qIn.dir = "ltr";
      qIn.placeholder = "نص السؤال";
      qIn.value = q.question || "";
      qIn.addEventListener("input", function () { q.question = qIn.value; });
      box.appendChild(U.field("السؤال", qIn));

      var opts = el("div", "adm-list");
      q.options.forEach(function (o, oi) {
        var row = el("div", "adm-item");
        var radio = document.createElement("input");
        radio.type = "radio";
        radio.name = "correct-" + idx;
        radio.checked = Number(q.correct_index) === oi;
        radio.addEventListener("change", function () { if (radio.checked) q.correct_index = oi; });
        var lab = el("label", "adm-sub", "صح");
        lab.style.display = "inline-flex";
        lab.style.alignItems = "center";
        lab.style.gap = "4px";
        lab.insertBefore(radio, lab.firstChild);
        var inp = U.input({ placeholder: "الاختيار " + (oi + 1) });
        inp.dir = "ltr";
        inp.value = o || "";
        inp.addEventListener("input", function () { q.options[oi] = inp.value; });
        var rm = U.button("حذف", "ghost", function () {
          q.options.splice(oi, 1);
          if (Number(q.correct_index) >= q.options.length) q.correct_index = 0;
          draw();
        });
        row.appendChild(lab); row.appendChild(inp); row.appendChild(rm);
        opts.appendChild(row);
      });
      box.appendChild(opts);
      box.appendChild(U.button("+ اختيار", "ghost", function () { q.options.push(""); draw(); }));

      var ex = document.createElement("textarea");
      ex.className = "adm-search"; ex.rows = 2;
      ex.placeholder = "شرح قصير: ليه الإجابة دي هي الصح؟";
      ex.value = q.explanation || "";
      ex.addEventListener("input", function () { q.explanation = ex.value; });
      box.appendChild(U.field("الشرح بعد التسليم", ex));
      return box;
    }

    function swapQ(idx, dir) {
      var j = idx + dir;
      if (j < 0 || j >= state.quiz.length) return;
      var t = state.quiz[idx]; state.quiz[idx] = state.quiz[j]; state.quiz[j] = t;
      draw();
    }

    function saveQuiz() {
      var c = client();
      var lessonId = state.lesson.id;
      var del = state.quizDeleted.slice();
      var chain = Promise.resolve();

      if (del.length) {
        chain = chain.then(function () {
          return c.from("lesson_quiz_explanations").delete().in("question_id", del);
        }).then(function () {
          return c.from("lesson_quiz_answers").delete().in("question_id", del);
        }).then(function () {
          return c.from("lesson_quiz_questions").delete().in("id", del);
        });
      }

      state.quiz.forEach(function (q, i) {
        chain = chain.then(function () {
          var payload = { question: q.question, options: q.options, position: i + 1 };
          if (q.id) {
            return c.from("lesson_quiz_questions").update(payload).eq("id", q.id).then(function (r) {
              if (r.error) throw new Error(r.error.message);
              return q.id;
            });
          }
          payload.lesson_id = lessonId;
          return c.from("lesson_quiz_questions").insert(payload).select("id").then(function (r) {
            if (r.error) throw new Error(r.error.message);
            var row = (r.data || [])[0];
            q.id = row ? row.id : null;
            return q.id;
          });
        }).then(function (qid) {
          if (!qid) return null;
          return c.from("lesson_quiz_answers").upsert({ question_id: qid, correct_index: Number(q.correct_index) || 0 }, { onConflict: "question_id" }).then(function (r) {
            if (r.error) throw new Error(r.error.message);
            return c.from("lesson_quiz_explanations").upsert({ question_id: qid, explanation: (q.explanation || "").trim(), updated_at: new Date().toISOString() }, { onConflict: "question_id" });
          }).then(function (r) {
            if (r && r.error) throw new Error(r.error.message);
            return null;
          });
        });
      });

      chain.then(function () {
        state.quizDeleted = [];
        toast("الكويز اتحفظ ✓");
        loadLesson();
      }, function (e) { toast("مش قادر أحفظ الكويز: " + (e && e.message || e), 1); });
    }

    paintTabs();
    loadCourses();
  };
})();
