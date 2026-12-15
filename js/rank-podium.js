/* Englirise: تاب «الترتيب» — قايمة مرتبة بسيطة.
   بياخد الصفوف اللي renderRankPane رسمها ويعيد تنسيقها كقايمة واحدة واضحة:
   رقم المركز، الحرف الأول، الاسم الأول، النقاط. مفيش منصة تتويج ومفيش حد أدنى
   لعدد الطلاب: طالب واحد يظهر، وعشرة يظهروا. ولو مفيش صفوف خالص (طالب جديد
   عنده صفر نقاط) بنعرض صفّه هو في الآخر عشان التاب ما يبقاش فاضي.
   مفيش أي رقم بيتحسب هنا: النقاط والمراكز كلها من grade_points_board / my_points_balance. */
(function () {
  "use strict";
  if (window.__rankPodium) return;
  window.__rankPodium = true;

  var SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  var SUPABASE_ANON = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  var CSS = [
    ".rk-wrap{margin:6px 0 14px}",
    ".rk-list{list-style:none;margin:0;padding:0;display:grid;gap:8px}",
    ".rk-row{display:flex;align-items:center;gap:12px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 14px}",
    ".rk-row.top{border-color:rgba(242,184,75,.55);background:linear-gradient(90deg,rgba(242,184,75,.10),rgba(12,24,38,.9))}",
    ".rk-n{flex:none;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:.85rem;background:rgba(255,255,255,.05);border:1px solid var(--line);color:var(--muted)}",
    ".rk-row.top .rk-n{background:var(--accent);border-color:var(--accent);color:#0A1622}",
    ".rk-av{flex:none;width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:700;color:var(--accent);background:linear-gradient(160deg,rgba(242,184,75,.28),rgba(242,184,75,.05));border:1px solid var(--accent)}",
    ".rk-nm{flex:1 1 auto;min-width:0;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".rk-pt{flex:none;font-weight:700;color:var(--text);font-size:.9rem}",
    ".rk-pt span{color:var(--muted);font-weight:500;font-size:.78rem}",
    ".rk-me{background:rgba(18,200,220,.10);border-color:rgba(18,200,220,.45)}",
    ".rk-gap{margin:12px 0 0;font-size:.85rem;color:var(--muted)}",
    ".rk-mine{margin:14px 0 0;border:1px solid var(--line);border-radius:16px;padding:14px 16px;background:var(--surface)}",
    ".rk-mine-h{font-size:.78rem;color:var(--muted);margin:0 0 6px}",
    ".rk-mine-b{font-weight:800;color:var(--accent);font-size:1rem}",
    ".rk-mine-s{font-size:.85rem;color:var(--muted);margin-top:4px}",
    ".rk-empty-cta{display:inline-flex;margin-top:12px;padding:9px 18px;border-radius:12px;background:var(--accent);color:#0A1622;font-weight:700;font-size:.9rem;text-decoration:none}"
  ].join("");

  function injectCss() {
    if (document.getElementById("rk-css")) return;
    var s = document.createElement("style");
    s.id = "rk-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function token() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      return raw ? (JSON.parse(raw).access_token || null) : null;
    } catch (e) { return null; }
  }

  function txt(n) { try { return Number(n || 0).toLocaleString("ar-EG"); } catch (e) { return String(n || 0); } }

  function rowEl(rank, name, points, isMe) {
    var li = document.createElement("li");
    li.className = "rk-row" + (rank && rank <= 3 ? " top" : "") + (isMe ? " rk-me" : "");
    var n = document.createElement("span"); n.className = "rk-n"; n.textContent = rank ? txt(rank) : "—";
    var av = document.createElement("span"); av.className = "rk-av"; av.textContent = (String(name || "E").trim().charAt(0) || "E");
    var nm = document.createElement("span"); nm.className = "rk-nm"; nm.textContent = name || "طالب";
    var pt = document.createElement("span"); pt.className = "rk-pt"; pt.textContent = txt(points);
    var unit = document.createElement("span"); unit.textContent = " نقطة"; pt.appendChild(unit);
    li.appendChild(n); li.appendChild(av); li.appendChild(nm); li.appendChild(pt);
    return li;
  }

  /* الحالة الفاضية: مفيش أي صف. بنعرض صفّ الطالب نفسه بصفر نقطة من الدالة. */
  function emptyRow(dyn) {
    var wrap = document.createElement("div");
    wrap.className = "rk-wrap";
    var list = document.createElement("ol");
    list.className = "rk-list";
    wrap.appendChild(list);
    var note = document.createElement("p");
    note.className = "rk-gap";
    note.textContent = "لسه محتاج أول نقطة تدخل الترتيب. درس واحد بيفتح الباب.";
    wrap.appendChild(note);
    var a = document.createElement("a");
    a.className = "rk-empty-cta";
    a.textContent = "ابدأ أول درس";
    a.href = location.hash.indexOf("#c-") === 0 ? location.hash : "course.html";
    wrap.appendChild(a);
    dyn.replaceChildren(wrap);
    return list;
  }

  function transform(pane) {
    try {
      var dyn = pane.querySelector(".pane-dyn") || pane;
      if (dyn.querySelector(".rk-wrap")) return;
      var list = dyn.querySelector("ol.rank-list");
      var rows = list ? [].slice.call(list.querySelectorAll("li.rank-row")) : [];
      if (!rows.length) {
        var emptyEl = dyn.querySelector(".pane-empty");
        if (!emptyEl) return;
        var el = emptyRow(dyn);
        paintMe(el);
        return;
      }
      var out = document.createElement("div");
      out.className = "rk-wrap";
      var ol = document.createElement("ol");
      ol.className = "rk-list";
      rows.forEach(function (r) {
        var rank = parseInt((r.querySelector(".rank-n") || {}).textContent, 10) || null;
        var name = ((r.querySelector("strong") || {}).textContent || "").trim();
        var ptsText = ((r.querySelector(".rank-pts") || {}).textContent || "").replace(/[^\d٠-٩]/g, "");
        var pts = ptsText.replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); });
        ol.appendChild(rowEl(rank, name, pts, false));
      });
      out.appendChild(ol);
      /* كارت «موقعك في السباق» زي مور انجليش: ترتيبك، رصيدك، وفاضلك كام. */
      var gap = dyn.querySelector(".rank-gap");
      if (gap) {
        var mine = document.createElement("div");
        mine.className = "rk-mine";
        var h = document.createElement("div"); h.className = "rk-mine-h"; h.textContent = "موقعك في السباق";
        mine.appendChild(h);
        var gb = gap.querySelector("b"); var gs = gap.querySelector("span");
        if (gb) { var b1 = document.createElement("div"); b1.className = "rk-mine-b"; b1.textContent = gb.textContent.trim(); mine.appendChild(b1); }
        if (gs) { var b2 = document.createElement("div"); b2.className = "rk-mine-s"; b2.textContent = gs.textContent.trim(); mine.appendChild(b2); }
        out.appendChild(mine);
      }
      dyn.replaceChildren(out);
    } catch (e) { /* سيب التاب زي ما هو */ }
  }

  /* لو مفيش صفوف خالص، بنجيب رصيد الطالب نفسه من الدالة ونحطه في القايمة. */
  function paintMe(list) {
    var tok = token();
    if (!tok) return;
    fetch(SUPABASE_URL + "/rest/v1/rpc/my_points_balance", {
      method: "POST",
      headers: { apikey: SUPABASE_ANON, Authorization: "Bearer " + tok, "content-type": "application/json" },
      body: "{}"
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (b) {
      var pts = b && b.available != null ? b.available : 0;
      list.appendChild(rowEl(null, "إنت", pts, true));
    }).catch(function () {});
  }

  function boot() {
    injectCss();
    var pane = document.getElementById("pane-rank");
    if (pane) transform(pane);
    var obs = new MutationObserver(function () {
      var p = document.getElementById("pane-rank");
      if (p) transform(p);
    });
    obs.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
