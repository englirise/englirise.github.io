(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph){var i=h("input",{placeholder:ph,type:"text",dir:"ltr"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function ta(ph,max){var i=h("textarea",{placeholder:ph,maxlength:String(max)});i.style.cssText="width:100%;min-height:90px;border-radius:8px;padding:8px;margin:4px 0";return i;}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function speak(t){try{speechSynthesis.cancel();var u=new SpeechSynthesisUtterance(t);u.lang="en-US";u.rate=.9;speechSynthesis.speak(u);}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function gradeCard(host){
 if(!window.EnglirisePerm)return;
 if(host.getAttribute("data-grade-card")==="1")return;
 if(!window.EnglirisePerm.role()||window.EnglirisePerm.role()==="student"){
  /* load() resolves with its internal state, not the permissions object, so P.can
     was never a function and this threw on every card. Re-check through the public
     API, and only once the role is known: recursing while the role is still
     "student" was an endless chain of promise hops. */
  window.EnglirisePerm.load().then(function(){var r=window.EnglirisePerm.role();if(r&&r!=="student"&&window.EnglirisePerm.can("homework"))gradeCard(host);});
  return;
 }
 if(!window.EnglirisePerm.can("homework"))return;
 host.setAttribute("data-grade-card","1");
  var ac=card("🧑‍🏫 تصحيح الواجبات");host.appendChild(ac);
  var info=h("p");info.style.opacity=".75";info.textContent="آخر 20 تسليم، والأقدم بيظهر لما تضغط تحميل المزيد.";ac.appendChild(info);
  var al=h("div");ac.appendChild(al);var mo=h("div");ac.appendChild(mo);
  var off=0,tot=null;
  function row(x){
   var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";
   d.appendChild(h("b",{text:x.first_name+" — "+x.assignment_title+(x.score!=null?" ✅":" ⏳")}));
   var p=h("p",{text:(x.answer_text||"")+(x.has_file?" [ملف مرفق: يراجعه المدرس]":"")});
   p.style.whiteSpace="pre-wrap";d.appendChild(p);
   var sc=inp("الدرجة من 100");sc.setAttribute("dir","rtl");sc.value=x.score!=null?x.score:"";
   var fb=ta("تعليق",2000);fb.value=x.feedback||"";
   var m=h("span");
   d.appendChild(sc);d.appendChild(fb);
   d.appendChild(btn("حفظ",function(){
    db.rpc("assistant_grade",{p_id:x.id,p_score:Number(sc.value),p_feedback:fb.value}).then(function(z){
     if(z.error){msg(m,z.error.message,1);return;}
     msg(m,"تم");d.querySelector("b").textContent=x.first_name+" — "+x.assignment_title+" ✅";
    });
   }));
   d.appendChild(m);al.appendChild(d);
  }
  function la(){
   mo.textContent="جاري التحميل...";
   db.rpc("assistant_submissions",{p_limit:20,p_offset:off}).then(function(q){
    mo.textContent="";
    if(q.error){mo.textContent=q.error.message;return;}
    var rows=q.data||[];
    if(!rows.length){if(!off)al.textContent="مفيش تسليمات لسه.";return;}
    tot=rows[0].total_count;
    rows.forEach(row);
    off+=rows.length;
    if(tot&&off<tot)mo.appendChild(btn("تحميل المزيد ("+off+" من "+tot+")",la));
    else if(tot)mo.appendChild(h("p",{text:"دي كل التسليمات ("+tot+")."}));
   });
  }
  la();
 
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
  var box=document.getElementById("extras2-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode==="none")return;
  /* كريم (24 ديسمبر): الكروت الشخصية مكانها ملف الطالب بس — مش صفحة الكورس
     ولا صفحة الشهر، ولا جوّا تاب «أدواتي». */
  if(/course\.html$|month\.html$/.test(location.pathname)) return;
  box=h("div");box.id="extras2-box";box.setAttribute("data-mode",mode);
  if(mode==="admin"){ap.appendChild(box);adminUI(box);return;}
  /* في صفحة الكورس: الطالب اللي مش مشترك ميشوفش كروت شخصية (نقاط/مستوى/استبدال).
     ولما يبقى مشترك، الصندوق بيتحوّل لتاب «أدواتي» بدل ما يقع في واجهة الكورس. */
  var onCoursePage=/course\.html$/.test(location.pathname);
  function mount(){
    if(onCoursePage) box.className="card";
    anchor.parentNode.insertBefore(box,anchor);
    studentUI(box);
  }
  if(/course\.html$|month\.html$/.test(location.pathname)){
    try{
      db.rpc("is_subscriber").then(function(r){
        if(r&&!r.error&&r.data!==true) return;
        mount();
      }, mount);
    }catch(e){ mount(); }
    return;
  }
  mount();
 });
}
if (window.engOnChange) window.engOnChange(start); else start();
function studentUI(box){
 var anchor=document.getElementById("my-courses");if(!anchor||!anchor.parentNode)return;
 // XP
 var xc=card("⭐ نقاطك ومستواك");box.appendChild(xc);
 Promise.all([db.from("lesson_progress").select("lesson_id"),db.from("exam_results").select("score,total"),db.from("study_sessions").select("minutes"),db.rpc("my_bonus"),db.from("lesson_dictation_results").select("lesson_id,pct").gte("pct",60)]).then(function(a){
  var L=(a[0].data||[]).length,E=a[1].data||[],S=a[2].data||[];var D={};((a[4]&&!a[4].error&&a[4].data)||[]).forEach(function(d){D[d.lesson_id]=1;});var Dn=Object.keys(D).length;var xp=L*10+E.length*20+E.reduce(function(s,e){return s+(e.total?Math.round(e.score*30/e.total):0);},0)+S.reduce(function(s,x){return s+Math.floor(x.minutes/5);},0)+Dn*5+((a[3]&&a[3].data)||0);
  var lv=Math.floor(Math.sqrt(xp/50))+1,nxt=50*lv*lv;
  xc.appendChild(h("p",{text:"المستوى "+lv+" — "+xp+" نقطة خبرة (المستوى التالي عند "+nxt+")"}));
  var b=h("div");b.style.cssText="background:var(--navy-800);border-radius:8px;height:12px";var f=h("div");var prev=50*(lv-1)*(lv-1);f.style.cssText="background:var(--brand-500);height:12px;border-radius:8px;width:"+Math.min(100,Math.round((xp-prev)*100/(nxt-prev)))+"%";b.appendChild(f);xc.appendChild(b);
  xc.appendChild(h("p",{text:"10 نقاط خبرة للدرس، 20 للامتحان + حتى 30 حسب الدرجة، 5 لإملاء الدرس اللي تنجح فيه، ونقطة لكل 5 دقائق مذاكرة بتتسجل لوحدها وانت فاتح الدرس (مفيش حاجة تدوس عليها)، وبونص مهمة الصف. نقاط الخبرة دي للمستوى بس؛ نقاط الاستبدال في بطاقة «استبدل نقاطك» تحت."}));});
 // vocab tools
 var vc=card("🔊 مفردات: نطق وألعاب");box.appendChild(vc);var out=h("div");vc.appendChild(out);
 var words=null;
 function getWords(){return words?Promise.resolve(words):db.from("vocab_words").select("id,word,meaning,example").limit(300).then(function(r){words=r.data||[];return words;});}
 function modes(){out.textContent="";[["🔊 نطق","say"],["🎧 إملاء","dict"],["🔗 توصيل","match"],["✍️ تهجئة","spell"]].forEach(function(m){out.appendChild(btn(m[0],function(){run(m[1]);}));});}
 var area=h("div");vc.appendChild(area);modes();
 function run(m){area.textContent="جاري التحميل...";getWords().then(function(w){area.textContent="";if(w.length<4){area.textContent="لا توجد مفردات كفاية.";return;}
  if(m==="say"){shuffle(w).slice(0,15).forEach(function(x){var r=h("div");r.style.margin="6px 0";r.appendChild(btn("🔊",function(){speak(x.word);}));r.appendChild(h("span",{text:x.word+" = "+x.meaning}));area.appendChild(r);});}
  if(m==="dict"||m==="spell"){var ws=m==="dict"?w.filter(function(x){return x.example;}):w;if(!ws.length){area.textContent="لا توجد جمل أمثلة.";return;}
   var sc=0,n=0,cur;var info=h("p");var i=inp("اكتب هنا");var fb=h("p");
   function nextQ(){cur=ws[Math.floor(Math.random()*ws.length)];i.value="";fb.textContent="";info.textContent=m==="dict"?"اسمع الجملة واكتبها":"اسمع الكلمة واكتبها (المعنى: "+cur.meaning+")";speak(m==="dict"?cur.example:cur.word);}
   area.appendChild(info);area.appendChild(btn("🔊 أعد",function(){speak(m==="dict"?cur.example:cur.word);}));area.appendChild(i);
   area.appendChild(btn("تحقق",function(){var a=i.value.trim().toLowerCase().replace(/[^a-z0-9' ]/g,""),c=(m==="dict"?cur.example:cur.word).toLowerCase().replace(/[^a-z0-9' ]/g,"").trim();n++;if(a===c){sc++;msg(fb,"✅ صح! ("+sc+"/"+n+")");}else msg(fb,"❌ الصح: "+(m==="dict"?cur.example:cur.word)+" ("+sc+"/"+n+")",1);}));
   area.appendChild(btn("التالي",nextQ));area.appendChild(fb);nextQ();}
  if(m==="match"){var set=shuffle(w).slice(0,5),sel=null,done=0;var l=h("div"),r=h("div");l.style.cssText=r.style.cssText="display:inline-block;vertical-align:top;width:48%";var st=h("p");
   shuffle(set).forEach(function(x){var b=btn(x.word,function(){sel=x;b.style.outline="2px solid var(--brand-500)";});b.setAttribute("dir","ltr");l.appendChild(b);l.appendChild(h("br"));});
   shuffle(set).forEach(function(x){var b=btn(x.meaning,function(){if(!sel)return;if(sel.id===x.id){b.disabled=true;b.style.opacity=.4;[].slice.call(l.children).forEach(function(c){if(c.textContent===sel.word){c.disabled=true;c.style.opacity=.4;}});done++;msg(st,done===5?"🎉 ممتاز! خلصت":"✅ صح",0);}else msg(st,"❌ جرب تاني",1);sel=null;[].slice.call(l.children).forEach(function(c){c.style.outline="";});});r.appendChild(b);r.appendChild(h("br"));});
   area.appendChild(l);area.appendChild(r);area.appendChild(st);}
  area.appendChild(btn("رجوع",function(){area.textContent="";}));});}
 // study plan
 var pc=card("📅 خطة مذاكرتي");box.appendChild(pc);var di=h("input",{type:"date"});di.style.cssText="padding:8px;border-radius:8px";di.value=localStorage.getItem("exam_date")||"";var po=h("div");
 pc.appendChild(h("p",{text:"اختار تاريخ امتحانك:"}));pc.appendChild(di);pc.appendChild(po);
 function plan(){po.textContent="";if(!di.value)return;localStorage.setItem("exam_date",di.value);var days=Math.ceil((Date.parse(di.value)-Date.now())/864e5);if(days<1){po.appendChild(h("p",{text:"التاريخ فات أو النهاردة. اختار تاريخ جديد."}));return;}
  Promise.all([db.from("lessons").select("id"),db.from("lesson_progress").select("lesson_id"),db.from("mistake_notebook").select("id").eq("reviewed",false)]).then(function(a){
   var total=(a[0].data||[]).length,done=(a[1].data||[]).length,rem=Math.max(0,total-done),mis=(a[2].data||[]).length;var per=Math.ceil(rem/days);
   po.appendChild(h("p",{text:"باقي "+days+" يوم. دروس متبقية: "+rem+" من "+total+" ← "+per+" درس في اليوم تقريباً."}));
   po.appendChild(h("p",{text:mis?"راجع "+Math.min(mis,10)+" سؤال من دفتر الأخطاء يومياً (عندك "+mis+")":"دفتر الأخطاء فاضي، كمل تمارين."}));
   po.appendChild(h("p",{text:days<=7?"الأسبوع الأخير: امتحانات تجريبية بوقت + مراجعة المفردات.":"خصص 20-30 دقيقة يومياً + امتحان تجريبي كل أسبوع."}));});}
 di.addEventListener("change",plan);plan();
 // writing room
 var wc=card("✍️ غرفة الكتابة");box.appendChild(wc);var wt=ta("اكتب فقرة بالإنجليزي...",6000);var wm=h("p");var wl=h("div");
 wc.appendChild(wt);wc.appendChild(btn("إرسال للمدرس",function(){var b=wt.value.trim();if(!b)return;db.auth.getUser().then(function(u){db.from("writing_submissions").insert({user_id:u.data.user.id,body:b}).then(function(r){if(r.error)return msg(wm,r.error.message,1);wt.value="";msg(wm,"تم الإرسال، هتلاقي التصحيح هنا");lw();});});}));wc.appendChild(wm);wc.appendChild(wl);
 function lw(){wl.textContent="";db.from("writing_submissions").select("body,feedback,created_at").order("created_at",{ascending:false}).limit(5).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";var p=h("p",{text:x.body.slice(0,300)});p.setAttribute("dir","ltr");d.appendChild(p);d.appendChild(h("p",{text:x.feedback?"💬 "+x.feedback:"⏳ في انتظار التصحيح"}));wl.appendChild(d);});});}lw();
 // suggestions
 var sg=card("💡 صندوق الاقتراحات والشكاوى");box.appendChild(sg);var sk=h("select");[["suggestion","اقتراح"],["complaint","شكوى"]].forEach(function(o){sk.appendChild(h("option",{value:o[0],text:o[1]}));});sk.style.cssText="padding:8px;border-radius:8px";var st=ta("اكتب هنا...",2000);var sm=h("p");
 sg.appendChild(sk);sg.appendChild(st);sg.appendChild(btn("إرسال",function(){var b=st.value.trim();if(!b)return;db.auth.getUser().then(function(u){db.from("suggestions").insert({user_id:u.data.user.id,kind:sk.value,body:b}).then(function(r){r.error?msg(sm,r.error.message,1):(st.value="",msg(sm,"وصلت للمدرس، شكراً"));});});}));sg.appendChild(sm);
 var cc=card("🔑 كود تفعيل كورس");box.appendChild(cc);var ci=inp("اكتب الكود");ci.style.textTransform="uppercase";var cm=h("p");var cl=h("div");
 cc.appendChild(ci);cc.appendChild(btn("تفعيل",function(){var c=ci.value.trim();if(!c)return;db.rpc("redeem_course_code",{p_code:c}).then(function(r){if(r.error)return msg(cm,"الكود غير صحيح أو مستخدم",1);ci.value="";msg(cm,"تم تفعيل الكورس");lc();});}));cc.appendChild(cm);cc.appendChild(cl);
 function lc(){cl.textContent="";db.from("course_access").select("course_id").then(function(r){var ids=(r.data||[]).map(function(x){return x.course_id;});if(!ids.length)return;db.from("courses").select("id,title").in("id",ids).then(function(c){(c.data||[]).forEach(function(x){var a=h("a",{href:"course.html#c-"+x.id,text:"📚 "+x.title});a.style.display="block";a.style.margin="6px 0";cl.appendChild(a);});});});}lc();
 gradeCard(box);
}
function adminUI(ap){
 var wrap=h("div");ap.appendChild(wrap);var names={};
 db.from("profiles").select("id,full_name").limit(500).then(function(r){(r.data||[]).forEach(function(p){names[p.id]=p.full_name||p.id.slice(0,8);});});
 var wc=card("✍️ تصحيح غرفة الكتابة");wrap.appendChild(wc);var wl=h("div");wc.appendChild(wl);
 function lw(){wl.textContent="";db.from("writing_submissions").select("id,user_id,body,feedback,created_at").order("created_at",{ascending:false}).limit(20).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";d.appendChild(h("b",{text:(names[x.user_id]||"طالب")+(x.feedback?" ✅":" ⏳")}));var p=h("p",{text:x.body});p.setAttribute("dir","ltr");p.style.whiteSpace="pre-wrap";d.appendChild(p);var f=ta("التصحيح والتعليق",4000);f.value=x.feedback||"";d.appendChild(f);d.appendChild(btn("حفظ التصحيح",function(){db.from("writing_submissions").update({feedback:f.value.trim()||null,feedback_at:new Date().toISOString()}).eq("id",x.id).then(function(q){q.error?alert(q.error.message):lw();});}));wl.appendChild(d);});});}
 lw();
 var sc=card("💡 الاقتراحات والشكاوى");wrap.appendChild(sc);var sl=h("div");sc.appendChild(sl);
 function ls(){sl.textContent="";db.from("suggestions").select("id,user_id,kind,body,created_at").order("created_at",{ascending:false}).limit(30).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0";var p=h("p",{text:(x.kind==="complaint"?"⚠️ شكوى — ":"💡 اقتراح — ")+(names[x.user_id]||"طالب")+": "+x.body});p.style.whiteSpace="pre-wrap";d.appendChild(p);d.appendChild(btn("حذف",function(){if(confirm("حذف؟"))db.from("suggestions").delete().eq("id",x.id).then(ls);}));sl.appendChild(d);});if(!(r.data||[]).length)sl.textContent="لا يوجد.";});}
 ls();
 var rc=card("⭐ تقييمات الدروس");wrap.appendChild(rc);
 Promise.all([db.from("lesson_ratings").select("lesson_id,stars"),db.from("lessons").select("id,title")]).then(function(a){var s={};(a[0].data||[]).forEach(function(x){(s[x.lesson_id]=s[x.lesson_id]||[]).push(x.stars);});var t={};(a[1].data||[]).forEach(function(l){t[l.id]=l.title;});var rows=Object.keys(s).map(function(k){return{t:t[k]||k,n:s[k].length,a:s[k].reduce(function(p,c){return p+c;},0)/s[k].length};}).sort(function(x,y){return y.a-x.a;});if(!rows.length)rc.appendChild(h("p",{text:"لا توجد تقييمات بعد."}));rows.slice(0,15).forEach(function(x){rc.appendChild(h("p",{text:x.a.toFixed(1)+"★ ("+x.n+") — "+x.t}));});});
 var kc=card("🔑 أكواد تفعيل الكورسات");wrap.appendChild(kc);var ks=h("select");ks.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";var ksd=h("select");ksd.style.cssText="width:100%;padding:8px;border-radius:8px;margin:4px 0";ksd.appendChild(h("option",{value:"",text:"أي طالب"}));var km=h("p");var kl=h("div");var kq=h("label");var kcb=h("input",{type:"checkbox"});kq.appendChild(kcb);kq.appendChild(document.createTextNode(" الكورس يحتاج كود (يختفي عن الطلاب بدون كود)"));
 db.from("courses").select("id,title,requires_code").order("title").then(function(r){(r.data||[]).forEach(function(c){var o=h("option",{value:c.id,text:c.title+(c.requires_code?" 🔒":"")});o.setAttribute("data-rq",c.requires_code?"1":"");ks.appendChild(o);});sync();});
 function sync(){var o=ks.options[ks.selectedIndex];kcb.checked=!!(o&&o.getAttribute("data-rq"));}
 ks.addEventListener("change",sync);
 kcb.addEventListener("change",function(){if(!ks.value)return;db.from("courses").update({requires_code:kcb.checked}).eq("id",ks.value).then(function(r){r.error?msg(km,r.error.message,1):(ks.options[ks.selectedIndex].setAttribute("data-rq",kcb.checked?"1":""),msg(km,kcb.checked?"الكورس بقى بكود فقط":"الكورس بقى متاح حسب الصف"));});});
 setTimeout(function(){Object.keys(names).forEach(function(id){ksd.appendChild(h("option",{value:id,text:names[id]}));});},2500);
 kc.appendChild(ks);kc.appendChild(kq);kc.appendChild(ksd);
 kc.appendChild(btn("إنشاء كود",function(){if(!ks.value)return;var a=new Uint8Array(8);crypto.getRandomValues(a);var code=Array.prototype.map.call(a,function(x){return"ABCDEFGHJKMNPQRSTUVWXYZ23456789"[x%31];}).join("");db.from("course_codes").insert({code:code,course_id:ks.value,student_id:ksd.value||null}).then(function(r){r.error?msg(km,r.error.message,1):(msg(km,"الكود: "+code+" (ابعته بنفسك)"),lk());});}));kc.appendChild(km);kc.appendChild(kl);
 function lk(){kl.textContent="";db.from("course_codes").select("code,course_id,student_id,redeemed_by").order("created_at",{ascending:false}).limit(20).then(function(r){(r.data||[]).forEach(function(x){var d=h("div");d.style.cssText="margin:4px 0;font-size:.9rem";d.appendChild(h("span",{text:(x.redeemed_by?"✅ ":"🟡 ")+x.code+(x.student_id?" — "+(names[x.student_id]||"طالب محدد"):"")+" "}));if(!x.redeemed_by)d.appendChild(btn("حذف",function(){db.from("course_codes").delete().eq("code",x.code).then(lk);}));kl.appendChild(d);});});}lk();
 var perm=window.EnglirisePerm;
 if(perm&&!perm.isAdmin()){if(perm.can("homework"))gradeCard(wrap);return;}
 var asc=card("🧑‍🏫 المساعدون والصلاحيات");wrap.appendChild(asc);
 var ahint=h("p",{text:"كل مساعد بيشوف بس الأقسام والصفوف اللي مفعّلة له، والسيرفر بيرفض أي حاجة تانية. قبول الحسابات الجديدة للأستاذ بس. اختار طالب وفعّل له الأقسام والصفوف."});
 ahint.style.opacity=".75";asc.appendChild(ahint);
 var ass=h("select");ass.style.cssText="width:100%;padding:8px;border-radius:8px";asc.appendChild(ass);
 var boxes=h("div");boxes.style.cssText="display:flex;flex-wrap:wrap;gap:12px;margin:8px 0";asc.appendChild(boxes);
 var gtitle=h("p",{text:"الصفوف المسموحة (المساعد بيشوف ويعدّل بس في الصفوف دي):"});gtitle.style.cssText="margin:10px 0 2px;opacity:.85";asc.appendChild(gtitle);
 var gboxes=h("div");gboxes.style.cssText="display:flex;flex-wrap:wrap;gap:12px;margin:4px 0 8px";asc.appendChild(gboxes);
 var asm=h("p");asc.appendChild(asm);
 var asl=h("div");asc.appendChild(asl);
 var curAreas={},curGrades={};
 var GRADES=[["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]];
 var GL={grade10:"أولى ثانوي",grade11:"تانية ثانوي",grade12:"تالتة ثانوي"};
 GRADES.forEach(function(g){
  var lab=h("label");lab.style.cssText="display:flex;gap:6px;align-items:center;font-size:.95rem";
  var cb=h("input",{type:"checkbox"});cb.setAttribute("data-grade",g[0]);
  cb.addEventListener("change",function(){
   if(!ass.value){cb.checked=!cb.checked;return;}
   var on=cb.checked;
   db.rpc("set_assistant_grade",{p_user:ass.value,p_grade:g[0],p_on:on}).then(function(r){
    if(r.error){cb.checked=!on;msg(asm,r.error.message,1);return;}
    msg(asm,on?("اتفعّل الصف: "+g[1]):("اتشال الصف: "+g[1]),0);las();
   });
  });
  lab.appendChild(cb);lab.appendChild(document.createTextNode(g[1]));gboxes.appendChild(lab);
 });
 function lbl(a){return (perm&&perm.label)?perm.label(a):a;}
 var AREAS=(perm&&perm.AREAS)?perm.AREAS:["lessons","exams","homework","students","reports"];
 AREAS.forEach(function(a){
  var lab=h("label");lab.style.cssText="display:flex;gap:6px;align-items:center;font-size:.95rem";
  var cb=h("input",{type:"checkbox"});cb.setAttribute("data-area",a);
  cb.addEventListener("change",function(){
   if(!ass.value){cb.checked=!cb.checked;return;}
   var on=cb.checked;
   db.rpc("set_assistant_area",{p_user:ass.value,p_area:a,p_on:on}).then(function(r){
    if(r.error){cb.checked=!on;msg(asm,r.error.message,1);return;}
    msg(asm,on?("اتفعّل: "+lbl(a)):("اتشال: "+lbl(a)),0);las();
   });
  });
  lab.appendChild(cb);lab.appendChild(document.createTextNode(lbl(a)));boxes.appendChild(lab);
 });
 function syncBoxes(){
  var arr=curAreas[ass.value]||[];
  [].slice.call(boxes.querySelectorAll("input[data-area]")).forEach(function(cb){
   cb.checked=arr.indexOf(cb.getAttribute("data-area"))>=0;
  });
  var garr=curGrades[ass.value]||[];
  [].slice.call(gboxes.querySelectorAll("input[data-grade]")).forEach(function(cb){
   cb.checked=garr.indexOf(cb.getAttribute("data-grade"))>=0;
  });
 }
 ass.addEventListener("change",syncBoxes);
 function las(){
  db.rpc("list_assistants").then(function(r){
   asl.textContent="";
   if(r.error){asl.textContent=r.error.message;return;}
   curAreas={};curGrades={};
   (r.data||[]).forEach(function(x){curAreas[x.user_id]=x.areas||[];curGrades[x.user_id]=x.grades||[];});
   if(!(r.data||[]).length)asl.appendChild(h("p",{text:"مفيش مساعدين لسه."}));
   (r.data||[]).forEach(function(x){
    var nm=names[x.user_id]||x.full_name||"طالب";
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0";
    d.appendChild(h("b",{text:"🧑‍🏫 "+nm+" "}));
    d.appendChild(h("span",{text:"— "+(x.areas.length?x.areas.map(lbl).join("، "):"بدون أقسام")}));
    d.appendChild(h("p",{text:"الصفوف: "+((x.grades||[]).length?x.grades.map(function(g){return GL[g]||g;}).join("، "):"مفيش صف لسه (مش هيشوف حاجة)")}));
    d.appendChild(btn("إزالة كل الصلاحيات",function(){
     if(!confirm("تشيل كل صلاحيات "+nm+"؟"))return;
     Promise.all(x.areas.map(function(a){return db.rpc("set_assistant_area",{p_user:x.user_id,p_area:a,p_on:false});}).concat((x.grades||[]).map(function(g){return db.rpc("set_assistant_grade",{p_user:x.user_id,p_grade:g,p_on:false});}))).then(function(){msg(asm,"اتشالت صلاحيات "+nm,0);las();});
    }));
    asl.appendChild(d);
   });
   syncBoxes();
  });
 }
 setTimeout(function(){
  Object.keys(names).forEach(function(id){ass.appendChild(h("option",{value:id,text:names[id]}));});
  las();
 },2600);

 var gh=card("↩️ تصحيحات المساعدين");wrap.appendChild(gh);
 var ghn=h("p",{text:"كل درجة حطّها مساعد، بالدرجة والتعليق القديمين. تقدر ترجّعها، والرجوع نفسه بيتسجل."});ghn.style.opacity=".75";gh.appendChild(ghn);
 var ghb=h("div");gh.appendChild(ghb);var ghm=h("div");gh.appendChild(ghm);var ghmsg=h("p");gh.appendChild(ghmsg);
 var ghOff=0;
 function snip(t){t=(t||"").trim();return t?(t.length>80?t.slice(0,80)+"…":t):"بدون تعليق";}
 function lgh(reset){
  if(reset){ghOff=0;ghb.textContent="";}
  ghm.textContent="جاري التحميل...";
  db.rpc("grade_history_list",{p_limit:15,p_offset:ghOff,p_assistants_only:true}).then(function(r){
   ghm.textContent="";
   if(r.error){ghm.textContent=r.error.message;return;}
   var rows=r.data||[];
   if(!rows.length){if(!ghOff)ghb.textContent="مفيش تصحيحات من مساعدين لسه.";return;}
   rows.forEach(function(x){
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:8px 0;font-size:.92rem";
    var when="";try{when=new Date(x.at).toLocaleString("ar-EG-u-nu-latn",{timeZone:"Africa/Cairo"});}catch(e){when=x.at;}
    if(x.kind==="revert"){
     d.appendChild(h("b",{text:"↩️ رجوع عن تصحيح"}));
     d.appendChild(h("span",{text:" • "+(x.student_name||"طالب")+" • "+(x.assignment_title||"")+" • "+when}));
     d.appendChild(h("p",{text:"الدرجة رجعت: "+(x.new_score==null?"بدون درجة":x.new_score)}));
    }else{
     d.appendChild(h("b",{text:(x.graded_by_name||"مساعد")+" صحّح: "+(x.assignment_title||"واجب")}));
     d.appendChild(h("span",{text:" • "+(x.student_name||"طالب")+" • "+(GL[x.grade]||x.grade||"")+" • "+when}));
     d.appendChild(h("p",{text:"الدرجة: "+(x.prev_score==null?"بدون درجة":x.prev_score)+" ← "+x.new_score+" | التعليق: "+snip(x.new_feedback)+(x.prev_feedback?" (كان: "+snip(x.prev_feedback)+")":"")}));
     if(x.reverted){d.appendChild(h("span",{text:"✔ اتراجع عنه"}));}
     else if(x.can_revert){
      d.appendChild(btn("تراجع (رجّع الدرجة والتعليق القديمين)",function(){
       if(!confirm("ترجّع الدرجة "+(x.prev_score==null?"لبدون درجة":x.prev_score)+" والتعليق القديم؟"))return;
       db.rpc("revert_grade",{p_history_id:x.id}).then(function(z){
        if(z.error){msg(ghmsg,z.error.message,1);return;}
        msg(ghmsg,"اتراجع عن التصحيح",0);lgh(true);laudit();
       });
      }));
     }else{d.appendChild(h("span",{text:"فيه تعديل أحدث، تراجع عنه الأول"}));}
    }
    ghb.appendChild(d);
   });
   ghOff+=rows.length;
   var tot=rows[0].total_count;
   if(tot&&ghOff<tot)ghm.appendChild(btn("تحميل المزيد ("+ghOff+" من "+tot+")",function(){lgh(false);}));
  });
 }
 lgh(true);
 var acl=card("🧾 سجل التغييرات");wrap.appendChild(acl);
 var acln=h("p",{text:"آخر 40 عملية: مين عملها، في أي قسم، وإيه اللي اتغير. السجل بيتحفظ كامل ومفيش حاجة بتمسحه."});acln.style.opacity=".75";acl.appendChild(acln);
 var acb=h("div");acl.appendChild(acb);
 acl.appendChild(btn("تحديث السجل",function(){laudit();}));
 function laudit(){
  acb.textContent="جاري التحميل...";
  db.rpc("audit_recent",{p_limit:40}).then(function(r){
   acb.textContent="";
   if(r.error){acb.textContent=r.error.message;return;}
   if(!(r.data||[]).length){acb.textContent="مفيش عمليات مسجلة بعد.";return;}
   var seen={},order=[];
   (r.data||[]).forEach(function(x){
    var key=[x.action,x.actor_name,x.at,JSON.stringify(x.details||null)].join("|");
    if(seen[key]){seen[key].n++;return;}
    var d=h("div");d.style.cssText="border-top:1px solid var(--navy-800);padding:6px 0;font-size:.92rem";
    seen[key]={n:1,node:d};order.push(seen[key]);
    var when="";try{when=new Date(x.at).toLocaleString("ar-EG-u-nu-latn",{timeZone:"Africa/Cairo"});}catch(e){when=x.at;}
    var act={insert:"إضافة",update:"تعديل",delete:"حذف",grant:"منح صلاحية",revoke:"سحب صلاحية",grant_grade:"منح صف",revoke_grade:"سحب صف",revert_grade:"تراجع عن تصحيح"}[x.action]||x.action;
    var ar={lessons:"الدروس",exams:"الامتحانات",homework:"الواجبات",students:"الطلاب",reports:"التقارير",access:"الصلاحيات"}[x.area]||x.area;
    d.appendChild(h("b",{text:act+" — "+ar}));
    d.appendChild(h("span",{text:" • "+(x.actor_name||"حساب محذوف")+" • "+when}));
    var det=x.details&&x.details.changed?("الحقول: "+x.details.changed.join("، ")):(x.details&&x.details.area?("القسم: "+x.details.area):(x.details&&x.details.grade?("الصف: "+(GL[x.details.grade]||x.details.grade)):""));
    if(det)d.appendChild(h("p",{text:det}));
    acb.appendChild(d);
   });
   order.forEach(function(rec){ if(rec.n>1){ var c=h("small"); c.style.opacity=".7"; c.textContent=" ×"+rec.n; rec.node.appendChild(c); } });
  });
 }
 laudit();
 var wk=card("🖨️ ورقة عمل للطباعة");wrap.appendChild(wk);var wg=h("select");[["grade10","أولى ثانوي"],["grade11","تانية ثانوي"],["grade12","تالتة ثانوي"]].forEach(function(o){wg.appendChild(h("option",{value:o[0],text:o[1]}));});wg.style.cssText="padding:8px;border-radius:8px";var wn=h("input",{type:"number",value:"10",min:"1",max:"50"});wn.style.cssText="width:80px;padding:8px;border-radius:8px";var wkey=h("input",{type:"checkbox"});var wlb=h("label");wlb.appendChild(wkey);wlb.appendChild(document.createTextNode(" مع الإجابات"));var wmm=h("p");
 wk.appendChild(wg);wk.appendChild(wn);wk.appendChild(wlb);
 wk.appendChild(btn("فتح للطباعة",function(){db.from("exam_question_bank").select("question,options,correct_index").eq("grade",wg.value).limit(300).then(function(r){var q=shuffle(r.data||[]).slice(0,Math.max(1,Math.min(50,Number(wn.value)||10)));if(!q.length){msg(wmm,"لا توجد أسئلة لهذا الصف",1);return;}var w=window.open("","_blank");if(!w){msg(wmm,"اسمح بالنوافذ المنبثقة",1);return;}var d=w.document;d.title="ورقة عمل";d.documentElement.dir="rtl";var st=d.createElement("style");st.textContent="body{font-family:Arial,sans-serif;max-width:720px;margin:20px auto;line-height:1.7}li{margin:4px 0}.q{margin:16px 0;page-break-inside:avoid}.k{margin-top:30px;border-top:2px solid #000;padding-top:10px}";d.head.appendChild(st);var t=d.createElement("h2");t.textContent="Englirise — ورقة عمل";d.body.appendChild(t);var nm=d.createElement("p");nm.textContent="الاسم: ____________________   التاريخ: ____________";d.body.appendChild(nm);
  q.forEach(function(x,i){var b=d.createElement("div");b.className="q";var p=d.createElement("div");p.setAttribute("dir","ltr");p.textContent=(i+1)+". "+x.question;b.appendChild(p);(x.options||[]).forEach(function(o,j){var l=d.createElement("div");l.setAttribute("dir","ltr");l.textContent="   "+"ABCD"[j]+") "+o;b.appendChild(l);});d.body.appendChild(b);});
  if(wkey.checked){var k=d.createElement("div");k.className="k";k.textContent="الإجابات: "+q.map(function(x,i){return(i+1)+"-"+"ABCD"[x.correct_index];}).join("   ");d.body.appendChild(k);}
  setTimeout(function(){w.print();},400);});}));wk.appendChild(wmm);
}
})();
