/* Englirise: تنبيهات المنصة — in-platform notifications for new lessons and exams.
   Inside the site only: a bell with a count badge and a short list. Nothing is sent
   to anyone - no WhatsApp, SMS, email or push. Read state lives in this browser,
   per student. No database writes, no new tables. */
(function () {
  "use strict";
  var path = location.pathname;
  if (!(/course\.html$/.test(path) || /index\.html$/.test(path) || /\/$/.test(path))) return;

  /* نص من «نصوص الموقع» لو المحرك محمّل، وإلا النص الأصلي. */
  function NT(k, f) { try { return (window.engText && window.engText(k)) || f; } catch (e) { return f; } }
  var SB = null;
  function sb() {
    if (SB && SB.from) return SB;
    if (window.__sb && window.__sb.from) { SB = window.__sb; return SB; }
    try { if (typeof db !== "undefined" && db && db.from) { SB = db; return SB; } } catch (e) {}
    try { if (typeof client !== "undefined" && client && client.from) { SB = client; return SB; } } catch (e) {}
    return null;
  }
  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function fmt(d) {
    try { return new Date(d).toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "long" }); } catch (e) { return ""; }
  }

  var seenKey = "", items = [], panel = null, bell = null, badge = null;

  /* «مقروء» على الحساب: بنقرا آخر وقت شافه الطالب من جدول notification_state،
     فأي جهاز يدخل منه بيلاقي نفس الحالة. المتصفح بقى كاش سريع بس. */
  var seenMs = 0;
  function seenAt() { return seenMs || 0; }
  function markSeen() {
    seenMs = Date.now();
    try { localStorage.setItem(seenKey, new Date(seenMs).toISOString()); } catch (e) {}
    paintBadge(0);
    var c = sb();
    if (!c || !activeUid) return;
    c.rpc("mark_notifications_seen").then(function () {}, function () {});
  }
  function loadSeen(uid) {
    var c = sb();
    if (!c) return Promise.resolve(0);
    return c.rpc("my_notification_seen").then(function (r) {
      var v = r && r.data;
      seenMs = v ? (Date.parse(v) || 0) : 0;
      return seenMs;
    }, function () { return 0; });
  }
  function paintBadge(n) {
    if (!badge) return;
    badge.textContent = n > 9 ? "9+" : String(n);
    badge.hidden = !n;
  }
  function unread() {
    var s = seenAt(), now = Date.now();
    /* بنعدّ الجديد بس: الأحدث من آخر زيارة، واللي وقته جه فعلًا —
       امتحان هيفتح بكرة مش تنبيه «جديد» النهاردة. */
    return items.filter(function (it) {
      var t = Date.parse(it.at);
      return t > s && t <= now;
    }).length;
  }

  function buildBell() {
    if (bell || document.getElementById("nc-bell")) return;
    bell = el("button", null, "position:relative;display:inline-flex;align-items:center;justify-content:center;width:38px;height:38px;border-radius:50%;border:1px solid var(--edge,var(--navy-700));background:var(--panel,#0f1b25);color:var(--ink,#e8f4ff);cursor:pointer;font-size:17px;line-height:1;padding:0");
    bell.type = "button";
    bell.id = "nc-bell";
    bell.setAttribute("aria-label", NT("notify.label", "التنبيهات"));
    bell.title = NT("notify.title", "تنبيهات: دروس وامتحانات جديدة");
    /* أيقونة جرص SVG بدل الإيموجي: الإيموجي بيطلع مربع فاضي على أي جهاز مفيهوش خط إيموجي */
    var bsvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    bsvg.setAttribute("viewBox", "0 0 24 24");
    bsvg.setAttribute("width", "19"); bsvg.setAttribute("height", "19");
    bsvg.setAttribute("fill", "none"); bsvg.setAttribute("stroke", "currentColor");
    bsvg.setAttribute("stroke-width", "1.8"); bsvg.setAttribute("stroke-linecap", "round");
    bsvg.setAttribute("stroke-linejoin", "round"); bsvg.setAttribute("aria-hidden", "true");
    bsvg.style.display = "block";
    bsvg.innerHTML = '<path d="M18 8a6 6 0 1 0-12 0c0 5-2 6.5-2 6.5h16S18 13 18 8"/><path d="M10.3 19a2 2 0 0 0 3.4 0"/>';
    bell.appendChild(bsvg);
    badge = el("span", null, "position:absolute;top:-4px;inset-inline-end:-4px;min-width:18px;height:18px;border-radius:9px;background:#e5484d;color:#fff;font:700 11px/18px system-ui,Tahoma,sans-serif;text-align:center;padding:0 4px;box-sizing:border-box");
    badge.hidden = true;
    bell.appendChild(badge);
    bell.addEventListener("click", togglePanel);
    var tb = document.getElementById("tb");
    if (tb && tb.parentNode) tb.parentNode.insertBefore(bell, tb);
    else if (document.body) {
      bell.style.cssText += ";position:fixed;top:calc(env(safe-area-inset-top,0px) + 10px);inset-inline-end:10px;z-index:59";
      document.body.appendChild(bell);
    }
  }

  function buildPanel() {
    if (panel) return panel;
    panel = el("div", null, "position:fixed;z-index:120;top:calc(env(safe-area-inset-top,0px) + 58px);inset-inline-end:10px;width:min(360px,calc(100vw - 20px));max-height:70vh;overflow:auto;background:var(--panel,#0f1b25);color:var(--ink,#e8f4ff);border:1px solid var(--edge,var(--navy-700));border-radius:14px;box-shadow:0 18px 40px rgba(0,0,0,.45);padding:12px;box-sizing:border-box");
    panel.id = "nc-panel";
    panel.hidden = true;
    document.body.appendChild(panel);
    document.addEventListener("click", function (ev) {
      if (!panel || panel.hidden) return;
      if (panel.contains(ev.target) || (bell && bell.contains(ev.target))) return;
      panel.hidden = true;
    });
    return panel;
  }

  function render() {
    if (!panel) return;
    panel.textContent = "";
    var head = el("div", null, "display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 8px");
    head.appendChild(el("b", NT("notify.head", "الجديد عندك"), "font-size:1rem"));
    var close = el("button", "✕", "border:0;background:none;color:var(--muted,#8fb2c4);font-size:16px;cursor:pointer;padding:2px 6px");
    close.type = "button";
    close.setAttribute("aria-label", NT("notify.close", "إغلاق"));
    close.addEventListener("click", function () { panel.hidden = true; });
    head.appendChild(close);
    panel.appendChild(head);
    if (!items.length) {
      panel.appendChild(el("p", NT("notify.empty", "مفيش جديد دلوقتي. أي درس أو امتحان ينزل هيظهر هنا."), "margin:0;font-size:.9rem;color:var(--muted,#8fb2c4);line-height:1.6"));
      return;
    }
    items.slice(0, 12).forEach(function (it) {
      var row = el("a", null, "display:block;text-decoration:none;color:inherit;padding:10px;border-radius:10px;margin:0 0 6px;background:rgba(18,200,220,.08);border:1px solid var(--edge,var(--navy-700))");
      row.href = "#";
      var kLabel = it.kind === "exam" ? NT("notify.kind.exam", "امتحان جديد") : (it.kind === "reply" ? NT("notify.kind.reply", "رد على سؤالك") : NT("notify.kind.lesson", "درس جديد"));
      var kBg = it.kind === "exam" ? "#3b2f6b" : "#123a3f";
      var kFg = it.kind === "exam" ? "#c9b8ff" : "#7ff0ff";
      var kind = el("span", kLabel, "display:inline-block;max-width:100%;font-size:.7rem;font-weight:700;line-height:1.5;padding:2px 8px;border-radius:999px;white-space:normal;background:" + kBg + ";color:" + kFg);
      row.appendChild(kind);
      row.appendChild(el("div", it.title, "margin:6px 0 2px;font-weight:700;font-size:.92rem;line-height:1.5"));
      row.appendChild(el("small", fmt(it.at), "color:var(--muted,#8fb2c4);font-size:.75rem"));
      row.addEventListener("click", function (ev) {
        ev.preventDefault();
        panel.hidden = true;
        if (it.kind === "lesson") location.hash = "#l-" + it.id;
        else if (it.kind === "reply") location.href = "/profile.html#tickets";
        else openExam(it.id, it.title);
      });
      panel.appendChild(row);
    });
  }

  function togglePanel() {
    buildPanel();
    panel.hidden = !panel.hidden;
    if (!panel.hidden) { render(); markSeen(); }
  }

  function openExam(id, title) {
    var tabs = [].slice.call(document.querySelectorAll(".ctab"));
    var tab = tabs.filter(function (b) { return /الامتحانات/.test(b.textContent || ""); })[0];
    if (tab) tab.click();
    setTimeout(function () {
      var nodes = [].slice.call(document.querySelectorAll("#student-exams *")).filter(function (n) {
        return !n.children.length && n.textContent.trim() === String(title).trim();
      });
      var t = nodes[0];
      if (!t) return;
      var card = t.closest("div,li,article") || t;
      try { card.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (e) { card.scrollIntoView(); }
      card.style.outline = "2px solid var(--brand-500)";
      setTimeout(function () { card.style.outline = ""; }, 2600);
    }, 450);
  }

  var loadVersion = 0;
  var activeUid = "";

  async function load() {
    var version = ++loadVersion;
    var client = sb();
    if (!client) return;
    var sessionRes = await client.auth.getSession();
    if (version !== loadVersion) return;
    var session = sessionRes && sessionRes.data && sessionRes.data.session;
    /* جلسة منتهية = زائر: مش بنبعت admins/profiles على الفاضي ونجيب 401. */
    if (session && session.expires_at && session.expires_at * 1000 <= Date.now() + 30000) session = null;
    var uid = session && session.user && session.user.id;
    if (!uid) {
      activeUid = "";
      items = [];
      seenKey = "";
      paintBadge(0);
      if (panel) render();
      return;
    }
    activeUid = uid;
    var who = await Promise.all([
      client.from("admins").select("user_id").eq("user_id", uid).maybeSingle(),
      client.from("profiles").select("grade").eq("id", uid).maybeSingle()
    ]);
    if (version !== loadVersion || activeUid !== uid) return;
    var adm = who[0], p = who[1];
    if (adm && adm.data) {
      items = []; seenKey = ""; paintBadge(0); if (panel) render(); return;
    }
    var grade = p && p.data && p.data.grade;
    if (!grade) {
      items = []; seenKey = ""; paintBadge(0); if (panel) render(); return;
    }
    /* مفتاح التنبيه لكل صف من تاب «المميزات»: لو مقفول، الجرس مبيظهرش للصف ده. */
    try {
      var fr = await client.rpc("feature_flags");
      var flags = (fr && fr.data) || {};
      if (flags["notify_" + grade] === false) {
        items = []; seenKey = ""; paintBadge(0);
        if (bell) bell.hidden = true;
        if (panel) render();
        return;
      }
      if (bell) bell.hidden = false;
    } catch (e) {}
    var both = await Promise.all([
      client.from("courses").select("id").eq("published", true).eq("grade", grade),
      client.from("exams").select("id,title,created_at,opens_at").eq("published", true).eq("grade", grade).limit(20)
    ]);
    if (version !== loadVersion || activeUid !== uid) return;
    var cs = both[0], exams = both[1];
    if ((cs && cs.error) || (exams && exams.error)) return;
    var ids = ((cs && cs.data) || []).map(function (c) { return c.id; });
    var lessons = ids.length ? await client.from("lessons").select("id,title,created_at").eq("published", true).in("course_id", ids).order("created_at", { ascending: false }).limit(20) : { data: [] };
    if (version !== loadVersion || activeUid !== uid) return;
    if (lessons && lessons.error) return;
    var out = [];
    ((lessons && lessons.data) || []).forEach(function (l) {
      if (l.created_at) out.push({ kind: "lesson", id: l.id, title: l.title, at: l.created_at });
    });
    ((exams && exams.data) || []).forEach(function (x) {
      var at = x.created_at || x.opens_at;
      if (at) out.push({ kind: "exam", id: x.id, title: x.title, at: at });
    });
    /* ردود مستر كريم على أسئلة الطلبة: من ticket_messages مباشرة، عشان
       الطالب يعرف إن فيه رد من غير ما يفتح صفحته (كريم ٢٩ ديسمبر). */
    try {
      var reps = await client.from("ticket_messages").select("id,ticket_id,created_at").eq("sender", "teacher").is("read_by_student_at", null).order("created_at", { ascending: false }).limit(10);
      if (version !== loadVersion || activeUid !== uid) return;
      ((reps && reps.data) || []).forEach(function (m) {
        if (m.created_at) out.push({ kind: "reply", id: m.ticket_id, title: NT("notify.kind.replyTitle", "ردّ مستر كريم على سؤالك — افتح «تذاكر الدعم»"), at: m.created_at });
      });
    } catch (e) {}
    out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    items = out.slice(0, 12);
    seenKey = "engl-notif-seen:" + uid;
    await loadSeen(uid);
    if (version !== loadVersion || activeUid !== uid) return;
    if (!seenMs) { markSeen(); paintBadge(0); }
    else paintBadge(unread());
    if (panel && !panel.hidden) render();
  }

  function start() {
    buildBell();
    load().catch(function () {});
    var client = sb();
    if (client && client.auth && client.auth.onAuthStateChange) {
      client.auth.onAuthStateChange(function () {
        loadVersion++;
        activeUid = "";
        items = [];
        seenKey = "";
        paintBadge(0);
        if (panel) render();
        Promise.resolve().then(function () { load().catch(function () {}); });
      });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  // The header can be re-rendered by the page; keep the bell in place.
  /* Was setInterval(..., 2500): it exists only to notice the header being
     re-rendered. A DOM change is the event; watch for that instead. */
  var putBellBack = function () {
    if (bell && !document.body.contains(bell)) {
      var tb = document.getElementById("tb");
      if (tb && tb.parentNode) { tb.parentNode.insertBefore(bell, tb); bell.style.position = "relative"; }
    }
  };
  if (window.engOnChange) window.engOnChange(putBellBack); else putBellBack();
})();
