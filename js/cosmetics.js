/* Englirise: مكافآت شكلية 🎨 (10)
   كل مستوى يفتح شكل جديد: إطار، ثيم، تصميم شهادة. الشكل اللي الطالب بيختاره
   بيتسجل في student_looks، والقواعد على السيرفر في my_looks() و pick_look(). */
(function () {
  "use strict";
  if (window.__cxLoaded) return;
  window.__cxLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "cx-card";
  /* لاتش: لو الإجابة رجعت فاضية أو فشلت، البلوك ميرجعش يتحط تاني
     (كان بيشيل نفسه، والمراقب كان بيرجّعه، فبيسأل السيرفر 5 مرات في الثانية) */
  var KIND_LABEL = { frame: "إطار", theme: "ثيم", cert: "شهادة" };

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

  /* Applying a look is a colour on the page: the frame tints the header ring,
     the theme sets the accent, the certificate keeps a note for printing. */
  function applyLooks(rows) {
    var root = document.documentElement;
    rows.forEach(function (r) {
      if (!r.chosen) return;
      if (r.kind === "frame") root.style.setProperty("--cx-frame", r.style);
      if (r.kind === "theme") root.style.setProperty("--cyan", r.style);
      if (r.kind === "cert") root.setAttribute("data-cert", r.key);
    });
    var head = document.querySelector("header, .topbar, #tb");
    if (head) {
      var frame = rows.filter(function (r) { return r.kind === "frame" && r.chosen; })[0];
      if (frame) head.style.boxShadow = "inset 0 -3px 0 " + frame.style;
    }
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
  /* الإجابة بتتخزن على مستوى الصفحة: لو الكارت اتحط تاني بعد إعادة رسم،
     بيرسم من نفس الإجابة بدل ما يسأل السيرفر من الأول.
     مهم: rpc() في supabase بترجّع thenable مش وعد — كل مرة تتسلسل عليها
     بتبعت الطلب من جديد. عشان كده بنلفها في Promise حقيقي مرة واحدة،
     وإلا الكارت الواحد بيسأل السيرفر بعدد مرات رسمه (كان 15 مرة في تحميل واحد). */
  var looksP = null;
  function loadLooks(client) {
    if (!looksP) {
      looksP = Promise.resolve(client.rpc("my_looks")).then(function (r) { return r; }, function (e) { looksP = null; throw e; });
    }
    return looksP;
  }
  function paint(client, card, body) {
    loadLooks(client).then(function (r) {
      body.textContent = "";
      if (r && r.error) { drop(card, r.error); return; }
      var rows = (r && r.data) || [];
      if (!rows.length) { gone = true; card.remove(); return; }
      var level = 0;
      rows.forEach(function (x) { if (x.level > level && x.unlocked) level = x.level; });
      applyLooks(rows);
      body.appendChild(el("p", "", "مستواك " + level + " — كل مستوى بيفتح شكل جديد."));
      ["frame", "theme", "cert"].forEach(function (kind) {
        var group = rows.filter(function (x) { return x.kind === kind; });
        if (!group.length) return;
        body.appendChild(el("b", "", KIND_LABEL[kind]));
        var row = el("div");
        row.style.cssText = "display:flex;flex-wrap:wrap;gap:6px";
        group.forEach(function (x) {
          var chip = el("button", "", x.label + (x.chosen ? " ✓" : ""));
          chip.type = "button";
          var base = "font:inherit;font-size:.8rem;padding:6px 12px;border-radius:999px;cursor:pointer;background:transparent;color:inherit;border:1px solid ";
          chip.style.cssText = base + (x.chosen ? "var(--cyan,#2AD3C9)" : "var(--edge,var(--navy-700))") + ";opacity:" + (x.unlocked ? "1" : ".45");
          if (!x.unlocked) {
            chip.title = "يفتح عند المستوى " + x.level;
            chip.addEventListener("click", function () {
              chip.textContent = x.label + " — يفتح عند المستوى " + x.level;
            });
          } else if (!x.chosen) {
            chip.addEventListener("click", function () {
              chip.disabled = true;
              client.rpc("pick_look", { p_kind: kind, p_key: x.key }).then(function (res) {
                var d = (res && res.data) || {};
                if (!d.ok) { chip.disabled = false; chip.textContent = "مش متاح لسه"; return; }
                looksP = null;
                paint(client, card, body);
              }, function () { chip.disabled = false; });
            });
          }
          if (x.style) chip.style.borderRight = "6px solid " + x.style;
          row.appendChild(chip);
        });
        body.appendChild(row);
      });
    }, function () { drop(card, null); });
  }

  /* الكارت اللي اتبنى مرة بيفضل في الميموري: لو إعادة رسم الصفحة شالته،
     بنرجّعه زي ما هو بدل ما نبنيه من الأول ونسأل السيرفر تاني. */
  var cardEl = null;
  function studentCard(client) {
    var host = document.getElementById("ux-practice");
    var parent = (host && host.parentNode) || document.getElementById("app");
    if (!parent || document.getElementById(CARD)) return false;
    if (cardEl) { parent.insertBefore(cardEl, parent.firstChild); return true; }
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("b", "", "شكلك 🎨"));
    var note = el("p", "", "الإطار والثيم وتصميم الشهادة بيفتحوا مع المستويات. اختار اللي يعجبك.");
    note.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
    card.appendChild(note);
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px";
    card.appendChild(body);
    cardEl = card;
    parent.insertBefore(card, parent.firstChild);
    paint(client, card, body);
    return true;
  }

  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    if (isAdmin()) return false;
    var client = sb();
    if (!client) return false;
    return studentCard(client);
  }
  if (window.engSignedIn) window.engSignedIn(function (ok) { if (ok) mount(); }); else mount();
  /* Was a 1s timer for up to 150 rounds. */
  var mountIfMissing = function () { if (!gone && !document.getElementById(CARD)) mount(); };
  if (window.engOnChange) window.engOnChange(mountIfMissing); else mountIfMissing();
  try {
    new MutationObserver(function () { if (!gone && !document.getElementById(CARD)) mount(); })
      .observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
