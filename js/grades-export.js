/* Englirise: تصدير درجات الطلاب إلى Excel — an admin-only grades workbook.
   One file, two sheets: every student/exam/score/date, and a per-student summary.
   Real .xlsx (built by js/xlsx-lite.js) so Arabic opens correctly in Excel.
   Read-only: it reads existing tables and downloads a file in the browser.
   Nothing is sent to anyone. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  /* حساب تجريبي مخفي: بقى من الدالة العامة isTestAccount لو موجودة.
     مفيش أي معرّف حساب مكتوب في الكود. */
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
    return d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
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

  var card = null, btn = null, sel = null, status = null;

  function build() {
    if (card || document.getElementById("gx-card")) return;
    var panel = document.getElementById("admin-panel");
    if (!panel) return;
    card = el("section", null, "margin:18px 0 0;padding:14px;border:1px solid var(--edge,var(--navy-700));border-radius:14px;background:var(--panel,#0f1b25)");
    card.id = "gx-card";
    var head = el("div", null, "display:flex;flex-wrap:wrap;align-items:center;gap:10px;justify-content:space-between");
    var t = el("div", null, "");
    t.appendChild(el("b", "تصدير الدرجات (Excel)", "font-size:1.05rem"));
    t.appendChild(el("p", "ملف واحد فيه كل الطلبة وامتحاناتهم ودرجاتهم وتواريخها، بيفتح في Excel بالعربي.", "margin:4px 0 0;font-size:.85rem;color:var(--muted,#8fb2c4)"));
    head.appendChild(t);
    var bar = el("div", null, "display:flex;gap:8px;flex-wrap:wrap");
    sel = el("select", null, "padding:9px 10px;border-radius:8px;border:1px solid var(--edge,var(--navy-700));background:var(--bg,#08131b);color:var(--ink,#e8f4ff);font:inherit;font-size:.85rem");
    sel.appendChild(new Option("كل الصفوف", ""));
    Object.keys(GRADES).forEach(function (g) { sel.appendChild(new Option(GRADES[g], g)); });
    var q = new URLSearchParams(location.search).get("grade");
    if (q && GRADES[q]) sel.value = q;
    btn = el("button", "⬇ نزّل ملف الدرجات", "font:700 .9rem/1.2 system-ui,Tahoma,sans-serif;padding:10px 16px;border-radius:10px;border:1px solid var(--brand-500);background:#0B2230;color:var(--brand-500);cursor:pointer");
    btn.type = "button";
    bar.append(sel, btn);
    head.appendChild(bar);
    card.appendChild(head);
    status = el("p", null, "margin:8px 0 0;font-size:.8rem;color:var(--muted,#8fb2c4)");
    card.appendChild(status);
    btn.addEventListener("click", function () { run(); });
    panel.appendChild(card);
  }

  async function run() {
    var client = sb();
    if (!client) return;
    if (!window.XlsxLite) { status.textContent = "أداة الملف مش محمّلة، جرّب تحديث الصفحة."; return; }
    btn.disabled = true;
    status.textContent = "بنجهّز الملف...";
    try {
      var s = await client.auth.getSession();
      var me = s && s.data && s.data.session ? s.data.session.user.id : "";
      if (!me) throw new Error("انتهت جلسة الدخول. سجّل دخولك تاني.");
      var admin = await client.from("admins").select("user_id").eq("user_id", me).maybeSingle();
      var before = await client.auth.getSession();
      var beforeUser = before && before.data && before.data.session && before.data.session.user;
      if (!admin || admin.error || !admin.data || !beforeUser || beforeUser.id !== me) throw new Error("صلاحية تصدير الدرجات للأدمن فقط.");
      var grade = sel.value;
      var data = await Promise.all([
        all(client, "profiles", "id,full_name,grade"),
        all(client, "exams", "id,title,grade"),
        all(client, "exam_results", "user_id,exam_id,score,total,created_at")
      ]);
      var after = await client.auth.getSession();
      var afterUser = after && after.data && after.data.session && after.data.session.user;
      if (!afterUser || afterUser.id !== me) throw new Error("الحساب اتغيّر أثناء تجهيز الملف. ابدأ التصدير من جديد.");
      var examTitle = {}, examGrade = {};
      data[1].forEach(function (e) { examTitle[e.id] = e.title; examGrade[e.id] = e.grade; });
      var students = {}, order = [];
      data[0].forEach(function (p) {
        if (!p.id || p.id === me || isTest(p.id)) return;
        if (grade && p.grade !== grade) return;
        students[p.id] = { name: p.full_name || "طالب", grade: p.grade };
        order.push(p.id);
      });
      var detail = [], byUser = {};
      data[2].forEach(function (r) {
        var st = students[r.user_id];
        if (!st) return;
        var pct = r.total > 0 ? Math.round(r.score / r.total * 100) : "";
        detail.push([st.name, GRADES[st.grade] || st.grade || "", examTitle[r.exam_id] || "امتحان", r.score, r.total, pct, cairoDay(r.created_at)]);
        var agg = byUser[r.user_id] = byUser[r.user_id] || { n: 0, sum: 0, best: 0, last: "" };
        if (r.total > 0) { agg.n++; agg.sum += r.score / r.total * 100; agg.best = Math.max(agg.best, Math.round(r.score / r.total * 100)); }
        var d = cairoDay(r.created_at);
        if (d > agg.last) agg.last = d;
      });
      detail.sort(function (a, b) { return String(a[0]).localeCompare(String(b[0]), "ar") || String(a[6]).localeCompare(String(b[6])); });
      var summary = order.filter(function (id) { return byUser[id]; }).map(function (id) {
        var st = students[id], a = byUser[id];
        return [st.name, GRADES[st.grade] || st.grade || "", a.n, a.n ? Math.round(a.sum / a.n) : "", a.best, a.last];
      }).sort(function (a, b) { return String(a[0]).localeCompare(String(b[0]), "ar"); });

      var head = ["اسم الطالب", "الصف", "الامتحان", "الدرجة", "من", "النسبة %", "التاريخ"];
      var blob = window.XlsxLite.build([
        { name: "الدرجات", rows: [head].concat(detail) },
        { name: "ملخص", rows: [["اسم الطالب", "الصف", "عدد الامتحانات", "متوسط %", "أعلى %", "آخر امتحان"]].concat(summary) }
      ]);
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "englirise-grades-" + new Date().toISOString().slice(0, 10) + ".xlsx";
      a.hidden = true;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      status.textContent = detail.length ? (detail.length + " سطر درجات في الملف.") : "مفيش درجات مسجّلة في النطاق ده لحد دلوقتي.";
    } catch (e) {
      status.textContent = "تعذر تجهيز الملف: " + (e && e.message ? e.message : "");
    } finally {
      btn.disabled = false;
    }
  }

  async function init() {
    var client = sb();
    if (!client) return;
    var s = await client.auth.getSession();
    if (!s || !s.data || !s.data.session) return;
    var adm = await client.from("admins").select("user_id").eq("user_id", s.data.session.user.id).maybeSingle();
    if (!adm || !adm.data) return;
    build();
  }

  /* Was a 900ms timer for up to 60 rounds: it only waits for the admin panel. */
  var stopTimer = null;
  var tryInit = function () {
    if (!document.getElementById("admin-panel")) return;
    init().then(function () { if (card && stopTimer) { stopTimer(); stopTimer = null; } }).catch(function () {});
  };
  if (window.engOnChange) stopTimer = window.engOnChange(tryInit); else tryInit();
})();
