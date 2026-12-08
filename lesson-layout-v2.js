/* Englirise: الدروس — layout v2 (preview only).

   A single-column lesson list grouped by unit, replacing the three unit-pair cards
   whose narrow columns made long Arabic titles wrap into blocks.

   Preview gate: this only renders for an admin who opens the course page with
   ?layout=v2 in the URL. Everyone else (students included) keeps the current
   layout, so an unfinished design can be looked at on the live site without
   reaching students. Flipping it on for everyone later is one condition.

   Read-only: it draws the lessons and progress the page has already loaded.
   It writes nothing, sends nothing, and changes no data. */
(function () {
  "use strict";

  var PARAM = "v2";

  function isAdminUser() {
    try { return typeof isAdmin !== "undefined" && !!isAdmin; } catch (e) { return false; }
  }

  function enabled() {
    if (!/course\.html$/.test(location.pathname)) return false;
    var on = false;
    try { on = new URLSearchParams(location.search).get("layout") === PARAM; } catch (e) {}
    if (!on || !isAdminUser()) return false;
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
