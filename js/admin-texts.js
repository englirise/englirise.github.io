/* شاشة «نصوص الموقع» — كل كلام الصفحات القابلة للتعديل من مكان واحد.
   التخزين في site_images بمفاتيح بادئتها «text.» (نفس جدول صور الموقع، وقراءته
   متاحة للزوار)، والصفحات بتقراها من js/site-text.js فالتعديل يظهر على طول.
   «رجّع الأصلي» بيمسح الصف المحفوظ، فالصفحة ترجع للنص الأصلي اللي في الكود. */
(function () {
  "use strict";
  window.ADM_SCREENS = window.ADM_SCREENS || {};

  var PREFIX = "text.";

  var GROUPS = [
    { id: "pubnav", label: "شريط التنقّل في الصفحات العامة", fields: [
      { k: "pub.login", label: "لينك الدخول (للزائر)", type: "short" },
      { k: "pub.account", label: "لينك الحساب (للطالب الداخل)", type: "short" },
      { k: "pub.hello", label: "بداية «أهلًا، » في شريط التنقل", type: "short" },
    ] },
    { id: "books", label: "صفحة الكتب", fields: [
      { k: "books.title", label: "عنوان صفحة الكتب", type: "title" },
      { k: "books.lead", label: "السطر التعريفي تحت العنوان", type: "lead" },
      { k: "books.hint", label: "سطر التوصيل والاستلام", type: "lead" },
      { k: "books.empty", label: "رسالة «مفيش كتب متاحة»", type: "short" },
    ] },
    { id: "notify", label: "رسايل التنبيهات والترحيب", fields: [
      { k: "notify.label", label: "اسم زرار التنبيهات (قارئ الشاشة)", type: "short" },
      { k: "notify.title", label: "عنوان التنبيهات (يظهر عند المرور بالماوس)", type: "short" },
      { k: "notify.head", label: "عنوان قايمة التنبيهات", type: "short" },
      { k: "notify.close", label: "زرار إغلاق التنبيهات", type: "short" },
      { k: "notify.empty", label: "رسالة «مفيش جديد»", type: "lead" },
      { k: "notify.kind.exam", label: "شارة «امتحان جديد»", type: "short" },
      { k: "notify.kind.lesson", label: "شارة «درس جديد»", type: "short" },
    ]},
    { id: "skills", label: "المهارات ومستوياتها", fields: [
      { k: "level.a1", label: "اسم مستوى A1", type: "short" },
      { k: "level.a2", label: "اسم مستوى A2", type: "short" },
      { k: "level.b1", label: "اسم مستوى B1", type: "short" },
      { k: "level.b2", label: "اسم مستوى B2", type: "short" },
      { k: "level.c1", label: "اسم مستوى C1", type: "short" },
      { k: "level.c2", label: "اسم مستوى C2", type: "short" },
      { k: "skills.title", label: "عنوان صفحة المهارات", type: "short" },
      { k: "skills.sub.one", label: "سطر المهارات (مسار واحد)", type: "lead" },
      { k: "skills.sub.two", label: "سطر المهارات (مسارين)", type: "lead" },
      { k: "skills.track.us.title", label: "اسم المسار الأمريكي", type: "short" },
      { k: "skills.track.uk.title", label: "اسم المسار البريطاني", type: "short" },
      { k: "skills.track.us.sub", label: "وصف المسار الأمريكي", type: "lead" },
      { k: "skills.track.uk.sub", label: "وصف المسار البريطاني", type: "lead" },
      { k: "skills.note", label: "سطر «اختار مسارك»", type: "lead" },
      { k: "skills.words.h", label: "عنوان «كلمات وتعبيرات»", type: "short" },
      { k: "skills.words.title", label: "اسم كارت «كلمات وتعبيرات»", type: "short" },
      { k: "skills.words.sub", label: "وصف كارت «كلمات وتعبيرات»", type: "lead" },
      { k: "skills.reading.h", label: "عنوان «القراءة»", type: "short" },
      { k: "skills.reading.title", label: "اسم كارت القراءة", type: "short" },
      { k: "skills.reading.sub", label: "وصف كارت القراءة", type: "lead" },
    ]},
    { id: "listening", label: "دروس الاستماع", fields: [
      { k: "listen.script.label", label: "عنوان «النص» اللي تحت مقطع الاستماع", type: "short" }
    ]},
    { id: "grammarwriting", label: "صفحة القواعد وصفحة نماذج الكتابة", fields: [
      { k: "grammar.brand", label: "اسم المرجع في الهيدر", type: "short" },
      { k: "grammar.back", label: "لينك «رجوع للكورس»", type: "short" },
      { k: "grammar.search.ph", label: "خانة البحث — القواعد", type: "short" },
      { k: "grammar.nomatch", label: "رسالة «مفيش قاعدة بالاسم ده»", type: "lead" },
      { k: "grammar.empty", label: "رسالة المرجع الفاضي", type: "lead" },
      { k: "grammar.title", label: "عنوان «مرجع الجرامر»", type: "short" },
      { k: "grammar.login.sub", label: "شرح بوابة الدخول — القواعد", type: "lead" },
      { k: "grammar.login.btn", label: "زرار تسجيل الدخول — القواعد", type: "short" },
      { k: "grammar.preview.tag", label: "شارة «معاينة مجانية» — القواعد", type: "short" },
      { k: "grammar.preview.note", label: "شرح المعاينة المجانية — القواعد", type: "lead" },
      { k: "grammar.preview.cta", label: "زرار «سجّل دخولك تشوف المرجع كله»", type: "short" },
      { k: "grammar.preview.lock", label: "سطر «باقي القواعد بعد تسجيل الدخول»", type: "short" },
      { k: "grammar.fail", label: "رسالة تعذّر تحميل المرجع", type: "lead" },
      { k: "writing.brand", label: "اسم المرجع في الهيدر — الكتابة", type: "short" },
      { k: "writing.back", label: "لينك «رجوع للكورس» — الكتابة", type: "short" },
      { k: "writing.search.ph", label: "خانة البحث — الكتابة", type: "short" },
      { k: "writing.nomatch", label: "رسالة «مفيش نموذج بالاسم ده»", type: "short" },
      { k: "writing.empty", label: "رسالة «لسه مفيش نماذج»", type: "lead" },
      { k: "writing.words", label: "كلمة «كلمة» بعد عدد الكلمات", type: "short" },
      { k: "writing.question", label: "عنوان «السؤال»", type: "short" },
      { k: "writing.model", label: "عنوان «الإجابة النموذجية»", type: "short" },
      { k: "writing.tips", label: "عنوان «نصايح سريعة»", type: "short" },
      { k: "writing.title", label: "عنوان «الإجابات النموذجية»", type: "short" },
      { k: "writing.login.sub", label: "شرح بوابة الدخول — الكتابة", type: "lead" },
      { k: "writing.login.btn", label: "زرار تسجيل الدخول — الكتابة", type: "short" },
      { k: "writing.preview.tag", label: "شارة «معاينة مجانية» — الكتابة", type: "short" },
      { k: "writing.preview.note", label: "شرح المعاينة المجانية — الكتابة", type: "lead" },
      { k: "writing.preview.cta", label: "زرار «سجّل دخولك تشوف النماذج كلها»", type: "short" },
      { k: "writing.preview.lock", label: "سطر «باقي النماذج بعد تسجيل الدخول»", type: "short" },
      { k: "writing.empty.all", label: "رسالة مفيش نماذج منشورة", type: "lead" },
      { k: "writing.fail", label: "رسالة تعذّر تحميل النماذج", type: "lead" },
    ]},
    { id: "certpage", label: "صفحة الشهادة", fields: [
      { k: "cert.noserial", label: "رسالة «مفيش رقم شهادة في اللينك»", type: "lead" },
      { k: "cert.notfound", label: "رسالة «مفيش شهادة بالرقم ده»", type: "lead" },
      { k: "cert.void", label: "رسالة «الشهادة دي ملغية»", type: "lead" },
      { k: "cert.fail", label: "رسالة تعذّر تحميل الشهادة", type: "lead" }
    ]},
    { id: "chat", label: "الدردشة", fields: [
      { k: "chat.btn", label: "نص زرار «دردش معنا»", type: "short" },
      { k: "chat.title", label: "عنوان نافذة الشات", type: "short" },
      { k: "chat.close", label: "زرار إغلاق الشات", type: "short" },
      { k: "chat.ph", label: "نص خانة الكتابة", type: "short" },
      { k: "chat.send", label: "زرار الإرسال", type: "short" },
      { k: "chat.empty", label: "رسالة الشات الفاضي", type: "lead" },
      { k: "chat.status", label: "وعد وقت الرد في الشات (بيتم الرد عادة خلال…)", type: "short" },
      { k: "chat.wa.option", label: "لينك واتساب جوه الشات", type: "short" },
      { k: "chat.start", label: "زرار «ابدأ المحادثة» في شاشة الترحيب", type: "short" },
      { k: "chat.wa.msg", label: "رسالة واتساب الجاهزة للزائر", type: "lead" },
    ]},
    { id: "public", label: "الصفحات العامة (ولي الأمر، الامتحان، الدرس، الكويز، الوحدة، الشهادة، الأرقام، دروس مجانية)", fields: [
      { k: "grade.grade10", label: "اسم صف أولى ثانوي", type: "short" },
      { k: "grade.grade11", label: "اسم صف تانية ثانوي", type: "short" },
      { k: "grade.grade12", label: "اسم صف تالتة ثانوي", type: "short" },
      { k: "grade.azhar3", label: "اسم صف ثالثة ثانوي أزهر", type: "short" },
      { k: "public.back.courses", label: "لينك «→ الكورسات»", type: "short" },
      { k: "public.back.home", label: "لينك «→ الرئيسية»", type: "short" },
      { k: "public.login", label: "لينك «دخول الطالب»", type: "short" },
      { k: "public.noid", label: "رسالة «الرابط ناقص»", type: "short" },
      { k: "exam.title", label: "عنوان صفحة الامتحان", type: "short" },
      { k: "exam.loading", label: "سطر التحميل — الامتحان", type: "short" },
      { k: "exam.cta", label: "زرار «احله في المنصة»", type: "short" },
      { k: "exam.more", label: "عنوان «امتحانات تانية»", type: "short" },
      { k: "exam.notfound", label: "الامتحان مش موجود", type: "short" },
      { k: "exam.notfound.sub", label: "شرح إن الامتحان مش منشور", type: "short" },
      { k: "lesson.title", label: "عنوان صفحة الدرس", type: "short" },
      { k: "lesson.loading", label: "سطر التحميل — الدرس", type: "short" },
      { k: "lesson.cta", label: "زرار «افتح الدرس في المنصة»", type: "short" },
      { k: "lesson.more", label: "عنوان «دروس تانية»", type: "short" },
      { k: "lesson.notfound", label: "الدرس مش موجود", type: "short" },
      { k: "lesson.notfound.sub", label: "شرح إن الدرس مش منشور", type: "short" },
      { k: "cert.back", label: "زرار «رجوع للكورسات» في الشهادة", type: "short" },
      { k: "cert.print", label: "زرار «تنزيل PDF / طباعة»", type: "short" },
      { k: "cert.loading", label: "سطر تحميل الشهادة", type: "short" },
      { k: "quiz.start", label: "زرار «يلا نبدأ»", type: "short" },
      { k: "quiz.next", label: "زرار «السؤال اللي بعده»", type: "short" },
      { k: "quiz.cta", label: "زرار «اعمل حساب وابدأ»", type: "short" },
      { k: "quiz.courses", label: "زرار «شوف الكورسات»", type: "short" },
      { k: "quiz.again", label: "زرار «جرّب تاني»", type: "short" },
      { k: "unit.login", label: "لينك تسجيل الدخول — صفحة الوحدة", type: "short" },
      { k: "unit.footer", label: "سطر أسفل صفحة الوحدة", type: "lead" },
      { k: "stats.back", label: "لينك «ارجع للرئيسية» — الأرقام", type: "short" },
      { k: "stats.fail", label: "رسالة تعذّر تحميل الأرقام", type: "short" },
      { k: "stats.retry", label: "سطر «جرّب تحديث الصفحة»", type: "short" },
      { k: "parent.notlink.title", label: "عنوان صفحة ولي الأمر بدون لينك", type: "short" },
      { k: "parent.notlink.sub", label: "شرح صفحة ولي الأمر بدون لينك", type: "lead" },
      { k: "parent.home", label: "زرار «العودة للرئيسية»", type: "short" },
      { k: "parent.courses", label: "زرار «الكورسات»", type: "short" },
      { k: "parent.invalid", label: "رسالة رابط ولي الأمر غير صالح", type: "short" },
      { k: "parent.progress", label: "كلمة «تقدم» قبل اسم الطالب", type: "short" },
      { k: "free.home", label: "لينك «← الرئيسية» — دروس مجانية", type: "short" },
      { k: "free.cta1", label: "زرار «سجّل دلوقتي»", type: "short" },
      { k: "free.cta2", label: "زرار «استكشف الكورسات»", type: "short" },
    ]},
    { id: "course", label: "صفحة الكورس", fields: [
      { k: "course.inside.sub.guest", label: "سطر «اللي جوه الكورس» — للزائر", type: "lead" },
      { k: "course.inside.sub.member", label: "سطر «اللي جوه الكورس» — للطالب المسجّل", type: "lead" },
      { k: "course.inside.note", label: "سطر شرح محتوى الدرس", type: "lead" },
      { k: "course.free.tag", label: "علامة «مجاني»", type: "short" },
      { k: "course.free.sub", label: "شرح الدرس المجاني", type: "lead" },
      { k: "course.free.btn", label: "زرار «شاهد الدرس»", type: "short" },
      { k: "course.free.link", label: "لينك «جرّب دروس مجانية»", type: "short" },
      { k: "course.login.btn", label: "زرار «تسجيل الدخول / حساب جديد»", type: "short" },
      { k: "course.month.what", label: "سطر «هتاخد إيه في الشهر ده» لغير المشترك — {n} عدد الدروس، {u1} و{u2} الوحدتين", type: "lead" },
      { k: "course.month.preview", label: "لينك معاينة أول درس مجاني", type: "short" },
      { k: "course.month.fullBadge", label: "شارة «اشتراكك مفعّل» (وصول كامل للكورس)", type: "short" },
      { k: "course.month.fullNote", label: "سطر الوصول الكامل للكورس", type: "lead" },
      { k: "course.month.noneBadge", label: "شارة «مش مشترك»", type: "short" },
      { k: "course.month.locked", label: "رسالة قفل الشهر لغير المشترك", type: "lead" },
      { k: "course.month.lockedLesson", label: "رسالة قفل الدرس لغير المشترك", type: "lead" },
      { k: "course.month.lockedLessonTitle", label: "عنوان صفحة الدرس المقفول", type: "short" },
      { k: "course.month.subscribe", label: "زرار «اشترك»", type: "short" },
      { k: "course.month.open", label: "زرار «افتح الشهر» على كارت الشهر", type: "short" },
      { k: "course.mistakes.bar", label: "شريط «راجع غلطاتك» — {n} بيتحوّل للعدد بالصيغة الصح (3 غلطات / غلطة واحدة)", type: "lead" },
      { k: "course.mistakes.btn", label: "زرار «افتح غلطاتك كلها»", type: "short" },
      { k: "course.sub.gate", label: "رسالة قفل المحتوى للمشتركين (صوت الليسننج وفيديو خطة الأسبوع)", type: "lead" },
      { k: "course.pick.title", label: "عنوان «اختار الشهر»", type: "short" },
      { k: "course.pick.lead", label: "شرح اختيار الشهر", type: "lead" },
      { k: "course.cta.guest", label: "زرار الزائر «اعمل حسابك وابدأ»", type: "short" },
      { k: "course.cta.member", label: "زرار المشترك «اشترك على واتساب»", type: "short" },
      { k: "course.cta.member.msg", label: "رسالة واتساب الجاهزة للاشتراك", type: "lead" },
      { k: "course.price.month.b", label: "سعر الشهر — الرقم", type: "short" },
      { k: "course.price.month.s", label: "سعر الشهر — الشرح", type: "lead" },
      { k: "course.price.year.b", label: "سعر السنة — الرقم", type: "short" },
      { k: "course.price.year.s", label: "سعر السنة — الشرح", type: "lead" },
      { k: "course.price.free.b", label: "سعر التجربة — الكلمة", type: "short" },
      { k: "course.price.free.s", label: "سعر التجربة — الشرح", type: "lead" }
    ]},
    { id: "empty", label: "رسائل الحالات الفاضية", fields: [
      { k: "empty.pane", label: "رسالة التاب الفاضي", type: "short" },
      { k: "empty.mistakes", label: "مفيش غلطات متسجلة", type: "short" },
      { k: "empty.vocab", label: "مفيش بطاقات مفردات بصور", type: "short" },
      { k: "empty.listening.on", label: "مفيش مقاطع استماع ظاهرة", type: "short" },
      { k: "empty.listening.fail", label: "تعذّر تحميل مقاطع الاستماع", type: "short" }
    ]},
    { id: "tabs", label: "أسماء تابات صفحة الكورس", fields: [
      { k: "tab.lessons", label: "تاب «الوحدات»", type: "short" },
      { k: "tab.plan", label: "تاب «خطتي»", type: "short" },
      { k: "tab.exams", label: "تاب «الامتحانات»", type: "short" },
      { k: "tab.grades", label: "تاب «درجاتي»", type: "short" },
      { k: "tab.assign", label: "تاب «واجبات ولايف»", type: "short" },
      { k: "tab.ach", label: "تاب «إنجازاتي»", type: "short" },
      { k: "tab.tools", label: "تاب «أدواتي»", type: "short" },
      { k: "tab.words", label: "تاب «الكلمات والنصوص»", type: "short" },
      { k: "tab.rank", label: "تاب «الترتيب»", type: "short" },
      { k: "tab.groups", label: "تاب «مجموعاتي»", type: "short" },
      { k: "tab.extra", label: "تاب «تدريب وإضافات»", type: "short" },
      { k: "tab.more", label: "تاب «المزيد»", type: "short" }
    ]},
    { id: "home", label: "الرئيسية", fields: [
      { k: "home.hero.title", label: "العنوان الرئيسي", type: "title" },
      { k: "home.hero.lead", label: "الجملة اللي تحت العنوان", type: "lead" },
      { k: "home.hero.note", label: "سطر الأسعار تحت الأزرار (الأرقام بتتحدّث لوحدها من الباقات — استخدم {month1} و{twoMonths} و{threeMonths} و{term1} و{year})", type: "lead" },
      { k: "home.cta.primary", label: "زرار «اعمل حساب وابدأ»", type: "short" },
      { k: "home.cta.secondary", label: "زرار «دخول الطالب»", type: "short" },
      { k: "home.courses.title", label: "عنوان قسم المسارات", type: "title" },
      { k: "home.courses.sub", label: "السطر اللي تحت عنوان قسم المسارات", type: "lead" },
      { k: "home.start.title", label: "عنوان قسم «ابدأ معانا»", type: "title" },
      { k: "home.books.band.title", label: "عنوان شريط الكتب في الرئيسية", type: "short" },
      { k: "home.books.band.line", label: "سطر شريط الكتب", type: "lead" },
      { k: "home.books.band.cta", label: "زرار شريط الكتب", type: "short" }
    ]},
    { id: "pricing", label: "الأسعار", fields: [
      { k: "pricing.title", label: "عنوان الصفحة", type: "short" },
      { k: "pricing.lead", label: "الجملة التوضيحية", type: "lead" },
      { k: "pricing.bundles.title", label: "عنوان قسم الباقات", type: "short" },
      { k: "pricing.bundles.sub", label: "شرح قسم الباقات", type: "lead" },
      { k: "pricing.extras.title", label: "عنوان «باقات تانية»", type: "short" },
      { k: "pricing.note1.title", label: "ملاحظة 1 — العنوان", type: "short" },
      { k: "pricing.note1.body", label: "ملاحظة 1 — النص", type: "lead" },
      { k: "pricing.note2.title", label: "ملاحظة 2 — العنوان", type: "short" },
      { k: "pricing.note2.body", label: "ملاحظة 2 — النص", type: "lead" },
      { k: "pricing.note3.title", label: "ملاحظة 3 — العنوان", type: "short" },
      { k: "pricing.note3.body", label: "ملاحظة 3 — النص", type: "lead" }
    ]},
    { id: "faq", label: "الأسئلة الشائعة", fields: [
      { k: "faq.title", label: "عنوان الصفحة", type: "short" },
      { k: "faq.lead", label: "الجملة التوضيحية", type: "lead" },
      { k: "faq.q1", label: "سؤال 1", type: "short" },
      { k: "faq.a1", label: "جواب 1", type: "lead" },
      { k: "faq.q2", label: "سؤال 2", type: "short" },
      { k: "faq.a2", label: "جواب 2", type: "lead" },
      { k: "faq.q3", label: "سؤال 3", type: "short" },
      { k: "faq.a3", label: "جواب 3", type: "lead" },
      { k: "faq.q4", label: "سؤال 4", type: "short" },
      { k: "faq.a4", label: "جواب 4", type: "lead" },
      { k: "faq.q5", label: "سؤال 5", type: "short" },
      { k: "faq.a5", label: "جواب 5", type: "lead" },
      { k: "faq.q6", label: "سؤال 6", type: "short" },
      { k: "faq.a6", label: "جواب 6", type: "lead" },
      { k: "faq.q7", label: "سؤال 7", type: "short" },
      { k: "faq.a7", label: "جواب 7", type: "lead" },
      { k: "faq.contact.title", label: "عنوان صندوق التواصل", type: "short" },
      { k: "faq.contact.text", label: "نص صندوق التواصل", type: "lead" }
    ]},
    { id: "login", label: "الدخول والتسجيل", fields: [
      { k: "login.hub", label: "عنوان البوابة", type: "short" },
      { k: "login.copy.title", label: "عنوان صندوق الدخول", type: "short" },
      { k: "login.copy.text", label: "نص صندوق الدخول", type: "lead" },
      { k: "login.submit", label: "زرار الدخول", type: "short" },
      { k: "login.forgot", label: "«نسيت كلمة المرور؟»", type: "short" },
      { k: "login.google", label: "زرار الدخول بجوجل", type: "short" },
      { k: "login.back", label: "لينك «رجوع للصفحة الرئيسية»", type: "short" },
      { k: "login.tab.login", label: "تاب «تسجيل الدخول»", type: "short" },
      { k: "login.tab.signup", label: "تاب «حساب جديد»", type: "short" },
      { k: "login.phone.label", label: "لابل رقم الموبايل (دخول)", type: "short" },
      { k: "login.password.label", label: "لابل كلمة المرور (دخول)", type: "short" },
      { k: "login.password.ph", label: "نص مكان كلمة المرور (دخول)", type: "short" },
      { k: "login.or", label: "كلمة «أو» بين الدخول وجوجل", type: "short" },
      { k: "signup.name.ph", label: "نص مكان «اسم الطالب»", type: "short" },
      { k: "signup.grade.label", label: "لابل الصف الدراسي", type: "short" },
      { k: "signup.grade.ph", label: "«اختر الصف»", type: "short" },
      { k: "signup.grade10", label: "اسم صف أولى ثانوي", type: "short" },
      { k: "signup.grade11", label: "اسم صف تانية ثانوي", type: "short" },
      { k: "signup.grade12", label: "اسم صف تالتة ثانوي", type: "short" },
      { k: "signup.azhar3", label: "اسم صف ثالثة ثانوي أزهر", type: "short" },
      { k: "signup.phone.label", label: "لابل رقم الموبايل (تسجيل)", type: "short" },
      { k: "signup.parent.label", label: "لابل رقم ولي الأمر", type: "short" },
      { k: "signup.password.label", label: "لابل كلمة المرور (تسجيل)", type: "short" },
      { k: "signup.password.ph", label: "نص مكان كلمة المرور (تسجيل)", type: "short" },
      { k: "signup.next", label: "زرار «التالي»", type: "short" },
      { k: "signup.back", label: "زرار «رجوع»", type: "short" },
      { k: "signup.submit", label: "زرار «إنشاء الحساب»", type: "short" },
      { k: "recovery.password.label", label: "لابل «كلمة المرور الجديدة»", type: "short" },
      { k: "recovery.password.ph", label: "نص مكان كلمة المرور الجديدة", type: "short" },
      { k: "recovery.submit", label: "زرار «حفظ كلمة المرور»", type: "short" },
      { k: "student.welcome", label: "«أهلًا بك» في صفحة الطالب", type: "short" },
      { k: "student.details", label: "سطر «حسابك جاهز»", type: "lead" },
      { k: "student.signout", label: "زرار تسجيل الخروج", type: "short" },
      { k: "student.courses", label: "عنوان «كورساتي»", type: "short" },
      { k: "student.account", label: "زرار «بياناتي وإعدادات الحساب»", type: "short" },
      { k: "student.streak", label: "سطر «يوم متتالي مذاكرة»", type: "short" },
      { k: "placement.title", label: "عنوان اختبار تحديد المستوى", type: "short" },
      { k: "placement.note", label: "شرح اختبار تحديد المستوى", type: "lead" },
      { k: "placement.start", label: "زرار «ابدأ الاختبار»", type: "short" },
      { k: "daily.title", label: "عنوان «تحدي النهاردة»", type: "short" },
      { k: "board.title", label: "عنوان لوحة شرف الصف", type: "short" },
      { k: "board.optin", label: "«ظهّر اسمي في لوحة الشرف»", type: "short" },
      { k: "hw.title", label: "عنوان «الواجبات»", type: "short" },
      { k: "live.title", label: "عنوان «الحصص اللايف»", type: "short" },
      { k: "weekly.title", label: "عنوان «خطتك الأسبوعية»", type: "short" },
      { k: "weekly.note", label: "شرح الخطة الأسبوعية", type: "lead" },
      { k: "weekly.continue", label: "«كمّل من هنا»", type: "short" },
      { k: "weekly.open", label: "زرار «افتح الدرس»", type: "short" },
      { k: "exams.title", label: "عنوان «امتحانات صفك»", type: "short" },
      { k: "exams.note", label: "شرح امتحانات صفك", type: "lead" },
      { k: "exams.notif", label: "«نبّهني عند فتح امتحان قادم»", type: "short" },
      { k: "results.title", label: "عنوان «نتايجي»", type: "short" },
      { k: "top.title", label: "عنوان «أوائل الأسبوع»", type: "short" },
      { k: "top.note", label: "شرح أوائل الأسبوع", type: "lead" },
      { k: "top.optout", label: "«لا تُظهر اسمي في اللوحة»", type: "short" }
    ]},
    { id: "profile", label: "ملف الطالب", fields: [
      { k: "profile.exams", label: "عنوان قسم الدرجات", type: "short" },
      { k: "profile.lessons", label: "عنوان قسم آخر الحصص", type: "short" },
      { k: "profile.points", label: "عنوان قسم النقاط", type: "short" },
      { k: "profile.certs", label: "عنوان قسم الشهادات", type: "short" },
      { k: "profile.push.title", label: "عنوان كارت الإشعارات", type: "short" },
      { k: "profile.push.intro", label: "شرح كارت الإشعارات", type: "lead" },
      { k: "profile.code.title", label: "عنوان كارت كود الفاتورة", type: "short" },
      { k: "profile.code.intro", label: "شرح كارت كود الفاتورة", type: "lead" }
    ]},
    { id: "contact", label: "التواصل", fields: [
      { k: "contact.whatsapp", label: "رقم واتساب (أرقام بس، بكود الدولة)", type: "short" },
      { k: "contact.msg", label: "الرسالة الجاهزة في واتساب", type: "lead" },
      { k: "contact.telegram", label: "لينك قناة/جروب التليجرام", type: "short" },
      { k: "contact.telegram_reading", label: "لينك قناة القراءة على تليجرام", type: "short" },
      { k: "contact.youtube", label: "رابط يوتيوب", type: "short" },
      { k: "contact.facebook", label: "رابط فيسبوك", type: "short" },
      { k: "contact.instagram", label: "رابط إنستجرام", type: "short" }
    ]},
    { id: "policy", label: "سياسة الاشتراك", fields: [
      { k: "policy.h11", label: "سياسة الاشتراك", type: "lead" },
      { k: "policy.h21", label: "1. الاشتراك بيفتح إيه ولمدة قد إيه", type: "title" },
      { k: "policy.h22", label: "2. التفعيل بكود فودافون كاش", type: "title" },
      { k: "policy.h23", label: "3. الاسترداد", type: "title" },
      { k: "policy.h24", label: "4. حساب واحد على جهاز واحد", type: "title" },
      { k: "policy.h25", label: "5. تغيير الكورس", type: "title" },
      { k: "policy.h26", label: "6. مشاركة الحساب أو بيع المحتوى", type: "title" },
      { k: "policy.h27", label: "7. عندك سؤال؟", type: "title" },
      { k: "policy.p1", label: "آخر تحديث: 17 ديسمبر 2026", type: "lead" },
      { k: "policy.p2", label: "الصفحة دي بتقولك ببساطة: الاشتراك ", type: "lead" },
      { k: "policy.p3", label: "الاشتراك بيفتح لك دروس الكورس وملف", type: "lead" },
      { k: "policy.p4", label: "المدة بتبدأ من يوم ما كود التفعيل ", type: "lead" },
      { k: "policy.p5", label: "الوحدات المعلّمة «مجاني» متاحة لأي", type: "lead" },
      { k: "policy.p6", label: "بتحوّل المبلغ على رقم فودافون كاش،", type: "lead" },
      { k: "policy.p7", label: "الكود بيشتغل مرة واحدة على حساب وا", type: "lead" },
      { k: "policy.p8", label: "عندك 5 أيام من التفعيل تسترد فيها ", type: "lead" },
      { k: "policy.p9", label: "عايز تسترد؟ كلّمنا على واتساب في ا", type: "lead" },
      { k: "policy.p10", label: "حسابك ليك لوحدك وبيشتغل على جهاز و", type: "lead" },
      { k: "policy.p11", label: "متسيبش حد يدخل بحسابك، ومتفتحش حسا", type: "lead" },
      { k: "policy.p12", label: "لو اخترت كورس وندمت، عندك 48 ساعة ", type: "lead" },
      { k: "policy.p13", label: "التغيير بيتم من عندنا: كلّمنا على ", type: "lead" },
      { k: "policy.p14", label: "مشاركة الحساب مع حد تاني، أو تنزيل", type: "lead" },
      { k: "policy.p15", label: "المحتوى كله ملك أ/ كريم فراج، والا", type: "lead" },
      { k: "policy.p16", label: "أي حاجة مش واضحة في الصفحة دي، أو ", type: "lead" },
    ]},
    { id: "privacy", label: "سياسة الخصوصية", fields: [
      { k: "privacy.h11", label: "سياسة الخصوصية", type: "lead" },
      { k: "privacy.h21", label: "1. البيانات اللي بنجمعها", type: "title" },
      { k: "privacy.h22", label: "2. بنجمعها ليه", type: "title" },
      { k: "privacy.h23", label: "3. مين بيشوف بياناتك", type: "title" },
      { k: "privacy.h24", label: "4. فين البيانات بتتخزن", type: "title" },
      { k: "privacy.h25", label: "5. مدة الحفظ", type: "title" },
      { k: "privacy.h26", label: "6. حقوقك", type: "title" },
      { k: "privacy.h27", label: "7. الأمان", type: "title" },
      { k: "privacy.h28", label: "8. المنصة للطلاب", type: "title" },
      { k: "privacy.h29", label: "9. تحديثات على الصفحة دي", type: "title" },
      { k: "privacy.h210", label: "10. التواصل", type: "title" },
      { k: "privacy.p1", label: "آخر تحديث: 13 ديسمبر 2026", type: "lead" },
      { k: "privacy.p2", label: "الصفحة دي بتوضح إيه البيانات اللي ", type: "lead" },
      { k: "privacy.p3", label: "على جهازك، المتصفح بيحفظ حاجات صغي", type: "lead" },
      { k: "privacy.p4", label: "بياناتك مش بتتباع ولا بتتشارك مع ش", type: "lead" },
      { k: "privacy.p5", label: "قاعدة البيانات والملفات بتتخزن عند", type: "lead" },
      { k: "privacy.p6", label: "فيه نسخ احتياطي دوري لقاعدة البيان", type: "lead" },
      { k: "privacy.p7", label: "بنحفظ بياناتك طول ما حسابك موجود. ", type: "lead" },
      { k: "privacy.p7b", label: "فيه كمان سجل دخول: إيه اللي بيتسجل ومين بيشوفه", type: "lead" },
      { k: "privacy.p7c", label: "سجل الدخول بيتمسح تلقائيًا بعد 90 يوم", type: "lead" },
      { k: "privacy.p8", label: "كلمات المرور بتتخزن مشفرة، والوصول", type: "lead" },
      { k: "privacy.p9", label: "المنصة معمولة لطلاب المرحلة الثانو", type: "lead" },
      { k: "privacy.p10", label: "لو السياسة اتغيرت، هنحدّث التاريخ ", type: "lead" },
      { k: "privacy.p11", label: "لأي سؤال عن الخصوصية أو طلب حذف بي", type: "lead" },
    ]},
    { id: "teachers", label: "للمدرسين", fields: [
      { k: "teachers.h11", label: "المنصة للمدرسين والسناتر", type: "lead" },
      { k: "teachers.h21", label: "اللي طلبتك بيلاقوه", type: "title" },
      { k: "teachers.h22", label: "الأكواد بتشتغل إزاي", type: "title" },
      { k: "teachers.h23", label: "متابعة طلبتك", type: "title" },
      { k: "teachers.h24", label: "ملاحظة صريحة", type: "title" },
      { k: "teachers.h25", label: "تحب تبدأ؟", type: "title" },
      { k: "teachers.p1", label: "لو انت مدرس إنجليزي أو مسؤول سنتر ", type: "lead" },
      { k: "teachers.p2", label: "كل طالب بياخد كود تفعيل خاص بيه، ب", type: "lead" },
      { k: "teachers.p3", label: "بتطلب عدد الأكواد اللي محتاجها لطل", type: "lead" },
      { k: "teachers.p4", label: "لكل طالب صفحة فيها آخر دخول، الدرو", type: "lead" },
      { k: "teachers.p5", label: "المنصة دلوقتي بإدارة الأستاذ كريم:", type: "lead" },
      { k: "teachers.p6", label: "كلّمنا على واتساب وقول لنا: اسمك، ", type: "lead" },
    ]},
    { id: "guide", label: "دليل المذاكرة", fields: [
      { k: "guide.h11", label: "إزاي تذاكر الإنجليزي للثانوية؟", type: "lead" },
      { k: "guide.h21", label: "ذاكر القواعد بالفهم والتطبيق", type: "title" },
      { k: "guide.h22", label: "راجع المفردات بطريقة نشطة", type: "title" },
      { k: "guide.h23", label: "حل القراءة من النص", type: "title" },
      { k: "guide.h24", label: "اكتب إجابة قصيرة ثم راجعها", type: "title" },
      { k: "guide.h25", label: "نموذج جلسة مذاكرة قصيرة", type: "title" },
      { k: "guide.h26", label: "خطة أسبوعية مرنة", type: "title" },
      { k: "guide.p1", label: "طريقة بسيطة لتنظيم مذاكرة القواعد ", type: "lead" },
      { k: "guide.p2", label: "ابدأ كل مرة بهدف صغير وواضح، مثل ف", type: "lead" },
      { k: "guide.p3", label: "اقرأ شرح القاعدة، وبعدها اكتبها بط", type: "lead" },
      { k: "guide.p4", label: "بدل ما تكتفي بقراءة قائمة الكلمات،", type: "lead" },
      { k: "guide.p5", label: "اقرأ السؤال أولًا وحدد الكلمة أو ا", type: "lead" },
      { k: "guide.p6", label: "في أسئلة الكتابة، رتّب فكرتك قبل م", type: "lead" },
      { k: "guide.p7", label: "وزّع المذاكرة على أيام الأسبوع بدل", type: "lead" },
      { k: "guide.p8", label: "طلاب أولى وتانية وتالتة ثانوي يقدر", type: "lead" },
    ]},
    { id: "courses", label: "صفحة الكورسات", fields: [
      { k: "courses.h11", label: "كورسات الإنجليزي للمرحلة الثانوية", type: "lead" },
      { k: "courses.h21", label: "أساس قوي في القواعد والقراءة والكت", type: "title" },
      { k: "courses.h22", label: "قواعد متقدمة وكتابة بمستوى الامتحا", type: "title" },
      { k: "courses.h23", label: "مراجعة شاملة وتدريب على نظام الامت", type: "title" },
      { k: "courses.h24", label: "إيه اللي هتلاقيه جوه المنصة؟", type: "title" },
      { k: "courses.p1", label: "منهج أولى وتانية وتالتة ثانوي في م", type: "lead" },
      { k: "courses.p2", label: "استكشف وحدات المنهج الستة لصفك الد", type: "lead" },
      { k: "courses.p3", label: "استكشف وحدات المنهج الستة لصفك الد", type: "lead" },
      { k: "courses.p4", label: "استكشف وحدات المنهج الستة لصفك الد", type: "lead" },
    ]},
    { id: "pwa", label: "شريط التثبيت", fields: [
      { k: "pwa.install.msg", label: "نص شريط «ثبّت Englirise»", type: "lead" },
      { k: "pwa.install.btn", label: "زرار التثبيت", type: "short" }
    ]},
    { id: "p404", label: "صفحة 404", fields: [
      { k: "p404.h11", label: "404", type: "lead" },
      { k: "p404.h21", label: "الصفحة غير موجودة", type: "title" },
      { k: "p404.p1", label: "الرابط الذي فتحته غير متاح. يمكنك ", type: "lead" },
    ]},
    { id: "offline", label: "مفيش نت", fields: [
      { k: "offline.h11", label: "مفيش اتصال بالإنترنت", type: "lead" },
      { k: "offline.p1", label: "الصفحة دي محتاجة نت عشان تفتح. اتأ", type: "lead" },
    ]},
    { id: "verify", label: "التحقق من شهادة", fields: [
      { k: "verify.h11", label: "التحقق من شهادة", type: "lead" },
    ]},
    { id: "stats", label: "أرقام المنصة", fields: [
      { k: "stats.h11", label: "أرقام المنصة", type: "lead" },
    ]},
    { id: "terms-new", label: "الشروط والأحكام — عناصر إضافية", fields: [
      { k: "terms.t1", label: "شروط الاستخدام", type: "title" },
      { k: "terms.t2", label: "آخر تحديث: 18 ديسمبر 2026", type: "short" },
      { k: "terms.t3", label: "1. المنصة بتقدم إيه", type: "title" },
      { k: "terms.t4", label: "Englirise منصة شرح إنجليزي للمرحلة الثانوية:", type: "lead" },
      { k: "terms.t5", label: "2. حسابك ومسؤوليتك", type: "title" },
      { k: "terms.t6", label: "البيانات اللي بتكتبها لازم تكون صحيحة، وباسم", type: "lead" },
      { k: "terms.t7", label: "إنت مسؤول عن كلمة المرور وعن أي استخدام بيحص", type: "short" },
      { k: "terms.t8", label: "الحساب بيشتغل على جهاز واحد في نفس الوقت، وت", type: "lead" },
      { k: "terms.t9", label: "لو سنّك أقل من السن اللي بيتطلب موافقة ولي ا", type: "lead" },
      { k: "terms.t10", label: "3. الاشتراك والتفعيل", type: "title" },
      { k: "terms.t11", label: "4. الاسترداد وتغيير الكورس", type: "title" },
      { k: "terms.t12", label: "5 أيام", type: "short" },
      { k: "terms.t13", label: "48 ساعة", type: "short" },
      { k: "terms.t14", label: "5. استخدام مقبول", type: "title" },
      { k: "terms.t15", label: "ممنوع، ويؤدي لإيقاف الحساب فورًا من غير استر", type: "short" },
      { k: "terms.t16", label: "مشاركة الحساب مع حد تاني، أو فتحه على أكتر م", type: "lead" },
      { k: "terms.t17", label: "تنزيل أو تسجيل أو إعادة نشر أو بيع أي محتوى", type: "lead" },
      { k: "terms.t18", label: "محاولة الوصول لحساب حد تاني، أو لبيانات الإد", type: "lead" },
      { k: "terms.t19", label: "استخدام المنصة في أي حاجة مخالفة للقانون.", type: "short" },
      { k: "terms.t20", label: "6. ملكية المحتوى", type: "title" },
      { k: "terms.t21", label: "كل المحتوى — الفيديوهات والملازم والامتحانات", type: "lead" },
      { k: "terms.t22", label: "7. الامتحانات والدرجات", type: "title" },
      { k: "terms.t23", label: "الامتحانات للتدريب والتقييم، ودرجة المدرس هي", type: "lead" },
      { k: "terms.t24", label: "الغش أو استخدام مساعدة خارجية في امتحان بيتم", type: "lead" },
      { k: "terms.t25", label: "بنحاول إن المنصة تشتغل دايمًا، بس ممكن يحصل", type: "lead" },
      { k: "terms.t26", label: "8. إيقاف الحساب", type: "title" },
      { k: "terms.t27", label: "9. تعديل الشروط", type: "title" },
      { k: "terms.t28", label: "لو الشروط اتغيرت، بنحدّث التاريخ اللي فوق. ا", type: "lead" },
      { k: "terms.t29", label: "10. المسؤولية", type: "title" },
      { k: "terms.t30", label: "المنصة أداة مساعدة على المذاكرة، ومش بديل عن", type: "lead" },
      { k: "terms.t31", label: "11. القانون المطبق", type: "title" },
      { k: "terms.t32", label: "للقانون المصري", type: "short" },
      { k: "terms.t33", label: "12. التواصل", type: "title" },
      { k: "terms.t34", label: "© 2026 Englirise Kareem Farrag. جميع الحقوق", type: "short" }
    ]},
    { id: "policy-new", label: "سياسة الاشتراك — عناصر إضافية", fields: [
      { k: "policy.t1", label: "5 أيام", type: "short" },
      { k: "policy.t2", label: "ماكونتش فتحت ولا درس", type: "short" },
      { k: "policy.t3", label: "جهاز واحد", type: "short" },
      { k: "policy.t4", label: "48 ساعة", type: "short" },
      { k: "policy.t5", label: "إيقاف الاشتراك فورًا من غير استرداد", type: "short" }
    ]},
    { id: "privacy-new", label: "سياسة الخصوصية — عناصر إضافية", fields: [
      { k: "privacy.t1", label: "عشان الحساب يشتغل، وتشوف كورسات صفك والامتحا", type: "lead" },
      { k: "privacy.t2", label: "عشان الدرجات والواجبات تتصحح وتظهر لك، والمد", type: "lead" },
      { k: "privacy.t3", label: "عشان تقارير ولي الأمر والإنذارات والخطة الأس", type: "lead" },
      { k: "privacy.t4", label: "عشان المنصة تتحسن: نعرف أي درس محتاج شرح أكت", type: "lead" },
      { k: "privacy.t5", label: "أ/ كريم فراج", type: "short" },
      { k: "privacy.t6", label: "المساعدين", type: "short" },
      { k: "privacy.t7", label: "ولي أمرك", type: "short" },
      { k: "privacy.t8", label: "تشوف وتعدّل", type: "short" },
      { k: "privacy.t9", label: "تطلب حذف حسابك وبياناتك", type: "short" },
      { k: "privacy.t10", label: "تسأل أو تعترض", type: "short" },
      { k: "privacy.t11", label: "لو انت ولي أمر وعايز تعرف بيانات ابنك اللي م", type: "lead" }
    ]},
    { id: "pricing-plans", label: "باقات الأسعار (الأسماء والأوصاف)", fields: [
      { k: "pricing.month1.title", label: "كورس الشهر الأول — الاسم", type: "short" },
      { k: "pricing.month1.sub", label: "كورس الشهر الأول — الوصف", type: "short" },
      { k: "pricing.month1.inc", label: "كورس الشهر الأول — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.month2.title", label: "كورس الشهر الثاني — الاسم", type: "short" },
      { k: "pricing.month2.sub", label: "كورس الشهر الثاني — الوصف", type: "short" },
      { k: "pricing.month2.inc", label: "كورس الشهر الثاني — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.threeMonths.title", label: "باقة 3 شهور — الاسم", type: "short" },
      { k: "pricing.threeMonths.sub", label: "باقة 3 شهور — الوصف", type: "short" },
      { k: "pricing.threeMonths.inc", label: "باقة 3 شهور — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.twoMonths.title", label: "باقة الشهرين — الاسم", type: "short" },
      { k: "pricing.twoMonths.sub", label: "باقة الشهرين — الوصف", type: "short" },
      { k: "pricing.twoMonths.inc", label: "باقة الشهرين — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.term1.title", label: "الترم الأول كامل — الاسم", type: "short" },
      { k: "pricing.term1.sub", label: "الترم الأول كامل — الوصف", type: "short" },
      { k: "pricing.term1.inc", label: "الترم الأول كامل — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.term2.title", label: "الترم الثاني كامل — الاسم", type: "short" },
      { k: "pricing.term2.sub", label: "الترم الثاني كامل — الوصف", type: "short" },
      { k: "pricing.term2.inc", label: "الترم الثاني كامل — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.year.title", label: "العام كامل — الاسم", type: "short" },
      { k: "pricing.year.sub", label: "العام كامل — الوصف", type: "lead" },
      { k: "pricing.year.inc", label: "العام كامل — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.revision.title", label: "المراجعة النهائية — الاسم", type: "short" },
      { k: "pricing.revision.sub", label: "المراجعة النهائية — الوصف", type: "short" },
      { k: "pricing.revision.inc", label: "المراجعة النهائية — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.trial.title", label: "أسبوع تجربة — الاسم", type: "short" },
      { k: "pricing.trial.sub", label: "أسبوع تجربة — الوصف", type: "short" },
      { k: "pricing.trial.inc", label: "أسبوع تجربة — النقاط (كل نقطة في سطر)", type: "lead" },
      { k: "pricing.inc.label", label: "كلمة «يشمل:» فوق النقاط", type: "short" },
      { k: "pricing.pay.note", label: "سطر «للاشتراك…» تحت السعر", type: "short" },
      { k: "pricing.cta.subscribe", label: "زرار الاشتراك", type: "short" },
      { k: "pricing.cta.trial", label: "زرار التجربة", type: "short" },
      { k: "pricing.badge.paid", label: "علامة «تفعيل بعد الدفع»", type: "short" },
      { k: "pricing.badge.free", label: "علامة «من غير فلوس»", type: "short" },
    ]},
    { id: "nav-footer", label: "الفوتر وشريط التنقل", fields: [
      { k: "footer.copy", label: "الفوتر — سطر الحقوق", type: "short" },
      { k: "nav.tab.profile", label: "تاب «ملف الطالب»", type: "short" },
      { k: "nav.tab.courses", label: "تاب «كورساتي»", type: "short" },
      { k: "nav.tab.plans", label: "تاب «الباقات»", type: "short" },
      { k: "nav.tab.rank", label: "تاب «الترتيب»", type: "short" },
      { k: "nav.tab.search", label: "تاب «بحث»", type: "short" }
    ]},
    { id: "small-pages", label: "الصفحات الصغيرة", fields: [
      { k: "free.t1", label: "دروس مجانية", type: "title" },
      { k: "free.t2", label: "جرّب الشرح قبل ما تسجّل. الدروس دي مفت", type: "lead" },
      { k: "free.t3", label: "بنحمّل الدروس...", type: "short" },
      { k: "free.t4", label: "عايز باقي الدروس والامتحانات؟", type: "title" },
      { k: "free.t5", label: "سجّل حساب مجاني واختار صفّك، وابدأ من ", type: "short" },
      { k: "revision.t1", label: "جاري التحميل…", type: "short" },
      { k: "writing.t1", label: "جاري التحميل…", type: "short" },
      { k: "writing.t2", label: "جاري التحميل…", type: "short" },
      { k: "grammar.t1", label: "جاري التحميل…", type: "short" },
      { k: "grammar.t2", label: "جاري التحميل…", type: "short" },
      { k: "unit.t1", label: "جاري التحميل…", type: "short" },
      { k: "quiz.t1", label: "كويز سريع: مستواك في الإنجليزي في دقيق", type: "title" },
      { k: "quiz.t2", label: "ستة أسئلة اختيار من متعدد. من غير تسجي", type: "lead" },
      { k: "quiz.t3", label: "سؤال 1 من 6", type: "short" },
      { k: "quiz.t4", label: "0 صح", type: "short" },
      { k: "month.t1", label: "الشهر", type: "short" },
      { k: "month.t2", label: "بنجهّز الشهر…", type: "title" },
      { k: "month.t3", label: "درس خلصته", type: "short" },
      { k: "month.t4", label: "درس في الشهر", type: "short" },
      { k: "month.t5", label: "امتحان", type: "short" },
      { k: "month.t6", label: "دروس الشهر", type: "title" },
      { k: "month.t7", label: "بنجهّز الدروس…", type: "short" },
      { k: "month.t8", label: "امتحانات الشهر", type: "title" },
      { k: "month.t9", label: "الفيديوهات والملفات بتفتح بعد الاشتراك", type: "lead" },
      { k: "stats.t1", label: "أرقام مجمعة من المنصة، بتتحدث لوحدها. ", type: "lead" },
      { k: "stats.t2", label: "بنحمّل الأرقام", type: "short" },
      { k: "verify.t1", label: "اكتب رقم الشهادة اللي مكتوب أسفلها، وه", type: "lead" },
      { k: "verify.t2", label: "رقم الشهادة", type: "short" },
      { k: "verify.t3", label: "الشهادات بتتصدر بعد إتمام كل دروس الكو", type: "lead" },
      { k: "offline.t1", label: "لو النت رجع، دوس «جرّب تاني».", type: "short" },
      { k: "offline.t2", label: "الصفحات اللي فتحتها قبل كده ممكن تفتح ", type: "short" },
      { k: "diagnostic.t1", label: "جاري التحميل…", type: "short" },
      { k: "profile.t1", label: "رصيد النقاط الحالي", type: "short" },
      { k: "profile.t2", label: "الترتيب على الصف", type: "short" },
      { k: "yt.t1", label: "جاري التحميل…", type: "short" },
      { k: "parent.t1", label: "جاري التحميل...", type: "title" },
      { k: "parent.t2", label: "صفحة للقراءة فقط. الرابط خاص بهذا الطا", type: "short" },
      { k: "english-study-guide.t1", label: "ابدأ بخمس دقائق تسترجع فيها ما ذاكرته ", type: "lead" },
      { k: "english-study-guide.t2", label: "خصص عشر دقائق لفهم جزء واحد من الدرس أ", type: "lead" },
      { k: "english-study-guide.t3", label: "حل تدريبًا قصيرًا لمدة عشر دقائق، وحاو", type: "lead" },
      { k: "english-study-guide.t4", label: "استخدم آخر خمس دقائق لتسجيل الأخطاء وا", type: "lead" },
      { k: "for-teachers.t1", label: "كورسات إنجليزي للمرحلة الثانوية: أولى ", type: "lead" },
      { k: "for-teachers.t2", label: "كل درس فيه شرح وملزمة PDF، وكويز بعد ا", type: "short" },
      { k: "for-teachers.t3", label: "امتحانات بوقت، ودرجات بتظهر للطالب ولل", type: "short" },
      { k: "for-teachers.t4", label: "حضور الحصص اللايف، الواجبات، والكلمات ", type: "short" },
      { k: "for-teachers.t5", label: "متابعة واضحة: الطالب بيشوف تقدمه، وانت", type: "lead" },
      { k: "courses.t1", label: "عن الإتاحة:", type: "short" },
      { k: "courses.t2", label: "أولى ثانوي", type: "short" },
      { k: "courses.t3", label: "تانية ثانوي", type: "short" },
      { k: "courses.t4", label: "تالتة ثانوي", type: "short" },
      { k: "courses.t5", label: "دروس فيديو وملخصات وملفات", type: "short" },
      { k: "courses.t6", label: "كويزات ودفتر لمراجعة الأخطاء", type: "short" },
      { k: "courses.t7", label: "بطاقات مفردات وألعاب ونطق", type: "short" },
      { k: "courses.t8", label: "امتحانات بوقت وتصحيح ونتائج", type: "short" },
      { k: "courses.t9", label: "خطة أسبوعية لمتابعة الدروس", type: "short" },
      { k: "courses.t10", label: "تحديات ومراجعة للمفردات", type: "short" }
    ]},
    { id: "seo", label: "عناوين الصفحات (جوجل)", fields: [
      { k: "seo.home.title", label: "الرئيسية — عنوان الصفحة", type: "lead" },
      { k: "seo.home.desc", label: "الرئيسية — الوصف في جوجل", type: "lead" },
      { k: "seo.pricing.title", label: "الأسعار — عنوان الصفحة", type: "lead" },
      { k: "seo.pricing.desc", label: "الأسعار — الوصف في جوجل", type: "lead" },
      { k: "seo.faq.title", label: "الأسئلة الشائعة — عنوان الصفحة", type: "lead" },
      { k: "seo.faq.desc", label: "الأسئلة الشائعة — الوصف في جوجل", type: "lead" },
      { k: "seo.courses.title", label: "صفحة الكورسات — عنوان الصفحة", type: "lead" },
      { k: "seo.courses.desc", label: "صفحة الكورسات — الوصف في جوجل", type: "lead" },
      { k: "seo.login.title", label: "الدخول — عنوان الصفحة", type: "lead" },
      { k: "seo.login.desc", label: "الدخول — الوصف في جوجل", type: "lead" },
      { k: "seo.policy.title", label: "سياسة الاشتراك — عنوان الصفحة", type: "lead" },
      { k: "seo.policy.desc", label: "سياسة الاشتراك — الوصف في جوجل", type: "lead" },
      { k: "seo.privacy.title", label: "سياسة الخصوصية — عنوان الصفحة", type: "lead" },
      { k: "seo.privacy.desc", label: "سياسة الخصوصية — الوصف في جوجل", type: "lead" },
      { k: "seo.for-teachers.title", label: "للمدرسين — عنوان الصفحة", type: "lead" },
      { k: "seo.for-teachers.desc", label: "للمدرسين — الوصف في جوجل", type: "lead" },
      { k: "seo.english-study-guide.title", label: "دليل المذاكرة — عنوان الصفحة", type: "lead" },
      { k: "seo.english-study-guide.desc", label: "دليل المذاكرة — الوصف في جوجل", type: "lead" },
      { k: "seo.stats.title", label: "أرقام المنصة — عنوان الصفحة", type: "lead" },
      { k: "seo.stats.desc", label: "أرقام المنصة — الوصف في جوجل", type: "lead" },
      { k: "seo.verify.title", label: "التحقق من شهادة — عنوان الصفحة", type: "lead" },
      { k: "seo.verify.desc", label: "التحقق من شهادة — الوصف في جوجل", type: "lead" },
      { k: "seo.grammar.title", label: "القواعد — عنوان الصفحة", type: "lead" },
      { k: "seo.grammar.desc", label: "القواعد — الوصف في جوجل", type: "lead" },
      { k: "seo.writing.title", label: "نماذج الكتابة — عنوان الصفحة", type: "lead" },
      { k: "seo.writing.desc", label: "نماذج الكتابة — الوصف في جوجل", type: "lead" },
    ]},
    { id: "tour", label: "جولة الطالب الجديد", fields: [
      { k: "tour.1.title", label: "الخطوة 1 — العنوان", type: "short" },
      { k: "tour.1.body", label: "الخطوة 1 — الشرح", type: "lead" },
      { k: "tour.2.title", label: "الخطوة 2 — العنوان", type: "short" },
      { k: "tour.2.body", label: "الخطوة 2 — الشرح", type: "lead" },
      { k: "tour.3.title", label: "الخطوة 3 — العنوان", type: "short" },
      { k: "tour.3.body", label: "الخطوة 3 — الشرح", type: "lead" },
      { k: "tour.4.title", label: "خطوة تحديد المستوى — العنوان", type: "short" },
      { k: "tour.4.body", label: "خطوة تحديد المستوى — الشرح", type: "lead" },
      { k: "tour.4.cta", label: "زرار اختبار تحديد المستوى", type: "short" },
      { k: "tour.4.later", label: "زرار «بعدين»", type: "short" },
      { k: "tour.next", label: "زرار التالي", type: "short" },
      { k: "tour.skip", label: "زرار التخطي", type: "short" },
    ]},
  ];

  function client() { return window.__sb; }
  function defaults() { return window.ENG_TEXT_DEFAULTS || {}; }

  window.ADM_SCREENS.texts = function (host) {
    var U = window.ADM_UI;
    var el = U.el;
    host.innerHTML = "";

    var toast = U.toastHost(host);
    var saved = {};
    var active = GROUPS[0].id;

    host.appendChild(el("p", "adm-hint", "كل الكلام اللي هنا بيظهر على الموقع على طول بعد الحفظ، من غير كود. المعاينة تحت كل خانة بتوريك شكل النص قبل ما تحفظ. «رجّع الأصلي» بيرجّع النص القديم."));

    var tabs = el("div", "adm-tabs");
    var body = el("div", "adm-list");
    host.appendChild(tabs);
    host.appendChild(body);

    function paintTabs() {
      tabs.textContent = "";
      GROUPS.forEach(function (g) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "adm-tab" + (g.id === active ? " on" : "");
        b.textContent = g.label;
        b.addEventListener("click", function () { active = g.id; paintTabs(); paintBody(); });
        tabs.appendChild(b);
      });
    }

    function paintBody() {
      body.textContent = "";
      var g = GROUPS.filter(function (x) { return x.id === active; })[0];
      if (!g) return;
      var draft = {};
      var draftEn = {};

      g.fields.forEach(function (f) {
        var box = el("section", "adm-card");
        box.appendChild(el("strong", null, f.label));
        var ta = document.createElement(f.type === "short" ? "input" : "textarea");
        ta.className = "adm-search";
        if (f.type !== "short") { ta.rows = f.type === "title" ? 2 : 3; }
        ta.dir = /contact\.(youtube|facebook|instagram|whatsapp|msg)/.test(f.k) ? "ltr" : "rtl";
        ta.value = saved[f.k] != null ? saved[f.k] : (defaults()[f.k] || "");
        box.appendChild(ta);

        var prev = el("div", "adm-preview");
        prev.appendChild(el("span", "adm-preview-tag", "معاينة"));
        var ptxt = el("p", null, ta.value);
        if (f.type === "title") ptxt.style.fontSize = "1.15rem", ptxt.style.fontWeight = "700";
        prev.appendChild(ptxt);
        box.appendChild(prev);

        /* النص الإنجليزي المقابل (اختياري): لو اتكتب بيظهر في النسخة الإنجليزية بدل الترجمة التلقائية. */
        var enWrap = el("div", "");
        enWrap.style.marginTop = "8px";
        enWrap.appendChild(el("small", null, "الإنجليزي (اختياري — لو سايبه فاضي بيستخدم الترجمة التلقائية)"));
        var enIn = document.createElement(f.type === "short" ? "input" : "textarea");
        enIn.className = "adm-search";
        if (f.type !== "short") enIn.rows = f.type === "title" ? 2 : 3;
        enIn.dir = "ltr";
        enIn.style.marginTop = "4px";
        enIn.placeholder = "English text (optional)";
        enIn.value = saved["en." + f.k] != null ? saved["en." + f.k] : "";
        enWrap.appendChild(enIn);
        var enPrev = el("p", null, enIn.value);
        enPrev.className = "adm-preview";
        enPrev.style.padding = "10px 12px";
        enPrev.dir = "ltr";
        enPrev.style.margin = "6px 0 0";
        enWrap.appendChild(enPrev);
        box.appendChild(enWrap);

        var acts = el("div", "adm-actions");
        acts.appendChild(U.button("رجّع الأصلي", "ghost", function () {
          var def = defaults()[f.k] || "";
          ta.value = def;
          ptxt.textContent = def;
          delete draft[f.k];
          client().from("site_images").delete().eq("key", PREFIX + f.k).then(function (r) {
            if (r.error) { toast("مش قادر أرجّع: " + r.error.message, 1); return; }
            saved[f.k] = def;
            toast("رجّع للأصلي: " + f.label);
          });
        }));
        box.appendChild(acts);

        ta.addEventListener("input", function () {
          ptxt.textContent = ta.value;
          draft[f.k] = ta.value;
        });
        enIn.addEventListener("input", function () {
          enPrev.textContent = enIn.value;
          draftEn[f.k] = enIn.value;
        });
        body.appendChild(box);
      });

      var bar = el("div", "adm-bar");
      bar.appendChild(U.button("احفظ التعديلات", "", function () {
        var keys = Object.keys(draft);
        var enKeys = Object.keys(draftEn);
        if (!keys.length && !enKeys.length) { toast("مفيش تعديل لتحفظه"); return; }
        var rows = keys.map(function (k) {
          return { key: PREFIX + k, url: String(draft[k]).trim(), updated_at: new Date().toISOString() };
        });
        var clears = [];
        enKeys.forEach(function (k) {
          var v = String(draftEn[k] == null ? "" : draftEn[k]).trim();
          if (!v) { clears.push(PREFIX + "en." + k); return; }
          rows.push({ key: PREFIX + "en." + k, url: v, updated_at: new Date().toISOString() });
        });
        var done = function () {
          rows.forEach(function (x) { saved[x.key.slice(PREFIX.length)] = x.url; });
          clears.forEach(function (full) { delete saved[full.slice(PREFIX.length)]; });
          toast("اتحفظ — التعديل ظاهر على الموقع دلوقتي");
          paintBody();
        };
        var chain = Promise.resolve();
        if (clears.length) {
          chain = client().from("site_images").delete().in("key", clears).then(function (r) {
            if (r.error) { toast("مش قادر أمسح الإنجليزي: " + r.error.message, 1); throw r.error; }
          });
        }
        chain.then(function () {
          if (!rows.length) { done(); return; }
          return client().from("site_images").upsert(rows, { onConflict: "key" }).then(function (r) {
            if (r.error) { toast("مش قادر أحفظ: " + r.error.message, 1); throw r.error; }
            done();
          });
        }).catch(function () {});
      }));
      body.appendChild(bar);
    }

    function load() {
      body.textContent = "";
      body.appendChild(el("p", "adm-hint", "بنجيب النصوص…"));
      client().from("site_images").select("key,url").like("key", PREFIX + "%").then(function (r) {
        if (r.error) { body.textContent = ""; body.appendChild(el("p", "adm-hint bad", "مش قادر أجيب النصوص: " + r.error.message)); return; }
        saved = {};
        (r.data || []).forEach(function (x) { saved[String(x.key).slice(PREFIX.length)] = x.url; });
        paintTabs();
        paintBody();
      });
    }

    load();
  };
})();
