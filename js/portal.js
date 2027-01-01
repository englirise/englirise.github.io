(function () {
  /* عناصر اللوحة القديمة اتشالت من الصفحة؛ أي إشارة ليها بترجع عنصر وهمي مش في الصفحة
     عشان كود اللوحة القديمة يفضل يشتغل من غير أخطاء، من غير ما يأثر على صفحة الطالب. */
  function ghostEl() { return document.createElement("form"); }

  "use strict";
  /* أرقام المؤقتات والترقيم عربي-هندي زي باقي المنصة (ar-digits بيحوّل النص
     الثابت، ودي للحاجات اللي بتتكتب كل ثانية). */
  function AN(v) { return window.arDigits ? window.arDigits(v) : String(v == null ? "" : v); }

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
    /* رسالة الخطأ كانت بتتكتب في عنصر فوق الفورم، فالطالب واقف عند خطوة 2
       مكانش يشوفها ويحس إن الزرار ميت. بنوديه عليها. */
    if (text) { try { message.scrollIntoView({ block: "nearest" }); } catch (e) {} }
    /* عنصر الرسالة موجود جوه فورم الدخول، فلما الطالب واقف على «حساب جديد» الرسالة
       كانت بتتكتب في عنصر مخفي ومحدش يشوفها (28 ديسمبر). بنكتبها في عنصر الفورم
       الظاهر كمان. */
    try {
      const su = document.getElementById("su-message");
      if (su) {
        const suVisible = !!(signupForm && !signupForm.hidden);
        su.textContent = suVisible ? (text || "") : "";
        /* الرسالة القديمة تحت الفورم كانت بتكرر نفس النص — بنخليها فاضية
           والطالب على تاب «حساب جديد». */
        if (suVisible && text) { message.textContent = ""; }
        su.className = "auth-message" + (suVisible && type ? " " + type : "");
      }
    } catch (e) {}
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
  /* رحلة جوجل: جيميل مش مربوط بحساب → بنوديه على إنشاء حساب وبياناته متعبّاة،
     وبعد ما يعمل الحساب بنربط جيميله أوتوماتيك. */
  function pendingGoogle() {
    try { var raw = sessionStorage.getItem("google_pending"); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  }
  function startGoogleSignup() {
    var g = pendingGoogle();
    var viaUrl = /[?&]google=1/.test(location.search);
    if (!g && !viaUrl) return;
    try { showTab("signup"); } catch (e) {}
    var nameInp = document.getElementById("signup-name");
    if (g && g.name && nameInp && !nameInp.value) nameInp.value = String(g.name).slice(0, 80);
    var form = document.getElementById("signup-form");
    var note = document.getElementById("google-signup-note");
    if (!note && form) {
      note = document.createElement("p");
      note.id = "google-signup-note";
      note.className = "auth-google-note";
      note.style.cssText = "margin:10px 0 0;font-size:13px;line-height:1.8;padding:10px 12px;border-radius:10px;background:rgba(18,200,220,.10)";
      form.insertBefore(note, form.firstChild);
    }
    if (note) {
      note.textContent = (g && g.email)
        ? "بنكمّل حسابك: جيميل " + g.email + " هيتحوّل لحساب جوجل مربوط بعد ما تخلّص. كمّل رقم الموبايل والصف وكلمة السر."
        : "كمّل بياناتك (رقم الموبايل + الصف + كلمة السر)، وبعدها جيميلك هيتحوّل لحساب مربوط.";
    }
  }
  setTimeout(startGoogleSignup, 900);
  window.addEventListener("load", function () { setTimeout(startGoogleSignup, 400); });
  loginTab.addEventListener("click", function () { showTab("login"); });
  signupTab.addEventListener("click", function () { showTab("signup"); });

  if (!ready || !window.supabase) {
    say("واجهة الحسابات جاهزة، لكن يلزم ربط مشروع Supabase أولًا لإتاحة التسجيل والدخول.", "error");
    return;
  }

  /* navigator.locks: supabase-js بيقفل قفل مشترك حوالين قراءة/تحديث الجلسة، ولو
     القفل ده اتعلق (تبويب اتقفل في نص التحديث) كل نداء بعد كده بيستنى للأبد —
     ده اللي بيخلي sb.from().select() يعلّق أكتر من 30 ثانية بينما fetch عادي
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
  /* الحاوية اللي حوالين كورساتي اتولدت في v372 وهي مخفية في الماركب نفسه، ومفيش
     حاجة كانت بتفتحها، فالكروت والامتحانات مكانت بتظهر خالص على صفحة الدخول. */
  const coursesHolder = document.getElementById("login-courses-holder");
  function showCourses(v) {
    myCourses.hidden = !v;
    if (coursesHolder) coursesHolder.hidden = !v;
  }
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
    /* الصفحة دي ممكن تكون مش فيها بلوك خطة الأسبوع (زي صفحة الكورس). قبل كده كان
       بيكسر هنا ويرمي استثناء في الكونسول مع كل فتحة. */
    if (!weeklyPlan || !weeklyPlanList) return;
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
        /* رسالة الطالب عربي بسيط — التفاصيل التقنية في الكونسول بس. */
        say("تعذر حفظ التقدّم دلوقتي — جرّب تاني بعد لحظة.", "error");
        try { console.error(error); } catch (e) {}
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
    /* الدرس بيفتح صفحة لوحده (قرار كريم ٣٠ ديسمبر) — مفيش تشغيل جوّه الكارت */
    if (lessonId) { location.href = "course.html?l=" + encodeURIComponent(lessonId); return; }
    if (typeof window.__openLesson === "function") { window.__openLesson(lessonId); return; }
    if (!id) {
      // The link comes from the server only when the lesson is open for this student;
      // a locked lesson sends him to the lesson page, which explains and offers the ask.
      client.rpc("lesson_video", { p_lesson: lessonId }).then(function (r) {
        const yid = youtubeId((!r.error && r.data) || "");
        if (!yid) { location.href = "course.html?l=" + lessonId; return; }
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
    if (error) { showCourses(false); adminPanel.hidden = true; return; }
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
      p.textContent = "مفيش كورسات منشورة لصفك. هتظهر هنا أول ما تتضاف.";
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
    showCourses(true);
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

  /* ستايلات شاشة الامتحان: سؤال واحد في الشاشة، شريط تنقّل بالأرقام، ومراجعة
     بالألوان بعد التسليم. مكتوبة هنا في JS عن قصد — ملفات CSS مش بنلمسها. */
  function ensureExamStyles() {
    if (document.getElementById("exam-ui-styles")) return;
    const st = document.createElement("style");
    st.id = "exam-ui-styles";
    st.textContent = [
      ".exam-form.exam-q1 .exam-question{display:none}",
      ".exam-form.exam-q1 .exam-question.cur{display:block}",
      ".exam-form.exam-q1.review .exam-question{display:block}",
      ".exam-qbar{position:sticky;bottom:8px;z-index:6;display:flex;flex-wrap:wrap;align-items:center;gap:8px;background:var(--panel,#fff);border:1px solid var(--edge,#dbe6ef);border-radius:14px;padding:8px 10px;margin:12px 0}",
      ".exam-qcount{font-weight:700;font-size:.9rem}",
      ".exam-qprog{flex:1 1 70px;min-width:60px;height:6px;background:rgba(127,127,127,.2);border-radius:999px;overflow:hidden}",
      ".exam-qprog i{display:block;height:100%;background:var(--cyan,#0f8a99);border-radius:999px;transition:width .2s}",
      ".exam-qnav{min-height:42px;padding:6px 14px;border:1px solid var(--edge,#dbe6ef);border-radius:11px;background:var(--panel,#fff);color:inherit;font:inherit;font-weight:700;cursor:pointer}",
      ".exam-qnav:disabled{opacity:.45;cursor:default}",
      ".exam-qstrip{position:sticky;top:6px;z-index:6;display:flex;flex-wrap:wrap;gap:6px;background:var(--panel,#fff);border:1px solid var(--edge,#dbe6ef);border-radius:14px;padding:8px;margin:10px 0 14px}",
      ".exam-qstrip button{min-width:38px;min-height:38px;border-radius:11px;border:1px solid var(--edge,#dbe6ef);background:var(--panel,#fff);color:inherit;font:inherit;font-weight:700;cursor:pointer;line-height:1}",
      ".exam-qstrip button.ans{background:rgba(18,200,220,.16);border-color:rgba(18,200,220,.55)}",
      ".exam-qstrip button.now{outline:2px solid var(--cyan,#0f8a99);outline-offset:1px}",
      "@media(max-width:600px){.exam-qstrip button{flex:0 0 calc(20% - 5px);min-height:44px;font-size:.95rem}}",
      ".exam-rv{display:grid;gap:12px}",
      ".exam-rv-item{border:1px solid var(--edge,#dbe6ef);border-radius:14px;padding:12px;background:var(--panel,#fff)}",
      ".exam-rv-item.ok{border-inline-start:4px solid #2f9e63}",
      ".exam-rv-item.bad{border-inline-start:4px solid #d9534f}",
      ".exam-rv-q{margin:0 0 8px;font-weight:700;line-height:1.7;display:flex;gap:6px;align-items:flex-start;flex-wrap:wrap}",
      ".exam-rv-n{flex:0 0 auto}",
      ".exam-rv-badge{margin-inline-start:auto;font-weight:800;border-radius:999px;padding:1px 9px;font-size:.9rem}",
      ".exam-rv-badge.ok{color:#1d7a4a;background:rgba(47,158,99,.14)}",
      ".exam-rv-badge.bad{color:#b23b37;background:rgba(217,83,79,.14)}",
      ".exam-rv-opt{display:flex;gap:8px;align-items:flex-start;padding:7px 10px;border:1px solid var(--edge,#dbe6ef);border-radius:11px;margin-bottom:6px;font-size:.95rem}",
      ".exam-rv-opt.correct{border-color:#2f9e63;background:rgba(47,158,99,.10)}",
      ".exam-rv-opt.wrong{border-color:#d9534f;background:rgba(217,83,79,.10)}",
      ".exam-rv-mark{flex:0 0 1.1em;font-weight:800;text-align:center}",
      ".exam-rv-opt.correct .exam-rv-mark{color:#1d7a4a}",
      ".exam-rv-opt.wrong .exam-rv-mark{color:#b23b37}",
      ".exam-rv-text{flex:1 1 auto;line-height:1.6}",
      ".exam-rv-you{flex:0 0 auto;font-size:.75rem;font-weight:700;color:#b23b37;background:rgba(217,83,79,.12);border-radius:999px;padding:1px 8px}",
      ".exam-rv-skip{margin:6px 0 0;font-size:.85rem;color:var(--muted,#5b7183)}",
      ".exam-tip{margin-top:10px;border:1px solid rgba(18,200,220,.45);border-radius:12px;padding:10px 12px;background:rgba(18,200,220,.08)}",
      ".exam-tip-h{display:block;font-size:.85rem;color:#0f8a99;margin-bottom:2px}",
      ".exam-tip-b{margin:0;font-size:.92rem;line-height:1.85}",
      ".exam-rv-sum{margin:2px 0 0;font-weight:700;font-size:.92rem}",
      ".exam-admin-explain{display:grid;gap:6px;margin-top:10px}",
      ".exam-admin-explain-label{display:grid;gap:6px;font-size:.85rem;font-weight:700;color:var(--muted,#5b7183)}",
      ".exam-admin-explain-text{width:100%;min-height:70px;padding:9px 11px;border:1px solid var(--edge,#dbe6ef);border-radius:11px;background:var(--panel,#fff);color:inherit;font:inherit;resize:vertical}"
    ].join("\n");
    document.head.appendChild(st);
  }

  async function loadStudentExams(grade, generation, userId) {
    /* نفس الحكاية: لو الصفحة مفيهاش بلوك الامتحانات، منكملش بدل ما نرمي استثناء. */
    if (!studentExams || !examPlayer || !examList) return;
    const isStale = function () { return generation !== undefined && !isCurrentProfile(generation, userId); };
    studentGrade = grade || null;
    /* الصف ممكن مايكونش وصل وقت النداء الأول (البروفايل بيتحمّل بالتوازي)،
       فالقسم كان بيفضل مقفول للأبد والطالب مش شايف امتحاناته خالص. بنحاول
       نجيبه من البروفايل قبل ما نقفل القسم. */
    if (!studentGrade && userId) {
      try {
        const pr = await client.from("profiles").select("grade").eq("id", userId).maybeSingle();
        if (pr && pr.data && pr.data.grade) studentGrade = pr.data.grade;
      } catch (e) {}
      if (isStale()) return;
    }
    studentExams.hidden = !studentGrade;
    examPlayer.hidden = true;
    if (!studentGrade) return;
    examList.textContent = "";
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الامتحانات...", "Loading exams..."));
    examList.appendChild(loading);
    /* الأدمن بيشوف امتحانات كل الصفوف مش صفه بس — حساب المدرس مش مربوط بصف. */
    const adminView = window.__engIsAdmin === true;
    let examsQuery = client.from("exams")
      .select("id, grade, title, description, position, created_at, opens_at, closes_at, duration_minutes, shuffle_questions, shuffle_options, bank_draw_count, bank_unit, pass_pct")
      .eq("published", true);
    if (!adminView) examsQuery = examsQuery.eq("grade", studentGrade);
    let { data: exams, error } = await examsQuery.order("position");
    let hiddenByUnits = 0;
    if (isStale()) return;
    examList.textContent = "";
    if (error) {
      examList.appendChild(mk("p", "exam-muted", t("تعذر تحميل الامتحانات. حاول مرة أخرى بعد قليل.", "Could not load exams. Please try again shortly.")));
      return;
    }
    /* الامتحان يظهر بس لو وحدته فيها دروس منشورة — نفس قاعدة بلوك «امتحانات صفك»
       في صفحة الكورس (v848)، كانت ناقصة هنا فالبوابة كانت بتعرض ست امتحانات
       لأولى ثانوي ووحداتها فاضية (كريم 28 ديسمبر). */
    if (!adminView && (exams || []).length) {
      try {
        const cr = await client.from("courses").select("id").eq("grade", studentGrade);
        const cids = ((cr && cr.data) || []).map(function (c) { return c.id; });
        if (cids.length) {
          const lr = await client.from("lessons").select("unit").in("course_id", cids).eq("published", true);
          const units = {};
          ((lr && lr.data) || []).forEach(function (x) { if (x.unit != null) units[x.unit] = 1; });
          /* طالب مش مشترك: قراءة الدروس بترجع فاضي (RLS)، فالقايمة كانت بتختفي
             كلها. بناخد الوحدات من public_curriculum — عناوين وأعداد بس، من غير
             أي بيانات طلاب. */
          if (!Object.keys(units).length) {
            try {
              const pc = await client.rpc("public_curriculum", { p_grade: studentGrade });
              const cu = (pc && pc.data && pc.data.units) || [];
              cu.forEach(function (u) { if (u && u.u != null) units[u.u] = 1; });
            } catch (e) {}
          }
          const beforeUnitFilter = (exams || []).length;
          exams = (exams || []).filter(function (e) { return e.bank_unit == null || units[e.bank_unit]; });
          hiddenByUnits = Math.max(0, beforeUnitFilter - exams.length);
        }
      } catch (e) {}
      if (isStale()) return;
    }
    /* امتحان من بنك الأسئلة: الرقم اللي الطالب بيشوفه لازم يكون المتاح فعلاً في بنك
       وحدته، مش bank_draw_count المكتوب في إعداد الامتحان. كان بيعرض «—» أو يوعد
       بـ15 وفي البنك 8. (كريم ٢٩ ديسمبر) */
    /* امتحان من بنك الأسئلة: الرقم اللي الطالب بيشوفه لازم يكون المتاح فعلاً في بنك
       وحدته، مش bank_draw_count المكتوب في إعداد الامتحان. بنحسبها لكل صف على حدة
       (مش لصف الطالب بس) عشان الأدمن يشوف نفس الأرقام. (كريم ٢٩ ديسمبر) */
    const bankAvailByGradeUnit = {};
    try {
      const bankGrades = {};
      (exams || []).forEach(function (e) {
        if (Number(e.bank_draw_count) > 0 && e.grade && e.bank_unit != null) bankGrades[e.grade] = 1;
      });
      const gList = Object.keys(bankGrades);
      if (gList.length) {
        const cs = await client.from("courses").select("id, grade").in("grade", gList).eq("published", true);
        const gradeOf = {};
        ((cs && cs.data) || []).forEach(function (c) { gradeOf[c.id] = c.grade; });
        const cids = Object.keys(gradeOf);
        if (cids.length) {
          const ls = await client.from("lessons").select("id, unit, course_id").in("course_id", cids).eq("published", true);
          const keyOf = {};
          ((ls && ls.data) || []).forEach(function (l) {
            if (l.unit != null && gradeOf[l.course_id]) keyOf[l.id] = gradeOf[l.course_id] + "|" + l.unit;
          });
          const lids = Object.keys(keyOf);
          if (lids.length) {
            const qq = await client.from("lesson_quiz_questions").select("lesson_id").in("lesson_id", lids);
            ((qq && qq.data) || []).forEach(function (q) {
              const k = keyOf[q.lesson_id];
              bankAvailByGradeUnit[k] = (bankAvailByGradeUnit[k] || 0) + 1;
            });
          }
        }
      }
    } catch (e) {}
    examTitleById = {};
    // نتايج الطالب ومحاولاته وعدد أسئلة كل امتحان. كلها قراءات للطالب نفسه؛
    // ولو أي واحدة فشلت الشاشة بتكمل من غير الأرقام بدل ما توقف.
    const examIds = (exams || []).map(function (e) { return e.id; });
    const resultsByExam = {}, attemptsByExam = {}, qCountByExam = {};
    if (examIds.length) {
      /* أي فشل هنا كان بيسيب القسم فاضي من غير أي رسالة (المستخدم بيشوف بلوك أبيض).
         بنمسك الخطأ ونقول للطالب حاجة واضحة بدل الفراغ. */
      let bundle = null;
      try {
        bundle = await Promise.all([
          client.from("exam_results").select("exam_id, score, total, created_at, answers").in("exam_id", examIds),
          client.from("exam_attempts").select("exam_id, started_at, expires_at").in("exam_id", examIds),
          client.rpc("exam_question_counts", { p_grade: studentGrade })
        ]);
      } catch (e) {
        try { console.error("student exams bundle failed", e); } catch (_) {}
        examList.textContent = "";
        examList.appendChild(mk("p", "exam-muted", t("تعذر تحميل الامتحانات. حاول تحدّث الصفحة.", "Could not load the exams. Please refresh the page.")));
        return;
      }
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
    /* لينك مباشر لامتحان: login.html?exam=<id> (بييجي من صفحة الكورس وصفحة الشهر
       وصفحة exam.html). بنبدأ نفس الامتحان لو موجود في قايمة الطالب — والقايمة
       والبدء الاتنين بيتحققوا من الوصول على السيرفر. */
    try {
      var wantExam = new URLSearchParams(location.search).get("exam");
      if (wantExam && !window.__examAutoStarted) {
        var target = (exams || []).filter(function (e) { return String(e.id) === String(wantExam); })[0];
        if (target) {
          window.__examAutoStarted = 1;
          try {
            var u = new URL(location.href);
            u.searchParams.delete("exam");
            history.replaceState(null, "", u.pathname + (u.search || "") + (u.hash || ""));
          } catch (e) {}
          startExam(target);
        }
      }
    } catch (e) {}
    examOpenTimers.forEach(window.clearTimeout); examOpenTimers = [];
    if (!(exams || []).length) {
      /* سياسة القراءة بتخفي امتحانات الصف كلها لو الطالب مش مشترك، فالقايمة
         بترجع فاضية. الرسالة القديمة كانت بتقول «مفيش امتحانات لصفك» وده مش
         صح — بنفرّق بين طالب من غير اشتراك وطالب عنده اشتراك ومفيش امتحان. */
      let hasMonth = false;
      try {
        const acc = await client.from("student_month_access").select("month_no").gt("expires_at", new Date().toISOString()).limit(1);
        hasMonth = !!(acc && acc.data && acc.data.length);
      } catch (e) { hasMonth = false; }
      if (isStale()) return;
      if (hasMonth) {
        examList.appendChild(mk("p", "exam-muted", t("مفيش امتحانات متاحة لصفك دلوقتي.", "No exams are available for your grade yet.")));
        if (hiddenByUnits > 0) {
          examList.appendChild(mk("p", "exam-muted", t(
            "فيه " + AN(hiddenByUnits) + " امتحان على صفك بس وحداتهم لسه دروسها ما نزلتش — هتظهر أول ما الدروس تنزل.",
            hiddenByUnits + " exams are for units whose lessons are not published yet — they appear once the lessons do."
          )));
        }
      } else {
        examList.appendChild(mk("p", "exam-muted", t("امتحانات صفك بتفتح مع الاشتراك. فعّل الشهر الأول من صفحة كورساتك، والامتحانات هتظهر هنا على طول.", "Your grade exams open with an active month. Activate the first month from your courses page and they will show up here.")));
        const go = mk("a", "btn", t("افتح كورساتي", "Open my courses"));
        go.href = "index.html#courses";
        go.style.display = "inline-block";
        go.style.marginTop = "8px";
        examList.appendChild(go);
      }
      return;
    }
    const tableWrap = mk("div", "exam-tablewrap");
    const table = mk("table", "exam-table");
    const thead = mk("thead");
    const hr = mk("tr");
    /* «النجاح من» مش عمود: رقم ثابت بيتكرر في كل صف وبيتلغبط مع النتيجة.
       بنكتبه مرة واحدة تحت اسم الامتحان. */
    [t("الامتحان", "Exam"), t("تاريخ الإضافة", "Added"), t("الوقت المستغرق", "Time spent"), t("عدد الأسئلة", "Questions"), t("النتيجة", "Result"), t("الحالة", "Status")].forEach(function (h) { hr.appendChild(mk("th", "", h)); });
    thead.appendChild(hr); table.appendChild(thead);
    const tbody = mk("tbody"); table.appendChild(tbody); tableWrap.appendChild(table);
    /* امتحانات وحدات لسه دروسها ما نزلتش مش بتظهر (قاعدة ٢٨ ديسمبر). من غير
       سطر توضيحي الطالب بيفتكر إن دي كل امتحاناته. */
    if (hiddenByUnits > 0) {
      const hiddenNote = mk("p", "exam-muted", t(
        "فيه " + AN(hiddenByUnits) + " امتحان تاني لوحدات لسه دروسها ما نزلتش — هيظهروا أول ما الدروس تنزل.",
        hiddenByUnits + " more exam(s) are for units whose lessons are not published yet — they appear once the lessons do."
      ));
      hiddenNote.style.marginTop = "10px";
      examList.appendChild(hiddenNote);
    }
    examList.appendChild(tableWrap);
    (exams || []).forEach(function (exam) {
      examTitleById[exam.id] = exam.title;
      const results = resultsByExam[exam.id] || [];
      const attempt = attemptsByExam[exam.id] || null;
      const pctOf = function (r) { return r && r.total ? Math.round((r.score / r.total) * 100) : 0; };
      const bestPct = results.length ? Math.max.apply(null, results.map(pctOf)) : null;
      const isBankRow = Number(exam.bank_draw_count) > 0;
      const bankAvail = isBankRow ? (bankAvailByGradeUnit[(exam.grade || '') + '|' + exam.bank_unit] || 0) : 0;
      const qCount = isBankRow
        ? (bankAvail ? Math.min(Number(exam.bank_draw_count), bankAvail) : 0)
        : (qCountByExam[exam.id] || 0);
      const done = results[0] || null;
      const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG-u-nu-latn";
      const opensMs = exam.opens_at ? new Date(exam.opens_at).getTime() : 0;
      const closesMs = exam.closes_at ? new Date(exam.closes_at).getTime() : 0;
      const isUpcoming = opensMs > Date.now();
      const expiresMs = attempt && attempt.expires_at ? new Date(attempt.expires_at).getTime() : 0;
      const attemptExpired = !!(attempt && expiresMs && Date.now() > expiresMs + 30000);
      const inProgress = !!(attempt && !done && !attemptExpired);

      const fmtDur = function (secs) {
        if (secs === null || secs === undefined || isNaN(secs)) return "—";
        const m = Math.floor(secs / 60), s2 = Math.floor(secs % 60);
        return m + t(" د", "m ") + (s2 < 10 ? "0" : "") + s2 + t(" ث", "s");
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
      /* الرقم اللي كان بيظهر لوحده جنب الاسم على الموبايل هو تاريخ إضافة الامتحان — بنوضّحه. */
      if (exam.created_at) {
        const sub = mk("small", "exam-name-sub", t("النجاح من " + Number(exam.pass_pct || 50) + "٪", "Pass mark " + Number(exam.pass_pct || 50) + "%"));
        sub.style.display = "block";
        sub.style.color = "var(--muted, #8FA3B8)";
        sub.style.fontSize = ".72rem";
        sub.style.fontWeight = "400";
        nameCell.appendChild(sub);
      }
      tr.appendChild(nameCell);

      tr.appendChild(mk("td", "exam-td-date", exam.created_at ? new Date(exam.created_at).toLocaleDateString(locale) : "—"));
      tr.appendChild(mk("td", "exam-td-time", fmtDur(spentSecs)));
      tr.appendChild(mk("td", "exam-td-count", qCount ? String(qCount) : "—"));
      var passPct = Number(exam.pass_pct || 50);
      const scoreCell = mk("td", "exam-td-score", done ? pctOf(done) + "٪" : "—");
      if (done) {
        var passed = pctOf(done) >= passPct;
        scoreCell.appendChild(mk("span", "exam-chip " + (passed ? "ok" : "off"), passed ? t("ناجح", "Passed") : t("مش ناجح", "Below")));
      }
      tr.appendChild(scoreCell);
      /* عمود النتيجة لازم يقول نفس رقم كارت النتيجة: الدرجة النهائية ٧٠/٣٠. */
      if (done) {
        client.rpc("exam_final_score", { p_exam: exam.id }).then(function (r) {
          const w = r && !r.error ? r.data : null;
          if (!w || w.final_pct === null || w.final_pct === undefined || !(Number(w.written_total) > 0)) return;
          const fin = Number(w.final_pct);
          scoreCell.textContent = fin + "٪";
          if (Number(w.written_pending) > 0) scoreCell.appendChild(mk("span", "exam-prov", t(" (مؤقتة)", " (provisional)")));
          const chip = scoreCell.querySelector(".exam-chip");
          if (chip) {
            const okNow = fin >= passPct;
            chip.className = "exam-chip " + (okNow ? "ok" : "off");
            chip.textContent = okNow ? t("ناجح", "Passed") : t("مش ناجح", "Below");
          }
        }).catch(function () {});
      }

      const statusCell = mk("td", "exam-td-status");
      if (done) {
        const b = mk("button", "btn exam-act", t("شوف نتيجتك", "See result"));
        b.type = "button";
        b.addEventListener("click", function () { reopenExamResult(exam, done); });
        statusCell.appendChild(b);
      } else if (inProgress) {
        const b = mk("button", "btn exam-act resume", t("استكمال", "Continue"));
        b.type = "button";
        b.addEventListener("click", function () { startExam(exam, b); });
        statusCell.appendChild(b);
      } else if (isUpcoming) {
        const cd = mk("span", "exam-countdown-inline", "");
        statusCell.appendChild(cd);
        const paint = function () {
          const left = Math.max(0, opensMs - Date.now());
          if (!left) { cd.textContent = t("مفتوح الآن", "Open now"); window.clearInterval(ticker); return; }
          const ts = Math.ceil(left / 1000);
          const d = Math.floor(ts / 86400), h = Math.floor((ts % 86400) / 3600), mi = Math.floor((ts % 3600) / 60), se = ts % 60;
          cd.textContent = t("يفتح خلال", "opens in ") + (d ? AN(d) + t("ي", "d ") : "") + AN(h) + ":" + AN(String(mi).padStart(2, "0")) + ":" + AN(String(se).padStart(2, "0"));
        };
        paint();
        var ticker = window.setInterval(paint, 1000);
        examOpenTimers.push(ticker);
      } else if (attemptExpired) {
        statusCell.appendChild(mk("span", "exam-muted", t("انتهى الوقت", "Time is up")));
      } else if (!closesMs || closesMs > Date.now()) {
        if (isBankRow && !bankAvail) {
          /* بنك أسئلة الوحدة فاضي: مانفتحش امتحان فاضي. رسالة واضحة بدل زرار بيفشل. */
          statusCell.appendChild(mk("span", "exam-muted exam-notready", t("لسه", "Not yet")));
        } else {
          const b = mk("button", "btn exam-act", t("ابدأ الامتحان", "Start"));
          b.type = "button";
          b.addEventListener("click", function () { startExam(exam, b); });
          statusCell.appendChild(b);
        }
      } else {
        statusCell.appendChild(mk("span", "exam-muted", t("انتهى", "Closed")));
      }
      tr.appendChild(statusCell);
      tbody.appendChild(tr);

      /* صف التفاصيل: الوصف والمدة والتواريخ — بيتفتح من اسم الامتحان */
      const drow = mk("tr", "exam-drow");
      drow.hidden = true;
      const dcell = mk("td", "");
      dcell.colSpan = 6; /* الأعمدة الظاهرة على الديسكتوب */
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
      if (isBankRow) {
        details.appendChild(mk("p", "exam-muted", t("امتحان من بنك الأسئلة: كل طالب بياخد أسئلة مختلفة.", "Question-bank exam: each student gets a different paper.")));
        /* لو المتاح أقل من المطلوب: نقول الحقيقة بدل ما نوعد برقم مش موجود. */
        if (!bankAvail) {
          details.appendChild(mk("p", "exam-muted", t("الامتحان مش جاهز لسه — الأسئلة بتتنزّل، وهيفتح أول ما تخلص.", "This exam is not ready yet — questions are being added and it will open as soon as they are in.")));
        } else if (bankAvail < Number(exam.bank_draw_count)) {
          details.appendChild(mk("p", "exam-muted", t("المتاح دلوقتي " + AN(bankAvail) + " سؤال من " + AN(Number(exam.bank_draw_count)) + " — الامتحان هيتحل بالمتاح.", "Only " + bankAvail + " of " + Number(exam.bank_draw_count) + " questions are available now — you will get what is there.")));
        }
      }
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
    if (!exams || !exams.length) {
      /* الامتحانات المقفولة على غير المشتركين مش بتوصل للصفحة أصلاً (RLS)، فبناخد
         أرقام بس من my_grade_exams_overview عشان الرسالة متبقاش مضللة. */
      var emptyMsg = mk("p", "exam-muted", t("لا توجد امتحانات متاحة ليك دلوقتي.", "No exams available to you right now."));
      examList.appendChild(emptyMsg);
      try {
        client.rpc("my_grade_exams_overview").then(function (r) {
          var d = r && !r.error ? r.data : null;
          if (!d || !Number(d.locked)) return;
          emptyMsg.textContent = t(
            "فيه " + d.locked + " امتحان على صفك بس محتاج اشتراك عشان يفتح — كلّم مستر كريم.",
            d.locked + " exams for your grade need a subscription to open."
          );
        }).catch(function () {});
      } catch (e) {}
    }
    renderSavedMistakes(exams);
    await loadExamResults();
    loadStudentExamInsights();
    loadAchievements();
    loadTopBoard();
  }

    /* حارس ضد الدبل كليك والتابين: الضغط على «ابدأ الامتحان» أكتر من مرة كان
       بيعمل أكتر من محاولة لنفس الامتحان. بنقفل الزرار فورًا، وبنستخدم محاولة
       مفتوحة موجودة بدل ما نطلب واحدة جديدة. */
    let examStarting = false;
    async function startExam(exam, btn) {
    if (examStarting) return;
    examStarting = true;
    if (btn) { btn.disabled = true; btn.setAttribute("aria-busy", "true"); }
    examPlayer.hidden = false;
    examPlayer.textContent = "";
    examList.hidden = true;
    const loading = mk("p", "exam-muted", t("جارٍ تحميل الأسئلة...", "Loading questions..."));
    examPlayer.appendChild(loading);
    let startResponse;
    try {
      /* لو فيه محاولة مفتوحة لنفس الامتحان، نكمّل فيها على طول. */
      const openRes = await client.from("exam_attempts")
        .select("id, started_at, expires_at")
        .eq("user_id", (await client.auth.getUser()).data.user.id)
        .eq("exam_id", exam.id)
        .limit(1);
      const openRow = openRes && !openRes.error && Array.isArray(openRes.data) ? openRes.data[0] : null;
      /* الدالة السيرفرية بترجّع المحاولة المفتوحة لو موجودة، فلو المحاولة
         اللي رجعت هي نفس اللي لقيناها هنا يبقى مفيش صف جديد اتكريت. */
      startResponse = await client.rpc("start_exam_attempt", { p_exam_id: exam.id });
      if (openRow && startResponse && !startResponse.error && startResponse.data) {
        const a = Array.isArray(startResponse.data) ? startResponse.data[0] : startResponse.data;
        if (a && openRow.id && String(a.id) !== String(openRow.id)) {
          console.warn("[exam] reused attempt differs", openRow.id, a.id);
        }
      }
    } finally {
      examStarting = false;
      if (btn) { btn.disabled = false; btn.removeAttribute("aria-busy"); }
    }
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
        .select("id, position, question, options, unit, section, marks, qtype")
        .eq("exam_id", exam.id).order("position");
      questions = questionsRes.data; error = questionsRes.error;
    }
    examPlayer.textContent = "";
    if (error || !questions || !questions.length) {
      examPlayer.appendChild(mk("p", "exam-muted", t("تعذر تحميل أسئلة هذا الامتحان.", "Could not load this exam's questions.")));
      examPlayer.appendChild(admBtn(t("رجوع للامتحانات", "Back to exams"), "", function () { examPlayer.hidden = true; examList.hidden = false; }));
      return;
    }
    /* سؤال «أكمل» مالوش اختيارات، فمش بنفلتره بشرط الاختيارين. */
    let safeQuestions = questions.filter(function (q) {
      if ((q.qtype || "mcq") === "short") return true;
      return Array.isArray(q.options) && q.options.length >= 2;
    });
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
        timerEl.textContent = t("الوقت المتبقي: ", "Time left: ") + AN(Math.floor(left / 60)) + ":" + AN(String(left % 60).padStart(2, "0"));
        if (left === 0 && !submissionStarted) { window.clearInterval(examTimer); autoSubmit = true; form.dispatchEvent(new Event("submit", { cancelable: true })); }
      };
      examTimer = window.setInterval(paintTimer, 500); paintTimer();
      form.addEventListener("submit", function () { if (examTimer) window.clearInterval(examTimer); });
    }
    /* أقسام الامتحان: عنوان بيتكتب مرة قبل أول سؤال في كل قسم */
    let lastSection = null;
    safeQuestions.forEach(function (q, index) {
      const secName = q.section ? String(q.section) : "";
      if (secName && secName !== lastSection) {
        lastSection = secName;
        const secCount = safeQuestions.filter(function (x) { return String(x.section || "") === secName; }).length;
        form.appendChild(mk("h6", "exam-section", secName + (secCount > 1 ? " · " + AN(secCount) + t(" أسئلة", " questions") : "")));
      }
      const field = document.createElement("fieldset");
      field.className = "exam-question";
      const legend = document.createElement("legend");
      legend.className = "q-line";
      const qNum = mk("b", "q-num", (index + 1) + ".");
      qNum.setAttribute("dir", "ltr");
      const qText = mk("span", "q-txt", String(q.question || ""));
      qText.setAttribute("dir", "auto");
      legend.append(qNum, document.createTextNode(" "), qText);
      field.appendChild(legend);
      const qtype = q.qtype || "mcq";
      if (qtype === "short") {
        /* «أكمل»: الطالب بيكتب الإجابة، والتصحيح بمطابقة مرنة على السيرفر. */
        const inp = document.createElement("input");
        inp.type = "text"; inp.className = "exam-short"; inp.name = "question-" + q.id;
        inp.setAttribute("dir", "auto"); inp.autocomplete = "off"; inp.required = true;
        inp.placeholder = t("اكتب الإجابة…", "Type your answer…");
        field.appendChild(inp);
      } else {
        const opts = (qtype === "tf" && q.displayOptions.length < 2)
          ? [{ text: t("صح", "True"), originalIndex: 0 }, { text: t("غلط", "False"), originalIndex: 1 }]
          : q.displayOptions;
        opts.forEach(function (choice, choiceIndex) {
          const label = mk("label", "exam-choice");
          const radio = document.createElement("input");
          radio.type = "radio"; radio.name = "question-" + q.id; radio.value = String(choiceIndex); radio.required = true;
          const optText = mk("span", "q-opt", String(choice.text));
          optText.setAttribute("dir", "auto");
          label.append(radio, optText);
          field.appendChild(label);
        });
      }
      form.appendChild(field);
    });
    /* سؤال واحد في الشاشة (كريم، ٢٦ ديسمبر): عدّاد «سؤال ٣ من ١٥» + شريط
       تقدّم + السابق/التالي، وزرار «مراجعة إجاباتي» قبل التسليم. الإجابات
       بتتحفظ زي ما هي، والمؤقت والتسليم والتصحيح ما اتغيروش. */
    ensureExamStyles();
    form.classList.add("exam-q1");
    const qFields = Array.prototype.slice.call(form.querySelectorAll(".exam-question"));
    let qIndex = 0, inReview = false;
    const qBar = mk("div", "exam-qbar");
    const qCount = mk("span", "exam-qcount", "");
    const qProg = mk("div", "exam-qprog");
    const qProgFill = document.createElement("i");
    qProg.appendChild(qProgFill);
    const qPrev = mk("button", "exam-qnav", t("السابق", "Previous")); qPrev.type = "button";
    const qNext = mk("button", "exam-qnav", t("التالي", "Next")); qNext.type = "button";
    qBar.append(qPrev, qCount, qNext, qProg);
    function showQ(i) {
      if (!qFields.length) return;
      inReview = false;
      form.classList.remove("review");
      qIndex = Math.max(0, Math.min(qFields.length - 1, i));
      qFields.forEach(function (f, idx) { f.classList.toggle("cur", idx === qIndex); });
      qCount.textContent = t("سؤال " + AN(qIndex + 1) + " من " + AN(qFields.length), "Question " + (qIndex + 1) + " of " + qFields.length);
      qProgFill.style.width = Math.round(((qIndex + 1) / qFields.length) * 100) + "%";
      qPrev.disabled = qIndex === 0;
      qNext.textContent = (qIndex === qFields.length - 1) ? t("مراجعة إجاباتي", "Review my answers") : t("التالي", "Next");
      paintStrip();
      try { qBar.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
    }
    function reviewAll() {
      inReview = true;
      form.classList.add("review");
      qFields.forEach(function (f) { f.classList.remove("cur"); });
      qCount.textContent = t("مراجعة إجاباتك — " + AN(qFields.length) + " سؤال", "Reviewing all " + qFields.length + " questions");
      qProgFill.style.width = "100%";
      qNext.textContent = t("رجوع للسؤال الحالي", "Back to the current question");
      try { form.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
    }
    /* شريط التنقّل بالأرقام (كريم، ٢٩ ديسمبر): لوحة أرقام فوق السؤال، كل رقم
       سؤال، الضغط بينقلك عليه. بيدي حالة «متجاوب» بلون هادي وبس — مفيش أي
       لون صح/غلط أثناء الحل، مفيش كشف للإجابة قبل التسليم. */
    const qStrip = mk("div", "exam-qstrip");
    qStrip.setAttribute("role", "group");
    qStrip.setAttribute("aria-label", t("التنقّل بين الأسئلة", "Jump between questions"));
    const stripBtns = qFields.map(function (field, i) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = String(i + 1);
      b.addEventListener("click", function () { showQ(i); });
      qStrip.appendChild(b);
      return b;
    });
    function isAnswered(field) {
      if (field.querySelector('input[type="radio"]:checked')) return true;
      const typed = field.querySelector("input.exam-short");
      return !!(typed && String(typed.value || "").trim());
    }
    function paintStrip() {
      qFields.forEach(function (field, i) {
        const answered = isAnswered(field);
        stripBtns[i].classList.toggle("ans", answered);
        stripBtns[i].classList.toggle("now", i === qIndex && !inReview);
        stripBtns[i].setAttribute("aria-current", i === qIndex && !inReview ? "true" : "false");
        stripBtns[i].setAttribute("aria-label", t("سؤال ", "Question ") + (i + 1) + (answered ? t(" — متجاوب", " — answered") : t(" — لسه", " — not answered")));
      });
    }
    qPrev.addEventListener("click", function () { showQ(qIndex - 1); });
    qNext.addEventListener("click", function () { if (inReview) showQ(qIndex); else if (qIndex === qFields.length - 1) reviewAll(); else showQ(qIndex + 1); });
    form.appendChild(qBar);
    const firstQuestion = form.querySelector(".exam-question");
    if (firstQuestion) form.insertBefore(qStrip, firstQuestion); else form.appendChild(qStrip);
    showQ(0);
    /* إجابات الطالب كانت عايشة في الصفحة بس: أي ريفريش أو قفل متصفح في نص
       الامتحان كان بيضيّعها والوقت بيفضل ماشي. بنحفظ الاختيار أول بأول في
       sessionStorage ونرجّعه لما الصفحة تفتح تاني — ونمسحه بعد التسليم. */
    const draftKey = "exam-draft:" + exam.id;
    function saveDraft() {
      try {
        const picks = {};
        safeQuestions.forEach(function (q) {
          const sel = form.querySelector('input[name="question-' + q.id + '"]:checked');
          if (sel) picks[q.id] = Number(sel.value);
        });
        sessionStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), picks: picks }));
      } catch (e) {}
    }
    function restoreDraft() {
      try {
        const raw = sessionStorage.getItem(draftKey);
        if (!raw) return 0;
        const data = JSON.parse(raw);
        const picks = (data && data.picks) || {};
        let n = 0;
        safeQuestions.forEach(function (q) {
          if (picks[q.id] == null) return;
          const input = form.querySelector('input[name="question-' + q.id + '"][value="' + picks[q.id] + '"]');
          if (input) { input.checked = true; n++; }
        });
        return n;
      } catch (e) { return 0; }
    }

    const controls = mk("div", "exam-controls");
    const submit = mk("button", "btn", t("تسليم الامتحان", "Submit exam"));
    submit.type = "submit";
    const cancel = admBtn(t("إلغاء", "Cancel"), "", function () { examPlayer.hidden = true; examList.hidden = false; });
    controls.append(submit, cancel);
    form.appendChild(controls);
    const status = mk("p", "auth-message"); status.setAttribute("role", "status"); status.setAttribute("aria-live", "polite");
    form.appendChild(status);

    /* استرجاع الإجابات المحفوظة + تنبيه لو حاول يقفل الصفحة وهو بيحل */
    const restored = restoreDraft();
    paintStrip();
    if (restored) {
      const note = mk("p", "exam-muted", t("رجّعنا إجاباتك المحفوظة (" + restored + " سؤال). كمّل من حيث ما وقفت.", "We restored your saved answers (" + restored + " questions). Carry on where you left off."));
      note.setAttribute("role", "status");
      form.insertBefore(note, controls);
    }
    form.addEventListener("change", function () { saveDraft(); paintStrip(); });
    const warnLeave = function (ev) {
      if (submissionStarted) return;
      const any = form.querySelector('input[type="radio"]:checked');
      if (!any) return;
      ev.preventDefault();
      ev.returnValue = "";
    };
    window.addEventListener("beforeunload", warnLeave);
    form.addEventListener("submit", function () { window.removeEventListener("beforeunload", warnLeave); });
    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (submissionStarted || (!autoSubmit && !form.reportValidity())) return;
      submissionStarted = true;
      submit.disabled = true;
      status.textContent = t("جارٍ تصحيح إجاباتك وحفظ النتيجة...", "Grading your answers and saving the result...");
      const answers = safeQuestions.map(function (q) {
        if ((q.qtype || "mcq") === "short") {
          const box = form.querySelector('input[name="question-' + q.id + '"]');
          return { question_id: q.id, position: q.position, answer_text: box ? String(box.value || "") : "" };
        }
        const selected = form.querySelector('input[name="question-' + q.id + '"]:checked');
        const selectedChoice = selected ? q.displayOptions[Number(selected.value)] : null;
        return { question_id: q.id, position: q.position, selected_index: selectedChoice ? selectedChoice.originalIndex : -1 };
      });
      const hasTyped = safeQuestions.some(function (q) { return (q.qtype || "mcq") !== "mcq"; });
      let submitResult;
      if (hasTyped && !isBankExam) {
        submitResult = await client.rpc("submit_exam_mixed", { p_exam_id: exam.id, p_answers: answers });
      } else if (isBankExam) {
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
      /* اتسلّم فعلًا: المسودة مش محتاجة تفضل */
      try { sessionStorage.removeItem("exam-draft:" + exam.id); } catch (e) {}
      const result = Array.isArray(data) ? data[0] : data;
      if (!result) {
        status.textContent = t("تم التسليم، لكن تعذر عرض النتيجة الآن.", "Submitted, but the result could not be displayed yet.");
        return;
      }
      const logged = true; // submit_exam records answers atomically with the result.
      const output = mk("div", "exam-result");
      renderScoreCard(output, result, exam);
      form.replaceWith(output);
      if (!isBankExam) await showExamAnalysis(output, exam);
      if (!isBankExam) showExamAnswerReview(output, exam, safeQuestions, answers);
      /* جدول الامتحانات كان بيفضل قديم بعد التسليم (— و«ابدأ الامتحان») لحد ما
         الصفحة تتعاد. بنحدّثه في الخلفية أول ما الطالب يقفل شاشة النتيجة. */
      (function refreshExamListWhenDone() {
        const tick = setInterval(function () {
          if (!examPlayer.hidden) return;
          clearInterval(tick);
          loadStudentExams(studentGrade);
        }, 500);
        setTimeout(function () { clearInterval(tick); }, 10 * 60 * 1000);
      })();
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
      /* زرار تالت: استكمال — يرجع لقايمة الامتحانات عشان الطالب يكمّل من غير ما يتوه */
      const contBtn = mk("button", "btn btn-outline", t("استكمال", "Continue"));
      contBtn.type = "button";
      contBtn.addEventListener("click", function () {
        try {
          if (examPlayer) examPlayer.hidden = true;
          if (examList) examList.hidden = false;
          loadStudentExams(studentGrade);
        } catch (e) {}
      });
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
        /* المراجعة بالألوان لكل الامتحانات. زرار «شوف إجاباتك» كان بيستثني
           امتحان البنك، وكل امتحانات المنصة امتحانات بنك — يعني الزرار كان
           بيفتح صفحة فاضية. */
        const alreadyShown = output.querySelector("#exam-answer-review");
        if (alreadyShown) {
          try { alreadyShown.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {}
          return;
        }
        await showExamAnswerReview(output, exam, safeQuestions, answers);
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
      actions.append(reviewBtn, retakeBtn, contBtn);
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

  /* المراجعة بعد التسليم (كريم، ٢٩ ديسمبر): كل سؤال بيبان بإجابته — الصح
     أخضر ✓ والغلط أحمر ✗ — وتحت السؤال صندوق «نصيحة أستاذك» لو الأستاذ كتب
     شرح. البيانات من get_exam_model_answers: كل أسئلة الامتحان لصاحب المحاولة
     وبعد ما يسلّم بس. لو الدالة مش مثبتة بنرجع لـget_exam_review (الأخطاء بس). */
  async function showExamAnswerReview(output, exam, questions, answers) {
    const mineByPos = {};
    (answers || []).forEach(function (a) { mineByPos[String(a.position)] = a.selected_index; });
    let rows = [];
    try {
      const res = await client.rpc("get_exam_model_answers", { p_exam_id: exam.id });
      if (!res.error && Array.isArray(res.data) && res.data.length) rows = res.data;
    } catch (modelError) {}
    if (!rows.length) {
      try {
        const fallback = await client.rpc("get_exam_review", { p_exam_id: exam.id });
        if (!fallback.error && Array.isArray(fallback.data)) rows = fallback.data;
      } catch (reviewError) {}
    }
    if (!rows.length) return;
    /* «أخطائي المحفوظة» بتتسجل من هنا بدل ما تكون مربوطة بالمراجعة القديمة. */
    try {
      const wrongRows = rows.filter(function (row) {
        const ci = row.correct_index, mi = row.selected_index;
        if (ci === null || ci === undefined) return false;
        return (mi === null || mi === undefined || Number(mi) !== Number(ci));
      });
      if (wrongRows.length) saveMistakes(exam, wrongRows);
    } catch (mistakeError) {}
    const box = mk("div", "exam-review exam-rv");
    box.id = "exam-answer-review";
    box.appendChild(mk("h5", "", t("مراجعة إجاباتك سؤال بسؤال", "Your answers, question by question")));
    let rightCount = 0, wrongCount = 0, skipCount = 0;
    rows.forEach(function (row, index) {
      const opts = Array.isArray(row.options) ? row.options : [];
      const correctIndex = (row.correct_index === null || row.correct_index === undefined) ? null : Number(row.correct_index);
      let mineIndex = (row.selected_index === null || row.selected_index === undefined) ? null : Number(row.selected_index);
      if (mineIndex === null && row.question_position !== null && row.question_position !== undefined) {
        const saved = mineByPos[String(row.question_position)];
        if (saved !== undefined && saved !== null && Number(saved) >= 0) mineIndex = Number(saved);
      }
      if (mineIndex !== null && mineIndex < 0) mineIndex = null;
      const isRight = correctIndex !== null && mineIndex === correctIndex;
      if (correctIndex === null) skipCount++;
      else if (isRight) rightCount++;
      else wrongCount++;
      const card = mk("div", "exam-rv-item " + (correctIndex === null ? "" : isRight ? "ok" : "bad"));
      const head = mk("p", "exam-rv-q");
      head.appendChild(mk("b", "exam-rv-n", AN(index + 1) + "."));
      const questionText = mk("span", "exam-rv-t", String(row.question || ""));
      questionText.setAttribute("dir", "auto");
      head.appendChild(questionText);
      if (correctIndex !== null) {
        head.appendChild(mk("span", "exam-rv-badge " + (isRight ? "ok" : "bad"), isRight ? "✓" : "✗"));
      }
      card.appendChild(head);
      opts.forEach(function (optionText, optionIndex) {
        const isCorrectOption = correctIndex === optionIndex;
        const isMyWrong = mineIndex === optionIndex && !isCorrectOption;
        const line = mk("div", "exam-rv-opt" + (isCorrectOption ? " correct" : "") + (isMyWrong ? " wrong" : ""));
        line.appendChild(mk("span", "exam-rv-mark", isCorrectOption ? "✓" : isMyWrong ? "✗" : ""));
        const textEl = mk("span", "exam-rv-text", String(optionText));
        textEl.setAttribute("dir", "auto");
        line.appendChild(textEl);
        if (isMyWrong) line.appendChild(mk("span", "exam-rv-you", t("إجابتك", "your answer")));
        card.appendChild(line);
      });
      if (mineIndex === null && correctIndex !== null) card.appendChild(mk("p", "exam-rv-skip", t("السؤال ده مش متجاوب.", "You did not answer this one.")));
      if (row.explanation) {
        const tip = mk("div", "exam-tip");
        tip.appendChild(mk("b", "exam-tip-h", t("نصيحة أستاذك", "Your teacher's tip")));
        const tipText = mk("p", "exam-tip-b", String(row.explanation));
        tipText.setAttribute("dir", "auto");
        tip.appendChild(tipText);
        card.appendChild(tip);
      }
      box.appendChild(card);
    });
    const summary = t("صح " + AN(rightCount) + " · غلط " + AN(wrongCount), "Correct " + rightCount + " · wrong " + wrongCount)
      + (skipCount ? t(" · مش متجاوب " + AN(skipCount), " · not answered " + skipCount) : "");
    box.appendChild(mk("p", "exam-rv-sum", summary));
    output.appendChild(box);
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
  /* «4 / 25» لازم تفضل بنفس الترتيب في واجهة عربية. */
  function scorePair(a, b) {
    const n = mk("bdi", "");
    n.setAttribute("dir", "ltr");
    n.style.unicodeBidi = "isolate";
    n.textContent = a + " / " + b;
    return n;
  }

  function renderScoreCard(output, result, exam) {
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
    const pctSpan = mk("span", "score-pct", pct + "%");
    ring.appendChild(pctSpan);
    card.appendChild(ring);
    /* الدرجة النهائية (٧٠٪ اختيار متعدد + ٣٠٪ مقالي) هي الرقم الكبير؛ ولحد ما
       المقالي يتصحح بنكتب جنبها «مؤقتة» عشان مفيش رقمين يتناقضوا. */
    const provisional = mk("p", "score-provisional", t("مؤقتة — المقالي لسه بيتصحح", "Provisional — the written part is still being marked"));
    provisional.hidden = true;
    card.appendChild(provisional);
    let livePct = pct;
    /* الإيموجي كان بيطلع مربع فاضي على الأجهزة اللي مفيهاش خط إيموجي،
       فشلناه وسيبنا سطر التشجيع لوحده. */

    const titleEl = mk("h4", "score-title", t(chosen[1], chosen[2]));
    card.appendChild(titleEl);
    /* خمس شرايط بالأرقام الأساسية: الكل، النسبة، المحلولة، الصحيحة، الخاطئة.
       الخاطئة = الكل - الصحيحة (مش رقم مخزّن، فمستحيل يتناقض). */
    const answered = result.answers && typeof result.answers === "object" ? Object.keys(result.answers).length : total;
    const wrong = Math.max(total - score, 0);
    const chips = mk("div", "score-chips");
    let resultChipVal = null;
    [
      ["c-blue", t("عدد الأسئلة", "Questions"), String(total)],
      ["c-green", t("النتيجة", "Result"), pct + "%"],
      ["c-amber", t("عدد الأسئلة المحلولة", "Answered"), String(answered)],
      ["c-teal", t("عدد الأسئلة الصحيحة", "Correct"), String(score)],
      ["c-pink", t("عدد الأسئلة الخاطئة", "Wrong"), String(wrong)]
    ].forEach(function (x, xi) {
      const chip = mk("div", "score-chip " + x[0]);
      const val = mk("b", "", x[2]);
      chip.appendChild(val);
      chip.appendChild(mk("span", "", x[1]));
      if (xi === 1) resultChipVal = val;
      chips.appendChild(chip);
    });
    card.appendChild(chips);
    /* بنعيد رسم الرقم الكبير لما الدرجة النهائية توصل من السيرفر. */
    function setPct(p) {
      const v = Math.max(0, Math.min(100, Math.round(Number(p) || 0)));
      livePct = v;
      ring.style.setProperty("--p", v);
      pctSpan.textContent = v + "%";
      if (resultChipVal) resultChipVal.textContent = v + "%";
      const tr = tiers.find(function (x) { return v >= x[0]; });
      const pool2 = [[tr[1], tr[2], tr[3]]].concat(more[tr[0]] || []);
      titleEl.textContent = t(pool2[0][1], pool2[0][2]);
    }
    /* توزيع الدرجة: الاختيار المتعدد ٧٠٪ والمقالي ٣٠٪ (قرار كريم). بنجيب
       الأرقام من exam_final_score عشان تفضل نفس الحساب اللي الشهادة بتستخدمه. */
    const weightBox = mk("div", "score-weights");
    weightBox.appendChild(mk("p", "score-weights-rule", t("الاختيار المتعدد ٧٠٪ · المقالي ٣٠٪ (بيتصحح من مستر كريم)", "Multiple choice 70% · Written 30% (marked by Mr Kareem)")));
    const weightLines = mk("p", "score-weights-nums", t("بنحسب درجتك…", "Working out your score…"));
    weightBox.appendChild(weightLines);
    card.appendChild(weightBox);
    try {
      client.rpc("exam_final_score", { p_exam: exam.id }).then(function (r) {
        const w = r && !r.error ? r.data : null;
        if (!w) { weightLines.textContent = ""; return; }
        const bits = [];
        if (w.mcq_pct !== null && w.mcq_pct !== undefined) bits.push(t("اختيار متعدد: ", "Multiple choice: ") + w.mcq_score + "/" + w.mcq_total + " (" + w.mcq_pct + "%)");
        if (Number(w.written_total) > 0) {
          bits.push(Number(w.written_pending) > 0
            ? t("مقالي: لسه بيتصحح (من " + w.written_total + ")", "Written: waiting for marking (out of " + w.written_total + ")")
            : t("مقالي: " + w.written_earned + "/" + w.written_total + " (" + w.written_pct + "%)", "Written: " + w.written_earned + "/" + w.written_total + " (" + w.written_pct + "%)"));
        }
        if (w.final_pct !== null && w.final_pct !== undefined) bits.push(t("درجتك الحالية: " + w.final_pct + "%", "Your score so far: " + w.final_pct + "%"));
        weightLines.textContent = bits.join(" · ");
        if (w.final_pct !== null && w.final_pct !== undefined && Number(w.written_total) > 0) {
          setPct(w.final_pct);
          provisional.hidden = !(Number(w.written_pending) > 0);
        }
      }).catch(function () { weightLines.textContent = ""; });
    } catch (e) { weightLines.textContent = ""; }
    /* نماذج الإجابة جنب النتيجة: «مختصر» أرقام وحروف بس، و«مفصل» السؤال
       باختياراته والإجابة الصحيحة وشرحها. */
    const LETTERS = ["أ", "ب", "ج", "د", "هـ", "و"];
    const modelRow = mk("div", "score-models");
    const briefBtn = mk("button", "score-answers", t("نموذج مختصر", "Short model"));
    const fullBtn = mk("button", "score-answers", t("نموذج مفصل", "Detailed model"));
    briefBtn.type = "button"; fullBtn.type = "button";
    modelRow.append(briefBtn, fullBtn);
    card.appendChild(modelRow);
    const modelPanel = mk("div", "score-model-panel");
    modelPanel.hidden = true;
    card.appendChild(modelPanel);
    let modelRows = null, modelMode = "";
    function letter(i) {
      const L = document.documentElement.lang === "en" ? ["A", "B", "C", "D", "E", "F"] : LETTERS;
      return (i === null || i === undefined || i < 0) ? "—" : (L[i] || String(i + 1));
    }
    function paintModel() {
      modelPanel.textContent = "";
      if (!modelRows || !modelRows.length) {
        modelPanel.appendChild(mk("p", "exam-muted", t("مفيش أسئلة في الامتحان ده.", "This exam has no questions.")));
        return;
      }
      if (modelMode === "brief") {
        const grid = mk("div", "model-brief");
        modelRows.forEach(function (r, i) {
          const cell = mk("span", "model-cell");
          cell.append(mk("b", "", String(i + 1)), document.createTextNode(" " + letter(r.correct_index)));
          grid.appendChild(cell);
        });
        modelPanel.appendChild(grid);
        return;
      }
      modelRows.forEach(function (r, i) {
        const item = mk("div", "exam-review-item");
        /* الرقم في عنصر لوحده عشان في العربي ميتقلبش لآخر السطر */
        const qLine = mk("p", "exam-review-q");
        const num = mk("b", "model-num", String(i + 1));
        qLine.appendChild(num);
        qLine.appendChild(document.createTextNode(String(r.question || "")));
        item.appendChild(qLine);
        const opts = Array.isArray(r.options) ? r.options : [];
        opts.forEach(function (opt, i) {
          const line = mk("p", "model-opt" + (i === r.correct_index ? " right" : (i === r.selected_index ? " chosen" : "")), letter(i) + ") " + String(opt));
          item.appendChild(line);
        });
        if (r.explanation) item.appendChild(mk("p", "exam-review-why", t("الشرح: ", "Why: ") + r.explanation));
        modelPanel.appendChild(item);
      });
    }
    async function openModel(mode) {
      if (modelMode === mode && !modelPanel.hidden) { modelPanel.hidden = true; modelMode = ""; return; }
      modelMode = mode;
      modelPanel.hidden = false;
      if (modelRows) { paintModel(); return; }
      modelPanel.textContent = "";
      modelPanel.appendChild(mk("p", "exam-muted", t("بنجهز النموذج…", "Loading…")));
      if (!exam || !exam.id) { modelRows = []; paintModel(); return; }
      try {
        const res = await client.rpc("get_exam_model_answers", { p_exam_id: exam.id });
        modelRows = (!res.error && Array.isArray(res.data)) ? res.data : [];
      } catch (e) { modelRows = []; }
      paintModel();
    }
    briefBtn.addEventListener("click", function () { openModel("brief"); });
    fullBtn.addEventListener("click", function () { openModel("full"); });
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
      const legend = document.createElement("legend");
      legend.className = "q-line";
      const pNum = mk("b", "q-num", (index + 1) + ".");
      pNum.setAttribute("dir", "ltr");
      const pText = mk("span", "q-txt", String(question.question || ""));
      pText.setAttribute("dir", "auto");
      legend.append(pNum, document.createTextNode(" "), pText);
      field.appendChild(legend);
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

  /* مراجعة الأخطاء بعد التسليم متاحة 10 دقايق وبعدها بتختفي للأبد. بنحفظ نسخة
     على جهاز الطالب وقت ما تكون متاحة، فيقدر يراجعها في أي وقت من صفحة الامتحانات. */
  const MISTAKES_KEY = "englirise_mistakes_v1";
  function readMistakes() {
    try {
      const arr = JSON.parse(localStorage.getItem(MISTAKES_KEY) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveMistakes(exam, rows) {
    try {
      const items = rows.slice(0, 60).map(function (r) {
        const opts = Array.isArray(r.options) ? r.options : [];
        return {
          q: String(r.question || ""),
          sel: opts[r.selected_index] !== undefined && opts[r.selected_index] !== null ? String(opts[r.selected_index]) : "",
          correct: (r.correct_index !== null && r.correct_index !== undefined && opts[r.correct_index] !== undefined) ? String(opts[r.correct_index]) : "",
          why: String(r.explanation || "")
        };
      }).filter(function (it) { return it.q; });
      if (!items.length) return;
      const list = readMistakes().filter(function (e) { return e && e.examId !== exam.id; });
      list.unshift({ examId: exam.id, title: String(exam.title || ""), at: Date.now(), items: items });
      localStorage.setItem(MISTAKES_KEY, JSON.stringify(list.slice(0, 6)));
    } catch (e) {}
  }
  function renderSavedMistakes(exams) {
    const known = {};
    (exams || []).forEach(function (e) { known[e.id] = e.title || ""; });
    const saved = readMistakes().filter(function (e) { return e && e.examId && e.items && e.items.length; });
    if (!saved.length) return;
    try {
    const card = mk("div", "mistakes-card");
    card.appendChild(mk("h4", "mistakes-title", t("أخطائي المحفوظة", "My saved mistakes")));
    card.appendChild(mk("p", "exam-muted", t("المراجعة بعد التسليم بتتقفل بعد شوية، فبنحفظ أخطاءك على جهازك تقدر ترجع لها وقت ما تحب.", "The review closes a while after you submit, so we keep your mistakes on your device for whenever you want them.")));
    saved.forEach(function (entry) {
      const row = mk("div", "mistakes-row");
      const head = mk("div", "mistakes-head");
      const title = known[entry.examId] || entry.title || t("امتحان", "Exam");
      head.appendChild(mk("span", "mistakes-name", title));
      const when = entry.at ? new Date(entry.at).toLocaleDateString(document.documentElement.lang === "en" ? "en-GB" : "ar-EG-u-nu-latn") : "";
      head.appendChild(mk("span", "mistakes-meta", entry.items.length + " " + t("غلطة", "wrong") + (when ? " · " + when : "")));
      const toggle = mk("button", "btn exam-act mistakes-toggle", t("راجع", "Review"));
      toggle.type = "button";
      toggle.setAttribute("aria-expanded", "false");
      const body = mk("div", "mistakes-body");
      body.hidden = true;
      entry.items.forEach(function (it, i) {
        const item = mk("div", "exam-review-item");
        item.appendChild(mk("p", "exam-review-q", (i + 1) + ". " + it.q));
        if (it.sel) item.appendChild(mk("p", "exam-review-wrong", t("إجابتك: ", "Your answer: ") + it.sel));
        if (it.correct) item.appendChild(mk("p", "exam-review-right", t("الإجابة الصحيحة: ", "Correct answer: ") + it.correct));
        if (it.why) item.appendChild(mk("p", "exam-review-why", t("الشرح: ", "Why: ") + it.why));
        body.appendChild(item);
      });
      toggle.addEventListener("click", function () {
        body.hidden = !body.hidden;
        toggle.setAttribute("aria-expanded", String(!body.hidden));
        toggle.textContent = body.hidden ? t("راجع", "Review") : t("اقفل", "Close");
      });
      head.appendChild(toggle);
      row.appendChild(head);
      row.appendChild(body);
      card.appendChild(row);
    });
    examList.appendChild(card);
    } catch (err) {}
  }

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
    saveMistakes(exam, rows);
    box.appendChild(mk("p", "exam-muted", t("حفظنا أخطاءك على جهازك — هتلاقيها في صفحة الامتحانات تحت «أخطائي المحفوظة».", "We saved these mistakes on your device — find them on the exams page under \"My saved mistakes\".")));
    rows.forEach(function (row, index) {
      const item = mk("div", "exam-review-item");
      const rq = mk("p", "exam-review-q", "");
      const rqNum = mk("b", "q-num", (index + 1) + ".");
      rqNum.setAttribute("dir", "ltr");
      const rqText = mk("span", "q-txt", String(row.question || ""));
      rqText.setAttribute("dir", "auto");
      rq.append(rqNum, document.createTextNode(" "), rqText);
      item.appendChild(rq);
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
    /* البلوك بيبان فورًا بسطر «بنحسب» لحد ما الترتيب يرجع، عشان الطالب مايشوفش
       «مفيش نتائج» وهو لسه مستني، ولا يلاقي البلوك مخفي كأنه مش موجود. */
    box.hidden = false;
    list.textContent = "";
    list.appendChild(mk("li", "exam-muted", t("بنحسب ترتيب الأسبوع…", "Loading this week's board…")));
    const { data, error } = await client.rpc("weekly_top_students");
    if (error) { box.hidden = true; return; } // function not installed yet or failed: show nothing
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
    if (!data || !data.length) list.appendChild(mk("li", "exam-muted", t("مفيش نتائج الأسبوع ده.", "No results this week yet.")));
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
    /* الأرقام في سياق عربي (RTL) كانت بتتقلب: «25 / 4» بدل «4 / 25». بنعزل
       الجزء الرقمي في bdi باتجاه LTR عشان يفضل زي ما هو. */
    const scoreLine = mk("p", "exam-muted", t("الدرجة: ", "Score: "));
    scoreLine.appendChild(scorePair(result.score, result.total));
    head.appendChild(scoreLine);
    examPlayer.appendChild(head);
    renderScoreCard(examPlayer, result, exam);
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
    /* نموذجين إجابة للأسئلة المقالية جنب ورق الاختيار من متعدد. */
    try { if (window.__examEssayModel) window.__examEssayModel.mount(pdfRow, exam.id); } catch (e) {}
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
    if (units.length) { examInsights.appendChild(mk("h6", "", t("الدقة حسب الوحدة", "Accuracy by unit"))); units.forEach(function (u) { examInsights.appendChild(mk("p", "exam-muted", (Number(u.unit) ? t("الوحدة","Unit ")+u.unit : t("بدون وحدة","Unassigned unit")) + ": " + u.correct + "/" + u.attempted + " · " + u.percent + "%")); }); }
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
      const scoreP = mk("p", "", t("الدرجة: ", "Score: "));
      scoreP.appendChild(scorePair(r.score, r.total));
      scoreP.appendChild(document.createTextNode(" · " + when));
      card.appendChild(scoreP);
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
      if (label && label.firstChild) label.firstChild.nodeValue = t("اختيار", "Option ") + (index + 1);
      input.setAttribute("aria-label", t("نص الاختيار", "Option text ") + (index + 1));
      if (removeButton) removeButton.setAttribute("aria-label", t("حذف الاختيار", "Remove option ") + (index + 1));
      const option = mk("option", "", t("الاختيار", "Option ") + (index + 1));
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
    const label = mk("label", "exam-option-label", t("اختيار", "Option ") + (index + 1));
    const input = document.createElement("input");
    input.type = "text";
    input.maxLength = 300;
    input.required = true;
    input.autocomplete = "off";
    input.dataset.examOption = "true";
    input.value = value || "";
    input.setAttribute("aria-label", t("نص الاختيار", "Option text ") + (index + 1));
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
    remove.setAttribute("aria-label", t("حذف الاختيار", "Remove option ") + (index + 1));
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
      const defaultTitle = t("نسخة من", "Copy of ") + exam.title;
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
        } else throw new Error(t("يوجد نص بعد إغلاق علامة الاقتباس قرب السطر", "Unexpected text after a closing quote near row ") + (rows.length + 1));
      } else if (ch === '"') {
        if (field.length) throw new Error(t("علامة اقتباس في موضع غير صحيح قرب السطر", "Unexpected quote near row ") + (rows.length + 1));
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
    return String(value).replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (digit) {
      const code = digit.charCodeAt(0);
      return String.fromCharCode((code >= 1776 ? code - 1776 : code - 1632) + 48);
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
      if (cells.slice(headers.length).some(function (cell) { return String(cell).trim() !== ""; })) throw new Error(t("السطر", "Row ") + rowNumber + t(": يحتوي على بيانات بعد آخر عمود معروف.", ": contains data after the last recognized column."));
      const get = function (name) { return column[name] === undefined ? "" : String(cells[column[name]] || "").trim(); };
      const question = get("question");
      const options = optionColumns.map(function (n) { return get("option" + n); });
      while (options.length && !options[options.length - 1]) options.pop();
      if (!question || question.length > 1200) throw new Error(t("السطر", "Row ") + rowNumber + t(": نص السؤال مطلوب وبحد أقصى 1200 حرفًا.", ": question is required and limited to 1,200 characters."));
      if (options.length < 2 || options.some(function (option) { return !option || option.length > 300; })) throw new Error(t("السطر", "Row ") + rowNumber + t(": أدخل من 2 إلى 8 اختيارات غير فارغة، بحد أقصى 300 حرف لكل اختيار.", ": enter 2–8 non-empty options, each up to 300 characters."));
      const rawCorrect = normalizeCsvDigits(get("correct_index"));
      if (!/^[1-8]$/.test(rawCorrect)) throw new Error(t("السطر", "Row ") + rowNumber + t(": correct_index رقم الاختيار الصحيح ويبدأ من 1.", ": correct_index must be the correct option number, starting at 1."));
      const correct = Number(rawCorrect) - 1;
      if (correct >= options.length) throw new Error(t("السطر", "Row ") + rowNumber + t(": رقم الإجابة أكبر من عدد الاختيارات.", ": the answer number exceeds the number of options."));
      const rawUnit = normalizeCsvDigits(get("unit"));
      if (rawUnit && rawUnit !== "null" && !/^[1-6]$/.test(rawUnit)) throw new Error(t("السطر", "Row ") + rowNumber + t(": الوحدة يجب أن تكون من 1 إلى 6 أو فارغة.", ": unit must be 1–6 or blank."));
      let difficulty = get("difficulty").toLowerCase();
      const difficultyMap = { "سهل": "easy", "متوسط": "medium", "صعب": "hard" };
      difficulty = difficultyMap[difficulty] || difficulty;
      if (difficulty && !["easy", "medium", "hard"].includes(difficulty)) throw new Error(t("السطر", "Row ") + rowNumber + t(": difficulty يجب أن يكون easy أو medium أو hard.", ": difficulty must be easy, medium, or hard."));
      const explanation = get("explanation");
      if (explanation.length > 1000) throw new Error(t("السطر", "Row ") + rowNumber + t(": الشرح يتجاوز 1000 حرف.", ": explanation exceeds 1,000 characters."));
      questions.push({ question: question, options: options, correct_index: correct, unit: rawUnit ? Number(rawUnit) : null, difficulty: difficulty || null, explanation: explanation || null });
    });
    if (!questions.length || questions.length > 100) throw new Error(t("يجب أن يحتوي الملف على 1 إلى 100 سؤال.", "The file must contain 1–100 questions."));
    return questions;
  }
  function renderCsvPreview(questions) {
    examCsvPreview.textContent = "";
    examCsvPreview.appendChild(mk("p", "exam-import-count", t("معاينة", "Preview: ") + questions.length + t(" سؤالًا — لن تُحفظ حتى تضغط استيراد.", " questions — nothing is saved until you choose Import.")));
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
      const tags = [question.unit ? t("الوحدة", "Unit ") + question.unit : "", question.difficulty || ""].filter(Boolean).join(" · ");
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
    examCsvPreview.appendChild(mk("p", "exam-import-success", t("تم استيراد", "Imported ") + imported + t(" سؤالًا بنجاح.", " questions successfully.")));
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
      card.appendChild(mk("p", "exam-muted", [GRADES[item.grade] || item.grade, item.unit ? t("الوحدة", "Unit ") + item.unit : t("بدون وحدة", "No unit"), item.difficulty || t("صعوبة غير محددة", "Difficulty not set")].join(" · ")));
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
      pager.append(previous, mk("span", "exam-muted", t("صفحة", "Page ") + (adminBankPage + 1) + " / " + pages + " · " + t("عدد النتائج: ", "Results: ") + count), next);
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
    const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG-u-nu-latn";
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
      const locale = document.documentElement.lang === "en" ? "en-US" : "ar-EG-u-nu-latn";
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
    /* شرح كل سؤال — ده اللي بيظهر للطالب بعد التسليم في «نصيحة أستاذك». */
    const explanationMap = {};
    try {
      const { data: explRows } = await client.from("exam_question_explanations")
        .select("question_id, explanation").in("question_id", ids);
      (explRows || []).forEach(function (row) { explanationMap[row.question_id] = row.explanation || ""; });
    } catch (explainError) {}
    if (answerError) examQuestionList.appendChild(mk("p", "exam-muted", t("تعذر تحميل مفاتيح الإجابة؛ تحقق من صلاحيات الإدارة.", "Could not load answer keys; check administrator permissions.")));
    currentAdminQuestions.forEach(function (question, index) {
      const card = mk("article", "exam-question-admin-card");
      const header = mk("div", "exam-question-admin-heading");
      header.append(mk("span", "exam-question-number", AN(String(index + 1).padStart(2, "0"))), mk("strong", "", question.question));
      card.appendChild(header);
      const tags = [question.unit ? t("الوحدة", "Unit ") + question.unit : "", question.difficulty ? t({easy:"سهل",medium:"متوسط",hard:"صعب"}[question.difficulty], question.difficulty) : ""].filter(Boolean);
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
      const explainBox = mk("div", "exam-admin-explain");
      const explainLabel = mk("label", "exam-admin-explain-label", t("شرح السؤال — بيظهر للطالب بعد التسليم في «نصيحة أستاذك»", "Question explanation — shown to the student after submitting under \"your teacher's tip\""));
      const explainArea = mk("textarea", "exam-admin-explain-text");
      explainArea.rows = 2;
      explainArea.maxLength = 1000;
      explainArea.value = explanationMap[question.id] || "";
      explainArea.placeholder = t("اكتب الشرح اللي الطالب يشوفه تحت السؤال بعد التسليم…", "Write the explanation the student sees under the question after submitting…");
      explainArea.setAttribute("dir", "auto");
      explainArea.disabled = Boolean(exam && exam.published);
      explainLabel.appendChild(explainArea);
      explainBox.appendChild(explainLabel);
      const explainSave = admBtn(t("حفظ الشرح", "Save explanation"), "exam-text-button", async function () {
        if (isStale()) return;
        explainSave.disabled = true;
        const text = String(explainArea.value || "").trim();
        let saveError = null;
        try {
          const upd = await client.from("exam_question_explanations")
            .update({ explanation: text || null }).eq("question_id", question.id).select("question_id");
          saveError = upd.error || null;
          if (!saveError && (!upd.data || !upd.data.length)) {
            const ins = await client.from("exam_question_explanations")
              .insert({ question_id: question.id, explanation: text || null });
            saveError = ins.error || null;
          }
        } catch (e) { saveError = e; }
        explainSave.disabled = false;
        if (isStale()) return;
        if (saveError) return admSay(t("تعذر حفظ الشرح: ", "Could not save the explanation: ") + (saveError.message || ""), "error");
        explanationMap[question.id] = text;
        admSay(t("تم حفظ شرح السؤال — الطالب هيشوفه بعد التسليم.", "Question explanation saved — the student sees it after submitting."), "success");
      });
      explainSave.disabled = Boolean(exam && exam.published);
      explainBox.appendChild(explainSave);
      card.appendChild(explainBox);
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
    /* درجة السؤال والقسم بيتحفظوا بعد إنشاء السؤال (الدالة القديمة مش بتاخدهم) */
    if (!error && insertedQuestionId) {
      const marksEl = document.getElementById("exam-question-marks");
      const secEl = document.getElementById("exam-question-section");
      const patch = {};
      const mv = marksEl ? Number(marksEl.value) : 1;
      if (mv && mv >= 1 && mv <= 10) patch.marks = mv;
      if (secEl && secEl.value.trim()) patch.section = secEl.value.trim();
      if (Object.keys(patch).length) {
        try { await client.from("exam_questions").update(patch).eq("id", insertedQuestionId); } catch (e) {}
      }
    }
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
          admBtn("حذف", "del", async function () { if (isStale() || !confirm("حذف الدرس؟")) return; const { error: ld } = await client.from("lessons").delete().eq("id", l.id); if (isStale()) return; if (ld) return admSay("تعذر حذف الدرس: " + ld.message, "error"); if (window.engDeleteLessonFiles) window.engDeleteLessonFiles(client, l.id); afterCurrentChange(); }));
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
  /* اختبار تحديد المستوى: سؤال واحد في المرة.
     قبل كده كان بيحط العشرة أسئلة تحت بعض في فورم واحد، فالطالب بيجاوب أول
     سؤال ومفيش حاجة بتحصل — لازم ينزل لآخر الصفحة يدوس «سلّم الاختبار»، وده
     اللي كان بيحس إنه «مش بينقل للسؤال اللي بعده».
     بقى: تختار إجابة → السؤال اللي بعده يظهر تلقائيًا، وفي زرار «التالي» ظاهر
     تحت الإجابات لو حابب يعدّي بنفسه. */
  async function startPlacementTest(generation, userId) {
    const isStale = function () { return !isCurrentProfile(generation, userId); };
    if (isStale()) return;
    const body = document.getElementById("placement-body");
    if (!body) return;
    body.textContent = "";
    const { data: qs, error } = await client.from("placement_questions").select("id, position, question, options").order("position");
    if (isStale()) return;
    if (error || !qs || !qs.length) { body.appendChild(mk("p", "exam-muted", "الاختبار متجهزش. أ/ كريم هيضيف الأسئلة قريب.")); return; }
    const wrap = mk("div", "pl-wrap");
    const prog = mk("p", "pl-prog");
    const qBox = mk("div", "pl-q");
    const nextBtn = mk("button", "pl-opt pl-next", "التالي");
    nextBtn.type = "button";
    wrap.append(prog, qBox, nextBtn);
    body.appendChild(wrap);
    const answers = {};
    let i = 0, timer = null, finished = false;
    function stopTimer() { if (timer) { clearTimeout(timer); timer = null; } }
    function advance() { stopTimer(); if (finished) return; i++; render(); }
    nextBtn.addEventListener("click", advance);
    function render() {
      stopTimer();
      if (i >= qs.length) return finish();
      const q = qs[i];
      prog.textContent = "سؤال " + (i + 1) + " من " + qs.length;
      qBox.textContent = "";
      qBox.appendChild(mk("p", "pl-question", q.question));
      nextBtn.hidden = true;
      nextBtn.textContent = (i + 1 >= qs.length) ? "شوف نتيجتك" : "التالي";
      (Array.isArray(q.options) ? q.options : []).forEach(function (option, oi) {
        const b = mk("button", "pl-opt", String(option));
        b.type = "button";
        b.addEventListener("click", function () {
          if (finished || b.disabled) return;
          stopTimer();
          answers[q.id] = oi;
          [].forEach.call(qBox.querySelectorAll(".pl-opt"), function (x) { x.disabled = true; x.removeAttribute("aria-pressed"); });
          b.setAttribute("aria-pressed", "true");
          nextBtn.hidden = false;
          timer = setTimeout(advance, 550);
        });
        qBox.appendChild(b);
      });
    }
    async function finish() {
      if (finished) return;
      finished = true;
      stopTimer();
      nextBtn.hidden = true;
      wrap.textContent = "";
      const status = mk("p", "auth-message", "بنحسب نتيجتك…");
      status.setAttribute("role", "status");
      wrap.appendChild(status);
      const { data, error } = await client.rpc("submit_placement_test", { p_answers: answers });
      if (isStale()) return;
      if (error) {
        status.textContent = "تعذر حفظ النتيجة، جرّب تاني.";
        const retry = mk("button", "pl-opt pl-next", "جرّب تاني");
        retry.type = "button";
        retry.addEventListener("click", function () { finished = false; finish(); });
        wrap.appendChild(retry);
        return;
      }
      const r = Array.isArray(data) ? data[0] : data;
      wrap.appendChild(mk("p", "exam-muted", "نتيجتك: " + r.score + " من " + r.total + ". أنسب مكان تبدأ منه: كورسات " + (GRADES[r.recommended_grade] || "") + ". لو حابب تغيّر صفك كلّم أ/ كريم."));
      const again = mk("button", "pl-opt pl-next", "امتحان تاني");
      again.type = "button";
      again.addEventListener("click", function () { startPlacementTest(generation, userId); });
      wrap.appendChild(again);
    }
    render();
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
        /* التحدي محتاج سؤال واحد في اليوم، وكان بيجيب كل أسئلة كل الدروس
           (~34 كيلو لكل فتح صفحة). عشرين سؤال بترتيب ثابت كفاية، والنهار كله
           بيشوف نفس السؤال. */
        const { data: qs } = await client.from("lesson_quiz_questions").select("id, question, options").in("lesson_id", lessonIds).order("id").limit(20);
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
    if (!data || !data.length) { list.appendChild(mk("li", "exam-muted", "مفيش حد مشترك. اشترك من المربع تحت وابدأ المنافسة!")); return; }
    data.forEach(function (r) { list.appendChild(mk("li", "", r.first_name + " — " + r.activity + " نشاط")); });
  }

  /* بلوك نموذج الإجابة + فيديو الحل. بيتبني في مكانين: وقت الرسم لو الطالب
     مسلّم، وبعد التسليم على طول — لأن إعادة رسم الكارت ممكن تتأخر أو تتجاهل
     لو الحالة اتغيرت، والطالب لازم يشوف النموذج في نفس اللحظة. */
  function modelBlock(a) {
    const hasModel = !!(a.model_answer && String(a.model_answer).trim());
    const solUrl = safeSolutionVideo(a.solution_video_url);
    if (!hasModel && !solUrl) return null;
    const reveal = mk("div", "assign-model");
    reveal.appendChild(mk("strong", "", "نموذج الإجابة"));
    if (hasModel) reveal.appendChild(mk("p", "", String(a.model_answer)));
    if (solUrl) {
      const vlink = document.createElement("a");
      vlink.className = "assign-model-video"; vlink.href = solUrl;
      vlink.target = "_blank"; vlink.rel = "noopener noreferrer";
      vlink.textContent = "شاهد فيديو الحل";
      reveal.appendChild(vlink);
    }
    return reveal;
  }

  /* فيديو الحل: https ويوتيوب بس — نفس قاعدة صفحة الدروس المجانية */
  function safeSolutionVideo(u) {
    try {
      const x = new URL(String(u || "").trim());
      if (x.protocol !== "https:") return "";
      if (!/^(www\.|m\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(x.hostname)) return "";
      return x.href;
    } catch (e) { return ""; }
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
    const { data: rowsRaw, error } = await client.from("assignments").select("id, title, description, due_at, model_answer, solution_video_url, max_score, unit, grp").order("due_at");
    if (isStale()) return;
    /* واجبات الدروس (مربوطة بوحدة وجايه من خطوة الواجب في الدرس) مش بتظهر هنا */
    const rows = (rowsRaw || []).filter(function (a) { return !(a && a.unit != null && a.grp === "homework"); });
    if (error) return;
    card.hidden = false;
    body.textContent = "";
    if (!rows.length) { body.appendChild(mk("p", "exam-muted", "مفيش واجبات دلوقتي.")); return; }
    const { data: subs } = await client.from("assignment_submissions").select("assignment_id, answer_text, storage_path, score, feedback");
    if (isStale()) return;
    const byAsg = {};
    (subs || []).forEach(function (s) { byAsg[s.assignment_id] = s; });
    rows.forEach(function (a) {
      const item = mk("div", "assign-item");
      item.dataset.asgId = a.id;
      item.appendChild(mk("strong", "", a.title));
      if (a.due_at) {
        const due = new Date(a.due_at);
        const late = due.getTime() < Date.now();
        item.appendChild(mk("span", "adm-tag" + (late ? " warn" : ""), "التسليم: " + due.toLocaleString("ar-EG-u-nu-latn") + (late ? " (فات)" : "")));
      }
      if (a.description) {
        /* المطلوب الطويل كان بياخد الشاشة كلها ويبعّد زراير التسليم، فبنطويه
           تحت «اقرأ المطلوب» ويفتح بالضغط. */
        const desc = mk("p", "exam-muted assign-desc", a.description);
        if (a.description.trim().length > 240) {
          desc.classList.add("clamped");
          const more = mk("button", "assign-more", "اقرأ المطلوب");
          more.type = "button";
          more.addEventListener("click", function () {
            const open = !desc.classList.toggle("clamped");
            more.textContent = open ? "اقفل المطلوب" : "اقرأ المطلوب";
          });
          item.appendChild(desc);
          item.appendChild(more);
        } else {
          item.appendChild(desc);
        }
      }
      const my = byAsg[a.id];
      if (my) {
        item.appendChild(mk("p", "", "سلّمت ✓" + (my.score !== null && my.score !== undefined ? " — درجتك: " : "")));
        if (my.score !== null && my.score !== undefined) item.appendChild(mk("b", "assign-grade", my.score + " / " + (a.max_score || 100)));
        if (my.feedback) item.appendChild(mk("p", "exam-muted", "ملاحظات أ/ كريم: " + my.feedback));
        /* نموذج الإجابة وفيديو الحل: بيظهروا بعد التسليم بس */
        const rv = modelBlock(a);
        if (rv) item.appendChild(rv);
      }
      const ta = mk("textarea", "exam-note-input"); ta.rows = 3; ta.maxLength = 10000;
      ta.placeholder = "اكتب حلك هنا";
      if (my && my.answer_text) ta.value = my.answer_text;
      item.appendChild(ta);
      const file = document.createElement("input"); file.type = "file"; file.accept = "image/*,.pdf";
      item.appendChild(file);
      const btn = admBtn(my ? "تحديث التسليم" : "تسليم الواجب", "", async function () {
        /* الزر ده إجراء المستخدم نفسه على الكارت اللي قدامه. حارس isStale هنا
           كان بيمنع التسليم من غير أي رسالة على صفحة الكورس، لأن رقم الجيل
           بيتغير بعد تحميل البروفايل. بنتحقق بس إن الكارت في الصفحة. */
        const text = ta.value.trim();
        const f = file.files && file.files[0];
        if (!text && !f && !(my && my.answer_text)) return;
        btn.disabled = true;
        /* الكارت بيتعاد رسمه لما البروفايل يتحدّث، فبنشتغل على النسخة اللي في
           الصفحة دلوقتي. قبل كده كان التسليم بيقف ساكت من غير أي رسالة. */
        const liveCard = function () {
          if (item.isConnected) return item;
          return document.querySelector('[data-asg-id="' + a.id + '"]') || item;
        };
        let path = my ? my.storage_path : null;
        if (f) {
          if (f.size > 10 * 1024 * 1024) { btn.disabled = false; alert("الملف أكبر من 10 ميجا."); return; }
          const { data: u } = await client.auth.getUser();
          const uid = u && u.user ? u.user.id : "";
          if (!uid || uid !== userId) { btn.disabled = false; return; }
          path = uid + "/" + a.id + "-" + Date.now() + "-" + f.name.replace(/[^A-Za-z0-9._-]/g, "_");
          const up = await client.storage.from("assignment-submissions").upload(path, f);
          if (up.error) { btn.disabled = false; alert("تعذر رفع الملف: " + up.error.message); return; }
        }
        const payload = { assignment_id: a.id, answer_text: text || null };
        if (path) payload.storage_path = path;
        const { error: ue } = await client.from("assignment_submissions").upsert(payload, { onConflict: "assignment_id,user_id" });
        btn.disabled = false;
        /* السيرفر بيرجع خطأ أحيانًا وبرضه بيكتب التسليم (رد الـupsert بيحتاج
           قراءة الصف). فبنعرض النموذج لو الواجب فيه نموذج، وبنقول الخطأ كمان
           لو موجود — بدل ما الطالب يفتكر إنه ما سلّمنش. */
        const card = liveCard();
        if (!ue && !card.querySelector(".assign-ok")) {
          const okP = mk("p", "assign-ok", "سلّمت ✓");
          card.appendChild(okP);
          btn.textContent = "تحديث التسليم";
        }
        if (!card.querySelector(".assign-model")) {
          const rv2 = modelBlock(a);
          if (rv2) card.appendChild(rv2);
        }
        /* مش بنعيد رسم الكارت هنا: إعادة الرسم بتقرا التسليمات من السيرفر
           وبتشيل البلوك اللي ضايفينه لو القراءة سبقت الكتابة. */
        if (ue) { alert("تعذر التسليم دلوقتي — جرّب تاني بعد لحظة."); try { console.error(ue); } catch (e) {} }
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
      .select("id, title, description, starts_at, duration_minutes, capacity, recording_url, lesson_id")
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
      item.appendChild(mk("p", "exam-muted", new Date(s.starts_at).toLocaleString("ar-EG-u-nu-latn") + (s.duration_minutes ? " — " + s.duration_minutes + " دقيقة" : "")));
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
          if (be) { b.disabled = false; alert("تعذر الحجز دلوقتي — جرّب تاني بعد لحظة."); try { console.error(be); } catch (e) {} }
          else loadLiveSessions(admin, generation, userId);
        });
        b.disabled = !!full;
        item.appendChild(b);
      }
      /* الحصة المباشرة (كريم، ١ يناير): الزرار بيفتح من ١٠ دقايق قبل البداية
         وبيقفل بعد نهاية الحصة. اللينك نفسه مش بيتقري من الجدول — السيرفر
         (live_session_meeting_url) هو اللي بيرجّعه بعد ما يتأكد إن الطالب مسجّل
         ومعه كورس الصف، فمفيش تسريب للينك قبل ميعاده. */
      const sStart = new Date(s.starts_at).getTime();
      const sEnd = sStart + (Number(s.duration_minutes) || 60) * 60000;
      const sOpen = sStart - 10 * 60000;
      const sNow = Date.now();
      if (sNow >= sOpen && sNow <= sEnd) {
        const joinBtn = admBtn("ادخل الحصة", "", async function () {
          if (isStale()) return;
          joinBtn.disabled = true;
          const { data: joinUrl, error: joinErr } = await client.rpc("live_session_meeting_url", { p_session_id: s.id });
          if (isStale()) return;
          joinBtn.disabled = false;
          if (joinErr || !joinUrl) { alert("اللينك مش متاح دلوقتي — كلّم المستر."); return; }
          window.open(joinUrl, "_blank", "noopener");
        });
        item.appendChild(joinBtn);
      } else if (sNow < sOpen) {
        item.appendChild(mk("p", "exam-muted", "زرار الدخول بيفتح قبل الحصة بـ١٠ دقايق."));
      }
      /* v1104 — بعد الحصة: رابط التسجيل، ولينك الدرس اللي اتعمل من الحصة. */
      if (s.recording_url) {
        const recLink = mk("a", "", "شوف التسجيل");
        recLink.href = s.recording_url; recLink.target = "_blank"; recLink.rel = "noopener";
        item.appendChild(recLink);
      }
      if (s.lesson_id) {
        const lessonLink = mk("a", "", "الدرس");
        lessonLink.href = "course.html#l-" + s.lesson_id;
        item.appendChild(lessonLink);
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


  /* من بقايا اللوحة القديمة اللي ليها استخدام في الصفحة */
  async function isAdminAccount(user) {
    if (!user || !user.id) return false;
    const { data } = await client.from("admins").select("user_id").eq("user_id", user.id).maybeSingle();
    return !!data;
  }
  function downloadCsv(rows, name) {
    const esc = function (v) { v = String(v == null ? "" : v); return '"' + v.replace(/"/g, '""') + '"'; };
    const csv = "\uFEFF" + rows.map(function (r) { return r.map(esc).join(","); }).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = name + ".csv";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  async function loadAdmin(user, admin, perm, generation) {
    const isStale = function () { return !isCurrentProfile(generation, user && user.id); };
    if (isStale()) return;
    if (typeof admin !== "boolean") admin = await isAdminAccount(user);
    if (isStale()) return;
    if (!admin) return;
    /* بلوك «أدوات المدرّس بقت في لوحة التحكم» اتشال من فوق صفحة كورساتي
       (كريم طلب ده 24 ديسمبر): كان بيقابله كل مرة وبيضايقه. لوحة التحكم
       متاحة من زرار «أدوات الصف» جوه الصفوف زي الأصل. */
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
      grp: (f.elements.grp && f.elements.grp.value) || null,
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
    const permPromise = window.EnglirisePerm
      ? withTimeout(window.EnglirisePerm.load(user), "انتهت مهلة تحميل صلاحيات المنصة.", 12000).catch(function () { return null; })
      : null;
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
    /* بنعلن حالة الأدمن لكل السكربتات التانية عشان اللي بيخص الأدمن بس
       (زي admin-console.js) ميتحمّلش على جهاز الطالب أصلاً. */
    window.__engIsAdmin = !!admin;
    if (isStale()) return;
    if (user.user_metadata && (user.user_metadata.student_type || user.user_metadata.parent_phone)) {
      client.rpc("apply_signup_extras").then(function () {}, function () {});
    }
    const perm = permPromise ? await permPromise : null;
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
    setSignedInView(true);
    try { requestAnimationFrame(function(){ try { dashboard.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) {} }); } catch (e) {}
    const grades = { grade10: "أولى ثانوي", grade11: "تانية ثانوي", grade12: "تالتة ثانوي" };
    /* كارت الحساب: الاسم الأول لو موجود، والرقم سطر صغير تحته.
       الرقم مكان الاسم كان بيخلي الصفحة تقرا «أهلًا، 0101…». */
    paintAccountCard(data.full_name, user);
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
      /* زرار «كورساتي» في كارت الحساب ليه لافتة ثابتة؛ بنغيّر الرابط بس.
         الزرار اللي بيتولّد لوحده (مش موجود في الصفحة) بيفضل بلافتته الطويلة. */
      if (!go.hasAttribute("data-fixed-label")) {
        go.firstChild.textContent = hasGrade
          ? t("كمّل مذاكرتك: دروس وامتحانات " + (grades[data.grade] || ""), "Continue studying: lessons and exams")
          : t("افتح صفحة الكورسات", "Open the courses page");
      }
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
    /* جلسة سارية على صفحة الدخول: بنقف على كارت الحساب. التحويل التلقائي على
       «كورساتي» اتشال بقرار كريم — هو اللي بيضغط زرار «كورساتي» بنفسه. */
    /* طالب جديد خلّص تسجيله للتو (عادي أو بجوجل): على كورس صفه على طول.
       من غير صف: رسالة واضحة إنه يكلّم أ/ كريم يحدد صفه. */
    let justSignedUp = false;
    try { justSignedUp = sessionStorage.getItem("eng_just_signup") === "1"; } catch (e) {}
    if (justSignedUp && !admin) {
      try { sessionStorage.removeItem("eng_just_signup"); } catch (e) {}
      /* صف الطالب ممكن ما يكونش لسه رجع في البروفايل بعد التسجيل مباشرة، فبنقع
         على الصف اللي اختاره في التسجيل. من غير صف خالص مش بنوديه على كورس:
         بنوديه صفحة الكورسات يختار صفه (28 ديسمبر). */
      let signupGrade = "";
      try { signupGrade = sessionStorage.getItem("eng_signup_grade") || ""; } catch (e) {}
      try { sessionStorage.removeItem("eng_signup_grade"); } catch (e) {}
      const g = data.grade || signupGrade;
      if (g) { location.replace("course.html?grade=" + encodeURIComponent(g)); return; }
      say(t("حسابك اتعمل ✓ — اختار صفّك عشان نفتح لك دروسك.", "Account created ✓ — pick your grade to open your lessons."), "success");
      location.replace("courses.html");
      return;
      say(t("حسابك اتعمل ✓ — كلّم مستر كريم يحدد صفّك عشان تفتح دروسك.", "Account created ✓ — ask Mr. Kareem to set your grade to open your lessons."), "success");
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
    paintAccountCard(user.user_metadata && user.user_metadata.full_name, user);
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
    if (error) return say(arErr(error.message), "error");
    recoveryForm.hidden = true;
    recoveryForm.reset();
    history.replaceState(null, "", window.location.pathname);
    await loadProfile(data.user);
    say("تم تغيير كلمة المرور بنجاح.", "success");
  });


  const PHONE_DOMAIN = "gmail.com"; // internal login identity only; no emails are sent to it
  function phoneToEmail(raw) {
    /* بنحوّل الأرقام العربية-الهندية (٠١٢…) والفارسية (۰۱۲…) لإنجليزي.
       الأرقام الإنجليزية بتفضل زي ما هي — الشرط بيطابق نطاق 1632-1641 بس. */
    let d = String(raw).replace(/[\u0660-\u0669]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1632 + 48); })
      .replace(/[\u06F0-\u06F9]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 1776 + 48); }).replace(/\D/g, "");
    if (d.indexOf("0020") === 0) d = d.slice(4);
    if (d.length === 12 && d.indexOf("20") === 0) d = "0" + d.slice(2);
    if (d.length === 10 && d.charAt(0) === "1") d = "0" + d;
    if (!/^01[0125]\d{8}$/.test(d)) return null;
    return { phone: d, email: "englirise." + d + "@" + PHONE_DOMAIN };
  }
  /* الاسم الأول بس لسطر الترحيب؛ الاسم الكامل بيفضل في «بياناتي». */
  function firstNameOf(full) {
    const v = String(full == null ? "" : full).trim();
    if (!v) return "";
    return v.split(/\s+/)[0] || "";
  }
  /* مسجل دخول؟ نخفي كارت الدخول (العنوان + التابات + الفورم) ويفضل كارت الحساب. */
  function setSignedInView(on) {
    const panel = document.getElementById("student-auth");
    if (panel) panel.classList.toggle("is-signed-in", !!on);
  }
  function paintAccountCard(fullName, u) {
    setSignedInView(true);
    const w = document.getElementById("student-welcome");
    const fn = firstNameOf(fullName);
    if (w) w.textContent = fn ? t("أهلًا، " + fn, "Hi, " + fn) : t("أهلًا بك", "Welcome");
    const d = document.getElementById("student-details");
    if (d) d.textContent = userPhone(u) || "";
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
    if (/not confirmed/i.test(msg)) return "الحساب مش مفعّل. كلّم الأستاذ.";
    if (/password should be/i.test(msg)) return "كلمة المرور ضعيفة. اكتب 8 أحرف على الأقل.";
    if (/rate limit|too many/i.test(msg)) return "محاولات كتير. استنى شوية وجرّب تاني.";
    if (/banned|blocked|disabled/i.test(msg)) return "الحساب ده موقوف. كلّم الأستاذ.";
    if (/user not found|no user/i.test(msg)) return "الرقم ده مش مسجّل عندنا. اعمل حساب جديد.";
    if (/captcha/i.test(msg)) return "مشكلة في التحقق الأمني من السيرفر. كلّم الأستاذ.";
    if (/invalid/i.test(msg) && /email/i.test(msg)) return "تعذر إنشاء الحساب (خطأ في إعداد النظام). ابلغ الأستاذ.";
    if (/network|fetch|timeout|timed out|failed to fetch|offline/i.test(msg)) return "النت واقع عندك دلوقتي. اتأكد من الاتصال وجرّب تاني.";
    /* أي رسالة تانية جاية من السيرفر بالإنجليزي مبتوصلش للطالب زي ما هي.
       الرسالة العربي اللي بنبعتها إحنا بتفضل زي ما هي. */
    if (/[\u0600-\u06FF]/.test(msg)) return msg;
    return "حصلت مشكلة مؤقتة. جرّب تاني بعد لحظة، ولو فضلت كلّم مستر كريم على واتساب.";
  }

  loginForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = new FormData(loginForm);
    /* حالة تحميل واضحة: الزرار بيتقفل ويبان عليه سبينر، والرسالة بتعدّ الثواني. */
    const loginBtn = loginForm.querySelector('button[type="submit"]');
    let waitTick = null, waitFrom = 0;
    function startWait() {
      if (loginBtn) { loginBtn.disabled = true; loginBtn.classList.add("is-busy"); loginBtn.setAttribute("aria-busy", "true"); }
      if (waitTick) return;
      waitFrom = Date.now();
      waitTick = setInterval(function () {
        /* أول ما كارت الحساب يظهر الحالة خلصت: بنوقف العدّاد وبنرجّع الزرار
           بدل ما الرسالة تفضل تقول «بندخّلك» والكارت ظاهر تحتها (٣٠ ديسمبر). */
        if (dashboard && !dashboard.hidden) { stopWait(); return; }
        const s = Math.round((Date.now() - waitFrom) / 1000);
        if (s >= 4) say("بندخّلك… لسه بنحاول (" + s + " ثانية). استنى ومتقفلش الصفحة.", "");
      }, 1000);
    }
    function stopWait() {
      if (waitTick) { clearInterval(waitTick); waitTick = null; }
      if (loginBtn) { loginBtn.disabled = false; loginBtn.classList.remove("is-busy"); loginBtn.setAttribute("aria-busy", "false"); }
    }
    const id = phoneToEmail(form.get("phone"));
    if (!id) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).", "error");
    say("جارٍ تسجيل الدخول...");
    startWait();
    /* The box is slow: on a busy minute the auth call can take 20s. Show that we
       are still working instead of failing at 12s, and only give up at 45s.
       A temporary failure (gateway 5xx, socket died, the database saying it could
       not answer) is retried twice with a pause: it is usually the box, not the
       password. A wrong password or an unknown number is the server answering, so
       that is never retried. */
    /* A stale session from another account makes the new sign-in fight it. */
    const staleSession = window.engStoredSession ? window.engStoredSession() : null;
    if (staleSession && staleSession.user && String(staleSession.user.email || "") !== id.email) clearStoredSession();
    function temporary(e) {
      if (!e) return false;
      const m = String(e.message || "") + " " + String(e.status || "");
      if (/invalid login credentials|already registered|not confirmed|password should be|rate limit/i.test(m)) return false;
      return true;
    }
    /* توكن التحقق (Turnstile) بيتصرف مرة واحدة وبينتهي بعد دقايق. لو الطالب ساب
       الصفحة مفتوحة شوية أو المحاولة الأولى فشلت، التوكن يبقى مستعمل والسيرفر
       بيرفضه برسالة captcha. قبل كده كنا بنعيد المحاولة بنفس التوكن فبتفشل تاني
       والطالب يشوف رسالة إنجليزي مش مفهومة. دلوقتي بنعمل reset ونجيب توكن جديد. */
    let signIn = null;
    /* التحقق الأمني (Cloudflare Turnstile) اتقفل من سوبابيز بقرار كريم
       (٢٦ ديسمبر ٢٠٢٦): كان بيوقف الدخول على شبكات كتير لأنه بياخد ١٨+ ثانية
       يدّي توكن، والطلب من غيره بيترفض. فمفيش توكن، ومفيش انتظار، ومفيش أي
       رسالة تحقق أمني في صفحة الدخول. بنعيد المحاولة مرة واحدة لو ده عطل
       مؤقت في الشبكة (مش كلمة مرور غلط). */
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        signIn = await withTimeout(client.auth.signInWithPassword({
          email: id.email,
          password: String(form.get("password"))
        }), "auth_timeout", 45000);
      } catch (e) {
        signIn = null;
        if (attempt >= 2) break;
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
    if (!signIn) {
      stopWait();
      say("السيرفر مش بيرد دلوقتي. جرّب تاني بعد شوية.", "error");
      return;
    }
    const { data, error } = signIn;
    /* التوكن بيتصرف مرة واحدة: بعد أي محاولة فاشلة (كلمة مرور غلط مثلًا) لازم
       نجيب توكن جديد، وإلا المحاولة اللي بعدها تترفض كـ«captcha» وتستنى دورة
       إعادة محاولة كاملة. ده كان أهم سبب إن الدخول «بيتأخر». */
    if (error) { stopWait(); return say(arErr(error.message), "error"); }
    say("تم الدخول ✓ — بنجهّز حسابك…", "success");
    try { if (window.EnglirisePerm && window.EnglirisePerm.load) window.EnglirisePerm.load(data.user); } catch (e) {}
    try { await loadProfile(data.user); } finally { stopWait(); }
    /* بعد الدخول بنفضل على كارت الحساب — مفيش تحويل تلقائي (قرار كريم). */
  });

  /* نسخة سياسة الاشتراك اللي الطالب بيوافق عليها في التسجيل.
     لو النص اتغير جوهريًا، غيّر التاريخ ده عشان تعرف مين وافق على أنهي نسخة. */
  const POLICY_VERSION = "2026-12-17";

  signupForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    const form = new FormData(signupForm);
    say("جارٍ إنشاء الحساب...");
    const id = phoneToEmail(form.get("phone"));
    if (!id) return say("اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).", "error");
    const fullName = String(form.get("full_name")).trim();
    const grade = String(form.get("grade"));
    /* الصف اللي الطالب اختاره في الخطوة الأولى بنحفظه، لأن البروفايل بعد التسجيل
       ممكن يرجع من غير grade فيتحول الطالب على course.html من غير صف ويقعد
       على «جاري التحميل» للأبد (28 ديسمبر). */
    try { sessionStorage.setItem("eng_signup_grade", grade || ""); } catch (e) {}
    const password = String(form.get("password"));
    const parentRaw = String(form.get("parent_phone") || "").trim();
    let parentId = null;
    if (parentRaw) {
      parentId = phoneToEmail(parentRaw);
      if (!parentId) return say("رقم ولي الأمر مش مظبوط (11 رقم يبدأ بـ 01). سيبه فاضي لو مش عايز تكتبه.", "error");
      if (parentId.phone === id.phone) return say("رقم ولي الأمر لازم يكون غير رقم موبايلك.", "error");
    }
    /* التسجيل من غير توكن تحقق كمان — التحقق الأمني اتقفل من سوبابيز
       (قرار كريم، ٢٦ ديسمبر ٢٠٢٦) عشان الدخول ما يتعطّلش على شبكات بطيئة. */
    const upRes = await client.auth.signUp({
      email: id.email,
      password: password,
      options: {
        data: { full_name: fullName, grade: grade, level: String(form.get("level") || "") || undefined, phone: id.phone, parent_phone: parentId ? parentId.phone : undefined, policy_version: POLICY_VERSION }
      }
    });
    const { data, error } = upRes;
    if (error) return say(arErr(error.message), "error");
    if (data.session) {
      /* بعد التسجيل بنوديه على كورس صفه على طول (تحت في loadProfile) */
      try { sessionStorage.setItem("eng_just_signup", "1"); } catch (e) {}
      say("تم إنشاء الحساب. جاري تجهيز ملفك...", "success");
      /* الموافقة بتتسجل على البروفايل (الدالة على السيرفر بتكتبها من الميتاداتا،
         والسطر ده بيأكدها لو الطالب عنده جلسة على طول). */
      try {
        /* قرار كريم: الترتيب يظهر للكل من أول يوم، والطالب هو اللي يخفي نفسه.
           العمود افتراضيًا false في قاعدة البيانات، فبنفتحه هنا وقت التسجيل. */
        await client.from("profiles").update({ policy_version: POLICY_VERSION, policy_accepted_at: new Date().toISOString(), show_on_class_board: true }).eq("id", data.user.id);
      } catch (e) {}
      /* لو الحساب ده جاي من جوجل: بنحفظ الإيميل (ده اللي بيعرّف الحساب كـ«مربوط»)
         وبنبدأ ربط جوجل على طول. */
      const gPending = pendingGoogle();
      if (gPending && gPending.email) {
        try { await client.from("profiles").update({ contact_email: gPending.email }).eq("id", data.user.id); } catch (e) {}
        try { sessionStorage.removeItem("google_pending"); } catch (e) {}
        /* الرجوع من جوجل صفحة جديدة: الفلاج ده هو اللي بيعرّفنا إنه بيكمّل
           تسجيل، عشان نوديه على كورس صفه بدل ما يقف على لوحة الحساب. */
        try { sessionStorage.setItem("eng_just_signup", "1"); } catch (e) {}
        say("حسابك اتعمل ✓ — بنربط جيميلك دلوقتي…", "success");
        try {
          await client.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
          return;
        } catch (e) {}
        say("حسابك اتعمل ✓ — اربط جيميلك من صفحة الملف الشخصي في أي وقت.", "success");
      }
      await loadProfile(data.user);
    } else {
      showTab("login");
      say("تم إنشاء الحساب. سجّل دخولك برقم الموبايل وكلمة المرور.", "success");
    }
  });

  /* الطلبة بيسجلوا بالموبايل ومفيش عندهم إيميل، فإعادة التعيين بالإيميل مش حل.
     بنعرض رسالة واضحة + زرار واتساب برسالة جاهزة فيها رقم الطالب. */
  window.__engForgotHandlerInstalled = true;
  document.getElementById("forgot-password")?.addEventListener("click", function () {
    const phoneInput = loginForm.querySelector('input[name="phone"]');
    let phone = phoneInput ? String(phoneInput.value || "").replace(/\D/g, "") : "";
    if (phone.startsWith("20")) phone = "0" + phone.slice(2);
    const msg = "السلام عليكم مستر كريم، أنا طالب على Englirise ونسيت كلمة المرور بتاعتي."
      + (phone ? (" رقم الموبايل بتاعي: " + phone + ".") : "")
      + " ممكن تعملي كلمة مرور جديدة؟";
    const wa = window.engWa ? window.engWa(msg) : "https://wa.me/201558582141?text=" + encodeURIComponent(msg);
    say("كلمة المرور بتتغير عن طريق مستر كريم. اضغط الزرار تحت وابعتله الرسالة الجاهزة وهو هيغيّرها لك.", "success");
    const old = document.getElementById("forgot-wa");
    if (old) old.remove();
    const a = document.createElement("a");
    a.id = "forgot-wa";
    a.className = "btn";
    a.href = wa;
    a.target = "_blank";
    a.rel = "noopener";
    a.textContent = "اطلب كلمة مرور جديدة على واتساب";
    a.style.cssText = "display:inline-block;margin-top:10px";
    const host = document.getElementById("auth-message") || document.querySelector(".auth-message");
    if (host && host.parentNode) host.parentNode.insertBefore(a, host.nextSibling);
    else if (loginForm) loginForm.appendChild(a);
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
    showCourses(false); adminPanel.hidden = true;
    setSignedInView(false);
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
      showCourses(false); adminPanel.hidden = true;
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
