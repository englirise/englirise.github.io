/* Englirise: الطلبة اللي فاتهم امتحان — admin/teacher card.
   Read-only. It reads published exams whose window has closed, compares them with exam_results
   and exam_attempts, and lists the students of that grade who never submitted.
   Nothing is written, nothing is sent to anyone. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (document.getElementById("me-card")) return;

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  /* حساب تجريبي مخفي: من الدالة العامة isTestAccount لو موجودة. مفيش معرّف في الكود. */
  function isTest(id) {
    try { if (typeof isTestAccount === "function") return !!isTestAccount(id); } catch (e) {}
    return false;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function el(tag, text, css) {
    var n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (css) n.style.cssText = css;
    return n;
  }
  function cairoDay(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("ar-EG-u-nu-latn", { timeZone: "Africa/Cairo", day: "numeric", month: "long" });
  }
  async function all(client, table, cols) {
    var out = [], from = 0;
    for (;;) {
      var r = await client.from(table).select(cols).range(from, from + 999);
      if (r && r.error) throw r.error;
      var rows = (r && r.data) || [];
      out = out.concat(rows);
      if (rows.length < 1000) return out;
      from += 1000;
      if (from > 30000) return out;
    }
  }

  var card = null, sel = null, status = null, body = null, btn = null;

  function build() {
    if (card || document.getElementById("me-card")) return;
    var panel = document.getElementById("admin-panel");
    if (!panel) return;
    card = el("section", null, "margin:18px 0 0;padding:14px;border:1px solid var(--edge,var(--navy-700));border-radius:14px;background:var(--panel,#0f1b25)");
    card.id = "me-card";
    var head = el("div", null, "display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between");
    var t = el("div", null, "");
    t.appendChild(el("b", "الطلبة اللي فاتهم امتحان", "font-size:1.05rem"));
    t.appendChild(el("p", "الامتحانات اللي قفلت والطالب ماسلّمش فيها. قراءة بس، ومش بيتبعت لحد.", "margin:4px 0 0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    head.appendChild(t);
    var bar = el("div", null, "display:flex;gap:8px;flex-wrap:wrap");
    sel = el("select", null, "padding:9px 10px;border-radius:8px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.85rem");
    sel.appendChild(new Option("كل الصفوف", ""));
    Object.keys(GRADES).forEach(function (g) { sel.appendChild(new Option(GRADES[g], g)); });
    var q = new URLSearchParams(location.search).get("grade");
    if (q && GRADES[q]) sel.value = q;
    btn = el("button", "🔄 اعرض تاني", "font:700 .9rem/1.2 system-ui,Tahoma,sans-serif;padding:10px 16px;border-radius:10px;border:1px solid var(--brand-500);background:#0B2230;color:var(--brand-500);cursor:pointer");
    btn.type = "button";
    bar.append(sel, btn);
    head.appendChild(bar);
    card.appendChild(head);
    status = el("p", null, "margin:8px 0 0;font-size:.8rem;color:var(--muted,#8fb2c4)");
    card.appendChild(status);
    body = el("div", null, "margin-top:8px");
    card.appendChild(body);
    btn.addEventListener("click", function () { load(); });
    // Self-healing: if the first read stalls, any click on the card tries again.
    card.addEventListener("click", function () { if (status && /بنجهّز/.test(status.textContent)) load(); }, true);
    sel.addEventListener("change", function () { render(lastRows); });
    panel.appendChild(card);
  }

  var lastRows = [];
  var loadVersion = 0;
  var activeUid = null;

  function render(rows) {
    body.textContent = "";
    var grade = sel.value;
    var shown = rows.filter(function (r) { return !grade || r.grade === grade; });
    if (!shown.length) {
      status.textContent = rows.length ? "مفيش طلبة فاتهم امتحان في الصف ده." : "مفيش امتحانات قفلت لسه، أو كل الطلبة سلّموا.";
      return;
    }
    var byExam = {};
    shown.forEach(function (r) { (byExam[r.exam] = byExam[r.exam] || []).push(r); });
    status.textContent = shown.length + " حالة في " + Object.keys(byExam).length + " امتحان.";
    Object.keys(byExam).forEach(function (examTitle) {
      var box = el("div", null, "margin:10px 0 0;padding:10px;border:1px solid var(--edge,var(--navy-700));border-radius:10px");
      box.appendChild(el("b", examTitle, "font-size:.95rem"));
      var list = el("div", null, "margin-top:6px;display:grid;gap:6px");
      byExam[examTitle].forEach(function (r) {
        var row = el("div", null, "display:flex;flex-wrap:wrap;gap:8px;align-items:baseline;font-size:.85rem");
        row.appendChild(el("span", r.name, "font-weight:600"));
        row.appendChild(el("span", "قفل " + r.closed, "color:var(--muted,#8fb2c4)"));
        row.appendChild(el("span", r.note, r.note.indexOf("بدأ") === 0 ? "color:#e8a13c" : "color:#e74c3c"));
        list.appendChild(row);
      });
      box.appendChild(list);
      body.appendChild(box);
    });
  }

  async function load() {
    var client = sb();
    if (!client) return;
    var version = ++loadVersion;
    btn.disabled = true;
    status.textContent = "بنجهّز القايمة...";
    body.textContent = "";
    try {
      var s = await client.auth.getSession();
      var me = s && s.data && s.data.session ? s.data.session.user.id : "";
      if (!me) { status.textContent = "محتاج تسجيل دخول."; btn.disabled = false; return; }
      if (version !== loadVersion || !document.body.contains(card)) return;
      activeUid = me;
      var adm = await client.from("admins").select("user_id").eq("user_id", me).maybeSingle();
      var authAfterAdmin = await client.auth.getSession();
      var uidAfterAdmin = authAfterAdmin && authAfterAdmin.data && authAfterAdmin.data.session ? authAfterAdmin.data.session.user.id : "";
      if (version !== loadVersion || uidAfterAdmin !== me || !document.body.contains(card)) return;
      if (!adm || adm.error || !adm.data) { card.remove(); card = null; return; }
      var data = await Promise.all([
        all(client, "exams", "id,title,grade,published,closes_at"),
        all(client, "profiles", "id,full_name,grade"),
        all(client, "exam_results", "user_id,exam_id"),
        all(client, "exam_attempts", "user_id,exam_id")
      ]);
      var authAfterData = await client.auth.getSession();
      var uidAfterData = authAfterData && authAfterData.data && authAfterData.data.session ? authAfterData.data.session.user.id : "";
      if (version !== loadVersion || uidAfterData !== me || !document.body.contains(card)) return;
      var now = Date.now();
      var closed = data[0].filter(function (e) {
        if (!e.published || !e.closes_at) return false;
        var t = new Date(e.closes_at).getTime();
        return !isNaN(t) && t < now;
      });
      if (!closed.length) { lastRows = []; status.textContent = "مفيش امتحانات قفلت لسه."; btn.disabled = false; return; }
      var done = {}, started = {};
      data[2].forEach(function (r) { done[r.user_id + "|" + r.exam_id] = 1; });
      data[3].forEach(function (r) { started[r.user_id + "|" + r.exam_id] = 1; });
      var rows = [];
      closed.forEach(function (e) {
        data[1].forEach(function (p) {
          if (!p.id || p.id === me || isTest(p.id)) return;
          if (!p.grade || p.grade !== e.grade) return;
          var k = p.id + "|" + e.id;
          if (done[k]) return;
          rows.push({
            name: p.full_name || "طالب",
            grade: p.grade,
            exam: e.title || "امتحان",
            closed: cairoDay(e.closes_at),
            note: started[k] ? "بدأ وماسلّمش" : "ماسلّمش خالص"
          });
        });
      });
      rows.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), "ar"); });
      lastRows = rows;
      render(rows);
    } catch (err) {
      status.textContent = "حصلت مشكلة في القراءة، جرّب تاني.";
    }
    btn.disabled = false;
  }

  function watchAuth() {
    var client = sb();
    if (!client || !client.auth || !client.auth.onAuthStateChange) return false;
    client.auth.onAuthStateChange(function (_event, session) {
      var nextUid = session && session.user ? session.user.id : null;
      if (nextUid === activeUid) return;
      activeUid = nextUid;
      loadVersion++;
      lastRows = [];
      if (body) body.textContent = "";
      if (status) status.textContent = nextUid ? "الحساب اتغير، بنراجع الصلاحيات..." : "محتاج تسجيل دخول.";
      if (nextUid && card) load();
    });
    return true;
  }

  var authTries = 0;
  var authTimer = setInterval(function () {
    authTries++;
    if (watchAuth() || authTries >= 40) clearInterval(authTimer);
  }, 500);

  var tries = 0;
  (function wait() {
    if (document.getElementById("admin-panel")) {
      build();
      if (card) {
        // The first query can fire before the page's client is ready and stall. Retry until one attempt
        // fills the card, driven by page activity as well as a timer.
        load();
        var lastTry = Date.now();
        var kicks = 0;
        var kick = function () {
          if (!card || !status || !/بنجهّز/.test(status.textContent)) return;
          if (kicks >= 3) { status.textContent = "مش قادر أجيب القايمة دلوقتي، افتح الصفحة تاني."; btn.disabled = false; return; }
          if (Date.now() - lastTry < 3000) return;
          lastTry = Date.now();
          kicks++;
          load();
        };
        try { new MutationObserver(kick).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
        if (window.engOnChange) window.engOnChange(kick); else kick();
      }
      return;
    }
    if (++tries > 40) return;
    setTimeout(wait, 300);
  })();
})();
