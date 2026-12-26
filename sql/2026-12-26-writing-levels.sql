-- Englirise: نماذج الكتابة موزّعة على المستويات A1–C2 (زي الجرامر والتعبيرات)
-- عمود level جديد + توزيع النماذج الثمانية القديمة + ٥ نماذج إضافية (إنجليزي بالكامل).
-- Rollback: alter table public.writing_models drop column if exists level; + حذف النماذج الجديدة بالـslug.

alter table public.writing_models add column if not exists level text;

update public.writing_models set level = 'A1' where slug = 'my-school';
update public.writing_models set level = 'A2' where slug = 'informal-email';
update public.writing_models set level = 'A2' where slug = 'opinion-paragraph';
update public.writing_models set level = 'A2' where slug = 'describe-place';
update public.writing_models set level = 'B1' where slug = 'formal-email';
update public.writing_models set level = 'B1' where slug = 'short-story';
update public.writing_models set level = 'B2' where slug = 'advantages-essay';
update public.writing_models set level = 'C1' where slug = 'social-opinion';
insert into public.writing_models (slug, title, kind, level, prompt, model, words, marker, tips, position, published)
values ('invitation-message', 'رسالة دعوة قصيرة', 'email', 'A1', 'Write a short message to a friend. Invite them to your birthday party. Say the day, the time and the place, and ask them to answer you before Thursday.', 'Hi Omar,

It is my birthday on Friday and I am having a small party at home. It starts at seven in the evening. My flat is at 12 Nile Street, near the big pharmacy. You can come by bus number 5.

Can you come? Please tell me before Thursday so I can buy enough food.

See you,
Sami', 62, '{"h": "المصحح بيدوّر على إيه", "lines": ["تحية بسيطة (Hi) + سبب الرسالة في أول سطرين.", "اليوم والوقت والمكان مكتوبين بوضوح.", "سؤال في الآخر + ختام ودّي (See you)."]}'::jsonb, '["اكتب الوقت والمكان في جملة واحدة قصيرة.", "اسأل سؤال واحد بس في الآخر.", "الرسالة الودية بجمل قصيرة: مفيش Dear Sir."]'::jsonb, 9, true)
on conflict (slug) do update set level = excluded.level, title = excluded.title, prompt = excluded.prompt, model = excluded.model, words = excluded.words, marker = excluded.marker, tips = excluded.tips, position = excluded.position, published = true;
insert into public.writing_models (slug, title, kind, level, prompt, model, words, marker, tips, position, published)
values ('local-change-article', 'مقال عن تغيير في حيّك', 'essay', 'B2', 'Write an article for your school magazine about one change you would like to see in your neighbourhood. Say what the change is, why it matters, and who should pay for it.', 'A Quieter Street

Our street has one problem that everybody talks about and nobody fixes: there is no safe place to walk. Cars park on both sides, and children cross between them on their way to school. Every morning somebody waits at the corner for a gap that never comes.

The change I would suggest is simple. Close the street to cars between seven and nine in the morning, and open it again afterwards. Shops would still receive their deliveries, and parents would walk to school without watching the road every second.

Some neighbours will say the change is inconvenient, and they are right. But the inconvenience is short, and the risk we accept now is not. A city that cannot give children ten metres of safe pavement has made a choice, even if nobody remembers making it.

Who should pay? Not the residents. The council already spends money on road repairs that last a season. It could spend a little of it on paint, two signs and a gate that opens at nine.', 155, '{"h": "المصحح بيدوّر على إيه", "lines": ["عنوان + مقدمة بتحدد المشكلة في ٣ سطور.", "التغيير المقترح واضح ومحدد (مش كلام عام).", "رأي مضاد وردّ عليه في فقرة منفصلة.", "خاتمة بترد على سؤال «مين يدفع»."]}'::jsonb, '["حدد التغيير في جملة واحدة قبل ما تشرح.", "اذكر الرأي المضاد باحترام وردّ عليه بمثال.", "مفيش جمل أطول من ٢٠ كلمة."]'::jsonb, 10, true)
on conflict (slug) do update set level = excluded.level, title = excluded.title, prompt = excluded.prompt, model = excluded.model, words = excluded.words, marker = excluded.marker, tips = excluded.tips, position = excluded.position, published = true;
insert into public.writing_models (slug, title, kind, level, prompt, model, words, marker, tips, position, published)
values ('remote-work-essay', 'مقال: هل العمل عن بعد بيضر الشباب؟', 'essay', 'C1', 'Some people argue that remote work harms young employees, who learn their profession by watching experienced colleagues. Discuss this claim and give your own view.', 'The argument that remote work harms the young has an obvious appeal: it is true that most of us learned our work by overhearing it. A junior designer in an office learns as much from a half-heard argument over a layout as from the brief itself. Remove the room, and that accidental education disappears.

Yet the claim confuses the office with the learning. What the junior actually needed was proximity to judgement, and judgement can be shown in a shared screen as easily as across a desk, provided somebody bothers to show it. The companies that suffer are those which replaced the room with nothing and assumed that learning would look after itself.

There is, however, a real cost that the optimists understate. Accidental learning cannot be scheduled, and what cannot be scheduled is rarely measured. A manager who cannot see it will not protect it.

My view is that the harm is real but conditional. Remote work punishes organisations that never made their expertise visible in the first place; in offices that did, the loss is smaller than the argument suggests.', 185, '{"h": "المصحح بيدوّر على إيه", "lines": ["الادعاء متعرّض ليه بإنصاف، مش مرفوض من أول سطر.", "تمييز واضح بين المكتب والتعلّم نفسه.", "اعتراف بتكلفة حقيقية (الحجة مش أحادية).", "موقف شخصي صريح في الفقرة الأخيرة."]}'::jsonb, '["استخدم However / Yet / There is a real cost عشان تبان متوازن.", "كل فقرة فكرة واحدة.", "الخاتمة موقف، مش تلخيص."]'::jsonb, 11, true)
on conflict (slug) do update set level = excluded.level, title = excluded.title, prompt = excluded.prompt, model = excluded.model, words = excluded.words, marker = excluded.marker, tips = excluded.tips, position = excluded.position, published = true;
insert into public.writing_models (slug, title, kind, level, prompt, model, words, marker, tips, position, published)
values ('review-critical', 'مراجعة نقدية لكتاب أو فيلم', 'essay', 'C2', 'Write a review of a book or a film you know well. Do not summarise the plot. Judge what the work is trying to do and whether it succeeds.', 'A Film That Refuses to Explain Itself

Most films about grief explain the grief. They give it a cause, a scene of collapse, and a recovery that arrives on schedule. This one does none of that, and for its first half hour it is genuinely difficult to like.

The camera stays too long on rooms that contain nothing dramatic. A kettle boils. Somebody folds a sheet badly. It is only afterwards, when a stranger asks a harmless question and the answer arrives two seconds late, that the method becomes clear: the film has been teaching us to notice what the character cannot say.

That patience is also the film''s weakness. The final act, which should trust what it has built, reaches instead for a speech, and the speech explains exactly what the previous ninety minutes had the discipline to leave alone.

Still, a film that risks boring its audience in order to make silence legible is doing something most films will not attempt. I would rather watch it twice than watch a better-made film once.', 180, '{"h": "المصحح بيدوّر على إيه", "lines": ["مفيش تلخيص للأحداث — حكم وتحليل.", "نقطة قوة محددة بمثال من العمل نفسه.", "نقد حقيقي (نهاية بتشرح زيادة).", "حكم نهائي واضح ومبرر."]}'::jsonb, '["اسم العمل ومشهد واحد محدد أقوى من وصف عام.", "النقد لازم يكون محدد، مش «كان حلو».", "الجملة الأخيرة رأي، مش سؤال."]'::jsonb, 12, true)
on conflict (slug) do update set level = excluded.level, title = excluded.title, prompt = excluded.prompt, model = excluded.model, words = excluded.words, marker = excluded.marker, tips = excluded.tips, position = excluded.position, published = true;
insert into public.writing_models (slug, title, kind, level, prompt, model, words, marker, tips, position, published)
values ('memory-and-technology-essay', 'مقال: الذاكرة والتكنولوجيا', 'essay', 'C2', '''We no longer remember; we look things up.'' Write a discursive essay on whether technology has damaged memory or merely changed what we ask of it.', 'The complaint is old enough to be respectable: we no longer remember, we look things up. Socrates made a version of it about writing, and his worry was that a written record would weaken the mind that used to carry it. We have been carrying the argument ever since, with the technology changing and the shape of the complaint remaining almost identical.

What the complaint tends to miss is that memory was never a single faculty. There is the memory of a telephone number, which we have cheerfully outsourced, and the memory of how a person behaves when they are frightened, which no device has yet learned to store for us. Losing the first is not the same as losing the second, and it is dishonest to let the word do the work of both.

A more defensible worry is about rehearsal. We remember what we revisit, and a search engine rewards revisiting nothing. That is a real change, and its cost will not appear for a generation.

So: not damaged, but differently spent. The question worth asking is not whether we remember less, but what we have stopped practising in order to remember other things.', 190, '{"h": "المصحح بيدوّر على إيه", "lines": ["الادعاء في العنوان متعرّض ليه بمرجع تاريخي (سقراط/الكتابة).", "تفكيك للمفهوم (أنواع مختلفة للذاكرة).", "تمييز بين تغيير وتلف — ده لبّ السؤال.", "خاتمة بترجع للعنوان وتجاوبه."]}'::jsonb, '["مرجع واحد تاريخي بيقوّي الحجة أكتر من خمسة اقتباسات.", "استخدم التمييز (ليس X بل Y) بحساب، مرة واحدة.", "الجملة الأخيرة تفتح، مش تقفل بالكامل."]'::jsonb, 13, true)
on conflict (slug) do update set level = excluded.level, title = excluded.title, prompt = excluded.prompt, model = excluded.model, words = excluded.words, marker = excluded.marker, tips = excluded.tips, position = excluded.position, published = true;
select string_agg(coalesce(level,'??')||':'||n, ' ' order by coalesce(level,'??')) as per_level from (select level, count(*) n from public.writing_models where published group by level) x;
