/* Englirise: delete a student from the teacher dashboard.
   The dashboard already lists every student as a card. This adds one button to
   each card (two taps: "حذف" then "تأكيد الحذف") and calls the admin-only
   database function, which removes the login and every row that belongs to it.
   Nothing else on the page changes. */
(function () {
  "use strict";

  function sb() { return window.__sb || null; }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function noteIn(card, text, bad) {
    var n = card.querySelector(".acc-delete-note");
    if (!n) { n = h("p", "exam-muted acc-delete-note"); n.style.cssText = "margin:6px 0 0;font-size:12px"; card.appendChild(n); }
    n.textContent = text || "";
    n.style.color = bad ? "#e58b8b" : "";
  }

  function enhance() {
    var client = sb();
    if (!client) return;
    var cards = document.querySelectorAll("#teacher-dash-body .teacher-dash-student");
    Array.prototype.forEach.call(cards, function (card) {
      if (card.dataset.deleteReady === "1") return;
      var id = card.dataset.studentId;
      if (!id) return;
      card.dataset.deleteReady = "1";

      var name = card.dataset.studentName || "";
      var mail = card.dataset.studentEmail || "";
      var right = card.querySelector(".teacher-dash-right") || card;

      if (mail) {
        var em = h("span", "exam-muted acc-delete-mail", mail);
        em.style.cssText = "font-size:12px;word-break:break-all";
        right.appendChild(em);
      }

      var btn = h("button", "exam-text-button acc-delete-btn", "حذف الطالب");
      btn.type = "button";
      btn.style.cssText = "color:#e58b8b;border-color:rgba(229,139,139,.5)";
      var armed = false;
      var armTimer = null;

      function disarm() {
        armed = false;
        btn.textContent = "حذف الطالب";
        btn.style.fontWeight = "";
        if (armTimer) { clearTimeout(armTimer); armTimer = null; }
      }

      btn.addEventListener("click", async function () {
        if (!armed) {
          armed = true;
          btn.textContent = "تأكيد الحذف؟";
          btn.style.fontWeight = "800";
          noteIn(card, "هيتحذف حساب " + (name || "الطالب") + " وكل درجاته وتقدمه. مش هيترجع.", true);
          armTimer = setTimeout(disarm, 6000);
          return;
        }
        if (armTimer) clearTimeout(armTimer);
        btn.disabled = true;
        btn.textContent = "بينحذف...";
        noteIn(card, "");
        var r = await client.rpc("admin_delete_student", { p_user_id: id });
        if (r.error) {
          var m = String(r.error.message || "");
          btn.disabled = false;
          disarm();
          if (m.indexOf("not_allowed") !== -1) return noteIn(card, "الحذف للأدمن بس.", true);
          if (m.indexOf("cannot_delete_admin") !== -1) return noteIn(card, "مش ممكن تحذف حساب أدمن.", true);
          if (m.indexOf("cannot_delete_self") !== -1) return noteIn(card, "مش ممكن تحذف حسابك.", true);
          if (m.indexOf("student_not_found") !== -1) return noteIn(card, "الحساب مش موجود خلاص.", true);
          if (m.indexOf("attendance_rows_block_delete") !== -1) return noteIn(card, "الحساب ده مسجّل حضور حصص؛ امسح سجلات الحضور الأول.", true);
          return noteIn(card, "ماتحذفش: " + m, true);
        }
        card.style.opacity = ".45";
        noteIn(card, "اتحذف " + ((r.data && r.data.name) || name || "الطالب") + " ✓");
        setTimeout(function () {
          var refresh = document.getElementById("teacher-dash-refresh");
          if (refresh) refresh.click();
        }, 900);
      });

      right.appendChild(btn);
    });
  }

  setInterval(enhance, 900);
})();
