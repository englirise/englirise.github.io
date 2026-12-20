/* Englirise: النسخة المكتوبة للفيديو (02)
   تحت كل درس: نص الفيديو، قابل للبحث، والضغط على سطر بينقلك للحظة دي في الفيديو.
   النص بيتخزن في lesson_transcripts (segments: [{t, text}]) والدالة save_transcript بتتحقق منه. */
(function () {
  "use strict";
  if (window.__ltLoaded) return;
  window.__ltLoaded = 1;
  if (!/course\.html$/.test(location.pathname)) return;

  var CARD = "lt-card";
  function AN(v) { return window.arDigits ? window.arDigits(v) : String(v == null ? "" : v); }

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
  function currentLesson() {
    var m = /^#l-([0-9a-f-]{36})$/i.exec(location.hash || "");
    return m ? m[1] : null;
  }
  function fmt(s) {
    s = Math.max(0, Math.round(s));
    var m = Math.floor(s / 60), r = s % 60;
    if (m >= 60) return AN(Math.floor(m / 60)) + ":" + AN(String(m % 60).padStart(2, "0")) + ":" + AN(String(r).padStart(2, "0"));
    return AN(m) + ":" + AN(String(r).padStart(2, "0"));
  }

  /* يحوّل نص ملزوق (SRT / VTT / [mm:ss] سطر / سطر بس) لسطور بثواني */
  function parse(text) {
    var out = [], lines = String(text || "").replace(/\r/g, "").split("\n");
    var pending = null, step = 5, auto = 0;
    function ts(str) {
      var m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(str || "");
      if (!m) return null;
      return m[3] != null ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]);
    }
    for (var i = 0; i < lines.length; i++) {
      var raw = lines[i].trim();
      if (!raw) continue;
      if (/^WEBVTT/i.test(raw)) continue;
      if (/^\d+$/.test(raw) && i + 1 < lines.length && /-->/.test(lines[i + 1])) continue; // رقم بلوك SRT
      var arrow = /^(\d{1,2}:\d{2}(?::\d{2})?[.,]?\d*)\s*-->\s*(\d{1,2}:\d{2}(?::\d{2})?)/.exec(raw);
      if (arrow) { pending = ts(arrow[1]); continue; }
      var lead = /^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s+(.*)$/.exec(raw);
      if (lead && lead[2] && ts(lead[1]) != null) {
        out.push({ t: ts(lead[1]), text: lead[2].trim() });
        auto = ts(lead[1]) + step;
        continue;
      }
      if (pending != null) {
        out.push({ t: pending, text: raw });
        auto = pending + step;
        pending = null;
        continue;
      }
      out.push({ t: auto, text: raw });
      auto += step;
    }
    return out;
  }

  function seek(sec) {
    var p = window.__ytp;
    if (p && p.seekTo) {
      try { p.seekTo(sec, true); if (p.playVideo) p.playVideo(); return true; } catch (e) {}
    }
    var f = document.querySelector("iframe.video");
    if (f && f.src) {
      var base = f.src.replace(/([?&])(start|autoplay)=\d+/g, "$1").replace(/[?&]$/, "");
      f.src = base + (base.indexOf("?") >= 0 ? "&" : "?") + "start=" + Math.round(sec) + "&autoplay=1";
      return true;
    }
    return false;
  }

  function anchor() {
    var f = document.querySelector("iframe.video");
    if (f) return f.parentNode;
    var app = document.getElementById("app");
    return app ? app.firstChild : null;
  }

  function render(client, lessonId, card) {
    card.textContent = "";
    var head = el("b", "", "نسخة مكتوبة 📝");
    card.appendChild(head);
    client.from("lesson_transcripts").select("segments,content").eq("lesson_id", lessonId).maybeSingle().then(function (r) {
      var row = (!r.error && r.data) ? r.data : null;
      var segs = (row && Array.isArray(row.segments)) ? row.segments : [];
      if (!segs.length && row && row.content) segs = parse(row.content);
      if (!segs.length) {
        if (!isAdmin()) { card.remove(); return; }
        card.appendChild(el("p", "muted", "لسه مفيش نسخة مكتوبة للدرس ده. الزق النص تحت (بأوقات زي 0:45 أو SRT) واضغط حفظ."));
        var ta = el("textarea");
        ta.rows = 8;
        ta.style.cssText = "width:100%;font:inherit;padding:10px;border-radius:10px;border:1px solid var(--edge);background:transparent;color:inherit";
        ta.placeholder = "0:00 أهلاً بيكم في درس النهاردة\n0:12 النهاردة هنتكلم عن المضارع البسيط";
        card.appendChild(ta);
        var btn = el("button", "btn", "احفظ النسخة");
        btn.type = "button";
        btn.style.marginTop = "8px";
        btn.addEventListener("click", function () {
          var parsed = parse(ta.value);
          if (!parsed.length) { btn.textContent = "النص فاضي"; return; }
          btn.disabled = true;
          btn.textContent = "بيتحفظ…";
          client.rpc("save_transcript", { p_lesson: lessonId, p_segments: parsed, p_content: ta.value }).then(function (res) {
            var d = (res && res.data) || {};
            btn.disabled = false;
            if (!d.ok) { btn.textContent = "مش اتحفظ: " + (d.reason || "خطأ"); return; }
            render(client, lessonId, card);
          }, function () { btn.disabled = false; btn.textContent = "جرّب تاني"; });
        });
        card.appendChild(btn);
        return;
      }
      var search = el("input");
      search.type = "search";
      search.placeholder = "دوّر في نص الدرس…";
      search.style.cssText = "width:100%;font:inherit;padding:9px 12px;border-radius:10px;border:1px solid var(--edge);background:transparent;color:inherit;margin:6px 0 10px";
      card.appendChild(search);
      var list = el("div");
      list.style.cssText = "display:grid;gap:2px;max-height:340px;overflow:auto";
      card.appendChild(list);
      var note = el("p", "muted", "اضغط على أي سطر يوديك للحظة دي في الفيديو.");
      note.style.cssText = "font-size:.8rem;opacity:.8;margin:8px 0 0";
      card.appendChild(note);

      function paint(filter) {
        list.textContent = "";
        var q = (filter || "").trim();
        segs.forEach(function (s) {
          if (q && (s.text || "").indexOf(q) < 0) return;
          var line = el("button");
          line.type = "button";
          line.style.cssText = "display:flex;gap:10px;align-items:flex-start;text-align:start;width:100%;background:transparent;border:0;border-radius:8px;padding:7px 8px;font:inherit;color:inherit;cursor:pointer";
          var t = el("span", null, fmt(s.t));
          t.style.cssText = "color:var(--cyan,var(--brand-600));font-variant-numeric:tabular-nums;font-size:.82rem;min-width:44px;padding-top:2px";
          var txt = el("span", null, s.text);
          txt.style.flex = "1";
          if (q) {
            var i = s.text.indexOf(q);
            if (i >= 0) {
              txt.textContent = s.text.slice(0, i);
              var mark = el("mark", null, s.text.slice(i, i + q.length));
              mark.style.background = "rgba(18,200,220,.35)";
              txt.appendChild(mark);
              txt.appendChild(document.createTextNode(s.text.slice(i + q.length)));
            }
          }
          line.appendChild(t);
          line.appendChild(txt);
          line.addEventListener("click", function () {
            seek(s.t);
            [].forEach.call(list.children, function (c) { c.style.background = "transparent"; });
            line.style.background = "rgba(14,124,134,.10)";
          });
          list.appendChild(line);
        });
        if (!list.children.length) list.appendChild(el("p", "muted", "مفيش سطر فيه الكلمة دي."));
      }
      paint("");
      search.addEventListener("input", function () { paint(search.value); });
    }, function () { card.remove(); });
  }

  function mount() {
    var lessonId = currentLesson();
    if (!lessonId) { var old = document.getElementById(CARD); if (old) old.remove(); return; }
    // درس مقفول: مفيش نسخة مكتوبة تظهر
    var box = document.getElementById("app");
    if (box && /لسه مقفول/.test(box.innerText || "")) { var lk = document.getElementById(CARD); if (lk) lk.remove(); return; }
    if (document.getElementById(CARD)) return;
    var client = sb();
    var host = anchor();
    if (!client || !host || !host.parentNode) return;
    var card = el("section", "card");
    card.id = CARD;
    card.style.cssText = "display:grid;gap:6px;margin:12px 0";
    host.parentNode.insertBefore(card, host.nextSibling);
    render(client, lessonId, card);
  }

  mount();
  var ticks = 0;
  var iv = setInterval(function () { mount(); if (++ticks > 60) clearInterval(iv); }, 1500);
  window.addEventListener("hashchange", function () { setTimeout(mount, 700); });
})();
