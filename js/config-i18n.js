var CONFIG = {
  whatsapp: "https://wa.me/201558582141?text=%D8%B9%D8%A7%D9%8A%D8%B2%20%D8%A3%D8%B9%D8%B1%D9%81%20%D8%AA%D9%81%D8%A7%D8%B5%D9%8A%D9%84%20%D8%A7%D9%84%D8%A7%D8%B4%D8%AA%D8%B1%D8%A7%D9%83%20%D9%81%D9%8A%20%D9%83%D9%88%D8%B1%D8%B3%D8%A7%D8%AA%20Englirise",
  telegram: "https://t.me/+201558582141",
  youtube: "https://youtube.com/@englirisekareemfarrag?si=IuMA9s7EIcxjmHI4",
  facebook: "https://www.facebook.com/share/1NAsK1J85s/",
  instagram: "https://www.instagram.com/englirise__kareem_farrag?evlk=ajA2Ym0wcTlweXg2",
  stats: []
};

(function () {

  var currentLang = "ar";
  var arToEn = {
    "💬 اسأل عن الدرس":"💬 Ask about the lesson",
    "كلّم مستر كريم على واتساب":"Message Mr Kareem on WhatsApp",
    "خروج من الحساب":"Sign out",
    "أفضل نتيجة ليك 🏅":"Your best score 🏅",
    "اعمل مجموعتك":"Start your group",
    "عندك كود؟":"Have a code?",
    "نماذج امتحانات السنين":"Past exam papers",
    "أخطاء بنقع فيها 🚩":"Common mistakes 🚩",
    "📄 حل نموذج امتحان كامل بالوقت":"📄 Do a full timed past paper",
    "🔁 راجع أخطاءك ونقاط ضعفك":"🔁 Review your mistakes and weak spots",
    "📄 نماذج امتحانات السنين":"📄 Past exam papers",
    "لسه مفيش نماذج مرفوعة. المستر هيرفعها قريب.":"No past papers uploaded yet. Mr Kareem will add them soon.",
    "أخطاء شائعة في الإنجليزي — الغلط، الصح، وليه. راجعها قبل الامتحان.":"Common mistakes in English — what is wrong, what is right, and why. Review them before the exam.",
    "مجموعة صغيرة من صفّك (٨ كتير) بتتنافسوا على النقاط. الأسماء الأولى بس.":"A small group from your grade (8 at most) compete for points. First names only.",
    "لسه مفيش امتحانات على حسابك. أول امتحان تخلصه هتلاقي هنا أعلى درجة، أسرع امتحان، وأحسن أسبوع ليك.":"No exams on your account yet. Once you finish your first exam you will see your best score, your fastest exam and your best week here.",
    /* ---- صفحة الدرس وشريط التابات (v100) ---- */
    "ملف الطالب":"Student profile",
    "كورساتي":"My courses",
    "الباقات":"Plans",
    "الترتيب":"Leaderboard",
    "اسأل عن الدرس":"Ask about the lesson",
    "كمّلنا الفيديو من آخر مكان وقفت عنده ⏯":"We carried on from where you stopped ⏯",
    "مفيش":"None",
    "واجب البيت":"Homework",
    "شوف نموذج الإجابة":"Show the model answer",
    "اخفي نموذج الإجابة":"Hide the model answer",
    "خلصت الواجب":"I've done the homework",
    "قيّم الدرس:":"Rate the lesson:",
    "☆ أضف للمفضلة":"☆ Add to favourites",
    "★ في المفضلة (اضغط للإزالة)":"★ Saved (tap to remove)",
    "أسئلة على الدرس":"Questions on this lesson",
    "مفيش أسئلة منك على الدرس ده لسه.":"You haven't asked anything about this lesson yet.",
    "تدريب محادثة 🎙":"Speaking practice 🎙",
    "سؤال المحادثة":"Speaking question",
    "🔊 اسمع السؤال":"🔊 Hear the question",
    "إعادة التسجيل":"Record again",
    "إرسال للأستاذ":"Send to the teacher",
    "اسمع تسجيلك أو أعده قبل الإرسال. لن يُرفع صوتك إلى المنصة إلا بعد الضغط على «إرسال للأستاذ».":"Listen to your recording, or redo it, before sending. Your voice is only uploaded when you press \u201cSend to the teacher\u201d.",
    "اسمع السؤال بالإنجليزية، جاوب بصوتك، واسمع تسجيلك قبل إرساله للأستاذ.":"Listen to the question in English, answer in your own voice, then listen back before sending it to the teacher.",
    "ملاحظاتي الخاصة":"My notes",
    "احفظ الملاحظة":"Save the note",
    "🚀 نظام صفر تراكم — خطتك اليومية":"🚀 Zero-backlog system — your daily plan",
    "هنوزّع الدروس المتبقية على أيامك بالتساوي، وكل درس له اختبار ومراجعة. علّم على كل مهمة بعد ما تخلصها عشان تتابع تقدمك.":"The lessons left are spread evenly over your days, and every lesson has a test and a review. Tick each task once you finish it so you can follow your progress.",
    "أعد ترتيب الخطة":"Re-plan",
    "إعادة الترتيب":"Re-plan",
    "🔁 مراجعة أسبوعية للأخطاء":"🔁 Weekly review of your mistakes",
    "🔁 مراجعة عامة وتثبيت الكلمات والقواعد":"🔁 General review: vocabulary and grammar",
    "مفيش مهام النهاردة. خد نفس وارجع بكرة.":"Nothing due today. Take a breath and come back tomorrow.",
    "التقدم محفوظ على الجهاز":"Progress is saved on this device",
    "افتح":"Open",
    "افتح الكورس":"Open the course",
    "حفظ الاسم":"Save name",
    "حفظ الرقم":"Save number",
    "حفظ الإيميل":"Save email",
    "تغيير كلمة المرور":"Change password",
    "الإطار الأساسي":"Classic frame",
    "إطار ذهبي":"Gold frame",
    "إطار زمردي":"Emerald frame",
    "إطار الأسطورة":"Legend frame",
    "ثيم فيروزي":"Turquoise theme",
    "ثيم بنفسجي":"Purple theme",
    "ثيم غروب":"Sunset theme",
    "شهادة كلاسيك":"Classic certificate",
    "شهادة ملكية":"Royal certificate",
    "شروط الاستخدام":"Terms of use",
    "حل أهم أسئلة الكلمات — ثالثة ثانوي أزهر":"Key vocabulary questions — Azhar Grade 12",
    "الحالة الثالثة Third Conditional":"The Third Conditional",
    "الرئيسية":"Home",
    "تالتة ثانوي":"Grade 12",
    "اللي جوه الكورس، والسعر، قبل ما تعمل حساب.":"What's inside the course, and the price, before you create an account.",
    "وحدات":"units",
    "دروس":"lessons",
    "سؤالًا":"questions",
    "ملفات":"files",
    "مجاني":"Free",
    "مجانًا":"Free",
    "أهم كلمات منهج ثالثة ثانوي أزهر — مراجعة كاملة":"Key vocabulary for the Azhar Grade 12 syllabus — full review",
    "أول درس في الكورس — بتشوفه من غير حساب، وباقي الدروس بعد الاشتراك.":"The first lesson in the course — watch it without an account; the rest come with a subscription.",
    "شاهد الدرس":"Watch the lesson",
    "الشهر — وحدتين، و290 للشهرين، و400 لـ٣ شهور، و450 للترم":"The month — two units, 290 for two months, 400 for three months, 450 for the term",
    "نزّل الملزمة قبل الحصة. الملف PDF وبيفتح على أي جهاز.":"Download the sheet before class. It is a PDF and opens on any device.",
    "ملف واحد":"One file",
    "مفيش ملزمة مرفوعة للدرس ده لسه.":"No sheet has been uploaded for this lesson yet.",
    "جاوب وشوف نتيجتك على طول":"Answer and see your score right away",
    "كلمات الوحدة · النجاح من ٦٠٪":"Unit words · 60% to pass",
    "رأيك في الدرس":"Your feedback on the lesson",
    "دقيقة من وقتك تساعدنا نحسّن الدرس":"A minute of your time helps us improve the lesson",
    "أدوات الدرس: ملاحظاتي، ملخص، أسئلة":"Lesson tools: my notes, summary, questions",
    "بنجهّز أسئلة الدرس…":"Loading the lesson questions…",
    "بنجهّز كلمات التسميع…":"Loading the recitation words…",
    "التسميع":"Recitation",
    "ملزمة":"Sheet",
    "تمرين":"Practice",
    "تسميع":"Recitation",
    "فيديو":"Video",
    "العام كامل، بيساوي أكتر من ٧ شهور":"The full year, worth more than 7 months",
    "أسبوع تجربة":"Trial week",
    "اعمل حسابك وابدأ":"Create your account and start",
    "اختار الشهر":"Choose the month",
    "اختار":"Choose",
    "من البطاقات، ودروس كل شهر مكتوبة تحت وحدتها. الفيديوهات والملفات بتفتح بعد الاشتراك.":"From the cards; each month's lessons are listed under its unit. Videos and files unlock after you subscribe.",
    "مختار ✓":"Selected ✓",
    "بعد الاشتراك":"After subscribing",
    "سجّل دخولك واشترك في الشهر الأول":"Sign in and subscribe to month one",
    "اختار الشهر ده":"Choose this month",
    "كل درس فيه شرح وملف PDF وتدريب بتصحيح فوري — الدروس بتيجي بفيديو شرح أو بمذكرة مكتوبة وكويز، والامتحانات بتتصحح فورًا.":"Every lesson has a handout PDF and practice with instant marking — some come as a video lesson, some as a written memo and a quiz. Exams are marked instantly.",
    "👥 مجموعات دراسة":"👥 Study groups",
    "الأسئلة":"Questions",
    "الملفات":"Files",
    "الشهور":"Months",
    "اختيار الإجابة الصح.":"Choose the correct answer.",
    "اختار الإجابة الصح.":"Choose the correct answer.",
    "الدروس":"Lessons",
    "السطر":"Line",
    "🔒 سجّل دخول عشان تسمع المقطع":"🔒 Sign in to hear the clip",
    "جاوبت":"You answered",
    "مراجعة الوحدة":"Unit review",
    "دقيقة":"minute",
    "· صح":"· correct",
    "جرّب دروس مجانية بدون تسجيل":"Try free lessons without signing up",
    "عدد الأسئلة":"Number of questions",
    "رجوع للامتحانات":"Back to exams",
    "حذف":"Delete",
    "لسه":"Not yet",
    "▶ شغّل المقطع دلوقتي":"▶ Play the clip now",
    "الجمل":"Sentences",
    "المقطع مش متاح دلوقتي — دوس تاني":"The clip isn't available right now — tap again",
    "تسجيل الدخول / حساب جديد":"Sign in / Create account",
    "درسًا":"lessons",
    "تم النسخ":"Copied",
    "تعذر الحفظ:":"Couldn't save:",
    "أهلًا،":"Welcome,",
    "اكتب رقم موبايل مصري صحيح (11 رقم يبدأ بـ 01).":"Enter a valid Egyptian mobile number (11 digits starting with 01).",
    "إنجاز الخطة الأسبوعية":"Weekly plan progress",
    "الوحدتان":"Units",
    "اختبار نهاية الوحدة":"Unit final test",
    ": وصّلت":"You reached:",
    "▶ شغّل المقطع":"▶ Play the clip",
    "وصّل كل كلمة بتعريفها.":"Match each word with its meaning.",
    "كل جملة لمين؟":"Who says each sentence?",
    "رتّب الجمل بالترتيب اللي بتسمعه.":"Put the sentences in the order you hear them.",
    "تمام، خلّصت التمهيد. دوس تشغيل واسمع المقطع مرة واحدة.":"Done with the warm-up. Press play and listen once.",
    "تقرير ولي الأمر":"Parent report",
    "جارٍ التحميل…":"Loading…",
    "بنحمّل الدروس…":"Loading lessons…",
    "ابحث في كورساتك":"Search your courses",
    "الأكسنت الأمريكي":"American accent",
    "الأكسنت البريطاني":"British accent",
    "المسار":"Track",
    "سلّم الاختبار":"Submit the exam",
    "جاوب على كل الأسئلة الأول.":"Answer all the questions first.",
    "ماتحفظش، جرّب تاني.":"It didn't save — try again.",
    "جبت":"You scored",
    "الكورس":"Course",
    "تعذر تشغيل الصوت؛ اقرأ السؤال المكتوب.":"Audio couldn't play; read the written question.",
    "🧘 وضع المذاكرة الهادي":"🧘 Quiet study mode",
    "الطلب مابعتش. جرّب تاني.":"The request didn't go through. Try again.",
    "تدريب من غير وقت":"Untimed practice",
    "جارٍ تحميل الامتحانات...":"Loading exams…",
    "الامتحان":"Exam",
    "جارٍ تحميل الأسئلة...":"Loading questions…",
    "عدد الأسئلة:":"Questions:",
    "الوقت المتبقي:":"Time left:",
    "الإعادة خلصت":"The replay finished",
    "قواعد":"Grammar",
    "عام":"General",
    "الإجابة الصحيحة:":"Correct answer:",
    "المصدر: British Council LearnEnglish — A1 listening.":"Source: British Council LearnEnglish — A1 listening.",
    "المصدر: British Council LearnEnglish — A2 listening.":"Source: British Council LearnEnglish — A2 listening.",
    "المصدر: British Council LearnEnglish — B1 listening.":"Source: British Council LearnEnglish — B1 listening.",
    "من":"of",
    "كل جملة":"Each sentence",
    "اسمع":"Listen",
    "صح":"correct",
    "رجوع للدروس":"Back to lessons",
    "الدرس التالي":"Next lesson",
    "الدرس السابق":"Previous lesson",
    "خلصت":"Finished",
    "ابدأ الدرس":"Start lesson",
    "شوف النتيجة":"See your result",
    "حاول تاني":"Try again",
    "جاري التحميل...":"Loading…",
    "من فضلك اختار إجابة.":"Please choose an answer.",
    "وقت الامتحان":"Exam time",
    "النتيجة":"Score",
    "درجتك":"Your mark",
    "الدرجة":"Mark",
    "من إجمالي":"out of",
    "إجمالي":"Total",
    "الأسئلة المقالية":"Written questions",
    "تصحيح":"Marking",
    "في انتظار التصحيح":"Waiting to be marked",
    "تم التسليم":"Submitted",
    "الواجب":"Homework",
    "واجبات":"Homework",
    "الملفات":"Files",
    "الملف":"File",
    "التحميل":"Download",
    "تنزيل":"Download",
    "فتح":"Open",
    "إغلاق":"Close",
    "رجوع":"Back",
    "التالي":"Next",
    "السابق":"Previous",
    "تم":"Done",
    "حفظ":"Save",
    "حفظت":"Saved",
    "إلغاء":"Cancel",
    "تأكيد":"Confirm",
    "بحث":"Search",
    "الكل":"All",
    "الوحدات":"Units",
    "الدرس":"Lesson",
    "الامتحانات":"Exams",
    "درجاتي":"My grades",
    "التقدم":"Progress",
    "مكتمل":"Completed",
    "لم يبدأ":"Not started",
    "قيد التنفيذ":"In progress",
    "جديد":"New",
    "شرح":"Lesson",
    "شرح المحاضرة":"Lecture",
    "فيديو":"Video",
    "شاهد":"Watch",
    "لم تتم المشاهدة":"Not watched",
    "حل الواجب":"Homework solution",
    "لسه مفيش هنا":"Nothing here yet",
    "امتحانات صفك":"Your grade's exams",
    "ابدأ الامتحان":"Start exam",
    "الحالة":"Status",
    "النتيجة":"Score",
    "درجاتك":"Your grades",
    "عرض":"View",
    "الوحدة":"Unit",
    "دروس الوحدة":"Unit lessons",
    "الدرس":"Lesson",
    "الملف":"File",
    "التمرين":"Practice",
    "شرح مكتوب":"Written explanation",
    "شرح مكتوب · 1 ملف":"Written explanation · 1 file",
    "فيديو الشرح":"Explanation video",
    "خطة مذاكرتي":"My study plan",
    "بنك الأسئلة":"Question bank",
    "الأسئلة":"Questions",
    "السؤال":"Question",
    "مكتمل":"Completed",
    "غير مكتمل":"Not completed",
    "مفتوح":"Open",
    "مقفول":"Locked",
    "متاح":"Available",
    "أكمل":"Complete",
    "ابدأ الآن":"Start now",
    "الأسعار":"Pricing",
    "عرض الكل":"View all",
    "عرض أقل":"Show less",
    "وحدات الكورس":"Course units",
    "إجمالي":"Total",
    "معدل":"Average",
    "أعلى درجة":"Highest score",
    "آخر محاولة":"Last attempt",
    "محاولة":"attempt",
    "محاولات":"attempts",
    "محاضرة":"lecture",
    "محاضرات":"lectures",
    "واجب":"homework",
    "واجبات":"homework",
    "أهلاً":"Welcome",
    "مرحبًا":"Welcome",
    "طلاب":"students",
    "طالب واحد":"1 student",
    "كورس":"course",
    "كورسات":"courses",
    "الإجمالي":"Total",
    "اليوم":"Today",
    "أمس":"Yesterday",
    "الشهر":"Month",
    "السنة":"Year",
    "الرئيسية":"Home",
    "الكورسات":"Courses",
    "الأسعار":"Pricing",
    "تواصل معانا":"Contact us",
    "تسجيل الدخول":"Sign In",
    "الوحدات":"Units",
    "خطتي":"My Plan",
    "الامتحانات":"Exams",
    "درجاتي":"My Grades",
    "واجبات ولايف":"Homework & Live",
    "إنجازاتي":"Achievements",
    "أدواتي":"My Tools",
    "الكلمات والنصوص":"Words & Texts",
    "مجموعاتي":"My Groups",
    "تدريب وإضافات":"Practice & Extras",
    "المزيد":"More",
    "الترتيب":"Ranking",
    "كورساتي":"My Courses",
    "النهاردة ✨":"Today ✨",
    "خلّصت 0 من 9 درس":"Completed 0 of 9 lessons",
    "الدرس الجاي:":"Next lesson:",
    "كل الدروس":"All lessons",
    "غير المكتملة":"Not completed",
    "المكتملة":"Completed",
    "الدروس الجديدة":"New lessons",
    "فلترة الدروس":"Filter lessons",
    "ابحث في الدروس":"Search lessons",
    "دروس":"lessons",
    "درس":"lesson",
    "ملفات":"files",
    "ملف":"file",
    "تدريبات":"practice",
    "تدريب":"practice",
    "امتحانات":"exams",
    "امتحان":"exam",
    "أسئلة":"questions",
    "سؤال":"question",
    "وحدة":"unit",
    "وحدات":"units",
    "بعد الاشتراك":"After subscribing",
    "مجاني":"Free",
    "مش مفعّل":"Not activated",
    "طريقة الاشتراك":"How to subscribe",
    "عرض التفاصيل":"View details",
    "اشترك الآن":"Subscribe now",
    "الشهر الأول":"Month 1",
    "الشهر الثاني":"Month 2",
    "الشهر الثالث":"Month 3",
    "الأسبوع الأول":"Week 1",
    "خطة الأسبوع":"Weekly plan",
    "شغّل فيديو خطة الأسبوع":"Play the weekly-plan video",
    "بنجهّز الفيديو…":"Preparing the video…",
    "ملزمة الدرس":"Lesson sheet",
    "فيديو الدرس":"Lesson video",
    "تمرين على الدرس":"Lesson practice",
    "التسميع":"Recitation",
    "ملخص الدرس":"Lesson summary",
    "افتح الدرس":"Open lesson",
    "خلصت الدرس ✓":"Lesson completed ✓",
    "خلّصت الدرس ✓":"Lesson completed ✓",
    "كمّل من هنا":"Continue from here",
    "درسك الجاي:":"Your next lesson:",
    "ابدأ من هنا":"Start here",
    "جاري التحميل":"Loading",
    "جارٍ التحميل":"Loading…",
    "جاري التحميل…":"Loading…",
    "لسه فاضي":"Nothing here yet",
    "مفيش حاجة هنا لسه":"Nothing here yet",
    "حساب جديد":"Create account",
    "تسجيل الخروج":"Sign Out",
    "ملفي الشخصي":"My profile",
    "الصف الدراسي":"Grade",
    "اختر الصف":"Choose your grade",
    "كلمة المرور":"Password",
    "رقم الموبايل":"Mobile number",
    "أهلًا بك":"Welcome",
    "الوضع الداكن":"Dark mode",
    "الوضع الفاتح":"Light mode",
    "جرّب تاني":"Try again",
    "حاول تاني":"Try again",
    "بنصحح…":"Marking…",
    "الإجابة:":"Answer:",
    "نتيجتك:":"Your score:",
    "صح ✓":"Correct ✓",
    "غلط — الصح:":"Wrong — correct:",
    "صح ولا غلط؟":"True or false?",
    "شغّل المقطع":"Play the clip",
    "شغّل المقطع:":"Play the clip:",
    "بنجهّز المقطع…":"Preparing the clip…",
    "السابق":"Previous",
    "التالي":"Next",
    "اللي بعده":"Next",
    "رجوع":"Back",
    "رجوع للدروس":"Back to lessons",
    "الكلمات":"Words",
    "المفضلة":"Favourites",
    "المراجعة":"Review",
    "الاستماع":"Listening",
    "القراءة":"Reading",
    "الكتابة":"Writing",
    "محادثة":"Speaking",
    "مفردات":"Vocabulary",
    "جرامر":"Grammar",
    "إيديومز":"Idioms",
    "قاموس":"Dictionary",
    "شاراتي":"My badges",
    "شهادتك":"Your certificate",
    "امتحانات صفك":"Your grade's exams",
    "امتحن مستواك":"Test your level",
    "بنك أسئلة":"Question bank",
    "مهارات اللغة":"Language skills",
    "حصة أونلاين":"Online session",
    "إعلانات":"Announcements",
    "تحليلات":"Analytics",
    "أكواد تفعيل":"Activation codes",
    "كود تفعيل":"Activation code",
    "دروس أخرى":"Other lessons",
    "كل الصفوف":"All grades",
    "أولى ثانوي":"Grade 10",
    "تانية ثانوي":"Grade 11",
    "تالتة ثانوي":"Grade 12",
    "مستواي":"My level",
    "تقويمي":"My rating",
    "خلّصت":"Completed",
    "فاضلك":"Remaining:",
    "درس واحد":"1 lesson",
    "ملف واحد":"1 file",
    "جزء واحد":"1 part",
    "أجزاء":"parts",
    "مقفول — فاضل":"Locked — remaining",
    "كلمة اليوم":"Word of the day",
    "قصة الأسبوع":"Story of the week",
    "تحدي الأسبوع":"Weekly challenge",
    "آراء الطلاب":"Student reviews",
    "ابدأ":"Start",
    "افتح":"Open",
    "إخفاء ▴":"Hide ▴",
    "عرض ▾":"Show ▾",
    "ادعُ":"Invite",
    "تحقق":"Check",
    "سلّم":"Submit",
    "اسمع":"Listen",
    "استمع":"Listen",
    "اقرأ النص":"Read the text",
    "الكل":"All",
    "النص":"Text",
    "السكريبت":"Script",
    "السرعة:":"Speed:",
    "كلمة":"word",
    "نقطة":"point",
    "نقاطك":"Your points",
    "مهمتك":"Your task",
    "تطوري":"My progress",
    "أساسي":"Basic",
    "مبتدئ":"Beginner",
    "متوسط":"Intermediate",
    "متقدم":"Advanced",
    "فوق المتوسط":"Above average",
    "بنبعت طلبك…":"Sending your request…",
    "تعذر الحفظ":"Couldn't save",
    "احفظ إجابتي":"Save my answer",
    "ابعت سؤالك":"Send your question",
    "الاقتراحات":"Suggestions",
    "صور المفردات":"Vocabulary images",
    "تدريب سمع":"Listening practice",
    "كويز وتدريب":"Quiz & practice",
    "كويز 5 دقايق":"5-minute quiz",
    "سنين سابقة":"Past years",
    "قبل ما تسمع":"Before you listen",
    "بعد ما تسمع":"After you listen",
    "أسئلة الفهم (":"Comprehension questions (",
    "درس استماع ·":"Listening lesson ·",
    "أقسام الكورس":"Course sections",
    "خلّصت 0 من 9":"Completed 0 of 9",
    "فاضلك 9 دروس وتاخد شهادتك 🎓":"9 lessons left to earn your certificate 🎓",
    "التثبيت":"Install",
    "التثبيت بيفتح بعد ما تبدأ تحلّ تدريبات في الكورس ده. خلّص أول تدريب وارجع هنا.":"Install unlocks after you start practising in this course. Finish your first practice and come back.",
    "مقاطع":"Clips",
    "نطق أمريكي":"American pronunciation",
    "نطق بريطاني":"British pronunciation",
    "شرح صوتي":"Audio explanation",
    "الواجبات 📝":"Homework 📝",
    "إنشاء الحساب":"Create Account",
    "دخول":"Sign In",
    "طالب":"Student",
    "طالب اختبار":"Test student",
    "الرئيسية":"Home","لوحة التحكم":"Dashboard","ليه Englirise؟":"Why Englirise?","بوابة الطالب":"Student Portal",
    "الكورسات":"Courses","إزاي تشترك":"How to Join","أسئلة شائعة":"FAQ","تواصل معانا":"Contact",
    "Raise Your English":"Raise Your English",
    "اتعلّم الإنجليزي بطريقة أوضح وأسهل، من خلال شرح مبسّط وتدريبات ومراجعات للمرحلة الثانوية.":"Learn English with clear explanations, focused practice, and revision for secondary-school students.",
    "اختار صفك وشوف الكورسات":"Choose your grade and explore courses",
    "الوحدات المعلّمة «مجاني» متاحة بدون كود تفعيل. لو ظهر لك كورس مقفول،":"Units marked “Free” are available without an activation code. If a course is locked,",
    "اسألنا على واتساب":"Ask us on WhatsApp",
    "اتعلّم إنجليزي مع":"Learn English with","طالب":"Students","مشاهدة":"Views","مشترك":"Subscribers","كورساتي":"My Courses","رقم الموبايل":"Mobile number","اشترك دلوقتي":"Join Now","استكشف المنصة":"Explore the Platform",
    "ليه Englirise؟":"Why Englirise?","ركّز على الفهم والتطبيق، مش الحفظ وبس.":"Focus on understanding and practice, not memorization alone.",
    "قواعد تتفهم مش تتحفظ، بأمثلة من الامتحان.":"Understand grammar through examples inspired by exam questions.",
    "مفردات بنراجعها بطريقة تخليها تثبت.":"Build vocabulary through meaningful review.",
    "تدريبات متنوعة تساعدك تطبّق اللي اتعلمته وتستعد للامتحان.":"Practice what you learn and prepare for your exams.",
    "بنجهّز تجربة تعليمية متكاملة تجمع الدروس والاختبارات والدرجات في مكان واحد.":"We are preparing a complete learning experience that brings lessons, tests, and grades together.",
    "المرحلة الأولى — التسجيل مفتوح للطلاب":"Phase 1 — Registration open for students","المرحلة الأولى":"Phase 1","التسجيل مفتوح":"Registration open",
    "حساب الطالب":"Student Account","ملف شخصي، بيانات الطالب، وكورسات صفّك.":"A personal profile, student details, and your grade's courses.",
    "الدروس والواجبات":"Lessons & Assignments","شرح منظم بالفيديو وخطة أسبوعية لمتابعة الدروس.":"Organized video lessons and a weekly plan to track lessons.",
    "الاختبارات والدرجات":"Tests & Grades","امتحانات إلكترونية ونتائج محفوظة لمتابعة التقدم.":"Online exams and saved results to track progress.",
    "متابعة المستوى":"Progress Tracking","متابعة إنجازك في الدروس ودرجاتك في الامتحانات.":"Track your lesson completion and exam grades.",
    "قريبًا":"Coming soon","ابدأ الآن":"Start now",
    "تقدر تسجّل دخولك وتشوف دروس صفّك وتحل الامتحانات المنشورة وتتابع درجاتك.":"Sign in to view your grade's lessons, take published exams, and track your results.",
    "اختار صفّك وابدأ. كورسات صفّك بتظهر لك بعد تسجيل الدخول.":"Pick your grade and start. Your grade's courses appear after you sign in.",
    "أولى ثانوي":"Grade 10","تانية ثانوي":"Grade 11","تالتة ثانوي":"Grade 12",
    "أساس قوي في القواعد والقراءة والكتابة.":"Build a strong foundation in grammar, reading, and writing.",
    "قواعد متقدمة وكتابة بمستوى الامتحان.":"Advanced grammar and exam-level writing.",
    "مراجعة شاملة وتدريب مكثف على نظام الامتحان.":"Comprehensive revision and focused exam practice.",
    "شوف الدروس":"View Lessons","إخفاء الدروس":"Hide Lessons",
    "ابدأ في 3 خطوات":"Get Started in 3 Steps","من أول ما تختار كورسك لحد ما تبدأ مذاكرة.":"From choosing your course to starting your learning journey.",
    "اختار كورسك":"Choose Your Course","كلمنا":"Contact Us","ابدأ المذاكرة":"Start Learning",
    "أولى ثانوي أو تانية ثانوي أو تالتة ثانوي.":"Grade 10, Grade 11, or Grade 12.",
    "ابعتلنا على واتساب وهنوضحلك طريقة الاشتراك.":"Message us on WhatsApp and we will explain how to enroll.",
    "شوف الدروس، حل التدريبات، وراجع على طول.":"Watch lessons, complete practice, and keep revising.",
    "أسئلة شائعة":"Frequently Asked Questions","أكتر الأسئلة اللي بتوصلنا.":"Answers to common questions.",
    "الكورسات دي لمين؟":"Who are these courses for?","لطلاب أولى ثانوي وتانية ثانوي وتالتة ثانوي، بشرح مبسط وأمثلة من الامتحان.":"For Grade 10, Grade 11, and Grade 12 students, with clear explanations and exam-style examples.",
    "إزاي أشترك؟":"How can I enroll?","كلمنا على واتساب وهنوضحلك الخطوات.":"Contact us on WhatsApp and we will guide you through the steps.",
    "الدروس نازلة كلها؟":"Are all lessons available?","الدروس بتنزل تباعًا. اللي نزل بيظهر لك في «كورساتي» بعد تسجيل الدخول.":"Lessons are added gradually. Whatever is available appears under “My Courses” after you sign in.",
    "سعر الكورس كام؟":"How much does the course cost?","الأسعار هتتعلن مع فتح التسجيل. تقدر تسأل على واتساب.":"Prices will be announced when enrollment opens. You can ask us on WhatsApp.",
    "ابدأ معانا":"Start with Us","للاستفسار عن الكورسات وطريقة الاشتراك، اختار وسيلة التواصل المناسبة.":"For course and enrollment inquiries, choose your preferred contact method.",
    "تابع Englirise على السوشيال ميديا":"Follow Englirise on Social Media",
    "جميع الحقوق محفوظة.":"All rights reserved.","الصفحات":"Pages",
    "واتساب":"WhatsApp","قناة تيليجرام":"Telegram Channel","قناة يوتيوب":"YouTube Channel",
    "فيسبوك":"Facebook","إنستجرام":"Instagram","يوتيوب":"YouTube","تيليجرام":"Telegram",
    "تابع Englirise على السوشيال ميديا":"Follow Englirise on Social Media",
    "منطقة دخول الطالب":"Student Sign-in Area","أنشئ حسابك أو سجّل دخولك لمتابعة ملفك الدراسي. التسجيل متاح للطلاب فقط في هذه المرحلة.":"Create an account or sign in to view your student profile. Student registration is available in this phase.",
    "تسجيل الدخول":"Sign In","حساب جديد":"Create Account","البريد الإلكتروني":"Email Address","كلمة المرور":"Password","8 أحرف على الأقل":"At least 8 characters",
    "دخول":"Sign In","نسيت كلمة المرور؟":"Forgot password?","الاسم بالكامل":"Full Name","اسم الطالب":"Student name","الصف الدراسي":"Grade",
    "اختر الصف":"Choose your grade","أولى ثانوي":"Grade 10","تانية ثانوي":"Grade 11","تالتة ثانوي":"Grade 12",
    "إنشاء الحساب":"Create Account","أهلًا بك":"Welcome","حسابك جاهز.":"Your account is ready.","تسجيل الخروج":"Sign Out",
    "امتحانات صفك":"Exams for Your Grade","اختر امتحانًا منشورًا لصفك وابدأ الحل.":"Choose a published exam for your grade and begin.","نتايجي":"My Results",
    "لوحة المدير":"Administrator Dashboard","مركز الامتحانات":"Exam Studio","أنشئ امتحانًا، أضف الأسئلة ومفاتيح الإجابة، ثم انشره لطلاب الصف.":"Create an exam, add questions and answer keys, then publish it for the class.","الصف الدراسي":"Grade","مثال: اختبار الوحدة الأولى":"Example: Unit 1 Test","وصف مختصر":"Short description","(اختياري)":"(optional)","موضوعات الامتحان أو تعليمات للطلاب":"Exam topics or instructions for students","سيُنشأ الامتحان كمسودة. انشره بعد إضافة الأسئلة ومفاتيح الإجابة.":"The exam will be created as a draft. Publish it after adding questions and answer keys.","إنشاء مسودة":"Create draft","امتحاناتك":"Your exams","تحديث القائمة":"Refresh list","محرر الأسئلة":"Question editor","اختر مسودة لإضافة الأسئلة؛ الإجابة الصحيحة لا تظهر للطلاب.":"Choose a draft to add questions; correct answers are not shown to students.","الامتحان المراد تحريره":"Exam to edit","ستظهر الأسئلة هنا بعد اختيار امتحان.":"Questions will appear here after you choose an exam.","الاختيارات":"Answer choices","أضف من 2 إلى 8 اختيارات.":"Add 2 to 8 choices.","+ إضافة اختيار":"+ Add choice","اختر الإجابة الصحيحة":"Choose the correct answer","حفظ السؤال":"Save question","أسئلة هذا الامتحان":"Questions in this exam",
    "إنشاء امتحان":"Create an Exam","اختر الصف":"Choose your grade","عنوان الامتحان":"Exam title","وصف مختصر (اختياري)":"Short description (optional)","نشر الامتحان للطلاب":"Publish exam for students",
    "إضافة سؤال وإجابته الصحيحة":"Add a Question and Correct Answer","اختر الامتحان":"Choose an exam","نص السؤال":"Question text","اكتب كل اختيار في سطر مستقل (اختياران على الأقل)":"Enter each option on a separate line (at least two options)","اختيار 1":"Option 1\nOption 2\nOption 3","رقم الإجابة الصحيحة كما تظهر للطالب (يبدأ من 1)":"Correct answer number as shown to the student (starts at 1)","إضافة السؤال":"Add Question",
    "خطتك الأسبوعية":"Your Weekly Plan","تابع دروس الأسبوع وابدأ بالمهام المتأخرة أولًا.":"Track this week's lessons and start with overdue tasks first.","إضافة درس إلى الخطة الأسبوعية":"Add a Lesson to the Weekly Plan","اختر الصف":"Choose your grade","أولى ثانوي":"Grade 10","تانية ثانوي":"Grade 11","تالتة ثانوي":"Grade 12","اختر الكورس":"Choose a course","اختر الدرس":"Choose a lesson","بداية الأسبوع (السبت)":"Week starts (Saturday)","ترتيب الدرس في الأسبوع":"Lesson order this week","إضافة للخطة":"Add to Plan"
  };
  Object.assign(arToEn, {
    "اختيار 1":"Option 1","اختيار 2":"Option 2","اختيار 3":"Option 3","اختيار 4":"Option 4","اختيار 5":"Option 5","اختيار 6":"Option 6","اختيار 7":"Option 7","اختيار 8":"Option 8",
    "الاختيار 1":"Option 1","الاختيار 2":"Option 2","الاختيار 3":"Option 3","الاختيار 4":"Option 4","الاختيار 5":"Option 5","الاختيار 6":"Option 6","الاختيار 7":"Option 7","الاختيار 8":"Option 8",
    "نص الاختيار 1":"Option text 1","نص الاختيار 2":"Option text 2","نص الاختيار 3":"Option text 3","نص الاختيار 4":"Option text 4","نص الاختيار 5":"Option text 5","نص الاختيار 6":"Option text 6","نص الاختيار 7":"Option text 7","نص الاختيار 8":"Option text 8",
    "حذف الاختيار 1":"Remove option 1","حذف الاختيار 2":"Remove option 2","حذف الاختيار 3":"Remove option 3","حذف الاختيار 4":"Remove option 4","حذف الاختيار 5":"Remove option 5","حذف الاختيار 6":"Remove option 6","حذف الاختيار 7":"Remove option 7","حذف الاختيار 8":"Remove option 8"
  });
  Object.assign(arToEn, {
    "نتائج الطلاب":"Student results",
    "راجع الدرجات وأسماء الطلاب حسب الامتحان.":"Review student names and scores by exam.",
    "تصدير CSV":"Export CSV",
    "تحديث النتائج":"Refresh results",
    "تصفية حسب الامتحان":"Filter by exam",
    "كل الامتحانات":"All exams",
    "ملخص الأداء":"Performance summary",
    "الإحصاءات محسوبة من النتائج المحمّلة حاليًا.":"Statistics are based on the results currently loaded.",
    "المحاولات":"Attempts",
    "متوسط الدرجة":"Average score",
    "أعلى نتيجة":"Highest result",
    "أقل نتيجة":"Lowest result",
    "غير متاح":"N/A",
    "ستظهر النتائج بعد أن ينهي الطلاب امتحانًا.":"Results will appear after students complete an exam.",
    "جارٍ تحميل النتائج...":"Loading results...",
    "تعذر تحميل نتائج الطلاب: ":"Could not load student results: ",
    "لا توجد نتائج لهذا الاختيار حتى الآن.":"No results for this selection yet.",
    "الطالب":"Student",
    "امتحان غير متاح":"Exam unavailable",
    "صف غير متاح":"Grade unavailable",
    "تاريخ غير متاح":"Date unavailable",
    "الدرجة: ":"Score: ",
    "تعذر تحميل بعض أسماء الطلاب؛ تظهر معرفات مختصرة بدلًا منها.":"Some student names could not be loaded; shortened IDs are shown instead.",
    "يعرض العرض والتصدير أحدث 100 نتيجة. استخدم التصفية لتضييق القائمة.":"The list and export include the latest 100 results. Use the filter to narrow the list."
  });
  Object.assign(arToEn, {
    "يفتح للطلاب (اختياري، بالتوقيت المحلي)":"Opens for students (optional, local time)",
    "يغلق أمام الطلاب (اختياري، بالتوقيت المحلي)":"Closes for students (optional, local time)",
    "اترك الموعد فارغًا إذا أردت إتاحة الامتحان فور نشره دون موعد إغلاق.":"Leave times blank to make the exam available immediately after publishing, with no closing time.",
    "معاينة الطالب":"Student preview",
    "هذه معاينة فقط؛ لن تُحفظ الإجابات ولن تظهر مفاتيح الإجابة.":"This is a preview only; answers are not saved and answer keys are never shown.",
    "استيراد مجموعة أسئلة من CSV":"Import questions from CSV",
    "راجع الأسئلة قبل الإضافة؛ إذا أخفق سؤال واحد فلن يُضاف أي سؤال.":"Review questions before adding them. If any row is invalid, none will be imported.",
    "الأعمدة: question, option1 إلى option8، correct_index (رقم الاختيار من 1)، unit، difficulty (easy/medium/hard)، explanation. الحد الأقصى 100 سؤال في المرة الواحدة.":"Columns: question, option1 through option8, correct_index (choice number starting at 1), unit, difficulty (easy/medium/hard), explanation. Maximum 100 questions per import.",
    "اختيار ملف CSV":"Choose CSV file",
    "تحميل نموذج CSV":"Download CSV template",
    "أضف نسخة من الأسئلة المستوردة إلى بنك الأسئلة":"Also save imported questions to the question bank",
    "اختر ملفًا لعرض معاينة الأسئلة.":"Choose a file to preview its questions.",
    "استيراد الأسئلة المعروضة":"Import previewed questions",
    "بنك الأسئلة القابل لإعادة الاستخدام":"Reusable question bank",
    "يُفلتر تلقائيًا حسب صف الامتحان. كل سؤال مرفق بمفتاحه وشرحه.":"Filtered automatically by the exam's grade. Each item includes its answer key and explanation.",
    "كل الوحدات":"All units",
    "كل المستويات":"All difficulty levels",
    "بحث في السؤال":"Search question text",
    "اكتب كلمة للبحث":"Enter a search term",
    "تحديث بنك الأسئلة":"Refresh question bank",
    "اختر مسودة امتحان لعرض أسئلة الصف المناسب.":"Choose an exam draft to view questions for its grade.",
    "الوحدة (اختياري)":"Unit (optional)",
    "بدون تحديد وحدة":"No unit",
    "مستوى الصعوبة (اختياري)":"Difficulty (optional)",
    "بدون تحديد":"Not specified",
    "سهل":"Easy",
    "متوسط":"Medium",
    "صعب":"Hard",
    "احفظ السؤال في بنك الأسئلة لاستخدامه لاحقًا":"Save this question to the bank for reuse",
    "الوحدة ":"Unit ",
    "محفوظ في البنك ✓":"Saved in bank ✓",
    "حفظ في بنك الأسئلة":"Save to question bank",
    "موعد الإتاحة للطلاب":"Student availability window",
    "يفتح (التوقيت المحلي)":"Opens (local time)",
    "يغلق (التوقيت المحلي)":"Closes (local time)",
    "حفظ الموعد":"Save schedule",
    "معاينة كطالب":"Preview as student",
    "نسخ الامتحان":"Duplicate exam",
    "نسخة من ":"Copy of ",
    "اكتب عنوان المسودة الجديدة:":"Enter a title for the new draft:",
    "اكتب عنوانًا من 1 إلى 160 حرفًا.":"Enter a title between 1 and 160 characters.",
    "نسخة جديدة دون موعد فتح أو إغلاق.":"A new draft copy was created without opening or closing times.",
    "موعد الإغلاق يجب أن يكون بعد موعد الفتح.":"The closing time must be later than the opening time.",
    "صيغة موعد الفتح أو الإغلاق غير صحيحة.":"The opening or closing date/time is invalid.",
    "تم حفظ موعد الامتحان.":"Exam schedule saved.",
    "تم إنشاء نسخة كمسودة جديدة دون موعد فتح أو إغلاق.":"A new unscheduled draft copy was created.",
    "تعذر حفظ السؤال في البنك: ":"Could not save question to bank: ",
    "تم حفظ السؤال في بنك الأسئلة.":"Question saved to the bank.",
    "تعذر تحميل بنك الأسئلة: ":"Could not load question bank: ",
    "لا توجد أسئلة مطابقة. احفظ أسئلة أو غيّر عوامل التصفية.":"No matching questions. Save questions to the bank or adjust the filters.",
    "صعوبة غير محددة":"Difficulty not set",
    "الإجابة الصحيحة: ":"Correct answer: ",
    "الشرح: ":"Explanation: ",
    "أضف للمسودة":"Add to draft",
    "تمت إضافة نسخة من السؤال إلى المسودة.":"A copy of the question was added to the draft.",
    "تم استيراد ":"Imported ",
    " سؤالًا بنجاح.":" questions successfully.",
    "لم يُستورد أي سؤال. راجع الملف: ":"No questions were imported. Check the file: ",
    "تم استيراد جميع الأسئلة. لم يتم حفظ أي جزء قبل نجاح العملية كاملة.":"All questions were imported; no partial data was saved.",
    "معاينة ":"Preview: ",
    " سؤالًا — لن تُحفظ حتى تضغط استيراد.":" questions — nothing is saved until you choose Import.",
    "تعذر تحميل المعاينة: ":"Could not load preview: ",
    "أضف أسئلة إلى المسودة لعرض معاينة الطالب.":"Add questions to this draft to preview the student view.",
    "جارٍ تجهيز معاينة الطالب...":"Preparing student preview...",
    "جارٍ تحميل بنك الأسئلة...":"Loading question bank...",
    "موعد الفتح أو الإغلاق غير صحيح.":"The opening or closing time is invalid.",
    "الوحدة (اختياري)":"Unit (optional)",
    "الوحدة 1":"Unit 1","الوحدة 2":"Unit 2","الوحدة 3":"Unit 3","الوحدة 4":"Unit 4","الوحدة 5":"Unit 5","الوحدة 6":"Unit 6",
    "إغلاق المعاينة":"Close preview",
    "متاح حتى: ":"Available until: ",
    "السابق":"Previous","التالي":"Next","صفحة ":"Page ","عدد النتائج: ":"Results: ",
    "يوجد نص بعد إغلاق علامة الاقتباس قرب السطر ":"Unexpected text after a closing quote near row ",
    ": يحتوي على بيانات بعد آخر عمود معروف.":": contains data after the last recognized column.",
    "مفاتيح محفوظة: ":"Answer keys: ",
    "سيُحفظ الامتحان كمسودة. انشره بعد إضافة الأسئلة ومفاتيح الإجابة.":"The exam will be created as a draft. Publish it after adding questions and answer keys."
  });
  arToEn["إنجاز الخطة حتى الآن"] = "Plan progress so far";
  arToEn["عندك دروس متأخرة"] = "You have overdue lessons";
  arToEn["دروس متأخرة في خطتك"] = "overdue lessons in your plan";
  arToEn["ابدأ بالأقدم، وسيختفي التنبيه بعد إتمامها."] = "Start with the oldest lesson; this reminder clears once they're complete.";
  arToEn["ابدأ بأقدم درس"] = "Start oldest lesson";
  arToEn["أحسنت! أنهيت كل الدروس المتأخرة."] = "Great job! You finished all your overdue lessons.";
  arToEn["اهتزاز عند إكمال المتأخرات"] = "Vibrate when overdue lessons are completed";
  arToEn["تذكير يومي بالدروس المتأخرة"] = "Daily overdue reminder";
  arToEn["يظهر إشعار مرة واحدة يوميًا عند فتح المنصة إذا كانت لديك دروس متأخرة، ولا يعمل أثناء إغلاقها."] = "Shows once a day when you open the site if lessons are overdue; it won't notify you while the site is closed.";
  arToEn["الإشعارات محظورة في المتصفح. اسمح بها من إعدادات الموقع ثم حاول مرة أخرى."] = "Notifications are blocked in your browser. Allow them in site settings, then try again.";
  Object.assign(arToEn, {
    "6 وحدات منهج":"6 curriculum units",
    "دروس ومفردات وامتحانات":"Lessons, vocabulary, and exams",
    "استكشف المنهج":"Explore the curriculum",
    "ابدأ التسجيل":"Start registration",
  });
  Object.assign(arToEn, {
    "نبّهني عند فتح امتحان قادم":"Notify me when an upcoming exam opens",
    "يعمل التنبيه عند فتح المنصة فقط؛ لا ترسل المنصة إشعارات أثناء إغلاقها.":"Notifications are checked only while the site is open; no alerts are sent while it is closed.",
    "الامتحان مفتوح الآن":"The exam is open now","امتحان متاح الآن: ":"Exam is open: ","افتح المنصة لبدء المحاولة.":"Open Englirise to start your attempt.",
    "يفتح خلال: ":"Opens in: "," يوم ":"d ","يفتح: ":"Opens: ",
    "انتهى وقت إتاحة الامتحان.":"This exam is no longer available.","المتصفح لا يدعم الإشعارات.":"This browser does not support notifications.",
    "مقارنة نتائجك وتحليل مستواك":"Your score history and performance insights","نتائجك السابقة":"Previous results",
    "ستظهر المقارنة بعد تسليم أول امتحان.":"Your comparison will appear after your first submitted exam.",
    "الدقة حسب الوحدة":"Accuracy by unit","أسئلة تحتاج مراجعة":"Questions to review","بدون وحدة":"Unassigned unit",
    "أخطاء: ":"Misses: ","خلط ترتيب الأسئلة":"Shuffle question order","خلط الاختيارات":"Shuffle answer choices",
    "تصدير بنك الأسئلة CSV":"Export question bank CSV","تم تصدير بنك الأسئلة بصيغة CSV.":"Question bank exported as CSV.",
    "تعذر تصدير بنك الأسئلة: ":"Could not export question bank: ",
    "الكورسات بالتفصيل":"All courses","دليل مذاكرة الإنجليزي":"English study guide","أرقام المنصة":"Platform numbers",
    "الدروس المجانية":"Free lessons","تابعنا":"Follow us","بيانات أقل":"Data saver","بيانات أقل ✓":"Data saver ✓",
    "مسار مستقل عن المنهج":"Separate from the curriculum","مهارات اللغة":"Language skills",
    "استماع وقراءة وكتابة ومحادثة، مستوى ورا مستوى، من غير ما تستنى المنهج.":"Listening, reading, writing and speaking, level by level, without waiting for the curriculum.",
    "استماع":"Listening","قراءة":"Reading","كتابة":"Writing","محادثة":"Speaking",
    "أساس قوي في القواعد والقراءة والكتابة.":"A solid base in grammar, reading and writing.",
    "قواعد متقدمة وكتابة بمستوى الامتحان.":"Advanced grammar and exam-level writing.",
  });
  Object.assign(arToEn, {
    "أنشئ حسابك أو سجّل دخولك لمتابعة ملفك الدراسي.":"Create an account or sign in to follow your studies."
  });
  /* النصوص اللي كانت بتفضل عربي في الوضع الإنجليزي على الصفحة الرئيسية */
  Object.assign(arToEn, {
    "مع أستاذ كريم فراج":"With Mr. Kareem Farrag",
    "الصف الأول الثانوي":"Grade 10","الصف الثاني الثانوي":"Grade 11","الصف الثالث الثانوي":"Grade 12",
    "افتح المسار":"Open track",
    "للاستفسار عن الكورسات وطريقة الاشتراك، اختار وسيلة التواصل المناسبة.":"For course and enrolment questions, pick how you would like to reach us.",
    "سياسة الخصوصية":"Privacy policy",
    "ازاي أثبته؟":"How do I install?",
    "افتح الصف":"Open grade",
    "تثبيت":"Install"
  });
  Object.assign(arToEn, {
    "الوحدات المعلّمة «مجاني» متاحة بدون كود تفعيل. الاشتراك 150 جنيه للشهر (وحدتين)، و290 للشهرين، و400 لـ٣ شهور، و450 للترم، و850 للسنة كاملة.":"Units marked “Free” are available without an activation code. A subscription is 150 EGP for a month (two units), 290 for two months, 400 for three months, 450 for a term, and 850 for the full year.",
    "تفاصيل الأسعار":"See pricing"
  });
  Object.assign(arToEn, {
    "Englirise Kareem Farrag. جميع الحقوق محفوظة.":"Englirise Kareem Farrag. All rights reserved.",
    "ثبّت Englirise على موبايلك كأنه تطبيق":"Install Englirise on your phone and use it like an app",
    "للتثبيت: دوس زرار المشاركة ثم «إضافة إلى الشاشة الرئيسية»":"To install: tap Share, then Add to Home Screen",
    "تثبيت":"Install","إغلاق":"Close","مش دلوقتي":"Not now",
    "→ رجوع للصفحة الرئيسية":"← Back to home",
    "→ رجوع":"← Back",
    "أو الدخول بحساب جوجل":"Or sign in with Google",
    /* الصفحة الرئيسية */
    "الأسعار":"Pricing",
    "منصة إنجليزي للمرحلة الثانوية":"An English platform for secondary school",
    "إنجليزي الثانوي: شرح، تدريبات، وامتحانات بتتصحح فورًا":"Secondary English: lessons, practice, and exams marked instantly",
    "دروس بالفيديو، مذكرات وملفات لكل درس، واجبات، وامتحانات على كل وحدة — ومتابعة لتقدمك ودرجاتك خطوة بخطوة، من أولى لتالتة ثانوي مع أستاذ كريم فراج.":"Video lessons, a PDF and files for every lesson, homework, and a unit exam — with your progress and grades tracked step by step, from first to third secondary with Mr. Kareem Farrag.",
    "اعمل حساب وابدأ":"Create an account and start",
    "دخول الطالب":"Student sign-in",
    "اختار مسارك وابدأ التطور":"Choose your path and start improving",
    "اختار الصف أو مسار المهارات، وابدأ رحلتك في الإنجليزي خطوة بخطوة.":"Pick your grade or the language-skills track, and start your English journey step by step.",
    "Englirise Kareem Farrag. جميع الحقوق محفوظة. ·":"Englirise Kareem Farrag. All rights reserved. ·",
    "سياسة الاشتراك":"Subscription policy",
    /* صفحة الدخول والتسجيل */
    "أو":"or",
    "الدخول بحساب جوجل":"Sign in with Google",
    "الخطوة 1 من 2":"Step 1 of 2",
    "بتذاكر إزاي؟ (اختياري)":"How do you study? (optional)",
    "مش مهم":"Not important",
    "بحضر في السنتر":"I attend in person",
    "أونلاين":"Online",
    "رقم ولي الأمر (اختياري)":"Parent phone (optional)",
    "أوافق على":"I agree to",
    "— الاسترداد خلال 5 أيام قبل فتح الدروس، وحساب واحد على جهاز واحد.":"— Refund within 5 days before lessons are opened, one account per device.",
    "رجوع":"Back",
    "كلمة المرور الجديدة":"New password",
    "حفظ كلمة المرور":"Save password",
    "مستر كريم فراج":"Mr. Kareem Farrag",
    /* نصوص الطالب بعد الدخول */
    "يوم متتالي مذاكرة":"day study streak",
    "اختبار تحديد المستوى 🎯":"Level test 🎯",
    "جاوب على شوية أسئلة سريعة ونعرف أنسب مستوى تبدأ منه.":"Answer a few quick questions and we will find the best level for you to start from.",
    "ابدأ الاختبار":"Start the test",
    "تحدي النهاردة ⚡":"Today's challenge ⚡",
    "جارٍ التحميل...":"Loading...",
    "لوحة شرف الصف 🏆":"Class honor board 🏆",
    "ظهّر اسمي في لوحة الشرف":"Show my name on the honor board",
    "الواجبات 📝":"Homework 📝",
    "الحصص اللايف 📡":"Live sessions 📡",
    "كمّل من هنا":"Continue from here",
    "درسك الجاي:":"Your next lesson:",
    "افتح الدرس":"Open the lesson",
    "أوائل الأسبوع":"This week's top students",
    "أعلى 5 في صفك آخر 7 أيام (الاسم الأول والنسبة فقط).":"Top 5 in your class over the last 7 days (first name and percentage only).",
    "لا تُظهر اسمي في اللوحة":"Do not show my name on the board"
  });
  var enToAr = {};
  Object.keys(arToEn).forEach(function (key) { enToAr[arToEn[key]] = key; });
  /* ترجمة العبارات اللي فيها أرقام بتتغيّر (عدّ الدروس والملفات...) */
  var AR_NOUN = { "درس": "lesson", "دروس": "lessons", "ملف": "file", "ملفات": "files", "تدريب": "practice",
    "تدريبات": "practice", "امتحان": "exam", "امتحانات": "exams", "سؤال": "question", "أسئلة": "questions",
    "وحدة": "unit", "وحدات": "units", "جزء": "part", "أجزاء": "parts", "كلمة": "word" };
  function ARD(v) {
    var map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };
    return String(v).replace(/[٠-٩]/g, function (d) { return map[d]; });
  }
  var EN_DAYS = { "السبت":"Sat", "الأحد":"Sun", "الاثنين":"Mon", "الثلاثاء":"Tue", "الأربعاء":"Wed", "الخميس":"Thu", "الجمعة":"Fri" };
  var EN_MONTHS = { "يناير":"January", "فبراير":"February", "مارس":"March", "أبريل":"April", "مايو":"May", "يونيو":"June", "يوليو":"July", "أغسطس":"August", "سبتمبر":"September", "أكتوبر":"October", "نوفمبر":"November", "ديسمبر":"December" };
  /* «السبت ١٩ ديسمبر» ← «Sat 19 December» */
  function weekdayDate(t) {
    var m = t.match(/^(السبت|الأحد|الاثنين|الثلاثاء|الأربعاء|الخميس|الجمعة)\s+(\S+)\s+(\S+)$/);
    if (!m) return null;
    var mon = EN_MONTHS[m[3]];
    if (!mon) return null;
    return EN_DAYS[m[1]] + " " + ARD(m[2]) + " " + mon;
  }
  function enPattern(t) {
    /* الأرقام العربية بتيجي محاطة بعلامات عزل اتجاه (U+2066..U+2069) فبتخلي
       المطابقة تفشل. بنشيلها قبل أي مطابقة. */
    t = t.replace(/[\u2066-\u2069\u200e\u200f]/g, "");
    var m;
    if ((m = t.match(/^الوحدة\s*(\d+)\s*[—-]\s*(.+)$/))) return "Unit " + m[1] + " — " + m[2];
    if ((m = t.match(/^الشهر\s*(الأول|الثاني|الثالث|الرابع|الخامس|السادس)$/))) return ({ "الأول": "Month one", "الثاني": "Month two", "الثالث": "Month three", "الرابع": "Month four", "الخامس": "Month five", "السادس": "Month six" })[m[1]];
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " and " + m[2];
    if ((m = t.match(/^([٠-٩\d]+)\s*دروس في الشهر$/))) return ARD(m[1]) + " lessons a month";
    if ((m = t.match(/^([٠-٩\d]+)\s*دروس$/))) return ARD(m[1]) + " lessons";
    if ((m = t.match(/^([٠-٩\d]+)\s*وحدات$/))) return ARD(m[1]) + " units";
    if ((m = t.match(/^([٠-٩\d]+)\s*سؤالًا$/))) return ARD(m[1]) + " questions";
    if ((m = t.match(/^([٠-٩\d]+)\s*ملفات$/))) return ARD(m[1]) + " files";
    if ((m = t.match(/^([٠-٩\d]+)\s*جنيه$/))) return ARD(m[1]) + " EGP";
    if ((m = t.match(/^(\d+)\s*(درس|دروس|ملف|ملفات|تدريب|تدريبات|امتحان|امتحانات|سؤال|أسئلة|وحدة|وحدات|جزء|أجزاء)$/))) {
      var w = AR_NOUN[m[2]];
      return w ? (m[1] + " " + w) : null;
    }
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)\s*درس$/))) return "Completed " + m[1] + " of " + m[2] + " lessons";
    if ((m = t.match(/^(\d+)\/(\d+)\s*درس$/))) return m[1] + "/" + m[2] + " lessons";
    if ((m = t.match(/^فاضلك\s*(\d+)\s*دروس/))) return m[1] + " lessons left";
    if ((m = t.match(/^خلّصت\s*(\d+)\s*من\s*(\d+)$/))) return "Completed " + m[1] + " of " + m[2];
    if ((m = t.match(/^(\d+)\s*محاضرة\s*·\s*(\d+)\s*تدريب\s*·\s*(\d+)\s*ملف$/)))
      return m[1] + " lectures · " + m[2] + " practice · " + m[3] + " files";
    if ((m = t.match(/^(\d+)\s*جنيه$/))) return m[1] + " EGP";
    if ((m = t.match(/^الوحدتان\s*(\d+)\s*و\s*(\d+)$/))) return "Units " + m[1] + " & " + m[2];
    if ((m = t.match(/^اختبار نهاية الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " final test";
    if ((m = t.match(/^الدرس\s*(\d+)$/))) return "Lesson " + m[1];
    if ((m = t.match(/^الوحدة\s*(\d+)$/))) return "Unit " + m[1];
    if ((m = t.match(/^دروس الوحدة\s*(\d+)$/))) return "Unit " + m[1] + " lessons";
    if ((m = t.match(/^حوالي\s*(\d+)\s*دقيقة$/))) return "About " + m[1] + " minutes";
    if ((m = t.match(/^تمارين\s*\((\d+)\)$/))) return "Exercises (" + m[1] + ")";
    if ((m = t.match(/^خلصت\s*(\d+)\s*من\s*(\d+)\s*مهمة$/))) return "Completed " + m[1] + " of " + m[2] + " tasks";
    if ((m = t.match(/^خطة\s*(\d+)\s*يوم من النهاردة$/))) return m[1] + "-day plan from today";
    if ((m = t.match(/^فاضل\s*(\d+)\s*يوم على أقرب امتحان$/))) return m[1] + " days to the next exam";
    if ((m = t.match(/^الخطة كلها\s*\((\d+)\s*مهمة جاية\)$/))) return "The whole plan (" + m[1] + " tasks ahead)";
    if ((m = t.match(/^⏰ عليك\s*(\d+)\s*مهمة متراكمة$/))) return "⏰ You have " + m[1] + " tasks behind";
    if ((m = t.match(/^📖 ذاكر:\s*(.+)$/))) return "📖 Study: " + m[1];
    if ((m = t.match(/^✍️ اختبر نفسك:\s*(.+)$/))) return "✍️ Test yourself: " + m[1];
    if ((m = t.match(/^كمّل مذاكرتك:\s*(.+)$/))) return "Carry on: " + m[1];
    if ((m = t.match(/^النهاردة\s*—\s*(.+)$/))) return "Today — " + (weekdayDate(m[1]) || m[1]);
    if ((m = weekdayDate(t))) return m;
    return null;
  }
  function translatePage(lang) {
    var toEnglish = lang === "en";
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var raw = node.nodeValue;
      var trimmed = raw.trim();
      /* بنحفظ النص العربي الأصلي على العُقدة وقت الترجمة، عشان الرجوع للعربي
         يرجّعه زي ما كان بالظبط — الجمل اللي بتترجم بقاعدة (زي «Unit 1
         lessons») مالهاش مقابل في القاموس فكانت بتفضل إنجليزي. */
      if (!toEnglish && node.__en && raw === node.__en && node.__ar != null) {
        node.nodeValue = node.__ar;
        return;
      }
      var translated = (toEnglish ? arToEn : enToAr)[trimmed];
      if (!translated && toEnglish) translated = enPattern(trimmed);
      if (!translated && toEnglish && /^الوحدات المعلّمة «مجاني»/.test(trimmed)) {
        /* السطر ده بيتكتب من جديد بعد الترجمة (بيتحدّث بالسعر)، فمش بيطابق
           القاموس بالحرف. بنترجمه من أوله مهما كانت الأرقام. */
        translated = "Units marked “Free” are available without an activation code. A subscription is 150 EGP for a month (two units), 290 for two months, 400 for three months, 450 for a term, and 850 for the full year.";
      }
      if (translated) {
        var out = raw.replace(trimmed, translated);
        if (toEnglish) { node.__ar = raw; node.__en = out; }
        node.nodeValue = out;
      }
    });
    Array.prototype.forEach.call(document.querySelectorAll("[placeholder], [title], [aria-label]"), function (element) {
      ["placeholder", "title", "aria-label"].forEach(function (attribute) {
        var value = element.getAttribute(attribute);
        var translated = value && (toEnglish ? arToEn : enToAr)[value.trim()];
        if (translated) element.setAttribute(attribute, translated);
      });
    });
    currentLang = lang;
    document.documentElement.lang = toEnglish ? "en" : "ar";
    document.documentElement.dir = toEnglish ? "ltr" : "rtl";
    document.title = toEnglish ? "EngliriseKareemFarrag | Raise Your English" : "EngliriseKareemFarrag | Raise Your English";
    var languageButton = document.getElementById("langButton");
    if (languageButton) {
      languageButton.textContent = toEnglish ? "AR" : "EN";
      languageButton.setAttribute("aria-label", toEnglish ? "AR — Switch to Arabic" : "EN — Switch to English");
      languageButton.title = toEnglish ? "العربية" : "English";
    }
    var menu = document.getElementById("menu");
    if (menu) menu.setAttribute("aria-label", toEnglish ? "Main menu" : "القائمة");
    try { localStorage.setItem("site-language", lang); } catch (e) {}
    /* نصوص الموقع اللي ليها ترجمة محفوظة من اللوحة بتتكتب بعد الترجمة. */
    try { if (window.engApplyText) window.engApplyText(); } catch (e) {}
  }
  /* بعض الأجزاء بتترسم بعد تحميل الصفحة (زرار التثبيت مثلًا)، فبنعيد الترجمة بعد ما تظهر. */
  window.translatePage = translatePage;
  function retranslate() { if (currentLang === "en") translatePage("en"); }
  window.addEventListener("load", retranslate);
  setTimeout(retranslate, 3200);
  /* أجزاء كتير بتترسم بعد الترجمة (القائمة، الكروت، أزرار تحت الصفحة)، فكانت
     تفضل عربي وسط صفحة إنجليزي. بنراقب الصفحة ونترجم أي جزء جديد بيظهر. */
  (function () {
    if (!window.MutationObserver) return;
    var queued = false;
    var obs = new MutationObserver(function () {
      if (currentLang !== "en" || queued) return;
      queued = true;
      setTimeout(function () { queued = false; if (currentLang === "en") translatePage("en"); }, 150);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
  })();

  var root = document.documentElement;
  var themeButton = document.getElementById("tb");
  var menuButton = document.getElementById("mb");
  var menu = document.getElementById("menu");

  try {
    var savedTheme = localStorage.getItem("theme");
    if (savedTheme === "light" || savedTheme === "dark") {
      root.setAttribute("data-theme", savedTheme);
    }
  } catch (e) {}

  function updateThemeLabel() {
    if (!themeButton) return;
    var isLight = root.getAttribute("data-theme") === "light";
    themeButton.setAttribute("aria-label", isLight ? "تفعيل الوضع الداكن" : "تفعيل الوضع الفاتح");
    themeButton.setAttribute("title", isLight ? "الوضع الداكن" : "الوضع الفاتح");
  }
  updateThemeLabel();
  var languageButton = document.getElementById("langButton");
  if (languageButton) languageButton.addEventListener("click", function () { translatePage(currentLang === "ar" ? "en" : "ar"); });
  try { if (localStorage.getItem("site-language") === "en") translatePage("en"); } catch (e) {}

  if (themeButton) themeButton.addEventListener("click", function () {
    var nextTheme = root.getAttribute("data-theme") === "light" ? "dark" : "light";
    root.setAttribute("data-theme", nextTheme);
    try { localStorage.setItem("theme", nextTheme); } catch (e) {}
    updateThemeLabel();
  });

  function closeMenu() {
    if (!menu || !menuButton) return;
    menu.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }

  if (menuButton && menu) menuButton.addEventListener("click", function () {
    var isOpen = menu.classList.toggle("open");
    menuButton.setAttribute("aria-expanded", String(isOpen));
  });

  if (menu) menu.addEventListener("click", function (event) {
    if (event.target.closest("a")) closeMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeMenu();
  });

  Array.prototype.forEach.call(document.querySelectorAll(".tgl"), function (button) {
    button.addEventListener("click", function () {
      var units = document.getElementById(button.getAttribute("aria-controls"));
      var isOpen = units.classList.toggle("open");
      button.setAttribute("aria-expanded", String(isOpen));
      button.querySelector("span").textContent = isOpen ? "إخفاء الدروس" : "شوف الدروس";
    });
  });

  function makeLink(label, href, className) {
    var anchor = document.createElement("a");
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    if (className) anchor.className = className;
    anchor.setAttribute("aria-label", label);
    return anchor;
  }

  /* الصفحات اللي مش الرئيسية (زي صفحة الدخول) مفيهاش #actions ولا #stats
     ولا #note، فبنتخطاها بدل ما السكربت يقع على عنصر مش موجود. */
  var actions = document.getElementById("actions");
  if (actions) {
    [
      [currentLang === "en" ? "Facebook" : "فيسبوك", CONFIG.facebook],
      [currentLang === "en" ? "Instagram" : "إنستجرام", CONFIG.instagram],
      [currentLang === "en" ? "YouTube" : "يوتيوب", CONFIG.youtube],
      [currentLang === "en" ? "Telegram" : "تيليجرام", CONFIG.telegram],
      [currentLang === "en" ? "WhatsApp" : "واتساب", CONFIG.whatsapp]
    ].forEach(function (item) {
      if (!item[1]) return;
      var anchor = makeLink(item[0], item[1], "btn");
      var span = document.createElement("span");
      span.textContent = item[0];
      anchor.appendChild(span);
      actions.appendChild(anchor);
    });
  }

  var noteEl = document.getElementById("note");
  if (noteEl && (CONFIG.whatsapp || CONFIG.telegram || CONFIG.youtube)) {
    noteEl.textContent =
      "للاستفسار عن الكورسات وطريقة الاشتراك، اختار وسيلة التواصل المناسبة.";
  }

  var stats = document.getElementById("stats");
  if (stats) CONFIG.stats.forEach(function (item) {
    if (!Array.isArray(item) || item.length < 2) return;
    var wrapper = document.createElement("div");
    var value = document.createElement("b");
    var label = document.createElement("small");
    value.textContent = item[1];
    label.textContent = item[0];
    wrapper.appendChild(value);
    wrapper.appendChild(label);
    stats.appendChild(wrapper);
  });

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
