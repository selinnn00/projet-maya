-- Initial schema for Maya: tables, constraints, indexes and row level security.
-- Rule: a row is reachable only by members of the related cat (see .claude/spec.md).
-- Remaining stock is never stored: it is computed from stock_movement and meal_schedule.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.cat (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 50),
  birth_date date,
  illustration_url text,
  vet_name text,
  vet_phone text,
  vet_address text,
  -- Technical admin right (invites members, edits the cat). Never shown as "propriétaire".
  owner_id uuid not null references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

create table public.member (
  cat_id uuid not null references public.cat (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  first_name text check (char_length(first_name) between 1 and 30),
  added_at timestamptz not null default now(),
  primary key (cat_id, user_id)
);

create table public.product (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cat (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  category text not null check (char_length(category) between 1 and 40),
  unit text not null check (unit in ('g', 'pouch')),
  package_size numeric not null check (package_size > 0)
);

create table public.meal_schedule (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.product (id) on delete cascade,
  time_of_day time not null,
  quantity numeric not null check (quantity > 0),
  active boolean not null default true
);

create table public.event (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cat (id) on delete cascade,
  type text not null check (
    type in ('meal', 'appointment', 'care', 'nails', 'deworming', 'vaccine', 'weighing', 'visit', 'note')
  ),
  occurred_at timestamptz not null default now(),
  value numeric check (value > 0),
  note text check (char_length(note) <= 2000),
  next_date date,
  meal_schedule_id uuid references public.meal_schedule (id) on delete set null,
  -- Kept when the author's account is deleted, so the history stays.
  author_id uuid default auth.uid() references auth.users (id) on delete set null
);

create table public.stock_movement (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.product (id) on delete cascade,
  type text not null check (type in ('purchase', 'correction')),
  quantity numeric not null check (quantity >= 0),
  occurred_on date not null default current_date,
  -- null = package still in reserve
  opened_on date,
  author_id uuid default auth.uid() references auth.users (id) on delete set null
);

create table public.shopping_item (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cat (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  product_id uuid references public.product (id) on delete set null,
  auto_added boolean not null default false,
  purchased boolean not null default false,
  purchased_by uuid references auth.users (id) on delete set null,
  purchased_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.treatment (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cat (id) on delete cascade,
  medication text not null check (char_length(medication) between 1 and 80),
  dose text not null check (char_length(dose) between 1 and 80),
  schedule text not null check (char_length(schedule) between 1 and 80),
  start_date date not null,
  end_date date not null,
  note text check (char_length(note) <= 2000),
  check (end_date >= start_date)
);

create table public.push_subscription (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  cat_id uuid not null references public.cat (id) on delete cascade,
  kind text not null check (
    kind in ('meal', 'stock_low', 'stock_zero', 'deworming', 'vaccine', 'treatment', 'visit_report')
  ),
  ref_id uuid not null,
  for_date date not null,
  sent_at timestamptz not null default now(),
  -- Makes sending the same reminder twice impossible.
  unique (kind, ref_id, for_date)
);

-- ---------------------------------------------------------------------------
-- Indexes on the columns used by RLS checks and screens
-- ---------------------------------------------------------------------------

create index member_user_id_idx on public.member (user_id);
create index product_cat_id_idx on public.product (cat_id);
create index meal_schedule_product_id_idx on public.meal_schedule (product_id);
create index event_cat_id_occurred_at_idx on public.event (cat_id, occurred_at desc);
create index event_meal_schedule_id_idx on public.event (meal_schedule_id);
create index stock_movement_product_id_idx on public.stock_movement (product_id);
create index shopping_item_cat_id_idx on public.shopping_item (cat_id);
create index treatment_cat_id_idx on public.treatment (cat_id);
create index push_subscription_user_id_idx on public.push_subscription (user_id);
create index notification_log_cat_id_idx on public.notification_log (cat_id);

-- ---------------------------------------------------------------------------
-- Helper functions for RLS
-- Kept in a "private" schema that the API does not expose. "security definer"
-- lets them read member without going through member's own policies
-- (otherwise the member policy would check itself in a loop).
-- ---------------------------------------------------------------------------

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create function private.is_member(target_cat_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.member m
    where m.cat_id = target_cat_id
      and m.user_id = (select auth.uid())
  );
$$;

create function private.is_cat_owner(target_cat_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.cat c
    where c.id = target_cat_id
      and c.owner_id = (select auth.uid())
  );
$$;

create function private.is_product_member(target_product_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product p
    join public.member m on m.cat_id = p.cat_id
    where p.id = target_product_id
      and m.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_member(uuid) from public;
revoke all on function private.is_cat_owner(uuid) from public;
revoke all on function private.is_product_member(uuid) from public;
grant execute on function private.is_member(uuid) to authenticated;
grant execute on function private.is_cat_owner(uuid) to authenticated;
grant execute on function private.is_product_member(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row level security: on for every table. Policies apply to signed-in users
-- only ("authenticated"); visitors who are not signed in ("anon") get nothing.
-- The secret key used by Edge Functions bypasses RLS.
-- ---------------------------------------------------------------------------

alter table public.cat enable row level security;
alter table public.member enable row level security;
alter table public.product enable row level security;
alter table public.meal_schedule enable row level security;
alter table public.event enable row level security;
alter table public.stock_movement enable row level security;
alter table public.shopping_item enable row level security;
alter table public.treatment enable row level security;
alter table public.push_subscription enable row level security;
alter table public.notification_log enable row level security;

-- cat: members read it, the admin edits it. Created by hand in the dashboard, never deleted from the app.
create policy "cat: members read"
  on public.cat for select to authenticated
  using (private.is_member(id));

create policy "cat: admin updates"
  on public.cat for update to authenticated
  using (private.is_cat_owner(id))
  with check (owner_id = (select auth.uid()));

-- member: members see who else shares the cat; only the admin adds or removes people.
create policy "member: members read"
  on public.member for select to authenticated
  using (private.is_member(cat_id));

create policy "member: admin adds"
  on public.member for insert to authenticated
  with check (private.is_cat_owner(cat_id));

create policy "member: admin removes"
  on public.member for delete to authenticated
  using (private.is_cat_owner(cat_id));

-- member: everyone may fix their own first name, and only that column (see the grant below).
create policy "member: own first name"
  on public.member for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

revoke update on public.member from authenticated, anon;
grant update (first_name) on public.member to authenticated;

-- product, shopping_item, treatment: shared by all members of the cat.
create policy "product: members read and write"
  on public.product for all to authenticated
  using (private.is_member(cat_id))
  with check (private.is_member(cat_id));

create policy "shopping_item: members read and write"
  on public.shopping_item for all to authenticated
  using (private.is_member(cat_id))
  with check (private.is_member(cat_id));

create policy "treatment: members read and write"
  on public.treatment for all to authenticated
  using (private.is_member(cat_id))
  with check (private.is_member(cat_id));

-- meal_schedule: reaches the cat through its product.
create policy "meal_schedule: members read and write"
  on public.meal_schedule for all to authenticated
  using (private.is_product_member(product_id))
  with check (private.is_product_member(product_id));

-- event: shared by members; a new event is always signed by whoever creates it.
create policy "event: members read"
  on public.event for select to authenticated
  using (private.is_member(cat_id));

create policy "event: members add as themselves"
  on public.event for insert to authenticated
  with check (private.is_member(cat_id) and author_id = (select auth.uid()));

create policy "event: members update"
  on public.event for update to authenticated
  using (private.is_member(cat_id))
  with check (private.is_member(cat_id));

create policy "event: members delete"
  on public.event for delete to authenticated
  using (private.is_member(cat_id));

-- stock_movement: reaches the cat through its product; signed like events.
create policy "stock_movement: members read"
  on public.stock_movement for select to authenticated
  using (private.is_product_member(product_id));

create policy "stock_movement: members add as themselves"
  on public.stock_movement for insert to authenticated
  with check (private.is_product_member(product_id) and author_id = (select auth.uid()));

create policy "stock_movement: members update"
  on public.stock_movement for update to authenticated
  using (private.is_product_member(product_id))
  with check (private.is_product_member(product_id));

create policy "stock_movement: members delete"
  on public.stock_movement for delete to authenticated
  using (private.is_product_member(product_id));

-- push_subscription: each person only sees and manages their own devices.
create policy "push_subscription: own rows"
  on public.push_subscription for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- notification_log: members may read it; only the system (secret key) writes it.
create policy "notification_log: members read"
  on public.notification_log for select to authenticated
  using (private.is_member(cat_id));
