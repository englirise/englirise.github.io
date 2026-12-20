(function(){
"use strict";
var db=null;
function h(t,a,k){var e=document.createElement(t);a=a||{};for(var x in a){if(x==="text")e.textContent=a[x];else if(x==="class")e.className=a[x];else e.setAttribute(x,a[x]);}(k||[]).forEach(function(c){e.appendChild(c);});return e;}
function card(title){var c=h("div",{class:"my-courses"});c.appendChild(h("h4",{text:title}));return c;}
function btn(t,f){var b=h("button",{type:"button",class:"btn",text:t});b.addEventListener("click",f);b.style.margin="4px";return b;}
function inp(ph){var i=h("input",{placeholder:ph,type:"text"});i.style.cssText="width:100%;margin:4px 0;padding:8px;border-radius:8px";return i;}
function msg(el,t,bad){el.textContent=t;el.style.color=bad?"#ff8a8a":"#8FD6A0";try{document.dispatchEvent(new CustomEvent("ag-status",{detail:{text:el.textContent,bad:!!bad,el:el}}));}catch(e){}}
function shuffle(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1));var t=a[i];a[i]=a[j];a[j]=t;}return a;}
function safeUrl(u){return typeof u==="string"&&/^https:\/\//i.test(u);}
function start(){
 var dash=document.getElementById("student-dashboard");
 if(!dash||!window.__sb)return;
 db=window.__sb;
 db.auth.getSession().then(function(s){
  var u=s.data&&s.data.session&&s.data.session.user;
  var ap=document.getElementById("admin-panel");
  var anchor=document.getElementById("my-courses");
  var mode=(!u||dash.hidden)?"none":((ap&&!ap.hidden)?"admin":((anchor&&anchor.parentNode)?"student":"none"));
  var box=document.getElementById("extras3-box");
  var cur=box?box.getAttribute("data-mode"):"none";
  if(mode===cur)return;
  if(box)box.remove();
  if(mode!=="student")return;
  box=h("div");box.id="extras3-box";box.setAttribute("data-mode",mode);
  anchor.parentNode.insertBefore(box,anchor);studentUI(box,u);
 });
}
if (window.engOnChange) window.engOnChange(start); else start();
function studentUI(box,user){
 try{db.rpc("publish_due");}catch(e){}
 // 8) profile
 var pc=card("🙋 ملفي الشخصي");box.appendChild(pc);var pn=h("p");pc.appendChild(pn);
 // رقم ولي الأمر: بيتبعت من الدالة my_parent_phone() اللي بترجّع رقم صاحب الحساب بس
 var pp=h("p",{class:"exam-muted",text:""});pp.style.cssText="font-size:.85rem;margin:2px 0 6px";pc.appendChild(pp);
 try{db.rpc("my_parent_phone").then(function(r){if(r&&!r.error&&r.data){pp.textContent="📞 رقم ولي الأمر: "+r.data;}else{pp.remove();}});}catch(e){pp.remove();}
 var av="🙂",goal="";var avRow=h("div");var gi=inp("هدفي (مثلاً: أجيب 90% في الامتحان)");gi.maxLength=200;var pm=h("p");var bd=h("div");
 ["🙂","😎","🤓","🦁","🚀","⭐","🔥","📚","🏆","🦅"].forEach(function(e){var b=btn(e,function(){av=e;paint();});b.setAttribute("data-av",e);avRow.appendChild(b);});
 function paint(){[].slice.call(avRow.children).forEach(function(b){b.style.outline=b.getAttribute("data-av")===av?"2px solid var(--brand-500)":"";});}
 pc.appendChild(avRow);pc.appendChild(gi);
 pc.appendChild(btn("حفظ",function(){db.from("student_profiles").upsert({user_id:user.id,avatar:av,goal:gi.value.trim()||null,updated_at:new Date().toISOString()}).then(function(r){r.error?msg(pm,r.error.message,1):msg(pm,"تم الحفظ");});}));pc.appendChild(pm);pc.appendChild(h("h4",{text:"شاراتي"}));pc.appendChild(bd);
 Promise.all([db.from("student_profiles").select("avatar,goal").eq("user_id",user.id).maybeSingle(),db.from("profiles").select("full_name").eq("id",user.id).maybeSingle(),db.from("lesson_progress").select("lesson_id"),db.from("exam_results").select("score,total"),db.from("study_sessions").select("minutes")]).then(function(a){
  var sp=a[0].data||{};if(sp.avatar)av=sp.avatar;if(sp.goal)gi.value=sp.goal;paint();
  var L=(a[2].data||[]).length,E=a[3].data||[],S=a[4].data||[];
  pn.textContent=(av)+" "+((a[1].data&&a[1].data.full_name)||"طالب");
  var xp=L*10+E.length*20+E.reduce(function(s,e){return s+(e.total?Math.round(e.score*30/e.total):0);},0)+S.reduce(function(s,x){return s+Math.floor(x.minutes/5);},0);
  var mins=S.reduce(function(s,x){return s+x.minutes;},0);
  var all=[["📖 أول درس",L>=1],["📘 10 دروس",L>=10],["📚 25 درس",L>=25],["📝 أول امتحان",E.length>=1],["🎯 5 امتحانات",E.length>=5],["⏱ ساعة مذاكرة",mins>=60],["⭐ 100 نقطة",xp>=100],["🏆 500 نقطة",xp>=500]];
  all.forEach(function(b){var s=h("span",{text:b[0]});s.style.cssText="display:inline-block;margin:3px;padding:4px 10px;border-radius:14px;background:"+(b[1]?"var(--brand-500)":"var(--navy-800)")+";color:"+(b[1]?"#111":"#8aa")+";opacity:"+(b[1]?1:.6);bd.appendChild(s);});
 });
 // 1) notifications
 var nc=card("🔔 تنبيهات الدروس والواجبات");box.appendChild(nc);var nm=h("p");var nb=h("div");nc.appendChild(h("p",{text:"فعّلها لو عايز تنبيه لما ينزل درس أو واجب جديد (بتشتغل وإنت فاتح الموقع). إنت اللي بتقرر وتقدر توقفها."}));nc.appendChild(nb);nc.appendChild(nm);
 var pref=null;
 function drawN(){nb.textContent="";if(!("Notification" in window)){msg(nm,"المتصفح ده مش بيدعم التنبيهات",1);return;}
  if(pref&&pref.enabled&&Notification.permission==="granted"){nb.appendChild(btn("إيقاف التنبيهات",function(){db.from("notify_prefs").upsert({user_id:user.id,enabled:false,updated_at:new Date().toISOString()}).then(function(){pref.enabled=false;drawN();msg(nm,"اتوقفت");});}));msg(nm,"التنبيهات شغالة ✅");}
  else nb.appendChild(btn("تفعيل التنبيهات",function(){Notification.requestPermission().then(function(p){if(p!=="granted"){msg(nm,"لازم تسمح بالتنبيهات من المتصفح",1);return;}db.from("notify_prefs").upsert({user_id:user.id,enabled:true,last_seen:new Date().toISOString(),updated_at:new Date().toISOString()}).then(function(r){if(r.error)return msg(nm,r.error.message,1);pref={enabled:true,last_seen:new Date().toISOString()};drawN();});});}));}
 db.from("notify_prefs").select("enabled,last_seen").eq("user_id",user.id).maybeSingle().then(function(r){pref=r.data||{enabled:false};drawN();});
 function notify(t,b){try{if(navigator.serviceWorker&&navigator.serviceWorker.ready){navigator.serviceWorker.ready.then(function(reg){reg.showNotification(t,{body:b,icon:"icon-192.png",data:{url:"./"}});}).catch(function(){new Notification(t,{body:b});});}else new Notification(t,{body:b});}catch(e){}}
 function poll(){if(!pref||!pref.enabled||!("Notification" in window)||Notification.permission!=="granted")return;var since=pref.last_seen||new Date().toISOString();var now=new Date().toISOString();
  Promise.all([db.from("lessons").select("title").gt("created_at",since).limit(3),db.from("assignments").select("title").gt("created_at",since).limit(3)]).then(function(a){
   (a[0].data||[]).forEach(function(x){notify("درس جديد",x.title);});(a[1].data||[]).forEach(function(x){notify("واجب جديد",x.title);});
   pref.last_seen=now;db.from("notify_prefs").update({last_seen:now}).eq("user_id",user.id).then(function(){});});}
 if(window.engOnChange)window.engOnChange(poll,{debounce:1500});else poll();setTimeout(poll,4000);
 // 5) weekly challenge
 var wc=card("🏁 تحدي الأسبوع (طلاب صفك)");box.appendChild(wc);var wl=h("div");wc.appendChild(h("p",{text:"10 نقاط للدرس، 20 للامتحان، 5 للتحدي اليومي الصح. بيتصفّر كل أسبوع. الاسم الأول بس، وممكن تخفي اسمك من لوحة الأوائل."}));wc.appendChild(wl);
 db.rpc("weekly_challenge_board").then(function(r){if(r.error){wl.textContent=r.error.message;return;}var d=r.data||[];if(!d.length){wl.textContent="لسه محدش بدأ الأسبوع ده. كن الأول!";return;}d.forEach(function(x){var p=h("p",{text:x.rnk+". "+x.first_name+" — "+x.points+" نقطة"+(x.is_me?" (إنت)":"")});if(x.is_me)p.style.fontWeight="bold";wl.appendChild(p);});});
 // 6) mistakes to lessons
 var mc=card("🧭 غلطاتي في الامتحانات: راجع الدرس");box.appendChild(mc);var ml=h("div");mc.appendChild(ml);
 db.rpc("my_exam_mistakes").then(function(r){if(r.error){ml.textContent=r.error.message;return;}var d=r.data||[];if(!d.length){ml.textContent=(window.engText&&window.engText("empty.mistakes"))||"مفيش غلطات متسجلة لسه.";return;}d.slice(0,12).forEach(function(x){var p=h("p");p.appendChild(h("span",{text:"❌ "+x.question+" "}));if(x.lesson_id){var a=h("a",{href:"course.html#l-"+x.lesson_id,text:"راجع: "+x.lesson_title});a.style.color="var(--brand-500)";p.appendChild(a);}else p.appendChild(h("small",{text:"(مفيش درس مراجعة مربوط)"}));ml.appendChild(p);});});
 // 4) picture cards
 var vc=card("🖼️ بطاقات مفردات بالصور");box.appendChild(vc);var va=h("div");vc.appendChild(va);
 db.from("vocab_words").select("word,meaning,emoji,image_url").or("emoji.not.is.null,image_url.not.is.null").limit(60).then(function(r){var w=shuffle(r.data||[]);if(!w.length){va.textContent=(window.engText&&window.engText("empty.vocab"))||"مفيش بطاقات بصور لسه. المدرس هيضيفها.";return;}w.slice(0,12).forEach(function(x){var c=h("div");c.style.cssText="display:inline-block;width:140px;margin:6px;padding:10px;border-radius:12px;background:#12202f;text-align:center;cursor:pointer;vertical-align:top";var pic;if(safeUrl(x.image_url)){pic=h("img",{src:x.image_url,alt:"",loading:"lazy"});pic.style.cssText="max-width:100%;height:80px;object-fit:contain";}else{pic=h("div",{text:x.emoji||"🔤"});pic.style.fontSize="3rem";}
   var t=h("div",{text:"اضغط لتشوف"});t.style.marginTop="6px";var open=false;c.appendChild(pic);c.appendChild(t);c.addEventListener("click",function(){open=!open;t.textContent=open?x.word+" = "+x.meaning:"اضغط لتشوف";if(open){try{var u=new SpeechSynthesisUtterance(x.word);u.lang="en-US";speechSynthesis.speak(u);}catch(e){}}});va.appendChild(c);});});
 // 7) offline
 var oc=card("📥 مذاكرة بدون نت");box.appendChild(oc);var om=h("p");var ov=h("div");
 oc.appendChild(h("p",{text:"نزّل نصوص الدروس والمفردات على جهازك وذاكرها بدون إنترنت (الفيديوهات محتاجة نت)."}));
 oc.appendChild(btn("تحميل الآن",function(){msg(om,"جاري التحميل...");Promise.all([db.from("lessons").select("id,title,content").limit(200),db.from("vocab_words").select("word,meaning,example").limit(400)]).then(function(a){if(a[0].error||a[1].error)return msg(om,"فشل التحميل",1);try{localStorage.setItem("eng_offline_"+user.id,JSON.stringify({at:new Date().toISOString(),lessons:a[0].data||[],vocab:a[1].data||[]}));msg(om,"تم حفظ "+(a[0].data||[]).length+" درس و"+(a[1].data||[]).length+" كلمة");showOff();}catch(e){msg(om,"المساحة ممتلئة",1);}});}));
 oc.appendChild(btn("حذف المحفوظ",function(){localStorage.removeItem("eng_offline_"+user.id);ov.textContent="";msg(om,"اتمسح");}));oc.appendChild(om);oc.appendChild(ov);
 function showOff(){ov.textContent="";var s=null;try{s=JSON.parse(localStorage.getItem("eng_offline_"+user.id)||"null");}catch(e){}if(!s)return;ov.appendChild(h("p",{text:"محفوظ بتاريخ "+new Date(s.at).toLocaleString("ar-EG-u-nu-latn")}));
  var sel=h("select");sel.style.cssText="width:100%;padding:8px;border-radius:8px";sel.appendChild(h("option",{value:"v",text:"المفردات"}));s.lessons.forEach(function(l,i){sel.appendChild(h("option",{value:String(i),text:l.title}));});var body=h("div");body.style.cssText="white-space:pre-wrap;margin-top:8px";
  function render(){body.textContent="";if(sel.value==="v"){s.vocab.forEach(function(w){body.appendChild(h("div",{text:w.word+" = "+w.meaning}));});}else{body.textContent=s.lessons[Number(sel.value)].content||"";}}
  sel.addEventListener("change",render);ov.appendChild(sel);ov.appendChild(body);render();}
 showOff();
 // 20) referral
 var rc=card("🎁 ادعُ صاحبك");box.appendChild(rc);var rb=h("div");rc.appendChild(rb);
 db.rpc("my_referral").then(function(r){if(r.error){rb.textContent=r.error.message;return;}var d=r.data||{};rb.appendChild(h("p",{text:"كودك: "+d.code+" — دعوت "+d.invited+" (نقاط الإحالة: "+d.points+")"}));rb.appendChild(h("p",{text:"كل صاحب يستخدم كودك بيديك 50 نقطة. شاركه بنفسك."}));
  if(!d.used_code){var ri=inp("عندك كود من صاحبك؟");ri.style.textTransform="uppercase";var rm=h("p");rb.appendChild(ri);rb.appendChild(btn("استخدم الكود",function(){var c=ri.value.trim();if(!c)return;db.rpc("redeem_referral",{p_code:c}).then(function(x){if(x.error||x.data!==true)return msg(rm,"الكود غير صحيح",1);msg(rm,"تم، شكراً");ri.value="";});}));rb.appendChild(rm);}});
 // 17) testimonials (admin-entered)
 var tc=card("🌟 آراء الطلاب");db.from("testimonials").select("author_label,body,result_text").eq("published",true).order("position").limit(10).then(function(r){var d=r.data||[];if(!d.length)return;box.appendChild(tc);d.forEach(function(x){var p=h("p",{text:"“"+x.body+"” — "+x.author_label+(x.result_text?" ("+x.result_text+")":"")});tc.appendChild(p);});});
}
})();
