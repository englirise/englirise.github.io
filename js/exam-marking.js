/* exam-marking.js - teacher side of the written (essay) exam layer.
   Admin only. Lists the written questions of every exam with the students'
   submitted answers and lets the teacher put or change a mark on each one
   (mark / marked_by / marked_at on exam_written_answers). It also lets an
   admin add written questions to an exam. Purely additive: it reads and
   writes only exam_written_questions and exam_written_answers, and it never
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
        "#exam-marking-block > .em-head{color:#e8eef5 !important}" +
        "#exam-marking-block > .em-sub{color:#98a2b3 !important}";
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
    var qs = await apiAll("exam_written_questions?select=id,exam_id,position,question,max_mark&order=exam_id.asc,position.asc,id.asc", expectedUid);
    if (qs.error) return { error: qs.error };
    var questions = qs.data || [];
    if (!questions.length) return { questions: [], exams: {}, answers: {}, names: {} };
    var examIds = [];
    questions.forEach(function (q) { if (examIds.indexOf(q.exam_id) < 0) examIds.push(q.exam_id); });
    var ex = await apiAllByIds("exams", "id,title", "id", examIds, "", expectedUid);
    if (ex.error) return { error: ex.error };
    var exams = {};
    (ex.data || []).forEach(function (e) { exams[e.id] = e.title; });
    var qIds = questions.map(function (q) { return q.id; });
    var an = await apiAllByIds("exam_written_answers", "id,question_id,user_id,answer_text,submitted_at,mark", "question_id", qIds, "&order=submitted_at.asc,id.asc", expectedUid);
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
        body: { mark: Number(v), marked_by: s.uid, marked_at: new Date().toISOString() },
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
      note(row, T("تم اعتماد الدرجة", "Mark saved"));
    });
    line.appendChild(inp); line.appendChild(of); line.appendChild(btn); line.appendChild(st);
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
      var r = await api("exam_written_questions", {
        method: "POST",
        body: { exam_id: examId, question: q, max_mark: maxMark, position: nextPosition || 1 },
        prefer: "return=representation"
      }, addSession.uid);
      if (isCurrent && !isCurrent()) return;
      btn.disabled = false;
      if (r.error) { note(c, r.error, true); return; }
      if (!Array.isArray(r.data) || !r.data.length || !r.data[0].id) {
        note(c, T("لم يتم تأكيد إضافة السؤال. حدّث الصفحة وتأكد قبل إعادة المحاولة.", "The question insertion was not confirmed. Refresh and check before retrying."), true);
        return;
      }
      ta.value = "";
      note(c, T("تمت إضافة السؤال", "Question added"));
      if (rerender) rerender();
    });
    line.appendChild(mk); line.appendChild(btn);
    c.appendChild(ta); c.appendChild(line);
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
