-- Profile details shown on the Urgence page, to give over the phone or at the vet.
-- All nullable: null means "not filled in yet". The existing cat RLS policies
-- already cover these columns (members read, owner updates).

alter table public.cat
  add column breed text check (char_length(breed) between 1 and 50),
  add column neutered boolean,
  add column microchipped boolean,
  -- Free text; null or empty on screen means "Aucune allergie connue".
  add column allergies text check (char_length(allergies) <= 500);
