-- Payment safety (fixes double / lost / oversold payments). Run AFTER 001_razorpay_orders.sql.

-- 1) Order fingerprint (same cart + same customer + same price = same fingerprint) so retries reuse one Razorpay order.
alter table public.orders add column if not exists fingerprint text;
create index if not exists orders_fingerprint_idx on public.orders (fingerprint, created_at desc);
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('created','paid','failed','refunded'));

-- 2) Anything that needs a human (failed refund, amount mismatch, duplicate payment found) is logged here.
create table if not exists public.payment_issues (
  id         bigint generated always as identity primary key,
  order_id   text,
  payment_id text,
  kind       text not null,
  detail     text,
  created_at timestamptz not null default now()
);
alter table public.payment_issues enable row level security;

-- 3) Atomic stock hold: an unpaid order created in the last 20 minutes reserves its quantities.
--    Locks the catalog rows so two simultaneous buyers cannot both take the last piece.
create or replace function public.reserve_order(p_order jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare it jsonb; cur int; held int;
begin
  for it in select value from jsonb_array_elements(p_order->'items') loop
    select stock into cur from public.catalog where id = it->>'id' for update;
    if cur is not null then
      select coalesce(sum((i->>'qty')::int), 0) into held
        from public.orders o, jsonb_array_elements(o.items) as i
       where o.status = 'created' and o.created_at > now() - interval '20 minutes' and i->>'id' = it->>'id';
      if cur - held < (it->>'qty')::int then return 'out_of_stock'; end if;
    end if;
  end loop;
  insert into public.orders (id, status, subtotal, discount, coupon_code, amount, customer, items, fingerprint)
  values (p_order->>'id', 'created', (p_order->>'subtotal')::int, (p_order->>'discount')::int,
          nullif(p_order->>'coupon_code', ''), (p_order->>'amount')::int, p_order->'customer', p_order->'items', p_order->>'fingerprint');
  return 'ok';
exception when unique_violation then return 'id_taken';
end $$;
revoke all on function public.reserve_order(jsonb) from public, anon, authenticated;

-- 4) mark_order_paid now returns a status and refuses to sell stock that is gone:
--    'paid' | 'already' | 'refunded' | 'oos' (paid for something that sold out -> caller refunds) | 'missing'
drop function if exists public.mark_order_paid(text, text);
create or replace function public.mark_order_paid(p_order_id text, p_payment_id text)
returns text language plpgsql security definer set search_path = public as $$
declare o public.orders; it jsonb; cur int;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then return 'missing'; end if;
  if o.status = 'paid' then return 'already'; end if;
  if o.status = 'refunded' then return 'refunded'; end if;

  for it in select value from jsonb_array_elements(o.items) loop
    select stock into cur from public.catalog where id = it->>'id' for update;
    if cur is not null and cur < (it->>'qty')::int then
      update public.orders set razorpay_payment_id = p_payment_id where id = p_order_id;
      return 'oos';
    end if;
  end loop;

  for it in select value from jsonb_array_elements(o.items) loop
    update public.catalog set stock = stock - (it->>'qty')::int where id = it->>'id' and stock is not null;
  end loop;
  update public.orders set status = 'paid', razorpay_payment_id = p_payment_id, paid_at = now() where id = p_order_id;
  return 'paid';
end $$;
revoke all on function public.mark_order_paid(text, text) from public, anon, authenticated;
