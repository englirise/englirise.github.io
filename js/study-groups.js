/* Englirise: مجموعات دراسة — طلاب نفس الصف في مجموعات صغيرة بتتنافس.
   Create a group (get a 6-character code), join with a code, see your group's
   members with their points, and where your group stands in the grade.
   First names only, one group per student, same privacy line as غرفة المذاكرة. */
(function () {
  "use strict";
  if (window.__sgLoaded) return;
  window.__sgLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "sg-card";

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
  function btn(tx, fn) {
    var b = el("button", null, tx);
    b.type = "button";
    b.style.cssText = "font:inherit;font-size:.82rem;font-weight:700;background:var(--cyan);color:var(--onc,#04121C);border:0;border-radius:9px;padding:7px 14px;cursor:pointer";
    b.addEventListener("click", fn);
    return b;
  }
  function ghost(tx, fn) {
    var b = btn(tx, fn);
    b.style.background = "transparent";
    b.style.color = "inherit";
    b.style.border = "1px solid var(--edge)";
    return b;
  }
  function input(ph) {
    var i = el("input");
    i.type = "text";
    i.placeholder = ph;
    i.style.cssText = "font:inherit;font-size:.85rem;padding:8px 10px;border-radius:9px;border:1px solid var(--edge);background:transparent;color:inherit;flex:1 1 120px;min-width:0";
    return i;
  }
  function num(x) { return "\u2066" + x + "\u2069"; }
  var REASONS = {
    already_in_group: "انت في مجموعة خلاص. اطلع منها الأول لو عايز تغيّرها.",
    no_such_group: "الكود غلط. راجع الكود مع صاحب المجموعة.",
    other_grade: "المجموعة دي لصف تاني.",
    group_full: "المجموعة كاملة. قول لصاحبها يزوّد العدد.",
    name_too_short: "اكتب اسم للمجموعة (حرفين على الأقل).",
    no_grade: "صفك مش متسجل. كلّم المستر.",
    login_required: "سجّل دخول الأول."
  };

  var gone = false, tries = 0;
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
  function missingFn(err) {
    var s = String((err && (err.code || "")) + " " + (err && err.message || ""));
    return /PGRST202|42883|does not exist|not find the function|schema cache/i.test(s);
  }

  function build(client, card) {
    card.textContent = "";
    card.appendChild(el("b", "", "👥 مجموعات دراسة"));
    var note = el("p", "muted", "مجموعة صغيرة من صفّك (8 كتير) بتتنافسوا على النقاط. الأسماء الأولى بس.");
    note.style.cssText = "font-size:.85rem;margin:0";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:10px;margin-top:10px";
    card.appendChild(body);
    load(body, card);
  }

  /* مجموعة الطالب بتتقرأ مرة واحدة في الصفحة. rpc() thenable بتبعت الطلب مع
     كل تسلسل، فبنخزن وعد حقيقي؛ ولما الطالب يعمل/ينضم/يطلع من مجموعة بنمسحه
     عشان يتقرأ من جديد مرة واحدة. */
  var groupP = null, groupUid = null, activeUid = null, groupVersion = 0, authBound = false;
  function load(body, card) {
    var version = ++groupVersion, client = S();
    body.textContent = "";
    body.appendChild(el("p", "muted", "بنجيب مجموعتك…"));
    if (!client || !client.auth || !client.auth.getSession) return;
    client.auth.getSession().then(async function (sessionResult) {
      var session = sessionResult && sessionResult.data && sessionResult.data.session;
      var uid = session && session.user && session.user.id;
      if (!uid || version !== groupVersion) {
        if (version === groupVersion) { body.textContent = ""; body.appendChild(el("p", "muted", "سجّل دخولك الأول.")); }
        return;
      }
      if (activeUid !== uid || groupUid !== uid) { activeUid = uid; groupUid = uid; groupP = null; }
      if (!groupP) groupP = Promise.resolve(client.rpc("my_study_group")).then(function (r) { return r; }, function (e) { groupP = null; throw e; });
      var r = await groupP;
      var latest = await client.auth.getSession();
      var latestUser = latest && latest.data && latest.data.session && latest.data.session.user;
      if (version !== groupVersion || !latestUser || latestUser.id !== uid || activeUid !== uid) return;
      if (r && r.error && missingFn(r.error)) { gone = true; card.remove(); return; }
      if (r && r.error) { drop(card, r.error); return; }
      var d = (r && r.data) || {};
      if (d.group) renderGroup(body, d);
      else renderJoin(body);
    }).catch(function () { if (version === groupVersion) drop(card, null); });
  }
  function S() { return sb(); }

  function renderJoin(body) {
    body.textContent = "";
    var make = el("div");
    make.style.cssText = "display:grid;gap:6px;border:1px solid var(--edge);border-radius:12px;padding:10px 12px";
    make.appendChild(el("b", "", "اعمل مجموعتك"));
    var nameRow = el("div");
    nameRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
    var nm = input("اسم المجموعة، مثال: صقور تالتة");
    nameRow.appendChild(nm);
    nameRow.appendChild(btn("اعمل", function () { create(nm.value, msg); }));
    make.appendChild(nameRow);
    body.appendChild(make);

    var join = el("div");
    join.style.cssText = "display:grid;gap:6px;border:1px solid var(--edge);border-radius:12px;padding:10px 12px";
    join.appendChild(el("b", "", "عندك كود؟"));
    var codeRow = el("div");
    codeRow.style.cssText = "display:flex;gap:6px;flex-wrap:wrap";
    var cd = input("الكود (6 حروف/أرقام)");
    cd.dir = "ltr";
    cd.style.textTransform = "uppercase";
    codeRow.appendChild(cd);
    codeRow.appendChild(btn("انضم", function () { joinGroup(cd.value, msg); }));
    join.appendChild(codeRow);
    body.appendChild(join);

    var msg = el("p", "muted", "");
    msg.style.cssText = "font-size:.8rem;margin:0;min-height:1.1em";
    body.appendChild(msg);
  }

  function create(name, msg) {
    msg.textContent = "بنعمل المجموعة…";
    S().rpc("create_study_group", { p_name: String(name || "").trim() }).then(function (r) {
      var d = (r && r.data) || {};
      if (r && r.error) { msg.textContent = REASONS[reasonOf(r.error)] || "مش اتعملت. جرّب تاني."; return; }
      if (!d.ok) { msg.textContent = REASONS[d.message] || "مش اتعملت. جرّب تاني."; return; }
      groupP = null;
      load(document.querySelector("#" + CARD + " > div:last-child"), document.getElementById(CARD));
    }, function () { msg.textContent = "مش اتعملت. جرّب تاني."; });
  }
  function joinGroup(code, msg) {
    var c = String(code || "").trim().toUpperCase();
    if (c.length !== 6) { msg.textContent = "الكود 6 حروف أو أرقام."; return; }
    msg.textContent = "بننضم…";
    S().rpc("join_study_group", { p_code: c }).then(function (r) {
      var d = (r && r.data) || {};
      if (r && r.error) { msg.textContent = REASONS[reasonOf(r.error)] || "مش قدرنا ننضم. جرّب تاني."; return; }
      if (!d.ok) { msg.textContent = REASONS[d.message] || "مش قدرنا ننضم. جرّب تاني."; return; }
      groupP = null;
      load(document.querySelector("#" + CARD + " > div:last-child"), document.getElementById(CARD));
    }, function () { msg.textContent = "مش قدرنا ننضم. جرّب تاني."; });
  }
  function reasonOf(err) {
    var m = String((err && err.message) || "");
    var hit = Object.keys(REASONS).filter(function (k) { return m.indexOf(k) >= 0; })[0];
    return hit || m;
  }

  function renderGroup(body, d) {
    body.textContent = "";
    var g = d.group;
    var head = el("div");
    head.style.cssText = "display:grid;gap:6px;border:1px solid var(--edge);border-radius:12px;padding:10px 12px";
    var top = el("div");
    top.style.cssText = "display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap";
    var nm = el("b", null, g.name);
    nm.style.fontSize = ".95rem";
    top.appendChild(nm);
    var code = el("span", null, g.code);
    code.dir = "ltr";
    code.style.cssText = "font-family:ui-monospace,monospace;font-size:.82rem;letter-spacing:2px;border:1px dashed var(--edge);border-radius:8px;padding:3px 9px";
    top.appendChild(code);
    head.appendChild(top);
    var hint = el("div", "muted", "الكود ده اللي تبعت لصحابك عشان ينضموا. " + num((d.members || []).length) + " من " + num(g.max_members));
    hint.style.fontSize = ".76rem";
    head.appendChild(hint);
    body.appendChild(head);

    var ml = el("div");
    ml.style.cssText = "display:grid;gap:4px";
    (d.members || []).forEach(function (m, i) {
      var row = el("div");
      row.style.cssText = "display:flex;justify-content:space-between;gap:8px;font-size:.85rem;border:1px solid var(--edge);border-radius:9px;padding:6px 10px" + (m.me ? ";border-color:var(--cyan)" : "");
      row.appendChild(el("span", null, num(i + 1) + ". " + m.name + (m.me ? " (انت)" : "")));
      var p = el("span", null, num(m.points) + " نقطة");
      p.style.cssText = "opacity:.85";
      row.appendChild(p);
      ml.appendChild(row);
    });
    body.appendChild(ml);

    var st = (d.standings || []).filter(function (s) { return s.total > 0; });
    if (st.length > 1) {
      var sh = el("b", null, "ترتيب المجموعات في صفّك");
      sh.style.fontSize = ".86rem";
      body.appendChild(sh);
      var sl = el("div");
      sl.style.cssText = "display:grid;gap:4px";
      st.forEach(function (s, i) {
        var row = el("div");
        row.style.cssText = "display:flex;justify-content:space-between;gap:8px;font-size:.82rem;padding:4px 8px;border-radius:8px" + (s.mine ? ";background:rgba(18,200,220,.10);font-weight:700" : "");
        row.appendChild(el("span", null, num(i + 1) + ". " + s.name + (s.mine ? " — مجموعتك" : "")));
        row.appendChild(el("span", null, num(s.total) + " نقطة"));
        sl.appendChild(row);
      });
      body.appendChild(sl);
    }

    var foot = el("div");
    foot.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
    foot.appendChild(ghost("اطلع من المجموعة", function () {
      S().rpc("leave_study_group").then(function () {
        groupP = null;
        load(document.querySelector("#" + CARD + " > div:last-child"), document.getElementById(CARD));
      }, function () {});
    }));
    body.appendChild(foot);
  }

  /* الكارت اللي اتبنى مرة بيفضل في الميموري، فإعادة رسم الصفحة بترجّعه بدل
     ما تبنيه وتسأل السيرفر تاني. */
  var cardEl = null;
  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var parent = document.getElementById("app");
    if (!client || !parent) return false;
    if (!authBound && client.auth && client.auth.onAuthStateChange) {
      authBound = true;
      client.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === activeUid) return;
        activeUid = uid;
        groupVersion++;
        groupP = null;
        groupUid = null;
        if (!uid) {
          if (cardEl) cardEl.remove();
          cardEl = null;
          return;
        }
        if (cardEl) build(client, cardEl);
      });
    }
    if (cardEl) { parent.insertBefore(cardEl, parent.firstChild); return true; }
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    cardEl = card;
    parent.insertBefore(card, parent.firstChild);
    build(client, card);
    return true;
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  var ticks = 0;
  var iv = setInterval(function () { if (gone || mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try {
    new MutationObserver(function () { if (!gone && !document.getElementById(CARD)) mount(); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
