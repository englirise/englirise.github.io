/* Englirise: قصة الأسبوع 📖 */
(function () {
  "use strict";
  if (window.__wsLoaded) return;
  window.__wsLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;
  var CARD = "ws-card";
  var built = false;
  var storyP = null;   /* القصة بتتطلب مرة واحدة في الصفحة */
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  function build(client, card) {
    card.textContent = "";
    card.appendChild(el("b", "", "قصة الأسبوع 📖"));
    if (!storyP) storyP = client.rpc("current_story");
    storyP.then(function (r) {
      var s = (r && !r.error) ? r.data : null;
      if (!s) { card.style.display = "none"; return; }
      var meta = el("p", "muted", [s.level, s.words ? s.words + " كلمة" : null].filter(Boolean).join(" · "));
      meta.style.cssText = "margin:0;font-size:.8rem;opacity:.8";
      card.appendChild(meta);
      var h = el("h3", null, s.title);
      h.style.cssText = "margin:6px 0 0";
      card.appendChild(h);
      var txt = el("p", null, s.body);
      txt.style.cssText = "white-space:pre-wrap;direction:ltr;text-align:start;unicode-bidi:plaintext;margin:8px 0;line-height:1.9";
      card.appendChild(txt);

      if (s.vocab && s.vocab.length) {
        card.appendChild(el("b", "", "كلمات مهمة"));
        var chips = el("div");
        chips.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;margin:6px 0";
        s.vocab.forEach(function (v) {
          var c = el("span", null, v.word + " — " + v.ar);
          c.style.cssText = "font-size:.8rem;border:1px solid var(--edge);border-radius:999px;padding:4px 10px;direction:ltr";
          chips.appendChild(c);
        });
        card.appendChild(chips);
      }

      if (s.questions && s.questions.length) {
        var det = el("details");
        var sum = el("summary", null, "أسئلة على القصة (" + s.questions.length + ")");
        sum.style.cssText = "cursor:pointer;font-weight:700";
        det.appendChild(sum);
        var box = el("div");
        box.style.cssText = "display:grid;gap:8px;margin-top:8px";
        s.questions.forEach(function (q, i) {
          var line = el("div");
          var stem = el("div", null, (i + 1) + ") " + q.q);
          stem.style.cssText = "direction:ltr;text-align:start;unicode-bidi:plaintext";
          line.appendChild(stem);
          var ans = el("div", null, q.a);
          ans.style.cssText = "display:none;font-size:.85rem;color:#1a9c6b;direction:ltr;text-align:start;unicode-bidi:plaintext";
          var btn = el("button", null, "الإجابة");
          btn.type = "button";
          btn.style.cssText = "font:inherit;font-size:.75rem;background:transparent;border:1px solid var(--edge);border-radius:8px;padding:2px 9px;color:inherit;cursor:pointer;margin-top:2px";
          btn.addEventListener("click", function () { ans.style.display = ans.style.display === "none" ? "block" : "none"; });
          line.appendChild(btn);
          line.appendChild(ans);
          box.appendChild(line);
        });
        det.appendChild(box);
        card.appendChild(det);
      }

      if (s.moral) {
        var m = el("p", null, "الخلاصة: " + s.moral);
        m.style.cssText = "margin:8px 0 0;font-size:.85rem;opacity:.85";
        card.appendChild(m);
      }
    }, function () { card.style.display = "none"; });
  }

  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    built = true;
    if (window.__engReady !== true) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var app = document.getElementById("app");
    if (!client || !app || !app.firstChild) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    app.insertBefore(card, app.firstChild);
    build(client, card);
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_weekly_story); window.__mtd_weekly_story = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
