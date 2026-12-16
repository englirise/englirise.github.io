/* Englirise: bank browser — a read-only view of the question bank.
   Why: the bank screen only lets you wire an exam to the bank. Assistants who
   hold the exams area could not look at what is actually in it.
   Read-only: no insert, update or delete here, and it never touches exams. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__bbLoaded) return;
  window.__bbLoaded = 1;

  var CARD = "bank-browse-card";
  var LIMIT = 150;
  var ALL_GRADES = ["grade10", "grade11", "grade12"];
  var GRADE_LABEL = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  var DIFF_LABEL = { easy: "سهل", medium: "متوسط", hard: "صعب" };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function perm() {
    var p = window.EnglirisePerm;
    return p && p.role ? p : null;
  }
  function myGrades() {
    var p = perm();
    if (!p || p.isAdmin()) return ALL_GRADES.slice();
    var mine = p.grades ? p.grades() : [];
    return ALL_GRADES.filter(function (g) { return mine.indexOf(g) >= 0; });
  }
  function allowed() {
    var p = perm();
    if (!p || !p.role) return false;
    if (p.isAdmin()) return true;
    if (!p.isAssistant()) return false;
    return p.can ? p.can("exams") !== false : true;
  }

  var obs = null, obsPanel = null;

  /* Returns true once the card exists. Retries because the role arrives from
     the database after this file runs: an early call sees "student" and bails. */
  function build() {
    var panel = document.getElementById("admin-panel");
    if (!panel) return false;
    if (document.getElementById(CARD)) return true;
    if (!allowed()) return false;
    if (panel.hidden) {
      if (obsPanel !== panel) {
        if (obs) obs.disconnect();
        obsPanel = panel;
        obs = new MutationObserver(function () {
          if (panel.hidden) return;
          obs.disconnect();
          obs = null;
          obsPanel = null;
          build();
        });
        obs.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
      }
      return false;
    }

    var client = sb();
    if (!client) return;

    var grades = myGrades();
    if (!grades.length) return;

    var card = el("div", "my-courses");
    card.id = CARD;
    card.style.cssText = "display:block;grid-column:1 / -1;width:100%;max-width:none";
    card.appendChild(el("h4", "", "بنك الأسئلة — تصفح 🔎"));
    card.appendChild(el("p", "exam-muted",
      "بتشوف الأسئلة اللي في البنك والإجابة الصح لكل سؤال. الشاشة دي للقراءة بس، " +
      "مفيش تعديل ولا حذف من هنا."));

    var bar = el("div");
    bar.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 10px";

    var gradeSel = el("select");
    gradeSel.id = "bb-grade";
    gradeSel.style.cssText = "width:100%;max-width:none";
    grades.forEach(function (g) { gradeSel.appendChild(new Option(GRADE_LABEL[g] || g, g)); });
    bar.appendChild(gradeSel);

    var unitSel = el("select");
    unitSel.id = "bb-unit";
    unitSel.style.cssText = "width:100%;max-width:none";
    unitSel.appendChild(new Option("كل الوحدات", ""));
    for (var u = 1; u <= 6; u++) unitSel.appendChild(new Option("وحدة " + u, String(u)));
    bar.appendChild(unitSel);

    var diffSel = el("select");
    diffSel.id = "bb-diff";
    diffSel.style.cssText = "width:100%;max-width:none";
    diffSel.appendChild(new Option("أي مستوى", ""));
    diffSel.appendChild(new Option("سهل", "easy"));
    diffSel.appendChild(new Option("متوسط", "medium"));
    diffSel.appendChild(new Option("صعب", "hard"));
    bar.appendChild(diffSel);

    var search = document.createElement("input");
    search.type = "search";
    search.id = "bb-search";
    search.placeholder = "دوّر في نص السؤال…";
    search.style.cssText = "grid-column:1 / -1;width:100%";
    bar.appendChild(search);
    card.appendChild(bar);

    var status = el("p", "exam-muted", "بجيب أسئلة البنك…");
    var list = el("div");
    list.style.cssText = "display:grid;gap:8px";
    card.appendChild(status);
    card.appendChild(list);

    var token = 0;
    function paint(rows, filtered) {
      list.textContent = "";
      if (!rows.length) {
        status.textContent = filtered
          ? "مفيش أسئلة مطابقة للفلتر ده."
          : "البنك فاضي للصف ده لسه. الأسئلة بتتضاف من شاشة البنك في أدوات الصف.";
        return;
      }
      status.textContent = rows.length + " سؤال";
      rows.forEach(function (q) {
        var box = el("article", "exam-admin-result-card");
        box.style.cssText = "display:block;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface)";

        var head = el("div");
        head.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:6px";
        var meta = [GRADE_LABEL[q.grade] || q.grade];
        if (q.unit) meta.push("وحدة " + q.unit);
        if (q.difficulty) meta.push(DIFF_LABEL[q.difficulty] || q.difficulty);
        head.appendChild(el("span", "exam-admin-result-meta", meta.join(" · ")));
        box.appendChild(head);

        var qText = el("strong", "exam-admin-result-student", q.question);
        qText.dir = "auto";
        qText.style.cssText = "display:block;margin:2px 0 6px";
        box.appendChild(qText);

        var opts = Array.isArray(q.options) ? q.options : [];
        var ul = el("div");
        ul.style.cssText = "display:grid;grid-template-columns:1fr;gap:4px;margin:6px 0 0";
        opts.forEach(function (o, i) {
          var right = i === q.correct_index;
          var row = el("div", "", (right ? "✓ " : "") + String.fromCharCode(65 + i) + ". " + o);
          row.dir = "auto";
          row.style.cssText = "padding:4px 8px;border-radius:8px;" +
            (right ? "background:rgba(10,147,166,.10);font-weight:600" : "opacity:.85");
          ul.appendChild(row);
        });
        box.appendChild(ul);

        if (q.explanation) {
          var ex = el("p", "exam-muted", "ليه: " + q.explanation);
          ex.dir = "auto";
          ex.style.margin = "6px 0 0";
          box.appendChild(ex);
        }
        list.appendChild(box);
      });
    }

    function load() {
      var mine = ++token;
      var grade = gradeSel.value;
      var unit = unitSel.value;
      var diff = diffSel.value;
      var needle = (search.value || "").trim().toLowerCase();
      var filtered = !!(unit || diff || needle);
      status.textContent = "بجيب أسئلة البنك…";

      var query = client.from("exam_question_bank")
        .select("id,grade,unit,difficulty,question,options,correct_index,explanation")
        .eq("grade", grade)
        .order("created_at", { ascending: false })
        .limit(LIMIT);
      if (unit) query = query.eq("unit", Number(unit));
      if (diff) query = query.eq("difficulty", diff);

      query.then(function (res) {
        if (mine !== token) return;
        if (res.error) {
          status.textContent = "تعذر قراءة بنك الأسئلة: " + res.error.message;
          status.classList.add("error");
          return;
        }
        status.classList.remove("error");
        var rows = res.data || [];
        if (needle) {
          rows = rows.filter(function (q) { return String(q.question || "").toLowerCase().indexOf(needle) >= 0; });
        }
        paint(rows, filtered);
      });
    }

    gradeSel.addEventListener("change", load);
    unitSel.addEventListener("change", load);
    diffSel.addEventListener("change", load);
    var t = null;
    search.addEventListener("input", function () {
      if (t) clearTimeout(t);
      t = setTimeout(load, 250);
    });

    panel.appendChild(card);
    load();
    return true;
  }

  function start() {
    build();
    /* The class panel is rebuilt by the page after load, and the role arrives
       from the database a moment later, so keep checking instead of guessing
       when it is ready. build() is cheap and returns at once when the card
       already exists. */
    /* Was an endless 1.5s timer; build() returns at once when the card exists. */
    var buildIfMissing = function () { if (!document.getElementById(CARD)) build(); };
    if (window.engOnChange) window.engOnChange(buildIfMissing); else buildIfMissing();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
})();
