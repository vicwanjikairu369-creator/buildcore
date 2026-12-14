-- BuildCore Supply and Properties commerce foundation.
-- Additive only. This migration is not applied to a remote Supabase project.

create table if not exists public.marketplace_suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  company_name text not null,
  description text,
  country text,
  city text,
  verification_status text not null default 'pending',
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_suppliers_company_length check (char_length(company_name) between 2 and 200),
  constraint marketplace_suppliers_description_length check (description is null or char_length(description) <= 5000),
  constraint marketplace_suppliers_verification_valid check (verification_status in ('pending','under_review','verified','rejected','suspended')),
  constraint marketplace_suppliers_status_valid check (status in ('draft','published','suspended','archived'))
);

create table if not exists public.marketplace_cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id uuid not null references public.marketplace_supplier_products(id) on delete cascade,
  quantity integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_cart_quantity_valid check (quantity > 0),
  constraint marketplace_cart_unique unique(user_id, product_id)
);

create table if not exists public.marketplace_purchase_orders (
  id uuid primary key default gen_random_uuid(),
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  reference_number text not null,
  currency char(3) not null,
  subtotal_minor bigint not null,
  status text not null default 'submitted',
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_purchase_orders_reference_unique unique(reference_number),
  constraint marketplace_purchase_orders_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint marketplace_purchase_orders_subtotal_valid check (subtotal_minor >= 0),
  constraint marketplace_purchase_orders_status_valid check (status in ('submitted','confirmed','processing','shipped','delivered','completed','cancelled','disputed')),
  constraint marketplace_purchase_orders_idempotency_unique unique(customer_user_id, idempotency_key)
);

create table if not exists public.marketplace_purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.marketplace_purchase_orders(id) on delete cascade,
  product_id uuid not null references public.marketplace_supplier_products(id) on delete restrict,
  supplier_user_id uuid not null references auth.users(id) on delete restrict,
  quantity integer not null,
  unit_price_minor bigint not null,
  line_total_minor bigint not null,
  created_at timestamptz not null default now(),
  constraint marketplace_purchase_order_quantity_valid check (quantity > 0),
  constraint marketplace_purchase_order_unit_valid check (unit_price_minor >= 0),
  constraint marketplace_purchase_order_line_valid check (line_total_minor >= 0)
);

create table if not exists public.marketplace_property_viewing_requests (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references public.marketplace_properties(id) on delete cascade,
  customer_user_id uuid not null references auth.users(id) on delete cascade,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  requested_at timestamptz not null,
  message text,
  status text not null default 'requested',
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_viewing_message_length check (message is null or char_length(message) <= 3000),
  constraint marketplace_viewing_status_valid check (status in ('requested','confirmed','rescheduled','completed','cancelled','declined')),
  constraint marketplace_viewing_idempotency_unique unique(customer_user_id, property_id, idempotency_key)
);

create or replace function public.marketplace_place_purchase_order(
  p_items jsonb,
  p_currency char(3),
  p_idempotency_key text default null
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_customer uuid := auth.uid();
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_product record;
  v_order_id uuid;
  v_subtotal bigint := 0;
  v_line_total bigint;
  v_reference text;
begin
  if v_customer is null then
    raise exception 'Authentication is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one purchase item is required';
  end if;
  if p_idempotency_key is not null then
    select id into v_order_id
    from public.marketplace_purchase_orders
    where customer_user_id = v_customer
      and idempotency_key = p_idempotency_key;
    if v_order_id is not null then
      return v_order_id;
    end if;
  end if;

  insert into public.marketplace_purchase_orders(
    customer_user_id,
    reference_number,
    currency,
    subtotal_minor,
    status,
    idempotency_key
  )
  values (
    v_customer,
    'PO-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
    upper(p_currency),
    0,
    'submitted',
    p_idempotency_key
  )
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_product_id := nullif(v_item->>'productId', '')::uuid;
    v_quantity := nullif(v_item->>'quantity', '')::integer;
    if v_product_id is null or v_quantity is null or v_quantity <= 0 then
      raise exception 'Invalid purchase item';
    end if;

    select id, supplier_user_id, price, currency, stock_quantity, stock_status, status
    into v_product
    from public.marketplace_supplier_products
    where id = v_product_id
    for update;

    if v_product.id is null then
      raise exception 'Product not found';
    end if;
    if v_product.status <> 'published' then
      raise exception 'Product is not available';
    end if;
    if v_product.price is null or v_product.currency is null or v_product.currency <> upper(p_currency) then
      raise exception 'Product price or currency is unavailable';
    end if;
    if v_product.stock_status = 'out-of-stock'
      or v_product.stock_quantity is null
      or v_product.stock_quantity < v_quantity then
      raise exception 'Insufficient stock';
    end if;

    v_line_total := v_product.price * v_quantity;
    v_subtotal := v_subtotal + v_line_total;

    update public.marketplace_supplier_products
    set stock_quantity = stock_quantity - v_quantity,
        stock_status = case
          when stock_quantity - v_quantity <= 0 then 'out-of-stock'
          when stock_quantity - v_quantity <= 10 then 'limited'
          else 'in-stock'
        end,
        updated_at = now()
    where id = v_product_id;

    insert into public.marketplace_purchase_order_items(
      order_id,
      product_id,
      supplier_user_id,
      quantity,
      unit_price_minor,
      line_total_minor
    )
    values (
      v_order_id,
      v_product_id,
      v_product.supplier_user_id,
      v_quantity,
      v_product.price,
      v_line_total
    );
  end loop;

  update public.marketplace_purchase_orders
  set subtotal_minor = v_subtotal,
      updated_at = now()
  where id = v_order_id;

  delete from public.marketplace_cart_items
  where user_id = v_customer;

  return v_order_id;
exception
  when others then
    raise;
end;
$$;

revoke all on function public.marketplace_place_purchase_order(jsonb, char, text) from public, anon;
grant execute on function public.marketplace_place_purchase_order(jsonb, char, text) to authenticated;

alter table public.marketplace_suppliers enable row level security;
alter table public.marketplace_cart_items enable row level security;
alter table public.marketplace_purchase_orders enable row level security;
alter table public.marketplace_purchase_order_items enable row level security;
alter table public.marketplace_property_viewing_requests enable row level security;

drop policy if exists "marketplace_suppliers_select" on public.marketplace_suppliers;
create policy "marketplace_suppliers_select"
  on public.marketplace_suppliers for select to authenticated
  using (user_id = auth.uid() or status = 'published' or public.is_current_user_administrator());

drop policy if exists "marketplace_suppliers_write" on public.marketplace_suppliers;
create policy "marketplace_suppliers_write"
  on public.marketplace_suppliers for all to authenticated
  using (user_id = auth.uid() or public.is_current_user_administrator())
  with check (user_id = auth.uid() or public.is_current_user_administrator());

drop policy if exists "marketplace_cart_owner" on public.marketplace_cart_items;
create policy "marketplace_cart_owner"
  on public.marketplace_cart_items for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "marketplace_orders_customer_supplier_admin" on public.marketplace_purchase_orders;
create policy "marketplace_orders_customer_supplier_admin"
  on public.marketplace_purchase_orders for select to authenticated
  using (
    customer_user_id = auth.uid()
    or public.is_current_user_administrator()
    or exists (
      select 1
      from public.marketplace_purchase_order_items oi
      where oi.order_id = marketplace_purchase_orders.id
        and oi.supplier_user_id = auth.uid()
    )
  );

drop policy if exists "marketplace_order_items_participants" on public.marketplace_purchase_order_items;
create policy "marketplace_order_items_participants"
  on public.marketplace_purchase_order_items for select to authenticated
  using (
    supplier_user_id = auth.uid()
    or exists (
      select 1
      from public.marketplace_purchase_orders o
      where o.id = marketplace_purchase_order_items.order_id
        and o.customer_user_id = auth.uid()
    )
    or public.is_current_user_administrator()
  );

drop policy if exists "marketplace_viewings_participants" on public.marketplace_property_viewing_requests;
create policy "marketplace_viewings_participants"
  on public.marketplace_property_viewing_requests for all to authenticated
  using (
    customer_user_id = auth.uid()
    or owner_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    customer_user_id = auth.uid()
    or owner_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

revoke all on table public.marketplace_suppliers,
  public.marketplace_cart_items,
  public.marketplace_purchase_orders,
  public.marketplace_purchase_order_items,
  public.marketplace_property_viewing_requests
  from public, anon;

grant select, insert, update, delete on table public.marketplace_suppliers to authenticated;
grant select, insert, update, delete on table public.marketplace_cart_items to authenticated;
grant select on table public.marketplace_purchase_orders to authenticated;
grant select on table public.marketplace_purchase_order_items to authenticated;
grant select, insert, update, delete on table public.marketplace_property_viewing_requests to authenticated;
