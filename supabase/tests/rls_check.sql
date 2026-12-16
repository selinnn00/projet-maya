-- RLS check for Maya.
-- How to run: Supabase dashboard > SQL Editor > New query, paste this whole file, Run
-- (confirm the "destructive operations" warning: nothing is changed, see below).
-- Expected: every line of the result shows ✅.
--
-- It impersonates three people in turn: the admin member (found through Maya's
-- cat row, so no email is needed), a signed-in stranger (random id, not a member)
-- and an anonymous visitor. The only write that succeeds rewrites the admin's first
-- name with itself; refused writes are rolled back. Results go to a temporary table.
--
-- After each migration, add the new table's or rule's cases here and keep the old ones.

drop table if exists rls_check;
create temp table rls_check (n int, test text, attendu text, obtenu text);
grant insert on rls_check to authenticated, anon;

do $$
declare
  maya uuid := (select id from public.cat where name = 'Maya');
  selin uuid := (select owner_id from public.cat where name = 'Maya');
  stranger uuid := gen_random_uuid();
  n int;
begin
  -- 1. Admin member
  perform set_config('request.jwt.claims', json_build_object('sub', selin, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);

  select count(*) into n from public.cat;
  insert into rls_check values (1, 'Selin voit Maya', '1', n::text);

  update public.member set first_name = first_name where user_id = selin;
  get diagnostics n = row_count;
  insert into rls_check values (2, 'Selin modifie son prénom', '1', n::text);

  begin
    update public.member set cat_id = cat_id where user_id = selin;
    insert into rls_check values (3, 'Selin modifie une autre colonne de member', 'refusé', 'accepté');
  exception when others then
    insert into rls_check values (3, 'Selin modifie une autre colonne de member', 'refusé', 'refusé');
  end;

  -- 2. Signed-in stranger (not a member)
  perform set_config('request.jwt.claims', json_build_object('sub', stranger, 'role', 'authenticated')::text, true);

  select count(*) into n from public.cat;
  insert into rls_check values (4, 'Inconnu voit des chats', '0', n::text);

  select count(*) into n from public.member;
  insert into rls_check values (5, 'Inconnu voit des membres', '0', n::text);

  update public.cat set name = 'Pirate' where id = maya;
  get diagnostics n = row_count;
  insert into rls_check values (6, 'Inconnu renomme Maya', '0', n::text);

  begin
    insert into public.product (cat_id, name, category, unit, package_size)
    values (maya, 'Test', 'Test', 'g', 100);
    insert into rls_check values (7, 'Inconnu ajoute un produit à Maya', 'refusé', 'accepté');
  exception when others then
    insert into rls_check values (7, 'Inconnu ajoute un produit à Maya', 'refusé', 'refusé');
  end;

  -- 3. Anonymous visitor
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);

  select count(*) into n from public.cat;
  insert into rls_check values (8, 'Visiteur voit des chats', '0', n::text);

  -- Back to the admin role to display the results
  reset role;
end $$;

select test, attendu, obtenu,
       case when attendu = obtenu then '✅' else '❌' end as ok
from rls_check
order by n;
