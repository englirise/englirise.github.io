/* Englirise: تجميد السلسلة ❄️ — الطالب يقدر يجمّد يوم واحد كل أسبوع، والسلسلة ما تتقطعش.
   بيكتب صف واحد بس في streak_freezes (يومه هو)، وبيقرأ اللي هو كتبه. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__sfLoaded) return;
  window.__sfLoaded = 1;

  var ID = "sf-card", COOLDOWN_DAYS = 7;
  var Q = null;   /* قراءة واحدة في الصفحة */
  /* built lives in this scope: it used to be read without being declared here,
     so every call threw ReferenceError and the MutationObserver called it again
     on the next DOM change, flooding the console on the course page. */
  var built = false;
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function host() {
    var ach = document.getElementById("ach-card");
    if (ach && ach.parentNode) return { node: ach.parentNode, before: ach.nextSibling };
    var practice = document.getElementById("ux-practice");
    var h = (practice && practice.parentNode) || document.getElementById("app");
    return h ? { node: h, before: h.firstChild } : null;
  }
  function key(d) {
    var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  }

  function draw(card, note, btn, rows) {
    var today = key(new Date());
    var frozenToday = rows.some(function (r) { return String(r.day) === today; });
    var last = rows.map(function (r) { return String(r.day); }).sort().pop();
    var daysSince = last ? Math.floor((new Date(today) - new Date(last)) / 86400000) : null;
    var ready = !frozenToday && (daysSince === null || daysSince >= COOLDOWN_DAYS);

    if (frozenToday) {
      note.textContent = "النهارده متجمّد ❄️ لو ما ذاكرتش النهارده، السلسلة مش هتقطع.";
      btn.disabled = true; btn.textContent = "متجمّد النهارده";
      return;
    }
    if (!ready) {
      note.textContent = "استخدمت التجميد يوم " + last + ". تقدر تجمّد تاني بعد " + (COOLDOWN_DAYS - daysSince) + " يوم.";
      btn.disabled = true; btn.textContent = "مش متاح دلوقتي";
      return;
    }
    note.textContent = "عندك تجميد واحد متاح. لو حسّيت إنك مش هتذاكر النهارده، جمّده والسلسلة تفضل زي ما هي.";
    btn.disabled = false; btn.textContent = "جمّد النهارده ❄️";
  }

  function load() {
    if (window.__engReady !== true || built) return;
    if (document.getElementById(ID)) { built = true; return; }
    var client = sb(), h = host();
    if (!client || !h) return;
    built = true;
    var card = el("section", "card");
    card.id = ID;
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
    card.appendChild(el("b", "", "تجميد السلسلة ❄️"));
    var note = el("p", "best", "بنجهّز التجميد...");
    card.appendChild(note);
    var btn = el("button", "btn", "جمّد النهارده ❄️");
    btn.type = "button";
    btn.style.cssText = "justify-self:start;padding:8px 14px;border-radius:10px;border:1px solid var(--edge,#22323f);background:transparent;color:inherit;font:inherit;cursor:pointer";
    btn.disabled = true;
    card.appendChild(btn);
    if (h.before) h.node.insertBefore(card, h.before); else h.node.insertBefore(card, h.node.firstChild);

    if (!Q) Q = client.from("streak_freezes").select("day").limit(60);
    Q.then(function (r) {
      var rows = (r && r.data) || [];
      draw(card, note, btn, rows);
      btn.addEventListener("click", function () {
        if (btn.disabled) return;
        btn.disabled = true;
        var today = key(new Date());
        client.auth.getUser().then(function (u) {
          var uid = u && u.data && u.data.user && u.data.user.id;
          if (!uid) { note.textContent = "سجّل دخول الأول."; return; }
          client.from("streak_freezes").insert({ user_id: uid, day: today }).then(function (w) {
            if (w.error) { note.textContent = "مش قادر أجمّد دلوقتي: " + w.error.message; btn.disabled = false; return; }
            note.textContent = "النهارده متجمّد ❄️ لو ما ذاكرتش النهارده، السلسلة مش هتقطع.";
            btn.textContent = "متجمّد النهارده";
          });
        });
      });
    }, function () { note.textContent = "التجميد مش متاح دلوقتي."; });
  }

  var tries = 0;
  var __engStarted = false;
  var __engStart = function () { if (__engStarted) return; __engStarted = true; (function wait() {
    if (window.__engNoSession) return;
    if (document.getElementById("app")) { load(); }
    if (++tries > 40) return;
    setTimeout(function () { if (!document.getElementById(ID)) wait(); }, 500);
  })(); };
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) __engStart(); }); else __engStart();
  try { new MutationObserver(function () { if (document.getElementById(ID)) return; clearTimeout(window.__mtd_streak_freeze); window.__mtd_streak_freeze = setTimeout(function () { if (!document.getElementById(ID)) load(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
