/* شاشة «الكويز السريع» — أسئلة الكويز اللي في quiz.html.
   التخزين في site_images بمفتاح quiz.items (JSON)، ولو مفيش صف الكويز بيستخدم
   الأسئلة الافتراضية اللي في الكود. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};
  function client() { return window.__sb; }

  var KEY = "quiz.items";

  window.ADM_SCREENS.quiz = function (host) {
    var U = window.ADM_UI, el = U.el;
    host.innerHTML = "";
    var toast = U.toastHost(host);
    var items = [];
    var savedJson = "";

    host.appendChild(el("p", "adm-hint", "دي أسئلة «الكويز السريع» اللي بيظهر للزائر في صفحة quiz.html. أي حفظ هنا بيحل محل الأسئلة الافتراضية."));

    var list = el("div", "adm-list");
    host.appendChild(list);

    function card(it, idx) {
      var box = el("section", "adm-card");
      box.appendChild(el("strong", null, "سؤال " + (idx + 1)));
      var q = U.input({ placeholder: "نص السؤال" });
      q.value = it.q || "";
      q.addEventListener("input", function () { it.q = q.value; });
      box.appendChild(q);

      var opts = [];
      for (var i = 0; i < 4; i++) {
        (function (i) {
          var o = U.input({ placeholder: "اختيار " + (i + 1) });
          o.value = (it.opts && it.opts[i]) || "";
          o.addEventListener("input", function () { it.opts[i] = o.value; });
          box.appendChild(o);
          opts.push(o);
        })(i);
      }

      var sel = document.createElement("select");
      sel.className = "adm-search";
      for (var k = 0; k < 4; k++) {
        var op = document.createElement("option");
        op.value = String(k);
        op.textContent = "الإجابة الصح: اختيار " + (k + 1);
        sel.appendChild(op);
      }
      sel.value = String(Number(it.a) || 0);
      sel.addEventListener("change", function () { it.a = Number(sel.value); });
      box.appendChild(sel);

      var why = document.createElement("textarea");
      why.className = "adm-search";
      why.rows = 2;
      why.placeholder = "ليه الإجابة دي صح (بيظهر للطالب بعد ما يجاوب)";
      why.value = it.why || "";
      why.addEventListener("input", function () { it.why = why.value; });
      box.appendChild(why);

      var acts = el("div", "adm-actions");
      acts.appendChild(U.button("فوق", "ghost", function () {
        if (idx === 0) return;
        items.splice(idx - 1, 0, items.splice(idx, 1)[0]);
        paint();
      }));
      acts.appendChild(U.button("تحت", "ghost", function () {
        if (idx >= items.length - 1) return;
        items.splice(idx + 1, 0, items.splice(idx, 1)[0]);
        paint();
      }));
      acts.appendChild(U.button("امسح السؤال", "ghost", function () {
        items.splice(idx, 1);
        paint();
      }));
      box.appendChild(acts);
      return box;
    }

    function paint() {
      list.textContent = "";
      if (!items.length) list.appendChild(el("p", "adm-hint", "مفيش أسئلة محفوظة — الكويز شغال بالأسئلة الافتراضية. دوس «أضف سؤال» لتبدأ."));
      items.forEach(function (it, idx) { list.appendChild(card(it, idx)); });

      var bar = el("div", "adm-bar");
      bar.appendChild(U.button("أضف سؤال", "ghost", function () {
        items.push({ q: "", opts: ["", "", "", ""], a: 0, why: "" });
        paint();
      }));
      bar.appendChild(U.button("احفظ الأسئلة", "", function () {
        var clean = items.filter(function (x) {
          return String(x.q || "").trim() && (x.opts || []).filter(function (o) { return String(o || "").trim(); }).length >= 2;
        }).map(function (x) {
          var opts = (x.opts || []).map(function (o) { return String(o || "").trim(); });
          var a = Number(x.a) || 0;
          return { q: String(x.q).trim(), opts: opts, a: a, why: String(x.why || "").trim() };
        });
        if (!clean.length) { toast("لازم سؤال واحد على الأقل باختيارين", 1); return; }
        var json = JSON.stringify(clean);
        client().from("site_images").upsert([{ key: KEY, url: json, updated_at: new Date().toISOString() }], { onConflict: "key" }).then(function (r) {
          if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); return; }
          savedJson = json;
          items = clean;
          paint();
          toast("اتحفظ — الكويز بيقرا الأسئلة الجديدة على طول");
        });
      }));
      bar.appendChild(U.button("رجّع الافتراضي", "ghost", function () {
        client().from("site_images").delete().eq("key", KEY).then(function (r) {
          if (r.error) { toast("مش قادر أرجّع: " + r.error.message, 1); return; }
          savedJson = "";
          items = [];
          paint();
          toast("رجعت للأسئلة الافتراضية");
        });
      }));
      list.appendChild(bar);
    }

    list.appendChild(el("p", "adm-hint", "بنجيب الأسئلة…"));
    client().from("site_images").select("url").eq("key", KEY).then(function (r) {
      var raw = r && r.data && r.data[0] && r.data[0].url;
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) items = parsed.map(function (x) {
            var opts = (x.opts || []).slice(0, 4);
            while (opts.length < 4) opts.push("");
            return { q: x.q || "", opts: opts, a: Number(x.a) || 0, why: x.why || "" };
          });
          savedJson = raw;
        } catch (e) { items = []; }
      }
      paint();
    });
  };
})();
