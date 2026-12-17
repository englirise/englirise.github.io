/* Englirise: طابور التصحيح 🗂️ — كارت واحد في أدوات الصف بيجمع كل حاجة مستنية
   تصحيح (غرفة الكتابة، تسجيلات الصوت، تسليم الواجبات، إجابات الامتحانات المكتوبة)،
   الأقدم الأول، مع عبارات جاهزة يضغط عليها بدل ما يكتب. قراءة بس: التصحيح نفسه
   بيتم في الكارت المخصص له، والكارت ده بيفتح عليه.

   ملاحظة مهمة: كل جدول له عمود وقت مختلف — writing_submissions و voice_recordings
   عندهم created_at، لكن assignment_submissions و exam_written_answers عندهم
   submitted_at بس. عشان كده عمود الوقت متعرّف مرة واحدة في KINDS (ts) وبيتستخدم
   في الترتتيب وفي ترتيب الطابور وفي عمر الصف. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__cqLoaded) return;
  window.__cqLoaded = 1;

  var ID = "cq-card";
  var loadVersion = 0, activeUid = null, authBound = false;
  var KINDS = [
    { table: "writing_submissions", label: "غرفة الكتابة", icon: "✍️", target: "تصحيح غرفة الكتابة", ts: "created_at" },
    { table: "voice_recordings", label: "تسجيل صوتي", icon: "🎙️", target: null, ts: "created_at" },
    { table: "assignment_submissions", label: "تسليم واجب", icon: "📝", target: null, ts: "submitted_at" },
    { table: "exam_written_answers", label: "إجابة امتحان", icon: "🧾", target: null, ts: "submitted_at" }
  ];

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function anchor() {
    var cards = document.querySelectorAll(".my-courses");
    for (var i = 0; i < cards.length; i++) {
      var t = cards[i].textContent || "";
      if (t.indexOf("أكواد تفعيل الكورسات") >= 0 || t.indexOf("دفتر الحسابات") >= 0) return cards[i];
    }
    return null;
  }
  function age(iso) {
    if (!iso) return "";
    var ms = Date.parse(iso);
    if (isNaN(ms)) return "";
    var d = Math.floor((Date.now() - ms) / 86400000);
    if (d <= 0) return "النهاردة";
    if (d === 1) return "امبارح";
    return "من " + d + " يوم";
  }
  function stamp(kind, row) { return (row && row[kind.ts]) || ""; }
  function pendingOf(rows, kind) {
    return rows.filter(function (r) {
      if (!r) return false;
      var fb = r.feedback;
      var marked = r.marked_at || r.graded_at || r.checked_at;
      if (fb != null && String(fb).trim() !== "") return false;
      if (marked != null) return false;
      return true;
    }).map(function (r) { return { kind: kind, row: r, at: stamp(kind, r) }; });
  }
  function sortItems(items) {
    return items.sort(function (p, q) {
      var a = Date.parse(p.at), b = Date.parse(q.at);
      if (isNaN(a)) a = 0;
      if (isNaN(b)) b = 0;
      return a - b;
    });
  }

  function draw(card, items, names, phrases, failed) {
    var body = card.querySelector(".cq-body");
    if (!body) return;
    body.textContent = "";

    var msg;
    if (items.length) msg = items.length + " حاجة مستنية تصحيح، الأقدم الأول.";
    else if (failed && failed.length) msg = "مش عارف أحمّل الطابور دلوقتي.";
    else msg = "مفيش حاجة مستنية تصحيح دلوقتي ✅";
    var head = el("p", "", msg);
    head.style.cssText = "margin:0;font-size:.9rem;opacity:.9";
    body.appendChild(head);

    if (failed && failed.length) {
      var warn = el("p", "", "مش قادر أحمّل: " + failed.join("، ") + " — الطابور ناقص، جرّب تحديث الصفحة.");
      warn.style.cssText = "margin:0;font-size:.82rem;color:#ffb4a2";
      body.appendChild(warn);
    }

    items.slice(0, 15).forEach(function (it) {
      var r = it.row;
      var row = el("div");
      row.style.cssText = "display:grid;gap:2px;padding-top:8px;border-top:1px solid var(--edge,var(--navy-700))";
      var line1 = el("div");
      line1.style.cssText = "display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;font-size:.9rem";
      line1.appendChild(el("b", "", it.kind.icon + " " + it.kind.label));
      line1.appendChild(el("span", "", (names[r.user_id] || "طالب") + " · " + age(it.at)));
      row.appendChild(line1);
      var snippet = r.body || r.answer_text || r.text || r.answer || r.note || r.storage_path || "";
      if (snippet) {
        var p = el("p", "", String(snippet).slice(0, 140));
        p.style.cssText = "margin:0;font-size:.84rem;opacity:.8";
        if (!/[\u0600-\u06FF]/.test(String(snippet).slice(0, 20))) p.setAttribute("dir", "ltr");
        row.appendChild(p);
      }
      body.appendChild(row);
    });

    if (phrases.length) {
      var ph = el("div");
      ph.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;padding-top:10px;border-top:1px solid var(--edge,var(--navy-700))";
      phrases.slice(0, 6).forEach(function (p) {
        var b = el("button", "", p.title || String(p.body || "").slice(0, 24));
        b.type = "button";
        b.style.cssText = "font:inherit;font-size:.82rem;padding:6px 10px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
        b.addEventListener("click", function () {
          var txt = p.body || "";
          try { navigator.clipboard.writeText(txt); } catch (e) {}
          b.textContent = "اتنسخت ✓";
          setTimeout(function () { b.textContent = p.title || txt.slice(0, 24); }, 1600);
        });
        ph.appendChild(b);
      });
      body.appendChild(ph);
      var note = el("p", "", "اضغط العبارة تتنسخ، والصقها في خانة التصحيح.");
      note.style.cssText = "margin:0;font-size:.8rem;opacity:.75";
      body.appendChild(note);
    }
  }

  function load() {
    var client = sb(), a = anchor();
    if (!client || !a) return false;
    if (document.getElementById(ID)) return true;
    if (!client.auth || !client.auth.getSession) return false;
    if (!authBound && client.auth.onAuthStateChange) {
      authBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeUid) return;
        activeUid = uid;
        loadVersion++;
        var old = document.getElementById(ID);
        if (old) old.remove();
        if (uid) setTimeout(load, 0);
      });
    }
    var version = ++loadVersion;
    client.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid || version !== loadVersion) return;
      var admin = await client.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
      var latest = await client.auth.getSession();
      var current = latest && latest.data && latest.data.session;
      if (version !== loadVersion || !current || !current.user || current.user.id !== uid || !admin || admin.error || !admin.data) return;
      activeUid = uid;

      var card = el("div", "my-courses");
      card.id = ID;
      card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
      card.appendChild(el("h4", "", "طابور التصحيح 🗂️"));
      var body = el("div", "cq-body");
      body.appendChild(el("p", "", "بنجهّز الطابور..."));
      card.appendChild(body);
      var freshAnchor = anchor();
      if (!freshAnchor || document.getElementById(ID) || version !== loadVersion) return;
      freshAnchor.parentNode.insertBefore(card, freshAnchor.nextSibling);

      var jobs = KINDS.map(function (k) {
        return client.from(k.table).select("*").order(k.ts, { ascending: true }).limit(50)
          .then(function (r) {
            if (r && r.error) return { kind: k, rows: [], error: r.error.message || "خطأ في القراءة" };
            return { kind: k, rows: (r && r.data) || [] };
          }, function (e) {
            return { kind: k, rows: [], error: (e && e.message) || "مشكلة في الاتصال" };
          });
      });

      Promise.all(jobs).then(async function (res) {
        var check = await client.auth.getSession();
        var active = check && check.data && check.data.session;
        if (version !== loadVersion || !active || !active.user || active.user.id !== uid) {
          if (card.parentNode) card.remove();
          return;
        }
        var items = [], failed = [];
        res.forEach(function (x) {
          if (x.error) failed.push(x.kind.label);
          else items = items.concat(pendingOf(x.rows, x.kind));
        });
        sortItems(items);
        var ids = {};
        items.forEach(function (it) { if (it.row.user_id) ids[it.row.user_id] = 1; });
        var idList = Object.keys(ids);
        var namesP = idList.length
          ? client.from("profiles").select("id,full_name").in("id", idList).then(function (r) {
              var m = {};
              ((r && !r.error && r.data) || []).forEach(function (p) { m[p.id] = p.full_name; });
              return m;
            }, function () { return {}; })
          : Promise.resolve({});
        var phP = client.from("canned_replies").select("id,title,body").limit(12)
          .then(function (r) { return (r && !r.error && r.data) || []; }, function () { return []; });
        Promise.all([namesP, phP]).then(async function (x) {
          var finalSession = await client.auth.getSession();
          var finalUser = finalSession && finalSession.data && finalSession.data.session && finalSession.data.session.user;
          if (version !== loadVersion || !finalUser || finalUser.id !== uid) {
            if (card.parentNode) card.remove();
            return;
          }
          if (card.isConnected) draw(card, items, x[0], x[1], failed);
        });
      });
    }).catch(function () {
      if (version === loadVersion) {
        var failedCard = document.getElementById(ID);
        if (failedCard) failedCard.remove();
      }
    });
    return true;
  }

  var tries = 0;
  (function wait() {
    if (load()) return;
    if (++tries > 60) return;
    setTimeout(wait, 700);
  })();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_correction_queue); window.__mtd_correction_queue = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}

  window.__cq = { KINDS: KINDS, age: age, stamp: stamp, pendingOf: pendingOf, sortItems: sortItems, load: load };
})();
