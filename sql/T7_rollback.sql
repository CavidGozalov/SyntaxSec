-- =====================================================================
--  SyntaxSec — Task 7 ROLLBACK: removes everything T7_subnet_trainer.sql added.
--
--  WARNING: THIS DELETES DATA THAT CANNOT BE BROUGHT BACK:
--    * EVERY PLAYER'S SUBNET STATS (best score, answers, accuracy)
--    * THE TWO SUBNET TITLES, AND EVERY PLAYER'S UNLOCK OF THEM
--      (players who had one selected go back to no selected title).
--  Only run this if you really want to undo Task 7 part 2.
-- =====================================================================

begin;

drop function if exists public.subnet_round_start();
drop function if exists public.subnet_round_answer(uuid, integer);
drop function if exists public.subnet_my_stats();
drop function if exists public.subnet_make_question();
drop function if exists public.subnet_pick(jsonb, jsonb);
drop function if exists public.subnet_random_ip();
drop function if exists public.subnet_ip_text(bigint);
drop function if exists public.subnet_mask(integer);
drop function if exists public.subnet_rand(bigint, bigint);

drop table if exists public.subnet_rounds;
drop table if exists public.subnet_stats;

-- user_titles rows go with the titles (ON DELETE CASCADE);
-- profiles.selected_title_id becomes empty (ON DELETE SET NULL).
delete from public.titles where requirement_type = 'subnet';

alter table public.titles drop constraint if exists titles_requirement_type_check;
alter table public.titles add constraint titles_requirement_type_check
  check (requirement_type in ('streak', 'completed', 'items'));

commit;
