/* Englirise: كروت «كورساتي».
   تاب كورساتي كروت صفوف بس: كارت كبير لكل كورس منشور، وحالة الاشتراك على الكارت
   نفسه (اشتراكك مفعّل / مش مشترك / صف تاني / مفتوح للكل). الأرقام كلها من القاعدة
   (lessons / exams / lesson_progress / my_month_access) ومفيش أي كتابة.
   لو أي قراءة فشلت، الكارت بيظهر من غير أرقام بدل ما الصفحة تفضل فاضية. */
(function () {
  "use strict";
  if (window.__engCourseCards) return;
  window.__engCourseCards = true;
  if (!/course\.html$/.test(location.pathname)) return;

  var SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  var SUPABASE_ANON = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var GRADES = { grade9: "تالتة إعدادي", grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", azhar3: "ثالثة ثانوي أزهر", skills: "مهارات اللغة", business: "Business English" };

  var CSS = [
    ".cc-grid{display:grid;grid-template-columns:1fr;gap:14px;margin:0 auto 18px;max-width:1120px}",
    /* القايمة الخام من البوابة بتتخفي وهي مستنية كروت الشهور، عشان الصفحة
       ماترسمش شكلين ورا بعض. بنحجز مساحتها وبنرجّعها لو حصل تأخير. */
    ".course-list.cc-pending{opacity:0;pointer-events:none;min-height:190px}",
    /* هيكل تحميل بنفس شكل كارت الشهر: غلاف، شيب، عنوان، شريط، وزرار شبح —
       عشان الصفحة تقرا كشكل واحد من أول رسم لحد الكروت الحقيقية. */
    ".cc-skel-card{background:var(--surface,#fff);border:1px solid var(--line);border-radius:18px;overflow:hidden;box-shadow:0 10px 26px rgba(9,26,40,.06)}",
    ".cc-skel-cover{height:132px;background:linear-gradient(160deg,#0B2230,#0A1A28)}",
    ".cc-skel-body{padding:14px;display:grid;gap:10px}",
    ".cc-skel-line{height:12px;border-radius:99px;background:rgba(120,145,165,.22)}",
    ".cc-skel-line.w60{width:60%}",
    ".cc-skel-line.w40{width:40%}",
    ".cc-skel-bar{height:8px;border-radius:99px;background:rgba(120,145,165,.18)}",
    ".cc-skel-btn{height:42px;border-radius:12px;border:1px dashed rgba(120,145,165,.35)}",
    ".cc-skel-card,.cc-skel-line,.cc-skel-bar,.cc-skel-btn{animation:cc-skel-pulse 1.4s ease-in-out infinite}",
    "@keyframes cc-skel-pulse{0%,100%{opacity:.55}50%{opacity:1}}",
    ".cc-grid:has(> .cc-card:only-child){max-width:560px;grid-template-columns:1fr}",
    /* كورس لسه مفيهوش دروس: حالة فاضية مقصودة بدل كارت صغير في صفحة فاضية. */
    ".cc-empty{max-width:560px;margin:0 auto 18px;background:var(--surface,#fff);border:1px solid var(--edge,var(--line));border-radius:20px;padding:30px 22px;text-align:center;display:grid;justify-items:center;gap:8px;box-shadow:0 10px 26px rgba(9,26,40,.06)}",
    ".cc-empty-ico{width:58px;height:58px;border-radius:18px;display:grid;place-items:center;background:rgba(18,200,220,.13);color:var(--brand-500,#0e8fa3);font-size:26px;margin-bottom:4px}",
    ".cc-empty h2{margin:0;font-size:1.15rem;line-height:1.5}",
    ".cc-empty p{margin:0;color:var(--muted,#5b7183);font-size:.9rem;line-height:1.8;max-width:44ch}",
    ".cc-empty a.cc-empty-btn{display:inline-flex;align-items:center;gap:6px;margin-top:10px;padding:11px 22px;border-radius:12px;background:var(--brand-500,#0e8fa3)!important;color:#fff!important;font-weight:700!important;font-size:.9rem;line-height:1.2;font-family:inherit;text-decoration:none;opacity:1}",
    ".cc-empty a.cc-empty-btn:hover{filter:brightness(1.06);color:#fff}",
    ".cc-empty-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;margin-top:10px}",
    ".cc-empty a.cc-empty-btn.ghost{background:transparent!important;color:var(--brand-500,#0e8fa3)!important;border:1px solid var(--edge,var(--line))}",
    "@media(min-width:720px){.cc-grid{grid-template-columns:repeat(2,1fr);gap:16px}}",
    "@media(min-width:1080px){.cc-grid{grid-template-columns:repeat(3,1fr)}}",
    ".cc-card{display:flex;flex-direction:column;background:var(--surface);border:1px solid var(--edge,var(--line));border-radius:18px;overflow:hidden;text-decoration:none;color:inherit;transition:border-color .18s,transform .18s,box-shadow .18s}",
    ".cc-card:hover{border-color:rgba(18,200,220,.5);transform:translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.18)}",
    ".cc-card.is-off:hover{border-color:var(--line);transform:none;box-shadow:none}",
    ".cc-cover{position:relative;padding:16px;background:linear-gradient(135deg,#0E1F31,#14304C);min-height:96px;display:flex;flex-direction:column;justify-content:space-between;gap:14px;overflow:hidden}",
    ".cc-cover:before{content:'';position:absolute;width:150px;height:150px;border-radius:50%;inset-inline-end:-46px;top:-62px;background:radial-gradient(circle,rgba(18,200,220,.32),transparent 65%)}",
    ".cc-top{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;position:relative}",
    ".cc-name{position:relative;font-size:1.24rem;font-weight:800;line-height:1.3;color:#fff;margin:0}",
    ".cc-status{font-size:.72rem;font-weight:800;border-radius:99px;padding:4px 10px;white-space:nowrap;backdrop-filter:blur(2px)}",
    ".cc-status.on{background:#12C8DC;color:#04121C}",
    ".cc-status.off{background:rgba(255,255,255,.14);color:#fff;border:1px solid rgba(255,255,255,.3)}",
    ".cc-status.muted{background:rgba(255,255,255,.07);color:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.16)}",
    ".cc-body{display:flex;flex-direction:column;gap:9px;padding:14px 16px 16px}",
    ".cc-d{color:var(--muted);font-size:.88rem;line-height:1.65;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:1.6em}",
    ".cc-meta{display:flex;gap:8px;flex-wrap:wrap;font-size:.8rem;color:var(--muted)}",
    ".cc-meta span{background:rgba(255,255,255,.04);border:1px solid var(--line);border-radius:99px;padding:3px 9px}",
    ".cc-meta b{color:var(--text);font-weight:700}",
    ":root[data-theme='light'] .cc-meta span{background:#F4F8FB}",
    ".cc-bar{height:7px;border-radius:99px;background:var(--line);overflow:hidden}",
    ".cc-bar i{display:block;height:100%;background:var(--accent);border-radius:99px}",
    ".cc-pct{font-size:.78rem;color:var(--muted)}",
    ".cc-units{margin:0;font-size:.86rem;line-height:1.55;color:var(--text);font-weight:600}",
    ".cc-note{display:inline-flex;align-items:center;gap:6px;font-size:.8rem;color:var(--muted)}",
    ".cc-note:before{content:'';width:6px;height:6px;border-radius:50%;background:var(--accent);opacity:.7}",
    ".cc-card.is-off .cc-note:before{background:var(--muted)}",
    ".cc-go{margin-top:2px;display:inline-flex;justify-content:center;align-items:center;gap:6px;padding:11px 14px;border-radius:13px;background:var(--accent);color:#04121C;font-weight:800;font-size:.92rem}",
    ".cc-go.ghost{background:transparent;color:var(--muted);border:1px solid var(--line);font-weight:700}",
    ".cc-namerow{position:relative;display:flex;align-items:center;gap:8px;flex-wrap:wrap}",
    ".cc-grade{display:inline-flex;align-items:center;font-size:.74rem;font-weight:800;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.34);border-radius:99px;padding:3px 10px;white-space:nowrap}"
  ].join("");

  function injectCss() {
    if (document.getElementById("cc-css")) return;
    var s = document.createElement("style");
    s.id = "cc-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function store() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      return JSON.parse(raw) || null;
    } catch (e) { return null; }
  }
  function token() { var j = store(); return (j && j.access_token) || null; }
  function userId() { var j = store(); return (j && j.user && j.user.id) || null; }

  function q(path, auth) {
    var h = { apikey: SUPABASE_ANON };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: h }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }
  function rpc(name, body, auth) {
    var h = { apikey: SUPABASE_ANON, "Content-Type": "application/json" };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/rpc/" + name, { method: "POST", headers: h, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.ok ? r.json() : null; });
  }

  function txt(n) { try { return Number(n || 0).toLocaleString("ar-EG-u-nu-latn"); } catch (e) { return String(n || 0); } }

  /* وصف الكارت سطر واحد بس (كريم: «العنوان + أرقام مختصرة + زرار»): بنشيل
     النص الإنجليزي من وصف مزدوج، وبنقصّر أي وصف طويل عند أول جملة. */
  function cleanDesc(v) {
    var s = String(v == null ? "" : v).replace(/\s+/g, " ").trim();
    if (!s) return "";
    if (s.indexOf("|") >= 0) {
      var ar = s.split("|").filter(function (p) { return /[\u0600-\u06FF]/.test(p); });
      if (ar.length) s = ar[ar.length - 1].replace(/\s+/g, " ").trim();
    }
    if (!/[\u0600-\u06FF]/.test(s)) return "";
    if (s.length > 96) {
      var cut = s.slice(0, 96);
      var at = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("،"), cut.lastIndexOf("؛"), cut.lastIndexOf(" "));
      if (at > 30) cut = cut.slice(0, at);
      s = cut.replace(/[\s.،؛]+$/, "") + "…";
    }
    return s;
  }

  function chip(label, kind) {
    var s = document.createElement("span");
    s.className = "cc-status " + kind;
    s.textContent = label;
    return s;
  }

  /* كل قراءة ليها سقف: الصفحة لازم ترسم الكروت حتى لو الشبكة اتأخرت. */
  function withTimeout(p, ms) {
    return Promise.race([
      p,
      new Promise(function (res) { setTimeout(function () { res(null); }, ms); })
    ]).catch(function () { return null; });
  }

  /* ===== كروت الشهور: تاب كورساتي بيعرض شهور الصف (وحدتين لكل شهر) ===== */
  /* آخر نسخة ناجحة من بيانات الشهور: الكروت بتترسم منها على طول، والقراءة
     الجديدة بتحل مكانها بس لو الأرقام اتغيرت. الهيكل بيظهر أول زيارة بس. */
  function readMonthCache(courseId) {
    try { return window.EngVC ? window.EngVC.get("ccm:" + courseId) : null; } catch (e) { return null; }
  }
  function writeMonthCache(courseId, d) {
    try { if (window.EngVC) window.EngVC.set("ccm:" + courseId, d); } catch (e) {}
  }

  function buildMonthsGrid(list, rows, d) {
    var lessons = d.lessons || [];
    /* مفيش ولا درس في الصف كله ومعانا جلسة: أغلب الظن القراءة نفسها فشلت،
       مش إن المنهج فاضي — بنقولها بصراحة بدل ما نكتب «0 درس» على كل شهر. */
    var readFailed = !lessons.length && !!d.failed;
    var done = d.done || {};
    var activeMonths = d.activeMonths || {};
    var full = !!d.full;
    var accessKnown = !!d.accessKnown;
    var uid = userId();
    var grid = document.createElement("div");
    grid.className = "cc-grid";

    /* الترم: لو المستر قافل ترم، بنعرض شهور الترم الظاهر بس، وبنحط عنوان فوق
       شهور كل ترم. لو الترم الظاهر مفيهوش دروس خالص، كارت واحد واضح أحسن من
       تلات كروت فاضية. كورس فاضي بالكامل بيفضل زي ما هو. */
    var tGrade = (rows[0] && rows[0].getAttribute("data-grade")) || "";
    var tState = (window.engTerm && tGrade) ? window.engTerm.grade(tGrade) : null;
    /* صفوف بشهر ٠ أو رقم مش صالح = بيانات ناقصة، مش شهر حقيقي: كانت بتطلع
       كروت «الشهر 0» فاضية تحت كورسات الطالب. بنستبعدها وقت الرندر. */
    var visibleRows = rows.filter(function (r) {
      var mm = Number(r.getAttribute('data-month'));
      return isFinite(mm) && mm >= 1;
    });
    if (!visibleRows.length) visibleRows = rows;
    if (tState && tState.visible) {
      var inTerm = rows.filter(function (r) {
        return window.engTerm.monthVisible(tGrade, Number(r.getAttribute("data-month")));
      });
      var withContent = inTerm.filter(function (r) {
        var mm = Number(r.getAttribute("data-month"));
        return lessons.some(function (l) { var u = Number(l.unit); return u === mm * 2 - 1 || u === mm * 2; });
      });
      if (!lessons.length) visibleRows = rows;
      /* مفيش دروس منشورة في الترم الظاهر: مانعرضش بانل فاضي — بنعرض كروت
         الشهور عادي وعليها السعر وزرار واتساب، ونقول بصراحة إن الدروس بتنزل
         أول بأول (قرار كريم، ٢ يناير). */
      else if (!withContent.length) visibleRows = inTerm.length ? inTerm : rows;
      else visibleRows = withContent;
    }
    var lastTerm = 0;
    visibleRows.forEach(function (row) {
      var m = Number(row.getAttribute("data-month"));
      var units = [m * 2 - 1, m * 2];
      if (window.engTerm && tGrade) {
        var tm = window.engTerm.monthTerm(tGrade, m);
        if (tm && tm !== lastTerm) {
          var th = document.createElement("div");
          th.className = "tg-grid-h";
          var nMonths = visibleRows.filter(function (r2) {
            return window.engTerm.monthTerm(tGrade, Number(r2.getAttribute("data-month"))) === tm;
          }).length;
          th.innerHTML = "<b>" + window.engTerm.termName(tm) + "</b><span>" + nMonths + " شهور</span><i></i>";
          grid.appendChild(th);
          lastTerm = tm;
        }
      }
      var mine = lessons.filter(function (l) { return units.indexOf(Number(l.unit)) !== -1; });
      var total = mine.length;
      var dcount = mine.filter(function (l) { return done[l.id]; }).length;
      var pct = total ? Math.round(dcount * 100 / total) : 0;
      var active = full || !!activeMonths[m];
      var unknown = !active && !accessKnown && !!uid;

      var card = document.createElement("a");
      card.className = "cc-card" + (active || unknown ? "" : " is-off");
      /* كل كارت شهر بيفتح صفحة الكورس مفلترة على وحدات الشهر ده */
      var _href = row.getAttribute("href") || "#";
      var _g = "";
      try { _g = new URLSearchParams(location.search).get("grade") || ""; } catch (e) {}
      if (_href.charAt(0) === "#") card.href = "course.html" + (_g ? ("?grade=" + encodeURIComponent(_g) + "&") : "?") + "month=" + m + _href;
      else card.href = _href + (_href.indexOf("?") >= 0 ? "&" : "?") + "month=" + m + (_g && _href.indexOf("grade=") < 0 ? ("&grade=" + encodeURIComponent(_g)) : "");
      card.dataset.title = (row.querySelector(".t") || {}).textContent || "";
      /* كارت مش مشترك = دعوة اشتراك: الكارت كله يفتح واتساب زي باقي زراير
         «اشترك» في الموقع بعد ما شيلنا صفحة الأسعار. */
      var waHref = (window.engWa ? window.engWa() : "https://wa.me/201558582141");
      if (!active && !unknown) { card.href = waHref; card.target = "_blank"; card.rel = "noopener noreferrer"; }

      var cover = document.createElement("div");
      cover.className = "cc-cover";
      var top = document.createElement("div");
      top.className = "cc-top";
      var kicker = document.createElement("span");
      kicker.className = "cc-kicker";
      kicker.textContent = "وحدتان · " + units[0] + " و " + units[1];
      kicker.style.cssText = "position:relative;font-size:.74rem;font-weight:700;color:rgba(255,255,255,.66)";
      top.appendChild(kicker);
      top.appendChild(chip(active ? "اشتراكك مفعّل" : (unknown ? "بنحدّث حالتك…" : "مش مشترك"), active ? "on" : (unknown ? "muted" : "off")));
      cover.appendChild(top);
      /* اسم الشهر وجنبه اسم الصف صريح — «الشهر الأول · تالتة ثانوي». */
      var gLabel = GRADES[(tGrade || "").toLowerCase()] || "";
      var nmRow = document.createElement("div");
      nmRow.className = "cc-namerow";
      var nm = document.createElement("p");
      nm.className = "cc-name";
      nm.textContent = (window.engTerm && tGrade)
        ? window.engTerm.monthLabel(m)
        : ((row.querySelector(".t") || {}).textContent || "").trim();
      nmRow.appendChild(nm);
      if (gLabel) {
        var gChip = document.createElement("span");
        gChip.className = "cc-grade on-cover";
        gChip.textContent = gLabel;
        nmRow.appendChild(gChip);
      }
      cover.appendChild(nmRow);
      card.appendChild(cover);

      var body = document.createElement("div");
      body.className = "cc-body";
      if (!total) {
        /* شهر مفيهوش دروس: «0 درس · مكتمل 0٪» شكل فاضي. بنعرض أسماء
           وحداته، وبنسيب سطر واحد يقول حالته بدل شريط تقدّم على صفر. */
        var names = [];
        try {
          var all = (window.engUnitNames && window.engUnitNames(row.getAttribute("data-grade") || "")) || [];
          names = [all[units[0] - 1], all[units[1] - 1]].filter(Boolean);
        } catch (e) { names = []; }
        var un = document.createElement("p");
        un.className = "cc-units";
        un.lang = "en"; un.dir = "ltr";
        un.textContent = names.length ? names.join(" · ") : ("الوحدتان " + units[0] + " و " + units[1]);
        body.appendChild(un);
        var note = document.createElement("span");
        note.className = "cc-note";
        note.textContent = readFailed ? "مش قادرين نحمّل دروس الشهور دلوقتي — حدّث الصفحة"
          : (active ? "الدروس هتنزل هنا أول بأول" : "الدروس هتنزل هنا أول بأول — الشهر بيتفتح لما تشترك");
        body.appendChild(note);
        if (!active && !unknown) {
          body.appendChild(priceLine());
          var go0 = document.createElement("span");
          go0.className = "cc-go";
          go0.textContent = "اشترك على واتساب";
          body.appendChild(go0);
        }
      } else {
        var meta = document.createElement("div");
        meta.className = "cc-meta";
        meta.appendChild(bold(total === 1 ? "درس واحد" : (total === 2 ? "درسان" : (total >= 3 && total <= 10 ? txt(total) + " دروس" : txt(total) + " درسًا")), ""));
        if (dcount) meta.appendChild(bold(txt(dcount), " خلصتهم"));
        body.appendChild(meta);
        var bar = document.createElement("div");
        bar.className = "cc-bar";
        var fill = document.createElement("i");
        fill.style.width = pct + "%";
        bar.appendChild(fill);
        body.appendChild(bar);
        var p2 = document.createElement("span");
        p2.className = "cc-pct";
        p2.textContent = "مكتمل " + pct + "٪";
        body.appendChild(p2);
        var go = document.createElement("span");
        go.className = "cc-go" + (active || unknown ? "" : " ghost");
        go.textContent = active || unknown ? "افتح الشهر" : "اشترك على واتساب";
        /* سعر الشهر على الكارت نفسه (كريم، ٢ يناير): ده المكان الوحيد اللي
           الطالب يشوف فيه السعر بعد ما شيلنا صفحة الأسعار. الرقم من نفس
           الباقات اللي في اللوحة (public_pricing)؛ لو مفيش سعر مسجّل بنقول
           «كلّم المستر» بدل ما نسيب الخانة فاضية. */
        if (!active && !unknown) body.appendChild(priceLine());
        body.appendChild(go);
      }
      card.appendChild(body);
      grid.appendChild(card);
    });

    fillCcPrices(grid);
    list.dataset.ccDone = "1";
    if (!list.parentNode) return;
    list.parentNode.replaceChild(grid, list);
  }

  /* سعر الشهر: نفس أرقام الباقات اللي في اللوحة، مرة واحدة لكل صفحة. */
  var CC_PRICES = null;
  function priceLine() {
    var n = document.createElement("span");
    n.className = "cc-price";
    n.setAttribute("data-cc-price", "1");
    n.style.cssText = "display:block;margin:6px 0 2px;font-size:.82rem;font-weight:800;color:#0A7C8C";
    n.textContent = "…";
    return n;
  }
  function fillCcPrices(root) {
    var nodes = root.querySelectorAll("[data-cc-price]");
    if (!nodes.length) return;
    var apply = function (vals) {
      var txt = vals && vals.month1 ? ("الاشتراك: " + vals.month1) : "كلّم المستر على واتساب";
      Array.prototype.forEach.call(nodes, function (n) {
        n.textContent = txt;
        n.classList.toggle("is-none", !(vals && vals.month1));
      });
    };
    if (CC_PRICES) return apply(CC_PRICES);
    var K = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
    fetch("https://muylazfwejossqxfxgis.supabase.co/rest/v1/rpc/public_pricing", {
      method: "POST", cache: "no-store",
      headers: { apikey: K, Authorization: "Bearer " + K, "Content-Type": "application/json" },
      body: "{}"
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
      var m = {};
      (Array.isArray(rows) ? rows : []).forEach(function (x) { if (x && x.slug) m[x.slug] = x.price_text; });
      CC_PRICES = m;
      apply(m);
    }).catch(function () { apply(null); });
  }

  async function paint(list) {
    if (list.dataset.ccDone) return;
    var rows = [].slice.call(list.querySelectorAll("a.row"));
    if (!rows.length) return;
    if (rows[0].getAttribute("data-month")) return paintMonths(list, rows);
    /* ترتيب الكورسات في «كورساتي»: مهارات اللغة الأول، وبعده إنجليزي الشغل،
       وبعدهم باقي الكورسات بترتيبها زي ما هو (طلب كريم 26 ديسمبر). */
    var PRIORITY = { skills: 0, business: 1 };
    var rank = function (r) {
      /* كارت صفّ الطالب نفسه بيبقى الأول دايمًا (كريم 26 ديسمبر) */
      if (r.getAttribute("data-mine") === "1") return -1;
      var g = (r.getAttribute("data-grade") || "").toLowerCase();
      return PRIORITY[g] === undefined ? 9 : PRIORITY[g];
    };
    rows = rows.map(function (r, i) { return { r: r, i: i }; })
      .sort(function (a, b) { return (rank(a.r) - rank(b.r)) || (a.i - b.i); })
      .map(function (x) { return x.r; });
    var ids = rows.map(function (r) { return (r.getAttribute("href") || "").replace("#c-", ""); }).filter(Boolean);
    if (!ids.length) return;

    var tok = token(), uid = userId(), myGrade = null;
    var out = await Promise.all([
      (uid && tok) ? withTimeout(q("profiles?select=grade&id=eq." + uid, tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(q("lessons?select=id,course_id,unit&published=eq.true&course_id=in.(" + ids.join(",") + ")", tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(q("lesson_progress?select=lesson_id&user_id=eq." + uid, tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(q("course_access?select=course_id", tok), 8000) : Promise.resolve(null),
      withTimeout(rpc("public_counts", {}, tok), 8000),
      (uid && tok) ? withTimeout(Promise.all(ids.map(function (id) {
        return rpc("my_month_access", { p_course_id: id }, tok).catch(function () { return null; });
      })), 8000) : Promise.resolve([]),
      /* امتحانات الصف نفسه. العدّاد القديم كان جاي من public_counts وبيعدّ
         امتحانات مش بتاعت الصف (تالتة إعدادي كانت بتطلع ٦ وأولى ثانوي ٦).
         هنا بنقرا امتحانات الصف المنشورة، ونحسب بس اللي وحدتها فيها دروس
         منشورة — نفس قاعدة عرض الامتحان في صفحة الكورس. */
      Promise.resolve(null)
    ]);

    myGrade = (out[0] && out[0][0] && out[0][0].grade) || null;
    var counts = out[4] || {};
    if (typeof counts === "string") { try { counts = JSON.parse(counts); } catch (e) { counts = {}; } }
    var lessons = out[1] || [];
    var done = {};
    (out[2] || []).forEach(function (p) { done[p.lesson_id] = true; });
    var perCourse = {};
    lessons.forEach(function (l) {
      var c = perCourse[l.course_id] || (perCourse[l.course_id] = { total: 0, done: 0 });
      c.total += 1;
      if (done[l.id]) c.done += 1;
    });
    /* طالب مش مشترك: قراءة الدروس بترجع فاضي (RLS) فالكارت كان بيطلع ٠ درس.
       public_curriculum بيرجّع عدد الدروس المنشورة للصف — أعداد بس، من غير أي
       بيانات طلاب (كريم 28 ديسمبر). */
    if (!lessons.length && myGrade) {
      try {
        var pcCur = await rpc("public_curriculum", { p_grade: myGrade }, tok);
        var pcTot = Number((pcCur && pcCur.lessons) || 0);
        if (pcTot > 0) {
          var mineId = null;
          rows.forEach(function (r) { if (r.getAttribute("data-mine") === "1") mineId = (r.getAttribute("href") || "").replace("#c-", ""); });
          var targetId = mineId || ids[0];
          if (targetId && !perCourse[targetId]) perCourse[targetId] = { total: pcTot, done: 0 };
        }
      } catch (e) {}
    }
    if (!lessons.length && counts.lessons) {
      Object.keys(counts.lessons).forEach(function (k) { perCourse[k] = { total: counts.lessons[k], done: 0 }; });
    }
    var full = {};
    (out[3] || []).forEach(function (r) { if (r && r.course_id) full[r.course_id] = true; });
    /* حالة الكورسات العامة من إعدادات الموقع. */
    try {
      if (window.engAccessReady) { await window.engAccessReady; }
      ids.forEach(function (id) {
        var m = window.engAccessCourse ? window.engAccessCourse(id) : 'sub';
        if (m === 'all') full[id] = true;
        else if (m === 'off') delete full[id];
      });
    } catch (e) {}
    var months = out[5] || [];
    var unitsWithLessons = {};
    lessons.forEach(function (l) { if (l.unit != null) unitsWithLessons[l.unit] = true; });
    var gradeExams = [];
    if (uid && tok && myGrade) {
      try {
        gradeExams = (await withTimeout(q("exams?select=id,grade,bank_unit&published=eq.true&grade=eq." + encodeURIComponent(myGrade), tok), 8000)) || [];
      } catch (e) { gradeExams = []; }
    }
    var examsForGrade = gradeExams.filter(function (e) {
      return e && (e.bank_unit == null || unitsWithLessons[e.bank_unit]);
    }).length;
    if (!myGrade) examsForGrade = 0;

    var grid = document.createElement("div");
    grid.className = "cc-grid";

    rows.forEach(function (row, i) {
      var id = ids[i];
      var grade = (row.getAttribute("data-grade") || "").toLowerCase();
      var title = ((row.querySelector(".t") || {}).textContent || "كورس").trim();
      var desc = ((row.querySelector(".d") || {}).textContent || "").trim();
      var c = perCourse[id] || { total: 0, done: 0 };
      var pct = c.total ? Math.round(c.done * 100 / c.total) : 0;
      var isSkills = grade === "skills" || grade === "business"; /* مسارات مستقلة تظهر لكل الطلبة */
      var isMineRow = row.getAttribute("data-mine") === "1";
      var isMine = isMineRow || !myGrade || grade === myGrade || isSkills;
      var active = !!(full[id] || (months[i] && months[i].length));
      /* لو قراءة الاشتراك نفسها فشلت أو اتأخرت، منقولش «مش مشترك» لطالب مشترك:
         بنسيب الحالة معلّقة ونخلي الزرار يفتح الكورس (الصفحة نفسها بتتحقق). */
      var accessKnown = !!(out[3] || (out[5] && out[5].length));
      var unknown = !active && !accessKnown && !!uid;
      /* المدير مش طالب: مفيش «مش لصفك» ولا «مش مشترك» على كروت الكورسات،
         وبيفتح أي كورس. بيانه بس شارة «صفّك» على كارت صفه. */
      var isAdminUser = !!window.__isAdmin;
      /* قرار كريم ٣٠ ديسمبر: الطالب بيشوف كروت صفّه بس — الفلترة وقت الرندر
         نفسه، مش شارة «مش لصفك» على كارت صف تاني. الأدمن لسه بيشوف الكل،
         والكورسات المستقلة (المهارات/البزنس) بتفضل ظاهرة للكل. */
      if (!isAdminUser && myGrade && !isMine) return;
      var state = isAdminUser ? "on" : (active ? "on" : (unknown ? "muted" : (isMine ? "off" : "muted")));

      var card = document.createElement("a");
      card.className = "cc-card" + (state === "muted" ? " is-off" : "");
      card.href = row.getAttribute("href") || "#";
      card.dataset.title = title;
      if (state === "muted") card.setAttribute("aria-disabled", "true");

      var cover = document.createElement("div");
      cover.className = "cc-cover";
      var top = document.createElement("div");
      top.className = "cc-top";
      var kicker = document.createElement("span");
      kicker.className = "cc-kicker";
      /* الكورسات المستقلة (إنجليزي الشغل، مهارات اللغة) مش كورسات صفوف،
         فمينفعش يتكتب عليها «كورس الصف» ولا «صف تاني». */
      var isGradeCourse = /^grade\d+$/.test(grade) || grade === "azhar3";
      /* اسم الصف صريح على الكارت (أو نوع الكورس لو مش كورس صف). */
      kicker.textContent = GRADES[grade] || (isGradeCourse ? "كورس الصف" : "كورس مستقل");
      kicker.style.cssText = "position:relative;font-size:.74rem;font-weight:700;color:rgba(255,255,255,.66)";
      /* اسم الصف مش بيتكرر فوق العنوان لو العنوان نفسه فيه اسم الصف. */
      if (title.indexOf(kicker.textContent) < 0) top.appendChild(kicker);
      /* شارة «صفّك» على كارت صفّ الطالب */
      if (isMineRow) { var mchip = chip("صفّك", "on"); mchip.className += " cc-mine"; top.appendChild(mchip); }
      if (!isAdminUser) top.appendChild(chip(
        state === "on" ? "اشتراكك مفعّل"
          : unknown ? "بنحدّث حالتك…"
          : (isSkills ? "مفتوح للكل" : (state === "off" ? "مش مشترك" : (isGradeCourse ? "مش لصفك" : "متاح للاشتراك"))),
        state === "on" ? "on" : (state === "off" ? "off" : "muted")
      ));
      cover.appendChild(top);
      /* لو العنوان نفسه بيبدأ باسم الصف («Business English – English for the
         Workplace») بنشيل الجزء المكرر، لأن اسم الصف/الكورس مكتوب فوقه. */
      var shortTitle = title.replace(new RegExp("^" + kicker.textContent.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[–—-]\\s*"), "");
      /* المسارات المستقلة: اسم المسار لازم يبان (Business English) حتى لو
         العنوان الأصلي بيبدأ بيه وبعدين بيتشال من اسم الكارت. */
      if (!top.querySelector(".cc-kicker") && shortTitle !== kicker.textContent && shortTitle.indexOf(kicker.textContent) < 0) top.appendChild(kicker);
      var nm = document.createElement("p");
      nm.className = "cc-name";
      nm.textContent = shortTitle || title;
      cover.appendChild(nm);
      card.appendChild(cover);

      var body = document.createElement("div");
      body.className = "cc-body";
      var shortDesc = cleanDesc(desc);
      if (shortDesc) {
        var d = document.createElement("p");
        d.className = "cc-d";
        d.textContent = shortDesc;
        body.appendChild(d);
      }
      var meta = document.createElement("div");
      meta.className = "cc-meta";
      /* أرقام مختصرة: الصفر مش بيتكتب (كان بيطلع «0 امتحان» على كارت البيزنس). */
      if (isSkills && !c.total) meta.appendChild(bold("96", " مقطع"));
      else if (c.total) meta.appendChild(bold(c.total === 1 ? "درس واحد" : (c.total === 2 ? "درسان" : (c.total >= 3 && c.total <= 10 ? txt(c.total) + " دروس" : txt(c.total) + " درسًا")), ""));
      if (!isSkills && examsForGrade) meta.appendChild(bold(txt(examsForGrade), " امتحان"));
      if (c.done) meta.appendChild(bold(txt(c.done), " خلصتهم"));
      body.appendChild(meta);

      if (state !== "muted" && c.total) {
        var bar = document.createElement("div");
        bar.className = "cc-bar";
        var fill = document.createElement("i");
        fill.style.width = pct + "%";
        bar.appendChild(fill);
        body.appendChild(bar);
        var p = document.createElement("span");
        p.className = "cc-pct";
        p.textContent = "مكتمل " + pct + "٪";
        body.appendChild(p);
      }

      var go = document.createElement("span");
      go.className = "cc-go" + (state === "muted" ? " ghost" : "");
      /* مهارات اللغة مفتوحة للكل، فزرارها مايقولش «اشترك وابدأ» أبدًا. */
      go.textContent = isSkills ? "افتح المهارات"
        : (state === "on" || unknown) ? "ادخل الكورس"
        : (state === "off" ? "اشترك وابدأ"
          : (isGradeCourse ? "شوف الكورس" : "افتح الكورس"));
      body.appendChild(go);
      card.appendChild(body);
      grid.appendChild(card);
    });

    /* كورس مفيهوش ولا درس منشور (زي تالتة ثانوي دلوقتي): كارت واحد صغير في
       صفحة فاضية بيبان مكسور. بنحط مكانه حالة فاضية واضحة — الكورس بيتجهّز،
       وزرار يرجّعه للكورسات. (كريم ٢٨ ديسمبر) */
    var anyLessons = ids.some(function (k) { return (perCourse[k] || {}).total > 0; });
    if (!anyLessons && rows.length === 1) {
      var ccGrade = rows[0].getAttribute("data-grade") || "";
      var ccPub = await publishedLessonsForGrade(ccGrade, tok);
      var emp = emptyState(ccGrade, ccPub > 0);
      list.dataset.ccDone = "1";
      try {
        if (list.parentNode) list.parentNode.replaceChild(emp, list);
      } catch (e) {}
      return emp;
    }

    /* الكروت لازم تتحط في الصفحة: المسار ده (كروت الصفوف في لوحة المدرس، وأي
       صف مالوش كارت شهور) كان بيبني الشبكة ويرجّعها من غير ما يعرضها، فالصفحة
       كانت بتفضل على الهيكل/الفراغ. بنستبدل القايمة الخام بالشبكة زي مسار
       الشهور، وبنرجّع للشبكة المعروضة لو الصفحة أعادت الرسم في النص. */
    list.dataset.ccDone = "1";
    try {
      if (list.parentNode) list.parentNode.replaceChild(grid, list);
      else {
        var shownNow = document.querySelector(".cc-grid:not(.cc-skel)");
        if (shownNow && shownNow.parentNode) shownNow.parentNode.replaceChild(grid, shownNow);
      }
    } catch (e) {}
    return grid;
  }

  /* كورس مفيهوش ولا درس منشور: حالة فاضية واضحة بدل كارت صغير أو كروت شهور
     مضلّلة. بتستخدم في مسار الكروت ومسار الشهور (كريم ٢٨ ديسمبر). */
  /* عدد الدروس المنشورة للصف من غير ما نلمس بيانات الطالب — الدالة العامة
     public_curriculum بترجّع أعداد بس. بنستخدمها عشان نفرّق بين كورس لسه
     بيتجهّز (صفر دروس منشورة) وكورس فيه دروس بس الشهر مقفول على الطالب. */
  async function publishedLessonsForGrade(grade, tok) {
    if (!grade) return 0;
    try {
      var r = await withTimeout(rpc("public_curriculum", { p_grade: grade }, tok), 6000);
      return Number((r && r.lessons) || 0);
    } catch (e) { return 0; }
  }

  function emptyState(gradeAttr, locked) {
    var gName = GRADES[(gradeAttr || "").toLowerCase()] || "";
    var emp = document.createElement("section");
    emp.className = "cc-empty";
    var ico = document.createElement("div");
    ico.className = "cc-empty-ico";
    ico.textContent = locked ? "\uD83D\uDD12" : "\uD83D\uDCDA";
    var h2 = document.createElement("h2");
    h2.textContent = locked
      ? (gName ? ("كورس " + gName + " جاهز — الشهر مقفول") : "الشهر مقفول على حسابك")
      : (gName ? ("كورس " + gName + " بيتجهّز") : "الكورس ده بيتجهّز");
    var p1 = document.createElement("p");
    p1.textContent = locked
      ? "الدروس موجودة على المنصة، بس الشهر مش مفتوح لحسابك. كلّم المستر يفتحلك الشهر وتدخل على طول."
      : "الدروس بتنزل أول بأول، وأول ما الكورس يفتح هتلاقيه هنا وفي صفحة كورساتك. مش محتاج تعمل حاجة.";
    emp.appendChild(ico); emp.appendChild(h2); emp.appendChild(p1);
    var row = document.createElement("div");
    row.className = "cc-empty-row";
    if (locked) {
      var wa = document.createElement("a");
      wa.className = "cc-empty-btn";
      wa.href = "https://wa.me/201558582141?text=" + encodeURIComponent("السلام عليكم، عايز أفتح شهر في كورس " + (gName || "") + " على Englirise.");
      wa.target = "_blank";
      wa.rel = "noopener";
      wa.textContent = "كلّم المستر";
      row.appendChild(wa);
    }
    var back = document.createElement("a");
    back.className = "cc-empty-btn" + (locked ? " ghost" : "");
    back.href = "courses.html";
    back.textContent = "ارجع للكورسات";
    row.appendChild(back);
    emp.appendChild(row);
    return emp;
  }

  async function paintMonths(list, rows) {
    if (list.dataset.ccDone) return;
    /* إعداد الترم لازم يكون معروف قبل رسم الشهور — الكاش بيرجّعه فورًا.
       الملف بيتحمّل من site-text.js بشكل غير متزامن، فبنستناه لو مجاش. */
    if (!window.engTerm) {
      await new Promise(function (res) {
        var t = setTimeout(res, 1800);
        document.addEventListener("termready", function () { clearTimeout(t); res(); }, { once: true });
      });
    }
    if (window.engTerm) { try { await window.engTerm.ready; } catch (e) {} }
    var courseId = rows[0].getAttribute("data-course") || "";
    var tok = token(), uid = userId();
    var host = list.parentNode;
    var cached = readMonthCache(courseId);
    var current = list;
    if (cached && cached.d && cached.d.lessons) {
      /* نسخة محفوظة: كروت حقيقية فورًا، من غير هيكل ولا انتظار. */
      try {
        var early = buildMonthsGrid(list, rows, cached.d);
        list.dataset.ccDone = "1";
        if (host) host.replaceChild(early, list);
        current = early;
        if (list.__dropSkel) list.__dropSkel();
      } catch (e) {}
    }
    /* نداء واحد بيجيب كل حاجة الكروت محتاجاها (بدل ٤ رحلات). الدالة بتشتغل
       بصلاحيات الطالب نفسه، فمفيش أي توسيع صلاحيات. */
    var out = null;
    try {
      if (window.__ccBoard) {
        var res = await withTimeout(window.__ccBoard, 9000);
        var b = res && res.data;
        if (b && b.lessons) {
          out = [
            b.lessons.filter(function (l) { return l.course_id === courseId; }),
            (b.done || []).map(function (id) { return { lesson_id: id }; }),
            (b.months || []).filter(function (m) { return m.course_id === courseId; }),
            (b.full || []).filter(function (id) { return id === courseId; })
          ];
        }
      }
    } catch (e) { out = null; }
    if (!out) out = await Promise.all([
      (uid && tok) ? withTimeout(q("lessons?select=id,unit&published=eq.true&course_id=eq." + courseId, tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(q("lesson_progress?select=lesson_id&user_id=eq." + uid, tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(rpc("my_month_access", { p_course_id: courseId }, tok), 8000) : Promise.resolve(null),
      (uid && tok) ? withTimeout(q("course_access?select=course_id&course_id=eq." + courseId, tok), 8000) : Promise.resolve(null)
    ]);
    var done = {};
    (out[1] || []).forEach(function (p) { done[p.lesson_id] = true; });
    var activeMonths = {};
    (out[2] || []).forEach(function (r) { if (r && r.is_active) activeMonths[Number(r.month_no)] = true; });
    var d = {
      lessons: out[0] || [],
      done: done,
      activeMonths: activeMonths,
      full: !!(out[3] && out[3].length),
      accessKnown: !!(out[2] || out[3]),
      /* القراءة فشلت خالص (مش رجعت بيانات ولا حتى فاضية) */
      failed: !out[0] && !out[1] && !out[2] && !out[3]
    };
    var hadCache = !!(cached && cached.d);
    /* إعداد الترم جزء من المقارنة: لو المستر غيّر الترم لازم الكروت تترسم تاني. */
    var termSig = "";
    try {
      var tG = rows[0].getAttribute("data-grade") || "";
      termSig = (window.engTerm && tG) ? JSON.stringify(window.engTerm.grade(tG)) : "";
    } catch (e) {}
    d.term = termSig;
    if (hadCache && JSON.stringify(cached.d) === JSON.stringify(d)) return;   /* نفس اللي على الشاشة */
    /* الكورس اللي مفيهوش ولا درس منشور: كروت الشهور مضلّلة، فنعرض الحالة
       الفاضية بدلها. لو القراءة نفسها فشلت منعرضهاش (مش معناه إن الكورس فاضي). */
    if (!d.failed && !(d.lessons && d.lessons.length)) {
      var pmGrade = rows[0].getAttribute("data-grade") || "";
      var pmPub = await publishedLessonsForGrade(pmGrade, tok);
      var emp = emptyState(pmGrade, pmPub > 0);
      list.dataset.ccDone = "1";
      try {
        var shownE = document.querySelector(".cc-grid:not(.cc-skel)");
        if (shownE && shownE.parentNode) shownE.parentNode.replaceChild(emp, shownE);
        else if (current && current.parentNode) current.parentNode.replaceChild(emp, current);
        else if (host) host.replaceChild(emp, list);
      } catch (e) {}
      return;
    }
    var grid = buildMonthsGrid(list, rows, d);
    list.dataset.ccDone = "1";
    /* بنحفظ الأول: حتى لو الصفحة أعادت الرسم في النص، النسخة الجديدة بتفضل
       محفوظة للزيارة الجاية. */
    writeMonthCache(courseId, d);
    /* الصفحة بترسم #app أكتر من مرة، فالقايمة الأصلية ممكن تكون اتشالت قبل ما
       القراءة ترد. بندوّر على الكروت المعروضة نفسها ونستبدلها، وإلا نرجع للقايمة. */
    try {
      var shown = document.querySelector(".cc-grid:not(.cc-skel)");
      if (shown && shown.parentNode) shown.parentNode.replaceChild(grid, shown);
      else if (current && current.parentNode) current.parentNode.replaceChild(grid, current);
    } catch (e) {}
  }

  function bold(num, label) {
    var s = document.createElement("span");
    var b = document.createElement("b");
    b.textContent = num;
    s.appendChild(b);
    s.appendChild(document.createTextNode(label));
    return s;
  }

  /* الصفحة بتعيد رسم #app أكتر من مرة (بعد البروفايل، بعد الصلاحيات، وبعد أي
     تحديث حالة)، وكل رسم بيرجّع القايمة الخام. فبنفضل مراقبين ونحوّل أي قايمة
     جديدة لكروت، بدل ما نحولها مرة واحدة وتضيع. */
  /* هيكل ثلاث كروت بنفس مقاسات كارت الشهر */
  function skelGrid(n) {
    var g = document.createElement("div");
    g.className = "cc-grid cc-skel";
    g.setAttribute("aria-hidden", "true");
    for (var i = 0; i < n; i++) {
      var c = document.createElement("div");
      c.className = "cc-skel-card";
      var cov = document.createElement("div"); cov.className = "cc-skel-cover";
      var body = document.createElement("div"); body.className = "cc-skel-body";
      ["cc-skel-line w60", "cc-skel-line w40"].forEach(function (cl) {
        var d = document.createElement("div"); d.className = cl; body.appendChild(d);
      });
      var bar = document.createElement("div"); bar.className = "cc-skel-bar"; body.appendChild(bar);
      var btn = document.createElement("div"); btn.className = "cc-skel-btn"; body.appendChild(btn);
      c.appendChild(cov); c.appendChild(body);
      g.appendChild(c);
    }
    return g;
  }

  var painting = null;
  function tick() {
    var l = document.querySelector(".course-list:not([data-cc-done])");
    if (!l || l === painting) return;
    painting = l;
    /* نخفي الشكل الخام فورًا قبل أي قراءة شبكة، ونرجّعه لو حصل خطأ أو تأخير
       طويل — عشان مايفضلش التاب فاضي لو الشبكة وقعت. */
    l.classList.add("cc-pending");
    var sk = null;
    try {
      /* هيكل بنفس مساحة الكروت بيتحط دايمًا وهو بيرسم: القايمة الخام مستخبية
         (cc-pending)، فمن غير الهيكل كانت الصفحة تفضل فاضية لحد ما الكروت توصل. */
      if (l.parentNode) { sk = skelGrid(3); l.parentNode.insertBefore(sk, l); }
    } catch (e) {}
    function dropSkel() { if (sk && sk.parentNode) sk.parentNode.removeChild(sk); sk = null; }
    /* المسار اللي بيرسم من الكاش بيرجّع الكروت في نفس اللحظة: بيقفل الهيكل
       فورًا بدل ما يستنى الشبكة. */
    l.__dropSkel = dropSkel;
    var reveal = setTimeout(function () { dropSkel(); l.classList.remove("cc-pending"); }, 12000);
    paint(l).then(function () {
      clearTimeout(reveal);
      dropSkel();
      /* شبكة أمان: لو القايمة الخام فضلت معروضة لأي سبب، منسيبهاش مخفية. */
      l.classList.remove("cc-pending");
      if (painting === l) painting = null;
    }, function () {
      clearTimeout(reveal);
      dropSkel();
      l.classList.remove("cc-pending");
      if (painting === l) painting = null;
    });
  }
  function boot() {
    injectCss();
    /* الصفحة بتنادي tick في نفس فريم الرسم (__engAfterRender) عشان الهيكل يتحط
       قبل ما المتصفح يرسم، مش بعدها. */
    window.__ccTick = tick;
    tick();
    try {
      new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    var n = 0;
    var iv = setInterval(function () { tick(); if (++n > 90) clearInterval(iv); }, 1000);
    window.addEventListener("hashchange", function () { setTimeout(tick, 300); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
