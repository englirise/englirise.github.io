-- رجوع v266: حذف دالة لوحة الشهور.
revoke execute on function public.student_month_board() from authenticated;
drop function if exists public.student_month_board();
notify pgrst, 'reload schema';
