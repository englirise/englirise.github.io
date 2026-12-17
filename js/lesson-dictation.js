/* Englirise: إملاء كلمات الدرس 🎧 — بوابة صغيرة جوه صفحة الدرس.
   الكلمات من بنك الكلمات اللي المدرس بيديره أصلًا (vocab_words) لوحدة الدرس نفسه:
   15-20 كلمة، الطالب يسمع الكلمة ويكتبها، والنجاح من 60%.
   النتيجة بتتسجّل في lesson_dictation_results (صف الطالب هو بس)، وبتدخل في نفس
   نقاط الطالب وسلسلته، مش نظام تاني. القراءة بس من جدول الكلمات والدروس؛ الكتابة
   في جدول النتائج بس. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__lessonDictation) return;
  window.__lessonDictation = 1;

  var PASS = 60;          /* pass mark, same as the lesson quiz and the unit test */
  var MAX_WORDS = 18;     /* 15-20 words per round */
  var MIN_WORDS = 5;      /* a unit with fewer words than this shows no gate at all */

  var card = null, currentLesson = "", busy = false;

  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function lessonId() {
    var h = location.hash || "";
    return h.indexOf("#l-") === 0 ? h.slice(3) : "";
  }
  function host() { return document.getElementById("app") || document.body; }
  function drop() {
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null;
  }
  function norm(s) {
    return String(s == null ? "" : s).toLowerCase()
      .replace(/[\u2018\u2019\u02bc]/g, "'")
      .replace(/[^a-z0-9'\-\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function speak(text) {
    try {
      if (!window.speechSynthesis) return;
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = "en-US"; u.rate = 0.85;
      speechSynthesis.speak(u);
    } catch (e) {}
  }
  function btn(label, css) {
    var b = el("button", label, "font:700 .92rem/1.2 system-ui,'Segoe UI',Tahoma,sans-serif;padding:10px 14px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--accent,#1f8f7a);color:#fff;cursor:pointer" + (css || ""));
    b.type = "button";
    return b;
  }

  /* ---------- the card shell ---------- */
  function build() {
    if (card) return card;
    var c = el("section", null, "display:grid;gap:10px;margin:16px 0;padding:14px 16px;border:1px solid var(--edge,#22323f);border-radius:14px;background:var(--panel,#0f1b25)");
    c.id = "ld-card";
    card = c;
    var h = host();
    var anchor = document.getElementById("vtools");
    if (anchor && anchor.parentNode === h) h.insertBefore(c, anchor.nextSibling);
    else h.insertBefore(c, h.firstChild);
    return c;
  }

  function head(c, best) {
    c.textContent = "";
    c.appendChild(el("b", "🎧 إملاء كلمات الدرس", "font-size:1.02rem"));
    c.appendChild(el("p", "تسمع الكلمة وتكتبها. " + MAX_WORDS + " كلمة من كلمات وحدة الدرس، والنجاح من " + PASS + "%.",
      "margin:0;font-size:.86rem;opacity:.9"));
    if (best) {
      c.appendChild(el("p", "أفضل نتيجة ليك: " + best.correct + " من " + best.total + " (" + best.pct + "%).",
        "margin:0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    }
  }

  function load(client, lid) {
    if (busy) return;
    busy = true;
    currentLesson = lid;
    var c = build();
    c.textContent = "";
    c.appendChild(el("p", "بنجهّز كلمات الوحدة…", "margin:0;font-size:.88rem;opacity:.8"));
    client.from("lessons").select("id,title,unit,course_id,published").eq("id", lid).maybeSingle().then(function (lr) {
      var lesson = lr && !lr.error ? lr.data : null;
      if (!lesson || lesson.unit == null) { busy = false; drop(); return; }
      return client.from("courses").select("id,grade,requires_code,published").eq("id", lesson.course_id).maybeSingle().then(function (cr) {
        var course = cr && !cr.error ? cr.data : null;
        if (!course || !course.grade) { busy = false; drop(); return; }
        return Promise.all([
          client.from("vocab_words").select("id,word,meaning,example").eq("grade", course.grade).eq("unit", lesson.unit).limit(80),
          client.from("lesson_dictation_results").select("correct,total,pct,created_at").eq("lesson_id", lid).order("pct", { ascending: false }).limit(1)
        ]).then(function (r) {
          var words = (r[0] && !r[0].error && r[0].data) || [];
          var best = (r[1] && !r[1].error && r[1].data && r[1].data[0]) || null;
          busy = false;
          if (currentLesson !== lid) return;
          if (words.length < MIN_WORDS) { drop(); return; }   /* unit has no word bank: no gate */
          if (!card) build();
          head(card, best);
          var start = btn("ابدأ الإملاء");
          start.addEventListener("click", function () { round(client, lid, words, card); });
          card.appendChild(start);
        });
      });
    }).catch(function () { busy = false; drop(); });
  }

  /* ---------- one round ---------- */
  function round(client, lid, words, c) {
    var list = shuffle(words).slice(0, Math.min(MAX_WORDS, words.length));
    var i = 0, correct = 0, answered = false;

    c.textContent = "";
    c.appendChild(el("b", "🎧 إملاء كلمات الدرس", "font-size:1.02rem"));
    var counter = el("p", "", "margin:0;font-size:.85rem;color:var(--muted,#8fb2c4)");
    var qbox = el("div", null, "display:grid;gap:8px;margin-top:6px");
    var audioRow = el("div", null, "display:flex;gap:8px;flex-wrap:wrap;align-items:center");
    var play = btn("🔊 اسمع الكلمة");
    var hintBtn = btn("👀 شوف المعنى", ";background:transparent;color:inherit");
    var hint = el("p", "", "margin:0;font-size:.88rem;opacity:.85");
    var field = el("input", null, "font:inherit;padding:10px 12px;border-radius:10px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);max-width:320px");
    field.type = "text";
    field.dir = "ltr";
    field.autocomplete = "off";
    field.autocapitalize = "off";
    field.spellcheck = false;
    field.placeholder = "اكتب الكلمة بالإنجليزي";
    var check = btn("تحقق");
    var next = btn("التالي");
    next.hidden = true;
    var fb = el("p", "", "margin:0;font-size:.9rem;min-height:1.4em");
    audioRow.append(play, hintBtn, hint);
    qbox.append(counter, audioRow, field, check, next, fb);
    c.appendChild(qbox);

    function paint() {
      var w = list[i];
      counter.textContent = "كلمة " + (i + 1) + " من " + list.length;
      hint.textContent = "";
      fb.textContent = "";
      field.value = "";
      field.disabled = false;
      check.hidden = false;
      next.hidden = true;
      answered = false;
      speak(w.word);
      try { field.focus(); } catch (e) {}
    }
    play.addEventListener("click", function () { speak(list[i].word); });
    hintBtn.addEventListener("click", function () {
      hint.textContent = "المعنى: " + (list[i].meaning || "") + (list[i].example ? " — مثال: " + list[i].example : "");
    });
    field.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); answered ? goNext() : submit(); } });

    function submit() {
      if (answered) return;
      var w = list[i], given = norm(field.value);
      if (!given) { fb.textContent = "اكتب الكلمة الأول."; return; }
      answered = true;
      var ok = given === norm(w.word);
      if (ok) correct++;
      fb.textContent = ok ? "صح ✓" : "غلط — الصح: " + w.word;
      fb.style.color = ok ? "#8FD6A0" : "#ff8a8a";
      field.disabled = true;
      check.hidden = true;
      next.hidden = false;
      next.textContent = i + 1 < list.length ? "التالي" : "شوف نتيجتك";
    }
    function goNext() {
      if (i + 1 < list.length) { i++; paint(); return; }
      finish();
    }
    check.addEventListener("click", submit);
    next.addEventListener("click", goNext);

    function finish() {
      var total = list.length;
      var pct = Math.round(correct * 100 / total);
      c.textContent = "";
      c.appendChild(el("b", "🎧 إملاء كلمات الدرس", "font-size:1.02rem"));
      var pass = pct >= PASS;
      c.appendChild(el("p", "نتيجتك: " + correct + " من " + total + " (" + pct + "%)",
        "margin:0;font-size:1rem;font-weight:700"));
      c.appendChild(el("p", pass ? "نجحت ✓ النقاط اتضافت لمستواك." : "محتاج " + PASS + "% تنجح. راجع الكلمات وجرّب تاني.",
        "margin:0;font-size:.9rem;color:" + (pass ? "#8FD6A0" : "#ff8a8a")));
      var row = { user_id: null, lesson_id: lid, correct: correct, total: total };
      client.auth.getUser().then(function (u) {
        row.user_id = u && u.data && u.data.user ? u.data.user.id : null;
        if (!row.user_id) return;
        client.from("lesson_dictation_results").insert(row).then(function () {});
      });
      var again = btn("جرّب تاني");
      again.addEventListener("click", function () { round(client, lid, words, c); });
      c.appendChild(again);
      /* keep the streak card honest without a page reload */
      try { window.dispatchEvent(new CustomEvent("englirise:dictation")); } catch (e) {}
    }

    paint();
  }

  function sync() {
    var lid = lessonId();
    if (!lid) { if (card) drop(); currentLesson = ""; return; }
    var client = sb();
    if (!client) return;
    if (card && !document.contains(card)) {
      var h = host();
      var anchor = document.getElementById("vtools");
      if (anchor && anchor.parentNode === h) h.insertBefore(card, anchor.nextSibling);
      else h.insertBefore(card, h.firstChild);
    }
    if (lid === currentLesson && card) return;
    load(client, lid);
  }

  var tries = 0;
  setInterval(function () {
    tries++;
    sync();
  }, 700);
  window.addEventListener("hashchange", function () { currentLesson = ""; sync(); });
})();
