-- v274: أسئلة الشات بقت تتبع لغة المنصة: عربي افتراضي، وإنجليزي لما الطالب يحوّل الموقع.
-- الأعمدة القديمة (label/body) هي النسخة الإنجليزية، وبنضيف النسخة العربية.
alter table public.support_replies add column if not exists label_ar text;
alter table public.support_replies add column if not exists body_ar text;

update public.support_replies set
  label_ar = 'إزاي أفعّل اشتراكي؟',
  body_ar = 'ابعت سكرين شوت الدفع على واتساب وهنفعّله على طول، وبيفتح الشهر اللي اخترته.'
where id = '392619ec-8bce-47ac-8500-358e76e2aad3';

update public.support_replies set
  label_ar = 'الحصة إمتى؟',
  body_ar = 'مواعيد الحصص بتتحدد كل أسبوع في جروب الحصة، وهتلاقيها كمان في تاب «الحصص».'
where id = '90f860af-ac18-4dbf-add3-a3750ae24cea';

update public.support_replies set
  label_ar = 'نسيت كلمة السر',
  body_ar = 'من صفحة الدخول اضغط «نسيت كلمة السر»، اكتب إيميلك، وهيوصلك رابط لإعادة التعيين.'
where id = 'b6d0bfaa-1b19-48fa-8ea9-20cac3b3d826';

update public.support_replies set
  label_ar = 'الاشتراك بكام؟',
  body_ar = 'الشهر 125 جنيه (وحدتين)، والشهرين 200، والترم 290، والسنة كاملة 750. التفاصيل كلها في صفحة الأسعار.'
where id = '341a39da-95a1-46b5-9180-a3d9ab93c99d';

update public.support_replies set
  label_ar = 'الملازم فين؟',
  body_ar = 'ملازم الـPDF جوه كل درس جنب الفيديو — اضغط «الملزمة» وهتلاقيها.'
where id = '8302a867-0613-43dd-a120-43a366d10f7b';

update public.support_replies set
  label_ar = 'الامتحانات فين؟',
  body_ar = 'كل وحدة ليها امتحان في آخرها، وهتلاقيه في صفحة الشهر تحت «امتحانات الشهر»، ودرجتك بتظهر على طول.'
where id = '6e3864ed-64f4-4393-ad7d-2e0760cedb14';

update public.support_replies set
  label_ar = 'أجيب الشهادة إزاي؟',
  body_ar = 'لما تخلص دروس الكورس، زرار «شهادتك» بيظهر في صفحة الكورس — تقدر تطبعها أو تنزّلها PDF، وفيها رقم تحقق.'
where id = '121a12b1-1d32-4d68-99df-9a7dabbaba42';

notify pgrst, 'reload schema';
