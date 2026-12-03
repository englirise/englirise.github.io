/* Englirise: admin tools inside a grade page (course.html?grade=...).
   Floating "أدوات الصف" button for the admin only. Opening it moves the existing
   admin panel under the grade's course list, locked to that grade, with a smooth
   expand/collapse; closing puts the panel back where it was. Pure UI: no data or
   save-logic changes. Students never get it. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search).get("grade");
  var NAMES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  if (!NAMES[q]) return;
  var mount = null, inner = null, btn = null, sp = null, open = false, closeTimer = null;
  var pRef = null, home = null;

  function isAdm() { try { return typeof isAdmin !== "undefined" && isAdmin === true; } catch (e) { return false; } }
  function label() { if (sp) sp.textContent = open ? "✕ إخفاء الأدوات" : "🛠 أدوات " + NAMES[q]; }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (open) {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      if (pRef) {
        if (pRef.parentNode !== inner) inner.appendChild(pRef);
        pRef.hidden = false;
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
        if (!open && pRef) {
          pRef.hidden = true;
          if (home && home.parent && document.contains(home.parent)) {
            home.parent.insertBefore(pRef, home.next && document.contains(home.next) ? home.next : null);
          }
        }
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
    if (!pRef) {
      var p = document.getElementById("admin-panel");
      if (p) { pRef = p; home = { parent: p.parentNode, next: p.nextSibling }; }
    }
    var ok = !!(app && isAdm() && pRef);
    var lesson = location.hash.indexOf("#l-") === 0;
    if (!btn) { if (ok) build(); else return; }
    var show = ok && !lesson;
    btn.style.display = show ? "" : "none";
    document.body.classList.toggle("ag-has-fab", show);
    if (!show) { if (open) setOpen(false); return; }
    if (mount.parentNode !== app) app.appendChild(mount);
    if (open && pRef.parentNode !== inner) { inner.appendChild(pRef); pRef.hidden = false; }
  }
  setInterval(ensure, 600);
})();
