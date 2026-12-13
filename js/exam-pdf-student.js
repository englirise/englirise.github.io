/* أوراق الطالب من صفحة نتيجة الامتحان: نموذج الإجابة، وأخطائي بس.
   كل البيانات من حاجات الطالب مسموح له يقراها أصلاً: أسئلة الامتحان،
   ونتيجته هو (exam_results.answers = اللي اختاره)، وget_exam_review
   اللي بيرجّع الإجابة الصح للأسئلة اللي غلط فيها بس. السؤال اللي مش في
   الريفيو معناها إنه جاوبه صح، فإجابته هي الإجابة الصح.
   مفيش أي صلاحية جديدة ولا أي قراءة لجدول المدرس. */
(function () {
  "use strict";
  if (window.__examPdfStudent) return;
  window.__examPdfStudent = 1;
  var L = ["أ", "ب", "ج", "د", "هـ", "و"];
  var GR = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };
  var CSS = "@page{size:A4;margin:16mm 14mm}" +
    "body{margin:0;font-family:Tahoma,Arial,sans-serif;color:#111;background:#fff;direction:rtl}" +
    ".hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:6px}" +
    ".brand{font-size:1.3rem;font-weight:700}.brand span{color:#b8860b}.meta{font-size:.82rem;color:#333}" +
    "h1{font-size:1.3rem;margin:14px 0 4px}.score{font-size:.95rem;margin:0 0 14px;border-bottom:1px dashed #999;padding-bottom:10px}" +
    ".q{margin:0 0 14px;break-inside:avoid;border-bottom:1px solid #eee;padding-bottom:10px}" +
    ".qtext{font-size:.95rem;font-weight:600;margin-bottom:5px;direction:ltr;unicode-bidi:plaintext;text-align:left}" +
    ".opts{display:grid;grid-template-columns:1fr 1fr;gap:3px 16px;font-size:.9rem;direction:ltr;text-align:left}" +
    ".mine{font-size:.9rem;margin:6px 0 2px;color:#8a1c1c}.right{font-size:.9rem;margin:2px 0;color:#0b6b33;font-weight:700}" +
    ".why{font-size:.85rem;margin:4px 0 0;color:#333}.empty{font-size:.95rem;color:#333;margin-top:12px}";
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function client() { return (window.__sb && window.__sb.from) ? window.__sb : null; }
  function opt(opts, i) { return (i == null || !opts || opts[i] == null) ? "" : ((L[i] || (i + 1)) + ") " + esc(opts[i])); }
  function shell(exam, inner) {
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>' + esc(exam.title) + "</title>" +
      "<style>" + CSS + "</style></head><body>" +
      '<div class="hd"><div class="brand">Engli<span>rise</span></div><div class="meta">' + esc(GR[exam.grade] || exam.grade || "") + "</div></div>" +
      "<h1>" + esc(exam.title) + "</h1>" + inner +
      "<scr" + 'ipt>window.onload=function(){setTimeout(function(){window.print();},400);}</scr' + "ipt></body></html>";
  }
  function openWin(html) { var w = window.open("", "_blank"); if (!w) return; w.document.write(html); w.document.close(); }
  function build(examId, mode) {
    var c = client();
    if (!c || !examId) return Promise.resolve();
    return Promise.all([
      c.from("exams").select("id,title,grade").eq("id", examId).maybeSingle(),
      c.from("exam_questions").select("id,position,question,options").eq("exam_id", examId).order("position"),
      c.from("exam_results").select("answers,score,total,created_at").eq("exam_id", examId).order("created_at", { ascending: false }).limit(1),
      c.rpc("get_exam_review", { p_exam_id: examId })
    ]).then(function (r) {
      var exam = r[0].data, qs = r[1].data || [], row = (r[2].data || [])[0] || null;
      if (!exam || !qs.length) {
        return openWin(shell(exam || { title: "Englirise", grade: "" }, '<p class="empty">مش قادرين نجهّز الورقة دلوقتي. جرّب تحديث الصفحة وجرّب تاني.</p>'));
      }
      var mine = {}, rev = {};
      (Array.isArray(row && row.answers) ? row.answers : []).forEach(function (a) { if (a && a.question_id) mine[a.question_id] = a.selected_index; });
      ((r[3] && !r[3].error && r[3].data) || []).forEach(function (x) { rev[x.question_id] = x; });
      var score = row ? ('<p class="score">درجتك: ' + Number(row.score) + " / " + Number(row.total) + "</p>") : "";
      /* get_exam_review بيرجّع أخطاء المحاولة الأخيرة في أول 10 دقايق بعد التسليم بس.
         بعد كده الإجابات الصح مش متاحة للطالب خالص، فأي ورقة تطلع بعد كده هتكتب
         إجابته هو على إنها الصح. بنقول له الحقيقة بدل ورقة غلط. */
      var age = row && row.created_at ? (Date.now() - Date.parse(row.created_at)) : null;
      var closed = age !== null && age > 10 * 60 * 1000;
      if (!row || closed) {
        return openWin(shell(exam, score + '<p class="empty">' + (row
          ? "ورقة المراجعة بتتاح في أول 10 دقايق بعد تسليم الامتحان، والوقت ده عدّى. راجع أخطاءك من صفحة الامتحان، ولو محتاج الورقة كلّم مستر كريم."
          : "مفيش نتيجة محفوظة للامتحان ده على حسابك.") + "</p>"));
      }
      if (mode === "mistakes") {
        var wrong = qs.filter(function (q) { return rev[q.id]; });
        if (!wrong.length) return openWin(shell(exam, score + '<p class="empty">مفيش أخطاء مسجلة في الامتحان ده. تحفة.</p>'));
        return openWin(shell(exam, score + wrong.map(function (q, i) {
          var x = rev[q.id] || {}, opts = Array.isArray(q.options) ? q.options : [];
          return '<div class="q"><div class="qtext"><b>' + (i + 1) + ".</b> " + esc(q.question) + "</div>" +
            '<p class="mine">إجابتك: ' + (opt(opts, x.selected_index) || "—") + "</p>" +
            '<p class="right">الإجابة الصحيحة: ' + (opt(opts, x.correct_index) || "—") + "</p>" +
            (x.explanation ? '<p class="why">الشرح: ' + esc(x.explanation) + "</p>" : "") + "</div>";
        }).join("")));
      }
      openWin(shell(exam, score + qs.map(function (q, i) {
        var x = rev[q.id], opts = Array.isArray(q.options) ? q.options : [];
        var ci = (x && x.correct_index != null) ? x.correct_index : mine[q.id];
        return '<div class="q"><div class="qtext"><b>' + (i + 1) + ".</b> " + esc(q.question) + "</div>" +
          '<div class="opts">' + opts.map(function (o, oi) { return "<div><b>" + (L[oi] || (oi + 1)) + ")</b> " + esc(o) + "</div>"; }).join("") + "</div>" +
          '<p class="right">الإجابة الصحيحة: ' + (opt(opts, ci) || "—") + "</p>" +
          (x && x.explanation ? '<p class="why">الشرح: ' + esc(x.explanation) + "</p>" : "") + "</div>";
      }).join("")));
    });
  }
  window.__examPrint = {
    answerKey: function (id) { return build(id, "key"); },
    mistakes: function (id) { return build(id, "mistakes"); }
  };
})();
