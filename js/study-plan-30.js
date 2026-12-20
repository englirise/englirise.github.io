/* Englirise: خطة 30 يوم قبل الامتحان.
   Builds a day-by-day plan from what he still has to study and the date of his
   next exam, shows today's tasks with tick boxes, and reshuffles when he falls
   behind. Ticks live in study_plan_tasks; if that migration has not run they are
   kept on the device so the plan still works. */
(function () {
  "use strict";
  if (window.__sp30Loaded) return;
  window.__sp30Loaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "sp30-card";
  var HORIZON = 30;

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
  function num(x) { return "\u2066" + x + "\u2069"; }
  function iso(d) {
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function dayName(d) {
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { weekday: "long" }); } catch (e) { return ""; }
  }
  function dayShort(d) {
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); } catch (e) { return iso(d); }
  }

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
    if (card && card.parentNode && card.remove) card.remove();
  }
  function missingTable(err) {
    var s = String((err && (err.code || "")) + " " + (err && err.message || ""));
    return /42P01|PGRST205|does not exist|schema cache|not find the table/i.test(s);
  }

  var S = { uid: null, grade: null, client: null, db: true, planId: "", tasks: [], exam: null, days: HORIZON };

  /* ---------- building the plan ---------- */
  function generate(lessons, doneIds, today, days) {
    var remaining = lessons.filter(function (l) { return doneIds.indexOf(l.id) < 0; });
    var tasks = [];
    var studyDays = Math.max(1, days - 3);
    var slots = Array.from({ length: studyDays }, function () { return []; });
    remaining.forEach(function (lesson, i) {
      var dayIndex = Math.min(studyDays - 1, Math.floor(i * studyDays / Math.max(1, remaining.length)));
      slots[dayIndex].push(lesson);
    });
    for (var i = 0; i < days; i++) {
      var date = addDays(today, i);
      var slot = [];
      if (i >= studyDays) {
        slot.push({ kind: "exam", title: "حل نموذج امتحان كامل بالوقت", position: 0 });
        slot.push({ kind: "review", title: "راجع أخطاءك ونقاط ضعفك", position: 1 });
      } else {
        (slots[i] || []).forEach(function (lesson) {
          slot.push({ kind: "lesson", lesson_id: lesson.id, title: "ذاكر: " + lesson.title, position: slot.length });
          slot.push({ kind: "quiz", lesson_id: lesson.id, title: "اختبر نفسك: " + lesson.title, position: slot.length });
        });
        if (i % 7 === 6) slot.push({ kind: "review", title: "مراجعة أسبوعية للأخطاء", position: slot.length });
        if (!slot.length) slot.push({ kind: "review", title: "مراجعة عامة وتثبيت الكلمات والقواعد", position: 0 });
      }
      slot.forEach(function (t) {
        tasks.push({ day: iso(date), date: date, kind: t.kind, lesson_id: t.lesson_id || null, title: t.title, position: t.position, done: false });
      });
    }
    return tasks;
  }
  function load(client, card) {
    S.client = client;
    card.textContent = "";
    card.appendChild(el("b", "", "🚀 نظام صفر تراكم — خطتك اليومية"));
    var note = el("p", "muted", "هنوزّع الدروس المتبقية على أيامك بالتساوي، وكل درس له اختبار ومراجعة. علّم على كل مهمة بعد ما تخلصها عشان تتابع تقدمك.");
    note.style.cssText = "font-size:.85rem;margin:0";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:10px;margin-top:10px";
    card.appendChild(body);

    client.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      if (!u) { drop(card, { status: 401 }); return; }
      S.uid = u.id;
      var today = new Date();
      S.planId = "30d-" + iso(today);
      /* الاستعلامات دي متطابقة بالحرف مع اللي course.html بيقراه، عشان net-cache
         يخدمها من الذاكرة بدل ما تطلع طلبات جديدة. غيّر واحد منهم وبطلوا يتشاركوا. */
      client.from("profiles").select("full_name,grade,approved").eq("id", u.id).maybeSingle().then(function (profileRes) {
        var profile = profileRes && profileRes.data;
        S.grade = (profile && profile.grade) || null;
        if (!S.grade) { body.appendChild(el("p", "muted", "مش قادرين نحدد صفك الدراسي. راجع بيانات حسابك.")); return; }
        client.from("courses").select("id,title,description,position,grade").eq("published", true).order("grade").order("position").then(function (courseRes) {
          if (courseRes && courseRes.error) { body.appendChild(el("p", "muted", "مش قادرين نحمّل كورسات صفك دلوقتي.")); return; }
          var courseIds = ((courseRes && courseRes.data) || []).filter(function (x) { return x.grade === S.grade; }).map(function (x) { return x.id; });
          if (!courseIds.length) { body.appendChild(el("p", "muted", "لسه مفيش دروس منشورة لصفك.")); return; }
          /* كورس واحد؟ نفس استعلام صفحة الدروس بالحرف. أكتر من واحد؟ استعلام واحد بالـin. */
          var lessonsQ = courseIds.length === 1
            ? client.from("lessons").select("id,title,position,unit,created_at,has_video").eq("course_id", courseIds[0]).eq("published", true).order("position")
            : client.from("lessons").select("id,title,unit,position").in("course_id", courseIds).order("position", { ascending: true }).limit(400);
          Promise.all([
            lessonsQ,
            client.from("lesson_progress").select("lesson_id"),
            client.from("exams").select("title,closes_at,opens_at,published").eq("published", true).eq("grade", S.grade).limit(60)
          ]).then(function (a) {
            if (a[0] && a[0].error) { body.appendChild(el("p", "muted", "مش قادرين نحمّل دروس صفك دلوقتي.")); return; }
            var lessons = ((a[0] && a[0].data) || []).filter(function (l) { return l.title; });
            var doneIds = ((a[1] && a[1].data) || []).map(function (x) { return x.lesson_id; });
            var now = Date.now();
            var upcoming = ((a[2] && a[2].data) || []).filter(function (e) {
              var t = e.closes_at ? Date.parse(e.closes_at) : (e.opens_at ? Date.parse(e.opens_at) : null);
              return t && t > now;
            }).sort(function (x, y) {
              return (Date.parse(x.closes_at || x.opens_at) || 0) - (Date.parse(y.closes_at || y.opens_at) || 0);
            });
            S.exam = upcoming[0] || null;
            var days = HORIZON;
            if (S.exam) {
              var t = Date.parse(S.exam.closes_at || S.exam.opens_at);
              var left = Math.ceil((t - now) / 864e5);
              days = Math.max(3, Math.min(HORIZON, left));
            }
            S.days = days; S.lessons = lessons; S.doneIds = doneIds;
            loadSaved(body);
          }, function () { body.appendChild(el("p", "muted", "مش قادرين نجهّز الخطة دلوقتي.")); });
        });
      });
    }, function () { drop(card, null); });
  }

  function loadSaved(body) {
    var client = S.client;
    client.from("study_plan_tasks").select("day_date,position,kind,lesson_id,title,done").eq("plan_id", S.planId).limit(400).then(function (r) {
      if (r && r.error && missingTable(r.error)) { S.db = false; return render(body); }
      if (r && r.error) { drop(document.getElementById(CARD), r.error); return; }
      var saved = (r && r.data) || [];
      S.tasks = generate(S.lessons, S.doneIds, new Date(), S.days);
      var key = {};
      saved.forEach(function (x) { key[x.day_date + "|" + x.position] = x; });
      var missing = [];
      S.tasks.forEach(function (t) {
        var hit = key[t.day + "|" + t.position];
        if (hit) {
          t.done = !!hit.done;
          t.saved = true;
        } else {
          t.saved = false;
          missing.push(t);
        }
      });
      if (missing.length) saveNew(missing);
      render(body);
    }, function () { S.db = false; render(body); });
  }

  function saveNew(tasks) {
    if (!S.db || !tasks.length) return;
    var rows = tasks.map(function (t) {
      return { plan_id: S.planId, day_date: t.day, position: t.position, kind: t.kind, lesson_id: t.lesson_id, title: t.title, done: false };
    });
    /* upsert بدل insert: الخطة بتتحسب من جديد كل مرة الصفحة تفتح، ولو الصف
       موجود أصلاً كان السيرفر بيرجّع 409 «مكرر» — والكارت كان يعيد المحاولة
       كل ثانية فالخطأ يتكرر في الكونسول. ignoreDuplicates بيخلي الإدخال
       الموجود يفضل زي ما هو من غير خطأ. */
    S.client.from("study_plan_tasks").upsert(rows, { onConflict: "user_id,plan_id,day_date,position", ignoreDuplicates: true }).then(function (r) {
      if (r && r.error && /duplicate|23505|409/i.test(String(r.error.code || "") + " " + String(r.error.message || ""))) {
        tasks.forEach(function (t) { t.saved = true; });
        return;
      }
      if (r && r.error) {
        S.db = false;
        tasks.forEach(function (t) { t.saved = false; localSet(t, t.done); });
        return;
      }
      tasks.forEach(function (t) {
        t.saved = true;
        /* A student may tick a task while its first insert is still in flight.
           The row starts unchecked; sync the current in-memory state afterward. */
        if (t.done) {
          S.client.from("study_plan_tasks").update({ done: true })
            .eq("plan_id", S.planId).eq("day_date", t.day).eq("position", t.position)
            .then(function (u) {
              if (u && u.error) { S.db = false; localSet(t, t.done); }
            }, function () { S.db = false; localSet(t, t.done); });
        }
      });
    }, function () {
      S.db = false;
      tasks.forEach(function (t) { t.saved = false; localSet(t, t.done); });
    });
  }

  function localKey() { return "sp30:" + S.uid + ":" + S.planId; }
  function readLocal() {
    try { return JSON.parse(localStorage.getItem(localKey()) || "{}"); } catch (e) { return {}; }
  }
  function writeLocal(map) {
    try { localStorage.setItem(localKey(), JSON.stringify(map)); } catch (e) {}
  }

  function toggle(t, on) {
    t.done = on;
    if (!S.db) localSet(t, on);
    if (S.db && t.saved !== false) {
      S.client.from("study_plan_tasks").update({ done: on }).eq("plan_id", S.planId).eq("day_date", t.day).eq("position", t.position).then(function (r) {
        if (r && r.error) { S.db = false; localSet(t, on); }
      }, function () { S.db = false; localSet(t, on); });
      return;
    }
    localSet(t, on);
  }
  function localSet(t, on) {
    var map = readLocal();
    map[t.day + "|" + t.position] = on;
    writeLocal(map);
  }

  /* ---------- drawing ---------- */
  function render(body) {
    body.textContent = "";
    var todayIso = iso(new Date());
    if (!S.db) { var local = readLocal(); S.tasks.forEach(function (t) { if (Object.prototype.hasOwnProperty.call(local, t.day + "|" + t.position)) t.done = !!local[t.day + "|" + t.position]; }); }
    var done = S.tasks.filter(function (t) { return t.done; }).length;
    var total = S.tasks.length;

    var head = el("div");
    head.style.cssText = "display:grid;gap:6px;border:1px solid var(--edge);border-radius:12px;padding:10px 12px";
    var line = el("div");
    line.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap";
    var daysLeft = S.days;
    var txt = el("b", null, S.exam ? ("فاضل " + num(daysLeft) + " يوم على أقرب امتحان") : ("خطة " + num(daysLeft) + " يوم من النهاردة"));
    txt.style.fontSize = ".92rem";
    line.appendChild(txt);
    if (S.exam && S.exam.title) {
      var ex = el("span", "muted", S.exam.title);
      ex.style.cssText = "font-size:.75rem;opacity:.8;max-width:55%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";
      line.appendChild(ex);
    }
    head.appendChild(line);
    var bar = el("div");
    bar.style.cssText = "height:8px;border-radius:99px;background:var(--edge);overflow:hidden";
    var fill = el("div");
    fill.style.cssText = "height:100%;width:" + (total ? Math.round(done * 100 / total) : 0) + "%;background:var(--cyan)";
    bar.appendChild(fill);
    head.appendChild(bar);
    var cnt = el("div", "muted", "خلصت " + num(done) + " من " + num(total) + " مهمة");
    cnt.style.fontSize = ".76rem";
    head.appendChild(cnt);
    body.appendChild(head);

    var today = S.tasks.filter(function (t) { return t.day === todayIso; });
    var sec = el("div");
    sec.style.cssText = "display:grid;gap:6px";
    var th = el("b", null, "النهاردة — " + dayName(new Date()) + " " + num(dayShort(new Date())));
    th.style.fontSize = ".88rem";
    sec.appendChild(th);
    if (!today.length) sec.appendChild(el("p", "muted", "مفيش مهام النهاردة. خد نفس وارجع بكرة."));
    today.forEach(function (t) { sec.appendChild(taskRow(t)); });
    body.appendChild(sec);

    /* الأيام الجاية: كل أسبوع مطوي */
    var later = S.tasks.filter(function (t) { return t.day > todayIso; });
    if (later.length) {
      var det = el("details");
      det.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:8px 10px";
      var sum = el("summary", null, "الخطة كلها (" + num(later.length) + " مهمة جاية)");
      sum.style.cssText = "cursor:pointer;font-size:.85rem;font-weight:700";
      det.appendChild(sum);
      var box = el("div");
      box.style.cssText = "display:grid;gap:8px;margin-top:8px";
      var byDay = {};
      later.forEach(function (t) { (byDay[t.day] = byDay[t.day] || []).push(t); });
      Object.keys(byDay).sort().forEach(function (d) {
        var g = el("div");
        g.style.cssText = "display:grid;gap:4px;border-top:1px solid var(--edge);padding-top:6px";
        var dt = new Date(d + "T00:00:00");
        var lbl = el("div", null, dayName(dt) + " " + num(dayShort(dt)));
        lbl.style.cssText = "font-size:.78rem;opacity:.8";
        g.appendChild(lbl);
        byDay[d].forEach(function (t) { g.appendChild(taskRow(t)); });
        box.appendChild(g);
      });
      det.appendChild(box);
      body.appendChild(det);
    }

    var overdue = S.tasks.filter(function (t) { return t.day < todayIso && !t.done; });
    var behind = overdue.length;
    if (behind) {
      var late = el("div"); late.style.cssText = "display:grid;gap:6px;border:1px solid rgba(255,170,70,.38);border-radius:11px;padding:10px;background:rgba(255,170,70,.06)";
      late.appendChild(el("b", null, "⏰ عليك " + num(behind) + " مهمة متراكمة"));
      late.appendChild(el("p", "muted", "ولا يهمك؛ اضغط إعادة الترتيب عشان نوزّع اللي فاضل من جديد من غير ما نمسح إنجازاتك."));
      body.appendChild(late);
    }
    var foot = el("div");
    foot.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
    foot.appendChild(btn(behind ? "أعد ترتيب الخطة (" + num(behind) + " فايت)" : "أعد ترتيب الخطة", reshuffle));
    if (!S.db) {
      var dev = el("span", "muted", "التقدم محفوظ على الجهاز");
      dev.style.fontSize = ".72rem";
      foot.appendChild(dev);
    }
    body.appendChild(foot);
  }

  function taskRow(t) {
    var row = el("label");
    row.style.cssText = "display:flex;gap:8px;align-items:center;font-size:.85rem;cursor:pointer;border:1px solid var(--edge);border-radius:9px;padding:7px 9px";
    var cb = el("input");
    cb.type = "checkbox";
    cb.checked = !!t.done;
    cb.style.cssText = "width:18px;height:18px;accent-color:var(--cyan);flex:none";
    cb.addEventListener("change", function () { toggle(t, cb.checked); title.style.textDecoration = cb.checked ? "line-through" : "none"; title.style.opacity = cb.checked ? ".55" : "1"; });
    row.appendChild(cb);
    var icon = t.kind === "lesson" ? "📖 " : t.kind === "quiz" ? "✍️ " : t.kind === "exam" ? "📄 " : "🔁 ";
    var title = el("span", null, icon + t.title);
    title.dir = "auto";
    title.style.cssText = "flex:1;line-height:1.5" + (t.done ? ";text-decoration:line-through;opacity:.55" : "");
    row.appendChild(title);
    if (t.kind === "lesson" && t.lesson_id) {
      var go = el("button", null, "افتح");
      go.type = "button";
      go.style.cssText = "font:inherit;font-size:.72rem;background:transparent;border:1px solid var(--edge);border-radius:7px;padding:2px 8px;color:inherit;cursor:pointer;flex:none";
      go.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        if (typeof window.__openLesson === "function") window.__openLesson(t.lesson_id);
        else location.hash = "#l-" + t.lesson_id;
      });
      row.appendChild(go);
    }
    return row;
  }

  /* لو فات أيام: بنوزّع اللي فاضل على الأيام الجاية من النهاردة، واللي خلّصه بيفضل خلّصه. */
  function reshuffle() {
    var today = new Date();
    var doneIds = S.doneIds.slice();
    S.tasks.forEach(function (t) { if (t.done && t.kind === "lesson" && t.lesson_id && doneIds.indexOf(t.lesson_id) < 0) doneIds.push(t.lesson_id); });
    var fresh = generate(S.lessons, doneIds, today, S.days);
    S.planId = "30d-" + iso(today);
    S.tasks = fresh;
    if (S.db) {
      S.client.from("study_plan_tasks").delete().eq("plan_id", S.planId).then(function () {
        saveNew(fresh);
      }, function () { S.db = false; });
    }
    render(document.querySelector("#" + CARD + " > div:last-child"));
  }

  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    /* خطة الـ30 يوم جوه صفحة الكورس، مش على تاب كورساتي. */
    if (!document.querySelector('.ctabs')) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var parent = document.getElementById("app");
    if (!client || !parent) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    parent.insertBefore(card, parent.firstChild);
    load(client, card);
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
