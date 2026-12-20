/* Englirise: admin control for question-bank exams.
   Additive only: builds its own card inside #admin-panel and writes three
   nullable columns on exams (bank_draw_count, bank_unit, bank_difficulty).
   Students never see the bank; the draw and the grading happen server side. */
(function () {
  "use strict";
  var sb = window.__sb;
  if (!sb) return;
  var authorizedUid = null, authWatchBound = false, authBuildPending = false;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function say(node, text, bad) {
    node.textContent = text;
    node.classList.toggle("error", !!bad);
  }

  function build() {
    var panel = document.getElementById("admin-panel");
    if (!panel || document.getElementById("bank-admin-card")) return;
    if (sb.auth && sb.auth.onAuthStateChange && !authWatchBound) {
      authWatchBound = true;
      sb.auth.onAuthStateChange(function (_event, session) {
        var uid = session && session.user ? session.user.id : null;
        if (uid === authorizedUid) return;
        authorizedUid = null;
        authBuildPending = false;
        var oldCard = document.getElementById("bank-admin-card");
        if (oldCard) oldCard.remove();
        if (uid) setTimeout(build, 0);
      });
    }
    if (!authorizedUid) {
      if (authBuildPending || !sb.auth || !sb.auth.getSession) return;
      authBuildPending = true;
      sb.auth.getSession().then(async function (r) {
        var session = r && r.data && r.data.session;
        var uid = session && session.user && session.user.id;
        if (!uid) { authBuildPending = false; return; }
        var admin = await sb.from("admins").select("user_id").eq("user_id", uid).maybeSingle();
        var latest = await sb.auth.getSession();
        var current = latest && latest.data && latest.data.session;
        authBuildPending = false;
        if (!current || !current.user || current.user.id !== uid || !admin || admin.error || !admin.data) return;
        authorizedUid = uid;
        build();
      }).catch(function () { authBuildPending = false; });
      return;
    }
    // Students have the same node, hidden. Wait until an admin actually opens it.
    if (panel.hidden) {
      var watch = new MutationObserver(function () {
        if (panel.hidden) return;
        watch.disconnect();
        build();
      });
      watch.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
      return;
    }

    var card = el("div", "my-courses");
    card.id = "bank-admin-card";
    card.appendChild(el("h4", "", "امتحان من بنك الأسئلة"));
    card.appendChild(el("p", "exam-muted",
      "اختار امتحان وحدد كام سؤال يتسحب من البنك. كل طالب بياخد ورقة مختلفة، " +
      "والسحب والتصحيح بيحصلوا على السيرفر، فالطالب مايشوفش الإجابات الصح."));

    var examLabel = el("label", "", "الامتحان: ");
    var examSel = el("select");
    examSel.id = "ba-exam";
    examLabel.appendChild(examSel);
    card.appendChild(examLabel);

    var countLabel = el("label", "", "عدد الأسئلة في الورقة: ");
    var countInp = document.createElement("input");
    countInp.type = "number";
    countInp.min = "1";
    countInp.max = "100";
    countInp.id = "ba-count";
    countInp.style.maxWidth = "110px";
    countLabel.appendChild(countInp);
    card.appendChild(countLabel);

    var unitLabel = el("label", "", "من وحدة: ");
    var unitSel = el("select");
    unitSel.id = "ba-unit";
    unitSel.appendChild(new Option("أي وحدة", ""));
    for (var u = 1; u <= 6; u++) unitSel.appendChild(new Option("وحدة " + u, String(u)));
    unitLabel.appendChild(unitSel);
    card.appendChild(unitLabel);

    var diffLabel = el("label", "", "المستوى: ");
    var diffSel = el("select");
    diffSel.id = "ba-diff";
    diffSel.appendChild(new Option("أي مستوى", ""));
    diffSel.appendChild(new Option("سهل", "easy"));
    diffSel.appendChild(new Option("متوسط", "medium"));
    diffSel.appendChild(new Option("صعب", "hard"));
    diffLabel.appendChild(diffSel);
    card.appendChild(diffLabel);

    var save = el("button", "btn", "احفظ إعدادات البنك");
    save.type = "button";
    card.appendChild(save);

    var bankInfo = el("p", "exam-muted", "");
    card.appendChild(bankInfo);
    var status = el("p", "auth-message", "");
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");
    card.appendChild(status);

    panel.appendChild(card);

    var exams = [];

    function fillForm() {
      var id = examSel.value;
      var exam = null;
      for (var i = 0; i < exams.length; i++) if (exams[i].id === id) exam = exams[i];
      if (!exam) return;
      countInp.value = exam.bank_draw_count ? String(exam.bank_draw_count) : "";
      unitSel.value = exam.bank_unit ? String(exam.bank_unit) : "";
      diffSel.value = exam.bank_difficulty || "";
      loadBankInfo(exam.grade);
    }

    var bankToken = 0;
    var bankEmpty = false;
    /* البنك فاضي = الخيار يتقفل خالص بدل ما كريم يختار ويطلع امتحان من غير أسئلة. */
    function setBankControls(on) {
      [countInp, unitSel, diffSel].forEach(function (x) { x.disabled = !on; });
      save.disabled = !on;
      if (!on) { countInp.value = ""; unitSel.value = ""; diffSel.value = ""; }
    }

    function loadBankInfo(grade, attempt) {
      var mine = ++bankToken;
      attempt = attempt || 0;
      bankInfo.textContent = "بجيب عدد الأسئلة في البنك…";
      sb.from("exam_question_bank").select("id", { count: "exact", head: true }).eq("grade", grade)
        .then(function (res) {
          if (mine !== bankToken) return; // a newer request already took over
          if (res.error) {
            bankInfo.textContent = "تعذر قراءة بنك الأسئلة: " + res.error.message;
            return;
          }
          var n = res.count || 0;
          // A count of zero on the first paint can be a session that is still warming up;
          // ask once more before telling him the bank is empty.
          if (!n && attempt < 1) {
            window.setTimeout(function () { loadBankInfo(grade, attempt + 1); }, 1200);
            return;
          }
          bankEmpty = !n;
          bankInfo.textContent = n
            ? "في البنك " + n + " سؤال للصف ده. الورقة بتتسحب منهم وقت بدء الطالب."
            : "البنك فاضي — ضيف أسئلة الأول. خيار السحب العشوائي مقفول لحد ما تحط أسئلة، عشان مايتعملش امتحان فاضي.";
          bankInfo.classList.toggle("error", n === 0);
          setBankControls(n > 0);
        });
    }

    function loadExams() {
      sb.from("exams")
        .select("id, title, grade, published, bank_draw_count, bank_unit, bank_difficulty")
        .order("created_at", { ascending: false })
        .then(function (res) {
          if (res.error) {
            say(status, "تعذر تحميل الامتحانات: " + res.error.message, true);
            return;
          }
          exams = res.data || [];
          examSel.textContent = "";
          exams.forEach(function (exam) {
            var label = exam.title + " — " + exam.grade + (exam.published ? "" : " (مسودة)");
            examSel.appendChild(new Option(label, exam.id));
          });
          if (!exams.length) {
            examSel.appendChild(new Option("مفيش امتحانات لسه", ""));
            return;
          }
          fillForm();
        });
    }

    examSel.addEventListener("change", fillForm);

    save.addEventListener("click", async function () {
      var authResult = await sb.auth.getSession();
      var currentSession = authResult && authResult.data && authResult.data.session;
      var currentUid = currentSession && currentSession.user && currentSession.user.id;
      if (!currentUid || currentUid !== authorizedUid) return say(status, "الحساب اتغيّر أو مش عنده صلاحية الأدمن.", true);
      var adminCheck = await sb.from("admins").select("user_id").eq("user_id", currentUid).maybeSingle();
      var latestResult = await sb.auth.getSession();
      var latestSession = latestResult && latestResult.data && latestResult.data.session;
      if (!adminCheck || adminCheck.error || !adminCheck.data || !latestSession || !latestSession.user || latestSession.user.id !== currentUid) return say(status, "صلاحية الأدمن غير متاحة للحساب الحالي.", true);
      var id = examSel.value;
      if (!id) return say(status, "اختار امتحان الأول.", true);
      var count = countInp.value ? Number(countInp.value) : null;
      if (count !== null && bankEmpty) return say(status, "البنك فاضي — ضيف أسئلة الأول، وبعدها فعّل السحب من البنك.", true);
      if (count !== null && (!Number.isInteger(count) || count < 1 || count > 100)) {
        return say(status, "عدد الأسئلة لازم يكون رقم من 1 لـ 100.", true);
      }
      save.disabled = true;
      say(status, "باحفظ…");
      sb.from("exams").update({
        bank_draw_count: count,
        bank_unit: unitSel.value ? Number(unitSel.value) : null,
        bank_difficulty: diffSel.value || null
      }).eq("id", id).then(function (res) {
        save.disabled = false;
        if (res.error) return say(status, "تعذر الحفظ: " + res.error.message, true);
        say(status, count
          ? "تم. الامتحان ده بقى بيسحب " + count + " سؤال من البنك لكل طالب."
          : "تم. الامتحان ده رجع امتحان عادي بأسئلته المحفوظة.", false);
        loadExams();
      });
    });

    loadExams();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();
