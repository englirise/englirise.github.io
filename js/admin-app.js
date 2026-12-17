/* شِل لوحة التحكم المستقلة: تنقّل بين الشاشات + تأكيد الخروج.
   شاشات اللوحة نفسها بتيجي من js/admin-console.js (نفس الوظايف والصلاحيات)،
   وده بيمسك التنقّل ويوري شاشة واحدة في المرة. */
(function () {
  "use strict";
  var nav = document.getElementById("adm-nav");
  var panel = document.getElementById("admin-panel");
  var gate = document.getElementById("adm-gate");
  var gateMsg = document.getElementById("adm-gate-msg");
  var current = "";

  function inner() {
    var c = document.getElementById("ac-console");
    return c || null;
  }

  var menuBtn = document.getElementById("adm-menu-btn");
  var cur = document.getElementById("adm-cur");

  function closeMenu() {
    nav.classList.remove("open");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
  }

  function markNav(screen) {
    Array.prototype.forEach.call(nav.querySelectorAll(".adm-navbtn"), function (b) {
      var on = b.getAttribute("data-screen") === screen;
      b.classList.toggle("on", on);
      if (on && cur) cur.textContent = b.textContent;
    });
  }

  function show(screen) {
    var host = document.getElementById("adm-screen");
    var standalone = window.ADM_SCREENS && window.ADM_SCREENS[screen];
    if (standalone && host) {
      var c = inner();
      if (c) c.style.display = "none";
      panel.hidden = true;
      host.hidden = false;
      current = screen;
      markNav(screen);
      if (host.getAttribute("data-screen") !== screen) {
        host.setAttribute("data-screen", screen);
        host.innerHTML = "";
        try { standalone(host); } catch (err) {
          host.innerHTML = "";
          var p = document.createElement("p");
          p.className = "adm-hint bad";
          p.textContent = "حصل خطأ في الشاشة: " + (err && err.message ? err.message : err);
          host.appendChild(p);
        }
      }
      closeMenu();
      try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); }
      return;
    }
    var cc = inner();
    if (!cc) return;
    var btn = cc.querySelector('.ac-tab[data-tab="' + screen + '"]');
    if (!btn) return;
    if (host) host.hidden = true;
    panel.hidden = false;
    cc.style.display = "";
    current = screen;
    btn.click();
    markNav(screen);
    closeMenu();
    try { window.scrollTo({ top: 0, behavior: "smooth" }); } catch (e) { window.scrollTo(0, 0); }
  }

  function wireNav() {
    nav.addEventListener("click", function (e) {
      var b = e.target.closest(".adm-navbtn");
      if (!b) return;
      show(b.getAttribute("data-screen"));
    });
  }

  function ready() {
    var c = inner();
    if (!c) return false;
    gate.style.display = "none";
    panel.hidden = false;
    if (!current) show("lessons");
    return true;
  }

  /* بنستنى اللوحة تتبني (بترجع بعد ما تتأكد إن المستخدم أدمن) */
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (ready() || tries > 40) {
      clearInterval(timer);
      if (tries > 40) {
        gateMsg.textContent = "الصفحة دي للمدرّس بس. سجّل دخولك بحساب الأدمن.";
      }
    }
  }, 250);

  document.getElementById("adm-signout").addEventListener("click", function () {
    var sb = window.__sb;
    if (!sb) return;
    sb.auth.signOut().then(function () { location.href = "index.html"; });
  });

  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeMenu(); });
  }

  if (window.__sb) {
    window.__sb.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      var el = document.getElementById("adm-user-name");
      if (el) el.textContent = u ? (u.email || "") : "";
    });
  }

  wireNav();
})();
