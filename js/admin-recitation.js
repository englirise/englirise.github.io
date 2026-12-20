/* admin-recitation.js - شاشة «التسميع» في لوحة التحكم.
   المدرس بيشوف كل درس فيه كلمات تسميع مختارة، مين سمّع ودرجته، ومين لسه ما سمّعش.
   الكلمات نفسها بتتختار من جوه الدرس (js/lesson-recitation.js). */
(function () {
  "use strict";
  if (!/\/admin\.html$/.test(location.pathname)) return;
  if (document.getElementById("adm-nav-recitation")) return;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var SCREEN = "recitation";
  var GR = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }
  function api(path) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    return fetch(URL + "/rest/v1/" + path, {
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + s.token }
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }
  /* كتابة على سوبابيز (إعدادات التسميع وكلماتها) — بترجع {data,error} زي api(). */
  function apiWrite(path, method, body) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    return fetch(URL + "/rest/v1/" + path, {
      method: method || "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: KEY,
        Authorization: "Bearer " + s.token,
        Prefer: "return=representation"
      },
      body: body ? JSON.stringify(body) : undefined
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function fmt(ts) {
    try { return new Date(ts).toLocaleString("ar-EG-u-nu-latn", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
    catch (e) { return ""; }
  }

  /* تاب واحد للتسميع: كل الدروس في قايمة واحدة، وفوقها فلتر صف بشرايط صغيرة.
     «all» = كل الصفوف، وهو الافتراضي عشان كريم يشوف كل حاجة مرة واحدة. */
  var ACTIVE_GRADE = "all";
  var GRADES = [["all", "كل الصفوف"], ["grade10", "أولى ثانوي"], ["grade11", "تانية ثانوي"], ["grade12", "تالتة ثانوي"]];

  function screen(host) {
    host.innerHTML = "";
    host.appendChild(el("p", "adm-hint",
      "التسميع: الكلمات بتتختار من جوه الدرس نفسه (خطوة التسميع ← «احفظ كلمات التسميع»). هنا بتشوف مين سمّع ودرجته، وتسمع تسجيله، ومين لسه ما سمّعش."));
    /* فلتر الصف: شرايط صغيرة فوق القايمة بدل تاب لكل صف */
    var tabs = el("div", "adm-filter");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", "فلتر الصف");
    host.appendChild(tabs);
    /* بوابة التسميع: نسبة النجاح اللي بتفتح الدرس اللي بعده (تالتة ثانوي) */
    var passBox = el("div", "adm-card");
    passBox.style.cssText = "padding:10px 14px;margin:0 0 10px";
    var passTitle = el("b", null, "بوابة التسميع (تالتة ثانوي)");
    passBox.appendChild(passTitle);
    var passIn = document.createElement("input");
    passIn.type = "number"; passIn.min = "1"; passIn.max = "100"; passIn.value = "70";
    passIn.style.cssText = "width:80px;margin:8px 6px 0;padding:6px;border-radius:8px;border:1px solid var(--adm-edge);background:transparent;color:inherit";
    passBox.appendChild(passIn);
    passBox.appendChild(el("span", null, "٪ نجاح في تسميع كلمات الدرس تفتح الدرس اللي بعده"));
    var passSave = el("button", "adm-btn go", "احفظ النسبة");
    passSave.type = "button";
    passSave.style.marginInlineStart = "8px";
    passSave.addEventListener("click", function () {
      var n = Number(passIn.value);
      if (!(n >= 1 && n <= 100)) { passSave.textContent = "من 1 لـ 100"; return; }
      var c = window.__sb;
      if (!c) return;
      c.from("app_settings").upsert({ key: "recitation_pass_pct", value: n }, { onConflict: "key" }).then(function (r) {
        passSave.textContent = r && r.error ? "ماحفظتش" : "اتحفظت ✓";
        window.__recitPassPct = n;
      }, function () { passSave.textContent = "ماحفظتش"; });
    });
    passBox.appendChild(passSave);
    var stuckLine = el("p", "adm-hint", "");
    passBox.appendChild(stuckLine);
    host.appendChild(passBox);
    var list = el("div", "adm-list");
    host.appendChild(list);
    list.appendChild(el("p", "adm-hint", "بنجيب الدروس…"));

    api("lesson_recitation_words?select=lesson_id,word&order=lesson_id").then(function (wr) {
      var byLesson = {};
      ((wr && !wr.error && wr.data) || []).forEach(function (w) {
        (byLesson[w.lesson_id] = byLesson[w.lesson_id] || []).push(w.word);
      });
      list.innerHTML = "";
      /* بنعرض كل دروس المرحلة (مش الدروس اللي ليها كلمات بس) عشان كريم يقدر
         يظبط إعدادات التسميع ويضيف الكلمات لأي درس من هنا. */
      Promise.all([
        api("lessons?select=id,title,unit,course_id&order=unit&limit=600"),
        api("courses?select=id,grade"),
        api("lesson_dictation_results?select=user_id,lesson_id,correct,total,pct,created_at&order=created_at.desc&limit=1000"),
        api("profiles?select=id,full_name,grade&order=full_name"),
        api("recitation_recordings?select=user_id,lesson_id,word,storage_path,seconds,created_at&order=created_at.desc&limit=1000"),
        api("app_settings?select=key,value&key=eq.recitation_pass_pct")
      ]).then(function (r) {
        var lessons = (r[0] && !r[0].error && r[0].data) || [];
        var grades = {};
        ((r[1] && !r[1].error && r[1].data) || []).forEach(function (c) { grades[c.id] = c.grade; });
        var results = (r[2] && !r[2].error && r[2].data) || [];
        var students = (r[3] && !r[3].error && r[3].data) || [];
        var recs = (r[4] && !r[4].error && r[4].data) || [];
        var passRow = (r[5] && !r[5].error && r[5].data && r[5].data[0]) || null;
        window.__recitPassPct = passRow ? (Number(String(passRow.value).replace(/"/g, "")) || 70) : 70;
        try { passIn.value = String(window.__recitPassPct); } catch (e) {}
        try {
          var bestByUser = {};
          results.forEach(function (x) { bestByUser[x.user_id] = Math.max(bestByUser[x.user_id] || 0, Number(x.pct) || 0); });
          var users = Object.keys(bestByUser);
          var stuck = users.filter(function (u) { return bestByUser[u] < window.__recitPassPct; }).length;
          stuckLine.textContent = users.length
            ? ("واقفين تحت نسبة النجاح: " + stuck + " من " + users.length + " طالب سمّعوا")
            : "لسه محدش سمّع.";
        } catch (e) {}
        var byStudent = {};
        students.forEach(function (p) { byStudent[p.id] = p; });

        function drawTabs() {
          tabs.textContent = "";
          GRADES.forEach(function (g) {
            var b = el("button", g[0] === ACTIVE_GRADE ? "on" : "", g[1]);
            b.type = "button";
            b.setAttribute("aria-pressed", g[0] === ACTIVE_GRADE ? "true" : "false");
            b.addEventListener("click", function () { ACTIVE_GRADE = g[0]; drawTabs(); drawList(); });
            tabs.appendChild(b);
          });
        }

        function drawList() {
        list.innerHTML = "";
        var shown = 0;
        lessons.forEach(function (l) {
          var words = byLesson[l.id] || [];
          var grade = grades[l.course_id] || "";
          if (!grade) return;
          if (ACTIVE_GRADE !== "all" && grade !== ACTIVE_GRADE) return;
          shown++;
          var rows = results.filter(function (x) { return x.lesson_id === l.id; });
          var best = {};
          rows.forEach(function (x) {
            if (!best[x.user_id] || x.pct > best[x.user_id].pct) best[x.user_id] = x;
          });
          var done = Object.keys(best);
          var gradeStudents = students.filter(function (p) { return p.grade === grade; });
          var missing = gradeStudents.filter(function (p) { return !best[p.id]; });

          var card = el("article", "adm-card");
          var head = el("div", "adm-card-head");
          head.appendChild(el("strong", null, (GR[grade] || grade) + " · " + (l.title || "")));
          var chips = el("div", "adm-chips");
          chips.appendChild(el("span", "adm-chip", words.length + " كلمة"));
          chips.appendChild(el("span", "adm-chip ok", done.length + " سمّعوا"));
          if (missing.length) chips.appendChild(el("span", "adm-chip off", missing.length + " لسه"));
          head.appendChild(chips);
          card.appendChild(head);

          /* إعدادات التسميع لكل درس + تعديل الكلمات من نفس المكان. */
          var cfgBar = el("div", "adm-bar");
          var cfgBtn = el("button", "adm-btn ghost", "إعدادات التسميع");
          cfgBtn.type = "button";
          cfgBtn.addEventListener("click", function () { settingsSheet(l); });
          cfgBar.appendChild(cfgBtn);
          var wordsBtn = el("button", "adm-btn ghost", "تعديل الكلمات (" + words.length + ")");
          wordsBtn.type = "button";
          wordsBtn.addEventListener("click", function () { wordsSheet(l, words); });
          cfgBar.appendChild(wordsBtn);
          card.appendChild(cfgBar);

          var box = el("div", "");
          box.style.cssText = "display:none;margin-top:8px";
          var btn = el("button", "adm-btn ghost", "شوف التفاصيل");
          btn.type = "button";
          btn.addEventListener("click", function () {
            var on = box.style.display === "block";
            box.style.display = on ? "none" : "block";
            btn.textContent = on ? "شوف التفاصيل" : "اخفي التفاصيل";
          });
          card.appendChild(btn);
          card.appendChild(box);

          var built = false;
          function paint() {
            if (built) return;
            built = true;
            box.appendChild(el("p", "adm-hint", "الكلمات: " + words.join(" · ")));
            if (done.length) {
              box.appendChild(el("p", "adm-hint", "سمّعوا:"));
              var player = el("audio", "");
              player.controls = true;
              player.preload = "none";
              player.style.cssText = "display:none;width:100%;margin:6px 0 10px";
              box.appendChild(player);
              done.sort(function (a, b) { return best[b].pct - best[a].pct; }).forEach(function (uid) {
                var x = best[uid], p = byStudent[uid];
                var row = el("div", "adm-row");
                row.style.cssText = "align-items:center;gap:8px;flex-wrap:wrap;padding:6px 0;border-bottom:1px dashed var(--adm-edge)";
                var nm = el("b", null, (p ? p.full_name : "طالب") + " — " + x.correct + "/" + x.total + " (" + x.pct + "%)");
                row.appendChild(nm);
                row.appendChild(el("span", "adm-sub", fmt(x.created_at)));
                /* تسجيلات الطالب في الدرس ده — زرار لكل كلمة/سؤال */
                var mine = recs.filter(function (r2) { return r2.user_id === uid && r2.lesson_id === l.id; });
                if (!mine.length) {
                  row.appendChild(el("span", "adm-chip off", "من غير تسجيل صوتي"));
                } else {
                  mine.forEach(function (r2) {
                    var pb = el("button", "adm-btn ghost", "▶ " + (r2.word || "تسجيل") + (r2.seconds ? " (" + r2.seconds + "ث)" : ""));
                    pb.type = "button";
                    pb.addEventListener("click", function () {
                      var c2 = window.__sb;
                      if (!c2) return;
                      pb.disabled = true;
                      c2.storage.from("voice-recordings").createSignedUrl(r2.storage_path, 3600).then(function (u) {
                        pb.disabled = false;
                        if (u.error) { pb.textContent = "مقدرتش أفتح التسجيل"; return; }
                        player.src = u.data.signedUrl;
                        player.style.display = "block";
                        player.play().catch(function () {});
                      }, function () { pb.disabled = false; });
                    });
                    row.appendChild(pb);
                  });
                }
                box.appendChild(row);
              });
            } else {
              box.appendChild(el("p", "adm-hint", "محدش سمّع الدرس ده لسه."));
            }
            if (missing.length) {
              box.appendChild(el("p", "adm-hint", "لسه ما سمّعوش:"));
              box.appendChild(el("p", "adm-sub", missing.map(function (p) { return p.full_name || "طالب"; }).join(" · ")));
            }
          }
          btn.addEventListener("click", paint);
          list.appendChild(card);
        });
        if (!shown) list.appendChild(el("p", "adm-hint", "مفيش دروس للصف ده لسه."));
        }
        drawTabs();
        drawList();
      });
    });
  }

  /* كارت إعدادات التسميع لدرس: تشغيل/إيقاف، عدد الأسئلة، وقت لكل سؤال،
     والنطق الصوتي إجباري ولا اختياري. الافتراضي (لو مفيش صف محفوظ):
     شغال لكل درس فيه 5 كلمات أو أكتر، من غير حد لعدد الأسئلة أو وقت، والصوت إجباري. */
  function settingsSheet(lesson) {
    var back = el("div", "adm-sheet-back");
    var box = el("div", "adm-sheet");
    box.appendChild(el("h3", null, "إعدادات التسميع — " + (lesson.title || "")));
    var body = el("div");
    box.appendChild(body);
    body.textContent = "بنجيب الإعدادات…";
    back.appendChild(box);
    back.addEventListener("click", function (e) { if (e.target === back) back.parentNode.removeChild(back); });
    document.body.appendChild(back);

    api("recitation_settings?select=lesson_id,enabled,question_count,seconds_per_question,voice_required&lesson_id=eq." + lesson.id).then(function (r) {
      var row = (r && !r.error && Array.isArray(r.data) && r.data[0]) || null;
      body.innerHTML = "";

      function line(label, node) {
        var w = el("div");
        w.style.cssText = "margin:10px 0";
        w.appendChild(el("label", "adm-sub", label));
        w.appendChild(node);
        body.appendChild(w);
      }
      function numInput(v, ph) {
        var i = document.createElement("input");
        i.type = "number"; i.min = "0"; i.value = v == null ? "" : v; i.placeholder = ph || "";
        i.style.cssText = "width:100%;font:inherit;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit";
        return i;
      }

      var on = document.createElement("input");
      on.type = "checkbox";
      on.checked = row ? !!row.enabled : true;
      on.style.cssText = "width:20px;height:20px";
      line("التسميع شغال للدرس ده", on);

      var qc = numInput(row && row.question_count, "سيبه فاضي = كل الكلمات");
      line("عدد الأسئلة (اختياري)", qc);

      var secs = numInput(row && row.seconds_per_question, "سيبه فاضي = بدون مؤقت");
      line("وقت لكل سؤال بالثواني (اختياري)", secs);

      var voice = document.createElement("input");
      voice.type = "checkbox";
      voice.checked = row ? !!row.voice_required : true;
      voice.style.cssText = "width:20px;height:20px";
      line("النطق الصوتي إجباري", voice);

      var msg = el("p", "adm-sub", "");
      body.appendChild(msg);

      var acts = el("div", "adm-sheet-actions");
      var save = el("button", "adm-btn", "احفظ");
      save.type = "button";
      save.addEventListener("click", function () {
        var payload = {
          lesson_id: lesson.id,
          enabled: !!on.checked,
          question_count: qc.value ? Math.max(1, parseInt(qc.value, 10) || 0) : null,
          seconds_per_question: secs.value ? Math.max(5, parseInt(secs.value, 10) || 0) : null,
          voice_required: !!voice.checked,
          updated_at: new Date().toISOString()
        };
        save.disabled = true;
        var req = row
          ? apiWrite("recitation_settings?lesson_id=eq." + lesson.id, "PATCH", payload)
          : apiWrite("recitation_settings", "POST", payload);
        req.then(function (res) {
          save.disabled = false;
          if (res && res.error) { msg.textContent = "مش اتحفظ: " + res.error; return; }
          msg.textContent = "اتحفظ ✓";
          setTimeout(function () { if (back.parentNode) back.parentNode.removeChild(back); }, 700);
        });
      });
      acts.appendChild(save);
      var close = el("button", "adm-btn ghost", "إغلاق");
      close.type = "button";
      close.addEventListener("click", function () { if (back.parentNode) back.parentNode.removeChild(back); });
      acts.appendChild(close);
      box.appendChild(acts);
      box.appendChild(el("p", "adm-hint", "لو مفيش إعدادات محفوظة للدرس: التسميع بيفتح أوتوماتيك لما يكون فيه 5 كلمات أو أكتر، من غير مؤقت، والنطق الصوتي إجباري."));
    });
  }

  /* تعديل كلمات التسميع من اللوحة بدل ما تفتح الدرس. */
  function wordsSheet(lesson, words) {
    var back = el("div", "adm-sheet-back");
    var box = el("div", "adm-sheet");
    box.appendChild(el("h3", null, "كلمات التسميع — " + (lesson.title || "")));
    box.appendChild(el("p", "adm-sub", "الكلمات دي اللي بتولّد أسئلة التسميع. الحد الأدنى 5 كلمات."));
    var picked = (words || []).slice();
    var chips = el("div");
    chips.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin:8px 0";
    box.appendChild(chips);
    var addRow = el("div", "adm-bar");
    var inp = document.createElement("input");
    inp.placeholder = "أضف كلمة (إنجليزي)";
    inp.style.cssText = "flex:1;font:inherit;padding:9px 10px;border-radius:9px;border:1px solid var(--line);background:transparent;color:inherit";
    var addBtn = el("button", "adm-btn ghost", "+");
    addBtn.type = "button";
    addBtn.addEventListener("click", function () {
      var w = String(inp.value || "").trim();
      if (!w) return;
      if (picked.indexOf(w) < 0) picked.push(w);
      inp.value = "";
      paint();
    });
    addRow.appendChild(inp); addRow.appendChild(addBtn);
    box.appendChild(addRow);
    var msg = el("p", "adm-sub", "");
    box.appendChild(msg);
    var acts = el("div", "adm-sheet-actions");
    var save = el("button", "adm-btn", "احفظ الكلمات");
    save.type = "button";
    save.addEventListener("click", function () {
      if (picked.length < 5) { msg.textContent = "لازم 5 كلمات على الأقل."; return; }
      save.disabled = true;
      apiWrite("lesson_recitation_words?lesson_id=eq." + lesson.id, "DELETE").then(function () {
        var rows = picked.map(function (w, i) { return { lesson_id: lesson.id, word: w, position: i }; });
        return apiWrite("lesson_recitation_words", "POST", rows);
      }).then(function (res) {
        save.disabled = false;
        if (res && res.error) { msg.textContent = "مش اتحفظ: " + res.error; return; }
        msg.textContent = "اتحفظ ✓";
        setTimeout(function () { if (back.parentNode) back.parentNode.removeChild(back); }, 700);
      });
    });
    acts.appendChild(save);
    var close = el("button", "adm-btn ghost", "إغلاق");
    close.type = "button";
    close.addEventListener("click", function () { if (back.parentNode) back.parentNode.removeChild(back); });
    acts.appendChild(close);
    box.appendChild(acts);
    back.appendChild(box);
    back.addEventListener("click", function (e) { if (e.target === back) back.parentNode.removeChild(back); });
    document.body.appendChild(back);

    function paint() {
      chips.innerHTML = "";
      picked.forEach(function (w, i) {
        var c = el("span", "adm-chip", w + " ✕");
        c.style.cssText = "cursor:pointer";
        c.addEventListener("click", function () { picked.splice(i, 1); paint(); });
        chips.appendChild(c);
      });
      if (!picked.length) chips.appendChild(el("span", "adm-hint", "مفيش كلمات لسه."));
    }
    paint();
  }

  function addNav() {
    var nav = document.getElementById("adm-nav");
    if (!nav || document.getElementById("adm-nav-recitation")) return;
    var btn = el("button", "adm-navbtn", "التسميع");
    btn.type = "button";
    btn.id = "adm-nav-recitation";
    /* التنقّل نفسه بيتعمل في admin-app.js بالتفويض على .adm-navbtn */
    btn.setAttribute("data-screen", SCREEN);
    nav.appendChild(btn);
  }

  function boot() {
    if (!window.ADM_SCREENS) { setTimeout(boot, 500); return; }
    window.ADM_SCREENS[SCREEN] = screen;
    addNav();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
