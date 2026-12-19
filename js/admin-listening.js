/* دروس الاستماع — العناوين والمستويات والترتيب والإظهار.
   الجدول: listening_clips. الملف المتولّد (js/listening-data.js) فضل فيه الأسئلة
   والإجابات بس، والصفحة بتاخد العناوين من هنا أول ما الجدول يكون فيه صفوف. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.listening = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "كل مقطع استماع: عدّل العنوان أو المستوى أو الترتيب، أو اخفيه من غير ما تمسحه. اللي مخفي مش بيظهر للطلبة."));
    var bar = el("div", "adm-bar");
    bar.appendChild(U.button("تحديث", "ghost", load));
    host.appendChild(bar);
    var list = el("div", "adm-list");
    host.appendChild(list);

    function load() {
      list.textContent = "";
      list.appendChild(el("p", "adm-hint", "بنجيب المقاطع…"));
      client().from("listening_clips").select("id,ext_id,title,level,position,published").order("position").then(function (r) {
        list.textContent = "";
        if (r.error) { list.appendChild(el("p", "adm-hint bad", "مش قادر أجيب المقاطع: " + r.error.message)); return; }
        var rows = r.data || [];
        if (!rows.length) { list.appendChild(el("p", "adm-hint", "مفيش مقاطع لسه.")); return; }
        rows.forEach(function (c) { list.appendChild(card(c)); });
      });
    }

    function card(c) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, "#" + c.ext_id + " — " + (c.title || "")));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (c.published ? "ok" : "off"), c.published ? "ظاهر" : "مخفي"));
      head.appendChild(chips);
      box.appendChild(head);

      var row = el("div");
      row.style.cssText = "display:grid;grid-template-columns:2fr 80px 90px;gap:8px;align-items:end;margin:8px 0";
      var tWrap = el("label", "adm-field");
      tWrap.appendChild(el("span", null, "العنوان"));
      var tIn = U.input({ value: c.title || "" });
      tWrap.appendChild(tIn);
      var lWrap = el("label", "adm-field");
      lWrap.appendChild(el("span", null, "المستوى"));
      var lIn = U.input({ value: c.level == null ? "" : String(c.level), placeholder: "1" });
      lWrap.appendChild(lIn);
      var pWrap = el("label", "adm-field");
      pWrap.appendChild(el("span", null, "الترتيب"));
      var pIn = U.input({ value: String(c.position == null ? 0 : c.position) });
      pWrap.appendChild(pIn);
      row.appendChild(tWrap); row.appendChild(lWrap); row.appendChild(pWrap);
      box.appendChild(row);

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("احفظ", "", function () {
        var lvl = String(lIn.value || "").trim();
        var pos = parseInt(String(pIn.value || "0").replace(/[^0-9-]/g, ""), 10);
        client().from("listening_clips").update({
          title: String(tIn.value || "").trim(),
          level: lvl === "" ? null : Number(lvl),
          position: isNaN(pos) ? 0 : pos,
          updated_at: new Date().toISOString()
        }).eq("id", c.id).then(function (w) {
          if (w.error) { toast("مش قادر أحفظ: " + w.error.message, 1); return; }
          toast("اتحفظ"); load();
        });
      }));
      acts.appendChild(U.button(c.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("listening_clips").update({ published: !c.published, updated_at: new Date().toISOString() }).eq("id", c.id).then(function (w) {
          if (w.error) { toast("مش قادر: " + w.error.message, 1); return; }
          toast(c.published ? "المقطع اتخفي" : "المقطع بقى ظاهر"); load();
        });
      }));
      box.appendChild(acts);
      return box;
    }
    load();
  };
})();
