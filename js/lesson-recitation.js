/* Englirise: التسميع 🎙 — مهمة كلمات على ترتيب منصات المناهج الكبيرة:
   نافذة «هل أنت مستعد؟» الأول، وعدّاد بيبدأ مع أول سؤال، وبعد التسليم شاشة نتيجة
   فيها الدرجة والإجابات.

   الأسئلة تلات أنواع في نفس المهمة:
     • إنجليزي ← عربي: الكلمة بالإنجليزي واختيار المعنى من 4.
     • عربي ← إنجليزي: المعنى بالعربي واختيار الكلمة من 4.
     • تسميع صوتي: تسمع الكلمة، تسجّل نطقك وتسمعه، وتكتبها.
   الكلمات من بنك كلمات الوحدة (vocab_words)، والنتيجة بتتسجّل في
   lesson_dictation_results — نفس الجدول اللي بوابة فتح الحصة بتقرأ منه. */
(function () {
  "use strict";
  if (window.EngRecitation) return;

  var MAX_WORDS = 18;          /* أقصى عدد كلمات في المهمة */
  var MIN_WORDS = 5;
  var PASS = 70;   /* الافتراضي 70٪ — بيتقرا من إعدادات اللوحة (recitation_pass_pct) */
  (function loadPassPct(){
    try {
      var sb = window.__sb || (typeof db !== "undefined" ? db : null);
      if (!sb || !sb.from) return;
      sb.from("app_settings").select("value").eq("key", "recitation_pass_pct").maybeSingle().then(function (r) {
        var v = r && r.data && r.data.value;
        var n = Number(String(v).replace(/"/g, ""));
        if (n >= 1 && n <= 100) PASS = n;
      }, function () {});
    } catch (e) {}
  })();

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function client() { return window.__sb || (typeof db !== "undefined" ? db : null); }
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
      var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t;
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
  /* أرقام التسميع كلها عربي-هندي زي باقي المنصة: العدّاد، ترقيم الأسئلة،
     ورسائل النتيجة. ar-digits بيمشي على نص الصفحة، بس العدّاد بيتكتب كل
     ثانية فبنكتبه عربي من الأصل عشان ما يسبقش التحويل. */
  /* كريم طلب شاشة التسميع كلها بأرقام لاتينية (العدّاد، ترقيم الأسئلة،
     النتيجة) زي ما هي، وباقي المنصة عربي-هندي. عشان كده بنكتب الأرقام هنا
     لاتيني وبنسيب الشاشة معلّمة data-no-ar عشان ar-digits ما يحوّلهاش،
     فمافيش رقم بيظهر بصيغتين. */
  function A(v) { return String(v == null ? "" : v); }
  function mmss(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), m = Math.floor(s / 60);
    s = s % 60;
    return A((m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s);
  }

  function css() {
    if (document.getElementById("rc-css")) return;
    var s = document.createElement("style");
    s.id = "rc-css";
    s.textContent = [
      ".rc-wrap{display:grid;gap:14px;position:relative}",
      ".rc-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
      ".rc-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:99px;border:1px solid var(--line);background:var(--surface-2);font-size:.82rem;color:var(--muted)}",
      ".rc-chip b{color:var(--text)}",
      ".rc-chip.timer b{font-variant-numeric:tabular-nums;color:var(--brand-300)}",
      ".rc-chip.kind{border-color:rgba(34,211,238,.4);color:var(--brand-300);font-weight:700}",
      ".rc-lead{margin:0;color:var(--muted);font-size:.9rem;line-height:1.8}",
      ".rc-best{margin:0;color:var(--muted);font-size:.85rem}",
      ".rc-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);color:var(--text);font:inherit;font-weight:700;font-size:.92rem;cursor:pointer}",
      ".rc-btn.primary{background:linear-gradient(135deg,var(--brand-300),var(--brand-600));border-color:transparent;color:#04141C}",
      ".rc-btn.ghost{background:transparent}",
      ".rc-btn:disabled{opacity:.55;cursor:default}",
      ".rc-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center}",
      ".rc-modal{position:fixed;inset:0;background:rgba(3,10,18,.72);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:18px;z-index:9999}",
      ".rc-modal .rc-card{background:var(--surface);border:1px solid var(--line);border-radius:20px;padding:22px;max-width:440px;width:100%;box-shadow:0 24px 60px rgba(0,0,0,.45)}",
      ".rc-modal h3{margin:0 0 10px;font-size:1.15rem}",
      ".rc-modal p{margin:0 0 16px;color:var(--muted);font-size:.9rem;line-height:1.85}",
      ".rc-word{background:var(--surface-2);border:1px solid var(--line);border-radius:16px;padding:18px;display:grid;gap:12px;text-align:center;justify-items:center}",
      ".rc-word .rc-n{color:var(--muted);font-size:.82rem}",
      ".rc-prompt{margin:0;font-size:1.5rem;font-weight:800;line-height:1.5}",
      ".rc-prompt.en{direction:ltr}",
      ".rc-opts{display:grid;gap:8px;width:100%;max-width:460px}",
      ".rc-opt{display:flex;align-items:center;gap:10px;width:100%;padding:12px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:inherit;font-size:.95rem;cursor:pointer;text-align:start}",
      ".rc-opt:hover{border-color:var(--brand-300)}",
      ".rc-opt.on{border-color:var(--brand-300);background:rgba(34,211,238,.10)}",
      ".rc-opt .rc-k{width:24px;height:24px;border-radius:50%;border:1px solid var(--line);display:inline-flex;align-items:center;justify-content:center;font-size:.75rem;color:var(--muted);flex:0 0 auto}",
      ".rc-opt.en span.rc-t{direction:ltr}",
      ".rc-input{width:100%;max-width:360px;padding:13px 14px;border-radius:12px;border:1px solid var(--line);background:var(--bg);color:var(--text);font:inherit;font-size:1rem;text-align:center;direction:ltr}",
      ".rc-input:focus{outline:2px solid var(--brand-300);outline-offset:1px}",
      ".rc-hint{margin:0;color:var(--muted);font-size:.85rem;min-height:1.2em}",
      ".rc-score{font-size:2.2rem;font-weight:800;color:var(--brand-300);margin:0;text-align:center}",
      ".rc-done-title{margin:0;text-align:center;font-size:1.15rem}",
      ".rc-ans{display:grid;gap:8px;margin:0;padding:0;list-style:none}",
      ".rc-ans li{display:grid;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface-2);font-size:.9rem}",
      ".rc-ans li.ok{border-color:rgba(47,191,113,.5)}",
      ".rc-ans li.bad{border-color:rgba(224,91,91,.5)}",
      ".rc-ans .rc-w{font-weight:700}",
      ".rc-ans .rc-a{color:var(--muted)}",
      ".rc-ans .rc-mark{font-weight:800}",
      ".rc-ans li.ok .rc-mark{color:#2fbf71}",
      ".rc-ans li.bad .rc-mark{color:#e05b5b}",
      ".rc-confetti{position:absolute;inset:0;overflow:hidden;pointer-events:none}",
      ".rc-confetti i{position:absolute;top:-12px;width:8px;height:12px;border-radius:2px;opacity:.9;animation:rc-fall linear forwards}",
      "@keyframes rc-fall{to{transform:translateY(320px) rotate(540deg);opacity:0}}",
      "@media(prefers-reduced-motion:reduce){.rc-confetti{display:none}}",
      /* زرار «اسأل عن الدرس» العايم بيغطي شرايح الكلمات في شاشة اختيار المدرس */
      "body.rc-setup-open #ls-ask-fab{display:none!important}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function btn(label, cls) {
    var b = el("button", "rc-btn" + (cls ? " " + cls : ""), label);
    b.type = "button";
    return b;
  }

  function confetti(host) {
    var box = el("div", "rc-confetti");
    var colors = ["var(--brand-300)", "var(--brand-600)", "var(--brand-500)", "#2fbf71", "#e05b5b"];
    for (var i = 0; i < 26; i++) {
      var p = document.createElement("i");
      p.style.left = Math.round(Math.random() * 100) + "%";
      p.style.background = colors[i % colors.length];
      p.style.animationDuration = (1.1 + Math.random() * 1.1).toFixed(2) + "s";
      p.style.animationDelay = (Math.random() * 0.5).toFixed(2) + "s";
      box.appendChild(p);
    }
    host.appendChild(box);
    setTimeout(function () { if (box.parentNode) box.remove(); }, 3000);
  }

  /* ---------- questions ---------- */
  function pick4(pool, right, field) {
    var others = shuffle(pool.filter(function (w) { return w !== right && w[field]; })).slice(0, 3);
    if (others.length < 3) return null;
    var opts = shuffle([right].concat(others).map(function (w) { return String(w[field]); }));
    return { options: opts, answer: opts.indexOf(String(right[field])) };
  }

  /* إعدادات المدرس بتتطبّق على قائمة الأسئلة: النطق الصوتي اختياري،
     وعدد الأسئلة لو محدد. */
  function applyCfg(list, cfg) {
    var out = (list || []).slice();
    if (!cfg) return out;
    if (cfg.voice_required === false) out = out.filter(function (q) { return q.kind !== "dict"; });
    var n = Number(cfg.question_count) || 0;
    if (n > 0 && out.length > n) out = out.slice(0, n);
    return out;
  }

  function buildQuestions(words) {
    var pool = shuffle(words).slice(0, MAX_WORDS);
    var qs = [];
    pool.forEach(function (w, i) {
      var mode = i % 3;                       /* 0 = إنجليزي←عربي، 1 = عربي←إنجليزي، 2 = تسميع صوتي */
      if (mode === 0) {
        var a = w.meaning ? pick4(pool, w, "meaning") : null;
        if (a) { qs.push({ kind: "e2a", word: w.word, prompt: w.word, promptEn: true, options: a.options, answer: a.answer, label: "اختر المعنى الصح" }); return; }
      }
      if (mode === 1) {
        var b = w.meaning ? pick4(pool, w, "word") : null;
        if (b) { qs.push({ kind: "a2e", word: w.word, prompt: w.meaning, promptEn: false, options: b.options, answer: b.answer, label: "اختر الكلمة الإنجليزية" }); return; }
      }
      qs.push({ kind: "dict", word: w.word, label: "اسمع الكلمة واكتبها" });
    });
    return shuffle(qs);
  }

  /* ---------- mount ---------- */
  function mount(container, lessonId) {
    css();
    document.body.classList.remove("rc-setup-open");
    var c = client();
    if (!c || !lessonId || !container) return Promise.resolve(false);

    var st = { words: [], best: null, list: [], idx: 0, correct: 0, answers: [], startedAt: 0, tick: null, title: "", chosen: -1, voiceDone: {}, micBlocked: false, voiceSkipped: [] };

    function stopTick() { if (st.tick) { clearInterval(st.tick); st.tick = null; } }

    /* ---------- idle ---------- */
    function idle() {
      stopTick();
      container.replaceChildren();
      var wrap = el("div", "rc-wrap");
      wrap.setAttribute("data-no-ar", "1");
      wrap.appendChild(el("p", "rc-lead",
        "التسميع: " + A(st.list.length) + " سؤال من كلمات الدرس — معنى الكلمة، الكلمة من المعنى، وتسميع صوتي. النجاح من " + A(PASS) + "%."));
      if (st.best) wrap.appendChild(el("p", "rc-best", "أفضل نتيجة ليك: " + A(st.best.correct) + " من " + A(st.best.total) + " (" + A(st.best.pct) + "%)."));
      var acts = el("div", "rc-actions");
      var go = btn(st.best ? "سمّع تاني" : "ابدأ التسميع", "primary");
      go.addEventListener("click", confirmStart);
      acts.appendChild(go);
      wrap.appendChild(acts);
      container.appendChild(wrap);
    }

    /* ---------- confirm ---------- */
    function confirmStart() {
      var modal = el("div", "rc-modal");
      var card = el("div", "rc-card");
      card.appendChild(el("h3", "", "هل أنت مستعد لبدء التسميع؟"));
      card.appendChild(el("p", "", "العدّاد بيبدأ أول ما تضغط «ابدأ التسميع»، وبيكمل لو خرجت من الصفحة ورجعت."));
      var acts = el("div", "rc-actions");
      var yes = btn("ابدأ التسميع", "primary");
      var no = btn("رجوع للحصة", "ghost");
      yes.addEventListener("click", function () { modal.remove(); start(); });
      no.addEventListener("click", function () { modal.remove(); });
      acts.appendChild(yes); acts.appendChild(no);
      card.appendChild(acts);
      modal.appendChild(card);
      document.body.appendChild(modal);
    }

    /* ---------- running ---------- */
    function start() {
      st.list = applyCfg(buildQuestions(st.words), st.cfg);
      st.idx = 0; st.correct = 0; st.answers = []; st.chosen = -1;
      st.startedAt = Date.now();
      renderQuestion();
    }

    function recordRow(box, q) {
      var row = el("div", "rc-actions");
      var recBtn = btn("🎙 سجّل نطقك", "ghost");
      var recPlay = btn("▶ اسمع تسجيلك", "ghost");
      var note = el("p", "rc-hint", "");
      recPlay.style.display = "none";
      var rec = null, chunks = [];
      if (!navigator.mediaDevices || !window.MediaRecorder) recBtn.style.display = "none";
      recBtn.addEventListener("click", function () {
        if (rec && rec.state === "recording") { rec.stop(); return; }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
          chunks = [];
          rec = new MediaRecorder(stream);
          rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          rec.onstop = function () {
            try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
            var blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : "audio/webm" });
            recPlay.onclick = function () { new Audio(URL.createObjectURL(blob)).play(); };
            recPlay.style.display = "";
            recBtn.textContent = "🎙 سجّل تاني";
            note.textContent = "سجّلت. اسمع نفسك وقارن بالنطق الصح.";
            /* بنرفع التسجيل للسيرفر عشان المدرس يسمعه من لوحته (bucket خاص:
               كل طالب في فولدره، والأدمن بس اللي بيقرا الكل). */
            try {
              var sb = c || window.__sb;
              if (sb && sb.storage && blob.size) {
                note.textContent = "بنرفع تسجيلك…";
                sb.auth.getUser().then(function (u) {
                  var uid = u && u.data && u.data.user && u.data.user.id;
                  if (!uid) { note.textContent = "سجّلت. اسمع نفسك وقارن بالنطق الصح."; return; }
                  var path = uid + "/" + (lessonId || "lesson") + "/" + Date.now() + ".webm";
                  sb.storage.from("voice-recordings").upload(path, blob, { contentType: "audio/webm", upsert: false }).then(function (up) {
                    if (up && up.error) { note.textContent = "سجّلت محليًا، بس الرفع مقدرش يكمل."; return; }
                    sb.from("recitation_recordings").insert({
                      user_id: uid, lesson_id: lessonId || null,
                      /* الكلمة مربوطة بالتسجيل عشان المدرس يعرف يصحح أنهي كلمة */
                      word: (q && q.word) || null,
                      storage_path: path, seconds: null
                    }).then(function () {
                      if (q && q.word) st.voiceDone[q.word] = true;
                      note.textContent = "اترفع ✓ المدرس يقدر يسمعك. اسمع نفسك كمان.";
                    }, function () {
                      note.textContent = "اترفع، بس السجل مقدرش يتكتب.";
                    });
                  }, function () { note.textContent = "سجّلت محليًا، بس الرفع مقدرش يكمل."; });
                }, function () { note.textContent = "سجّلت. اسمع نفسك وقارن بالنطق الصح."; });
              }
            } catch (e) {}
          };
          rec.start();
          recBtn.textContent = "⏹ وقّف التسجيل";
          note.textContent = "بنسجّل… قول الكلمة بصوت واضح.";
          setTimeout(function () { if (rec && rec.state === "recording") rec.stop(); }, 8000);
        }, function () {
          /* المايك مقفول أو مش متاح: رسالة واضحة + زرار إعادة محاولة،
             والطالب يقدر يكمّل باقي الأسئلة عادي (مايتعلقش). */
          st.micBlocked = true;
          note.textContent = "الميكروفون مش متاح. من أيقونة القفل جنب عنوان الموقع اسمح بالميكروفون، وبعدين اضغط «جرّب تاني».";
          recBtn.textContent = "🎙 جرّب تاني";
          recBtn.disabled = false;
        });
      });
      row.appendChild(recBtn);
      row.appendChild(recPlay);
      box.appendChild(row);
      box.appendChild(note);
    }

    function renderQuestion() {
      stopTick();
      container.replaceChildren();
      var q = st.list[st.idx];
      var wrap = el("div", "rc-wrap");
      wrap.setAttribute("data-no-ar", "1");
      var top = el("div", "rc-top");
      var prog = el("span", "rc-chip", "سؤال " + A(st.idx + 1) + " / " + A(st.list.length));
      var timer = el("span", "rc-chip timer", "الوقت 00:00");
      var kind = el("span", "rc-chip kind", q.label);
      top.appendChild(prog); top.appendChild(kind); top.appendChild(timer);
      wrap.appendChild(top);

      var box = el("div", "rc-word");
      var acts = el("div", "rc-actions");
      var input = null;

      if (q.kind === "dict") {
        var hear = btn("🔊 اسمع الكلمة", "primary");
        hear.addEventListener("click", function () { speak(q.word); });
        box.appendChild(hear);
        setTimeout(function () { speak(q.word); }, 350);
        input = document.createElement("input");
        input.className = "rc-input";
        input.type = "text"; input.dir = "ltr";
        input.placeholder = "اكتب الكلمة بالإنجليزي";
        input.autocomplete = "off"; input.spellcheck = false;
        box.appendChild(input);
        recordRow(box, q);
      } else {
        var pr = el("p", "rc-prompt" + (q.promptEn ? " en" : ""), q.prompt);
        box.appendChild(pr);
        var opts = el("div", "rc-opts");
        q.options.forEach(function (text, i) {
          var o = el("button", "rc-opt" + (q.promptEn ? "" : " en"), "");
          o.type = "button";
          o.appendChild(el("span", "rc-k", ["أ", "ب", "ج", "د"][i] || String(i + 1)));
          var t = el("span", "rc-t", text);
          if (!q.promptEn) t.style.direction = "ltr";
          o.appendChild(t);
          o.addEventListener("click", function () {
            Array.prototype.forEach.call(opts.children, function (x) { x.classList.remove("on"); });
            o.classList.add("on");
            st.chosen = i;
          });
          opts.appendChild(o);
        });
        box.appendChild(opts);
      }

      var next = btn(st.idx === st.list.length - 1 ? "سلّم التسميع" : "التالي", "primary");
      acts.appendChild(next);
      box.appendChild(acts);
      wrap.appendChild(box);
      container.appendChild(wrap);

      var limit = Number(st.cfg && st.cfg.seconds_per_question) || 0;
      function tick() {
        var spent = Date.now() - st.startedAt;
        if (limit > 0) {
          var left = Math.max(0, limit - Math.floor(spent / 1000));
          timer.textContent = "الوقت " + mmss(left * 1000);
          if (left <= 0) { stopTick(); submit(); return; }
        } else {
          timer.textContent = "الوقت " + mmss(spent);
        }
      }
      tick();
      st.tick = setInterval(tick, 1000);

      function submit() {
        var ok = false, given = "";
        if (q.kind === "dict") {
          /* الصوت إجباري: مفيش «التالي» قبل ما التسجيل يترفع. لو المايك مقفول
             بعد المحاولة، بنسمح بالمرور وبنعلّم إنه عدّى من غير تسجيل. */
          if (!st.voiceDone[q.word] && !st.micBlocked) {
            var hint = container.querySelector(".rc-hint");
            if (hint) hint.textContent = "سجّل نطقك الأول (زرار «سجّل نطقك»)، وبعد ما يترفع اضغط التالي.";
            return;
          }
          if (!st.voiceDone[q.word] && st.micBlocked) st.voiceSkipped.push(q.word);
          given = input ? input.value.trim() : "";
          ok = norm(given) === norm(q.word);
        } else {
          if (st.chosen < 0) { return; }
          given = q.options[st.chosen] || "";
          ok = st.chosen === q.answer;
        }
        if (ok) st.correct++;
        st.answers.push({ word: q.word, given: given, ok: ok, kind: q.kind });
        st.chosen = -1;
        if (st.idx < st.list.length - 1) { st.idx++; renderQuestion(); return; }
        finish();
      }
      next.addEventListener("click", submit);
      if (input) {
        input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); submit(); } });
        setTimeout(function () { try { input.focus(); } catch (e) {} }, 60);
      }
    }

    /* ---------- done ---------- */
    function finish() {
      stopTick();
      var total = st.answers.length;
      var pct = total ? Math.round(st.correct * 100 / total) : 0;
      save(total, pct);
      results(total, pct);
    }

    function save(total, pct) {
      var c2 = client();
      if (!c2) return;
      c2.auth.getUser().then(function (u) {
        var uid = u && u.data && u.data.user ? u.data.user.id : null;
        if (!uid) return;
        /* pct عمود محسوب في الداتابيز — إدخاله في الـ insert بيرجّع خطأ */
        var payload = { user_id: uid, lesson_id: lessonId, correct: st.correct, total: total };
        c2.from("lesson_dictation_results").insert(payload).then(function () {}, function () {
          /* لو الأعمدة الإضافية مش موجودة بعد، بنسجّل النتيجة الأساسية على الأقل */
          c2.from("lesson_dictation_results").insert({ user_id: uid, lesson_id: lessonId, correct: st.correct, total: total }).then(function () {}, function () {});
        });
      }, function () {});
    }

    function results(total, pct) {
      container.replaceChildren();
      var wrap = el("div", "rc-wrap");
      wrap.setAttribute("data-no-ar", "1");
      confetti(wrap);
      wrap.appendChild(el("p", "rc-done-title", pct >= PASS ? "عمل رائع! 🎉" : "خلّصت التسميع"));
      wrap.appendChild(el("p", "rc-score", A(st.correct) + " من " + A(total)));
      wrap.appendChild(el("p", "rc-lead", pct >= PASS
        ? "عدّيت التسميع (" + A(pct) + "%)، والحصة اللي بعدها بقت مفتوحة."
        : "النجاح من " + A(PASS) + "%، ونتيجتك " + A(pct) + "%. سمّع تاني وهتعدّي."));
      var acts = el("div", "rc-actions");
      var showAns = btn("عرض الإجابات");
      var retry = btn("إعادة التسميع", "primary");
      var pdf = btn("تنزيل الإجابة PDF");
      var back = btn("الرجوع للحصة", "ghost");
      showAns.addEventListener("click", answers);
      retry.addEventListener("click", function () { idle(); confirmStart(); });
      pdf.addEventListener("click", function () { printAnswers(total, pct); });
      back.addEventListener("click", function () { idle(); });
      [showAns, retry, pdf, back].forEach(function (b) { acts.appendChild(b); });
      wrap.appendChild(acts);
      container.appendChild(wrap);
      container.scrollIntoView({ block: "center" });
    }

    function answers() {
      container.replaceChildren();
      var wrap = el("div", "rc-wrap");
      wrap.setAttribute("data-no-ar", "1");
      wrap.appendChild(el("p", "rc-lead", "إجاباتك في التسميع ده:"));
      var ul = el("ul", "rc-ans");
      st.answers.forEach(function (a) {
        var li = el("li", a.ok ? "ok" : "bad");
        li.appendChild(el("span", "rc-mark", a.ok ? "✓" : "✗"));
        li.appendChild(el("span", "rc-w", a.word));
        li.appendChild(el("span", "rc-a", a.ok ? "صح" : "إجابتك: " + (a.given || "فاضية")));
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
      var acts = el("div", "rc-actions");
      var back = btn("رجوع للنتيجة", "ghost");
      back.addEventListener("click", function () { results(st.answers.length, Math.round(st.correct * 100 / Math.max(1, st.answers.length))); });
      acts.appendChild(back);
      wrap.appendChild(acts);
      container.appendChild(wrap);
    }

    function printAnswers(total, pct) {
      var w = window.open("", "_blank");
      if (!w) return;
      var rows = st.answers.map(function (a, i) {
        return "<tr><td>" + A(i + 1) + "</td><td>" + a.word + "</td><td class='" + (a.ok ? "ok" : "bad") + "'>" +
          (a.ok ? "✓" : (a.given || "—")) + "</td></tr>";
      }).join("");
      w.document.write("<!doctype html><html lang='ar' dir='rtl'><head><meta charset='utf-8'><title>إجابة التسميع</title><style>" +
        "@page{size:A4;margin:14mm}body{font-family:Tahoma,Arial,sans-serif;color:var(--navy-900)}" +
        "h1{font-size:18px;margin:0 0 4px}.m{color:#5A7288;font-size:12px;margin:0 0 14px}" +
        "table{width:100%;border-collapse:collapse;font-size:13px}th,td{border-bottom:1px solid #DCE7EF;padding:7px 8px;text-align:right}" +
        "td.ok{color:#1d7a4a}td.bad{color:#a33131}" +
        "</style></head><body><h1>إجابة التسميع — " + (st.title || "") + "</h1>" +
        "<p class='m'>النتيجة: " + A(st.correct) + " من " + A(total) + " (" + pct + "%)</p>" +
        "<table><thead><tr><th>#</th><th>الكلمة</th><th>إجابتك</th></tr></thead><tbody>" + rows + "</tbody></table>" +
        "<scr" + "ipt>window.onload=function(){setTimeout(function(){window.print();},350);}</scr" + "ipt></body></html>");
      w.document.close();
    }

    /* ---------- load ---------- */
    container.replaceChildren(el("p", "rc-lead", "بنجهّز أسئلة التسميع…"));
    return c.from("lessons").select("id,title,unit,course_id").eq("id", lessonId).maybeSingle().then(function (lr) {
      var lesson = lr && !lr.error ? lr.data : null;
      if (!lesson || lesson.unit == null) { container.replaceChildren(); return false; }
      st.title = lesson.title || "";
      return c.from("courses").select("id,grade").eq("id", lesson.course_id).maybeSingle().then(function (cr) {
        var course = cr && !cr.error ? cr.data : null;
        if (!course || !course.grade) { container.replaceChildren(); return false; }
        return Promise.all([
          c.from("lesson_recitation_words").select("word,meaning,position").eq("lesson_id", lessonId).order("position"),
          c.from("lesson_dictation_results").select("correct,total,pct").eq("lesson_id", lessonId).order("pct", { ascending: false }).limit(1),
          /* إعدادات التسميع اللي المدرس بيظبطها من اللوحة (تشغيل/إيقاف، عدد
             الأسئلة، وقت لكل سؤال، والنطق الصوتي). مفيش صف = الافتراضي. */
          c.from("recitation_settings").select("enabled,question_count,seconds_per_question,voice_required").eq("lesson_id", lessonId).limit(1)
        ]).then(function (r) {
          /* الكلمات بقت باختيار المدرس. لو مختارش كلمات للدرس ده، الطالب مبيشوفش
             خطوة التسميع خالص — والمدرس بيشوف شاشة الاختيار مكانها. */
          var chosen = ((r[0] && !r[0].error && r[0].data) || []).filter(function (w) { return w && w.word; });
          st.best = (r[1] && !r[1].error && r[1].data && r[1].data[0]) || null;
          st.cfg = (r[2] && !r[2].error && r[2].data && r[2].data[0]) || null;
          /* المدرس قفل التسميع للدرس ده من اللوحة. */
          if (st.cfg && st.cfg.enabled === false) { container.replaceChildren(); return false; }
          if (chosen.length >= MIN_WORDS) {
            st.words = chosen;
            st.list = applyCfg(buildQuestions(chosen), st.cfg);
            if (st.list.length) { idle(); return true; }
          }
          /* المدرس لسه مختارش كلمات للدرس ده: بنعرض للمدرس شاشة الاختيار،
             والطالب بياخد كلمات الوحدة من بنك الكلمات عشان خطوة التسميع تظهر
             له من أول يوم بدل ما تتشال خالص. */
          return teacherSetup(container, lesson, course, chosen).then(function (isTeacher) {
            if (isTeacher) return true;
            return c.from("vocab_words").select("word,meaning").eq("grade", course.grade).eq("unit", lesson.unit).limit(40).then(function (vr) {
              var pool = ((vr && !vr.error && vr.data) || []).filter(function (w) { return w && w.word; });
              if (pool.length < MIN_WORDS) { container.replaceChildren(); return false; }
              var auto = shuffle(pool).slice(0, Math.min(MAX_WORDS, 10));
              st.words = auto;
              st.list = applyCfg(buildQuestions(auto), st.cfg);
              if (!st.list.length) { container.replaceChildren(); return false; }
              idle();
              return true;
            }, function () { container.replaceChildren(); return false; });
          });
        });
      });
    }, function () { container.replaceChildren(); return false; });
  }

  /* ---------- اختيار كلمات التسميع (المدرس) ---------- */
  function teacherSetup(container, lesson, course, chosen) {
    var c = client();
    container.replaceChildren();
    if (!c) return Promise.resolve(false);
    return c.auth.getUser().then(function (u) {
      var uid = u && u.data && u.data.user ? u.data.user.id : null;
      if (!uid) return false;
      return c.from("admins").select("user_id").eq("user_id", uid).limit(1).then(function (ar) {
        var isAdmin = !!(ar && !ar.error && ar.data && ar.data.length);
        if (!isAdmin) return false;
        return renderSetup(container, lesson, course, chosen);
      });
    }).catch(function () { container.replaceChildren(); return false; });
  }

  function renderSetup(container, lesson, course, chosen) {
    var c = client();
    document.body.classList.add("rc-setup-open");
    var picked = chosen.map(function (w) { return { word: w.word, meaning: w.meaning || "" }; });
    container.replaceChildren();
    var wrap = el("div", "rc-wrap");

    wrap.appendChild(el("p", "rc-lead", "كلمات التسميع للدرس ده — اختار من كلمات الوحدة أو اكتب كلمة بنفسك. الطالب بيشوف التسميع بس لو فيه 5 كلمات على الأقل."));
    wrap.appendChild(el("p", "rc-best", "الدرس: " + (lesson.title || "")));

    var chips = el("div", "");
    chips.style.cssText = "display:flex;flex-wrap:wrap;gap:8px";
    var pool = el("div", "");
    pool.style.cssText = "display:flex;flex-wrap:wrap;gap:8px";
    var status = el("p", "rc-best", "");

    function has(w) { return picked.some(function (p) { return p.word.toLowerCase() === String(w).toLowerCase(); }); }
    function paintPool() {
      pool.textContent = "";
      if (!pool.dataset.loaded) { pool.appendChild(el("span", "rc-best", "بنجيب كلمات الوحدة…")); return; }
      var words = (pool._words || []);
      if (!words.length) { pool.appendChild(el("span", "rc-best", "مفيش كلمات في بنك الوحدة — اكتب الكلمات بنفسك تحت.")); return; }
      words.forEach(function (w) {
        var on = has(w.word);
        var b = el("button", "rc-btn" + (on ? " primary" : " ghost"), (on ? "✓ " : "+ ") + w.word);
        b.type = "button";
        b.style.cssText = "padding:7px 12px;font-size:.82rem";
        b.addEventListener("click", function () {
          if (has(w.word)) picked = picked.filter(function (p) { return p.word.toLowerCase() !== w.word.toLowerCase(); });
          else picked.push({ word: w.word, meaning: w.meaning || "" });
          paintPool(); paintPicked();
        });
        pool.appendChild(b);
      });
    }
    function paintPicked() {
      chips.textContent = "";
      if (countLine) countLine.textContent = "الكلمات المختارة (" + picked.length + "):";
      if (!picked.length) { chips.appendChild(el("span", "rc-best", "لسه مختارتش كلمات.")); return; }
      picked.forEach(function (p, i) {
        var chip = el("span", "rc-chip", (i + 1) + ". " + p.word + (p.meaning ? " — " + p.meaning : ""));
        chip.style.cursor = "pointer";
        chip.title = "اضغط عشان تشيلها";
        chip.addEventListener("click", function () {
          picked = picked.filter(function (x) { return x !== p; });
          paintPool(); paintPicked();
        });
        chips.appendChild(chip);
      });
    }

    wrap.appendChild(el("p", "rc-lead", "الكلمات المختارة (0):"));
    var countLine = wrap.lastChild;
    wrap.appendChild(chips);

    wrap.appendChild(el("p", "rc-lead", "من بنك كلمات الوحدة:"));
    wrap.appendChild(pool);

    var row = el("div", "");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px";
    var wIn = document.createElement("input");
    wIn.type = "text"; wIn.dir = "ltr"; wIn.placeholder = "word";
    wIn.style.cssText = "flex:1 1 120px;padding:9px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface-2);color:var(--text);font:inherit";
    var mIn = document.createElement("input");
    mIn.type = "text"; mIn.placeholder = "المعنى بالعربي";
    mIn.style.cssText = wIn.style.cssText;
    var addBtn = el("button", "rc-btn", "أضف كلمة");
    addBtn.type = "button";
    addBtn.addEventListener("click", function () {
      var w = String(wIn.value || "").trim(), m = String(mIn.value || "").trim();
      if (!w) return;
      if (!has(w)) picked.push({ word: w, meaning: m });
      wIn.value = ""; mIn.value = "";
      paintPool(); paintPicked();
    });
    row.appendChild(wIn); row.appendChild(mIn); row.appendChild(addBtn);
    wrap.appendChild(row);

    var acts = el("div", "rc-actions");
    acts.style.marginTop = "10px";
    var save = el("button", "rc-btn primary", "احفظ كلمات التسميع");
    save.type = "button";
    save.addEventListener("click", function () {
      if (picked.length < MIN_WORDS) { status.textContent = "لازم " + MIN_WORDS + " كلمات على الأقل عشان التسميع يشتغل للطالب."; return; }
      save.disabled = true;
      status.textContent = "بنحفظ…";
      c.from("lesson_recitation_words").delete().eq("lesson_id", lesson.id).then(function () {
        var rows = picked.map(function (p, i) { return { lesson_id: lesson.id, word: p.word, meaning: p.meaning || null, position: i }; });
        return c.from("lesson_recitation_words").insert(rows);
      }).then(function (r) {
        save.disabled = false;
        if (r && r.error) { status.textContent = "مش قادر أحفظ: " + r.error.message; return; }
        status.textContent = "اتحفظت ✓ — الطالب هيشوف التسميع بالكلمات دي.";
        loadAttempts();
      });
    });
    acts.appendChild(save);
    wrap.appendChild(acts);
    wrap.appendChild(status);

    /* مين سمّع ومين لسه — للمدرس */
    var attemptsBox = el("div", "");
    attemptsBox.style.cssText = "display:grid;gap:6px;margin-top:12px";
    wrap.appendChild(attemptsBox);

    function loadAttempts() {
      attemptsBox.textContent = "";
      attemptsBox.appendChild(el("p", "rc-lead", "نتايج التسميع على الدرس ده:"));
      c.from("lesson_dictation_results").select("user_id,correct,total,pct,created_at").eq("lesson_id", lesson.id).order("created_at", { ascending: false }).limit(100).then(function (r) {
        var rows = (r && !r.error && r.data) || [];
        if (!rows.length) { attemptsBox.appendChild(el("p", "rc-best", "محدش سمّع الدرس ده لسه.")); return; }
        var ids = rows.map(function (x) { return x.user_id; });
        c.from("profiles").select("id,full_name").in("id", ids).then(function (pr) {
          var names = {};
          ((pr && !pr.error && pr.data) || []).forEach(function (x) { names[x.id] = x.full_name; });
          rows.forEach(function (x) {
            attemptsBox.appendChild(el("p", "rc-best",
              (names[x.user_id] || "طالب") + " — " + x.correct + "/" + x.total + " (" + x.pct + "%) — " +
              new Date(x.created_at).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })));
          });
        });
      });
    }

    container.appendChild(wrap);
    paintPicked(); countLine.textContent = "الكلمات المختارة (" + picked.length + "):";
    loadAttempts();
    /* بنك كلمات الوحدة */
    return c.from("vocab_words").select("word,meaning").eq("grade", course.grade).eq("unit", lesson.unit).limit(80).then(function (vr) {
      pool._words = ((vr && !vr.error && vr.data) || []).filter(function (w) { return w && w.word; });
      pool.dataset.loaded = "1";
      paintPool();
      return true;
    });
  }

  window.EngRecitation = { mount: mount };
})();
