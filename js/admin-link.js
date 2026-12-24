/* عنصر «لوحة التحكم» في قائمة الموقع — بيظهر للأدمن بس.
   الزائر مش بيسأل الداتابيز أصلًا (مفيش جلسة)، والطالب العادي بيرجع له مفيش صف،
   فمفيش أي عنصر ولا أثر ليه في الصفحة. */
(function () {
  "use strict";
  var sb = window.__sb;
  if (!sb) return;

  function addTopLink() {
    var bar = document.querySelector(".bar");
    if (!bar || bar.querySelector(".adm-toplink")) return;
    var a = document.createElement("a");
    a.className = "adm-toplink";
    a.href = "admin.html";
    a.textContent = "لوحة التحكم";
    var lang = document.getElementById("langButton");
    if (lang && lang.parentNode === bar) bar.insertBefore(a, lang);
    else bar.appendChild(a);
  }

  function addLink() {
    addTopLink();
    var menu = document.getElementById("menu");
    if (!menu || menu.querySelector('a[href="admin.html"]')) return;
    var a = document.createElement("a");
    a.href = "admin.html";
    a.textContent = "لوحة التحكم";
    var login = menu.querySelector('a[href="login.html"]');
    if (login) menu.insertBefore(a, login);
    else menu.appendChild(a);
  }

  try {
    sb.auth.getSession().then(function (r) {
      var u = r && r.data && r.data.session && r.data.session.user;
      if (!u) return;
      return sb.from("admins").select("user_id").eq("user_id", u.id).maybeSingle().then(function (a) {
        if (!a || a.error || !a.data) return;
        /* كريم طلب (24 ديسمبر) إن «لوحة التحكم» تتشال من قائمة الهامبرجر ومن
           شريط الموقع. اللوحة بقت متاحة من «أدوات الصف» جوه الصفوف بس. */
        return;
      });
    }).catch(function () {});
  } catch (e) {}
})();
