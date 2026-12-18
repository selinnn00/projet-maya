-- When each stock movement was recorded. occurred_on is only a date: two movements
-- of the same day (a package opened and a correction) need this to be ordered, so
-- the stock computation never counts a package twice. Existing rows (none yet) get now().

alter table public.stock_movement
  add column created_at timestamptz not null default now();
