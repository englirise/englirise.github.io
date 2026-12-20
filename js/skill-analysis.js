/* Englirise: مهاراتي — تحليل لكل مهارة + الدرس اللي يذاكره.
   Reads the caller's own answers through my_skill_report() and shows grammar /
   vocab / reading accuracy, the weakest skill, and the lessons behind the
   questions he got wrong (with a button that opens the lesson).
   If the migration has not run, it falls back to his lesson quizzes, which
   already say which lessons he is weakest in. */
(function () {
  "use strict";
  if (window.__saLoaded) return;
  window.__saLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "sa-card";
  var LABELS = { grammar: "قواعد", vocab: "كلمات", reading: "قراءة", general: "أسئلة عامة" };

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function btn(tx, fn) {
    var b = el("button", null, tx);
    b.type = "button";
    b.style.cssText = "font:inherit;font-size:.8rem;font-weight:700;background:var(--cyan);color:var(--onc,#04121C);border:0;border-radius:9px;padding:6px 13px;cursor:pointer";
    b.addEventListener("click", fn);
    return b;
  }
  function pct(c, t) { return t ? Math.round(c * 100 / t) : 0; }
  function num(x) { return "\u2066" + x + "\u2069"; }
  function color(p) { return p >= 75 ? "#2e9e6b" : p >= 50 ? "#e0a13a" : "#c0504d"; }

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
  function missingFn(err) {
    var s = String((err && (err.code || "")) + " " + (err && err.message || ""));
    return /PGRST202|42883|does not exist|not find the function|schema cache/i.test(s);
  }

  /* تقرير المهارات بيتطلب مرة واحدة في الصفحة: rpc() thenable، فبنلفها في
     وعد حقيقي وإلا كل إعادة رسم بتبعت طلب جديد. */
  var reportP = null;
  function loadReport(client) {
    if (!reportP) {
      reportP = Promise.resolve(client.rpc("my_skill_report")).then(function (r) { return r; }, function (e) { reportP = null; throw e; });
    }
    return reportP;
  }

  function build(client, card) {
    card.textContent = "";
    card.appendChild(el("b", "", "🎯 مهاراتي"));
    var note = el("p", "muted", "قواعد، كلمات، قراءة — بنحسب من إجاباتك في الامتحانات ونقولك تذاكر أنهي درس.");
    note.style.cssText = "font-size:.85rem;margin:0";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:10px;margin-top:10px";
    card.appendChild(body);

    client.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      if (!u) { drop(card, { status: 401 }); return; }
      loadReport(client).then(function (res) {
        if (res && res.error && missingFn(res.error)) return fallback(client, body);
        if (res && res.error) { drop(card, res.error); return; }
        var d = (res && res.data) || {};
        render(body, d.skills || [], d.lessons || [], d.quiz_lessons || [], false);
      }, function () { drop(card, null); });
    }, function () { drop(card, null); });
  }

  /* بدون الـ migration: كويزات الدروس بس. بنقول ده بصراحة للطالب. */
  function fallback(client, body) {
    client.from("lesson_quiz_results").select("lesson_id,score,total").limit(300).then(function (r) {
      if (r && r.error) { body.appendChild(el("p", "muted", "مش قادرين نقرا نتايجك دلوقتي.")); return; }
      var rows = (r && r.data) || [];
      if (!rows.length) { render(body, [], [], [], true); return; }
      client.from("lessons").select("id,title,unit").limit(500).then(function (l) {
        var byId = {};
        ((l && l.data) || []).forEach(function (x) { byId[x.id] = x; });
        var quiz = rows.filter(function (x) { return x.total > 0; }).map(function (x) {
          var les = byId[x.lesson_id] || {};
          return { lesson_id: x.lesson_id, title: les.title || "درس", unit: les.unit, score: x.score, total: x.total };
        }).sort(function (a, b) { return a.score / a.total - b.score / b.total; }).slice(0, 5);
        render(body, [], [], quiz, true);
      }, function () { render(body, [], [], [], true); });
    }, function () { body.appendChild(el("p", "muted", "مش قادرين نقرا نتايجك دلوقتي.")); });
  }

  function render(body, skills, lessons, quiz, degraded) {
    body.textContent = "";
    var real = skills.filter(function (s) { return s.total >= 1; });
    var enough = real.filter(function (s) { return s.total >= 3; });

    if (!real.length && !lessons.length && !quiz.length) {
      var empty = el("p", "muted", "لسه معندكش بيانات كفاية. خد امتحان أو كويز درس، وأول ما تخلص هتلاقي هنا مهاراتك واللي محتاج تذاكره.");
      empty.style.fontSize = ".85rem";
      body.appendChild(empty);
      return;
    }

    if (real.length) {
      var wrap = el("div");
      wrap.style.cssText = "display:grid;gap:8px";
      real.sort(function (a, b) { return pct(a.correct, a.total) - pct(b.correct, b.total); }).forEach(function (s) {
        var p = pct(s.correct, s.total);
        var row = el("div");
        row.style.cssText = "display:grid;gap:4px";
        var top = el("div");
        top.style.cssText = "display:flex;justify-content:space-between;font-size:.82rem;align-items:center";
        top.appendChild(el("span", null, LABELS[s.skill] || s.skill));
        var val = el("span", null, num(s.correct + "/" + s.total) + " · " + num(p + "%"));
        val.dir = "ltr";
        val.style.cssText = "font-weight:700;color:" + color(p);
        top.appendChild(val);
        row.appendChild(top);
        var bar = el("div");
        bar.style.cssText = "height:8px;border-radius:99px;background:var(--edge);overflow:hidden";
        var fill = el("div");
        fill.style.cssText = "height:100%;width:" + p + "%;background:" + color(p) + ";border-radius:99px";
        bar.appendChild(fill);
        row.appendChild(bar);
        wrap.appendChild(row);
      });
      body.appendChild(wrap);
    } else if (degraded) {
      var dn = el("p", "muted", "تحليل المهارات بيحتاج امتحان فيه تصنيف للأسئلة (قواعد/كلمات/قراءة). لحد ما تحل واحد، ده اللي من كويزاتك.");
      dn.style.fontSize = ".8rem";
      body.appendChild(dn);
    }

    if (enough.length) {
      var ranked = enough.slice().sort(function (a, b) { return pct(a.correct, a.total) - pct(b.correct, b.total); });
      var weak = ranked[0];
      var call = el("div", null, "أضعف مهارة عندك: " + (LABELS[weak.skill] || weak.skill) + " — " + num(pct(weak.correct, weak.total) + "%"));
      call.dir = "auto";
      call.style.cssText = "font-size:.88rem;font-weight:700;color:#f0a13a;background:rgba(240,161,58,.08);border:1px solid rgba(240,161,58,.35);border-radius:10px;padding:8px 10px";
      body.appendChild(call);
    }

    var recs = [];
    (lessons || []).forEach(function (l) { recs.push({ lesson_id: l.lesson_id, title: l.title, unit: l.unit, why: num(l.wrong) + " غلط من " + num(l.total) }); });
    (quiz || []).forEach(function (l) {
      if (recs.some(function (x) { return x.lesson_id === l.lesson_id; })) return;
      recs.push({ lesson_id: l.lesson_id, title: l.title, unit: l.unit, why: "كويز: " + num(l.score + "/" + l.total) });
    });
    if (recs.length) {
      var head = el("b", null, "ذاكر الدروس دي الأول");
      head.style.fontSize = ".88rem";
      body.appendChild(head);
      var list = el("div");
      list.style.cssText = "display:grid;gap:6px";
      recs.slice(0, 3).forEach(function (l) {
        var row = el("div");
        row.style.cssText = "border:1px solid var(--edge);border-radius:10px;padding:8px 10px;display:flex;gap:8px;align-items:center;justify-content:space-between;flex-wrap:wrap";
        var t = el("div");
        t.style.cssText = "display:grid;gap:2px;font-size:.85rem";
        t.appendChild(el("span", null, l.title));
        var meta = el("span", "muted", (l.unit ? "وحدة " + num(l.unit) + " · " : "") + l.why);
        meta.style.cssText = "font-size:.74rem;opacity:.8";
        t.appendChild(meta);
        row.appendChild(t);
        row.appendChild(btn("افتح الدرس", function () {
          if (typeof window.__openLesson === "function") window.__openLesson(l.lesson_id);
          else location.hash = "#l-" + l.lesson_id;
        }));
        list.appendChild(row);
      });
      body.appendChild(list);
    }
  }

  /* الكارت اللي اتبنى مرة بيفضل في الميموري: إعادة رسم الصفحة بترجّعه زي ما
     هو بدل ما تبنيه وتسأل السيرفر تاني (كان بيسأل 12 مرة في تحميل واحد). */
  var cardEl = null;
  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    /* «مهاراتي» جوه صفحة الكورس، مش على تاب كورساتي. */
    if (!document.querySelector('.ctabs')) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var parent = document.getElementById("app");
    if (!client || !parent) return false;
    if (cardEl) { parent.insertBefore(cardEl, parent.firstChild); return true; }
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    cardEl = card;
    parent.insertBefore(card, parent.firstChild);
    build(client, card);
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (gone || mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try {
    new MutationObserver(function () { if (!gone && !document.getElementById(CARD)) mount(); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
