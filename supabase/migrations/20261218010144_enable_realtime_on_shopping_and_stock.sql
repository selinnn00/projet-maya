-- Realtime on the shopping list and the stock movements: when someone adds or checks
-- an item, or records a purchase, the other phones are told at once.
-- Realtime still applies the RLS policies of these tables: only members of the cat
-- receive their rows. The app only uses these messages as a signal to reload.
alter publication supabase_realtime add table public.shopping_item;
alter publication supabase_realtime add table public.stock_movement;
