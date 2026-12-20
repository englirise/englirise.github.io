/* Englirise: course page v3 — unit cards, course chips, top students, locked-row expansion,
   lesson sidebar with prev/next. Injected by lesson-layout-v2.js on course.html only.
   Read-only: it only reshapes what the page already rendered, plus reads the quiz results of
   the signed-in student. Nothing here writes to the database. */
(function () {
  "use strict";
  if (window.__engCardsV3) return;
  window.__engCardsV3 = 1;

  var CSS = [
    "/* course chips */",
    ".cc-chips{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}",
    ".cc-chip{display:inline-flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;border:1px solid rgba(34,184,207,.28);background:rgba(34,184,207,.07);color:#BFE7F0;font-size:.82rem;line-height:1}",
    ".cc-chip b{color:var(--brand-300);font-size:.9rem}",
    "/* card */",
    ".pair-card.cc3{background:linear-gradient(180deg,#0C1B2A,var(--navy-900));border:1px solid #1B2D42;border-radius:18px;overflow:hidden;transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}",
    ".cc3 .cc-cover{position:relative;aspect-ratio:16/9;min-height:126px;padding:14px 16px 12px;display:flex;flex-direction:column;justify-content:flex-end;gap:8px;overflow:hidden;background:radial-gradient(120% 120% at 88% -20%,rgba(34,184,207,.42),transparent 58%),radial-gradient(80% 90% at 6% 120%,rgba(14,116,144,.5),transparent 62%),linear-gradient(165deg,#0F2739,#0A1A28 60%,#081521)}",
    ".cc3 .cc-cover::before{content:\"\";position:absolute;inset:0;background-image:repeating-linear-gradient(90deg,rgba(255,255,255,.05) 0 1px,transparent 1px 24px),repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 1px,transparent 1px 24px);-webkit-mask-image:radial-gradient(120% 100% at 82% 0%,#000,transparent 78%);mask-image:radial-gradient(120% 100% at 82% 0%,#000,transparent 78%);opacity:.75;pointer-events:none}",
    ".cc3 .cc-cover::after{content:\"\";position:absolute;width:200px;height:200px;border-radius:50%;inset-inline-end:-70px;top:-100px;background:radial-gradient(circle,rgba(94,224,245,.3),transparent 65%);pointer-events:none}",
    ".cc3 .cc-nums{position:relative;display:flex;align-items:baseline;gap:6px;font-weight:800;line-height:1;direction:ltr;justify-content:flex-start}",
    ".cc3 .cc-nums b{font-size:clamp(2.1rem,6vw,2.8rem);letter-spacing:-.02em;background:linear-gradient(180deg,#EAFBFF,var(--brand-300) 68%,#22B8CF);-webkit-background-clip:text;background-clip:text;color:transparent;text-shadow:0 8px 20px rgba(34,184,207,.18)}",
    ".cc3 .cc-nums i{font-style:normal;color:rgba(94,224,245,.6);font-size:1.3rem;font-weight:600}",
    ".cc3 .cc-en{position:relative;display:flex;flex-direction:column;gap:2px;direction:ltr;text-align:left}",
    ".cc3 .cc-en span{font-size:.76rem;letter-spacing:.07em;text-transform:uppercase;color:#9FC4D6;line-height:1.35}",
    ".cc3 .cc-ribbon{position:absolute;top:10px;inset-inline-start:10px;font-size:.68rem;padding:3px 9px;border-radius:999px;background:rgba(94,224,245,.14);border:1px solid rgba(94,224,245,.35);color:#BFEFFA;z-index:2}",
    ".cc3 .cc-body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:8px;flex:1}",
    ".cc3 .cc-title{margin:0;font-size:1.05rem;font-weight:700}",
    ".cc3 .cc-units{display:flex;flex-direction:column;gap:1px;direction:ltr;text-align:left;font-size:.84rem;color:var(--muted);line-height:1.45}",
    ".cc3 .cc-meta{display:flex;align-items:center;gap:6px;font-size:.82rem;color:var(--muted)}",
    ".cc3 .cc-meta b{color:#BFE7F0;font-weight:600}",
    ".cc3 .cc-prog{display:flex;align-items:center;gap:8px}",
    ".cc3 .cc-bar{flex:1 1 auto;height:8px;border-radius:99px;background:#12253A;overflow:hidden}",
    ".cc3 .cc-bar i{display:block;height:100%;border-radius:99px;background:linear-gradient(90deg,#22B8CF,var(--brand-300));transition:width .4s ease}",
    ".cc3 .cc-pct{color:var(--brand-300);font-size:.85rem;min-width:34px;text-align:end}",
    ".cc3 .cc-frac{color:var(--muted);font-size:.78rem}",
    ".cc3 .cc-btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border-radius:12px;background:linear-gradient(180deg,#12B4CB,var(--brand-600));color:#03222B;font-weight:700;text-decoration:none;border:1px solid rgba(94,224,245,.5);box-shadow:0 8px 18px rgba(10,147,166,.22);transition:transform .15s ease,box-shadow .15s ease,filter .15s ease}",
    ".cc3 .cc-btn:hover{transform:translateY(-1px);box-shadow:0 12px 24px rgba(10,147,166,.32);filter:brightness(1.06)}",
    ".cc3 .cc-btn:active{transform:translateY(0) scale(.99);box-shadow:0 4px 10px rgba(10,147,166,.22)}",
    ".cc3 .cc-btn.is-off{background:#12253A;color:var(--muted);border-color:var(--line);box-shadow:none;pointer-events:none}",
    ".cc3 .cc-top{border-top:1px dashed rgba(34,184,207,.22);padding-top:8px;display:flex;flex-direction:column;gap:6px}",
    ".cc3 .cc-top h4{margin:0;font-size:.76rem;color:#9FC4D6;font-weight:600}",
    ".cc3 .cc-top ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}",
    ".cc3 .cc-top li{display:flex;align-items:center;gap:8px;font-size:.85rem}",
    ".cc3 .cc-top li b{width:18px;height:18px;border-radius:50%;display:grid;place-items:center;font-size:.7rem;background:rgba(94,224,245,.14);color:var(--brand-300);border:1px solid rgba(94,224,245,.3);flex:0 0 auto}",
    ".cc3 .cc-top li span{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cc3 .cc-top li em{font-style:normal;color:var(--brand-300);font-size:.8rem;flex:0 0 auto}",
    ".cc3 .cc-more{border-top:1px solid var(--line);padding-top:6px;margin-top:2px}",
    ".cc3 .cc-more summary{cursor:pointer;font-size:.84rem;color:#9FC4D6;padding:4px 0;list-style:none}",
    ".cc3 .cc-more summary::-webkit-details-marker{display:none}",
    ".cc3 .cc-more summary::before{content:\"▾ \";color:var(--brand-300)}",
    ".cc3 .cc-more[open] summary::before{content:\"▴ \"}",
    "@media(hover:hover){.pair-card.cc3:hover{transform:translateY(-2px);border-color:rgba(34,184,207,.45);box-shadow:0 16px 32px rgba(0,0,0,.4)}}",
    "/* locked row expansion */",
    ".cc-lock{grid-column:1/-1;margin:2px 0 6px;padding:10px 12px;border:1px solid rgba(94,224,245,.28);border-radius:12px;background:rgba(34,184,207,.06);display:flex;flex-direction:column;gap:6px}",
    ".cc-lock p{margin:0;font-size:.86rem;color:var(--text)}",
    ".cc-lock p.muted{color:var(--muted);font-size:.8rem}",
    ".cc-lock .cc-btn{min-height:38px;font-size:.9rem}",
    "/* lesson page: sidebar + prev/next */",
    "body.cc-lesson main{max-width:1040px}",
    "@media(min-width:1000px){body.cc-lesson main{max-width:1400px}.cc-split{grid-template-columns:minmax(0,1fr) 300px}}",
    ".cc-split{display:grid;grid-template-columns:minmax(0,1fr) 260px;gap:18px;align-items:start;margin:6px 0 10px}",
    ".cc-main{min-width:0;display:flex;flex-direction:column}",
    ".cc-split .video{margin:0}",
    ".cc-split .ds-facade{margin:0}",
    ".cc-side{position:sticky;top:76px;align-self:start;max-height:calc(100vh - 110px);overflow:auto;border:1px solid var(--line);border-radius:14px;background:var(--surface);padding:10px}",
    ".cc-side h4{margin:0 0 8px;font-size:.82rem;color:#9FC4D6;font-weight:600}",
    ".cc-side ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px}",
    ".cc-side a{display:flex;align-items:center;gap:8px;padding:7px 8px;border-radius:9px;font-size:.86rem;text-decoration:none;color:var(--text)}",
    ".cc-side a:hover{background:rgba(34,184,207,.1)}",
    ".cc-side a.on{background:rgba(34,184,207,.16);color:#BFEFFA;font-weight:700}",
    ".cc-side a .n{color:var(--brand-300);font-size:.76rem;min-width:1.2em}",
    ".cc-side a .t{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cc-side a .k{flex:0 0 auto;font-size:.78rem;opacity:.9}",
    ".cc-pn{display:flex;gap:10px;margin:0 0 18px}",
    ".cc-pn a,.cc-pn span{flex:1 1 0;display:flex;flex-direction:column;gap:2px;padding:9px 12px;border-radius:12px;border:1px solid var(--line);background:var(--surface);text-decoration:none;color:var(--text);font-size:.84rem;min-width:0}",
    ".cc-pn a:hover{border-color:rgba(34,184,207,.45)}",
    ".cc-pn span{opacity:.45}",
    ".cc-pn small{color:var(--muted);font-size:.72rem}",
    ".cc-pn b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".cc-flash{animation:ccFlash 1.6s ease}",
    "@keyframes ccFlash{0%{box-shadow:0 0 0 0 rgba(94,224,245,.55)}100%{box-shadow:0 0 0 14px rgba(94,224,245,0)}}",
    "@media(max-width:900px){.cc-split{grid-template-columns:1fr}.cc-side{position:static;max-height:none;order:2}.cc-split .video,.cc-split .ds-facade{order:1}}",
    "@media(max-width:520px){.cc3 .cc-cover{aspect-ratio:16/7;min-height:104px}.cc3 .cc-nums b{font-size:2.1rem}}",
    "/* light theme */",
    ":root[data-theme=\"light\"] .pair-card.cc3{background:linear-gradient(180deg,#FFFFFF,#F4FAFD);border-color:#CFE0EA}",
    ":root[data-theme=\"light\"] .cc3 .cc-cover{background:radial-gradient(120% 120% at 88% -20%,rgba(10,147,166,.3),transparent 58%),linear-gradient(165deg,#DDEFF6,#EAF5FA 60%,#E3F1F7)}",
    ":root[data-theme=\"light\"] .cc3 .cc-en span{color:#3C6B7E}",
    ":root[data-theme=\"light\"] .cc3 .cc-nums b{background:linear-gradient(180deg,#0B5A69,var(--brand-600) 70%,#0E7490);-webkit-background-clip:text;background-clip:text;color:transparent}",
    ":root[data-theme=\"light\"] .cc3 .cc-bar{background:#D7E5EE}",
    ":root[data-theme=\"light\"] .cc-chip{border-color:rgba(10,147,166,.3);background:rgba(10,147,166,.08);color:#0B5A69}",
    ":root[data-theme=\"light\"] .cc-chip b{color:var(--brand-600)}",
    ":root[data-theme=\"light\"] .cc-lock{background:rgba(10,147,166,.06)}"
  ].join("\n");

  function style() {
    if (document.getElementById("eng-cards-v3")) return;
    var s = document.createElement("style");
    s.id = "eng-cards-v3";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function client() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof dbc !== "undefined" && dbc && dbc.from) return dbc; } catch (e) {}
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    try { if (typeof client_ !== "undefined" && client_ && client_.from) return client_; } catch (e) {}
    return null;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function hash() { return location.hash.slice(1); }
  function courseId() { var h = hash(); return h.indexOf("c-") === 0 ? h.slice(2) : null; }
  function lessonId() { var h = hash(); return h.indexOf("l-") === 0 ? h.slice(2) : null; }

  /* ---------------- course view ---------------- */

  var cache = { course: {}, lessons: {}, top: {}, chips: {}, meta: {} };

  function fetchCourseMeta(cid, done) {
    if (cache.meta[cid] !== undefined) return done(cache.meta[cid]);
    var d = client();
    if (!d) return done(null);
    d.from("courses").select("grade,title").eq("id", cid).maybeSingle().then(function (r) {
      cache.meta[cid] = (!r.error && r.data) ? r.data : null;
      done(cache.meta[cid]);
    });
  }

  function fetchLessons(cid, done) {
    if (cache.lessons[cid]) return done(cache.lessons[cid]);
    var d = client();
    if (!d) return done([]);
    d.from("lessons").select("id,title,position,unit").eq("course_id", cid).eq("published", true).order("position").then(function (r) {
      cache.lessons[cid] = (!r.error && r.data) ? r.data : [];
      done(cache.lessons[cid]);
    });
  }

  function cardParts(card) {
    var rows = card.querySelector(".pair-list");
    var titleEl = card.querySelector(".pair-title");
    var label = titleEl ? titleEl.textContent.trim() : "";
    var names = [], nums = [];
    [].forEach.call(card.querySelectorAll(".pair-names li"), function (li) {
      var b = li.querySelector("b"), s = li.querySelector("span");
      if (b) nums.push(b.textContent.trim());
      names.push(s ? s.textContent.trim() : li.textContent.trim());
    });
    if (!nums.length) {
      var cover = card.querySelector(".pair-units");
      var m = (cover ? cover.textContent : "").match(/\d+/g);
      nums = m || [];
    }
    var total = rows ? rows.querySelectorAll(".row").length : 0;
    return { rows: rows, label: label, names: names, nums: nums, total: total };
  }

  function buildCard(card, cid) {
    if (card.getAttribute("data-cc3") === "1") return;
    var p = cardParts(card);
    if (p.rows) p.rows.parentNode.removeChild(p.rows);
    card.textContent = "";
    card.classList.add("cc3");
    card.setAttribute("data-cc3", "1");

    var cover = el("div", "cc-cover");
    cover.appendChild(el("span", "cc-ribbon", "مجاني"));
    var nums = el("div", "cc-nums");
    p.nums.forEach(function (n, i) {
      if (i) nums.appendChild(el("i", null, "+"));
      nums.appendChild(el("b", null, n));
    });
    cover.appendChild(nums);
    var en = el("div", "cc-en");
    p.names.forEach(function (n) { if (n) en.appendChild(el("span", null, n)); });
    cover.appendChild(en);

    var body = el("div", "cc-body");
    body.appendChild(el("h3", "cc-title", p.label));
    if (p.names.length) {
      var units = el("div", "cc-units");
      p.names.forEach(function (n) { if (n) units.appendChild(el("span", null, n)); });
      body.appendChild(units);
    }
    var meta = el("div", "cc-meta");
    meta.appendChild(el("b", null, p.total ? p.total + " درس" : "لسه مفيش دروس"));
    body.appendChild(meta);

    var prog = el("div", "cc-prog");
    var bar = el("div", "cc-bar");
    bar.appendChild(el("i", null, ""));
    prog.appendChild(bar);
    prog.appendChild(el("b", "cc-pct", "0%"));
    prog.appendChild(el("span", "cc-frac", "0/" + p.total));
    body.appendChild(prog);

    var btn = el("a", "cc-btn", "ادخل الكورس");
    btn.setAttribute("href", "#");
    body.appendChild(btn);

    var top = el("div", "cc-top");
    top.hidden = true;
    body.appendChild(top);

    if (p.rows) {
      var more = el("details", "cc-more");
      var sum = el("summary", null, "الدروس (" + p.total + ")");
      more.appendChild(sum);
      more.appendChild(p.rows);
      body.appendChild(more);
    }

    card.appendChild(cover);
    card.appendChild(body);
    refreshCard(card, cid);
  }

  function refreshCard(card, cid) {
    var rows = [].slice.call(card.querySelectorAll(".pair-list .row"));
    var total = rows.length;
    var done = rows.filter(function (r) { return r.getAttribute("data-done") === "true"; }).length;
    var pct = total ? Math.round(done * 100 / total) : 0;
    var fill = card.querySelector(".cc-bar i");
    if (fill) fill.style.width = pct + "%";
    var pctEl = card.querySelector(".cc-pct");
    if (pctEl) pctEl.textContent = pct + "%";
    var frac = card.querySelector(".cc-frac");
    if (frac) frac.textContent = done + "/" + total;
    var btn = card.querySelector(".cc-btn");
    if (!btn) return;
    var open = rows.filter(function (r) { return !r.classList.contains("locked") && r.getAttribute("data-done") !== "true"; })[0] ||
               rows.filter(function (r) { return !r.classList.contains("locked"); })[0];
    if (!total) {
      btn.textContent = "لسه مفيش دروس";
      btn.classList.add("is-off");
      btn.setAttribute("aria-disabled", "true");
      btn.setAttribute("href", "#");
    } else if (open) {
      var id = (open.getAttribute("href") || "").replace(/^#/, "");
      btn.textContent = done === total ? "راجع الكورس" : "ادخل الكورس";
      btn.classList.remove("is-off");
      btn.removeAttribute("aria-disabled");
      btn.setAttribute("href", "#" + id);
    } else {
      btn.textContent = "مقفول دلوقتي";
      btn.classList.add("is-off");
      btn.setAttribute("aria-disabled", "true");
      btn.setAttribute("href", "#");
    }
  }

  function paintTop(cid) {
    if (!cid) return;
    var render = function (list) {
      [].forEach.call(document.querySelectorAll(".pair-card.cc3, .lv3-card"), function (card, ci) {
        var box = card.querySelector(".cc-top") || card.querySelector(".lv3-top");
        if (!box) return;
        box.textContent = "";
        if (ci > 0 || !list || !list.length) { box.hidden = true; return; }
        box.hidden = false;
        box.appendChild(el("h4", null, "الأعلى في الكورس"));
        var ol = el("ol", null);
        list.forEach(function (row, i) {
          var li = el("li", null);
          li.appendChild(el("b", null, String(i + 1)));
          li.appendChild(el("span", null, row.first_name));
          li.appendChild(el("em", null, row.pct + "%"));
          ol.appendChild(li);
        });
        box.appendChild(ol);
      });
    };
    if (cache.top[cid]) return render(cache.top[cid]);
    var d = client();
    if (!d || !d.rpc) return;
    d.rpc("course_top3", { p_course: cid }).then(function (r) {
      cache.top[cid] = (!r.error && Array.isArray(r.data)) ? r.data : [];
      render(cache.top[cid]);
    });
  }

  function countRows(q) {
    var d = client();
    if (!d) return Promise.resolve(null);
    return d.from(q.table).select("id", { count: "exact", head: true }).then(function (r) {
      if (r.error) return null;
      return (r.count == null) ? null : r.count;
    });
  }

  function paintChips(cid) {
    if (!cid) return;
    var host = document.querySelector(".cc-chips");
    if (!host) { var lv = document.querySelector(".lv3-card"); if (lv && lv.parentNode) { var prev = lv.parentNode.previousElementSibling; if (prev && prev.classList && prev.classList.contains("cc-chips")) host = prev; } }
    var grid = document.querySelector(".pair-cards") || (document.querySelector(".lv3-card") ? document.querySelector(".lv3-card").parentNode : null);
    if (!grid) return;
    var rows = [].slice.call(grid.querySelectorAll(".lv3-row, .pair-list .row"));
    var lessonIds = rows.map(function (r) { return (r.getAttribute("href") || "").replace(/^#l-/, ""); }).filter(Boolean);

    var draw = function (counts) {
      host = document.querySelector(".cc-chips") || host;
      if (!host) {
        host = el("div", "cc-chips");
        grid.parentNode.insertBefore(host, grid);
      }
      host.textContent = "";
      var items = [];
      if (counts.lessons) items.push([counts.lessons, "درس"]);
      if (counts.exams) items.push([counts.exams, "امتحان"]);
      if (counts.homework) items.push([counts.homework, "واجب"]);
      if (counts.files) items.push([counts.files, "ملف"]);
      items.forEach(function (it) {
        var chip = el("span", "cc-chip");
        chip.appendChild(el("b", null, String(it[0])));
        chip.appendChild(document.createTextNode(" " + it[1]));
        host.appendChild(chip);
      });
      if (!items.length) host.remove();
    };

    if (cache.chips[cid]) return draw(cache.chips[cid]);
    var d = client();
    if (!d) return;
    fetchCourseMeta(cid, function (meta) {
      var grade = meta && meta.grade;
      var jobs = [];
      jobs.push(countRows({ table: "exams" }).then(function (n) { return n; }));
      jobs.push(countRows({ table: "assignments" }).then(function (n) { return n; }));
      var files = Promise.resolve(null);
      if (lessonIds.length) {
        files = d.from("lesson_files").select("id", { count: "exact", head: true }).in("lesson_id", lessonIds).then(function (r) {
          return r.error ? null : r.count;
        });
      }
      jobs.push(files);
      Promise.all(jobs).then(function (res) {
        var exams = res[0];
        // exams are per grade; count them properly when the grade is known
        if (grade) {
          d.from("exams").select("id", { count: "exact", head: true }).eq("grade", grade).eq("published", true).then(function (r) {
            var counts = { lessons: rows.length, exams: r.error ? null : r.count, homework: res[1], files: res[2] };
            cache.chips[cid] = counts;
            draw(counts);
          });
        } else {
          var counts = { lessons: rows.length, exams: exams, homework: res[1], files: res[2] };
          cache.chips[cid] = counts;
          draw(counts);
        }
      });
    });
  }

  /* locked row: expand in place with the reason, the quiz to pass, the best score and a button */
  function expandLocked(row, cid) {
    var next = row.nextElementSibling;
    if (next && next.classList.contains("cc-lock")) { next.remove(); return; }
    [].forEach.call(document.querySelectorAll(".cc-lock"), function (n) { n.remove(); });
    var panel = el("div", "cc-lock");
    panel.appendChild(el("p", null, "الدرس ده بيتفتح بعد ما تنجح في كويز الدرس اللي قبله."));
    var lid = (row.getAttribute("href") || "").replace(/^#l-/, "");
    var d = client();
    fetchLessons(cid, function (lessons) {
      var idx = lessons.map(function (l) { return l.id; }).indexOf(lid);
      var prev = idx > 0 ? lessons[idx - 1] : null;
      if (!prev) { panel.appendChild(el("p", "muted", "مفيش درس قبله في نفس الكورس.")); }
      else {
        panel.appendChild(el("p", null, "الكويز المطلوب: " + prev.title));
        var link = el("a", "cc-btn", "ابدأ الكويز");
        link.setAttribute("href", "#l-" + prev.id);
        link.setAttribute("data-quiz", "1");
        panel.appendChild(link);
        if (d) {
          d.from("lesson_quiz_results").select("score,total").eq("lesson_id", prev.id).order("created_at", { ascending: false }).limit(1).then(function (r) {
            var p = el("p", "muted");
            if (!r.error && r.data && r.data.length) {
              var s = r.data[0];
              var pc = s.total ? Math.round(s.score * 100 / s.total) : 0;
              p.textContent = "أفضل نتيجة ليك في الكويز ده: " + s.score + " من " + s.total + " (" + pc + "%).";
            } else {
              p.textContent = "لسه ماجاوبتش الكويز ده.";
            }
            panel.appendChild(p);
          });
        }
      }
      row.parentNode.insertBefore(panel, row.nextSibling);
      if (panel.scrollIntoView) panel.scrollIntoView({ block: "nearest" });
    });
  }

  function courseView(cid) {
    var grid = document.querySelector(".pair-cards") || (document.querySelector(".lv3-card") ? document.querySelector(".lv3-card").parentNode : null);
    if (!grid) return;
    [].forEach.call(grid.querySelectorAll(".pair-card:not(.lv3-card)"), function (card) { buildCard(card, cid); });
    [].forEach.call(grid.querySelectorAll(".pair-card.cc3:not(.lv3-card)"), function (card) { refreshCard(card, cid); });
    paintChips(cid);
    paintTop(cid);
  }

  /* ---------------- lesson view ---------------- */

  var lvBusy = false;
  function lessonView(lid) {
    var video = document.querySelector("main iframe.video") || document.querySelector("main .ds-facade")
      || document.querySelector("main .video") || document.querySelector("iframe.video");
    if (!video) return;                    // locked lesson or not rendered yet
    if (document.querySelector(".cc-split")) { quizJump(); return; }
    if (lvBusy) return;
    var d = client();
    if (!d) return;
    lvBusy = true;
    setTimeout(function () { lvBusy = false; }, 12000);
    document.body.classList.add("cc-lesson");
    d.from("lessons").select("id,course_id,title,position,unit").eq("id", lid).maybeSingle().then(function (r) {
      if (r.error || !r.data) { lvBusy = false; return; }
      var me = r.data;
      d.from("lessons").select("id,title,position,unit").eq("course_id", me.course_id).eq("published", true).order("position").then(function (s) {
        var list = (!s.error && s.data) ? s.data : [me];
        d.from("lesson_progress").select("lesson_id").then(function (p) {
          var done = {};
          if (!p.error && p.data) p.data.forEach(function (x) { done[x.lesson_id] = 1; });
          var unit = me.unit;
          var mates = unit == null ? list : list.filter(function (x) { return x.unit === unit; });
          /* رقم الوحدة = ترتيبها في الكورس، مش اسمها */
          var uord = 0;
          if (unit != null) {
            var uniq = [];
            list.forEach(function (x) { if (x.unit != null && uniq.indexOf(x.unit) < 0) uniq.push(x.unit); });
            uniq.sort(function (a, b) { return a - b; });
            uord = uniq.indexOf(unit) + 1;
          }
          var side = el("aside", "cc-side");
          side.appendChild(el("h4", null, unit == null ? "دروس الكورس" : "دروس الوحدة " + (uord || unit)));
          var ul = el("ul", null);
          mates.forEach(function (x, i) {
            var a = el("a", null);
            a.setAttribute("href", "#l-" + x.id);
            if (x.id === lid) a.classList.add("on");
            a.appendChild(el("span", "n", String(i + 1)));
            a.appendChild(el("span", "t", x.title));
            if (done[x.id]) a.appendChild(el("span", "k", "✓"));
            ul.appendChild(a);
          });
          side.appendChild(ul);

          lvBusy = false;
          if (document.querySelector(".cc-split")) return;
          var split = el("div", "cc-split");
          video.parentNode.insertBefore(split, video);
          /* العمود الشمال في حاوية لوحده، عشان نقل الخطوات جواه ميكسرش شبكة العمودين. */
          var mainCol = el("div", "cc-main");
          split.appendChild(mainCol);
          mainCol.appendChild(video);
          split.appendChild(side);

          var idx = list.map(function (x) { return x.id; }).indexOf(lid);
          var prev = idx > 0 ? list[idx - 1] : null;
          var next = idx >= 0 && idx < list.length - 1 ? list[idx + 1] : null;
          var pn = el("div", "cc-pn");
          var mk = function (l, dir) {
            if (!l) { var s = el("span", null, ""); s.appendChild(el("small", null, dir)); s.appendChild(el("b", null, "مفيش")); return s; }
            var a = el("a", null, "");
            a.setAttribute("href", "#l-" + l.id);
            a.appendChild(el("small", null, dir));
            a.appendChild(el("b", null, l.title));
            return a;
          };
          pn.appendChild(mk(prev, "الدرس السابق"));
          pn.appendChild(mk(next, "الدرس التالي"));
          [].forEach.call(document.querySelectorAll(".cc-pn"), function (n) { n.remove(); });
          split.parentNode.insertBefore(pn, split.nextSibling);
          /* على الديسكتوب بنمدّ العمودين على الدرس كله: بننقل باقي الخطوات جوه
             العمود الشمال، فالعمود الجانبي يفضل ثابت (sticky) لحد آخر الصفحة
             بدل ما يختفي مع نهاية الفيديو. الموبايل بيفضل زي ما هو. */
          if (!window.matchMedia("(max-width:999px)").matches) {
            var host = split.parentNode, node = host.nextElementSibling, moving = [];
            while (node) { var nx = node.nextElementSibling; if (!node.classList || !node.classList.contains("cc-pn")) moving.push(node); node = nx; }
            moving.forEach(function (n) { mainCol.appendChild(n); });
          }
          quizJump();
        });
      });
    });
  }

  function quizJump() {
    var want = false;
    try { want = sessionStorage.getItem("engOpenQuiz") === "1"; } catch (e) {}
    if (!want) return;
    var quiz = document.querySelector(".quiz");
    if (!quiz) return;
    try { sessionStorage.removeItem("engOpenQuiz"); } catch (e) {}
    quiz.scrollIntoView({ block: "center" });
    quiz.classList.add("cc-flash");
    setTimeout(function () { quiz.classList.remove("cc-flash"); }, 1800);
  }

  /* ---------------- wiring ---------------- */

  function tick() {
    style();
    var cid = courseId(), lid = lessonId();
    if (cid) courseView(cid);
    else if (lid) lessonView(lid);
  }

  document.addEventListener("click", function (ev) {
    var a = ev.target.closest ? ev.target.closest("a") : null;
    if (a && a.getAttribute("data-quiz") === "1") {
      try { sessionStorage.setItem("engOpenQuiz", "1"); } catch (e) {}
      return;
    }
    var row = ev.target.closest ? ev.target.closest(".pair-list .row.locked, .lv3-row.locked") : null;
    if (row) {
      var cid = courseId();
      if (cid) { ev.preventDefault(); expandLocked(row, cid); }
    }
  }, true);

  window.addEventListener("hashchange", function () { setTimeout(tick, 500); setTimeout(tick, 1800); });

  var n = 0;
  var iv = setInterval(function () { tick(); if (++n > 40) clearInterval(iv); }, 700);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", tick);
  else tick();
})();

/* ------------------------------------------------------------------
   طبقة الشكل الجديد (نظام تصميم Englirise): الشهور كروت تتفتح، الأحدث فوق
   والشهر الأول آخر الصفحة، وكل صف درس فيه أيقونة وشريحة حالة.
   قراءة وعرض بس — مفيش أي كتابة على الداتابيز.
   ------------------------------------------------------------------ */
(function () {
  "use strict";
  function decorate() {
    var grids = document.querySelectorAll(".pair-cards, .cu-wrap, .cu-months, #app > div");
    Array.prototype.forEach.call(grids, function (grid) {
      var cards = [].slice.call(grid.children).filter(function (x) {
        return x.classList && (x.classList.contains("pair-card") || x.classList.contains("cu-month"));
      });
      if (!cards.length) return;
      /* الشهور مقلوبة: الأحدث فوق، والشهر الأول آخر الصفحة تحت. */
      var reversed = cards.slice().reverse();
      var already = grid.getAttribute("data-ds-order") === "1";
      if (!already) {
        reversed.forEach(function (c) { grid.appendChild(c); });
        grid.setAttribute("data-ds-order", "1");
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll(".pair-list .row, .cu-item"), function (row) {
      if (row.getAttribute("data-ds-row")) return;
      row.setAttribute("data-ds-row", "1");
      var done = row.getAttribute("data-done") === "true";
      var locked = row.classList.contains("locked");
      var ic = document.createElement("span");
      ic.className = "ds-row-ic";
      ic.textContent = done ? "✓" : (locked ? "•" : "▸");
      row.insertBefore(ic, row.firstChild);
      var chip = document.createElement("span");
      chip.className = "ds-row-chip " + (done ? "ok" : (locked ? "lock" : "todo"));
      chip.textContent = done ? "تم" : (locked ? "مقفول" : "لم تتم المشاهدة");
      row.appendChild(chip);
    });
  }
  var n = 0;
  var iv = setInterval(function () { decorate(); if (++n > 60) clearInterval(iv); }, 800);
  document.addEventListener("DOMContentLoaded", decorate);
  window.addEventListener("hashchange", function () { setTimeout(decorate, 600); });
  decorate();
})();
