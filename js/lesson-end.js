/* شاشة نهاية الدرس: نسبة الدقة، كلمات جديدة، نقاط الخبرة، وزرار «كمّل».
   بتظهر لما الطالب يعلّم الدرس «خلصت». قراءة فقط من الداتابيز (نتيجة تمرين الدرس
   وكلمات الوحدة)، ومفيش أي كتابة. */
(function () {
  "use strict";
  var CSS_ID = "ls-end-style";

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }

  function styles() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement("style");
    st.id = CSS_ID;
    st.textContent = [
      "#ls-end{margin:14px 0 22px;padding:18px;border:1px solid rgba(18,200,220,.35);border-radius:18px;background:linear-gradient(180deg,rgba(18,200,220,.10),transparent 60%),var(--panel);box-shadow:0 12px 30px rgba(6,20,30,.10)}",
      "#ls-end h3{margin:0 0 4px;font-size:18px;color:var(--ink)}",
      "#ls-end p.lead{margin:0 0 14px;font-size:13px;color:var(--muted)}",
      ".lse-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0 0 14px}",
      ".lse-stat{display:grid;gap:2px;padding:12px;border:1px solid var(--edge);border-radius:14px;background:var(--bg);text-align:center}",
      ".lse-stat b{font-size:19px;color:var(--ink);line-height:1.1}",
      ".lse-stat span{font-size:11.5px;color:var(--muted)}",
      ".lse-go{display:inline-flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:46px;padding:11px 18px;border:0;border-radius:999px;background:var(--cyan);color:#04202a;font:inherit;font-weight:800;cursor:pointer}",
      ".lse-go[disabled]{opacity:.6;cursor:default}",
      "@media(max-width:600px){.lse-stats{grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.lse-stat{padding:10px 6px}.lse-stat b{font-size:16px}.lse-stat span{font-size:10.5px}#ls-end{padding:14px}}"
    ].join("");
    document.head.appendChild(st);
  }

  window.EngLessonEnd = function (opts) {
    opts = opts || {};
    var db = window.__engDb;
    if (!db) return;
    styles();
    var card = el("section");
    card.id = "ls-end";
    card.setAttribute("role", "status");
    var title = el("h3", "", "خلصت الدرس 🎉");
    var lead = el("p", "lead", "ده ملخص اللي عملته في الدرس ده.");
    var stats = el("div", "lse-stats");
    var go = el("button", "lse-go", "كمّل");
    go.type = "button";
    card.append(title, lead, stats, go);

    function stat(value, label) {
      var b = el("div", "lse-stat");
      b.append(el("b", "", value), el("span", "", label));
      return b;
    }

    /* الدقة من نتيجة تمرين الدرس (آخر محاولة)، والكلمات من كلمات وحدة الدرس. */
    var quizP = db.from("lesson_quiz_results").select("score,total")
      .eq("lesson_id", opts.lessonId).order("created_at", { ascending: false }).limit(1);
    /* الدرس اللي جاي من الصفحة ممكن ميكونش معاه وحدة/صف، فبنجيبهم من صف الدرس نفسه. */
    var metaP = (opts.grade && opts.unit)
      ? Promise.resolve({ data: [{ grade: opts.grade, unit: opts.unit }] })
      : db.from("lessons").select("grade,unit,course_id").eq("id", opts.lessonId).limit(1);

    Promise.all([quizP, metaP]).then(function (res) {
      var meta = (res[1] && res[1].data && res[1].data[0]) || {};
      var grade = opts.grade || meta.grade || (window.__bizGrade || "");
      var unit = (opts.unit != null && opts.unit !== "") ? opts.unit : meta.unit;
      if (!grade && meta.course_id) {
        return db.from("courses").select("grade").eq("id", meta.course_id).limit(1).then(function (c) {
          return { q: res[0], grade: ((c && c.data && c.data[0]) || {}).grade || "", unit: unit };
        });
      }
      return { q: res[0], grade: grade, unit: unit };
    }).then(function (ctx) {
      var q = (ctx.q && ctx.q.data && ctx.q.data[0]) || null;
      var grade = ctx.grade, unit = ctx.unit;
      if (!grade || unit == null) return { q: q, words: 0 };
      return db.from("vocab_words").select("id").eq("grade", grade).eq("unit", unit)
        .then(function (v) { return { q: q, words: ((v && v.data) || []).length }; });
    }).then(function (out) {
      var q = out.q, words = out.words || 0;
      var pct = q && q.total ? Math.round(q.score * 100 / q.total) : null;
      var bonus = q && q.total ? Math.round(q.score * 30 / q.total) : 0;
      var xp = 10 + bonus;

      stats.append(stat(pct == null ? "—" : ar(pct) + "%", "نسبة الدقة"));
      stats.append(stat(words ? ar(words) : "—", "كلمات جديدة"));
      stats.append(stat("+" + ar(xp), "نقطة خبرة"));
      if (pct != null && pct < 60) lead.textContent = "التقييم تحت ٦٠٪ — راجع أسئلة التمرين قبل ما تكمل، وده هيفرق في الدرس الجاي.";
      else if (pct != null) lead.textContent = "أداء كويس. خد الخطوة اللي بعدها وإنت جاهز.";
    }).catch(function () {
      stats.append(stat("—", "نسبة الدقة"), stat("—", "كلمات جديدة"), stat("+" + ar(10), "نقطة خبرة"));
    });

    go.addEventListener("click", function () {
      var nx = document.querySelector("#ls-next .ls-next-btn");
      if (nx && nx.getAttribute("href")) { location.hash = nx.getAttribute("href").replace(/^#/, "#"); return; }
      var next = document.getElementById("ls-next");
      if (next) next.scrollIntoView({ behavior: "smooth", block: "start" });
      else location.hash = "#c-" + (opts.courseId || "");
    });
    return card;
  };
})();
