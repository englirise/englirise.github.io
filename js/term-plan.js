/* Englirise: خطة الترم — توزيع دروس الترم على أسابيع لكل صف.
   بتقرا من weekly_lesson_plan (نفس الجدول اللي بيغذّي تقويم الطالب)، وبتظهر
   في صفحة الكورس جنب خطة الـ30 يوم: الأسبوع الحالي مفتوح، والباقي بيتفتح بالضغط.
   الخطة نفسها بتتظبط من لوحة التحكم (شاشة «خطة الترم»). */
(function () {
  "use strict";
  if (window.__termPlanLoaded) return;
  window.__termPlanLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "tp-card";
  var gone = false, tries = 0;

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function iso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function dayShort(v) {
    try { return new Date(v + "T00:00:00").toLocaleDateString("ar-EG-u-nu-latn", { day: "numeric", month: "short" }); }
    catch (e) { return v; }
  }
  function mount() {
    if (window.__engReady !== true || gone) return false;
    /* خطة الترم مكانها أعلى صفحة الكورس، مش على تاب كورساتي (كروت الصفوف بس). */
    if (!document.querySelector('.ctabs')) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var app = document.getElementById("app");
    if (!client || !app) return false;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:10px;margin:12px 0;padding:14px 14px 6px";
    /* تتحط بعد كارت خطة الـ30 يوم لو موجود، وإلا في أول الصفحة */
    var sp = document.getElementById("sp30-card");
    if (sp && sp.parentNode === app) app.insertBefore(card, sp.nextSibling);
    else app.insertBefore(card, app.firstChild);
    load(client, card);
    return true;
  }

  function load(client, card) {
    card.appendChild(el("p", null, "بنجيب خطة الترم…")).style.cssText = "color:var(--muted);font-size:.85rem";
    client.auth.getUser().then(function (a) {
      var uid = a && a.data && a.data.user ? a.data.user.id : null;
      if (!uid) { card.remove(); gone = true; return; }
      return client.from("profiles").select("grade").eq("id", uid).maybeSingle().then(function (p) {
        var grade = p && p.data && p.data.grade ? p.data.grade : null;
        if (!grade) { card.remove(); gone = true; return; }
        return client.from("weekly_lesson_plan").select("lesson_id,week_start,position").eq("grade", grade)
          .order("week_start").order("position").then(function (r) {
            var rows = (r && !r.error && r.data) || [];
            if (!rows.length) { card.remove(); gone = true; return; }
            return Promise.all([
              client.from("lessons").select("id,title,unit").eq("published", true),
              client.from("lesson_progress").select("lesson_id").eq("user_id", uid)
            ]).then(function (res) {
              var titles = {}, units = {};
              ((res[0] && res[0].data) || []).forEach(function (l) { titles[l.id] = l.title; units[l.id] = l.unit; });
              var done = {};
              ((res[1] && res[1].data) || []).forEach(function (x) { done[x.lesson_id] = 1; });
              render(card, rows, titles, units, done);
            });
          });
      });
    }).catch(function () { if (++tries < 2) { card.remove(); gone = false; } else { card.remove(); gone = true; } });
  }

  function render(card, rows, titles, units, done) {
    card.innerHTML = "";
    var weeks = {}, order = [];
    rows.forEach(function (r) {
      if (!weeks[r.week_start]) { weeks[r.week_start] = []; order.push(r.week_start); }
      weeks[r.week_start].push(r);
    });
    var today = iso(new Date());
    var current = order.filter(function (w) { return w <= today; }).pop() || order[0];

    var head = el("div");
    head.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px";
    var t = el("b", null, "خطة الترم");
    t.style.cssText = "font-size:1rem";
    head.appendChild(t);
    var total = rows.length;
    var doneCount = rows.filter(function (r) { return done[r.lesson_id]; }).length;
    var chip = el("span", null, doneCount + " من " + total);
    chip.style.cssText = "font-size:.76rem;font-weight:800;color:var(--cyan);border:1px solid var(--edge);border-radius:999px;padding:3px 10px";
    head.appendChild(chip);
    card.appendChild(head);
    card.appendChild(el("p", null, "دروس الترم موزّعة على أسابيع — الأسبوع اللي إحنا فيه مفتوح، والباقي اضغط عليه."))
      .style.cssText = "margin:0;color:var(--muted);font-size:.82rem;line-height:1.7";

    order.forEach(function (w) {
      var list = weeks[w];
      var wDone = list.filter(function (r) { return done[r.lesson_id]; }).length;
      var box = document.createElement("details");
      box.style.cssText = "border:1px solid var(--edge);border-radius:12px;padding:0 10px;margin:8px 0;background:rgba(255,255,255,.02)";
      if (w === current) box.open = true;
      var sum = document.createElement("summary");
      sum.style.cssText = "cursor:pointer;padding:10px 2px;display:flex;align-items:center;gap:8px;font-size:.88rem;font-weight:700";
      var nm = el("span", null, "أسبوع " + dayShort(w));
      sum.appendChild(nm);
      if (w === current) {
        var now = el("span", null, "الأسبوع الحالي");
        now.style.cssText = "font-size:.68rem;font-weight:800;background:rgba(18,200,220,.14);color:var(--cyan);border-radius:999px;padding:2px 8px";
        sum.appendChild(now);
      }
      var cnt = el("span", null, wDone + "/" + list.length);
      cnt.style.cssText = "margin-inline-start:auto;font-size:.76rem;color:var(--muted)";
      sum.appendChild(cnt);
      box.appendChild(sum);
      list.forEach(function (r) {
        var a = document.createElement("a");
        a.href = "#l-" + r.lesson_id;
        a.style.cssText = "display:flex;align-items:center;gap:8px;padding:8px 2px;border-top:1px solid var(--edge);color:inherit;text-decoration:none;font-size:.85rem;line-height:1.5";
        var mark = el("span", null, done[r.lesson_id] ? "✓" : String(units[r.lesson_id] || ""));
        mark.style.cssText = "width:22px;height:22px;border-radius:999px;display:grid;place-items:center;flex:none;font-size:.72rem;font-weight:800;"
          + (done[r.lesson_id] ? "background:rgba(22,163,74,.18);color:#35d07f" : "background:rgba(94,224,245,.12);color:var(--cyan)");
        a.appendChild(mark);
        var tx = el("span", null, titles[r.lesson_id] || "درس");
        tx.style.cssText = "flex:1" + (done[r.lesson_id] ? ";opacity:.6;text-decoration:line-through" : "");
        a.appendChild(tx);
        box.appendChild(a);
      });
      card.appendChild(box);
    });
  }

  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (gone || mount() || ++ticks > 120) clearInterval(iv); }, 1000);
  try {
    new MutationObserver(function () { if (!gone && !document.getElementById(CARD)) mount(); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
