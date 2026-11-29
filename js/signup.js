(function () {
    var f = document.getElementById("signup-form");
    if (!f) return;
    var s1 = document.getElementById("su1"), s2 = document.getElementById("su2");
    var bar = document.getElementById("prog-bar"), note = document.getElementById("step-note");
    function go(n) { s1.hidden = n !== 1; s2.hidden = n !== 2; bar.style.width = (n * 50) + "%"; note.textContent = "الخطوة " + n + " من 2"; }
    document.getElementById("su-next").addEventListener("click", function () {
      var n = document.getElementById("signup-name"), g = document.getElementById("signup-grade");
      if (n.reportValidity() && g.reportValidity()) go(2);
    });
    document.getElementById("su-back").addEventListener("click", function () { go(1); });
    f.addEventListener("reset", function () { go(1); });
    go(1);
  })();
