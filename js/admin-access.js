/* صلاحيات اللوحة: الأدمن بيشوف كل الأقسام، والمساعد بيشوف الأقسام اللي منطقته
   (can_area) بتغطيها بس. الفلترة هنا للواجهة، والسيرفر بيطبّق نفس القرار
   بسياسات RLS على الجداول (sql/2026-12-19-assistant-dashboard.sql). */
(function () {
  "use strict";

  /* كل منطقة وبتغطي أنهي شاشات. منطقة الواجبات لسه من غير شاشة. */
  var AREA_SCREENS = {
    lessons: ["content", "slots", "shadowing", "reading", "transcripts", "covers", "weekplan", "listening", "listeningq", "listenscripts", "units", "skills", "grammar", "writing", "words", "quiz", "branding", "texts"],
    exams: ["exams", "health"],
    students: ["students", "deviceRequests", "logins", "numbers", "announcements", "chat"],
    reports: ["results"],
    homework: ["homework"]
  };
  var AREA_NAMES = {
    lessons: "الدروس + نصوص وصور الموقع", exams: "الامتحانات", homework: "الواجبات",
    students: "الطلاب", reports: "التقارير"
  };
  var ORDER = ["content", "slots", "shadowing", "reading", "exams", "homework", "students", "results", "transcripts", "chat", "announcements", "listening", "listeningq", "listenscripts",
               "units", "skills", "grammar", "writing", "words", "covers", "weekplan",
               "quiz", "health", "deviceRequests", "logins", "numbers", "branding", "texts"];

  var state = { role: "student", areas: [], grades: [], allowed: {}, loaded: false };
  var waiters = [];

  function buildAllowed() {
    var set = {};
    state.areas.forEach(function (a) {
      (AREA_SCREENS[a] || []).forEach(function (s) { set[s] = true; });
    });
    return set;
  }

  function can(screen) {
    if (state.role === "admin") return true;
    if (state.role !== "assistant") return false;
    return !!state.allowed[screen];
  }

  function first() {
    if (state.role === "admin") return "lessons";
    for (var i = 0; i < ORDER.length; i++) { if (can(ORDER[i])) return ORDER[i]; }
    return "";
  }

  function isStaff() { return state.role === "admin" || state.role === "assistant"; }

  function applyNav() {
    var nav = document.getElementById("adm-nav");
    if (!nav) return;
    Array.prototype.forEach.call(nav.querySelectorAll(".adm-navbtn"), function (b) {
      var s = b.getAttribute("data-screen");
      var ok = can(s);
      b.hidden = !ok;
      b.style.display = ok ? "" : "none";
    });
    var bar = document.getElementById("adm-scope");
    if (!bar) {
      if (state.role !== "assistant") return;
      var host = document.getElementById("adm-nav");
      if (!host || !host.parentNode) return;
      bar = document.createElement("p");
      bar.id = "adm-scope";
      bar.className = "adm-scope";
      var names = state.areas.map(function (a) { return AREA_NAMES[a] || a; }).join(" · ");
      bar.textContent = "داخل كمساعد — الأقسام المتاحة لك: " + (names || "مفيش") +
        (state.grades.length ? " (صفوف: " + state.grades.map(function (g) {
          return g === "grade10" ? "أولى" : g === "grade11" ? "تانية" : g === "grade12" ? "تالتة" : g === "azhar3" ? "أزهر" : g;
        }).join(" · ") + ")" : "");
      host.parentNode.insertBefore(bar, host.nextSibling);
    }
  }

  /* الصلاحيات كانت بتتقري مرة واحدة: لو العميل لسه مش جاهز أو الطلب فشل
     (شبكة بطيئة أو توكن بيتجدد)، المدرس بيفضل شايف نفسه «طالب» والقائمة تفضل
     فاضية. دلوقتي بنستنى العميل، وبنعيد المحاولة مرتين قبل ما نستسلم. */
  function apply(tries) {
    tries = tries || 0;
    if (!window.__sb) {
      if (tries < 12) setTimeout(function () { apply(tries + 1); }, 300);
      return;
    }
    window.__sb.rpc("my_permissions").then(function (r) {
      if (r && r.error && tries < 2) return Promise.reject(r.error);
      var p = (r && r.data) || {};
      state.role = p.role || "student";
      state.areas = p.areas || [];
      state.grades = p.grades || [];
      state.allowed = buildAllowed();
      state.loaded = true;
      applyNav();
      waiters.splice(0).forEach(function (fn) { try { fn(state); } catch (e) {} });
    }).catch(function () {
      if (tries < 2) { setTimeout(function () { apply(tries + 1); }, 700); return; }
      state.role = "student"; state.areas = []; state.allowed = {};
      state.loaded = true;
      applyNav();
      waiters.splice(0).forEach(function (fn) { try { fn(state); } catch (e) {} });
    });
  }

  window.ADM_ACCESS = {
    loaded: function () { return state.loaded; },
    isStaff: isStaff,
    can: can,
    first: first,
    role: function () { return state.role; },
    areas: function () { return state.areas.slice(); },
    grades: function () { return state.grades.slice(); },
    applyNav: applyNav,
    ready: function (fn) {
      if (state.loaded) { try { fn(state); } catch (e) {} return; }
      waiters.push(fn);
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", apply);
  else apply();
  if (window.engOnChange) { try { window.engOnChange(apply); } catch (e) {} }
})();
