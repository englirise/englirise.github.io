(function () {
  "use strict";
  // Admin only: monthly results export. Downloads one CSV file (opens in Excel). Nothing is sent to anyone.
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  function cell(v) {
    var s = String(v == null ? "" : v);
    if (/^[\u0000-\u0020]*[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function phoneCell(p) {
    var d = String(p || "").replace(/\D/g, "");
    return d ? '="' + d + '"' : '""';
  }
  function cairoDay(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" });
  }
  async function all(db, table, cols) {
    var rows = [];
    for (var from = 0; ; from += 1000) {
      var r = await db.from(table).select(cols).range(from, from + 999);
      if (r.error) throw r.error;
      rows = rows.concat(r.data || []);
      if (!r.data || r.data.length < 1000) break;
    }
    return rows;
  }
  async function run(month, status, btn) {
    var db = window.__sb;
    if (!db) return;
    if (!/^\d{4}-\d{2}$/.test(month)) { status.textContent = "اختار الشهر الأول."; return; }
    btn.disabled = true;
    status.textContent = "جارٍ تجهيز ملف الشهر...";
    try {
      var sess = await db.auth.getSession();
      var me = sess && sess.data && sess.data.session ? sess.data.session.user.id : "";
      var res = await Promise.all([
        all(db, "profiles", "id, full_name, grade"),
        all(db, "exams", "id, title"),
        all(db, "exam_results", "user_id, exam_id, score, total, created_at"),
        db.rpc("admin_student_phones")
      ]);
      if (res[3].error) throw res[3].error;
      var phones = {};
      (res[3].data || []).forEach(function (r) { phones[r.user_id] = r.phone; });
      var examTitle = {};
      res[1].forEach(function (e) { examTitle[e.id] = e.title; });
      var byUser = {}, examIds = [], seen = {};
      res[2].forEach(function (r) {
        if (cairoDay(r.created_at).slice(0, 7) !== month) return;
        (byUser[r.user_id] = byUser[r.user_id] || []).push(r);
        if (!seen[r.exam_id]) { seen[r.exam_id] = 1; examIds.push(r.exam_id); }
      });
      examIds.sort(function (a, b) { return String(examTitle[a] || "").localeCompare(String(examTitle[b] || ""), "ar"); });
      var students = res[0].filter(function (p) { return p.id !== me; })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
      var head = ["اسم الطالب", "رقم التليفون", "الصف", "عدد الامتحانات في الشهر", "متوسط الدرجات %", "أعلى درجة %"];
      examIds.forEach(function (id) { head.push((examTitle[id] || "امتحان") + " - الدرجة"); head.push((examTitle[id] || "امتحان") + " - التاريخ"); });
      var lines = [head.map(cell).join(",")];
      students.forEach(function (p) {
        var mine = byUser[p.id] || [];
        var pcts = mine.filter(function (r) { return Number(r.total) > 0; }).map(function (r) { return Number(r.score) / Number(r.total) * 100; });
        var avg = pcts.length ? Math.round(pcts.reduce(function (a, b) { return a + b; }, 0) / pcts.length) : "";
        var best = pcts.length ? Math.round(Math.max.apply(null, pcts)) : "";
        var row = [cell(p.full_name || ""), phoneCell(phones[p.id]), cell(GRADES[p.grade] || p.grade || ""), cell(mine.length), cell(avg), cell(best)];
        examIds.forEach(function (id) {
          var rs = mine.filter(function (r) { return r.exam_id === id; });
          row.push(cell(rs.map(function (r) { return r.score + "/" + r.total; }).join(" | ")));
          row.push(cell(rs.map(function (r) { return cairoDay(r.created_at); }).join(" | ")));
        });
        lines.push(row.join(","));
      });
      var blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url; a.download = "englirise-results-" + month + ".csv"; a.hidden = true;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      status.textContent = "تم تنزيل نتايج " + month + ": " + students.length + " طالب، " + examIds.length + " امتحان. (مفيش حاجة اتبعتت)";
    } catch (e) {
      status.textContent = "تعذر تجهيز الملف: " + (e && e.message ? e.message : "");
    } finally { btn.disabled = false; }
  }
  function start() {
    var anchor = document.querySelector('[data-dash-export="attempts"]');
    if (!anchor || document.getElementById("monthly-export-month")) return;
    var status = document.getElementById("teacher-dash-export-status") || document.createElement("p");
    var wrap = document.createElement("span");
    wrap.style.cssText = "display:inline-flex;gap:6px;align-items:center;flex-wrap:wrap";
    var m = document.createElement("input");
    m.type = "month"; m.id = "monthly-export-month"; m.setAttribute("aria-label", "الشهر");
    var d = new Date(); m.value = d.toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }).slice(0, 7);
    var b = document.createElement("button");
    b.type = "button"; b.className = "exam-text-button"; b.textContent = "تحميل نتايج الشهر (Excel)";
    b.addEventListener("click", function () { run(m.value, status, b); });
    wrap.append(m, b);
    anchor.parentNode.appendChild(wrap);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
