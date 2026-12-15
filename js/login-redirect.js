/* بوابة الدخول (login.html) بتحمل الصف اللي الطالب جاي منه:
   - ?grade=grade12  → بعد الدخول بيروح على كورس الصف ده على طول (لو الصف
                        فيه كورس واحد)، أو على قايمة كورسات الصف لو أكتر.
   - ?next=<رابط>    → بعد الدخول بيروح على الرابط ده (لينك داخلي بس).
   - ?signup=1       → بيفتح تاب «حساب جديد» وبيختار الصف اللي جاي منه.
   من غير أي باراميتر الصفحة بتفضل لوحة الطالب زي ما هي. */
(function () {
  "use strict";
  var q;
  try { q = new URLSearchParams(location.search); } catch (e) { return; }
  var GRADES = { grade10: 1, grade11: 1, grade12: 1 };
  var grade = q.get("grade") || "";
  var next = q.get("next") || "";
  if (grade && !GRADES[grade]) grade = "";
  if (next && (!/^[a-z0-9._\/-]+(\?[^#]*)?(#.*)?$/i.test(next) || /^(https?:)?\/\//i.test(next))) next = "";

  if (q.get("signup")) {
    var sel = document.getElementById("signup-grade");
    if (sel && grade) sel.value = grade;
    var tab = document.getElementById("show-signup");
    if (tab) tab.click();
  }

  if (!grade && !next) return;

  /* الصف اللي هيفتح: صف الطالب نفسه لو البروفايل عنده صف، وإلا الصف اللي جاي منه. */
  function gradeOf(user) {
    if (!user || !window.__sb) return Promise.resolve(grade);
    return window.__sb.from("profiles").select("grade").eq("id", user.id).maybeSingle()
      .then(function (r) { return (r && r.data && GRADES[r.data.grade]) ? r.data.grade : grade; },
            function () { return grade; });
  }
  /* كورس واحد في الصف؟ نفتحه على طول بدل قايمة فيها كارت واحد. */
  function courseUrl(g) {
    var list = "course.html?grade=" + encodeURIComponent(g);
    if (!g || !window.__sb) return Promise.resolve(list);
    return window.__sb.from("courses").select("id").eq("grade", g).eq("published", true).limit(2)
      .then(function (r) {
        var rows = (r && r.data) || [];
        return rows.length === 1 ? "course.html#c-" + rows[0].id : list;
      }, function () { return list; });
  }

  var done = false;
  function leave(user) {
    if (done) return;
    done = true;
    var p = next ? Promise.resolve(next) : gradeOf(user).then(courseUrl);
    Promise.resolve(p).then(function (url) { location.replace(url); });
  }
  function arm(tries) {
    if (!window.__sb || !window.__sb.auth) {
      if ((tries || 0) < 50) setTimeout(function () { arm((tries || 0) + 1); }, 60);
      return;
    }
    window.__sb.auth.getSession().then(function (r) {
      var s = r && r.data && r.data.session;
      if (s && s.user) return leave(s.user);
      window.__sb.auth.onAuthStateChange(function (ev, sess) {
        if (sess && sess.user) leave(sess.user);
      });
    }, function () {});
  }
  arm(0);
})();
