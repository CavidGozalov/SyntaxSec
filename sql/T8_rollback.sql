-- =====================================================================
--  SyntaxSec — Task 8 ROLLBACK: removes everything T8_protocol_walkthroughs.sql added.
--
--  WARNING: THIS DELETES DATA THAT CANNOT BE BROUGHT BACK:
--    * EVERY WALKTHROUGH YOU IMPORTED (you can import the JSON file again)
--    * EVERY PLAYER'S "COMPLETED" MARK FOR WALKTHROUGHS
--  Only run this if you really want to undo Task 8.
-- =====================================================================

begin;

drop function if exists public.complete_walkthrough(text);
drop table if exists public.user_walkthroughs;
drop table if exists public.walkthroughs;          -- also removes its trigger
drop function if exists public.walkthroughs_touch();

commit;
