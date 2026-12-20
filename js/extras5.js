(function(){
"use strict";
var db=null;
var EN={"🎓 مستواي في الإنجليزي":"🎓 My English level","تقدير تقريبي من نتايج امتحاناتك (مش اختبار رسمي). بيتحدث تلقائي.":"A rough estimate from your exam results (not an official test). Updates automatically.","مستواك التقريبي: ":"Your approximate level: ","من متوسط آخر امتحانات: ":"Based on the average of your last exams: ","خد امتحان الأول عشان نقدر مستواك.":"Take an exam first so we can estimate your level.",
"📚 بنك أسئلة سنين سابقة":"📚 Past-paper bank","كل السنين":"All years","كل الوحدات":"All units","وحدة ":"Unit ","ابدأ التدريب":"Start practice","مفيش أسئلة سنين سابقة لسه. المدرس هيضيفها.":"No past-paper questions yet. Your teacher will add them.","الإجابة الصح: ":"Correct answer: ","✔ صح":"✔ Correct","✖ غلط":"✖ Wrong","اسمع السؤال":"Hear the question",
"⏱️ امتحان تجريبي":"⏱️ Mock exam","عدد الأسئلة":"Number of questions","ابدأ الامتحان التجريبي":"Start mock exam","تسليم":"Submit","الوقت خلص":"Time is up","نتيجتك: ":"Your score: ","الوقت المتبقي: ":"Time left: ","الامتحان التجريبي بيتحسب بزمن تقريبي (دقيقة ونص للسؤال) من أسئلة السنين السابقة.":"The mock exam uses a timer of about 1.5 minutes per question, from past-paper questions.",
"💡 الأخطاء الشائعة في الدرس":"💡 Common mistakes in the lesson","اختار درس":"Choose a lesson","مفيش ملاحظات للدرس ده لسه.":"No notes for this lesson yet.",
"🔎 قاموس":"🔎 Dictionary","اكتب كلمة إنجليزي":"Type an English word","بحث":"Search","احفظ الكلمة":"Save word","كلماتي المحفوظة":"My saved words","مش لاقي الكلمة":"Word not found","تم الحفظ":"Saved","حذف":"Delete",
"🔊 اقرأ النص بصوت عالي":"🔊 Read aloud","النص":"Text","تشغيل":"Play","إيقاف":"Stop","المتصفح مش بيدعم القراءة الصوتية":"Your browser does not support speech",
"✍️ مشروع الكتابة الأسبوعي":"✍️ Weekly writing project","موضوع الأسبوع: ":"This week's topic: ","اكتب هنا بالإنجليزي":"Write here in English","حلل":"Analyze","ابعت للمدرس":"Send to teacher","تم الإرسال":"Sent","عدد الكلمات: ":"Words: ","مفيش ملاحظات واضحة. شغل ممتاز!":"No obvious issues. Great work!",
"👥 غرفة المذاكرة":"👥 Study room","غرفة لطلاب صفك بس، المدرس بيراقبها. الأسماء الأولى بس. ممنوع روابط وأرقام.":"For students in your grade only, moderated by the teacher. First names only. No links or numbers.","اكتب رسالة قصيرة":"Write a short message","إرسال":"Send","تحديث":"Refresh","بلّغ":"Report","تم التبليغ":"Reported","مفيش رسائل لسه.":"No messages yet.","احذف":"Delete",
"📅 تقويمي":"📅 My calendar","تنزيل ملف التقويم (.ics)":"Download calendar file (.ics)","مفيش مواعيد قادمة.":"No upcoming events.","درس في الخطة: ":"Plan lesson: ","امتحان يفتح: ":"Exam opens: ","امتحان يقفل: ":"Exam closes: ","حصة: ":"Live session: ","تسليم واجب: ":"Assignment due: ",
"👨‍👩‍👦 تقرير ولي الأمر":"👨‍👩‍👦 Parent report","نسخ التقرير":"Copy report","تم النسخ":"Copied","رابط ولي الأمر (للقراءة فقط)":"Parent link (read only)","مفيش رابط متفعل. المدرس بيفعله.":"No link enabled yet. The teacher enables it.",
"🧭 الدرس اللي بعده ليك":"🧭 Your next lesson","خلصت كل الدروس المتاحة 👏":"You finished all available lessons 👏","غلطات فيه: ":"mistakes in it: ",
"🃏 بطاقاتي":"🃏 My flashcards","الوجه الأمامي":"Front","الوجه الخلفي":"Back","اربطها بدرس (اختياري)":"Link to a lesson (optional)","إضافة":"Add","مراجعة النهارده":"Review today","اضغط لتشوف":"Tap to reveal","عرفتها":"Got it","لسه":"Not yet","مفيش بطاقات مستحقة النهارده 🎉":"No cards due today 🎉",
"📝 مراجعة الوحدة في صفحة":"📝 One-page unit review","اختار وحدة":"Choose a unit","طباعة / حفظ PDF":"Print / Save PDF","الدروس":"Lessons","المفردات":"Vocabulary","ملاحظات":"Notes",
"📈 تطوري على مدار الشهور":"📈 My progress over the months","مفيش بيانات كفاية لسه.":"Not enough data yet.","متوسط الدرجات %":"Average score %",
"🏅 شهادات الوحدات":"🏅 Unit certificates","ختمت الوحدة":"Unit completed","شهادة":"Certificate","كمّل دروس الوحدة عشان تاخد شهادتها.":"Finish a unit's lessons to earn its certificate.",
"🏆 متصدرين الشهر":"🏆 Monthly leaders","مفيش نقاط الشهر ده لسه.":"No points this month yet.","اللقب: بطل الشهر":"Title: Month Champion","اللقب: وصيف الشهر":"Title: Month Runner-up","اللقب: المركز الثالث":"Title: Third place","الجوايز رمزية (ألقاب وشارات) وبتتصفر أول كل شهر.":"Prizes are symbolic (titles and badges) and reset each month.",
"🎧 تدريب سمع":"🎧 Listening practice","اسمع الكلمة واختار معناها":"Listen to the word and choose its meaning","ابدأ":"Start","محتاج مفردات للصف.":"Vocabulary for your grade is needed.",
"🎫 تذاكر الدعم":"🎫 Support tickets","موضوع التذكرة":"Ticket subject","اكتب مشكلتك أو سؤالك":"Write your problem or question","افتح تذكرة":"Open ticket","مفتوحة":"Open","اتحلت":"Solved","رد":"Reply","المدرس":"Teacher","أنا":"Me","التذاكر بين الطالب والمدرس بس.":"Tickets are between the student and the teacher only.","مفيش تذاكر.":"No tickets.","طالب":"Student"};
function lang(){try{return localStorage.getItem("site-language")==="en"?"en":"ar";}catch(e){return "ar";}}
function t(s){return lang()==="en"&&EN[s]?EN[s]:s;}
function h(tg,a,k){var e=document.createElement(tg);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:t(title)}));return c;}
function btn(tx,f){var b=h("button",{type:"button",class:"btn",text:t(tx)});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph,ty){var i=h("input",{placeholder:t(ph),type:ty||"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:t(ph),maxlength:String(max)});i.style.cssText="width:100%;min-height:90px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function sel(){var s=h("select");s.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";return s;}
function opt(s,v,tx){s.appendChild(h("option",{value:v,text:tx}));}
function msg(el,tx,bad){el.textContent=t(tx);el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var x=a[i];a[i]=a[j];a[j]=x;}return a;}
function speak(tx){try{var u=new SpeechSynthesisUtterance(tx);u.lang="en-US";u.rate=0.9;speechSynthesis.cancel();speechSynthesis.speak(u);}catch(e){}}
function pct(x){return x.total?Math.round(x.score*100/x.total):0;}
function printWin(title,build){var w=window.open("","_blank");if(!w)return false;var d=w.document;d.title=title;d.documentElement.dir=lang()==="en"?"ltr":"rtl";var st=d.createElement("style");st.textContent="body{font-family:system-ui,sans-serif;padding:24px;max-width:780px;margin:auto}h1{color:#0a3d62}h2{border-bottom:1px solid #ccc;padding-bottom:4px}pre{white-space:pre-wrap;font-family:inherit}.cert{border:6px double #0a3d62;padding:40px;text-align:center}";d.head.appendChild(st);
 function P(tx,tg){var e=d.createElement(tg||"p");e.textContent=tx;d.body.appendChild(e);return e;}build(P,d);setTimeout(function(){try{w.print();}catch(e){}},400);return true;}
var GL={grade10:"أولى ثانوي",grade11:"تانية ثانوي",grade12:"تالتة ثانوي"};
// generic quiz runner. items: {q,opts[],correct,speakText}
function runQuiz(box,items,o){
 box.textContent="";var ans={},done=false,timer=null;var tm=h("p");box.appendChild(tm);
 var els=items.map(function(it,i){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";d.appendChild(h("p",{text:(i+1)+". "+it.q}));
  if(it.speakText)d.appendChild(btn("اسمع السؤال",function(){speak(it.speakText);}));
  var bs=it.opts.map(function(tx,k){var b=h("button",{type:"button",class:"btn",text:tx});b.style.margin="3px";b.addEventListener("click",function(){if(done||(ans[i]!==undefined&&o.instant))return;ans[i]=k;bs.forEach(function(x,j){x.style.outline=j===k?"2px solid var(--brand-500)":"";});if(o.instant)mark(i);});d.appendChild(b);return b;});
  var r=h("p");d.appendChild(r);box.appendChild(d);return{bs:bs,r:r};});
 function mark(i){var e=els[i],c=items[i].correct;e.bs[c].style.background="#2e7d32";if(ans[i]!==c){if(ans[i]!==undefined)e.bs[ans[i]].style.background="#b23b3b";e.r.textContent=t("✖ غلط")+" — "+t("الإجابة الصح: ")+items[i].opts[c];}else e.r.textContent=t("✔ صح");}
 function finish(why){if(done)return;done=true;if(timer)clearInterval(timer);var c=0;items.forEach(function(it,i){if(ans[i]===it.correct)c++;if(!o.instant)mark(i);});
  var rs=h("p",{text:(why?t(why)+" — ":"")+t("نتيجتك: ")+c+"/"+items.length});rs.style.cssText="font-weight:bold;color:var(--brand-500)";box.insertBefore(rs,box.firstChild);if(o.onDone)o.onDone(c,items.length);}
 if(o.minutes){var left=Math.round(o.minutes*60),t0=Date.now();function tick(){var s=left-Math.round((Date.now()-t0)/1000);if(s<=0){tm.textContent="";finish("الوقت خلص");return;}tm.textContent=t("الوقت المتبقي: ")+Math.floor(s/60)+":"+("0"+(s%60)).slice(-2);}tick();timer=setInterval(tick,1000);}
 if(!o.instant)box.appendChild(btn("تسليم",function(){finish();}));
 return {finish:finish,secs:function(){return o.minutes?Math.round(Date.now()/1000):0;}};
}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras5-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode==="student")mode="student-"+lang();
  if(mode===cur)return;
  /* الكروت ممكن تتشال من الصندوق وتتحرك في مكان تاني في الصفحة. لو لسه موجودة
     في الصفحة، مش بنعيد بناءها ولا بنعيد قراءة الداتا. */
  var built=document.getElementById("x5-cal");
  if(built && built.isConnected && window.__x5builtFor===mode){ return; }
  if(box)box.remove();
  if(mode.indexOf("student")!==0)return;
  window.__x5builtFor=mode;
  box=h("div");box.id="extras5-box";box.setAttribute("data-mode",mode);
  anchor.parentNode.insertBefore(box,anchor);studentUI(box,u);
 });
}
/* كان بيشتغل كل 2.5 ثانية للأبد: كل تِك بيسأل الجلسة ويعيد بناء الكروت لو
   اختفت، فمع أي إعادة رسم للصفحة بيدخل في حلقة بناء/قراءة. بقى بيحترم إن التاب
   مخفي، وبيفصل بعد أول 40 تِك، والفاصل 8 ثواني. */
/* Was setInterval(start, 8000): forty rounds of "has the dashboard appeared yet",
   i.e. eight minutes of polling on every visit. The dashboard appearing is a DOM
   change, so watch for it, and re-check once when the tab comes back or after a
   sign-in. start() returns early while the dashboard is not there. */
(function () {
  var t = null, done = false;
  function later() {
    if (done) return;
    if (t) clearTimeout(t);
    t = setTimeout(function () {
      t = null;
      start();
      var d = document.getElementById("student-dashboard");
      if (d && !d.hidden) done = true;
    }, 300);
  }
  if (window.MutationObserver) {
    new MutationObserver(later).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
  }
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { done = false; later(); } });
  window.addEventListener("load", later);
  if (window.__sb && window.__sb.auth && window.__sb.auth.onAuthStateChange) {
    window.__sb.auth.onAuthStateChange(function () { done = false; later(); });
  }
})();
function studentUI(box,user){
 var uid=user.id,grade=null,name="";
 var C={};
 var ready=Promise.all([db.from("profiles").select("full_name,grade").eq("id",uid).maybeSingle(),db.from("lessons").select("id,title,unit,content").limit(500),db.from("lesson_progress").select("lesson_id,completed_at"),db.from("exam_results").select("exam_id,score,total,created_at").order("created_at"),db.from("study_sessions").select("minutes,created_at")]).then(function(a){
  var p=a[0].data||{};grade=p.grade;name=p.full_name||"";C.lessons=a[1].data||[];C.prog=a[2].data||[];C.exams=a[3].data||[];C.study=a[4].data||[];});
 ready.then(function(){build();});
 function build(){
 // 1) level
 var lc=card("🎓 مستواي في الإنجليزي");box.appendChild(lc);lc.appendChild(h("p",{text:t("تقدير تقريبي من نتايج امتحاناتك (مش اختبار رسمي). بيتحدث تلقائي.")}));
 var last=C.exams.slice(-5).map(pct);
 if(!last.length)lc.appendChild(h("p",{text:t("خد امتحان الأول عشان نقدر مستواك.")}));else{var av=Math.round(last.reduce(function(s,x){return s+x;},0)/last.length);var lv=av<35?"A1":av<50?"A2":av<65?"B1":av<80?"B2":"C1";var p1=h("p",{text:t("مستواك التقريبي: ")+lv});p1.style.cssText="font-size:1.4rem;font-weight:bold;color:var(--brand-500)";lc.appendChild(p1);lc.appendChild(h("p",{text:t("من متوسط آخر امتحانات: ")+av+"%"}));}
 // 2+3) past papers & mock
 var pc=card("📚 بنك أسئلة سنين سابقة");box.appendChild(pc);var pyr=sel(),pun=sel(),pbox=h("div");
 db.from("past_papers").select("id,year,unit,question,options,correct_index").limit(2000).then(function(r){var P=r.data||[];C.papers=P;
  if(!P.length){pc.appendChild(h("p",{text:t("مفيش أسئلة سنين سابقة لسه. المدرس هيضيفها.")}));return;}
  opt(pyr,"",t("كل السنين"));opt(pun,"",t("كل الوحدات"));
  var ys={},us={};P.forEach(function(x){ys[x.year]=1;if(x.unit)us[x.unit]=1;});Object.keys(ys).sort().reverse().forEach(function(y){opt(pyr,y,y);});Object.keys(us).sort().forEach(function(x){opt(pun,x,t("وحدة ")+x);});
  pc.appendChild(pyr);pc.appendChild(pun);
  function pick(){return P.filter(function(x){return(!pyr.value||String(x.year)===pyr.value)&&(!pun.value||String(x.unit)===pun.value);});}
  function toItems(a){return a.map(function(x){return{q:x.question,opts:x.options,correct:x.correct_index,speakText:x.question};});}
  pc.appendChild(btn("ابدأ التدريب",function(){var a=shuffle(pick()).slice(0,20);if(!a.length)return;runQuiz(pbox,toItems(a),{instant:true});}));pc.appendChild(pbox);
  var mc=card("⏱️ امتحان تجريبي");box.insertBefore(mc,pc.nextSibling);mc.appendChild(h("p",{text:t("الامتحان التجريبي بيتحسب بزمن تقريبي (دقيقة ونص للسؤال) من أسئلة السنين السابقة.")}));
  var mn=sel();[10,20,30].forEach(function(n){opt(mn,String(n),t("عدد الأسئلة")+": "+n);});var mb=h("div");mc.appendChild(mn);
  mc.appendChild(btn("ابدأ الامتحان التجريبي",function(){var n=Number(mn.value),a=shuffle(P).slice(0,n);if(!a.length)return;var t0=Date.now();runQuiz(mb,toItems(a),{minutes:a.length*1.5,onDone:function(c,tot){db.from("mock_results").insert({correct:c,total:tot,seconds:Math.round((Date.now()-t0)/1000)}).then(function(){});}});}));mc.appendChild(mb);
 });
 // 16) listening
 var lsc=card("🎧 تدريب سمع");box.appendChild(lsc);lsc.appendChild(h("p",{text:t("اسمع الكلمة واختار معناها")}));var lsb=h("div");
 lsc.appendChild(btn("ابدأ",function(){db.from("vocab_words").select("word,meaning").limit(300).then(function(r){var V=r.data||[];if(V.length<4){lsb.textContent=t("محتاج مفردات للصف.");return;}var a=shuffle(V).slice(0,8);var items=a.map(function(w){var wr=shuffle(V.filter(function(x){return x.meaning!==w.meaning;})).slice(0,3).map(function(x){return x.meaning;});var o=shuffle(wr.concat([w.meaning]));return{q:"🔊",opts:o,correct:o.indexOf(w.meaning),speakText:w.word};});runQuiz(lsb,items,{instant:true});});}));lsc.appendChild(lsb);
 // 4) tips
 var tc=card("💡 الأخطاء الشائعة في الدرس");box.appendChild(tc);var ts=sel(),tb=h("div");opt(ts,"",t("اختار درس"));C.lessons.forEach(function(l){opt(ts,l.id,l.title);});tc.appendChild(ts);tc.appendChild(tb);
 ts.addEventListener("change",function(){tb.textContent="";if(!ts.value)return;db.from("lesson_tips").select("body").eq("lesson_id",ts.value).order("created_at").then(function(r){var d=r.data||[];if(!d.length)tb.textContent=t("مفيش ملاحظات للدرس ده لسه.");d.forEach(function(x){tb.appendChild(h("p",{text:"• "+x.body}));});});});
 // 5) dictionary
 var dc=card("🔎 قاموس");box.appendChild(dc);var di=inp("اكتب كلمة إنجليزي"),dr=h("div"),dm=h("p"),sw=h("div"),cur=null;dc.appendChild(di);
 function loadSaved(){sw.textContent="";db.from("saved_words").select("id,word,meaning").order("created_at",{ascending:false}).limit(50).then(function(r){var d=r.data||[];if(d.length)sw.appendChild(h("strong",{text:t("كلماتي المحفوظة")}));d.forEach(function(x){var p=h("p",{text:x.word+" = "+x.meaning+" "});p.appendChild(btn("حذف",function(){db.from("saved_words").delete().eq("id",x.id).then(loadSaved);}));sw.appendChild(p);});});}
 dc.appendChild(btn("بحث",function(){var w=di.value.trim().toLowerCase().replace(/[%_]/g,"");dr.textContent="";dm.textContent="";cur=null;if(!w||w.length>60)return;
  db.from("vocab_words").select("word,meaning").ilike("word",w).limit(1).then(function(r){var v=(r.data||[])[0];if(v){cur={word:v.word,meaning:v.meaning};show();return;}
   fetch("https://api.dictionaryapi.dev/api/v2/entries/en/"+encodeURIComponent(w)).then(function(x){return x.ok?x.json():null;}).then(function(j){if(!j||!j[0]){dr.textContent=t("مش لاقي الكلمة");return;}var m=j[0].meanings&&j[0].meanings[0];var def=m&&m.definitions&&m.definitions[0]&&m.definitions[0].definition;cur={word:w,meaning:((m&&m.partOfSpeech)?"("+m.partOfSpeech+") ":"")+(def||"").slice(0,300)};show();}).catch(function(){dr.textContent=t("مش لاقي الكلمة");});});}));
 function show(){dr.textContent=cur.word+" = "+cur.meaning;dr.appendChild(btn("🔊",function(){speak(cur.word);}));dr.appendChild(btn("احفظ الكلمة",function(){db.from("saved_words").insert({word:cur.word.slice(0,80),meaning:cur.meaning.slice(0,400)}).then(function(r){r.error?msg(dm,r.error.message,1):(msg(dm,"تم الحفظ"),loadSaved());});}));}
 dc.appendChild(dr);dc.appendChild(dm);dc.appendChild(sw);loadSaved();
 // 6) read aloud
 var rc=card("🔊 اقرأ النص بصوت عالي");box.appendChild(rc);var rs=sel(),rt=ta("النص",3000),rv=h("div");rv.style.cssText="line-height:2;margin:6px 0";opt(rs,"",t("اختار درس"));C.lessons.forEach(function(l){if(l.content)opt(rs,l.id,l.title);});rc.appendChild(rs);rc.appendChild(rt);rc.appendChild(rv);
 rs.addEventListener("change",function(){var l=C.lessons.filter(function(x){return x.id===rs.value})[0];if(l)rt.value=(l.content||"").slice(0,3000);});
 rc.appendChild(btn("تشغيل",function(){if(!("speechSynthesis" in window)){rv.textContent=t("المتصفح مش بيدعم القراءة الصوتية");return;}var tx=rt.value.trim();if(!tx)return;rv.textContent="";var spans=[],re=/\S+/g,m;while((m=re.exec(tx))){var sp=h("span",{text:m[0]+" "});sp._s=m.index;sp._e=m.index+m[0].length;spans.push(sp);rv.appendChild(sp);}
  var u=new SpeechSynthesisUtterance(tx);u.lang="en-US";u.rate=0.85;u.onboundary=function(ev){spans.forEach(function(sp){var on=ev.charIndex>=sp._s&&ev.charIndex<sp._e;sp.style.background=on?"var(--brand-500)":"";sp.style.color=on?"#111":"";});};u.onend=function(){spans.forEach(function(sp){sp.style.background="";sp.style.color="";});};speechSynthesis.cancel();speechSynthesis.speak(u);}));
 rc.appendChild(btn("إيقاف",function(){try{speechSynthesis.cancel();}catch(e){}}));
 // 7) writing
 var wc=card("✍️ مشروع الكتابة الأسبوعي");box.appendChild(wc);var wp=h("p"),wi=ta("اكتب هنا بالإنجليزي",6000),wr=h("div"),wm=h("p");wc.appendChild(wp);wc.appendChild(wi);
 db.from("writing_prompts").select("prompt").order("created_at",{ascending:false}).limit(1).then(function(r){var d=(r.data||[])[0];if(d)wp.textContent=t("موضوع الأسبوع: ")+d.prompt;});
 function grammar(tx){var is=[],s=tx;var words=tx.trim().split(/\s+/).filter(Boolean);
  if(/(^|[.!?]\s+)[a-z]/.test(tx))is.push("جملة بتبدأ بحرف small. ابدأ الجملة بحرف كبير.");
  if(/\bi\b/.test(tx))is.push('كلمة "I" لازم تتكتب حرف كبير.');
  var rp=tx.match(/\b(\w+)\s+\1\b/i);if(rp)is.push('كلمة متكررة: "'+rp[1]+'".');
  if(/\b(he|she|it)\s+(go|have|do|don't|like|play|study|want|need)\b/i.test(tx))is.push("مع he/she/it الفعل بياخد s: goes, has, does, doesn't, likes.");
  if(/\b(I|you|we|they)\s+(goes|has|does|doesn't)\b/i.test(tx))is.push("مع I/you/we/they استخدم go, have, do, don't.");
  if(/\b(didn't|did not)\s+\w+(ed)\b/i.test(tx))is.push("بعد didn't استخدم الفعل في الشكل الأول (didn't go مش didn't went).");
  if(/\bmore\s+(better|easier|bigger|faster)\b/i.test(tx))is.push('"more better" غلط. قول better.');
  if(/\ba\s+[aeiou]\w+/i.test(tx))is.push('قبل الحرف المتحرك استخدم "an" (an apple).');
  if(/ {2,}/.test(tx))is.push("فيه مسافات زيادة.");
  if(words.length>3&&!/[.!?]\s*$/.test(tx.trim()))is.push("الجملة الأخيرة من غير علامة ترقيم.");
  return{issues:is,count:words.length};}
 wc.appendChild(btn("حلل",function(){var g=grammar(wi.value);wr.textContent="";wr.appendChild(h("p",{text:t("عدد الكلمات: ")+g.count}));if(!g.issues.length)wr.appendChild(h("p",{text:t("مفيش ملاحظات واضحة. شغل ممتاز!")}));g.issues.forEach(function(x){wr.appendChild(h("p",{text:"• "+x}));});}));
 wc.appendChild(btn("ابعت للمدرس",function(){var b=wi.value.trim();if(!b)return;var pr=wp.textContent?wp.textContent+"\n\n":"";db.from("writing_submissions").insert({body:(pr+b).slice(0,6000)}).then(function(r){r.error?msg(wm,r.error.message,1):msg(wm,"تم الإرسال");});}));wc.appendChild(wr);wc.appendChild(wm);
 // 8) room
 var oc=card("👥 غرفة المذاكرة");box.appendChild(oc);oc.appendChild(h("p",{text:t("غرفة لطلاب صفك بس، المدرس بيراقبها. الأسماء الأولى بس. ممنوع روابط وأرقام.")}));var ol=h("div"),oi=inp("اكتب رسالة قصيرة"),om=h("p");oi.maxLength=300;
 function loadR(){if(!document.body.contains(oc))return;db.rpc("room_feed").then(function(r){ol.textContent="";if(r.error){ol.textContent=r.error.message;return;}var d=r.data||[];if(!d.length)ol.textContent=t("مفيش رسائل لسه.");d.forEach(function(x){var p=h("p");p.appendChild(h("strong",{text:x.first_name+": "}));p.appendChild(document.createTextNode(x.body+" "));
  if(x.is_mine)p.appendChild(btn("احذف",function(){db.rpc("room_delete_mine",{p_id:x.id}).then(loadR);}));else p.appendChild(btn("بلّغ",function(){db.rpc("room_report",{p_id:x.id}).then(function(){msg(om,"تم التبليغ");});}));ol.appendChild(p);});});}
 oc.appendChild(oi);oc.appendChild(btn("إرسال",function(){var b=oi.value.trim();if(!b)return;db.rpc("room_post",{p_body:b}).then(function(r){if(r.error){msg(om,r.error.message,1);return;}oi.value="";loadR();});}));oc.appendChild(btn("تحديث",loadR));oc.appendChild(om);oc.appendChild(ol);loadR();
 /* كان بيقرأ غرفة المذاكرة كل 45 ثانية للأبد. الغرفة بتتحدّث بزرار «تحديث» وبعد الإرسال، ولما الطالب يرجع للتاب. */
 document.addEventListener("visibilitychange",function(){if(!document.hidden)loadR();});
 // 9) calendar
 var cc=card("📅 تقويمي");cc.id="x5-cal";box.appendChild(cc);var cl=h("div");cc.appendChild(cl);var ev=[];
 var now=new Date(),lim=new Date(now.getTime()+45*864e5);
 /* الأربع قراءات دي كانت بتتعمل من جديد مع كل إعادة بناء للكارت. بقى ليها كاش
    خمس دقايق على مستوى الصفحة، فبتتعمل مرة واحدة في الجلسة تقريبًا. */
 function x5CalData(){
  var c=window.__x5cal;
  if(c && Date.now()-c.t<300000) return Promise.resolve(c.data);
  return Promise.all([db.from("weekly_lesson_plan").select("lesson_id,week_start").gte("week_start",new Date(now.getTime()-7*864e5).toISOString().slice(0,10)).order("week_start").limit(60),db.from("exams").select("title,opens_at,closes_at,published").eq("published",true).limit(60),db.from("live_sessions").select("title,starts_at").eq("published",true).gte("starts_at",now.toISOString()).limit(30),db.from("assignments").select("title,due_at").eq("published",true).gte("due_at",now.toISOString()).limit(30)]).then(function(a){
   window.__x5cal={t:Date.now(), data:a};
   return a;
  });
 }
 x5CalData().then(function(a){
  var lt={};C.lessons.forEach(function(l){lt[l.id]=l.title;});
  (a[0].data||[]).forEach(function(x){ev.push({d:new Date(x.week_start+"T00:00:00"),allDay:true,tx:t("درس في الخطة: ")+(lt[x.lesson_id]||"")});});
  (a[1].data||[]).forEach(function(x){if(x.opens_at)ev.push({d:new Date(x.opens_at),tx:t("امتحان يفتح: ")+x.title});if(x.closes_at)ev.push({d:new Date(x.closes_at),tx:t("امتحان يقفل: ")+x.title});});
  (a[2].data||[]).forEach(function(x){ev.push({d:new Date(x.starts_at),tx:t("حصة: ")+x.title});});
  (a[3].data||[]).forEach(function(x){ev.push({d:new Date(x.due_at),tx:t("تسليم واجب: ")+x.title});});
  ev=ev.filter(function(e){return e.d>=new Date(now.getTime()-7*864e5)&&e.d<=lim;}).sort(function(x,y){return x.d-y.d;});
  if(!ev.length){cl.textContent=t("مفيش مواعيد قادمة.");return;}
  ev.forEach(function(e){cl.appendChild(h("p",{text:"📌 "+e.d.toLocaleDateString(lang()==="en"?"en-GB":"ar-EG-u-nu-latn")+(e.allDay?"":" "+e.d.toLocaleTimeString(lang()==="en"?"en-GB":"ar-EG-u-nu-latn",{hour:"2-digit",minute:"2-digit"}))+" — "+e.tx}));});
  cc.appendChild(btn("تنزيل ملف التقويم (.ics)",function(){function z(n){return("0"+n).slice(-2);}function ds(d){return d.getUTCFullYear()+z(d.getUTCMonth()+1)+z(d.getUTCDate())+"T"+z(d.getUTCHours())+z(d.getUTCMinutes())+"00Z";}
   var L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Englirise//AR"];ev.forEach(function(e,i){L.push("BEGIN:VEVENT","UID:eng-"+i+"-"+e.d.getTime()+"@englirise","DTSTAMP:"+ds(new Date()));if(e.allDay)L.push("DTSTART;VALUE=DATE:"+e.d.getFullYear()+z(e.d.getMonth()+1)+z(e.d.getDate()));else L.push("DTSTART:"+ds(e.d));L.push("SUMMARY:"+e.tx.replace(/[\r\n,;]/g," "),"END:VEVENT");});L.push("END:VCALENDAR");
   var bl=new Blob([L.join("\r\n")],{type:"text/calendar"});var a2=h("a",{href:URL.createObjectURL(bl),download:"englirise.ics"});document.body.appendChild(a2);a2.click();a2.remove();}));
 });
 // 10) parent report
 var qc=card("👨‍👩‍👦 تقرير ولي الأمر");box.appendChild(qc);var wk=new Date(now.getTime()-7*864e5);
 var wl=C.prog.filter(function(x){return new Date(x.completed_at)>=wk;}).length,we=C.exams.filter(function(x){return new Date(x.created_at)>=wk;}),wm2=C.study.filter(function(x){return new Date(x.created_at)>=wk;}).reduce(function(s,x){return s+x.minutes;},0);
 var rep=(lang()==="en"?"Weekly report for ":"تقرير أسبوعي لـ ")+(name.split(" ")[0]||"")+"\n"+(lang()==="en"?"Lessons completed: ":"دروس مكتملة: ")+wl+"\n"+(lang()==="en"?"Exams: ":"امتحانات: ")+we.length+(we.length?" ("+we.map(function(x){return pct(x)+"%";}).join(", ")+")":"")+"\n"+(lang()==="en"?"Study minutes: ":"دقائق مذاكرة: ")+wm2+"\n"+(lang()==="en"?"Total lessons done: ":"إجمالي الدروس: ")+C.lessons.length;
 qc.appendChild(h("pre",{text:rep}));var qm=h("p");qc.appendChild(btn("نسخ التقرير",function(){try{navigator.clipboard.writeText(rep).then(function(){msg(qm,"تم النسخ");});}catch(e){}}));qc.appendChild(qm);
 db.from("parent_links").select("token,active").eq("user_id",uid).eq("active",true).limit(1).then(function(r){var d=(r.data||[])[0];if(d){var a=h("a",{href:"parent.html?t="+d.token,text:t("رابط ولي الأمر (للقراءة فقط)")});a.style.color="var(--brand-500)";qc.appendChild(a);}else qc.appendChild(h("p",{text:t("مفيش رابط متفعل. المدرس بيفعله.")}));});
 // 11) next lesson
 var nc=card("🧭 الدرس اللي بعده ليك");box.appendChild(nc);var nl=h("div");nc.appendChild(nl);
 db.rpc("my_exam_mistakes").then(function(r){var wrong={};(r.data||[]).forEach(function(x){if(x.lesson_id)wrong[x.lesson_id]=(wrong[x.lesson_id]||0)+1;});var dn={};C.prog.forEach(function(x){dn[x.lesson_id]=1;});
  var rest=C.lessons.filter(function(l){return !dn[l.id];}).sort(function(a,b){return(wrong[b.id]||0)-(wrong[a.id]||0)||(a.unit||99)-(b.unit||99);}).slice(0,3);
  if(!rest.length){nl.textContent=t("خلصت كل الدروس المتاحة 👏");return;}
  rest.forEach(function(l){var p=h("p");var a=h("a",{href:"course.html#l-"+l.id,text:l.title});a.style.color="var(--brand-500)";p.appendChild(a);if(wrong[l.id])p.appendChild(document.createTextNode(" ("+t("غلطات فيه: ")+wrong[l.id]+")"));nl.appendChild(p);});});
 // 12) my flashcards
 var fc=card("🃏 بطاقاتي");box.appendChild(fc);var ff=inp("الوجه الأمامي"),fb=inp("الوجه الخلفي"),fl=sel(),fm=h("p"),fr=h("div");opt(fl,"",t("اربطها بدرس (اختياري)"));C.lessons.forEach(function(l){opt(fl,l.id,l.title);});ff.maxLength=200;fb.maxLength=400;fc.appendChild(ff);fc.appendChild(fb);fc.appendChild(fl);
 fc.appendChild(btn("إضافة",function(){if(!ff.value.trim()||!fb.value.trim())return;var o={front:ff.value.trim(),back:fb.value.trim()};if(fl.value)o.lesson_id=fl.value;db.from("my_cards").insert(o).then(function(r){if(r.error)msg(fm,r.error.message,1);else{ff.value="";fb.value="";msg(fm,"تم الحفظ");}});}));
 fc.appendChild(btn("مراجعة النهارده",function(){fr.textContent="";var td=new Date().toISOString().slice(0,10);db.from("my_cards").select("id,front,back,box").lte("due_on",td).limit(30).then(function(r){var d=shuffle(r.data||[]),i=0;
  function nx(){fr.textContent="";if(i>=d.length){fr.textContent=t("مفيش بطاقات مستحقة النهارده 🎉");return;}var c=d[i],open=false;var f=h("div",{text:c.front});f.style.cssText="padding:14px;background:var(--navy-800);border-radius:10px;cursor:pointer;margin:6px 0";f.addEventListener("click",function(){if(open)return;open=true;f.textContent=c.front+" = "+c.back;var days=[1,2,4,8,16];
   fr.appendChild(btn("عرفتها",function(){var b=Math.min(5,c.box+1);db.from("my_cards").update({box:b,due_on:new Date(Date.now()+days[b-1]*864e5).toISOString().slice(0,10)}).eq("id",c.id).then(function(){i++;nx();});}));fr.appendChild(btn("لسه",function(){db.from("my_cards").update({box:1,due_on:new Date(Date.now()+864e5).toISOString().slice(0,10)}).eq("id",c.id).then(function(){i++;nx();});}));});
   fr.appendChild(h("small",{text:(i+1)+"/"+d.length+" — "+t("اضغط لتشوف")}));fr.appendChild(f);}
  nx();});}));fc.appendChild(fm);fc.appendChild(fr);
 // 13+14) unit review and print
 var uc=card("📝 مراجعة الوحدة في صفحة");box.appendChild(uc);var us2=sel(),ub=h("div");opt(us2,"",t("اختار وحدة"));for(var k=1;k<=6;k++)opt(us2,String(k),t("وحدة ")+k);uc.appendChild(us2);uc.appendChild(ub);
 var unitData=null;
 us2.addEventListener("change",function(){ub.textContent="";unitData=null;if(!us2.value)return;var un=Number(us2.value),ls=C.lessons.filter(function(l){return l.unit===un;});
  Promise.all([db.from("vocab_words").select("word,meaning").eq("unit",un).limit(200),ls.length?db.from("lesson_tips").select("lesson_id,body").in("lesson_id",ls.map(function(l){return l.id;})):Promise.resolve({data:[]})]).then(function(a){
   var V=a[0].data||[],T=a[1].data||[];unitData={ls:ls,V:V,T:T,un:un};
   ub.appendChild(h("strong",{text:t("الدروس")}));ls.forEach(function(l){ub.appendChild(h("p",{text:"• "+l.title}));});
   ub.appendChild(h("strong",{text:t("المفردات")}));V.forEach(function(w){ub.appendChild(h("div",{text:w.word+" = "+w.meaning}));});
   if(T.length){ub.appendChild(h("strong",{text:t("ملاحظات")}));T.forEach(function(x){ub.appendChild(h("p",{text:"💡 "+x.body}));});}
   ub.appendChild(btn("طباعة / حفظ PDF",function(){printWin("Unit "+un,function(P){P("Englirise — "+t("وحدة ")+un,"h1");P(t("الدروس"),"h2");ls.forEach(function(l){P(l.title,"h3");if(l.content){var e=P(l.content.slice(0,3000),"pre");}});P(t("المفردات"),"h2");V.forEach(function(w){P(w.word+" = "+w.meaning);});if(T.length){P(t("ملاحظات"),"h2");T.forEach(function(x){P("• "+x.body);});}});}));});});
 // 15) chart
 var gc=card("📈 تطوري على مدار الشهور");box.appendChild(gc);
 Promise.resolve(db.from("mock_results").select("correct,total,created_at").limit(500)).then(function(r){var all=C.exams.map(function(x){return{p:pct(x),d:x.created_at};}).concat((r.data||[]).map(function(x){return{p:x.total?Math.round(x.correct*100/x.total):0,d:x.created_at};}));var by={};all.forEach(function(x){var k=x.d.slice(0,7);(by[k]=by[k]||[]).push(x.p);});var ks=Object.keys(by).sort();
  if(ks.length<1){gc.appendChild(h("p",{text:t("مفيش بيانات كفاية لسه.")}));return;}var W=300,H=140,ns="http://www.w3.org/2000/svg";var svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 "+W+" "+(H+24));svg.style.cssText="width:100%;max-width:420px;background:#0f1c2b;border-radius:10px";
  var pts=ks.map(function(k,i){var v=Math.round(by[k].reduce(function(s,x){return s+x;},0)/by[k].length);return{k:k,v:v,x:ks.length===1?W/2:20+i*(W-40)/(ks.length-1),y:10+(100-v)*(H-20)/100};});
  var pl=document.createElementNS(ns,"polyline");pl.setAttribute("points",pts.map(function(p){return p.x+","+p.y;}).join(" "));pl.setAttribute("fill","none");pl.setAttribute("stroke","var(--brand-500)");pl.setAttribute("stroke-width","3");svg.appendChild(pl);
  pts.forEach(function(p){var c=document.createElementNS(ns,"circle");c.setAttribute("cx",p.x);c.setAttribute("cy",p.y);c.setAttribute("r","4");c.setAttribute("fill","#4dd0e1");svg.appendChild(c);var tx=document.createElementNS(ns,"text");tx.setAttribute("x",p.x);tx.setAttribute("y",H+12);tx.setAttribute("fill","#8aa");tx.setAttribute("font-size","9");tx.setAttribute("text-anchor","middle");tx.textContent=p.k.slice(2)+" · "+p.v+"%";svg.appendChild(tx);});
  gc.appendChild(h("p",{text:t("متوسط الدرجات %")}));gc.appendChild(svg);});
 // 19) certificates
 var ec=card("🏅 شهادات الوحدات");box.appendChild(ec);var dn2={};C.prog.forEach(function(x){dn2[x.lesson_id]=1;});var got=0;
 for(var un2=1;un2<=6;un2++){(function(un){var ls=C.lessons.filter(function(l){return l.unit===un;});if(!ls.length||!ls.every(function(l){return dn2[l.id];}))return;got++;var p=h("p",{text:"🏅 "+t("وحدة ")+un+" — "+t("ختمت الوحدة")+" "});p.appendChild(btn("شهادة",function(){printWin("Certificate",function(P,d){var c=d.createElement("div");c.className="cert";d.body.appendChild(c);function Q(tx,tg){var e=d.createElement(tg);e.textContent=tx;c.appendChild(e);}Q("Englirise","h1");Q("Certificate of Completion","h2");Q((name||"Student"),"h1");Q("has completed Unit "+un+" ("+(GL[grade]?"Grade level: "+({grade10:"Secondary 1",grade11:"Secondary 2",grade12:"Secondary 3"})[grade]:"")+")","p");Q(new Date().toLocaleDateString("en-GB"),"p");Q("Teacher: Kareem Farrag","p");});}));ec.appendChild(p);})(un2);}
 if(!got)ec.appendChild(h("p",{text:t("كمّل دروس الوحدة عشان تاخد شهادتها.")}));
 // 20) monthly board
 var bc=card("🏆 متصدرين الشهر");box.appendChild(bc);var bl=h("div");bc.appendChild(bl);
 db.rpc("monthly_board").then(function(r){var d=r.data||[];if(r.error){bl.textContent=r.error.message;return;}if(!d.length){bl.textContent=t("مفيش نقاط الشهر ده لسه.");}var med=["🥇","🥈","🥉"],ti=["اللقب: بطل الشهر","اللقب: وصيف الشهر","اللقب: المركز الثالث"];d.forEach(function(x,i){var p=h("p",{text:(med[i]||x.rnk+".")+" "+x.first_name+" — "+x.points+(i<3?" · "+t(ti[i]):"")+(x.is_me?" ⬅":"")});if(x.is_me)p.style.fontWeight="bold";bl.appendChild(p);});bc.appendChild(h("small",{text:t("الجوايز رمزية (ألقاب وشارات) وبتتصفر أول كل شهر.")}));});
 // 17) tickets
 var kc=card("🎫 تذاكر الدعم");box.appendChild(kc);kc.appendChild(h("small",{text:t("التذاكر بين الطالب والمدرس بس.")}));var ks=inp("موضوع التذكرة"),kb=ta("اكتب مشكلتك أو سؤالك",2000),km=h("p"),kl=h("div");ks.maxLength=120;kc.appendChild(ks);kc.appendChild(kb);
 function loadK(){kl.textContent="";db.from("tickets").select("id,subject,status,created_at").order("created_at",{ascending:false}).limit(30).then(function(r){var d=r.data||[];if(!d.length)kl.textContent=t("مفيش تذاكر.");d.forEach(function(x){var w=h("div");w.setAttribute("data-tid",x.id);w.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";var hd=h("p",{text:(x.status==="open"?"🟢 ":"✅ ")+x.subject+" — "+t(x.status==="open"?"مفتوحة":"اتحلت")});hd.style.cursor="pointer";var th=h("div");w.appendChild(hd);w.appendChild(th);var o=false;
   hd.addEventListener("click",function(){o=!o;th.textContent="";if(!o)return;if(window.__egMarkTicketRead)window.__egMarkTicketRead(x.id);db.from("ticket_messages").select("sender,body,created_at").eq("ticket_id",x.id).order("created_at").then(function(m){(m.data||[]).forEach(function(y){th.appendChild(h("p",{text:(y.sender==="teacher"?t("المدرس"):t("أنا"))+": "+(window.__egCleanBody?window.__egCleanBody(y.body):String(y.body||"").replace(/#L:[0-9a-f-]{36}\s*/gi,"").trim())}));});
    if(x.status==="open"){var ri=ta("رد",2000);var rm=h("p");th.appendChild(ri);th.appendChild(btn("رد",function(){if(!ri.value.trim())return;db.from("ticket_messages").insert({ticket_id:x.id,sender:"student",body:ri.value.trim()}).then(function(z){z.error?msg(rm,z.error.message,1):(o=false,hd.click());});}));th.appendChild(rm);}});});
   kl.appendChild(w);});});}
 kc.appendChild(btn("افتح تذكرة",function(){var s=ks.value.trim(),b=kb.value.trim();if(!s||!b)return;db.from("tickets").insert({subject:s}).select("id").single().then(function(r){if(r.error){msg(km,r.error.message,1);return;}db.from("ticket_messages").insert({ticket_id:r.data.id,sender:"student",body:b}).then(function(z){if(z.error){msg(km,z.error.message,1);return;}ks.value="";kb.value="";msg(km,"تم الإرسال");loadK();});});}));kc.appendChild(km);kc.appendChild(kl);loadK();
 }
}
})();
