/* Englirise: admin tools inside a grade page (course.html?grade=...).
   Floating "أدوات الصف" button for the admin only. Opening it moves the existing
   admin panel under the grade's course list, locked to that grade, with a smooth
   expand/collapse. Pure UI: no data or save-logic changes. Students never get it. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search).get("grade");
  var NAMES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  if (!NAMES[q]) return;
  var mount = null, inner = null, btn = null, sp = null, open = false, closeTimer = null;

  function isAdm() { try { return typeof isAdmin !== "undefined" && isAdmin === true; } catch (e) { return false; } }
  function panel() { return document.getElementById("admin-panel"); }
  function label() { if (sp) sp.textContent = open ? "✕ إخفاء الأدوات" : "🛠 أدوات " + NAMES[q]; }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    var p = panel();
    if (open) {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      if (p) {
        if (p.parentNode !== inner) inner.appendChild(p);
        p.hidden = false;
        if (window.__agLockGrade) window.__agLockGrade(q);
      }
      mount.classList.add("ag-open");
      setTimeout(function () {
        try { mount.scrollIntoView({ behavior: "smooth", block: "start" }); }
        catch (e) { mount.scrollIntoView(); }
      }, 80);
    } else {
      mount.classList.remove("ag-open");
      closeTimer = setTimeout(function () {
        var p2 = panel();
        if (!open && p2) p2.hidden = true;
      }, 380);
    }
    if (btn) btn.setAttribute("aria-expanded", open ? "true" : "false");
    label();
  }

  function build() {
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "ag-fab";
    btn.setAttribute("aria-expanded", "false");
    sp = document.createElement("span");
    btn.appendChild(sp);
    btn.addEventListener("click", function () { setOpen(!open); });
    document.body.appendChild(btn);
    mount = document.createElement("div");
    mount.className = "ag-collapse";
    inner = document.createElement("div");
    inner.className = "ag-collapse-in";
    mount.appendChild(inner);
    label();
  }

  function ensure() {
    var app = document.getElementById("app");
    var p = panel();
    var ok = !!(app && isAdm() && p);
    var lesson = location.hash.indexOf("#l-") === 0;
    if (!btn) { if (ok) build(); else return; }
    var show = ok && !lesson;
    btn.style.display = show ? "" : "none";
    document.body.classList.toggle("ag-has-fab", show);
    if (!show) { if (open) setOpen(false); return; }
    if (mount.parentNode !== app) app.appendChild(mount);
    if (open && p.parentNode !== inner) { inner.appendChild(p); p.hidden = false; }
  }
  setInterval(ensure, 600);
})();
