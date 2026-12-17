/* شاشة التسميع الصوتي — تسجيلات الطلبة، الأحدث الأول، مع سماع مباشر. */
(function () {
  "use strict";
  var U = window.ADM_UI;
  if (!U) return;

  window.ADM_SCREENS.voice = function (host) {
    var c = window.__sb;
    host.innerHTML = "";
    var say = U.toastHost(host);
    host.appendChild(U.el("p", "adm-hint", "تسجيلات الطلبة في التسميع، الأحدث الأول. دوس «اسمع التسجيل» وهيتشغل في نفس الكارت."));

    var search = U.input({ type: "search", placeholder: "دوّر باسم الطالب أو الدرس" });
    host.appendChild(search);
    var list = U.el("div", "adm-list");
    host.appendChild(list);
    var all = [];

    function draw() {
      var q = (search.value || "").trim().toLowerCase();
      list.innerHTML = "";
      var rows = all.filter(function (r) {
        if (!q) return true;
        return (r._name + " " + r._lesson).toLowerCase().indexOf(q) >= 0;
      });
      if (!rows.length) {
        list.appendChild(U.el("p", "adm-hint", all.length ? "مفيش نتايج للبحث ده." : "مفيش تسجيلات لسه."));
        return;
      }
      rows.forEach(function (r) {
        var card = U.el("article", "adm-card");
        var head = U.el("div", "adm-card-head");
        head.appendChild(U.el("strong", null, r._name));
        var chips = U.el("div", "adm-chips");
        chips.appendChild(U.chip(r._lesson || "درس"));
        chips.appendChild(U.chip(U.shortDate(r.created_at)));
        head.appendChild(chips);
        card.appendChild(head);

        var audio = document.createElement("audio");
        audio.controls = true;
        audio.preload = "none";
        audio.className = "adm-audio";
        audio.style.display = "none";
        card.appendChild(audio);

        var acts = U.el("div", "adm-actions");
        acts.appendChild(U.button("اسمع التسجيل", "go", function () {
          if (audio.src) {
            audio.style.display = "block";
            audio.play().catch(function () {});
            return;
          }
          say("بنجهّز التسجيل…");
          c.storage.from("voice-recordings").createSignedUrl(r.storage_path, 3600).then(function (u) {
            if (u.error) return say("مقدرتش أجيب التسجيل: " + u.error.message, 1);
            audio.src = u.data.signedUrl;
            audio.style.display = "block";
            audio.play().catch(function () {});
            say("شغّال — استخدم زرار التشغيل لو مفيش صوت.");
          });
        }));
        card.appendChild(acts);
        list.appendChild(card);
      });
    }

    list.appendChild(U.el("p", "adm-hint", "بنجيب التسجيلات…"));
    Promise.all([
      c.from("recitation_recordings").select("id,user_id,lesson_id,storage_path,created_at").order("created_at", { ascending: false }).limit(100),
      c.from("profiles").select("id,full_name"),
      c.from("lessons").select("id,title")
    ]).then(function (rs) {
      var bad = rs.filter(function (r) { return r && r.error; })[0];
      list.innerHTML = "";
      if (bad) { list.appendChild(U.el("p", "adm-hint bad", "مش قادر أجيب التسجيلات: " + bad.error.message)); return; }
      var names = {}, lessons = {};
      (rs[1].data || []).forEach(function (p) { names[p.id] = p.full_name || "طالب"; });
      (rs[2].data || []).forEach(function (l) { lessons[l.id] = l.title || "درس"; });
      all = (rs[0].data || []).map(function (r) {
        r._name = names[r.user_id] || "طالب";
        r._lesson = lessons[r.lesson_id] || "درس";
        return r;
      });
      draw();
    }).catch(function (e) { list.innerHTML = ""; list.appendChild(U.el("p", "adm-hint bad", e.message || String(e))); });

    var t = null;
    search.addEventListener("input", function () { clearTimeout(t); t = setTimeout(draw, 200); });
  };
})();
