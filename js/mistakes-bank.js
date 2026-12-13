/* Englirise: بنك أخطاء المصريين 🚩
   الغلط الشائع → الصح + ليه، مقسّم بالصف. الطالب بيشوف صفّه، والمستر بيضيف من نفس الكارت. */
(function () {
  "use strict";
  if (window.__mbLoaded) return;
  window.__mbLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "mb-card";

  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function isAdmin() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin) return !!window.EnglirisePerm.isAdmin(); } catch (e) {}
    return false;
  }
  function el(t, c, x) {
    var n = document.createElement(t);
    if (c) n.className = c;
    if (x != null) n.textContent = x;
    return n;
  }
  function field(label, ph) {
    var wrap = el("label");
    wrap.style.cssText = "display:grid;gap:4px;font-size:.85rem";
    wrap.appendChild(el("span", null, label));
    var i = el("input");
    i.type = "text";
    i.placeholder = ph || "";
    i.style.cssText = "font:inherit;padding:8px 10px;border-radius:9px;border:1px solid var(--edge);background:transparent;color:inherit";
    wrap.appendChild(i);
    return { wrap: wrap, input: i };
  }

  function renderRows(box, rows, admin, client, onChanged) {
    box.textContent = "";
    if (!rows.length) {
      box.appendChild(el("p", "muted", admin ? "مفيش أخطاء متسجلة لسه. ضيف أول واحد من تحت." : "لسه مفيش أخطاء متسجلة."));
      return;
    }
    rows.forEach(function (r) {
      var row = el("div");
      row.style.cssText = "border:1px solid var(--edge);border-radius:10px;padding:9px 11px;display:grid;gap:4px";
      var top = el("div");
      top.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;align-items:center";
      var bad = el("span", null, "❌ " + r.wrong_text);
      bad.style.cssText = "color:#d9534f;text-decoration:line-through";
      var good = el("span", null, "✅ " + r.right_text);
      good.style.cssText = "color:#1a9c6b;font-weight:700";
      top.appendChild(bad);
      top.appendChild(good);
      if (r.tag) {
        var tag = el("span", null, r.tag);
        tag.style.cssText = "font-size:.72rem;border:1px solid var(--edge);border-radius:999px;padding:1px 8px;opacity:.8";
        top.appendChild(tag);
      }
      row.appendChild(top);
      if (r.why_text) {
        var why = el("div", null, r.why_text);
        why.style.cssText = "font-size:.82rem;opacity:.8";
        row.appendChild(why);
      }
      var ex = (r.exercises && r.exercises.length) ? r.exercises : [];
      if (ex.length) {
        var det = el("details");
        det.style.cssText = "font-size:.85rem";
        var sum = el("summary", null, "تمارين (" + ex.length + ")");
        sum.style.cssText = "cursor:pointer;opacity:.85";
        det.appendChild(sum);
        var box2 = el("div");
        box2.style.cssText = "display:grid;gap:5px;margin-top:6px";
        ex.forEach(function (x, i) {
          var q = el("div");
          q.style.cssText = "display:flex;gap:8px;align-items:flex-start;flex-wrap:wrap";
          var num = el("span", null, (i + 1) + ".");
          num.style.cssText = "opacity:.6;min-width:16px";
          q.appendChild(num);
          var txt = el("span", null, x.q || "");
          txt.style.flex = "1 1 220px";
          q.appendChild(txt);
          var ans = el("span", null, x.a || "");
          ans.style.cssText = "display:none;color:#1a9c6b;font-weight:700;flex-basis:100%";
          var show = el("button", null, "الإجابة");
          show.type = "button";
          show.style.cssText = "font:inherit;font-size:.75rem;background:transparent;border:1px solid var(--edge);border-radius:8px;padding:2px 9px;color:inherit;cursor:pointer";
          show.addEventListener("click", function () {
            ans.style.display = ans.style.display === "none" ? "block" : "none";
          });
          q.appendChild(show);
          q.appendChild(ans);
          box2.appendChild(q);
        });
        det.appendChild(box2);
        row.appendChild(det);
      }
      if (admin) {
        var del = el("button", null, "امسح");
        del.type = "button";
        del.style.cssText = "justify-self:start;font:inherit;font-size:.75rem;background:transparent;border:1px solid var(--edge);border-radius:8px;padding:3px 10px;color:inherit;cursor:pointer";
        del.addEventListener("click", function () {
          del.disabled = true;
          client.from("mistakes_bank").update({ published: false }).eq("id", r.id).then(function (res) {
            if (res && res.error) { del.disabled = false; return; }
            onChanged();
          }, function () { del.disabled = false; });
        });
        row.appendChild(del);
      }
      box.appendChild(row);
    });
  }

  /* لاتش: نفس علاج الكوزمتكس — ميرجعش يتحط بعد ما يفشل أو يفضى */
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

  function build(client, card) {
    var admin = isAdmin();
    card.textContent = "";
    card.appendChild(el("b", "", "أخطاء بنقع فيها 🚩"));
    var note = el("p", "muted", "أخطاء شائعة في الإنجليزي — الغلط، الصح، وليه. راجعها قبل الامتحان.");
    note.style.cssText = "font-size:.85rem;margin:0";
    card.appendChild(note);
    var list = el("div");
    list.style.cssText = "display:grid;gap:8px;margin-top:8px;max-height:360px;overflow:auto";
    card.appendChild(list);

    /* نفس الفكرة: إجابة واحدة للصفحة كلها، والكارت اللي بيرجع بيتحط
       بيرسم منها على طول بدل ما يسأل السيرفر تاني. */
    function load() {
      /* نفس علاج الكوزمتكس: rpc() thenable بتبعت الطلب مع كل تسلسل، فالوعد
         الحقيقي هو اللي بيتخزن — طلب واحد لكل تحميل صفحة. */
      if (!window.__mkPromise) {
        window.__mkPromise = Promise.resolve(client.rpc("my_mistakes")).then(function (r) { return r; }, function (e) { window.__mkPromise = null; throw e; });
      }
      window.__mkPromise.then(function (r) {
        if (r && r.error) { drop(card, r.error); return; }
        var rows = (r && r.data) || [];
        if (!admin && !rows.length) { gone = true; card.remove(); return; }
        renderRows(list, rows, admin, client, load);
      }, function () { drop(card, null); });
    }
    load();

    if (!admin) return;
    var form = el("div");
    form.style.cssText = "display:grid;gap:6px;margin-top:12px;border-top:1px dashed var(--edge);padding-top:10px";
    form.appendChild(el("b", "", "ضيف خطأ جديد"));
    var w = field("الغلط", "مثال: I am agree");
    var rr = field("الصح", "مثال: I agree");
    var wy = field("ليه (اختياري)", "agree فعل مش صفة");
    var tg = field("نوع (اختياري)", "جرامر / كلمة / نطق / إملاء");
    [w, rr, wy, tg].forEach(function (f) { form.appendChild(f.wrap); });
    var btn = el("button", "btn", "ضيف");
    btn.type = "button";
    btn.style.justifySelf = "start";
    btn.addEventListener("click", function () {
      if (!w.input.value.trim() || !rr.input.value.trim()) { btn.textContent = "اكتب الغلط والصح"; return; }
      btn.disabled = true;
      client.rpc("add_mistake", {
        p_wrong: w.input.value.trim(), p_right: rr.input.value.trim(),
        p_why: wy.input.value.trim() || null, p_tag: tg.input.value.trim() || null, p_grade: null
      }).then(function (res) {
        var d = (res && res.data) || {};
        btn.disabled = false;
        if (!d.ok) { btn.textContent = "مش اتحفظ: " + (d.reason || "خطأ"); return; }
        btn.textContent = "ضيف";
        w.input.value = rr.input.value = wy.input.value = tg.input.value = "";
        window.__mkPromise = null;
        load();
      }, function () { btn.disabled = false; btn.textContent = "جرّب تاني"; });
    });
    form.appendChild(btn);
    card.appendChild(form);
  }

  function host() {
    if (isAdmin()) {
      var panel = document.getElementById("admin-panel");
      if (!panel) return null;
      var cards = panel.querySelectorAll(".my-courses");
      return cards.length ? cards[cards.length - 1].parentNode : panel;
    }
    var app = document.getElementById("app");
    return app || null;
  }

  /* الكارت اللي اتبنى مرة بيفضل في الميموري: إعادة رسم الصفحة بترجّعه بدل
     ما تبنيه من الأول وتسأل السيرفر تاني. */
  var cardEl = null;
  function mount() {
    if (window.__engReady !== true) return false;
    if (gone) return false;
    if (document.getElementById(CARD)) return true;
    var client = sb();
    var parent = host();
    if (!client || !parent) return false;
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
