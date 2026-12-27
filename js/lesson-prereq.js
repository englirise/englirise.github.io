/* Englirise: prerequisite gate for lessons (preview).
   Companion to supabase_lesson_prereq.sql + its rollback file.

   What it does on course.html:
   - asks the server for each lesson's state with my_lesson_state(lesson_id)
   - a locked lesson row gets a lock chip that names the lesson whose quiz has to be
     passed, and a "اطلب من المدرس يفتح الحصة" button that raises one of our existing tickets
   - the teacher (admin) sees the open requests with one "افتح الحصة" button that
     writes public.lesson_unlocks for that one student and closes the ticket

   lesson-layout-v2.js injects this file on every course.html visit, so a locked lesson
   says why it is locked on a normal student visit instead of silently showing no video.
   ?prereq=0 is the kill switch for one visit; reverting this file restores the preview.
*/
(function () {
  "use strict";

  var qs = new URLSearchParams(location.search);
  function adminNow() {
    try { if (typeof isAdmin !== "undefined" && isAdmin === true) return true; } catch (e) {}
    var P = window.EnglirisePerm;
    try { return !!(P && P.isAdmin && P.isAdmin()); } catch (e) { return false; }
  }
  // Named viewerAdmin on purpose: a local called isAdmin would shadow the page's own
  // global binding and adminNow() would read this module's variable instead of it.
  // Live for everyone now. ?prereq=0 turns it off for one visit.
  if (qs.get("prereq") === "0") return;
  if (!/course\.html$/.test(location.pathname)) return;

  var REQ_PREFIX = "فتح حصة: ";
  var STATE_TTL = 60000;   // remember each lesson's state for a minute
  var stateCache = {};     // lesson id -> {v: "locked" | "open", t: timestamp}
  var statePending = {};   // lesson ids with a state request in flight
  var ID_TAG = "#L:"; // the lesson id rides along in the ticket's first message

  function getDb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof dbc !== "undefined") return dbc; } catch (e) {}
    try { if (typeof db !== "undefined") return db; } catch (e) {}
    try { if (typeof client !== "undefined") return client; } catch (e) {}
    return null;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var css = "" +
    ".lpr-lock{display:inline-flex;align-items:center;gap:6px;font-size:12px;" +
    "color:var(--brand-500);background:rgba(18,200,220,.10);border:1px solid rgba(18,200,220,.35);" +
    "border-radius:999px;padding:3px 10px;margin-inline-start:8px;white-space:nowrap}" +
    ".lpr-ask{display:block;margin:8px 12px 0;font-size:13px;color:#8FA3B8;line-height:1.7}" +
    ".lpr-btn{margin-top:6px;background:transparent;color:var(--brand-500);border:1px solid var(--brand-500);" +
    "border-radius:10px;padding:7px 14px;font:inherit;font-size:13px;cursor:pointer}" +
    ".lpr-btn:disabled{opacity:.55;cursor:default}" +
    ".lpr-note{font-size:12px;color:#8FA3B8;margin-top:4px}" +
    ".lpr-panel{border:1px solid #1b2d42;background:var(--navy-900);border-radius:12px;padding:14px;margin:14px 0}" +
    ".lpr-panel h4{margin:0 0 8px;font-size:14px;color:#e8eef5}" +
    ".lpr-row{display:flex;justify-content:space-between;align-items:center;gap:10px;" +
    "padding:8px 0;border-top:1px solid #1b2d42;font-size:13px;color:#c9d6e4}";

  function style() {
    if (document.getElementById("lpr-css")) return;
    var s = document.createElement("style");
    s.id = "lpr-css";
    s.textContent = css;
    document.head.appendChild(s);
  }

  // The lesson rows the page already draws: <a class="row lv3-row" href="#l-<id>">
  function lessonRows() {
    return Array.prototype.slice.call(document.querySelectorAll('.course-list .row, .lv3 a.row, a.row[href^="#l-"]'));
  }

  function lessonIdFromRow(row) {
    var m = (row.getAttribute("href") || "").match(/#l-([0-9a-f-]{8,})/i);
    return m ? m[1] : null;
  }

  function askTeacher(row, lessonId, lessonTitle, after) {
    var box = el("div", "lpr-ask");
    var btn = el("button", "lpr-btn", "اطلب من المدرس يفتح الحصة");
    var note = el("div", "lpr-note", "");
    var pendingTicketId = null;
    var sending = false;
    btn.type = "button";

    function sendMessage(d, ticketId) {
      return d.from("ticket_messages").insert({
        ticket_id: ticketId,
        sender: "student",
        body: "الحصة «" + (lessonTitle || "") + "» مقفولة عندي ومش عارف أعدي الكويز اللي قبلها. ممكن تفتحهالي؟\n" + ID_TAG + lessonId
      }).then(function (r) {
        if (r && r.error) throw r.error;
        note.textContent = "وصل طلبك للمدرس. هتلاقي الرد في التذاكر.";
        btn.textContent = "اتبعت ✓";
        btn.disabled = true;
      });
    }

    btn.addEventListener("click", function () {
      var d = getDb();
      if (!d) { note.textContent = "مش قادر أوصل للسيرفر دلوقتي. جرّب تاني بعد شوية."; return; }
      if (sending || btn.disabled) return;
      sending = true;
      btn.disabled = true;
      note.textContent = "بنبعت طلبك…";

      var create = pendingTicketId
        ? Promise.resolve({ data: { id: pendingTicketId } })
        : d.from("tickets").insert({ subject: REQ_PREFIX + (lessonTitle || "حصة") }).select("id").maybeSingle();

      create.then(function (r) {
        if (!r || r.error || !r.data || !r.data.id) throw (r && r.error) || new Error("ticket-create-failed");
        pendingTicketId = r.data.id;
        return sendMessage(d, pendingTicketId);
      }).catch(function () {
        note.textContent = pendingTicketId
          ? "الطلب اتفتح لكن الرسالة ما اتبعتتش. اضغط تاني لإعادة إرسالها."
          : "الطلب مابعتش. جرّب تاني.";
        btn.textContent = pendingTicketId ? "إعادة إرسال الرسالة" : "حاول تاني";
        btn.disabled = false;
      }).then(function () {
        sending = false;
      }, function () {
        sending = false;
      });
    });

    box.appendChild(btn);
    box.appendChild(note);
    var anchor = (after && after.parentNode === row.parentNode) ? after : row;
    row.parentNode.insertBefore(box, anchor.nextSibling);
  }

  function lockRow(row, prevTitle, prevId) {
    if (row.dataset.lprLocked === "1") return;
    row.dataset.lprLocked = "1";
    var chip = el("span", "lpr-lock", "مقفولة");
    var t = row.querySelector(".t") || row;
    t.appendChild(chip);
    row.style.opacity = ".72";
    // A locked row must not open the lesson: the click is swallowed here, and the
    // server withholds the video anyway (public.lesson_video).
    var folds = [];
    row.addEventListener("click", function (e) {
      e.preventDefault(); e.stopPropagation();
      var open = row.getAttribute("aria-expanded") !== "true";
      row.setAttribute("aria-expanded", open ? "true" : "false");
      folds.forEach(function (n) { n.style.display = open ? "" : "none"; });
    });
    row.setAttribute("aria-expanded", "false");
    var why = el("div", "lpr-ask",
      prevTitle
        ? "الحصة دي بتفتح بعد ما تنجح في كويز الحصة اللي قبلها: «" + prevTitle + "»."
        : "الحصة دي بتفتح بعد ما تنجح في كويز الحصة اللي قبلها.");
    row.parentNode.insertBefore(why, row.nextSibling);
    askTeacher(row, lessonIdFromRow(row), (row.querySelector(".t") || row).textContent.replace("مقفولة", "").trim(), why);
    var ask = why.nextElementSibling;
    folds.push(why);
    if (ask && ask.classList.contains("lpr-ask")) folds.push(ask);
    folds.forEach(function (n) { n.style.display = "none"; });
    if (prevId) {
      var dd = getDb();
      if (dd) dd.from("lesson_quiz_results").select("score,total").eq("lesson_id", prevId).order("created_at", { ascending: false }).limit(1).then(function (q) {
        var note = el("div", "lpr-note", "");
        if (!q.error && q.data && q.data.length) {
          var r0 = q.data[0], pc = r0.total ? Math.round(r0.score * 100 / r0.total) : 0;
          note.textContent = "أفضل نتيجة ليك في الكويز ده: " + r0.score + " من " + r0.total + " (" + pc + "%).";
        } else {
          note.textContent = "ماجاوبتش الكويز ده.";
        }
        why.appendChild(note);
      });
    }
  }

  function run() {
    var d = getDb();
    if (!d) return;
    var rows = lessonRows().filter(function (r) { return lessonIdFromRow(r); });
    if (!rows.length) return;
    var ids = rows.map(lessonIdFromRow);
    d.from("lessons").select("id,title,position,course_id,requires_quiz_pass").in("id", ids).then(function (r) {
      if (r.error || !r.data) return;
      var byId = {};
      r.data.forEach(function (l) { byId[l.id] = l; });
      rows.forEach(function (row) {
        var id = lessonIdFromRow(row);
        var l = byId[id];
        if (!l || !l.requires_quiz_pass) return;
        var prev = r.data
          .filter(function (x) { return x.course_id === l.course_id && x.position < l.position; })
          .sort(function (a, b) { return b.position - a.position; })[0];
        // run() fires again on every repaint of #app; without this cache each pass
        // asked the server about the same lessons again (hundreds of calls per visit).
        var hit = stateCache[id];
        if (hit && Date.now() - hit.t < STATE_TTL) {
          if (hit.v === "locked") lockRow(row, prev ? prev.title : null, prev ? prev.id : null);
          return;
        }
        if (statePending[id]) return;
        statePending[id] = true;
        d.rpc("my_lesson_state", { p_lesson: id }).then(function (s) {
          delete statePending[id];
          if (!s || s.error) return;
          if (s.data !== "locked") {
            stateCache[id] = { v: "open", t: Date.now() };
            return;
          }
          /* القفل على السيرفر مش بيقرا نتايج الكويزات (27 ديسمبر)، فبنشوف
             نتيجة الطالب في الدرس السابق بنفسه قبل ما نقفل الصف. */
          var mark = function (open) {
            stateCache[id] = { v: open ? "open" : "locked", t: Date.now() };
            if (!open) lockRow(row, prev ? prev.title : null, prev ? prev.id : null);
          };
          if (!prev) { mark(true); return; }
          d.from("lesson_quiz_results").select("score,total").eq("lesson_id", prev.id).maybeSingle().then(function (q) {
            if (q && !q.error && q.data && q.data.total && (q.data.score * 100 / q.data.total) >= 50) { mark(true); return; }
            mark(false);
          }).catch(function () { mark(false); });
        }).catch(function () {
          // A rejected request must not leave this lesson permanently marked pending.
          delete statePending[id];
        });
      });
    }).catch(function () {
      // The next observer/interval pass can retry loading lesson metadata.
    });
    if (adminNow()) adminPanel(d);
  }

  // Teacher side: the open unlock requests, one button each.
  var adminBusy = false;
  function adminPanel(d) {
    // run() fires from an interval, a MutationObserver and hashchange, so several calls can
    // be in flight before the first panel exists; without this flag each one mounts its own
    // copy of the panel and the teacher sees the box two or three times.
    if (adminBusy || document.getElementById("lpr-admin")) return;
    adminBusy = true;
    d.from("tickets")
      .select("id,subject,status,created_at")
      .like("subject", REQ_PREFIX + "%")
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(function (r) {
        adminBusy = false;
        if (r.error || !r.data || !r.data.length) return;
        if (document.getElementById("lpr-admin")) return;
        var p = el("div", "lpr-panel");
        p.id = "lpr-admin";
        p.appendChild(el("h4", null, "طلبات فتح حصص (" + r.data.length + ")"));
        r.data.forEach(function (t) {
          var rowEl = el("div", "lpr-row");
          rowEl.appendChild(el("span", null, t.subject.replace(REQ_PREFIX, "")));
          var b = el("button", "lpr-btn", "افتح الحصة");
          b.type = "button";
          b.addEventListener("click", async function () {
            b.disabled = true;
            try {
              // The student id comes from the ticket itself; RLS lets an admin read it.
              var q = await d.from("tickets").select("user_id").eq("id", t.id).maybeSingle();
              if (!q || q.error || !q.data || !q.data.user_id) throw new Error("تعذر تحديد صاحب الطلب.");
              var uid = q.data.user_id;
              var lessonTitle = t.subject.replace(REQ_PREFIX, "");
              // The student's first message carries the exact lesson id; fall back to the title.
              var m = await d.from("ticket_messages").select("body").eq("ticket_id", t.id)
                .order("created_at", { ascending: true }).limit(1).maybeSingle();
              if (m && m.error) throw m.error;
              var body = (m && m.data && m.data.body) || "";
              var mm = body.match(/#L:([0-9a-f-]{8,36})/i);
              var L = mm
                ? { data: { id: mm[1] } }
                : await d.from("lessons").select("id").eq("title", lessonTitle).limit(1).maybeSingle();
              if (!L || L.error || !L.data || !L.data.id) throw new Error("مش قادر أحدد الحصة المطلوبة.");
              var ins = await d.from("lesson_unlocks").insert({ lesson_id: L.data.id, user_id: uid, note: "من طلب الطالب" });
              if (!ins || ins.error) throw (ins && ins.error) || new Error("تعذر فتح الحصة.");
              // Do not report full success unless the ticket was also closed successfully.
              var upd = await d.from("tickets").update({ status: "solved" }).eq("id", t.id);
              if (!upd || upd.error) {
                b.textContent = "اتفتحت ✓ — تعذر إغلاق الطلب";
                rowEl.style.opacity = ".8";
                return;
              }
              b.textContent = "اتفتحت ✓";
              rowEl.style.opacity = ".6";
            } catch (err) {
              b.disabled = false;
              b.textContent = "حاول تاني";
              var msg = err && (err.message || err);
              var note = rowEl.querySelector(".lpr-note");
              if (!note) { note = el("div", "lpr-note", ""); rowEl.appendChild(note); }
              note.textContent = "تعذر تنفيذ الطلب: " + String(msg || "خطأ غير معروف");
            }
          });
          rowEl.appendChild(b);
          p.appendChild(rowEl);
        });
        var app = document.getElementById("app") || document.body;
        app.insertBefore(p, app.firstChild);
      }).catch(function () {
        // A rejected request (for example, a dropped connection) must release the
        // guard so the next run() can retry loading the teacher's open requests.
        adminBusy = false;
      });
  }

  function boot() {
    style();
    // The course page repaints #app more than once while a course loads, so a single
    // pass can be wiped by a paint that lands after it. Re-run on a short cadence for
    // the first half minute (run() is idempotent per row) and after every hash change.
    var app = document.getElementById("app");
    if (app && window.MutationObserver) {
      var t = null;
      new MutationObserver(function () {
        clearTimeout(t);
        t = setTimeout(run, 350);
      }).observe(app, { childList: true });
    }
    var n = 0;
    var iv = setInterval(function () { run(); if (++n >= 20) clearInterval(iv); }, 800);
    window.addEventListener("hashchange", function () { setTimeout(run, 400); });
    setTimeout(run, 900);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
