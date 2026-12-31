/* عنصر «لوحة التحكم» في قائمة الموقع — بيظهر للأدمن بس.
   الزائر مش بيسأل الداتابيز أصلًا (مفيش جلسة)، والطالب العادي بيرجع له مفيش صف،
   فمفيش أي عنصر ولا أثر ليه في الصفحة. */
(function () {
  "use strict";

  function addMenuLink() {
    var menu = document.getElementById("menu");
    if (!menu || menu.querySelector('a[href="admin.html"]')) return;
    var a = document.createElement("a");
    a.href = "admin.html";
    a.textContent = "لوحة التحكم";
    var login = menu.querySelector('a[href="login.html"]');
    if (login) menu.insertBefore(a, login);
    else menu.appendChild(a);
  }

  function run() {
    var sb = window.__sb;
    if (!sb || !sb.auth) return false;
  try {
    sb.auth.getSession().then(function (r) {
      var sess = r && r.data && r.data.session;
      var u = sess && sess.user;
      if (!u) return;
      /* ٣١ ديسمبر: جلسة منتهية = زائر. كان بيبعت admins ويرجع 401 على كل
         فتحة للرئيسية بعد ما الجلسة تخلص. */
      if (sess.expires_at && sess.expires_at * 1000 <= Date.now() + 30000) return;
      return sb.from("admins").select("user_id").eq("user_id", u.id).maybeSingle().then(function (a) {
        if (!a || a.error || !a.data) return;
        /* كريم رجّعها (٢٤ ديسمبر، مساءً): «لوحة التحكم» بند في قائمة الهامبرجر
           للأدمن بس. مش بنحطها في شريط الموقع العلوي عشان ما يبقاش فيه زحمة. */
        addMenuLink();
      });
    }).catch(function () {});
  } catch (e) {}
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (run() || tries > 80) clearInterval(timer);
  }, 250);
})();
