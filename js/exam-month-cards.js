/* Englirise: امتحانات الصف تروح جوه كارت الشهر.
   الامتحانات اللي مش مربوطة بوحدة (زي «Present Simple Tense - Grade 3») كانت
   بتقع في بلوك لوحده تحت كروت الشهور. دلوقتي بنحدد شهرها وننقلها جوه كارت
   الشهر بتاعها:
   1) لو الأدمن حدد الشهر بنفسه (exams.plan_month) — ده اللي بيكسب دايمًا.
   2) غير كده بنجيب الوحدة من اسم الدرس اللي الامتحان على اسمه: بنقارن عنوان
      الامتحان بعناوين الدروس اللي في الصفحة، والوحدة = وحدة الدرس، والشهر =
      الشهر اللي فيه الوحدة (كل شهر وحدتين).
   اللي عمره ما يتعرف شهره بيفضل في مكانه زي الأول. قراءة وعرض بس. */
(function () {
  "use strict";
  var STOP = ["the","and","with","for","part","lesson","unit","grade","secondary","test","exam","quiz"];
  function client(){ try { if (typeof db !== "undefined" && db && db.from) return db; } catch(e){} return window.__sb || null; }
  function norm(s){ return String(s||"").toLowerCase().replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").replace(/[^\p{L}\p{N} ]+/gu," ").replace(/\s+/g," ").trim(); }
  function latinTokens(s){ var m=String(s||"").toLowerCase().match(/[a-z][a-z0-9]{2,}/g)||[]; return m.filter(function(t){ return STOP.indexOf(t)<0; }); }
  var MANUAL={}, manualPromise=null;
  function loadManual(){
    if (manualPromise) return manualPromise;
    var c=client(); if(!c) return Promise.resolve(MANUAL);
    var g=new URLSearchParams(location.search).get("grade")||"grade12";
    manualPromise=c.from("exams").select("id,title,plan_month").eq("grade",g).eq("published",true)
      .then(function(r){ ((r&&!r.error&&r.data)||[]).forEach(function(e){ if(e&&e.plan_month) MANUAL[norm(e.title)]=Number(e.plan_month); }); return MANUAL; })
      .catch(function(){ return MANUAL; })
      .then(function(v){ manualPromise=null; return v; });
    return manualPromise;
  }
  function unitFromLessons(title){
    var et=norm(title), etoks=latinTokens(title), best=0, bestScore=0;
    var cards=document.querySelectorAll(".cu-unit[data-cu-unit]");
    for (var i=0;i<cards.length;i++){
      var u=Number(cards[i].getAttribute("data-cu-unit")); if(!u) continue;
      var rows=cards[i].querySelectorAll(".cu-item");
      for (var j=0;j<rows.length;j++){
        var lt=rows[j].getAttribute("data-title")||""; if(!lt) continue;
        var score=0, ln=norm(lt);
        if (ln.length>=10 && et.indexOf(ln)>=0) score=100;
        else { var toks=latinTokens(lt); if(toks.length){ var all=true; for(var k=0;k<toks.length;k++){ if(etoks.indexOf(toks[k])<0){ all=false; break; } } if(all) score=toks.length; } }
        if (score>bestScore){ bestScore=score; best=u; }
      }
    }
    return best;
  }
  function monthFor(title){
    var mo=MANUAL[norm(title)]||0; if(mo>=1&&mo<=3) return mo;
    var u=unitFromLessons(title); if(u>=1&&u<=6) return Math.ceil(u/2);
    return 0;
  }
  function style(){
    if (document.getElementById("ek-exam-months-css")) return;
    var s=document.createElement("style"); s.id="ek-exam-months-css";
    s.textContent=".cu-month.has-month-exams{height:auto!important;max-height:none!important;overflow:visible!important}"+
      ".cu-month-exams{margin:10px 0 0;border:1px solid rgba(94,224,245,.35);border-radius:12px;padding:8px 10px;background:rgba(34,184,207,.07)}"+
      ".cu-month-exams-h{font-weight:700;font-size:.9rem;margin:0 0 6px}"+
      ".cu-month-exams .cu-items{margin:0;padding:0;list-style:none}"+
      ".cu-month-exams .cu-item{margin:0;padding:6px 0;border-top:1px solid rgba(255,255,255,.08)}"+
      ".cu-month-exams .cu-item:first-child{border-top:0}";
    document.head.appendChild(s);
  }
  function place(){
    var cards=document.querySelectorAll('.cu-month[data-cu-month]');
    if (!cards.length) return 0;
    var rows=[], sec=document.querySelector(".cu-exams");
    if (sec) rows=rows.concat([].slice.call(sec.querySelectorAll(".cu-item")));
    rows=rows.concat([].slice.call(document.querySelectorAll(".cu-month-exams .cu-item")));
    if (!rows.length) return 0;
    style();
    var moved=0;
    rows.forEach(function(row){
      var title=row.getAttribute("data-title")||row.textContent||"";
      var mo=monthFor(title); if(!mo) return;
      var card=document.querySelector('.cu-month[data-cu-month="'+mo+'"]'); if(!card) return;
      var box=card.querySelector(":scope > .cu-month-exams");
      if (!box){
        box=document.createElement("div"); box.className="cu-month-exams";
        var h=document.createElement("div"); h.className="cu-month-exams-h"; h.textContent="\uD83D\uDCDD \u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0647\u0631"; box.appendChild(h);
        var ul=document.createElement("ul"); ul.className="cu-items"; box.appendChild(ul);
        card.appendChild(box); card.classList.add("has-month-exams");
      }
      var ul=box.querySelector(".cu-items");
      var li=row.closest("li")||row;
      /* المفتاح من data-exam-key (id الامتحان) لو موجود — أدق من العنوان */
      var key=li.getAttribute("data-exam-key")||row.getAttribute("data-exam-key")||norm(title);
      /* الامتحان كان بيتكرر في كارت الشهر لما الصفحة تعيد الرسم: الصف الجديد
         كان بيتضاف جنب الصف القديم لنفس الامتحان. بنمنع التكرار بالمقارنة بالعنوان. */
      var dup=false;
      [].forEach.call(ul.children, function(ex){
        var k=ex.getAttribute("data-exam-key");
        if (!k){ k=norm(ex.getAttribute("data-title")||ex.textContent||""); ex.setAttribute("data-exam-key", k); }
        if (k===key) dup=true;
      });
      if (dup) { li.remove(); return; }
      li.setAttribute("data-exam-key", key);
      ul.appendChild(li);
      moved++;
    });
    if (sec && !sec.querySelector(".cu-item")) sec.remove();
    [].forEach.call(document.querySelectorAll(".cu-month-exams"), function(b){
      /* تنضيف أي تكرار قديم موجود بالفعل في الكارت */
      var seen={};
      [].forEach.call(b.querySelectorAll(".cu-item"), function(it){
        var k=it.getAttribute("data-exam-key")||norm(it.getAttribute("data-title")||it.textContent||"");
        it.setAttribute("data-exam-key", k);
        if (seen[k]) { it.remove(); return; }
        seen[k]=1;
      });
      if (!b.querySelector(".cu-item")){ var c=b.closest(".cu-month"); b.remove(); if(c && !c.querySelector(".cu-month-exams")) c.classList.remove("has-month-exams"); }
      else {
        /* العداد لازم يطابق اللي ظاهر فعلًا بعد شيل التكرار */
        var hh=b.querySelector(".cu-month-exams-h");
        if(hh) hh.textContent="\uD83D\uDCDD \u0627\u0645\u062a\u062d\u0627\u0646\u0627\u062a \u0627\u0644\u0634\u0647\u0631 \u00b7 "+b.querySelectorAll(".cu-item").length;
      }
    });
    return moved;
  }
  var timer=null;
  function schedule(){ if(timer) clearTimeout(timer); timer=setTimeout(function(){ timer=null; try{ place(); }catch(e){} }, 150); }
  function start(){ [].forEach.call(document.querySelectorAll('label[for="exam-plan-month"],#exam-plan-month'),function(n){ if(n&&n.parentNode) n.parentNode.removeChild(n); });
    loadManual().then(schedule).catch(schedule);
    var app=document.getElementById("app")||document.body;
    if (typeof MutationObserver!=="undefined") new MutationObserver(schedule).observe(app,{childList:true,subtree:true});
    window.addEventListener("hashchange",schedule);
    [800,2000,4000,8000].forEach(function(t){ setTimeout(function(){ try{ place(); }catch(e){} }, t); });
  }
  if (document.readyState==="loading") document.addEventListener("DOMContentLoaded",start,{once:true}); else start();
})();
