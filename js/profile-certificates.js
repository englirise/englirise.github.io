/* «شهاداتي» في صفحة الطالب: بيعرض الشهادات اللي اتصدرت له (بتتسجل تلقائي لما يخلّص الكورس). */
(function () {
  "use strict";
  var box = document.getElementById("pf-certs");
  if (!box) return;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]; }); }
  function arDate(d) {
    try { return new Date(d).toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" }); }
    catch (e) { return String(d || "").slice(0, 10); }
  }
  function boot() {
    var c = window.__sb;
    if (!c) { setTimeout(boot, 700); return; }
    c.rpc("my_certificates").then(function (r) {
      var rows = r && r.data;
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = null; } }
      if (!Array.isArray(rows)) rows = [];
      box.removeAttribute("aria-busy");
      box.innerHTML = '<h2 class="pf-h" data-txt="profile.certs">شهاداتي</h2>';
      if (!rows.length) {
        var p = document.createElement("p");
        p.className = "pf-muted";
        p.style.cssText = "color:var(--muted,#5b7183);font-size:.9rem;margin:6px 0 0";
        p.textContent = "لسه مفيش شهادة. الشهادة بتطلع لوحدها أول ما تخلّص كل دروس الكورس وتعدّي امتحانات صفك.";
        box.appendChild(p);
        return;
      }
      rows.forEach(function (x) {
        var a = document.createElement("a");
        a.className = "pf-cert";
        a.href = "certificate.html?c=" + encodeURIComponent(x.serial || "");
        a.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px;border:1px solid var(--edge,#d7e6ef);border-radius:12px;margin:8px 0;text-decoration:none;color:inherit;min-height:44px";
        a.innerHTML = '<span><b style="display:block">' + esc(x.course_title || "شهادة إتمام") + '</b>' +
          '<small style="color:var(--muted,#5b7183)">' + esc(arDate(x.issued_at)) + ' · ' + esc(x.serial || "") + '</small></span>' +
          '<span style="color:var(--brand,#0f8a99);font-weight:700">شوف الشهادة</span>';
        box.appendChild(a);
      });
    }).catch(function () { box.removeAttribute("aria-busy"); });
  }
  setTimeout(boot, 800);
})();
