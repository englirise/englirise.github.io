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
    document.body.classList.remove("adm-navopen");
    if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
  }

  function markNav(screen) {
    Array.prototype.forEach.call(nav.querySelectorAll(".adm-navbtn"), function (b) {
      var on = b.getAttribute("data-screen") === screen;
      b.classList.toggle("on", on);
      if (on && cur) cur.textContent = b.textContent;
    });
  }

  function denied(host, screen) {
    if (!host) return;
    var c = inner();
    if (c) c.style.display = "none";
    panel.hidden = true;
    host.hidden = false;
    host.setAttribute("data-screen", screen);
    host.innerHTML = "";
    var box = document.createElement("section");
    box.className = "adm-card";
    var h = document.createElement("strong");
    h.textContent = "القسم ده مش من صلاحياتك";
    var p2 = document.createElement("p");
    p2.className = "adm-hint";
    p2.textContent = "لو محتاج تشتغل عليه، كلّم مستر كريم يفعّله لك من شاشة المساعدين والصلاحيات.";
    box.appendChild(h);
    box.appendChild(p2);
    host.appendChild(box);
  }

  function show(screen) {
    var host = document.getElementById("adm-screen");
    if (window.ADM_ACCESS && !window.ADM_ACCESS.can(screen)) { denied(host, screen); markNav(screen); return; }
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
    if (!window.ADM_ACCESS || !window.ADM_ACCESS.loaded()) return false;
    if (!window.ADM_ACCESS.isStaff()) {
      gate.style.display = "";
      gateMsg.textContent = "الصفحة دي للمدرّس والمساعدين بس. سجّل دخولك بحساب ليه صلاحية على اللوحة.";
      return true;
    }
    gate.style.display = "none";
    panel.hidden = false;
    window.ADM_ACCESS.applyNav();
    if (!current) {
      var s0 = window.ADM_ACCESS.first();
      if (s0) show(s0); else denied(document.getElementById("adm-screen"), "none");
    }
    return true;
  }

  /* بنستنى اللوحة تتبني (بترجع بعد ما تتأكد إن المستخدم أدمن) */
  /* ٤٠ ثانية بدل ١٠: الصلاحيات بتيجي من الشبكة، ولما الاتصال يبطأ كانت اللوحة
     تقول «مش من صلاحياتك» لحد الأدمن نفسه (كريم، ٢ يناير). ولو خلص الوقت
     بنعرض زرار «حاول تاني» بدل رسالة نهائية. */
  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (ready() || tries > 160) {
      clearInterval(timer);
      if (tries > 160) {
        gateMsg.textContent = "الصفحة دي للمدرّس والمساعدين بس. لو أنت داخل بحساب ليه صلاحية، اضغط «حاول تاني».";
        if (!document.getElementById("adm-gate-retry")) {
          var again = document.createElement("button");
          again.type = "button";
          again.id = "adm-gate-retry";
          again.className = "adm-btn";
          again.textContent = "حاول تاني";
          again.style.marginTop = "12px";
          again.addEventListener("click", function () { location.reload(); });
          gate.appendChild(again);
        }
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
      document.body.classList.toggle("adm-navopen", open);
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) { try { nav.scrollTop = 0; } catch (e) {} }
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
