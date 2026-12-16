-- =====================================================================
--  SyntaxSec — Task 13: Community Scam Wall
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1 … T11).
--  It is safe to run more than once. Nothing is deleted.
--  To undo it: sql/T13_rollback.sql.
--
--  The idea in short:
--    * Users send scam messages they received. The BROWSER removes personal
--      details first (emails, phones, card numbers, IBANs, links → domain
--      only, names after greetings), shows the cleaned text, and only the
--      cleaned text is ever sent. The original is never stored.
--    * submit_scam() saves it as "pending" and, as a safety net, refuses
--      text that still looks like it has an email address, a full link or
--      a long number in it.
--    * Admins approve or reject with moderate_scam(). Approved items appear
--      on the wall for every logged-in user, without any name: other users
--      can't even read the user_id column. An approved item can also be
--      added to the Spot the Fake quiz, with a short "why it's a scam".
--
--  What it adds:
--    1. Table      scam_submissions
--    2. RLS        own + approved rows (admins: all); column rights hide
--                  user_id and admin_note; no direct insert or update
--    3. Functions  submit_scam(…), my_scam_submissions(), admin_scam_list(…),
--                  moderate_scam(…)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Table
-- ---------------------------------------------------------------------
create table if not exists public.scam_submissions (
  id                 bigint generated always as identity primary key,
  user_id            uuid not null references auth.users(id) on delete cascade,
  original_language  text not null check (original_language in ('en', 'az', 'ru', 'other')),
  channel            text not null check (channel in ('email', 'sms', 'messenger', 'social', 'phone', 'other')),
  category           text not null check (category in ('bank', 'delivery', 'prize', 'job', 'investment', 'account', 'shopping', 'family', 'other')),
  redacted_text      text not null check (length(redacted_text) between 20 and 4000),
  status             text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  admin_note         text check (length(admin_note) <= 500),
  in_quiz            boolean not null default false,
  quiz_why_en        text check (length(quiz_why_en) <= 600),
  quiz_why_az        text check (length(quiz_why_az) <= 600),
  created_at         timestamptz not null default now(),
  reviewed_at        timestamptz,
  -- Only approved items with an explanation in both languages can be in the quiz.
  constraint scam_quiz_ready check (not in_quiz or (status = 'approved' and length(quiz_why_en) > 0 and length(quiz_why_az) > 0))
);
create index if not exists scam_status_idx on public.scam_submissions (status, created_at desc);
create index if not exists scam_user_idx   on public.scam_submissions (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. Row Level Security and column rights
-- ---------------------------------------------------------------------
alter table public.scam_submissions enable row level security;

-- Take back Supabase's broad default rights, then give back only what is needed.
revoke all on public.scam_submissions from anon, authenticated;
-- Every column EXCEPT user_id and admin_note may be read (the policy below
-- still decides which rows). Your own notes come from my_scam_submissions().
grant select (id, original_language, channel, category, redacted_text, status, in_quiz, quiz_why_en, quiz_why_az, created_at, reviewed_at)
  on public.scam_submissions to authenticated;
grant delete on public.scam_submissions to authenticated;
-- No insert or update rights: submit_scam() and moderate_scam() do that.

-- Rows you may see: your own, approved ones, and (for admins) all.
drop policy if exists scam_read on public.scam_submissions;
create policy scam_read on public.scam_submissions
  for select to authenticated
  using (user_id = (select auth.uid()) or status = 'approved' or public.is_admin());

-- You may withdraw your own submission while it is still pending; admins may delete any.
drop policy if exists scam_delete on public.scam_submissions;
create policy scam_delete on public.scam_submissions
  for delete to authenticated
  using ((user_id = (select auth.uid()) and status = 'pending') or public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------

-- Save a cleaned scam message as "pending". Returns the new id.
create or replace function public.submit_scam(p_text text, p_language text, p_channel text, p_category text)
returns bigint language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid(); v_text text := btrim(coalesce(p_text, '')); v_id bigint;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;
  if length(v_text) < 20 or length(v_text) > 4000 then raise exception 'bad_length' using errcode = '22023'; end if;
  if p_language not in ('en', 'az', 'ru', 'other')
     or p_channel not in ('email', 'sms', 'messenger', 'social', 'phone', 'other')
     or p_category not in ('bank', 'delivery', 'prize', 'job', 'investment', 'account', 'shopping', 'family', 'other') then
    raise exception 'bad_choice' using errcode = '22023';
  end if;

  -- Safety net: the browser should have removed these already.
  if v_text ~* '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}'    -- an email address
     or v_text ~* '(https?|hxxps?)://|www\.'                            -- a full link
     or regexp_replace(v_text, '[\s()-]', '', 'g') ~ '[0-9]{9,}' then    -- 9+ digits (spaces, dashes, brackets ignored): phone, card, account
                                                                         -- (dots are NOT ignored, so dates like 15.12.2026 10:30 are fine)
    raise exception 'not_redacted' using errcode = '22023';
  end if;

  -- At most 3 a minute and 10 a day per user.
  perform public.check_rate_limit('scam_submit', 3, 10);

  insert into public.scam_submissions (user_id, original_language, channel, category, redacted_text)
  values (v_uid, p_language, p_channel, p_category, v_text)
  returning id into v_id;
  return v_id;
end $$;

-- Your own submissions, including the admin's note to you.
create or replace function public.my_scam_submissions()
returns table (id bigint, original_language text, channel text, category text, redacted_text text,
               status text, admin_note text, created_at timestamptz, reviewed_at timestamptz)
language sql stable security definer set search_path = public, pg_temp
as $$
  select s.id, s.original_language, s.channel, s.category, s.redacted_text, s.status, s.admin_note, s.created_at, s.reviewed_at
    from public.scam_submissions s
   where s.user_id = auth.uid()
   order by s.created_at desc
   limit 100
$$;

-- Admins: the moderation list for one status, with every column
-- (admin notes included, which the table doesn't let users read directly).
create or replace function public.admin_scam_list(p_status text)
returns table (id bigint, original_language text, channel text, category text, redacted_text text, status text,
               admin_note text, in_quiz boolean, quiz_why_en text, quiz_why_az text, created_at timestamptz, reviewed_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp
as $$
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  return query
    select s.id, s.original_language, s.channel, s.category, s.redacted_text, s.status, s.admin_note,
           s.in_quiz, s.quiz_why_en, s.quiz_why_az, s.created_at, s.reviewed_at
      from public.scam_submissions s
     where s.status = p_status
     order by case when p_status = 'pending' then s.created_at end asc, s.created_at desc
     limit 300;
end $$;

-- Admins: approve / reject / send back to pending, leave a note, and
-- add an approved item to the Spot the Fake quiz (needs both "why" texts).
create or replace function public.moderate_scam(p_id bigint, p_status text, p_note text default null,
                                                p_in_quiz boolean default false, p_why_en text default null, p_why_az text default null)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_note text := nullif(btrim(coalesce(p_note, '')), ''); v_en text := nullif(btrim(coalesce(p_why_en, '')), ''); v_az text := nullif(btrim(coalesce(p_why_az, '')), '');
begin
  if not public.is_admin() then raise exception 'not_admin' using errcode = '42501'; end if;
  if p_status not in ('pending', 'approved', 'rejected') then raise exception 'bad_status' using errcode = '22023'; end if;
  if length(v_note) > 500 or length(v_en) > 600 or length(v_az) > 600 then raise exception 'too_long' using errcode = '22023'; end if;
  if coalesce(p_in_quiz, false) and (p_status <> 'approved' or v_en is null or v_az is null) then
    raise exception 'quiz_needs_why' using errcode = '22023';
  end if;

  update public.scam_submissions
     set status = p_status, admin_note = v_note,
         in_quiz = coalesce(p_in_quiz, false) and p_status = 'approved',
         quiz_why_en = v_en, quiz_why_az = v_az,
         reviewed_at = case when p_status = 'pending' then null else now() end
   where id = p_id;
  if not found then raise exception 'not_found' using errcode = 'P0001'; end if;
  return jsonb_build_object('id', p_id, 'status', p_status, 'in_quiz', coalesce(p_in_quiz, false) and p_status = 'approved');
end $$;

revoke all on function public.submit_scam(text, text, text, text)                         from public, anon, authenticated;
revoke all on function public.my_scam_submissions()                                       from public, anon, authenticated;
revoke all on function public.moderate_scam(bigint, text, text, boolean, text, text)      from public, anon, authenticated;
revoke all on function public.admin_scam_list(text)                                       from public, anon, authenticated;
grant execute on function public.submit_scam(text, text, text, text)                      to authenticated;
grant execute on function public.my_scam_submissions()                                    to authenticated;
grant execute on function public.moderate_scam(bigint, text, text, boolean, text, text)   to authenticated;  -- checks is_admin() inside
grant execute on function public.admin_scam_list(text)                                    to authenticated;  -- checks is_admin() inside

commit;

-- ---------------------------------------------------------------------
-- Check it worked (run separately, after the file above):
-- select relrowsecurity from pg_class where relname = 'scam_submissions';                         -- true
-- select has_column_privilege('authenticated', 'public.scam_submissions', 'user_id', 'select');    -- false
-- select has_table_privilege('authenticated', 'public.scam_submissions', 'insert');               -- false
-- ---------------------------------------------------------------------
