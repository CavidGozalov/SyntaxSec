-- =====================================================================
--  SyntaxSec — Task 11: Log Detective
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1 … T10).
--  It is safe to run more than once. Nothing is deleted.
--  To undo it: sql/T11_rollback.sql.
--
--  The idea in short:
--    * A case is one row: a fake log file (text, reserved example IPs only)
--      and a list of questions such as "which IP attacked?" or "which
--      MITRE ATT&CK technique is this?".
--    * Answers are never stored as text. case_answers keeps a salted
--      SHA-256 fingerprint (hash) of each accepted answer, and players
--      cannot read that table at all (same idea as Task 10's missions).
--    * The player answers every question, then submit_case() checks them
--      all here, says which ones are right, and keeps the best score.
--      A case is solved when every answer is right.
--
--  What it adds:
--    1. Tables     cases, case_answers (hidden), case_attempts
--    2. RLS        read published cases; admins write; answers admin-only;
--                  own attempts only
--    3. Functions  case_normalize(text), submit_case(slug, answers), and a
--                  trigger that keeps cases.updated_at current
--    (No seed data: the 3 starter cases are in data/samples/cases.json,
--     imported in the admin panel.)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- One row per case.
--   log_text:  the whole fake log, one event per line
--   questions: [ { "id": "ip", "type": "text", "prompt": {en,az}, "placeholder": "…" },
--                { "id": "technique", "type": "choice", "prompt": {en,az},
--                  "options": [ { "id": "t1110-003", "label": {en,az} }, … ] }, … ]
--              (NO answers here; see case_answers)
--   mitre_ids: techniques the case is about, e.g. {T1110.003}; shown as links once solved
create table if not exists public.cases (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title_en    text not null check (length(title_en) between 1 and 120),
  title_az    text not null check (length(title_az) between 1 and 120),
  brief_en    text not null default '' check (length(brief_en) <= 1500),
  brief_az    text not null default '' check (length(brief_az) <= 1500),
  icon        text not null default '🔎' check (length(icon) <= 8),
  difficulty  text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  log_name    text not null default 'log.txt' check (length(log_name) between 1 and 80),
  log_text    text not null check (length(log_text) between 1 and 100000),
  questions   jsonb not null check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) between 1 and 10),
  mitre_ids   text[] not null default '{}' check (cardinality(mitre_ids) <= 6),
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists cases_sort_idx on public.cases (sort_order, id);

-- The accepted answers of each question, as salted SHA-256 hashes:
--   hash = sha256( salt || normalized answer ), written as hex.
-- Normalized = spaces trimmed, runs of spaces made single, lower case.
-- For a choice question the "answer" is the id of the right option.
create table if not exists public.case_answers (
  case_id      bigint not null references public.cases(id) on delete cascade,
  question_id  text   not null check (question_id ~ '^[a-z0-9_-]{1,30}$'),
  salt         text   not null check (length(salt) between 8 and 64),
  hashes       text[] not null check (cardinality(hashes) between 1 and 10),
  primary key (case_id, question_id)
);

-- Each player's result per case. Written only by submit_case().
--   answers:      what the player sent last time (only they can read it)
--   best_score:   most right answers in one try
--   completed_at: when every answer was right for the first time
create table if not exists public.case_attempts (
  user_id       uuid    not null references auth.users(id) on delete cascade,
  case_id       bigint  not null references public.cases(id) on delete cascade,
  answers       jsonb   not null default '{}'::jsonb,
  best_score    integer not null default 0 check (best_score >= 0),
  total         integer not null default 0 check (total >= 0),
  tries         integer not null default 0 check (tries >= 0),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, case_id)
);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.cases         enable row level security;
alter table public.case_answers  enable row level security;
alter table public.case_attempts enable row level security;

-- Take back Supabase's broad default rights, then give back only what is needed.
revoke all on public.cases         from anon, authenticated;
revoke all on public.case_answers  from anon, authenticated;
revoke all on public.case_attempts from anon, authenticated;
grant select, insert, update, delete on public.cases        to authenticated;  -- the policies below decide who
grant select, insert, update, delete on public.case_answers to authenticated;  -- admins only (policy)
grant select on public.case_attempts to authenticated;

-- Logged-in players see published cases; admins also see drafts.
drop policy if exists cases_read on public.cases;
create policy cases_read on public.cases
  for select to authenticated
  using (published or public.is_admin());

drop policy if exists cases_admin_write on public.cases;
create policy cases_admin_write on public.cases
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Answer hashes: admins only (read and write). Players get nothing.
drop policy if exists case_answers_admin on public.case_answers;
create policy case_answers_admin on public.case_answers
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Players read only their own attempts. No write policy: submit_case() writes.
drop policy if exists case_attempts_select_own on public.case_attempts;
create policy case_attempts_select_own on public.case_attempts
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------

-- Keep updated_at current on every change.
create or replace function public.cases_touch()
returns trigger language plpgsql set search_path = public, pg_temp
as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists cases_touch on public.cases;
create trigger cases_touch before update on public.cases
  for each row execute function public.cases_touch();

-- The same clean-up the admin page does before hashing:
-- trim, squeeze inner spaces to one, lower case.
create or replace function public.case_normalize(p text)
returns text language sql immutable set search_path = public, pg_temp
as $$ select lower(regexp_replace(regexp_replace(coalesce(p, ''), '^\s+|\s+$', '', 'g'), '\s+', ' ', 'g')) $$;

-- Check all answers of one case at once.
--   p_answers: { "ip": "203.0.113.9", "technique": "t1110-003", … }
-- Returns { results: { question_id: true/false, … }, score, total,
--           solved, first_solve, best_score }.
create or replace function public.submit_case(p_slug text, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_case bigint; v_questions jsonb; q jsonb; a public.case_answers%rowtype;
  v_answer text; v_ok boolean; v_results jsonb := '{}'::jsonb;
  v_score integer := 0; v_total integer; v_done timestamptz; v_first boolean := false; v_best integer;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;
  select id, questions into v_case, v_questions from public.cases where slug = p_slug and published;
  if v_case is null then raise exception 'case_not_found' using errcode = 'P0001'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 4000 then
    raise exception 'bad_answers' using errcode = '22023';
  end if;

  -- At most 10 checks a minute and 200 a day per player.
  perform public.check_rate_limit('submit_case', 10, 200);

  v_total := jsonb_array_length(v_questions);
  for q in select value from jsonb_array_elements(v_questions) loop
    select * into a from public.case_answers where case_id = v_case and question_id = q ->> 'id';
    if a.case_id is null then raise exception 'answer_missing' using errcode = 'P0001'; end if;
    v_answer := left(coalesce(p_answers ->> (q ->> 'id'), ''), 200);
    v_ok := v_answer <> '' and encode(sha256(convert_to(a.salt || public.case_normalize(v_answer), 'UTF8')), 'hex') = any (a.hashes);
    v_results := v_results || jsonb_build_object(q ->> 'id', v_ok);
    if v_ok then v_score := v_score + 1; end if;
  end loop;

  insert into public.case_attempts (user_id, case_id) values (v_uid, v_case)
  on conflict (user_id, case_id) do nothing;
  select completed_at into v_done from public.case_attempts where user_id = v_uid and case_id = v_case for update;
  if v_score = v_total and v_done is null then v_done := now(); v_first := true; end if;

  update public.case_attempts
     set answers = p_answers, best_score = greatest(best_score, v_score), total = v_total,
         tries = tries + 1, completed_at = v_done, updated_at = now()
   where user_id = v_uid and case_id = v_case
  returning best_score into v_best;

  return jsonb_build_object('results', v_results, 'score', v_score, 'total', v_total,
                            'solved', v_done is not null, 'first_solve', v_first, 'best_score', v_best);
end $$;

revoke all on function public.cases_touch()                 from public, anon, authenticated;
revoke all on function public.case_normalize(text)          from public, anon, authenticated;
revoke all on function public.submit_case(text, jsonb)      from public, anon, authenticated;
grant execute on function public.submit_case(text, jsonb)   to authenticated;

commit;

-- ---------------------------------------------------------------------
-- Check it worked (run separately, after the file above):
-- select relname, relrowsecurity from pg_class where relname in ('cases', 'case_answers', 'case_attempts');
-- select has_function_privilege('anon', 'public.submit_case(text, jsonb)', 'execute') as anon_can_submit,          -- false
--        has_function_privilege('authenticated', 'public.submit_case(text, jsonb)', 'execute') as user_can_submit;  -- true
-- ---------------------------------------------------------------------
