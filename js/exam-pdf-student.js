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
    ".brand{font-size:1.3rem;font-weight:700}.brand span{color:var(--brand-600)}.meta{font-size:.82rem;color:#333}" +
    "h1{font-size:1.3rem;margin:14px 0 4px}.score{font-size:.95rem;margin:0 0 14px;border-bottom:1px dashed #999;padding-bottom:10px}" +
    ".q{margin:0 0 14px;break-inside:avoid;border-bottom:1px solid #eee;padding-bottom:10px}" +
    ".qtext{font-size:.95rem;font-weight:600;margin-bottom:5px;direction:ltr;unicode-bidi:plaintext;text-align:left}" +
    ".opts{display:grid;grid-template-columns:1fr 1fr;gap:3px 16px;font-size:.9rem;direction:ltr;text-align:left}" +
    ".mine{font-size:.9rem;margin:6px 0 2px;color:#8a1c1c}.right{font-size:.9rem;margin:2px 0;color:#0b6b33;font-weight:700}" +
    ".why{font-size:.85rem;margin:4px 0 0;color:#333}.empty{font-size:.95rem;color:#333;margin-top:12px}" +
    /* على الشاشة مفيش هوامش @page، فبنحط حافة بسيطة عشان الكلام ميبقاش لازق في الطرف */
    "@media screen{body{padding:18px 14px}}";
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

  /* ---------- الأسئلة المقالية: نموذجين إجابة ----------
     صفحة نتيجة الامتحان بتعرض زرارين «نموذج إجابة مقالي ١» و«٢». كل واحد بيفتح
     ورقة فيها الأسئلة المقالية، إجابة الطالب ودرجته لو موجودة، والنموذج المطلوب.
     البيانات كلها من جداول الطالب مسموح له يقراها (ewq_read + إجاباته هو). */
  function essayWhichLabel(which) { return which === 2 ? "النموذج الثاني" : "النموذج الأول"; }

  function buildEssay(examId, which) {
    var c = client();
    if (!c || !examId) return Promise.resolve();
    var w = which === 2 ? 2 : 1;
    return Promise.all([
      c.from("exams").select("id,title,grade").eq("id", examId).maybeSingle(),
      c.from("exam_written_questions").select("id,position,question,max_mark,model_answer_1,model_answer_2").eq("exam_id", examId).order("position"),
      c.from("exam_written_answers").select("question_id,answer_text,mark").eq("exam_id", examId).order("question_id")
    ]).then(function (r) {
      var exam = r[0].data, qs = r[1].data || [], mine = r[2].data || [];
      var byQ = {};
      mine.forEach(function (a) { byQ[a.question_id] = a; });
      if (!exam || !qs.length) {
        return openWin(shell(exam || { title: "Englirise", grade: "" },
          '<p class="empty">مفيش أسئلة مقالية في الامتحان ده.</p>'));
      }
      var rows = qs.map(function (q, i) {
        var model = String((w === 2 ? q.model_answer_2 : q.model_answer_1) || "").trim();
        var a = byQ[q.id];
        var mineLine = a && a.answer_text
          ? '<p class="mine">إجابتك: ' + esc(a.answer_text) + "</p>" +
            (a.mark != null ? '<p class="why">درجتك: ' + esc(a.mark) + " من " + esc(q.max_mark) + "</p>" : "")
          : '<p class="why">مفيش إجابة مسجّلة للسؤال ده.</p>';
        var modelBlock = model
          ? '<p class="right">' + essayWhichLabel(w) + ":</p>" +
            '<p class="why" style="white-space:pre-wrap">' + esc(model) + "</p>"
          : '<p class="why">مستر كريم لسه مكتبش ' + essayWhichLabel(w) + " للسؤال ده.</p>";
        return '<div class="q"><div class="qtext">' + (i + 1) + ". " + esc(q.question) + "</div>" +
          '<p class="why">الدرجة: ' + esc(q.max_mark) + "</p>" + mineLine + modelBlock + "</div>";
      }).join("");
      openWin(shell(exam, '<p class="score">الأسئلة المقالية — ' + essayWhichLabel(w) + "</p>" + rows));
    });
  }

  /* بيتنادى من صفحة النتيجة: بيضيف الزرارين لو الامتحان فيه أسئلة مقالية. */
  window.__examEssayModel = {
    mount: function (host, examId) {
      var c = client();
      if (!c || !host || !examId) return;
      c.from("exam_written_questions").select("id").eq("exam_id", examId).limit(1).then(function (r) {
        if (r && r.error) return;
        if (!Array.isArray(r.data) || !r.data.length) return;
        if (host.querySelector(".exam-essay-model")) return;
        [1, 2].forEach(function (w) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "btn exam-essay-model";
          b.textContent = (w === 1 ? "📄 نموذج إجابة مقالي ١" : "📄 نموذج إجابة مقالي ٢");
          b.addEventListener("click", function () { buildEssay(examId, w); });
          host.appendChild(b);
        });
      });
    }
  };
})();


/* ===== exam player: mobile polish + progress HUD (added by Instinct) =====
   1) a small stylesheet for the exam player (tighter answer rows, a properly
      styled cancel button, the progress bar and the fixed submit button);
   2) a HUD that shows "سؤال ٣ من ١٥" + a progress bar above the questions and
      keeps "تسليم الامتحان" reachable while the exam is open. It clicks the
      real submit button, so validation and submission are unchanged. */
(function () {
  if (document.getElementById('exam-player-style')) return;
  var st = document.createElement('style');
  st.id = 'exam-player-style';
  st.textContent = `/* exam player: mobile polish (options tighter, controls consistent) */
@media(max-width:600px){
  .exam-question{padding:12px 10px;margin:10px 0}
  .exam-question legend{font-size:.95rem;line-height:1.55;padding:0 4px;margin-bottom:2px}
  .exam-choice{padding:11px 12px;margin:5px 0;min-height:46px;align-items:center;gap:10px}
  .exam-choice input{margin:0;width:18px;height:18px;flex:0 0 auto}
  .exam-choice>span{flex:1 1 auto;line-height:1.45}
  .exam-controls{display:grid;gap:8px;margin-top:14px}
  .exam-controls .btn{width:100%}
  .exam-controls button:not(.btn){width:100%;min-height:44px;padding:10px 14px;border-radius:12px;border:1px solid var(--edge);background:transparent;color:var(--muted);font:inherit;font-weight:600;cursor:pointer}
  .exam-controls button:not(.btn):hover{border-color:var(--cyan);color:var(--ink)}
}

/* exam player HUD (progress + sticky submit) */
.exam-hud{position:sticky;top:10px;z-index:6;display:grid;gap:8px;padding:10px 12px;margin:0 0 12px;border:1px solid var(--edge);border-radius:12px;background:var(--panel);box-shadow:0 6px 18px rgba(0,0,0,.18)}
.exam-hud-top{display:flex;justify-content:space-between;gap:10px;font-size:.85rem;color:var(--muted)}
.exam-hud-pct{color:var(--cyan);font-weight:700;direction:ltr;unicode-bidi:isolate}
.exam-hud-track{height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden}
.exam-hud-track>i{display:block;height:100%;width:0;background:var(--cyan);transition:width .25s ease}
html[data-theme="light"] .exam-hud-track{background:rgba(5,12,20,.12)}
.exam-hud-submit{position:fixed;left:0;right:0;bottom:calc(72px + env(safe-area-inset-bottom,0px));display:none;z-index:60;padding:10px 14px;background:linear-gradient(to top,var(--bg) 62%,transparent)}
.exam-hud-submit.on{display:block}
.exam-hud-submit .btn{width:100%;box-shadow:0 8px 22px rgba(0,0,0,.3)}
body.exam-hud-open{padding-bottom:calc(96px + env(safe-area-inset-bottom,0px))}
@media(min-width:900px){.exam-hud-submit{bottom:104px}}
`;
  document.head.appendChild(st);
})();

/* ===== exam player HUD: progress + always-reachable submit =====
   Adds a small sticky bar above the questions ("سؤال ٣ من ١٥" + progress bar)
   and a fixed submit button that stays reachable while the exam is open.
   Additive only: it reads the form portal.js already renders and clicks the
   real submit button, so validation and submission behave exactly as before. */
(function () {
  if (window.__examHud) return;
  window.__examHud = true;
  var player = null;
  var stick = null, form = null, fields = [], total = 0;

  function t(ar, en) { return document.documentElement.lang === 'en' ? en : ar; }

  function answered() {
    var n = 0;
    for (var i = 0; i < fields.length; i++) if (fields[i].querySelector('input:checked')) n++;
    return n;
  }

  function sync() {
    if (!form) return;
    var a = answered();
    var count = form.querySelector('.exam-hud-count');
    var pct = form.querySelector('.exam-hud-pct');
    var fill = form.querySelector('.exam-hud-track > i');
    if (count) count.textContent = t('سؤال ' + Math.min(a + 1, total) + ' من ' + total, 'Question ' + Math.min(a + 1, total) + ' of ' + total);
    if (pct) pct.textContent = a + ' / ' + total;
    if (fill) fill.style.width = (total ? Math.round(a / total * 100) : 0) + '%';
    if (stick) {
      var b = stick.querySelector('button');
      if (b) b.setAttribute('aria-label', t('تسليم الامتحان، ' + a + ' من ' + total + ' محلول', 'Submit exam, ' + a + ' of ' + total + ' answered'));
    }
    onScroll();
  }

  function onScroll() {
    if (!stick || !form || !player) return;
    /* الظهور بيتحدد من إن الفورم نفسه مرسوم على الشاشة، مش من hidden لوحدها:
       لو اللاعب متخفي بـCSS والزرار العايم فضل ظاهر، بيغطي جدول الامتحانات. */
    var style = window.getComputedStyle ? window.getComputedStyle(player) : null;
    var visible = !player.hidden
      && (!style || style.display !== 'none')
      && player.getClientRects().length > 0
      && form.getClientRects().length > 0;
    var show = visible;
    var controls = form.querySelector('.exam-controls');
    if (show && controls) {
      var r = controls.getBoundingClientRect();
      if (r.top < window.innerHeight - 16 && r.bottom > 0) show = false;
    }
    stick.classList.toggle('on', show);
    /* بنحجز مساحة الزرار العايم عشان ما يغطّيش آخر سؤال أو زرار الإلغاء. */
    if (document.body) document.body.classList.toggle('exam-hud-open', show);
  }

  function build(f) {
    if (f.dataset.examHud) return;
    f.dataset.examHud = '1';
    form = f;
    fields = [].slice.call(f.querySelectorAll('.exam-question'));
    total = fields.length;
    if (!total) return;
    var hud = document.createElement('div');
    hud.className = 'exam-hud';
    hud.innerHTML = '<div class="exam-hud-top"><span class="exam-hud-count"></span><span class="exam-hud-pct"></span></div><div class="exam-hud-track"><i></i></div>';
    f.insertBefore(hud, f.firstChild);
    var real = f.querySelector('.exam-controls .btn');
    stick = document.createElement('div');
    stick.className = 'exam-hud-submit';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn';
    btn.textContent = real ? real.textContent : t('تسليم الامتحان', 'Submit exam');
    btn.addEventListener('click', function () {
      if (real) real.click();
      else if (f.requestSubmit) f.requestSubmit();
    });
    stick.appendChild(btn);
    document.body.appendChild(stick);
    f.addEventListener('change', sync);
    f.addEventListener('input', sync);
    sync();
  }

  function scan() {
    if (!player) player = document.getElementById('exam-player');
    if (!player) return;
    var f = player.querySelector('form.exam-form');
    if (f) { if (f !== form) build(f); }
    else if (stick) { stick.remove(); stick = null; form = null; fields = []; total = 0; }
    onScroll();
  }

  if (window.MutationObserver) new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  setInterval(scan, 2000);
  scan();
})();
