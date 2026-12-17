/* Englirise: كلمة اليوم 📅 — كلمة جديدة كل يوم مع مثال، وعدّاد أيام متتالية على جهاز الطالب. */
(function () {
  "use strict";
  if (window.__dwLoaded) return;
  window.__dwLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;
  var CARD = "dw-card";
  var built = false;
  var dwP = null;   /* الطلب بيتبعت مرة واحدة في الصفحة: الكارت لما يتحرك أو الصفحة لما ترسم
                       تاني مبنبعتش نفس السؤال للسيرفر من جديد. */
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function today() { var d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }
  function streak() {
    var last = null, n = 0;
    try { last = localStorage.getItem("dw-last"); n = parseInt(localStorage.getItem("dw-streak") || "0", 10) || 0; } catch (e) {}
    if (last === today()) return { n: n, done: true };
    var y = new Date(); y.setDate(y.getDate() - 1);
    var yKey = y.getFullYear() + "-" + (y.getMonth() + 1) + "-" + y.getDate();
    return { n: last === yKey ? n : 0, done: false };
  }
  function save() {
    var s = streak();
    try {
      localStorage.setItem("dw-streak", String((s.done ? s.n : s.n + 1)));
      localStorage.setItem("dw-last", today());
    } catch (e) {}
  }

  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    built = true;
    if (window.__engReady !== true) return false;
    if (document.getElementById(CARD)) return true;
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return false;
    var client = sb();
    if (!client) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "كلمة اليوم 📅"));
    var body = el("div");
    body.style.cssText = "display:grid;gap:6px";
    card.appendChild(body);
    app.insertBefore(card, app.firstChild);

    if (!dwP) dwP = client.rpc("daily_word");
    dwP.then(function (r) {
      body.textContent = "";
      var w = (r && !r.error && r.data) || null;
      if (typeof w === "string") { try { w = JSON.parse(w); } catch (e) { w = null; } }
      /* مفيش كلمة النهاردة؟ بنخفي الكارت بدل ما نشيله. شيله كان بيعمل mutation
         في الـ body، والـ observer تحت كان بيرجّعه على طول ويسأل السيرفر تاني. */
      if (!w || !w.word) { card.style.display = "none"; return; }
      var s = streak();
      var big = el("div", "", w.word);
      big.style.cssText = "font-size:1.5rem;font-weight:800;color:var(--cyan,var(--brand-600))";
      body.appendChild(big);
      var out = el("div");
      out.style.cssText = "display:grid;gap:4px";
      var reveal = el("button", null, "إيه معناها؟");
      reveal.style.cssText = "justify-self:start;font:inherit;font-weight:700;border-radius:10px;padding:8px 15px;cursor:pointer;border:1px solid var(--cyan,var(--brand-600));background:#fff;color:var(--cyan,var(--brand-600))";
      reveal.onclick = function () {
        out.textContent = "";
        out.appendChild(el("b", "", w.meaning));
        var ex = el("span", "", w.example);
        ex.style.cssText = "opacity:.75;font-size:.85rem";
        out.appendChild(ex);
        save();
        var st = streak();
        var line = el("span", "", "أيام متتالية: " + (st.done ? st.n : st.n + 1));
        line.style.cssText = "font-size:.8rem;opacity:.7";
        out.appendChild(line);
      };
      body.appendChild(reveal);
      body.appendChild(out);
      if (s.done) {
        var done = el("p", "", "شفت كلمة النهاردة ✓ — أيام متتالية: " + s.n);
        done.style.cssText = "margin:0;font-size:.82rem;opacity:.7";
        body.appendChild(done);
      }
    });
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_daily_word); window.__mtd_daily_word = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
