-- diagnostic.html / quiz.html بينادوا public_unit_quiz من غير تسجيل.
-- الدالة كانت موجودة بس مفيش execute للـ anon/authenticated، فالصفحة كانت
-- بتقول «الامتحان مش جاهز للصف ده دلوقتي» لكل الصفوف.
grant execute on function public.public_unit_quiz(text, smallint, integer) to anon, authenticated;
