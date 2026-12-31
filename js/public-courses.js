(function () {
  var lists = document.querySelectorAll(".pub-list");
  function en() { return document.documentElement.lang === "en"; }
  var loadVersion = 0;
  /* مجموعات كروت الصفوف: أي مجموعة ملهاش ولا كورس منزّل بتختفي هي وكروتها.
     لو القراءة نفسها فشلت بنسيب كل حاجة ظاهرة — الاختفاء مش رسالة خطأ. */
  function groups(by, failed) {
    if (failed) return;
    var heads = document.querySelectorAll(".grade-group-h[data-group]");
    Array.prototype.forEach.call(heads, function (h) {
      var g = h.getAttribute("data-group");
      var cards = document.querySelectorAll('#courses .gcard[data-group="' + g + '"]');
      var has = false;
      Array.prototype.forEach.call(cards, function (c) {
        var box = c.querySelector(".pub-list[data-grade]");
        var grade = box && box.getAttribute("data-grade");
        if (grade && (by[grade] || []).length) has = true;
      });
      h.hidden = !has;
      Array.prototype.forEach.call(cards, function (c) { c.hidden = !has; });
    });
  }
  function fill(by, failed) {
    Array.prototype.forEach.call(lists, function (box) {
      var items = by[box.getAttribute("data-grade")] || [];
      box.textContent = "";
      if (failed) {
        var err = document.createElement("p"); err.className = "none";
        err.textContent = en() ? "Could not load lessons. Please try again later." : "تعذر تحميل الدروس حاليًا. حاول تاني بعد شوية.";
        box.appendChild(err); return;
      }
      if (!items.length) {
        var p = document.createElement("p"); p.className = "none";
        p.textContent = en() ? "Lessons are added gradually. Sign in to follow your grade." : "الدروس بتنزل تباعًا. سجّل دخولك وتابع صفّك.";
        box.appendChild(p); return;
      }
      items.forEach(function (t) { var d = document.createElement("div"); d.className = "pl"; d.textContent = t; box.appendChild(d); });
    });
  }
  async function load() {
    var version = ++loadVersion;
    var by = {}, failed = false;
    try {
      if (window.__sb) {
        var offset = 0, pageSize = 500;
        while (true) {
          var r = await window.__sb.from("courses").select("grade, title")
            .eq("published", true).order("position").range(offset, offset + pageSize - 1);
          if (r.error) throw r.error;
          var rows = Array.isArray(r.data) ? r.data : [];
          rows.forEach(function (c) { (by[c.grade] = by[c.grade] || []).push(c.title); });
          if (rows.length < pageSize) break;
          offset += pageSize;
        }
      }
    } catch (e) { failed = true; }
    if (version === loadVersion) { fill(by, failed); groups(by, failed); }
  }
  load();
  if (window.__sb) window.__sb.auth.onAuthStateChange(function () { setTimeout(load, 0); });

  Array.prototype.forEach.call(document.querySelectorAll(".go-grade"), function (a) {
    a.addEventListener("click", function () {
      var sel = document.getElementById("signup-grade"), dash = document.getElementById("student-dashboard"), tab = document.getElementById("show-signup");
      if (sel && a.getAttribute("data-grade")) sel.value = a.getAttribute("data-grade");
      if (tab && dash && dash.hidden) tab.click();
    });
  });
})();
(function(){Array.prototype.forEach.call(document.querySelectorAll('#courses .go-grade'),function(a){var sp=a.querySelector('span');if(sp&&!a.hasAttribute('data-orig'))a.setAttribute('data-orig',sp.textContent);if(!a.hasAttribute('data-orig-href'))a.setAttribute('data-orig-href',a.getAttribute('href')||'login.html');});async function mark(){var g="",adm=false;try{if(window.__sb){var s=await window.__sb.auth.getSession();var se=s&&s.data&&s.data.session;var u=se&&se.user;if(se&&se.expires_at&&se.expires_at*1000<=Date.now()+30000)u=null;if(u){var p=await window.__sb.from('profiles').select('grade').eq('id',u.id).maybeSingle();g=(p&&p.data&&p.data.grade)||'';var ad=await window.__sb.from('admins').select('user_id').eq('user_id',u.id).maybeSingle();adm=!!(ad&&ad.data&&!ad.error);}}}catch(e){}
Array.prototype.forEach.call(document.querySelectorAll('#courses .go-grade'),function(a){var c=a.closest('.course');if(!c)return;var dg=a.getAttribute('data-grade');var mine=!adm&&!!g&&dg===g;c.classList.toggle('mine',mine);var b=c.querySelector('.mine-badge');if(mine&&!b){b=document.createElement('span');b.className='mine-badge';b.textContent='صفّك';c.insertBefore(b,c.firstChild);}if(!mine&&b)b.remove();var sp=a.querySelector('span');if(sp){var en=document.documentElement.lang==='en';sp.textContent=adm?(en?'Open grade':'افتح الصف'):(mine?(en?'Open my course':'افتح كورسي'):a.getAttribute('data-orig'));}if(adm)a.setAttribute('href','course.html?grade='+dg);else if(mine)a.setAttribute('href','course.html?grade='+g);else a.setAttribute('href',a.getAttribute('data-orig-href'));});}
mark();if(window.__sb)window.__sb.auth.onAuthStateChange(function(){setTimeout(mark,0);});})();
