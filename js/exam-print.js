/* طباعة ورقة الامتحان: adds a print action beside the exam picker in the admin exams section.
   Read-only. It builds a print-ready sheet with the exam title, grade, duration and the
   questions with their options. Answers are never shown unless the teacher ticks the
   answer-key box, and the key always lands on its own page. Nothing is written or sent. */
(function () {
  "use strict";
  if (window.__epLoaded) return;
  window.__epLoaded = 1;

  var BTN_ID = "ep-btn", BOX_ID = "ep-with-key", MSG_ID = "ep-msg";
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };
  var LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];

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
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function say(msg, bad) {
    var m = document.getElementById(MSG_ID);
    if (!m) return;
    m.textContent = msg || "";
    m.style.color = bad ? "#ff8b8b" : "";
  }

  function buildSheet(exam, questions, answers, withKey) {
    var grade = GRADES[exam.grade] || exam.grade || "";
    var duration = exam.duration_minutes ? (exam.duration_minutes + " دقيقة") : "";
    var count = questions.length;
    var head = '<div class="hd"><div class="brand">Engli<span>rise</span></div>' +
      '<div class="meta">' + esc(grade) + (duration ? " · المدة: " + esc(duration) : "") + " · عدد الأسئلة: " + count + "</div></div>" +
      '<h1>' + esc(exam.title) + "</h1>" +
      (exam.description ? '<p class="desc">' + esc(exam.description) + "</p>" : "") +
      '<div class="who"><span>الاسم: ................................................</span><span>الصف: ....................</span><span>التاريخ: ....../....../..........</span></div>';

    var body = questions.map(function (q, i) {
      var opts = Array.isArray(q.options) ? q.options : [];
      var inner;
      if (opts.length) {
        inner = '<div class="opts">' + opts.map(function (o, oi) {
          return '<div class="opt"><b>' + (LETTERS[oi] || (oi + 1)) + ")</b> " + esc(o) + "</div>";
        }).join("") + "</div>";
      } else {
        inner = '<div class="lines"><i></i><i></i><i></i></div>';
      }
      return '<div class="q"><div class="qtext"><b>' + (i + 1) + ".</b> " + esc(q.question) + "</div>" + inner + "</div>";
    }).join("");

    var key = "";
    if (withKey) {
      key = '<div class="key"><h2>مفتاح الإجابة</h2><ol>' + questions.map(function (q) {
        var a = answers[q.id];
        var opts = Array.isArray(q.options) ? q.options : [];
        var label = (a == null) ? "—" : ((LETTERS[a] || (a + 1)) + ") " + esc(opts[a] || ""));
        return "<li>" + label + "</li>";
      }).join("") + "</ol></div>";
    }

    var css = "@page{size:A4;margin:16mm 14mm}" +
      "body{margin:0;font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;direction:rtl}" +
      ".hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:6px}" +
      ".brand{font-size:1.3rem;font-weight:700}.brand span{color:var(--brand-600)}" +
      ".meta{font-size:.82rem;color:#333}" +
      "h1{font-size:1.35rem;margin:14px 0 4px}" +
      ".desc{font-size:.88rem;color:#333;margin:0 0 10px}" +
      ".who{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-size:.88rem;margin:12px 0 18px;border-bottom:1px dashed #999;padding-bottom:10px}" +
      ".q{margin:0 0 14px;break-inside:avoid}" +
      ".qtext{font-size:.95rem;font-weight:600;margin-bottom:5px}" +
      ".qtext{direction:ltr;unicode-bidi:plaintext;text-align:left}" +
      ".opts{display:grid;grid-template-columns:1fr 1fr;gap:3px 16px;font-size:.9rem}" +
      ".opt b{font-weight:700}" +
      ".lines i{display:block;border-bottom:1px solid #bbb;height:18px;margin-bottom:6px}" +
      ".key{break-before:page;page-break-before:always;padding-top:6px}" +
      ".key h2{font-size:1.1rem;border-bottom:2px solid #111;padding-bottom:5px}" +
      ".key ol{columns:2;column-gap:26px;font-size:.9rem;padding-inline-start:20px}" +
      ".key li{margin-bottom:5px;break-inside:avoid}";

    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
      '<title>ورقة امتحان - ' + esc(exam.title) + "</title>" +
      "<style>" + css + "</style></head><body>" + head + body + key +
      "<scr" + "ipt>window.onload=function(){setTimeout(function(){window.print();},400);}</scr" + "ipt>" +
      "</body></html>";
  }

  async function printExam() {
    var select = document.getElementById("adm-exam-select");
    var client = sb();
    if (!client) return say("الصفحة لسه بتحمّل. جرّب تاني بعد لحظة.", true);
    var id = select && select.value;
    if (!id) return say("اختار الامتحان من القائمة الأول.", true);
    var box = document.getElementById(BOX_ID);
    var withKey = !!(box && box.checked);
    say("بنجهّز الورقة…");
    var results = await Promise.all([
      client.from("exams").select("id, title, grade, description, duration_minutes").eq("id", id).maybeSingle(),
      client.from("exam_questions").select("id, position, question, options").eq("exam_id", id).order("position"),
      client.from("exam_answers").select("question_id, correct_index")
    ]);
    var examRes = results[0], qRes = results[1], aRes = results[2];
    if (examRes.error) return say("تعذر تحميل الامتحان: " + examRes.error.message, true);
    if (!examRes.data) return say("الامتحان مش موجود.", true);
    if (qRes.error) return say("تعذر تحميل الأسئلة: " + qRes.error.message, true);
    var questions = qRes.data || [];
    if (!questions.length) return say("الامتحان ده لسه مفيش فيه أسئلة.", true);
    var answers = {};
    (aRes.data || []).forEach(function (row) { answers[row.question_id] = row.correct_index; });
    if (withKey && aRes.error) return say("تعذر تحميل مفتاح الإجابة: " + aRes.error.message, true);
    var missing = withKey ? questions.filter(function (q) { return answers[q.id] == null; }).length : 0;
    var w = window.open("", "_blank");
    if (!w) return say("المتصفح منع فتح نافذة الطباعة. اسمح بالنوافذ المنبثقة للموقع وجرّب تاني.", true);
    w.document.write(buildSheet(examRes.data, questions, answers, withKey));
    w.document.close();
    say(withKey && missing ? ("الورقة اتفتحت، بس " + missing + " سؤال لسه من غير إجابة محفوظة في المفتاح.") : "");
  }

  function hook() {
    var select = document.getElementById("adm-exam-select");
    if (!select) return false;
    if (document.getElementById(BTN_ID)) return true;
    var wrap = el("div", "");
    wrap.style.cssText = "display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:10px 0";
    var btn = el("button", "", "🖨️ طباعة ورقة الامتحان");
    btn.type = "button";
    btn.id = BTN_ID;
    btn.style.cssText = "padding:9px 16px;border-radius:10px;border:1px solid var(--accent,var(--brand-500));background:none;color:inherit;font:inherit;font-weight:700;cursor:pointer";
    btn.addEventListener("click", printExam);
    var label = el("label", "");
    label.style.cssText = "display:inline-flex;align-items:center;gap:6px;font-size:.9rem;opacity:.85;cursor:pointer";
    var box = document.createElement("input");
    box.type = "checkbox";
    box.id = BOX_ID;
    label.append(box, document.createTextNode("مع مفتاح الإجابة في آخر الورقة"));
    var msg = el("p", "");
    msg.id = MSG_ID;
    msg.style.cssText = "margin:0;font-size:.85rem;min-height:1.2em;opacity:.85";
    wrap.append(btn, label);
    select.insertAdjacentElement("afterend", wrap);
    wrap.insertAdjacentElement("afterend", msg);
    return true;
  }

  function start() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (hook()) clearInterval(iv);
      if (tries > 240) clearInterval(iv);
    }, 500);
    hook();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
