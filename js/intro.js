(function () {
  "use strict";
  // Englirise intro: the word rises. Shown once per browser session, skippable, CSS only.
  try {
    if (sessionStorage.getItem("englirise-intro")) return;
    sessionStorage.setItem("englirise-intro", "1");
  } catch (e) { return; }
  if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (/type=recovery/.test(window.location.hash)) return;

  var ar = (document.documentElement.lang || "ar").indexOf("en") !== 0;
  var css = "" +
    "#ei{position:fixed;inset:0;z-index:99999;display:grid;place-items:center;background:#050C14;color:#F2F7FB;font-family:Cairo,Tahoma,'Segoe UI',sans-serif;animation:eiOut .4s ease 1.9s forwards}" +
    "#ei .ei-box{display:grid;justify-items:center;gap:14px;padding:24px;text-align:center}" +
    "#ei .ei-word{direction:ltr;display:flex;font-size:clamp(40px,12vw,76px);font-weight:800;letter-spacing:.5px;line-height:1.1}" +
    "#ei .ei-word span{display:inline-block;opacity:0;transform:translateY(.6em);animation:eiUp .6s cubic-bezier(.2,.9,.3,1) forwards}" +
    "#ei .ei-rise span{color:#12C8DC}" +
    "#ei .ei-rise span:nth-child(1){animation-delay:.55s}#ei .ei-rise span:nth-child(2){animation-delay:.68s}#ei .ei-rise span:nth-child(3){animation-delay:.81s}#ei .ei-rise span:nth-child(4){animation-delay:.94s}" +
    "#ei .ei-engli span{animation-delay:.1s}" +
    "#ei .ei-line{width:min(260px,60vw);height:3px;border-radius:3px;background:linear-gradient(90deg,transparent,#12C8DC);transform:scaleX(0);transform-origin:left;animation:eiLine .7s ease 1s forwards}" +
    "#ei .ei-tag{font-size:clamp(15px,4vw,20px);color:#9BB0C2;opacity:0;animation:eiFade .5s ease 1.2s forwards}" +
    "#ei .ei-spark{position:absolute;width:10px;height:10px;border-radius:50%;background:#12C8DC;box-shadow:0 0 18px 6px rgba(18,200,220,.55);opacity:0;left:50%;top:58%;animation:eiSpark 1.3s ease .7s forwards}" +
    "#ei button{position:absolute;top:max(16px,env(safe-area-inset-top));inset-inline-end:16px;padding:7px 14px;border:1px solid #16324A;border-radius:999px;background:transparent;color:#9BB0C2;font:600 13px Cairo,Tahoma,sans-serif;cursor:pointer}" +
    "#ei button:focus-visible{outline:2px solid #12C8DC;outline-offset:2px}" +
    "@keyframes eiUp{to{opacity:1;transform:none}}@keyframes eiLine{to{transform:scaleX(1)}}@keyframes eiFade{to{opacity:1}}" +
    "@keyframes eiSpark{0%{opacity:0;transform:translate(-50%,40px) scale(.4)}25%{opacity:1}100%{opacity:0;transform:translate(-50%,-110px) scale(1)}}" +
    "@keyframes eiOut{to{opacity:0;visibility:hidden}}";
  var style = document.createElement("style");
  style.textContent = css;
  (document.head || document.documentElement).appendChild(style);

  function word(cls, text) {
    var d = document.createElement("div");
    d.className = "ei-word " + cls;
    text.split("").forEach(function (ch) { var s = document.createElement("span"); s.textContent = ch; d.appendChild(s); });
    return d;
  }
  var root = document.createElement("div");
  root.id = "ei";
  root.setAttribute("role", "presentation");
  var box = document.createElement("div");
  box.className = "ei-box";
  var wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;direction:ltr";
  var a = word("ei-engli", "Engli"), b = word("ei-rise", "rise");
  wrap.append(a, b);
  var line = document.createElement("div"); line.className = "ei-line";
  var tag = document.createElement("div"); tag.className = "ei-tag";
  tag.textContent = ar ? "ارفع مستواك في الإنجليزي" : "Raise your English";
  var spark = document.createElement("div"); spark.className = "ei-spark";
  var skip = document.createElement("button");
  skip.type = "button";
  skip.textContent = ar ? "تخطي" : "Skip";
  box.append(wrap, line, tag);
  root.append(spark, box, skip);

  var done = false;
  function finish() {
    if (done) return; done = true;
    if (root.parentNode) root.parentNode.removeChild(root);
    if (style.parentNode) style.parentNode.removeChild(style);
  }
  skip.addEventListener("click", finish);
  root.addEventListener("animationend", function (e) { if (e.animationName === "eiOut") finish(); });
  window.setTimeout(finish, 3000);
  document.documentElement.appendChild(root);
})();
