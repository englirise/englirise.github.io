/* كروت اختيار الصف في التسجيل (كريم، ٢ يناير): بدل قايمة منسدلة واحدة،
   خطوتين — «إيه اللي جاي عشانه؟» وبعدها صفوف المنهج أو مستويات Business English.
   القيمة النهائية بتتحط في نفس الحقلين اللي الفورم بيقرا منهم (grade/level)،
   فباقي منطق التسجيل ما اتغيرش. «لسه مش متأكد» بيسيب الصف فاضي. */
(function () {
  "use strict";
  var ACADEMIC = [
    ["grade7", "أولى إعدادي"],
    ["grade8", "تانية إعدادي"],
    ["grade9", "تالتة إعدادي"],
    ["grade10", "أولى ثانوي"],
    ["grade11", "تانية ثانوي"],
    ["grade12", "تالتة ثانوي"],
    ["azhar3", "تالتة ثانوي أزهر"]
  ];
  var SKILLS = [
    ["A1", "A1 — مبتدئ"],
    ["A2", "A2 — متوسط"],
    ["B1", "B1 — فوق المتوسط"]
  ];

  var track = document.getElementById("sg-track");
  var opts = document.getElementById("sg-options");
  var unsure = document.getElementById("sg-unsure");
  var gIn = document.getElementById("signup-grade");
  var lIn = document.getElementById("signup-level");
  var msg = document.getElementById("sg-msg");
  var form = document.getElementById("signup-form");
  if (!track || !opts || !gIn) return;

  function say(t) { if (msg) msg.textContent = t || ""; }

  function mark(list, on) {
    Array.prototype.forEach.call(list.children, function (b) { b.classList.toggle("on", b === on); });
  }

  function pickGrade(value, btn) {
    gIn.value = value;
    lIn.value = "";
    mark(opts, btn);
    unsure.classList.remove("on");
    unsure.removeAttribute("data-picked");
    say("");
  }

  function pickLevel(value, btn) {
    gIn.value = "skills";
    lIn.value = value;
    mark(opts, btn);
    unsure.classList.remove("on");
    unsure.removeAttribute("data-picked");
    say("");
  }

  function build(kind) {
    opts.textContent = "";
    opts.hidden = false;
    var list = kind === "skills" ? SKILLS : ACADEMIC;
    list.forEach(function (x) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "sg-card";
      var t = document.createElement("b");
      t.textContent = x[1];
      b.appendChild(t);
      if (kind === "skills") {
        var s = document.createElement("span");
        s.textContent = "Business English";
        b.appendChild(s);
        b.addEventListener("click", function () { pickLevel(x[0], b); });
      } else {
        b.addEventListener("click", function () { pickGrade(x[0], b); });
      }
      opts.appendChild(b);
    });
    gIn.value = "";
    lIn.value = "";
    say("");
  }

  Array.prototype.forEach.call(track.children, function (b) {
    b.addEventListener("click", function () {
      mark(track, b);
      build(b.getAttribute("data-track"));
    });
  });

  unsure.addEventListener("click", function () {
    gIn.value = "";
    lIn.value = "";
    mark(track, null);
    opts.hidden = true;
    opts.textContent = "";
    unsure.classList.add("on");
    unsure.setAttribute("data-picked", "1");
    say("مفيش مشكلة — حسابك هيتعمل من غير صف، ومستر كريم هيحدده لك.");
  });

  if (form) {
    form.addEventListener("reset", function () {
      mark(track, null);
      opts.hidden = true;
      opts.textContent = "";
      unsure.classList.remove("on");
      unsure.removeAttribute("data-picked");
      gIn.value = "";
      lIn.value = "";
      say("");
    });
  }
})();
