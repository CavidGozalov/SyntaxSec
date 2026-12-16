-- =====================================================================
--  SyntaxSec — Task 13 ROLLBACK (undo sql/T13_scam_wall.sql)
--
--  !!! WARNING: THIS DELETES DATA !!!
--  IT DROPS THE TABLE scam_submissions: EVERY SUBMITTED SCAM MESSAGE,
--  EVERY APPROVAL AND EVERY SPOT THE FAKE ITEM MADE FROM THEM IS GONE
--  FOR GOOD. USERS' SUBMISSIONS CANNOT BE BROUGHT BACK.
--  ONLY RUN IT IF YOU REALLY WANT TO REMOVE THE SCAM WALL.
-- =====================================================================

begin;

drop function if exists public.moderate_scam(bigint, text, text, boolean, text, text);
drop function if exists public.admin_scam_list(text);
drop function if exists public.my_scam_submissions();
drop function if exists public.submit_scam(text, text, text, text);

drop table if exists public.scam_submissions;

-- The rate-limit counters for "scam_submit" are left in place; they expire on their own.

commit;
