/* Englirise: منصة التتويج في تاب «الترتيب».
   عرض بس: بيقرا الصفوف اللي renderRankPane رسمها (رقم الترتيب، الاسم الأول، النقاط)
   ويعيد ترتيبها كمنصة تتويج لأول 3 + قايمة الباقي. مفيش أي قراءة جديدة من السيرفر،
   ومفيش أي رقم بيتحسب هنا: كل الأرقام جاية من grade_points_board زي ما هي.
   لو الصفوف أقل من 3 أو حصل أي خطأ، بيسيب التاب زي ما هو. */
(function () {
  "use strict";
  if (window.__rankPodium) return;
  window.__rankPodium = true;

  var CSS = [
    ".rp-podium{display:grid;grid-template-columns:1fr 1.12fr 1fr;gap:10px;align-items:end;margin:6px 0 16px}",
    ".rp-slot{position:relative;border:1px solid var(--line);border-radius:18px;padding:16px 10px 14px;text-align:center;background:var(--surface)}",
    ".rp-slot .rp-av{width:54px;height:54px;border-radius:50%;display:grid;place-items:center;margin:0 auto 8px;font-weight:700;font-size:1.15rem;color:var(--accent);background:linear-gradient(160deg,rgba(242,184,75,.3),rgba(242,184,75,.06));border:1px solid var(--accent)}",
    ".rp-slot .rp-nm{display:block;font-weight:700;font-size:.95rem;margin:0 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    ".rp-slot .rp-pt{font-size:.85rem;color:var(--muted)}",
    ".rp-slot .rp-bd{display:inline-block;font-size:.72rem;font-weight:600;border-radius:99px;padding:2px 10px;margin:0 0 8px;border:1px solid var(--line);color:var(--muted)}",
    ".rp-1{border-color:var(--accent);background:linear-gradient(180deg,rgba(242,184,75,.14),rgba(12,24,38,.9));padding-top:24px}",
    ".rp-1 .rp-bd{color:#0A1622;background:var(--accent);border-color:var(--accent)}",
    ".rp-1 .rp-av{width:64px;height:64px;font-size:1.35rem}",
    ".rp-1 .rp-crown{position:absolute;top:-13px;inset-inline:0;text-align:center;font-size:1.2rem;line-height:1}",
    ".rp-2 .rp-bd,.rp-3 .rp-bd{background:rgba(255,255,255,.04)}",
    "@media(max-width:520px){.rp-podium{grid-template-columns:1fr 1fr;grid-template-areas:'one one' 'two three';align-items:stretch}.rp-1{grid-area:one}.rp-2{grid-area:two}.rp-3{grid-area:three}}",
    ".rp-more{font-size:.8rem;color:var(--muted);margin:0 0 8px}"
  ].join("");

  function injectCss() {
    if (document.getElementById("rp-css")) return;
    var s = document.createElement("style");
    s.id = "rp-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function slot(row, rank, label) {
    var name = (row.querySelector("strong") || {}).textContent || "طالب";
    var pts = (row.querySelector(".rank-pts") || {}).textContent || "";
    var el = document.createElement("div");
    el.className = "rp-slot rp-" + rank;
    if (rank === 1) {
      var c = document.createElement("span");
      c.className = "rp-crown";
      c.textContent = "👑";
      el.appendChild(c);
    }
    var bd = document.createElement("span");
    bd.className = "rp-bd";
    bd.textContent = label;
    el.appendChild(bd);
    var av = document.createElement("div");
    av.className = "rp-av";
    av.textContent = (name.trim().charAt(0) || "E");
    el.appendChild(av);
    var nm = document.createElement("b");
    nm.className = "rp-nm";
    nm.textContent = name.trim();
    el.appendChild(nm);
    var pt = document.createElement("span");
    pt.className = "rp-pt";
    pt.textContent = pts.trim();
    el.appendChild(pt);
    return el;
  }

  /* الحالة الفاضية: بدل سطر واحد باهت، بلوك واضح بيقول للطالب يعمل إيه.
     بيشتغل مرة واحدة على نفس المحتوى اللي renderRankPane رسمه. */
  var EMPTY_CSS = [
    ".rp-empty{text-align:center;padding:26px 18px;border:1px dashed var(--line);border-radius:18px;background:var(--surface)}",
    ".rp-empty .rp-ico{font-size:2rem;line-height:1;margin:0 0 8px}",
    ".rp-empty b{display:block;font-size:1.05rem;margin:0 0 6px}",
    ".rp-empty p{margin:0 auto 14px;max-width:420px;color:var(--muted);font-size:.9rem;line-height:1.6}",
    ".rp-empty .rp-cta{display:inline-flex;align-items:center;gap:6px;padding:9px 18px;border-radius:12px;background:var(--accent);color:#0A1622;font-weight:700;font-size:.9rem;text-decoration:none}"
  ].join("");

  function upgradeEmpty(dyn) {
    if (dyn.querySelector(".rp-empty")) return;
    var el = dyn.querySelector(".pane-empty");
    if (!el) return;
    var txt = el.textContent || "";
    if (txt.indexOf("لسه") === -1 && txt.indexOf("فاضي") === -1) return;
    if (!document.getElementById("rp-empty-css")) {
      var st = document.createElement("style");
      st.id = "rp-empty-css";
      st.textContent = EMPTY_CSS;
      document.head.appendChild(st);
    }
    var box = document.createElement("div");
    box.className = "rp-empty";
    var ico = document.createElement("div"); ico.className = "rp-ico"; ico.textContent = "🏆"; box.appendChild(ico);
    var b = document.createElement("b"); b.textContent = "الترتيب مستنيك"; box.appendChild(b);
    var p = document.createElement("p"); p.textContent = "أول درس تخلصه بيحط أول نقطة في رصيدك، وأول امتحان بيرفع ترتيبك. ابدأ صغير، والباقي بييجي لوحده."; box.appendChild(p);
    var a = document.createElement("a"); a.className = "rp-cta"; a.textContent = "ابدأ أول درس";
    a.href = location.hash && location.hash.indexOf("#c-") === 0 ? location.hash : "course.html";
    box.appendChild(a);
    dyn.replaceChildren(box);
  }

  function transform(pane) {
    try {
      var dyn = pane.querySelector(".pane-dyn") || pane;
      upgradeEmpty(dyn);
      if (dyn.querySelector(".rp-podium")) return;
      var list = dyn.querySelector("ol.rank-list");
      if (!list) return;
      var rows = [].slice.call(list.querySelectorAll("li.rank-row"));
      if (rows.length < 3) return;
      var podium = document.createElement("div");
      podium.className = "rp-podium";
      podium.appendChild(slot(rows[2], 3, "المركز التالت"));
      podium.appendChild(slot(rows[0], 1, "المركز الأول"));
      podium.appendChild(slot(rows[1], 2, "المركز التاني"));
      rows.slice(0, 3).forEach(function (r) { r.parentNode.removeChild(r); });
      var note = document.createElement("p");
      note.className = "rp-more";
      note.textContent = "باقي أفضل 20";
      list.parentNode.insertBefore(podium, list);
      if (rows.length > 3) list.parentNode.insertBefore(note, list);
    } catch (e) { /* سيب التاب زي ما هو */ }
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
