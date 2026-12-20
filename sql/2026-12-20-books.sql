-- كتب مستر كريم: جدول الكتب + طلبات الحجز (استلام من السنتر أو توصيل لمحافظات مصر)
create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null,
  description text,
  price numeric not null default 0,
  price_text text,
  grade text,
  cover_url text,
  available boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create sequence if not exists public.book_orders_seq start 1001;

create table if not exists public.book_orders (
  id uuid primary key default gen_random_uuid(),
  order_no text unique not null default ('BK-' || lpad(nextval('public.book_orders_seq')::text, 5, '0')),
  user_id uuid not null references auth.users(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete restrict,
  qty int not null default 1 check (qty between 1 and 20),
  method text not null default 'center' check (method in ('center','delivery')),
  full_name text,
  phone text,
  governorate text,
  address text,
  notes text,
  status text not null default 'new' check (status in ('new','confirmed','shipped','delivered','canceled')),
  unit_price numeric,
  total numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists book_orders_user_idx on public.book_orders(user_id, created_at desc);
create index if not exists book_orders_status_idx on public.book_orders(status, created_at desc);

alter table public.books enable row level security;
alter table public.book_orders enable row level security;

drop policy if exists books_read on public.books;
create policy books_read on public.books for select using (true);
drop policy if exists books_admin on public.books;
create policy books_admin on public.books for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists book_orders_own on public.book_orders;
create policy book_orders_own on public.book_orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists book_orders_insert on public.book_orders;
create policy book_orders_insert on public.book_orders for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists book_orders_admin on public.book_orders;
create policy book_orders_admin on public.book_orders for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

grant select on public.books to anon, authenticated;
grant select, insert, update, delete on public.books to authenticated;
grant select, insert on public.book_orders to authenticated;
grant update on public.book_orders to authenticated;

insert into public.books(slug,title,description,price,price_text,grade,available,position)
select * from (values
  ('term1','كتاب الترم الأول','شرح المنهج كامل، تدريبات، وامتحانات على كل وحدة — نسخة مطبوعة.',175,'١٧٥ جنيه',null::text,true,1),
  ('term2','كتاب الترم الثاني','شرح المنهج كامل، تدريبات، وامتحانات على كل وحدة — نسخة مطبوعة.',175,'١٧٥ جنيه',null,true,2),
  ('year','باكدج السنة كاملة','الترم الأول والتاني مع بعض بسعر أوفر.',400,'٤٠٠ جنيه',null,true,3),
  ('revision','المراجعة النهائية','مراجعة مركزة قبل الامتحان + نماذج امتحانات.',90,'٩٠ جنيه',null,true,4)
) v(slug,title,description,price,price_text,grade,available,position)
where not exists (select 1 from public.books);

grant usage, select on sequence public.book_orders_seq to authenticated;
