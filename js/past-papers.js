/* Englirise: نماذج امتحانات السنين — auto-marked past papers.
   Student side: a list of real past-paper models (year + session), a timed run,
   instant auto-marking with a per-question review, and saved attempts.
   Teacher side: build a model from the question bank or paste it in one go.
   Works with the v2 tables (past_paper_sets / past_paper_attempts / grade_past_paper);
   if that migration has not run yet it falls back to grouping the old past_papers
   rows by year and marking in the browser. */
(function () {
  "use strict";
  if (window.__ppLoaded) return;
  window.__ppLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "pp-card";
  var ADMIN_CARD = "pp-admin-card";
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  var SESSIONS = { first: "دور أول", second: "دور تاني", mock: "نموذج استرشادي", other: "نموذج" };

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function isAdmin() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin) return !!window.EnglirisePerm.isAdmin(); } catch (e) {}
    return false;
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function btn(tx, fn, cls) {
    var b = el("button", cls || "", tx);
    b.type = "button";
    b.style.cssText = "font:inherit;font-size:.85rem;font-weight:700;background:var(--cyan);color:var(--onc,#04121C);border:0;border-radius:10px;padding:8px 16px;cursor:pointer";
    b.addEventListener("click", fn);
    return b;
  }
  function ghost(tx, fn) {
    var b = btn(tx, fn);
    b.style.background = "transparent";
    b.style.color = "inherit";
    b.style.border = "1px solid var(--edge)";
    return b;
  }
  function chip(tx) {
    var s = el("span", null, tx);
    s.style.cssText = "font-size:.72rem;border:1px solid var(--edge);border-radius:999px;padding:1px 9px;opacity:.85;white-space:nowrap";
    return s;
  }
  function pct(c, t) { return t ? Math.round(c * 100 / t) : 0; }
  /* أرقام في واجهة عربية: نعزلها عشان "32/40" ما تتعرضش مقلوبة. */
  function num(x) { return "\u2066" + x + "\u2069"; }
  function mmss(s) {
    s = Math.max(0, Math.round(s));
    return Math.floor(s / 60) + ":" + ("0" + (s % 60)).slice(-2);
  }
  function paperTitle(p) {
    var y = p.year ? String(p.year) : "";
    var s = p.session ? (SESSIONS[p.session] || p.session) : "";
    return [s, y].filter(Boolean).join(" ") || (p.title || "نموذج");
  }

  /* لو الإجابة 401/403 مفيش فايدة من المحاولة تاني. أي فشل تاني (نت واقف،
     timeout، 500) بياخد لحد 3 محاولات قبل ما الكارت يختفي. */
  var gone = false, tries = 0;
  function isAuthErr(e) {
    if (!e) return false;
    var s = e.status || e.statusCode;
    if (s === 401 || s === 403) return true;
    return /jwt|permission denied|row-level security|invalid api key|not signed in|unauthorized|forbidden/i
      .test(String(e.message || "") + " " + String(e.code || ""));
  }
  function drop(card, err) {
    if (!err || isAuthErr(err) || ++tries >= 3) gone = true;
    card.remove();
  }
  function missingTable(err) {
    var s = String((err && (err.code || "")) + " " + (err && err.message || ""));
    return /42P01|PGRST205|PGRST202|does not exist|schema cache|not find the table|not find the function/i.test(s);
  }

  var S = { client: null, admin: false, grade: null, v2: true, papers: [], attempts: {}, open: null };

  /* ---------- student: the list ---------- */
  function build(client, card) {
    S.client = client;
    S.admin = isAdmin();
    card.textContent = "";
    card.appendChild(el("b", "", "📄 نماذج امتحانات السنين"));
    var note = el("p", "muted", "نموذج كامل زي اللي في الامتحان. بتسلّم، بيتصحح لوحده في ثانية، وبتشوف كل سؤال غلط ليه.");
    note.style.cssText = "font-size:.85rem;margin:0";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px;margin-top:10px";
    card.appendChild(body);

    client.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      if (!u) { drop(card, { status: 401 }); return; }
      client.from("profiles").select("grade").eq("id", u.id).maybeSingle().then(function (p) {
        S.grade = (p && p.data && p.data.grade) || null;
        loadPapers(body, card);
      }, function () { loadPapers(body, card); });
    }, function () { drop(card, null); });
  }

  function loadPapers(body, card) {
    body.textContent = "";
    body.appendChild(el("p", "muted", "بنجهّز النماذج…"));
    S.client.from("past_paper_sets").select("id,grade,year,session,title,duration_minutes,published").order("year", { ascending: false }).limit(80).then(function (r) {
      if (r && r.error && missingTable(r.error)) { S.v2 = false; return loadLegacy(body, card); }
      if (r && r.error) { drop(card, r.error); return; }
      S.v2 = true;
      var rows = (r && r.data) || [];
      if (S.grade) rows = rows.filter(function (x) { return x.grade === S.grade; });
      S.papers = rows.map(function (x) {
        return { id: x.id, year: x.year, session: x.session, title: x.title, minutes: x.duration_minutes, v2: true };
      });
      loadAttempts(function () { renderList(body); });
    }, function () { drop(card, null); });
  }

  function loadLegacy(body, card) {
    S.client.from("past_papers").select("id,year,unit,question,options,correct_index").limit(2000).then(function (r) {
      if (r && r.error) { drop(card, r.error); return; }
      var rows = (r && r.data) || [];
      var byYear = {};
      rows.forEach(function (x) { (byYear[x.year] = byYear[x.year] || []).push(x); });
      S.papers = Object.keys(byYear).sort().reverse().map(function (y) {
        return { id: "legacy:" + y, year: Number(y), session: null, minutes: Math.round(byYear[y].length * 1.5), v2: false, rows: byYear[y] };
      });
      loadAttempts(function () { renderList(body); });
    }, function () { drop(card, null); });
  }

  function loadAttempts(done) {
    S.attempts = {};
    if (!S.v2) { done(); return; }
    S.client.from("past_paper_attempts").select("paper_set_id,correct,total,seconds,created_at").order("created_at", { ascending: false }).limit(300).then(function (r) {
      ((r && r.data) || []).forEach(function (a) {
        var k = a.paper_set_id;
        if (!S.attempts[k]) S.attempts[k] = { best: 0, bestTotal: a.total, count: 0, last: a.created_at };
        var t = S.attempts[k];
        t.count++;
        if (pct(a.correct, a.total) > pct(t.best, t.bestTotal)) { t.best = a.correct; t.bestTotal = a.total; }
      });
      done();
    }, function () { done(); });
  }

  function renderList(body) {
    body.textContent = "";
    if (!S.papers.length) {
      body.appendChild(el("p", "muted", S.admin ? "لسه مفيش نماذج. ابنِ أول نموذج من كارت المدرس تحت." : "لسه مفيش نماذج مرفوعة. المستر هيرفعها قريب."));
      return;
    }
    S.papers.forEach(function (p) {
      var row = el("div");
      row.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:10px 12px;display:grid;gap:6px";
      var top = el("div");
      top.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";
      var name = el("b", null, paperTitle(p));
      name.style.fontSize = ".95rem";
      top.appendChild(name);
      if (p.minutes) top.appendChild(chip(num(p.minutes) + " دقيقة"));
      var at = S.attempts[p.id];
      if (at && at.count) top.appendChild(chip("أحسن: " + num(at.best + "/" + at.bestTotal)));
      row.appendChild(top);
      var meta = el("div", "muted", at && at.count ? ("حلّيته " + num(at.count) + " مرة · آخر مرة " + shortDate(at.last)) : "لسه ما حلّتوش");
      meta.style.fontSize = ".78rem";
      row.appendChild(meta);
      var go = btn(at && at.count ? "حل تاني" : "ابدأ النموذج", function () { openPaper(body, p); });
      go.style.justifySelf = "start";
      row.appendChild(go);
      body.appendChild(row);
    });
  }
  function shortDate(iso) {
    try {
      var d = new Date(iso);
      return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" });
    } catch (e) { return ""; }
  }

  /* ---------- student: one paper, timed, auto-marked ---------- */
  function openPaper(body, p) {
    body.textContent = "";
    body.appendChild(el("p", "muted", "بنحمّل الأسئلة…"));
    var done = function (rows) {
      if (!rows.length) { body.textContent = ""; body.appendChild(el("p", "muted", "النموذج ده مفيهوش أسئلة لسه.")); return; }
      runPaper(body, p, rows);
    };
    if (!p.v2) { done(p.rows || []); return; }
    S.client.from("past_papers").select("id,position,question,options,correct_index,unit,explanation").eq("paper_set_id", p.id).order("position", { ascending: true }).limit(200).then(function (r) {
      if (r && r.error) { body.textContent = ""; body.appendChild(el("p", "muted", "مش قادرين نحمّل النموذج دلوقتي.")); return; }
      done((r && r.data) || []);
    }, function () { body.textContent = ""; body.appendChild(el("p", "muted", "مش قادرين نحمّل النموذج دلوقتي.")); });
  }

  function runPaper(body, p, rows) {
    body.textContent = "";
    var answers = {};
    var started = Date.now();
    var left = p.minutes ? p.minutes * 60 : null;
    var finished = false;

    var head = el("div");
    head.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;border-bottom:1px solid var(--edge);padding-bottom:8px";
    var hb = el("div");
    hb.appendChild(el("b", null, paperTitle(p)));
    var prog = el("div", "muted", "جاوبت " + num(0) + " من " + num(rows.length));
    prog.style.fontSize = ".78rem";
    hb.appendChild(prog);
    head.appendChild(hb);
    var timer = el("div", null, left != null ? mmss(left) : "");
    timer.dir = "ltr";
    timer.style.cssText = "font-weight:800;font-variant-numeric:tabular-nums;color:var(--cyan)";
    if (left != null) head.appendChild(timer);
    body.appendChild(head);

    var list = el("div");
    list.style.cssText = "display:grid;gap:12px;margin-top:10px";
    body.appendChild(list);

    rows.forEach(function (q, i) {
      var box = el("div");
      box.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:10px 12px;display:grid;gap:6px";
      var qt = el("div", null, (i + 1) + ". " + q.question);
      qt.dir = "auto";
      qt.style.cssText = "font-size:.92rem;line-height:1.7;text-align:start";
      box.appendChild(qt);
      var opts = el("div");
      opts.style.cssText = "display:grid;gap:6px";
      var buttons = [];
      (q.options || []).forEach(function (o, k) {
        var b = el("button", null, o);
        b.type = "button";
        b.textContent = o;
        b.dir = "auto";
        b.style.cssText = "font:inherit;font-size:.85rem;text-align:start;background:transparent;color:inherit;border:1px solid var(--edge);border-radius:9px;padding:7px 10px;cursor:pointer";
        b.addEventListener("click", function () {
          if (finished) return;
          answers[q.id] = k;
          buttons.forEach(function (x, j) {
            x.style.borderColor = j === k ? "var(--cyan)" : "var(--edge)";
            x.style.background = j === k ? "rgba(18,200,220,.12)" : "transparent";
          });
          prog.textContent = "جاوبت " + num(Object.keys(answers).length) + " من " + num(rows.length);
        });
        buttons.push(b);
        opts.appendChild(b);
      });
      box.appendChild(opts);
      list.appendChild(box);
    });

    var foot = el("div");
    foot.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:12px;border-top:1px solid var(--edge);padding-top:10px";
    var msg = el("span", "muted", "");
    msg.style.fontSize = ".78rem";
    var submit = btn("سلّم النموذج", function () { finish(false); });
    var cancel = ghost("رجوع", function () { if (!finished) { loadAttempts(function () { renderList(body); }); } });
    foot.appendChild(submit);
    foot.appendChild(cancel);
    foot.appendChild(msg);
    body.appendChild(foot);

    var tick = null;
    if (left != null) {
      var t0 = Date.now();
      tick = setInterval(function () {
        left = p.minutes * 60 - Math.round((Date.now() - t0) / 1000);
        timer.textContent = mmss(left);
        if (left <= 60) timer.style.color = "#f0a13a";
        if (left <= 0) finish(true);
      }, 1000);
    }

    function finish(auto) {
      if (finished) return;
      var answered = Object.keys(answers).length;
      if (!auto && answered < rows.length) {
        msg.textContent = "فاضل " + num(rows.length - answered) + " سؤال من غير إجابة. دوس تسليم تاني لو خلصت.";
        submit.textContent = "سلّم برضه";
        var once = submit.cloneNode(true);
        submit.parentNode.replaceChild(once, submit);
        submit = once;
        submit.addEventListener("click", function () { finish(true); });
        return;
      }
      finished = true;
      if (tick) clearInterval(tick);
      var seconds = Math.round((Date.now() - started) / 1000);
      submit.disabled = true;
      submit.textContent = "بنصحّح…";
      mark(p, rows, answers, seconds, body);
    }
  }

  function mark(p, rows, answers, seconds, body) {
    if (p.v2 && S.client.rpc) {
      S.client.rpc("grade_past_paper", { p_set: p.id, p_answers: answers, p_seconds: seconds }).then(function (r) {
        var d = r && r.data;
        if (d && d.ok) { showResult(body, p, rows, answers, seconds, d); return; }
        if (r && r.error && missingTable(r.error)) { S.v2 = false; return localMark(p, rows, answers, seconds, body); }
        localMark(p, rows, answers, seconds, body);
      }, function () { localMark(p, rows, answers, seconds, body); });
      return;
    }
    localMark(p, rows, answers, seconds, body);
  }

  function localMark(p, rows, answers, seconds, body) {
    var correct = 0, per = [];
    rows.forEach(function (q) {
      var chosen = answers[q.id];
      var ok = chosen === q.correct_index;
      if (ok) correct++;
      per.push({ id: q.id, chosen: chosen == null ? -1 : chosen, correct_index: q.correct_index, explanation: q.explanation || null, is_correct: ok });
    });
    if (p.v2) {
      S.client.from("past_paper_attempts").insert({ paper_set_id: p.id, correct: correct, total: rows.length, seconds: seconds, answers: answers }).then(function () {}, function () {});
    } else {
      S.client.from("mock_results").insert({ correct: correct, total: rows.length, seconds: seconds }).then(function () {}, function () {});
    }
    showResult(body, p, rows, answers, seconds, { correct: correct, total: rows.length, seconds: seconds, questions: per });
  }

  function showResult(body, p, rows, answers, seconds, d) {
    body.textContent = "";
    var byId = {};
    rows.forEach(function (q) { byId[q.id] = q; });
    var per = (d.questions || []).slice().sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
    if (!per.length) {
      per = rows.map(function (q, i) { return { id: q.id, position: i, chosen: answers[q.id] == null ? -1 : answers[q.id], correct_index: q.correct_index, explanation: q.explanation, is_correct: answers[q.id] === q.correct_index }; });
    }
    var score = pct(d.correct, d.total);

    var top = el("div");
    top.style.cssText = "border:1px solid var(--edge);border-radius:14px;padding:14px;display:grid;gap:4px;text-align:center;background:linear-gradient(180deg,rgba(18,200,220,.10),transparent)";
    var big = el("div", null, num(d.correct) + " / " + num(d.total));
    big.dir = "ltr";
    big.style.cssText = "font-size:2rem;font-weight:800;color:var(--cyan);font-variant-numeric:tabular-nums";
    top.appendChild(big);
    var line = el("div");
    line.style.cssText = "font-size:.9rem;display:flex;gap:6px;justify-content:center;flex-wrap:wrap;align-items:center";
    var pspan = el("span", null, score + "%");
    pspan.dir = "ltr";
    pspan.style.fontWeight = "700";
    line.appendChild(pspan);
    line.appendChild(el("span", null, "· " + (score >= 85 ? "ممتاز 👏" : score >= 70 ? "كويس، كمّل" : score >= 50 ? "محتاج مراجعة" : "راجع الدروس دي الأول")));
    top.appendChild(line);
    var sub = el("div", "muted", paperTitle(p) + " · وقتك " + num(mmss(d.seconds != null ? d.seconds : seconds)));
    sub.style.fontSize = ".78rem";
    top.appendChild(sub);
    body.appendChild(top);

    /* أضعف وحدة: بيقول له يذاكر إيه، مش بس درجته. */
    var unitStat = {};
    per.forEach(function (x) {
      var q = byId[x.id] || {};
      if (!q.unit) return;
      var u = unitStat[q.unit] = unitStat[q.unit] || { wrong: 0, total: 0 };
      u.total++;
      if (!x.is_correct) u.wrong++;
    });
    var worst = null;
    Object.keys(unitStat).forEach(function (u) {
      var s = unitStat[u];
      if (!worst || s.wrong / s.total > worst.wrong / worst.total) worst = { unit: u, wrong: s.wrong, total: s.total };
    });
    if (worst && worst.wrong) {
      var wt = el("p", null, "أكتر وحدة بتغلط فيها: وحدة " + num(worst.unit) + " (" + num(worst.wrong) + " غلط من " + num(worst.total) + ").");
      wt.style.cssText = "font-size:.85rem;margin:10px 0 0;color:#f0a13a";
      body.appendChild(wt);
    }

    var tools = el("div");
    tools.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;margin:10px 0";
    tools.appendChild(btn("حل تاني", function () { runPaper(body, p, rows); }));
    tools.appendChild(ghost("رجوع للنماذج", function () { loadAttempts(function () { renderList(body); }); }));
    body.appendChild(tools);

    var rev = el("div");
    rev.style.cssText = "display:grid;gap:8px";
    per.forEach(function (x, i) {
      var q = byId[x.id] || {};
      var box = el("div");
      box.style.cssText = "border:1px solid var(--edge);border-radius:10px;padding:9px 11px;display:grid;gap:4px;border-inline-start:3px solid " + (x.is_correct ? "#2e9e6b" : "#c0504d");
      var qq = el("div", null, (i + 1) + ". " + (q.question || ""));
      qq.dir = "auto";
      qq.style.fontSize = ".88rem";
      box.appendChild(qq);
      var opts = q.options || [];
      if (!x.is_correct) {
        var mine = el("div", null, x.chosen >= 0 && opts[x.chosen] != null ? "إجابتك: " + opts[x.chosen] : "سيبتها فاضية");
        mine.dir = "auto";
        mine.style.cssText = "font-size:.82rem;color:#d98b88";
        box.appendChild(mine);
      }
      if (opts[x.correct_index] != null) {
        var right = el("div", null, "الصح: " + opts[x.correct_index]);
        right.dir = "auto";
        right.style.cssText = "font-size:.82rem;color:#7fd0a6;font-weight:700";
        box.appendChild(right);
      }
      if (x.explanation) {
        var why = el("div", null, x.explanation);
        why.style.cssText = "font-size:.8rem;opacity:.8";
        box.appendChild(why);
      }
      rev.appendChild(box);
    });
    body.appendChild(rev);
    window.__ppLastResult = d;
  }

  /* ---------- teacher: build a model ---------- */
  function parseLines(txt) {
    var out = [];
    String(txt || "").split(/\r?\n/).forEach(function (line) {
      line = line.trim();
      if (!line) return;
      var unit = null;
      var um = line.match(/#\s*([1-6])\s*$/);
      if (um) { unit = Number(um[1]); line = line.replace(/#\s*[1-6]\s*$/, "").trim(); }
      var parts = line.split("|").map(function (s) { return s.trim(); }).filter(function (s) { return s.length; });
      if (parts.length < 3) return;
      var opts = [], ci = -1;
      parts.slice(1).forEach(function (p) {
        if (p.charAt(0) === "*") { ci = opts.length; opts.push(p.slice(1).trim()); }
        else opts.push(p);
      });
      if (ci < 0 || opts.length < 2 || opts.length > 6) return;
      out.push({ question: parts[0].slice(0, 1200), options: opts, correct_index: ci, unit: unit });
    });
    return out;
  }

  function buildAdmin(client, card) {
    card.textContent = "";
    card.appendChild(el("b", "", "📄 نماذج امتحانات السنين — إضافة نموذج"));
    var note = el("p", "muted", "نموذج كامل بيتصحح لوحده. الصق الأسئلة، سطر لكل سؤال، وبين كل جزء خط |. حط نجمة (*) قبل الاختيار الصح، ورقم الوحدة في آخر السطر كده: #3");
    note.style.cssText = "font-size:.8rem;margin:0";
    card.appendChild(note);
    var sample = el("div", null, "He ____ to school every day. | go | *goes | going | gone #1");
    sample.dir = "ltr";
    sample.style.cssText = "font-size:.76rem;opacity:.7;font-family:ui-monospace,monospace;background:rgba(18,200,220,.06);border:1px dashed var(--edge);border-radius:8px;padding:6px 8px;margin-top:4px";
    card.appendChild(sample);

    function row(label, node) {
      var w = el("label");
      w.style.cssText = "display:grid;gap:4px;font-size:.82rem";
      w.appendChild(el("span", null, label));
      node.style.cssText = (node.style.cssText || "") + ";font:inherit;padding:8px 10px;border-radius:9px;border:1px solid var(--edge);background:transparent;color:inherit;width:100%;box-sizing:border-box";
      w.appendChild(node);
      return w;
    }

    var form = el("div");
    form.style.cssText = "display:grid;gap:8px;margin-top:10px";

    var gsel = el("select");
    ["grade10", "grade11", "grade12"].forEach(function (g) {
      var o = el("option", null, GRADES[g]);
      o.value = g;
      gsel.appendChild(o);
    });
    var yin = el("input"); yin.type = "number"; yin.min = "2000"; yin.max = "2100"; yin.value = String(new Date().getFullYear() - 1);
    var ssel = el("select");
    Object.keys(SESSIONS).forEach(function (k) {
      var o = el("option", null, SESSIONS[k]);
      o.value = k;
      ssel.appendChild(o);
    });
    var din = el("input"); din.type = "number"; din.min = "5"; din.max = "300"; din.value = "60";

    form.appendChild(row("الصف", gsel));
    form.appendChild(row("السنة", yin));
    form.appendChild(row("الدور", ssel));
    form.appendChild(row("المدة بالدقايق", din));

    var bankCount = el("input"); bankCount.type = "number"; bankCount.min = "5"; bankCount.max = "60"; bankCount.value = "40";
    var bankBtn = ghost("املا من بنك الأسئلة", function () {
      msg.textContent = "بنجيب من البنك…";
      client.from("exam_question_bank").select("question,options,correct_index,unit,explanation").eq("grade", gsel.value).limit(300).then(function (r) {
        if (r && r.error) { msg.textContent = "مش قادرين نقرا البنك: " + r.error.message; return; }
        var rows = (r && r.data) || [];
        if (!rows.length) { msg.textContent = "بنك الأسئلة فاضي للصف ده. الصق الأسئلة بإيدك."; return; }
        rows = rows.sort(function () { return Math.random() - 0.5; }).slice(0, Math.max(5, Math.min(60, Number(bankCount.value) || 40)));
        paste.value = rows.map(function (q) {
          var opts = (q.options || []).map(function (o, i) { return (i === q.correct_index ? "*" : "") + o; });
          return q.question + " | " + opts.join(" | ") + (q.unit ? " #" + q.unit : "");
        }).join("\n");
        msg.textContent = "اتملت " + rows.length + " سؤال من البنك. راجعها وبعدين احفظ.";
      }, function () { msg.textContent = "مش قادرين نقرا البنك دلوقتي."; });
    });
    var bankRow = el("div");
    bankRow.style.cssText = "display:flex;gap:8px;align-items:end;flex-wrap:wrap";
    var bw = row("عدد الأسئلة من البنك", bankCount);
    bw.style.flex = "1 1 140px";
    bankRow.appendChild(bw);
    bankRow.appendChild(bankBtn);
    form.appendChild(bankRow);

    var paste = el("textarea");
    paste.rows = 7;
    paste.placeholder = "الصق الأسئلة هنا…";
    form.appendChild(row("الأسئلة", paste));

    var msg = el("p", "muted", "");
    msg.style.cssText = "font-size:.8rem;margin:0;min-height:1.2em";
    var save = btn("احفظ النموذج", function () { savePaper(); });
    save.style.justifySelf = "start";
    form.appendChild(save);
    form.appendChild(msg);
    card.appendChild(form);

    var list = el("div");
    list.style.cssText = "display:grid;gap:6px;margin-top:12px;border-top:1px dashed var(--edge);padding-top:10px";
    card.appendChild(list);

    function savePaper() {
      var qs = parseLines(paste.value);
      if (qs.length < 3) { msg.textContent = "محتاج 3 أسئلة على الأقل بالصيغة الصح: السؤال | اختيار | *الصح | اختيار"; return; }
      save.disabled = true;
      msg.textContent = "بنحفظ…";
      var head = {
        grade: gsel.value,
        year: Math.max(2000, Math.min(2100, Number(yin.value) || new Date().getFullYear() - 1)),
        session: ssel.value,
        title: null,
        duration_minutes: Math.max(5, Math.min(300, Number(din.value) || 60)),
        published: true
      };
      client.from("past_paper_sets").insert(head).select("id").single().then(function (r) {
        if (r && r.error) {
          save.disabled = false;
          msg.textContent = missingTable(r.error) ? "جدول النماذج مش موجود. لازم تشغيل migration النماذج الأول." : ("مش اتحفظ: " + r.error.message);
          return;
        }
        var setId = r.data && r.data.id;
        var rows = qs.map(function (q, i) {
          return {
            grade: head.grade, year: head.year, unit: q.unit, question: q.question,
            options: q.options, correct_index: q.correct_index, paper_set_id: setId, position: i + 1
          };
        });
        client.from("past_papers").insert(rows).then(function (r2) {
          save.disabled = false;
          if (r2 && r2.error) { msg.textContent = "النموذج اتعمل بس الأسئلة مانزلتش: " + r2.error.message; return; }
          msg.textContent = "اتحفظ: " + qs.length + " سؤال.";
          paste.value = "";
          loadSets();
        }, function () { save.disabled = false; msg.textContent = "الأسئلة مانزلتش. جرّب تاني."; });
      }, function () { save.disabled = false; msg.textContent = "مش اتحفظ. جرّب تاني."; });
    }

    function loadSets() {
      list.textContent = "";
      client.from("past_paper_sets").select("id,grade,year,session,duration_minutes,published").order("year", { ascending: false }).limit(60).then(function (r) {
        if (r && r.error) { list.appendChild(el("p", "muted", missingTable(r.error) ? "محتاج تشغيل migration النماذج." : r.error.message)); return; }
        var sets = (r && r.data) || [];
        if (!sets.length) { list.appendChild(el("p", "muted", "مفيش نماذج لسه.")); return; }
        client.from("past_papers").select("paper_set_id").limit(3000).then(function (r2) {
          var counts = {};
          ((r2 && r2.data) || []).forEach(function (x) { if (x.paper_set_id) counts[x.paper_set_id] = (counts[x.paper_set_id] || 0) + 1; });
          sets.forEach(function (s) {
            var row2 = el("div");
            row2.style.cssText = "display:flex;gap:8px;align-items:center;justify-content:space-between;border:1px solid var(--edge);border-radius:10px;padding:7px 10px;font-size:.82rem";
            var txt = el("div", null, (SESSIONS[s.session] || "") + " " + s.year + " · " + (GRADES[s.grade] || s.grade) + " · " + (counts[s.id] || 0) + " سؤال");
            row2.appendChild(txt);
            var del = ghost("امسح", function () {
              del.disabled = true;
              client.from("past_paper_sets").delete().eq("id", s.id).then(function () { loadSets(); }, function () { del.disabled = false; });
            });
            row2.appendChild(del);
            list.appendChild(row2);
          });
        }, function () {});
      }, function () { list.appendChild(el("p", "muted", "مش قادرين نقرا النماذج.")); });
    }
    loadSets();
  }

  /* ---------- mounting ---------- */
  function host() {
    if (isAdmin()) {
      var panel = document.getElementById("admin-panel");
      if (!panel) return null;
      var cards = panel.querySelectorAll(".my-courses");
      return cards.length ? cards[cards.length - 1].parentNode : panel;
    }
    return document.getElementById("app") || null;
  }

  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    var client = sb();
    if (!client) return false;
    var parent = host();
    if (!parent) return false;
    if (isAdmin()) {
      if (document.getElementById(ADMIN_CARD)) return true;
      var ac = el("section", "card");
      ac.id = ADMIN_CARD;
      ac.style.cssText = "display:grid;gap:6px;margin:12px 0";
      parent.insertBefore(ac, parent.firstChild);
      buildAdmin(client, ac);
      return true;
    }
    if (document.getElementById(CARD)) return true;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    parent.insertBefore(card, parent.firstChild);
    build(client, card);
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (gone || mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try {
    new MutationObserver(function () { if (!gone && !document.getElementById(CARD) && !document.getElementById(ADMIN_CARD)) mount(); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
