/* نصوص الموقع القابلة للتعديل من لوحة التحكم.
   التخزين: جدول site_images (مفتاح/قيمة نصية) بمفاتيح بادئتها «text.» — نفس
   الجدول اللي «صور الموقع» بتستخدمه، وقراءته متاحة للزوار من غير تسجيل.
   الصفحات بتحط data-txt="المفتاح" على العنصر، والسكريبت ده بيجيب القيم
   ويطبّقها. لو مفيش قيمة محفوظة، بيرجع النص الأصلي المكتوب هنا. */
(function () {
  "use strict";

  var API = "https://muylazfwejossqxfxgis.supabase.co/rest/v1/site_images";
  var KEY = "sb_publishable_CCrNA7yRfTntloIHbgq_2g_m-oAdMZp";
  var PREFIX = "text.";

  var DEFAULTS = {
    "home.hero.title": "إنجليزي الثانوي: شرح، تدريبات، وامتحانات بتتصحح فورًا",
    "home.hero.lead": "دروس بالفيديو، مذكرات وملفات لكل درس، واجبات، وامتحانات على كل وحدة — ومتابعة لتقدمك ودرجاتك خطوة بخطوة، من أولى لتالتة ثانوي مع أستاذ كريم فراج.",
    "home.hero.note": "الوحدات المعلّمة «مجاني» متاحة بدون كود تفعيل. الاشتراك {month1} للشهر (وحدتين)، و{twoMonths} للشهرين، و{term1} للترم، و{year} للسنة كاملة.",
    "home.cta.primary": "اعمل حساب وابدأ",
    "home.cta.secondary": "دخول الطالب",
    "home.courses.title": "اختار مسارك وابدأ التطور",
    "home.start.title": "ابدأ معانا",

    "pricing.title": "الأسعار",
    "pricing.lead": "كل اشتراك بيفتح لك الدروس والامتحانات والمتابعة على حسابك. اختار الشهر، الشهرين، الترم، أو السنة كاملة.",
    "pricing.bundles.title": "الباقات",
    "pricing.bundles.sub": "أكتر من شهر مع بعض في باقة واحدة.",
    "pricing.extras.title": "باقات تانية",
    "pricing.note1.title": "خصم الأخوات",
    "pricing.note1.body": "لو أخوك أو أختك مشترك معاك، اطلب خصم الأخوات وقت الاشتراك وإحنا نحسبهولك.",
    "pricing.note2.title": "طريقة الدفع",
    "pricing.note2.body": "الدفع فودافون كاش أو تحويل، والتفعيل بيتم من الإدارة بعد التأكيد.",
    "pricing.note3.title": "سياسة الاشتراك",
    "pricing.note3.body": "الاسترداد خلال 5 أيام قبل فتح الدروس، وحساب واحد على جهاز واحد، وتغيير الكورس خلال 48 ساعة من التفعيل.",

    "faq.title": "الأسئلة الشائعة",
    "faq.lead": "إجابات سريعة تساعدك تبدأ وتعرف إزاي تستخدم المنصة، ولو محتاج تفاصيل أكتر تواصل معانا مباشرة.",
    "faq.q1": "إزاي أسجل في المنصة؟",
    "faq.a1": "من الصفحة الرئيسية اضغط «حساب جديد»، اكتب اسمك واختار صفك الدراسي، وبعدها أكمل برقم موبايلك وكلمة مرور.",
    "faq.q2": "هل المنصة مجانية؟",
    "faq.a2": "إنشاء الحساب مجاني. الوحدات التي تحمل علامة «مجاني» متاحة بدون كود تفعيل بعد تسجيل الدخول. لو ظهر لك كورس مقفول أو طُلب منك كود، فاشتراكك لسه ما اتّفعّلش. الأسعار: 150 جنيه للشهر (وحدتين)، و290 للشهرين، و400 للترم، و700 للسنة كاملة.",
    "faq.q3": "هل أقدر أسترد فلوسي؟",
    "faq.a3": "أيوة، عندك 5 أيام من التفعيل تسترد فيها المبلغ بشرط إنك ماكونتش فتحت ولا درس في الكورس.",
    "faq.q4": "نسيت كلمة السر أعمل إيه؟",
    "faq.a4": "تواصل مع أ/ كريم على واتساب وهيساعدك تسترجع حسابك.",
    "faq.q5": "هل الامتحانات ليها وقت ومحاولة واحدة؟",
    "faq.a5": "أغلب الامتحانات بمحاولة واحدة ومعاها مراجعة للأخطاء بعد التسليم. بعضها ليه وقت محدد، والمدرس بيسمح بمحاولة جديدة لو في عذر.",
    "faq.q6": "أقدر أذاكر من الموبايل؟",
    "faq.a6": "أه، افتح الموقع من المتصفح وثبّته على الشاشة الرئيسية، وهيشتغل زي التطبيق. وفي مذاكرة بدون نت للنصوص والمفردات.",
    "faq.q7": "إزاي أتواصل مع المدرس؟",
    "faq.a7": "من صندوق الاقتراحات داخل حسابك، أو من قسم تواصل معانا في الصفحة الرئيسية، أو على واتساب.",
    "faq.contact.title": "تحب تسألنا عن حاجة؟",
    "faq.contact.text": "للاستفسار عن الكورسات وطريقة التفعيل، اختار وسيلة التواصل المناسبة.",

    "login.hub": "بوابة الطالب",
    "login.copy.title": "منطقة دخول الطالب",
    "login.copy.text": "أنشئ حسابك أو سجّل دخولك لمتابعة ملفك الدراسي.",
    "login.submit": "دخول",
    "login.forgot": "نسيت كلمة المرور؟",
    "login.google": "الدخول بحساب جوجل",

    "profile.exams": "الدرجات",
    "profile.lessons": "آخر الحصص",
    "profile.points": "النقاط",
    "profile.push.title": "الإشعارات",
    "profile.push.intro": "إشعار «درس النهاردة»: كل يوم بيوصلك إشعار واحد على موبايلك فيه درس النهاردة من كورسك. محتاج تسمح بالإشعارات من المتصفح مرة واحدة بس.",

    "contact.whatsapp": "201558582141",
    "contact.msg": "عايز أعرف تفاصيل الاشتراك في كورسات Englirise",
    "contact.youtube": "https://youtube.com/@englirisekareemfarrag",
    "contact.facebook": "https://www.facebook.com/share/1NAsK1J85s/",
    "contact.instagram": "https://www.instagram.com/englirise__kareem_farrag"
  };

  var values = {};
  var logoUrl = "";

  window.ENG_TEXT_DEFAULTS = DEFAULTS;
  window.engText = function (k) {
    if (values[k] != null && values[k] !== "") return values[k];
    return DEFAULTS[k] != null ? DEFAULTS[k] : "";
  };

  function apply() {
    var nodes = document.querySelectorAll("[data-txt]");
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute("data-txt");
      var v = window.engText(k);
      if (v) nodes[i].textContent = v;
    }

    var wa = String(window.engText("contact.whatsapp")).replace(/[^0-9]/g, "");
    var msg = window.engText("contact.msg");
    var waLinks = document.querySelectorAll("a[data-wa]");
    for (var j = 0; j < waLinks.length; j++) {
      if (!wa) break;
      waLinks[j].setAttribute("href", "https://wa.me/" + wa + (msg ? "?text=" + encodeURIComponent(msg) : ""));
    }

    var social = [["youtube", "contact.youtube"], ["facebook", "contact.facebook"], ["instagram", "contact.instagram"]];
    for (var s = 0; s < social.length; s++) {
      var url = window.engText(social[s][1]);
      if (!url) continue;
      var links = document.querySelectorAll('a[data-social="' + social[s][0] + '"]');
      for (var l = 0; l < links.length; l++) links[l].setAttribute("href", url);
    }

    if (logoUrl) {
      var logos = document.querySelectorAll("img[data-logo]");
      for (var g = 0; g < logos.length; g++) {
        if (logos[g].getAttribute("src") !== logoUrl) logos[g].setAttribute("src", logoUrl);
      }
    }

    try { document.dispatchEvent(new Event("eng-text-ready")); } catch (e) {}
  }

  function load() {
    var url = API + "?select=key,url";
    fetch(url, { headers: { apikey: KEY, Authorization: "Bearer " + KEY }, cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (rows) {
        if (rows && rows.length) {
          values = {};
          for (var i = 0; i < rows.length; i++) {
            var k = String(rows[i].key);
            if (k === "logo") { logoUrl = rows[i].url; continue; }
            if (k.indexOf(PREFIX) === 0) values[k.slice(PREFIX.length)] = rows[i].url;
          }
        }
        apply();
      })
      .catch(function () { apply(); });
  }

  apply();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
  else load();
})();
