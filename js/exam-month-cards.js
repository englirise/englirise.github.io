/* Englirise: امتحانات الصف تروح جوه كارت الشهر.
   الامتحانات اللي مش مربوطة بوحدة (زي «Present Simple Tense - Grade 3») كانت
   بتقع في بلوك لوحده تحت كروت الشهور. دلوقتي بنحدد شهرها وننقلها جوه كارت
   الشهر بتاعها:
   1) لو الأدمن حدد الشهر بنفسه (exams.plan_month) — ده اللي بيكسب دايمًا.
   2) غير كده بنجيب الوحدة من اسم الدرس اللي الامتحان على اسمه: بنقارن عنوان
      الامتحان بعناوين الدروس اللي في الصفحة، والوحدة = وحدة الدرس، والشهر =
      الشهر اللي فيه الوحدة (كل شهر وحدتين).
   اللي عمره ما يتعرف شهره بيفضل في مكانه زي الأول. قراءة وعرض بس. */
(function () {
  "use strict";
  if (window.__ekExamMonths) return;
  window.__ekExamMonths = true;

  var STOP = ["the", "and", "with", "for", "part", "lesson", "unit", "grade", "secondary", "test", "exam", "quiz"];

  function client() {
    try { if (typeof db !== "undefined" && db && db.from) return db; } catch (e) {}
    return window.__sb || null;
  }
  function norm(s) {
    return String(s || "").toLowerCase()
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  }
  function latinTokens(s) {
    var m = String(s || "").toLowerCase().match(/[a-z][a-z0-9]{2,}/g) || [];
    return m.filter(function (t) { return STOP.indexOf(t) < 0; });
  }

  /* الشهر اليدوي من الأدمن: عنوان الامتحان ← رقم الشهر. */
  var MANUAL = {};
  var manualPromise = null;
  function loadManual() {
    if (manualPromise) return manualPromise;
    var c = client();
    if (!c) return Promise.resolve(MANUAL);
    var g = new URLSearchParams(location.search).get("grade") || "grade12";
    manualPromise = c.from("exams").select("id,title,plan_month").eq("grade", g).eq("published", true)
      .then(function (r) {
        ((r && !r.error && r.data) || []).forEach(function (e) {
          if (e && e.plan_month) MANUAL[norm(e.title)] = Number(e.plan_month);
        });
        return MANUAL;
      })
      .catch(function () { return MANUAL; })
      .then(function (v) { manualPromise = null; return v; });
    return manualPromise;
  }

  /* الوحدة من اسم الدرس: الدروس في الصفحة جوه كروت الوحدات. */
  function unitFromLessons(title) {
    var et = norm(title), etoks = latinTokens(title);
    var best = 0, bestScore = 0;
    var cards = document.querySelectorAll(".cu-unit[data-cu-unit]");
    for (var i = 0; i < cards.length; i++) {
      var u = Number(cards[i].getAttribute("data-cu-unit"));
      if (!u) continue;
      var rows = cards[i].querySelectorAll(".cu-item");
      for (var j = 0; j < rows.length; j++) {
        var lt = rows[j].getAttribute("data-title") || "";
        if (!lt) continue;
        var score = 0;
        var ln = norm(lt);
        if (ln.length >= 10 && et.indexOf(ln) >= 0) score = 100;
        else {
          var toks = latinTokens(lt);
          if (toks.length) {
            var all = true;
            for (var k = 0; k < toks.length; k++) if (etoks.indexOf(toks[k]) < 0) { all = false; break; }
            if (all) score = toks.length;
          }
        }
        if (score > bestScore) { bestScore = score; best = u; }
      }
    }
    return best;
  }

  function monthFor(title) {
    var mo = MANUAL[norm(title)] || 0;
    if (mo >= 1 && mo <= 3) return mo;
    var u = unitFromLessons(title);
    if (u >= 1 && u <= 6) return Math.ceil(u / 2);
    return 0;
  }

  function style() {
    if (document.getElementById("ek-exam-months-css")) return;
    var s = document.createElement("style");
    s.id = "ek-exam-months-css";
    s.textContent = ".cu-month-exams{margin:10px 0 0;border:1px solid rgba(94,224,245,.35);border-radius:12px;padding:8px 10px;background:rgba(34,184,207,.07)}" +
      ".cu-month-exams-h{font-weight:700;font-size:.9rem;margin:0 0 6px;color:inherit}" +
      ".cu-month-exams .cu-items{margin:0;padding:0;list-style:none}";
    document.head.appendChild(s);
  }

  function place() {
    var sec = document.querySelector(".cu-exams");
    if (!sec) return;
    var rows = sec.querySelectorAll(".cu-item");
    if (!rows.length) return;
    style();
    var moved = 0;
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      var title = row.getAttribute("data-title") || row.textContent || "";
      var mo = monthFor(title);
      if (!mo) continue;
      var card = document.querySelector('.cu-month[data-cu-month="' + mo + '"]');
      if (!card) continue;
      var host = card.querySelector(".cu-mbody");
      if (!host) continue;
      var box = host.querySelector(".cu-month-exams");
      if (!box) {
        box = document.createElement("div");
        box.className = "cu-month-exams";
        var h = document.createElement("div");
        h.className = "cu-month-exams-h";
        h.textContent = "📝 امتحانات الشهر";
        box.appendChild(h);
        var ul = document.createElement("ul");
        ul.className = "cu-items";
        box.appendChild(ul);
        host.appendChild(box);
      }
      var list = box.querySelector(".cu-items");
      var li = row.closest("li") || row;
      list.appendChild(li);
      moved++;
    }
    if (moved && !sec.querySelector(".cu-item")) sec.remove();
  }

  var timer = null;
  function schedule() {
    if (timer) window.clearTimeout(timer);
    timer = window.setTimeout(function () { timer = null; try { place(); } catch (e) {} }, 200);
  }

  function start() {
    loadManual().then(schedule).catch(schedule);
    var app = document.getElementById("app") || document.body;
    if (typeof MutationObserver !== "undefined") {
      new MutationObserver(schedule).observe(app, { childList: true, subtree: true });
    }
    window.addEventListener("hashchange", schedule);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
