/* Englirise: الرد الصوتي 🎙️ — الأستاذ بيسجّل لحد 30 ثانية بدل ما يكتب الرد،
   والطالب بيلاقي الرد الصوتي مع سؤاله ويسمعه. الملفات في bucket خاص
   voice-replies، والطالب بيقرأ ملفه هو بس (RLS على المسار). */
(function () {
  "use strict";
  if (!/course\.html$/.test(location.pathname)) return;
  if (window.__vrLoaded) return;
  window.__vrLoaded = 1;

  var BUCKET = "voice-replies";
  var MAX_SEC = 30;

  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function sb() {
    if (window.__sb && window.__sb.from) return window.__sb;
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return null;
  }
  function isAdmin() {
    try { if (window.EnglirisePerm && window.EnglirisePerm.isAdmin) return !!window.EnglirisePerm.isAdmin(); } catch (e) {}
    return false;
  }
  function hostCard() {
    var cards = document.querySelectorAll(".my-courses");
    for (var i = 0; i < cards.length; i++) {
      var t = cards[i].textContent || "";
      if (t.indexOf("أكواد تفعيل الكورسات") >= 0 || t.indexOf("دفتر الحسابات") >= 0) return cards[i];
    }
    return null;
  }
  function studentHost() {
    var practice = document.getElementById("ux-practice");
    return (practice && practice.parentNode) || document.getElementById("app") || null;
  }
  function ago(iso) {
    if (!iso) return "";
    var d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
    return d <= 0 ? "النهاردة" : (d === 1 ? "امبارح" : "من " + d + " يوم");
  }

  /* ---------- teacher: record a reply ---------- */
  function recordFor(question, onSaved) {
    if (!navigator.mediaDevices || !window.MediaRecorder) return Promise.reject(new Error("المتصفح مش بيدعم التسجيل"));
    return navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var chunks = [];
      var rec = new MediaRecorder(stream);
      var started = Date.now();
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      var stopped = new Promise(function (res) {
        rec.onstop = function () {
          stream.getTracks().forEach(function (t) { t.stop(); });
          res({ blob: new Blob(chunks, { type: "audio/webm" }), seconds: Math.round((Date.now() - started) / 1000) });
        };
      });
      rec.start();
      setTimeout(function () { if (rec.state === "recording") rec.stop(); }, MAX_SEC * 1000);
      return { rec: rec, stopped: stopped };
    });
  }

  function saveReply(client, question, blob, seconds) {
    var path = question.user_id + "/" + question.id + ".webm";
    return client.storage.from(BUCKET).upload(path, blob, { contentType: "audio/webm", upsert: true })
      .then(function (up) {
        if (up.error) throw new Error(up.error.message);
        return client.from("question_voice_replies").insert({
          question_id: question.id,
          user_id: question.user_id,
          storage_path: path,
          duration_seconds: seconds
        });
      });
  }

  function teacherCard(client) {
    var anchor = hostCard();
    if (!anchor || document.getElementById("vr-admin")) return false;
    var card = el("div", "my-courses");
    card.id = "vr-admin";
    card.style.cssText = "display:grid;gap:8px;margin:12px 0 0";
    card.appendChild(el("h4", "", "رد صوتي 🎙️"));
    var note = el("p", "", "سجّل 30 ثانية بدل ما تكتب. الرد بيوصل للطالب مع سؤاله.");
    note.style.cssText = "margin:0;font-size:.85rem;opacity:.85";
    card.appendChild(note);
    var list = el("div");
    list.style.cssText = "display:grid;gap:8px";
    card.appendChild(list);
    anchor.parentNode.insertBefore(card, anchor.nextSibling);

    function load() {
      list.textContent = "";
      Promise.all([
        client.from("lesson_questions").select("id,user_id,question,answer,created_at").order("created_at", { ascending: false }).limit(15),
        client.from("question_voice_replies").select("question_id")
      ]).then(function (res) {
        var qs = (res[0] && res[0].data) || [];
        var done = {};
        ((res[1] && res[1].data) || []).forEach(function (r) { done[r.question_id] = 1; });
        if (!qs.length) { list.appendChild(el("p", "", "مفيش أسئلة من الطلبة.")); return; }
        var ids = {};
        qs.forEach(function (q) { ids[q.user_id] = 1; });
        client.from("profiles").select("id,full_name").in("id", Object.keys(ids)).then(function (p) {
          var names = {};
          ((p && p.data) || []).forEach(function (x) { names[x.id] = x.full_name; });
          qs.forEach(function (q) {
            var row = el("div");
            row.style.cssText = "display:grid;gap:4px;padding-top:8px;border-top:1px solid var(--edge,var(--navy-700))";
            var who = el("div", "", (names[q.user_id] || "طالب") + " · " + ago(q.created_at));
            who.style.cssText = "font-size:.84rem;opacity:.8";
            row.appendChild(who);
            var qp = el("p", "", String(q.question || "").slice(0, 160));
            qp.style.cssText = "margin:0;font-size:.9rem";
            row.appendChild(qp);
            var btn = el("button", "", done[q.id] ? "اتسجل ✓ (سجّل تاني)" : "🎙️ سجّل رد");
            btn.type = "button";
            btn.style.cssText = "justify-self:start;font:inherit;font-size:.82rem;padding:6px 12px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
            var status = el("span", "");
            status.style.cssText = "font-size:.8rem;opacity:.85";
            btn.addEventListener("click", function () {
              btn.disabled = true;
              status.textContent = "بنسجّل... اضغط تاني عشان توقف (أو بعد 30 ثانية لوحده)";
              recordFor(q).then(function (r) {
                var stopBtn = btn;
                stopBtn.textContent = "⏹ وقف واحفظ";
                stopBtn.disabled = false;
                stopBtn.onclick = function () {
                  stopBtn.disabled = true;
                  status.textContent = "بنحفظ...";
                  if (r.rec.state === "recording") r.rec.stop();
                  r.stopped.then(function (out) {
                    if (!out.blob.size) { status.textContent = "مفيش صوت اتسجل."; return; }
                    saveReply(client, q, out.blob, out.seconds).then(function (w) {
                      if (w && w.error) { status.textContent = "مش قادر أحفظ: " + w.error.message; return; }
                      status.textContent = "اتحفظ ✓ " + out.seconds + " ثانية";
                      btn.textContent = "اتسجل ✓ (سجّل تاني)";
                      btn.onclick = null;
                      load();
                    }, function (e) { status.textContent = "مش قادر أحفظ: " + e.message; });
                  });
                };
              }, function (e) { btn.disabled = false; status.textContent = "الميكروفون مش متاح: " + e.message; });
            });
            row.appendChild(btn);
            row.appendChild(status);
            list.appendChild(row);
          });
        });
      });
    }
    load();
    return true;
  }

  /* ---------- student: listen to the reply ---------- */
  function studentCard(client) {
    var host = studentHost();
    if (!host || document.getElementById("vr-student")) return false;
    client.auth.getSession().then(function (u) {
      var uid = u && u.data && u.data.session && u.data.session.user && u.data.session.user.id;
      if (!uid) return;
      client.from("question_voice_replies").select("id,question_id,storage_path,duration_seconds,created_at")
        .eq("user_id", uid).order("created_at", { ascending: false }).limit(10)
        .then(function (r) {
          var rows = (r && !r.error && r.data) || [];
          /* v1118 — نفس السؤال كان بيتكرر في الكارت مرة لكل تسجيل صوتي،
             فكارت واحد يطلع فيه ٦ سطور بنفس السؤال. بنعرض أحدث رد لكل سؤال. */
          var seenQ = {};
          rows = rows.filter(function (x) {
            if (seenQ[x.question_id]) return false;
            seenQ[x.question_id] = 1; return true;
          });
          if (!rows.length) return;
          var qids = rows.map(function (x) { return x.question_id; });
          client.from("lesson_questions").select("id,question").in("id", qids).then(function (qr) {
            var qmap = {};
            ((qr && qr.data) || []).forEach(function (q) { qmap[q.id] = q.question; });
            var h = studentHost();
            if (!h || document.getElementById("vr-student")) return;
            var card = el("section", "card");
            card.id = "vr-student";
            card.style.cssText = "display:grid;gap:8px;margin:0 0 16px";
            card.appendChild(el("b", "", "ردود صوتية على أسئلتك 🎙️"));
            rows.forEach(function (row) {
              var wrap = el("div");
              wrap.style.cssText = "display:grid;gap:4px;padding-top:8px;border-top:1px solid var(--edge,var(--navy-700))";
              var q = el("p", "", String(qmap[row.question_id] || "سؤالك").slice(0, 120));
              q.style.cssText = "margin:0;font-size:.9rem";
              wrap.appendChild(q);
              var play = el("button", "", "▶ اسمع الرد" + (row.duration_seconds ? " (" + row.duration_seconds + " ث)" : ""));
              play.type = "button";
              play.style.cssText = "justify-self:start;font:inherit;font-size:.82rem;padding:6px 12px;border-radius:999px;border:1px solid var(--edge,var(--navy-700));background:transparent;color:inherit;cursor:pointer";
              var audio = el("audio");
              audio.controls = true;
              audio.style.display = "none";
              audio.style.width = "100%";
              play.addEventListener("click", function () {
                if (audio.src) { audio.style.display = "block"; audio.play(); return; }
                play.disabled = true;
                play.textContent = "بنجهّز الصوت...";
                client.storage.from(BUCKET).createSignedUrl(row.storage_path, 300).then(function (s) {
                  play.disabled = false;
                  if (s.error || !s.data) { play.textContent = "مش قادر أفتح الصوت"; return; }
                  audio.src = s.data.signedUrl;
                  audio.style.display = "block";
                  play.textContent = "▶ اسمع الرد";
                  audio.play();
                });
              });
              wrap.appendChild(play);
              wrap.appendChild(audio);
              card.appendChild(wrap);
            });
            h.insertBefore(card, h.firstChild);
          });
        });
    });
    return true;
  }

  var busy = false;
  var mountTries = 0;
  function mount() {
    if (busy) return;
    if (document.getElementById("vr-admin") || document.getElementById("vr-student")) return;
    if (mountTries > 20) return;
    var client = sb();
    if (!client) return;
    mountTries++;
    busy = true;
    Promise.resolve(isAdmin() ? teacherCard(client) : studentCard(client))
      .then(function () { busy = false; }, function () { busy = false; });
  }
  mount();
  /* Was setInterval(mount, 1000) for up to 150 rounds - that timer, plus the
     observer below firing on every DOM change, is what re-read
     question_voice_replies several times a second. The observer is the trigger;
     mountTries stops it from asking for ever. */
  if (window.engOnChange) window.engOnChange(mount); else mount();

  try {
    new MutationObserver(function () {
      if (!document.getElementById("vr-admin") && !document.getElementById("vr-student")) mount();
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) {}
})();
