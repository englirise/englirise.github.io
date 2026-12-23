/* Englirise: التحكم في ظهور الترم الأول/التاني.
   المستر بيفتح الترم اللي هو فيه ويقفل اللي خلص، من غير ما يشيل حاجة ولا
   يكسر كروت الشهور أو الاشتراكات: الوحدات بتتقسم ترمين (1-6 = الترم الأول،
   7-12 = الترم التاني)، والظاهر لكل صف بيتحدد من لوحة التحكم.

   التخزين: مفتاح واحد في site_images اسمه terms.config — قراءته متاحة للزوار
   وكتابته للأدمن بس، زي باقي إعدادات الموقع. القيمة JSON:
   {"grades":{"grade12":{"visible":0|1|2,"units":{"5":2},"note":""}}}
   visible = 0 يعني الترمين ظاهرين (الوضع الافتراضي)، ووحدات مش مكتوبة في
   units بتاخد ترمها من رقمها (1-6 أول، 7-12 تاني).

   الملف ده بيعمل حاجتين: بيوفّر واجهة واحدة (window.engTerm) لأي صفحة تسأل
   «الوحدة دي ظاهرة؟»، وبيظبّط كروت الشهور في صفحة الكورس بعد ما تترسم (الصفحة
   نفسها كبيرة ومش بنلمسها، فالتظبيط هنا على الـDOM). */
(function () {
  "use strict";
  if (window.engTerm) return;

  var B = "https://muylazfwejossqxfxgis.supabase.co";
  var K = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var ROW_KEY = "terms.config";
  var CACHE = "engTermCfg.v1";
  var MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
  var TERM_NAME = { 1: "الترم الأول", 2: "الترم الثاني" };
  var TERM_SHORT = { 1: "الترم الأول", 2: "الترم التاني" };
  var WA = "https://wa.me/201558582141";

  var cfg = { grades: {} };
  var loadedFrom = "";

  function normGrade(g) {
    g = String(g || "").trim().toLowerCase();
    if (/^\d{1,2}$/.test(g)) return "grade" + g;
    return g;
  }

  function gradeCfg(g) {
    var raw = (cfg && cfg.grades && cfg.grades[normGrade(g)]) || null;
    var out = { visible: 0, units: {}, note: "" };
    if (raw) {
      out.visible = Number(raw.visible) || 0;
      out.units = raw.units && typeof raw.units === "object" ? raw.units : {};
      out.note = String(raw.note || "");
    }
    return out;
  }

  function unitTerm(g, u) {
    u = Number(u) || 0;
    if (!u) return 0;
    var c = gradeCfg(g);
    var ov = c.units ? c.units[u] : null;
    if (ov === 1 || ov === 2 || ov === "1" || ov === "2") return Number(ov);
    return u >= 7 ? 2 : 1;
  }

  function unitVisible(g, u) {
    u = Number(u) || 0;
    if (!u) return true;
    var c = gradeCfg(g);
    if (!c.visible) return true;
    return unitTerm(g, u) === c.visible;
  }

  /* الشهر بياخد ترم وحدته الأولى؛ لو وحداته في ترمين مختلفين (تعديل يدوي) بيظهر
     مع الترم الأول وبيفضل يعرض وحدات الترم الظاهر بس. */
  function monthTerm(g, m) {
    m = Number(m) || 0;
    if (!m) return 0;
    return unitTerm(g, m * 2 - 1);
  }

  function monthVisible(g, m) {
    m = Number(m) || 0;
    if (!m) return true;
    var c = gradeCfg(g);
    if (!c.visible) return true;
    return unitTerm(g, m * 2 - 1) === c.visible || unitTerm(g, m * 2) === c.visible;
  }

  function monthLabel(m) {
    m = Number(m) || 0;
    return MONTHS[(m - 1) % 3] || ("الشهر " + m);
  }

  function pageGrade() {
    var g = "";
    try { g = new URLSearchParams(location.search).get("grade") || ""; } catch (e) { g = ""; }
    if (!g && window.profile && window.profile.grade) g = window.profile.grade;
    if (!g) {
      var el = document.querySelector("[data-grade]");
      if (el) g = el.getAttribute("data-grade") || "";
    }
    return normGrade(g);
  }

  function isAdmin() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    return !!(P && P.isAdmin && P.isAdmin());
  }

  /* ---------- التخزين ---------- */
  function readCache() {
    try {
      var s = localStorage.getItem(CACHE);
      if (!s) return null;
      var o = JSON.parse(s);
      return o && o.d && o.d.grades ? o.d : null;
    } catch (e) { return null; }
  }
  function writeCache(d) {
    try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), d: d })); } catch (e) {}
  }
  function clearCache() {
    try { localStorage.removeItem(CACHE); } catch (e) {}
  }

  var readyDone = false;
  var readyResolve = null;
  var ready = new Promise(function (r) { readyResolve = r; });
  function markReady(how) {
    loadedFrom = how || loadedFrom;
    if (readyDone) return;
    readyDone = true;
    try { readyResolve(); } catch (e) {}
  }

  function paint() {
    try { style(); } catch (e) {}
    try { applyCourseMonths(); } catch (e) {}
    try { applyMonthPage(); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent("termready", { detail: cfg })); } catch (e) {}
  }

  function load() {
    /* معاينة محلية: أي صفحة بتحط window.__termPreview بتاخد الإعداد منه بدل الشبكة. */
    if (window.__termPreview && window.__termPreview.grades) {
      cfg = window.__termPreview;
      paint();
      markReady("preview");
      return;
    }
    var cached = readCache();
    if (cached) { cfg = cached; paint(); markReady("cache"); }
    var url = B + "/rest/v1/site_images?select=key,url&key=eq." + encodeURIComponent(ROW_KEY);
    fetch(url, { headers: { apikey: K, Authorization: "Bearer " + K }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        var raw = rows && rows[0] ? rows[0].url : "";
        var d = null;
        if (raw) { try { d = JSON.parse(raw); } catch (e) { d = null; } }
        if (d && d.grades) { cfg = d; writeCache(d); } else if (!cached) { cfg = { grades: {} }; }
        paint();
        markReady("net");
      })
      .catch(function () { paint(); markReady("fail"); });
  }

  /* ---------- الشكل ---------- */
  var CSS = [
    ".tg-off{display:none!important}",
    ".tg-term-h{display:flex;align-items:center;gap:10px;max-width:960px;margin:22px auto 12px;padding:0 2px}",
    ".tg-term-h b{font-size:1rem;font-weight:800;color:var(--text,#0B2230);white-space:nowrap}",
    ".tg-term-h span{font-size:.78rem;color:var(--muted,#5B7183);white-space:nowrap}",
    ".tg-term-h i{flex:1 1 auto;height:1px;background:var(--line,#D7E5EE);display:block}",
    ":root[data-theme='light'] .tg-term-h b{color:#0B2230}",
    ".tg-empty{max-width:960px;margin:8px auto 18px;padding:22px 20px;border-radius:20px;border:1px dashed var(--line,#D7E5EE);background:var(--surface,#fff);text-align:center}",
    ".tg-empty .tg-e-ico{font-size:1.6rem;line-height:1}",
    ".tg-empty h3{margin:10px 0 6px;font-size:1.06rem;font-weight:800;color:var(--text,#0B2230)}",
    ".tg-empty p{margin:0 auto;max-width:46ch;font-size:.88rem;line-height:1.7;color:var(--muted,#5B7183)}",
    ".tg-empty a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;margin-top:14px;padding:0 18px;border-radius:12px;background:var(--accent,#12C8DC);color:#04121C;font-weight:800;text-decoration:none;font-size:.9rem}",
    ".tg-admin{max-width:960px;margin:10px auto 0;display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 12px;border-radius:12px;border:1px solid rgba(224,160,48,.4);background:rgba(224,160,48,.12);color:#E0A030;font-size:.8rem;font-weight:700}",
    ".tg-admin a{margin-inline-start:auto;color:inherit;text-decoration:underline}",
    ".tg-grid-h{grid-column:1/-1;display:flex;align-items:center;gap:10px;margin:6px 0 0}",
    ".tg-grid-h b{font-size:.95rem;font-weight:800;color:var(--text,#0B2230);white-space:nowrap}",
    ".tg-grid-h span{font-size:.76rem;color:var(--muted,#5B7183);white-space:nowrap}",
    ".tg-grid-h i{flex:1 1 auto;height:1px;background:var(--line,#D7E5EE)}",
    ".tg-grid-empty{grid-column:1/-1;padding:22px 18px;border-radius:18px;border:1px dashed var(--line,#D7E5EE);background:var(--surface,#fff);text-align:center}",
    ".tg-grid-empty h3{margin:0 0 6px;font-size:1rem;font-weight:800}",
    ".tg-grid-empty p{margin:0;font-size:.85rem;color:var(--muted,#5B7183);line-height:1.7}",
    ".tg-grid-empty a{display:inline-flex;margin-top:12px;min-height:42px;align-items:center;padding:0 16px;border-radius:11px;background:var(--accent,#12C8DC);color:#04121C;font-weight:800;text-decoration:none;font-size:.86rem}"
  ].join("");

  function style() {
    if (document.getElementById("tg-css")) return;
    var s = document.createElement("style");
    s.id = "tg-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ---------- صفحة الكورس (كروت الشهور جوه تاب الوحدات) ---------- */
  function emptyPanel(grade) {
    var c = gradeCfg(grade);
    var t = c.visible ? TERM_SHORT[c.visible] : "";
    var box = document.createElement("div");
    box.className = "tg-empty";
    box.innerHTML =
      '<div class="tg-e-ico" aria-hidden="true">📚</div>' +
      "<h3>محتوى " + (t || "الترم") + " لسه بينزل</h3>" +
      "<p>أول ما الدروس تتنزّل هتلاقيها هنا على طول. لو محتاج حاجة من الترم اللي فات، كلّم مستر كريم.</p>" +
      '<a href="' + WA + '" target="_blank" rel="noopener noreferrer">كلّم مستر كريم</a>';
    return box;
  }

  function adminBar(grade) {
    var c = gradeCfg(grade);
    var bar = document.createElement("div");
    bar.className = "tg-admin";
    bar.setAttribute("data-tg-admin", "1");
    bar.innerHTML = "معاينة الأدمن — الظاهر للطلاب: " +
      (c.visible ? TERM_SHORT[c.visible] : "الترمين") +
      ' <a href="admin.html#terms">غيّر من لوحة التحكم</a>';
    return bar;
  }

  function recountSummary(wrap) {
    var nums = wrap.querySelector(".cu-sum-nums");
    if (!nums) return;
    var total = 0, done = 0, files = 0, quizzes = 0;
    Array.prototype.forEach.call(wrap.querySelectorAll(".cu-unit"), function (u) {
      if (u.classList.contains("tg-off")) return;
      var m = u.querySelector(".cu-umeta b");
      if (m) {
        var parts = String(m.textContent || "").split("/");
        if (parts.length === 2) {
          done += Number(parts[0]) || 0;
          total += Number(parts[1]) || 0;
        }
      }
      Array.prototype.forEach.call(u.querySelectorAll(".cu-item"), function (it) {
        if (it.querySelector(".cu-kind.k-notes")) files += 1;
        if (it.querySelector(".cu-kind.k-exam")) quizzes += 1;
      });
    });
    var cells = nums.children;
    function setCell(i, n, label) {
      var cell = cells[i];
      if (!cell) return;
      var b = cell.querySelector("b");
      if (!b) { cell.innerHTML = "<b></b> " + label; b = cell.querySelector("b"); }
      if (b) b.textContent = String(n);
      cell.style.display = n ? "" : "none";
    }
    setCell(0, total, "درس");
    setCell(1, files, "ملف");
    setCell(2, quizzes, "تدريب");
    var pct = total ? Math.round(done * 100 / total) : 0;
    var bar = wrap.querySelector(".cu-sum-bar i");
    if (bar) bar.style.width = pct + "%";
    var pctEl = wrap.querySelector(".cu-sum-pct");
    if (pctEl) pctEl.textContent = done + "/" + total;
  }

  function applyCourseMonths() {
    var wrap = document.querySelector(".cu-wrap");
    if (!wrap) return;
    var months = Array.prototype.slice.call(wrap.querySelectorAll(".cu-month[data-cu-month]"));
    if (!months.length) return;
    var grade = pageGrade();
    if (!grade || !/^grade/.test(grade)) return;

    var hiddenAny = false;
    var firstOfTerm = {};

    months.forEach(function (card) {
      var m = Number(card.getAttribute("data-cu-month")) || 0;
      var units = String(card.getAttribute("data-eg-units") || "").split(",").map(Number).filter(Boolean);
      var vis = units.filter(function (u) { return unitVisible(grade, u); });
      var t = monthTerm(grade, m);

      if (!vis.length) {
        card.classList.add("tg-off");
        hiddenAny = true;
        return;
      }
      card.classList.remove("tg-off");
      if (!firstOfTerm[t]) firstOfTerm[t] = card;

      var title = card.querySelector(".cu-mtitle");
      if (title) title.textContent = TERM_SHORT[t] + " · " + monthLabel(m);

      var mu = card.querySelector(".cu-munits");
      if (mu) {
        if (vis.length === 1) mu.textContent = "الوحدة " + vis[0];
        else if (vis.length === 2) mu.textContent = "الوحدتان " + vis[0] + " و" + vis[1];
      }

      Array.prototype.forEach.call(card.querySelectorAll(".cu-unit[data-cu-unit]"), function (u) {
        var un = Number(u.getAttribute("data-cu-unit")) || 0;
        if (un && !unitVisible(grade, un)) u.classList.add("tg-off");
        else u.classList.remove("tg-off");
      });
    });

    /* عناوين الترمين فوق كروت الشهور */
    Array.prototype.forEach.call(wrap.querySelectorAll(".tg-term-h"), function (h) { h.remove(); });
    Object.keys(firstOfTerm).sort().forEach(function (t) {
      var card = firstOfTerm[t];
      var count = months.filter(function (c) {
        return !c.classList.contains("tg-off") && monthTerm(grade, Number(c.getAttribute("data-cu-month"))) === Number(t);
      }).length;
      var h = document.createElement("div");
      h.className = "tg-term-h";
      h.innerHTML = "<b>" + TERM_SHORT[t] + "</b><span>" + count + " شهور</span><i></i>";
      if (card.parentNode) card.parentNode.insertBefore(h, card);
    });

    /* لو الترم الظاهر مفيهوش أي شهر */
    var empty = wrap.querySelector(".tg-empty");
    var shown = months.filter(function (c) { return !c.classList.contains("tg-off"); }).length;
    if (!shown) {
      if (!empty) {
        var ref = wrap.querySelector(".cu-sum");
        var panel = emptyPanel(grade);
        if (ref && ref.parentNode) ref.parentNode.insertBefore(panel, ref.nextSibling);
        else wrap.appendChild(panel);
      }
    } else if (empty) {
      empty.remove();
    }

    /* سطر الأدمن */
    var bar = wrap.querySelector("[data-tg-admin]");
    if (isAdmin() && gradeCfg(grade).visible) {
      if (!bar) {
        var top = wrap.querySelector(".cu-sum");
        var nb = adminBar(grade);
        if (top && top.parentNode) top.parentNode.insertBefore(nb, top);
        else wrap.insertBefore(nb, wrap.firstChild);
      }
    } else if (bar) {
      bar.remove();
    }

    if (hiddenAny) recountSummary(wrap);
  }

  /* ---------- صفحة الشهر (month.html) ---------- */
  function applyMonthPage() {
    if (!/month\.html$/.test(location.pathname)) return;
    var q;
    try { q = new URLSearchParams(location.search); } catch (e) { return; }
    var grade = normGrade(q.get("grade") || "");
    var month = Number(q.get("month")) || 0;
    if (!grade || !month) return;
    if (monthVisible(grade, month)) {
      var old = document.querySelector(".tg-month-off");
      if (old) old.remove();
      return;
    }
    if (document.querySelector(".tg-month-off")) return;
    var host = document.querySelector(".mp");
    if (!host) return;
    var box = emptyPanel(grade);
    box.classList.add("tg-month-off");
    box.style.marginTop = "18px";
    var list = document.getElementById("mp-list");
    var examSec = document.getElementById("mp-exam-sec");
    if (list) list.classList.add("tg-off");
    if (examSec) examSec.classList.add("tg-off");
    var cont = document.getElementById("mp-continue");
    if (cont) cont.classList.add("tg-off");
    var sec = document.querySelector(".mp-sec:not(#mp-exam-sec)");
    if (sec) sec.classList.add("tg-off");
    if (list && list.parentNode) list.parentNode.insertBefore(box, list);
    else host.appendChild(box);
    var title = document.getElementById("mp-title");
    if (title) title.textContent = TERM_SHORT[gradeCfg(grade).visible] + " هو الظاهر دلوقتي";
  }

  /* ---------- متابعة إعادة الرسم ---------- */
  function watch() {
    if (!document.body || !window.MutationObserver) return;
    var timer = null;
    var mo = new MutationObserver(function (muts) {
      var hit = false;
      for (var i = 0; i < muts.length && !hit; i++) {
        var t = muts[i].target;
        if (!t || !t.closest) continue;
        if (t.closest(".cu-wrap") || (t.nodeType === 1 && t.classList && (t.classList.contains("cu-month") || t.classList.contains("cc-grid")))) hit = true;
      }
      if (!hit) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { try { applyCourseMonths(); } catch (e) {} }, 120);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  window.engTerm = {
    ready: ready,
    loaded: function () { return readyDone; },
    from: function () { return loadedFrom; },
    raw: function () { return cfg; },
    grade: gradeCfg,
    unitTerm: unitTerm,
    unitVisible: unitVisible,
    monthTerm: monthTerm,
    monthVisible: monthVisible,
    monthLabel: monthLabel,
    termName: function (t) { return TERM_SHORT[Number(t)] || ""; },
    rowKey: ROW_KEY,
    cacheKey: CACHE,
    apply: paint,
    refresh: function () { clearCache(); loadedFrom = ""; readyDone = false; load(); },
    pageGrade: pageGrade
  };

  load();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { paint(); watch(); });
  } else {
    paint();
    watch();
  }
  window.addEventListener("load", function () { paint(); });
})();
