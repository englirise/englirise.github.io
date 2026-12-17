/* Englirise: شرح صوتي للسؤال اللي الكل بيغلط فيه 🔊 (01)
   بيعرض أكتر 5 أسئلة نسبة الغلط فيها عالية، ولكل سؤال مكان لتسجيل صوتي
   بيدخله الأدمن (لينك + عدد الثواني). الطالب بيسمع الشرح بعد ما يشوف إجابته. */
(function () {
  "use strict";
  if (window.__aexLoaded) return;
  window.__aexLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "aex-card";
  var built = false;
  var wrongP = null, admP = null;   /* طلب واحد لكل واحد في الصفحة */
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
  function btn(label, plain) {
    var b = el("button", null, label);
    b.style.cssText = "font:inherit;font-weight:700;border-radius:9px;padding:6px 12px;cursor:pointer;border:1px solid var(--cyan,var(--brand-600));" +
      (plain ? "background:#fff;color:var(--cyan,var(--brand-600))" : "background:var(--cyan,var(--brand-600));color:#fff");
    return b;
  }
  function audio(url) {
    var a = document.createElement("audio");
    a.controls = true;
    a.preload = "none";
    a.src = url;
    a.style.cssText = "width:100%;max-width:340px";
    return a;
  }

  function paint(client, card, body, admin) {
    if (!wrongP) wrongP = client.rpc("top_wrong_questions", { p_limit: 5 });
    wrongP.then(function (r) {
      body.textContent = "";
      var rows = (r && !r.error && r.data) || [];
      if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = []; } }
      var withAudio = rows.filter(function (x) { return x.audio_url; });
      if (!rows.length) { body.appendChild(el("p", "", "لسه مفيش بيانات كفاية عن الأسئلة. خلي الطلاب يحلوا امتحانات أول.")); return; }

      if (!admin && !withAudio.length) { card.style.display = "none"; return; }

      if (!admin) body.appendChild(el("p", "", "دي الأسئلة اللي أكتر ناس بتغلط فيها. اسمع الشرح قبل ما تحل تاني."));

      rows.forEach(function (q) {
        if (!admin && !q.audio_url) return;
        var box = el("div");
        box.style.cssText = "border:1px solid var(--edge,#dbe6ef);border-radius:12px;padding:10px;display:grid;gap:6px";
        var head = el("div");
        head.style.cssText = "display:flex;justify-content:space-between;gap:8px;font-size:.82rem;opacity:.75";
        head.appendChild(el("span", "", "الغلط فيها " + q.wrong_rate + "% من " + q.answers + " إجابة"));
        if (q.audio_seconds) head.appendChild(el("span", "", "≈ " + q.audio_seconds + " ثانية"));
        box.appendChild(head);
        var t = el("p", "", q.question);
        t.style.cssText = "margin:0;font-weight:700;font-size:.92rem";
        box.appendChild(t);
        if (q.explanation) {
          var ex = el("p", "", q.explanation);
          ex.style.cssText = "margin:0;font-size:.85rem;opacity:.8";
          box.appendChild(ex);
        }
        if (q.audio_url) box.appendChild(audio(q.audio_url));
        else box.appendChild(el("p", "", "الشرح الصوتي لسه مش متسجل."));

        if (admin) {
          var row = el("div");
          row.style.cssText = "display:grid;grid-template-columns:1fr 80px auto;gap:6px";
          var inp = document.createElement("input");
          inp.placeholder = "لينك التسجيل (mp3 / m4a / Drive)";
          inp.value = q.audio_url || "";
          inp.style.cssText = "font:inherit;padding:6px 9px;border:1px solid var(--edge,#dbe6ef);border-radius:8px";
          var secs = document.createElement("input");
          secs.placeholder = "ثانية";
          secs.value = q.audio_seconds || "";
          secs.style.cssText = inp.style.cssText;
          var save = btn("حفظ");
          var msg = el("span", "", "");
          msg.style.cssText = "font-size:.8rem;opacity:.7";
          save.onclick = function () {
            client.rpc("admin_set_question_audio", {
              p_question_id: q.question_id,
              p_url: inp.value,
              p_seconds: secs.value ? parseInt(secs.value, 10) : null
            }).then(function (res) {
              if (res.error) { msg.textContent = "مش حصل حفظ: " + res.error.message; return; }
              var d = res.data || {};
              if (d.ok === false) { msg.textContent = "مش حصل حفظ: " + (d.reason || "غير مسموح"); return; }
              msg.textContent = "اتحفظ ✓";
              q.audio_url = inp.value; q.audio_seconds = secs.value ? parseInt(secs.value, 10) : null;
              var old = box.querySelector("audio");
              if (old) old.remove();
              if (q.audio_url) box.insertBefore(audio(q.audio_url), row);
            });
          };
          row.appendChild(inp); row.appendChild(secs); row.appendChild(save);
          box.appendChild(row);
          box.appendChild(msg);
        }
        body.appendChild(box);
      });

      if (admin) {
        var tip = el("p", "", "التسجيل: سجّل فويس نوت على تليفونك (تسجيل الصوت أو واتساب لنفسك) — دقيقة واحدة كفاية: تقرا السؤال، تقول ليه الإجابة الصح هي الصح، وتدي قاعدة سريعة. ارفعه على Google Drive وخلي المشاركة «أي حد معاه اللينك»، والصق اللينك هنا. mp3 أو m4a أو لينك درايف شغالين.");
        tip.style.cssText = "margin:6px 0 0;font-size:.8rem;opacity:.7";
        body.appendChild(tip);
      }
    });
  }

  function probeAdmin(client) {
    if (!admP) admP = client.rpc("am_i_admin").then(function (r) {
      if (r && !r.error) return r.data === true;
      return isAdmin();
    }).catch(function () { return isAdmin(); });
    return admP;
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
    var admin = isAdmin();
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:8px;margin:12px 0";
    card.appendChild(el("b", "", "شرح صوتي للأخطاء الشائعة 🔊"));
    var p = el("p", "", admin
      ? "أكتر 5 أسئلة الطلاب بيغلطوا فيها، ولكل واحد مكان للتسجيل الصوتي."
      : "الأسئلة اللي أكتر ناس بتغلط فيها، ومعاها شرح صوتي دقيقة واحدة.");
    p.style.cssText = "margin:0;font-size:.88rem;opacity:.85";
    card.appendChild(p);
    var body = el("div");
    body.style.cssText = "display:grid;gap:8px";
    card.appendChild(body);
    app.insertBefore(card, app.firstChild);
    probeAdmin(client).then(function (adm) { paint(client, card, body, adm); });
    return true;
  }
  mount();
  var ticks = 0;
  var iv = setInterval(function () { if (mount() || ++ticks > 150) clearInterval(iv); }, 1000);
  try { new MutationObserver(function () { if (document.getElementById(CARD)) return; clearTimeout(window.__mtd_audio_explain); window.__mtd_audio_explain = setTimeout(function () { if (!document.getElementById(CARD)) mount(); }, 250); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
})();
