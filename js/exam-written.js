/* exam-written.js - written (essay) answers for exams.
   A separate layer beside the multiple-choice exam: the questions live in
   exam_written_questions, the student's answers in exam_written_answers, and
   the teacher's mark on that row. Nothing here touches exam_questions,
   exam_answers, exam_results or submit_exam, so a multiple-choice exam scores
   exactly as it did before. A written answer is never scored automatically:
   it shows "in correction" until the teacher puts a mark on it. */
(function () {
  "use strict";
  if (window.__examWritten) return;
  window.__examWritten = true;

  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var BLOCK_ID = "exam-written-block";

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

  // Read every matching row in small pages; PostgREST may cap a single response.
  function apiAll(path, pageSize) {
    var size = pageSize || 500;
    var rows = [];
    function page(offset) {
      var separator = path.indexOf("?") >= 0 ? "&" : "?";
      return api(path + separator + "limit=" + size + "&offset=" + offset).then(function (r) {
        if (r.error) throw new Error(r.error);
        var batch = Array.isArray(r.data) ? r.data : [];
        rows = rows.concat(batch);
        if (batch.length === size) return page(offset + size);
        return rows;
      });
    }
    return page(0);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  /* كلمات مفتاحية: بنقارن كلمة بكلمة مش substring، عشان "art" ما تتحسبش
     جوه "article". المقارنة مش حساسة لحالة الحروف، وبتشيل علامات الترقيم. */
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

  function block() {
    var b = document.getElementById(BLOCK_ID);
    if (b) return b;
    var list = document.getElementById("exam-list");
    if (!list || !list.parentNode) return null;
    b = el("div", "exam-written-wrap");
    b.id = BLOCK_ID;
    b.setAttribute("dir", en() ? "ltr" : "rtl");
    b.style.cssText = "margin:14px 0;display:block";
    list.parentNode.insertBefore(b, list.nextSibling);
    return b;
  }

  var state = { loading: false, done: false, requestId: 0 };
  var lastUid = null;

  function render() {
    var s = session();
    var host = block();
    if (!host) return;
    if (!s) { host.textContent = ""; return; }
    if (state.loading) return;
    var requestId = ++state.requestId;
    var renderUid = s.uid;
    state.loading = true;
    api("profiles?select=grade&id=eq." + encodeURIComponent(s.uid))
      .then(function (prof) {
        if (prof.error) throw new Error(prof.error);
        var grade = prof.data && prof.data[0] && prof.data[0].grade;
        if (!grade) return null;
        return api("exams?select=id,title,opens_at,closes_at&published=eq.true&grade=eq." + encodeURIComponent(grade) + "&order=position.asc,id.asc")
          .then(function (ex) {
            if (ex.error) throw new Error(ex.error);
            return { grade: grade, exams: ex.data || [] };
          });
      })
      .then(function (ctx) {
        var current = session();
        if (requestId !== state.requestId || !current || current.uid !== renderUid) return null;
        if (!ctx || !ctx.exams.length) { host.textContent = ""; state.loading = false; state.done = true; return null; }
        var ids = ctx.exams.map(function (e) { return e.id; }).join(",");
        return apiAll("exam_written_questions?select=id,exam_id,position,question,max_mark,keywords&exam_id=in.(" + ids + ")&order=position.asc,id.asc", 500)
          .then(function (questions) {
            return apiAll("exam_written_answers?select=question_id,answer_text,mark,submitted_at,matched_keywords,auto_mark&user_id=eq." + encodeURIComponent(s.uid) + "&order=question_id.asc", 500)
              .then(function (answers) { return { exams: ctx.exams, questions: questions, answers: answers }; });
          });
      })
      .then(function (data) {
        // Ignore an older student's response if the account changed while requests were in flight.
        var current = session();
        if (requestId !== state.requestId || !current || current.uid !== renderUid) return;
        state.loading = false;
        state.done = true;
        if (!data || !data.questions.length) { host.textContent = ""; return; }
        paint(host, data);
      })
      .catch(function (err) {
        var current = session();
        if (requestId !== state.requestId || !current || current.uid !== renderUid) return;
        state.loading = false;
        state.done = false;
        host.textContent = "";
        var msg = el("p", "auth-message", T("تعذر تحميل الأسئلة المقالية. تأكد من اتصال الإنترنت ثم حدّث الصفحة.", "Could not load written questions. Check your connection and refresh the page."));
        msg.setAttribute("role", "alert");
        host.appendChild(msg);
      });
  }

  function paint(host, data) {
    host.textContent = "";
    var byExam = {};
    data.questions.forEach(function (q) { (byExam[q.exam_id] = byExam[q.exam_id] || []).push(q); });
    var answerOf = {};
    data.answers.forEach(function (a) { answerOf[a.question_id] = a; });
    var now = Date.now();
    data.exams.forEach(function (exam) {
      var qs = byExam[exam.id];
      if (!qs || !qs.length) return;
      var notOpen = exam.opens_at && new Date(exam.opens_at).getTime() > now;
      var closed = !!notOpen || !!(exam.closes_at && new Date(exam.closes_at).getTime() < now);
      var card = el("article", "exam-card");
      card.style.cssText = "display:block;margin:10px 0";
      card.appendChild(el("h5", "", exam.title));
      card.appendChild(el("p", "exam-muted", T("أسئلة مقالية - بتتصحح من المدرس، ودرجتها منفصلة عن درجة الاختيار من متعدد.", "Written questions - marked by the teacher, with a mark separate from the multiple-choice score.")));
      var form = el("div", "exam-form");
      form.style.cssText = "display:block";
      var boxes = {};
      qs.forEach(function (q, i) {
        var wrap = el("div", "exam-question");
        wrap.style.cssText = "display:block;margin:10px 0";
        /* رقم السؤال عنصر لوحده باتجاه LTR، ونص السؤال معزول عن اتجاه الصفحة
           العربي عشان الجملة الإنجليزية ما تتقلبش (bidi). */
        var label = el("label", "", "");
        var qLine = el("span", "q-line", "");
        var qNum = el("b", "q-num", (i + 1) + ".");
        qNum.setAttribute("dir", "ltr");
        var qText = el("span", "q-txt", String(q.question || ""));
        qText.setAttribute("dir", "auto");
        qLine.appendChild(qNum);
        qLine.appendChild(document.createTextNode(" "));
        qLine.appendChild(qText);
        label.appendChild(qLine);
        label.style.cssText = "display:block;font-weight:600;margin-bottom:6px";
        var ta = document.createElement("textarea");
        ta.rows = 5;
        ta.style.cssText = "width:100%;box-sizing:border-box;border-radius:10px;padding:8px;font:inherit";
        var prev = answerOf[q.id];
        if (prev && prev.answer_text) ta.value = prev.answer_text;
        ta.disabled = !!closed || (prev && prev.mark !== null && prev.mark !== undefined);
        boxes[q.id] = ta;
        var note = el("p", "exam-muted", "");
        note.style.cssText = "margin:4px 0 0";
        if (prev && prev.mark !== null && prev.mark !== undefined) {
          note.textContent = T("درجتك: " + prev.mark + " من " + q.max_mark, "Your mark: " + prev.mark + " of " + q.max_mark);
        } else if (prev) {
          note.textContent = T("تم التسليم - في انتظار تصحيح المدرس.", "Submitted - waiting for the teacher to mark it.");
        } else if (notOpen) {
          note.textContent = T("الامتحان مفتحش.", "This exam has not opened yet.");
        } else if (closed) {
          note.textContent = T("الامتحان اتقفل.", "This exam is closed.");
        }
        /* صندوق الكلمات المفتاحية: بيتحدّث وانت بتكتب، وبيوضّح الدرجة المقترحة.
           الدرجة دي مش نهائية — المدرس هو اللي يعتمدها أو يعدّلها. */
        var kwBox = el("div", "exam-kw");
        kwBox.style.cssText = "margin:6px 0 0;font-size:13px;display:block";
        var qKeywords = kwList(q.keywords);
        function paintKw() {
          kwBox.textContent = "";
          if (!qKeywords.length) return;
          var res = matchKeywords(ta.value, qKeywords);
          var line = el("div", "", T("الكلمات المفتاحية: ", "Key words: ") + res.matched.length + " / " + qKeywords.length);
          line.style.cssText = "font-weight:600;margin-bottom:4px";
          kwBox.appendChild(line);
          var chips = el("div", "");
          chips.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
          qKeywords.forEach(function (k) {
            var used = res.matched.indexOf(k) >= 0;
            var chip = el("span", "", (used ? "✓ " : "") + k);
            chip.style.cssText = "padding:2px 9px;border-radius:999px;font-size:12px;" +
              (used ? "background:#d1fadf;color:#05603a;border:1px solid #a6f4c5" : "background:#f2f4f7;color:#667085;border:1px solid #e4e7ec");
            chips.appendChild(chip);
          });
          kwBox.appendChild(chips);
          /* الدرجة المقترحة مش بتظهر للطالب — الدرجة بتتحدد عند المدرس بس.
             الكلمات وشيبسها بتفضل، لأنها بتساعده يكتب وهو شايف اللي فاته. */
        }
        paintKw();
        var kwTimer = null;
        ta.addEventListener("input", function () {
          if (kwTimer) clearTimeout(kwTimer);
          kwTimer = setTimeout(paintKw, 220);
        });
        wrap.append(label, ta, kwBox, note);
        form.appendChild(wrap);
      });
      var status = el("p", "auth-message", "");
      status.setAttribute("role", "status");
      if (!closed) {
        var save = el("button", "btn", T("تسليم الإجابات المقالية", "Submit written answers"));
        save.type = "button";
        save.addEventListener("click", function () {
          var currentSession = session();
          if (!currentSession) {
            status.textContent = T("انتهت جلسة الدخول. سجّل دخولك تاني قبل التسليم.", "Your session expired. Sign in again before submitting.");
            return;
          }
          var rows = [];
          var kwByQ = {};
          qs.forEach(function (q) { kwByQ[q.id] = q; });
          for (var id in boxes) {
            var text = String(boxes[id].value || "").trim();
            if (!text) continue;
            var qq = kwByQ[id] || {};
            var kws = kwList(qq.keywords);
            var mm = matchKeywords(text, kws);
            rows.push({
              question_id: id, exam_id: exam.id, user_id: currentSession.uid,
              answer_text: text, submitted_at: new Date().toISOString(),
              matched_keywords: mm.matched,
              auto_mark: suggestedMark(mm.matched.length, kws.length, qq.max_mark)
            });
          }
          if (!rows.length) { status.textContent = T("اكتب إجابتك الأول.", "Write your answer first."); return; }
          save.disabled = true;
          status.textContent = T("جارٍ التسليم...", "Submitting...");
          api("exam_written_answers?on_conflict=question_id,user_id", {
            method: "POST", body: rows, prefer: "resolution=merge-duplicates,return=minimal"
          }, currentSession.uid).then(function (r) {
            var latestSession = session();
            if (!latestSession || latestSession.uid !== currentSession.uid) return;
            save.disabled = false;
            if (r.error) { status.textContent = T("تعذر التسليم: ", "Could not submit: ") + r.error; return; }
            status.textContent = T("تم التسليم. المدرس هيصحح ويحط الدرجة.", "Submitted. The teacher will mark it.");
            state.done = false;
            setTimeout(render, 1200);
          }).catch(function (err) {
            save.disabled = false;
            status.textContent = T("حصل خطأ في الاتصال. حاول التسليم مرة تانية.", "A connection error occurred. Please try submitting again.");
          });
        });
        form.appendChild(save);
      }
      form.appendChild(status);
      card.appendChild(form);
      host.appendChild(card);
    });
  }

  function boot() {
    var s = session();
    if (!s) return;
    if (lastUid === null) lastUid = s.uid;
    var list = document.getElementById("exam-list");
    if (!list) return;
    render();
    if (window.__examWrittenObs) return;
    var obs = new MutationObserver(function () { if (!state.loading) setTimeout(render, 400); });
    obs.observe(list.parentNode || list, { childList: true });
    window.__examWrittenObs = obs;
  }

  /* Signing out cleared the session but left this card on screen until a reload, so on a
     shared phone the next student could see the teacher's grading tools. Clear it as soon
     as the session disappears. */
  /* Was setInterval(..., 1200) for ever on the exam page. The session changing is
     an auth event, and the card appearing is a DOM change, so watch those. */
  function watchSession() {
    var current = session();
    var uid = current ? current.uid : null;
    if (uid !== lastUid) {
      lastUid = uid;
      // Invalidate pending reads and remove the previous account's answers immediately.
      state.requestId++;
      state.loading = false;
      state.done = false;
      var changed = document.getElementById(BLOCK_ID);
      if (changed) changed.textContent = "";
      if (current) render();
      return;
    }
    if (current) return;
    var stale = document.getElementById(BLOCK_ID);
    if (stale && stale.childNodes.length) { stale.textContent = ""; state.done = false; }
  }
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { setTimeout(watchSession, 0); });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) watchSession(); });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  // The exams pane fills in after sign-in: boot once it appears, not on a timer.
  var bootRuns = 0;
  function safeBoot() {
    if (state.done && document.getElementById(BLOCK_ID)) return;
    if (bootRuns > 10) return;
    bootRuns++;
    boot();
  }
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { setTimeout(safeBoot, 0); });
  }
  if (window.engOnChange) window.engOnChange(safeBoot); else safeBoot();
})();
