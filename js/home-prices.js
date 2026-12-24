/* سطر الأسعار في الصفحة الرئيسية: بيتكوّن أوتوماتيك من جدول الباقات
   (نفس الأرقام اللي صفحة الأسعار بتعرضها من public_pricing).
   لو مفيش أي باقة منشورة، السطر كله بيختفي.
   النص نفسه (الصياغة) قابل للتعديل من «نصوص الموقع» بمفاتيح زي {month1}. */
(function () {
  "use strict";

  var BASE = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  /* نفس الأرقام اللي في صفحة الأسعار — بتتستخدم لو الباقة ملهاش سعر مكتوب في اللوحة */
  var FALLBACK = {
    month1: "149 جنيه",
    twoMonths: "249 جنيه",
    term1: "399 جنيه",
    year: "699 جنيه"
  };

  function line() { return document.querySelector("[data-price-line]"); }

  /* أي عنصر في أي صفحة فيه data-price-tpl بيمتلي من نفس أرقام الداتابيز،
     فمفيش سعر مكتوب بالإيد في صفحة تانية. */
  function fillTemplates(prices) {
    var nodes = document.querySelectorAll("[data-price-tpl]");
    for (var i = 0; i < nodes.length; i++) {
      var tpl = nodes[i].getAttribute("data-price-tpl") || "";
      nodes[i].textContent = tpl.replace(/\{([a-z0-9_]+)\}/gi, function (m, slug) {
        return (prices && prices[slug]) || FALLBACK[slug] || "";
      });
    }
  }

  function render(prices) {
    fillTemplates(prices);
    var box = line();
    if (!box) return;
    box.style.visibility = "";
    lastPrices = prices || lastPrices;
    var note = box.querySelector("[data-txt]") || box;
    var tpl = window.engText ? window.engText("home.hero.note") : note.textContent;
    var used = 0;
    var out = String(tpl).replace(/\{([a-z0-9_]+)\}/gi, function (m, slug) {
      var v = prices[slug] || FALLBACK[slug];
      if (!v) return "";
      used++;
      return v;
    });
    if (!used && !/\d/.test(out)) { box.style.display = "none"; return; }
    note.textContent = out;
    box.style.display = "";
  }

  var lastPrices = null;
  /* سطر الأسعار ممكن يتكتب فوقه النص اللي في «نصوص الموقع» (اللي فيه {month1})
     بعد ما بنكون راسمينه، فبنسأل كام مرة في أول ثواني ونعيد الرسم لو رجع فيه
     قوس. كده الطالب مش بيشوف {month1} خام أبدًا. */
  function guard() {
    var n = 0;
    var t = window.setInterval(function () {
      n++;
      var box = line();
      if (!box || n > 15) { window.clearInterval(t); return; }
      if (/\{[a-z0-9_]+\}/i.test(box.textContent || "")) render(lastPrices || FALLBACK);
    }, 400);
  }
  function load() {
    try { render(FALLBACK); guard(); } catch (e) {}
    fetch(BASE + "/rest/v1/rpc/public_pricing", {
      method: "POST",
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store"
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = null; } }
        if (!Array.isArray(rows) || !rows.length) {
          var box = line();
          if (box) box.style.display = "none";
          return;
        }
        var prices = {};
        rows.forEach(function (r) {
          if (r && r.slug && r.price_text) prices[r.slug] = r.price_text;
        });
        render(prices);
      })
      .catch(function () { render({}); });
  }

  function boot() {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }

  document.addEventListener("eng-text-ready", function () { setTimeout(load, 0); });
  boot();
})();
