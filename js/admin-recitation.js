/* admin-recitation.js - شاشة «التسميع» في لوحة التحكم.
   المدرس بيشوف كل درس فيه كلمات تسميع مختارة، مين سمّع ودرجته، ومين لسه ما سمّعش.
   الكلمات نفسها بتتختار من جوه الدرس (js/lesson-recitation.js). */
(function () {
  "use strict";
  if (!/\/admin\.html$/.test(location.pathname)) return;
  if (document.getElementById("adm-nav-recitation")) return;
  var URL = "https://muylazfwejossqxfxgis.supabase.co";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var SCREEN = "recitation";
  var GR = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };

  function session() {
    try {
      var s = JSON.parse(localStorage.getItem("sb-muylazfwejossqxfxgis-auth-token") || "null");
      if (!s || !s.access_token || !s.user || !s.user.id) return null;
      return { token: s.access_token, uid: s.user.id };
    } catch (e) { return null; }
  }
  function api(path) {
    var s = session();
    if (!s) return Promise.resolve({ data: null, error: "signed_out" });
    return fetch(URL + "/rest/v1/" + path, {
      headers: { "Content-Type": "application/json", apikey: KEY, Authorization: "Bearer " + s.token }
    }).then(function (r) {
      return r.text().then(function (t) {
        var j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
        if (!r.ok) return { data: null, error: (j && j.message) || ("HTTP " + r.status) };
        return { data: j, error: null };
      });
    }).catch(function (e) { return { data: null, error: String(e && e.message || e) }; });
  }
  function el(t, c, x) { var n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = x; return n; }
  function fmt(ts) {
    try { return new Date(ts).toLocaleString("ar-EG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }); }
    catch (e) { return ""; }
  }

  function screen(host) {
    host.innerHTML = "";
    host.appendChild(el("p", "adm-hint",
      "التسميع: الكلمات بتتختار من جوه الدرس نفسه (خطوة التسميع ← «احفظ كلمات التسميع»). هنا بتشوف مين سمّع ودرجته، ومين لسه."));
    var list = el("div", "adm-list");
    host.appendChild(list);
    list.appendChild(el("p", "adm-hint", "بنجيب الدروس…"));

    api("lesson_recitation_words?select=lesson_id,word&order=lesson_id").then(function (wr) {
      var byLesson = {};
      ((wr && !wr.error && wr.data) || []).forEach(function (w) {
        (byLesson[w.lesson_id] = byLesson[w.lesson_id] || []).push(w.word);
      });
      var ids = Object.keys(byLesson);
      list.innerHTML = "";
      if (!ids.length) {
        list.appendChild(el("p", "adm-hint", "مفيش درس فيه كلمات تسميع لسه. افتح أي درس واختار كلماته من خطوة التسميع."));
        return;
      }
      Promise.all([
        api("lessons?select=id,title,unit,course_id&id=in.(" + ids.join(",") + ")&order=unit"),
        api("courses?select=id,grade"),
        api("lesson_dictation_results?select=user_id,lesson_id,correct,total,pct,created_at&lesson_id=in.(" + ids.join(",") + ")&order=created_at.desc&limit=1000"),
        api("profiles?select=id,full_name,grade&order=full_name")
      ]).then(function (r) {
        var lessons = (r[0] && !r[0].error && r[0].data) || [];
        var grades = {};
        ((r[1] && !r[1].error && r[1].data) || []).forEach(function (c) { grades[c.id] = c.grade; });
        var results = (r[2] && !r[2].error && r[2].data) || [];
        var students = (r[3] && !r[3].error && r[3].data) || [];
        var byStudent = {};
        students.forEach(function (p) { byStudent[p.id] = p; });

        list.innerHTML = "";
        lessons.forEach(function (l) {
          var words = byLesson[l.id] || [];
          var grade = grades[l.course_id] || "";
          var rows = results.filter(function (x) { return x.lesson_id === l.id; });
          var best = {};
          rows.forEach(function (x) {
            if (!best[x.user_id] || x.pct > best[x.user_id].pct) best[x.user_id] = x;
          });
          var done = Object.keys(best);
          var gradeStudents = students.filter(function (p) { return p.grade === grade; });
          var missing = gradeStudents.filter(function (p) { return !best[p.id]; });

          var card = el("article", "adm-card");
          var head = el("div", "adm-card-head");
          head.appendChild(el("strong", null, (GR[grade] || grade) + " · " + (l.title || "")));
          var chips = el("div", "adm-chips");
          chips.appendChild(el("span", "adm-chip", words.length + " كلمة"));
          chips.appendChild(el("span", "adm-chip ok", done.length + " سمّعوا"));
          if (missing.length) chips.appendChild(el("span", "adm-chip off", missing.length + " لسه"));
          head.appendChild(chips);
          card.appendChild(head);

          var box = el("div", "");
          box.style.cssText = "display:none;margin-top:8px";
          var btn = el("button", "adm-btn ghost", "شوف التفاصيل");
          btn.type = "button";
          btn.addEventListener("click", function () {
            var on = box.style.display === "block";
            box.style.display = on ? "none" : "block";
            btn.textContent = on ? "شوف التفاصيل" : "اخفي التفاصيل";
          });
          card.appendChild(btn);
          card.appendChild(box);

          var built = false;
          function paint() {
            if (built) return;
            built = true;
            box.appendChild(el("p", "adm-hint", "الكلمات: " + words.join(" · ")));
            if (done.length) {
              box.appendChild(el("p", "adm-hint", "سمّعوا:"));
              done.sort(function (a, b) { return best[b].pct - best[a].pct; }).forEach(function (uid) {
                var x = best[uid], p = byStudent[uid];
                box.appendChild(el("p", "adm-sub",
                  (p ? p.full_name : "طالب") + " — " + x.correct + "/" + x.total + " (" + x.pct + "%) — " + fmt(x.created_at)));
              });
            } else {
              box.appendChild(el("p", "adm-hint", "محدش سمّع الدرس ده لسه."));
            }
            if (missing.length) {
              box.appendChild(el("p", "adm-hint", "لسه ما سمّعوش:"));
              box.appendChild(el("p", "adm-sub", missing.map(function (p) { return p.full_name || "طالب"; }).join(" · ")));
            }
          }
          btn.addEventListener("click", paint);
          list.appendChild(card);
        });
      });
    });
  }

  function addNav() {
    var nav = document.getElementById("adm-nav");
    if (!nav || document.getElementById("adm-nav-recitation")) return;
    var btn = el("button", "adm-navbtn", "التسميع");
    btn.type = "button";
    btn.id = "adm-nav-recitation";
    /* التنقّل نفسه بيتعمل في admin-app.js بالتفويض على .adm-navbtn */
    btn.setAttribute("data-screen", SCREEN);
    nav.appendChild(btn);
  }

  function boot() {
    if (!window.ADM_SCREENS) { setTimeout(boot, 500); return; }
    window.ADM_SCREENS[SCREEN] = screen;
    addNav();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
