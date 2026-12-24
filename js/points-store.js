/* Englirise: استبدال النقاط — a points store for students and a small control card
   for the teacher.
   Read/write goes only through the functions and tables added by
   supabase_points_store.sql: my_points_balance(), redeem_reward(), the rewards
   catalog and the student's own redemptions. The points maths runs on the server,
   so a redemption cannot be faked from the browser.
   What a point buys is data, not code: the teacher creates the rewards. */
(function () {
  "use strict";
  if (window.__psLoaded) return;
  window.__psLoaded = 1;
  var isCourse = /course\.html$/.test(location.pathname);
  var CARD = "ps-store-card", ADMIN = "ps-admin-card";

  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function msg(node, text, bad) { node.textContent = text; node.classList.toggle("error", !!bad); }

  /* ---------------- student side ---------------- */

  function studentCard() {
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:10px;margin:12px 0 0";
    card.appendChild(el("b", "", "استبدل نقاطك 🎁"));
    card.appendChild(el("div", "ps-body"));
    return card;
  }

  function paintStudent(card, bal, rewards, mine, expectedUid) {
    var body = card.querySelector(".ps-body");
    if (!body) return;
    var kids = [];
    var stats = el("div", "gr-stats");
    var a = el("div", "gr-stat"); a.appendChild(el("b", "", String(bal.available))); a.appendChild(el("span", "", "نقطة متاحة"));
    var b = el("div", "gr-stat"); b.appendChild(el("b", "", String(bal.earned))); b.appendChild(el("span", "", "إجمالي مكسبك"));
    var c = el("div", "gr-stat"); c.appendChild(el("b", "", String(bal.spent))); c.appendChild(el("span", "", "اتصرفت"));
    stats.appendChild(a); stats.appendChild(b); stats.appendChild(c);
    kids.push(stats);

    if (!rewards.length) {
      kids.push(el("p", "best", "مفيش جوايز متاحة دلوقتي. النقاط بتتجمع وبتفضل معاك."));
    }
    rewards.forEach(function (r) {
      var row = el("div", "gr-row");
      var left = el("div");
      left.appendChild(el("b", "", r.title));
      if (r.description) left.appendChild(el("small", "", r.description));
      left.appendChild(el("small", "", r.cost + " نقطة" + (r.stock == null ? "" : " · باقي " + r.stock)));
      var right = el("div");
      var btn = el("button", "btn", "استبدل");
      btn.type = "button";
      if (bal.available < r.cost) { btn.disabled = true; btn.style.opacity = ".5"; }
      if (r.stock != null && r.stock <= 0) { btn.disabled = true; btn.textContent = "خلص"; }
      var note = el("small", "");
      btn.addEventListener("click", async function () {
        var client = sb();
        var before = client && client.auth ? await client.auth.getSession() : null;
        var beforeUser = before && before.data && before.data.session && before.data.session.user;
        if (!beforeUser || beforeUser.id !== expectedUid) { msg(note, "الحساب اتغيّر. حدّث الصفحة قبل الاستبدال.", true); return; }
        btn.disabled = true;
        msg(note, "بنستبدل...");
        try {
          var res = await client.rpc("redeem_reward", { p_reward_id: r.id });
          var after = await client.auth.getSession();
          var afterUser = after && after.data && after.data.session && after.data.session.user;
          if (!afterUser || afterUser.id !== expectedUid) return;
          var d = res && res.data || {};
          if (res && res.error) { msg(note, "حصلت مشكلة. جرّب تاني.", true); btn.disabled = false; return; }
          if (!d.ok) {
            if (d.error === "not_enough_points") msg(note, "نقاطك مش كفاية. محتاج " + d.needed + " ومعاك " + d.balance + ".", true);
            else if (d.error === "out_of_stock") msg(note, "الجائزة دي خلصت.", true);
            else msg(note, "الجائزة دي مش متاحة دلوقتي.", true);
            btn.disabled = false;
            return;
          }
          msg(note, "تم. طلبك عند الأستاذ وهيوصل لك.", false);
          refresh(true);
        } catch (e) { msg(note, "حصلت مشكلة. جرّب تاني.", true); btn.disabled = false; }
      });
      right.appendChild(btn);
      right.appendChild(note);
      row.appendChild(left); row.appendChild(right);
      kids.push(row);
    });

    if (mine.length) {
      kids.push(el("p", "best", "طلباتك:"));
      mine.slice(0, 8).forEach(function (m) {
        var row = el("div", "gr-row");
        var left = el("div");
        left.appendChild(el("b", "", m.title || "جائزة"));
        left.appendChild(el("small", "", new Date(m.created_at).toLocaleDateString("ar-EG-u-nu-latn") + " · " + m.cost + " نقطة"));
        var chip = el("span", "gr-chip " + (m.status === "delivered" ? "ok" : m.status === "cancelled" ? "no" : ""),
          m.status === "delivered" ? "تم التسليم" : m.status === "cancelled" ? "ملغي" : "مستني الأستاذ");
        var right = el("div");
        right.appendChild(chip);
        if (m.status === "delivered" && m.note) right.appendChild(el("small", "", m.note));
        row.appendChild(left); row.appendChild(right);
        kids.push(row);
      });
    }
    body.replaceChildren.apply(body, kids);
  }

  var busy = false, lastLoad = 0, studentVersion = 0, activeStudentUid = null, studentAuthBound = false;
  function refresh(force) {
    var card = document.getElementById(CARD);
    if (!card) return;
    var c = sb();
    if (!c || !c.auth || !c.auth.getSession) return;
    if (!studentAuthBound && c.auth.onAuthStateChange) {
      studentAuthBound = true;
      c.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeStudentUid) return;
        activeStudentUid = uid;
        studentVersion++;
        busy = false;
        lastLoad = 0;
        var body = card.querySelector(".ps-body");
        if (!uid) {
          if (body) body.replaceChildren(el("p", "pane-empty", "سجّل دخولك لعرض نقاطك."));
          return;
        }
        refresh(true);
      });
    }
    if (busy) return;
    if (!force && Date.now() - lastLoad < 30000) return;
    busy = true;
    var version = ++studentVersion;
    c.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid) { if (version === studentVersion) busy = false; return; }
      if (version !== studentVersion) return;
      if (activeStudentUid && activeStudentUid !== uid) {
        activeStudentUid = uid;
        lastLoad = 0;
      }
      activeStudentUid = uid;
      var res = await Promise.all([
        c.rpc("my_points_balance"),
        c.from("rewards").select("id,title,description,cost,kind,stock,position").eq("active", true).order("position").order("cost"),
        c.from("reward_redemptions").select("id,reward_id,cost,status,note,created_at").order("created_at", { ascending: false }).limit(20)
      ]);
      var latest = await c.auth.getSession();
      var latestUser = latest && latest.data && latest.data.session && latest.data.session.user;
      if (version !== studentVersion || !latestUser || latestUser.id !== uid) return;
      busy = false;
      lastLoad = Date.now();
      if (res.some(function (x) { return x && x.error; })) {
        var errBody = card.querySelector(".ps-body");
        if (errBody) errBody.replaceChildren(el("p", "pane-empty", "مش قادرين نحمّل النقاط دلوقتي."));
        return;
      }
      var bal = res[0].data || {};
      var rewards = res[1].data || [];
      var mine = res[2].data || [];
      var titles = {};
      rewards.forEach(function (r) { titles[r.id] = r.title; });
      mine.forEach(function (m) { if (!m.title) m.title = titles[m.reward_id] || ""; });
      paintStudent(card, {
        available: Number(bal.available || 0), earned: Number(bal.earned || 0), spent: Number(bal.spent || 0)
      }, rewards, mine, uid);
    }).catch(function () {
      if (version !== studentVersion) return;
      busy = false;
      var body = card.querySelector(".ps-body");
      if (body) body.replaceChildren(el("p", "pane-empty", "مش قادرين نحمّل النقاط دلوقتي."));
    });
  }

  function tickStudent() {
    /* كريم شال «استبدل نقاطك» من صفحة الكورس في v486 (24 ديسمبر) والأدوات
       الشخصية بقت في ملف الطالب. الكارت كان لسه بيرجع لأنه بيتركّب مباشرة في
       #pane-ach، ومش بيعدّي على routeWidgets اللي فيه أمر الشيل. خلاص مش
       بيتركّب هنا خالص. */
    return;
    /* eslint-disable no-unreachable */
    if (!isCourse) return;
    var pane = document.getElementById("pane-ach");
    if (!pane || pane.hidden) return;
    var dyn = pane.querySelector(".pane-dyn");
    if (!dyn) return;
    var card = document.getElementById(CARD);
    if (!card) card = studentCard();
    if (card.parentNode !== dyn) dyn.appendChild(card);
    refresh(false);
  }

  /* ---------------- teacher side ---------------- */

  function adminCard() {
    var card = el("div", "my-courses");
    card.id = ADMIN;
    card.appendChild(el("h4", "", "جوايز النقاط"));
    card.appendChild(el("p", "exam-muted",
      "الطالب بيستبدل نقاطه بجائزة من اللي تكتبها هنا. اللي بيدخل النقاط هو الدروس والامتحانات والمذاكرة، " +
      "والخصم بيحصل على السيرفر. اكتب في خانة الملاحظة الكود أو التفاصيل اللي تظهر للطالب لما تسلّم."));

    var form = el("div");
    form.style.cssText = "display:grid;gap:8px;margin:0 0 10px";
    var title = el("input"); title.placeholder = "اسم الجائزة (مثال: درس مجاني)"; title.id = "ps-r-title";
    var cost = el("input"); cost.type = "number"; cost.min = "1"; cost.placeholder = "التكلفة بالنقاط"; cost.id = "ps-r-cost";
    var desc = el("input"); desc.placeholder = "وصف قصير (اختياري)"; desc.id = "ps-r-desc";
    var stock = el("input"); stock.type = "number"; stock.min = "0"; stock.placeholder = "العدد المتاح (سيبه فاضي = مفتوح)"; stock.id = "ps-r-stock";
    var code = el("input"); code.placeholder = "الكود أو الملاحظة اللي تظهر للطالب"; code.id = "ps-r-code";
    var add = el("button", "btn", "أضف الجائزة"); add.type = "button";
    var st = el("small", "");
    form.append(title, cost, desc, stock, code, add, st);
    card.appendChild(form);

    var list = el("div"); list.id = "ps-r-list";
    card.appendChild(list);
    var reqs = el("div"); reqs.id = "ps-r-reqs";
    card.appendChild(reqs);

    add.addEventListener("click", function () {
      var t = title.value.trim(), k = Number(cost.value);
      if (!t) return msg(st, "اكتب اسم الجائزة.", true);
      if (!k || k < 1) return msg(st, "اكتب تكلفة صحيحة بالنقاط.", true);
      msg(st, "بنحفظ...");
      var payload = code.value.trim() ? { note: code.value.trim() } : {};
      sb().from("rewards").insert({
        title: t, cost: Math.round(k), description: desc.value.trim() || null,
        stock: stock.value === "" ? null : Math.max(0, Math.round(Number(stock.value))),
        kind: "coupon", payload: payload, active: true
      }).then(function (r) {
        if (r.error) return msg(st, "مش قادرين نحفظ: " + r.error.message, true);
        msg(st, "اتضافت.");
        title.value = cost.value = desc.value = stock.value = code.value = "";
        paintAdmin();
      });
    });

    return card;
  }

  function paintAdmin() {
    var list = document.getElementById("ps-r-list");
    var reqs = document.getElementById("ps-r-reqs");
    if (!list || !reqs) return;
    var c = sb();
    c.from("rewards").select("id,title,cost,stock,active,payload,created_at").order("created_at", { ascending: false })
      .then(function (r) {
        var rows = r.data || [];
        var kids = [el("p", "exam-muted", "الجوايز: " + rows.length)];
        rows.forEach(function (x) {
          var row = el("div", "gr-row");
          var left = el("div");
          left.appendChild(el("b", "", x.title));
          left.appendChild(el("small", "", x.cost + " نقطة" + (x.stock == null ? "" : " · باقي " + x.stock) + (x.active ? "" : " · متوقفة")));
          var right = el("div");
          var b = el("button", "btn", x.active ? "إيقاف" : "تشغيل");
          b.type = "button";
          b.addEventListener("click", function () {
            b.disabled = true;
            c.from("rewards").update({ active: !x.active }).eq("id", x.id).then(function () { paintAdmin(); });
          });
          right.appendChild(b);
          row.appendChild(left); row.appendChild(right);
          kids.push(row);
        });
        list.replaceChildren.apply(list, kids);
      });

    c.from("reward_redemptions").select("id,student_id,reward_id,cost,status,created_at,rewards(title)").order("created_at", { ascending: false }).limit(30)
      .then(function (r) {
        var rows = r.data || [];
        var pending = rows.filter(function (x) { return x.status === "pending"; });
        var kids = [el("p", "exam-muted", "طلبات مستنية: " + pending.length)];
        rows.slice(0, 15).forEach(function (x) {
          var row = el("div", "gr-row");
          var left = el("div");
          left.appendChild(el("b", "", (x.rewards && x.rewards.title) || "جائزة"));
          left.appendChild(el("small", "", x.cost + " نقطة · " + new Date(x.created_at).toLocaleDateString("ar-EG-u-nu-latn") + " · " + x.status));
          var right = el("div");
          if (x.status === "pending") {
            var note = el("input"); note.placeholder = "الكود اللي يظهر للطالب"; note.style.cssText = "min-height:38px;margin:0 0 6px";
            var ok = el("button", "btn", "سلّم");
            ok.type = "button";
            ok.addEventListener("click", function () {
              ok.disabled = true;
              c.from("reward_redemptions").update({ status: "delivered", delivered_at: new Date().toISOString(), note: note.value.trim() || null })
                .eq("id", x.id).then(function () { paintAdmin(); });
            });
            var no = el("button", "btn btn-outline", "إلغاء");
            no.type = "button";
            no.addEventListener("click", function () {
              no.disabled = true;
              c.from("reward_redemptions").update({ status: "cancelled" }).eq("id", x.id).then(function () { paintAdmin(); });
            });
            right.append(note, ok, no);
          }
          row.appendChild(left); row.appendChild(right);
          kids.push(row);
        });
        reqs.replaceChildren.apply(reqs, kids);
      });
  }

  function tickAdmin() {
    var panel = document.getElementById("admin-panel");
    if (!panel || panel.hidden) return;
    if (document.getElementById(ADMIN)) { if (!window.__psAdminPainted) { window.__psAdminPainted = 1; paintAdmin(); } return; }
    panel.appendChild(adminCard());
    window.__psAdminPainted = 1;
    paintAdmin();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { if (window.engOnChange) window.engOnChange(function () { tickStudent(); tickAdmin(); }); else { tickStudent(); tickAdmin(); } });
  } else {
    if (window.engOnChange) window.engOnChange(function () { tickStudent(); tickAdmin(); }); else { tickStudent(); tickAdmin(); }
  }
})();
