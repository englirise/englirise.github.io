/* Englirise: delete a student from the teacher dashboard.
   The dashboard lists every student as a card. This adds one button to each card
   (two taps: "حذف الطالب" then "تأكيد الحذف؟") and calls the admin-only database
   function, which removes the login and every row that belongs to it.

   The card itself carries no student id, so this reads the class list once
   (profiles: id, name, grade, contact email) and matches each card by name and
   grade. A name that is not unique inside its grade gets no button: deleting the
   wrong student cannot be undone, so an unsure match is skipped, not guessed. */
(function () {
  "use strict";

  var GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  var byKey = null, loadedAt = 0, loading = false, loadingUid = null;
  var activeUid = null, requestVersion = 0;

  function sb() { return window.__sb || null; }

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  async function loadClassList(done) {
    var client = sb();
    if (!client || !client.auth || !client.auth.getSession) return;
    var auth;
    try { auth = await client.auth.getSession(); } catch (e) { return; }
    var user = auth && auth.data && auth.data.session && auth.data.session.user;
    var uid = user && user.id;
    if (!uid) return;
    if (activeUid !== uid) {
      activeUid = uid;
      requestVersion++;
      byKey = null;
      loadedAt = 0;
    }
    if (byKey && uid === activeUid && Date.now() - loadedAt < 60000) return done(byKey);
    if (loading && loadingUid === uid) return;
    loading = true;
    loadingUid = uid;
    var version = requestVersion, map = {};
    try {
      var offset = 0, pageSize = 1000;
      while (true) {
        var r = await client.from("profiles")
          .select("id, full_name, grade, contact_email")
          .order("id", { ascending: true })
          .range(offset, offset + pageSize - 1);
        if (version !== requestVersion || activeUid !== uid) return;
        if (!r || r.error) throw (r && r.error) || new Error("Could not load student list");
        var rows = Array.isArray(r.data) ? r.data : [];
        rows.forEach(function (p) {
          var key = String(p.full_name || "").trim() + "|" + String(p.grade || "");
          if (map[key]) map[key].dup = true;
          else map[key] = { id: p.id, email: p.contact_email || "", dup: false };
        });
        if (rows.length < pageSize) break;
        offset += pageSize;
      }
      if (version !== requestVersion || activeUid !== uid) return;
      byKey = map;
      loadedAt = Date.now();
      done(map);
    } catch (e) {
      if (version === requestVersion && activeUid === uid) {
        try { console.warn("englirise: student list could not be fully loaded; delete actions remain unavailable.", e); } catch (ignored) {}
      }
    } finally {
      if (version === requestVersion && loadingUid === uid) {
        loading = false;
        loadingUid = null;
      }
    }
  }

  function gradeOf(card) {
    var meta = card.querySelector(".exam-admin-result-meta");
    var text = meta ? meta.textContent : "";
    for (var code in GRADES) if (text.indexOf(GRADES[code]) !== -1) return code;
    return "";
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
    if (!cards.length) return;
    var pending = [];
    Array.prototype.forEach.call(cards, function (card) {
      if (card.dataset.deleteReady === "1") return;
      pending.push(card);
    });
    if (!pending.length) return;

    loadClassList(function (map) {
      if (!activeUid) return;
      pending.forEach(function (card) {
        if (card.dataset.deleteReady === "1") return;
        var nameEl = card.querySelector(".exam-admin-result-student");
        var name = nameEl ? nameEl.textContent.trim() : "";
        var grade = gradeOf(card);
        var hit = map[name + "|" + grade];
        if (!hit || hit.dup) return;          // unsure match: no delete button
        card.dataset.deleteReady = "1";

        var right = card.querySelector(".teacher-dash-right") || card;
        if (hit.email) {
          var em = h("span", "exam-muted acc-delete-mail", hit.email);
          em.style.cssText = "font-size:12px;word-break:break-all";
          right.appendChild(em);
        }

        var btn = h("button", "exam-text-button acc-delete-btn", "حذف الطالب");
        btn.type = "button";
        btn.style.cssText = "color:#e58b8b;border-color:rgba(229,139,139,.5)";
        var armed = false, armTimer = null;
        var actionUid = activeUid, actionVersion = requestVersion;

        function disarm() {
          armed = false;
          btn.textContent = "حذف الطالب";
          btn.style.fontWeight = "";
          if (armTimer) { clearTimeout(armTimer); armTimer = null; }
        }

        btn.addEventListener("click", async function () {
          if (actionVersion !== requestVersion || actionUid !== activeUid) {
            disarm();
            btn.disabled = true;
            return;
          }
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
          var r;
          try {
            r = await client.rpc("admin_delete_student", { p_user_id: hit.id });
          } catch (networkError) {
            if (actionVersion !== requestVersion || actionUid !== activeUid) return;
            btn.disabled = false;
            disarm();
            return noteIn(card, "الاتصال بالسيرفر انقطع؛ مش هنعرف نأكد الحذف. حدّث القائمة وحاول تاني.", true);
          }
          if (actionVersion !== requestVersion || actionUid !== activeUid) return;
          if (!r || r.error) {
            var m = String((r && r.error && r.error.message) || "تعذر الاتصال بالسيرفر");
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
          byKey = null;
          setTimeout(function () {
            var refresh = document.getElementById("teacher-dash-refresh");
            if (refresh) refresh.click();
          }, 900);
        });

        right.appendChild(btn);
      });
    });
  }

  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function (event, session) {
      var uid = session && session.user && session.user.id || null;
      if (uid === activeUid) return;
      activeUid = uid;
      requestVersion++;
      byKey = null;
      loadedAt = 0;
      loading = false;
      loadingUid = null;
      // Remove account-scoped contact details and actions before another
      // signed-in account can reuse the dashboard DOM.
      var cards = document.querySelectorAll("#teacher-dash-body .teacher-dash-student");
      Array.prototype.forEach.call(cards, function (card) {
        card.querySelectorAll(".acc-delete-mail, .acc-delete-btn, .acc-delete-note").forEach(function (node) { node.remove(); });
        delete card.dataset.deleteReady;
      });
    });
  }
  /* Was setInterval(enhance, 900): it polled the DOM for ever on every page. The
     dashboard only needs enhancing when its cards appear, so watch for them. */
  (function () {
    var t = null;
    function later() {
      if (t) clearTimeout(t);
      t = setTimeout(function () { t = null; enhance(); }, 300);
    }
    if (window.MutationObserver) {
      new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true });
    }
    document.addEventListener("visibilitychange", function () { if (!document.hidden) later(); });
    window.addEventListener("load", later);
  })();
})();
