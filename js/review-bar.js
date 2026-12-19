/* شريط «راجع غلطاتك» أعلى صفحة الكورس.
   بيظهر لما يكون عند الطالب غلطات في الامتحانات، وبيدي لينك لدرس المراجعة
   المربوط بكل سؤال (نفس بيانات my_exam_mistakes)، وزرار يفتح تاب الامتحانات
   على كارت «غلطاتي في الامتحانات». النص من «نصوص الموقع» (course.mistakes.*). */
(function () {
  "use strict";
  function txt(k, fb) {
    try { if (window.engText) { var v = window.engText(k); if (v) return v; } } catch (e) {}
    return fb;
  }
  function el(t, x) { var e = document.createElement(t); if (x !== undefined) e.textContent = x; return e; }
  /* العدد بالعربي الصح: غلطة واحدة، غلطتين، 3 غلطات، 11 غلطة. */
  function counted(n) {
    if (n === 1) return "غلطة واحدة";
    if (n === 2) return "غلطتين";
    if (n >= 3 && n <= 10) return n + " غلطات";
    return n + " غلطة";
  }
  function paint(bar) {
    bar.style.cssText = "margin:0 0 16px;padding:12px 14px;border-radius:14px;border:1px solid var(--ds-line,#E4EDF2);background:var(--ds-card-2,#F2F7F9)";
  }
  function openMistakes() {
    var b = [].slice.call(document.querySelectorAll(".ctab")).filter(function (x) { return (x.textContent || "").indexOf("الامتحانات") >= 0; })[0];
    if (b) b.click();
    setTimeout(function () {
      var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), n, hit = null;
      while ((n = w.nextNode())) { if (/غلطاتي في الامتحانات/.test(n.nodeValue)) { hit = n.parentElement; break; } }
      if (hit) {
        var sec = hit.closest("section") || hit;
        var a = sec;
        for (var i = 0; i < 14 && a && a !== document.documentElement; i++) {
          if (a.scrollHeight > a.clientHeight + 20) {
            a.scrollTop += (sec.getBoundingClientRect().top - a.getBoundingClientRect().top) - 90;
          }
          a = a.parentElement;
        }
        try { sec.scrollIntoView({ block: "center" }); } catch (e) {}
      }
    }, 800);
  }
  async function build() {
    if (!window.__sb || document.getElementById("rv-bar")) return;
    if (!document.querySelector(".ctabs")) return;
    var sess = null;
    try { sess = await window.__sb.auth.getSession(); } catch (e) { return; }
    var u = sess && sess.data && sess.data.session && sess.data.session.user;
    if (!u) return;
    var r = null;
    try { r = await window.__sb.rpc("my_exam_mistakes"); } catch (e) { return; }
    if (!r || r.error || !r.data || !r.data.length) return;
    var rows = r.data, lessons = {}, order = [];
    rows.forEach(function (x) { if (x.lesson_id && !lessons[x.lesson_id]) { lessons[x.lesson_id] = x.lesson_title; order.push(x.lesson_id); } });
    var bar = el("section");
    bar.id = "rv-bar";
    bar.setAttribute("role", "status");
    paint(bar);
    var head = el("b", txt("course.mistakes.bar", "عندك {n} في الامتحانات — راجع الدرس قبل ما تكمل.").replace("{n}", counted(rows.length)));
    head.style.cssText = "display:block;font-size:.95rem;margin-bottom:8px";
    bar.appendChild(head);
    if (order.length) {
      var wrap = el("div");
      wrap.style.cssText = "display:flex;flex-direction:column;gap:6px;margin-bottom:10px";
      order.slice(0, 3).forEach(function (id) {
        var a = el("a", "راجع: " + lessons[id]);
        a.href = "#l-" + id;
        a.style.cssText = "color:var(--brand-500,#0f8a99);font-size:.9rem";
        wrap.appendChild(a);
      });
      bar.appendChild(wrap);
    }
    var btn = el("button", txt("course.mistakes.btn", "افتح غلطاتك كلها"));
    btn.type = "button";
    btn.className = "btn";
    btn.addEventListener("click", openMistakes);
    bar.appendChild(btn);
    var anchor = document.getElementById("ux-today") || document.querySelector(".sub");
    if (anchor && anchor.parentNode) anchor.insertAdjacentElement("afterend", bar);
    else { var ct = document.querySelector(".ctabs"); if (ct && ct.parentNode) ct.parentNode.insertBefore(bar, ct); }
  }
  if (window.engOnChange) window.engOnChange(build);
  setTimeout(build, 2500);
  setTimeout(build, 7000);
})();
