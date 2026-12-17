(function () {
  /* عناصر اللوحة القديمة اتشالت من الصفحة؛ أي إشارة ليها بترجع عنصر وهمي مش في الصفحة
     عشان كود اللوحة القديمة يفضل يشتغل من غير أخطاء، من غير ما يأثر على صفحة الطالب. */
  function ghostEl() { return document.createElement("form"); }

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

  /* navigator.locks: supabase-js بيقفل قفل مشترك حوالين قراءة/تحديث الجلسة، ولو
     القفل ده اتعلق (تبويب اتقفل في نص التحديث) كل نداء بعد كده بيستنى للأبد —
     ده اللي بيخلي sb.from().select() يعلّق أكتر من ٣٠ ثانية بينما fetch عادي
     بيرجع في أقل من ثانية. قفل بيمرّر النداء على طول بيشيل التعليق ده. */
  const passthroughLock = function (name, acquireTimeout, fn) { return fn(); };
  window.__engAuthLock = passthroughLock;
  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: window.localStorage, lock: passthroughLock }
  }); window.__sb = client;
  const authTabs = document.querySelector(".auth-tabs");
  // Do not flash the login form while Supabase is restoring the saved session.
  loginForm.hidden = true;
  signupForm.hidden = true;
  if (authTabs) authTabs.hidden = true;
  say("جارٍ استعادة جلسة الدخول...");
  let profileGeneration = 0;
  let activeProfileUid = null;
  let signingOut = false;
  function withTimeout(promise, label, milliseconds) {
    let timer;
    return Promise.race([
      Promise.resolve(promise),
      new Promise(function (_, reject) {
        timer = window.setTimeout(function () { reject(new Error(label)); }, milliseconds);
      })
    ]).finally(function () { if (timer) window.clearTimeout(timer); });
  }
  function isCurrentProfile(generation, userId) {
    return generation === profileGeneration && activeProfileUid === userId;
  }

  function youtubeId(url) {
    const m = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
  }

  const myCourses = document.getElementById("my-courses");
  const coursesList = document.getElementById("courses-list");
  const player = document.getElementById("lesson-player");

  let progress = new Set(), progressOK = false, current = null, lessonDates = [];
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
  const weeklyContinue = document.getElementById("weekly-continue");
  const weeklyContinueNote = document.getElementById("weekly-continue-note");
  const weeklyContinueLesson = document.getElementById("weekly-continue-lesson");
  const weeklyContinueAction = document.getElementById("weekly-continue-action");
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
  let continueLessonTarget = null;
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

  if (weeklyContinueAction) weeklyContinueAction.addEventListener("click", function () {
    const lessonRef = lessonRefs.find(function (r) { return r.l.id === continueLessonTarget; });
    if (lessonRef) lessonRef.btn.click();
  });

  // Days (device local calendar days) since the student last marked a lesson done. Null when nothing is done yet.
  function lastLessonGapDays() {
    if (!lessonDates.length) return null;
    let newest = 0;
    lessonDates.forEach(function (v) { const ts = new Date(v).getTime(); if (ts > newest) newest = ts; });
    if (!newest) return null;
    const last = new Date(newest);
    const a = new Date(last.getFullYear(), last.getMonth(), last.getDate());
    const b = new Date(); b.setHours(0, 0, 0, 0);
    return Math.round((b - a) / 86400000);
  }

  function pulseWeeklyHaptics() {
    if (!weeklyHapticsToggle || !weeklyHapticsToggle.checked || typeof navigator.vibrate !== "function") return;
    try { navigator.vibrate(35); } catch (e) {}
  }

  function burstWeeklyConfetti() {
    if (!weeklyConfettiLayer || !window.matchMedia || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (weeklyConfettiTimer) window.clearTimeout(weeklyConfettiTimer);
    weeklyConfettiLayer.textContent = "";
    const palette = ["var(--brand-500)", "#35C995", "#E58B8B", "#FFD166"];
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

  async function loadProgress(generation, userId) {
    const { data, error } = await client.from("lesson_progress").select("lesson_id, completed_at");
    if (generation !== undefined && !isCurrentProfile(generation, userId)) return false;
    progressOK = !error;
    progress = new Set(error ? [] : (data || []).map(function (r) { return r.lesson_id; }));
    lessonDates = error ? [] : (data || []).map(function (r) { return r.completed_at; });
    return true;
  }

  // Study streak and badges. Uses only the student's own rows (lesson_progress.completed_at, exam_results.created_at).
  // A study day = a day (device local time) with a lesson marked done or an exam submitted. No login tracking.
  async function loadAchievements(generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    const card = document.getElementById("ach-card");
    if (!card) return;
    const ex = await client.from("exam_results").select("score, total, created_at");
    if (isStale()) return;
    if (!progressOK || ex.error) { card.hidden = true; return; }
    const exams = ex.data || [];
    const days = new Set();
    let challengeDays = [];
    try {
      const ch = await client.from("daily_challenge_results").select("day").eq("correct", true);
      if (isStale()) return;
      if (!ch.error && ch.data) challengeDays = ch.data.map(function (r) { return String(r.day); });
    } catch (chError) {}
    // Frozen days (streak freeze): a day the student protected keeps the chain alive
    // without counting as a study day.
    const frozen = new Set();
    try {
      const fz = await client.from("streak_freezes").select("day");
      if (isStale()) return;
      if (!fz.error && fz.data) fz.data.forEach(function (r) { frozen.add(String(r.day)); });
    } catch (fzError) {}
    /* إملاء كلمات الدرس الناجح يوم مذاكرة كمان، عشان السلسلة تتحسب من نفس الأيام. */
    let dictationDates = [];
    try {
      const dd = await client.from("lesson_dictation_results").select("created_at,pct").gte("pct", 60);
      if (isStale()) return;
      if (!dd.error && dd.data) dictationDates = dd.data.map(function (r) { return r.created_at; });
    } catch (ddError) {}
    lessonDates.concat(exams.map(function (r) { return r.created_at; })).concat(challengeDays).concat(dictationDates).forEach(function (v) {
      const d = new Date(v);
      if (!isNaN(d)) days.add(localDateKey(d));
    });
    const day = new Date(); day.setHours(12, 0, 0, 0);
    // today not studied yet: streak still alive until midnight (a frozen today counts too)
    if (!days.has(localDateKey(day)) && !frozen.has(localDateKey(day))) day.setDate(day.getDate() - 1);
    let streak = 0;
    while (days.has(localDateKey(day)) || frozen.has(localDateKey(day))) {
      if (days.has(localDateKey(day))) streak++;
      day.setDate(day.getDate() - 1);
    }
    const doneToday = days.has(localDateKey(new Date()));
    document.getElementById("ach-streak-num").textContent = String(streak);
    document.getElementById("ach-streak-note").textContent = streak === 0
      ? "خلّص درس أو سلّم امتحان النهارده عشان تبدأ سلسلتك."
      : (doneToday ? "برافو! كمّل بكرة عشان السلسلة تفضل." : "ذاكر النهارده عشان السلسلة ما تنقطعش.");
    const lessons = lessonDates.length;
    const best = exams.reduce(function (m, r) { return r.total ? Math.max(m, r.score * 100 / r.total) : m; }, 0);
    const qz = await client.from("lesson_quiz_results").select("score, total");
    if (isStale()) return;
    const quizRows = qz.error ? [] : (qz.data || []);
    const quizBest = quizRows.reduce(function (m, r) { return r.total ? Math.max(m, r.score * 100 / r.total) : m; }, 0);
    const badges = [
      ["أول درس", lessons >= 1], ["5 دروس", lessons >= 5], ["25 درس", lessons >= 25],
      ["أول امتحان", exams.length >= 1], ["امتحان 90%+", best >= 90],
      ["أول تدريب", quizRows.length >= 1], ["تدريب بدرجة كاملة", quizBest >= 100],
      ["3 أيام متتالية", streak >= 3], ["7 أيام متتالية", streak >= 7]
    ];
    const cal = document.getElementById("ach-cal");
    if (cal) {
      cal.textContent = "";
      const today = new Date(); today.setHours(0, 0, 0, 0);
      for (let i = 20; i >= 0; i--) {
        const d = new Date(today); d.setDate(d.getDate() - i);
        const dot = mk("span", "ach-day" + (days.has(localDateKey(d)) ? " on" : ""));
        dot.title = localDateKey(d);
        cal.appendChild(dot);
      }
    }
    const box = document.getElementById("ach-badges");
    box.textContent = "";
    badges.forEach(function (b) { box.appendChild(mk("span", "ach-badge " + (b[1] ? "on" : "off"), (b[1] ? "🏅 " : "🔒 ") + b[0])); });
    card.hidden = false;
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
  // "كمّل من هنا" nudge: shows when the student still has an open lesson that is already due,
  // has not marked any lesson done for 2+ days, and has no late lesson (the overdue banner covers that case).
  // Uses only data already loaded for the weekly plan (weekly_lesson_plan + lesson_progress).
  function renderContinueNudge(due, oldestLateRef) {
    if (!weeklyContinue) return;
    const openDue = due.filter(function (x) { return !progress.has(x.lesson_id); })
      .sort(function (a, b) { return a.week_start.localeCompare(b.week_start) || a.position - b.position; });
    const nextEntry = openDue[0] || null;
    const nextRef = nextEntry ? lessonRefs.find(function (r) { return r.l.id === nextEntry.lesson_id; }) : null;
    continueLessonTarget = nextRef ? nextRef.l.id : null;
    const gap = lastLessonGapDays();
    const show = Boolean(nextRef) && progressOK && !oldestLateRef && gap !== null && gap >= 2;
    weeklyContinue.hidden = !show;
    if (!show) return;
    if (weeklyContinueLesson) weeklyContinueLesson.textContent = nextEntry.title || nextRef.l.title;
    if (weeklyContinueNote) {
      weeklyContinueNote.textContent = gap === 2
        ? t("آخر درس خلّصته كان من يومين.", "Your last completed lesson was 2 days ago.")
        : t("آخر درس خلّصته كان من " + gap + " أيام.", "Your last completed lesson was " + gap + " days ago.");
    }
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
    renderContinueNudge(due, oldestLateRef);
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
      main.append(mk("strong", "", entry.title), mk("small", "", entry.course_title + " · " + new Date(entry.week_start+"T00:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG-u-nu-latn", {day:"numeric",month:"short"})));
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
        main.append(mk("strong","",entry.title),mk("small","",entry.course_title+" · "+new Date(entry.week_start+"T00:00:00").toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG-u-nu-latn",{day:"numeric",month:"short"})));
        row.append(main,mk("span","weekly-badge upcoming",t("قادم", "Upcoming"))); weeklyPlanList.appendChild(row);
      });
    }
    if (!open.length && visible.length) weeklyPlanList.prepend(mk("p","weekly-empty",t("ممتاز! أنهيت كل دروس الخطة حتى الآن.","Great work! You have completed all scheduled lessons so far.")));
  }
  async function loadStudentWeeklyPlan(grade, generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    weeklyPlan.hidden = !grade;
    if (!grade) return;
    weeklyPlanList.textContent = ""; weeklyPlanList.appendChild(mk("p","weekly-empty",t("جارٍ تحميل الخطة...","Loading your plan...")));
    const {data,error}=await client.from("weekly_lesson_plan").select("id, grade, lesson_id, week_start, position").eq("grade",grade).order("week_start").order("position");
    if (isStale()) return;
    if (error) { weeklyPlanEntries=[]; weeklyPlan.hidden=true; weeklyPlanList.textContent=""; return; }
    weeklyPlanEntries=(data||[]).map(function (entry) {
      const ref=lessonRefs.find(function (r) { return r.l.id===entry.lesson_id; });
      if (!ref) return null;
      const course=courseRefs.find(function (c) { return c.id===ref.l.course_id; });
      return Object.assign({},entry,{title:ref.l.title,course_title:course ? course.title : t("الكورس","Course")});
    }).filter(Boolean);
    renderWeeklyPlan();
  }

  let progressSavePending = false;
  doneBtn.addEventListener("click", async function () {
    const lessonId = current;
    const generation = profileGeneration;
    const userId = activeProfileUid;
    if (!lessonId || !userId || progressSavePending) return;
    const had = progress.has(lessonId);
    progressSavePending = true;
    doneBtn.disabled = true;
    doneBtn.setAttribute("aria-busy", "true");
    try {
      const q = client.from("lesson_progress");
      const { error } = had
        ? await q.delete().eq("lesson_id", lessonId)
        : await q.insert({ lesson_id: lessonId });
      if (!isCurrentProfile(generation, userId)) return;
      if (error) {
        say("تعذر حفظ التقدّم: " + error.message, "error");
        return;
      }
      if (had) progress.delete(lessonId); else progress.add(lessonId);
      if (!(await loadProgress(generation, userId))) return;
      paint();
      loadAchievements(generation, userId);
    } catch (error) {
      if (isCurrentProfile(generation, userId)) {
        say("تعذر حفظ التقدّم. حاول مرة أخرى.", "error");
      }
    } finally {
      progressSavePending = false;
      doneBtn.disabled = false;
      doneBtn.removeAttribute("aria-busy");
    }
  });

  function playLesson(btn, id, lessonId) {
    if (typeof window.__openLesson === "function") { window.__openLesson(lessonId); return; }
    if (!id) {
      // The link comes from the server only when the lesson is open for this student;
      // a locked lesson sends him to the lesson page, which explains and offers the ask.
      client.rpc("lesson_video", { p_lesson: lessonId }).then(function (r) {
        const yid = youtubeId((!r.error && r.data) || "");
        if (!yid) { location.href = "course.html#l-" + lessonId; return; }
        playLesson(btn, yid, lessonId);
      });
      return;
    }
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

  async function loadCourses(generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    const { data: courses, error } = await client
      .from("courses").select("id, title, description").eq("published", true).neq("grade", "skills").order("position");
    if (isStale()) return;
    if (error) { myCourses.hidden = true; adminPanel.hidden = true; return; }
    const { data: lessons } = await client
      .from("lessons").select("id, course_id, title, has_video").eq("published", true).order("position");
    if (isStale()) return;
    if (!(await loadProgress(generation, userId))) return;
    loadAchievements(generation, userId);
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
      const open = document.createElement("a"); open.className = "btn course-open"; open.href = "course.html#c-" + c.id; open.innerHTML = "<span>افتح الكورس</span>"; card.append(open);
      const ids = [];
      (lessons || []).filter(function (l) { return l.course_id === c.id; }).forEach(function (l) {
        if (!l.has_video) return;
        const b = document.createElement("button");
        b.type = "button"; b.className = "lesson-btn";
        b.addEventListener("click", function () { playLesson(b, null, l.id); });
        card.appendChild(b);
        ids.push(l.id); lessonRefs.push({ btn: b, l: l });
      });
      courseRefs.push({ id: c.id, title: c.title, ids: ids, fill: fill, note: note, bar: bar });
      coursesList.appendChild(card);
    });
    paint();
    myCourses.hidden = false;
  }

  const adminPanel = (document.getElementById("admin-panel") || ghostEl());
  const admMsg = (document.getElementById("adm-msg") || ghostEl());
  const admList = (document.getElementById("adm-list") || ghostEl());
  const admSelect = (document.getElementById("adm-course-select") || ghostEl());
  const GRADES = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
  (function(){const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+((6-d.getDay()+7)%7));const field=(document.getElementById("weekly-date") || ghostEl());if(field)field.value=localDateKey(d);})();
  const examAdminList = (document.getElementById("exam-admin-list") || ghostEl());
  const examAdminSelect = (document.getElementById("adm-exam-select") || ghostEl());
  const examAdminResultsList = (document.getElementById("exam-admin-results-list") || ghostEl());
  const examResultsFilter = (document.getElementById("exam-results-filter") || ghostEl());
  const examResultsExportButton = (document.getElementById("exam-results-export") || ghostEl());
  const examResultsRefreshButton = (document.getElementById("exam-results-refresh") || ghostEl());
  const examResultsSummary = (document.getElementById("exam-results-summary") || ghostEl());
  const examResultsSummaryGrid = (document.getElementById("exam-results-summary-grid") || ghostEl());
  const studentExams = document.getElementById("student-exams");
  const examList = document.getElementById("exam-list");
  const examPlayer = document.getElementById("exam-player");
  const examResults = document.getElementById("exam-results");
  const examResultsList = document.getElementById("exam-results-list");
  const examRefreshButton = (document.getElementById("exam-refresh") || ghostEl());
  const examNotificationToggle = document.getElementById("exam-notification-toggle");
  const examNotificationNote = document.getElementById("exam-notification-note");
  const examBankExportButton = (document.getElementById("exam-bank-export") || ghostEl());
  const examInsights = document.getElementById("student-exam-insights");
  let examNotificationUserId = null;
  let examOpenTimers = [];
  const examQuestionForm = (document.getElementById("exam-question-form") || ghostEl());
  const examOptionFields = (document.getElementById("exam-option-fields") || ghostEl());
  const examCorrectIndex = (document.getElementById("exam-correct-index") || ghostEl());
  const examAddOptionButton = (document.getElementById("exam-add-option") || ghostEl());
  const examQuestionList = (document.getElementById("exam-question-list") || ghostEl());
  const examEditorNote = (document.getElementById("exam-editor-note") || ghostEl());
  const examCsvFile = (document.getElementById("exam-csv-file") || ghostEl());
  const examCsvPreview = (document.getElementById("exam-csv-preview") || ghostEl());
  const examCsvImportButton = (document.getElementById("exam-csv-import") || ghostEl());
  const examCsvSaveToBank = (document.getElementById("exam-csv-save-to-bank") || ghostEl());
  const examBankList = (document.getElementById("exam-bank-list") || ghostEl());
  const examBankUnit = (document.getElementById("exam-bank-unit") || ghostEl());
  const examBankDifficulty = (document.getElementById("exam-bank-difficulty") || ghostEl());
  const examBankSearch = (document.getElementById("exam-bank-search") || ghostEl());
  const examPreviewDialog = document.getElementById("exam-preview-dialog");
  const examPreviewBody = document.getElementById("exam-preview-body");
  const weeklyForm = (document.getElementById("weekly-plan-form") || ghostEl());
  const weeklyGradeSelect = (document.getElementById("weekly-grade") || ghostEl());
  const weeklyCourseSelect = (document.getElementById("weekly-course") || ghostEl());
  const weeklyLessonSelect = (document.getElementById("weekly-lesson") || ghostEl());
  const weeklyAdminList = (document.getElementById("weekly-admin-list") || ghostEl());
  let adminCourses = [], adminLessons = [];
  let adminExamRecords = [], currentAdminQuestions = [], selectedAdminExamId = "";
  let adminResultLoadToken = 0;
  let currentAdminResultsForExport = [];
  let pendingCsvQuestions = [];
  let csvReadToken = 0;
  let adminBankQuestions = [];
  let adminBankPage = 0;
  let bankLoadToken = 0;
  const ADMIN_BANK_PAGE_SIZE = 50;
  const MAX_EXAM_OPTIONS = 8;
  let studentGrade = null;
  let examTitleById = {};
  function t(ar, en) { return document.documentElement.lang === "en" ? en : ar; }
  function admSay(t, type) { admMsg.textContent = t; admMsg.className = "auth-message" + (type ? " " + type : ""); }
  function mk(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; }
  function admBtn(label, cls, fn) { const b = mk("button", cls, label); b.type = "button"; b.addEventListener("click", fn); return b; }

  async function loadStudentExams(grade, generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    studentGrade = grade || null;
    studentExams.hidden = !studentGrade;
    examPlayer.hidden = true;
    if (!studentGrade) return;
    examList.textContent = "";
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الامتحانات...", "Loading exams..."));
    examList.appendChild(loading);
    const { data: exams, error } = await client.from("exams")
      .select("id, grade, title, description, position, created_at, opens_at, closes_at, duration_minutes, shuffle_questions, shuffle_options, bank_draw_count")
      .eq("published", true).eq("grade", studentGrade).order("position");
    if (isStale()) return;
    examList.textContent = "";
    if (error) {
      examList.appendChild(mk("p", "exam-muted", t("تعذر تحميل الامتحانات. حاول مرة أخرى بعد قليل.", "Could not load exams. Please try again shortly.")));
      return;
    }
    examTitleById = {};
    // نتايج الطالب ومحاولاته وعدد أسئلة كل امتحان. كلها قراءات للطالب نفسه؛
    // ولو أي واحدة فشلت الشاشة بتكمل من غير الأرقام بدل ما توقف.
    const examIds = (exams || []).map(function (e) { return e.id; });
    const resultsByExam = {}, attemptsByExam = {}, qCountByExam = {};
    if (examIds.length) {
      const bundle = await Promise.all([
        client.from("exam_results").select("exam_id, score, total, created_at, answers").in("exam_id", examIds),
        client.from("exam_attempts").select("exam_id, started_at, expires_at").in("exam_id", examIds),
        client.rpc("exam_question_counts", { p_grade: studentGrade })
      ]);
      if (isStale()) return;
      ((bundle[0] && bundle[0].data) || []).forEach(function (r) {
        (resultsByExam[r.exam_id] = resultsByExam[r.exam_id] || []).push(r);
      });
      Object.keys(resultsByExam).forEach(function (k) {
        resultsByExam[k].sort(function (a, b) { return new Date(b.created_at) - new Date(a.created_at); });
      });
      ((bundle[1] && bundle[1].data) || []).forEach(function (r) {
        attemptsByExam[r.exam_id] = r;
      });
      ((bundle[2] && bundle[2].data) || []).forEach(function (r) {
        qCountByExam[r.exam_id] = Number(r.q_count || 0);
      });
    }
    examOpenTimers.forEach(window.clearTimeout); examOpenTimers = [];
    const tableWrap = mk("div", "exam-tablewrap");
    const table = mk("table", "exam-table");
    const thead = mk("thead");
    const hr = mk("tr");
    [t("الامتحان", "Exam"), t("تاريخ الإضافة", "Added"), t("الوقت المستغرق", "Time spent"), t("عدد الأسئلة", "Questions"), t("النتيجة", "Result"), t("الحالة", "Status")].forEach(function (h) { hr.appendChild(mk("th", "", h)); });
    thead.appendChild(hr); table.appendChild(thead);
    const tbody = mk("tbody"); table.appendChild(tbody); tableWrap.appendChild(table);
    examList.appendChild(tableWrap);
    (exams || []).forEach(function (exam) {
      examTitleById[exam.id] = exam.title;
      const results = resultsByExam[exam.id] || [];
      const attempt = attemptsByExam[exam.id] || null;
      const pctOf = function (r) { return r && r.total ? Math.round((r.score / r.total) * 100) : 0; };
      const bestPct = results.length ? Math.max.apply(null, results.map(pctOf)) : null;
      const qCount = qCountByExam[exam.id] || 0;
      const done = results[0] || null;
      const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG";
      const opensMs = exam.opens_at ? new Date(exam.opens_at).getTime() : 0;
      const closesMs = exam.closes_at ? new Date(exam.closes_at).getTime() : 0;
      const isUpcoming = opensMs > Date.now();
      const expiresMs = attempt && attempt.expires_at ? new Date(attempt.expires_at).getTime() : 0;
      const attemptExpired = !!(attempt && expiresMs && Date.now() > expiresMs + 30000);
      const inProgress = !!(attempt && !done && !attemptExpired);

      const fmtDur = function (secs) {
        if (secs === null || secs === undefined || isNaN(secs)) return "—";
        const m = Math.floor(secs / 60), s2 = Math.floor(secs % 60);
        return m + t(" د ", "m ") + (s2 < 10 ? "0" : "") + s2 + t(" ث", "s");
      };
      let spentSecs = null;
      if (attempt && done) spentSecs = (new Date(done.created_at).getTime() - new Date(attempt.started_at).getTime()) / 1000;
      else if (attempt) spentSecs = (Date.now() - new Date(attempt.started_at).getTime()) / 1000;
      if (spentSecs !== null && spentSecs < 0) spentSecs = 0;

      const tr = mk("tr", "exam-row");
      if (inProgress) tr.classList.add("in-progress");

      const nameCell = mk("td", "exam-name-cell");
      const toggle = mk("button", "exam-name-btn", exam.title);
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", "false");
      nameCell.appendChild(toggle);
      const chev = mk("span", "exam-chev", "▾");
      nameCell.appendChild(chev);
      tr.appendChild(nameCell);

      tr.appendChild(mk("td", "exam-td-date", exam.created_at ? new Date(exam.created_at).toLocaleDateString(locale) : "—"));
      tr.appendChild(mk("td", "exam-td-time", fmtDur(spentSecs)));
      tr.appendChild(mk("td", "exam-td-count", qCount ? String(qCount) : "—"));
      tr.appendChild(mk("td", "exam-td-score", done ? pctOf(done) + "٪" : "—"));

      const statusCell = mk("td", "exam-td-status");
      if (done) {
        const b = mk("button", "btn exam-act", t("شوف نتيجتك", "See result"));
        b.type = "button";
        b.addEventListener("click", function () { reopenExamResult(exam, done); });
        statusCell.appendChild(b);
      } else if (inProgress) {
        const b = mk("button", "btn exam-act resume", t("استكمال", "Continue"));
        b.type = "button";
        b.addEventListener("click", function () { startExam(exam); });
        statusCell.appendChild(b);
      } else if (isUpcoming) {
        const cd = mk("span", "exam-countdown-inline", "");
        statusCell.appendChild(cd);
        const paint = function () {
          const left = Math.max(0, opensMs - Date.now());
          if (!left) { cd.textContent = t("مفتوح الآن", "Open now"); window.clearInterval(ticker); return; }
          const ts = Math.ceil(left / 1000);
          const d = Math.floor(ts / 86400), h = Math.floor((ts % 86400) / 3600), mi = Math.floor((ts % 3600) / 60), se = ts % 60;
          cd.textContent = t("يفتح خلال ", "opens in ") + (d ? d + t("ي ", "d ") : "") + h + ":" + String(mi).padStart(2, "0") + ":" + String(se).padStart(2, "0");
        };
        paint();
        var ticker = window.setInterval(paint, 1000);
        examOpenTimers.push(ticker);
      } else if (attemptExpired) {
        statusCell.appendChild(mk("span", "exam-muted", t("انتهى الوقت", "Time is up")));
      } else if (!closesMs || closesMs > Date.now()) {
        const b = mk("button", "btn exam-act", t("ابدأ الامتحان", "Start"));
        b.type = "button";
        b.addEventListener("click", function () { startExam(exam); });
        statusCell.appendChild(b);
      } else {
        statusCell.appendChild(mk("span", "exam-muted", t("انتهى", "Closed")));
      }
      tr.appendChild(statusCell);
      tbody.appendChild(tr);

      /* صف التفاصيل: الوصف والمدة والتواريخ — بيتفتح من اسم الامتحان */
      const drow = mk("tr", "exam-drow");
      drow.hidden = true;
      const dcell = mk("td", "");
      dcell.colSpan = 6;
      const details = mk("div", "exam-details");
      const statRow = mk("div", "exam-stats");
      const addStat = function (label, value) {
        const cell = mk("div", "exam-stat");
        cell.appendChild(mk("b", "", value));
        cell.appendChild(mk("small", "", label));
        statRow.appendChild(cell);
      };
      addStat(t("أعلى نتيجة", "Best score"), bestPct === null ? "—" : bestPct + "٪");
      /* محاولة واحدة لكل امتحان. النتيجة أو المحاولة، أي واحدة فيهم موجودة = محاولة واحدة،
         عشان الصف المسلَّم ما يطلعش «0 محاولات» لو صف المحاولة نفسه مش موجود. */
      addStat(t("المحاولات", "Attempts"), (results.length || attempt) ? "1" : "0");
      addStat(t("الأسئلة", "Questions"), qCount ? String(qCount) : "—");
      addStat(t("المدة", "Duration"), exam.duration_minutes ? exam.duration_minutes + t(" دقيقة", " min") : t("مفتوح", "Open"));
      details.appendChild(statRow);
      if (exam.description) details.appendChild(mk("p", "", exam.description));
      if (exam.opens_at) details.appendChild(mk("p", "exam-muted", t("يفتح: ", "Opens: ") + new Date(exam.opens_at).toLocaleString(locale)));
      if (exam.closes_at) details.appendChild(mk("p", "exam-muted", t("متاح حتى: ", "Available until: ") + new Date(exam.closes_at).toLocaleString(locale)));
      if (Number(exam.bank_draw_count) > 0) details.appendChild(mk("p", "exam-muted", t("امتحان من بنك الأسئلة: كل طالب بياخد أسئلة مختلفة.", "Question-bank exam: each student gets a different paper.")));
      if (inProgress) details.appendChild(mk("p", "exam-muted", t("المحاولة مفتوحة — تقدمك ووقتك محفوظين، تقدر تكمّل من نفس المكان.", "Your attempt is open — your progress and time are saved, continue where you left off.")));
      dcell.appendChild(details);
      drow.appendChild(dcell);
      tbody.appendChild(drow);

      toggle.addEventListener("click", function () {
        drow.hidden = !drow.hidden;
        toggle.setAttribute("aria-expanded", String(!drow.hidden));
        chev.classList.toggle("open", !drow.hidden);
      });
    });
    if (!exams || !exams.length) examList.appendChild(mk("p", "exam-muted", t("لا توجد امتحانات منشورة لصفك حاليًا.", "There are no published exams for your grade yet.")));
    await loadExamResults();
    loadStudentExamInsights();
    loadAchievements();
    loadTopBoard();
  }

    async function startExam(exam) {
    examPlayer.hidden = false;
    examPlayer.textContent = "";
    examList.hidden = true;
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الأسئلة...", "Loading questions..."));
    examPlayer.appendChild(loading);
    const startResponse = await client.rpc("start_exam_attempt", { p_exam_id: exam.id });
    const attempt = startResponse && Array.isArray(startResponse.data) ? startResponse.data[0] : startResponse.data;
    if (startResponse.error || !attempt) {
      examPlayer.textContent = "";
      examPlayer.appendChild(mk("p", "exam-muted exam-result-load-error", t("تعذر بدء المحاولة: ", "Could not start the attempt: ") + (startResponse.error && startResponse.error.message || "unknown error")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden=true; examList.hidden=false; loadStudentExams(studentGrade); }));
      return;
    }
    // Bank exams draw a different paper per student, server side; the draw is stable for this attempt.
    const isBankExam = Number(exam.bank_draw_count) > 0;
    let questions = null, error = null;
    if (isBankExam) {
      const bankRes = await client.rpc("bank_exam_questions", { p_exam_id: exam.id });
      error = bankRes.error || null;
      questions = (bankRes.data || []).map(function (row) {
        return { id: "bank-" + row.pos, position: row.pos, question: row.question, options: row.options, unit: null };
      });
    } else {
      const questionsRes = await client.from("exam_questions")
        .select("id, position, question, options, unit")
        .eq("exam_id", exam.id).order("position");
      questions = questionsRes.data; error = questionsRes.error;
    }
    examPlayer.textContent = "";
    if (error || !questions || !questions.length) {
      examPlayer.appendChild(mk("p", "exam-muted", t("تعذر تحميل أسئلة هذا الامتحان.", "Could not load this exam's questions.")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden = true; examList.hidden = false; }));
      return;
    }
    let safeQuestions = questions.filter(function (q) { return Array.isArray(q.options) && q.options.length >= 2; });
    const attemptSeed = String(attempt.attempt_id || "") + ":" + exam.id;
      const seededShuffle = function (arr, seed) { let h = 1779033703; for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } const rnd = function () { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; }; const out = arr.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t2 = out[i]; out[i] = out[j]; out[j] = t2; } return out; };
    if (attempt.shuffle_questions) safeQuestions = seededShuffle(safeQuestions, attemptSeed);
    safeQuestions = safeQuestions.map(function (q) {
      let displayOptions = q.options.map(function (text, originalIndex) { return { text: text, originalIndex: originalIndex }; });
      if (attempt.shuffle_options) displayOptions = seededShuffle(displayOptions, attemptSeed + ":" + q.id);
      return Object.assign({}, q, { displayOptions: displayOptions });
    });
    if (safeQuestions.length !== questions.length) {
      examPlayer.appendChild(mk("p", "exam-muted", t("بعض الأسئلة غير مكتملة. أبلغ المدرس قبل بدء الامتحان.", "Some questions are incomplete. Please contact your teacher before taking this exam.")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden = true; examList.hidden = false; }));
      return;
    }
    const form = document.createElement("form");
    form.className = "exam-form";
    form.appendChild(mk("h5", "", exam.title));
    form.appendChild(mk("p", "exam-progress", t("عدد الأسئلة: ", "Questions: ") + safeQuestions.length));
    let autoSubmit = false, submissionStarted = false, examTimer = null;
    if (attempt.expires_at) {
      const timerEl = mk("p", "exam-timer", "");
      form.appendChild(timerEl);
      const deadline = new Date(attempt.expires_at).getTime();
      const paintTimer = function () {
        const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        timerEl.textContent = t("الوقت المتبقي: ", "Time left: ") + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
        if (left === 0 && !submissionStarted) { window.clearInterval(examTimer); autoSubmit = true; form.dispatchEvent(new Event("submit", { cancelable: true })); }
      };
      examTimer = window.setInterval(paintTimer, 500); paintTimer();
      form.addEventListener("submit", function () { if (examTimer) window.clearInterval(examTimer); });
    }
    safeQuestions.forEach(function (q, index) {
      const field = document.createElement("fieldset");
      field.className = "exam-question";
      const legend = document.createElement("legend");
      legend.textContent = (index + 1) + ". " + q.question;
      field.appendChild(legend);
      q.displayOptions.forEach(function (choice, choiceIndex) {
        const label = mk("label", "exam-choice");
        const radio = document.createElement("input");
        radio.type = "radio"; radio.name = "question-" + q.id; radio.value = String(choiceIndex); radio.required = true;
        label.append(radio, mk("span", "", String(choice.text)));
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
      if (submissionStarted || (!autoSubmit && !form.reportValidity())) return;
      submissionStarted = true;
      submit.disabled = true;
      status.textContent = t("جارٍ تصحيح إجاباتك وحفظ النتيجة...", "Grading your answers and saving the result...");
      const answers = safeQuestions.map(function (q) {
        const selected = form.querySelector('input[name="question-' + q.id + '"]:checked');
        const selectedChoice = selected ? q.displayOptions[Number(selected.value)] : null;
        return { question_id: q.id, position: q.position, selected_index: selectedChoice ? selectedChoice.originalIndex : -1 };
      });
      let submitResult;
      if (isBankExam) {
        const bankAnswers = {};
        answers.forEach(function (a) { bankAnswers[String(a.position)] = a.selected_index; });
        submitResult = await client.rpc("submit_bank_exam", { p_exam_id: exam.id, p_answers: bankAnswers });
      } else {
        submitResult = await client.rpc("submit_exam", { p_exam_id: exam.id, p_answers: answers });
      }
      const data = submitResult.data, error = submitResult.error;
      if (error) {
        if (/already_submitted|duplicate key|exam_results_one_attempt/.test(String(error.message || "")) || error.code === "23505") {
          status.textContent = t("سلّمت هذا الامتحان قبل كده، ومينفعش تحله تاني. لو محتاج محاولة جديدة كلّم المدرس.", "You already submitted this exam. Ask your teacher if you need another try.");
          status.classList.add("error");
          return;
        }
        submissionStarted = false;
        submit.disabled = false;
        const offline = (typeof navigator !== "undefined" && navigator.onLine === false) || /failed to fetch|networkerror|network request failed|load failed/i.test(String(error.message || ""));
        status.textContent = offline
          ? t("النت قاطع دلوقتي. إجاباتك محفوظة، اضغط تسليم تاني أول ما النت يرجع.", "You seem to be offline. Your answers are saved. Press submit again when the connection is back.")
          : t("تعذر تسليم الامتحان: ", "Could not submit the exam: ") + error.message;
        status.classList.add("error");
        return;
      }
      try { localStorage.removeItem(saveKey); } catch (e) {}
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) {
        status.textContent = t("تم التسليم، لكن تعذر عرض النتيجة الآن.", "Submitted, but the result could not be displayed yet.");
        return;
      }
      const logged = true; // submit_exam records answers atomically with the result.
      const output = mk("div", "exam-result");
      renderScoreCard(output, result);
      form.replaceWith(output);
      if (!isBankExam) await showExamAnalysis(output, exam);
      // Two choices after the result: see the answers, or take the exam again.
      // Answers are not opened by themselves any more, and looking at them spends the
      // retake, so the warning comes before anything opens.
      const resultKey = "englirise_seen_answers:" + String((result && (result.result_id || result.id)) || exam.id);
      let answersSeen = false;
      try { answersSeen = localStorage.getItem(resultKey) === "1"; } catch (e) { answersSeen = false; }
      // A bank exam is the only exam the database lets a student retake on their own; a
      // normal exam is one attempt (exam_results_one_attempt_idx), and the teacher reopens it.
      const retakeOnOwn = !!isBankExam;
      const actions = mk("div", "exam-actions");
      const reviewBtn = mk("button", "btn", t("شوف إجاباتك", "View your answers"));
      reviewBtn.type = "button";
      const retakeBtn = mk("button", "btn btn-outline", t("أعيد الامتحان", "Retake the exam"));
      retakeBtn.type = "button";
      const actionsNote = mk("p", "exam-muted", "");
      actionsNote.setAttribute("role", "status");
      const confirmRow = mk("div", "exam-actions");
      confirmRow.hidden = true;
      const yesBtn = mk("button", "btn", t("أيوه، وريني الإجابات", "Yes, show me the answers"));
      yesBtn.type = "button";
      const noBtn = mk("button", "btn btn-outline", t("رجوع", "Back"));
      noBtn.type = "button";
      confirmRow.append(yesBtn, noBtn);
      let reviewOpened = false;
      const openReview = async function () {
        if (reviewOpened) return;
        reviewOpened = true;
        actions.hidden = true;
        actionsNote.textContent = "";
        if (!isBankExam) await showExamReview(output, exam, result);
      };
      const spendRetake = function () {
        answersSeen = true;
        try { localStorage.setItem(resultKey, "1"); } catch (e) {}
        retakeBtn.disabled = true;
        retakeBtn.textContent = t("الإعادة خلصت", "Retake used");
      };
      reviewBtn.addEventListener("click", function () {
        if (retakeOnOwn && !answersSeen) {
          confirmRow.hidden = false;
          actionsNote.textContent = t("لو شفت الإجابات، مش هتقدر تعيد الامتحان. متأكد؟",
            "If you look at the answers you will not be able to retake the exam. Are you sure?");
          return;
        }
        openReview();
      });
      yesBtn.addEventListener("click", function () {
        confirmRow.hidden = true;
        spendRetake();
        openReview();
      });
      noBtn.addEventListener("click", function () {
        confirmRow.hidden = true;
        actionsNote.textContent = "";
      });
      retakeBtn.addEventListener("click", function () {
        if (retakeOnOwn && !answersSeen) {
          confirmRow.hidden = true;
          actionsNote.textContent = "";
          startExam(exam);
          return;
        }
        if (retakeOnOwn && answersSeen) {
          actionsNote.textContent = t("الإعادة خلصت في المحاولة دي.", "The retake is used for this attempt.");
          return;
        }
        actionsNote.textContent = t("الامتحان بيتسلّم مرة واحدة، والمدرس بس اللي يقدر يفتح لك محاولة تانية.",
          "This exam is one attempt, and only the teacher can open another one for you.");
      });
      if (answersSeen) { retakeBtn.disabled = true; retakeBtn.textContent = t("الإعادة خلصت", "Retake used"); }
      actions.append(reviewBtn, retakeBtn);
      output.append(actions, confirmRow, actionsNote);
      await loadExamResults();
      await loadStudentExamInsights();
    });
    // Autosave: answers are kept on this device per attempt, so a dropped connection or reload loses nothing.
    const saveKey = "englirise_exam_answers:" + String(attempt.attempt_id || exam.id);
    const saveNote = mk("p", "exam-muted", "");
    saveNote.setAttribute("aria-live", "polite");
    let savedAnswers = {};
    try { savedAnswers = JSON.parse(localStorage.getItem(saveKey) || "{}") || {}; } catch (e) { savedAnswers = {}; }
    let restoredCount = 0;
    safeQuestions.forEach(function (q) {
      const orig = savedAnswers[q.id];
      if (orig === undefined) return;
      const di = q.displayOptions.findIndex(function (c) { return c.originalIndex === orig; });
      if (di < 0) return;
      const r = form.querySelector('input[name="question-' + q.id + '"][value="' + di + '"]');
      if (r) { r.checked = true; restoredCount++; }
    });
    if (restoredCount) saveNote.textContent = t("رجّعنا إجاباتك المحفوظة (" + restoredCount + "). كمّل من مكانك.", "We restored your saved answers (" + restoredCount + "). Carry on.");
    form.addEventListener("change", function (ev) {
      if (!ev.target || ev.target.type !== "radio") return;
      const map = {};
      safeQuestions.forEach(function (q) {
        const sel = form.querySelector('input[name="question-' + q.id + '"]:checked');
        if (sel && q.displayOptions[Number(sel.value)]) map[q.id] = q.displayOptions[Number(sel.value)].originalIndex;
      });
      try { localStorage.setItem(saveKey, JSON.stringify(map)); saveNote.textContent = t("✓ إجاباتك محفوظة على جهازك", "✓ Your answers are saved on this device"); } catch (e) {}
    });
    form.insertBefore(saveNote, controls);
    examPlayer.appendChild(form);
  }

  // Per-category breakdown after submitting a timed/analyzed exam: grammar vs reading vs vocab.
  async function showExamAnalysis(output, exam) {
    let rows = null;
    try {
      const res = await client.rpc("get_exam_analysis", { p_exam_id: exam.id });
      if (!res.error) rows = res.data || [];
    } catch (analysisError) {}
    if (!rows || !rows.length) return;
    const cats = { grammar: t("قواعد", "Grammar"), reading: t("قراءة", "Reading"), vocab: t("مفردات", "Vocabulary"), general: t("عام", "General") };
    const box = mk("div", "exam-review");
    box.id = "exam-review-anchor";
    box.appendChild(mk("h5", "", t("تحليل مستواك حسب الجزء", "Your analysis by category")));
    rows.forEach(function (r) {
      if (!r.total) return;
      const pct = Math.round(r.correct * 100 / r.total);
      const row = mk("div", "analysis-row");
      row.append(mk("span", "", (cats[r.category] || r.category) + ": " + r.correct + " / " + r.total),
        mk("b", "", pct + "%" + (pct >= 70 ? " 💪" : pct < 50 ? t(" 📚 محتاج مراجعة", " 📚 needs review") : "")));
      box.appendChild(row);
    });
    output.appendChild(box);
  }

  // Result card shown right after submitting: percent ring, a message that matches the score, and a share button.
  function renderScoreCard(output, result) {
    const score = Number(result.score) || 0, total = Number(result.total) || 0;
    const pct = total ? Math.round(score * 100 / total) : 0;
    const tiers = [
      [100, "🏆", "درجة كاملة! ولا غلطة", "Perfect score! Not a single mistake"],
      [85, "🔥", "ممتاز يا بطل، غلطات بسيطة بس", "Excellent, champ, just a few small mistakes"],
      [65, "👏", "كويس، شوية مراجعة وتوصل للقمة", "Good job, a little review and you are at the top"],
      [50, "💪", "عدّيت، وفيه مجال تتحسن", "You passed, and there is room to grow"],
      [0, "📘", "البداية دي تعلّمك، راجع أخطاءك تحت وهتفرق", "This is a start. Review your mistakes below and it will click"]
    ];
    const tier = tiers.find(function (x) { return pct >= x[0]; });
    const more = {
      100: [["🏆", "كله صح! إنت فاهم الدرس كويس", "All correct! You really know this"], ["🥇", "ولا غلطة، كمّل على كده", "Not one mistake, keep it up"]],
      85: [["🔥", "شغل جامد، فاضل شوية تفاصيل", "Strong work, just a few details left"], ["⭐", "قريب جدًا من الدرجة الكاملة", "Very close to full marks"]],
      65: [["👏", "مستواك كويس، راجع الغلطات وهتطلع أحسن", "Good level, review the mistakes and you will improve"], ["📈", "ماشي صح، شوية تركيز كمان", "On the right track, a little more focus"]],
      50: [["💪", "عدّيت، وكل مرة هتبقى أحسن", "You passed, and you will get better each time"], ["🌱", "بداية كويسة، كمّل مراجعة", "A good start, keep reviewing"]],
      0: [["📘", "مفيش مشكلة، المهم تراجع الغلطات", "No problem, the key is to review the mistakes"], ["🌟", "كل غلطة بتعلّمك حاجة، جرّب راجع وكمّل", "Every mistake teaches you something, review and keep going"]]
    };
    const pool = [[tier[1], tier[2], tier[3]]].concat(more[tier[0]] || []);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    const card = mk("div", "score-card");
    const ring = mk("div", "score-ring");
    ring.style.setProperty("--p", pct);
    ring.appendChild(mk("span", "score-pct", pct + "%"));
    card.appendChild(ring);
    card.appendChild(mk("div", "score-emoji", chosen[0]));
    card.appendChild(mk("h4", "score-title", t(chosen[1], chosen[2])));
    /* خمس شرايط بالأرقام الأساسية: الكل، النسبة، المحلولة، الصحيحة، الخاطئة.
       الخاطئة = الكل - الصحيحة (مش رقم مخزّن، فمستحيل يتناقض). */
    const answered = result.answers && typeof result.answers === "object" ? Object.keys(result.answers).length : total;
    const wrong = Math.max(total - score, 0);
    const chips = mk("div", "score-chips");
    [
      ["c-blue", t("عدد الأسئلة", "Questions"), String(total)],
      ["c-green", t("النتيجة", "Result"), pct + "%"],
      ["c-amber", t("عدد الأسئلة المحلولة", "Answered"), String(answered)],
      ["c-teal", t("عدد الأسئلة الصحيحة", "Correct"), String(score)],
      ["c-pink", t("عدد الأسئلة الخاطئة", "Wrong"), String(wrong)]
    ].forEach(function (x) {
      const chip = mk("div", "score-chip " + x[0]);
      chip.appendChild(mk("b", "", x[2]));
      chip.appendChild(mk("span", "", x[1]));
      chips.appendChild(chip);
    });
    card.appendChild(chips);
    const answersBtn = mk("button", "score-answers", t("الإجابات", "Answers"));
    answersBtn.type = "button";
    answersBtn.addEventListener("click", function () {
      const anchor = document.getElementById("exam-review-anchor");
      if (anchor) { try { anchor.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) { anchor.scrollIntoView(); } }
    });
    card.appendChild(answersBtn);
    const share = mk("button", "score-share", t("شارك نتيجتك", "Share your result"));
    share.type = "button";
    share.addEventListener("click", async function () {
      const text = t("جبت " + score + " من " + total + " (" + pct + "%) في امتحان على Englirise", "I scored " + score + "/" + total + " (" + pct + "%) on an Englirise exam") + " " + location.origin;
      try { if (navigator.share) await navigator.share({ text: text }); else { await navigator.clipboard.writeText(text); share.textContent = t("تم النسخ", "Copied"); } } catch (e) {}
    });
    card.appendChild(share);
    output.appendChild(card);
  }

  async function openExamPreview(exam) {
    examPreviewBody.textContent = "";
    examPreviewBody.appendChild(mk("p", "exam-muted", t("جارٍ تجهيز معاينة الطالب...", "Preparing student preview...")));
    if (typeof examPreviewDialog.showModal === "function") examPreviewDialog.showModal();
    else examPreviewDialog.setAttribute("open", "");
    const { data: questions, error } = await client.from("exam_questions")
      .select("id, position, question, options").eq("exam_id", exam.id).order("position");
    examPreviewBody.textContent = "";
    if (error) {
      examPreviewBody.appendChild(mk("p", "exam-muted exam-result-load-error", t("تعذر تحميل المعاينة: ", "Could not load preview: ") + error.message));
      return;
    }
    const form = document.createElement("div");
    form.className = "exam-form exam-preview-form";
    form.appendChild(mk("h3", "", exam.title));
    if (exam.description) form.appendChild(mk("p", "exam-muted", exam.description));
    form.appendChild(mk("p", "exam-progress", t("عدد الأسئلة: ", "Questions: ") + (questions || []).length));
    if (!questions || !questions.length) form.appendChild(mk("p", "exam-muted", t("أضف أسئلة إلى المسودة لعرض معاينة الطالب.", "Add questions to this draft to preview the student view.")));
    (questions || []).forEach(function (question, index) {
      const field = document.createElement("fieldset"); field.className = "exam-question";
      const legend = document.createElement("legend"); legend.textContent = (index + 1) + ". " + question.question; field.appendChild(legend);
      (Array.isArray(question.options) ? question.options : []).forEach(function (option, optionIndex) {
        const label = mk("label", "exam-choice");
        const radio = document.createElement("input"); radio.type = "radio"; radio.name = "preview-" + question.id; radio.value = String(optionIndex);
        label.append(radio, mk("span", "", String(option))); field.appendChild(label);
      });
      form.appendChild(field);
    });
    examPreviewBody.appendChild(form);
  }
  const examPreviewCloseButton = document.getElementById("exam-preview-close");
  examPreviewCloseButton.addEventListener("click", function () {
    if (typeof examPreviewDialog.close === "function") examPreviewDialog.close(); else examPreviewDialog.removeAttribute("open");
  });
  examPreviewDialog.addEventListener("click", function (event) {
    if (event.target !== examPreviewDialog) return;
    if (typeof examPreviewDialog.close === "function") examPreviewDialog.close(); else examPreviewDialog.removeAttribute("open");
  });

  // Review of the attempt just submitted: wrong questions only, with the right answer and an optional explanation.
  async function showExamReview(output, exam, result) {
    let rows = null;
    try {
      const res = await client.rpc("get_exam_review", { p_exam_id: exam.id });
      if (!res.error) rows = res.data || [];
    } catch (reviewError) {}
    if (rows === null) return;
    const box = mk("div", "exam-review");
    box.id = "exam-review-anchor";
    if (!rows.length) {
      if (Number(result.score) === Number(result.total)) box.appendChild(mk("p", "exam-muted", t("ممتاز! كل إجاباتك صحيحة.", "Great! All your answers are correct.")));
      return output.appendChild(box), undefined;
    }
    box.appendChild(mk("h5", "", t("راجع أخطاءك", "Review your mistakes")));
    rows.forEach(function (row, index) {
      const item = mk("div", "exam-review-item");
      item.appendChild(mk("p", "exam-review-q", (index + 1) + ". " + row.question));
      const opts = Array.isArray(row.options) ? row.options : [];
      item.appendChild(mk("p", "exam-review-wrong", t("إجابتك: ", "Your answer: ") + String(opts[row.selected_index] !== undefined ? opts[row.selected_index] : "")));
      if (row.correct_index !== null && row.correct_index !== undefined && opts[row.correct_index] !== undefined) {
        item.appendChild(mk("p", "exam-review-right", t("الإجابة الصحيحة: ", "Correct answer: ") + String(opts[row.correct_index])));
      }
      if (row.explanation) item.appendChild(mk("p", "exam-review-why", t("الشرح: ", "Why: ") + row.explanation));
      box.appendChild(item);
    });
    output.appendChild(box);
  }

  // Weekly top-5 board. Data only via the weekly_top_students() function (first name + percent, same grade).
  async function loadTopBoard() {
    const box = document.getElementById("top-board");
    const list = document.getElementById("top-board-list");
    const opt = document.getElementById("top-board-optout");
    if (!box || !list || !opt) return;
    box.hidden = true;
    const { data, error } = await client.rpc("weekly_top_students");
    if (error) return; // function not installed yet or failed: show nothing
    const me = (await client.auth.getUser()).data.user;
    let optedOut = false;
    if (me) {
      const o = await client.from("leaderboard_optout").select("student_id").eq("student_id", me.id).maybeSingle();
      optedOut = !!(o && o.data);
      opt.onchange = async function () {
        opt.disabled = true;
        const r = opt.checked
          ? await client.from("leaderboard_optout").upsert({ student_id: me.id })
          : await client.from("leaderboard_optout").delete().eq("student_id", me.id);
        opt.disabled = false;
        if (r.error) { opt.checked = !opt.checked; return; }
        loadTopBoard();
      };
    }
    opt.checked = optedOut;
    list.textContent = "";
    (data || []).forEach(function (r) {
      const li = mk("li", "top-board-item");
      li.append(mk("span", "top-board-rank", String(r.rnk)), mk("strong", "", r.first_name), mk("span", "top-board-pct", r.pct + "%"));
      list.appendChild(li);
    });
    if (!data || !data.length) list.appendChild(mk("li", "exam-muted", t("لسه مفيش نتائج الأسبوع ده.", "No results this week yet.")));
    // نقاطك وفاضلك كام للتوپ 20 — الرقم بس، من غير أي اسم أو صورة لحد تاني.
    try {
      const [board, bal] = await Promise.all([client.rpc("grade_points_board", { p_limit: 20 }), client.rpc("my_points_balance")]);
      const rows = (!board.error && Array.isArray(board.data)) ? board.data : [];
      const mine = (!bal.error && bal.data) ? Number(bal.data.available) || 0 : null;
      const old = box.querySelector(".rank-gap");
      if (old) old.remove();
      if (rows.length && mine !== null) {
        const cutoff = Number(rows[Math.min(rows.length - 1, 19)].points) || 0;
        const need = Math.max(1, cutoff + 1 - mine);
        const gap = mk("div", "rank-gap");
        if (mine > 0 && mine >= cutoff) gap.append(mk("b", "", t("إنت في التوب 20 🎉", "You are in the top 20 🎉")), mk("span", "", t(" عندك " + mine + " نقطة", " You have " + mine + " points")));
        else gap.append(mk("b", "", t("فاضلك " + need + " نقطة تدخل التوب 20", need + " points to reach the top 20")), mk("span", "", t(" عندك " + mine + " نقطة", " You have " + mine + " points")));
        box.insertBefore(gap, list);
      }
    } catch (e) {}
    box.hidden = false;
  }

  /* The result screen used to exist only in the seconds after submitting, so a student
     could never see his answers or the explanations again. This reopens the same score
     card and the same review for a submitted exam, any time. */
  async function reopenExamResult(exam, result) {
    examList.hidden = true;
    examPlayer.hidden = false;
    examPlayer.textContent = "";
    const head = mk("div", "exam-reopen-head");
    head.appendChild(mk("h4", "", exam.title));
    head.appendChild(mk("p", "exam-muted", t("الدرجة: ", "Score: ") + result.score + " / " + result.total));
    examPlayer.appendChild(head);
    renderScoreCard(examPlayer, result);
    /* ورق الطالب: نموذج الإجابة، وأخطائي بس. الاتنين من بيانات الطالب نفسه بس. */
    const pdfRow = mk("div", "exam-pdf-row");
    pdfRow.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:12px 0";
    [["\ud83d\udcc4 \u0646\u0645\u0648\u0630\u062c \u0627\u0644\u0625\u062c\u0627\u0628\u0629", "Answer key PDF", "answerKey"], ["\ud83d\udcc4 \u0623\u062e\u0637\u0627\u0626\u064a \u0628\u0633", "My mistakes only", "mistakes"]].forEach(function (spec) {
      const b = mk("button", "btn", t(spec[0], spec[1]));
      b.type = "button";
      b.addEventListener("click", function () {
        if (window.__examPrint && window.__examPrint[spec[2]]) window.__examPrint[spec[2]](exam.id);
      });
      pdfRow.appendChild(b);
    });
    examPlayer.appendChild(pdfRow);
    await showExamReview(examPlayer, exam, result);
    examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () {
      examPlayer.hidden = true;
      examPlayer.textContent = "";
      examList.hidden = false;
      loadStudentExams(studentGrade);
    }));
    try { examPlayer.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
  }

  async function loadStudentExamInsights() {
    if (!examInsights) return;
    const { data, error } = await client.rpc("student_exam_analytics");
    examInsights.textContent = "";
    if (error || !data) { examInsights.hidden = true; return; }
    examInsights.hidden = false;
    examInsights.appendChild(mk("h5", "", t("مقارنة نتائجك وتحليل مستواك", "Your score history and performance insights")));
    let history = Array.isArray(data.history) ? data.history : [];
    if (!history.length) {
      /* Same fallback as the grades tab: exam_results is the source of truth, so the
         comparison line never contradicts a graded attempt. */
      try {
        const fb = await client.from("exam_results").select("exam_id, score, total, created_at").order("created_at", { ascending: false }).limit(12);
        if (!fb.error && fb.data && fb.data.length) history = fb.data.map(function (r) {
          const total = Number(r.total) || 0;
          return { title: examTitleById[r.exam_id] || t("امتحان", "Exam"), score: r.score, total: r.total, percent: total ? Math.round(1000 * Number(r.score) / total) / 10 : 0, created_at: r.created_at };
        });
      } catch (e) {}
    }
    if (history.length) {
      examInsights.appendChild(mk("h6", "", t("نتائجك السابقة", "Previous results")));
      history.forEach(function (row) {
        const line = mk("div", "student-insight-row");
        const pct = Number(row.percent) || 0;
        line.append(mk("span", "", row.title + " · " + new Date(row.created_at).toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG-u-nu-latn")), mk("strong", "", row.score + "/" + row.total + " · " + pct + "%"));
        const bar = mk("div", "student-insight-bar"), fill = mk("span", ""); fill.style.width = Math.max(0,Math.min(100,pct)) + "%"; bar.appendChild(fill); line.appendChild(bar); examInsights.appendChild(line);
      });
    } else examInsights.appendChild(mk("p", "exam-muted", t("ستظهر المقارنة بعد تسليم أول امتحان.", "Your comparison will appear after your first submitted exam.")));
    const units = Array.isArray(data.units) ? data.units : [];
    if (units.length) { examInsights.appendChild(mk("h6", "", t("الدقة حسب الوحدة", "Accuracy by unit"))); units.forEach(function (u) { examInsights.appendChild(mk("p", "exam-muted", (Number(u.unit) ? t("الوحدة ","Unit ")+u.unit : t("بدون وحدة","Unassigned unit")) + ": " + u.correct + "/" + u.attempted + " · " + u.percent + "%")); }); }
    const missed = Array.isArray(data.missed_questions) ? data.missed_questions : [];
    if (missed.length) { examInsights.appendChild(mk("h6", "", t("أسئلة تحتاج مراجعة", "Questions to review"))); missed.forEach(function (q) { examInsights.appendChild(mk("p", "exam-muted", q.question + " · " + t("أخطاء: ","Misses: ") + q.wrong_count)); }); }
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
      const when = new Date(r.created_at).toLocaleDateString(document.documentElement.lang === "en" ? "en" : "ar-EG-u-nu-latn");
      card.appendChild(mk("p", "", t("الدرجة: ", "Score: ") + r.score + " / " + r.total + " · " + when));
      examResultsList.appendChild(card);
    });
  }

  function examOptionInputs() {
    return Array.prototype.slice.call(examOptionFields.querySelectorAll("[data-exam-option]"));
  }

  function refreshCorrectAnswerOptions(preferredValue) {
    const selectedValue = preferredValue === undefined ? examCorrectIndex.value : preferredValue;
    const inputs = examOptionInputs();
    examCorrectIndex.textContent = "";
    const placeholder = mk("option", "", t("اختر الإجابة الصحيحة", "Choose the correct answer"));
    placeholder.value = "";
    examCorrectIndex.appendChild(placeholder);
    inputs.forEach(function (input, index) {
      const row = input.closest(".exam-option-row");
      const label = row && row.querySelector(".exam-option-label");
      const removeButton = row && row.querySelector(".exam-remove-option");
      if (label && label.firstChild) label.firstChild.nodeValue = t("اختيار ", "Option ") + (index + 1);
      input.setAttribute("aria-label", t("نص الاختيار ", "Option text ") + (index + 1));
      if (removeButton) removeButton.setAttribute("aria-label", t("حذف الاختيار ", "Remove option ") + (index + 1));
      const option = mk("option", "", t("الاختيار ", "Option ") + (index + 1));
      option.value = String(index);
      examCorrectIndex.appendChild(option);
    });
    examCorrectIndex.value = inputs.some(function (_, index) { return String(index) === selectedValue; }) ? selectedValue : "";
    examAddOptionButton.disabled = inputs.length >= MAX_EXAM_OPTIONS;
    examOptionFields.querySelectorAll(".exam-remove-option").forEach(function (button) {
      button.disabled = inputs.length <= 2;
    });
  }

  function addExamOptionField(value) {
    const index = examOptionInputs().length;
    const row = mk("div", "exam-option-row");
    const label = mk("label", "exam-option-label", t("اختيار ", "Option ") + (index + 1));
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 300;
    input.required = true;
    input.autocomplete = "off";
    input.dataset.examOption = "true";
    input.value = value || "";
    input.setAttribute("aria-label", t("نص الاختيار ", "Option text ") + (index + 1));
    label.appendChild(input);
    const remove = admBtn(t("حذف", "Remove"), "exam-remove-option", function () {
      const inputs = examOptionInputs();
      if (inputs.length <= 2) return;
      const removedIndex = inputs.indexOf(input);
      const selected = examCorrectIndex.value;
      let next = selected;
      if (selected !== "") {
        const selectedIndex = Number(selected);
        if (selectedIndex === removedIndex) next = "";
        else if (selectedIndex > removedIndex) next = String(selectedIndex - 1);
      }
      row.remove();
      refreshCorrectAnswerOptions(next);
    });
    remove.setAttribute("aria-label", t("حذف الاختيار ", "Remove option ") + (index + 1));
    row.append(label, remove);
    examOptionFields.appendChild(row);
    refreshCorrectAnswerOptions();
  }

  function resetExamQuestionForm() {
    examQuestionForm.reset();
    examOptionFields.textContent = "";
    for (let index = 0; index < 4; index += 1) addExamOptionField("");
    refreshCorrectAnswerOptions("");
  }

  function questionCountLabel(count, answeredCount) {
    return t("الأسئلة: ", "Questions: ") + count + " · " + t("مفاتيح محفوظة: ", "Answer keys: ") + answeredCount;
  }

  async function checkExamReadiness(examId) {
    const { data: questions, error: questionError } = await client.from("exam_questions")
      .select("id").eq("exam_id", examId);
    if (questionError) return { ready: false, error: questionError };
    const questionIds = (questions || []).map(function (question) { return question.id; });
    if (!questionIds.length) return { ready: false, count: 0, answeredCount: 0 };
    const { data: answers, error: answerError } = await client.from("exam_answers")
      .select("question_id").in("question_id", questionIds);
    if (answerError) return { ready: false, error: answerError, count: questionIds.length, answeredCount: 0 };
    const answered = new Set((answers || []).map(function (answer) { return answer.question_id; }));
    return { ready: answered.size === questionIds.length, count: questionIds.length, answeredCount: answered.size };
  }

  function renderExamAdminCard(exam, counts, answerCounts, integrityAvailable) {
    const count = counts[exam.id] || 0;
    const answeredCount = answerCounts[exam.id] || 0;
    const ready = integrityAvailable && count > 0 && answeredCount === count;
    const card = mk("article", "exam-admin-card exam-library-card");
    const heading = mk("div", "exam-admin-card-heading");
    const copy = mk("div", "exam-library-copy");
    copy.append(mk("strong", "", exam.title), mk("span", "exam-muted", (GRADES[exam.grade] || exam.grade) + " · " + questionCountLabel(count, answeredCount)));
    const status = mk("span", "exam-status-pill" + (exam.published ? " is-published" : ""), exam.published ? t("منشور", "Published") : t("مسودة", "Draft"));
    heading.append(copy, status);
    const actions = mk("div", "exam-card-actions");
    actions.appendChild(admBtn(t("إدارة الأسئلة", "Manage questions"), "exam-manage-button", function () {
      examAdminSelect.value = exam.id;
      loadAdminExamQuestions(exam.id, true);
      loadBankQuestions();
      examAdminSelect.scrollIntoView({ behavior: "smooth", block: "center" });
    }));
    actions.appendChild(admBtn(t("معاينة كطالب", "Preview as student"), "exam-preview-button", function () { openExamPreview(exam); }));
    actions.appendChild(admBtn(t("نسخ الامتحان", "Duplicate exam"), "exam-duplicate-button", async function () {
      const defaultTitle = t("نسخة من ", "Copy of ") + exam.title;
      const title = window.prompt(t("اكتب عنوان المسودة الجديدة:", "Enter a title for the new draft:"), defaultTitle);
      if (title === null) return;
      const cleanTitle = title.trim();
      if (!cleanTitle || cleanTitle.length > 160) return admSay(t("اكتب عنوانًا من 1 إلى 160 حرفًا.", "Enter a title between 1 and 160 characters."), "error");
      this.disabled = true;
      const { data, error } = await client.rpc("admin_duplicate_exam", { p_exam_id: exam.id, p_new_title: cleanTitle });
      if (error) { this.disabled = false; return admSay(t("تعذر نسخ الامتحان: ", "Could not duplicate exam: ") + error.message, "error"); }
      admSay(t("تم إنشاء نسخة كمسودة جديدة دون موعد فتح أو إغلاق.", "A new unscheduled draft copy was created."), "success");
      await refreshAdminExams();
      const newId = Array.isArray(data) ? data[0] : data;
      if (newId) { examAdminSelect.value = newId; await loadAdminExamQuestions(newId, true); await loadBankQuestions(); }
    }));
    const publish = admBtn(exam.published ? t("إلغاء النشر", "Unpublish") : t("نشر للطلاب", "Publish to students"), "exam-publish-button", async function () {
      if (!exam.published) {
        const check = await checkExamReadiness(exam.id);
        if (check.error) return admSay(t("تعذر التحقق من اكتمال الأسئلة ومفاتيح الإجابة: ", "Could not verify questions and answer keys: ") + check.error.message, "error");
        if (!check.ready) return admSay(t("لا يمكن نشر الامتحان قبل إضافة سؤال واحد على الأقل وحفظ إجابة صحيحة لكل سؤال.", "Add at least one question and save a correct answer for every question before publishing."), "error");
        if (!confirm(t("سيظهر هذا الامتحان للطلاب في الصف المحدد. هل تريد نشره؟", "This exam will become visible to students in its grade. Publish it?"))) return;
      } else if (!confirm(t("سيختفي الامتحان عن الطلاب حتى تعيد نشره. هل تريد المتابعة؟", "Students will no longer see this exam until you publish it again. Continue?"))) return;
      publish.disabled = true;
      const { error } = await client.from("exams").update({ published: !exam.published }).eq("id", exam.id);
      if (error) {
        publish.disabled = false;
        return admSay(t("تعذر تحديث حالة الامتحان: ", "Could not update exam: ") + error.message, "error");
      }
      admSay(t("تم تحديث حالة الامتحان.", "Exam status updated."), "success");
      await refreshAdminExams();
    });
    publish.disabled = !exam.published && !ready;
    if (publish.disabled) publish.title = t("أضف سؤالًا وإجابة صحيحة لكل سؤال أولًا", "Add at least one question and a correct answer for every question first");
    actions.appendChild(publish);
    card.append(heading, actions);
    const schedule = mk("form", "exam-card-schedule");
    const scheduleTitle = mk("strong", "", t("موعد الإتاحة للطلاب", "Student availability window"));
    const opensLabel = mk("label", "", t("يفتح (التوقيت المحلي)", "Opens (local time)"));
    const opens = document.createElement("input"); opens.type = "datetime-local"; opens.value = isoToLocalInput(exam.opens_at); opens.setAttribute("aria-label", opensLabel.textContent);
    opensLabel.htmlFor = "exam-open-at-" + exam.id; opens.id = opensLabel.htmlFor;
    const closesLabel = mk("label", "", t("يغلق (التوقيت المحلي)", "Closes (local time)"));
    const closes = document.createElement("input"); closes.type = "datetime-local"; closes.value = isoToLocalInput(exam.closes_at); closes.setAttribute("aria-label", closesLabel.textContent);
    closesLabel.htmlFor = "exam-close-at-" + exam.id; closes.id = closesLabel.htmlFor;
    const scheduleSave = mk("button", "exam-text-button", t("حفظ الموعد", "Save schedule")); scheduleSave.type = "submit";
    const durLabel = mk("label", "", t("المدة بالدقائق (اختياري)", "Duration in minutes (optional)"));
    const durInput = document.createElement("input"); durInput.type = "number"; durInput.min = "1"; durInput.max = "600"; durInput.step = "1";
    durInput.value = exam.duration_minutes || ""; durInput.setAttribute("aria-label", durLabel.textContent);
    const shuffleQLabel = mk("label", "chk", t("خلط ترتيب الأسئلة", "Shuffle question order"));
    const shuffleQ = document.createElement("input"); shuffleQ.type = "checkbox"; shuffleQ.checked = exam.shuffle_questions !== false; shuffleQLabel.prepend(shuffleQ);
    const shuffleOLabel = mk("label", "chk", t("خلط الاختيارات", "Shuffle answer choices"));
    const shuffleO = document.createElement("input"); shuffleO.type = "checkbox"; shuffleO.checked = exam.shuffle_options !== false; shuffleOLabel.prepend(shuffleO);
    schedule.append(scheduleTitle, opensLabel, opens, closesLabel, closes, durLabel, durInput, shuffleQLabel, shuffleOLabel, scheduleSave);
    schedule.addEventListener("submit", async function (event) {
      event.preventDefault();
      const opensAt = localInputToIso(opens.value), closesAt = localInputToIso(closes.value);
      if (opens.value && !opensAt || closes.value && !closesAt) return admSay(t("صيغة موعد الفتح أو الإغلاق غير صحيحة.", "The opening or closing date/time is invalid."), "error");
      if (opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) return admSay(t("موعد الإغلاق يجب أن يكون بعد موعد الفتح.", "The closing time must be later than the opening time."), "error");
      scheduleSave.disabled = true;
      const { error } = await client.from("exams").update({ opens_at: opensAt, closes_at: closesAt, duration_minutes: durInput.value ? Number(durInput.value) : null, shuffle_questions: shuffleQ.checked, shuffle_options: shuffleO.checked }).eq("id", exam.id);
      scheduleSave.disabled = false;
      if (error) return admSay(t("تعذر حفظ الموعد: ", "Could not save schedule: ") + error.message, "error");
      admSay(t("تم حفظ موعد الامتحان.", "Exam schedule saved."), "success");
      await refreshAdminExams();
    });
    card.appendChild(schedule);
    return card;
  }

  function isoToLocalInput(value) {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    const pad = function (n) { return String(n).padStart(2, "0"); };
    return date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes());
  }
  function localInputToIso(value) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }

  function parseCsvRows(source) {
    const text = String(source || "").replace(/^\uFEFF/, "");
    const rows = []; let row = [], field = "", quoted = false, closedQuote = false;
    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 1; }
        else if (ch === '"') { quoted = false; closedQuote = true; }
        else field += ch;
      } else if (closedQuote) {
        if (ch === ",") { row.push(field); field = ""; closedQuote = false; }
        else if (ch === "\n" || ch === "\r") {
          if (ch === "\r" && text[i + 1] === "\n") i += 1;
          row.push(field); field = ""; closedQuote = false;
          if (row.some(function (cell) { return String(cell).trim() !== ""; })) rows.push(row);
          row = [];
          if (rows.length > 101) throw new Error(t("الملف يتجاوز 100 سؤال.", "The file exceeds 100 questions."));
        } else throw new Error(t("يوجد نص بعد إغلاق علامة الاقتباس قرب السطر ", "Unexpected text after a closing quote near row ") + (rows.length + 1));
      } else if (ch === '"') {
        if (field.length) throw new Error(t("علامة اقتباس في موضع غير صحيح قرب السطر ", "Unexpected quote near row ") + (rows.length + 1));
        quoted = true;
      } else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i += 1;
        row.push(field); field = "";
        if (row.some(function (cell) { return String(cell).trim() !== ""; })) rows.push(row);
        row = [];
        if (rows.length > 101) throw new Error(t("الملف يتجاوز 100 سؤال.", "The file exceeds 100 questions."));
      } else field += ch;
    }
    if (quoted) throw new Error(t("هناك حقل نصي غير مغلق بعلامة اقتباس.", "A quoted field is not closed."));
    row.push(field);
    if (row.some(function (cell) { return String(cell).trim() !== ""; })) rows.push(row);
    if (!rows.length) throw new Error(t("الملف فارغ.", "The file is empty."));
    return rows;
  }
  function normalizeCsvDigits(value) {
    return String(value).replace(/[٠-٩۰-۹]/g, function (digit) {
      const code = digit.charCodeAt(0);
      return String(code >= 1776 ? code - 1776 : code - 1632);
    });
  }
  function csvQuestionsFromText(text) {
    const rows = parseCsvRows(text);
    const headers = rows[0].map(function (value) { return String(value).trim().toLowerCase(); });
    if (new Set(headers).size !== headers.length) throw new Error(t("يوجد اسم عمود مكرر في رأس الملف.", "The header contains a duplicate column name."));
    const column = {};
    headers.forEach(function (header, index) { column[header] = index; });
    if (column.question === undefined || column.correct_index === undefined) throw new Error(t("يجب أن يحتوي رأس الملف على عمودي question وcorrect_index.", "The header must include question and correct_index."));
    const optionColumns = [];
    for (let n = 1; n <= MAX_EXAM_OPTIONS; n += 1) if (column["option" + n] !== undefined) optionColumns.push(n);
    if (optionColumns.length < 2 || optionColumns.some(function (n, index) { return n !== index + 1; })) throw new Error(t("أضف أعمدة متتابعة من option1 إلى option8 (عمودان على الأقل).", "Add consecutive option1 to option8 columns (at least two)."));
    const questions = [];
    rows.slice(1).forEach(function (cells, rowIndex) {
      const rowNumber = rowIndex + 2;
      if (cells.slice(headers.length).some(function (cell) { return String(cell).trim() !== ""; })) throw new Error(t("السطر ", "Row ") + rowNumber + t(": يحتوي على بيانات بعد آخر عمود معروف.", ": contains data after the last recognized column."));
      const get = function (name) { return column[name] === undefined ? "" : String(cells[column[name]] || "").trim(); };
      const question = get("question");
      const options = optionColumns.map(function (n) { return get("option" + n); });
      while (options.length && !options[options.length - 1]) options.pop();
      if (!question || question.length > 1200) throw new Error(t("السطر ", "Row ") + rowNumber + t(": نص السؤال مطلوب وبحد أقصى 1200 حرفًا.", ": question is required and limited to 1,200 characters."));
      if (options.length < 2 || options.some(function (option) { return !option || option.length > 300; })) throw new Error(t("السطر ", "Row ") + rowNumber + t(": أدخل من 2 إلى 8 اختيارات غير فارغة، بحد أقصى 300 حرف لكل اختيار.", ": enter 2–8 non-empty options, each up to 300 characters."));
      const rawCorrect = normalizeCsvDigits(get("correct_index"));
      if (!/^[1-8]$/.test(rawCorrect)) throw new Error(t("السطر ", "Row ") + rowNumber + t(": correct_index رقم الاختيار الصحيح ويبدأ من 1.", ": correct_index must be the correct option number, starting at 1."));
      const correct = Number(rawCorrect) - 1;
      if (correct >= options.length) throw new Error(t("السطر ", "Row ") + rowNumber + t(": رقم الإجابة أكبر من عدد الاختيارات.", ": the answer number exceeds the number of options."));
      const rawUnit = normalizeCsvDigits(get("unit"));
      if (rawUnit && rawUnit !== "null" && !/^[1-6]$/.test(rawUnit)) throw new Error(t("السطر ", "Row ") + rowNumber + t(": الوحدة يجب أن تكون من 1 إلى 6 أو فارغة.", ": unit must be 1–6 or blank."));
      let difficulty = get("difficulty").toLowerCase();
      const difficultyMap = { "سهل": "easy", "متوسط": "medium", "صعب": "hard" };
      difficulty = difficultyMap[difficulty] || difficulty;
      if (difficulty && !["easy", "medium", "hard"].includes(difficulty)) throw new Error(t("السطر ", "Row ") + rowNumber + t(": difficulty يجب أن يكون easy أو medium أو hard.", ": difficulty must be easy, medium, or hard."));
      const explanation = get("explanation");
      if (explanation.length > 1000) throw new Error(t("السطر ", "Row ") + rowNumber + t(": الشرح يتجاوز 1000 حرف.", ": explanation exceeds 1,000 characters."));
      questions.push({ question: question, options: options, correct_index: correct, unit: rawUnit ? Number(rawUnit) : null, difficulty: difficulty || null, explanation: explanation || null });
    });
    if (!questions.length || questions.length > 100) throw new Error(t("يجب أن يحتوي الملف على 1 إلى 100 سؤال.", "The file must contain 1–100 questions."));
    return questions;
  }
  function renderCsvPreview(questions) {
    examCsvPreview.textContent = "";
    examCsvPreview.appendChild(mk("p", "exam-import-count", t("معاينة ", "Preview: ") + questions.length + t(" سؤالًا — لن تُحفظ حتى تضغط استيراد.", " questions — nothing is saved until you choose Import.")));
    questions.forEach(function (question, index) {
      const card = mk("article", "exam-csv-question");
      card.appendChild(mk("strong", "", (index + 1) + ". " + question.question));
      const list = mk("ol", "exam-csv-options");
      question.options.forEach(function (option, optionIndex) {
        const item = mk("li", optionIndex === question.correct_index ? "is-correct" : "", option);
        if (optionIndex === question.correct_index) item.appendChild(mk("small", "", t("الإجابة الصحيحة", "Correct answer")));
        list.appendChild(item);
      });
      card.appendChild(list);
      const tags = [question.unit ? t("الوحدة ", "Unit ") + question.unit : "", question.difficulty || ""].filter(Boolean).join(" · ");
      if (tags) card.appendChild(mk("small", "exam-muted", tags));
      examCsvPreview.appendChild(card);
    });
  }
  function offerCsvTemplate() {
    const lines = [
      ["question", "option1", "option2", "option3", "option4", "correct_index", "unit", "difficulty", "explanation"],
      ["Example question (replace this row)", "First choice", "Second choice", "", "", "1", "1", "easy", "Optional explanation"]
    ];
    const csv = "\uFEFF" + lines.map(function (line) { return line.map(csvCell).join(","); }).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "englirise-questions-template.csv"; link.click();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  document.getElementById("exam-csv-template")?.addEventListener("click", offerCsvTemplate);
  examCsvFile.addEventListener("change", async function () {
    const readToken = ++csvReadToken;
    pendingCsvQuestions = []; examCsvImportButton.disabled = true; examCsvPreview.textContent = "";
    const file = examCsvFile.files && examCsvFile.files[0];
    if (!file) { examCsvPreview.appendChild(mk("p", "exam-muted", t("اختر ملفًا لعرض معاينة الأسئلة.", "Choose a file to preview questions."))); return; }
    if (file.size > 5 * 1024 * 1024) { examCsvPreview.appendChild(mk("p", "exam-result-load-error", t("حجم الملف يجب ألا يتجاوز 5 ميجابايت.", "The file must not exceed 5 MB."))); return; }
    try {
      const source = await file.text();
      if (readToken !== csvReadToken || file !== (examCsvFile.files && examCsvFile.files[0])) return;
      pendingCsvQuestions = csvQuestionsFromText(source);
      renderCsvPreview(pendingCsvQuestions);
      const exam = adminExamRecords.find(function (item) { return item.id === selectedAdminExamId; });
      examCsvImportButton.disabled = !exam || exam.published;
      if (!exam) examCsvPreview.prepend(mk("p", "exam-result-load-error", t("اختر امتحانًا أولًا قبل الاستيراد.", "Choose an exam before importing.")));
      else if (exam.published) examCsvPreview.prepend(mk("p", "exam-result-load-error", t("ألغِ نشر الامتحان قبل إضافة أسئلة.", "Unpublish the exam before adding questions.")));
    } catch (error) {
      if (readToken !== csvReadToken) return;
      pendingCsvQuestions = [];
      examCsvPreview.appendChild(mk("p", "exam-result-load-error", error.message || t("تعذر قراءة الملف.", "Could not read the file.")));
    }
  });
  examCsvImportButton.addEventListener("click", async function () {
    const exam = adminExamRecords.find(function (item) { return item.id === selectedAdminExamId; });
    if (!exam || exam.published || !pendingCsvQuestions.length) return;
    examCsvImportButton.disabled = true;
    examCsvPreview.prepend(mk("p", "exam-muted", t("جارٍ استيراد الأسئلة والتحقق منها ذريًا...", "Importing and validating all questions atomically...")));
    const { data, error } = await client.rpc("admin_import_exam_questions", {
      p_exam_id: exam.id, p_questions: pendingCsvQuestions, p_save_to_bank: examCsvSaveToBank.checked
    });
    if (error) {
      examCsvImportButton.disabled = false;
      return examCsvPreview.prepend(mk("p", "exam-result-load-error", t("لم يُستورد أي سؤال. راجع الملف: ", "No questions were imported. Check the file: ") + error.message));
    }
    const imported = Number(data) || pendingCsvQuestions.length;
    pendingCsvQuestions = []; examCsvFile.value = ""; examCsvPreview.textContent = "";
    examCsvPreview.appendChild(mk("p", "exam-import-success", t("تم استيراد ", "Imported ") + imported + t(" سؤالًا بنجاح.", " questions successfully.")));
    admSay(t("تم استيراد جميع الأسئلة. لم يتم حفظ أي جزء قبل نجاح العملية كاملة.", "All questions were imported; no partial data was saved."), "success");
    await refreshAdminExams();
  });

  async function loadBankQuestions() {
    const requestToken = ++bankLoadToken;
    const generation = profileGeneration, userId = activeProfileUid;
    const isStale = function () { return requestToken !== bankLoadToken || !isCurrentProfile(generation, userId); };
    if (!examBankList || isStale()) return;
    const exam = adminExamRecords.find(function (item) { return item.id === selectedAdminExamId; });
    examBankList.textContent = ""; adminBankQuestions = [];
    if (!exam) { examBankList.appendChild(mk("p", "exam-muted", t("اختر مسودة امتحان لعرض أسئلة الصف المناسب.", "Choose an exam draft to view questions for its grade."))); return; }
    examBankList.appendChild(mk("p", "exam-muted", t("جارٍ تحميل بنك الأسئلة...", "Loading question bank...")));
    let query = client.from("exam_question_bank").select("id, grade, unit, difficulty, question, options, correct_index, explanation, created_at", { count: "exact" }).eq("grade", exam.grade).order("created_at", { ascending: false });
    if (examBankUnit.value) query = query.eq("unit", Number(examBankUnit.value));
    if (examBankDifficulty.value) query = query.eq("difficulty", examBankDifficulty.value);
    const search = examBankSearch.value.trim();
    if (search) query = query.ilike("question", "%" + search.replace(/[\\%_]/g, "\\$&") + "%");
    const start = adminBankPage * ADMIN_BANK_PAGE_SIZE;
    const { data, error, count } = await query.range(start, start + ADMIN_BANK_PAGE_SIZE - 1);
    if (isStale()) return;
    examBankList.textContent = "";
    if (error) { examBankList.appendChild(mk("p", "exam-result-load-error", t("تعذر تحميل بنك الأسئلة: ", "Could not load question bank: ") + error.message)); return; }
    adminBankQuestions = data || [];
    if (!adminBankQuestions.length) { examBankList.appendChild(mk("p", "exam-muted", t("لا توجد أسئلة مطابقة. احفظ أسئلة أو غيّر عوامل التصفية.", "No matching questions. Save questions to the bank or adjust filters."))); return; }
    adminBankQuestions.forEach(function (item) {
      const card = mk("article", "exam-bank-question-card");
      card.appendChild(mk("strong", "", item.question));
      card.appendChild(mk("p", "exam-muted", [GRADES[item.grade] || item.grade, item.unit ? t("الوحدة ", "Unit ") + item.unit : t("بدون وحدة", "No unit"), item.difficulty || t("صعوبة غير محددة", "Difficulty not set")].join(" · ")));
      const correct = Array.isArray(item.options) ? item.options[item.correct_index] : "";
      card.appendChild(mk("p", "exam-bank-answer", t("الإجابة الصحيحة: ", "Correct answer: ") + String(correct || "")));
      if (item.explanation) card.appendChild(mk("p", "exam-muted", t("الشرح: ", "Explanation: ") + item.explanation));
      const add = admBtn(t("أضف للمسودة", "Add to draft"), "exam-text-button", async function () {
        if (isStale() || selectedAdminExamId !== exam.id) return;
        const position = currentAdminQuestions.reduce(function (max, question) { return Math.max(max, Number(question.position) || 0); }, -1) + 1;
        add.disabled = true;
        const { error: addError } = await client.rpc("admin_add_bank_question_to_exam", { p_exam_id: exam.id, p_bank_question_id: item.id, p_position: position });
        if (isStale() || selectedAdminExamId !== exam.id) return;
        if (addError) { add.disabled = false; return admSay(t("تعذر إضافة السؤال: ", "Could not add question: ") + addError.message, "error"); }
        admSay(t("تمت إضافة نسخة من السؤال إلى المسودة.", "A copy of the question was added to the draft."), "success");
        await refreshAdminExams();
      });
      add.disabled = exam.published || currentAdminQuestions.some(function (question) { return question.bank_question_id === item.id; });
      card.appendChild(add); examBankList.appendChild(card);
    });
    if (count > ADMIN_BANK_PAGE_SIZE) {
      const pager = mk("div", "exam-bank-pagination");
      const previous = admBtn(t("السابق", "Previous"), "exam-text-button", function () { adminBankPage = Math.max(0, adminBankPage - 1); loadBankQuestions(); });
      const pages = Math.max(1, Math.ceil(count / ADMIN_BANK_PAGE_SIZE));
      previous.disabled = adminBankPage === 0;
      const next = admBtn(t("التالي", "Next"), "exam-text-button", function () { if (adminBankPage + 1 < pages) { adminBankPage += 1; loadBankQuestions(); } });
      next.disabled = adminBankPage + 1 >= pages;
      pager.append(previous, mk("span", "exam-muted", t("صفحة ", "Page ") + (adminBankPage + 1) + " / " + pages + " · " + t("عدد النتائج: ", "Results: ") + count), next);
      examBankList.appendChild(pager);
    }
  }
  document.getElementById("exam-bank-refresh")?.addEventListener("click", loadBankQuestions);
  if (examBankExportButton) examBankExportButton.addEventListener("click", exportQuestionBankCsv);
  [examBankUnit, examBankDifficulty].forEach(function (select) { select.addEventListener("change", function () { adminBankPage = 0; loadBankQuestions(); }); });
  examBankSearch.addEventListener("input", function () { adminBankPage = 0; window.clearTimeout(examBankSearch._timer); examBankSearch._timer = window.setTimeout(loadBankQuestions, 180); });

  async function refreshAdminExams() {
    const generation = profileGeneration, userId = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const preferredId = examAdminSelect.value || selectedAdminExamId;
    const previouslySelectedId = selectedAdminExamId;
    examAdminList.textContent = "";
    examAdminList.appendChild(mk("p", "exam-muted", t("جارٍ تحميل الامتحانات...", "Loading exams...")));
    const results = await Promise.all([
      client.from("exams").select("id, grade, title, published, position, opens_at, closes_at, description, duration_minutes, shuffle_questions, shuffle_options").order("grade").order("position"),
      client.from("exam_questions").select("id, exam_id"),
      client.from("exam_answers").select("question_id")
    ]);
    if (isStale()) return;
    const examResult = results[0], questionResult = results[1], answerResult = results[2];
    if (examResult.error) {
      examAdminList.textContent = t("تعذر تحميل الامتحانات: ", "Could not load exams: ") + examResult.error.message;
      return;
    }
    const exams = examResult.data || [];
    const counts = {}, answerCounts = {}, questionToExam = {};
    (questionResult.data || []).forEach(function (question) {
      counts[question.exam_id] = (counts[question.exam_id] || 0) + 1;
      questionToExam[question.id] = question.exam_id;
    });
    (answerResult.data || []).forEach(function (answer) {
      const examId = questionToExam[answer.question_id];
      if (examId) answerCounts[examId] = (answerCounts[examId] || 0) + 1;
    });
    const integrityAvailable = !questionResult.error && !answerResult.error;
    adminExamRecords = exams;
    updateExamResultsFilter();
    const placeholder = mk("option", "", t("اختر الامتحان", "Choose an exam"));
    placeholder.value = "";
    examAdminSelect.textContent = "";
    examAdminSelect.appendChild(placeholder);
    examAdminList.textContent = "";
    exams.forEach(function (exam) {
      const option = mk("option", "", (GRADES[exam.grade] || exam.grade) + " — " + exam.title + " · " + (counts[exam.id] || 0));
      option.value = exam.id;
      examAdminSelect.appendChild(option);
      examAdminList.appendChild(renderExamAdminCard(exam, counts, answerCounts, integrityAvailable));
    });
    if (questionResult.error || answerResult.error) {
      examAdminList.appendChild(mk("p", "exam-muted", t("تعذر التحقق من اكتمال الأسئلة ومفاتيح الإجابة؛ سيظل النشر متوقفًا حتى يتاح التحقق.", "Could not verify question and answer-key completeness; publishing remains disabled until this can be checked.")));
    }
    if (!exams.length) examAdminList.appendChild(mk("p", "exam-muted", t("لم تُنشئ امتحانات بعد. أنشئ مسودة للبدء.", "No exams yet. Create a draft to get started.")));
    const selected = exams.some(function (exam) { return exam.id === preferredId; }) ? preferredId : "";
    if (selected !== previouslySelectedId) adminBankPage = 0;
    examAdminSelect.value = selected;
    selectedAdminExamId = selected;
    const selectedExam = exams.find(function (exam) { return exam.id === selected; });
    examCsvImportButton.disabled = !selectedExam || selectedExam.published || !pendingCsvQuestions.length;
    if (isStale()) return;
    await loadAdminExamQuestions(selected, false);
    if (isStale()) return;
    await loadBankQuestions();
  }

  function updateExamResultsFilter() {
    const previous = examResultsFilter.value;
    examResultsFilter.textContent = "";
    const allOption = mk("option", "", t("كل الامتحانات", "All exams"));
    allOption.value = "";
    examResultsFilter.appendChild(allOption);
    adminExamRecords.forEach(function (exam) {
      const option = mk("option", "", (GRADES[exam.grade] || exam.grade) + " — " + exam.title);
      option.value = exam.id;
      examResultsFilter.appendChild(option);
    });
    examResultsFilter.value = adminExamRecords.some(function (exam) { return exam.id === previous; }) ? previous : "";
  }

  async function exportQuestionBankCsv() {
    if (!examBankExportButton) return;
    examBankExportButton.disabled = true;
    try {
      const rows = [["grade","unit","difficulty","question","option1","option2","option3","option4","option5","option6","option7","option8","correct_index","explanation"]];
      for (let from=0; ; from+=500) {
        let query=client.from("exam_question_bank").select("grade,unit,difficulty,question,options,correct_index,explanation").order("created_at",{ascending:true}).range(from,from+499);
        const {data,error}=await query; if(error) throw error;
        (data||[]).forEach(function(q){ const opts=Array.isArray(q.options)?q.options:[]; const row=[q.grade,q.unit||"",q.difficulty||"",q.question]; for(let i=0;i<8;i++) row.push(opts[i]||""); row.push(Number(q.correct_index)+1,q.explanation||""); rows.push(row); });
        if(!data||data.length<500) break;
      }
      downloadCsv(rows,"englirise-question-bank");
      admSay(t("تم تصدير بنك الأسئلة بصيغة CSV.","Question bank exported as CSV."),"success");
    } catch(error) { admSay(t("تعذر تصدير بنك الأسئلة: ","Could not export question bank: ")+error.message,"error"); }
    finally { examBankExportButton.disabled=false; }
  }

  function csvCell(value) {
    let text = String(value == null ? "" : value);
    if (/^[\u0000-\u0020]*[=+\-@]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportAdminExamResults() {
    if (!currentAdminResultsForExport.length) return;
    const headers = [t("اسم الطالب", "Student name"), t("الامتحان", "Exam"), t("الصف", "Grade"), t("الدرجة", "Score"), t("من", "Out of"), t("تاريخ المحاولة", "Submitted at")];
    const lines = [headers].concat(currentAdminResultsForExport.map(function (result) {
      return [result.studentName, result.examTitle, result.grade, result.score, result.total, result.createdAt];
    })).map(function (row) { return row.map(csvCell).join(","); });
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "englirise-exam-results-" + new Date().toISOString().slice(0, 10) + ".csv";
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function renderAdminExamResultsSummary(results) {
    examResultsSummaryGrid.textContent = "";
    const valid = results.map(function (result) {
      const score = Number(result.score), total = Number(result.total);
      return { score: score, total: total, percentage: total > 0 ? (score / total) * 100 : NaN };
    }).filter(function (result) { return Number.isFinite(result.percentage); });
    const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG";
    function formatPercent(value) {
      return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value) + "%";
    }
    function addStat(label, value, detail) {
      const card = mk("div", "exam-result-stat");
      card.appendChild(mk("span", "", label));
      card.appendChild(mk("strong", "", value));
      if (detail) card.appendChild(mk("small", "", detail));
      examResultsSummaryGrid.appendChild(card);
    }
    addStat(t("المحاولات", "Attempts"), new Intl.NumberFormat(locale).format(results.length));
    if (valid.length) {
      const average = valid.reduce(function (sum, result) { return sum + result.percentage; }, 0) / valid.length;
      const best = valid.reduce(function (current, result) { return result.percentage > current.percentage ? result : current; });
      const lowest = valid.reduce(function (current, result) { return result.percentage < current.percentage ? result : current; });
      addStat(t("متوسط الدرجة", "Average score"), formatPercent(average));
      addStat(t("أعلى نتيجة", "Highest result"), formatPercent(best.percentage), String(best.score) + " / " + String(best.total));
      addStat(t("أقل نتيجة", "Lowest result"), formatPercent(lowest.percentage), String(lowest.score) + " / " + String(lowest.total));
    } else {
      const unavailable = t("غير متاح", "N/A");
      addStat(t("متوسط الدرجة", "Average score"), unavailable);
      addStat(t("أعلى نتيجة", "Highest result"), unavailable);
      addStat(t("أقل نتيجة", "Lowest result"), unavailable);
    }
    examResultsSummary.hidden = false;
  }

  async function refreshAdminExamResults() {
    const generation = profileGeneration, userId = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const loadToken = ++adminResultLoadToken;
    const selectedExamId = examResultsFilter.value;
    currentAdminResultsForExport = [];
    examResultsExportButton.disabled = true;
    examResultsSummaryGrid.textContent = "";
    examResultsSummary.hidden = true;
    examAdminResultsList.textContent = "";
    examAdminResultsList.setAttribute("aria-busy", "true");
    examAdminResultsList.appendChild(mk("p", "exam-muted", t("جارٍ تحميل النتائج...", "Loading results...")));
    examResultsRefreshButton.disabled = true;
    try {
      let query = client.from("exam_results")
        .select("id, user_id, exam_id, score, total, created_at")
        .order("created_at", { ascending: false })
        .limit(100);
      if (selectedExamId) query = query.eq("exam_id", selectedExamId);
      const { data: results, error } = await query;
      if (loadToken !== adminResultLoadToken || isStale()) return;
      if (error) {
        examAdminResultsList.textContent = "";
        examAdminResultsList.appendChild(mk("p", "exam-muted exam-result-load-error", t("تعذر تحميل نتائج الطلاب: ", "Could not load student results: ") + error.message));
        return;
      }
      if (!results || !results.length) {
        examAdminResultsList.textContent = "";
        examAdminResultsList.appendChild(mk("p", "exam-muted", t("لا توجد نتائج لهذا الاختيار حتى الآن.", "No results for this selection yet.")));
        return;
      }
      const userIds = Array.from(new Set(results.map(function (result) { return result.user_id; }).filter(Boolean)));
      let profiles = [], profileError = null;
      if (userIds.length) {
        const profileResponse = await client.from("profiles").select("id, full_name").in("id", userIds);
        profiles = profileResponse.data || [];
        profileError = profileResponse.error;
      }
      if (loadToken !== adminResultLoadToken || isStale()) return;
      const profileById = {};
      profiles.forEach(function (profile) { profileById[profile.id] = profile; });
      const examById = {};
      adminExamRecords.forEach(function (exam) { examById[exam.id] = exam; });
      const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG";
      examAdminResultsList.textContent = "";
      if (results.length) renderAdminExamResultsSummary(results);
      const exportRows = [];
      results.forEach(function (result) {
        const exam = examById[result.exam_id];
        const profile = profileById[result.user_id];
        const studentName = profile && profile.full_name ? profile.full_name : t("الطالب", "Student") + " · " + String(result.user_id || "").slice(0, 8);
        const examTitle = exam ? exam.title : t("امتحان غير متاح", "Exam unavailable");
        const grade = exam ? (GRADES[exam.grade] || exam.grade) : t("صف غير متاح", "Grade unavailable");
        exportRows.push({ studentName: studentName, examTitle: examTitle, grade: grade, score: result.score, total: result.total, createdAt: result.created_at || "" });
        const card = mk("article", "exam-admin-result-card");
        const details = mk("div", "exam-admin-result-details");
        details.appendChild(mk("strong", "exam-admin-result-student", studentName));
        details.appendChild(mk("span", "exam-admin-result-exam", examTitle));
        const createdAt = result.created_at ? new Date(result.created_at) : null;
        const dateLabel = createdAt && !Number.isNaN(createdAt.getTime())
          ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(createdAt)
          : t("تاريخ غير متاح", "Date unavailable");
        details.appendChild(mk("span", "exam-admin-result-meta", grade + " · " + dateLabel));
        const score = mk("strong", "exam-admin-result-score", String(result.score) + " / " + String(result.total));
        score.setAttribute("aria-label", t("الدرجة: ", "Score: ") + String(result.score) + " / " + String(result.total));
        card.append(details, score);
        const retry = mk("button", "exam-text-button", t("السماح بمحاولة جديدة", "Allow retry"));
        retry.type = "button";
        retry.addEventListener("click", async function () {
          if (!window.confirm(t("هيتمسح ده النتيجة بتاعة " + studentName + " وهيقدر يحل الامتحان تاني. متأكد؟", "This deletes " + studentName + "'s result so they can take the exam again. Continue?"))) return;
          retry.disabled = true;
          const res = await client.rpc("admin_allow_exam_retry", { p_result_id: result.id });
          if (isStale() || loadToken !== adminResultLoadToken) return;
          if (res.error) { retry.disabled = false; window.alert(t("تعذر التنفيذ: ", "Could not do it: ") + res.error.message); return; }
          refreshAdminExamResults();
        });
        card.appendChild(retry);
        examAdminResultsList.appendChild(card);
      });
      currentAdminResultsForExport = exportRows;
      examResultsExportButton.disabled = !exportRows.length;
      if (profileError) examAdminResultsList.appendChild(mk("p", "exam-muted", t("تعذر تحميل بعض أسماء الطلاب؛ تظهر معرفات مختصرة بدلًا منها.", "Some student names could not be loaded; shortened IDs are shown instead.")));
      if (results.length === 100) examAdminResultsList.appendChild(mk("p", "exam-muted exam-results-limit-note", t("يعرض العرض والتصدير أحدث 100 نتيجة. استخدم التصفية لتضييق القائمة.", "The list and export include the latest 100 results. Use the filter to narrow the list.")));
    } catch (error) {
      if (loadToken === adminResultLoadToken && !isStale()) {
        currentAdminResultsForExport = [];
        examResultsExportButton.disabled = true;
        examAdminResultsList.textContent = "";
        examAdminResultsList.appendChild(mk("p", "exam-muted exam-result-load-error", t("تعذر تحميل نتائج الطلاب: ", "Could not load student results: ") + (error && error.message ? error.message : String(error))));
      }
    } finally {
      if (loadToken === adminResultLoadToken) {
        examAdminResultsList.setAttribute("aria-busy", "false");
        examResultsRefreshButton.disabled = false;
      }
    }
  }

  let adminExamQuestionsToken = 0;
  async function loadAdminExamQuestions(examId, clearForm) {
    const generation = profileGeneration, userId = activeProfileUid;
    const token = ++adminExamQuestionsToken;
    const isStale = function () { return !isCurrentProfile(generation, userId) || token !== adminExamQuestionsToken || (examId || "") !== (selectedAdminExamId || ""); };
    selectedAdminExamId = examId || "";
    currentAdminQuestions = [];
    examQuestionList.textContent = "";
    if (clearForm) resetExamQuestionForm();
    if (!examId) {
      examQuestionForm.hidden = true;
      examEditorNote.textContent = t("اختر امتحانًا من القائمة لعرض الأسئلة وإضافتها.", "Choose an exam to review and add questions.");
      examQuestionList.appendChild(mk("p", "exam-muted", t("ستظهر الأسئلة هنا بعد اختيار امتحان.", "Questions will appear here after you choose an exam.")));
      return;
    }
    const exam = adminExamRecords.find(function (item) { return item.id === examId; });
    examQuestionForm.hidden = false;
    const controls = examQuestionForm.querySelectorAll("input, textarea, select, button");
    controls.forEach(function (control) { control.disabled = Boolean(exam && exam.published); });
    if (exam && exam.published) {
      examEditorNote.textContent = t("هذا الامتحان منشور. ألغِ نشره من القائمة قبل تعديل أسئلته.", "This exam is published. Unpublish it from the list before changing its questions.");
    } else {
      examEditorNote.textContent = t("المسودة محددة. أضف الأسئلة ثم راجع مفاتيح الإجابة قبل النشر.", "Draft selected. Add questions and review answer keys before publishing.");
    }
    examQuestionList.appendChild(mk("p", "exam-muted", t("جارٍ تحميل الأسئلة...", "Loading questions...")));
    const { data: questions, error } = await client.from("exam_questions")
      .select("id, position, question, options, unit, difficulty, bank_question_id, category").eq("exam_id", examId).order("position");
    if (isStale()) return;
    examQuestionList.textContent = "";
    if (error) {
      examQuestionList.appendChild(mk("p", "exam-muted", t("تعذر تحميل أسئلة الامتحان: ", "Could not load exam questions: ") + error.message));
      return;
    }
    currentAdminQuestions = questions || [];
    if (!currentAdminQuestions.length) {
      examQuestionList.appendChild(mk("p", "exam-muted", t("لا توجد أسئلة بعد. أضف السؤال الأول من النموذج أعلاه.", "No questions yet. Add the first one using the form above.")));
      return;
    }
    const ids = currentAdminQuestions.map(function (question) { return question.id; });
    const { data: answers, error: answerError } = await client.from("exam_answers")
      .select("question_id, correct_index").in("question_id", ids);
    if (isStale()) return;
    const answerMap = {};
    (answers || []).forEach(function (answer) { answerMap[answer.question_id] = answer.correct_index; });
    if (answerError) examQuestionList.appendChild(mk("p", "exam-muted", t("تعذر تحميل مفاتيح الإجابة؛ تحقق من صلاحيات الإدارة.", "Could not load answer keys; check administrator permissions.")));
    currentAdminQuestions.forEach(function (question, index) {
      const card = mk("article", "exam-question-admin-card");
      const header = mk("div", "exam-question-admin-heading");
      header.append(mk("span", "exam-question-number", String(index + 1).padStart(2, "0")), mk("strong", "", question.question));
      card.appendChild(header);
      const tags = [question.unit ? t("الوحدة ", "Unit ") + question.unit : "", question.difficulty ? t({easy:"سهل",medium:"متوسط",hard:"صعب"}[question.difficulty], question.difficulty) : ""].filter(Boolean);
      if (question.bank_question_id) tags.push(t("محفوظ في البنك ✓", "Saved in bank ✓"));
      if (tags.length) card.appendChild(mk("p", "exam-muted exam-question-tags-note", tags.join(" · ")));
      const catSel = mk("select", "exam-cat-select");
      catSel.setAttribute("aria-label", t("تصنيف السؤال", "Question category"));
      [["", t("بدون تصنيف", "No category")], ["grammar", t("قواعد", "Grammar")], ["reading", t("قراءة", "Reading")], ["vocab", t("مفردات", "Vocabulary")], ["general", t("عام", "General")]].forEach(function (c) {
        const o = mk("option", "", c[1]); o.value = c[0]; catSel.appendChild(o);
      });
      catSel.value = question.category || "";
      catSel.addEventListener("change", async function () {
        if (isStale()) return;
        const { error: catError } = await client.from("exam_questions").update({ category: catSel.value || null }).eq("id", question.id);
        if (isStale()) return;
        if (catError) admSay(t("تعذر حفظ التصنيف: ", "Could not save category: ") + catError.message, "error");
      });
      card.appendChild(catSel);
      const choices = mk("div", "exam-admin-options");
      (Array.isArray(question.options) ? question.options : []).forEach(function (text, optionIndex) {
        const correct = !answerError && answerMap[question.id] === optionIndex;
        const choice = mk("div", "exam-admin-option" + (correct ? " is-correct" : ""));
        choice.append(mk("span", "exam-admin-option-index", String(optionIndex + 1)), mk("span", "exam-admin-option-text", String(text)));
        if (correct) choice.appendChild(mk("span", "exam-correct-tag", t("الإجابة الصحيحة", "Correct answer")));
        choices.appendChild(choice);
      });
      card.appendChild(choices);
      if (!answerError && answerMap[question.id] === undefined) card.appendChild(mk("p", "exam-missing-answer", t("لم يُحفظ مفتاح إجابة لهذا السؤال.", "No answer key is saved for this question.")));
      const remove = admBtn(t("حذف السؤال", "Delete question"), "exam-delete-question", async function () {
        if (isStale()) return;
        if (exam && exam.published) return admSay(t("ألغِ نشر الامتحان قبل حذف أسئلته.", "Unpublish the exam before deleting its questions."), "error");
        if (!confirm(t("سيُحذف السؤال ومفتاح إجابته. هل تريد المتابعة؟", "This question and its answer key will be deleted. Continue?"))) return;
        remove.disabled = true;
        const { error: deleteError } = await client.from("exam_questions").delete().eq("id", question.id);
        if (isStale()) return;
        if (deleteError) {
          remove.disabled = false;
          return admSay(t("تعذر حذف السؤال: ", "Could not delete question: ") + deleteError.message, "error");
        }
        admSay(t("تم حذف السؤال.", "Question deleted."), "success");
        await refreshAdminExams();
      });
      remove.disabled = Boolean(exam && exam.published);
      const questionActions = mk("div", "exam-question-actions");
      questionActions.appendChild(remove);
      if (!question.bank_question_id) {
        const saveBank = admBtn(t("حفظ في بنك الأسئلة", "Save to question bank"), "exam-text-button", async function () {
          if (isStale()) return;
          saveBank.disabled = true;
          const { error: bankError } = await client.rpc("admin_save_exam_question_to_bank", { p_question_id: question.id });
          if (isStale()) return;
          if (bankError) { saveBank.disabled = false; return admSay(t("تعذر حفظ السؤال في البنك: ", "Could not save question to bank: ") + bankError.message, "error"); }
          admSay(t("تم حفظ السؤال في بنك الأسئلة.", "Question saved to the bank."), "success");
          await refreshAdminExams();
        });
        saveBank.disabled = Boolean(exam && exam.published);
        questionActions.appendChild(saveBank);
      }
      card.appendChild(questionActions);
      examQuestionList.appendChild(card);
    });
  }

  examAdminSelect.addEventListener("change", function () {
    adminBankPage = 0;
    loadAdminExamQuestions(examAdminSelect.value, true);
    loadBankQuestions();
    const exam = adminExamRecords.find(function (item) { return item.id === examAdminSelect.value; });
    examCsvImportButton.disabled = !exam || exam.published || !pendingCsvQuestions.length;
  });
  examRefreshButton.addEventListener("click", refreshAdminExams);
  examResultsFilter.addEventListener("change", refreshAdminExamResults);
  examResultsExportButton.addEventListener("click", exportAdminExamResults);
  examResultsRefreshButton.addEventListener("click", refreshAdminExamResults);
  examAddOptionButton.addEventListener("click", function () {
    if (examOptionInputs().length < MAX_EXAM_OPTIONS) addExamOptionField("");
  });
  resetExamQuestionForm();

  /* الحماية دي بتخلي بوابة الطالب تشتغل حتى لو ماركب لوحة الأدمن مش موجود في الصفحة
     (بنستخدمها لما ننقل اللوحة لـ admin.html). */
  var examFormEl = (document.getElementById("exam-form") || ghostEl());
  if (examFormEl) examFormEl.addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = event.target, values = new FormData(form);
    const opensAt = localInputToIso(String(values.get("opens_at") || ""));
    const closesAt = localInputToIso(String(values.get("closes_at") || ""));
    if (values.get("opens_at") && !opensAt || values.get("closes_at") && !closesAt) return admSay(t("صيغة موعد الفتح أو الإغلاق غير صحيحة.", "The opening or closing date/time is invalid."), "error");
    if (opensAt && closesAt && new Date(closesAt) <= new Date(opensAt)) return admSay(t("موعد الإغلاق يجب أن يكون بعد موعد الفتح.", "The closing time must be later than the opening time."), "error");
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = true;
    admSay(t("جارٍ إنشاء مسودة الامتحان...", "Creating exam draft..."));
    const { data: inserted, error } = await client.from("exams").insert({
      grade: values.get("grade"), title: String(values.get("title")).trim(),
      description: String(values.get("description") || "").trim(),
      published: false, position: Math.floor(Date.now() / 1000), opens_at: opensAt, closes_at: closesAt,
      duration_minutes: values.get("duration_minutes") ? Number(values.get("duration_minutes")) : null,
      ...(values.get("plan_month") ? { plan_month: Number(values.get("plan_month")) } : {}),
      shuffle_questions: form.elements.shuffle_questions.checked, shuffle_options: form.elements.shuffle_options.checked
    }).select("id").single();
    submit.disabled = false;
    if (error) return admSay(t("تعذر إنشاء الامتحان: ", "Could not create exam: ") + error.message, "error");
    form.reset();
    admSay(t("تم إنشاء المسودة. أضف الأسئلة ومفاتيح الإجابة من محرر الأسئلة.", "Draft created. Add questions and answer keys in the question editor."), "success");
    await refreshAdminExams();
    if (inserted && inserted.id) {
      examAdminSelect.value = inserted.id;
      await loadAdminExamQuestions(inserted.id, true);
      await loadBankQuestions();
      examAdminSelect.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  });

  examQuestionForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const examId = selectedAdminExamId;
    const exam = adminExamRecords.find(function (item) { return item.id === examId; });
    if (!examId || !exam) return admSay(t("اختر امتحانًا أولًا.", "Choose an exam first."), "error");
    if (exam.published) return admSay(t("ألغِ نشر الامتحان قبل إضافة الأسئلة.", "Unpublish the exam before adding questions."), "error");
    if (!examQuestionForm.reportValidity()) return;
    const options = examOptionInputs().map(function (input) { return input.value.trim(); });
    const correctIndex = Number(examCorrectIndex.value);
    if (options.length < 2 || options.length > MAX_EXAM_OPTIONS || options.some(function (option) { return !option; }) || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      return admSay(t("أكمل اختيارين على الأقل وحدد الإجابة الصحيحة من الاختيارات.", "Enter at least two complete options and choose the correct answer."), "error");
    }
    const submit = examQuestionForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    admSay(t("جارٍ حفظ السؤال ومفتاح الإجابة...", "Saving the question and answer key..."));
    const position = currentAdminQuestions.reduce(function (max, question) { return Math.max(max, Number(question.position) || 0); }, -1) + 1;
    const values = new FormData(examQuestionForm);
    const { data: insertedQuestionId, error } = await client.rpc("admin_save_exam_question_v2", {
      p_exam_id: examId,
      p_position: position,
      p_question: String(values.get("question")).trim(),
      p_options: options,
      p_correct_index: correctIndex,
      p_unit: values.get("unit") ? Number(values.get("unit")) : null,
      p_difficulty: values.get("difficulty") || null,
      p_explanation: String(values.get("explanation") || "").trim() || null,
      p_save_to_bank: (document.getElementById("exam-save-to-bank") || ghostEl()).checked
    });
    if (error) {
      submit.disabled = false;
      const notInstalled = error.code === "PGRST202" || error.code === "42883";
      const message = notInstalled
        ? t("دالة الحفظ الذرّي غير مثبّتة بعد؛ شغّل ملف SQL الخاص بها في Supabase. ", "The atomic-save function is not installed yet; run its SQL file in Supabase. ")
        : t("تعذر حفظ السؤال ومفتاح الإجابة: ", "Could not save the question and answer key: ");
      return admSay(message + error.message, "error");
    }
    if (!insertedQuestionId) {
      submit.disabled = false;
      return admSay(t("لم تُرجع قاعدة البيانات معرّف السؤال بعد الحفظ.", "The database did not return a question ID after saving."), "error");
    }
    resetExamQuestionForm();
    submit.disabled = false;
    admSay(t("تم حفظ السؤال ومفتاح إجابته وبياناته بنجاح.", "Question, answer key, and metadata saved."), "success");
    await refreshAdminExams();
  });

  async function refreshAdmin() {
    const generation = profileGeneration, userId = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    const afterCurrentChange = function () { if (!isStale()) afterChange(); };
    if (isStale()) return;
    let { data: courses, error } = await client.from("courses").select("id, grade, title, published, gate_lessons, access_days").order("grade").order("position");
    if (isStale()) return;
    if (error) {
      const r2 = await client.from("courses").select("id, grade, title, published").order("grade").order("position");
      if (isStale()) return;
      courses = r2.data; error = r2.error;
    }
    if (error) return admSay("تعذر تحميل الكورسات: " + error.message, "error");
    const { data: lessons } = await client.from("lessons").select("id, course_id, title, published, unit, is_free").order("position");
    if (isStale()) return;
    adminCourses = courses || []; adminLessons = lessons || [];
    updateWeeklyCourseChoices();
    admSelect.textContent = "";
    const first = mk("option", "", "اختر الكورس"); first.value = ""; admSelect.appendChild(first);
    admList.textContent = "";
    courses.forEach(function (c) {
      const o = mk("option", "", (GRADES[c.grade] || "مهارات اللغة") + " — " + c.title); o.value = c.id; admSelect.appendChild(o);
      const box = mk("div", "adm-c");
      const head = mk("div", "adm-row");
      const nm = mk("span", "", c.title + " (" + (GRADES[c.grade] || "مهارات اللغة") + ")");
      const st = mk("span", "adm-tag", c.published ? "منشور" : "مخفي");
      const gt = c.gate_lessons ? mk("span", "adm-tag", "قفل الحصص شغال") : "";
      head.append(nm, st, gt,
        admBtn(c.gate_lessons ? "إيقاف قفل الحصص" : "تشغيل قفل الحصص", "", async function () { if (isStale()) return; const { error: ge } = await client.from("courses").update({ gate_lessons: !c.gate_lessons }).eq("id", c.id); if (isStale()) return; if (ge) return admSay("تعذر التعديل. لازم يتشغل ملف supabase_session_unlock.sql الأول.", "error"); afterCurrentChange(); }),
        admBtn(c.access_days ? "مدة الاشتراك: " + c.access_days + " يوم" : "تحديد مدة اشتراك", "", async function () {
          const v = prompt("عدد الأيام بعد التفعيل (سيب فاضي أو 0 لإلغاء المدة). بتنطبق على الكورسات اللي بكود تفعيل بس.", c.access_days || "");
          if (v === null) return;
          const n = parseInt(String(v).trim(), 10);
          const days = (!n || n < 1) ? null : Math.min(n, 3650);
          if (isStale()) return;
          const { error: ae } = await client.from("courses").update({ access_days: days }).eq("id", c.id);
          if (isStale()) return;
          if (ae) return admSay("تعذر التعديل. لازم يتشغل ملف supabase_access_period_signup.sql الأول.", "error");
          afterCurrentChange();
        }),
        admBtn(c.published ? "إخفاء" : "نشر", "", async function () { if (isStale()) return; const { error: pe } = await client.from("courses").update({ published: !c.published }).eq("id", c.id); if (isStale()) return; if (pe) return admSay("تعذر تغيير حالة النشر: " + pe.message, "error"); afterCurrentChange(); }),
        admBtn("حذف", "del", async function () { if (isStale() || !confirm("حذف الكورس وكل دروسه؟")) return; const { error: de } = await client.from("courses").delete().eq("id", c.id); if (isStale()) return; if (de) return admSay("تعذر حذف الكورس: " + de.message, "error"); afterCurrentChange(); }));
      box.appendChild(head);
      (lessons || []).filter(function (l) { return l.course_id === c.id; }).forEach(function (l) {
        const r = mk("div", "adm-row");
        const us = mk("select", "adm-unit"); us.title = "وحدة الدرس";
        [["", "بدون وحدة"], [1, "وحدة 1"], [2, "وحدة 2"], [3, "وحدة 3"], [4, "وحدة 4"], [5, "وحدة 5"], [6, "وحدة 6"]].forEach(function (u) { const o = mk("option", "", u[1]); o.value = u[0]; us.appendChild(o); });
        us.value = l.unit ? String(l.unit) : "";
        us.addEventListener("change", async function () {
          if (isStale()) return;
          us.disabled = true;
          const { error: ue } = await client.from("lessons").update({ unit: us.value ? Number(us.value) : null }).eq("id", l.id);
          if (isStale()) return;
          if (ue) { admSay("تعذر تعديل الوحدة: " + ue.message, "error"); us.value = l.unit ? String(l.unit) : ""; us.disabled = false; return; }
          afterCurrentChange();
        });
        r.append(mk("span", "", "▶ " + (l.unit ? "[وحدة " + l.unit + "] " : "") + l.title), mk("span", "adm-tag", l.published ? "منشور" : "مخفي"), l.is_free ? mk("span", "adm-tag", "مجاني") : "", us,
          admBtn(l.is_free ? "إلغاء المجاني" : "اجعله مجاني", "", async function () { if (isStale()) return; const { error: fe } = await client.from("lessons").update({ is_free: !l.is_free }).eq("id", l.id); if (isStale()) return; if (fe) return admSay("تعذر التعديل: " + fe.message, "error"); afterCurrentChange(); }),
          admBtn(l.published ? "إخفاء" : "نشر", "", async function () { if (isStale()) return; const { error: le } = await client.from("lessons").update({ published: !l.published }).eq("id", l.id); if (isStale()) return; if (le) return admSay("تعذر تغيير حالة النشر: " + le.message, "error"); afterCurrentChange(); }),
          admBtn("حذف", "del", async function () { if (isStale() || !confirm("حذف الدرس؟")) return; const { error: ld } = await client.from("lessons").delete().eq("id", l.id); if (isStale()) return; if (ld) return admSay("تعذر حذف الدرس: " + ld.message, "error"); afterCurrentChange(); }));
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
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (isStale()) return;
    const {data:items,error}=await client.from("weekly_lesson_plan").select("id, grade, lesson_id, week_start, position").order("week_start",{ascending:false}).order("position");
    if (isStale()) return;
    weeklyAdminList.textContent="";
    if(error){weeklyAdminList.appendChild(mk("p","exam-muted",t("تعذر تحميل الخطة الأسبوعية. شغّل إعداد قاعدة البيانات أولًا.","Could not load the weekly plan. Apply the database setup first.")));return;}
    const byId={};adminLessons.forEach(function(l){byId[l.id]=l;});
    (items||[]).forEach(function(item){
      const lesson=byId[item.lesson_id];
      const row=mk("div","exam-admin-card"), line=mk("div","adm-row");
      line.append(mk("strong","",lesson?lesson.title:t("درس محذوف","Deleted lesson")),mk("span","adm-tag",GRADES[item.grade]||item.grade),mk("span","adm-tag",item.week_start));
      line.appendChild(admBtn(t("حذف من الخطة","Remove from plan"),"del",async function(){if(isStale()||!confirm(t("تحذف هذا الدرس من الخطة الأسبوعية؟","Remove this lesson from the weekly plan?")))return;const {error:delError}=await client.from("weekly_lesson_plan").delete().eq("id",item.id);if(isStale())return;if(delError)admSay(t("تعذر الحذف: ","Could not delete: ")+delError.message,"error");else{admSay(t("تم حذف الدرس من الخطة.","Lesson removed from the plan."),"success");refreshWeeklyAdmin();}}));
      row.appendChild(line);weeklyAdminList.appendChild(row);
    });
    if(!items||!items.length)weeklyAdminList.appendChild(mk("p","exam-muted",t("لم تضف دروسًا للخطة الأسبوعية بعد.","No lessons have been added to the weekly plan yet.")));
  }
  weeklyForm.addEventListener("submit",async function(event){
    event.preventDefault();const generation=profileGeneration,userId=activeProfileUid,isStale=function(){return !isCurrentProfile(generation,userId);};if(isStale())return;const values=new FormData(weeklyForm),grade=String(values.get("grade")),courseId=String(values.get("course_id")),lessonId=String(values.get("lesson_id")),weekStart=String(values.get("week_start"));
    const lesson=adminLessons.find(function(l){return l.id===lessonId;});
    if(!lesson||lesson.course_id!==courseId||!lesson.published)return admSay(t("اختر درسًا منشورًا من الكورس المحدد.","Choose a published lesson from the selected course."),"error");
    admSay(t("جارٍ إضافة الدرس إلى الخطة...","Adding lesson to the plan..."));
    if(isStale())return;const {error}=await client.from("weekly_lesson_plan").insert({grade:grade,lesson_id:lessonId,week_start:weekStart,position:Number(values.get("position")||0)});
    if(isStale())return;if(error)return admSay(t("تعذر إضافة الدرس: ","Could not add lesson: ")+error.message,"error");
    const keepGrade=grade;weeklyForm.reset();weeklyGradeSelect.value=keepGrade;updateWeeklyCourseChoices();admSay(t("تمت إضافة الدرس إلى الخطة الأسبوعية.","Lesson added to the weekly plan."),"success");refreshWeeklyAdmin();
  });
  function afterChange() { refreshAdmin(); loadCourses(); }

  // Teacher dashboard (admin only). Read-only: uses the same tables the admin already can read.
  const teacherDashBody = (document.getElementById("teacher-dash-body") || ghostEl());
  const teacherDashGrade = (document.getElementById("teacher-dash-grade") || ghostEl());
  const teacherDashRefresh = (document.getElementById("teacher-dash-refresh") || ghostEl());
  let teacherDashToken = 0, teacherDashUserId = "";
  // Accounts that exist only for the teacher's own testing. They are not students: they never
  // appear in the teacher dashboard, the weekly report or the CSV exports. Add an id here to
  // hide another test account.
  const TEST_ACCOUNT_IDS = ["14f18e73-5898-4de4-ba18-f5fa3e8140e1"];
  function isTestAccount(id) { return TEST_ACCOUNT_IDS.indexOf(id) >= 0; }
  async function dashFetchAll(table, columns) {
    const rows = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client.from(table).select(columns).range(from, from + 999);
      if (error) throw error;
      rows.push.apply(rows, data || []);
      if (!data || data.length < 1000) break;
    }
    return rows;
  }
  function dashPct(n) { return Math.round(n) + "%"; }
  function dashDays(ms) { return Math.floor(ms / 86400000); }
  function dashStat(label, value) {
    const box = mk("div", "teacher-dash-stat");
    box.append(mk("strong", "", value), mk("span", "", label));
    return box;
  }
  // Most-missed questions: reads exam_attempt_answers (filled by record_exam_answers after each submit).
  async function renderMostMissed(token, allowed, examById, generation, userId) {
    const isStale = function () { return token !== teacherDashToken || !isCurrentProfile(generation, userId); };
    teacherDashBody.appendChild(mk("h6", "", t("الأسئلة الأكتر غلطًا", "Most-missed questions")));
    let attempts, questions;
    try {
      [attempts, questions] = await Promise.all([
        dashFetchAll("exam_attempt_answers", "user_id, exam_id, question_id, is_correct"),
        dashFetchAll("exam_questions", "id, exam_id, question, position")
      ]);
    } catch (error) {
      if (isStale()) return;
      teacherDashBody.appendChild(mk("p", "exam-muted", t("الميزة لسه مش متفعلة: شغّل ملف supabase_exam_attempt_answers.sql في Supabase.", "Not enabled yet: run supabase_exam_attempt_answers.sql in Supabase.")));
      return;
    }
    if (isStale()) return;
    const qById = {};
    questions.forEach(function (q) { qById[q.id] = q; });
    const stat = {};
    attempts.forEach(function (a) {
      const q = qById[a.question_id];
      if (!q || !allowed[a.user_id] || !examById[a.exam_id]) return;
      const s = stat[a.question_id] = stat[a.question_id] || { n: 0, wrong: 0 };
      s.n += 1; if (!a.is_correct) s.wrong += 1;
    });
    const ids = Object.keys(stat).filter(function (id) { return stat[id].wrong > 0; }).sort(function (a, b) {
      const ra = stat[a].wrong / stat[a].n, rb = stat[b].wrong / stat[b].n;
      return rb - ra || stat[b].wrong - stat[a].wrong;
    }).slice(0, 15);
    if (!ids.length) {
      teacherDashBody.appendChild(mk("p", "exam-muted", t("لا توجد بيانات بعد. تظهر هنا للامتحانات التي يحلها الطلاب بعد التفعيل.", "No data yet. It fills in from exams students take after this was enabled.")));
      return;
    }
    ids.forEach(function (id) {
      const s = stat[id], q = qById[id], ex = examById[q.exam_id];
      const card = mk("article", "exam-admin-result-card teacher-dash-missed");
      const details = mk("div", "exam-admin-result-details");
      const qt = mk("strong", "exam-admin-result-student", q.question); qt.dir = "auto"; details.appendChild(qt);
      details.appendChild(mk("span", "exam-admin-result-meta", ex.title + " · " + s.wrong + " " + t("غلط من", "wrong of") + " " + s.n + " " + t("محاولة", "attempts")));
      const bar = mk("div", "teacher-dash-bar teacher-dash-bar-wrong");
      const fill = mk("span", "");
      fill.style.width = Math.round(s.wrong / s.n * 100) + "%";
      bar.appendChild(fill);
      details.appendChild(bar);
      card.append(details, mk("strong", "exam-admin-result-score", "\u200E" + dashPct(s.wrong / s.n * 100)));
      teacherDashBody.appendChild(card);
    });
  }
  // Admin export: whole-class CSV (opens in Excel). No phone numbers, parent contacts or emails.
  function downloadCsv(rows, name) {
    const lines = rows.map(function (row) { return row.map(csvCell).join(","); });
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  async function exportStudentsCsv(kind) {
    const status = (document.getElementById("teacher-dash-export-status") || ghostEl());
    const buttons = document.querySelectorAll("[data-dash-export]");
    buttons.forEach(function (b) { b.disabled = true; });
    if (status) status.textContent = t("جارٍ تجهيز الملف...", "Preparing the file...");
    try {
      const [profiles, courses, lessons, progress, results, exams] = await Promise.all([
        dashFetchAll("profiles", "id, full_name, grade"),
        dashFetchAll("courses", "id, grade, published"),
        dashFetchAll("lessons", "id, course_id, published"),
        dashFetchAll("lesson_progress", "user_id, lesson_id, completed_at"),
        dashFetchAll("exam_results", "user_id, exam_id, score, total, created_at"),
        dashFetchAll("exams", "id, title, grade")
      ]);
      const gradeFilter = teacherDashGrade ? teacherDashGrade.value : "";
      const students = profiles.filter(function (p) { return p.id !== teacherDashUserId && !isTestAccount(p.id) && (!gradeFilter || p.grade === gradeFilter); });
      const byId = {};
      students.forEach(function (p) { byId[p.id] = p; });
      const gradeName = function (g) { return GRADES[g] || g || ""; };
      if (kind === "attempts") {
        const examById = {};
        exams.forEach(function (e) { examById[e.id] = e; });
        const rows = [[t("اسم الطالب", "Student name"), t("الصف", "Grade"), t("الامتحان", "Exam"), t("الدرجة", "Score"), t("من", "Out of"), t("النسبة %", "Percent"), t("تاريخ المحاولة", "Submitted at")]];
        results.filter(function (r) { return byId[r.user_id]; }).sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); }).forEach(function (r) {
          const p = byId[r.user_id], ex = examById[r.exam_id];
          rows.push([p.full_name || "", gradeName(p.grade), ex ? ex.title : "", r.score, r.total, r.total > 0 ? Math.round(r.score / r.total * 100) : "", r.created_at || ""]);
        });
        downloadCsv(rows, "englirise-exam-attempts");
        if (status) status.textContent = (rows.length - 1) + " " + t("محاولة في الملف", "attempts exported");
      } else {
        const courseGrade = {};
        courses.forEach(function (c) { if (c.published) courseGrade[c.id] = c.grade; });
        const lessonsByGrade = {}, lessonGrade = {};
        lessons.forEach(function (l) {
          const g = courseGrade[l.course_id];
          if (!g || !l.published) return;
          lessonGrade[l.id] = g;
          lessonsByGrade[g] = (lessonsByGrade[g] || 0) + 1;
        });
        const doneBy = {}, lastBy = {}, examsBy = {};
        progress.forEach(function (p) {
          if (lessonGrade[p.lesson_id]) doneBy[p.user_id] = (doneBy[p.user_id] || 0) + 1;
          const ts = Date.parse(p.completed_at);
          if (!Number.isNaN(ts) && ts > (lastBy[p.user_id] || 0)) lastBy[p.user_id] = ts;
        });
        results.forEach(function (r) {
          const ts = Date.parse(r.created_at);
          if (!Number.isNaN(ts) && ts > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = ts;
          if (r.total > 0) (examsBy[r.user_id] = examsBy[r.user_id] || []).push(r.score / r.total * 100);
        });
        const rows = [[t("اسم الطالب", "Student name"), t("الصف", "Grade"), t("الدروس المكتملة", "Lessons done"), t("إجمالي دروس الصف", "Lessons in grade"), t("إنجاز الدروس %", "Lesson completion %"), t("عدد محاولات الامتحانات", "Exam attempts"), t("متوسط الامتحانات %", "Avg exam %"), t("آخر نشاط", "Last activity")]];
        students.slice().sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); }).forEach(function (p) {
          const total = lessonsByGrade[p.grade] || 0, done = doneBy[p.id] || 0, sc = examsBy[p.id] || [];
          rows.push([p.full_name || "", gradeName(p.grade), done, total, total ? Math.min(100, Math.round(done / total * 100)) : "", sc.length, sc.length ? Math.round(sc.reduce(function (a, b) { return a + b; }, 0) / sc.length) : "", lastBy[p.id] ? new Date(lastBy[p.id]).toISOString().slice(0, 10) : ""]);
        });
        downloadCsv(rows, "englirise-students-summary");
        if (status) status.textContent = (rows.length - 1) + " " + t("طالب في الملف", "students exported");
      }
    } catch (error) {
      if (status) status.textContent = t("تعذر تجهيز الملف: ", "Could not prepare the file: ") + (error && error.message ? error.message : "");
    } finally {
      buttons.forEach(function (b) { b.disabled = false; });
    }
  }
  document.querySelectorAll("[data-dash-export]").forEach(function (b) {
    b.addEventListener("click", function () { exportStudentsCsv(b.getAttribute("data-dash-export")); });
  });
  async function refreshTeacherDashboard() {
    if (!teacherDashBody) return;
    const token = ++teacherDashToken;
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return token !== teacherDashToken || !isCurrentProfile(requestGeneration, requestUid); };
    if (isStale()) return;
    teacherDashBody.textContent = "";
    teacherDashBody.setAttribute("aria-busy", "true");
    teacherDashBody.appendChild(mk("p", "exam-muted", t("جارٍ التحميل...", "Loading...")));
    try {
      const [profiles, courses, lessons, progress, results, exams, accessRows] = await Promise.all([
        dashFetchAll("profiles", "id, full_name, grade"),
        dashFetchAll("courses", "id, grade, title, published, position, access_days"),
        dashFetchAll("lessons", "id, course_id, published"),
        dashFetchAll("lesson_progress", "user_id, lesson_id, completed_at"),
        dashFetchAll("exam_results", "user_id, exam_id, score, total, created_at"),
        dashFetchAll("exams", "id, title, grade"),
        // Access periods, for the renew button. If the table is missing on an older
        // database the dashboard still loads, it just has nothing to renew.
        dashFetchAll("course_access", "user_id, course_id, granted_at").catch(function () { return []; })
      ]);
      if (isStale()) return;
      const accessBy = {};
      accessRows.forEach(function (a) { accessBy[a.user_id + "|" + a.course_id] = a; });
      const gradeFilter = teacherDashGrade ? teacherDashGrade.value : "";
      const courseGrade = {};
      courses.forEach(function (c) { if (c.published) courseGrade[c.id] = c.grade; });
      const lessonsByGrade = {}, lessonGrade = {}, lessonCourse = {}, courseTotal = {};
      lessons.forEach(function (l) {
        const g = courseGrade[l.course_id];
        if (!g || !l.published) return;
        lessonGrade[l.id] = g;
        lessonCourse[l.id] = l.course_id;
        courseTotal[l.course_id] = (courseTotal[l.course_id] || 0) + 1;
        lessonsByGrade[g] = (lessonsByGrade[g] || 0) + 1;
      });
      const doneBy = {}, lastBy = {}, examsBy = {}, doneCourse = {};
      progress.forEach(function (p) {
        if (lessonGrade[p.lesson_id]) {
          doneBy[p.user_id] = (doneBy[p.user_id] || 0) + 1;
          const dc = doneCourse[p.user_id] = doneCourse[p.user_id] || {};
          dc[lessonCourse[p.lesson_id]] = (dc[lessonCourse[p.lesson_id]] || 0) + 1;
        }
        const ts = Date.parse(p.completed_at);
        if (!Number.isNaN(ts) && ts > (lastBy[p.user_id] || 0)) lastBy[p.user_id] = ts;
      });
      results.forEach(function (r) {
        const ts = Date.parse(r.created_at);
        if (!Number.isNaN(ts) && ts > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = ts;
        if (r.total > 0) (examsBy[r.user_id] = examsBy[r.user_id] || []).push(r.score / r.total * 100);
      });
      const now = Date.now();
      const students = profiles.filter(function (p) {
        return p.id !== teacherDashUserId && !isTestAccount(p.id) && (!gradeFilter || p.grade === gradeFilter);
      }).map(function (p) {
        const total = lessonsByGrade[p.grade] || 0;
        const done = doneBy[p.id] || 0;
        const scores = examsBy[p.id] || [];
        const last = lastBy[p.id] || 0;
        return {
          id: p.id, name: p.full_name || t("طالب", "Student"), grade: p.grade, total: total, done: done,
          pct: total ? Math.min(100, done / total * 100) : 0,
          avg: scores.length ? scores.reduce(function (a, b) { return a + b; }, 0) / scores.length : null,
          last: last, idleDays: last ? dashDays(now - last) : null
        };
      });
      students.sort(function (a, b) {
        const ia = a.last ? a.last : 0, ib = b.last ? b.last : 0;
        return ia - ib;
      });
      teacherDashBody.textContent = "";
      if (!students.length) {
        teacherDashBody.appendChild(mk("p", "exam-muted", t("لا يوجد طلاب في هذا الاختيار.", "No students for this selection.")));
        return;
      }
      const idle = students.filter(function (s) { return !s.last || s.idleDays >= 7; });
      const withAvg = students.filter(function (s) { return s.avg !== null; });
      const avgPct = students.reduce(function (a, s) { return a + s.pct; }, 0) / students.length;
      const stats = mk("div", "teacher-dash-stats");
      stats.append(
        dashStat(t("عدد الطلاب", "Students"), String(students.length)),
        dashStat(t("متوسط إنجاز الدروس", "Avg lesson completion"), dashPct(avgPct)),
        dashStat(t("متوسط الامتحانات", "Avg exam score"), withAvg.length ? dashPct(withAvg.reduce(function (a, s) { return a + s.avg; }, 0) / withAvg.length) : "-"),
        dashStat(t("غير نشط 7 أيام+", "Inactive 7+ days"), String(idle.length))
      );
      teacherDashBody.appendChild(stats);

      teacherDashBody.appendChild(mk("h6", "", t("الطلاب (الأقل نشاطًا أولًا)", "Students (least active first)")));
      const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG";
      students.forEach(function (s) {
        const card = mk("article", "exam-admin-result-card teacher-dash-student" + ((!s.last || s.idleDays >= 7) ? " is-idle" : ""));
        const details = mk("div", "exam-admin-result-details");
        details.appendChild(mk("strong", "exam-admin-result-student", s.name));
        let activity;
        if (!s.last) activity = t("لم يبدأ بعد", "Not started");
        else if (s.idleDays === 0) activity = t("نشط اليوم", "Active today");
        else activity = t("آخر نشاط من " + s.idleDays + " يوم", s.idleDays + " days since last activity");
        details.appendChild(mk("span", "exam-admin-result-meta", (GRADES[s.grade] || s.grade || "") + " · " + activity));
        const bar = mk("div", "teacher-dash-bar");
        const fill = mk("span", "");
        fill.style.width = Math.round(s.pct) + "%";
        bar.appendChild(fill);
        details.appendChild(bar);
        const right = mk("div", "teacher-dash-right");
        right.appendChild(mk("strong", "exam-admin-result-score", "\u200E" + s.done + " / " + s.total + "\u200E " + t("درس", "lessons")));
        right.appendChild(mk("span", "exam-muted", s.avg === null ? t("لا امتحانات", "No exams") : t("امتحانات: ", "Exams: ") + "\u200E" + dashPct(s.avg)));
        const pageBtn = mk("button", "exam-text-button", t("صفحة الطالب", "Student page")); pageBtn.type = "button";
        pageBtn.addEventListener("click", function () { showStudentPage(s, results, exams, courses, doneCourse, courseTotal); });
        right.appendChild(pageBtn);
        card.append(details, right);
        // Per-course breakdown (admin only; same data as above, grouped by course of the student's grade).
        const myCourses = courses.filter(function (c) { return c.published && c.grade === s.grade && courseTotal[c.id]; })
          .sort(function (x, y) { return (x.position || 0) - (y.position || 0); });
        if (myCourses.length) {
          const more = mk("details", "teacher-dash-courses");
          more.appendChild(mk("summary", "", t("تفاصيل الكورسات", "Course details")));
          myCourses.forEach(function (c) {
            const d = (doneCourse[s.id] && doneCourse[s.id][c.id]) || 0, tot = courseTotal[c.id];
            const row = mk("div", "teacher-dash-course-row");
            row.append(mk("span", "", c.title || ""), mk("strong", "", "\u200E" + d + " / " + tot + "\u200E"));
            const cb = mk("div", "teacher-dash-bar");
            const cf = mk("span", "");
            cf.style.width = Math.round(Math.min(100, d / tot * 100)) + "%";
            cb.appendChild(cf);
            more.append(row, cb);
            // One-tap renewal: only for a course with an access period and a student
            // who already holds that course. Never grants access that was not there.
            if (c.access_days) {
              const acc = accessBy[s.id + "|" + c.id];
              if (acc) {
                const line = mk("div", "teacher-dash-renew");
                const daysLeft = Math.ceil((Date.parse(acc.granted_at) + c.access_days * 864e5 - Date.now()) / 864e5);
                const lbl = mk("span", "teacher-dash-renew-note", daysLeft > 0
                  ? t("متبقي " + daysLeft + " يوم", daysLeft + " days left")
                  : t("منتهي من " + Math.abs(daysLeft) + " يوم", "ended " + Math.abs(daysLeft) + " days ago"));
                if (daysLeft <= 0) lbl.classList.add("is-ended");
                const rb = mk("button", "exam-text-button teacher-dash-renew-btn", t("جدّد", "Renew"));
                rb.type = "button";
                rb.title = t("بيبدأ فترة جديدة من النهاردة", "Starts a new period from today");
                rb.addEventListener("click", async function () {
                  if (rb.disabled) return;
                  rb.disabled = true;
                  rb.textContent = t("بنجدد…", "Renewing…");
                  const r = await client.rpc("renew_course_access", { p_user_id: s.id, p_course_id: c.id });
                  if (r.error || !r.data || r.data.ok !== true) {
                    rb.disabled = false;
                    rb.textContent = t("جدّد", "Renew");
                    lbl.textContent = t("ماتجددش، جرّب تاني", "Renew failed, try again");
                    lbl.classList.add("is-ended");
                    return;
                  }
                  rb.textContent = t("اتجدد ✓", "Renewed ✓");
                  lbl.textContent = t("متبقي " + r.data.days + " يوم", r.data.days + " days left");
                  lbl.classList.remove("is-ended");
                  rb.disabled = false;
                });
                line.append(lbl, rb);
                more.append(line);
              }
            }
          });
          details.appendChild(more);
        }
        teacherDashBody.appendChild(card);
      });

      const examById = {};
      exams.forEach(function (e) { examById[e.id] = e; });
      const perExam = {};
      const allowed = {};
      profiles.forEach(function (p) { if (p.id !== teacherDashUserId && !isTestAccount(p.id) && (!gradeFilter || p.grade === gradeFilter)) allowed[p.id] = true; });
      results.forEach(function (r) {
        if (!allowed[r.user_id] || !examById[r.exam_id] || !(r.total > 0)) return;
        const e = perExam[r.exam_id] = perExam[r.exam_id] || { sum: 0, n: 0, users: {} };
        e.sum += r.score / r.total * 100; e.n += 1; e.users[r.user_id] = true;
      });
      const examIds = Object.keys(perExam).sort(function (a, b) { return perExam[a].sum / perExam[a].n - perExam[b].sum / perExam[b].n; });
      teacherDashBody.appendChild(mk("h6", "", t("متوسط كل امتحان (الأضعف أولًا)", "Average per exam (weakest first)")));
      if (!examIds.length) teacherDashBody.appendChild(mk("p", "exam-muted", t("لا توجد نتائج امتحانات بعد.", "No exam results yet.")));
      examIds.forEach(function (id) {
        const e = perExam[id], ex = examById[id];
        const card = mk("article", "exam-admin-result-card");
        const details = mk("div", "exam-admin-result-details");
        details.appendChild(mk("strong", "exam-admin-result-student", ex.title));
        details.appendChild(mk("span", "exam-admin-result-meta", (GRADES[ex.grade] || ex.grade) + " · " + e.n + " " + t("محاولة", "attempts") + " · " + Object.keys(e.users).length + " " + t("طالب", "students")));
        card.append(details, mk("strong", "exam-admin-result-score", dashPct(e.sum / e.n)));
        teacherDashBody.appendChild(card);
      });
      await renderMostMissed(token, allowed, examById, requestGeneration, requestUid);
    } catch (error) {
      if (isStale()) return;
      teacherDashBody.textContent = "";
      teacherDashBody.appendChild(mk("p", "exam-muted exam-result-load-error", t("تعذر تحميل لوحة المتابعة: ", "Could not load the dashboard: ") + (error && error.message ? error.message : String(error))));
    } finally {
      if (!isStale()) teacherDashBody.setAttribute("aria-busy", "false");
    }
  }
  if (teacherDashRefresh) teacherDashRefresh.addEventListener("click", refreshTeacherDashboard);
  if (teacherDashGrade) teacherDashGrade.addEventListener("change", refreshTeacherDashboard);



  // Weekly report per student (admin only). Read-only; builds a message Kareem copies or sends himself via WhatsApp.
  // "Lessons finished" = the student pressed the finish button. Real lesson views are not tracked.
  const wrStudent = (document.getElementById("weekly-report-student") || ghostEl());
  const wrWeek = (document.getElementById("weekly-report-week") || ghostEl());
  const wrBody = (document.getElementById("weekly-report-body") || ghostEl());
  let wrData = null, wrUserId = "", wrLoadToken = 0;
  function wrWeekKey(offset) {
    const d = new Date(); d.setHours(0,0,0,0);
    d.setDate(d.getDate() - ((d.getDay()+1)%7) - offset*7);
    return localDateKey(d);
  }
  function wrFillWeeks() {
    if (!wrWeek || wrWeek.options.length) return;
    for (let i = 0; i < 8; i++) {
      const k = wrWeekKey(i), end = new Date(k + "T00:00:00"); end.setDate(end.getDate() + 6);
      const o = document.createElement("option");
      o.value = k; o.textContent = k + " → " + localDateKey(end) + (i === 0 ? " (الأسبوع الحالي)" : "");
      wrWeek.appendChild(o);
    }
  }
  async function loadWeeklyReportData() {
    if (!wrStudent) return;
    const token = ++wrLoadToken;
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return token !== wrLoadToken || !isCurrentProfile(requestGeneration, requestUid); };
    if (isStale()) return;
    wrData = null;
    wrFillWeeks();
    try {
      const [profiles, lessons, progress, results, exams, plan] = await Promise.all([
        dashFetchAll("profiles", "id, full_name, grade"),
        dashFetchAll("lessons", "id, title"),
        dashFetchAll("lesson_progress", "user_id, lesson_id, completed_at"),
        dashFetchAll("exam_results", "user_id, exam_id, score, total, created_at"),
        dashFetchAll("exams", "id, title, grade, published"),
        dashFetchAll("weekly_lesson_plan", "grade, lesson_id, week_start")
      ]);
      if (isStale()) return;
      wrData = { profiles: profiles, lessons: lessons, progress: progress, results: results, exams: exams, plan: plan };
      await loadParentPhones(isStale);
      if (isStale()) return;
      await loadReportLog(isStale);
      if (isStale()) return;
      const keep = wrStudent.value;
      wrStudent.textContent = "";
      wrStudent.appendChild(new Option("اختر الطالب", ""));
      profiles.filter(function (p) { return p.id !== wrUserId && !isTestAccount(p.id); })
        .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); })
        .forEach(function (p) { wrStudent.appendChild(new Option((p.full_name || "طالب") + " (" + (GRADES[p.grade] || p.grade || "-") + ")", p.id)); });
      wrStudent.value = keep;
      renderWeeklyReport();
      renderWeeklyBatch();
      fillExamReminder();
      renderFollowUp();
      renderAllReports();
    } catch (error) {
      if (isStale()) return;
      wrBody.textContent = "";
      wrBody.appendChild(mk("p", "exam-muted exam-result-load-error", "تعذر تحميل بيانات التقرير: " + (error && error.message ? error.message : String(error))));
    }
  }
  // Parent phone numbers (admin only, table parent_contacts). Stored as 20XXXXXXXXXX. If the table does not exist yet, everything keeps working without numbers.
  let parentPhones = {}, parentPhonesReady = false;
  async function loadParentPhones(isStale) {
    parentPhones = {}; parentPhonesReady = false;
    try {
      const rows = await dashFetchAll("parent_contacts", "student_id, parent_phone");
      if (isStale && isStale()) return;
      rows.forEach(function (r) { parentPhones[r.student_id] = r.parent_phone; });
      parentPhonesReady = true;
    } catch (e) { if (!isStale || !isStale()) parentPhonesReady = false; }
  }
  function normEgPhone(raw) {
    let d = String(raw || "").replace(/[٠-٩]/g, function (c) { return String(c.charCodeAt(0) - 1632); }).replace(/\D/g, "");
    if (d.indexOf("0020") === 0) d = d.slice(2);
    if (/^01[0125]\d{8}$/.test(d)) d = "2" + d;
    return /^201[0125]\d{8}$/.test(d) ? d : "";
  }
  function waLink(studentId, text) { const n = parentPhones[studentId]; return "https://wa.me/" + (n || "") + "?text=" + encodeURIComponent(text); }
  function phoneEditor(p, onSaved) {
    const box = mk("div", "parent-phone-editor");
    if (!parentPhonesReady) { box.appendChild(mk("span", "exam-muted", "أرقام أولياء الأمور لسه مش مفعّلة (محتاجة تشغيل ملف SQL).")); return box; }
    const inp = document.createElement("input");
    inp.type = "tel"; inp.inputMode = "numeric"; inp.placeholder = "رقم ولي الأمر 01xxxxxxxxx"; inp.setAttribute("aria-label", "رقم ولي الأمر");
    const cur = parentPhones[p.id]; if (cur) inp.value = "0" + cur.slice(2);
    const save = mk("button", "exam-text-button", "حفظ الرقم"); save.type = "button";
    const msg = mk("span", "exam-muted", cur ? "محفوظ ✓" : "لا يوجد رقم");
    save.addEventListener("click", async function () {
      const raw = inp.value.trim();
      if (!raw) {
        if (!cur && !parentPhones[p.id]) { msg.textContent = "اكتب الرقم أولًا"; return; }
        const del = await client.from("parent_contacts").delete().eq("student_id", p.id);
        if (del.error) { msg.textContent = "تعذر الحذف: " + del.error.message; return; }
        delete parentPhones[p.id]; msg.textContent = "تم حذف الرقم"; if (onSaved) onSaved(); return;
      }
      const n = normEgPhone(raw);
      if (!n) { msg.textContent = "رقم غير صحيح (موبايل مصري 11 رقم)"; return; }
      const up = await client.from("parent_contacts").upsert({ student_id: p.id, parent_phone: n, updated_at: new Date().toISOString() });
      if (up.error) { msg.textContent = "تعذر الحفظ: " + up.error.message; return; }
      parentPhones[p.id] = n; msg.textContent = "تم الحفظ ✓"; if (onSaved) onSaved();
    });
    box.append(inp, save, msg);
    return box;
  }

  // Single-student page (admin only): overlay with progress, exams and the weekly text. Nothing is sent from here.
  function showStudentPage(s, results, exams, courses, doneCourse, courseTotal) {
    const old = document.getElementById("student-page-overlay"); if (old) old.remove();
    if (!document.getElementById("student-page-style")) {
      const st = document.createElement("style"); st.id = "student-page-style";
      st.textContent = "#student-page-overlay>div{display:block!important;flex-direction:column!important}#student-page-overlay>div>*{display:block!important;width:100%!important;box-sizing:border-box;margin:8px 0}#student-page-overlay>div>div:first-child{display:flex!important;justify-content:space-between;align-items:center}#student-page-overlay>div>div:first-child>*{width:auto!important;margin:0}#student-page-overlay .teacher-dash-course-row{display:flex!important;justify-content:space-between}#student-page-overlay .exam-results-actions{display:flex!important;gap:8px}#student-page-overlay .exam-results-actions>*{width:auto!important;margin:0}#student-page-overlay textarea{min-height:170px}";
      document.head.appendChild(st);
    }
    const ov = mk("div", ""); ov.id = "student-page-overlay";
    ov.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.7);overflow:auto;padding:16px";
    const box = mk("div", ""); box.setAttribute("dir", "rtl");
    box.style.cssText = "display:block;max-width:640px;margin:20px auto;padding:18px;border-radius:16px;background:#0b1220;color:inherit;border:1px solid rgba(255,255,255,.15)";
    const head = mk("div", ""); head.style.cssText = "display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%";
    head.appendChild(mk("h4", "", s.name));
    const close = mk("button", "exam-text-button", "إغلاق"); close.type = "button"; close.addEventListener("click", function () { ov.remove(); });
    head.appendChild(close); box.appendChild(head);
    box.appendChild(mk("p", "exam-muted", (GRADES[s.grade] || s.grade || "") + " · " + (!s.last ? "لم يبدأ بعد" : s.idleDays === 0 ? "نشط اليوم" : "آخر نشاط من " + s.idleDays + " يوم")));
    box.appendChild(mk("p", "", "الدروس: " + s.done + " / " + s.total + " . متوسط الامتحانات: " + (s.avg === null ? "لا امتحانات" : dashPct(s.avg))));
    const cs = courses.filter(function (c) { return c.published && c.grade === s.grade && courseTotal[c.id]; });
    if (cs.length) {
      box.appendChild(mk("h6", "", "الكورسات"));
      cs.forEach(function (c) {
        const d = (doneCourse[s.id] && doneCourse[s.id][c.id]) || 0;
        const row = mk("div", "teacher-dash-course-row"); row.append(mk("span", "", c.title || ""), mk("strong", "", "\u200E" + d + " / " + courseTotal[c.id] + "\u200E"));
        box.appendChild(row);
      });
    }
    const exById = {}; (exams || []).forEach(function (e) { exById[e.id] = e; });
    const mine = (results || []).filter(function (r) { return r.user_id === s.id && r.total > 0; })
      .sort(function (a, b) { return Date.parse(b.created_at) - Date.parse(a.created_at); });
    box.appendChild(mk("h6", "", "الامتحانات (" + mine.length + ")"));
    if (!mine.length) box.appendChild(mk("p", "exam-muted", "لسه ما سلّمش امتحانات."));
    mine.forEach(function (r) {
      const row = mk("div", "teacher-dash-course-row");
      let when = ""; try { when = new Date(r.created_at).toLocaleDateString("ar-EG-u-nu-latn"); } catch (e) {}
      row.append(mk("span", "", (exById[r.exam_id] ? exById[r.exam_id].title : "امتحان") + " . " + when), mk("strong", "", "\u200E" + r.score + "/" + r.total + "\u200E"));
      box.appendChild(row);
    });
    if (!wrData) box.appendChild(mk("p", "exam-muted", "رسالة الأسبوع لسه بتحمّل. اقفل الصفحة وافتحها تاني بعد ثواني."));
    if (wrData && wrWeek && wrWeek.value) {
      const prof = wrData.profiles.find(function (p) { return p.id === s.id; });
      if (prof) {
        const rep = wrBuildReport(prof, wrWeek.value);
        box.appendChild(mk("h6", "", "رسالة الأسبوع (انسخها أو ابعتها بنفسك)"));
        const ta = document.createElement("textarea"); ta.className = "weekly-report-text"; ta.rows = 9; ta.value = rep.text; ta.setAttribute("aria-label", "نص الرسالة");
        const actions = mk("div", "exam-results-actions");
        const copy = mk("button", "exam-text-button", "نسخ التقرير"); copy.type = "button";
        copy.addEventListener("click", async function () { try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand("copy"); } copy.textContent = "تم ✓"; setTimeout(function () { copy.textContent = "نسخ التقرير"; }, 2000); });
        const wa = mk("button", "exam-text-button", parentPhones[s.id] ? "واتساب لولي الأمر" : "واتساب"); wa.type = "button";
        wa.addEventListener("click", function () { window.open(waLink(s.id, ta.value), "_blank", "noopener"); });
        actions.append(copy, wa); box.append(ta, actions);
      }
    }
    ov.appendChild(box);
    ov.addEventListener("click", function (e) { if (e.target === ov) ov.remove(); });
    document.body.appendChild(ov);
  }
  // Builds the weekly report for one student from wrData. Shared by the per-student view and the all-students view.
  function wrBuildReport(prof, ws) {
    const sid = prof.id;
    const startMs = new Date(ws + "T00:00:00").getTime(), endMs = startMs + 7 * 86400000;
    const inWeek = function (iso) { const ts = Date.parse(iso); return !Number.isNaN(ts) && ts >= startMs && ts < endMs; };
    const examOf = {}; wrData.exams.forEach(function (e) { examOf[e.id] = e; });
    const doneSet = new Set(); const doneThisWeek = [];
    wrData.progress.forEach(function (p) {
      if (p.user_id !== sid) return;
      doneSet.add(p.lesson_id);
      if (inWeek(p.completed_at)) doneThisWeek.push(p.lesson_id);
    });
    const planDue = wrData.plan.filter(function (x) { return x.grade === prof.grade && x.week_start <= ws; });
    const planWeek = planDue.filter(function (x) { return x.week_start === ws; });
    const planWeekDone = planWeek.filter(function (x) { return doneSet.has(x.lesson_id); });
    const late = planDue.filter(function (x) { return x.week_start < ws && !doneSet.has(x.lesson_id); });
    const myResults = wrData.results.filter(function (r) { return r.user_id === sid; });
    const weekResults = myResults.filter(function (r) { return inWeek(r.created_at); });
    const takenIds = new Set(myResults.map(function (r) { return r.exam_id; }));
    const notTaken = wrData.exams.filter(function (e) { return e.published && e.grade === prof.grade && !takenIds.has(e.id); });
    const L = [];
    L.push("السلام عليكم، تقرير الأسبوع للطالب/ة: " + (prof.full_name || "الطالب"));
    L.push("الأسبوع: " + ws);
    L.push("");
    if (planWeek.length) L.push("✅ دروس خطة الأسبوع: خلّص " + planWeekDone.length + " من " + planWeek.length);
    else L.push("✅ دروس اتعلّم عليها \"خلّصت\" هذا الأسبوع: " + doneThisWeek.length);
    if (late.length) L.push("⏳ دروس متأخرة من أسابيع سابقة: " + late.length);
    if (weekResults.length) weekResults.forEach(function (r) {
      const e = examOf[r.exam_id];
      L.push("📝 " + (e ? e.title : "امتحان") + ": " + r.score + "/" + r.total);
    }); else L.push("📝 لم يسلّم امتحانات هذا الأسبوع");
    if (notTaken.length) L.push("⚠️ امتحانات لم تُسلَّم بعد: " + notTaken.map(function (e) { return e.title; }).join("، "));
    L.push("");
    L.push("مستر كريم فراج - Englirise");
    return { text: L.join("\n"), planWeek: planWeek, planWeekDone: planWeekDone, late: late, weekResults: weekResults, notTaken: notTaken };
  }
  function renderWeeklyReport() {
    if (!wrBody || !wrData) return;
    wrBody.textContent = "";
    const sid = wrStudent.value;
    if (!sid) { wrBody.appendChild(mk("p", "exam-muted", "اختر طالبًا.")); return; }
    const prof = wrData.profiles.find(function (p) { return p.id === sid; });
    if (!prof) return;
    const ws = wrWeek.value;
    const rep = wrBuildReport(prof, ws);
    const text = rep.text;
    const card = mk("div", "weekly-report-card");
    const stat = function (label, value) { const r = mk("div", "weekly-report-row"); r.append(mk("span", "", label), mk("strong", "", value)); card.appendChild(r); };
    stat("دروس الخطة المعلَّمة \"خلّصت\"", rep.planWeek.length ? rep.planWeekDone.length + " من " + rep.planWeek.length : "لا توجد خطة لهذا الأسبوع");
    stat("دروس متأخرة", String(rep.late.length));
    stat("امتحانات سلّمها هذا الأسبوع", String(rep.weekResults.length));
    stat("امتحانات لم تُسلَّم بعد", String(rep.notTaken.length));
    card.appendChild(mk("p", "exam-muted", "\"خلّصت\" = الطالب ضغط زر إنهاء الدرس. المنصة لا تسجّل المشاهدة الفعلية. \"لم تُسلَّم\" = لم يحلّها بعد (الامتحانات ليس لها موعد نهائي)."));
    const ta = document.createElement("textarea");
    ta.className = "weekly-report-text"; ta.rows = 10; ta.value = text; ta.setAttribute("aria-label", "نص الرسالة");
    const actions = mk("div", "exam-results-actions");
    const copy = mk("button", "exam-text-button", "نسخ التقرير"); copy.type = "button";
    copy.addEventListener("click", async function () {
      try { await navigator.clipboard.writeText(ta.value); copy.textContent = "تم النسخ ✓"; }
      catch (e) { ta.select(); document.execCommand("copy"); copy.textContent = "تم النسخ ✓"; }
      setTimeout(function () { copy.textContent = "نسخ التقرير"; }, 2000);
    });
    const wa = mk("button", "exam-text-button", parentPhones[sid] ? "واتساب لولي الأمر" : "فتح واتساب"); wa.type = "button";
    wa.addEventListener("click", function () { window.open(waLink(sid, ta.value), "_blank", "noopener"); });
    actions.append(copy, wa);
    wrBody.append(card, ta, actions, phoneEditor(prof, function () { renderWeeklyReport(); }));
  }
  // Batch weekly reports (admin only): one row per student in the chosen grade,
  // with the same message the single-student view builds. Nothing is sent from
  // here: the teacher opens WhatsApp and the site only records that the week went out.
  const wbGrade = document.getElementById("weekly-batch-grade");
  const wbBuild = document.getElementById("weekly-batch-build");
  const wbBody = document.getElementById("weekly-batch-body");
  let reportLog = {};
  async function loadReportLog(isStale) {
    reportLog = {};
    try {
      const rows = await dashFetchAll("parent_report_log", "student_id, week_start");
      if (isStale && isStale()) return;
      rows.forEach(function (r) { reportLog[r.student_id + "|" + String(r.week_start).slice(0, 10)] = true; });
    } catch (e) { if (!isStale || !isStale()) reportLog = {}; }
  }
  function wbRow(p, ws) {
    const key = p.id + "|" + ws;
    const row = mk("div", "weekly-batch-row");
    const head = mk("div", "teacher-dash-course-row");
    head.append(mk("span", "", p.full_name || "طالب"));
    const badge = mk("strong", "", reportLog[key] ? "اتبعت ✓" : "");
    head.append(badge);
    row.append(head);
    const rep = wrBuildReport(p, ws);
    const acts = mk("div", "exam-results-actions");
    const copy = mk("button", "exam-text-button", "نسخ الرسالة"); copy.type = "button";
    copy.addEventListener("click", async function () {
      try { await navigator.clipboard.writeText(rep.text); } catch (e) {}
      copy.textContent = "تم النسخ ✓"; setTimeout(function () { copy.textContent = "نسخ الرسالة"; }, 1600);
    });
    const wa = mk("button", "exam-text-button", parentPhones[p.id] ? "واتساب لولي الأمر" : "واتساب (مفيش رقم)"); wa.type = "button";
    if (!parentPhones[p.id]) wa.disabled = true;
    wa.addEventListener("click", function () { window.open(waLink(p.id, rep.text), "_blank", "noopener"); });
    const mark = document.createElement("label");
    mark.className = "exam-muted"; mark.style.cssText = "display:flex;align-items:center;gap:6px;font-size:.85rem";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.checked = !!reportLog[key];
    cb.addEventListener("change", async function () {
      if (cb.checked) {
        const up = await client.from("parent_report_log").upsert({ student_id: p.id, week_start: ws });
        if (up.error) { cb.checked = false; badge.textContent = "تعذر الحفظ"; return; }
        reportLog[key] = true; badge.textContent = "اتبعت ✓";
      } else {
        const del = await client.from("parent_report_log").delete().eq("student_id", p.id).eq("week_start", ws);
        if (del.error) { cb.checked = true; return; }
        delete reportLog[key]; badge.textContent = "";
      }
    });
    mark.append(cb, document.createTextNode("اتبعت الأسبوع ده"));
    acts.append(copy, wa);
    row.append(acts, mark, phoneEditor(p, function () { renderWeeklyBatch(); }));
    return row;
  }
  function renderWeeklyBatch() {
    if (!wbBody) return;
    wbBody.textContent = "";
    if (!wrData) { wbBody.appendChild(mk("p", "exam-muted", "لسه بتحمّل…")); return; }
    const ws = wrWeek ? wrWeek.value : "";
    if (!ws) { wbBody.appendChild(mk("p", "exam-muted", "اختار الأسبوع من فوق الأول.")); return; }
    const g = wbGrade ? wbGrade.value : "";
    const rows = wrData.profiles.filter(function (p) { return p.id !== wrUserId && !isTestAccount(p.id) && (!g || p.grade === g); })
      .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
    if (!rows.length) { wbBody.appendChild(mk("p", "exam-muted", "مفيش طلاب في الصف ده.")); return; }
    wbBody.appendChild(mk("p", "exam-muted", rows.length + " طالب في الأسبوع " + ws + ". زر واتساب بيظهر لللي عنده رقم ولي أمر محفوظ. المنصة مش بتبعت حاجة لوحدها."));
    rows.forEach(function (p) { wbBody.appendChild(wbRow(p, ws)); });
  }
  if (wbBuild) wbBuild.addEventListener("click", renderWeeklyBatch);
  if (wbGrade) wbGrade.addEventListener("change", renderWeeklyBatch);
  // Exam reminder (admin only). Lists students of the exam's grade with no submitted result; builds a message per student.
  // Nothing is sent by the site. wa.me has no number: Kareem picks the contact. "Not submitted" is not "missed" (no deadlines).
  const erExam = (document.getElementById("exam-reminder-exam") || ghostEl());
  const erBody = (document.getElementById("exam-reminder-body") || ghostEl());
  function fillExamReminder() {
    if (!erExam || !wrData) return;
    const keep = erExam.value;
    erExam.textContent = "";
    erExam.appendChild(new Option("اختر الامتحان", ""));
    wrData.exams.filter(function (e) { return e.published; })
      .forEach(function (e) { erExam.appendChild(new Option(e.title + " (" + (GRADES[e.grade] || e.grade || "-") + ")", e.id)); });
    erExam.value = keep;
    renderExamReminder();
  }
  function renderExamReminder() {
    if (!erBody || !wrData) return;
    erBody.textContent = "";
    const exam = wrData.exams.find(function (e) { return e.id === erExam.value; });
    if (!exam) { erBody.appendChild(mk("p", "exam-muted", "اختر امتحانًا.")); return; }
    const taken = new Set(wrData.results.filter(function (r) { return r.exam_id === exam.id; }).map(function (r) { return r.user_id; }));
    const todo = wrData.profiles.filter(function (p) { return p.id !== wrUserId && !isTestAccount(p.id) && p.grade === exam.grade && !taken.has(p.id); })
      .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
    const total = wrData.profiles.filter(function (p) { return p.id !== wrUserId && !isTestAccount(p.id) && p.grade === exam.grade; }).length;
    erBody.appendChild(mk("p", "exam-muted", "لم يسلّم: " + todo.length + " من " + total + " طالب في " + (GRADES[exam.grade] || exam.grade) + ". \"لم يسلّم\" = لسه ما حلّهوش (مفيش موعد نهائي)."));
    if (!todo.length) return;
    const tpl = document.createElement("textarea");
    tpl.className = "weekly-report-text"; tpl.rows = 4; tpl.setAttribute("aria-label", "نص التذكير");
    tpl.value = "السلام عليكم، تذكير بسيط إن الطالب/ة {name} لسه ما حلّش امتحان \"" + exam.title + "\" على منصة Englirise. ياريت يحله في أقرب وقت. شكرًا.\nمستر كريم فراج";
    erBody.appendChild(mk("p", "exam-muted", "نص الرسالة (عدّله لو حبيت، {name} بيتبدل باسم الطالب):"));
    erBody.appendChild(tpl);
    const msgFor = function (p) { return tpl.value.split("{name}").join(p.full_name || "الطالب"); };
    todo.forEach(function (p) {
      const row = mk("div", "exam-reminder-row");
      row.appendChild(mk("span", "", p.full_name || "طالب"));
      const copy = mk("button", "exam-text-button", "نسخ"); copy.type = "button";
      copy.addEventListener("click", async function () {
        const t = msgFor(p);
        try { await navigator.clipboard.writeText(t); } catch (e) { tpl.select(); document.execCommand("copy"); }
        copy.textContent = "تم ✓"; setTimeout(function () { copy.textContent = "نسخ"; }, 2000);
      });
      const wa = mk("button", "exam-text-button", parentPhones[p.id] ? "واتساب لولي الأمر" : "واتساب"); wa.type = "button";
      wa.addEventListener("click", function () { window.open(waLink(p.id, msgFor(p)), "_blank", "noopener"); });
      row.append(copy, wa);
      erBody.appendChild(row);
      erBody.appendChild(phoneEditor(p, function () { const t = tpl.value, ex = erExam.value; renderExamReminder(); const t2 = erBody.querySelector("textarea"); if (t2) t2.value = t; }));
    });
  }
  // Students needing follow-up (admin only). Read-only, uses data already loaded for the weekly report. Sends nothing.
  // Signals: no lesson "finish" press or exam submit for 7+ days (real logins/views are not tracked), latest exam clearly below earlier ones, 2+ published exams of the grade not submitted.
  const fuBody = (document.getElementById("follow-up-body") || ghostEl());
  const fuGrade = (document.getElementById("follow-up-grade") || ghostEl());
  function renderFollowUp() {
    if (!fuBody || !wrData) return;
    fuBody.textContent = "";
    const gradeFilter = fuGrade ? fuGrade.value : "";
    const now = Date.now();
    const lastBy = {}, resBy = {}, takenBy = {};
    wrData.progress.forEach(function (x) { const ts = Date.parse(x.completed_at); if (!Number.isNaN(ts) && ts > (lastBy[x.user_id] || 0)) lastBy[x.user_id] = ts; });
    wrData.results.forEach(function (r) {
      const ts = Date.parse(r.created_at);
      if (!Number.isNaN(ts) && ts > (lastBy[r.user_id] || 0)) lastBy[r.user_id] = ts;
      (takenBy[r.user_id] = takenBy[r.user_id] || new Set()).add(r.exam_id);
      if (r.total > 0 && !Number.isNaN(ts)) (resBy[r.user_id] = resBy[r.user_id] || []).push({ ts: ts, pct: r.score / r.total * 100 });
    });
    const rows = [];
    wrData.profiles.forEach(function (p) {
      if (p.id === wrUserId || isTestAccount(p.id) || (gradeFilter && p.grade !== gradeFilter)) return;
      const flags = [], notes = [];
      const last = lastBy[p.id] || 0;
      const idle = last ? Math.floor((now - last) / 86400000) : null;
      if (!last) { flags.push("idle"); notes.push("لم يبدأ أي درس أو امتحان بعد"); }
      else if (idle >= 7) { flags.push("idle"); notes.push("آخر نشاط من " + idle + " يوم"); }
      const rs = (resBy[p.id] || []).slice().sort(function (a, b) { return a.ts - b.ts; });
      let drop = null;
      if (rs.length >= 2) {
        const prev = rs.slice(0, -1), avg = prev.reduce(function (a, r) { return a + r.pct; }, 0) / prev.length;
        const cur = rs[rs.length - 1].pct;
        if (avg - cur >= 15) { drop = { avg: avg, cur: cur }; flags.push("drop"); notes.push("آخر امتحان " + Math.round(cur) + "% بعد متوسط " + Math.round(avg) + "%"); }
      }
      const taken = takenBy[p.id] || new Set();
      const missing = wrData.exams.filter(function (e) { return e.published && e.grade === p.grade && !taken.has(e.id); });
      if (missing.length >= 2) { flags.push("missing"); notes.push(missing.length + " امتحانات لم تُسلَّم"); }
      if (flags.length) rows.push({ p: p, flags: flags, notes: notes, last: last, idle: idle, drop: drop, missing: missing });
    });
    rows.sort(function (a, b) { return b.flags.length - a.flags.length || (a.last || 0) - (b.last || 0); });
    fuBody.appendChild(mk("p", "exam-muted", rows.length ? "عدد الطلاب المحتاجين متابعة: " + rows.length + ". الأكتر إشارات أولًا. \"نشاط\" = ضغط زر إنهاء درس أو تسليم امتحان (المنصة لا تسجّل الدخول أو المشاهدة). \"لم يُسلَّم\" ليس له موعد نهائي." : "لا يوجد طلاب محتاجين متابعة حاليًا."));
    rows.forEach(function (r) {
      const p = r.p;
      const msgParts = ["السلام عليكم، بخصوص الطالب/ة " + (p.full_name || "الطالب") + " على منصة Englirise:"];
      if (r.flags.indexOf("idle") >= 0) msgParts.push(r.last ? "- لم يسجّل نشاطًا على المنصة من " + r.idle + " يوم." : "- لسه ما بدأش في الدروس أو الامتحانات على المنصة.");
      if (r.drop) msgParts.push("- مستواه في آخر امتحان نزل عن المعتاد (" + Math.round(r.drop.cur) + "% بعد متوسط " + Math.round(r.drop.avg) + "%).");
      if (r.flags.indexOf("missing") >= 0) msgParts.push("- لسه ما سلّمش: " + r.missing.map(function (e) { return e.title; }).join("، ") + ".");
      msgParts.push("ياريت نتابع معاه الفترة الجاية، وأنا موجود لأي سؤال.", "مستر كريم فراج");
      const card = mk("article", "exam-admin-result-card follow-up-card");
      const details = mk("div", "exam-admin-result-details");
      details.appendChild(mk("strong", "exam-admin-result-student", p.full_name || "طالب"));
      details.appendChild(mk("span", "exam-admin-result-meta", (GRADES[p.grade] || p.grade || "-") + " · " + r.notes.join(" · ")));
      const ta = document.createElement("textarea");
      ta.className = "weekly-report-text"; ta.rows = 8; ta.value = msgParts.join("\n"); ta.setAttribute("aria-label", "نص الرسالة");
      const actions = mk("div", "exam-results-actions");
      const copy = mk("button", "exam-text-button", "نسخ"); copy.type = "button";
      copy.addEventListener("click", async function () {
        try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand("copy"); }
        copy.textContent = "تم ✓"; setTimeout(function () { copy.textContent = "نسخ"; }, 2000);
      });
      const wa = mk("button", "exam-text-button", parentPhones[p.id] ? "واتساب لولي الأمر" : "واتساب"); wa.type = "button";
      wa.addEventListener("click", function () { window.open(waLink(p.id, ta.value), "_blank", "noopener"); });
      actions.append(copy, wa);
      details.append(ta, actions, phoneEditor(p, function () { renderFollowUp(); }));
      card.appendChild(details);
      fuBody.appendChild(card);
    });
  }
  // All-students weekly reports (admin only). Same report as the per-student view, for every student at once. Read-only; Kareem sends each message himself. Sends nothing.
  const arWeek = (document.getElementById("all-reports-week") || ghostEl());
  const arGrade = (document.getElementById("all-reports-grade") || ghostEl());
  const arBody = (document.getElementById("all-reports-body") || ghostEl());
  function arFillWeeks() {
    if (!arWeek || arWeek.options.length) return;
    for (let i = 0; i < 8; i++) {
      const k = wrWeekKey(i), end = new Date(k + "T00:00:00"); end.setDate(end.getDate() + 6);
      const o = document.createElement("option");
      o.value = k; o.textContent = k + " → " + localDateKey(end) + (i === 0 ? " (الأسبوع الحالي)" : "");
      arWeek.appendChild(o);
    }
  }
  function renderAllReports() {
    if (!arBody || !wrData) return;
    arFillWeeks();
    arBody.textContent = "";
    const ws = arWeek.value, gf = arGrade ? arGrade.value : "";
    const list = wrData.profiles.filter(function (p) { return p.id !== wrUserId && (!gf || p.grade === gf); })
      .sort(function (a, b) { return String(a.full_name || "").localeCompare(String(b.full_name || ""), "ar"); });
    arBody.appendChild(mk("p", "exam-muted", "عدد الطلاب: " + list.length + " · الأسبوع: " + ws + ". عدّي عليهم واحد ورا التاني؛ كل رسالة جاهزة وإنت اللي تبعتها. مفيش حاجة بتتبعت تلقائيًا."));
    if (list.length) {
      const allBtn = mk("button", "exam-text-button", "نسخ كل التقارير في نص واحد"); allBtn.type = "button";
      const allMsg = mk("span", "exam-muted", "");
      allBtn.addEventListener("click", async function () {
        const txt = list.map(function (p) { return "—— " + (p.full_name || "طالب") + " (" + (GRADES[p.grade] || p.grade || "-") + ") ——\n" + wrBuildReport(p, ws).text; }).join("\n\n");
        try { await navigator.clipboard.writeText(txt); allMsg.textContent = "تم نسخ " + list.length + " تقرير ✓ (مفيش حاجة اتبعتت)"; }
        catch (e) { allMsg.textContent = "تعذر النسخ، انسخ كل تقرير لوحده"; }
      });
      const bar = mk("div", "exam-results-actions"); bar.append(allBtn, allMsg);
      arBody.appendChild(bar);
    }
    list.forEach(function (p) {
      const rep = wrBuildReport(p, ws);
      const card = mk("article", "exam-admin-result-card follow-up-card");
      const details = mk("div", "exam-admin-result-details");
      details.appendChild(mk("strong", "exam-admin-result-student", p.full_name || "طالب"));
      details.appendChild(mk("span", "exam-admin-result-meta", (GRADES[p.grade] || p.grade || "-") + " · الخطة: " + (rep.planWeek.length ? rep.planWeekDone.length + " من " + rep.planWeek.length : "لا توجد") + " · متأخر: " + rep.late.length + " · امتحانات الأسبوع: " + rep.weekResults.length + " · لم تُسلَّم: " + rep.notTaken.length));
      const ta = document.createElement("textarea");
      ta.className = "weekly-report-text"; ta.rows = 8; ta.value = rep.text; ta.setAttribute("aria-label", "نص الرسالة");
      const actions = mk("div", "exam-results-actions");
      const copy = mk("button", "exam-text-button", "نسخ التقرير"); copy.type = "button";
      copy.addEventListener("click", async function () {
        try { await navigator.clipboard.writeText(ta.value); } catch (e) { ta.select(); document.execCommand("copy"); }
        copy.textContent = "تم ✓"; setTimeout(function () { copy.textContent = "نسخ التقرير"; }, 2000);
      });
      const wa = mk("button", "exam-text-button", parentPhones[p.id] ? "واتساب لولي الأمر" : "واتساب"); wa.type = "button";
      wa.addEventListener("click", function () { window.open(waLink(p.id, ta.value), "_blank", "noopener"); });
      actions.append(copy, wa);
      details.append(ta, actions, phoneEditor(p, function () { renderAllReports(); }));
      card.appendChild(details);
      arBody.appendChild(card);
    });
  }
  if (arWeek) arWeek.addEventListener("change", renderAllReports);
  if (arGrade) arGrade.addEventListener("change", renderAllReports);
  if (fuGrade) fuGrade.addEventListener("change", renderFollowUp);
  if (erExam) erExam.addEventListener("change", renderExamReminder);
  if (wrStudent) wrStudent.addEventListener("change", renderWeeklyReport);
  if (wrWeek) wrWeek.addEventListener("change", renderWeeklyReport);

  // Lesson engagement admin: files, quizzes, vocab, Q&A inbox
  const lfForm = (document.getElementById("lesson-file-form") || ghostEl());
  const lfCourse = (document.getElementById("lf-course") || ghostEl());
  const lfLesson = (document.getElementById("lf-lesson") || ghostEl());
  const lfList = (document.getElementById("lf-list") || ghostEl());
  const qqForm = (document.getElementById("quizq-form") || ghostEl());
  const qqCourse = (document.getElementById("qq-course") || ghostEl());
  const qqLesson = (document.getElementById("qq-lesson") || ghostEl());
  const qqQuestion = (document.getElementById("qq-question") || ghostEl());
  const qqOptionFields = (document.getElementById("qq-option-fields") || ghostEl());
  const qqAddOption = (document.getElementById("qq-add-option") || ghostEl());
  const qqCorrect = (document.getElementById("qq-correct") || ghostEl());
  const qqList = (document.getElementById("qq-list") || ghostEl());
  const vcForm = (document.getElementById("vocab-form") || ghostEl());
  const vcGrade = (document.getElementById("vc-grade") || ghostEl());
  const vcList = (document.getElementById("vc-list") || ghostEl());
  const qaInbox = (document.getElementById("qa-inbox") || ghostEl());
  const qaRefresh = (document.getElementById("qa-refresh") || ghostEl());

  function fillCourseSelect(sel, keep) {
    const prev = keep ? sel.value : "";
    sel.textContent = "";
    const first = mk("option", "", "اختر الكورس"); first.value = ""; sel.appendChild(first);
    adminCourses.forEach(function (c) { const o = mk("option", "", (GRADES[c.grade] || "مهارات اللغة") + " — " + c.title); o.value = c.id; sel.appendChild(o); });
    sel.value = adminCourses.some(function (c) { return c.id === prev; }) ? prev : "";
  }
  function fillLessonSelect(courseSel, lessonSel, keep) {
    const prev = keep ? lessonSel.value : "";
    lessonSel.textContent = "";
    const first = mk("option", "", "اختر الدرس"); first.value = ""; lessonSel.appendChild(first);
    adminLessons.filter(function (l) { return l.course_id === courseSel.value; }).forEach(function (l) { const o = mk("option", "", l.title); o.value = l.id; lessonSel.appendChild(o); });
    lessonSel.value = adminLessons.some(function (l) { return l.id === prev; }) ? prev : "";
  }

  let lessonFilesLoadToken = 0;
  async function refreshLessonFiles() {
    const generation = profileGeneration, userId = activeProfileUid, lessonId = lfLesson.value;
    const token = ++lessonFilesLoadToken;
    const isStale = function () { return !isCurrentProfile(generation, userId) || token !== lessonFilesLoadToken || lessonId !== lfLesson.value; };
    lfList.textContent = "";
    if (!lessonId || isStale()) return;
    const { data, error } = await client.from("lesson_files").select("id, title, url, position").eq("lesson_id", lessonId).order("position");
    if (isStale()) return;
    if (error) { lfList.appendChild(mk("p", "exam-muted", "تعذر تحميل الملفات: " + error.message)); return; }
    (data || []).forEach(function (f) {
      const row = mk("div", "adm-row");
      row.append(mk("span", "", "📄 " + f.title), admBtn("حذف", "del", async function () {
        if (!confirm("حذف الملف؟")) return;
        if (isStale()) return;
        const { error: de } = await client.from("lesson_files").delete().eq("id", f.id);
        if (isStale()) return;
        if (de) return admSay("تعذر الحذف: " + de.message, "error");
        if (typeof f.url === "string" && f.url.startsWith("storage:lesson-files/")) {
          const path = f.url.slice("storage:lesson-files/".length);
          const { error: storageError } = await client.storage.from("lesson-files").remove([path]);
          if (storageError) admSay("حُذف ربط الملف، لكن تعذر حذف النسخة المخزنة: " + storageError.message, "error");
        }
        refreshLessonFiles();
      }));
      lfList.appendChild(row);
    });
    if (!data || !data.length) lfList.appendChild(mk("p", "exam-muted", "مفيش ملفات للدرس ده لسه."));
  }
  // One-screen upload: drop or choose a file, preview it, then save.
  const lfFileInput = (document.getElementById("lf-file") || ghostEl());
  const lfTitleInput = (document.getElementById("lf-title") || ghostEl());
  let lfPreviewUrl = "";
  const lfDrop = mk("div", "adm-row");
  lfDrop.style.cssText = "border:2px dashed #38bdf8;border-radius:12px;padding:14px;text-align:center;cursor:pointer;flex-direction:column;gap:8px";
  lfDrop.setAttribute("role", "button"); lfDrop.tabIndex = 0;
  const lfDropText = mk("span", "", "اسحب الملف هنا أو دوس عشان تختاره (PDF أو ورد أو بوربوينت أو صورة، لحد 20 ميجا)");
  const lfPreview = mk("div", ""); lfPreview.style.cssText = "width:100%;text-align:center";
  lfDrop.append(lfDropText, lfPreview);
  if (lfFileInput.parentNode) lfFileInput.parentNode.insertBefore(lfDrop, lfFileInput);
  lfFileInput.style.display = "none";
  function lfSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + " ميجا" : Math.max(1, Math.round(n / 1024)) + " كيلو"; }
  function lfShowPreview() {
    if (lfPreviewUrl) { URL.revokeObjectURL(lfPreviewUrl); lfPreviewUrl = ""; }
    lfPreview.textContent = "";
    const f = lfFileInput.files && lfFileInput.files[0];
    if (!f) return;
    const info = mk("p", "exam-muted", "📄 " + f.name + " (" + lfSize(f.size) + ")" + (f.size > 20 * 1024 * 1024 ? " — أكبر من 20 ميجا، مش هيترفع" : ""));
    lfPreviewUrl = URL.createObjectURL(f);
    if (/^image\//.test(f.type)) {
      const img = mk("img", ""); img.src = lfPreviewUrl; img.alt = f.name; img.style.cssText = "max-width:100%;max-height:200px;border-radius:8px";
      lfPreview.appendChild(img);
    } else if (f.type === "application/pdf") {
      const fr = mk("iframe", ""); fr.src = lfPreviewUrl + "#page=1&toolbar=0"; fr.title = "معاينة الملف"; fr.style.cssText = "width:100%;height:220px;border:0;border-radius:8px;background:#fff";
      lfPreview.appendChild(fr);
    }
    lfPreview.appendChild(info);
    if (lfTitleInput && !lfTitleInput.value.trim()) lfTitleInput.value = f.name.replace(/\.[^.]+$/, "");
  }
  lfDrop.addEventListener("click", function () { lfFileInput.click(); });
  lfDrop.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); lfFileInput.click(); } });
  lfDrop.addEventListener("dragover", function (e) { e.preventDefault(); lfDrop.style.background = "rgba(56,189,248,.15)"; });
  lfDrop.addEventListener("dragleave", function () { lfDrop.style.background = ""; });
  lfDrop.addEventListener("drop", function (e) {
    e.preventDefault(); lfDrop.style.background = "";
    const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    try { const dt = new DataTransfer(); dt.items.add(f); lfFileInput.files = dt.files; } catch (err) { return; }
    lfShowPreview();
  });
  lfFileInput.addEventListener("change", lfShowPreview);
  lfCourse.addEventListener("change", function () { fillLessonSelect(lfCourse, lfLesson); refreshLessonFiles(); });
  lfLesson.addEventListener("change", refreshLessonFiles);
  lfForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!lfLesson.value) return admSay("اختر الكورس والدرس الأول.", "error");
    let fileUrl = (document.getElementById("lf-url") || ghostEl()).value.trim();
    const fileInput = (document.getElementById("lf-file") || ghostEl());
    const picked = fileInput && fileInput.files && fileInput.files[0];
    let uploadedPath = "";
    if (picked) {
      if (picked.size > 20 * 1024 * 1024) return admSay("الملف أكبر من 20 ميجا.", "error");
      const ext = (picked.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
      const randomId = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2);
      uploadedPath = lfLesson.value + "/" + randomId + "." + ext;
      const up = await client.storage.from("lesson-files").upload(uploadedPath, picked, { contentType: picked.type || "application/octet-stream" });
      if (up.error) return admSay("تعذر رفع الملف: " + up.error.message, "error");
      fileUrl = "storage:lesson-files/" + uploadedPath;
    }
    if (!fileUrl) return admSay("اكتب رابط أو اختر ملف.", "error");
    const { error } = await client.from("lesson_files").insert({
      lesson_id: lfLesson.value,
      title: (document.getElementById("lf-title") || ghostEl()).value.trim(),
      url: fileUrl,
      position: Number((document.getElementById("lf-position") || ghostEl()).value || 0)
    });
    if (error) {
      if (uploadedPath) await client.storage.from("lesson-files").remove([uploadedPath]);
      return admSay("تعذر إضافة الملف: " + error.message, "error");
    }
    admSay("تمت إضافة الملف.", "success");
    (document.getElementById("lf-title") || ghostEl()).value = ""; (document.getElementById("lf-url") || ghostEl()).value = ""; if (fileInput) fileInput.value = ""; lfShowPreview();
    refreshLessonFiles();
  });

  function qqOptionInputs() { return Array.from(qqOptionFields.querySelectorAll("input[type='text']")); }
  function qqRefreshCorrect(preferred) {
    const inputs = qqOptionInputs();
    const prev = preferred !== undefined ? preferred : qqCorrect.value;
    qqCorrect.textContent = "";
    const first = mk("option", "", "اختر الإجابة الصحيحة"); first.value = ""; qqCorrect.appendChild(first);
    inputs.forEach(function (_, i) { const o = mk("option", "", "الاختيار " + (i + 1)); o.value = String(i); qqCorrect.appendChild(o); });
    qqCorrect.value = inputs.some(function (_, i) { return String(i) === prev; }) ? prev : "";
  }
  function qqAddOptionField(value) {
    const inputs = qqOptionInputs();
    if (inputs.length >= MAX_EXAM_OPTIONS) return;
    const wrap = mk("div", "exam-option-field");
    const input = mk("input", ""); input.type = "text"; input.maxLength = 300; input.required = true;
    input.placeholder = "الاختيار " + (inputs.length + 1);
    if (value) input.value = value;
    input.addEventListener("input", function () { qqRefreshCorrect(); });
    wrap.appendChild(input);
    qqOptionFields.appendChild(wrap);
    qqRefreshCorrect();
  }
  qqAddOption.addEventListener("click", function () { qqAddOptionField(""); });
  qqAddOptionField(""); qqAddOptionField("");
  let quizQuestionsLoadToken = 0;
  async function refreshQuizQList() {
    const generation = profileGeneration, userId = activeProfileUid, lessonId = qqLesson.value;
    const token = ++quizQuestionsLoadToken;
    const isStale = function () { return !isCurrentProfile(generation, userId) || token !== quizQuestionsLoadToken || lessonId !== qqLesson.value; };
    qqList.textContent = "";
    if (!lessonId || isStale()) return;
    const { data, error } = await client.from("lesson_quiz_questions").select("id, question, options, position").eq("lesson_id", lessonId).order("position");
    if (isStale()) return;
    if (error) { qqList.appendChild(mk("p", "exam-muted", "تعذر تحميل الأسئلة: " + error.message)); return; }
    (data || []).forEach(function (q, i) {
      const row = mk("div", "adm-row");
      row.append(mk("span", "", (i + 1) + ". " + q.question), admBtn("حذف", "del", async function () {
        if (!confirm("حذف السؤال؟")) return;
        if (isStale()) return;
        const { error: de } = await client.from("lesson_quiz_questions").delete().eq("id", q.id);
        if (isStale()) return;
        if (de) admSay("تعذر الحذف: " + de.message, "error"); else refreshQuizQList();
      }));
      qqList.appendChild(row);
    });
    if (!data || !data.length) qqList.appendChild(mk("p", "exam-muted", "مفيش أسئلة للدرس ده لسه."));
  }
  qqCourse.addEventListener("change", function () { fillLessonSelect(qqCourse, qqLesson); refreshQuizQList(); });
  qqLesson.addEventListener("change", refreshQuizQList);
  qqForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!qqLesson.value) return admSay("اختر الكورس والدرس الأول.", "error");
    const options = qqOptionInputs().map(function (i) { return i.value.trim(); }).filter(Boolean);
    const correctIndex = Number(qqCorrect.value);
    if (options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= qqOptionInputs().length) {
      return admSay("أضف اختيارين على الأقل وحدد الإجابة الصحيحة.", "error");
    }
    const { data: existing } = await client.from("lesson_quiz_questions").select("position").eq("lesson_id", qqLesson.value);
    const position = (existing || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
    const { error } = await client.rpc("admin_save_lesson_quiz_question", {
      p_lesson_id: qqLesson.value,
      p_position: position,
      p_question: qqQuestion.value.trim(),
      p_options: options,
      p_correct_index: correctIndex
    });
    if (error) return admSay("تعذر إضافة السؤال: " + error.message, "error");
    admSay("تمت إضافة السؤال.", "success");
    qqQuestion.value = "";
    qqOptionFields.textContent = ""; qqAddOptionField(""); qqAddOptionField("");
    refreshQuizQList();
  });

  let vocabListLoadToken = 0;
  async function refreshVocabList() {
    const generation = profileGeneration, userId = activeProfileUid, grade = vcGrade.value;
    const token = ++vocabListLoadToken;
    const isStale = function () { return !isCurrentProfile(generation, userId) || token !== vocabListLoadToken || grade !== vcGrade.value; };
    vcList.textContent = "";
    if (!grade || isStale()) return;
    const { data, error } = await client.from("vocab_words").select("id, unit, word, meaning, position").eq("grade", grade).order("unit").order("position");
    if (isStale()) return;
    if (error) { vcList.appendChild(mk("p", "exam-muted", "تعذر تحميل الكلمات: " + error.message)); return; }
    (data || []).forEach(function (w) {
      const row = mk("div", "adm-row");
      row.append(mk("span", "", (w.unit ? "[و" + w.unit + "] " : "") + w.word + " — " + w.meaning), admBtn("حذف", "del", async function () {
        if (!confirm("حذف الكلمة؟")) return;
        if (isStale()) return;
        const { error: de } = await client.from("vocab_words").delete().eq("id", w.id);
        if (isStale()) return;
        if (de) admSay("تعذر الحذف: " + de.message, "error"); else refreshVocabList();
      }));
      vcList.appendChild(row);
    });
    if (!data || !data.length) vcList.appendChild(mk("p", "exam-muted", "مفيش كلمات للصف ده لسه."));
  }
  vcGrade.addEventListener("change", refreshVocabList);
  vcForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    if (!vcGrade.value) return admSay("اختر الصف الأول.", "error");
    const unitVal = (document.getElementById("vc-unit") || ghostEl()).value;
    const { error } = await client.from("vocab_words").insert({
      grade: vcGrade.value,
      unit: unitVal ? Number(unitVal) : null,
      word: (document.getElementById("vc-word") || ghostEl()).value.trim(),
      meaning: (document.getElementById("vc-meaning") || ghostEl()).value.trim(),
      example: (document.getElementById("vc-example") || ghostEl()).value.trim() || null
    });
    if (error) return admSay("تعذر إضافة الكلمة: " + error.message, "error");
    admSay("تمت إضافة الكلمة.", "success");
    (document.getElementById("vc-word") || ghostEl()).value = ""; (document.getElementById("vc-meaning") || ghostEl()).value = ""; (document.getElementById("vc-example") || ghostEl()).value = "";
    refreshVocabList();
  });

  let qaInboxLoadToken = 0;
  async function refreshQaInbox() {
    const generation = profileGeneration, userId = activeProfileUid;
    const token = ++qaInboxLoadToken;
    const isStale = function () { return !isCurrentProfile(generation, userId) || token !== qaInboxLoadToken; };
    if (isStale()) return;
    qaInbox.textContent = "";
    qaInbox.appendChild(mk("p", "exam-muted", "جارٍ التحميل..."));
    const { data, error } = await client.from("lesson_questions").select("id, lesson_id, user_id, question, answer, answered_at, created_at").order("created_at", { ascending: false }).limit(100);
    if (isStale()) return;
    qaInbox.textContent = "";
    if (error) { qaInbox.appendChild(mk("p", "exam-muted", "تعذر تحميل الأسئلة: " + error.message)); return; }
    const rows = data || [];
    if (!rows.length) { qaInbox.appendChild(mk("p", "exam-muted", "مفيش أسئلة من الطلاب لسه.")); return; }
    const userIds = Array.from(new Set(rows.map(function (r) { return r.user_id; })));
    const { data: profs } = await client.from("profiles").select("id, full_name").in("id", userIds);
    if (isStale()) return;
    const nameBy = {}; (profs || []).forEach(function (p) { nameBy[p.id] = p.full_name || "طالب"; });
    const lessonBy = {}; adminLessons.forEach(function (l) { lessonBy[l.id] = l.title; });
    rows.sort(function (a, b) { return (a.answer ? 1 : 0) - (b.answer ? 1 : 0); });
    rows.forEach(function (q) {
      const card = mk("div", "exam-admin-card");
      card.appendChild(mk("div", "adm-row")).append(
        mk("strong", "", nameBy[q.user_id] || "طالب"),
        mk("span", "adm-tag", lessonBy[q.lesson_id] || "درس"),
        mk("span", "adm-tag", q.answer ? "تم الرد" : "مستني رد"));
      card.appendChild(mk("p", "", q.question));
      if (q.answer) {
        card.appendChild(mk("p", "exam-muted", "ردك: " + q.answer));
      }
      const ta = mk("textarea", "exam-note-input"); ta.rows = 2; ta.maxLength = 2000;
      ta.placeholder = q.answer ? "عدّل الرد" : "اكتب الرد هنا";
      if (q.answer) ta.value = q.answer;
      card.appendChild(ta);
      const actions = mk("div", "adm-row");
      actions.appendChild(admBtn(q.answer ? "حفظ الرد" : "ابعت الرد", "", async function () {
        const text = ta.value.trim();
        if (!text) return;
        if (isStale()) return;
        const { error: ue } = await client.from("lesson_questions").update({ answer: text, answered_at: new Date().toISOString() }).eq("id", q.id);
        if (isStale()) return;
        if (ue) admSay("تعذر حفظ الرد: " + ue.message, "error"); else { admSay("تم حفظ الرد.", "success"); refreshQaInbox(); }
      }));
      actions.appendChild(admBtn("حذف السؤال", "del", async function () {
        if (!confirm("حذف السؤال نهائيًا؟")) return;
        const { error: de } = await client.from("lesson_questions").delete().eq("id", q.id);
        if (de) admSay("تعذر الحذف: " + de.message, "error"); else refreshQaInbox();
      }));
      card.appendChild(actions);
      qaInbox.appendChild(card);
    });
  }
  qaRefresh.addEventListener("click", refreshQaInbox);

  function refreshEngagementAdmin() {
    if (!lfForm) return;
    fillCourseSelect(lfCourse, true); fillLessonSelect(lfCourse, lfLesson, true);
    fillCourseSelect(qqCourse, true); fillLessonSelect(qqCourse, qqLesson, true);
    refreshLessonFiles(); refreshQuizQList(); refreshVocabList(); refreshQaInbox();
  }

  // ================= Advanced student features (placement test, daily challenge, class board, assignments, live sessions) =================
  async function loadPlacementCard(admin, generation, userId) {
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale() || admin) return;
    const card = document.getElementById("placement-card");
    const note = document.getElementById("placement-note");
    const startBtn = document.getElementById("placement-start");
    if (!card || !note || !startBtn) return;
    const { data } = await client.from("placement_results").select("score, total, recommended_grade").maybeSingle();
    if (isStale()) return;
    card.hidden = false;
    if (data) note.textContent = "نتيجتك: " + data.score + " من " + data.total + " — المستوى المناسب ليك: " + (GRADES[data.recommended_grade] || "") + ". تقدر تعيد الاختبار أي وقت.";
    startBtn.onclick = function () { startPlacementTest(generation, userId); };
  }
  async function startPlacementTest(generation, userId) {
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const body = document.getElementById("placement-body");
    if (!body) return;
    body.textContent = "";
    const { data: qs, error } = await client.from("placement_questions").select("id, position, question, options").order("position");
    if (isStale()) return;
    if (error || !qs || !qs.length) { body.appendChild(mk("p", "exam-muted", "الاختبار لسه متجهزش. أ/ كريم هيضيف الأسئلة قريب.")); return; }
    const form = mk("form", "exam-form");
    qs.forEach(function (q, index) {
      const field = document.createElement("fieldset");
      field.className = "exam-question";
      const legend = document.createElement("legend");
      legend.textContent = (index + 1) + ". " + q.question;
      field.appendChild(legend);
      (Array.isArray(q.options) ? q.options : []).forEach(function (option, oi) {
        const label = mk("label", "exam-choice");
        const radio = document.createElement("input");
        radio.type = "radio"; radio.name = "pq-" + q.id; radio.value = String(oi); radio.required = true;
        label.append(radio, mk("span", "", String(option)));
        field.appendChild(label);
      });
      form.appendChild(field);
    });
    const submit = mk("button", "btn", "سلّم الاختبار"); submit.type = "submit";
    const status = mk("p", "auth-message"); status.setAttribute("role", "status");
    form.append(submit, status);
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (isStale() || !form.reportValidity()) return;
      submit.disabled = true;
      const answers = {};
      qs.forEach(function (q) { answers[q.id] = Number(form.querySelector('input[name="pq-' + q.id + '"]:checked').value); });
      const { data, error } = await client.rpc("submit_placement_test", { p_answers: answers });
      if (isStale()) return;
      if (error) { submit.disabled = false; status.textContent = "تعذر حفظ النتيجة، جرّب تاني."; return; }
      const r = Array.isArray(data) ? data[0] : data;
      form.replaceWith(mk("p", "exam-muted", "نتيجتك: " + r.score + " من " + r.total + ". أنسب مكان تبدأ منه: كورسات " + (GRADES[r.recommended_grade] || "") + ". لو حابب تغيّر صفك كلّم أ/ كريم."));
    });
    body.appendChild(form);
  }

  async function loadDailyChallenge(grade, generation, userId) {
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const card = document.getElementById("daily-card");
    const body = document.getElementById("daily-body");
    if (!card || !body) return;
    if (!grade) return;
    const now = new Date();
    const dayKey = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
    const { data: done } = await client.from("daily_challenge_results").select("correct").eq("day", dayKey).maybeSingle();
    if (isStale()) return;
    card.hidden = false;
    body.textContent = "";
    if (done) {
      body.appendChild(mk("p", "exam-muted", done.correct ? "خلصت تحدي النهاردة صح ✓ برافو! استنى تحدي بكرة." : "حليت تحدي النهاردة. استنى تحدي بكرة."));
      return;
    }
    const dayIndex = Math.floor(Date.now() / 86400000);
    const { data: words } = await client.from("vocab_words").select("id, word, meaning").eq("grade", grade);
    if (isStale()) return;
    const { data: courses } = await client.from("courses").select("id").eq("grade", grade).eq("published", true);
    if (isStale()) return;
    const courseIds = (courses || []).map(function (c) { return c.id; });
    let questions = [];
    if (courseIds.length) {
      const { data: lessons } = await client.from("lessons").select("id").eq("published", true).in("course_id", courseIds);
      if (isStale()) return;
      const lessonIds = (lessons || []).map(function (l) { return l.id; });
      if (lessonIds.length) {
        const { data: qs } = await client.from("lesson_quiz_questions").select("id, question, options").in("lesson_id", lessonIds);
        if (isStale()) return;
        questions = qs || [];
      }
    }
    if ((!words || words.length < 2) && !questions.length) { card.hidden = true; return; }
    let wordOk = null, questionOk = null;
    const wordTask = words && words.length >= 4;
    if (wordTask) {
      const w = words[dayIndex % words.length];
      const others = words.filter(function (x) { return x.id !== w.id; }).slice(0, 3);
      const opts = [w].concat(others).sort(function () { return Math.random() - .5; });
      const wBox = mk("div", "daily-part");
      wBox.appendChild(mk("p", "", "كلمة اليوم — اختار المعنى: " + w.word));
      opts.forEach(function (o) {
        const b = admBtn(o.meaning, "daily-opt", function () {
          if (isStale()) return;
          wBox.querySelectorAll(".daily-opt").forEach(function (x) { x.disabled = true; });
          wordOk = o.id === w.id;
          this.classList.add(wordOk ? "is-correct" : "is-wrong");
          maybeFinish();
        });
        wBox.appendChild(b);
      });
      body.appendChild(wBox);
    }
    if (questions.length) {
      const q = questions[dayIndex % questions.length];
      const qBox = mk("div", "daily-part");
      qBox.appendChild(mk("p", "", "سؤال اليوم: " + q.question));
      (Array.isArray(q.options) ? q.options : []).forEach(function (opt, oi) {
        const b = admBtn(String(opt), "daily-opt", async function () {
          qBox.querySelectorAll(".daily-opt").forEach(function (x) { x.disabled = true; });
          const res = await client.rpc("check_daily_question", { p_question_id: q.id, p_choice: oi });
          if (isStale()) return;
          questionOk = res.data === true;
          this.classList.add(questionOk ? "is-correct" : "is-wrong");
          maybeFinish();
        });
        qBox.appendChild(b);
      });
      body.appendChild(qBox);
    }
    async function maybeFinish() {
      if (isStale()) return;
      if (wordTask && wordOk === null) return;
      if (questions.length && questionOk === null) return;
      const allRight = wordOk !== false && questionOk !== false;
      await client.from("daily_challenge_results").upsert({ day: dayKey, correct: allRight });
      if (isStale()) return;
      body.appendChild(mk("p", "exam-muted", allRight ? "تحدي النهاردة صح ✓ اتسجل في سلسلتك!" : "اتسجل تحدي النهاردة. راجع وحاول بكرة 💪"));
      loadAchievements();
    }
  }

  async function loadClassBoard(admin, generation, userId) {
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale() || admin) return;
    const box = document.getElementById("class-board");
    const list = document.getElementById("class-board-list");
    const opt = document.getElementById("class-board-optin");
    if (!box || !list || !opt) return;
    box.hidden = false;
    const { data: prof } = await client.from("profiles").select("show_on_class_board").single();
    if (isStale()) return;
    opt.checked = !!(prof && prof.show_on_class_board);
    opt.onchange = async function () {
      if (isStale()) return;
      const desired = opt.checked;
      opt.disabled = true;
      const { error } = await client.rpc("set_class_board_optin", { p_on: desired });
      if (isStale()) return;
      opt.disabled = false;
      if (error) { opt.checked = !desired; return; }
      loadClassBoard(admin, generation, userId);
    };
    const { data, error } = await client.rpc("class_leaderboard");
    if (isStale()) return;
    list.textContent = "";
    if (error) { list.appendChild(mk("li", "exam-muted", "اللوحة مش متاحة دلوقتي.")); return; }
    if (!data || !data.length) { list.appendChild(mk("li", "exam-muted", "لسه مفيش حد مشترك. اشترك من المربع تحت وابدأ المنافسة!")); return; }
    data.forEach(function (r) { list.appendChild(mk("li", "", r.first_name + " — " + r.activity + " نشاط")); });
  }

  async function loadStudentAssignments(admin, generation, userId) {
    /* A bump of profileGeneration (the dashboard loading twice on the course page)
       used to make this function throw its rows away, so the card stayed empty
       while the assignments were in the database. What actually matters here is
       that the same student is still the active profile. */
    const isStale = function () {
      /* activeProfileUid is still null while the dashboard boots, and that used to
         read as "another account took over", so the rows were dropped and the
         card stayed empty. Compare with the session actually stored instead. */
      const st = window.engStoredSession ? window.engStoredSession() : null;
      const uid = st && st.user && st.user.id;
      return !!uid && !!userId && uid !== userId;
    };
    if (admin) return;
    const card = document.getElementById("assign-card");
    const body = document.getElementById("assign-body");
    if (!card || !body) {
      /* On the course page this card is moved into the hub after the dashboard
         renders, so the first run finds nothing and the student sees an empty
         "الواجبات" tab while the assignments exist. Try again when it appears. */
      if (!window.__asgWaiting) {
        window.__asgWaiting = 1;
        var retry = function () {
          if (document.querySelectorAll("#assign-card .assign-item").length) return true;
          var c2 = document.getElementById("assign-card");
          var b2 = document.getElementById("assign-body");
          if (c2 && b2) { loadStudentAssignments(admin, generation, userId); return true; }
          return false;
        };
        try { new MutationObserver(retry).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
        /* The dashboard cards can arrive well after the first render, so a few
           bounded retries back up the observer. No timer that runs for ever. */
        [1200, 3000, 6000].forEach(function (ms) { setTimeout(retry, ms); });
      }
      return;
    }
    const { data: rows, error } = await client.from("assignments").select("id, title, description, due_at").order("due_at");
    if (isStale()) return;
    if (error || !rows) return;
    card.hidden = false;
    body.textContent = "";
    if (!rows.length) { body.appendChild(mk("p", "exam-muted", "مفيش واجبات دلوقتي.")); return; }
    const { data: subs } = await client.from("assignment_submissions").select("assignment_id, answer_text, storage_path, score, feedback");
    if (isStale()) return;
    const byAsg = {};
    (subs || []).forEach(function (s) { byAsg[s.assignment_id] = s; });
    rows.forEach(function (a) {
      const item = mk("div", "assign-item");
      item.appendChild(mk("strong", "", a.title));
      if (a.due_at) {
        const due = new Date(a.due_at);
        const late = due.getTime() < Date.now();
        item.appendChild(mk("span", "adm-tag" + (late ? " warn" : ""), "التسليم: " + due.toLocaleString("ar-EG") + (late ? " (فات)" : "")));
      }
      if (a.description) item.appendChild(mk("p", "exam-muted", a.description));
      const my = byAsg[a.id];
      if (my) {
        item.appendChild(mk("p", "", "سلّمت ✓" + (my.score !== null && my.score !== undefined ? " — درجتك: " : "")));
        if (my.score !== null && my.score !== undefined) item.appendChild(mk("b", "assign-grade", my.score + " / 100"));
        if (my.feedback) item.appendChild(mk("p", "exam-muted", "ملاحظات أ/ كريم: " + my.feedback));
      }
      const ta = mk("textarea", "exam-note-input"); ta.rows = 3; ta.maxLength = 10000;
      ta.placeholder = "اكتب حلك هنا";
      if (my && my.answer_text) ta.value = my.answer_text;
      item.appendChild(ta);
      const file = document.createElement("input"); file.type = "file"; file.accept = "image/*,.pdf";
      item.appendChild(file);
      const btn = admBtn(my ? "تحديث التسليم" : "تسليم الواجب", "", async function () {
        if (isStale()) return;
        const text = ta.value.trim();
        const f = file.files && file.files[0];
        if (!text && !f && !(my && my.answer_text)) return;
        btn.disabled = true;
        let path = my ? my.storage_path : null;
        if (f) {
          if (f.size > 10 * 1024 * 1024) { btn.disabled = false; alert("الملف أكبر من 10 ميجا."); return; }
          const { data: u } = await client.auth.getUser();
          if (isStale()) return;
          const uid = u && u.user ? u.user.id : "";
          if (!uid || uid !== userId) return;
          path = uid + "/" + a.id + "-" + Date.now() + "-" + f.name.replace(/[^A-Za-z0-9._-]/g, "_");
          const up = await client.storage.from("assignment-submissions").upload(path, f);
          if (isStale()) return;
          if (up.error) { btn.disabled = false; alert("تعذر رفع الملف: " + up.error.message); return; }
        }
        if (isStale()) return;
        const payload = { assignment_id: a.id, answer_text: text || null };
        if (path) payload.storage_path = path;
        const { error: ue } = await client.from("assignment_submissions").upsert(payload, { onConflict: "assignment_id,user_id" });
        if (isStale()) return;
        btn.disabled = false;
        if (ue) alert("تعذر التسليم: " + ue.message);
        else loadStudentAssignments(admin, generation, userId);
      });
      item.appendChild(btn);
      body.appendChild(item);
    });
  }

  async function loadLiveSessions(admin, generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    if (admin) return;
    const card = document.getElementById("live-card");
    const body = document.getElementById("live-body");
    const cd = document.getElementById("live-countdown");
    if (!card || !body || !cd) return;
    if (window.__liveCdTimer) { window.clearInterval(window.__liveCdTimer); window.__liveCdTimer = null; }
    cd.textContent = "";
    const { data: rows, error } = await client.from("live_sessions")
      .select("id, title, description, starts_at, duration_minutes, capacity")
      .gte("starts_at", new Date(Date.now() - 86400000).toISOString()).order("starts_at").limit(5);
    if (isStale()) return;
    if (error || !rows || !rows.length) return;
    card.hidden = false;
    body.textContent = "";
    const { data: my } = await client.from("live_bookings").select("session_id");
    if (isStale()) return;
    const mine = new Set((my || []).map(function (b) { return b.session_id; }));
    let nextStart = null;
    for (const s of rows) {
      const item = mk("div", "assign-item");
      item.appendChild(mk("strong", "", s.title));
      item.appendChild(mk("p", "exam-muted", new Date(s.starts_at).toLocaleString("ar-EG") + (s.duration_minutes ? " — " + s.duration_minutes + " دقيقة" : "")));
      if (s.description) item.appendChild(mk("p", "exam-muted", s.description));
      const { data: seats } = await client.rpc("live_session_seats", { p_session_id: s.id });
      if (isStale()) return;
      if (s.capacity) item.appendChild(mk("p", "exam-muted", "الأماكن: " + (seats === null || seats === undefined ? "?" : seats) + " / " + s.capacity));
      if (mine.has(s.id)) {
        item.appendChild(mk("p", "", "محجوز ليك ✓"));
        const { data: meetingUrl } = await client.rpc("live_session_meeting_url", { p_session_id: s.id });
        if (isStale()) return;
        if (meetingUrl) {
          const a = mk("a", "", "رابط الحصة"); a.href = meetingUrl; a.target = "_blank"; a.rel = "noopener";
          item.appendChild(a);
        }
        item.appendChild(admBtn("إلغاء الحجز", "del", async function () {
          if (isStale()) return;
          const { error: cancelError } = await client.from("live_bookings").delete().eq("session_id", s.id);
          if (isStale()) return;
          if (cancelError) alert("تعذر إلغاء الحجز: " + cancelError.message);
          else loadLiveSessions(admin, generation, userId);
        }));
      } else if (new Date(s.starts_at).getTime() > Date.now()) {
        if (!nextStart) nextStart = s.starts_at;
        const full = s.capacity && seats !== null && seats !== undefined && seats >= s.capacity;
        const b = admBtn(full ? "كامل العدد" : "احجز مكانك", "", async function () {
          if (isStale()) return;
          b.disabled = true;
          const { error: be } = await client.from("live_bookings").insert({ session_id: s.id });
          if (isStale()) return;
          if (be) { b.disabled = false; alert("تعذر الحجز: " + be.message); }
          else loadLiveSessions(admin, generation, userId);
        });
        b.disabled = !!full;
        item.appendChild(b);
      }
      body.appendChild(item);
    }
    const upcoming = rows.map(function (s) { return s.starts_at; }).filter(function (d) { return new Date(d).getTime() > Date.now(); }).sort()[0];
    if (upcoming) {
      if (window.__liveCdTimer) window.clearInterval(window.__liveCdTimer);
      window.__liveCdTimer = window.setInterval(function () {
        const diff = new Date(upcoming).getTime() - Date.now();
        if (diff <= 0) { cd.textContent = "الحصة بدأت!"; window.clearInterval(window.__liveCdTimer); return; }
        const h = Math.floor(diff / 3600000), m = Math.floor(diff % 3600000 / 60000), sec = Math.floor(diff % 60000 / 1000);
        cd.textContent = "الحصة الجاية بعد: " + h + " ساعة " + m + " دقيقة " + sec + " ثانية";
      }, 1000);
    }
  }

  async function loadStudentCourseGroups(admin, generation, userId) {
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    if (admin) return;
    const card = document.getElementById("course-groups-card");
    const body = document.getElementById("course-groups-body");
    if (!card || !body) return;
    const { data: groups, error } = await client.from("course_groups")
      .select("id, course_id, group_name, schedule_text, capacity, published")
      .order("created_at", { ascending: false }).limit(100);
    if (isStale()) return;
    if (error || !groups || !groups.length) { card.hidden = true; return; }

    const courseIds = Array.from(new Set(groups.map(function (g) { return g.course_id; })));
    const [bookingResult, courseResult] = await Promise.all([
      client.from("course_group_bookings").select("group_id"),
      client.from("courses").select("id, title").in("id", courseIds)
    ]);
    if (isStale()) return;
    const booked = new Set((bookingResult.data || []).map(function (b) { return b.group_id; }));
    const courseNames = {};
    (courseResult.data || []).forEach(function (c) { courseNames[c.id] = c.title; });
    card.hidden = false;
    body.textContent = "";

    for (const group of groups) {
      const item = mk("div", "assign-item");
      item.appendChild(mk("strong", "", (courseNames[group.course_id] || "كورس") + " — " + group.group_name));
      item.appendChild(mk("p", "exam-muted", group.schedule_text));
      const { data: seats, error: seatError } = await client.rpc("course_group_seats", { p_group_id: group.id });
      if (isStale()) return;
      if (seatError || seats === null || seats === undefined) {
        item.appendChild(mk("p", "exam-muted", "تعذر تحميل المقاعد المتاحة."));
      } else {
        item.appendChild(mk("p", "exam-muted", "المقاعد: " + seats + " / " + group.capacity));
      }

      if (booked.has(group.id)) {
        item.appendChild(mk("p", "", group.published ? "أنت مسجل في المجموعة ✓" : "حجزك محفوظ، لكن المجموعة أُغلقت للحجوزات الجديدة."));
        item.appendChild(admBtn("إلغاء الحجز", "del", async function () {
          if (isStale()) return;
          const { error: cancelError } = await client.from("course_group_bookings").delete().eq("group_id", group.id);
          if (isStale()) return;
          if (cancelError) alert("تعذر إلغاء الحجز: " + cancelError.message);
          else loadStudentCourseGroups(admin, generation, userId);
        }));
      } else if (!group.published) {
        item.appendChild(mk("p", "exam-muted", "المجموعة مغلقة."));
      } else if (seatError || seats === null || seats === undefined || Number(seats) >= group.capacity) {
        item.appendChild(mk("p", "adm-tag warn", "اكتمل العدد"));
      } else {
        item.appendChild(admBtn("احجز مقعدك", "", async function () {
          if (isStale()) return;
          const { error: bookError } = await client.rpc("book_course_group", { p_group_id: group.id });
          if (isStale()) return;
          if (bookError) {
            const reason = String(bookError.message || "");
            alert(reason.includes("group_full") ? "اكتمل العدد في هذه المجموعة." : "تعذر الحجز. تأكد أن الكورس متاح لحسابك ثم حاول مرة أخرى.");
          }
          loadStudentCourseGroups(admin, generation, userId);
        }));
      }
      body.appendChild(item);
    }
  }

  // ================= Advanced admin managers (placement questions, voice inbox, assignments, live sessions) =================
  const pqForm = (document.getElementById("pq-form") || ghostEl());
  const pqQuestion = (document.getElementById("pq-question") || ghostEl());
  const pqOptionFields = (document.getElementById("pq-option-fields") || ghostEl());
  const pqAddOption = (document.getElementById("pq-add-option") || ghostEl());
  const pqCorrect = (document.getElementById("pq-correct") || ghostEl());
  const pqList = (document.getElementById("pq-list") || ghostEl());
  function pqOptionInputs() { return pqOptionFields ? Array.from(pqOptionFields.querySelectorAll("input[type='text']")) : []; }
  function pqRefreshCorrect() {
    if (!pqCorrect) return;
    const current = pqCorrect.value;
    pqCorrect.textContent = "";
    pqCorrect.appendChild(new Option("اختر الإجابة الصحيحة", ""));
    pqOptionInputs().forEach(function (input, i) {
      pqCorrect.appendChild(new Option(input.value.trim() || "اختيار " + (i + 1), String(i)));
    });
    pqCorrect.value = current;
  }
  function pqAddOptionField(value) {
    if (!pqOptionFields) return;
    const row = mk("div", "exam-option-row");
    const input = document.createElement("input");
    input.type = "text"; input.maxLength = 300; input.value = value || ""; input.placeholder = "نص الاختيار";
    input.addEventListener("input", pqRefreshCorrect);
    const remove = admBtn("حذف", "exam-remove-option", function () { row.remove(); pqRefreshCorrect(); });
    row.append(input, remove);
    pqOptionFields.appendChild(row);
    pqRefreshCorrect();
  }
  if (pqAddOption) pqAddOption.addEventListener("click", function () { pqAddOptionField(""); });
  async function refreshPqList() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!pqList || isStale()) return;
    const { data } = await client.from("placement_questions").select("id, question, position").order("position");
    if (isStale()) return;
    pqList.textContent = "";
    if (!data || !data.length) { pqList.appendChild(mk("p", "exam-muted", "مفيش أسئلة لسه.")); return; }
    data.forEach(function (q, i) {
      const row = mk("div", "adm-row");
      row.append(mk("span", "", (i + 1) + ". " + q.question), admBtn("حذف", "del", async function () {
        if (isStale() || !confirm("حذف السؤال؟")) return;
        const { error: de } = await client.from("placement_questions").delete().eq("id", q.id);
        if (isStale()) return;
        if (de) admSay("تعذر الحذف: " + de.message, "error"); else refreshPqList();
      }));
      pqList.appendChild(row);
    });
  }
  if (pqForm) pqForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const options = pqOptionInputs().map(function (i) { return i.value.trim(); }).filter(Boolean);
    const correctIndex = Number(pqCorrect.value);
    if (options.length < 2 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) return admSay("أكمل اختيارين على الأقل وحدد الإجابة الصحيحة.", "error");
    const { data: existing } = await client.from("placement_questions").select("position");
    if (isStale()) return;
    const position = (existing || []).reduce(function (m, q) { return Math.max(m, Number(q.position) || 0); }, -1) + 1;
    const { error } = await client.rpc("admin_save_placement_question", { p_position: position, p_question: pqQuestion.value.trim(), p_options: options, p_correct_index: correctIndex });
    if (isStale()) return;
    if (error) return admSay("تعذر حفظ السؤال: " + error.message, "error");
    admSay("تمت إضافة السؤال.", "success");
    pqQuestion.value = ""; pqOptionFields.textContent = ""; pqAddOptionField(""); pqAddOptionField("");
    refreshPqList();
  });
  if (pqOptionFields) { pqAddOptionField(""); pqAddOptionField(""); }

  const voiceInbox = (document.getElementById("voice-inbox") || ghostEl());
  async function refreshVoiceInbox() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!voiceInbox || isStale()) return;
    voiceInbox.textContent = "";
    const { data, error } = await client.from("voice_recordings").select("id, user_id, lesson_id, storage_path, feedback, created_at").order("created_at", { ascending: false }).limit(50);
    if (isStale()) return;
    if (error) { voiceInbox.appendChild(mk("p", "exam-muted", "تعذر التحميل: " + error.message)); return; }
    const rows = data || [];
    if (!rows.length) { voiceInbox.appendChild(mk("p", "exam-muted", "مفيش تسجيلات لسه.")); return; }
    const userIds = Array.from(new Set(rows.map(function (r) { return r.user_id; })));
    const { data: profs } = await client.from("profiles").select("id, full_name").in("id", userIds);
    if (isStale()) return;
    const nameBy = {}; (profs || []).forEach(function (p) { nameBy[p.id] = p.full_name || "طالب"; });
    const lessonBy = {}; (adminLessons || []).forEach(function (l) { lessonBy[l.id] = l.title; });
    rows.sort(function (a, b) { return (a.feedback ? 1 : 0) - (b.feedback ? 1 : 0); });
    rows.forEach(function (v) {
      const card = mk("div", "exam-admin-card");
      const head = mk("div", "adm-row");
      head.append(mk("strong", "", nameBy[v.user_id] || "طالب"), mk("span", "adm-tag", lessonBy[v.lesson_id] || "درس"), mk("span", "adm-tag", v.feedback ? "تم التقييم" : "مستني تقييم"));
      card.appendChild(head);
      client.storage.from("voice-recordings").createSignedUrl(v.storage_path, 3600).then(function (sr) {
        if (!isStale() && !sr.error && sr.data) { const audio = document.createElement("audio"); audio.controls = true; audio.src = sr.data.signedUrl; audio.style.width = "100%"; card.appendChild(audio); }
      });
      const ta = mk("textarea", "exam-note-input"); ta.rows = 2; ta.maxLength = 2000;
      ta.placeholder = "اكتب تقييمك للطالب هنا";
      if (v.feedback) ta.value = v.feedback;
      card.appendChild(ta);
      const actions = mk("div", "adm-row");
      actions.appendChild(admBtn("حفظ التقييم", "", async function () {
        const text = ta.value.trim();
        if (!text) return;
        if (isStale()) return;
        const { error: ue } = await client.from("voice_recordings").update({ feedback: text, feedback_at: new Date().toISOString() }).eq("id", v.id);
        if (isStale()) return;
        if (ue) admSay("تعذر حفظ التقييم: " + ue.message, "error"); else { admSay("تم حفظ التقييم.", "success"); refreshVoiceInbox(); }
      }));
      actions.appendChild(admBtn("حذف", "del", async function () {
        if (!confirm("حذف التسجيل نهائيًا؟")) return;
        if (isStale()) return;
        await client.from("voice_recordings").delete().eq("id", v.id);
        if (isStale()) return;
        refreshVoiceInbox();
      }));
      card.appendChild(actions);
      voiceInbox.appendChild(card);
    });
  }
  const voiceRefreshBtn = (document.getElementById("voice-refresh") || ghostEl());
  if (voiceRefreshBtn) voiceRefreshBtn.addEventListener("click", refreshVoiceInbox);

  const asgForm = (document.getElementById("asg-form") || ghostEl());
  const asgList = (document.getElementById("asg-list") || ghostEl());
  const asgSubsSelect = (document.getElementById("asg-subs-select") || ghostEl());
  const asgSubs = (document.getElementById("asg-subs") || ghostEl());
  async function refreshAssignments() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!asgList || !asgSubsSelect || isStale()) return;
    const { data } = await client.from("assignments").select("id, grade, title, due_at, published").order("created_at", { ascending: false });
    if (isStale()) return;
    const rows = data || [];
    asgList.textContent = "";
    asgSubsSelect.textContent = "";
    asgSubsSelect.appendChild(new Option("عرض تسليمات واجب...", ""));
    rows.forEach(function (a) {
      asgSubsSelect.appendChild(new Option((GRADES[a.grade] || a.grade) + " — " + a.title, a.id));
      const row = mk("div", "adm-row");
      row.append(
        mk("span", "", a.title + " (" + (GRADES[a.grade] || a.grade) + ")" + (a.due_at ? " — " + new Date(a.due_at).toLocaleString("ar-EG") : "")),
        admBtn(a.published ? "إخفاء" : "نشر", "", async function () { if (isStale()) return; const { error: pe } = await client.from("assignments").update({ published: !a.published }).eq("id", a.id); if (isStale()) return; if (pe) return admSay("تعذر تغيير حالة الواجب: " + pe.message, "error"); refreshAssignments(); }),
        admBtn("حذف", "del", async function () { if (isStale() || !confirm("حذف الواجب وكل تسليماته؟")) return; const { error: de } = await client.from("assignments").delete().eq("id", a.id); if (isStale()) return; if (de) return admSay("تعذر حذف الواجب: " + de.message, "error"); refreshAssignments(); }));
      asgList.appendChild(row);
    });
    if (!rows.length) asgList.appendChild(mk("p", "exam-muted", "مفيش واجبات لسه."));
  }
  if (asgForm) asgForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid, isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const dueVal = (document.getElementById("asg-due") || ghostEl()).value;
    const { error } = await client.from("assignments").insert({
      grade: (document.getElementById("asg-grade") || ghostEl()).value,
      title: (document.getElementById("asg-title") || ghostEl()).value.trim(),
      description: (document.getElementById("asg-desc") || ghostEl()).value.trim() || null,
      due_at: dueVal ? localInputToIso(dueVal) : null,
      published: (document.getElementById("asg-published") || ghostEl()).checked,
      position: Math.floor(Date.now() / 1000)
    });
    if (isStale()) return;
    if (error) return admSay("تعذر إضافة الواجب: " + error.message, "error");
    admSay("تمت إضافة الواجب.", "success");
    asgForm.reset(); (document.getElementById("asg-published") || ghostEl()).checked = true;
    refreshAssignments();
  });
  if (asgSubsSelect) asgSubsSelect.addEventListener("change", refreshSubs);
  async function refreshSubs() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!asgSubs || isStale()) return;
    asgSubs.textContent = "";
    const aid = asgSubsSelect.value;
    if (!aid) return;
    const { data, error } = await client.from("assignment_submissions").select("id, user_id, answer_text, storage_path, score, feedback, submitted_at").eq("assignment_id", aid).order("submitted_at");
    if (isStale() || aid !== asgSubsSelect.value) return;
    if (error) { asgSubs.appendChild(mk("p", "exam-muted", "تعذر التحميل: " + error.message)); return; }
    const rows = data || [];
    if (!rows.length) { asgSubs.appendChild(mk("p", "exam-muted", "مفيش تسليمات لسه.")); return; }
    const userIds = Array.from(new Set(rows.map(function (r) { return r.user_id; })));
    const { data: profs } = await client.from("profiles").select("id, full_name").in("id", userIds);
    if (isStale() || aid !== asgSubsSelect.value) return;
    const nameBy = {}; (profs || []).forEach(function (p) { nameBy[p.id] = p.full_name || "طالب"; });
    rows.forEach(function (s) {
      const card = mk("div", "exam-admin-card");
      card.appendChild(mk("strong", "", nameBy[s.user_id] || "طالب"));
      if (s.answer_text) card.appendChild(mk("p", "", s.answer_text));
      if (s.storage_path) {
        client.storage.from("assignment-submissions").createSignedUrl(s.storage_path, 3600).then(function (sr) {
          if (!isStale() && aid === asgSubsSelect.value && !sr.error && sr.data) { const a = mk("a", "", "الملف المرفوع 📎"); a.href = sr.data.signedUrl; a.target = "_blank"; a.rel = "noopener"; card.appendChild(a); }
        });
      }
      const scoreInput = document.createElement("input"); scoreInput.type = "number"; scoreInput.min = "0"; scoreInput.max = "100"; scoreInput.placeholder = "الدرجة من 100";
      if (s.score !== null && s.score !== undefined) scoreInput.value = s.score;
      const ta = mk("textarea", "exam-note-input"); ta.rows = 2; ta.placeholder = "ملاحظات للطالب";
      if (s.feedback) ta.value = s.feedback;
      card.append(scoreInput, ta);
      card.appendChild(admBtn("حفظ الدرجة", "", async function () {
        const sc = scoreInput.value === "" ? null : Number(scoreInput.value);
        if (sc === null || !Number.isInteger(sc) || sc < 0 || sc > 100) return admSay("اكتب درجة صحيحة من 0 لـ 100.", "error");
        if (isStale() || aid !== asgSubsSelect.value) return;
        const { error: ue } = await client.from("assignment_submissions").update({ score: sc, feedback: ta.value.trim() || null, graded_at: new Date().toISOString() }).eq("id", s.id);
        if (isStale() || aid !== asgSubsSelect.value) return;
        if (ue) admSay("تعذر حفظ الدرجة: " + ue.message, "error"); else { admSay("تم حفظ الدرجة.", "success"); refreshSubs(); }
      }));
      asgSubs.appendChild(card);
    });
  }

  const lsForm = (document.getElementById("ls-form") || ghostEl());
  const lsList = (document.getElementById("ls-list") || ghostEl());
  const courseGroupForm = (document.getElementById("course-group-form") || ghostEl());
  const courseGroupCourse = (document.getElementById("course-group-course") || ghostEl());
  const courseGroupAdminList = (document.getElementById("course-groups-admin-list") || ghostEl());
  const courseGroupAdminMessage = (document.getElementById("course-groups-admin-message") || ghostEl());
  async function refreshLiveAdmin() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!lsList || isStale()) return;
    const { data } = await client.from("live_sessions").select("id, grade, title, starts_at, duration_minutes, capacity, published").order("starts_at", { ascending: false }).limit(20);
    if (isStale()) return;
    const rows = data || [];
    lsList.textContent = "";
    for (const s of rows) {
      const { data: seats } = await client.rpc("live_session_seats", { p_session_id: s.id });
      if (isStale()) return;
      const row = mk("div", "adm-row");
      row.append(
        mk("span", "", s.title + " (" + (GRADES[s.grade] || s.grade) + ") — " + new Date(s.starts_at).toLocaleString("ar-EG") + " — محجوز: " + (seats === null || seats === undefined ? "?" : seats) + (s.capacity ? " / " + s.capacity : "")),
        admBtn("تسجيل الحضور", "", async function () { await openLiveAttendance(s, row); }),
        admBtn(s.published ? "إخفاء" : "نشر", "", async function () { if (isStale()) return; const { error: pe } = await client.from("live_sessions").update({ published: !s.published }).eq("id", s.id); if (isStale()) return; if (pe) return admSay("تعذر تغيير حالة الحصة: " + pe.message, "error"); refreshLiveAdmin(); }),
        admBtn("حذف", "del", async function () { if (isStale() || !confirm("حذف الحصة وكل حجوزاتها؟")) return; const { error: de } = await client.from("live_sessions").delete().eq("id", s.id); if (isStale()) return; if (de) return admSay("تعذر حذف الحصة: " + de.message, "error"); refreshLiveAdmin(); }));
      lsList.appendChild(row);
    }
    if (!rows.length) lsList.appendChild(mk("p", "exam-muted", "مفيش حصص لسه."));
  }
  async function openLiveAttendance(session, row) {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (isStale()) return;
    const existing = row.querySelector(".live-attendance-editor");
    if (existing) { existing.remove(); return; }
    const panel = mk("div", "live-attendance-editor");
    panel.style.cssText = "flex-basis:100%;width:100%;padding:12px;margin-top:8px;border:1px solid var(--line);border-radius:12px";
    panel.setAttribute("aria-live", "polite");
    panel.appendChild(mk("p", "exam-muted", "جارٍ تحميل قائمة " + (GRADES[session.grade] || session.grade) + "..."));
    row.appendChild(panel);
    const [studentResult, attendanceResult] = await Promise.all([
      client.from("profiles").select("id, full_name").eq("grade", session.grade).order("full_name").limit(500),
      client.from("live_attendance").select("user_id, status").eq("session_id", session.id).limit(1000)
    ]);
    if (isStale() || !panel.isConnected) return;
    if (studentResult.error || attendanceResult.error) {
      panel.textContent = "تعذر تحميل الحضور: " + ((studentResult.error || attendanceResult.error).message || "خطأ في الصلاحيات");
      return;
    }
    const students = studentResult.data || [];
    const statuses = {};
    (attendanceResult.data || []).forEach(function (a) { statuses[a.user_id] = a.status; });
    panel.textContent = "";
    panel.appendChild(mk("strong", "", "حضور: " + session.title));
    panel.appendChild(mk("p", "exam-muted", "اختر حالة كل طالب ثم احفظ. البيانات لا تُسجّل إلا بعد الضغط على حفظ."));
    if (!students.length) { panel.appendChild(mk("p", "exam-muted", "لا يوجد طلاب مسجلون في هذا الصف.")); return; }
    students.forEach(function (student) {
      const line = mk("div", "live-attendance-student");
      line.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 0;border-bottom:1px solid var(--line)";
      line.appendChild(mk("span", "", student.full_name || "طالب"));
      const select = document.createElement("select");
      select.setAttribute("aria-label", "حالة الحضور — " + (student.full_name || "طالب"));
      select.append(new Option("لم يُسجل", ""), new Option("حاضر", "present"), new Option("غائب", "absent"), new Option("بعذر", "excused"));
      select.value = statuses[student.id] || "";
      line.appendChild(select);
      const save = admBtn("حفظ", "", async function () {
        if (isStale() || !panel.isConnected) return;
        save.disabled = true;
        let result;
        if (!select.value) result = await client.from("live_attendance").delete().eq("session_id", session.id).eq("user_id", student.id);
        else result = await client.from("live_attendance").upsert({ session_id: session.id, user_id: student.id, status: select.value, updated_at: new Date().toISOString(), recorded_by: teacherDashUserId }, { onConflict: "session_id,user_id" });
        if (isStale() || !panel.isConnected) return;
        save.disabled = false;
        if (result.error) alert("تعذر حفظ الحضور: " + result.error.message);
        else save.textContent = "تم ✓";
      });
      line.appendChild(save);
      panel.appendChild(line);
    });
  }
  if (lsForm) lsForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid, isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const startsAt = (document.getElementById("ls-starts") || ghostEl()).value;
    if (!startsAt || !localInputToIso(startsAt)) return admSay("حدد ميعاد الحصة.", "error");
    const { error } = await client.from("live_sessions").insert({
      grade: (document.getElementById("ls-grade") || ghostEl()).value,
      title: (document.getElementById("ls-title-input") || ghostEl()).value.trim(),
      description: (document.getElementById("ls-desc") || ghostEl()).value.trim() || null,
      starts_at: localInputToIso(startsAt),
      duration_minutes: Number((document.getElementById("ls-duration") || ghostEl()).value || 60),
      meeting_url: (document.getElementById("ls-url") || ghostEl()).value.trim() || null,
      capacity: (document.getElementById("ls-capacity") || ghostEl()).value ? Number((document.getElementById("ls-capacity") || ghostEl()).value) : null,
      published: (document.getElementById("ls-published") || ghostEl()).checked
    });
    if (isStale()) return;
    if (error) return admSay("تعذر إضافة الحصة: " + error.message, "error");
    admSay("تمت إضافة الحصة.", "success");
    lsForm.reset(); (document.getElementById("ls-published") || ghostEl()).checked = true;
    refreshLiveAdmin();
  });

  async function refreshCourseGroupsAdmin() {
    const requestGeneration = profileGeneration, requestUid = activeProfileUid;
    const isStale = function () { return !isCurrentProfile(requestGeneration, requestUid); };
    if (!courseGroupAdminList || isStale()) return;
    const selectedCourse = courseGroupCourse ? courseGroupCourse.value : "";
    const { data: courses } = await client.from("courses").select("id, grade, title").order("grade").order("position");
    if (isStale()) return;
    if (courseGroupCourse) {
      courseGroupCourse.textContent = "";
      courseGroupCourse.appendChild(new Option("اختر الكورس", ""));
      (courses || []).forEach(function (c) { courseGroupCourse.appendChild(new Option(c.title + " — " + (GRADES[c.grade] || c.grade), c.id)); });
      courseGroupCourse.value = selectedCourse;
    }
    const courseNames = {};
    (courses || []).forEach(function (c) { courseNames[c.id] = c.title; });
    const { data: groups, error } = await client.from("course_groups")
      .select("id, course_id, group_name, schedule_text, capacity, published")
      .order("created_at", { ascending: false }).limit(100);
    if (isStale()) return;
    courseGroupAdminList.textContent = "";
    if (error) { courseGroupAdminList.appendChild(mk("p", "exam-muted", "تعذر تحميل المجموعات: " + error.message)); return; }
    for (const group of groups || []) {
      const { data: seats } = await client.rpc("course_group_seats", { p_group_id: group.id });
      if (isStale()) return;
      const row = mk("div", "adm-row");
      row.append(
        mk("span", "", (courseNames[group.course_id] || "كورس") + " — " + group.group_name + " — " + group.schedule_text + " — " + (seats === null || seats === undefined ? "?" : seats) + " / " + group.capacity),
        admBtn(group.published ? "إغلاق الحجز" : "فتح الحجز", "", async function () {
          if (isStale()) return;
          const { error: updateError } = await client.from("course_groups").update({ published: !group.published }).eq("id", group.id);
          if (isStale()) return;
          if (updateError && courseGroupAdminMessage) courseGroupAdminMessage.textContent = "تعذر تحديث المجموعة: " + updateError.message;
          else refreshCourseGroupsAdmin();
        }),
        admBtn("حذف المجموعة", "del", async function () {
          if (isStale() || !confirm("حذف المجموعة وكل حجوزاتها؟")) return;
          const { error: deleteError } = await client.from("course_groups").delete().eq("id", group.id);
          if (isStale()) return;
          if (deleteError && courseGroupAdminMessage) courseGroupAdminMessage.textContent = "تعذر حذف المجموعة: " + deleteError.message;
          else refreshCourseGroupsAdmin();
        })
      );
      courseGroupAdminList.appendChild(row);
    }
    if (!(groups || []).length) courseGroupAdminList.appendChild(mk("p", "exam-muted", "لا توجد مجموعات كورسات حتى الآن."));
  }

  if (courseGroupForm) courseGroupForm.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid, isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const courseId = courseGroupCourse.value;
    const groupName = (document.getElementById("course-group-name") || ghostEl()).value.trim();
    const scheduleText = (document.getElementById("course-group-schedule") || ghostEl()).value.trim();
    const capacity = Number((document.getElementById("course-group-capacity") || ghostEl()).value);
    const published = (document.getElementById("course-group-published") || ghostEl()).checked;
    if (!courseId || !groupName || !scheduleText || !Number.isInteger(capacity) || capacity < 1 || capacity > 5000) {
      if (courseGroupAdminMessage) courseGroupAdminMessage.textContent = "أكمل بيانات المجموعة وحدد سعة صحيحة.";
      return;
    }
    if (isStale()) return;
    const { error } = await client.from("course_groups").insert({
      course_id: courseId, group_name: groupName, schedule_text: scheduleText, capacity: capacity, published: published
    });
    if (isStale()) return;
    if (error) {
      if (courseGroupAdminMessage) courseGroupAdminMessage.textContent = "تعذر إنشاء المجموعة: " + error.message;
      return;
    }
    courseGroupForm.reset();
    (document.getElementById("course-group-published") || ghostEl()).checked = true;
    if (courseGroupAdminMessage) courseGroupAdminMessage.textContent = "تم إنشاء المجموعة.";
    refreshCourseGroupsAdmin();
  });

  function refreshAdvancedAdmin(can) {
    can = can || function () { return true; };
    if (can("exams")) refreshPqList();
    if (can("homework")) { refreshVoiceInbox(); refreshAssignments(); }
    if (can("lessons")) { refreshLiveAdmin(); refreshCourseGroupsAdmin(); }
  }

  async function isAdminAccount(user) {
    const { data } = await client.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    return !!data;
  }

  async function loadAdmin(user, admin, perm, generation) {
    const isStale = function () { return !isCurrentProfile(generation, user && user.id); };
    if (isStale()) return;
    adminPanel.hidden = true;
    if (user && user.id) { teacherDashUserId = user.id; wrUserId = user.id; }
    if (typeof admin !== "boolean") admin = await isAdminAccount(user);
    if (isStale()) return;
    // Assistants (per-area helpers) get the panel too; the server decides what
    // each of them can actually read or change.
    // On the homepage admin-polish.js keeps #admin-panel display:none, so an
    // assistant keeps their student cards there and gets the tools panel on the
    // grade pages (course.html), where the tools button lives.
    const homePage = (location.pathname === "/" || /index\.html$/.test(location.pathname));
    const assistant = !!(perm && perm.role === "assistant") && !homePage;
    if (!admin && !assistant) return;
    if (isStale()) return;
    // اللوحة القديمة اتشالت من الصفحة، وأدواتها بقت في admin.html.
    // بنوري للمدرّس رابط يوديه على اللوحة بدل ما الصفحة تبقى فاضية بالنسبة له.
    if (!document.getElementById("admin-panel")) { showAdminPanelLink(); return; }
    adminPanel.hidden = false;
    const can = function (a) { return !perm || perm.role === "admin" || (perm.areas || []).indexOf(a) >= 0; };
    if (can("lessons")) { await refreshAdmin(); if (isStale()) return; }
    if (can("exams")) { await refreshAdminExams(); if (isStale()) return; await refreshAdminExamResults(); if (isStale()) return; }
    teacherDashUserId = user.id;
    wrUserId = user.id;
    if (can("students")) refreshTeacherDashboard();
    if (can("reports")) { loadWeeklyReportData(); refreshEngagementAdmin(); }
    if (can("lessons")) refreshWeeklyAdmin();
    refreshAdvancedAdmin(can);
    if (window.EnglirisePerm) window.EnglirisePerm.apply();
  }


  /* رابط لوحة التحكم للمدرّس على صفحات الطالب (بعد ما اللوحة القديمة اتشالت). */
  function showAdminPanelLink() {
    if (document.getElementById("admin-panel-link")) return;
    var host = myCourses || document.querySelector("main") || document.body;
    var box = document.createElement("div");
    box.id = "admin-panel-link";
    box.style.cssText = "margin:14px 0;padding:14px;border:1px solid var(--line,#dce3ea);border-radius:14px;background:var(--surface,#f6f9fb);text-align:center";
    var p = document.createElement("p");
    p.style.cssText = "margin:0 0 10px;font-size:.95rem";
    p.textContent = "أدوات المدرّس بقت في لوحة التحكم — من هنا.";
    var a = document.createElement("a");
    a.className = "btn";
    a.href = "admin.html";
    a.textContent = "افتح لوحة التحكم";
    box.appendChild(p); box.appendChild(a);
    // بعد قائمة الكورسات، مش جواها (عشان شبكة الكروت تفضل زي ما هي)
    if (host === document.body) host.appendChild(box);
    else host.parentNode.insertBefore(box, host.nextSibling);
  }

  var courseFormEl = (document.getElementById("course-form") || ghostEl());
  if (courseFormEl) courseFormEl.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid, isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const f = e.target, v = new FormData(f);
    admSay("جارٍ الحفظ...");
    const skillVal = String(v.get("skill") || "");
    if (v.get("grade") === "skills" && !skillVal) return admSay("اختار المهارة لكورس المهارات.", "error");
    const { error } = await client.from("courses").insert({
      grade: v.get("grade"), skill: v.get("grade") === "skills" ? skillVal : null, title: String(v.get("title")).trim(), description: String(v.get("description") || "").trim(),
      published: f.elements.published.checked, position: Math.floor(Date.now() / 1000)
    });
    if (isStale()) return;
    if (error) return admSay("تعذر الحفظ: " + error.message, "error");
    f.reset(); f.elements.published.checked = true; admSay("تمت إضافة الكورس.", "success"); afterChange();
  });

  var lessonFormEl = (document.getElementById("lesson-form") || ghostEl());
  if (lessonFormEl) lessonFormEl.addEventListener("submit", async function (e) {
    e.preventDefault();
    const generation = profileGeneration, userId = activeProfileUid, isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const f = e.target, v = new FormData(f);
    const vurl = String(v.get("youtube_url") || "").trim();
    if (vurl && !youtubeId(vurl)) return admSay("رابط يوتيوب غير صحيح.", "error");
    if (f.elements.is_free.checked && !f.elements.published.checked) return admSay("الدرس المجاني لازم يكون منشور عشان يظهر للزوار.", "error");
    admSay("جارٍ الحفظ...");
    const { error } = await client.from("lessons").insert({
      course_id: v.get("course_id"), title: String(v.get("title")).trim(), youtube_url: vurl,
      description: String(v.get("description") || "").trim() || null, is_free: f.elements.is_free.checked,
      unit: v.get("unit") ? Number(v.get("unit")) : null,
      published: f.elements.published.checked, position: Math.floor(Date.now() / 1000)
    });
    if (isStale()) return;
    if (error) return admSay("تعذر الحفظ: " + error.message, "error");
    const keep = f.elements.course_id.value, keepUnit = f.elements.unit.value;
    f.reset(); f.elements.published.checked = true; f.elements.course_id.value = keep; f.elements.unit.value = keepUnit;
    admSay("تمت إضافة الدرس.", "success"); afterChange();
  });

  async function loadProfile(user) {
    if (signingOut || !user || !user.id) return;
    const generation = ++profileGeneration;
    activeProfileUid = user.id;
    const isStale = function () { return !isCurrentProfile(generation, user.id); };
    const adminPromise = withTimeout(isAdminAccount(user), "انتهت مهلة تحميل صلاحيات الحساب.", 12000).catch(function () { return false; });
    let profileResult = await withTimeout(
      client.from("profiles").select("full_name, grade, approved").eq("id", user.id).single(),
      "انتهت مهلة تحميل الملف الشخصي.", 12000
    );
    let { data, error } = profileResult;
    if (error) {
      await new Promise(function (r) { setTimeout(r, 900); });
      profileResult = await withTimeout(
        client.from("profiles").select("full_name, grade, approved").eq("id", user.id).single(),
        "انتهت مهلة إعادة تحميل الملف الشخصي.", 12000
      );
      ({ data, error } = profileResult);
    }

    if (isStale()) return;
    if (error) {
      say("تم تسجيل الدخول، لكن تعذر تحميل الملف الشخصي. تأكد من تطبيق ملف إعداد قاعدة البيانات.", "error");
      return;
    }

    const admin = await adminPromise;
    if (isStale()) return;
    if (user.user_metadata && (user.user_metadata.student_type || user.user_metadata.parent_phone)) {
      client.rpc("apply_signup_extras").then(function () {}, function () {});
    }
    const perm = window.EnglirisePerm ? await withTimeout(window.EnglirisePerm.load(user), "انتهت مهلة تحميل صلاحيات المنصة.", 12000) : null;
    if (isStale()) return;
    setDailyReminderAccount(user.id);
    examNotificationUserId = user.id;
    if (examNotificationToggle) {
      let opted=false; try { opted=localStorage.getItem("exam-open-notifications:"+user.id)==="on"; } catch(e) {}
      examNotificationToggle.checked=Boolean(opted && "Notification" in window && Notification.permission==="granted");
      examNotificationToggle.onchange=async function(){
        if(!this.checked){try{localStorage.setItem("exam-open-notifications:"+user.id,"off");}catch(e){} return;}
        if(!("Notification" in window)){this.checked=false; if(examNotificationNote)examNotificationNote.textContent=t("المتصفح لا يدعم الإشعارات.","This browser does not support notifications.");return;}
        const permission=Notification.permission==="granted"?"granted":await Notification.requestPermission();
        if(permission!=="granted"){this.checked=false;return;}
        try{localStorage.setItem("exam-open-notifications:"+user.id,"on");}catch(e){}
      };
    }
    loginForm.hidden = true;
    signupForm.hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    dashboard.hidden = false;
    const name = data.full_name || userPhone(user);
    document.getElementById("student-welcome").textContent = "أهلًا، " + name;
    const grades = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
    document.getElementById("student-details").textContent =
      "الموبايل: " + userPhone(user) + (!admin && data.grade ? " — الصف: " + (grades[data.grade] || data.grade) : "");
    say("تم تسجيل الدخول بنجاح.", "success");
    (function () {
      let go = document.getElementById("student-go-course");
      if (!go) {
        go = document.createElement("a");
        go.id = "student-go-course"; go.className = "btn";
        go.style.cssText = "display:inline-block;margin-top:12px;text-align:center";
        go.appendChild(document.createElement("span"));
        const holder = dashboard.firstElementChild || dashboard;
        holder.appendChild(go);
      }
      const hasGrade = !admin && data.grade;
      go.href = "course.html" + (hasGrade ? "?grade=" + encodeURIComponent(data.grade) : "");
      go.firstChild.textContent = hasGrade
        ? t("كمّل مذاكرتك: دروس وامتحانات " + (grades[data.grade] || ""), "Continue studying: lessons and exams")
        : t("افتح صفحة الكورسات", "Open the courses page");
    })();
    if (!admin && data.approved === false) {
      let w = document.getElementById("approval-wait");
      if (!w) {
        w = document.createElement("div"); w.id = "approval-wait"; w.className = "msg";
        w.style.cssText = "margin-top:14px;padding:14px;border-radius:12px;border:1px solid #f0ad4e";
        w.textContent = "حسابك اتسجّل وفي انتظار موافقة الأستاذ. أول ما يفعّله هتقدر تفتح الدروس والامتحانات. لو اتأخر كلّم أ/ كريم على واتساب أو تليجرام.";
        (dashboard.firstElementChild || dashboard).appendChild(w);
      }
      const go = document.getElementById("student-go-course"); if (go) { go.hidden = true; go.style.display = "none"; }
      return;
    }
    await loadCourses(generation, user.id);
    if (isStale()) return;
    loadStudentWeeklyPlan(data.grade, generation, user.id);
    loadStudentExams(data.grade, generation, user.id);
    loadPlacementCard(admin, generation, user.id);
    loadDailyChallenge(data.grade, generation, user.id);
    loadClassBoard(admin, generation, user.id);
    loadStudentAssignments(admin, generation, user.id);
    loadLiveSessions(admin, generation, user.id);
    loadStudentCourseGroups(admin, generation, user.id);
    loadAdmin(user, admin, perm, generation);
    if (admin) setupApprovalAdmin(generation, user.id);
  }

  // Item 17: optional admin approval for new signups (default OFF). Enforced in the database.
  let approvalSetupToken = 0;
  async function setupApprovalAdmin(generation, userId) {
    const isCurrent = function () { return isCurrentProfile(generation, userId); };
    if (!adminPanel || !isCurrent()) return;
    const setupToken = ++approvalSetupToken;
    const previous = document.getElementById("approval-card");
    if (previous) previous.remove();
    const card = document.createElement("div");
    card.id = "approval-card"; card.className = "msg";
    card.style.cssText = "margin:12px 0;padding:14px;border-radius:12px";
    const h = document.createElement("strong"); h.textContent = "موافقة الأدمن على الحسابات الجديدة";
    const lab = document.createElement("label"); lab.style.cssText = "display:flex;gap:8px;align-items:center;margin:8px 0";
    const cb = document.createElement("input"); cb.type = "checkbox"; cb.id = "approval-toggle";
    const sp = document.createElement("span"); sp.textContent = "شغّل الموافقة (الطالب الجديد يستنى تفعيلك قبل ما يفتح الدروس)";
    lab.appendChild(cb); lab.appendChild(sp);
    const note = document.createElement("p"); note.className = "sub"; note.style.margin = "4px 0";
    note.textContent = "الحسابات الموجودة دلوقتي كلها مفعّلة. التسجيل يفضل مفتوح، بس الحساب الجديد يستنى لو شغلت الخيار.";
    const list = document.createElement("div"); list.id = "approval-pending";
    card.appendChild(h); card.appendChild(lab); card.appendChild(note); card.appendChild(list);
    adminPanel.insertBefore(card, adminPanel.firstChild);
    const isSetupCurrent = function () {
      return isCurrent() && setupToken === approvalSetupToken && card.isConnected;
    };
    const cur = await client.from("app_settings").select("value").eq("key", "require_approval").maybeSingle();
    if (!isSetupCurrent()) return;
    if (cur.error) {
      note.textContent = "تعذر تحميل إعداد الموافقة: " + cur.error.message;
      cb.disabled = true;
    } else {
      cb.checked = !!(cur.data && (cur.data.value === true || cur.data.value === "true"));
    }
    cb.addEventListener("change", async function () {
      if (!isSetupCurrent()) return;
      const desired = cb.checked;
      cb.disabled = true;
      const r = await client.from("app_settings").upsert({ key: "require_approval", value: desired, updated_at: new Date().toISOString() });
      if (!isSetupCurrent()) return;
      cb.disabled = false;
      if (r.error) {
        cb.checked = !desired;
        note.textContent = "تعذر الحفظ: " + r.error.message;
      } else {
        note.textContent = desired ? "اشتغلت: أي حساب جديد هيستنى موافقتك." : "اتقفلت: أي حساب جديد بيدخل على طول.";
      }
    });
    let pendingLoadToken = 0;
    async function loadPending() {
      const token = ++pendingLoadToken;
      if (!isSetupCurrent()) return;
      list.textContent = "جارٍ تحميل طلبات الموافقة...";
      const r = await client.from("profiles").select("id, full_name, grade, created_at").eq("approved", false).order("created_at");
      if (!isSetupCurrent() || token !== pendingLoadToken) return;
      list.textContent = "";
      if (r.error) {
        list.textContent = "تعذر تحميل طلبات الموافقة: " + r.error.message;
        return;
      }
      if (!r.data || !r.data.length) {
        list.textContent = "لا توجد حسابات في انتظار الموافقة.";
        return;
      }
      const t = document.createElement("p"); t.textContent = "في انتظار الموافقة (" + r.data.length + "):"; list.appendChild(t);
      r.data.forEach(function (row) {
        const line = document.createElement("div"); line.style.cssText = "display:flex;gap:8px;align-items:center;margin:4px 0";
        const nm = document.createElement("span"); nm.textContent = (row.full_name || "بدون اسم") + " . " + (row.grade || "");
        const b = document.createElement("button"); b.type = "button"; b.className = "ctab"; b.textContent = "قبول";
        b.addEventListener("click", async function () {
          if (!isSetupCurrent()) return;
          b.disabled = true;
          const u = await client.from("profiles").update({ approved: true }).eq("id", row.id);
          if (!isSetupCurrent()) return;
          if (u.error) {
            b.disabled = false;
            note.textContent = "تعذر القبول: " + u.error.message;
          } else {
            note.textContent = "تم تفعيل الحساب.";
            await loadPending();
          }
        });
        line.appendChild(nm); line.appendChild(b); list.appendChild(line);
      });
    }
    loadPending();
  }

  function showRecovery() {
    loginForm.hidden = true;
    signupForm.hidden = true;
    dashboard.hidden = true;
    document.querySelector(".auth-tabs").hidden = true;
    recoveryForm.hidden = false;
    say("اكتب كلمة المرور الجديدة.");
  }

  /* امسح جلسة المتصفح بنفسنا: signOut ممكن يعلّق على قفل المتصفح، وساعتها
     الجلسة القديمة تفضل في الستور وتعارض أي دخول جديد بحساب تاني. */
  function clearStoredSession() {
    try {
      const store = window.localStorage;
      const dead = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.indexOf("sb-") === 0 && k.indexOf("-auth-token") > -1) dead.push(k);
      }
      dead.forEach(function (k) { store.removeItem(k); });
    } catch (e) {}
  }

  /* ارسم الداشبورد من الجلسة المتخزنة على طول، قبل أي نداء شبكة. */
  function paintStoredSession(user) {
    if (!user) return;
    if (authTabs) authTabs.hidden = true;
    loginForm.hidden = true;
    signupForm.hidden = true;
    dashboard.hidden = false;
    const name = (user.user_metadata && user.user_metadata.full_name) || userPhone(user);
    const w = document.getElementById("student-welcome");
    if (w) w.textContent = "أهلًا، " + name;
    const d = document.getElementById("student-details");
    if (d) d.textContent = "الموبايل: " + userPhone(user);
    say("");
  }
  async function refreshSession() {
    const generation = profileGeneration;
    /* الجلسة المتخزنة أولاً: getSession() ممكن يعلّق (قفل المتصفح/شبكة واقفة)
       وكان بيخلي الصفحة واقفة على «جارٍ استعادة جلسة الدخول» وما بترجعش. */
    const stored = window.engStoredSession ? window.engStoredSession() : null;
    const fresh = stored && (!stored.expires_at || stored.expires_at * 1000 > Date.now() + 60000) ? stored : null;
    if (fresh) {
      if (isRecovery) return showRecovery();
      paintStoredSession(fresh.user);
      try { await loadProfile(fresh.user); } catch (e) {}
      return;
    }
    try {
      const { data, error } = await withTimeout(client.auth.getSession(), "انتهت مهلة استعادة جلسة الدخول.", 8000);
      if (signingOut || generation !== profileGeneration) return;
      if (error) throw error;
      if (!data.session) {
        if (authTabs) authTabs.hidden = false;
        showTab("login");
        return;
      }
      if (isRecovery) return showRecovery();
      await loadProfile(data.session.user);
    } catch (error) {
      if (signingOut || generation !== profileGeneration) return;
      /* فشل التحقق ما يعنيش إن مفيش جلسة: لو فيه واحدة متخزنة، افتح الصفحة
         بيها وكمل التحقق في الخلفية بدل ما نرميه على شاشة الدخول. */
      if (stored && stored.user) {
        paintStoredSession(stored.user);
        try { await loadProfile(stored.user); } catch (e) {}
        return;
      }
      if (authTabs) authTabs.hidden = false;
      showTab("login");
      say("تعذر استعادة جلسة الدخول الآن. جرّب تحديث الصفحة.", "error");
    }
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
    /* The box is slow: on a busy minute the auth call can take 20s. Show that we
       are still working instead of failing at 12s, and only give up at 45s.
       A temporary failure (gateway 5xx, socket died, the database saying it could
       not answer) is retried twice with a pause: it is usually the box, not the
       password. A wrong password or an unknown number is the server answering, so
       that is never retried. */
    const slowNotice = setTimeout(function () {
      say("السيرفر بطيء دلوقتي… لسه بنحاول، استنى شوية.", "");
    }, 10000);
    /* A stale session from another account makes the new sign-in fight it. */
    const staleSession = window.engStoredSession ? window.engStoredSession() : null;
    if (staleSession && staleSession.user && String(staleSession.user.email || "") !== id.email) clearStoredSession();
    function temporary(e) {
      if (!e) return false;
      const m = String(e.message || "") + " " + String(e.status || "");
      if (/invalid login credentials|already registered|not confirmed|password should be|rate limit/i.test(m)) return false;
      return true;
    }
    let signIn = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        signIn = await withTimeout(client.auth.signInWithPassword({
          email: id.email,
          password: String(form.get("password"))
        }), "auth_timeout", 45000);
      } catch (e) {
        signIn = null;
        if (attempt === 1) break;
        say("السيرفر مشغول… بنحاول تاني.", "");
        await new Promise(function (r) { setTimeout(r, 800); });
        continue;
      }
      if (signIn && signIn.error && temporary(signIn.error) && attempt < 1) {
        say("السيرفر مشغول… بنحاول تاني.", "");
        await new Promise(function (r) { setTimeout(r, 800); });
        signIn = null;
        continue;
      }
      break;
    }
    clearTimeout(slowNotice);
    if (!signIn) {
      say("السيرفر مش بيرد دلوقتي. جرّب تاني بعد شوية.", "error");
      return;
    }
    const { data, error } = signIn;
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
    const stype = String(form.get("student_type") || "");
    const parentRaw = String(form.get("parent_phone") || "").trim();
    let parentId = null;
    if (parentRaw) {
      parentId = phoneToEmail(parentRaw);
      if (!parentId) return say("رقم ولي الأمر مش مظبوط (11 رقم يبدأ بـ 01). سيبه فاضي لو مش عايز تكتبه.", "error");
      if (parentId.phone === id.phone) return say("رقم ولي الأمر لازم يكون غير رقم موبايلك.", "error");
    }
    const { data, error } = await client.auth.signUp({
      email: id.email,
      password: password,
      options: {
        data: { full_name: fullName, grade: grade, phone: id.phone, student_type: (stype === "center" || stype === "online") ? stype : undefined, parent_phone: parentId ? parentId.phone : undefined }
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

  document.getElementById("forgot-password")?.addEventListener("click", function () {
    say("لو نسيت كلمة المرور، كلّم الأستاذ على تليجرام أو واتساب وهيغيّرها لك.", "success");
  });

  signoutButton.addEventListener("click", async function () {
    if (signingOut) return;
    // Invalidate every in-flight profile/session load before awaiting the network.
    // Otherwise the initial getSession() can finish late and repaint the old account.
    signingOut = true;
    profileGeneration++;
    activeProfileUid = null;
    signoutButton.disabled = true;
    setDailyReminderAccount(null);
    if (window.__liveCdTimer) { window.clearInterval(window.__liveCdTimer); window.__liveCdTimer = null; }
    dashboard.hidden = true;
    myCourses.hidden = true; adminPanel.hidden = true;
    if (window.EnglirisePerm) window.EnglirisePerm.reset();
    weeklyPlan.hidden = true; weeklyPlanEntries = []; weeklyPlanList.textContent = "";
    recoveryForm.hidden = true;
    document.querySelector(".auth-tabs").hidden = false;
    showTab("login");
    say("جارٍ تسجيل الخروج...");
    try {
      // Local scope clears this browser session immediately without signing out
      // the same account on the user's other devices. It can still hang on a
      // wedged auth lock, and a sign-out that never finishes leaves the old
      // session in storage, so the next sign-in fights it. Cap it, and clear the
      // stored session ourselves either way.
      const { error } = await withTimeout(client.auth.signOut({ scope: "local" }), "signout_timeout", 5000);
      if (error) {
        say("تم الخروج من هذا الجهاز، لكن تعذر تأكيد إلغاء الجلسة على الخادم. جرّب تسجيل الخروج مرة أخرى عند توفر الاتصال.", "error");
      } else {
        say("تم تسجيل الخروج.", "success");
      }
    } catch (error) {
      say("تم الخروج من هذا الجهاز، لكن تعذر تأكيد إلغاء الجلسة على الخادم. جرّب تسجيل الخروج مرة أخرى عند توفر الاتصال.", "error");
    } finally {
      clearStoredSession();
      signingOut = false;
      signoutButton.disabled = false;
    }
  });

  client.auth.onAuthStateChange(function (event, session) {
    if (event === "PASSWORD_RECOVERY") showRecovery();
    if (event === "SIGNED_OUT") {
      profileGeneration++;
      activeProfileUid = null;
      setDailyReminderAccount(null);
      if (window.__liveCdTimer) { window.clearInterval(window.__liveCdTimer); window.__liveCdTimer = null; }
      myCourses.hidden = true; adminPanel.hidden = true;
      if (window.EnglirisePerm) window.EnglirisePerm.reset();
      weeklyPlan.hidden = true; weeklyPlanEntries = []; weeklyPlanList.textContent = "";
      recoveryForm.hidden = true;
      dashboard.hidden = true;
      document.querySelector(".auth-tabs").hidden = false;
      showTab("login");
    }
  });

  refreshSession();
})();
