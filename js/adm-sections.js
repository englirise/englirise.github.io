/* محرّر أقسام مشترك بين «القواعد» و«نماذج الكتابة».
   القسم شكله إما { h: "عنوان", lines: ["سطر", "سطر"] }
   أو { h: "عنوان", examples: [{ ar: "عربي", en: "English" }] } */
(function () {
  "use strict";
  window.ADM_SECTIONS = window.ADM_SECTIONS || {};

  window.ADM_SECTIONS.build = function (host, sections, U) {
    var el = U.el;
    var wrap = el("div", "adm-list");
    host.appendChild(wrap);
    var state = [];

    function normalize(list) {
      var out = [];
      (list || []).forEach(function (s) {
        if (!s || typeof s !== "object") return;
        if (Array.isArray(s.examples)) {
          out.push({ h: s.h || "", kind: "examples", rows: s.examples.map(function (e) { return { ar: e.ar || "", en: e.en || "" }; }) });
        } else {
          out.push({ h: s.h || "", kind: "lines", rows: (s.lines || []).map(function (x) { return String(x); }) });
        }
      });
      return out;
    }

    state = normalize(sections);

    function draw() {
      wrap.textContent = "";
      state.forEach(function (sec, i) {
        var card = el("section", "adm-card");
        var head = el("div", "adm-card-head");
        head.appendChild(el("strong", null, "قسم " + (i + 1)));
        var acts = el("div", "adm-chips");
        var up = U.button("↑", "ghost", function () { if (i > 0) { var t = state[i - 1]; state[i - 1] = sec; state[i] = t; draw(); } });
        var down = U.button("↓", "ghost", function () { if (i < state.length - 1) { var t = state[i + 1]; state[i + 1] = sec; state[i] = t; draw(); } });
        var del = U.button("حذف", "danger", function () { state.splice(i, 1); draw(); });
        acts.appendChild(up); acts.appendChild(down); acts.appendChild(del);
        head.appendChild(acts);
        card.appendChild(head);

        var h = document.createElement("input");
        h.className = "adm-search";
        h.placeholder = "عنوان القسم";
        h.value = sec.h;
        h.addEventListener("input", function () { sec.h = h.value; });
        card.appendChild(U.field("عنوان القسم", h));

        if (sec.kind === "examples") {
          var rowsBox = el("div", "adm-list");
          sec.rows.forEach(function (r) {
            var row = el("div", "adm-item");
            var ar = document.createElement("input"); ar.className = "adm-search"; ar.placeholder = "العربي"; ar.value = r.ar;
            var en = document.createElement("input"); en.className = "adm-search"; en.placeholder = "English"; en.dir = "ltr"; en.value = r.en;
            ar.addEventListener("input", function () { r.ar = ar.value; });
            en.addEventListener("input", function () { r.en = en.value; });
            row.appendChild(ar); row.appendChild(en);
            var del2 = U.button("حذف", "ghost", function () { sec.rows.splice(sec.rows.indexOf(r), 1); draw(); });
            row.appendChild(del2);
            rowsBox.appendChild(row);
          });
          card.appendChild(rowsBox);
          card.appendChild(U.button("+ مثال", "ghost", function () { sec.rows.push({ ar: "", en: "" }); draw(); }));
        } else {
          var ta = document.createElement("textarea");
          ta.className = "adm-search";
          ta.rows = Math.max(3, sec.rows.length + 1);
          ta.placeholder = "كل سطر لوحده";
          ta.value = sec.rows.join("\n");
          ta.addEventListener("input", function () { sec.rows = ta.value.split("\n"); });
          card.appendChild(U.field("الأسطر (كل سطر لوحده)", ta));
        }
        wrap.appendChild(card);
      });

      var bar = el("div", "adm-bar");
      bar.appendChild(U.button("+ قسم نصي", "ghost", function () { state.push({ h: "", kind: "lines", rows: [""] }); draw(); }));
      bar.appendChild(U.button("+ قسم أمثلة", "ghost", function () { state.push({ h: "", kind: "examples", rows: [{ ar: "", en: "" }] }); draw(); }));
      wrap.appendChild(bar);
    }

    draw();

    return {
      get: function () {
        return state.map(function (sec) {
          if (sec.kind === "examples") {
            return { h: sec.h, examples: sec.rows.filter(function (r) { return r.ar.trim() || r.en.trim(); }) };
          }
          return { h: sec.h, lines: sec.rows.map(function (x) { return String(x).trim(); }).filter(function (x) { return x; }) };
        }).filter(function (s) { return s.h || (s.lines && s.lines.length) || (s.examples && s.examples.length); });
      }
    };
  };
})();
