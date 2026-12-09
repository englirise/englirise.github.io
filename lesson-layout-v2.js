
(function(){try{var s=document.createElement('style');s.textContent='.course-list .row{background:#0c1826;border:1px solid #1b2d42;border-radius:10px;padding:14px 14px;margin:10px 0;box-sizing:border-box}';document.head.appendChild(s);}catch(e){}})();
/* Englirise: الدروس — layout v2.

   A single-column lesson list grouped by unit, replacing the three unit-pair cards
   whose narrow columns made long Arabic titles wrap into blocks. Live for every
   student since Kareem's "انشر" (Dec 8 2026).

   Read-only: it draws the lessons and progress the page has already loaded.
   It writes nothing, sends nothing, and changes no data. */
(function () {
  "use strict";

  function enabled() {
    if (!/course\.html$/.test(location.pathname)) return false;
    document.documentElement.classList.add("layout-v2");
    return true;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function unitName(units, u) {
    var name = units && units[u - 1];
    return name ? String(name) : "";
  }

  function build(opts) {
    var lessons = (opts.lessons || []).slice();
    var doneSet = opts.doneSet || new Set();
    var lockMap = opts.lockMap || new Map();
    var isNew = opts.isNew || function () { return false; };
    var units = opts.units || [];

    // group: known units 1..6 in order, then anything without a known unit
    var order = [], groups = {};
    lessons.forEach(function (x) {
      var u = (x.unit && x.unit >= 1 && x.unit <= 6) ? x.unit : 0;
      if (!groups[u]) { groups[u] = []; order.push(u); }
      groups[u].push(x);
    });
    order.sort(function (a, b) { return (a === 0 ? 99 : a) - (b === 0 ? 99 : b); });
    order.forEach(function (u) {
      groups[u].sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
    });

    var total = lessons.length;
    var doneCount = lessons.filter(function (x) { return doneSet.has(x.id); }).length;

    var wrap = el("div", "pair-cards lessons-v2");

    /* ---- summary strip ---- */
    var top = el("div", "lv2-top");
    var left = el("div", "lv2-num");
    left.appendChild(el("b", "", String(doneCount)));
    left.appendChild(el("span", "", "من " + total + " درس خلصتهم"));
    var prog = el("div", "lv2-prog");
    var pct = total ? Math.round(doneCount * 100 / total) : 0;
    prog.appendChild(el("p", "", pct === 100 ? "خلّصت الكورس كله 🎉" : pct + "% من الكورس"));
    var bar = el("div", "bar");
    var fill = el("i");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    prog.appendChild(bar);
    top.appendChild(left);
    top.appendChild(prog);
    wrap.appendChild(top);

    /* ---- unit jump chips ---- */
    var chips = el("div", "lv2-chips");
    order.forEach(function (u) {
      var g = groups[u];
      var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
      var chip = el("a", "lv2-chip" + (gDone === g.length ? " done" : ""));
      chip.href = "#u-" + (u || "x");
      chip.appendChild(el("span", "", u ? "الوحدة " + u : "دروس أخرى"));
      chip.appendChild(el("b", "", gDone + "/" + g.length));
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);

    /* ---- one section per unit ---- */
    order.forEach(function (u) {
      var g = groups[u];
      var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
      var gPct = g.length ? Math.round(gDone * 100 / g.length) : 0;
      var name = u ? unitName(units, u) : "";

      var sec = el("section", "pair-card lv2-unit");
      sec.id = "u-" + (u || "x");
      if (u) sec.setAttribute("aria-label", "الوحدة " + u + (name ? " — " + name : ""));

      var head = el("button", "lv2-uhead");
      head.type = "button";
      head.setAttribute("aria-expanded", "true");
      head.appendChild(el("span", "lv2-unum", u ? String(u) : "•"));
      var titleBox = el("span", "lv2-utitle");
      titleBox.appendChild(el("span", "lv2-ulabel", u ? "الوحدة " + u : "دروس أخرى"));
      if (name) {
        var nm = el("span", "lv2-uname", name);
        nm.lang = "en";
        nm.dir = "ltr";
        titleBox.appendChild(nm);
      }
      head.appendChild(titleBox);
      head.appendChild(el("span", "lv2-umeta", gDone + "/" + g.length + " · " + gPct + "%"));
      head.appendChild(el("span", "lv2-uchev", "▾"));
      sec.appendChild(head);

      var ubar = el("div", "lv2-ubar");
      var ufill = el("i");
      ufill.style.width = gPct + "%";
      ubar.appendChild(ufill);
      sec.appendChild(ubar);

      var body = el("div", "lv2-body");
      var list = el("div", "pair-list");
      g.forEach(function (x, i) {
        var locked = lockMap.has(x.id);
        var done = doneSet.has(x.id);
        var row = el("a", "row lv2-row" + (locked ? " locked" : "") + (done ? " done" : ""));
        row.href = "#l-" + x.id;
(function(){try{var s=document.createElement('style');s.textContent='.course-list .row{background:#0c1826;border:1px solid #1b2d42;border-radius:10px;padding:14px 14px;margin:10px 0;box-sizing:border-box}';document.head.appendChild(s);}catch(e){}})();
/* Englirise: الدروس — layout v2.

   A single-column lesson list grouped by unit, replacing the three unit-pair cards
   whose narrow columns made long Arabic titles wrap into blocks. Live for every
   student since Kareem's "انشر" (Dec 8 2026).

   Read-only: it draws the lessons and progress the page has already loaded.
   It writes nothing, sends nothing, and changes no data. */
(function () {
  "use strict";

  function enabled() {
    if (!/course\.html$/.test(location.pathname)) return false;
    document.documentElement.classList.add("layout-v2");
    return true;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function unitName(units, u) {
    var name = units && units[u - 1];
    return name ? String(name) : "";
  }

  function build(opts) {
    var lessons = (opts.lessons || []).slice();
    var doneSet = opts.doneSet || new Set();
    var lockMap = opts.lockMap || new Map();
    var isNew = opts.isNew || function () { return false; };
    var units = opts.units || [];

    // group: known units 1..6 in order, then anything without a known unit
    var order = [], groups = {};
    lessons.forEach(function (x) {
      var u = (x.unit && x.unit >= 1 && x.unit <= 6) ? x.unit : 0;
      if (!groups[u]) { groups[u] = []; order.push(u); }
      groups[u].push(x);
    });
    order.sort(function (a, b) { return (a === 0 ? 99 : a) - (b === 0 ? 99 : b); });
    order.forEach(function (u) {
      groups[u].sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
    });

    var total = lessons.length;
    var doneCount = lessons.filter(function (x) { return doneSet.has(x.id); }).length;

    var wrap = el("div", "pair-cards lessons-v2");

    /* ---- summary strip ---- */
    var top = el("div", "lv2-top");
    var left = el("div", "lv2-num");
    left.appendChild(el("b", "", String(doneCount)));
    left.appendChild(el("span", "", "من " + total + " درس خلصتهم"));
    var prog = el("div", "lv2-prog");
    var pct = total ? Math.round(doneCount * 100 / total) : 0;
    prog.appendChild(el("p", "", pct === 100 ? "خلّصت الكورس كله 🎉" : pct + "% من الكورس"));
    var bar = el("div", "bar");
    var fill = el("i");
    fill.style.width = pct + "%";
    bar.appendChild(fill);
    prog.appendChild(bar);
    top.appendChild(left);
    top.appendChild(prog);
    wrap.appendChild(top);

    /* ---- unit jump chips ---- */
    var chips = el("div", "lv2-chips");
    order.forEach(function (u) {
      var g = groups[u];
      var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
      var chip = el("a", "lv2-chip" + (gDone === g.length ? " done" : ""));
      chip.href = "#u-" + (u || "x");
      chip.appendChild(el("span", "", u ? "الوحدة " + u : "دروس أخرى"));
      chip.appendChild(el("b", "", gDone + "/" + g.length));
      chips.appendChild(chip);
    });
    wrap.appendChild(chips);

    /* ---- one section per unit ---- */
    order.forEach(function (u) {
      var g = groups[u];
      var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
      var gPct = g.length ? Math.round(gDone * 100 / g.length) : 0;
      var name = u ? unitName(units, u) : "";

      var sec = el("section", "pair-card lv2-unit");
      sec.id = "u-" + (u || "x");
      if (u) sec.setAttribute("aria-label", "الوحدة " + u + (name ? " — " + name : ""));

      var head = el("button", "lv2-uhead");
      head.type = "button";
      head.setAttribute("aria-expanded", "true");
      head.appendChild(el("span", "lv2-unum", u ? String(u) : "•"));
      var titleBox = el("span", "lv2-utitle");
      titleBox.appendChild(el("span", "lv2-ulabel", u ? "الوحدة " + u : "دروس أخرى"));
      if (name) {
        var nm = el("span", "lv2-uname", name);
        nm.lang = "en";
        nm.dir = "ltr";
        titleBox.appendChild(nm);
      }
      head.appendChild(titleBox);
      head.appendChild(el("span", "lv2-umeta", gDone + "/" + g.length + " · " + gPct + "%"));
      head.appendChild(el("span", "lv2-uchev", "▾"));
      sec.appendChild(head);

      var ubar = el("div", "lv2-ubar");
      var ufill = el("i");
      ufill.style.width = gPct + "%";
      ubar.appendChild(ufill);
      sec.appendChild(ubar);

      var body = el("div", "lv2-body");
      var list = el("div", "pair-list");
      g.forEach(function (x, i) {
        var locked = lockMap.has(x.id);
        var done = doneSet.has(x.id);
        var row = el("a", "row lv2-row" + (locked ? " locked" : "") + (done ? " done" : ""));
        row.href = "#l-" + x.id;
        row.dataset.title = x.title || "";
        row.dataset.done = String(done);
        row.dataset.new = String(!!isNew(x));
        if (locked) {
          var info = lockMap.get(x.id);
          row.title = (info && info.text) || "";
        }
        row.appendChild(el("span", "n", String(i + 1)));
        row.appendChild(el("span", "t", x.title || ""));

        var tags = el("span", "lv2-tags");
        if (isNew(x)) tags.appendChild(el("span", "lv2-tag new", "جديد"));
        if (done) tags.appendChild(el("span", "lv2-tag ok", "✓ مكتمل"));
        else if (locked) tags.appendChild(el("span", "lv2-tag lock", "🔒"));
        row.appendChild(tags);

        row.appendChild(el("span", "lv2-go", "›"));
        list.appendChild(row);
      });
      body.appendChild(list);
      sec.appendChild(body);

      head.addEventListener("click", function () {
        var closed = sec.classList.toggle("collapsed");
        head.setAttribute("aria-expanded", String(!closed));
      });

      wrap.appendChild(sec);
    });

    return wrap;
  }

  window.EngLessonsV2 = { enabled: enabled, build: build };
})();

/* ---- layout v3: live for every student since Kareem said publish; ?layout=v2 falls back to v2 ----------------------------------
   Three full-width cards, one per pair of units (1+2, 3+4, 5+6). Wide lesson rows
   inside, grouped under the ministry unit name. Read-only, writes nothing. */
(function () {
  "use strict";
  if (!window.EngLessonsV2) return;
  var base = window.EngLessonsV2;
  var on = function () { return !/[?&]layout=v2/.test(location.search); };
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function css() {
    if (document.getElementById("lv3-style")) return;
    var s = document.createElement("style"); s.id = "lv3-style";
    s.textContent = [
      ".lv3{display:block;max-width:860px;margin:6px auto 0}",
      ".lv3-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;margin:0 0 14px;padding:0;overflow:hidden}",
      ".lv3-head{display:flex;align-items:center;gap:12px;width:100%;padding:14px 16px;background:none;border:0;color:var(--text);font:inherit;text-align:start;cursor:pointer}",
      ".lv3-head:hover{background:rgba(255,255,255,.03)}",
      ".lv3-badge{flex:0 0 44px;width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:.8rem;color:var(--accent);background:rgba(242,184,75,.14)}",
      ".lv3-htext{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:3px}",
      ".lv3-title{font-weight:700;font-size:1.02rem}",
      ".lv3-sub{font-size:.82rem;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
      ".lv3-meta{font-size:.82rem;color:var(--muted);white-space:nowrap}",
      ".lv3-chev{color:var(--muted);font-size:1.05rem;transition:transform .2s}",
      ".lv3-card.collapsed .lv3-chev{transform:rotate(-90deg)}",
      ".lv3-card.collapsed .lv3-body{display:none}",
      ".lv3-pbar{height:4px;background:var(--line)}",
      ".lv3-pbar i{display:block;height:100%;background:var(--accent)}",
      ".lv3-body{border-top:1px solid var(--line)}",
      ".lv3-unit{padding:12px 16px 8px;display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;background:rgba(255,255,255,.02)}",
      ".lv3-unum{font-weight:700;font-size:.9rem;color:var(--accent)}",
      ".lv3-uname{font-size:.86rem;color:var(--muted)}",
      ".lv3-ucount{margin-inline-start:auto;font-size:.78rem;color:var(--muted)}",
      ".lv3-row{display:flex;align-items:center;gap:12px;padding:13px 16px;min-height:58px;border-top:1px solid var(--line);text-decoration:none;color:var(--text)}",
      ".lv3-row:hover{background:rgba(255,255,255,.03)}",
      ".lv3-row .n{flex:0 0 26px;width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:.82rem;font-weight:700;color:var(--muted);background:rgba(255,255,255,.05)}",
      ".lv3-row .t{flex:1 1 auto;min-width:0;font-size:1rem;font-weight:500;line-height:1.55}",
      ".lv3-row.locked{opacity:.62}",
      ".lv3-row.done .n{color:#2fb457;background:rgba(52,199,89,.14)}",
      ".lv3-tags{display:flex;align-items:center;gap:6px;flex:0 0 auto}",
      ".lv3-tag{font-size:.72rem;font-weight:700;padding:3px 8px;border-radius:99px;white-space:nowrap}",
      ".lv3-tag.new{background:rgba(242,184,75,.16);color:var(--accent)}",
      ".lv3-tag.ok{background:rgba(52,199,89,.14);color:#2fb457}",
      ".lv3-tag.lock{background:rgba(255,255,255,.06)}",
      ".lv3-go{color:var(--muted);font-size:1.2rem;flex:0 0 auto}",
      "@media(max-width:520px){.lv3-head{padding:12px 13px;gap:10px}.lv3-row{padding:12px 13px;gap:10px}.lv3-row .t{font-size:.95rem}.lv3-tag{font-size:.68rem;padding:2px 7px}}"
    ].join("");
    document.head.appendChild(s);
  }
  function build(opts) {
    var lessons = (opts.lessons || []).slice();
    var doneSet = opts.doneSet || new Set();
    var lockMap = opts.lockMap || new Map();
    var isNew = opts.isNew || function () { return false; };
    var units = opts.units || [];
    var groups = {};
    lessons.forEach(function (x) {
      var u = (x.unit && x.unit >= 1 && x.unit <= 6) ? x.unit : 0;
      (groups[u] = groups[u] || []).push(x);
    });
    Object.keys(groups).forEach(function (k) {
      groups[k].sort(function (a, b) { return (a.position || 0) - (b.position || 0); });
    });
    var wrap = el("div", "pair-cards lv3");
    var pairs = [[1, 2], [3, 4], [5, 6]];
    var extra = Object.keys(groups).map(Number).filter(function (u) { return u < 1 || u > 6; });
    if (extra.length) pairs.push(extra);
    pairs.forEach(function (pair, idx) {
      var inPair = [];
      pair.forEach(function (u) { (groups[u] || []).forEach(function (x) { inPair.push(x); }); });
      if (!inPair.length) return;
      var pDone = inPair.filter(function (x) { return doneSet.has(x.id); }).length;
      var pPct = Math.round(pDone * 100 / inPair.length);
      var card = el("section", "lv3-card");
      if (idx > 0) card.classList.add("collapsed");
      var head = el("button", "lv3-head");
      head.type = "button";
      head.setAttribute("aria-expanded", String(idx === 0));
      head.appendChild(el("span", "lv3-badge", pair.filter(function (u) { return u >= 1 && u <= 6; }).join("+")));
      var ht = el("span", "lv3-htext");
      var label = pair.filter(function (u) { return u >= 1 && u <= 6; }).map(function (u) { return "الوحدة " + u; }).join(" و ");
      ht.appendChild(el("span", "lv3-title", label || "دروس أخرى"));
      var names = pair.map(function (u) { return units[u - 1] || ""; }).filter(Boolean);
      if (names.length) ht.appendChild(el("span", "lv3-sub", names.join(" · ")));
      head.appendChild(ht);
      head.appendChild(el("span", "lv3-meta", pDone + "/" + inPair.length + " · " + pPct + "%"));
      head.appendChild(el("span", "lv3-chev", "▾"));
      card.appendChild(head);
      var bar = el("div", "lv3-pbar");
      var bf = el("i"); bf.style.width = pPct + "%"; bar.appendChild(bf);
      card.appendChild(bar);
      var body = el("div", "lv3-body");
      pair.forEach(function (u) {
        var g = groups[u] || [];
        if (!g.length) return;
        var gDone = g.filter(function (x) { return doneSet.has(x.id); }).length;
        var uh = el("div", "lv3-unit");
        uh.appendChild(el("span", "lv3-unum", u ? "الوحدة " + u : "دروس أخرى"));
        var nm = units[u - 1];
        if (nm) { var ne = el("span", "lv3-uname", String(nm)); ne.lang = "en"; ne.dir = "ltr"; uh.appendChild(ne); }
        uh.appendChild(el("span", "lv3-ucount", gDone + "/" + g.length));
        body.appendChild(uh);
        g.forEach(function (x, i) {
          var locked = lockMap.has(x.id);
          var done = doneSet.has(x.id);
          var row = el("a", "row lv3-row" + (locked ? " locked" : "") + (done ? " done" : ""));
          row.href = "#l-" + x.id;
          row.dataset.title = x.title || "";
          row.dataset.done = String(done);
          row.dataset.new = String(!!isNew(x));
          if (locked) { var info = lockMap.get(x.id); row.title = (info && info.text) || ""; }
          row.appendChild(el("span", "n", String(i + 1)));
          row.appendChild(el("span", "t", x.title || ""));
          var tags = el("span", "lv3-tags");
          if (isNew(x)) tags.appendChild(el("span", "lv3-tag new", "جديد"));
          if (done) tags.appendChild(el("span", "lv3-tag ok", "✓"));
          else if (locked) tags.appendChild(el("span", "lv3-tag lock", "🔒"));
          row.appendChild(tags);
          row.appendChild(el("span", "lv3-go", "›"));
          body.appendChild(row);
        });
      });
      card.appendChild(body);
      head.addEventListener("click", function () {
        var closed = card.classList.toggle("collapsed");
        head.setAttribute("aria-expanded", String(!closed));
      });
      wrap.appendChild(card);
    });
    return wrap;
  }
  window.EngLessonsV3 = { enabled: on, build: build };
  window.EngLessonsV2 = {
    enabled: function () { var r = base.enabled(); if (on()) { document.documentElement.classList.add("layout-v3"); css(); } return r; },
    build: function (opts) { return on() ? build(opts) : base.build(opts); }
  };
})();

/* ---- one tap from كورساتي: open the only course in the grade, then show the units ----
   The grade page lists the student's courses; when there is exactly one, tapping the grade
   card used to land on that list and need a second tap. Now it opens the course itself and
   brings the unit cards into view. Nothing is written; the URL hash does the opening. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (location.hash) { maybeScroll(); return; }
  var tries = 0;
  var iv = setInterval(function () {
    var rows = document.querySelectorAll(".course-list .row");
    if (rows.length === 1) {
      var href = rows[0].getAttribute("href") || "";
      if (href.indexOf("#c-") === 0) {
        clearInterval(iv);
        try { sessionStorage.setItem("engLandOnUnits", "1"); } catch (e) {}
        location.hash = href;
        setTimeout(maybeScroll, 500);
        return;
      }
    }
    if (++tries > 60) clearInterval(iv);
  }, 250);
  function maybeScroll() {
    var flag = null;
    try { flag = sessionStorage.getItem("engLandOnUnits"); } catch (e) {}
    if (!flag) return;
    var n = 0;
    var iv2 = setInterval(function () {
      var box = document.querySelector(".lv3");
      if (box) {
        clearInterval(iv2);
        try { sessionStorage.removeItem("engLandOnUnits"); } catch (e) {}
        var y = box.getBoundingClientRect().top + window.scrollY - 56;
        window.scrollTo(0, Math.max(0, y));
      }
      if (++n > 60) clearInterval(iv2);
    }, 250);
  }
  document.addEventListener("DOMContentLoaded", maybeScroll, { once: true });
  window.addEventListener("hashchange", maybeScroll);
})();

/* ---- prerequisite gate (preview): pull in js/lesson-prereq.js only when the page was
   opened with ?prereq=1, or for the admin account. Auth finishes after this file runs,
   so keep checking for a little while instead of only once. Nothing here changes what a
   student sees until the file is loaded and Kareem says "انشر". */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  var done = false, tries = 0;
  function admin() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    try { return !!(P && P.isAdmin && P.isAdmin()); } catch (e) { return false; }
  }
  function tick() {
    if (done) return;
    if (new URLSearchParams(location.search).get("prereq") === "1" || admin()) {
      done = true;
      var s = document.createElement("script");
      s.src = "js/lesson-prereq.js";
      s.defer = true;
      document.head.appendChild(s);
      return;
    }
    if (++tries > 40) return;
    setTimeout(tick, 500);
  }
  tick();
})();
