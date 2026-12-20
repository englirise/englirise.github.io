/* Englirise: «بياناتي» على صفحة الدخول بترجع كاملة.
   من v372 كان كل محتوى لوحة الطالب (كورساتي، الإنجازات، الواجبات، الحصص اللايف،
   الخطة الأسبوعية، الامتحانات والنتايج) متلفّف في <div id="login-courses-holder" hidden>
   فماكانش بيبان لحد. الملف ده بيرجّعه جوه كارت الحساب نفسه كأقسام (تابات)
   مرتبة: بياناتي · كورساتي · الواجبات · الامتحانات · خطتي · إنجازاتي · الإعدادات.
   مفيش حاجة اتشالت: كل عنصر بيفضل بنفس الـid بتاعه، فكود اللوحة القديم
   (js/portal.js) بيكمل يشتغل زي ما هو. */
(function () {
  "use strict";

  /* كل تاب ومعاه العناصر اللي بتظهر جواه. الأسماء دي هي نفسها ids العناصر
     الموجودة في login.html — لو اتغيّر id لازم يتغيّر هنا. */
  var GROUPS = [
    { key: "content", label: "المحتوى", ids: ["overall", "courses-list", "lesson-player", "lesson-done"] },
    { key: "exams", label: "الامتحانات", ids: ["student-exams"] },
    { key: "homework", label: "الواجبات", ids: ["assign-card", "daily-card", "live-card"] },
    { key: "plan", label: "خطتي", ids: ["weekly-plan"] },
    { key: "achieve", label: "إنجازاتي", ids: ["ach-card", "class-board", "placement-card"] },
    { key: "more", label: "المزيد", ids: [] }
  ];
  /* ترتيب التابات على الشاشة. */
  var ORDER = ["me", "content", "exams", "homework", "plan", "achieve", "more", "settings"];

  /* روابط «المزيد»: نفس تابات صفحة الكورس. الصفحة دي بتقرا المفتاح من
     sessionStorage (ctab-want) وتفتح التاب المطلوب. */
  var MORE_TABS = [
    ["درجاتي", "grades"],
    ["الترتيب", "rank"],
    ["الكلمات والنصوص", "words"],
    ["أدواتي", "tools"],
    ["مجموعاتي", "groups"],
    ["تدريب وإضافات", "extra"]
  ];
  var MORE_LINKS = [
    ["سياسة الخصوصية", "privacy.html"],
    ["شروط الاستخدام", "terms.html"],
    ["سياسة الاشتراك", "policy.html"]
  ];

  function moreRow(label, ctab) {
    var a = document.createElement("a");
    a.className = "acct-row";
    a.href = "course.html";
    a.setAttribute("data-ctab", ctab);
    var t = document.createElement("span");
    t.className = "acct-t";
    t.textContent = label;
    a.appendChild(t);
    var ar = document.createElement("span");
    ar.className = "acct-arrow";
    ar.setAttribute("aria-hidden", "true");
    ar.textContent = "\u2039";
    a.appendChild(ar);
    a.addEventListener("click", function (e) {
      e.preventDefault();
      try { sessionStorage.setItem("ctab-want", ctab); } catch (err) {}
      location.href = "course.html";
    });
    return a;
  }
  function linkRow(label, href) {
    var a = document.createElement("a");
    a.className = "acct-row";
    a.href = href;
    var t = document.createElement("span");
    t.className = "acct-t";
    t.textContent = label;
    a.appendChild(t);
    var ar = document.createElement("span");
    ar.className = "acct-arrow";
    ar.setAttribute("aria-hidden", "true");
    ar.textContent = "\u2039";
    a.appendChild(ar);
    return a;
  }

  /* «فيه محتوى» يعني العنصر نفسه مش مخفي — مش مهم الكارت كله لسه مخفي ولا لأ. */
  function visible(el) {
    if (!el || el.hidden) return false;
    try { return getComputedStyle(el).display !== "none"; } catch (e) { return true; }
  }

  function init() {
    var card = document.getElementById("student-dashboard");
    if (!card) return;
    var hub = document.getElementById("my-courses");
    var slot = document.getElementById("acct-hub-slot");
    var bar = card.querySelector(".acct-tabs");
    if (!hub || !slot || !bar) return;

    var holder = document.getElementById("login-courses-holder");
    if (holder) holder.hidden = false;

    var head = hub.querySelector("h4");
    if (head) head.hidden = true;
    hub.classList.add("acct-hub");

    /* اللينك القديم اللي كان في تاب «كورساتي» بيفضل أول حاجة في القسم. */
    var go = document.getElementById("student-go-course");
    var oldCourses = card.querySelector('[data-acct-panel="courses"]');

    slot.appendChild(hub);

    var panes = {};
    var note = {};
    GROUPS.forEach(function (g) {
      var pane = document.createElement("section");
      pane.className = "acct-panel";
      pane.setAttribute("data-acct-panel", g.key);
      pane.setAttribute("role", "tabpanel");
      pane.setAttribute("aria-label", g.label);
      pane.hidden = true;
      slot.appendChild(pane);
      panes[g.key] = pane;
      if (g.key === "content" && go) pane.appendChild(go);
      g.ids.forEach(function (id) {
        var el = document.getElementById(id);
        if (el) pane.appendChild(el);
      });
      if (g.key === "more") {
        MORE_TABS.forEach(function (r) { pane.appendChild(moreRow(r[0], r[1])); });
        MORE_LINKS.forEach(function (r) { pane.appendChild(linkRow(r[0], r[1])); });
      }
      var empty = document.createElement("p");
      empty.className = "acct-hint";
      empty.textContent = "مفيش حاجة هنا دلوقتي.";
      empty.hidden = true;
      pane.appendChild(empty);
      note[g.key] = empty;
    });
    /* تاب «كورساتي» القديم (لينك واحد) بقى جوه القسم الجديد. */
    if (oldCourses) oldCourses.remove();

    /* فيه بلوكات (أدوات، بحث، صناديق) بتتولد جوه #my-courses من ملفات تانية
       وماكانتش في القايمة فوق. بنلمّها كلها في «المحتوى» عشان ماتفضلش ظاهرة
       في كل التابات ولا تضيع. */
    var contentPane = panes.content;
    Array.prototype.slice.call(hub.children).forEach(function (c) {
      if (c === head) return;
      contentPane.appendChild(box(c));
    });

    /* ملفات الإضافات (extras*) بتحقن صناديقها جنب #my-courses وقت التشغيل.
       بنلمّها هي كمان في «المحتوى» — وبنعيد اللمّة لو وصلت متأخرة. */
    function box(c) {
      if (c.getAttribute && c.getAttribute("data-acct-boxed") === "1") return c;
      var w = document.createElement("div");
      w.className = "acct-block";
      w.setAttribute("data-acct-boxed", "1");
      if (c.parentNode) c.parentNode.insertBefore(w, c);
      w.appendChild(c);
      return w;
    }
    function sweep() {
      Array.prototype.slice.call(slot.children).forEach(function (c) {
        if (c === hub) return;
        if (c.classList && c.classList.contains("acct-panel")) return;
        contentPane.appendChild(box(c));
      });
    }
    sweep();
    if (window.MutationObserver) {
      new MutationObserver(sweep).observe(slot, { childList: true });
    }

    /* التابات: الموجودة بتفضل، والناقص بيتعمل، والترتيب واحد دايمًا. */
    var known = {};
    Array.prototype.forEach.call(bar.querySelectorAll("[data-acct-tab]"), function (b) {
      known[b.getAttribute("data-acct-tab")] = b;
    });
    ORDER.forEach(function (key) {
      var b = known[key];
      if (!b) {
        var g = null;
        GROUPS.forEach(function (x) { if (x.key === key) g = x; });
        if (!g) return;
        b = document.createElement("button");
        b.type = "button";
        b.className = "acct-tab";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", "false");
        b.setAttribute("data-acct-tab", key);
        b.textContent = g.label;
      }
      bar.appendChild(b);
    });
    /* أي تاب قديم مش في الترتيب بيتشال (زي «كورساتي» اللي بقى «المحتوى»). */
    Array.prototype.forEach.call(bar.querySelectorAll("[data-acct-tab]"), function (b) {
      if (ORDER.indexOf(b.getAttribute("data-acct-tab")) < 0) b.remove();
    });

    var active = "me";

    function refreshNote(key) {
      var p = panes[key];
      if (!p) return;
      var has = false;
      for (var i = 0; i < p.children.length; i++) {
        var c = p.children[i];
        if (c === note[key]) continue;
        if (visible(c)) { has = true; break; }
      }
      note[key].hidden = has;
    }

    function apply() {
      Array.prototype.forEach.call(card.querySelectorAll("[data-acct-panel]"), function (p) {
        p.hidden = p.getAttribute("data-acct-panel") !== active;
      });
      Array.prototype.forEach.call(bar.querySelectorAll("[data-acct-tab]"), function (t) {
        var on = t.getAttribute("data-acct-tab") === active;
        t.classList.toggle("is-on", on);
        t.setAttribute("aria-selected", String(on));
      });
      if (panes[active]) refreshNote(active);
    }

    bar.addEventListener("click", function (e) {
      var t = e.target && e.target.closest ? e.target.closest("[data-acct-tab]") : null;
      if (!t) return;
      active = t.getAttribute("data-acct-tab");
      apply();
    });

    /* اللوحة بتملا الأقسام بعد ما البيانات توصل، فبنعيد حساب «فاضي» وقتها. */
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { if (panes[active]) refreshNote(active); });
      Object.keys(panes).forEach(function (k) {
        mo.observe(panes[k], { attributes: true, childList: true, subtree: true, attributeFilter: ["hidden"] });
      });
      mo.observe(card, { attributes: true, attributeFilter: ["hidden"] });
    }

    apply();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
