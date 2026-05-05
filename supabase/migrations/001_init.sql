-- Goods shop schema
-- Tables: products, orders
-- Auth: Supabase Auth (email/password, no email confirm)
-- Admin: hardcoded email check 'admin@admin.com'

create extension if not exists "pgcrypto";

------------------------------------------------------------
-- products
------------------------------------------------------------
create table if not exists public.products (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  price       integer not null check (price >= 0),
  description text not null default '',
  stock       integer not null default 100 check (stock >= 0),
  emoji       text not null default '📦',
  bg_color    text not null default '#FFF1E6',
  created_at  timestamptz not null default now()
);

------------------------------------------------------------
-- orders
------------------------------------------------------------
create table if not exists public.orders (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  user_email        text not null,
  product_id        uuid not null references public.products(id),
  product_name      text not null,
  amount            integer not null check (amount >= 0),
  toss_order_id     text not null unique,
  toss_payment_key  text,
  status            text not null default 'pending' check (status in ('pending','paid','failed','cancelled')),
  created_at        timestamptz not null default now(),
  paid_at           timestamptz
);

create index if not exists orders_user_id_idx on public.orders(user_id);
create index if not exists orders_status_idx  on public.orders(status);

------------------------------------------------------------
-- RLS
------------------------------------------------------------
alter table public.products enable row level security;
alter table public.orders   enable row level security;

-- products: anyone can read
drop policy if exists "products read all" on public.products;
create policy "products read all"
  on public.products for select
  to anon, authenticated
  using (true);

-- orders: user can read their own; admin reads all
drop policy if exists "orders read own or admin" on public.orders;
create policy "orders read own or admin"
  on public.orders for select
  to authenticated
  using (
    auth.uid() = user_id
    or (auth.jwt() ->> 'email') = 'admin@admin.com'
  );

-- orders: authenticated user can insert their own pending row
drop policy if exists "orders insert own" on public.orders;
create policy "orders insert own"
  on public.orders for insert
  to authenticated
  with check (auth.uid() = user_id);

-- (No client-side UPDATE policy — Edge Function uses service_role to mark paid)

------------------------------------------------------------
-- Seed products (4 goods)
------------------------------------------------------------
insert into public.products (name, price, description, stock, emoji, bg_color) values
  ('클로드 머그컵',     15000, '아침 커피와 함께하는 코딩 친구. 350ml 세라믹.',          100, '☕', '#FFE5D0'),
  ('클로드 티셔츠',     25000, '부드러운 면 100%. 오버핏 실루엣. M/L/XL.',                 60, '👕', '#FFD8C2'),
  ('클로드 스티커 팩',   5000, '노트북을 꾸미는 12종 미니 스티커 세트.',                  300, '✨', '#FFEFD9'),
  ('클로드 에코백',     12000, '데일리용 캔버스 에코백. A4 수납 가능.',                    80, '🛍️', '#F5E6D3')
on conflict do nothing;
