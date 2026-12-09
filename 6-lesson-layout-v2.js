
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
      "@media(max-width:520px){.lv3-head{padding:12px 13px;gap:10px}.lv3-row{padding:12px 13px;gap:10px}.lv3-row .t{font-size:.95rem}.lv3-tag{font-size:.68rem;padding:2px 7px}}",
      "/* ---- v3 card design: cover, progress, one primary button ---- */",
      ".lv3-card{background:linear-gradient(180deg,#0C1B2A,#0A1622);border:1px solid #1B2D42;border-radius:18px;overflow:hidden;transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}",
      ".lv3-cover{position:relative;height:136px;min-height:136px;padding:14px 16px 12px;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;overflow:hidden;background:radial-gradient(120% 120% at 88% -20%,rgba(34,184,207,.42),transparent 58%),radial-gradient(80% 90% at 6% 120%,rgba(14,116,144,.5),transparent 62%),linear-gradient(165deg,#0F2739,#0A1A28 60%,#081521)}",
      ".lv3-body{border-top:0;padding:0 0 10px;background:transparent;box-shadow:none}",
      ".lv3-unit{background:transparent;border:0;padding:14px 18px 6px;opacity:.95}",
      ".lv3-row{border-top:1px solid rgba(255,255,255,.05);margin:0 12px;padding:12px 14px;border-radius:10px}",
      ".lv3-unit+.lv3-row{border-top:0}",
      ".lv3-row:last-child{border-bottom:0;margin-bottom:4px}",
      ".lv3-nums,.lv3-en{text-shadow:0 2px 10px rgba(3,10,16,.9)}",
      "@media(max-width:520px){.lv3-scrim{background:linear-gradient(to top,rgba(6,18,28,.98) 0%,rgba(6,18,28,.94) 44%,rgba(6,18,28,.55) 74%,rgba(6,18,28,.1) 100%)}.lv3-row{padding:12px 13px 12px 24px}}",
      ".lv3-cover-img.t1{filter:saturate(1.28) hue-rotate(-10deg) brightness(1.03)}",
      ".lv3-cover-img.t2{filter:saturate(.85) brightness(.78) contrast(1.08)}",
      ".lv3-cover-img.t3{filter:sepia(.3) saturate(1.18) hue-rotate(-14deg) brightness(1.02)}",
      ".lv3-cover-img{position:absolute;top:50%;left:0;transform:translateY(-50%);width:100%;height:142%;object-fit:cover;object-position:center 44%;z-index:0;pointer-events:none}",
      ".lv3-scrim{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(to top,rgba(6,18,28,.97) 0%,rgba(6,18,28,.9) 40%,rgba(6,18,28,.45) 70%,rgba(6,18,28,.06) 100%)}",
      ".lv3-cover>.lv3-nums,.lv3-cover>.lv3-en,.lv3-cover>.lv3-ribbon{position:relative;z-index:2}",
      ".lv3-cover::before{content:\"\";position:absolute;inset:0;background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 24px),repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 1px,transparent 1px 24px);-webkit-mask-image:radial-gradient(120% 100% at 82% 0%,#000,transparent 78%);mask-image:radial-gradient(120% 100% at 82% 0%,#000,transparent 78%);opacity:.75;pointer-events:none}",
      ".lv3-cover::after{content:\"\";position:absolute;width:200px;height:200px;border-radius:50%;inset-inline-end:-70px;top:-100px;background:radial-gradient(circle,rgba(94,224,245,.3),transparent 65%);pointer-events:none}",
      ".lv3-nums{position:relative;display:flex;align-items:baseline;gap:6px;direction:ltr;justify-content:flex-start;line-height:1}",
      ".lv3-nums b{font-size:clamp(2rem,6vw,2.7rem);font-weight:800;letter-spacing:-.02em;background:linear-gradient(180deg,#EAFBFF,#5EE0F5 68%,#22B8CF);-webkit-background-clip:text;background-clip:text;color:transparent}",
      ".lv3-nums i{font-style:normal;color:rgba(94,224,245,.6);font-size:1.2rem;font-weight:600}",
      ".lv3-en{position:relative;display:flex;flex-direction:column;gap:2px;text-align:left}",
      ".lv3-en span{font-size:.74rem;letter-spacing:.07em;text-transform:uppercase;color:#9FC4D6;line-height:1.35}",
      ".lv3-ribbon{position:absolute;top:10px;inset-inline-start:10px;font-size:.68rem;padding:3px 9px;border-radius:999px;background:rgba(94,224,245,.14);border:1px solid rgba(94,224,245,.35);color:#BFEFFA;z-index:2}",
      ".lv3-head{padding:12px 16px 6px}",
      ".lv3-head:hover{background:none}",
      ".lv3-title{font-size:1.06rem}",
      ".lv3-sub{font-size:.82rem;color:var(--muted);white-space:normal}",
      ".lv3-prog{display:flex;align-items:center;gap:8px;padding:0 16px 10px}",
      ".lv3-pbar{flex:1 1 auto;height:8px;border-radius:99px;background:#12253A;overflow:hidden}",
      ".lv3-pbar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22B8CF,#5EE0F5);transition:width .4s ease}",
      ".lv3-pct{color:#5EE0F5;font-size:.85rem;min-width:34px;text-align:end}",
      ".lv3-frac{color:var(--muted);font-size:.78rem}",
      ".lv3-btn{margin:0 16px 14px;display:flex;align-items:center;justify-content:center;min-height:44px;border-radius:12px;background:linear-gradient(180deg,#12B4CB,#0A93A6);color:#03222B;font-weight:700;text-decoration:none;border:1px solid rgba(94,224,245,.5);box-shadow:0 8px 18px rgba(10,147,166,.22);transition:transform .15s ease,box-shadow .15s ease,filter .15s ease}",
      ".lv3-btn:hover{transform:translateY(-1px);box-shadow:0 12px 24px rgba(10,147,166,.32);filter:brightness(1.06)}",
      ".lv3-btn:active{transform:translateY(0) scale(.99);box-shadow:0 4px 10px rgba(10,147,166,.22)}",
      ".lv3-btn.is-off{background:#12253A;color:var(--muted);border-color:var(--line);box-shadow:none;pointer-events:none}",
      ".lv3-top{margin:0 16px 12px;padding-top:8px;border-top:1px dashed rgba(34,184,207,.22);display:flex;flex-direction:column;gap:6px}",
      ".lv3-top h4{margin:0;font-size:.76rem;color:#9FC4D6;font-weight:600}",
      ".lv3-top ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}",
      ".lv3-top li{display:flex;align-items:center;gap:8px;font-size:.85rem}",
      ".lv3-top li b{width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:.7rem;background:rgba(94,224,245,.14);color:#5EE0F5;border:1px solid rgba(94,224,245,.3);flex:0 0 auto}",
      ".lv3-top li span{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
      ".lv3-top li em{font-style:normal;color:#5EE0F5;font-size:.8rem;flex:0 0 auto}",
      "@media(hover:hover){.lv3-card:hover{transform:translateY(-2px);border-color:rgba(34,184,207,.45);box-shadow:0 16px 32px rgba(0,0,0,.4)}}",
      "@media(max-width:520px){.lv3-cover{aspect-ratio:16/7;height:auto;min-height:104px}.lv3-nums b{font-size:2rem}}",
      ":root[data-theme=\"light\"] .lv3-card{background:linear-gradient(180deg,#FFFFFF,#F4FAFD);border-color:#CFE0EA}",
      ":root[data-theme=\"light\"] .lv3-cover{background:radial-gradient(120% 120% at 88% -20%,rgba(10,147,166,.3),transparent 58%),linear-gradient(165deg,#DDEFF6,#EAF5FA 60%,#E3F1F7)}",
      ":root[data-theme=\"light\"] .lv3-en span{color:#3C6B7E}",
      ":root[data-theme=\"light\"] .lv3-nums b{background:linear-gradient(180deg,#0B5A69,#0A93A6 70%,#0E7490);-webkit-background-clip:text;background-clip:text;color:transparent}",
      ":root[data-theme=\"light\"] .lv3-pbar{background:#D7E5EE}"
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
      var names = pair.map(function (u) { return units[u - 1] || ""; }).filter(Boolean);
      var cover = el("div", "lv3-cover");
      var cimg = el("img", "lv3-cover-img");
      cimg.src = "assets/eng-banner-v3.webp";
      cimg.alt = "شعار Englirise مع بيج بن وتمثال الحرية";
      cimg.loading = "lazy";
      cimg.decoding = "async";
      cimg.className = "lv3-cover-img t" + ((idx % 3) + 1);
      cimg.style.objectPosition = ["center 32%", "center 42%", "center 52%"][idx % 3];
      cover.appendChild(cimg);
      cover.appendChild(el("div", "lv3-scrim"));
      cover.appendChild(el("span", "lv3-ribbon", "مجاني"));
      var nums = el("div", "lv3-nums");
      pair.filter(function (u) { return u >= 1 && u <= 6; }).forEach(function (u, ni) {
        if (ni) nums.appendChild(el("i", null, "+"));
        nums.appendChild(el("b", null, String(u)));
      });
      cover.appendChild(nums);
      if (names.length) {
        var enBox = el("div", "lv3-en");
        enBox.dir = "ltr";
        names.forEach(function (n) { enBox.appendChild(el("span", null, n)); });
        cover.appendChild(enBox);
      }
      card.appendChild(cover);
      var head = el("button", "lv3-head");
      head.type = "button";
      head.setAttribute("aria-expanded", String(idx === 0));
      var ht = el("span", "lv3-htext");
      var label = pair.filter(function (u) { return u >= 1 && u <= 6; }).map(function (u) { return "الوحدة " + u; }).join(" و ");
      ht.appendChild(el("span", "lv3-title", label || "دروس أخرى"));
      ht.appendChild(el("span", "lv3-sub", inPair.length + " درس · خلصت " + pDone + " من " + inPair.length));
      head.appendChild(ht);
      head.appendChild(el("span", "lv3-chev", "▾"));
      card.appendChild(head);
      var progw = el("div", "lv3-prog");
      var bar = el("div", "lv3-pbar");
      var bf = el("i"); bf.style.width = pPct + "%"; bar.appendChild(bf);
      progw.appendChild(bar);
      progw.appendChild(el("b", "lv3-pct", pPct + "%"));
      progw.appendChild(el("span", "lv3-frac", pDone + "/" + inPair.length));
      card.appendChild(progw);
      var firstOpen = inPair.filter(function (x) { return !lockMap.has(x.id) && !doneSet.has(x.id); })[0] ||
                      inPair.filter(function (x) { return !lockMap.has(x.id); })[0];
      var cbtn = el("a", "lv3-btn", firstOpen ? (pDone === inPair.length ? "راجع الكورس" : "ادخل الكورس") : "مقفول دلوقتي");
      cbtn.href = firstOpen ? ("#l-" + firstOpen.id) : "#";
      if (!firstOpen) { cbtn.classList.add("is-off"); cbtn.setAttribute("aria-disabled", "true"); }
      card.appendChild(cbtn);
      var topBox = el("div", "lv3-top");
      topBox.hidden = true;
      card.appendChild(topBox);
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

/* ---- course page v3 UI: unit cards, course chips, top students, locked-row expansion and
   the lesson sidebar with prev/next. Loaded on course.html only. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  var s = document.createElement("script");
  s.src = "js/course-cards-v3.js";
  s.defer = true;
  document.head.appendChild(s);
})();

/* ---- prerequisite gate: pull in js/lesson-prereq.js on every course.html visit so a
   locked lesson says why it is locked and offers the ask-the-teacher button on a normal
   student visit. ?prereq=0 is the kill switch for one visit. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (new URLSearchParams(location.search).get("prereq") === "0") return;
  var s = document.createElement("script");
  s.src = "js/lesson-prereq.js";
  s.defer = true;
  document.head.appendChild(s);
})();
