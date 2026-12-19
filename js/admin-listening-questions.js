/* أسئلة وإجابات دروس الاستماع — من جدول listening_questions.
   كريم يختار الدرس، ويعدّل السؤال والاختيارات والإجابة الصح وترتيب السؤال.
   الترتيب: 0 = سؤال الفكرة العامة، والباقي أسئلة الفهم بترتيبها. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  window.ADM_SCREENS.listeningq = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    host.appendChild(el("p", "adm-hint", "اختار درس استماع وشوف أسئلته. كل سؤال: النص، الاختيارات (سطر لكل اختيار)، والإجابة الصح لازم تكون واحدة منهم."));

    var pick = document.createElement("select");
    pick.className = "adm-search";
    pick.style.maxWidth = "420px";
    host.appendChild(pick);
    var body = el("div", "adm-list");
    host.appendChild(body);

    var lessons = [];

    function loadLessons() {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب الدروس…"));
      client().from("listening_clips").select("ext_id,title,position").order("position").then(function (r) {
        lessons = (r && r.data) || [];
        pick.textContent = "";
        if (!lessons.length) { body.textContent = ""; body.appendChild(el("p", "adm-hint", "مفيش دروس استماع.")); return; }
        lessons.forEach(function (c) {
          var o = document.createElement("option");
          o.value = String(c.ext_id);
          o.textContent = "#" + c.ext_id + " — " + (c.title || "");
          pick.appendChild(o);
        });
        pick.addEventListener("change", function () { loadQuestions(Number(pick.value)); });
        loadQuestions(Number(lessons[0].ext_id));
      });
    }

    function loadQuestions(extId) {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب الأسئلة…"));
      client().from("listening_questions").select("id,lesson_slug,kind,position,question,correct_answer,distractors,published")
        .eq("clip_ext_id", extId).order("position").then(function (r) {
          body.textContent = "";
          if (r.error) { body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب الأسئلة: " + r.error.message)); return; }
          var rows = r.data || [];
          if (!rows.length) { body.appendChild(el("p", "adm-hint", "الدرس ده مفيش له أسئلة في الجدول.")); return; }
          rows.forEach(function (q) { body.appendChild(card(q)); });
        });
    }

    function card(q) {
      var box = el("section", "adm-card");
      var head = el("div", "adm-card-head");
      head.appendChild(el("strong", null, (q.kind === "gist" ? "سؤال الفكرة العامة" : "سؤال فهم") + " · ترتيب " + q.position));
      var chips = el("div", "adm-chips");
      chips.appendChild(el("span", "adm-chip " + (q.published ? "ok" : "off"), q.published ? "ظاهر" : "مخفي"));
      head.appendChild(chips);
      box.appendChild(head);

      var qIn = document.createElement("textarea");
      qIn.className = "adm-search"; qIn.rows = 2; qIn.dir = "ltr";
      qIn.value = q.question || "";
      box.appendChild(qIn);

      var optsLabel = el("p", "adm-sub", "الاختيارات — سطر لكل اختيار. الإجابة الصح لازم تكون واحدة منهم بالحرف.");
      box.appendChild(optsLabel);
      var oIn = document.createElement("textarea");
      oIn.className = "adm-search"; oIn.rows = 3; oIn.dir = "ltr";
      oIn.value = [q.correct_answer].concat(q.distractors || []).join("\n");
      box.appendChild(oIn);

      var aLabel = el("p", "adm-sub", "الإجابة الصح");
      box.appendChild(aLabel);
      var aIn = document.createElement("input");
      aIn.className = "adm-search"; aIn.dir = "ltr";
      aIn.value = q.correct_answer || "";
      box.appendChild(aIn);

      var row = el("div");
      row.style.cssText = "display:grid;grid-template-columns:1fr 90px;gap:8px;margin:8px 0";
      var pWrap = el("label", "adm-field");
      pWrap.appendChild(el("span", null, "الترتيب"));
      var pIn = U.input({ value: String(q.position == null ? 0 : q.position) });
      pWrap.appendChild(pIn);
      row.appendChild(pWrap);
      box.appendChild(row);

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("احفظ", "", function () {
        var lines = String(oIn.value || "").split("\n").map(function (x) { return x.trim(); }).filter(Boolean);
        var correct = String(aIn.value || "").trim();
        if (!correct) { toast("اكتب الإجابة الصح", 1); return; }
        if (lines.indexOf(correct) < 0) { toast("الإجابة الصح لازم تكون واحدة من الاختيارات", 1); return; }
        var pos = parseInt(String(pIn.value || "0").replace(/[^0-9-]/g, ""), 10);
        client().from("listening_questions").update({
          question: String(qIn.value || "").trim(),
          correct_answer: correct,
          distractors: lines.filter(function (x) { return x !== correct; }),
          position: isNaN(pos) ? 0 : pos,
          updated_at: new Date().toISOString()
        }).eq("id", q.id).then(function (w) {
          if (w.error) { toast("مش قادر أحفظ: " + w.error.message, 1); return; }
          toast("اتحفظ"); loadQuestions(Number(pick.value));
        });
      }));
      acts.appendChild(U.button(q.published ? "إخفاء" : "إظهار", "ghost", function () {
        client().from("listening_questions").update({ published: !q.published, updated_at: new Date().toISOString() }).eq("id", q.id).then(function (w) {
          if (w.error) { toast("مش قادر: " + w.error.message, 1); return; }
          toast(q.published ? "السؤال اتخفي" : "السؤال بقى ظاهر");
          loadQuestions(Number(pick.value));
        });
      }));
      box.appendChild(acts);
      return box;
    }

    loadLessons();
  };
})();
