-- =====================================================================
--  SyntaxSec — Task 11 ROLLBACK (undo sql/T11_log_detective.sql)
--
--  !!! WARNING: THIS DELETES DATA !!!
--  IT DROPS THE TABLES cases, case_answers AND case_attempts:
--  EVERY CASE, ITS HIDDEN ANSWERS AND EVERY PLAYER'S RESULTS ARE GONE
--  FOR GOOD. ONLY RUN IT IF YOU REALLY WANT TO REMOVE LOG DETECTIVE.
--  (You can re-import the cases from data/samples/cases.json afterwards,
--   but players' results cannot be brought back.)
-- =====================================================================

begin;

drop function if exists public.submit_case(text, jsonb);
drop function if exists public.case_normalize(text);
drop trigger  if exists cases_touch on public.cases;
drop function if exists public.cases_touch();

drop table if exists public.case_attempts;
drop table if exists public.case_answers;
drop table if exists public.cases;

-- The rate-limit counters for "submit_case" are left in place; they expire on their own.

commit;
