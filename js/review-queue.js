/* Englirise: مراجعة الأخطاء 🔁 — تكرار متباعد على الأسئلة اللي الطالب غلط فيها. */
(function () {
  "use strict";
  if (window.__rvqLoaded) return;
  window.__rvqLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;
  var CARD = "rvq-card";
  var built = false;
  var dueP = null, dueUid = null, activeUid = null, requestVersion = 0;
  var authBound = false;
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function btn(label, plain) {
    var b = el("button", null, label);
    b.style.cssText = "font:inherit;font-weight:700;border-radius:10px;padding:8px 15px;cursor:pointer;border:1px solid var(--cyan,var(--brand-600));" +
      (plain ? "background:#fff;color:var(--cyan,var(--brand-600))" : "background:var(--cyan,var(--brand-600));color:#fff");
    return b;
  }

  function run(client, card, fresh) {
    var version = ++requestVersion;
    card.textContent = "";
    card.appendChild(el("b", "", "مراجعة الأخطاء 🔁"));
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px;margin-top:6px";
    card.appendChild(body);
    client.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid || version !== requestVersion) {
        if (version === requestVersion) body.appendChild(el("p", "", "سجّل دخولك الأول."));
        return;
      }
      if (activeUid !== uid) { dueP = null; dueUid = null; activeUid = uid; }
      if (fresh || !dueP || dueUid !== uid) {
        dueUid = uid;
        dueP = client.rpc("review_due", { p_n: 5 });
      }
      var r = await dueP;
      var latest = await client.auth.getSession();
      var latestUser = latest && latest.data && latest.data.session && latest.data.session.user;
      if (version !== requestVersion || !latestUser || latestUser.id !== uid) return;
      body.textContent = "";
      var d = (r && !r.error && r.data) || {};
      if (r && r.error) { body.appendChild(el("p", "", "تعذر تحميل المراجعة دلوقتي. جرّب تاني.")); return; }
      if (d.ok === false) { body.appendChild(el("p", "", "سجّل دخولك الأول.")); return; }
      var qs = d.questions || [];
      if (typeof qs === "string") { try { qs = JSON.parse(qs); } catch (e) { qs = []; } }
      if (!qs.length) {
        body.appendChild(el("p", "", "مفيش أسئلة مستحقة للمراجعة دلوقتي. اللي بتغلط فيه بيرجع لك بعد يوم، وبعدين بعد يومين، وبعدين بعد 4…"));
        return;
      }
      body.appendChild(el("p", "", "عندك " + (d.due_total || qs.length) + " سؤال مستحق. الأسئلة دي اللي غلطت فيها قبل كده."));
      var go = btn("ابدأ المراجعة (" + qs.length + ")");
      go.onclick = function () { play(client, card, qs, uid, version); };
      body.appendChild(go);
    }).catch(function () {
      if (version === requestVersion) body.appendChild(el("p", "", "تعذر تحميل المراجعة دلوقتي. جرّب تاني."));
    });
  }

  function play(client, card, qs, uid, version) {
    card.textContent = "";
    card.appendChild(el("b", "", "مراجعة الأخطاء 🔁"));
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px;margin-top:6px";
    card.appendChild(body);
    var i = 0, right = 0;
    async function stillCurrent() {
      if (version !== requestVersion || activeUid !== uid) return false;
      var r = await client.auth.getSession();
      var user = r && r.data && r.data.session && r.data.session.user;
      return version === requestVersion && !!user && user.id === uid;
    }
    async function step() {
      if (!await stillCurrent()) return;
      if (i >= qs.length) {
        body.textContent = "";
        body.appendChild(el("p", "", "خلصت المراجعة — " + right + " من " + qs.length + " صح. اللي غلطت فيه هيرجع لك تاني بعد شوية."));
        var again = btn("مراجعة تانية", true);
        again.onclick = function () { run(client, card, true); };
        body.appendChild(again);
        return;
      }
      var q = qs[i];
      body.textContent = "";
      var bar = el("div", "", "سؤال " + (i + 1) + " من " + qs.length);
      bar.style.cssText = "font-size:.82rem;opacity:.75";
      body.appendChild(bar);
      var p = el("p", "", q.question);
      p.style.cssText = "margin:0;font-weight:700";
      body.appendChild(p);
      var opts = Array.isArray(q.options) ? q.options : [];
      opts.forEach(function (o, idx) {
        var b = btn(o, true);
        b.style.textAlign = "start";
        b.onclick = async function () {
          if (!await stillCurrent()) return;
          var ok = Number(q.correct_index) === idx;
          var siblings = [].slice.call(body.querySelectorAll("button"));
          siblings.forEach(function (x) { x.disabled = true; });
          var saved = await client.rpc("review_answer", { p_question_id: q.id, p_ok: ok });
          if (!await stillCurrent()) return;
          if (saved && saved.error) {
            body.appendChild(el("p", "", "تعذر حفظ نتيجة المراجعة. جرّب تاني."));
            siblings.forEach(function (x) { x.disabled = false; });
            return;
          }
          if (ok) right++;
          b.style.background = ok ? "#d9f5e7" : "#fde2e1";
          var note = el("p", "", ok ? "صح ✓ — هيرجع لك بعد فترة أطول." : "غلط — الصح: " + opts[Number(q.correct_index)] + ". هيرجع لك تاني قريب.");
          note.style.cssText = "margin:0;font-weight:700;color:" + (ok ? "#1a9c6b" : "#d9534f");
          body.appendChild(note);
          var nx = btn("اللي بعده");
          nx.onclick = async function () { if (await stillCurrent()) { i++; step(); } };
          body.appendChild(nx);
        };
        body.appendChild(b);
      });
    }
    step();
  }

  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    if (window.__engReady !== true) return false;
    if (document.getElementById(CARD)) return true;
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return false;
    var client = sb();
    if (!client || !client.auth || !client.auth.getSession) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "مراجعة الأخطاء 🔁"));
    var p = el("p", "", "الأسئلة اللي غلطت فيها بترجع لك على فترات، لحد ما تثبت.");
    p.style.cssText = "margin:0;font-size:.88rem;opacity:.85";
    card.appendChild(p);
    app.insertBefore(card, app.firstChild);
    built = true;
    if (!authBound && client.auth.onAuthStateChange) {
      authBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeUid) return;
        activeUid = uid;
        requestVersion++;
        dueP = null;
        dueUid = null;
        if (uid) setTimeout(function () { run(client, card, true); }, 0);
        else {
          card.textContent = "";
          card.appendChild(el("b", "", "مراجعة الأخطاء 🔁"));
          card.appendChild(el("p", "", "سجّل دخولك الأول."));
        }
      });
    }
    run(client, card, false);
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_review_queue); window.__mtd_review_queue = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
