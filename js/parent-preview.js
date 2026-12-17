/* Englirise: تقرير ولي الأمر — معاينة بس (مفيش أي طريقة إرسال) */
(function () {
  "use strict";
  if (window.__ppvLoaded) return;
  window.__ppvLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;
  var CARD = "ppv-card";
  var built = false;
  var snapP = null;   /* طلب واحد في الصفحة، عشان إعادة الرسم ما تعملش رحلة زيادة */
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function line(label, val) {
    var d = el("div");
    d.style.cssText = "display:flex;justify-content:space-between;gap:10px;border-bottom:1px dashed var(--edge,#dbe6ef);padding:4px 0;font-size:.9rem";
    d.appendChild(el("span", "", label));
    d.appendChild(el("b", "", val));
    return d;
  }

  function mount() {
    if (built) return true;
    if (document.getElementById(CARD)) { built = true; return true; }
    built = true;
    if (document.getElementById(CARD)) return true;
    var app = document.getElementById("app");
    if (!app || !app.firstChild) return false;
    var client = sb();
    if (!client) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "تقرير لولي الأمر — معاينة 📄"));
    var note = el("p", "", "ده ملخص أسبوعك بشكل يقراه أهلك. معاينة بس: التقرير مش بيتبعت لحد، ومفيش أي طريقة إرسال متصلة — انت اللي بتوريه لهم على شاشتك.");
    note.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:2px";
    card.appendChild(body);
    app.insertBefore(card, app.firstChild);

    if (!snapP) snapP = client.rpc("weekly_snapshot");
    snapP.then(function (r) {
      var d = (r && !r.error && r.data) || {};
      if (typeof d === "string") { try { d = JSON.parse(d); } catch (e) { d = {}; } }
      if (d.ok === false) { body.appendChild(el("p", "", "سجّل دخولك عشان يظهر ملخصك.")); return; }
      var acc = d.answers ? Math.round(100 * d.correct / d.answers) : 0;
      var prev = d.prev_answers ? Math.round(100 * d.prev_correct / d.prev_answers) : null;
      body.appendChild(line("الطالب", d.student || "—"));
      body.appendChild(line("الصف", d.grade || "—"));
      body.appendChild(line("أسئلة محلولة آخر 7 أيام", String(d.answers || 0)));
      body.appendChild(line("نسبة الصح", d.answers ? acc + "%" : "—"));
      body.appendChild(line("أيام نشاط", String(d.active_days || 0) + " من 7"));
      if (prev !== null) body.appendChild(line("الأسبوع اللي فات", prev + "% صح"));
      var st = el("p", "", acc >= 75 ? "المستوى ثابت كويس — المطلوب بس الانتظام." :
        d.answers >= 20 ? "فيه شغل كتير، بس نسبة الصح محتاجة تثبيت." :
        "الشغل قليل الأسبوع ده — المهم يرجع يعمل شوية كل يوم.");
      st.style.cssText = "margin:6px 0 0;font-size:.88rem;font-weight:700";
      body.appendChild(st);
      var print = el("button", null, "طباعة");
      print.style.cssText = "justify-self:start;margin-top:6px;font:inherit;font-weight:700;border-radius:10px;padding:7px 14px;cursor:pointer;border:1px solid var(--cyan,var(--brand-600));background:#fff;color:var(--cyan,var(--brand-600))";
      print.onclick = function () { window.print(); };
      body.appendChild(print);
    });
    return true;
  }
  mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_parent_preview); window.__mtd_parent_preview = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
