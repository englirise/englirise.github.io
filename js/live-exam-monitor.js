/* Englirise: «مراقبة الامتحانات المباشرة» — بطاقة في مركز الامتحانات للأستاذ بس.
   بتقرأ بس: exam_attempts (مين فاتح امتحان دلوقتي ولسه ما سلّمش) + exams + profiles
   + exam_results (يعرف مين سلّم) + exam_questions (وحدة الامتحان لو كل الأسئلة في وحدة واحدة).
   مفيش جداول جديدة، مفيش كتابة، مفيش تغيير في الصلاحيات.
   البطاقة بتحدّث نفسها كل 20 ثانية من غير ما الأستاذ يعمل تحديث للصفحة. */
(function () {
  "use strict";
  if (window.__lemLoaded) return;
  window.__lemLoaded = 1;

  var CARD_ID = "lem-card";
  var POLL_MS = 20000;
  /* لو الشبكة اتعلّقت، البطاقة ما تفضلش بتلف على «بنجهّز» للأبد. */
  var TIMEOUT_MS = 12000;
  var ATTEMPT_LOOKBACK_MS = 24 * 3600 * 1000;
  /* امتحان من غير مؤقت: بنعتبر الطالب «فاتح دلوقتي» لو بدأ في آخر 3 ساعات بس،
     عشان محاولة قديمة متروكة ما تفضلش ظاهرة كأنها شغالة. */
  var UNTIMED_WINDOW_MS = 3 * 3600 * 1000;
  /* حساب الديمو المخفي بقى من الدالة العامة isTestAccount لو موجودة. */
  function isTest(id) {
    try { if (typeof isTestAccount === "function") return !!isTestAccount(id); } catch (e) {}
    return false;
  }
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };

  var rows = [];
  var loadedOnce = false;
  var busy = false;
  var loadVersion = 0;
  var authSubscription = null;
  var timer = null;
  var tickTimer = null;
  var card = null, body = null, pill = null, stamp = null, sel = null, note = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  /* أي قراءة بترجع {data,error} زي عميل Supabase، بس لو عدّت 12 ثانية بترجع خطأ. */
  function q(builder) {
    return Promise.race([
      Promise.resolve(builder),
      new Promise(function (res) {
        setTimeout(function () { res({ data: null, error: { message: "timeout" } }); }, TIMEOUT_MS);
      })
    ]);
  }
  function msgFor(prefix, error) {
    var m = (error && error.message) || "";
    if (m === "timeout") return "الشبكة بطيئة والتحميل ما خلصش. جرّب «تحديث»، أو استنى البطاقة بتحاول لوحدها كل 20 ثانية.";
    return prefix + m;
  }
  function uniq(list) {
    var out = [];
    list.forEach(function (v) { if (v && out.indexOf(v) < 0) out.push(v); });
    return out;
  }
  function isAdminNow() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin()) return true; } catch (e) {}
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    return false;
  }
  function roleKnown() {
    return !!(window.EnglirisePerm && typeof window.EnglirisePerm.isAdmin === "function");
  }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function clock(ms) {
    var s = Math.max(0, Math.floor(ms / 1000));
    var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h ? (h + ":" + pad(m) + ":" + pad(sec)) : (m + ":" + pad(sec));
  }
  function hm(date) {
    try {
      return date.toLocaleTimeString("ar-EG-u-nu-latn", { hour: "numeric", minute: "2-digit" });
    } catch (e) {
      return pad(date.getHours()) + ":" + pad(date.getMinutes());
    }
  }
  function gradeName(g) { return GRADES[g] || g || ""; }

  function injectStyle() {
    if (document.getElementById("lem-style")) return;
    var st = document.createElement("style");
    st.id = "lem-style";
    st.textContent =
      '#lem-card{border:1px solid var(--edge,var(--navy-700));border-radius:14px;padding:12px;' +
      'background:var(--panel,#0f1b25);margin:0 0 14px;display:grid;gap:8px}' +
      '.lem-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}' +
      '.lem-title{display:flex;align-items:center;gap:8px;font-size:.98rem;font-weight:700}' +
      '.lem-dot{width:9px;height:9px;border-radius:50%;background:#e5484d;animation:lem-pulse 1.8s infinite}' +
      '@keyframes lem-pulse{0%{box-shadow:0 0 0 0 rgba(229,72,77,.55)}70%{box-shadow:0 0 0 9px rgba(229,72,77,0)}100%{box-shadow:0 0 0 0 rgba(229,72,77,0)}}' +
      '.lem-count{font-size:.78rem;padding:3px 10px;border-radius:99px;border:1px solid var(--brand-500);color:var(--brand-500);white-space:nowrap}' +
      '.lem-sub{margin:0;font-size:.8rem;opacity:.75;line-height:1.6}' +
      '.lem-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:2px 0 0}' +
      '.lem-sel,.lem-ref{padding:7px 10px;border-radius:9px;border:1px solid var(--edge,var(--navy-700));' +
      'background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.82rem;cursor:pointer}' +
      '.lem-body{display:grid}' +
      '.lem-row{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center;' +
      'padding:9px 0;border-top:1px solid rgba(255,255,255,.09)}' +
      '.lem-name{font-weight:700;font-size:.92rem}' +
      '.lem-meta{font-size:.78rem;opacity:.72;margin-top:2px;line-height:1.5}' +
      '.lem-side{display:flex;flex-direction:column;align-items:flex-end;gap:3px}' +
      '.lem-badge{font-size:.7rem;padding:2px 8px;border-radius:99px;border:1px solid rgba(18,200,220,.55);' +
      'color:var(--brand-500);white-space:nowrap}' +
      '.lem-left{font-size:.86rem;font-variant-numeric:tabular-nums;color:#9fe8f0;white-space:nowrap}' +
      '.lem-left.warn{color:#ffc857}.lem-left.hot{color:#ff6b6b}' +
      '.lem-start{font-size:.72rem;opacity:.6;white-space:nowrap}' +
      '.lem-empty{margin:4px 0 0;font-size:.88rem;opacity:.85}' +
      '.lem-note{margin:2px 0 0;font-size:.75rem;opacity:.6;line-height:1.7}' +
      '@media(max-width:430px){.lem-row{grid-template-columns:1fr;align-items:start}' +
      '.lem-side{flex-direction:row;align-items:center;justify-content:space-between;flex-wrap:wrap;width:100%}}';
    (document.head || document.documentElement).appendChild(st);
  }

  function build() {
    if (card || document.getElementById(CARD_ID)) { card = document.getElementById(CARD_ID); body = card && card.querySelector(".lem-body"); return !!card; }
    var area = document.querySelector(".exam-admin-area");
    if (!area) return false;
    injectStyle();
    card = el("section");
    card.id = CARD_ID;
    /* الأستاذ بس: البطاقة دي بتقرأ محاولات كل الطلاب. */
    card.setAttribute("data-ag-group", "exams");

    var head = el("div", "lem-head");
    var title = el("div", "lem-title");
    title.appendChild(el("span", "lem-dot"));
    title.appendChild(el("b", null, "مراقبة الامتحانات المباشرة"));
    head.appendChild(title);
    pill = el("span", "lem-count", "…");
    head.appendChild(pill);
    card.appendChild(head);

    card.appendChild(el("p", "lem-sub", "مين فاتح امتحان دلوقتي ولسه ما سلّمش. البطاقة بتحدّث نفسها كل 20 ثانية."));

    var bar = el("div", "lem-bar");
    sel = el("select", "lem-sel");
    sel.appendChild(new Option("كل الصفوف", ""));
    Object.keys(GRADES).forEach(function (g) {
      if (g === "skills") return;
      sel.appendChild(new Option(GRADES[g], g));
    });
    var q = new URLSearchParams(location.search).get("grade");
    if (q && GRADES[q]) sel.value = q;
    var ref = el("button", "lem-ref", "تحديث");
    ref.type = "button";
    bar.append(sel, ref);
    card.appendChild(bar);

    body = el("div", "lem-body");
    card.appendChild(body);

    stamp = el("p", "lem-note", "");
    card.appendChild(stamp);

    note = el("p", "lem-note",
      "البطاقة بتوريك مين فاتح امتحان دلوقتي، ووقت بدايته، وباقي كام دقيقة. المنصة مش بتسجّل تبديل التابات " +
      "أو الخروج من الصفحة، ومش بتوقف امتحان حد لوحدها.");
    card.appendChild(note);

    var header = area.querySelector(".exam-admin-heading");
    if (header && header.parentNode === area) header.insertAdjacentElement("afterend", card);
    else area.insertBefore(card, area.firstChild);

    ref.addEventListener("click", function () { load(); });
    sel.addEventListener("change", function () { draw(); load(); });
    draw();
    return true;
  }

  function draw() {
    if (!card || !body) return;
    var g = sel ? sel.value : "";
    var list = rows.filter(function (r) { return !g || r.grade === g; });
    body.textContent = "";

    if (pill) pill.textContent = loadedOnce ? (list.length ? (list.length === 1 ? "طالب واحد" : list.length + " طلاب") : "مفيش حد") : "…";
    if (stamp) {
      stamp.textContent = loadedOnce
        ? ("آخر تحديث " + hm(new Date()) + " · بيتحدّث لوحده كل 20 ثانية")
        : "";
    }

    if (!loadedOnce) {
      body.appendChild(el("p", "lem-empty", "بنجهّز المراقبة…"));
      return;
    }
    if (!list.length) {
      body.appendChild(el("p", "lem-empty", g
        ? ("مفيش طالب في " + gradeName(g) + " فاتح امتحان دلوقتي.")
        : "مفيش طالب فاتح امتحان دلوقتي."));
      return;
    }

    list.forEach(function (r) {
      var row = el("div", "lem-row");
      var main = el("div");
      main.appendChild(el("div", "lem-name", r.name));
      var meta = [r.title || "امتحان", gradeName(r.grade)];
      if (r.unit) meta.push("الوحدة " + r.unit);
      main.appendChild(el("div", "lem-meta", meta.join(" · ")));
      row.appendChild(main);

      var side = el("div", "lem-side");
      side.appendChild(el("span", "lem-badge", "🛡 مراقبة"));
      var left = el("div", "lem-left");
      if (r.deadline) {
        left.setAttribute("data-deadline", String(r.deadline));
        left.textContent = "⏱ باقي " + clock(r.deadline - Date.now());
        if (r.deadline - Date.now() < 60000) left.className = "lem-left hot";
        else if (r.deadline - Date.now() < 300000) left.className = "lem-left warn";
      } else {
        left.textContent = "⏱ من غير مؤقت";
      }
      side.appendChild(left);
      if (r.started) side.appendChild(el("div", "lem-start", "بدأ " + hm(new Date(r.started))));
      row.appendChild(side);
      body.appendChild(row);
    });
  }

  function tick() {
    if (!body) return;
    var now = Date.now();
    Array.prototype.forEach.call(body.querySelectorAll("[data-deadline]"), function (n) {
      var d = Number(n.getAttribute("data-deadline"));
      if (!d) return;
      var left = d - now;
      n.textContent = left > 0 ? ("⏱ باقي " + clock(left)) : "⏱ خلص وقته";
      n.className = "lem-left" + (left < 60000 ? " hot" : left < 300000 ? " warn" : "");
    });
  }

  function fail(msg) {
    if (!body) return;
    msg = msg || "تعذر تحميل المراقبة دلوقتي. جرّب «تحديث».";
    /* لو عندنا قائمة ظاهرة خلاص، منمسحهاش بسبب قراءة فشلت: بنسيبها ونوضّح إن التحديث فشل. */
    if (loadedOnce && rows.length) {
      if (stamp) stamp.textContent = "آخر تحديث فشل · بنعيد المحاولة لوحدنا كل 20 ثانية";
      return;
    }
    body.textContent = "";
    body.appendChild(el("p", "lem-empty", msg));
    if (pill) pill.textContent = "—";
    if (stamp) stamp.textContent = "";
  }

  async function load() {
    var client = sb();
    if (!client || !body) return;
    if (busy) return;
    busy = true;
    var version = ++loadVersion;
    function current() { return version === loadVersion; }
    try {
      var now = Date.now();
      var since = new Date(now - ATTEMPT_LOOKBACK_MS).toISOString();
      var ar = await q(client.from("exam_attempts")
        .select("id,user_id,exam_id,started_at,expires_at")
        .gte("started_at", since)
        .order("started_at", { ascending: false })
        .limit(300));
      if (!current()) return;
      if (ar.error) { loadedOnce = true; fail(msgFor("تعذر تحميل المحاولات: ", ar.error)); return; }
      var attempts = ar.data || [];
      if (!attempts.length) { rows = []; loadedOnce = true; draw(); return; }

      var examIds = uniq(attempts.map(function (a) { return a.exam_id; }));

      var exRes = await q(client.from("exams")
        .select("id,title,grade,closes_at,duration_minutes,bank_unit,published")
        .in("id", examIds));
      if (!current()) return;
      if (exRes.error) { loadedOnce = true; fail(msgFor("تعذر تحميل الامتحانات: ", exRes.error)); return; }
      var examById = {};
      (exRes.data || []).forEach(function (e) { examById[e.id] = e; });

      /* نسيب المحاولات اللي فعلاً شغالة: منشور + ما سلّمش + وقته ما خلصش. */
      var live = [];
      attempts.forEach(function (a) {
        if (isTest(a.user_id)) return;
        var ex = examById[a.exam_id];
        if (!ex || !ex.published) return;
        var started = Date.parse(a.started_at) || 0;
        var deadline = null;
        if (ex.duration_minutes != null) {
          deadline = a.expires_at ? Date.parse(a.expires_at)
            : (started ? started + ex.duration_minutes * 60000 : 0);
          if (ex.closes_at) {
            var closes = Date.parse(ex.closes_at);
            if (closes && (!deadline || closes < deadline)) deadline = closes;
          }
          if (!deadline || deadline <= now) return;
        } else {
          /* من غير مؤقت: بنعتبره فاتح دلوقتي لو بدأ في آخر 3 ساعات. */
          if (!started || now - started > UNTIMED_WINDOW_MS) return;
          deadline = null;
        }
        live.push({ a: a, ex: ex, started: started, deadline: deadline });
      });

      if (!live.length) { rows = []; loadedOnce = true; draw(); return; }

      var userIds = uniq(live.map(function (x) { return x.a.user_id; }));
      var liveExamIds = uniq(live.map(function (x) { return x.a.exam_id; }));

      var res = await Promise.all([
        q(client.from("profiles").select("id,full_name,grade").in("id", userIds)),
        q(client.from("exam_results").select("exam_id,user_id").in("user_id", userIds)),
        q(client.from("exam_questions").select("exam_id,unit").in("exam_id", liveExamIds).not("unit", "is", null).limit(2000)),
        q(client.from("admins").select("user_id"))
      ]);
      if (!current()) return;
      var pfRes = res[0], rsRes = res[1], qRes = res[2], adRes = res[3];
      if (pfRes.error) { loadedOnce = true; fail(msgFor("تعذر تحميل أسماء الطلاب: ", pfRes.error)); return; }

      var profById = {};
      (pfRes.data || []).forEach(function (p) { profById[p.id] = p; });
      var submitted = {};
      (rsRes.data || []).forEach(function (r) { submitted[r.exam_id + "|" + r.user_id] = 1; });
      var adminIds = {};
      (adRes.data || []).forEach(function (a) { adminIds[a.user_id] = 1; });
      var unitsByExam = {};
      (qRes.data || []).forEach(function (q) {
        if (q.unit == null) return;
        unitsByExam[q.exam_id] = unitsByExam[q.exam_id] || [];
        if (unitsByExam[q.exam_id].indexOf(q.unit) < 0) unitsByExam[q.exam_id].push(q.unit);
      });

      var out = [];
      live.forEach(function (x) {
        var a = x.a, ex = x.ex;
        if (adminIds[a.user_id]) return;
        if (submitted[a.exam_id + "|" + a.user_id]) return;
        var units = unitsByExam[a.exam_id] || [];
        var unit = ex.bank_unit != null ? ex.bank_unit : (units.length === 1 ? units[0] : null);
        var p = profById[a.user_id];
        out.push({
          name: (p && p.full_name) || "طالب",
          title: ex.title,
          grade: ex.grade,
          unit: unit,
          started: x.started,
          deadline: x.deadline
        });
      });

      out.sort(function (x, y) {
        if (!!x.deadline !== !!y.deadline) return x.deadline ? -1 : 1;
        if (x.deadline && y.deadline && x.deadline !== y.deadline) return x.deadline - y.deadline;
        return (y.started || 0) - (x.started || 0);
      });

      rows = out;
      loadedOnce = true;
      draw();
    } catch (e) {
      if (!current()) return;
      loadedOnce = true;
      fail("تعذر تحميل المراقبة دلوقتي. جرّب «تحديث».");
    } finally {
      if (current()) busy = false;
    }
  }

  function startPolling() {
    var client = sb();
    try {
      if (authSubscription && authSubscription.unsubscribe) authSubscription.unsubscribe();
      if (client && client.auth && client.auth.onAuthStateChange) {
        var authResult = client.auth.onAuthStateChange(function () {
          /* أي نتيجة بدأت بحساب قديم لا يجوز أن تظهر بعد تبديل الحساب أو تسجيل الخروج. */
          loadVersion++;
          busy = false;
          rows = [];
          loadedOnce = false;
          draw();
          if (!document.hidden) load();
        });
        authSubscription = authResult && authResult.data && authResult.data.subscription;
      }
    } catch (e) {}
    if (timer) clearInterval(timer);
    timer = setInterval(function () {
      if (document.hidden) return;
      load();
    }, POLL_MS);
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(function () {
      if (!document.hidden) tick();
    }, 1000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && loadedOnce) load();
    });
  }

  function hook() {
    if (!build()) return false;
    if (!loadedOnce && !busy) load();
    return true;
  }

  function start() {
    if (hook()) { startPolling(); return; }
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      /* الأستاذ بس. المساعدين مالهمش قراءة على exam_attempts، والطلاب عمرهم ما يشوفوا اللوحة. */
      if (roleKnown() && !isAdminNow()) { clearInterval(iv); return; }
      if (roleKnown() || (document.getElementById("admin-panel") && !document.getElementById("admin-panel").hidden)) {
        if (hook()) { clearInterval(iv); startPolling(); return; }
      }
      if (tries > 240) clearInterval(iv);
    }, 500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
