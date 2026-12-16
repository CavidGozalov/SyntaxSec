-- =====================================================================
--  SyntaxSec — Task 9 ROLLBACK: removes everything T9_scenarios.sql added.
--
--  WARNING: THIS DELETES DATA THAT CANNOT BE BROUGHT BACK:
--    * EVERY SCENARIO YOU IMPORTED (you can import the JSON file again)
--    * EVERY PLAYER'S SCENARIO RUNS (paths and endings)
--    * THE "LEVEL HEAD" AND "INCIDENT RESPONDER" TITLES, AND EVERY PLAYER'S
--      UNLOCK OF THEM (a player who had one selected goes back to no title)
--  Only run this if you really want to undo Task 9.
-- =====================================================================

begin;

drop function if exists public.finish_scenario(text, integer[]);
drop function if exists public.my_scenario_results();
drop table if exists public.scenario_runs;
drop table if exists public.scenarios;             -- also removes its trigger
drop function if exists public.scenarios_touch();

-- Titles: remove the two Scenario titles (their unlocks go with them),
-- then allow only the four older requirement types again.
update public.profiles set selected_title_id = null
 where selected_title_id in (select id from public.titles where requirement_type = 'scenario');
delete from public.titles where requirement_type = 'scenario';
alter table public.titles drop constraint if exists titles_requirement_type_check;
alter table public.titles add constraint titles_requirement_type_check
  check (requirement_type in ('streak', 'completed', 'items', 'subnet'));

commit;
