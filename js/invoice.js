/* فاتورة اشتراك يدوية: الطالب بيعمل فاتورة بكود قصير، بيحوّل على فودافون كاش،
   بيكتب رقم العملية، وكريم بيفعّلها من اللوحة. مفيش أي تفعيل تلقائي. */
(function () {
  "use strict";
  var URL_B = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var MONTHS = ["الشهر الأول", "الشهر الثاني", "الشهر الثالث"];
  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي", skills: "مهارات اللغة" };

  function sb() {
    if (window.__sb) return window.__sb;
    if (window.supabase && window.supabase.createClient) {
      window.__sb = window.supabase.createClient(URL_B, KEY);
      return window.__sb;
    }
    return null;
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function qs(k) { return new URLSearchParams(location.search).get(k); }

  function render(root, inv, pay, extra) {
    root.innerHTML = "";
    var card = el("div", "inv-card");
    card.appendChild(el("p", "inv-eyebrow", "فاتورة اشتراك"));
    card.appendChild(el("h1", "inv-title", inv.course_title + " — " + MONTHS[inv.month_no - 1]));
    var codeRow = el("div", "inv-code");
    codeRow.appendChild(el("span", null, "كود الفاتورة"));
    codeRow.appendChild(el("b", null, inv.code));
    card.appendChild(codeRow);
    card.appendChild(el("div", "inv-amount", inv.amount_text));

    if (inv.status === "activated") {
      card.appendChild(el("p", "inv-ok", "الاشتراك اتفعّل. الكورس مفتوح على حسابك."));
      var a = el("a", "inv-btn", "افتح الكورس");
      a.href = "/course.html?grade=" + String(inv.course_grade || "").replace("grade", "");
      card.appendChild(a);
    } else if (inv.status === "rejected") {
      card.appendChild(el("p", "inv-bad", "الفاتورة اترفضت." + (inv.reject_reason ? " السبب: " + inv.reject_reason : "")));
      var r = el("a", "inv-btn", "تواصل مع مستر كريم");
      r.href = window.engWa ? window.engWa() : "https://wa.me/201558582141";
      card.appendChild(r);
    } else if (inv.status === "awaiting") {
      card.appendChild(el("p", "inv-wait", "استلمنا رقم العملية (" + (inv.payer_ref || "") + "). الفاتورة بانتظار المراجعة، والتفعيل بيتم بعد ما يتم التأكد من التحويل."));
      card.appendChild(el("p", "inv-note", "مش محتاج تعمل حاجة تاني. لو اتأخر التفعيل كلّم مستر كريم وابعتله كود الفاتورة."));
    } else {
      /* مسودة: خطوات الدفع */
      var steps = el("ol", "inv-steps");
      steps.appendChild(el("li", null, "حوّل " + inv.amount_text + " على فودافون كاش: " + (pay.wallet_number || "الرقم بيتحدد من الإدارة")));
      var who = el("li", null, pay.wallet_name ? ("اسم صاحب المحفظة: " + pay.wallet_name) : "اسم صاحب المحفظة: بيتأكد من الإدارة قبل التحويل");
      steps.appendChild(who);
      steps.appendChild(el("li", null, "بعد التحويل اكتب رقم العملية اللي جالك في الرسالة، واضغط «تم التحويل»."));
      card.appendChild(steps);
      /* كوبون الخصم: الطالب بيكتبه هنا، والتحقق النهائي على السيرفر (coupon_check)
         والخصم بيتخزن على الفاتورة نفسها. */
      var cpBox = el("div", "inv-coupon");
      cpBox.style.cssText = "margin:10px 0 4px;padding:10px 12px;border:1px dashed var(--line);border-radius:12px";
      var cpLabel = el("p", "inv-note", "عندك كود خصم؟");
      cpLabel.style.margin = "0 0 6px";
      cpBox.appendChild(cpLabel);
      var cpRow = el("div", "");
      cpRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center";
      var cpInp = document.createElement("input");
      cpInp.type = "text";
      cpInp.placeholder = "كود الخصم";
      cpInp.className = "inv-input";
      cpInp.autocomplete = "off";
      cpInp.style.flex = "1 1 140px";
      if (inv.coupon_code) { cpInp.value = inv.coupon_code; cpInp.disabled = true; }
      cpRow.appendChild(cpInp);
      var cpBtn = el("button", "inv-btn", inv.coupon_code ? "شيل الكود" : "طبّق");
      cpBtn.type = "button";
      cpBtn.style.cssText = "width:auto;padding:10px 16px";
      cpRow.appendChild(cpBtn);
      cpBox.appendChild(cpRow);
      var cpMsg = el("p", "inv-note", "");
      cpMsg.style.margin = "6px 0 0";
      cpBox.appendChild(cpMsg);
      var baseNum = Number(String(inv.amount_text || "").replace(/[^0-9.]/g, "")) || 0;
      if (inv.coupon_code && Number(inv.coupon_discount || 0) > 0) {
        cpMsg.textContent = "خصم " + inv.coupon_discount + " جنيه — المطلوب تحويله " + Math.max(baseNum - Number(inv.coupon_discount), 0) + " جنيه";
      }
      cpBtn.addEventListener("click", function () {
        var sb = window.__sb;
        if (!sb) return;
        cpBtn.disabled = true;
        var done = function (r) {
          cpBtn.disabled = false;
          var d = (r && r.data) || null;
          if (!d || !d.ok) {
            var map = { not_found: "الكود مش موجود", expired: "الكود انتهت مدته", used_up: "الكود وصل للحد الأقصى", inactive: "الكود موقوف", empty: "اكتب الكود الأول", no_amount: "مش قادرين نحسب الخصم" };
            cpMsg.textContent = map[(d && d.error) || ""] || "مش قادرين نطبق الكود دلوقتي";
            return;
          }
          inv.coupon_code = d.code; inv.coupon_discount = d.discount;
          render(root, inv, pay, null);
        };
        if (inv.coupon_code) {
          sb.rpc("invoice_clear_coupon", { p_code: inv.code }).then(done, function () { cpBtn.disabled = false; });
        } else {
          sb.rpc("invoice_apply_coupon", { p_code: inv.code, p_coupon: cpInp.value, p_amount: baseNum }).then(done, function () { cpBtn.disabled = false; });
        }
      });
      card.appendChild(cpBox);
      if (extra && extra.error) card.appendChild(el("p", "inv-bad", extra.error));
      var form = el("div", "inv-form");
      var inp = document.createElement("input");
      inp.type = "text";
      inp.placeholder = "رقم العملية / المرجع";
      inp.className = "inv-input";
      inp.autocomplete = "off";
      form.appendChild(inp);
      var btn = el("button", "inv-btn", "تم التحويل");
      btn.type = "button";
      btn.onclick = function () {
        var v = (inp.value || "").trim();
        if (!v) { inp.focus(); return; }
        btn.disabled = true;
        btn.textContent = "بنسجل…";
        sb().rpc("invoice_submit", { p_code: inv.code, p_ref: v, p_method: "vodafone_cash" }).then(function (r) {
          var d = r && r.data;
          if (r && r.error) { btn.disabled = false; btn.textContent = "تم التحويل"; alert("مش عارفين نسجل دلوقتي: " + r.error.message); return; }
          if (!d || !d.ok) {
            btn.disabled = false; btn.textContent = "تم التحويل";
            alert(d && d.error === "already_submitted" ? "الفاتورة دي اتبعتت قبل كده." : "مش عارفين نسجل دلوقتي. جرب تاني.");
            return;
          }
          inv.status = "awaiting"; inv.payer_ref = v;
          render(root, inv, pay, null);
        });
      };
      form.appendChild(btn);
      card.appendChild(form);
      card.appendChild(el("p", "inv-note", "التفعيل يدوي: كريم بيراجع التحويل وبيفتح الكورس على حسابك بعد التأكد."));
    }
    root.appendChild(card);
  }

  function fail(root, msg) {
    root.innerHTML = "";
    var card = el("div", "inv-card");
    card.appendChild(el("h1", "inv-title", msg));
    var a = el("a", "inv-btn", "رجوع للكورسات");
    a.href = "https://wa.me/201558582141";
    a.target = "_blank";
    a.rel = "noopener";
    card.appendChild(a);
    root.appendChild(card);
  }

  function boot() {
    var root = document.getElementById("inv-root");
    if (!root) return;
    var code = qs("code");
    var grade = qs("grade") || "";
    var month = Number(qs("month") || 0);
    var db = sb();
    if (!db) return fail(root, "محتاج نت اتصال.");
    db.auth.getSession().then(function (r) {
      var sess = r && r.data && r.data.session;
      if (!sess) {
        location.href = "/login.html?next=" + encodeURIComponent(location.pathname + location.search);
        return;
      }
      Promise.all([
        db.rpc("public_pay_info"),
        code ? db.from("invoices").select("*").eq("code", code).limit(1) : Promise.resolve({ data: null })
      ]).then(function (res) {
        var pay = (res[0] && res[0].data) || {};
        if (code) {
          var row = res[1] && res[1].data && res[1].data[0];
          if (!row) return fail(root, "الفاتورة مش موجودة على حسابك.");
          return finish(row, pay);
        }
        if (!GRADES[grade] || !(month >= 1 && month <= 3)) return fail(root, "اللينك ناقص: محتاج الصف والشهر.");
        create(db, grade, month, pay, root, sess.user.id);
      });
    });

    function finish(row, pay) {
      db.from("courses").select("title,grade").eq("id", row.course_id).limit(1).then(function (c) {
        var course = (c && c.data && c.data[0]) || {};
        row.course_title = course.title || "الكورس";
        row.course_grade = course.grade || "";
        render(root, row, pay, null);
      });
    }

    function create(db, grade, month, pay, root, uid) {
      db.from("courses").select("id,title,grade").eq("grade", grade).eq("published", true).limit(1).then(function (c) {
        var course = c && c.data && c.data[0];
        if (!course) return fail(root, "الكورس مش متاح دلوقتي.");
        var planSlug = "month" + month;
        db.rpc("public_pricing").then(function (pr) {
          var rows = pr && pr.data; if (typeof rows === "string") { try { rows = JSON.parse(rows); } catch (e) { rows = []; } }
          var plan = (rows || []).filter(function (x) { return x.slug === planSlug; })[0] || (rows || []).filter(function (x) { return x.slug === "month1"; })[0];
          var amount = (plan && plan.price_text) || "";
          db.rpc("invoice_new_code").then(function (cc) {
            var code = (cc && cc.data) || "";
            /* user_id لازم يكون صاحب الحساب نفسه — سياسة الإدخال بترفض أي حاجة تانية */
            var payload = { code: code, user_id: uid, course_id: course.id, month_no: month, plan_slug: planSlug, amount_text: amount, status: "draft" };
            db.from("invoices").insert(payload).select().limit(1).then(function (ins) {
              if (ins.error) return fail(root, "مش قادرين نعمل الفاتورة: " + ins.error.message);
              var row = ins.data && ins.data[0];
              if (!row) return fail(root, "مش قادرين نعمل الفاتورة.");
              row.course_title = course.title; row.course_grade = course.grade;
              render(root, row, pay, null);
            });
          });
        });
      });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
