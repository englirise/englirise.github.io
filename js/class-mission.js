/* Englirise: مهمة الصف الجماعية 🤝 (08)
   هدف أسبوعي لكل الصف: الأستاذ بيختار درس ورقم — لما العدد ده من الطلاب يخلّص
   الدرس، كل واحد خلّصه بيستلم نقاط زيادة. الحساب على السيرفر في
   my_class_mission() و claim_class_mission()، مش في المتصفح. */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__cmLoaded) return;
  window.__cmLoaded = 1;

  var ADMIN = "cm-admin", STUDENT = "cm-student";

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
  function isAdmin() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin) return !!window.EnglirisePerm.isAdmin(); } catch (e) {}
    return false;
  }
  function toolsAnchor() {
    var cards = document.querySelectorAll(".my-courses");
    for (var i = 0; i < cards.length; i++) {
      var t = cards[i].textContent || "";
      if (t.indexOf("أكواد تفعيل الكورسات") >= 0 || t.indexOf("دفتر الحسابات") >= 0) return cards[i];
    }
    return null;
  }
  function bar(done, target) {
    var wrap = el("div");
    wrap.style.cssText = "height:10px;border-radius:999px;background:var(--edge,var(--navy-700));overflow:hidden";
    var fill = el("div");
    var pct = target > 0 ? Math.min(100, Math.round(done * 100 / target)) : 0;
    fill.style.cssText = "height:100%;width:" + pct + "%;background:var(--cyan,#2AD3C9)";
    wrap.appendChild(fill);
    return wrap;
  }

  /* لو الإجابة 401/403 مفيش فايدة من المحاولة تاني. أي فشل تاني (نت واقف،
     timeout، 500) بياخد لحد 3 محاولات قبل ما البلوك يختفي خالص. */
  var gone = false;
  var tries = 0;
  function isAuthErr(e) {
    if (!e) return false;
    var s = e.status || e.statusCode;
    if (s === 401 || s === 403) return true;
    return /jwt|permission denied|row-level security|invalid api key|not signed in|unauthorized|forbidden/i
      .test(String(e.message || "") + " " + String(e.code || ""));
  }
  function drop(card, err) {
    if (!err || isAuthErr(err) || ++tries >= 3) gone = true;
    card.remove();
  }

  /* ---------- student ---------- */
  function studentCard(client) {
    var host = document.getElementById("ux-practice");
    var parent = (host && host.parentNode) || document.getElementById("app");
    if (!parent || document.getElementById(STUDENT)) return false;
    var card = el("section", "card");
    card.id = STUDENT;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("b", "", "مهمة الصف الأسبوعية 🤝"));
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px";
    card.appendChild(body);
    parent.insertBefore(card, parent.firstChild);

    client.rpc("my_class_mission").then(function (r) {
      if (r && r.error) { drop(card, r.error); return; }
      var m = (r.data || [])[0];
      if (!m) { gone = true; card.remove(); return; }
      body.appendChild(el("p", "", "الهدف: " + m.done_count + " من " + m.target_count + " طالب يخلّصوا «" + (m.lesson_title || "الدرس") + "»"));
      body.appendChild(bar(m.done_count, m.target_count));
      var line = el("p", "", "لما نوصل، كل واحد خلّص الدرس بياخد +" + m.bonus_points + " نقطة.");
      line.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
      body.appendChild(line);
      if (m.note) body.appendChild(el("p", "", m.note));
      var st = el("span", "");
      st.style.cssText = "font-size:.85rem;opacity:.9";
      if (m.i_claimed) {
        st.textContent = "استلمت مكافأتك ✓";
      } else if (m.done_count >= m.target_count && m.i_finished) {
        var b = el("button", "", "استلم +" + m.bonus_points + " نقطة");
        b.type = "button";
        b.style.cssText = "justify-self:start;font:inherit;padding:8px 14px;border-radius:999px;border:1px solid var(--cyan,#2AD3C9);background:transparent;color:inherit;cursor:pointer";
        b.addEventListener("click", function () {
          b.disabled = true;
          st.textContent = "بنستلم...";
          client.rpc("claim_class_mission").then(function (x) {
            var d = (x && x.data) || {};
            if (d.ok) { st.textContent = "اتضافت +" + d.bonus + " نقطة ✓"; b.remove(); }
            else { b.disabled = false; st.textContent = d.reason === "not_finished" ? "لازم تخلّص الدرس الأول." : "الهدف لسه ما اتحققش."; }
          }, function () { b.disabled = false; st.textContent = "مش قادر أستلم دلوقتي، جرّب تاني."; });
        });
        body.appendChild(b);
      } else if (!m.i_finished) {
        st.textContent = "خلّص الدرس عشان تبقى واحد من العدد.";
      } else {
        st.textContent = "إنت خلّصت ✓ — مستنيين باقي الصف.";
      }
      body.appendChild(st);
    });
    return true;
  }

  /* ---------- points card: the mission bonus is part of the total, shown ---------- */
  function decoratePoints(client) {
    client.rpc("my_mission_bonus").then(function (r) {
      var mb = r && typeof r.data === "number" ? r.data : 0;
      if (!mb) return;
      var cards = document.querySelectorAll("div,section");
      for (var i = 0; i < cards.length; i++) {
        var c = cards[i];
        if (c.getAttribute("data-cm-points")) continue;
        var txt = c.textContent || "";
        if (txt.indexOf("نقاطك ومستواك") < 0 || txt.length > 400) continue;
        var ps = c.querySelectorAll("p");
        for (var j = 0; j < ps.length; j++) {
          var m = (ps[j].textContent || "").match(/المستوى\s*(\d+)\s*—\s*(\d+)\s*نقطة خبرة/);
          if (!m) continue;
          c.setAttribute("data-cm-points", "1");
          var xp = parseInt(m[2], 10) + mb;
          ps[j].textContent = ps[j].textContent.replace(m[2], String(xp));
          var line = el("p", "", "منها " + mb + " من مهمة الصف 🤝");
          line.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
          ps[j].parentNode.insertBefore(line, ps[j].nextSibling);
          return;
        }
      }
    });
  }

  /* ---------- teacher ---------- */
  function teacherCard(client) {
    var anchor = toolsAnchor();
    if (!anchor || document.getElementById(ADMIN)) return false;
    var card = el("div", "my-courses");
    card.id = ADMIN;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("h4", "", "مهمة الصف الجماعية 🤝"));
    var note = el("p", "", "اختار درس ورقم: لما العدد ده من الطلاب يخلّصوا الدرس، كل واحد خلّصه ياخد النقاط.");
    note.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
    card.appendChild(note);
    var now = el("div");
    now.style.cssText = "display:grid;gap:6px";
    card.appendChild(now);

    var form = el("div");
    form.style.cssText = "display:grid;gap:6px";
    var sel = el("select");
    sel.style.cssText = "width:100%;padding:8px;border-radius:8px";
    sel.appendChild(el("option", { value: "" }, "اختار الدرس..."));
    var target = el("input"); target.type = "number"; target.min = "1"; target.value = "10"; target.placeholder = "عدد الطلاب";
    var bonus = el("input"); bonus.type = "number"; bonus.min = "0"; bonus.value = "20"; bonus.placeholder = "نقاط المكافأة";
    [target, bonus].forEach(function (i) { i.style.cssText = "width:100%;padding:8px;border-radius:8px"; form.appendChild(i); });
    var msg = el("span"); msg.style.cssText = "font-size:.82rem;opacity:.9";
    var save = el("button", "", "ابدأ المهمة");
    save.type = "button";
    save.style.cssText = "justify-self:start;font:inherit;padding:8px 14px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
    form.insertBefore(sel, target);
    form.appendChild(save); form.appendChild(msg);
    card.appendChild(form);
    anchor.parentNode.insertBefore(card, anchor.nextSibling);

    client.from("lessons").select("id,title").order("title").limit(300).then(function (r) {
      ((r && r.data) || []).forEach(function (l) {
        sel.appendChild(el("option", { value: l.id }, (l.title || "").slice(0, 60)));
      });
    });

    function paintCurrent() {
      now.textContent = "";
      client.rpc("my_class_mission").then(function (r) {
        var m = (r.data || [])[0];
        if (!m) { now.appendChild(el("p", "", "مفيش مهمة شغالة دلوقتي.")); return; }
        now.appendChild(el("p", "", "«" + (m.lesson_title || "الدرس") + "» — " + m.done_count + " من " + m.target_count));
        now.appendChild(bar(m.done_count, m.target_count));
        var b = el("button", "", "إيقاف المهمة");
        b.type = "button";
        b.style.cssText = "justify-self:start;font:inherit;font-size:.8rem;padding:5px 12px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
        b.addEventListener("click", function () {
          b.disabled = true;
          client.from("class_missions").update({ active: false }).eq("id", m.mission_id).then(function (x) {
            if (x.error) { msg.textContent = "مش قادر: " + x.error.message; b.disabled = false; return; }
            paintCurrent();
          });
        });
        now.appendChild(b);
      });
    }
    paintCurrent();

    save.addEventListener("click", function () {
      if (!sel.value) { msg.textContent = "اختار درس الأول."; return; }
      var t = parseInt(target.value, 10), bo = parseInt(bonus.value, 10);
      if (!t || t < 1) { msg.textContent = "اكتب رقم طلاب صح."; return; }
      save.disabled = true;
      msg.textContent = "بنحفظ...";
      client.from("class_missions").update({ active: false }).eq("active", true).then(function () {
        return client.from("class_missions").insert({ lesson_id: sel.value, target_count: t, bonus_points: isNaN(bo) ? 20 : bo });
      }).then(function (x) {
        save.disabled = false;
        if (x && x.error) { msg.textContent = "مش قادر: " + x.error.message; return; }
        msg.textContent = "المهمة بدأت ✓";
        paintCurrent();
      }, function (e) { save.disabled = false; msg.textContent = "مش قادر: " + (e && e.message); });
    });
    return true;
  }

  var busy = false;
  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return;
    if (busy) return;
    if (document.getElementById(ADMIN) || document.getElementById(STUDENT)) return;
    var client = sb();
    if (!client) return;
    busy = true;
    try {
      Promise.resolve(isAdmin() ? teacherCard(client) : studentCard(client))
        .then(function () { busy = false; }, function () { busy = false; });
      if (!isAdmin()) decoratePoints(client);
    } catch (e) { busy = false; window.__cmErr = String(e && e.stack || e); }
  }
  var authClient = sb(), authListenerBound = false, knownUid = null;
  if (authClient && authClient.auth && authClient.auth.onAuthStateChange && !authListenerBound) {
    authListenerBound = true;
    authClient.auth.getSession().then(function (r) {
      knownUid = r && r.data && r.data.session && r.data.session.user
        ? r.data.session.user.id : null;
    });
    authClient.auth.onAuthStateChange(function (_event, session) {
      var nextUid = session && session.user ? session.user.id : null;
      if (nextUid === knownUid) return;
      knownUid = nextUid;
      gone = false;
      tries = 0;
      busy = false;
      var adminCard = document.getElementById(ADMIN);
      var studentCardNode = document.getElementById(STUDENT);
      if (adminCard) adminCard.remove();
      if (studentCardNode) studentCardNode.remove();
      if (nextUid) setTimeout(mount, 0);
    });
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  /* The tools panel is built after this script runs, so keep checking for a
     couple of minutes instead of relying on one mutation. */
  /* Was a 1s timer for up to 150 rounds; a DOM change is the event. */
  var checkPanels = function () {
    if (!document.getElementById(ADMIN) && !document.getElementById(STUDENT)) mount();
  };
  if (window.engOnChange) window.engOnChange(checkPanels); else checkPanels();

  try {
    new MutationObserver(function () {
      if (!document.getElementById(ADMIN) && !document.getElementById(STUDENT)) mount();
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
