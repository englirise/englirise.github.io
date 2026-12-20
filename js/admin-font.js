/* شاشة «الخط» في لوحة التحكم — كريم يختار خط الموقع من قايمة خطوط عربية
   ولاتينية محمّلة من Google Fonts، يشوف معاينة حية قبل الحفظ، والحفظ بيتطبق
   على الموقع كله فورًا (js/site-font.js بيقرا نفس المفتاح font.site). */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  var FONTS = [
    { id: "cairo", n: "Cairo", ar: "كايرو", q: "Cairo:wght@400;600;700;800", note: "الخط الحالي للموقع" },
    { id: "tajawal", n: "Tajawal", ar: "تجوال", q: "Tajawal:wght@400;500;700;800", note: "هندسي، واسع، واضح في العناوين" },
    { id: "almarai", n: "Almarai", ar: "المراعي", q: "Almarai:wght@400;700;800", note: "نظيف ومريح في القراءة الطويلة" },
    { id: "plex", n: "IBM Plex Sans Arabic", ar: "آي بي إم بلكس", q: "IBM+Plex+Sans+Arabic:wght@400;500;600;700", note: "رسمي، مناسب للنصوص والأرقام" },
    { id: "kufi", n: "Noto Kufi Arabic", ar: "نوتو كوفي", q: "Noto+Kufi+Arabic:wght@400;600;700", note: "كوفي حديث، عناوين قوية" },
    { id: "rubik", n: "Rubik", ar: "روبيك", q: "Rubik:wght@400;500;700", note: "دائري ناعم، لاتيني وعربي" }
  ];
  var CSS_ID = "adm-font-css";

  function loadFont(f) {
    var id = "adm-font-" + f.id;
    if (document.getElementById(id)) return;
    var l = document.createElement("link");
    l.id = id;
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?family=" + f.q + "&display=swap";
    document.head.appendChild(l);
  }
  function style() {
    if (document.getElementById(CSS_ID)) return;
    var st = document.createElement("style");
    st.id = CSS_ID;
    st.textContent =
      ".adm-fontgrid{display:grid;gap:12px;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));margin:14px 0 18px}" +
      ".adm-fontcard{display:block;text-align:start;padding:14px 16px;border-radius:16px;border:1px solid var(--adm-edge,#dbe6ef);background:var(--adm-panel,#fff);cursor:pointer;transition:border-color .16s ease,box-shadow .16s ease,transform .16s ease}" +
      ".adm-fontcard:hover{transform:translateY(-1px)}" +
      ".adm-fontcard.on{border-color:#12c8dc;box-shadow:0 0 0 3px rgba(18,200,220,.18)}" +
      ".adm-fontcard .nm{display:block;font-size:1.35rem;line-height:1.5;font-weight:700}" +
      ".adm-fontcard .lb{display:block;font-size:.8rem;opacity:.7;margin-top:2px}" +
      ".adm-fontcard .nt{display:block;font-size:.76rem;opacity:.6;margin-top:6px}" +
      ".adm-fontprev{border:1px solid var(--adm-edge,#dbe6ef);border-radius:18px;padding:18px;background:var(--adm-panel,#fff);margin-bottom:16px}" +
      ".adm-fontprev h3{margin:0 0 8px;font-size:1.5rem;line-height:1.5}" +
      ".adm-fontprev p{margin:0 0 10px;line-height:1.9;opacity:.85}" +
      ".adm-fontprev .nums{font-size:1.6rem;font-weight:700;letter-spacing:.5px;margin-bottom:12px}" +
      ".adm-fontprev .fake{display:inline-block;border-radius:999px;padding:10px 20px;background:#12c8dc;color:#04222a;font-weight:800}" +
      "@media(max-width:520px){.adm-fontgrid{grid-template-columns:repeat(2,1fr);gap:10px}.adm-fontcard{padding:12px 12px}.adm-fontcard .nm{font-size:1.1rem}.adm-fontcard .lb{font-size:.74rem}.adm-fontcard .nt{display:none}.adm-fontprev{padding:14px}.adm-fontprev h3{font-size:1.25rem}}";
    document.head.appendChild(st);
  }

  window.ADM_SCREENS.font = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    style();
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "خط الموقع كله — العناوين والنصوص والأزرار في كل الصفحات. اختار الخط، شوف المعاينة، وبعد الحفظ التغيير بيوصل لكل الزوار على طول. Cairo هو الخط الحالي، فلو رجعت له الموقع بيرجع زي ما كان."));

    var grid = U.el("div", "adm-fontgrid");
    var prev = U.el("div", "adm-fontprev");
    var h3 = U.el("h3", null, "Englirise — إنجليزي الثانوي");
    var p1 = U.el("p", null, "دروس بالفيديو، مذكرات وملفات لكل درس، واجبات، وامتحانات بتتصحح فورًا — كل ده بخط واحد واضح ومريح للعين.");
    var nums = U.el("div", "nums", "١٢٣٤٥٦٧٨٩٠ · 2026 · EK");
    var fake = U.el("span", "fake", "اعمل حساب وابدأ");
    prev.appendChild(h3); prev.appendChild(p1); prev.appendChild(nums); prev.appendChild(fake);

    var actions = U.el("div", "adm-sheet-actions");
    actions.style.marginTop = "6px";
    var save = U.el("button", "adm-btn", "احفظ الخط");
    save.type = "button";
    var reset = U.el("button", "adm-btn ghost", "رجّع Cairo");
    reset.type = "button";
    actions.appendChild(save);
    actions.appendChild(reset);

    host.appendChild(grid);
    host.appendChild(U.el("p", "adm-hint", "معاينة حية:"));
    host.appendChild(prev);
    host.appendChild(actions);

    var current = "cairo";
    var chosen = "cairo";

    function paintPreview(id) {
      var f = null;
      FONTS.forEach(function (x) { if (x.id === id) f = x; });
      if (!f) f = FONTS[0];
      loadFont(f);
      var fam = "'" + f.n + "',Tahoma,'Segoe UI',sans-serif";
      prev.style.fontFamily = fam;
      grid.querySelectorAll(".adm-fontcard").forEach(function (b) {
        b.classList.toggle("on", b.getAttribute("data-id") === id);
      });
      chosen = id;
    }

    FONTS.forEach(function (f) {
      loadFont(f);
      var card = U.el("button", "adm-fontcard");
      card.type = "button";
      card.setAttribute("data-id", f.id);
      var nm = U.el("span", "nm", f.n);
      nm.style.fontFamily = "'" + f.n + "',Tahoma,sans-serif";
      card.appendChild(nm);
      card.appendChild(U.el("span", "lb", f.ar + (f.id === "cairo" ? " — الافتراضي" : "")));
      card.appendChild(U.el("span", "nt", f.note));
      card.addEventListener("click", function () { paintPreview(f.id); });
      grid.appendChild(card);
    });

    c.from("site_images").select("key,url").eq("key", "font.site").then(function (r) {
      var row = (r && r.data && r.data[0]) || null;
      current = row && row.url ? row.url : "cairo";
      if (!FONTS.some(function (x) { return x.id === current; })) current = "cairo";
      paintPreview(current);
    }).catch(function () { paintPreview("cairo"); });

    function commit(id) {
      save.disabled = true;
      if (id === "cairo") {
        c.from("site_images").delete().eq("key", "font.site").then(function () {
          save.disabled = false;
          current = "cairo";
          if (window.EGFont) window.EGFont.apply("cairo");
          try { localStorage.setItem("eg-font", "cairo"); } catch (e) {}
          paintPreview("cairo");
          say("رجّعنا خط Cairo");
        });
        return;
      }
      c.from("site_images").upsert({ key: "font.site", url: id, updated_at: new Date().toISOString() }, { onConflict: "key" }).then(function (w) {
        save.disabled = false;
        if (w && w.error) { say("مقدرناش نحفظ الخط", true); return; }
        current = id;
        if (window.EGFont) window.EGFont.apply(id);
        try { localStorage.setItem("eg-font", id); } catch (e) {}
        paintPreview(id);
        say("الخط اتطبق على الموقع كله");
      });
    }

    save.addEventListener("click", function () { commit(chosen); });
    reset.addEventListener("click", function () {
      U.confirm({ title: "رجوع لخط Cairo؟", body: "كل الصفحات هترجع للخط الحالي.", yesLabel: "رجّع Cairo", danger: false, onYes: function () { commit("cairo"); } });
    });
  };
})();
