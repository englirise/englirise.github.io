/* exam-marking.js - teacher side of the written (essay) exam layer.
   Admin only. Lists the written questions of every exam with the students'
   submitted answers and lets the teacher put or change a mark on each one
   (mark / marked_by / marked_at on exam_written_answers). It also lets an
   admin add written questions to an exam. Purely additive: it reads and
   writes only exam_written_questions and exam_written_answers (the model
   answers are read through written_model_answers, not from the table), and it never
   touches exam_questions, exam_answers, exam_results or submit_exam. */
(function () {
  "use strict";
  if (window.__examMarking) return;
  window.__examMarking = true;

  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var BLOCK_ID = "exam-marking-block";

  function en() { return document.documentElement.lang === "en"; }
  function T(ar, eng) { return en() ? eng : ar; }

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }

  function api(path, init, expectedUid) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    if (expectedUid && s.uid !== expectedUid) return Promise.resolve({ data: null, error: "session_changed" });
    var opts = init || {};
    var headers = { apikey: KEY, Authorization: "Bearer " + s.token };
    if (opts.body) headers["Content-Type"] = "application/json";
    if (opts.prefer) headers.Prefer = opts.prefer;
    if (opts.range) headers.Range = opts.range;
    return fetch(URL + "/rest/v1/" + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body ? JSON.stringify(opts.body) : undefined
    }).then(function (r) {
      return r.text().then(function (txt) {
        var body = null;
        try { body = txt ? JSON.parse(txt) : null; } catch (e) { body = txt; }
        if (!r.ok) return { data: null, error: (body && body.message) || ("HTTP " + r.status) };
        return { data: body, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }

  /* النموذجين مش متاحين للقراءة من الجدول (صلاحية العمود مسحوبة)، فبنقراهم
     من الدالة اللي بتسمح للأدمن والمساعد صاحب صلاحية الامتحانات. */
  function rpc(name, args, expectedUid) {
    return api("rpc/" + name, { method: "POST", body: args || {} }, expectedUid);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function note(host, msg, bad) {
    var n = el("div", "em-note", msg);
    n.style.cssText = "margin:6px 0;font-size:13px;color:" + (bad ? "#b42318" : "#067647");
    host.appendChild(n);
    setTimeout(function () { if (n.parentNode) n.parentNode.removeChild(n); }, 6000);
  }

  function card(title) {
    var c = el("div", "em-card");
    c.style.cssText = "border:1px solid #e4e7ec;border-radius:12px;padding:12px 14px;margin:10px 0;background:#fff;color:#101828";
    var h = el("div", "em-card-title", title);
    h.style.cssText = "font-weight:700;margin-bottom:8px";
    c.appendChild(h);
    return c;
  }

  function mount() {
    /* أداة تصحيح المدرس: مالهاش لازمة في واجهة الطالب. بتظهر للأدمن بس. */
    if (window.__engIsAdmin !== true) return null;
    var b = document.getElementById(BLOCK_ID);
    if (b) return b;
    b = el("section", "exam-marking-wrap");
    b.id = BLOCK_ID;
    b.setAttribute("dir", en() ? "ltr" : "rtl");
    b.style.cssText = "margin:18px auto;max-width:920px;padding:0 14px";
    var head = el("h2", "em-head", T("التصحيح المقالي", "Written answers"));
    head.style.cssText = "font-size:19px;font-weight:800;margin:0 0 4px";
    b.appendChild(head);
    var sub = el("p", "em-sub", T("الأسئلة المقالية وإجابات الطلاب ودرجاتها. الدرجة المقترحة ليست نهائية حتى تعتمدها.", "Written questions, student answers and their marks. A suggested mark is not a grade until you accept it."));
    sub.style.cssText = "font-size:13px;color:#667085;margin:0 0 10px";
    b.appendChild(sub);
    /* teacher-only block; it belongs inside the exams tab, not under every view */
    var host = document.getElementById("pane-exams");
    if (!host) return null;
    host.appendChild(b);
    if (!document.getElementById("em-force-style")) {
      var css = document.createElement("style");
      css.id = "em-force-style";
      css.textContent = "#exam-marking-block, #exam-marking-block *{color:#101828 !important}" +
        "#exam-marking-block input,#exam-marking-block textarea{background:#fff !important;color:#101828 !important}" +
        "#exam-marking-block button{color:#fff !important}" +
        "#exam-marking-block .em-of,#exam-marking-block .em-state{color:#667085 !important}" +
        "#exam-marking-block > .em-head{color:#101828 !important}" +
        "#exam-marking-block > .em-sub{color:#667085 !important}";
      document.head.appendChild(css);
    }
    return b;
  }

  var state = { loading: false, done: false, admin: false };
  var authVersion = 0, lastUid = null;

  /* الصف بيتقرا من الكورس المفتوح (#c-<id>) عن طريق نفس القايمة اللي الصفحة
     حمّلتها أصلاً، فمفيش تخمين ومفيش قراية زيادة. */
  async function activeGrade() {
    try {
      var m = /#c-([0-9a-f-]{8,})/i.exec(location.hash || "");
      if (!m || !window.__coursesPrefetch) return "";
      var r = await window.__coursesPrefetch;
      var c = ((r && r.data) || []).filter(function (x) { return x.id === m[1]; })[0];
      return (c && c.grade) || "";
    } catch (e) { return ""; }
  }

  async function checkAdmin() {
    var s = session();
    if (!s) return false;
    var r = await api("admins?select=user_id&user_id=eq." + encodeURIComponent(s.uid));
    return !r.error && Array.isArray(r.data) && r.data.length > 0;
  }

  async function apiAll(path, expectedUid) {
    var rows = [];
    var pageSize = 500;
    for (var offset = 0; ; offset += pageSize) {
      var r = await api(path, { range: offset + "-" + (offset + pageSize - 1) }, expectedUid);
      if (r.error) return { data: null, error: r.error };
      var page = Array.isArray(r.data) ? r.data : [];
      rows = rows.concat(page);
      if (page.length < pageSize) break;
    }
    return { data: rows, error: null };
  }

  // Split large IN filters into small requests to avoid URL-length limits.
  async function apiAllByIds(table, select, field, ids, suffix, expectedUid) {
    var all = [];
    var batchSize = 100;
    for (var i = 0; i < ids.length; i += batchSize) {
      var batch = ids.slice(i, i + batchSize);
      var filter = batch.map(encodeURIComponent).join(",");
      var path = table + "?select=" + select + "&" + field + "=in.(" + filter + ")" + (suffix || "");
      var result = await apiAll(path, expectedUid);
      if (result.error) return result;
      all = all.concat(result.data || []);
    }
    return { data: all, error: null };
  }

  async function loadAll(expectedUid) {
    var qs = await apiAll("exam_written_questions?select=id,exam_id,position,question,max_mark,keywords&order=exam_id.asc,position.asc,id.asc", expectedUid);
    if (qs.error) return { error: qs.error };
    var questions = qs.data || [];
    if (!questions.length) return { questions: [], exams: {}, answers: {}, names: {} };
    var examIds = [];
    questions.forEach(function (q) { if (examIds.indexOf(q.exam_id) < 0) examIds.push(q.exam_id); });
    var ex = await apiAllByIds("exams", "id,title", "id", examIds, "", expectedUid);
    if (ex.error) return { error: ex.error };
    var exams = {};
    (ex.data || []).forEach(function (e) { exams[e.id] = e.title; });
    var models = {};
    for (var mi = 0; mi < examIds.length; mi++) {
      var mr = await rpc("written_model_answers", { p_exam_id: examIds[mi] }, expectedUid);
      if (!mr.error && Array.isArray(mr.data)) {
        mr.data.forEach(function (m) { if (m && m.id) models[m.id] = m; });
      }
    }
    questions.forEach(function (q) {
      var m = models[q.id];
      if (m) { q.model_answer_1 = m.model_answer_1; q.model_answer_2 = m.model_answer_2; }
    });
    var qIds = questions.map(function (q) { return q.id; });
    var an = await apiAllByIds("exam_written_answers", "id,question_id,user_id,answer_text,submitted_at,mark,matched_keywords,auto_mark,mark_source", "question_id", qIds, "&order=submitted_at.asc,id.asc", expectedUid);
    if (an.error) return { error: an.error };
    var answers = {};
    var uids = [];
    (an.data || []).forEach(function (a) {
      (answers[a.question_id] = answers[a.question_id] || []).push(a);
      if (uids.indexOf(a.user_id) < 0) uids.push(a.user_id);
    });
    var names = {};
    if (uids.length) {
      var pr = await apiAllByIds("profiles", "id,full_name", "id", uids, "", expectedUid);
      if (pr.error) return { error: pr.error };
      (pr.data || []).forEach(function (p) { names[p.id] = p.full_name || ""; });
    }
    return { questions: questions, exams: exams, answers: answers, names: names };
  }

  /* نفس منطق الطالب بالظبط: مقارنة كلمة بكلمة، مش حساسة لحالة الحروف. */
  function kwNormalize(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[^\p{L}\p{N}\s'-]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function kwList(keywords) {
    if (!Array.isArray(keywords)) return [];
    return keywords.map(function (k) { return String(k || "").trim(); }).filter(Boolean);
  }
  /* الكلمة العربية بتيجي ملزوقة فيها الواو أو "ال": «والتلوث» هي «التلوث».
     عشان كده بنقارن كلمة بكلمة بعد ما نشيل السوابق، ومش بنقارن نص جوه نص. */
  function kwTokens(text) {
    return kwNormalize(text).split(" ").filter(Boolean);
  }
  function kwStripAr(token) {
    var t = String(token || "");
    t = t.replace(/^(و|ف)/, "");
    t = t.replace(/^(ال|بال|كال|فال|وال|لل)/, "");
    return t;
  }
  function kwSame(a, b) {
    if (a === b) return true;
    return kwStripAr(a) === kwStripAr(b);
  }
  function matchKeywords(text, keywords) {
    var tokens = kwTokens(text);
    var matched = [], missing = [];
    kwList(keywords).forEach(function (k) {
      var needle = kwTokens(k);
      if (!needle.length) return;
      var found = false;
      for (var i = 0; i + needle.length <= tokens.length && !found; i++) {
        var ok = true;
        for (var j = 0; j < needle.length; j++) {
          if (!kwSame(tokens[i + j], needle[j])) { ok = false; break; }
        }
        found = ok;
      }
      (found ? matched : missing).push(k);
    });
    return { matched: matched, missing: missing };
  }
  function suggestedMark(matchedCount, total, maxMark) {
    if (!total) return null;
    var max = Number(maxMark) || 0;
    if (max <= 0) return null;
    return Math.round((matchedCount / total) * max);
  }

  function markRow(answer, question, names, host, isCurrent, expectedUid) {
    var row = el("div", "em-answer");
    row.style.cssText = "border-top:1px solid #f2f4f7;padding:8px 0";
    var who = names[answer.user_id] || (T("طالب", "Student") + " · " + String(answer.user_id).slice(0, 8));
    var head = el("div", "em-who", who);
    head.style.cssText = "font-weight:600;font-size:14px";
    row.appendChild(head);
    var txt = el("div", "em-text", answer.answer_text || "");
    txt.style.cssText = "white-space:pre-wrap;font-size:14px;margin:4px 0 6px;color:#344054";
    row.appendChild(txt);

    /* الكلمات المفتاحية: اللي الطالب استخدمه وده اللي ناقص، مع درجة مقترحة
       المدرس يقدر يعتمدها بضغطة أو يكتب درجة تانية بنفسه. */
    var qKw = kwList(question.keywords);
    var kwRow = el("div", "em-kw");
    kwRow.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 8px";
    var autoMark = null;
    if (qKw.length) {
      var res = matchKeywords(answer.answer_text, qKw);
      autoMark = suggestedMark(res.matched.length, qKw.length, question.max_mark);
      var count = el("span", "", T("الكلمات: " + res.matched.length + "/" + qKw.length, "Key words: " + res.matched.length + "/" + qKw.length));
      count.style.cssText = "font-size:12px;font-weight:600;color:#344054";
      kwRow.appendChild(count);
      qKw.forEach(function (k) {
        var used = res.matched.indexOf(k) >= 0;
        var chip = el("span", "", (used ? "✓ " : "✗ ") + k);
        chip.style.cssText = "padding:1px 8px;border-radius:999px;font-size:12px;" +
          (used ? "background:#d1fadf;color:#05603a;border:1px solid #a6f4c5" : "background:#f2f4f7;color:#667085;border:1px solid #e4e7ec");
        kwRow.appendChild(chip);
      });
      row.appendChild(kwRow);
    }
    var line = el("div", "em-mark-line");
    line.style.cssText = "display:flex;gap:8px;align-items:center;flex-wrap:wrap";
    var inp = document.createElement("input");
    inp.type = "number"; inp.min = "0"; inp.max = String(question.max_mark || 10);
    inp.value = answer.mark === null || answer.mark === undefined ? "" : String(answer.mark);
    inp.style.cssText = "width:76px;padding:5px 7px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;color:#101828;background:#fff";
    inp.placeholder = T("الدرجة", "Mark");
    var of = el("span", "em-of", "/ " + (question.max_mark || 10));
    of.style.cssText = "font-size:13px;color:#667085";
    var btn = el("button", "em-save", T("اعتماد الدرجة", "Save mark"));
    btn.type = "button";
    btn.style.cssText = "padding:6px 12px;border:0;border-radius:8px;background:#175cd3;color:#fff;font-size:13px;font-weight:600;cursor:pointer";
    var st = el("span", "em-state", answer.mark === null || answer.mark === undefined ? T("بانتظار التصحيح", "awaiting a mark") : T("مصحّحة", "marked"));
    st.style.cssText = "font-size:12px;color:" + (answer.mark === null || answer.mark === undefined ? "#b54708" : "#067647");
    btn.addEventListener("click", async function () {
      if (isCurrent && !isCurrent()) return;
      var v = String(inp.value).trim();
      if (v === "" || isNaN(Number(v)) || Number(v) < 0 || Number(v) > Number(question.max_mark || 10)) {
        note(row, T("اكتب درجة بين 0 و", "Enter a mark between 0 and ") + (question.max_mark || 10), true);
        return;
      }
      btn.disabled = true;
      var s = session();
      if (!s || (expectedUid && s.uid !== expectedUid) || (isCurrent && !isCurrent())) { btn.disabled = false; return; }
      var r = await api("exam_written_answers?id=eq." + encodeURIComponent(answer.id), {
        method: "PATCH",
        body: { mark: Number(v), marked_by: s.uid, marked_at: new Date().toISOString(),
          mark_source: (autoMark !== null && Number(v) === Number(autoMark)) ? "auto" : "manual" },
        prefer: "return=representation"
      }, s.uid);
      if (isCurrent && !isCurrent()) return;
      btn.disabled = false;
      if (r.error) { note(row, r.error, true); return; }
      if (!Array.isArray(r.data) || !r.data.length) {
        note(row, T("لم يتم حفظ الدرجة. حدّث الصفحة وحاول مرة أخرى.", "The mark was not saved. Refresh and try again."), true);
        return;
      }
      answer.mark = Number(v);
      st.textContent = T("مصحّحة", "marked");
      st.style.color = "#067647";
      note(row, T("تم اعتماد الدرجة", "Mark saved") +
        (autoMark !== null && Number(v) === Number(autoMark) ? T(" (زي المقترح)", " (as suggested)") : ""));
    });
    line.appendChild(inp); line.appendChild(of);
    if (autoMark !== null) {
      var sugBtn = el("button", "em-suggest", T("استخدم المقترح (" + autoMark + ")", "Use suggested (" + autoMark + ")"));
      sugBtn.type = "button";
      /* اللوحة بتجبر كل الأزرار إن خطها أبيض، فالخلفية لازم تكون غامقة. */
      sugBtn.style.cssText = "padding:5px 10px;border:0;border-radius:8px;background:#175cd3;color:#fff;font-size:12px;font-weight:600;cursor:pointer";
      sugBtn.addEventListener("click", function () {
        inp.value = String(autoMark);
        inp.focus();
      });
      line.appendChild(sugBtn);
      var hint = el("span", "", T("مقترح من الكلمات", "suggested"));
      hint.style.cssText = "font-size:12px;color:#667085";
      line.appendChild(hint);
    }
    line.appendChild(btn); line.appendChild(st);
    row.appendChild(line);
    host.appendChild(row);
  }

  function addForm(examId, examTitle, host, rerender, nextPosition, isCurrent, expectedUid) {
    var c = card(T("إضافة سؤال مقالي إلى: ", "Add a written question to: ") + (examTitle || examId));
    var ta = document.createElement("textarea");
    ta.rows = 2;
    ta.placeholder = T("نص السؤال", "Question text");
    ta.style.cssText = "width:100%;padding:8px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;font-family:inherit;color:#101828;background:#fff";
    var line = el("div", "em-add-line");
    line.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:8px;flex-wrap:wrap";
    var mk = document.createElement("input");
    mk.type = "number"; mk.min = "1"; mk.value = "10";
    mk.style.cssText = "width:76px;padding:5px 7px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;color:#101828;background:#fff";
    var kw = document.createElement("input");
    kw.type = "text";
    kw.placeholder = T("الكلمات المفتاحية بينهم فاصلة (اختياري)", "Key words, comma separated (optional)");
    kw.style.cssText = "flex:1 1 220px;min-width:180px;padding:5px 7px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;color:#101828;background:#fff";
    var ma1 = document.createElement("textarea");
    ma1.rows = 3;
    ma1.placeholder = T("نموذج الإجابة الأول (اختياري) — الطالب بيشوفه في صفحة النتيجة", "First model answer (optional) — the student sees it on the result page");
    ma1.style.cssText = "width:100%;box-sizing:border-box;padding:6px 8px;border:1px solid #d0d5dd;border-radius:8px;font-size:14px;color:#101828;background:#fff;margin-top:6px";
    var ma2 = document.createElement("textarea");
    ma2.rows = 3;
    ma2.placeholder = T("نموذج الإجابة الثاني (اختياري)", "Second model answer (optional)");
    ma2.style.cssText = ma1.style.cssText;
    var btn = el("button", "em-add", T("إضافة السؤال", "Add question"));
    btn.type = "button";
    btn.style.cssText = "padding:6px 12px;border:0;border-radius:8px;background:#067647;color:#fff;font-size:13px;font-weight:600;cursor:pointer";
    btn.addEventListener("click", async function () {
      if (isCurrent && !isCurrent()) return;
      var q = String(ta.value || "").trim();
      if (!q) { note(c, T("اكتب نص السؤال", "Write the question first"), true); return; }
      var maxMark = Number(mk.value);
      if (!isFinite(maxMark) || maxMark < 1) { note(c, T("الدرجة النهائية لازم تكون 1 أو أكتر.", "The maximum mark must be at least 1."), true); return; }
      btn.disabled = true;
      if (isCurrent && !isCurrent()) { btn.disabled = false; return; }
      var addSession = session();
      if (!addSession || (expectedUid && addSession.uid !== expectedUid) || (isCurrent && !isCurrent())) { btn.disabled = false; return; }
      var r = await api("exam_written_questions?select=id,position,question,max_mark,keywords", {
        method: "POST",
        body: {
          exam_id: examId, question: q, max_mark: maxMark, position: nextPosition || 1,
          keywords: kw.value.split(/[,\u060C]/).map(function (x) { return x.trim(); }).filter(Boolean),
          model_answer_1: String(ma1.value || "").trim() || null,
          model_answer_2: String(ma2.value || "").trim() || null
        },
        prefer: "return=representation"
      }, addSession.uid);
      if (isCurrent && !isCurrent()) return;
      btn.disabled = false;
      if (r.error) { note(c, r.error, true); return; }
      if (!Array.isArray(r.data) || !r.data.length || !r.data[0].id) {
        note(c, T("لم يتم تأكيد إضافة السؤال. حدّث الصفحة وتأكد قبل إعادة المحاولة.", "The question insertion was not confirmed. Refresh and check before retrying."), true);
        return;
      }
      ta.value = ""; ma1.value = ""; ma2.value = "";
      note(c, T("تمت إضافة السؤال", "Question added"));
      if (rerender) rerender();
    });
    line.appendChild(mk); line.appendChild(kw); line.appendChild(btn);
    c.appendChild(ta); c.appendChild(line);
    c.appendChild(ma1); c.appendChild(ma2);
    host.appendChild(c);
  }

  async function render() {
    if (state.loading) return;
    var s = session();
    if (!s) return;
    if (!state.admin) return;
    state.loading = true;
    var renderVersion = authVersion, renderUid = s.uid;
    function current() {
      var now = session();
      return renderVersion === authVersion && !!now && now.uid === renderUid;
    }
    function finish() { if (renderVersion === authVersion) state.loading = false; }
    var b = mount();
    /* المكوّن بيتحط جوه تبويب الامتحانات بس. لو التبويب مش موجود، منرسمش
       حاجة ونرجع بهدوء بدل ما نرمي استثناء يوقف باقي الصفحة. */
    if (!b) { finish(); return; }
    var data = null;
    try {
      data = await loadAll(renderUid);
    } catch (e) {
      finish();
      var eb = b.querySelector(".em-body");
      if (!eb) { eb = el("div", "em-body"); b.appendChild(eb); }
      note(eb, "loadAll failed: " + (e && (e.message || e)), true);
      return;
    }
    if (!current()) { finish(); return; }
    window.__emDbg = { q: (data.questions || []).length, ex: Object.keys(data.exams || {}).length, ans: Object.keys(data.answers || {}).length, err: data.error || null };
    var old = b.querySelector(".em-body");
    if (old) old.parentNode.removeChild(old);
    var body = el("div", "em-body");
    b.appendChild(body);
    if (data.error) { note(body, data.error, true); finish(); return; }
    var exams = data.exams || {};
    var byExam = {};
    (data.questions || []).forEach(function (q) { (byExam[q.exam_id] = byExam[q.exam_id] || []).push(q); });
    var examIds = Object.keys(byExam);
    if (!examIds.length) {
      var empty = el("div", "em-empty", T("لا توجد أسئلة مقالية بعد. أضف سؤالاً من exams أدناه.", "No written questions yet. Add one to an exam below."));
      empty.style.cssText = "font-size:14px;color:#667085;margin:6px 0 12px";
      body.appendChild(empty);
    }
    examIds.forEach(function (examId) {
      var c = card(exams[examId] || T("امتحان", "Exam") + " · " + String(examId).slice(0, 8));
      byExam[examId].forEach(function (q) {
        var qh = el("div", "em-q", q.question);
        qh.style.cssText = "font-weight:600;font-size:14px;margin:6px 0 2px";
        c.appendChild(qh);
        /* كلمات السؤال ظاهرة جنبه، وبتتعدّل من هنا لو السؤال قديم. */
        var kwLine = el("div", "em-qkw");
        kwLine.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 4px";
        var kwNow = kwList(q.keywords);
        var kwSpan = el("span", "", kwNow.length ? kwNow.join(" · ") : T("مفيش كلمات مفتاحية", "no key words"));
        kwSpan.style.cssText = "font-size:12px;color:#667085";
        var kwEdit = el("button", "", T("تعديل الكلمات", "edit key words"));
        kwEdit.type = "button";
        kwEdit.style.cssText = "padding:2px 8px;border:1px solid #d0d5dd;border-radius:8px;background:#fff;color:#175cd3;font-size:12px;cursor:pointer";
        kwEdit.addEventListener("click", function () {
          var box = document.createElement("input");
          box.type = "text";
          box.value = kwNow.join(", ");
          box.style.cssText = "flex:1 1 200px;padding:4px 7px;border:1px solid #d0d5dd;border-radius:8px;font-size:13px;color:#101828;background:#fff";
          var saveKw = el("button", "", T("حفظ", "save"));
          saveKw.type = "button";
          saveKw.style.cssText = "padding:4px 10px;border:0;border-radius:8px;background:#175cd3;color:#fff;font-size:12px;font-weight:600;cursor:pointer";
          saveKw.addEventListener("click", async function () {
            if (current && !current()) return;
            var ss = session();
            if (!ss) return;
            saveKw.disabled = true;
            var arr = box.value.split(/[,\u060C]/).map(function (x) { return x.trim(); }).filter(Boolean);
            var r = await api("exam_written_questions?id=eq." + encodeURIComponent(q.id) + "&select=id,keywords", {
              method: "PATCH", body: { keywords: arr }, prefer: "return=representation"
            }, ss.uid);
            saveKw.disabled = false;
            if (r.error) { note(c, r.error, true); return; }
            q.keywords = arr;
            kwNow = arr;
            kwSpan.textContent = arr.length ? arr.join(" · ") : T("مفيش كلمات مفتاحية", "no key words");
            box.remove(); saveKw.remove();
            note(c, T("تم حفظ الكلمات — الدرجات المقترحة بتتحسب من جديد لما الصفحة تتحدّث.", "Key words saved — suggested marks refresh when the page reloads."));
          });
          kwLine.appendChild(box); kwLine.appendChild(saveKw);
        });
        kwLine.appendChild(kwSpan); kwLine.appendChild(kwEdit);
        c.appendChild(kwLine);

        /* النموذجين: المدرس بيكتبهم من هنا، والطالب بيفتحهم من صفحة النتيجة. */
        var maLine = el("div", "em-qma");
        maLine.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 4px";
        var hasModel = !!((q.model_answer_1 || "").trim() || (q.model_answer_2 || "").trim());
        var maSpan = el("span", "", hasModel ? T("فيه نماذج إجابة", "model answers set") : T("مفيش نماذج إجابة", "no model answers"));
        maSpan.style.cssText = "font-size:12px;color:#667085";
        var maEdit = el("button", "", T("تعديل النموذجين", "edit model answers"));
        maEdit.type = "button";
        maEdit.style.cssText = "padding:2px 8px;border:1px solid #d0d5dd;border-radius:8px;background:#fff;color:#175cd3;font-size:12px;cursor:pointer";
        maEdit.addEventListener("click", function () {
          if (maLine.querySelector("textarea")) return;
          var t1 = document.createElement("textarea");
          t1.rows = 3; t1.value = q.model_answer_1 || "";
          t1.placeholder = T("نموذج الإجابة الأول", "First model answer");
          t1.style.cssText = "flex:1 1 100%;box-sizing:border-box;padding:6px 8px;border:1px solid #d0d5dd;border-radius:8px;font-size:13px;color:#101828;background:#fff";
          var t2 = document.createElement("textarea");
          t2.rows = 3; t2.value = q.model_answer_2 || "";
          t2.placeholder = T("نموذج الإجابة الثاني", "Second model answer");
          t2.style.cssText = t1.style.cssText;
          var saveMa = el("button", "", T("حفظ النماذج", "save model answers"));
          saveMa.type = "button";
          saveMa.style.cssText = "padding:4px 10px;border:0;border-radius:8px;background:#175cd3;color:#fff;font-size:12px;font-weight:600;cursor:pointer";
          saveMa.addEventListener("click", async function () {
            if (current && !current()) return;
            var ss2 = session();
            if (!ss2) return;
            saveMa.disabled = true;
            var r = await api("exam_written_questions?id=eq." + encodeURIComponent(q.id) + "&select=id", {
              method: "PATCH",
              body: {
                model_answer_1: String(t1.value || "").trim() || null,
                model_answer_2: String(t2.value || "").trim() || null
              },
              prefer: "return=representation"
            }, ss2.uid);
            saveMa.disabled = false;
            if (r.error) { note(c, r.error, true); return; }
            q.model_answer_1 = String(t1.value || "").trim() || null;
            q.model_answer_2 = String(t2.value || "").trim() || null;
            hasModel = !!((q.model_answer_1 || "") || (q.model_answer_2 || ""));
            maSpan.textContent = hasModel ? T("فيه نماذج إجابة", "model answers set") : T("مفيش نماذج إجابة", "no model answers");
            t1.remove(); t2.remove(); saveMa.remove();
            note(c, T("تم حفظ النموذجين — الطالب بيشوفهم في صفحة النتيجة بعد ما يسلّم الامتحان.", "Model answers saved — the student sees them on the result page after submitting."));
          });
          maLine.appendChild(t1); maLine.appendChild(t2); maLine.appendChild(saveMa);
        });
        maLine.appendChild(maSpan); maLine.appendChild(maEdit);
        c.appendChild(maLine);
        var list = (data.answers || {})[q.id] || [];
        if (!list.length) {
          var none = el("div", "em-none", T("لا إجابات بعد", "No answers yet"));
          none.style.cssText = "font-size:13px;color:#98a2b3";
          c.appendChild(none);
        }
        list.forEach(function (a) { markRow(a, q, data.names || {}, c, current, renderUid); });
      });
      body.appendChild(c);
    });
    /* امتحانات الصف المفتوح بس. لو معرفناش الصف، بنسيبها زي ما كانت. */
    var g = await activeGrade();
    if (!current()) { finish(); return; }
    var exQ = "exams?select=id,title&order=created_at.desc&limit=30" + (g ? "&grade=eq." + encodeURIComponent(g) : "");
    var ex = await api(exQ, null, renderUid);
    if (!current()) { finish(); return; }
    if (ex.error) note(body, T("تعذر تحميل قائمة الامتحانات لإضافة الأسئلة: ", "Could not load exams for adding questions: ") + ex.error, true);
    (ex.data || []).forEach(function (e) {
      var existing = byExam[e.id] || [];
      var nextPosition = existing.reduce(function (max, q) {
        return Math.max(max, Number(q.position) || 0);
      }, 0) + 1;
      addForm(e.id, e.title, body, render, nextPosition, current, renderUid);
    });
    state.done = true;
    finish();
  }

  function syncAccount() {
    var s = session();
    var uid = s ? s.uid : null;
    if (uid === lastUid) return s;
    lastUid = uid;
    authVersion++;
    state.loading = false;
    state.done = false;
    state.admin = false;
    var old = document.getElementById(BLOCK_ID);
    if (old) old.remove();
    return s;
  }

  async function boot() {
    var s = syncAccount();
    if (state.loading) return;
    if (!s) return;
    if (!state.admin) {
      var checkVersion = authVersion, checkUid = s.uid;
      var ok = await checkAdmin();
      var currentSession = session();
      if (checkVersion !== authVersion || !currentSession || currentSession.uid !== checkUid) return;
      if (!ok) return;
      state.admin = true;
    }
    if (state.done) return;
    try { await render(); } catch (e) { state.loading = false; }
  }

  /* الشاشة دي مكانها تبويب «الامتحانات» في لوحة التحكم؛ بنعرض boot عشان
     الشاشة تناديها أول ما تعمل الحاوية بتاعتها. */
  window.__examMarkingBoot = boot;

  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { setTimeout(boot, 0); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  /* Was setInterval(boot, 1500) for up to 200 rounds (five minutes). boot() itself
     returns at once when state.done, so a DOM change is enough to drive it. */
  var bootRuns = 0;
  function safeBoot() {
    if (state.done) return;
    if (bootRuns > 10) return;
    bootRuns++;
    boot();
  }
  if (window.engOnChange) window.engOnChange(safeBoot); else safeBoot();
})();
