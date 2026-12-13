-- BuildCore Milestone 7: financial core.
-- Additive migration only. Not applied to a Supabase project.

create table if not exists public.financial_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_type text not null,
  currency char(3) not null,
  label text,
  status text not null default 'active',
  created_at timestamptz not null default now(),
  constraint financial_accounts_type_valid check (account_type in ('customer','provider','platform')),
  constraint financial_accounts_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_accounts_status_valid check (status in ('active','suspended','closed')),
  constraint financial_accounts_label_length check (label is null or char_length(label) <= 200),
  constraint financial_accounts_unique unique(user_id, account_type, currency)
);

create table if not exists public.financial_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  quotation_id uuid references public.crm_quotations(id) on delete restrict,
  service_order_id uuid references public.crm_service_orders(id) on delete restrict,
  currency char(3) not null,
  subtotal_minor bigint not null,
  discount_minor bigint not null default 0,
  tax_minor bigint not null default 0,
  total_minor bigint not null,
  paid_minor bigint not null default 0,
  balance_minor bigint not null,
  status text not null default 'unpaid',
  due_at timestamptz,
  issued_at timestamptz not null default now(),
  payment_terms text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_invoices_number_length check (char_length(invoice_number) between 5 and 40),
  constraint financial_invoices_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_invoices_money_valid check (
    subtotal_minor >= 0 and discount_minor >= 0 and tax_minor >= 0
    and total_minor >= 0 and paid_minor >= 0 and balance_minor >= 0
  ),
  constraint financial_invoices_status_valid check (status in ('unpaid','partially_paid','paid','overdue','cancelled','void')),
  constraint financial_invoices_payment_terms_length check (payment_terms is null or char_length(payment_terms) <= 10000)
);

create unique index if not exists idx_financial_invoices_number on public.financial_invoices(invoice_number);
create unique index if not exists idx_financial_invoices_idempotency
  on public.financial_invoices(customer_user_id, idempotency_key)
  where idempotency_key is not null;
create index if not exists idx_financial_invoices_customer on public.financial_invoices(customer_user_id, status, issued_at desc);
create index if not exists idx_financial_invoices_provider on public.financial_invoices(provider_user_id, status, issued_at desc);

create table if not exists public.financial_invoice_items (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.financial_invoices(id) on delete cascade,
  description text not null,
  quantity numeric not null,
  unit text not null,
  unit_price_minor bigint not null,
  line_total_minor bigint not null,
  sort_order integer not null default 0,
  constraint financial_invoice_items_description_length check (char_length(description) between 1 and 1000),
  constraint financial_invoice_items_quantity_valid check (quantity > 0),
  constraint financial_invoice_items_unit_length check (char_length(unit) between 1 and 40),
  constraint financial_invoice_items_money_valid check (unit_price_minor >= 0 and line_total_minor >= 0)
);

create table if not exists public.financial_payment_attempts (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.financial_invoices(id) on delete restrict,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  provider_code text not null default 'mpesa_daraja',
  provider_attempt_reference text,
  merchant_request_id text,
  checkout_request_id text,
  receipt_reference text,
  amount_minor bigint not null,
  currency char(3) not null,
  status text not null default 'requested',
  provider_payload jsonb,
  callback_payload jsonb,
  idempotency_key text,
  requested_at timestamptz not null default now(),
  confirmed_at timestamptz,
  failed_at timestamptz,
  timed_out_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_attempt_amount_valid check (amount_minor > 0),
  constraint financial_attempt_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_attempt_status_valid check (status in (
    'requested','initiation_pending','customer_action_pending','provider_confirmation_pending',
    'successful','failed','cancelled','timed_out','reconciled','unmatched'
  )),
  constraint financial_attempt_payload_object check (
    provider_payload is null or jsonb_typeof(provider_payload) = 'object'
  ),
  constraint financial_attempt_callback_object check (
    callback_payload is null or jsonb_typeof(callback_payload) = 'object'
  )
);

create unique index if not exists idx_financial_attempts_idempotency
  on public.financial_payment_attempts(customer_user_id, idempotency_key)
  where idempotency_key is not null;
create unique index if not exists idx_financial_attempts_checkout
  on public.financial_payment_attempts(checkout_request_id)
  where checkout_request_id is not null;
create unique index if not exists idx_financial_attempts_receipt
  on public.financial_payment_attempts(receipt_reference)
  where receipt_reference is not null;
create index if not exists idx_financial_attempts_invoice on public.financial_payment_attempts(invoice_id, created_at desc);

create table if not exists public.financial_transactions (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid references public.financial_invoices(id) on delete restrict,
  attempt_id uuid references public.financial_payment_attempts(id) on delete restrict,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid references auth.users(id) on delete restrict,
  transaction_type text not null,
  entry_type text not null,
  amount_minor bigint not null,
  currency char(3) not null,
  status text not null,
  reference text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint financial_transactions_type_valid check (transaction_type in ('payment','refund','fee','commission','settlement','adjustment')),
  constraint financial_transactions_entry_valid check (entry_type in ('debit','credit')),
  constraint financial_transactions_amount_valid check (amount_minor > 0),
  constraint financial_transactions_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_transactions_status_valid check (status in ('pending','confirmed','failed','cancelled','reversed')),
  constraint financial_transactions_reference_unique unique(reference),
  constraint financial_transactions_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create index if not exists idx_financial_transactions_invoice on public.financial_transactions(invoice_id, created_at desc);
create index if not exists idx_financial_transactions_attempt on public.financial_transactions(attempt_id, created_at desc);

create table if not exists public.financial_receipts (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.financial_invoices(id) on delete restrict,
  attempt_id uuid not null references public.financial_payment_attempts(id) on delete restrict,
  transaction_id uuid not null references public.financial_transactions(id) on delete restrict,
  receipt_number text not null,
  amount_minor bigint not null,
  currency char(3) not null,
  issued_at timestamptz not null default now(),
  constraint financial_receipts_number_unique unique(receipt_number),
  constraint financial_receipts_amount_valid check (amount_minor > 0),
  constraint financial_receipts_currency_valid check (currency ~ '^[A-Z]{3}$')
);

create table if not exists public.financial_refunds (
  id uuid primary key default gen_random_uuid(),
  invoice_id uuid not null references public.financial_invoices(id) on delete restrict,
  transaction_id uuid not null references public.financial_transactions(id) on delete restrict,
  customer_user_id uuid not null references auth.users(id) on delete restrict,
  provider_user_id uuid references auth.users(id) on delete restrict,
  amount_minor bigint not null,
  currency char(3) not null,
  reason text not null,
  evidence jsonb not null default '[]'::jsonb,
  status text not null default 'requested',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_refunds_amount_valid check (amount_minor > 0),
  constraint financial_refunds_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_refunds_reason_length check (char_length(reason) between 1 and 3000),
  constraint financial_refunds_evidence_array check (jsonb_typeof(evidence) = 'array'),
  constraint financial_refunds_status_valid check (status in ('requested','approved','rejected','processing','completed','cancelled'))
);

create table if not exists public.financial_fee_policies (
  id uuid primary key default gen_random_uuid(),
  division text not null,
  provider_type text,
  basis text not null,
  basis_points integer not null,
  fixed_minor bigint not null default 0,
  currency char(3),
  effective_from timestamptz not null,
  effective_until timestamptz,
  active boolean not null default true,
  constraint financial_fee_division_valid check (division in (
    'engineering','construction','supply','properties','legal','digital','academy','engiconnect','marketplace','projectos','all'
  )),
  constraint financial_fee_basis_valid check (basis in ('percentage','fixed','percentage_plus_fixed')),
  constraint financial_fee_basis_points_valid check (basis_points >= 0),
  constraint financial_fee_fixed_valid check (fixed_minor >= 0),
  constraint financial_fee_dates_valid check (effective_until is null or effective_until > effective_from)
);

create table if not exists public.financial_fee_records (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.financial_transactions(id) on delete restrict,
  policy_id uuid references public.financial_fee_policies(id) on delete restrict,
  fee_type text not null,
  amount_minor bigint not null,
  currency char(3) not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  constraint financial_fee_type_valid check (fee_type in ('platform_fee','provider_commission')),
  constraint financial_fee_amount_valid check (amount_minor >= 0),
  constraint financial_fee_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_fee_snapshot_object check (jsonb_typeof(snapshot) = 'object')
);

create table if not exists public.financial_settlements (
  id uuid primary key default gen_random_uuid(),
  provider_user_id uuid not null references auth.users(id) on delete restrict,
  currency char(3) not null,
  gross_minor bigint not null,
  commission_minor bigint not null,
  refund_minor bigint not null,
  payable_minor bigint not null,
  status text not null default 'draft',
  settlement_reference text,
  reconciled_at timestamptz,
  approved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_settlement_currency_valid check (currency ~ '^[A-Z]{3}$'),
  constraint financial_settlement_amount_valid check (
    gross_minor >= 0 and commission_minor >= 0 and refund_minor >= 0 and payable_minor >= 0
  ),
  constraint financial_settlement_status_valid check (status in ('draft','approved','processing','settled','failed','reconciled','cancelled')),
  constraint financial_settlement_reference_unique unique(settlement_reference)
);

create table if not exists public.financial_audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  subject_type text not null,
  subject_id uuid,
  event_type text not null,
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint financial_audit_subject_length check (char_length(subject_type) between 1 and 64),
  constraint financial_audit_event_length check (char_length(event_type) between 1 and 64),
  constraint financial_audit_summary_length check (char_length(summary) between 1 and 1000),
  constraint financial_audit_metadata_object check (jsonb_typeof(metadata) = 'object')
);

create or replace function public.financial_prepare_invoice()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_expected bigint;
begin
  if auth.uid() is null then
    raise exception 'Authentication is required';
  end if;
  v_expected := new.subtotal_minor - new.discount_minor + new.tax_minor;
  if new.total_minor is distinct from v_expected then
    raise exception 'Invoice total must equal subtotal minus discount plus tax';
  end if;
  if new.paid_minor > new.total_minor then
    raise exception 'Paid amount cannot exceed invoice total';
  end if;
  if new.balance_minor is distinct from (new.total_minor - new.paid_minor) then
    raise exception 'Invoice balance must equal total minus paid amount';
  end if;
  if tg_op = 'UPDATE'
    and (new.invoice_number is distinct from old.invoice_number
      or new.customer_user_id is distinct from old.customer_user_id
      or new.provider_user_id is distinct from old.provider_user_id
      or new.currency is distinct from old.currency
      or new.quotation_id is distinct from old.quotation_id
      or new.service_order_id is distinct from old.service_order_id
      or new.created_at is distinct from old.created_at) then
    raise exception 'Issued invoice identity fields are immutable';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.financial_prepare_invoice() from public;

drop trigger if exists financial_invoices_prepare_write on public.financial_invoices;
create trigger financial_invoices_prepare_write
  before insert or update on public.financial_invoices
  for each row execute function public.financial_prepare_invoice();

create or replace function public.financial_confirm_successful_attempt()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_invoice public.financial_invoices%rowtype;
  v_paid bigint;
begin
  if new.status = 'successful' and old.status is distinct from 'successful' then
    if new.amount_minor <= 0 then
      raise exception 'Payment amount must be positive';
    end if;
    select * into v_invoice
    from public.financial_invoices
    where id = new.invoice_id
    for update;
    if v_invoice.id is null then
      raise exception 'Invoice not found';
    end if;
    if new.confirmed_at is null then
      new.confirmed_at := now();
    end if;
    v_paid := v_invoice.paid_minor + new.amount_minor;
    if v_paid > v_invoice.total_minor then
      raise exception 'Payment would exceed invoice total';
    end if;
    update public.financial_invoices
    set paid_minor = v_paid,
      balance_minor = total_minor - v_paid,
      status = case when v_paid = total_minor then 'paid' else 'partially_paid' end
    where id = v_invoice.id;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.financial_confirm_successful_attempt() from public;

drop trigger if exists financial_attempts_confirm_success on public.financial_payment_attempts;
create trigger financial_attempts_confirm_success
  before update on public.financial_payment_attempts
  for each row execute function public.financial_confirm_successful_attempt();

alter table public.financial_accounts enable row level security;
alter table public.financial_invoices enable row level security;
alter table public.financial_invoice_items enable row level security;
alter table public.financial_payment_attempts enable row level security;
alter table public.financial_transactions enable row level security;
alter table public.financial_receipts enable row level security;
alter table public.financial_refunds enable row level security;
alter table public.financial_fee_policies enable row level security;
alter table public.financial_fee_records enable row level security;
alter table public.financial_settlements enable row level security;
alter table public.financial_audit_events enable row level security;

create policy "financial_accounts_select_owner_admin"
  on public.financial_accounts for select to authenticated
  using (user_id = auth.uid() or public.is_current_user_administrator());

create policy "financial_invoices_select_participants_admin"
  on public.financial_invoices for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_invoice_items_select_participants_admin"
  on public.financial_invoice_items for select to authenticated
  using (
    exists (
      select 1 from public.financial_invoices i
      where i.id = financial_invoice_items.invoice_id
        and (
          i.customer_user_id = auth.uid()
          or i.provider_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "financial_attempts_select_participants_admin"
  on public.financial_payment_attempts for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_transactions_select_participants_admin"
  on public.financial_transactions for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_receipts_select_participants_admin"
  on public.financial_receipts for select to authenticated
  using (
    exists (
      select 1 from public.financial_invoices i
      where i.id = financial_receipts.invoice_id
        and (
          i.customer_user_id = auth.uid()
          or i.provider_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "financial_refunds_select_participants_admin"
  on public.financial_refunds for select to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_fee_policies_select_authenticated"
  on public.financial_fee_policies for select to authenticated
  using (active = true or public.is_current_user_administrator());

create policy "financial_fee_records_select_provider_admin"
  on public.financial_fee_records for select to authenticated
  using (
    public.is_current_user_administrator()
    or exists (
      select 1 from public.financial_transactions t
      where t.id = financial_fee_records.transaction_id
        and (t.customer_user_id = auth.uid() or t.provider_user_id = auth.uid())
    )
  );

create policy "financial_settlements_select_provider_admin"
  on public.financial_settlements for select to authenticated
  using (provider_user_id = auth.uid() or public.is_current_user_administrator());

create policy "financial_audit_select_admin"
  on public.financial_audit_events for select to authenticated
  using (public.is_current_user_administrator());

revoke all on table public.financial_accounts,
  public.financial_invoices,
  public.financial_invoice_items,
  public.financial_payment_attempts,
  public.financial_transactions,
  public.financial_receipts,
  public.financial_refunds,
  public.financial_fee_policies,
  public.financial_fee_records,
  public.financial_settlements,
  public.financial_audit_events
  from public, anon;

grant select on table public.financial_accounts,
  public.financial_invoices,
  public.financial_invoice_items,
  public.financial_payment_attempts,
  public.financial_transactions,
  public.financial_receipts,
  public.financial_refunds,
  public.financial_fee_policies,
  public.financial_fee_records,
  public.financial_settlements
  to authenticated;

create policy "financial_accounts_insert_owner"
  on public.financial_accounts for insert to authenticated
  with check (user_id = auth.uid());

create policy "financial_invoices_insert_provider_admin"
  on public.financial_invoices for insert to authenticated
  with check (
    provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_invoices_update_provider_admin"
  on public.financial_invoices for update to authenticated
  using (
    provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_invoice_items_insert_provider_admin"
  on public.financial_invoice_items for insert to authenticated
  with check (
    exists (
      select 1 from public.financial_invoices i
      where i.id = financial_invoice_items.invoice_id
        and (
          i.provider_user_id = auth.uid()
          or public.is_current_user_administrator()
        )
    )
  );

create policy "financial_attempts_insert_customer"
  on public.financial_payment_attempts for insert to authenticated
  with check (
    customer_user_id = auth.uid()
    and exists (
      select 1 from public.financial_invoices i
      where i.id = financial_payment_attempts.invoice_id
        and i.customer_user_id = auth.uid()
        and i.status in ('unpaid','partially_paid','overdue')
    )
  );

create policy "financial_attempts_update_participants"
  on public.financial_payment_attempts for update to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_transactions_insert_authorized"
  on public.financial_transactions for insert to authenticated
  with check (
    public.is_current_user_administrator()
    or provider_user_id = auth.uid()
  );

create policy "financial_receipts_insert_provider_admin"
  on public.financial_receipts for insert to authenticated
  with check (public.is_current_user_administrator());

create policy "financial_refunds_insert_customer"
  on public.financial_refunds for insert to authenticated
  with check (
    customer_user_id = auth.uid()
  );

create policy "financial_refunds_update_authorized"
  on public.financial_refunds for update to authenticated
  using (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  )
  with check (
    customer_user_id = auth.uid()
    or provider_user_id = auth.uid()
    or public.is_current_user_administrator()
  );

create policy "financial_settlements_admin"
  on public.financial_settlements for all to authenticated
  using (public.is_current_user_administrator())
  with check (public.is_current_user_administrator());

grant insert, update on table public.financial_accounts to authenticated;
grant insert, update on table public.financial_invoices to authenticated;
grant insert on table public.financial_invoice_items to authenticated;
grant insert, update on table public.financial_payment_attempts to authenticated;
grant insert on table public.financial_transactions to authenticated;
grant insert on table public.financial_receipts to authenticated;
grant insert, update on table public.financial_refunds to authenticated;
grant insert, update on table public.financial_settlements to authenticated;

create policy "financial_audit_insert_authorized"
  on public.financial_audit_events for insert to authenticated
  with check (
    public.is_current_user_administrator()
    or actor_user_id = auth.uid()
  );

grant insert on table public.financial_audit_events to authenticated;
