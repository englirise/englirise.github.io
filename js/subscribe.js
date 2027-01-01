/* صفحة «طلب اشتراك» للطالب (كريم، ٢ يناير ٢٠٢٧):
   يختار الخطة، يشوف رقم فودافون كاش، يرفع صورة التحويل ويكتب رقمه.
   الصورة بتروح bucket خاص (مفيش لينك عام)، والطلب بيظهر لكريم في اللوحة. */
(function () {
  "use strict";
  var API = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var PLANS = [
    ["month1", "شهر"],
    ["twoMonths", "شهرين"],
    ["term1", "ترم كامل"],
    ["year", "سنة كاملة"],
    ["skills", "كورس المهارات"]
  ];
  var sb = null;
  function client() {
    if (sb) return sb;
    if (window.__sb) { sb = window.__sb; return sb; }
    if (window.supabase) sb = window.supabase.createClient(API, KEY);
    return sb;
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function say(t, bad) {
    var m = document.getElementById("sb-msg");
    if (!m) return;
    m.textContent = t || "";
    m.className = "sb-msg" + (bad ? " bad" : "");
  }
  function money(v) { return v ? String(v) : ""; }

  function vodaNumber() {
    var raw = "";
    try { raw = (window.engText && window.engText("contact.whatsapp")) || ""; } catch (e) {}
    raw = String(raw || "201558582141").replace(/[^0-9]/g, "");
    if (raw.indexOf("20") === 0 && raw.length >= 12) return "0" + raw.slice(2);
    return raw;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var root = document.getElementById("sb-app");
    if (!root) return;
    var c = client();
    if (!c) { root.appendChild(el("p", "sb-msg bad", "مش قادر أحمّل الصفحة — حدّثها.")); return; }

    c.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (!s) {
        root.textContent = "";
        root.appendChild(el("h1", "sb-title", "محتاج تسجل دخول الأول"));
        root.appendChild(el("p", "sb-sub", "سجّل دخولك بحسابك وبعدها ارجع للصفحة دي عشان تبعت طلب الاشتراك."));
        var a = el("a", "sb-btn", "تسجيل الدخول");
        a.href = "login.html";
        root.appendChild(a);
        return;
      }
      build(root, c, s.user);
    });
  });

  function build(root, c, user) {
    root.textContent = "";
    var card = el("section", "sb-card");
    card.appendChild(el("h1", "sb-title", "طلب اشتراك"));
    card.appendChild(el("p", "sb-sub", "حوّل المبلغ على رقم فودافون كاش اللي تحت، وبعدين ارفع صورة التحويل هنا. مستر كريم بيفعّل الاشتراك ويبعتلك كود."));

    var num = vodaNumber();
    var numBox = el("div", "sb-num");
    numBox.appendChild(el("span", "sb-num-label", "رقم فودافون كاش"));
    var numVal = el("b", "sb-num-val", num);
    numBox.appendChild(numVal);
    var copy = el("button", "sb-copy", "انسخ الرقم");
    copy.type = "button";
    copy.addEventListener("click", function () {
      try {
        navigator.clipboard.writeText(num).then(function () { copy.textContent = "اتنسخ ✓"; });
      } catch (e) {
        var r = document.createRange();
        r.selectNodeContents(numVal);
        var sel = window.getSelection();
        sel.removeAllRanges(); sel.addRange(r);
      }
    });
    numBox.appendChild(copy);
    card.appendChild(numBox);

    var form = el("form", "sb-form");
    form.appendChild(el("label", null, "الخطة اللي عايزها"));
    var plans = el("div", "sb-plans");
    var chosen = "month1";
    PLANS.forEach(function (p, i) {
      var b = el("button", "sb-plan" + (i === 0 ? " on" : ""));
      b.type = "button";
      b.setAttribute("data-plan", p[0]);
      b.appendChild(el("b", null, p[1]));
      b.appendChild(el("span", null, "…"));
      b.addEventListener("click", function () {
        chosen = p[0];
        Array.prototype.forEach.call(plans.children, function (x) { x.classList.toggle("on", x === b); });
      });
      plans.appendChild(b);
    });
    form.appendChild(plans);

    var amountWrap = el("div", "sb-field");
    amountWrap.appendChild(el("label", null, "المبلغ اللي حوّلته (جنيه)"));
    var amount = document.createElement("input");
    amount.type = "text";
    amount.inputMode = "numeric";
    amount.placeholder = "مثال: 300";
    amount.id = "sb-amount";
    amountWrap.appendChild(amount);
    form.appendChild(amountWrap);

    var phoneWrap = el("div", "sb-field");
    phoneWrap.appendChild(el("label", null, "رقم الموبايل اللي حوّلت منه"));
    var phone = document.createElement("input");
    phone.type = "tel";
    phone.inputMode = "numeric";
    phone.placeholder = "01xxxxxxxxx";
    phone.id = "sb-phone";
    phoneWrap.appendChild(phone);
    form.appendChild(phoneWrap);

    var fileWrap = el("div", "sb-field");
    fileWrap.appendChild(el("label", null, "صورة التحويل"));
    var file = document.createElement("input");
    file.type = "file";
    file.accept = "image/*";
    file.id = "sb-file";
    fileWrap.appendChild(file);
    fileWrap.appendChild(el("span", "sb-hint", "صورة واحدة، أقل من ٥ ميجا."));
    form.appendChild(fileWrap);

    var submit = el("button", "sb-btn", "ابعت الطلب");
    submit.type = "submit";
    form.appendChild(submit);
    card.appendChild(form);
    card.appendChild(el("p", "sb-msg", ""));
    var msg = card.querySelector(".sb-msg");
    msg.id = "sb-msg";
    root.appendChild(card);

    var mine = el("section", "sb-card");
    mine.appendChild(el("h2", "sb-h2", "طلباتي"));
    var list = el("div", "sb-list");
    mine.appendChild(list);
    root.appendChild(mine);

    /* أسعار الخطط من نفس الباقات اللي في اللوحة */
    fetch(API + "/rest/v1/rpc/public_pricing", {
      method: "POST", cache: "no-store",
      headers: { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" },
      body: "{}"
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (rows) {
      var m = {};
      (Array.isArray(rows) ? rows : []).forEach(function (x) { if (x && x.slug) m[x.slug] = x.price_text; });
      Array.prototype.forEach.call(plans.children, function (b) {
        var v = m[b.getAttribute("data-plan")];
        b.querySelector("span").textContent = v ? money(v) : "كلّم المستر";
      });
    }).catch(function () {});

    function statusTxt(s) { return s === "pending" ? "مستني المراجعة" : (s === "approved" ? "اتفعّل ✓" : "مرفوض"); }

    function loadMine() {
      c.from("subscription_requests")
        .select("id,plan,amount_text,status,admin_note,activation_code,created_at")
        .order("created_at", { ascending: false }).limit(10)
        .then(function (r) {
          list.textContent = "";
          if (r.error) { list.appendChild(el("p", "sb-hint", "مش قادر أجيب طلباتك دلوقتي.")); return; }
          var rows = r.data || [];
          if (!rows.length) { list.appendChild(el("p", "sb-hint", "مفيش طلبات لسه.")); return; }
          rows.forEach(function (x) {
            var row = el("div", "sb-row");
            var t = el("b", null, (PLANS.filter(function (p) { return p[0] === x.plan; })[0] || [x.plan, x.plan])[1]);
            row.appendChild(t);
            row.appendChild(el("span", "sb-chip " + x.status, statusTxt(x.status)));
            if (x.amount_text) row.appendChild(el("span", "sb-hint", "المبلغ: " + x.amount_text));
            if (x.activation_code) row.appendChild(el("span", "sb-code", "كودك: " + x.activation_code));
            if (x.status === "rejected" && x.admin_note) row.appendChild(el("span", "sb-hint", "السبب: " + x.admin_note));
            list.appendChild(row);
          });
        });
    }
    loadMine();

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var f = file.files && file.files[0];
      if (!f) return say("ارفع صورة التحويل الأول.", 1);
      if (f.size > 5 * 1024 * 1024) return say("الصورة كبيرة — خليها أقل من ٥ ميجا.", 1);
      if (!amount.value.trim()) return say("اكتب المبلغ اللي حوّلته.", 1);
      submit.disabled = true;
      say("بنرفع الصورة…");
      var ext = (f.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
      var path = user.id + "/" + Date.now() + "." + ext;
      c.storage.from("payment-proofs").upload(path, f, { upsert: false, contentType: f.type }).then(function (up) {
        if (up.error) { submit.disabled = false; return say("مش قادر أرفع الصورة: " + up.error.message, 1); }
        say("بنبعت الطلب…");
        c.from("subscription_requests").insert({
          user_id: user.id,
          plan: chosen,
          amount_text: amount.value.trim(),
          phone: phone.value.trim(),
          proof_path: path
        }).then(function (ins) {
          submit.disabled = false;
          if (ins.error) return say("مش قادر أبعت الطلب: " + ins.error.message, 1);
          form.reset();
          say("وصل ✓ — مستر كريم هيراجع التحويل ويفعّل الاشتراك.");
          loadMine();
        });
      });
    });
  }
})();
