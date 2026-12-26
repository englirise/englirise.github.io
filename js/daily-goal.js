/* حلقة الهدف اليومي + السلسلة (streak) في أول صفحة الكورس.
   بتحسب نقاط خبرة النهاردة من نفس مصادر layers.js (درس ١٠ · امتحان ٢٠ + بونص الدرجة ·
   إملاء ٥ · كل ٥ دقايق مذاكرة نقطة)، والسلسلة من الأيام اللي فيها نشاط، مع احتساب
   يوم التجميد لو مستخدم. بتقرا بصلاحية الطالب نفسه (RLS) ومفيش أي كتابة. */
(function () {
  "use strict";
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var GOAL = window.ENGL_DAILY_GOAL || 30;
  var CSS_ID = "dg-strip-style";

  function token() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return s && s.access_token ? s.access_token : null;
    } catch (e) { return null; }
  }
  function dayKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function arNum(n) { return String(n).replace(/[0-9]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩"[Number(d)]; }); }

  function styles() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement("style");
    st.id = CSS_ID;
    st.textContent = [
      ".dg-strip{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin:6px 0 18px;padding:12px 16px;border:1px solid var(--edge);border-radius:16px;background:var(--panel)}",
      ".dg-ring{position:relative;flex:0 0 auto;width:62px;height:62px}",
      ".dg-ring svg{transform:rotate(-90deg);display:block}",
      ".dg-ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:12px;font-weight:800;line-height:1;color:var(--ink)}",
      ".dg-copy{display:grid;gap:3px;min-width:0}",
      ".dg-copy strong{font-size:14px;color:var(--ink)}",
      ".dg-copy span{font-size:12px;color:var(--muted)}",
      ".dg-flame{display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;background:rgba(255,138,0,.12);border:1px solid rgba(255,138,0,.35);font-weight:800;font-size:13px;color:var(--ink)}",
      ".dg-flame.off{background:rgba(140,160,180,.12);border-color:var(--edge);font-weight:600;color:var(--muted)}",
      ".dg-freeze{padding:7px 12px;border-radius:999px;border:1px solid var(--edge);background:transparent;font-size:12px;font-weight:700;color:var(--muted)}",
      ".dg-freeze.on{color:var(--cyan);border-color:rgba(18,200,220,.45)}",
      "@media(max-width:600px){.dg-strip{gap:10px;padding:10px 12px}.dg-ring{width:54px;height:54px}.dg-flame,.dg-freeze{font-size:11.5px;padding:6px 10px}}"
    ].join("");
    document.head.appendChild(st);
  }

  function ring(pct, label) {
    var size = 62, stroke = 7, r = (size - stroke) / 2, c = 2 * Math.PI * r;
    var wrap = el("div", "dg-ring");
    wrap.innerHTML = '<svg width="' + size + '" height="' + size + '" aria-hidden="true">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="rgba(140,160,180,.28)" stroke-width="' + stroke + '"></circle>' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="var(--cyan)" stroke-width="' + stroke +
      '" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - Math.max(0, Math.min(1, pct)))).toFixed(1) + '"></circle>' +
      "</svg>";
    wrap.appendChild(el("b", "", label));
    return wrap;
  }

  function fetchRows(path, hdr) {
    return fetch(URL + "/rest/v1/" + path, { headers: hdr })
      .then(function (r) { return r.ok ? r.json() : []; })
      .catch(function () { return []; });
  }

  window.EngDailyGoal = function () {
    var tok = token();
    if (!tok) return null;
    styles();
    var strip = el("section", "dg-strip");
    strip.setAttribute("aria-label", "هدف النهاردة والسلسلة");
    var hdr = { apikey: KEY, Authorization: "Bearer " + tok };
    var today = new Date();
    var todayKey = dayKey(today);

    Promise.all([
      fetchRows("lesson_progress?select=completed_at&limit=4000", hdr),
      fetchRows("exam_results?select=score,total,created_at&limit=4000", hdr),
      fetchRows("study_sessions?select=created_at,minutes&limit=6000", hdr),
      fetchRows("lesson_dictation_results?select=created_at&limit=2000", hdr),
      fetchRows("streak_freezes?select=day&limit=120", hdr)
    ]).then(function (res) {
      var prog = res[0] || [], ex = res[1] || [], st = res[2] || [], dict = res[3] || [], fr = res[4] || [];
      var days = {}, xpToday = 0;
      function note(ts) {
        if (!ts) return;
        var d = new Date(ts);
        if (isNaN(d.getTime())) return;
        var k = dayKey(d);
        days[k] = 1;
        return k === todayKey;
      }
      prog.forEach(function (x) { if (note(x.completed_at)) xpToday += 10; });
      ex.forEach(function (x) {
        if (note(x.created_at)) {
          xpToday += 20;
          if (x.total) xpToday += Math.round(Number(x.score || 0) * 30 / Number(x.total));
        }
      });
      st.forEach(function (x) {
        if (note(x.created_at)) xpToday += Math.floor(Number(x.minutes || 0) / 5);
      });
      dict.forEach(function (x) { if (note(x.created_at)) xpToday += 5; });

      var frozen = {};
      (fr || []).forEach(function (x) { if (x && x.day) frozen[String(x.day).slice(0, 10)] = 1; });

      /* السلسلة: من النهاردة (أو امبارح لو النهاردة لسه فاضي) لورا، والتجميد بيغطي اليوم. */
      var cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0, 0);
      if (!days[dayKey(cursor)]) cursor.setDate(cursor.getDate() - 1);
      var streak = 0, guard = 0;
      while (guard++ < 400) {
        var k = dayKey(cursor);
        if (days[k] || frozen[k]) { streak++; cursor.setDate(cursor.getDate() - 1); }
        else break;
      }

      var pct = Math.max(0, Math.min(1, xpToday / GOAL));
      strip.appendChild(ring(pct, arNum(Math.min(xpToday, GOAL)) + "/" + arNum(GOAL)));
      var copy = el("div", "dg-copy");
      copy.appendChild(el("strong", "", xpToday >= GOAL ? "خلصت هدف النهاردة 🎉" : "هدف النهاردة: " + arNum(GOAL) + " نقطة خبرة"));
      copy.appendChild(el("span", "", xpToday >= GOAL
        ? "معاك " + arNum(xpToday) + " نقطة النهاردة. أي زيادة بتحسب برضه."
        : "فاضل " + arNum(Math.max(0, GOAL - xpToday)) + " نقطة — درس واحد بـ١٠، امتحان بـ٢٠."));
      strip.appendChild(copy);

      var flame = el("div", "dg-flame" + (streak ? "" : " off"));
      flame.appendChild(el("span", "", "🔥"));
      flame.appendChild(el("span", "", streak ? arNum(streak) + " يوم متتالي" : "ابدأ سلسلتك"));
      strip.appendChild(flame);

      var usedThisWeek = false;
      (fr || []).forEach(function (x) {
        if (!x || !x.day) return;
        var d = new Date(String(x.day).slice(0, 10) + "T12:00:00");
        var diff = (today - d) / 86400000;
        if (diff >= 0 && diff < 7) usedThisWeek = true;
      });
      strip.appendChild(el("span", "dg-freeze" + (usedThisWeek ? "" : " on"),
        usedThisWeek ? "تجميد الأسبوع مستخدم" : "تجميد متاح (مرة/أسبوع)"));
    }).catch(function () {
      strip.textContent = "";
    });
    return strip;
  };
})();
