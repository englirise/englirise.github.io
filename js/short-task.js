/* Englirise: أقل من 10 دقايق ⏱️ (12)
   الطالب اللي فاتح الموقع ووقته ضيق بيدوس زرار واحد، فيجيله 5 أسئلة
   و10 كلمات بدل درس كامل. الأسئلة من امتحانات صفه، والكلمات من short_words. */
(function () {
  "use strict";
  if (window.__stqLoaded) return;
  window.__stqLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "stq-card";
  var built = false;
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c && typeof c === "object") { for (var k in c) n.setAttribute(k, c[k]); }
    else if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function btn(label, style) {
    var b = el("button", null, label);
    b.style.cssText = "font:inherit;font-weight:700;border-radius:10px;padding:9px 16px;cursor:pointer;border:1px solid var(--cyan,var(--brand-600));" + (style || "background:var(--cyan,var(--brand-600));color:#fff");
    return b;
  }
  function mmss(s) { var m = Math.floor(s / 60), r = s % 60; return m + ":" + (r < 10 ? "0" : "") + r; }

  function run(card, client) {
    card.textContent = "";
    card.appendChild(el("b", "", "مهمة قصيرة ⏱️"));
    var box = el("div");
    box.style.cssText = "display:grid;gap:10px;margin-top:6px";
    card.appendChild(box);
    box.appendChild(el("p", "", "بنجهز لك 5 أسئلة و10 كلمات…"));

    client.rpc("short_task").then(function (r) {
      box.textContent = "";
      var d = (r && !r.error && r.data) || {};
      if (d.ok === false) { box.appendChild(el("p", "", "سجّل دخولك الأول عشان نعرف صفك.")); return; }
      var qs = d.questions || [], ws = d.words || [];
      if (!qs.length && !ws.length) { box.appendChild(el("p", "", "مفيش أسئلة جاهزة لصفك دلوقتي.")); return; }

      var start = Date.now();
      var head = el("div");
      head.style.cssText = "display:flex;justify-content:space-between;font-size:.85rem;opacity:.8";
      var step = el("span", "", "");
      var clock = el("span", "", "0:00");
      head.appendChild(step); head.appendChild(clock);
      box.appendChild(head);
      var iv = setInterval(function () { clock.textContent = mmss(Math.floor((Date.now() - start) / 1000)); }, 1000);
      var body = el("div");
      body.style.cssText = "display:grid;gap:8px";
      box.appendChild(body);

      var qi = 0, wi = 0, right = 0;

      function finish() {
        clearInterval(iv);
        body.textContent = "";
        step.textContent = "خلصت";
        var secs = Math.floor((Date.now() - start) / 1000);
        body.appendChild(el("p", "", "خلصت في " + mmss(secs) + " — " + right + " من " + qs.length + " صح، و" + wi + " كلمة عدت عليك."));
        var again = btn("مهمة تانية");
        again.onclick = function () { run(card, client); };
        body.appendChild(again);
      }

      function askQ() {
        if (qi >= qs.length) { wi = 0; return askW(); }
        var q = qs[qi];
        body.textContent = "";
        step.textContent = "سؤال " + (qi + 1) + " من " + qs.length;
        var p = el("p", "", q.question);
        p.style.cssText = "margin:0;font-weight:700";
        body.appendChild(p);
        var opts = Array.isArray(q.options) ? q.options : [];
        opts.forEach(function (o, idx) {
          var b = btn(o, "background:#fff;color:inherit");
          b.style.textAlign = "start";
          b.onclick = function () {
            var ok = Number(q.correct_index) === idx;
            if (ok) right++;
            b.style.background = ok ? "#d9f5e7" : "#fde2e1";
            b.style.borderColor = ok ? "#1a9c6b" : "#d9534f";
            [].forEach.call(body.querySelectorAll("button"), function (x) { x.disabled = true; });
            var note = el("p", "", ok ? "صح ✓" : "غلط — الصح: " + opts[Number(q.correct_index)]);
            note.style.cssText = "margin:0;font-weight:700;color:" + (ok ? "#1a9c6b" : "#d9534f");
            body.appendChild(note);
            var nx = btn("اللي بعده");
            nx.onclick = function () { qi++; askQ(); };
            body.appendChild(nx);
          };
          body.appendChild(b);
        });
      }

      function askW() {
        if (wi >= ws.length) return finish();
        var w = ws[wi];
        body.textContent = "";
        step.textContent = "كلمة " + (wi + 1) + " من " + ws.length;
        var big = el("div", "", w.word);
        big.style.cssText = "font-size:1.5rem;font-weight:800;color:var(--cyan,var(--brand-600))";
        body.appendChild(big);
        var reveal = btn("إيه معناها؟", "background:#fff;color:var(--cyan,var(--brand-600))");
        var out = el("div");
        out.style.cssText = "display:grid;gap:4px";
        reveal.onclick = function () {
          out.textContent = "";
          out.appendChild(el("b", "", w.meaning));
          out.appendChild(el("span", "", w.example));
          out.lastChild.style.cssText = "opacity:.75;font-size:.85rem";
          reveal.remove();
          var nx = btn("اللي بعدها");
          nx.onclick = function () { wi++; askW(); };
          out.appendChild(nx);
        };
        body.appendChild(reveal);
        body.appendChild(out);
      }

      if (qs.length) askQ(); else askW();
    });
  }

  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    built = true;
    if (document.getElementById(CARD)) return true;
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return false;
    var client = sb();
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "معاك أقل من 10 دقايق؟ ⏱️"));
    var p = el("p", "", "مش لازم تفتح درس كامل. دوس وهاتلك 5 أسئلة و10 كلمات على قد الوقت اللي معاك.");
    p.style.cssText = "margin:0;font-size:.88rem;opacity:.85";
    card.appendChild(p);
    var go = btn("اديني مهمة قصيرة");
    go.style.justifySelf = "start";
    go.onclick = function () { if (!client) { card.appendChild(el("p", "", "جرّب تحديث الصفحة.")); return; } run(card, client); };
    card.appendChild(go);
    app.insertBefore(card, app.firstChild);
    return true;
  }
  mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_short_task); window.__mtd_short_task = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
