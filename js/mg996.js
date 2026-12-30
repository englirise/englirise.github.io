/* لعبة التوصيل (الشكل الجديد — كريم 26 ديسمبر 2026)
   مكوّن واحد بيستخدمه كارت المفردات في الصفحات اللي فيها js/layers.js و js/extras2.js.
   الشكل: شريط تقدم رفيع + ✕ في آخر الشريط، عنوان في النص، عمودين كروت داكنة،
   إطار للكارت المختار، أخضر للزوج الصح، أحمر بيرجع لوحده للغلط، شارة «على التوالي»،
   وزرار «متابعة» في الآخر. الـCSS كله في css/styles.css تحت تعليق «لعبة التوصيل». */
(function () {
  function arDigits(n) {
    return String(n).replace(/[0-9]/g, function (x) { return '٠١٢٣٤٥٦٧٨٩'[+x]; });
  }
  function shuffle(a) {
    var b = a.slice();
    for (var k = b.length - 1; k > 0; k--) {
      var j = Math.floor(Math.random() * (k + 1));
      var t = b[k]; b[k] = b[j]; b[j] = t;
    }
    return b;
  }
  /* ترتيب عشوائي مستقل للعمود الإنجليزي، وبيتعاد لو طلع أي صف متطابق بالغلط
     (الطالب لازم يدوّر، مش يلاقي الزوج قصاد عينه). وبيتعمل من أول وجديد في كل
     مرة اللعبة تفتح. */
  function shuffleNoAlign(n) {
    for (var t = 0; t < 50; t++) {
      var order = shuffle(Array.from({ length: n }, function (_, i) { return i; }));
      var bad = false;
      for (var k = 0; k < n; k++) { if (order[k] === k) { bad = true; break; } }
      if (!bad) return order;
    }
    var rot = [];
    for (var i = 0; i < n; i++) rot.push((i + 1) % n);
    return rot;
  }

  function engMatch(pairs, label, onDone, key) {
    var wrap = document.createElement('div'); wrap.className = 'lsm';
    var top = document.createElement('div'); top.className = 'lsm-top';
    var x = document.createElement('button');
    x.type = 'button'; x.className = 'lsm-x'; x.setAttribute('aria-label', 'اقفل التمرين'); x.textContent = '✕';
    var prog = document.createElement('div'); prog.className = 'lsm-prog';
    var fill = document.createElement('i'); prog.appendChild(fill);
    top.append(x, prog);
    var streak = document.createElement('span'); streak.className = 'lsm-streak'; streak.hidden = true;
    var title = document.createElement('p'); title.className = 'lsm-title'; title.textContent = 'اضغط على الأزواج المتطابقة';
    var box = document.createElement('div'); box.className = 'lsm-grid';
    var colL = document.createElement('div'); colL.className = 'lsm-col';
    var colR = document.createElement('div'); colR.className = 'lsm-col';
    var st = document.createElement('p'); st.className = 'lsm-live'; st.setAttribute('aria-live', 'polite');
    var doneMsg = document.createElement('p'); doneMsg.className = 'lsm-done'; doneMsg.textContent = 'أحسنت عملًا!'; doneMsg.hidden = true;
    var go = document.createElement('button'); go.type = 'button'; go.className = 'lsm-go'; go.textContent = 'متابعة'; go.hidden = true;

    var selL = null, selR = null, done = 0, run = 0;
    function paint() {
      var pct = pairs.length ? (done / pairs.length) * 100 : 0;
      fill.style.width = pct + '%';
      st.textContent = (label ? label + ': ' : '') + 'وصّلت ' + arDigits(done) + ' من ' + arDigits(pairs.length);
      if (run >= 1) { streak.hidden = false; streak.textContent = arDigits(run) + ' على التوالي'; }
      else { streak.hidden = true; }
      if (done === pairs.length) {
        doneMsg.hidden = false; go.hidden = false;
        try { go.focus({ preventScroll: true }); } catch (e) {}
        if (onDone) onDone();
      }
    }
    function mk(text, idx, side) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'lsm-card'; b.dataset.i = String(idx); b.dataset.side = side; b.dir = 'ltr';
      b.textContent = text;
      b.addEventListener('click', function () {
        if (b.disabled || b.classList.contains('ok')) return;
        if (side === 'l') { if (selL && selL !== b) selL.classList.remove('sel'); selL = b; }
        else { if (selR && selR !== b) selR.classList.remove('sel'); selR = b; }
        b.classList.add('sel');
        if (!selL || !selR) return;
        var a = selL, c = selR; selL = null; selR = null;
        if (a.dataset.i === c.dataset.i) {
          a.classList.remove('sel'); c.classList.remove('sel');
          a.classList.add('ok'); c.classList.add('ok');
          a.disabled = true; c.disabled = true;
          done++; run++;
          if (key && window.lsAnsGet && window.lsAnsSet) {
            var got = window.lsAnsGet(key) || [];
            if (got.indexOf(a.dataset.i) < 0) { got.push(a.dataset.i); window.lsAnsSet(key, got); }
          }
          paint();
        } else {
          run = 0;
          a.classList.add('bad'); c.classList.add('bad');
          paint();
          setTimeout(function () { a.classList.remove('bad', 'sel'); c.classList.remove('bad', 'sel'); }, 620);
        }
      });
      return b;
    }
    shuffle(pairs.map(function (p, i) { return i; })).forEach(function (i) { colL.appendChild(mk(pairs[i][0], i, 'l')); });
    shuffleNoAlign(pairs.length).forEach(function (i) { colR.appendChild(mk(pairs[i][1], i, 'r')); });
    box.append(colL, colR);
    x.addEventListener('click', function () {
      wrap.dispatchEvent(new CustomEvent('lsm-close', { bubbles: true }));
      wrap.classList.toggle('is-min');
    });
    wrap.append(top, streak, title, box, st, doneMsg, go);
    if (key && window.lsAnsGet) {
      var saved = window.lsAnsGet(key) || [];
      saved.forEach(function (idx) {
        Array.prototype.forEach.call(box.querySelectorAll('.lsm-card'), function (b) {
          if (b.dataset.i === String(idx) && !b.disabled) { b.classList.add('ok'); b.disabled = true; done++; }
        });
      });
    }
    paint();
    return wrap;
  }
  /* ===== نفس المحرّك، نمط «ابنِ الجملة من التشيبس» =====
     الاستخدام: engBuild({ prompt, answer, bank, hint, audio, onDone })
     - prompt: النص اللي فوق (سؤال/جملة إنجليزي أو عربي)
     - answer: الإجابة الصح كاملة (بنقارن بيها بعد التطبيع)
     - bank: التشيبس اللي الطالب يدوس عليها (لو مش موجودة بناخدها من كلمات answer)
     - audio: نص إنجليزي يتقرأ بصوت (اختياري) — بيضيف زرار سماع + بطيء
     - hint: سطر صغير تحت (اختياري) */
  function normalize(s) {
    return String(s == null ? "" : s)
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[.,!?;:"'\u2018\u2019\u201C\u201D()\[\]]/g, " ")
      .replace(/\s+/g, " ").trim().toLowerCase();
  }
  var VOICE = null;
  function pickVoice() {
    try {
      var vs = window.speechSynthesis.getVoices() || [];
      for (var i = 0; i < vs.length; i++) { if (/^en(-|_)/i.test(vs[i].lang)) return vs[i]; }
      return vs[0] || null;
    } catch (e) { return null; }
  }
  function speak(text, rate) {
    try {
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return false;
      window.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(String(text));
      u.lang = "en-US"; u.rate = rate || 1;
      VOICE = VOICE || pickVoice();
      if (VOICE) u.voice = VOICE;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  }
  function audioRow(text, fallbackNode) {
    var row = document.createElement("div"); row.className = "lsm-audio";
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      /* مفيش دعم صوت: بنعرض النص بدل الصوت عشان التمرين ما يكسرش */
      var t = document.createElement("p"); t.className = "lsm-audio-txt"; t.dir = "ltr"; t.textContent = text;
      row.appendChild(t);
      return row;
    }
    function mk(label, rate, aria) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "lsm-play"; b.setAttribute("aria-label", aria); b.innerHTML = label;
      b.addEventListener("click", function () { speak(text, rate); });
      return b;
    }
    row.appendChild(mk('<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4 4 0 0 1 0 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>', 1, "اسمع"));
    row.appendChild(mk('<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a4 4 0 0 1 0 7" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg><span class="lsm-slow">بطيء</span>', 0.62, "اسمع ببطء"));
    if (fallbackNode) row.appendChild(fallbackNode);
    return row;
  }

  function engBuild(opts) {
    opts = opts || {};
    var answer = String(opts.answer || "");
    var bank = (opts.bank && opts.bank.length ? opts.bank : answer.split(/\s+/).filter(Boolean)).slice();
    var slots = answer.split(/\s+/).filter(Boolean).length;
    var wrap = document.createElement("div"); wrap.className = "lsm lsm-build";
    var top = document.createElement("div"); top.className = "lsm-top";
    var x = document.createElement("button");
    x.type = "button"; x.className = "lsm-x"; x.setAttribute("aria-label", "اقفل التمرين"); x.textContent = "✕";
    var prog = document.createElement("div"); prog.className = "lsm-prog"; var fill = document.createElement("i"); prog.appendChild(fill);
    top.append(x, prog);
    var streak = document.createElement("span"); streak.className = "lsm-streak"; streak.hidden = true;
    var title = document.createElement("p"); title.className = "lsm-title"; title.textContent = opts.title || "ابنِ الجملة من الكلمات";
    var prompt = document.createElement("p"); prompt.className = "lsm-prompt"; prompt.dir = "auto"; prompt.textContent = opts.prompt || "";
    var slotsBox = document.createElement("div"); slotsBox.className = "lsm-slots";
    /* جملة إنجليزي: الفراغات من الشمال لليمين عشان الترتيب يتقرأ صح، والعربي العكس */
    slotsBox.dir = /[A-Za-z]/.test(answer) ? "ltr" : "rtl";
    var bankBox = document.createElement("div"); bankBox.className = "lsm-bank";
    bankBox.dir = /[A-Za-z]/.test(answer) ? "ltr" : "rtl";
    var live = document.createElement("p"); live.className = "lsm-live"; live.setAttribute("aria-live", "polite");
    var check = document.createElement("button"); check.type = "button"; check.className = "lsm-check"; check.textContent = "تحقق";
    var doneMsg = document.createElement("p"); doneMsg.className = "lsm-done"; doneMsg.hidden = true;
    var go = document.createElement("button"); go.type = "button"; go.className = "lsm-go"; go.textContent = "متابعة"; go.hidden = true;
    var hint = null;
    if (opts.hint) { hint = document.createElement("p"); hint.className = "lsm-hint"; hint.textContent = opts.hint; }

    var picked = []; /* [{word, chip}] بالترتيب */
    var slotEls = [];
    for (var i = 0; i < slots; i++) {
      var sl = document.createElement("button");
      sl.type = "button"; sl.className = "lsm-slot"; sl.dataset.i = String(i);
      sl.innerHTML = '<span class="lsm-slot-n">' + arDigits(i + 1) + "</span>";
      (function (idx) {
        sl.addEventListener("click", function () {
          if (wrap.dataset.done === "1") return;
          var p = picked[idx];
          if (!p) return;
          p.chip.disabled = false; p.chip.classList.remove("used");
          picked.splice(idx, 1);
          paintSlots();
        });
      })(i);
      slotEls.push(sl); slotsBox.appendChild(sl);
    }
    var chipEls = [];
    shuffle(bank).forEach(function (w) {
      var c = document.createElement("button");
      c.type = "button"; c.className = "lsm-chip"; c.textContent = w;
      c.addEventListener("click", function () {
        if (wrap.dataset.done === "1" || c.disabled) return;
        if (picked.length >= slots) return;
        picked.push({ word: w, chip: c });
        c.disabled = true; c.classList.add("used");
        paintSlots();
      });
      chipEls.push(c); bankBox.appendChild(c);
    });

    function paintSlots() {
      slotEls.forEach(function (sl, i) {
        var p = picked[i];
        sl.classList.toggle("filled", !!p);
        sl.innerHTML = '<span class="lsm-slot-n">' + arDigits(i + 1) + "</span>" + (p ? '<span class="lsm-slot-w">' + p.word + "</span>" : "");
      });
      fill.style.width = Math.round((picked.length / (slots || 1)) * 100) + "%";
      live.textContent = "كتبت " + arDigits(picked.length) + " من " + arDigits(slots);
      check.disabled = picked.length !== slots;
    }
    function setStreak(n) {
      if (n >= 1) { streak.hidden = false; streak.textContent = arDigits(n) + " على التوالي"; }
      else streak.hidden = true;
    }
    check.addEventListener("click", function () {
      if (picked.length !== slots) return;
      var got = picked.map(function (p) { return p.word; }).join(" ");
      if (normalize(got) === normalize(answer)) {
        wrap.dataset.done = "1";
        slotsBox.classList.add("ok");
        doneMsg.hidden = false;
        doneMsg.innerHTML = '<b>صحيح!</b>' + (opts.meaning ? ' <span class="lsm-mean">تعني: ' + opts.meaning + "</span>" : "");
        go.hidden = false;
        setStreak(1);
        check.hidden = true;
        try { go.focus({ preventScroll: true }); } catch (e) {}
        if (opts.onDone) opts.onDone();
      } else {
        setStreak(0);
        slotsBox.classList.add("bad");
        live.textContent = "مش مظبوطة، جرّب ترتيب تاني.";
        setTimeout(function () { slotsBox.classList.remove("bad"); }, 700);
      }
    });

    wrap.append(top, streak, title);
    if (opts.audio) wrap.appendChild(audioRow(opts.audio));
        /* «متابعة» كانت زرار ميت: بيظهر بعد الإجابة الصح ومفيش أي handler.
       دلوقتي بينقل للتمرين اللي بعده، ولو مفيش بيكمّل خطوة الدرس الجاية. */
    go.addEventListener("click", function () {
      var nx = wrap.nextElementSibling;
      while (nx && !(nx.classList && nx.classList.contains("lsm"))) nx = nx.nextElementSibling;
      if (nx) {
        try { nx.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
        return;
      }
      var nb = document.querySelector(".lp-stepper .lp-next");
      if (nb && !nb.disabled) { nb.click(); return; }
      try { wrap.scrollIntoView({ behavior: "smooth", block: "end" }); } catch (e) {}
    });
wrap.append(prompt, slotsBox, bankBox, hint || document.createElement("span"), check, live, doneMsg, go);
    paintSlots();
    return wrap;
  }

  /* نمط الإملاء: نفس بناء الجملة، بس الجملة بتتسمع مش بتتقرأ */
  function engDictation(sentence, opts) {
    opts = opts || {};
    var wrap = engBuild({
      title: "اسمع واكتب الجملة",
      prompt: "اسمع الجملة، وبعدين رتّب الكلمات زي ما سمعتها.",
      answer: sentence,
      bank: opts.bank,
      audio: sentence,
      hint: "مش لاقي الصوت؟ اضغط «بطيء» أو اقرأ الجملة من زرار السماع.",
      onDone: opts.onDone
    });
    var cant = document.createElement("button");
    cant.type = "button"; cant.className = "lsm-link"; cant.textContent = "لا أستطيع الاستماع الآن";
    cant.addEventListener("click", function () {
      var t = document.createElement("p");
      t.className = "lsm-audio-txt"; t.dir = "ltr"; t.textContent = sentence;
      cant.replaceWith(t);
    });
    wrap.appendChild(cant);
    return wrap;
  }

  /* ===== نمط «استماع + اختيار من متعدد» =====
     engListenMcq({ title, question, options: [..], correct: index, audio, onDone }) */
  function shell(titleText, opts) {
    var wrap = document.createElement("div"); wrap.className = "lsm lsm-listen";
    var top = document.createElement("div"); top.className = "lsm-top";
    var x = document.createElement("button");
    x.type = "button"; x.className = "lsm-x"; x.setAttribute("aria-label", "اقفل التمرين"); x.textContent = "✕";
    var prog = document.createElement("div"); prog.className = "lsm-prog"; var fill = document.createElement("i"); prog.appendChild(fill);
    top.append(x, prog);
    var streak = document.createElement("span"); streak.className = "lsm-streak"; streak.hidden = true;
    var title = document.createElement("p"); title.className = "lsm-title"; title.textContent = titleText || "";
    var live = document.createElement("p"); live.className = "lsm-live"; live.setAttribute("aria-live", "polite");
    var doneMsg = document.createElement("p"); doneMsg.className = "lsm-done"; doneMsg.hidden = true;
    var go = document.createElement("button"); go.type = "button"; go.className = "lsm-go"; go.textContent = "متابعة"; go.hidden = true;
    wrap.append(top, streak, title);
    if (opts && opts.audio) wrap.appendChild(audioRow(opts.audio));
    x.addEventListener("click", function () {
      wrap.dispatchEvent(new CustomEvent("lsm-close", { bubbles: true }));
      wrap.classList.toggle("is-min");
    });
    function finish() {
      doneMsg.hidden = false; go.hidden = false;
      try { go.focus({ preventScroll: true }); } catch (e) {}
      if (opts && opts.onDone) opts.onDone();
    }
    function setStreak(n) {
      if (n >= 1) { streak.hidden = false; streak.textContent = arDigits(n) + " على التوالي"; }
      else streak.hidden = true;
    }
    function progress(pct) { fill.style.width = pct + "%"; }
    return { wrap: wrap, live: live, done: doneMsg, go: go, finish: finish, setStreak: setStreak, progress: progress };
  }

  function engListenMcq(o) {
    o = o || {};
    var S = shell(o.title || "اسمع واختار", o);
    var q = document.createElement("p"); q.className = "lsm-prompt"; q.dir = "auto"; q.textContent = o.question || "";
    var box = document.createElement("div"); box.className = "lsm-opts";
    var opts = o.options || [];
    var answered = false;
    S.wrap.append(q, box, S.live, S.done, S.go);
    S.live.textContent = "اختار إجابة واحدة";
    opts.forEach(function (label, i) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "lsm-opt"; b.dir = "auto"; b.textContent = label;
      b.addEventListener("click", function () {
        if (answered) return;
        if (i === o.correct) {
          answered = true;
          b.classList.add("ok");
          Array.prototype.forEach.call(box.children, function (c) { c.disabled = true; });
          S.setStreak(1); S.progress(100);
          S.live.textContent = "إجابة صح";
          S.done.innerHTML = "<b>صحيح!</b>";
          S.finish();
        } else {
          b.classList.add("bad");
          S.setStreak(0);
          S.live.textContent = "مش دي الإجابة، جرّب تاني.";
          setTimeout(function () { b.classList.remove("bad"); }, 650);
        }
      });
      box.appendChild(b);
    });
    return S.wrap;
  }

  /* ===== نمط «اختار N كلمات من بنك» =====
     engPickWords({ title, question, words: [..], need: 3, correct: [..], audio, onDone }) */
  function engPickWords(o) {
    o = o || {};
    var S = shell(o.title || "اختار الكلمات اللي تسمعها", o);
    var q = document.createElement("p"); q.className = "lsm-prompt"; q.dir = "auto"; q.textContent = o.question || "";
    var bank = document.createElement("div"); bank.className = "lsm-bank lsm-bank-wide";
    var need = o.need || 3;
    var correct = (o.correct || []).map(normalize);
    var picked = [];
    var check = document.createElement("button");
    check.type = "button"; check.className = "lsm-check"; check.textContent = "تحقق"; check.disabled = true;
    var chipEls = [];
    shuffle(o.words || []).forEach(function (w) {
      var c = document.createElement("button");
      c.type = "button"; c.className = "lsm-chip"; c.textContent = w; c.dataset.w = normalize(w);
      c.addEventListener("click", function () {
        if (S.done.hidden === false) return;
        if (c.classList.contains("sel")) {
          c.classList.remove("sel");
          picked = picked.filter(function (x) { return x !== c; });
        } else {
          if (picked.length >= need) return;
          c.classList.add("sel"); picked.push(c);
        }
        S.live.textContent = "اختارت " + arDigits(picked.length) + " من " + arDigits(need);
        check.disabled = picked.length !== need;
        chipEls.forEach(function (x) { x.classList.toggle("locked", picked.length >= need && !x.classList.contains("sel")); });
      });
      chipEls.push(c); bank.appendChild(c);
    });
    check.addEventListener("click", function () {
      if (picked.length !== need) return;
      var got = picked.map(function (c) { return c.dataset.w; }).sort().join("|");
      var want = correct.slice().sort().join("|");
      if (got === want) {
        picked.forEach(function (c) { c.classList.remove("sel"); c.classList.add("ok"); c.disabled = true; });
        S.setStreak(1); S.progress(100);
        S.live.textContent = "صح، كل الكلمات اللي اختارتها موجودة في المقطع.";
        S.done.innerHTML = "<b>صحيح!</b>";
        S.finish();
      } else {
        S.setStreak(0);
        picked.forEach(function (c) { c.classList.add("bad"); });
        S.live.textContent = "في كلمة مش في المقطع، جرّب تاني.";
        setTimeout(function () { picked.forEach(function (c) { c.classList.remove("bad"); }); }, 700);
      }
    });
    S.wrap.append(q, bank, check, S.live, S.done, S.go);
    S.live.textContent = "اختار " + arDigits(need) + " كلمات";
    return S.wrap;
  }

  window.engListenMcq = engListenMcq;
  window.engPickWords = engPickWords;
  window.engBuild = engBuild;
  window.engDictation = engDictation;
  window.engSpeak = speak;
  window.engMatch = engMatch;
  window.engShuffleNoAlign = shuffleNoAlign;
})();
