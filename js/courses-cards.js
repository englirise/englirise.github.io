/* Englirise: كروت «كورساتي».
   بيحوّل قايمة الصفوف (اسم + وصف) لكروت فيها: عدد الدروس، عدد الامتحانات، شريط تقدم
   الطالب، وزرار واحد «الدخول للكورس». الأرقام كلها من القاعدة (lessons / exams /
   lesson_progress)، ومفيش أي كتابة. لو أي قراءة فشلت بيسيب القايمة زي ما هي. */
(function () {
  "use strict";
  if (window.__engCourseCards) return;
  window.__engCourseCards = true;
  if (!/course\.html$/.test(location.pathname)) return;

  var SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  var SUPABASE_ANON = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var CSS = [
    ".cc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:12px;margin:0 0 16px}",
    ".cc-card{display:flex;flex-direction:column;gap:8px;background:var(--surface);border:1px solid var(--line);border-radius:18px;padding:16px 16px 14px;text-decoration:none;color:inherit}",
    ".cc-card:hover{border-color:var(--accent)}",
    ".cc-t{font-weight:700;font-size:1.02rem;margin:0}",
    ".cc-d{color:var(--muted);font-size:.85rem;margin:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}",
    ".cc-meta{display:flex;gap:10px;flex-wrap:wrap;font-size:.8rem;color:var(--muted)}",
    ".cc-meta b{color:var(--text);font-weight:600}",
    ".cc-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin-top:2px}",
    ".cc-bar i{display:block;height:100%;background:var(--accent);border-radius:99px}",
    ".cc-go{margin-top:6px;display:inline-flex;justify-content:center;align-items:center;gap:6px;padding:9px 14px;border-radius:12px;background:var(--accent);color:var(--navy-900);font-weight:700;font-size:.9rem;border:0}",
    ".cc-cover{position:relative;height:132px;border-radius:14px;overflow:hidden;background:linear-gradient(135deg,#0E1F31,#14304C)}",
    ".cc-cover:before{content:\"\";position:absolute;inset:0;background-image:repeating-linear-gradient(135deg,rgba(255,255,255,.05) 0 1px,transparent 1px 16px)}",
    ".cc-cover .cc-cv-g{position:absolute;inset-inline-start:14px;top:12px;font-size:.72rem;font-weight:700;color:var(--muted);letter-spacing:.02em;z-index:2}",
    ".cc-cover .cc-cv-t{position:absolute;inset-inline-start:14px;inset-inline-end:14px;bottom:12px;font-size:1.12rem;font-weight:800;line-height:1.3;color:var(--text);z-index:2}",
    ".cc-grid.single{grid-template-columns:1fr;max-width:760px;margin:0 auto}",
    ".cc-cover:after{content:\"\";position:absolute;width:150px;height:150px;border-radius:50%;inset-inline-end:-40px;top:-60px;background:radial-gradient(circle,rgba(18,200,220,.35),transparent 65%)}",
    ".cc-cover:before{content:\"\";position:absolute;width:90px;height:90px;border-radius:22px;transform:rotate(18deg);inset-inline-start:-24px;bottom:-40px;border:1px solid rgba(255,255,255,.14)}",
    ".cc-cover b{position:absolute;inset-inline-start:14px;bottom:10px;font-size:1.5rem;font-weight:800;color:var(--text);opacity:.92}",
    ".cc-cover i{position:absolute;inset-inline-end:12px;top:10px;font-style:normal;font-size:.72rem;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:99px;padding:2px 8px;background:rgba(5,12,20,.4)}",
    ".cc-pct{font-size:.78rem;color:var(--muted)}"
  ].join("");

  function injectCss() {
    if (document.getElementById("cc-css")) return;
    var s = document.createElement("style");
    s.id = "cc-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* قراءة بس عبر REST مباشرة: من غير أي عميل supabase تاني على نفس مفاتيح الجلسة،
     عشان مفيش تعارض على قفل التوكن مع عميل الصفحة. */
  function token() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var j = JSON.parse(raw);
      return (j && j.access_token) || null;
    } catch (e) { return null; }
  }
  function userId() {
    try {
      var raw = localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token");
      if (!raw) return null;
      var j = JSON.parse(raw);
      return (j && j.user && j.user.id) || null;
    } catch (e) { return null; }
  }
  function q(path, auth) {
    var h = { apikey: SUPABASE_ANON };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: h }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json();
    });
  }

  /* أعداد الدروس والامتحانات للزائر: من دالة public_counts. */
  function rpcCounts(auth) {
    var h = { apikey: SUPABASE_ANON, "Content-Type": "application/json" };
    if (auth) h.Authorization = "Bearer " + auth;
    return fetch(SUPABASE_URL + "/rest/v1/rpc/public_counts", { method: "POST", headers: h, body: "{}" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (typeof j === "string") { try { j = JSON.parse(j); } catch (e) { j = null; } } return j; });
  }

  function txt(n) { try { return Number(n || 0).toLocaleString("ar-EG"); } catch (e) { return String(n || 0); } }

  async function paint(list) {
    if (list.dataset.ccDone) return;
    var rows = [].slice.call(list.querySelectorAll("a.row"));
    if (!rows.length) return;
    var ids = rows.map(function (r) { return (r.getAttribute("href") || "").replace("#c-", ""); }).filter(Boolean);
    if (!ids.length) return;
    var tok = token();
    var uid = userId();
    var grade = null;
    if (uid && tok) {
      var pr = await q("profiles?select=grade&id=eq." + uid, tok).catch(function () { return null; });
      grade = (pr && pr[0] && pr[0].grade) || null;
    }
    var out = await Promise.all([
      /* الزائر مالوش صلاحية على الجدولين، فمش بنبعت النداء أصلًا — الأعداد بتيجي من rpcCounts. */
      (uid && tok) ? q("lessons?select=id,course_id&published=eq.true&course_id=in.(" + ids.join(",") + ")", tok).catch(function () { return null; }) : Promise.resolve([]),
      (uid && tok && grade) ? q("exams?select=id&published=eq.true&grade=eq." + grade, tok).catch(function () { return null; }) : Promise.resolve([]),
      rpcCounts(tok).catch(function () { return null; }),
      (uid && tok) ? q("lesson_progress?select=lesson_id&user_id=eq." + uid, tok).catch(function () { return null; }) : Promise.resolve([])
    ]);
    var counts = out[2] || {};
    if (!out[0] && !counts.lessons) return;
    var lessons = out[0] || [];
    var exams = out[1] || [];
    var done = {};
    (out[3] || []).forEach(function (p) { done[p.lesson_id] = true; });
    var perCourse = {};
    lessons.forEach(function (l) {
      var c = perCourse[l.course_id] || (perCourse[l.course_id] = { total: 0, done: 0 });
      c.total += 1;
      if (done[l.id]) c.done += 1;
    });
    var gradeExams = exams.length || (grade && counts.exams ? (counts.exams[grade] || 0) : 0);
    if (!lessons.length && counts.lessons) { Object.keys(counts.lessons).forEach(function (k) { perCourse[k] = { total: counts.lessons[k], done: 0 }; }); }

    var grid = document.createElement("div");
    grid.className = "cc-grid" + (rows.length === 1 ? " single" : "");
    rows.forEach(function (row, i) {
      var id = ids[i];
      var title = (row.querySelector(".t") || {}).textContent || "كورس";
      var desc = (row.querySelector(".d") || {}).textContent || "";
      var c = perCourse[id] || { total: 0, done: 0 };
      var pct = c.total ? Math.round(c.done * 100 / c.total) : 0;
      var card = document.createElement("a");
      card.className = "cc-card";
      card.href = row.getAttribute("href") || "#";
      card.dataset.title = title;
      var cover = document.createElement("div"); cover.className = "cc-cover";
      var cvGrade = document.createElement("span"); cvGrade.className = "cc-cv-g"; cvGrade.textContent = (row.dataset.grade || ""); cover.appendChild(cvGrade);
      var cvTitle = document.createElement("b"); cvTitle.className = "cc-cv-t"; cvTitle.textContent = title.trim(); cover.appendChild(cvTitle);
      card.appendChild(cover);
      var t = document.createElement("p"); t.className = "cc-t"; t.textContent = title; card.appendChild(t);
      if (desc) { var d = document.createElement("p"); d.className = "cc-d"; d.textContent = desc; card.appendChild(d); }
      var meta = document.createElement("div"); meta.className = "cc-meta";
      /* كورس «مهارات اللغة» محتواه مقاطع استماع مش دروس في جدول lessons،
         فكان بيطلع «٠ درس». بنكتب اللي فيه فعلاً: ٦٠ مقطع أمريكي + ٣٦ بريطاني. */
      if ((row.dataset.grade || "").toLowerCase() === "skills" && !c.total) {
        meta.appendChild(withBold("96", " مقطع استماع"));
      } else {
        meta.appendChild(withBold(txt(c.total), " درس"));
      }
      meta.appendChild(withBold(txt(gradeExams), " امتحان في الصف"));
      meta.appendChild(withBold(txt(c.done), " خلصتهم"));
      card.appendChild(meta);
      var pctEl = document.createElement("span"); pctEl.className = "cc-pct"; pctEl.textContent = pct + "% مكتمل";
      card.appendChild(pctEl);
      var bar = document.createElement("div"); bar.className = "cc-bar";
      var fill = document.createElement("i"); fill.style.width = pct + "%"; bar.appendChild(fill);
      card.appendChild(bar);
      var go = document.createElement("span"); go.className = "cc-go"; go.textContent = "الدخول للكورس"; card.appendChild(go);
      grid.appendChild(card);
    });
    list.dataset.ccDone = "1";
    /* الصفحة ممكن تكون اتغيّرت والقايمة القديمة اتشالت من الـDOM قبل ما
       البيانات ترجع (مثلًا الطالب فتح كورس). بنسيبها بدل ما نرمي استثناء. */
    if (!list.parentNode) return;
    list.parentNode.replaceChild(grid, list);
    var input = document.querySelector(".course-search");
    if (input && !input.dataset.ccWired) {
      input.dataset.ccWired = "1";
      var filter = function () {
        var term = (input.value || "").trim().toLocaleLowerCase();
        [].forEach.call(grid.children, function (card) {
          card.hidden = !!term && String(card.dataset.title || "").toLocaleLowerCase().indexOf(term) === -1;
        });
      };
      input.addEventListener("input", filter);
      filter();
    }
  }

  function withBold(num, label) {
    var s = document.createElement("span");
    var b = document.createElement("b"); b.textContent = num; s.appendChild(b);
    s.appendChild(document.createTextNode(label));
    return s;
  }

  function boot() {
    injectCss();
    var list = document.querySelector(".course-list");
    if (list) { paint(list); return; }
    var obs = new MutationObserver(function () {
      var l = document.querySelector(".course-list");
      if (l) { obs.disconnect(); paint(l); }
    });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(function () { obs.disconnect(); }, 20000);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
