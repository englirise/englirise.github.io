(function () {
  var lists = document.querySelectorAll(".pub-list");
  function en() { return document.documentElement.lang === "en"; }
  function fill(by) {
    Array.prototype.forEach.call(lists, function (box) {
      var items = by[box.getAttribute("data-grade")] || [];
      box.textContent = "";
      if (!items.length) {
        var p = document.createElement("p"); p.className = "none";
        p.textContent = en() ? "Lessons are added gradually. Sign in to follow your grade." : "الدروس بتنزل تباعًا. سجّل دخولك وتابع صفّك.";
        box.appendChild(p); return;
      }
      items.forEach(function (t) { var d = document.createElement("div"); d.className = "pl"; d.textContent = t; box.appendChild(d); });
    });
  }
  async function load() {
    var by = {};
    try {
      if (window.__sb) {
        var r = await window.__sb.from("courses").select("grade, title").eq("published", true).order("position");
        if (!r.error && r.data) r.data.forEach(function (c) { (by[c.grade] = by[c.grade] || []).push(c.title); });
      }
    } catch (e) {}
    fill(by);
  }
  load();
  if (window.__sb) window.__sb.auth.onAuthStateChange(function () { setTimeout(load, 0); });
  Array.prototype.forEach.call(document.querySelectorAll(".go-grade"), function (a) {
    a.addEventListener("click", function () {
      var sel = document.getElementById("signup-grade"), dash = document.getElementById("student-dashboard"), tab = document.getElementById("show-signup");
      if (sel && a.getAttribute("data-grade")) sel.value = a.getAttribute("data-grade");
      if (tab && dash && dash.hidden) tab.click();
    });
  });
})();
