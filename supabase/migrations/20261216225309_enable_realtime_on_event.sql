-- Realtime on event: when someone checks a meal, the other phones are told at once.
-- Realtime still applies the RLS policies of event: only members of the cat receive
-- its new rows. The app only uses these messages as a signal to reload.
alter publication supabase_realtime add table public.event;
