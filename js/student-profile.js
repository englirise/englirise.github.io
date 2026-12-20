/* Englirise: ملف الطالب — the student profile page.
   One read for the whole page: public.student_profile_bundle() (security invoker, stable).
   Every section is drawn from the student's own rows; nothing is calculated in the browser
   that the database already knows. A student with no data gets a calm empty state, not zeros.
   Read-only: this file never writes or sends anything. */
(function () {
  "use strict";

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };
  var PASS_MARK = 60;

  var SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  var SUPABASE_ANON = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmtDate(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d)) return "";
    try { return d.toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short", year: "numeric" }); }
    catch (e) { return d.toISOString().slice(0, 10); }
  }
  function num(n) {
    n = Number(n) || 0;
    try { return n.toLocaleString("ar-EG-u-nu-latn"); } catch (e) { return String(n); }
  }
  function client() {
    if (window.__sb && typeof window.__sb.rpc === "function") return window.__sb;
    if (typeof supabase === "undefined") return null;
    window.__sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON, {
      auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage,
              lock: function (name, timeout, fn) { return fn(); } }
    });
    return window.__sb;
  }

  function drawIdentity(me) {
    var box = document.getElementById("pf-id");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var name = (me && me.full_name) || "طالب Englirise";
    var initial = name.trim().charAt(0) || "E";
    var row = el("div", "pf-id");
    row.appendChild(el("div", "pf-av", initial));
    var mid = el("div", "");
    mid.appendChild(el("p", "pf-name", name));
    var g = el("span", "pf-grade", GRADES[(me && me.grade) || ""] || "الصف مش محدد");
    mid.appendChild(g);
    row.appendChild(mid);
    box.replaceChildren(row, el("div", "pf-hr"));
  }

  var lastAvailable = 0;

  function drawPoints(points) {
    var box = document.getElementById("pf-points");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var available = Number(points && points.available) || 0;
    lastAvailable = available;
    var h = el("h3", "", "رصيد النقاط الحالي");
    var big = el("div", "pf-big", num(available));
    big.appendChild(el("span", "", "نقطة"));
    box.replaceChildren(h, big, el("p", "pf-src", "متاح للاستخدام"));
    if (available > 0) {
      var a = el("a", "pf-btn", "عرض سجل النقاط");
      a.href = "#pf-ledger";
      box.appendChild(a);
    } else {
      box.appendChild(el("p", "pf-note", "أول ما تخلص درس أو امتحان، نقاطك هتظهر هنا."));
    }
  }

  function drawRank(rank) {
    var box = document.getElementById("pf-rank");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var h = el("h3", "", "الترتيب على الصف");
    if (rank && rank.points == null) {
      box.replaceChildren(h, el("p", "pf-note", "مفيش ترتيب لحسابك."));
      return;
    }
    var rn = rank && rank.me != null ? Number(rank.me) : null;
    /* ترتيب «#1 من 1» مش معنى — بنعرض حالة فاضية لحد ما يبقى في طلبة فعلاً */
    if (rn && Number(rank.of) <= 1) {
      box.replaceChildren(h, el("p", "pf-note", "لسه مفيش ترتيب — أول ما يبقى في طلبة تانيين بيحلّوا، ترتيبك هيظهر هنا."));
      return;
    }
    var big = el("div", "pf-big", rn ? "#" + num(rn) : "—");
    if (rank && rank.of) big.appendChild(el("span", "", "من " + num(rank.of)));
    box.replaceChildren(h, big);
    if (rank && rank.points != null) box.appendChild(el("p", "pf-src", "بنقاط الترتيب: " + num(rank.points)));
    if (!rn) {
      var hasPoints = Number(rank && rank.points) > 0 || lastAvailable > 0;
      box.appendChild(el("p", "pf-note", hasPoints
        ? "ترتيبك بيتحدّث كل يوم."
        : "ترتيبك بيبدأ يظهر لما تجمع نقاط."));
    }
  }

  function drawRankBar(rank) {
    var box = document.getElementById("pf-rankbar");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var mine = Number(rank && rank.points) || 0;
    var cutoff = Number(rank && rank.cutoff) || 0;
    var top = Number(rank && rank.top) || 20;
    var rn = rank && rank.me != null ? Number(rank.me) : null;
    if (rank && rank.points == null) {
      box.replaceChildren(el("p", "pf-empty", "الترتيب بيتحسب لحسابات الطلبة، مش لحساب المدرّس."));
      return;
    }
    if (!rn) {
      var msg = Number(rank && rank.need) > 0
        ? "لسه مفيش ترتيب — محتاج " + num(rank.need) + " نقطة تدخل أفضل " + top + "."
        : "لسه مفيش ترتيب — بيتحدّث يوميًا.";
      box.replaceChildren(el("p", "pf-empty", msg));
      return;
    }
    var inTop = cutoff > 0 && mine >= cutoff;
    var pct = cutoff > 0 ? Math.max(3, Math.min(100, Math.round(mine * 100 / cutoff))) : 0;
    var bar = el("div", "pf-bar");
    var fill = el("i", "");
    fill.style.width = (inTop ? 100 : pct) + "%";
    bar.appendChild(fill);
    var lbl = el("div", "pf-barlbl");
    lbl.appendChild(el("span", "", rank && rank.me ? "#" + num(rank.me) : "—"));
    lbl.appendChild(el("span", "", "Top " + top));
    var line = el("p", "pf-note", "");
    if (inTop) line.textContent = "إنت في أفضل " + top + " في صفك 🎉";
    else if (cutoff > 0) line.textContent = "وقت آخر تحديث، كان فاضلك " + num(rank.need) + " نقطة لدخول أفضل " + top;
    else line.textContent = "أول ما الطلاب يبدأوا يجمعوا نقاط، الترتيب هيظهر هنا.";
    box.replaceChildren(bar, lbl, line, el("p", "pf-note", "يتم تحديث بيانات الترتيب بشكل يومي."));
  }

  function drawExams(ex) {
    var box = document.getElementById("pf-exams");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var total = Number(ex && ex.total) || 0;
    var head = el("h2", "pf-h", "الدرجات");
    if (!total) {
      box.replaceChildren(head, el("p", "pf-empty", "لسه مفيش امتحانات متصححة. أول امتحان تخلصه هتلاقي درجتك هنا."));
      return;
    }
    var chips = el("div", "pf-ex");
    function chip(v, t, cls) {
      var c = el("div", "pf-chip" + (cls ? " " + cls : ""));
      c.appendChild(el("b", "", num(v)));
      c.appendChild(el("span", "", t));
      return c;
    }
    chips.appendChild(chip(total, "امتحان"));
    chips.appendChild(chip(Number(ex.passed) || 0, "ناجح", "ok"));
    chips.appendChild(chip(Number(ex.failed) || 0, "راسب", "no"));

    var hist = (ex.history || []).slice(0, 12).reverse();
    var chart = el("div", "pf-chart");
    hist.forEach(function (r) {
      var tot = Number(r.total) || 0;
      var pct = tot > 0 ? Math.round(Number(r.score) * 100 / tot) : 0;
      var bar = el("div", pct >= PASS_MARK ? "" : "fail");
      bar.style.height = Math.max(6, Math.min(100, pct)) + "%";
      var tag = el("i", "", pct + "%");
      bar.appendChild(tag);
      bar.title = (r.title || "امتحان") + " — " + r.score + "/" + r.total + " · " + fmtDate(r.at);
      chart.appendChild(bar);
    });
    box.replaceChildren(head, chips);
    if (hist.length) box.appendChild(chart);
  }

  function drawLessons(list) {
    var box = document.getElementById("pf-lessons");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var head = el("h2", "pf-h", "آخر الحصص");
    if (!list || !list.length) {
      box.replaceChildren(head, el("p", "pf-empty", "لسه مفتحتش حصة. ابدأ من كورساتي وهتلاقي آخر حصصك هنا."));
      return;
    }
    var rows = el("div", "pf-rows");
    list.forEach(function (l) {
      var row = el("a", "pf-row");
      row.href = "course.html#l-" + l.id;
      var t = el("div", "pf-rt");
      t.appendChild(el("b", "", l.title || "درس"));
      t.appendChild(el("span", "", (l.course ? l.course + " · " : "") + fmtDate(l.at)));
      row.appendChild(t);
      if (l.has_quiz && !l.quiz_passed) row.appendChild(el("span", "pf-lock", "مغلقة لحين إنهاء الكويز"));
      rows.appendChild(row);
    });
    box.replaceChildren(head, rows);
  }

  function drawLedger(list) {
    var box = document.getElementById("pf-ledger");
    if (!box) return;
    box.removeAttribute("aria-busy");
    var head = el("h2", "pf-h", "النقاط");
    if (!list || !list.length) {
      box.replaceChildren(head, el("p", "pf-empty", "مفيش حركة نقاط لسه. كل درس تخلصه وكل امتحان تنجح فيه بيسجل هنا."));
      return;
    }
    var kindLabel = { lesson: "درس", exam: "امتحان", study: "مذاكرة" };
    var tbl = el("table", "pf-tbl");
    var thead = el("thead", "");
    var tr = el("tr", "");
    ["النشاط", "النوع", "الكورس", "التاريخ", ""].forEach(function (t) { tr.appendChild(el("th", "", t)); });
    thead.appendChild(tr);
    var tb = el("tbody", "");
    list.forEach(function (r) {
      var row = el("tr", "");
      row.appendChild(el("td", "", r.title || ""));
      row.appendChild(el("td", "", kindLabel[r.kind] || r.kind || ""));
      row.appendChild(el("td", "", r.course || "—"));
      row.appendChild(el("td", "", fmtDate(r.at)));
      row.appendChild(el("td", "pf-pts", num(r.points) + " نقطة"));
      tb.appendChild(row);
    });
    tbl.appendChild(thead);
    tbl.appendChild(tb);
    box.replaceChildren(head, tbl);
  }

  function failAll(message) {
    ["pf-id", "pf-points", "pf-rank", "pf-rankbar", "pf-exams", "pf-lessons", "pf-ledger"].forEach(function (id) {
      var b = document.getElementById(id);
      if (!b) return;
      b.removeAttribute("aria-busy");
      b.replaceChildren(el("p", "pf-empty", message));
    });
  }

  /* آخر نسخة ناجحة من ملف الطالب: بتترسم على طول، والقراءة الجديدة بتحل
     مكانها بس لو حصل فرق. الهيكل بيظهر أول زيارة بس. */
  var CACHE_KEY = "profile:bundle";
  function paintAll(d) {
    drawIdentity(d.me);
    drawPoints(d.points);
    drawRank(d.rank);
    drawRankBar(d.rank);
    drawExams(d.exams);
    drawLessons(d.lessons);
    drawLedger(d.ledger);
  }

  async function start() {
    var db = client();
    if (!db) { failAll("الصفحة مش قادرة تحمّل دلوقتي. جرّب تحديث الصفحة."); return; }
    var cached = null;
    try { cached = window.EngVC ? window.EngVC.get(CACHE_KEY) : null; } catch (e) { cached = null; }
    if (cached && cached.d) { try { paintAll(cached.d); } catch (e) {} }
    var session = null;
    try {
      session = window.engSessionReady
        ? await window.engSessionReady()
        : (await db.auth.getSession()).data.session;
    } catch (e) {}
    if (!session) {
      location.replace("course.html");
      return;
    }
    var r;
    try { r = await db.rpc("student_profile_bundle"); }
    catch (e) { r = null; }
    if (!r || r.error || !r.data) {
      if (cached && cached.d) return;   /* عندنا نسخة معروضة: مابنقلبش الصفحة لرسالة خطأ */
      failAll("مش قادرين نحمّل ملفك دلوقتي. جرّب تحديث الصفحة بعد شوية.");
      return;
    }
    var d = r.data;
    var sig = window.EngVC ? window.EngVC.sig(d) : JSON.stringify(d);
    if (!cached || (window.EngVC && window.EngVC.sig(cached.d) !== sig)) paintAll(d);
    try { if (window.EngVC) window.EngVC.set(CACHE_KEY, d); } catch (e) {}
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
