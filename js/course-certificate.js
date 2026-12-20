/* كارت «شهادة إتمام الكورس» في صفحة الكورس.
   بيظهر للطالب المسجّل، ولما يدوس بنتحقق من الشرط على السيرفر
   (issue_course_certificate): كل دروس الكورس + امتحانات صفه بنسبة 60٪ أو أكتر.
   لو الشرط متحقق بنوديه على certificate.html برقم الشهادة، ولو لأ بنقول له فاضل إيه. */
(function () {
  "use strict";
  var API = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var sb = null;
  function client() {
    if (sb) return sb;
    if (window.__sb && typeof window.__sb.from === "function") { sb = window.__sb; return sb; }
    if (window.supabase && window.supabase.createClient) { sb = window.supabase.createClient(API, KEY); return sb; }
    return null;
  }
  var done = false;

  function courseId() {
    var q = new URLSearchParams(location.search).get("course");
    if (q) return q;
    /* الكورس المفتوح في الصفحة بيبقى في الهاش بالشكل #c-<id>، والدرس #l-<id>. */
    var m = location.hash.match(/^#c-([0-9a-f-]{36})/i);
    if (m) return m[1];
    if (/^#l-([0-9a-f-]{36})/i.test(location.hash)) return null; // بنجيبه من الدرس نفسه
    return null;
  }

  function card(cid) {
    if (done || document.getElementById("cert-card")) return;
    var app = document.getElementById("app");
    if (!app || !cid) return;
    if (!client()) { done = false; setTimeout(function () { card(cid); }, 800); return; }
    done = true;
    var box = document.createElement("section");
    box.id = "cert-card";
    box.className = "ls-step";
    box.style.marginTop = "16px";
    box.innerHTML =
      '<div class="ls-step-h"><h2>شهادة إتمام الكورس</h2></div>' +
      '<p style="margin:0 0 12px;color:var(--muted,#5b7183)">بتطلع لما تخلّص كل دروس الكورس وتعدّي امتحانات صفك. الشهادة عليها اسمك ورقم تتأكد منه في أي وقت.</p>' +
      '<button type="button" class="btn" id="cert-claim" style="min-height:44px">استلم شهادتك</button>' +
      '<p id="cert-msg" style="margin:10px 0 0;font-size:.9rem"></p>';
    app.appendChild(box);
    /* الصفحة بتعيد رسم #app كل ما الحالة تتغير، فبنرجّع الكارت لو اتشال. */
    if (window.__certObs) window.__certObs.disconnect();
    window.__certObs = new MutationObserver(function () {
      if (!document.getElementById("cert-card") && document.getElementById("app")) {
        document.getElementById("app").appendChild(box);
      }
    });
    window.__certObs.observe(app, { childList: true });

    /* إصدار تلقائي: أول ما شرط الإتمام يتحقق الشهادة بتتسجل من غير ما الطالب يدوس حاجة. */
    autoIssue(cid);

    var btn = box.querySelector("#cert-claim");
    var msg = box.querySelector("#cert-msg");
    btn.addEventListener("click", function () {
      btn.disabled = true;
      msg.textContent = "بنتأكد من دروسك وامتحاناتك…";
      client().rpc("issue_course_certificate", { p_course: cid }).then(function (r) {
        btn.disabled = false;
        if (r.error) { msg.textContent = r.error.message || "مش قادر أطلع الشهادة دلوقتي."; return; }
        var d = r.data || {};
        if (d.ok && d.serial) { location.href = "certificate.html?c=" + encodeURIComponent(d.serial); return; }
        msg.textContent = "مش قادر أطلع الشهادة دلوقتي.";
      }).catch(function () { btn.disabled = false; msg.textContent = "مش قادر أطلع الشهادة دلوقتي."; });
    });
  }

  /* لو الصفحة مفتوحة على صف من غير كورس في الهاش، بنجيب كورس صف الطالب. */
  function byGrade() {
    var c = client();
    if (!c) { setTimeout(boot, 900); return; }
    c.auth.getUser().then(function (u) {
      var uid = u && u.data && u.data.user && u.data.user.id;
      if (!uid) return;
      c.from("profiles").select("grade").eq("id", uid).maybeSingle().then(function (pr) {
        var g = pr && pr.data && pr.data.grade;
        if (!g) return;
        c.from("courses").select("id").eq("grade", g).eq("published", true).limit(1).then(function (cr) {
          var row = cr && cr.data && cr.data[0];
          if (row && row.id) card(row.id);
        });
      });
    }).catch(function () {});
  }

  function ready(serial, issued) {
    var box = document.getElementById("cert-card");
    if (!box) return;
    box.innerHTML =
      '<div class="ls-step-h"><h2>شهادتك جاهزة</h2></div>' +
      '<p style="margin:0 0 12px;color:var(--muted,#5b7183)">' +
        (issued ? "مبروك! خلّصت الكورس وعدّيت امتحانات صفك، والشهادة اتصدرت لوحدها." : "شهادة إتمام الكورس بتاعتك جاهزة.") +
      '</p>' +
      '<a class="btn" style="min-height:44px;display:inline-flex;align-items:center" href="certificate.html?c=' + encodeURIComponent(serial) + '">شوف شهادتك ونزّلها PDF</a>';
  }

  function autoIssue(cid) {
    var c = client();
    if (!c || !cid) return;
    c.rpc("maybe_issue_course_certificate", { p_course: cid }).then(function (r) {
      var d = r && r.data;
      if (d && d.ok && d.serial) ready(d.serial, !!d.issued);
    }).catch(function () {});
  }

  function boot() {
    /* الشهادة مكانها جوه الدرس: مابتظهرش على تاب كورساتي (كروت الصفوف بس). */
    var m = location.hash.match(/^#l-([0-9a-f-]{36})/i);
    if (!m) return;
    client().from("lessons").select("course_id").eq("id", m[1]).maybeSingle().then(function (r) {
      if (r && r.data && r.data.course_id) card(r.data.course_id);
      else setTimeout(boot, 1200);
    });
  }

  window.addEventListener("hashchange", function () { setTimeout(boot, 1200); });
  setTimeout(boot, 2500);
})();
