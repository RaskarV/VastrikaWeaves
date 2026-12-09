-- Vastrika Weaves: Razorpay orders + server-side price source.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.catalog (
  id        text primary key,            -- same ids as assets/js/data/products.js
  price     integer not null check (price > 0),   -- MRP in rupees
  discount  integer not null default 0 check (discount between 0 and 90),  -- percent
  active    boolean not null default true,
  stock     integer                      -- null = untracked
);

create table if not exists public.coupons (
  code   text primary key,               -- stored UPPERCASE
  type   text not null check (type in ('percent','flat')),
  value  integer not null check (value > 0),
  min    integer not null default 0,     -- minimum subtotal in rupees
  active boolean not null default true
);

create table if not exists public.orders (
  id                   text primary key,           -- e.g. VW48213907
  razorpay_order_id    text unique,
  razorpay_payment_id  text,
  status               text not null default 'created' check (status in ('created','paid','failed')),
  subtotal             integer not null,
  discount             integer not null default 0,
  coupon_code          text,
  amount               integer not null,           -- rupees actually charged
  customer             jsonb not null,
  items                jsonb not null,
  created_at           timestamptz not null default now(),
  paid_at              timestamptz
);

-- Only the Edge Functions (service role) touch these tables. No public policies on purpose.
alter table public.catalog enable row level security;
alter table public.coupons enable row level security;
alter table public.orders  enable row level security;

-- Idempotent: marks an order paid and reduces tracked stock exactly once, whether the browser
-- verification or the webhook arrives first. Returns true only on the call that did the update.
create or replace function public.mark_order_paid(p_order_id text, p_payment_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare it jsonb;
begin
  update public.orders
     set status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now()
   where id = p_order_id and status <> 'paid';
  if not found then return false; end if;
  for it in select * from jsonb_array_elements((select items from public.orders where id = p_order_id)) loop
    update public.catalog
       set stock = greatest(0, stock - (it->>'qty')::int)
     where id = it->>'id' and stock is not null;
  end loop;
  return true;
end $$;
revoke all on function public.mark_order_paid(text, text) from public, anon, authenticated;

-- Seed from assets/js/data/products.js. Re-run the upsert whenever you change prices/discounts/stock
-- (or edit the rows in Table Editor). The server charges what is in this table, not what the browser sends.
insert into public.catalog (id, price, discount, active, stock) values
  ('vw-01', 18500, 0, true, null),
  ('vw-02', 22400, 0, true, null),
  ('vw-03', 11200, 0, true, null),
  ('vw-04', 6850, 0, true, null),
  ('vw-05', 28900, 0, true, null),
  ('vw-06', 9400, 0, true, null),
  ('vw-07', 7650, 0, true, null),
  ('vw-08', 12800, 0, true, null)
on conflict (id) do update set price = excluded.price, discount = excluded.discount, active = excluded.active, stock = excluded.stock;

-- Coupons (mirror the ones you create in the admin panel), e.g.:
-- insert into public.coupons (code, type, value, min) values ('WELCOME10', 'percent', 10, 5000);
