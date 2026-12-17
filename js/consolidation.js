/* Englirise — «التثبيت»: كورس بيتولّد من غلطات الطالب نفسه.
   مفيش محتوى جديد: الأسئلة بتيجي من review_items (اللي review_sync بيجمعها من
   mistake_notebook)، والتقدّم بيتحفظ في consolidation_runs. الشاشات تلاتة:
   كارت جوه صفحة الكورس، شاشة الأسبوع، وشاشة النتيجة. */
(function () {
  "use strict";
  if (window.EngConsolidation) return;

  var CARD_ID = "eg-consol";

  function client() { return window.__sb || window.db || null; }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = String(text);
    return n;
  }
  function rpc(name, args) {
    var c = client();
    if (!c || !c.rpc) return Promise.resolve({ error: true });
    return c.rpc(name, args || {});
  }
  function css() {
    if (document.getElementById("eg-consol-css")) return;
    var s = document.createElement("style");
    s.id = "eg-consol-css";
    s.textContent = [
      ".cs-card{background:linear-gradient(180deg,#0C1B2A,#091420);border:1px solid rgba(94,224,245,.16);border-radius:18px;padding:16px;margin:0 0 16px}",
      ".cs-top{display:flex;align-items:center;gap:10px;margin:0 0 6px;flex-wrap:wrap}",
      ".cs-badge{background:rgba(94,224,245,.14);color:var(--brand-300);border:1px solid rgba(94,224,245,.35);border-radius:99px;padding:3px 10px;font-size:.72rem;font-weight:700}",
      ".cs-h{margin:0;font-size:1.05rem;font-weight:700}",
      ".cs-p{margin:6px 0 12px;color:#8FA3B8;font-size:.88rem;line-height:1.75}",
      ".cs-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 16px;border-radius:12px;font:inherit;font-size:.92rem;font-weight:700;cursor:pointer;border:1px solid rgba(94,224,245,.35);background:rgba(94,224,245,.10);color:#CFE2EE}",
      ".cs-btn.primary{background:linear-gradient(135deg,#22B8CF,var(--brand-600));border-color:transparent;color:#04141C}",
      ".cs-btn:disabled{opacity:.6;cursor:default}",
      ".cs-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0 0}",
      ".cs-weeks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0 0 14px}",
      "@media(max-width:620px){.cs-weeks{grid-template-columns:repeat(2,minmax(0,1fr))}}",
      ".cs-week{background:rgba(10,22,34,.72);border:1px solid rgba(94,224,245,.14);border-radius:14px;padding:10px;text-align:center;cursor:pointer}",
      ".cs-week.on{border-color:var(--brand-300);box-shadow:0 0 0 1px rgba(94,224,245,.35)}",
      ".cs-week.off{opacity:.55;cursor:default}",
      ".cs-week b{display:block;color:var(--brand-300);font-size:1.05rem}",
      ".cs-week span{display:block;color:#8FA3B8;font-size:.74rem;margin-top:2px}",
      ".cs-q{background:rgba(10,22,34,.72);border:1px solid rgba(94,224,245,.12);border-radius:14px;padding:12px;margin:0 0 10px}",
      ".cs-q h4{margin:0 0 8px;font-size:.95rem;font-weight:600;line-height:1.7}",
      ".cs-opt{display:flex;gap:8px;align-items:center;padding:9px 11px;border-radius:10px;border:1px solid rgba(22,50,74,.9);background:rgba(9,20,31,.6);margin:6px 0;cursor:pointer;font-size:.88rem;line-height:1.5}",
      ".cs-opt.on{border-color:var(--brand-300);background:rgba(94,224,245,.10)}",
      ".cs-opt.ok{border-color:#2fbf71;background:rgba(47,191,113,.12)}",
      ".cs-opt.bad{border-color:#e05b5b;background:rgba(224,91,91,.12)}",
      ".cs-score{font-size:2.2rem;font-weight:800;color:var(--brand-300);margin:0}",
      ".cs-note{color:#8FA3B8;font-size:.85rem;line-height:1.75;margin:8px 0 0}"
    ].join("\n");
    document.head.appendChild(s);
  }

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  /* شهادة إتقان التثبيت: A4 أفقي، بهوية المنصة (كحلي + سيان + لوجو EK)،
     وبتتطبع على ورق أبيض عشان تطلع كويس من أي طابعة. الرقم نفسه رقم الشهادات
     الموجود (EG-YY-XXXXXX) وبيتحقق من verify.html. */
  function certificateHTML(info) {
    var name = esc(info.student_name || "طالب Englirise");
    var title = esc(info.course_title || "الكورس");
    var serial = esc(info.serial || "");
    var pct = Math.max(0, Math.min(100, Number(info.pct || 0)));
    var closed = Number(info.closed || 0);
    var answered = Number(info.answered || 0);
    var date = new Date(info.issued_at || Date.now()).toLocaleDateString("ar-EG-u-nu-latn", { year: "numeric", month: "long", day: "numeric" });
    var verify = "https://englirise.github.io/verify.html?serial=" + encodeURIComponent(info.serial || "");
    var logo = "https://englirise.github.io/icon-192.png";
    return "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<title>شهادة إتقان التثبيت - " + title + "</title><style>" +
      "@page{size:A4 landscape;margin:0}" +
      "*{box-sizing:border-box}" +
      "body{margin:0;background:#eef3f7;font-family:Tahoma,Arial,sans-serif;color:var(--navy-900)}" +
      ".cert{position:relative;width:29.7cm;height:21cm;background:#fff;overflow:hidden;display:flex;flex-direction:column}" +
      ".band{background:var(--navy-900);color:#fff;padding:1.1cm 1.6cm;display:flex;align-items:center;justify-content:space-between;gap:1cm}" +
      ".brand{display:flex;align-items:center;gap:.5cm}" +
      ".brand img{width:1.5cm;height:1.5cm;border-radius:.32cm;background:var(--navy-900)}" +
      ".brand .wm{font-size:1.5rem;font-weight:800;letter-spacing:.5px}.brand .wm i{font-style:normal;color:var(--brand-300)}" +
      ".band .kind{text-align:left}.band .kind b{display:block;font-size:1.35rem;font-weight:800}" +
      ".band .kind span{display:block;font-size:.8rem;color:#8FD8E8;letter-spacing:2px;margin-top:.12cm}" +
      ".cyan{height:.16cm;background:linear-gradient(90deg,var(--brand-300),var(--brand-600) 60%,var(--brand-500))}" +
      ".body{flex:1;padding:1.2cm 2cm .4cm;text-align:center;display:flex;flex-direction:column;align-items:center;justify-content:center}" +
      ".lead{font-size:1.05rem;color:#4A6178;margin:0}" +
      ".name{font-size:2.6rem;font-weight:800;color:var(--navy-900);margin:.35cm 0 .1cm}" +
      ".rule{width:9cm;height:2px;background:var(--brand-300);margin:.25cm 0 .55cm}" +
      ".what{font-size:1.15rem;line-height:2;color:#22384d;margin:0;max-width:22cm}" +
      ".what b{color:var(--brand-600)}" +
      ".stats{display:flex;gap:.6cm;margin-top:.7cm}" +
      ".stat{border:1.5px solid #DCE7EF;border-radius:.4cm;padding:.35cm .9cm;min-width:4.6cm}" +
      ".stat b{display:block;font-size:1.6rem;font-weight:800;color:var(--brand-600)}" +
      ".stat span{display:block;font-size:.8rem;color:#6B8299;margin-top:.06cm}" +
      ".stat.pct b{color:var(--navy-900)}" +
      ".foot{margin-top:auto;padding:.5cm 1.6cm .7cm;display:flex;align-items:flex-end;justify-content:space-between;gap:1cm;font-size:.8rem;color:#5A7288}" +
      ".foot .sign{text-align:center}.foot .sign .ln{width:5.5cm;border-top:1px solid #C7D5E0;margin-bottom:.15cm}" +
      ".foot .sign b{display:block;color:var(--navy-900);font-size:.95rem}" +
      ".foot .meta{text-align:left;direction:ltr;font-size:.72rem;color:#7A8FA3}" +
      ".foot .sn{font-family:ui-monospace,Menlo,monospace;letter-spacing:1px;color:var(--navy-900);font-size:.85rem}" +
      ".seal{position:absolute;left:50%;transform:translateX(-50%);bottom:1.1cm;width:2.6cm;height:2.6cm;border-radius:50%;border:2px solid var(--brand-300);display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--brand-600);font-weight:800;font-size:.72rem;line-height:1.35;background:rgba(34,211,238,.06)}" +
      ".seal b{font-size:1.1rem;color:var(--navy-900)}" +
      "@media print{body{background:#fff}}" +
      "@media(max-width:820px){.cert{width:100%;height:auto}.band{flex-direction:column;align-items:flex-start}.stats{flex-wrap:wrap;justify-content:center}.foot{flex-direction:column;align-items:center;gap:.4cm}.seal{position:static;margin:.3cm auto 0}}" +
      "</style></head><body><div class=\"cert\">" +
      "<div class=\"band\"><div class=\"brand\"><img src=\"" + logo + "\" alt=\"Englirise\"><div class=\"wm\">Engli<i>rise</i></div></div>" +
      "<div class=\"kind\"><b>شهادة إتقان التثبيت</b><span>CONSOLIDATION MASTERY</span></div></div>" +
      "<div class=\"cyan\"></div>" +
      "<div class=\"body\">" +
      "<p class=\"lead\">تشهد منصة Englirise بأن الطالب</p>" +
      "<p class=\"name\">" + name + "</p><div class=\"rule\"></div>" +
      "<p class=\"what\">أتمّ كورس <b>التثبيت</b> في <b>" + title + "</b><br>" +
      "وقفل <b>" + closed + "</b> من <b>" + answered + "</b> غلطة من غلطاته هو، بمراجعة متباعدة على 4 أسابيع.</p>" +
      "<div class=\"stats\">" +
      "<div class=\"stat pct\"><b>" + pct + "%</b><span>نسبة الإتقان</span></div>" +
      "<div class=\"stat\"><b>" + closed + " / " + answered + "</b><span>غلطات اتقفلت</span></div>" +
      "<div class=\"stat\"><b>" + date + "</b><span>تاريخ الإصدار</span></div>" +
      "</div></div>" +
      "<div class=\"foot\"><div class=\"meta\"><div>رقم الشهادة <span class=\"sn\">" + serial + "</span></div>" +
      "<div>للتحقق: " + verify + "</div></div>" +
      "<div class=\"sign\"><div class=\"ln\"></div><b>أ/ كريم فراج</b><span>Englirise</span></div></div>" +
      "<div class=\"seal\"><b>EK</b>إتقان<br>التثبيت</div>" +
      "</div></body></html>";
  }

  function openCertificate(info) {
    var w = window.open("", "_blank");
    if (!w) return;
    w.document.write(certificateHTML(info));
    w.document.close();
    try { w.focus(); } catch (e) {}
  }

  /* ---------- كارت جوه صفحة الكورس ---------- */
  function card(courseId, opts) {
    css();
    opts = opts || {};
    var box = el("section", "cs-card");
    box.id = CARD_ID;
    var top = el("div", "cs-top");
    top.appendChild(el("span", "cs-badge", "جديد"));
    top.appendChild(el("h3", "cs-h", "التثبيت"));
    box.appendChild(top);
    var p = el("p", "cs-p", "بنجهّز غلطاتك…");
    box.appendChild(p);
    var actions = el("div", "cs-actions");
    box.appendChild(actions);
    var btn = el("button", "cs-btn primary", "افتح التثبيت");
    btn.type = "button";
    btn.disabled = true;
    actions.appendChild(btn);

    rpc("consolidation_plan", { p_course_id: courseId }).then(function (r) {
      var d = (r && r.data) || {};
      if (d.eligible) {
        var withItems = (d.weeks || []).filter(function (w) { return (w.total || 0) > 0; }).length;
        var weeksWord = withItems === 1 ? "أسبوع واحد فيه أسئلة جاهزة" : (withItems === 2 ? "أسبوعين فيهم أسئلة جاهزة" : withItems + " أسابيع فيهم أسئلة جاهزة");
        p.textContent = "كورس 4 أسابيع من غلطاتك أنت: " + d.total_mistakes +
          " غلطة محتاجة تثبيت، منهم " + weeksWord + " دلوقتي. " +
          "كل أسبوع فيه أسئلته، المراجعة المتباعدة بترجّع الغلطة بعد 3 و6 و12 يوم، وفي الآخر ملزمة قصيرة.";
        btn.disabled = false;
        btn.addEventListener("click", function () { openWeek(courseId, 1); });
      } else if (d.reason === "not_started") {
        p.textContent = "التثبيت بيفتح بعد ما تبدأ تحلّ تدريبات في الكورس ده. خلّص أول تدريب وارجع هنا.";
        actions.removeChild(btn);
      } else if (d.reason === "not_enough") {
        p.textContent = "مفيش حاجة تتثبت دلوقتي — محتاج " + (d.min || 8) + " غلطات على الأقل من تدريباتك، وعندك " +
          (d.total_mistakes || 0) + ". كمّل تدريبات الدروس والغلطات هتتجمّع لوحدها وهتلاقي التثبيت جاهز هنا.";
        actions.removeChild(btn);
      } else {
        p.textContent = "مش قادرين نجيب خطة التثبيت دلوقتي. جرّب تحديث الصفحة.";
        actions.removeChild(btn);
      }
    }, function () {
      p.textContent = "مش قادرين نجيب خطة التثبيت دلوقتي. جرّب تحديث الصفحة.";
      actions.removeChild(btn);
    });
    return box;
  }

  /* ---------- شاشة الأسبوع (بتحل محل محتوى الصفحة) ---------- */
  function openWeek(courseId, weekNo) {
    css();
    var host = document.getElementById("app") || document.body;
    var wrap = el("div", "cs-card");
    var top = el("div", "cs-top");
    top.appendChild(el("span", "cs-badge", "التثبيت"));
    top.appendChild(el("h3", "cs-h", "الأسبوع " + weekNo));
    wrap.appendChild(top);
    var lead = el("p", "cs-p", "بنجهّز أسئلة الأسبوع…");
    wrap.appendChild(lead);
    var nav = el("div", "cs-weeks");
    wrap.appendChild(nav);
    var body = el("div", "");
    wrap.appendChild(body);
    var back = el("div", "cs-actions");
    var backBtn = el("button", "cs-btn", "رجوع للكورس");
    backBtn.type = "button";
    backBtn.addEventListener("click", function () {
      if (window.__reopenCourse) { window.__reopenCourse(courseId); }
      else { location.hash = "#c-" + courseId; location.reload(); }
    });
    back.appendChild(backBtn);
    wrap.appendChild(back);
    host.replaceChildren(wrap);
    window.scrollTo(0, 0);

    rpc("consolidation_plan", { p_course_id: courseId }).then(function (r) {
      var d = (r && r.data) || {};
      var weeks = d.weeks || [];
      weeks.forEach(function (w) {
        var has = (w.total || 0) > 0;
        var cell = el("div", "cs-week" + (w.week === weekNo ? " on" : "") + (has ? "" : " off"));
        cell.appendChild(el("b", "", "أسبوع " + w.week));
        cell.appendChild(el("span", "", has ? (w.total + " سؤال" + (w.done ? " · خلص" : "")) : "لسه فاضي"));
        if (has) cell.addEventListener("click", function () { openWeek(courseId, w.week); });
        nav.appendChild(cell);
      });
      var cur = weeks.filter(function (w) { return w.week === weekNo; })[0];
      lead.textContent = cur && cur.total
        ? "الأسئلة دي من غلطاتك أنت. جاوب، وكل إجابة بتحدّد ميعاد رجوع السؤال."
        : "الأسبوع ده لسه مفيهوش أسئلة. الغلطات الجديدة بتتجمّع وتنزل هنا لوحدها.";
      body.replaceChildren();
      if (!cur || !cur.items || !cur.items.length) return;

      var answers = {};
      cur.items.forEach(function (it, i) {
        var q = el("div", "cs-q");
        /* الأسئلة بالإنجليزي: dir=auto عشان الجملة تتحاذى ناحية لغتها مش ناحية الصفحة العربية. */
        var qh = el("h4", "", (i + 1) + ". " + (it.q || ""));
        qh.setAttribute("dir", "auto");
        q.appendChild(qh);
        (it.o || []).forEach(function (opt, idx) {
          var row = el("div", "cs-opt", opt);
          row.setAttribute("dir", "auto");
          row.addEventListener("click", function () {
            Array.prototype.forEach.call(q.querySelectorAll(".cs-opt"), function (x) { x.classList.remove("on"); });
            row.classList.add("on");
            answers[it.k] = idx;
          });
          q.appendChild(row);
        });
        body.appendChild(q);
      });

      var actions = el("div", "cs-actions");
      var submit = el("button", "cs-btn primary", "خلّص الأسبوع");
      submit.type = "button";
      var note = el("p", "cs-note", "");
      var result = el("div", "");
      actions.appendChild(submit);
      body.appendChild(actions);
      body.appendChild(note);
      body.appendChild(result);

      submit.addEventListener("click", function () {
        var keys = Object.keys(answers);
        if (!keys.length) { note.textContent = "جاوب على سؤال واحد على الأقل."; return; }
        var results = keys.map(function (k) { return { k: k, idx: answers[k] }; });
        submit.disabled = true;
        note.textContent = "بنسجّل إجاباتك…";
        rpc("consolidation_submit", { p_course_id: courseId, p_week: weekNo, p_results: results }).then(function (out) {
          if (!out || out.error || !out.data) {
            submit.disabled = false;
            note.textContent = "حصلت مشكلة في التسجيل، جرّب تاني.";
            return;
          }
          var o = out.data;
          note.textContent = "";
          Array.prototype.forEach.call(body.querySelectorAll(".cs-q"), function (q, i) {
            var it = cur.items[i];
            Array.prototype.forEach.call(q.querySelectorAll(".cs-opt"), function (row, idx) {
              row.classList.remove("on");
              if (idx === it.c) row.classList.add("ok");
              else if (answers[it.k] === idx) row.classList.add("bad");
            });
          });
          submit.remove();
          var closed = o.closed || 0, total = o.total || results.length;
          var pct = total ? Math.round(100 * closed / total) : 0;
          result.appendChild(el("h3", "cs-h", "نتيجة الأسبوع " + weekNo));
          result.appendChild(el("p", "cs-score", pct + "%"));
          result.appendChild(el("p", "cs-note", "قفلت " + closed + " من " + total +
            " غلطة في الأسبوع ده. الغلطة اللي بتتجاوب صح بترجع بعد 3 أيام، وبعدها 6، وبعدها 12."));
          var next = el("div", "cs-actions");
          var nextWeek = weeks.filter(function (w) { return w.week === weekNo + 1 && (w.total || 0) > 0; })[0];
          if (nextWeek) {
            var nb = el("button", "cs-btn", "الأسبوع " + (weekNo + 1));
            nb.type = "button";
            nb.addEventListener("click", function () { openWeek(courseId, weekNo + 1); });
            next.appendChild(nb);
          }
          var sumBtn = el("button", "cs-btn primary", "شوف النتيجة الكاملة");
          sumBtn.type = "button";
          sumBtn.addEventListener("click", function () { showResult(courseId, wrap); });
          next.appendChild(sumBtn);
          result.appendChild(next);

          /* الملزمة: نفس أسئلة الأسبوع مع الإجابة الصح، للطباعة أو المراجعة. */
          var sheet = el("div", "cs-card");
          sheet.appendChild(el("h3", "cs-h", "ملزمة الأسبوع " + weekNo));
          sheet.appendChild(el("p", "cs-note", "سؤال وإجابته الصح في سطر واحد — راجعها قبل الدرس الجاي."));
          cur.items.forEach(function (it, i) {
            var line = el("p", "cs-note", (i + 1) + ". " + (it.q || "") + " — " + ((it.o || [])[it.c] || ""));
            line.setAttribute("dir", "auto");
            sheet.appendChild(line);
          });
          var sheetActions = el("div", "cs-actions");
          var printBtn = el("button", "cs-btn", "اطبع الملزمة");
          printBtn.type = "button";
          printBtn.addEventListener("click", function () { window.print(); });
          sheetActions.appendChild(printBtn);
          sheet.appendChild(sheetActions);
          result.appendChild(sheet);

          result.scrollIntoView({ block: "nearest" });
        }, function () {
          submit.disabled = false;
          note.textContent = "حصلت مشكلة في التسجيل، جرّب تاني.";
        });
      });
    }, function () {
      lead.textContent = "مش قادرين نجيب أسئلة الأسبوع دلوقتي. جرّب تحديث الصفحة.";
    });
  }

  /* ---------- شاشة النتيجة الكاملة ---------- */
  function showResult(courseId, wrap) {
    var box = wrap || document.getElementById("app") || document.body;
    rpc("consolidation_summary", { p_course_id: courseId }).then(function (r) {
      var d = (r && r.data) || {};
      var card = el("div", "cs-card");
      var top = el("div", "cs-top");
      top.appendChild(el("span", "cs-badge", "التثبيت"));
      top.appendChild(el("h3", "cs-h", "النتيجة"));
      card.appendChild(top);
      card.appendChild(el("p", "cs-score", (d.pct || 0) + "%"));
      card.appendChild(el("p", "cs-note",
        "الغلطات اللي اتقفلت: " + (d.closed || 0) + " من " + (d.answered || 0) +
        " · أسابيع مكتملة: " + (d.weeks_done || 0) + " من " + (d.weeks_needed || 4) +
        " · لسه محتاجة مراجعة: " + (d.still_open || 0)));
      if (d.mastery) {
        card.appendChild(el("p", "cs-note", "🎓 وصلت لإتقان التثبيت: قفلت 80% أو أكتر من غلطاتك وخلّصت كل أسبوع فيه أسئلة."));
        var certActions = el("div", "cs-actions");
        var certBtn = el("button", "cs-btn primary", "استلم شهادة الإتقان");
        certBtn.type = "button";
        certBtn.addEventListener("click", function () {
          certBtn.disabled = true;
          certBtn.textContent = "بنصدر الشهادة…";
          rpc("consolidation_issue_certificate", { p_course_id: courseId }).then(function (out) {
            certBtn.disabled = false;
            certBtn.textContent = "استلم شهادة الإتقان";
            if (!out || out.error || !out.data || !out.data.ok) {
              if (!card.querySelector(".cs-cert-err")) {
                card.appendChild(el("p", "cs-note cs-cert-err", "مش قادرين نصدر الشهادة دلوقتي، جرّب تاني بعد شوية."));
              }
              return;
            }
            certBtn.textContent = "شهادتك " + out.data.serial + " 🎓";
            openCertificate(out.data);
          }, function () {
            certBtn.disabled = false;
            certBtn.textContent = "استلم شهادة الإتقان";
          });
        });
        certActions.appendChild(certBtn);
        card.appendChild(certActions);
      } else {
        card.appendChild(el("p", "cs-note", "شهادة الإتقان بتفتح لما تقفل 80% أو أكتر وتخلّص كل أسبوع فيه أسئلة."));
      }
      var actions = el("div", "cs-actions");
      var backBtn = el("button", "cs-btn", "رجوع للكورس");
      backBtn.type = "button";
      backBtn.addEventListener("click", function () {
        if (window.__reopenCourse) { window.__reopenCourse(courseId); }
        else { location.hash = "#c-" + courseId; location.reload(); }
      });
      actions.appendChild(backBtn);
      card.appendChild(actions);
      box.replaceChildren(card);
      window.scrollTo(0, 0);
    }, function () {
      var p = el("p", "cs-note", "مش قادرين نجيب النتيجة دلوقتي.");
      box.appendChild(p);
    });
  }

  window.EngConsolidation = { card: card, openWeek: openWeek, showResult: showResult, certificateHTML: certificateHTML, openCertificate: openCertificate };
})();
