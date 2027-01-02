/* شهادة إتمام الوحدة (كريم، ٢ يناير ٢٠٢٧).
   لما الطالب يخلّص كل دروس وحدة، بيظهر جنب الوحدة زرار «شهادتك جاهزة 🎓».
   الضغط بيسجّل الشهادة في الداتابيز (issue_unit_certificate) ويفتح ورقة قابلة
   للطباعة أو الحفظ PDF من المتصفح. قراءة + إصدار واحد، ومفيش أي كتابة تانية. */
(function () {
  "use strict";
  if (window.__engUnitCert) return;
  window.__engUnitCert = true;
  if (!/course\.html$/.test(location.pathname)) return;

  var BASE = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  function store() {
    try { return JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null"); } catch (e) { return null; }
  }
  function tok() { var j = store(); return (j && j.access_token) || null; }
  function uid() { var j = store(); return (j && j.user && j.user.id) || null; }

  function q(path, auth) {
    var h = { apikey: KEY };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(BASE + "/rest/v1/" + path, { headers: h, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function rpc(name, body, auth) {
    return fetch(BASE + "/rest/v1/rpc/" + name, {
      method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json", Authorization: "Bearer " + auth },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  function certHTML(info, unitName) {
    var when = new Date(info.issued_at || Date.now()).toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة إتمام وحدة — ' + info.student_name + '</title>' +
      '<style>@page{size:A4 landscape;margin:12mm}body{margin:0;font-family:"Cairo",system-ui,Arial,sans-serif;background:#f4f8fb;display:grid;place-items:center;min-height:100vh}' +
      '.sheet{width:960px;max-width:96vw;background:#fff;border:2px solid #0e8fa3;border-radius:18px;padding:46px 54px;position:relative;box-shadow:0 20px 60px rgba(9,26,40,.12)}' +
      '.sheet:before{content:"";position:absolute;inset:12px;border:1px solid rgba(14,143,163,.35);border-radius:12px;pointer-events:none}' +
      '.k{color:#0e8fa3;font-weight:800;letter-spacing:.08em;font-size:13px}.h{font-size:34px;font-weight:900;margin:10px 0 6px;color:#0b2230}' +
      '.n{font-size:30px;font-weight:900;color:#0e8fa3;margin:18px 0 6px}.u{font-size:20px;font-weight:800;margin:6px 0 14px;color:#12212e}' +
      '.p{color:#5b7183;font-size:15px;line-height:1.9;margin:0}.f{display:flex;justify-content:space-between;align-items:end;margin-top:34px;gap:20px;flex-wrap:wrap}' +
      '.s{font-size:13px;color:#5b7183}.b{font-weight:800;color:#12212e}.print{margin-top:26px;display:flex;gap:10px}' +
      'button{font:inherit;font-weight:800;padding:11px 22px;border-radius:12px;border:0;background:#0e8fa3;color:#fff;cursor:pointer}' +
      'button.ghost{background:transparent;border:1px solid #dbe6ef;color:#12212e}@media print{.print{display:none}body{background:#fff}.sheet{box-shadow:none;border-radius:0}}</style></head><body>' +
      '<div class="sheet"><div class="k">ENGLIRISE · شهادة إتمام</div>' +
      '<div class="h">شهادة إتمام وحدة دراسية</div>' +
      '<div class="n">' + info.student_name + '</div>' +
      '<div class="u">' + info.course_title + (unitName ? ' — ' + unitName : '') + '</div>' +
      '<p class="p">أتمّ الطالب/الطالبة كل دروس الوحدة على منصة Englirise (' + (info.lessons_total || 0) + ' دروس)، واجتاز متابعة المستر لها.</p>' +
      '<div class="f"><div class="s">رقم الشهادة: <span class="b">' + info.serial + '</span></div>' +
      '<div class="s">تاريخ الإصدار: <span class="b">' + when + '</span></div>' +
      '<div class="s">أ/ كريم فراج — Englirise</div></div>' +
      '<div class="print"><button onclick="window.print()">طباعة / حفظ PDF</button><button class="ghost" onclick="window.close()">إغلاق</button></div>' +
      '</div></body></html>';
  }

  function openCert(info, unitName) {
    var w = window.open("", "_blank");
    if (!w) { alert("المتصفح منع فتح نافذة الشهادة — اسمح بالنوافذ المنبثقة وجرّب تاني."); return; }
    w.document.open(); w.document.write(certHTML(info, unitName)); w.document.close();
  }

  function button(unit, info) {
    var b = el("button", "uc-btn");
    b.type = "button";
    b.textContent = info && info.serial ? ("شهادتك " + info.serial + " 🎓") : "شهادتك جاهزة 🎓";
    b.style.cssText = "margin:8px 0 0;padding:9px 16px;border-radius:11px;border:1px solid var(--accent,#12C8DC);background:transparent;color:inherit;font:inherit;font-weight:800;cursor:pointer";
    b.addEventListener("click", function () {
      if (info && info.serial) { openCert(info, ""); return; }
      b.disabled = true; b.textContent = "بنصدر الشهادة…";
      rpc("issue_unit_certificate", { p_course_id: info.course_id, p_unit: unit }, tok()).then(function (out) {
        if (out && out.ok) { info.serial = out.serial; b.textContent = "شهادتك " + out.serial + " 🎓"; b.disabled = false; openCert(out, info.unitName || ""); }
        else { b.disabled = false; b.textContent = "مش قادرين نصدر الشهادة دلوقتي — جرّب تاني"; }
      });
    });
    return b;
  }

  function run() {
    var t = tok(), u = uid();
    if (!t || !u) return true;
    var cs = (window.__myCourses || []).filter(function (r) { return r && r.id && !r.rest; });
    if (!cs.length) return false;
    var courseId = cs[0].id;
    Promise.all([
      q("lessons?select=id,unit&published=eq.true&course_id=eq." + courseId, t),
      q("lesson_progress?select=lesson_id&user_id=eq." + u, t)
    ]).then(function (res) {
      var lessons = res[0] || [], prog = res[1] || [];
      if (!lessons.length) return;
      var done = {};
      prog.forEach(function (p) { if (p && p.lesson_id) done[p.lesson_id] = 1; });
      var per = {};
      lessons.forEach(function (l) {
        var un = Number(l.unit || 0); if (!un) return;
        per[un] = per[un] || { total: 0, done: 0 };
        per[un].total++;
        if (done[l.id]) per[un].done++;
      });
      Object.keys(per).forEach(function (k) {
        var un = Number(k), st = per[un];
        if (!st.total || st.done < st.total) return;
        var card = document.querySelector('[data-cu-unit="' + un + '"]');
        if (!card || card.querySelector(".uc-btn")) return;
        var names = (window.__unitNames || {})[(window.__unitNamesGrade || "")] || [];
        var unitName = names[un - 1] || "";
        var holder = card.querySelector(".cu-utitle") || card;
        holder.appendChild(button(un, { course_id: courseId, unitName: unitName }));
      });
    }).catch(function () {});
    return true;
  }

  var tries = 0;
  var iv = setInterval(function () { tries++; if (run() || tries > 25) clearInterval(iv); }, 800);
  (window.__engAfterRender = window.__engAfterRender || []).push(function () { run(); });
})();
