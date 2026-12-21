-- Agenda: what an appointment or a care is about.
-- Both columns are nullable, so existing rows stay as they are. The existing event
-- RLS policies already cover them (members read, add, update and delete).

alter table public.event
  -- Short text shown in the Agenda: the reason of an appointment ("Contrôle") or
  -- the name of a care ("Brossage").
  add column title text check (char_length(title) between 1 and 80),
  -- What an appointment is for, so it replaces the matching "à prévoir" reminder.
  -- null = any other reason. The care itself is still recorded in Santé.
  add column purpose text check (purpose in ('vaccine', 'deworming')),
  add constraint event_purpose_only_on_appointment
    check (purpose is null or type = 'appointment');
