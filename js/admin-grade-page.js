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
  var mount = null, inner = null, btn = null, sp = null, ico = null, open = false, closeTimer = null;
  var pRef = null, home = null;

  function isAdm() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    return !!(P && (P.isAdmin() || (P.isAssistant() && P.hasGrade(q))));
  }
  function label() { if (sp) sp.textContent = open ? "إخفاء الأدوات" : "أدوات " + NAMES[q]; if (ico) ico.textContent = open ? "✕" : "🛠"; }

  function setOpen(next) {
    if (open === next) return;
    open = next;
    if (open) {
      if (closeTimer) { clearTimeout(closeTimer); closeTimer = null; }
      if (pRef) {
        if (pRef.parentNode !== inner) inner.appendChild(pRef);
        pRef.hidden = false;
        if (window.__agLockGrade) window.__agLockGrade(q);
        if (window.EnglirisePerm) window.EnglirisePerm.apply();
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
    btn.setAttribute("aria-label", "أدوات " + NAMES[q]);
    ico = document.createElement("span");
    ico.className = "ag-fab-ico";
    ico.setAttribute("aria-hidden", "true");
    sp = document.createElement("span");
    sp.className = "ag-fab-tx";
    btn.appendChild(ico);
    btn.appendChild(sp);
    btn.addEventListener("click", function () {
      if (!pRef) { location.href = "admin.html"; return; }
      setOpen(!open);
    });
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
    /* اللوحة نفسها بقت في admin.html، فمفيش #admin-panel هنا. لو مش موجود،
       الزرار يفضل ظاهر للأدمن ويفتح لوحة التحكم بدل ما يختفي. */
    var ok = !!(app && isAdm());
    var lesson = location.hash.indexOf("#l-") === 0;
    if (!btn) { if (ok) build(); else return; }
    var show = ok && !lesson;
    btn.style.display = show ? "" : "none";
    document.body.classList.toggle("ag-has-fab", show);
    if (!show) { if (open) setOpen(false); return; }
    if (pRef) {
      if (mount.parentNode !== app) app.appendChild(mount);
      if (open && pRef.parentNode !== inner) { inner.appendChild(pRef); pRef.hidden = false; }
    }
  }

  // On a phone the button floats over the cards; get it out of the way while
  // the page scrolls down and bring it back on the way up or when scrolling stops.
  var lastY = 0, idleTimer = null;
  function onScroll() {
    if (!btn) return;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    if (open) { btn.classList.remove("ag-fab-hide"); lastY = y; return; }
    if (y > lastY + 6 && y > 120) btn.classList.add("ag-fab-hide");
    else if (y < lastY - 6) btn.classList.remove("ag-fab-hide");
    lastY = y;
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(function () { if (btn) btn.classList.remove("ag-fab-hide"); }, 900);
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  if (window.engOnChange) window.engOnChange(ensure); else ensure();
})();
