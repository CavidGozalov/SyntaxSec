-- =====================================================================
--  SyntaxSec — Task 10 ROLLBACK: removes everything T10_terminal_missions.sql added.
--
--  WARNING: THIS DELETES DATA THAT CANNOT BE BROUGHT BACK:
--    * EVERY MISSION YOU IMPORTED AND ITS ANSWER HASHES
--      (you can import the JSON file again)
--    * EVERY PLAYER'S MISSION PROGRESS AND COMPLETIONS
--  Only run this if you really want to undo Task 10.
-- =====================================================================

begin;

drop function if exists public.mission_answer(text, integer, text);
drop function if exists public.mission_step(text, integer);
drop function if exists public.mission_begin(text);
drop function if exists public.mission_normalize(text);
drop table if exists public.mission_progress;
drop table if exists public.mission_answers;
drop table if exists public.missions;              -- also removes its trigger
drop function if exists public.missions_touch();

commit;
