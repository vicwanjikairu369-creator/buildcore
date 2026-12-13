-- BuildCore Marketplace & Discovery Engine foundation.
-- Additive migration only. It is not applied to a Supabase project.

create table if not exists public.marketplace_properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text not null,
  property_type text not null,
  listing_type text not null,
  location jsonb not null default '{}'::jsonb,
  price bigint,
  currency char(3),
  bedrooms integer,
  bathrooms integer,
  area_sqm numeric,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_properties_title_length check (char_length(title) between 3 and 200),
  constraint marketplace_properties_description_length check (char_length(description) between 10 and 5000),
  constraint marketplace_properties_property_type_valid check (property_type in ('residential','commercial','land')),
  constraint marketplace_properties_listing_type_valid check (listing_type in ('sale','rent')),
  constraint marketplace_properties_location_object check (jsonb_typeof(location) = 'object'),
  constraint marketplace_properties_media_array check (jsonb_typeof(media) = 'array'),
  constraint marketplace_properties_price_valid check (price is null or price >= 0),
  constraint marketplace_properties_currency_valid check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint marketplace_properties_currency_pair_valid check (
    (price is null and currency is null)
    or (price is not null and currency is not null)
  ),
  constraint marketplace_properties_bedrooms_valid check (bedrooms is null or bedrooms between 0 and 100),
  constraint marketplace_properties_bathrooms_valid check (bathrooms is null or bathrooms between 0 and 100),
  constraint marketplace_properties_area_valid check (area_sqm is null or area_sqm >= 0),
  constraint marketplace_properties_status_valid check (status in ('draft','published','suspended','archived'))
);

create index if not exists idx_marketplace_properties_public
  on public.marketplace_properties(status, updated_at desc)
  where status = 'published';
create index if not exists idx_marketplace_properties_owner
  on public.marketplace_properties(owner_id, updated_at desc);

create table if not exists public.marketplace_courses (
  id uuid primary key default gen_random_uuid(),
  instructor_user_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text not null,
  category text not null,
  instructor_name text not null,
  duration_hours numeric,
  format text not null,
  price bigint,
  currency char(3),
  enrolment_open boolean not null default true,
  location jsonb not null default '{}'::jsonb,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_courses_title_length check (char_length(title) between 3 and 200),
  constraint marketplace_courses_description_length check (char_length(description) between 10 and 5000),
  constraint marketplace_courses_category_length check (char_length(category) between 1 and 64),
  constraint marketplace_courses_instructor_length check (char_length(instructor_name) between 1 and 120),
  constraint marketplace_courses_duration_valid check (duration_hours is null or duration_hours >= 0),
  constraint marketplace_courses_format_valid check (format in ('online','physical','hybrid')),
  constraint marketplace_courses_price_valid check (price is null or price >= 0),
  constraint marketplace_courses_currency_valid check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint marketplace_courses_currency_pair_valid check (
    (price is null and currency is null)
    or (price is not null and currency is not null)
  ),
  constraint marketplace_courses_location_object check (jsonb_typeof(location) = 'object'),
  constraint marketplace_courses_media_array check (jsonb_typeof(media) = 'array'),
  constraint marketplace_courses_status_valid check (status in ('draft','published','suspended','archived'))
);

create index if not exists idx_marketplace_courses_public
  on public.marketplace_courses(status, updated_at desc)
  where status = 'published';
create index if not exists idx_marketplace_courses_instructor
  on public.marketplace_courses(instructor_user_id, updated_at desc);

create table if not exists public.marketplace_supplier_products (
  id uuid primary key default gen_random_uuid(),
  supplier_user_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text not null,
  category text not null,
  subcategory text,
  unit_of_measure text,
  price bigint,
  currency char(3),
  stock_status text not null default 'unknown',
  stock_quantity integer,
  delivers boolean not null default false,
  location jsonb not null default '{}'::jsonb,
  media jsonb not null default '[]'::jsonb,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint marketplace_supplier_products_title_length check (char_length(title) between 3 and 200),
  constraint marketplace_supplier_products_description_length check (char_length(description) between 10 and 5000),
  constraint marketplace_supplier_products_category_length check (char_length(category) between 1 and 64),
  constraint marketplace_supplier_products_subcategory_length check (subcategory is null or char_length(subcategory) <= 64),
  constraint marketplace_supplier_products_unit_length check (unit_of_measure is null or char_length(unit_of_measure) <= 40),
  constraint marketplace_supplier_products_price_valid check (price is null or price >= 0),
  constraint marketplace_supplier_products_currency_valid check (currency is null or currency ~ '^[A-Z]{3}$'),
  constraint marketplace_supplier_products_currency_pair_valid check (
    (price is null and currency is null)
    or (price is not null and currency is not null)
  ),
  constraint marketplace_supplier_products_stock_valid check (stock_status in ('in-stock','limited','out-of-stock','unknown')),
  constraint marketplace_supplier_products_quantity_valid check (stock_quantity is null or stock_quantity >= 0),
  constraint marketplace_supplier_products_location_object check (jsonb_typeof(location) = 'object'),
  constraint marketplace_supplier_products_media_array check (jsonb_typeof(media) = 'array'),
  constraint marketplace_supplier_products_status_valid check (status in ('draft','published','suspended','archived'))
);

create index if not exists idx_marketplace_supplier_products_public
  on public.marketplace_supplier_products(status, updated_at desc)
  where status = 'published';
create index if not exists idx_marketplace_supplier_products_supplier
  on public.marketplace_supplier_products(supplier_user_id, updated_at desc);

create table if not exists public.marketplace_saved_listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  listing_category text not null,
  listing_id uuid not null,
  created_at timestamptz not null default now(),
  constraint marketplace_saved_category_valid check (
    listing_category in ('services','professionals','suppliers','properties','projects','courses','digital-solutions')
  ),
  constraint marketplace_saved_unique unique(user_id, listing_category, listing_id)
);

create index if not exists idx_marketplace_saved_user_created
  on public.marketplace_saved_listings(user_id, created_at desc);

create or replace function public.marketplace_prepare_listing()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_owner_id uuid;
  v_admin boolean := public.is_current_user_administrator();
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;

  if tg_table_name = 'marketplace_properties' then
    v_owner_id := new.owner_id;
  elsif tg_table_name = 'marketplace_courses' then
    v_owner_id := new.instructor_user_id;
  elsif tg_table_name = 'marketplace_supplier_products' then
    v_owner_id := new.supplier_user_id;
  end if;

  if tg_op = 'INSERT' and v_owner_id is distinct from auth.uid() and not v_admin then
    raise exception 'Listing owner must be the authenticated provider';
  end if;
  if tg_op = 'UPDATE' then
    if tg_table_name = 'marketplace_properties' and new.owner_id is distinct from old.owner_id then
      raise exception 'Listing ownership is immutable';
    elsif tg_table_name = 'marketplace_courses' and new.instructor_user_id is distinct from old.instructor_user_id then
      raise exception 'Listing ownership is immutable';
    elsif tg_table_name = 'marketplace_supplier_products' and new.supplier_user_id is distinct from old.supplier_user_id then
      raise exception 'Listing ownership is immutable';
    end if;
  end if;
  if not v_admin and v_owner_id is distinct from auth.uid() then
    raise exception 'Only the listing owner or administrator may manage this listing';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.marketplace_prepare_listing() from public;

drop trigger if exists marketplace_properties_prepare_write on public.marketplace_properties;
create trigger marketplace_properties_prepare_write
  before insert or update on public.marketplace_properties
  for each row execute function public.marketplace_prepare_listing();

drop trigger if exists marketplace_courses_prepare_write on public.marketplace_courses;
create trigger marketplace_courses_prepare_write
  before insert or update on public.marketplace_courses
  for each row execute function public.marketplace_prepare_listing();

drop trigger if exists marketplace_supplier_products_prepare_write on public.marketplace_supplier_products;
create trigger marketplace_supplier_products_prepare_write
  before insert or update on public.marketplace_supplier_products
  for each row execute function public.marketplace_prepare_listing();

alter table public.marketplace_properties enable row level security;
alter table public.marketplace_courses enable row level security;
alter table public.marketplace_supplier_products enable row level security;
alter table public.marketplace_saved_listings enable row level security;

drop policy if exists "marketplace_properties_select_public" on public.marketplace_properties;
create policy "marketplace_properties_select_public"
  on public.marketplace_properties for select to anon
  using (status = 'published');

create policy "marketplace_properties_select_owner"
  on public.marketplace_properties for select to authenticated
  using (
    status = 'published'
    or owner_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "marketplace_properties_write_owner_or_admin"
  on public.marketplace_properties for all to authenticated
  using (owner_id = auth.uid() or public.is_current_user_administrator())
  with check (owner_id = auth.uid() or public.is_current_user_administrator());

drop policy if exists "marketplace_courses_select_public" on public.marketplace_courses;
create policy "marketplace_courses_select_public"
  on public.marketplace_courses for select to anon
  using (status = 'published');

create policy "marketplace_courses_select_owner"
  on public.marketplace_courses for select to authenticated
  using (
    status = 'published'
    or instructor_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "marketplace_courses_write_owner_or_admin"
  on public.marketplace_courses for all to authenticated
  using (instructor_user_id = auth.uid() or public.is_current_user_administrator())
  with check (instructor_user_id = auth.uid() or public.is_current_user_administrator());

drop policy if exists "marketplace_supplier_products_select_public" on public.marketplace_supplier_products;
create policy "marketplace_supplier_products_select_public"
  on public.marketplace_supplier_products for select to anon
  using (status = 'published');

create policy "marketplace_supplier_products_select_owner"
  on public.marketplace_supplier_products for select to authenticated
  using (
    status = 'published'
    or supplier_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "marketplace_supplier_products_write_owner_or_admin"
  on public.marketplace_supplier_products for all to authenticated
  using (supplier_user_id = auth.uid() or public.is_current_user_administrator())
  with check (supplier_user_id = auth.uid() or public.is_current_user_administrator());

create policy "marketplace_saved_select_own"
  on public.marketplace_saved_listings for select to authenticated
  using (user_id = auth.uid());

create policy "marketplace_saved_insert_own"
  on public.marketplace_saved_listings for insert to authenticated
  with check (user_id = auth.uid());

create policy "marketplace_saved_delete_own"
  on public.marketplace_saved_listings for delete to authenticated
  using (user_id = auth.uid());

revoke all on table public.marketplace_properties,
  public.marketplace_courses,
  public.marketplace_supplier_products,
  public.marketplace_saved_listings
  from public, anon;

grant select on table public.marketplace_properties to anon, authenticated;
grant select on table public.marketplace_courses to anon, authenticated;
grant select on table public.marketplace_supplier_products to anon, authenticated;
grant insert, update, delete on table public.marketplace_properties,
  public.marketplace_courses,
  public.marketplace_supplier_products
  to authenticated;
grant select, insert, delete on table public.marketplace_saved_listings to authenticated;
