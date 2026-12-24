/* Englirise: تجميد السلسلة ❄️ — الطالب يقدر يجمّد يوم واحد كل أسبوع، والسلسلة ما تتقطعش.
   بيكتب صف واحد بس في streak_freezes (يومه هو)، وبيقرأ اللي هو كتبه.

   الكارت كان بيظهر متأخر (مع الباندل التقيل) فوق العنوان، وبعدين الصفحة تعيد
   الرسم فيختفي. دلوقتي:
   - بيتحمّل مع الصفحة (مش مع الباندل)، والقراءة بتبدأ على طول من التوكن المتخزن.
   - بيتحط في نفس فريم الرسم عن طريق __engAfterRender، فمفيش ظهور واختفاء.
   - ارتفاعه محجوز من أول لحظة (min-height) فمفيش قفزة لو البيانات وصلت بعده.
   - ملوش أي علاقة بالصفحة لو الطالب مش مسجّل أو مش واقف على «كورساتي». */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__sfLoaded) return;
  window.__sfLoaded = 1;

  var ID = "sf-card", COOLDOWN_DAYS = 7;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var rows = null;      /* null = لسه بنقرأ، [] = مفيش تجميد قبل كده */
  var failed = false;

  function sess() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      return s && s.access_token ? s : null;
    } catch (e) { return null; }
  }
  function hdr(tok, extra) {
    var h = { apikey: KEY, Authorization: "Bearer " + (tok || KEY) };
    if (extra) for (var k in extra) h[k] = extra[k];
    return h;
  }
  function key(d) {
    var x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }

  function homeHost() {
    var host = document.getElementById("app");
    if (!host) return null;
    if (location.hash && location.hash !== "#") return null;
    var h1 = host.querySelector("h1");
    if (!h1 || h1.textContent.trim() !== "كورساتي") return null;
    return host;
  }

  function build() {
    /* div مش section: الـsection في styles.css عليها padding 46px (مسافة أقسام
       الصفحة) وكانت بتعمل فراغ كبير حوالين الكارت. */
    var card = el("div", "card");
    card.id = ID;
    /* الارتفاع محجوز: نفس الكارت في كل الحالات (تحميل / جاهز / مش متاح). */
    card.style.cssText = "display:grid;gap:8px;margin:0 0 16px;min-height:160px;align-content:start;padding:0";
    card.appendChild(el("b", "", "تجميد السلسلة ❄️"));
    var note = el("p", "best");
    note.style.cssText = "margin:0;min-height:3.2em;line-height:1.6;font-size:.9rem";
    card.appendChild(note);
    var btn = el("button", "btn", "جمّد النهارده ❄️");
    btn.type = "button";
    btn.disabled = true;
    btn.style.cssText = "justify-self:start;padding:8px 14px;border-radius:10px;border:1px solid var(--edge,#22323f);background:transparent;color:inherit;font:inherit;cursor:pointer";
    card.appendChild(btn);
    btn.addEventListener("click", function () {
      if (btn.disabled) return;
      var s = sess();
      if (!s || !s.user) { note.textContent = "سجّل دخول الأول."; return; }
      btn.disabled = true;
      fetch(URL + "/rest/v1/streak_freezes", {
        method: "POST",
        headers: hdr(s.access_token, { "Content-Type": "application/json", Prefer: "return=minimal" }),
        body: JSON.stringify({ user_id: s.user.id, day: key(new Date()) })
      }).then(function (r) {
        if (!r.ok) { note.textContent = "مش قادر أجمّد دلوقتي. جرّب تاني بعد شوية."; btn.disabled = false; return; }
        rows = (rows || []).concat([{ day: key(new Date()) }]);
        paint(card);
      }).catch(function () { note.textContent = "مش قادر أجمّد دلوقتي. جرّب تاني بعد شوية."; btn.disabled = false; });
    });
    return card;
  }

  function paint(card) {
    var note = card.querySelector("p.best");
    var btn = card.querySelector("button");
    if (!note || !btn) return;
    if (rows === null && !failed) {
      /* بنقرأ لسه: شرطات هادية في نفس مساحة النص، مفيش كلام بيتغيّر. */
      note.textContent = "";
      note.setAttribute("aria-busy", "true");
      note.style.display = "grid";
      note.style.gap = "7px";
      note.style.alignContent = "start";
      [[100, 0], [86, 40], [58, 0]].forEach(function (w) {
        var bar = el("span");
        bar.style.cssText = "display:block;height:10px;border-radius:99px;background:rgba(120,145,165,.20);width:" + w[0] + "%" + (w[1] ? ";margin-inline-start:" + w[1] + "%" : "");
        note.appendChild(bar);
      });
      btn.disabled = true;
      return;
    }
    note.removeAttribute("aria-busy");
    note.style.display = "";
    note.style.gap = "";
    note.style.alignContent = "";
    note.textContent = "";
    if (failed) {
      note.textContent = "التجميد مش متاح دلوقتي.";
      btn.disabled = true;
      return;
    }
    var list = rows || [];
    var today = key(new Date());
    var frozenToday = list.some(function (r) { return String(r.day) === today; });
    var last = list.map(function (r) { return String(r.day); }).sort().pop();
    var daysSince = last ? Math.floor((new Date(today) - new Date(last)) / 86400000) : null;
    var ready = !frozenToday && (daysSince === null || daysSince >= COOLDOWN_DAYS);
    if (frozenToday) {
      note.textContent = "النهارده متجمّد ❄️ لو ما ذاكرتش النهارده، السلسلة مش هتقطع.";
      btn.disabled = true; btn.textContent = "متجمّد النهارده";
      return;
    }
    if (!ready) {
      note.textContent = "استخدمت التجميد يوم " + last + ". تقدر تجمّد تاني بعد " + (COOLDOWN_DAYS - daysSince) + " يوم.";
      btn.disabled = true; btn.textContent = "مش متاح دلوقتي";
      return;
    }
    note.textContent = "عندك تجميد واحد متاح. لو حسّيت إنك مش هتذاكر النهارده، جمّده والسلسلة تفضل زي ما هي.";
    btn.disabled = false; btn.textContent = "جمّد النهارده ❄️";
  }

  function mount() {
    var old = document.getElementById(ID);
    if (!sess()) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    /* مكانه بقى تاب «إضافات» جنب «الترتيب» — صفحة كورساتي بقت كورسات بس. */
    var hub = document.querySelector('#pane-hub .pane-dyn');
    if (!hub) { if (old && old.parentNode) old.parentNode.removeChild(old); return; }
    var card = old;
    if (!card) {
      card = build();
      hub.insertBefore(card, hub.firstChild || null);
    } else if (card.parentNode !== hub) {
      hub.insertBefore(card, hub.firstChild || null);
    }
    paint(card);
  }

  function start() {
    var s = sess();
    if (!s) return;
    fetch(URL + "/rest/v1/streak_freezes?select=day&limit=60", { headers: hdr(s.access_token) })
      .then(function (r) { if (!r.ok) throw new Error("read"); return r.json(); })
      .then(function (data) { rows = Array.isArray(data) ? data : []; mount(); })
      .catch(function () { failed = true; mount(); });
  }

  (window.__engAfterRender = window.__engAfterRender || []).push(mount);

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { mount(); start(); });
  else { mount(); start(); }
})();
