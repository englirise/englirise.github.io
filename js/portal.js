(function () {
  "use strict";

  // Add your Supabase Project URL and anon/publishable key here.
  // Never put the service_role key in a browser page.
  const SUPABASE_URL = "https://muylazfwejossqxfxgis.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";

  const ready = SUPABASE_URL.startsWith("https://") &&
    !SUPABASE_URL.includes("YOUR_") &&
    SUPABASE_ANON_KEY.length > 20 &&
    !SUPABASE_ANON_KEY.includes("YOUR_");

  const isRecovery = /type=recovery/.test(window.location.hash);
  const panel = document.getElementById("student-auth");
  if (!panel) return;

  const loginForm = document.getElementById("login-form");
  const signupForm = document.getElementById("signup-form");
  const recoveryForm = document.getElementById("recovery-form");
  const dashboard = document.getElementById("student-dashboard");
  const message = document.getElementById("auth-message");
  const loginTab = document.getElementById("show-login");
  const signupTab = document.getElementById("show-signup");
  const signoutButton = document.getElementById("signout-button");

  function say(text, type) {
    message.textContent = text;
    message.className = "auth-message" + (type ? " " + type : "");
  }

  function showTab(tab) {
    const signup = tab === "signup";
    loginForm.hidden = signup;
    signupForm.hidden = !signup;
    loginTab.classList.toggle("active", !signup);
    signupTab.classList.toggle("active", signup);
    loginTab.setAttribute("aria-selected", String(!signup));
    signupTab.setAttribute("aria-selected", String(signup));
    say("");
  }
  loginTab.addEventListener("click", function () { showTab("login"); });
  signupTab.addEventListener("click", function () { showTab("signup"); });

  if (!ready || !window.supabase) {
    say("واجهة الحسابات جاهزة، لكن يلزم ربط مشروع Supabase أولًا لإتاحة التسجيل والدخول.", "error");
    return;
  }

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY); window.__sb = client;

  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  const myCourses = document.getElementById("my-courses");
  const coursesList = document.getElementById("courses-list");
  const player = document.getElementById("lesson-player");

  let progress = new Set(), progressOK = false, current = null;
  let lessonRefs = [], courseRefs = [];
  const doneBtn = document.getElementById("lesson-done");
  const overall = document.getElementById("overall");
  const weeklyPlan = document.getElementById("weekly-plan");
  const weeklyPlanList = document.getElementById("weekly-plan-list");
  const weeklyPlanSummary = document.getElementById("weekly-plan-summary");
  const weeklyProgressTrack = document.getElementById("weekly-progress-track");
  const weeklyProgressFill = document.getElementById("weekly-progress-fill");
  const weeklyProgressValue = document.getElementById("weekly-progress-value");
  const weeklyOverdueReminder = document.getElementById("weekly-overdue-reminder");
  const weeklyOverdueCount = document.getElementById("weekly-overdue-count");
  const weeklyOverdueAction = document.getElementById("weekly-overdue-action");
  const weeklyOverdueCelebration = document.getElementById("weekly-overdue-celebration");
  const weeklyConfettiLayer = document.getElementById("weekly-overdue-confetti");
  const weeklyHapticsOption = document.getElementById("weekly-haptics-option");
  const weeklyHapticsToggle = document.getElementById("weekly-haptics-toggle");
  const weeklyDailyReminderOption = document.getElementById("weekly-daily-reminder-option");
  const weeklyDailyReminderToggle = document.getElementById("weekly-daily-reminder-toggle");
  const weeklyDailyReminderNote = document.getElementById("weekly-daily-reminder-note");
  const dailyReminderSupported = Boolean(window.isSecureContext && ("Notification" in window) && ("serviceWorker" in navigator));
  let weeklyPlanEntries = [];
  let overdueLessonTarget = null;
  let previousOverdueCount = null;
  let weeklyConfettiTimer = null;
  let activeReminderUserId = null;
  let lastKnownOverdueCount = 0;
  let dailyReminderPendingKey = "";
  let dailyReminderSentKey = "";

  if (weeklyHapticsOption && weeklyHapticsToggle && typeof navigator.vibrate === "function") {
    weeklyHapticsOption.hidden = false;
    try { weeklyHapticsToggle.checked = localStorage.getItem("weekly-overdue-haptics") === "on"; } catch (e) {}
    weeklyHapticsToggle.addEventListener("change", function () {
      try { localStorage.setItem("weekly-overdue-haptics", this.checked ? "on" : "off"); } catch (e) {}
    });
  }

  function setDailyReminderAccount(userId) {
    activeReminderUserId = userId || null;
    lastKnownOverdueCount = 0;
    if (!weeklyDailyReminderToggle) return;
    let enabled = false;
    try { enabled = !!activeReminderUserId && localStorage.getItem("weekly-overdue-daily-reminder-enabled:" + activeReminderUserId) === "on"; } catch (e) {}
    weeklyDailyReminderToggle.checked = !!(enabled && dailyReminderSupported && Notification.permission === "granted");
    if (weeklyDailyReminderNote) weeklyDailyReminderNote.textContent = t("يظهر إشعار مرة واحدة يوميًا عند فتح المنصة إذا كانت لديك دروس متأخرة، ولا يعمل أثناء إغلاقها.", "Shows once a day when you open the site if lessons are overdue; it won't notify you while the site is closed.");
  }

  function maybeShowDailyOverdueReminder(overdueCount) {
    const userId = activeReminderUserId;
    if (!dailyReminderSupported || !weeklyDailyReminderToggle || !weeklyDailyReminderToggle.checked || !userId || overdueCount < 1 || Notification.permission !== "granted") return;
    const today = localDateKey(new Date());
    const sentKey = "weekly-overdue-daily-reminder-last:" + userId;
    const pendingKey = userId + ":" + today;
    if (dailyReminderSentKey === pendingKey || dailyReminderPendingKey === pendingKey) return;
    try { if (localStorage.getItem(sentKey) === today) return; } catch (e) {}
    dailyReminderPendingKey = pendingKey;
    navigator.serviceWorker.ready.then(function (registration) {
      if (activeReminderUserId !== userId || !weeklyDailyReminderToggle.checked || Notification.permission !== "granted") return;
      try { if (localStorage.getItem(sentKey) === today) return; } catch (e) {}
      return registration.showNotification(t("تذكير يومي من Englirise", "Your daily Englirise reminder"), {
        body: t("لديك " + overdueCount + " دروس متأخرة. افتح خطتك الأسبوعية وابدأ بأقدم درس.", "You have " + overdueCount + " overdue lessons. Open your weekly plan and start with the oldest one."),
        icon: "./icon-192.png",
        badge: "./icon-192.png",
        tag: "weekly-overdue-daily",
        renotify: false,
        data: { url: "./" }
      }).then(function () {
        dailyReminderSentKey = pendingKey;
        try { localStorage.setItem(sentKey, today); } catch (e) {}
      });
    }).catch(function () {}).then(function () {
      if (dailyReminderPendingKey === pendingKey) dailyReminderPendingKey = "";
    });
  }

  if (dailyReminderSupported && weeklyDailyReminderOption && weeklyDailyReminderToggle && weeklyDailyReminderNote) {
    weeklyDailyReminderOption.hidden = false;
    weeklyDailyReminderNote.hidden = false;
    weeklyDailyReminderToggle.addEventListener("change", function () {
      const toggle = this;
      const userId = activeReminderUserId;
      if (!toggle.checked) {
        if (userId) { try { localStorage.setItem("weekly-overdue-daily-reminder-enabled:" + userId, "off"); } catch (e) {} }
        weeklyDailyReminderNote.textContent = t("يظهر إشعار مرة واحدة يوميًا عند فتح المنصة إذا كانت لديك دروس متأخرة، ولا يعمل أثناء إغلاقها.", "Shows once a day when you open the site if lessons are overdue; it won't notify you while the site is closed.");
        return;
      }
      if (!userId) { toggle.checked = false; return; }
      toggle.disabled = true;
      let permissionRequest;
      try { permissionRequest = Notification.permission === "granted" ? Promise.resolve("granted") : Notification.requestPermission(); }
      catch (e) { permissionRequest = Promise.reject(e); }
      permissionRequest.then(function (permission) {
        if (activeReminderUserId !== userId) { toggle.checked = false; return; }
        if (permission !== "granted") {
          toggle.checked = false;
          try { localStorage.setItem("weekly-overdue-daily-reminder-enabled:" + userId, "off"); } catch (e) {}
          if (permission === "denied") weeklyDailyReminderNote.textContent = t("الإشعارات محظورة في المتصفح. اسمح بها من إعدادات الموقع ثم حاول مرة أخرى.", "Notifications are blocked in your browser. Allow them in site settings, then try again.");
          return;
        }
        try { localStorage.setItem("weekly-overdue-daily-reminder-enabled:" + userId, "on"); } catch (e) {}
        weeklyDailyReminderNote.textContent = t("يظهر إشعار مرة واحدة يوميًا عند فتح المنصة إذا كانت لديك دروس متأخرة، ولا يعمل أثناء إغلاقها.", "Shows once a day when you open the site if lessons are overdue; it won't notify you while the site is closed.");
        maybeShowDailyOverdueReminder(lastKnownOverdueCount);
      }).catch(function () {
        toggle.checked = false;
      }).then(function () {
        toggle.disabled = false;
      });
    });
  }

  if (weeklyOverdueAction) weeklyOverdueAction.addEventListener("click", function () {
    const lessonRef = lessonRefs.find(function (r) { return r.l.id === overdueLessonTarget; });
    if (lessonRef) lessonRef.btn.click();
  });

  function pulseWeeklyHaptics() {
    if (!weeklyHapticsToggle || !weeklyHapticsToggle.checked || typeof navigator.vibrate !== "function") return;
    try { navigator.vibrate(35); } catch (e) {}
  }

  function burstWeeklyConfetti() {
    if (!weeklyConfettiLayer || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (weeklyConfettiTimer) window.clearTimeout(weeklyConfettiTimer);
    weeklyConfettiLayer.textContent = "";
    const palette = ["#12C8DC", "#35C995", "#E58B8B", "#FFD166"];
    const pieces = [[-54,-22,-200],[-43,-36,160],[-30,-15,250],[-15,-41,-130],[-2,-26,190],[12,-38,220],[28,-18,-170],[45,-31,140],[57,-10,280],[-47,16,180],[-26,22,-240],[-8,10,160],[14,20,-140],[33,14,260],[50,5,-150],[2,-48,120]];
    pieces.forEach(function (vector, index) {
      const piece = document.createElement("span");
      piece.className = "weekly-confetti-piece";
      piece.style.setProperty("--confetti-x", vector[0] + "px");
      piece.style.setProperty("--confetti-y", vector[1] + "px");
      piece.style.setProperty("--confetti-rotation", vector[2] + "deg");
      piece.style.setProperty("--confetti-delay", (index % 4) * 24 + "ms");
      piece.style.setProperty("--confetti-color", palette[index % palette.length]);
      if (index % 3 === 0) piece.style.width = "4px";
      weeklyConfettiLayer.appendChild(piece);
    });
    weeklyConfettiTimer = window.setTimeout(function () {
      weeklyConfettiLayer.textContent = "";
      weeklyConfettiTimer = null;
    }, 1300);
  }

  async function loadProgress() {
    const { data, error } = await client.from("lesson_progress").select("lesson_id");
    progressOK = !error;
    progress = new Set(error ? [] : data.map(function (r) { return r.lesson_id; }));
  }

  function paint() {
    lessonRefs.forEach(function (r) {
      const d = progress.has(r.l.id);
      r.btn.textContent = (d ? "✓ " : "▶ ") + r.l.title;
      r.btn.classList.toggle("done", d);
    });
    let tot = 0, dn = 0;
    courseRefs.forEach(function (c) {
      const n = c.ids.length, k = c.ids.filter(function (x) { return progress.has(x); }).length;
      tot += n; dn += k;
      c.fill.style.width = (n ? Math.round(k * 100 / n) : 0) + "%";
      c.note.textContent = k + " من " + n + " درس";
      c.bar.hidden = c.note.hidden = !progressOK || !n;
    });
    overall.hidden = !progressOK || !tot;
    if (!overall.hidden) overall.textContent = "تقدّمك: " + dn + " من " + tot + " درس (" + Math.round(dn * 100 / tot) + "%)";
    if (current) {
      doneBtn.hidden = !progressOK;
      doneBtn.firstChild.textContent = progress.has(current) ? "إلغاء علامة الإنجاز" : "✓ خلّصت الدرس";
    }
    renderWeeklyPlan();
  }

  function localDateKey(d) {
    return d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0");
  }
  function currentWeekStart() {
    const d = new Date();
    d.setHours(0,0,0,0);
    d.setDate(d.getDate() - ((d.getDay()+1)%7));
    return localDateKey(d);
  }
  function renderWeeklyPlan() {
    if (!weeklyPlan || weeklyPlan.hidden) return;
    weeklyPlanList.textContent = "";
    weeklyPlanSummary.textContent = "";
    const weekStart = currentWeekStart();
    const due = weeklyPlanEntries.filter(function (x) { return x.week_start <= weekStart; });
    const open = due.filter(function (x) { return !progress.has(x.lesson_id); });
    const late = open.filter(function (x) { return x.week_start < weekStart; });
    const oldestLate = late.slice().sort(function (a,b) { return a.week_start.localeCompare(b.week_start) || a.position-b.position; })[0];
    const oldestLateRef = oldestLate && lessonRefs.find(function (r) { return r.l.id === oldestLate.lesson_id; });
    overdueLessonTarget = oldestLateRef ? oldestLateRef.l.id : null;
    const overdueCount = oldestLateRef ? late.length : 0;
    lastKnownOverdueCount = overdueCount;
    maybeShowDailyOverdueReminder(overdueCount);
    if (weeklyOverdueReminder) weeklyOverdueReminder.hidden = !oldestLateRef;
    if (weeklyOverdueCount) {
      const countText = String(overdueCount);
      if (weeklyOverdueCount.textContent !== countText) weeklyOverdueCount.textContent = countText;
    }
    if (weeklyOverdueCelebration && previousOverdueCount !== null) {
      if (previousOverdueCount > 0 && overdueCount === 0) {
        weeklyOverdueCelebration.hidden = false;
        burstWeeklyConfetti();
        pulseWeeklyHaptics();
      }
      else if (overdueCount > 0) weeklyOverdueCelebration.hidden = true;
    }
    previousOverdueCount = overdueCount;
    const thisWeek = due.filter(function (x) { return x.week_start === weekStart; });
    const completedCount = due.length - open.length;
    const progressPercent = due.length ? Math.round(completedCount / due.length * 100) : 0;
    if (weeklyProgressValue) weeklyProgressValue.textContent = progressPercent + "%";
    if (weeklyProgressFill) weeklyProgressFill.style.width = progressPercent + "%";
    if (weeklyProgressTrack) {
      weeklyProgressTrack.setAttribute("aria-valuenow", String(progressPercent));
      weeklyProgressTrack.setAttribute("aria-label", t("إنجاز الخطة الأسبوعية", "Weekly plan progress"));
    }
    [
      { tone: "overdue", label: t("المتأخر", "Overdue"), value: late.length },
      { tone: "current", label: t("خطة الأسبوع", "This week"), value: thisWeek.length },
      { tone: "complete", label: t("مكتمل", "Completed"), value: completedCount }
    ].forEach(function (item) {
      const stat = mk("div", "weekly-stat " + item.tone); stat.append(mk("b", "", String(item.value)), mk("span", "", item.label)); weeklyPlanSummary.appendChild(stat);
    });
    if (!weeklyPlanEntries.length) {
      weeklyPlanList.appendChild(mk("p", "weekly-empty", t("مفيش خطة منشورة لصفك حاليًا. هتظهر هنا أول ما المدرس يضيفها.", "No weekly plan is published for your grade yet. It will appear here when your teacher adds it.")));
      return;
    }
    const sorted = weeklyPlanEntries.slice().sort(function (a,b) { return a.week_start.localeCompare(b.week_start) || a.position-b.position; });
    const visible = sorted.filter(function (x) { return x.week_start <= weekStart; });
    const upcoming = sorted.filter(function (x) { return x.week_start > weekStart; });
    if (open.length) weeklyPlanList.appendChild(mk("h5", "", t("ابدأ بهذه الدروس", "Start with these lessons")));
    visible.forEach(function (entry) {
      const done = progress.has(entry.lesson_id), isLate = !done && entry.week_start < weekStart;
      const tone = done ? "complete" : isLate ? "overdue" : "current";
      const row = mk("div", "weekly-item " + (done ? "is-complete" : isLate ? "is-late" : "is-current"));
      const main = mk("div", "weekly-item-main");
      main.append(mk("strong", "", entry.title), mk("small", "", entry.course_title + " · " + new Date(entry.week_start+"T00:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG", {day:"numeric",month:"short"})));
      const badge = mk("span", "weekly-badge " + tone, done ? t("مكتمل ✓", "Completed ✓") : (isLate ? t("متأخر · ابدأ به", "Overdue · Start here") : t("هذا الأسبوع", "This week")));
      row.append(main,badge);
      const lessonRef = lessonRefs.find(function (r) { return r.l.id === entry.lesson_id; });
      if (!done && lessonRef) { row.tabIndex=0; row.setAttribute("role","button"); row.setAttribute("aria-label",t("افتح الدرس: ","Open lesson: ")+entry.title); row.addEventListener("click",function(){ lessonRef.btn.click(); }); row.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();lessonRef.btn.click();}}); }
      weeklyPlanList.appendChild(row);
    });
    if (upcoming.length) {
      weeklyPlanList.appendChild(mk("h5", "", t("الأسابيع القادمة", "Upcoming weeks")));
      upcoming.forEach(function (entry) {
        const row=mk("div","weekly-item is-upcoming"), main=mk("div","weekly-item-main");
        main.append(mk("strong","",entry.title),mk("small","",entry.course_title+" · "+new Date(entry.week_start+"T00:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG",{day:"numeric",month:"short"})));
        row.append(main,mk("span","weekly-badge upcoming",t("قادم", "Upcoming"))); weeklyPlanList.appendChild(row);
      });
    }
    if (!open.length && visible.length) weeklyPlanList.prepend(mk("p","weekly-empty",t("ممتاز! أنهيت كل دروس الخطة حتى الآن.","Great work! You have completed all scheduled lessons so far.")));
  }
  async function loadStudentWeeklyPlan(grade) {
    weeklyPlan.hidden = !grade;
    if (!grade) return;
    weeklyPlanList.textContent = ""; weeklyPlanList.appendChild(mk("p","weekly-empty",t("جارٍ تحميل الخطة...","Loading your plan...")));
    const {data,error}=await client.from("weekly_lesson_plan").select("id, grade, lesson_id, week_start, position").eq("grade",grade).order("week_start").order("position");
    if (error) { weeklyPlanEntries=[]; weeklyPlan.hidden=true; weeklyPlanList.textContent=""; return; }
    weeklyPlanEntries=(data||[]).map(function (entry) {
      const ref=lessonRefs.find(function (r) { return r.l.id===entry.lesson_id; });
      if (!ref) return null;
      const course=courseRefs.find(function (c) { return c.id===ref.l.course_id; });
      return Object.assign({},entry,{title:ref.l.title,course_title:course ? course.title : t("الكورس","Course")});
    }).filter(Boolean);
    renderWeeklyPlan();
  }

  doneBtn.addEventListener("click", async function () {
    if (!current) return;
    const had = progress.has(current);
    const q = client.from("lesson_progress");
    const { error } = had ? await q.delete().eq("lesson_id", current) : await q.insert({ lesson_id: current });
    if (error) return say("تعذر حفظ التقدّم: " + error.message, "error");
    if (had) progress.delete(current); else progress.add(current);
    paint();
  });

  function playLesson(btn, id, lessonId) {
    player.textContent = "";
    const frame = document.createElement("iframe");
    frame.src = "https://www.youtube-nocookie.com/embed/" + id + "?rel=0";
    frame.title = btn.textContent;
    frame.allow = "accelerometer; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    player.appendChild(frame);
    player.hidden = false;
    current = lessonId;
    coursesList.querySelectorAll(".lesson-btn").forEach(function (b) { b.classList.toggle("active", b === btn); });
    paint();
    player.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  async function loadCourses() {
    const { data: courses, error } = await client
      .from("courses").select("id, title, description").eq("published", true).order("position");
    if (error) { myCourses.hidden = true; adminPanel.hidden = true; return; }
    const { data: lessons } = await client
      .from("lessons").select("id, course_id, title, youtube_url").eq("published", true).order("position");
    await loadProgress();
    coursesList.textContent = "";
    player.hidden = true; player.textContent = ""; doneBtn.hidden = true; current = null;
    lessonRefs = []; courseRefs = [];
    if (!courses.length) {
      const p = document.createElement("p");
      p.className = "auth-message";
      p.textContent = "لسه مفيش كورسات منشورة لصفك. هتظهر هنا أول ما تتضاف.";
      coursesList.appendChild(p);
    }
    courses.forEach(function (c) {
      const card = document.createElement("div");
      card.className = "course-card";
      const h = document.createElement("h5"); h.textContent = c.title;
      const d = document.createElement("p"); d.textContent = c.description || "";
      const bar = document.createElement("div"); bar.className = "cprog";
      const fill = document.createElement("i"); bar.appendChild(fill);
      const note = document.createElement("div"); note.className = "cnote";
      card.append(h, d, bar, note);
      const ids = [];
      (lessons || []).filter(function (l) { return l.course_id === c.id; }).forEach(function (l) {
        const id = youtubeId(l.youtube_url);
        if (!id) return;
        const b = document.createElement("button");
        b.type = "button"; b.className = "lesson-btn";
        b.addEventListener("click", function () { playLesson(b, id, l.id); });
        card.appendChild(b);
        ids.push(l.id); lessonRefs.push({ btn: b, l: l });
      });
      courseRefs.push({ id: c.id, title: c.title, ids: ids, fill: fill, note: note, bar: bar });
      coursesList.appendChild(card);
    });
    paint();
    myCourses.hidden = false;
  }

  const adminPanel = document.getElementById("admin-panel");
  const admMsg = document.getElementById("adm-msg");
  const admList = document.getElementById("adm-list");
  const admSelect = document.getElementById("adm-course-select");
  const GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  (function(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+((6-d.getDay()+7)%7));const field=document.getElementById("weekly-date");if(field)field.value=localDateKey(d);})();
  const examAdminList = document.getElementById("exam-admin-list");
  const examAdminSelect = document.getElementById("adm-exam-select");
  const studentExams = document.getElementById("student-exams");
  const examList = document.getElementById("exam-list");
  const examPlayer = document.getElementById("exam-player");
  const examResults = document.getElementById("exam-results");
  const examResultsList = document.getElementById("exam-results-list");
  const weeklyForm = document.getElementById("weekly-plan-form");
  const weeklyGradeSelect = document.getElementById("weekly-grade");
  const weeklyCourseSelect = document.getElementById("weekly-course");
  const weeklyLessonSelect = document.getElementById("weekly-lesson");
  const weeklyAdminList = document.getElementById("weekly-admin-list");
  let adminCourses = [], adminLessons = [];
  let studentGrade = null;
  let examTitleById = {};
  function t(ar, en) { return document.documentElement.lang === "en" ? en : ar; }
  function admSay(t, type) { admMsg.textContent = t; admMsg.className = "auth-message" + (type ? " " + type : ""); }
  function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function admBtn(label, cls, fn) { const b = mk("button", cls, label); b.type = "button"; b.addEventListener("click", fn); return b; }

  async function loadStudentExams(grade) {
    studentGrade = grade || null;
    studentExams.hidden = !studentGrade;
    examPlayer.hidden = true;
    if (!studentGrade) return;
    examList.textContent = "";
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الامتحانات...", "Loading exams..."));
    examList.appendChild(loading);
    const { data: exams, error } = await client.from("exams")
      .select("id, grade, title, description, position")
      .eq("published", true).eq("grade", studentGrade).order("position");
    examList.textContent = "";
    if (error) {
      examList.appendChild(mk("p", "exam-muted", t("تعذر تحميل الامتحانات. حاول مرة أخرى بعد قليل.", "Could not load exams. Please try again shortly.")));
      return;
    }
    examTitleById = {};
    (exams || []).forEach(function (exam) {
      examTitleById[exam.id] = exam.title;
      const card = mk("article", "exam-card");
      card.appendChild(mk("h5", "", exam.title));
      if (exam.description) card.appendChild(mk("p", "", exam.description));
      const start = mk("button", "btn", t("ابدأ الامتحان", "Start exam"));
      start.type = "button";
      start.addEventListener("click", function () { startExam(exam); });
      card.appendChild(start);
      examList.appendChild(card);
    });
    if (!exams || !exams.length) examList.appendChild(mk("p", "exam-muted", t("لا توجد امتحانات منشورة لصفك حاليًا.", "There are no published exams for your grade yet.")));
    await loadExamResults();
  }

  async function startExam(exam) {
    examPlayer.hidden = false;
    examPlayer.textContent = "";
    examList.hidden = true;
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الأسئلة...", "Loading questions..."));
    examPlayer.appendChild(loading);
    const { data: questions, error } = await client.from("exam_questions")
      .select("id, position, question, options")
      .eq("exam_id", exam.id).order("position");
    examPlayer.textContent = "";
    if (error || !questions || !questions.length) {
      examPlayer.appendChild(mk("p", "exam-muted", t("تعذر تحميل أسئلة هذا الامتحان.", "Could not load this exam's questions.")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden = true; examList.hidden = false; }));
      return;
    }
    const safeQuestions = questions.filter(function (q) { return Array.isArray(q.options) && q.options.length >= 2; });
    if (safeQuestions.length !== questions.length) {
      examPlayer.appendChild(mk("p", "exam-muted", t("بعض الأسئلة غير مكتملة. أبلغ المدرس قبل بدء الامتحان.", "Some questions are incomplete. Please contact your teacher before taking this exam.")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden = true; examList.hidden = false; }));
      return;
    }
    const form = document.createElement("form");
    form.className = "exam-form";
    form.appendChild(mk("h5", "", exam.title));
    form.appendChild(mk("p", "exam-progress", t("عدد الأسئلة: ", "Questions: ") + safeQuestions.length));
    safeQuestions.forEach(function (q, index) {
      const field = document.createElement("fieldset");
      field.className = "exam-question";
      const legend = document.createElement("legend");
      legend.textContent = (index + 1) + ". " + q.question;
      field.appendChild(legend);
      q.options.forEach(function (option, choiceIndex) {
        const label = mk("label", "exam-choice");
        const radio = document.createElement("input");
        radio.type = "radio"; radio.name = "question-" + q.id; radio.value = String(choiceIndex); radio.required = true;
        label.append(radio, mk("span", "", String(option)));
        field.appendChild(label);
      });
      form.appendChild(field);
    });
    const controls = mk("div", "exam-controls");
    const submit = mk("button", "btn", t("تسليم الامتحان", "Submit exam"));
    submit.type = "submit";
    const cancel = admBtn(t("إلغاء", "Cancel"), "", function () { examPlayer.hidden = true; examList.hidden = false; });
    controls.append(submit, cancel);
    form.appendChild(controls);
    const status = mk("p", "auth-message"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    form.appendChild(status);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!form.reportValidity()) return;
      submit.disabled = true;
      status.textContent = t("جارٍ تصحيح إجاباتك وحفظ النتيجة...", "Grading your answers and saving the result...");
      const answers = safeQuestions.map(function (q) {
        const selected = form.querySelector('input[name="question-' + q.id + '"]:checked');
        return { question_id: q.id, selected_index: Number(selected.value) };
      });
      const { data, error } = await client.rpc("submit_exam", { p_exam_id: exam.id, p_answers: answers });
      if (error) {
        submit.disabled = false;
        status.textContent = t("تعذر تسليم الامتحان: ", "Could not submit the exam: ") + error.message;
        status.classList.add("error");
        return;
      }
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) {
        status.textContent = t("تم التسليم، لكن تعذر عرض النتيجة الآن.", "Submitted, but the result could not be displayed yet.");
        return;
      }
      const output = mk("div", "exam-result");
      output.appendChild(mk("strong", "", t("نتيجتك: ", "Your score: ") + result.score + " / " + result.total));
      form.replaceWith(output);
      await loadExamResults();
    });
    examPlayer.appendChild(form);
  }

  async function loadExamResults() {
    if (!studentGrade) return;
    const { data, error } = await client.from("exam_results")
      .select("id, exam_id, score, total, created_at").order("created_at", { ascending: false }).limit(10);
    examResults.hidden = false;
    examResultsList.textContent = "";
    if (error) {
      examResultsList.appendChild(mk("p", "exam-muted", t("تعذر تحميل نتائجك.", "Could not load your results.")));
      return;
    }
    if (!data || !data.length) {
      examResultsList.appendChild(mk("p", "exam-muted", t("لم تسلّم أي امتحان بعد.", "You have not submitted an exam yet.")));
      return;
    }
    data.forEach(function (r) {
      const card = mk("article", "exam-card");
      card.appendChild(mk("strong", "", examTitleById[r.exam_id] || t("امتحان", "Exam")));
      const when = new Date(r.created_at).toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG");
      card.appendChild(mk("p", "", t("الدرجة: ", "Score: ") + r.score + " / " + r.total + " · " + when));
      examResultsList.appendChild(card);
    });
  }

  async function refreshAdminExams() {
    const { data: exams, error } = await client.from("exams").select("id, grade, title, published, position").order("grade").order("position");
    if (error) { examAdminList.textContent = t("تعذر تحميل الامتحانات.", "Could not load exams."); return; }
    const first = mk("option", "", t("اختر الامتحان", "Choose an exam")); first.value = "";
    examAdminSelect.textContent = ""; examAdminSelect.appendChild(first);
    examAdminList.textContent = "";
    (exams || []).forEach(function (exam) {
      const option = mk("option", "", (GRADES[exam.grade] || exam.grade) + " — " + exam.title);
      option.value = exam.id; examAdminSelect.appendChild(option);
      const card = mk("article", "exam-admin-card");
      const row = mk("div", "adm-row");
      row.append(mk("strong", "", exam.title), mk("span", "adm-tag", GRADES[exam.grade] || exam.grade), mk("span", "adm-tag", exam.published ? t("منشور", "Published") : t("مخفي", "Hidden")));
      row.appendChild(admBtn(exam.published ? t("إخفاء", "Unpublish") : t("نشر", "Publish"), "", async function () {
        const { error: updateError } = await client.from("exams").update({ published: !exam.published }).eq("id", exam.id);
        if (updateError) admSay(t("تعذر تحديث حالة الامتحان: ", "Could not update exam: ") + updateError.message, "error");
        else { admSay(t("تم تحديث حالة الامتحان.", "Exam status updated."), "success"); refreshAdminExams(); }
      }));
      card.appendChild(row); examAdminList.appendChild(card);
    });
    if (!exams || !exams.length) examAdminList.appendChild(mk("p", "exam-muted", t("لم تُنشئ امتحانات بعد.", "No exams created yet.")));
  }

  document.getElementById("exam-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = event.target, values = new FormData(form);
    admSay(t("جارٍ إنشاء الامتحان...", "Creating exam..."));
    const { error } = await client.from("exams").insert({
      grade: values.get("grade"), title: String(values.get("title")).trim(),
      description: String(values.get("description") || "").trim(),
      published: form.elements.published.checked, position: Math.floor(Date.now() / 1000)
    });
    if (error) return admSay(t("تعذر إنشاء الامتحان: ", "Could not create exam: ") + error.message, "error");
    form.reset(); admSay(t("تم إنشاء الامتحان. أضف أسئلته من النموذج التالي.", "Exam created. Add its questions using the form below."), "success");
    await refreshAdminExams();
  });

  document.getElementById("exam-question-form").addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = event.target, values = new FormData(form);
    const options = String(values.get("options")).split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    const correctIndex = Number(values.get("correct_index")) - 1;
    if (options.length < 2 || correctIndex < 0 || correctIndex >= options.length) {
      return admSay(t("تأكد من وجود اختيارين على الأقل وأن رقم الإجابة الصحيحة يقع ضمنها.", "Enter at least two options and a correct-answer number within that range."), "error");
    }
    const examId = String(values.get("exam_id"));
    const { data: inserted, error } = await client.from("exam_questions").insert({
      exam_id: examId, question: String(values.get("question")).trim(), options: options, position: Math.floor(Date.now() / 1000)
    }).select("id").single();
    if (error) return admSay(t("تعذر إضافة السؤال: ", "Could not add question: ") + error.message, "error");
    const { error: answerError } = await client.from("exam_answers").insert({ question_id: inserted.id, correct_index: correctIndex });
    if (answerError) {
      await client.from("exam_questions").delete().eq("id", inserted.id);
      return admSay(t("لم تُحفظ الإجابة الصحيحة، وتم التراجع عن السؤال: ", "Could not save the correct answer; the question was rolled back: ") + answerError.message, "error");
    }
    const keepExam = examId;
    form.reset(); form.elements.exam_id.value = keepExam; form.elements.correct_index.value = "1";
    admSay(t("تمت إضافة السؤال والإجابة الصحيحة.", "Question and correct answer added."), "success");
  });

  async function refreshAdmin() {
    const { data: courses, error } = await client.from("courses").select("id, grade, title, published").order("grade").order("position");
    if (error) return admSay("تعذر تحميل الكورسات: " + error.message, "error");
    const { data: lessons } = await client.from("lessons").select("id, course_id, title, published").order("position");
    adminCourses = courses || []; adminLessons = lessons || [];
    updateWeeklyCourseChoices();
    admSelect.textContent = "";
    const first = mk("option", "", "اختر الكورس"); first.value = ""; admSelect.appendChild(first);
    admList.textContent = "";
    courses.forEach(function (c) {
      const o = mk("option", "", GRADES[c.grade] + " — " + c.title); o.value = c.id; admSelect.appendChild(o);
      const box = mk("div", "adm-c");
      const head = mk("div", "adm-row");
      const nm = mk("span", "", c.title + " (" + GRADES[c.grade] + ")");
      const st = mk("span", "adm-tag", c.published ? "منشور" : "مخفي");
      head.append(nm, st,
        admBtn(c.published ? "إخفاء" : "نشر", "", async function () { await client.from("courses").update({ published: !c.published }).eq("id", c.id); afterChange(); }),
        admBtn("حذف", "del", async function () { if (!confirm("حذف الكورس وكل دروسه؟")) return; await client.from("courses").delete().eq("id", c.id); afterChange(); }));
      box.appendChild(head);
      (lessons || []).filter(function (l) { return l.course_id === c.id; }).forEach(function (l) {
        const r = mk("div", "adm-row");
        r.append(mk("span", "", "▶ " + l.title), mk("span", "adm-tag", l.published ? "منشور" : "مخفي"),
          admBtn(l.published ? "إخفاء" : "نشر", "", async function () { await client.from("lessons").update({ published: !l.published }).eq("id", l.id); afterChange(); }),
          admBtn("حذف", "del", async function () { if (!confirm("حذف الدرس؟")) return; await client.from("lessons").delete().eq("id", l.id); afterChange(); }));
        box.appendChild(r);
      });
      admList.appendChild(box);
    });
  }
  function updateWeeklyCourseChoices() {
    const grade = weeklyGradeSelect.value;
    weeklyCourseSelect.textContent = "";
    const first = mk("option", "", t("اختر الكورس", "Choose a course")); first.value = ""; weeklyCourseSelect.appendChild(first);
    adminCourses.filter(function(c){ return c.grade === grade; }).forEach(function(c){const o=mk("option","",c.title);o.value=c.id;weeklyCourseSelect.appendChild(o);});
    updateWeeklyLessonChoices();
  }
  function updateWeeklyLessonChoices() {
    weeklyLessonSelect.textContent = "";
    const first=mk("option","",t("اختر الدرس", "Choose a lesson"));first.value="";weeklyLessonSelect.appendChild(first);
    adminLessons.filter(function(l){return l.course_id===weeklyCourseSelect.value && l.published;}).forEach(function(l){const o=mk("option","",l.title);o.value=l.id;weeklyLessonSelect.appendChild(o);});
  }
  weeklyGradeSelect.addEventListener("change", updateWeeklyCourseChoices);
  weeklyCourseSelect.addEventListener("change", updateWeeklyLessonChoices);

  async function refreshWeeklyAdmin() {
    const {data:items,error}=await client.from("weekly_lesson_plan").select("id, grade, lesson_id, week_start, position").order("week_start",{ascending:false}).order("position");
    weeklyAdminList.textContent="";
    if(error){weeklyAdminList.appendChild(mk("p","exam-muted",t("تعذر تحميل الخطة الأسبوعية. شغّل إعداد قاعدة البيانات أولًا.","Could not load the weekly plan. Apply the database setup first.")));return;}
    const byId={};adminLessons.forEach(function(l){byId[l.id]=l;});
    (items||[]).forEach(function(item){
      const lesson=byId[item.lesson_id];
      const row=mk("div","exam-admin-card"), line=mk("div","adm-row");
      line.append(mk("strong","",lesson?lesson.title:t("درس محذوف","Deleted lesson")),mk("span","adm-tag",GRADES[item.grade]||item.grade),mk("span","adm-tag",item.week_start));
      line.appendChild(admBtn(t("حذف من الخطة","Remove from plan"),"del",async function(){if(!confirm(t("تحذف هذا الدرس من الخطة الأسبوعية؟","Remove this lesson from the weekly plan?")))return;const {error:delError}=await client.from("weekly_lesson_plan").delete().eq("id",item.id);if(delError)admSay(t("تعذر الحذف: ","Could not delete: ")+delError.message,"error");else{admSay(t("تم حذف الدرس من الخطة.","Lesson removed from the plan."),"success");refreshWeeklyAdmin();}}));
      row.appendChild(line);weeklyAdminList.appendChild(row);
    });
    if(!items||!items.length)weeklyAdminList.appendChild(mk("p","exam-muted",t("لم تضف دروسًا للخطة الأسبوعية بعد.","No lessons have been added to the weekly plan yet.")));
  }
  weeklyForm.addEventListener("submit",async function(event){
    event.preventDefault();const values=new FormData(weeklyForm),grade=String(values.get("grade")),courseId=String(values.get("course_id")),lessonId=String(values.get("lesson_id")),weekStart=String(values.get("week_start"));
    const lesson=adminLessons.find(function(l){return l.id===lessonId;});
    if(!lesson||lesson.course_id!==courseId||!lesson.published)return admSay(t("اختر درسًا منشورًا من الكورس المحدد.","Choose a published lesson from the selected course."),"error");
    admSay(t("جارٍ إضافة الدرس إلى الخطة...","Adding lesson to the plan..."));
    const {error}=await client.from("weekly_lesson_plan").insert({grade:grade,lesson_id:lessonId,week_start:weekStart,position:Number(values.get("position")||0)});
    if(error)return admSay(t("تعذر إضافة الدرس: ","Could not add lesson: ")+error.message,"error");
    const keepGrade=grade;weeklyForm.reset();weeklyGradeSelect.value=keepGrade;updateWeeklyCourseChoices();admSay(t("تمت إضافة الدرس إلى الخطة الأسبوعية.","Lesson added to the weekly plan."),"success");refreshWeeklyAdmin();
  });
  function afterChange() { refreshAdmin(); loadCourses(); }

  async function loadAdmin(user) {
    adminPanel.hidden = true;
    const { data } = await client.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    if (!data) return;
    adminPanel.hidden = false;
    await refreshAdmin();
    refreshAdminExams();
    refreshWeeklyAdmin();
  }

  document.getElementById("course-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const f = e.target, v = new FormData(f);
    admSay("جارٍ الحفظ...");
    const { error } = await client.from("courses").insert({
      grade: v.get("grade"), title: String(v.get("title")).trim(), description: String(v.get("description") || "").trim(),
      published: f.elements.published.checked, position: Math.floor(Date.now() / 1000)
    });
    if (error) return admSay("تعذر الحفظ: " + error.message, "error");
    f.reset(); f.elements.published.checked = true; admSay("تمت إضافة الكورس.", "success"); afterChange();
  });

  document.getElementById("lesson-form").addEventListener("submit", async function (e) {
    e.preventDefault();
    const f = e.target, v = new FormData(f);
    if (!youtubeId(v.get("youtube_url"))) return admSay("رابط يوتيوب غير صحيح.", "error");
    admSay("جارٍ الحفظ...");
    const { error } = await client.from("lessons").insert({
      course_id: v.get("course_id"), title: String(v.get("title")).trim(), youtube_url: String(v.get("youtube_url")).trim(),
      published: f.elements.published.checked, position: Math.floor(Date.now() / 1000)
    });
    if (error) return admSay("تعذر الحفظ: " + error.message, "error");
    const keep = f.elements.course_id.value;
    f.reset(); f.elements.published.checked = true; f.elements.course_id.value = keep;
    admSay("تمت إضافة الدرس.", "success"); afterChange();
  });

  async function loadProfile(user) {
    const { data, error } = await client
      .from("profiles")
      .select("full_name, grade")
      .eq("id", user.id)
      .single();

    if (error) {
      say("تم تسجيل الدخول، لكن تعذر تحميل الملف الشخصي. تأكد من تطبيق ملف إعداد قاعدة البيانات.", "error");
      return;
    }

    setDailyReminderAccount(user.id);
    loginForm.hidden = true;
    signupForm.hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    dashboard.hidden = false;
    const name = data.full_name || userPhone(user);
    document.getElementById("student-welcome").textContent = "أهلًا، " + name;
    const grades = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
    document.getElementById("student-details").textContent =
      "الموبايل: " + userPhone(user) + (data.grade ? " — الصف: " + (grades[data.grade] || data.grade) : "");
    say("تم تسجيل الدخول بنجاح.", "success");
    await loadCourses();
    loadStudentWeeklyPlan(data.grade);
    loadStudentExams(data.grade);
    loadAdmin(user);
  }

  function showRecovery() {
    loginForm.hidden = true;
    signupForm.hidden = true;
    dashboard.hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    recoveryForm.hidden = false;
    say("اكتب كلمة المرور الجديدة.");
  }

  async function refreshSession() {
    const { data } = await client.auth.getSession();
    if (!data.session) return;
    if (isRecovery) return showRecovery();
    await loadProfile(data.session.user);
  }

  recoveryForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const password = String(new FormData(recoveryForm).get("password"));
    say("جارٍ حفظ كلمة المرور...");
    const { data, error } = await client.auth.updateUser({ password: password });
    if (error) return say(error.message, "error");
    recoveryForm.hidden = true;
    recoveryForm.reset();
    history.replaceState(null, "", window.location.pathname);
    await loadProfile(data.user);
    say("تم تغيير كلمة المرور بنجاح.", "success");
  });


  const PHONE_DOMAIN = "gmail.com"; // internal login identity only; no emails are sent to it
  function phoneToEmail(raw) {
    let d = String(raw).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; })
      .replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }).replace(/\D/g, "");
    if (d.indexOf("0020") === 0) d = d.slice(4);
    if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    if (!/^01[0125]\d{8}$/.test(d)) return null;
    return { phone: d, email: "englirise." + d + "@" + PHONE_DOMAIN };
  }
  function userPhone(u) {
    const m = u.user_metadata && u.user_metadata.phone;
    if (m) return m;
    const x = /^englirise\.(\d+)@/.exec(u.email || "");
    return x ? x[1] : "";
  }
  function arErr(msg) {
    msg = String(msg || "");
    if (/invalid login credentials/i.test(msg)) return "رقم الموبايل أو كلمة المرور غلط.";
    if (/already registered|already been registered/i.test(msg)) return "الرقم ده مسجّل قبل كده. سجّل دخول بدل ما تعمل حساب جديد.";
    if (/not confirmed/i.test(msg)) return "الحساب لسه مش مفعّل. كلّم الأستاذ.";
    if (/password should be/i.test(msg)) return "كلمة المرور ضعيفة. اكتب 8 أحرف على الأقل.";
    if (/rate limit|too many/i.test(msg)) return "محاولات كتير. استنى شوية وجرّب تاني.";
    if (/invalid/i.test(msg) && /email/i.test(msg)) return "تعذر إنشاء الحساب (خطأ في إعداد النظام). ابلغ الأستاذ.";
    return msg;
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = new FormData(loginForm);
    say("جارٍ تسجيل الدخول...");
    const id = phoneToEmail(form.get("phone"));
    if (!id) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).", "error");
    const { data, error } = await client.auth.signInWithPassword({
      email: id.email,
      password: String(form.get("password"))
    });
    if (error) return say(arErr(error.message), "error");
    await loadProfile(data.user);
  });

  signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = new FormData(signupForm);
    say("جارٍ إنشاء الحساب...");
    const id = phoneToEmail(form.get("phone"));
    if (!id) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).", "error");
    const fullName = String(form.get("full_name")).trim();
    const grade = String(form.get("grade"));
    const password = String(form.get("password"));
    const { data, error } = await client.auth.signUp({
      email: id.email,
      password: password,
      options: {
        data: { full_name: fullName, grade: grade, phone: id.phone }
      }
    });
    if (error) return say(arErr(error.message), "error");
    if (data.session) {
      say("تم إنشاء الحساب. جاري تجهيز ملفك...", "success");
      await loadProfile(data.user);
    } else {
      showTab("login");
      say("تم إنشاء الحساب. سجّل دخولك برقم الموبايل وكلمة المرور.", "success");
    }
  });

  document.getElementById("forgot-password").addEventListener("click", function () {
    say("لو نسيت كلمة المرور، كلّم الأستاذ على تليجرام أو واتساب وهيغيّرها لك.", "success");
  });

  signoutButton.addEventListener("click", async function () {
    const { error } = await client.auth.signOut();
    if (error) return say(error.message, "error");
    setDailyReminderAccount(null);
    dashboard.hidden = true;
    myCourses.hidden = true; adminPanel.hidden = true;
    weeklyPlan.hidden = true; weeklyPlanEntries = []; weeklyPlanList.textContent = "";
    document.querySelector(".auth-tabs").hidden = false;
    showTab("login");
    say("تم تسجيل الخروج.", "success");
  });

  client.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY") showRecovery();
    if (event === "SIGNED_OUT") {
      setDailyReminderAccount(null);
      myCourses.hidden = true; adminPanel.hidden = true;
      weeklyPlan.hidden = true; weeklyPlanEntries = []; weeklyPlanList.textContent = "";
      recoveryForm.hidden = true;
      dashboard.hidden = true;
      document.querySelector(".auth-tabs").hidden = false;
      showTab("login");
    }
  });

  refreshSession();
})();
