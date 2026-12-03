/* Englirise: admin tools inside a grade page (course.html?grade=...).
   Shows a "أدوات الصف" button for the admin only. Opening it moves the existing
   admin panel under the grade's course list, locked to that grade.
   Pure UI: no data or save-logic changes. Students never get the button. */
(function () {
  "use strict";
  var q = new URLSearchParams(location.search).get("grade");
  var NAMES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  if (!NAMES[q]) return;
  var box = null, mount = null, btn = null, open = false;
  function isAdm() { try { return typeof isAdmin !== "undefined" && isAdmin === true; } catch (e) { return false; } }
  function build() {
    box = document.createElement("div");
    box.className = "ag-pagetools";
    box.style.cssText = "margin:18px 0";
    btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn";
    btn.style.cssText = "cursor:pointer";
    var sp = document.createElement("span");
    btn.appendChild(sp);
    mount = document.createElement("div");
    mount.style.cssText = "margin-top:14px";
    mount.hidden = true;
    box.appendChild(btn);
    box.appendChild(mount);
    function label() { sp.textContent = (open ? "إخفاء أدوات " : "🛠 أدوات ") + NAMES[q]; }
    label();
    btn.addEventListener("click", function () {
      open = !open;
      mount.hidden = !open;
      if (open) {
        var p = document.getElementById("admin-panel");
        if (p) {
          if (p.parentNode !== mount) mount.appendChild(p);
          p.hidden = false;
          if (window.__agLockGrade) window.__agLockGrade(q);
        }
      }
      label();
    });
  }
  function ensure() {
    var app = document.getElementById("app");
    if (!app || !isAdm() || !document.getElementById("admin-panel")) return;
    if (location.hash.indexOf("#l-") === 0) return;
    if (!box) build();
    if (box.parentNode !== app) app.appendChild(box);
    if (open) {
      var p = document.getElementById("admin-panel");
      if (p && p.parentNode !== mount) mount.appendChild(p);
      if (p) p.hidden = false;
    }
  }
  setInterval(ensure, 600);
})();
