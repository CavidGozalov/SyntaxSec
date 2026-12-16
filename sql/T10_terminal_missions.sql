-- =====================================================================
--  SyntaxSec — Task 10: Terminal Missions
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1, T3, T7, T8, T9).
--  It is safe to run more than once. Nothing is deleted.
--  To undo it: sql/T10_rollback.sql.
--
--  The idea in short:
--    * A mission is one row: a fake Linux file system (JSON) and a list of
--      steps. The whole thing runs in the browser; nothing touches a real
--      computer.
--    * Two kinds of step:
--        - "task" steps (go to /var/log, use ls -a, fix a file with chmod)
--          are practice, checked by the terminal in the browser;
--        - "answer" steps (which user failed to log in 5 times?) are checked
--          HERE, by mission_answer().
--    * Answers are never stored as text. mission_answers keeps a salted
--      SHA-256 fingerprint (hash) of each accepted answer, and players
--      cannot read that table at all. mission_answer() hashes what the
--      player typed and compares.
--    * You can only move past an answer step with the right answer, so a
--      mission is "completed" only when every answer step was accepted.
--
--  What it adds:
--    1. Tables     missions, mission_answers (hidden), mission_progress
--    2. RLS        read published missions; admins write; answers admin-only;
--                  own progress only
--    3. Functions  mission_normalize(text), mission_step(slug, step),
--                  mission_answer(slug, step, answer), and a trigger that
--                  keeps missions.updated_at current
--    (No seed data: the 3 starter missions are in data/samples/missions.json,
--     imported in the admin panel.)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- One row per mission.
--   fs:    the fake file system, e.g. { "/home/analyst/notes.txt": { "content": "…", "owner": "analyst", "mode": "644" }, … }
--   steps: [ { "type": "task",   "title": {en,az}, "text": {en,az}, "check": { … } },
--            { "type": "answer", "title": {en,az}, "text": {en,az}, "placeholder": "…" }, … ]
--          (answer steps hold NO answer here; see mission_answers)
create table if not exists public.missions (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title_en    text not null check (length(title_en) between 1 and 120),
  title_az    text not null check (length(title_az) between 1 and 120),
  summary_en  text not null default '' check (length(summary_en) <= 500),
  summary_az  text not null default '' check (length(summary_az) <= 500),
  icon        text not null default '🖥️' check (length(icon) <= 8),
  topic_id    uuid references public.topics(id) on delete set null,
  difficulty  text not null default 'easy' check (difficulty in ('easy', 'medium', 'hard')),
  fs          jsonb not null check (jsonb_typeof(fs) = 'object'),
  steps       jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 30),
  terms       text[] not null default '{}' check (cardinality(terms) <= 12),
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Keeps one mission from growing huge (about 300 KB of JSON at most).
  constraint missions_size check (pg_column_size(fs) + pg_column_size(steps) < 300000)
);
create index if not exists missions_topic_idx on public.missions (topic_id, sort_order);

-- The accepted answers of each answer step, as salted SHA-256 hashes:
--   hash = sha256( salt || normalized answer ), written as hex.
-- Normalized = spaces trimmed, runs of spaces made single, lower case.
-- Players can't read this table; only mission_answer() and admins use it.
create table if not exists public.mission_answers (
  mission_id  bigint  not null references public.missions(id) on delete cascade,
  step_index  integer not null check (step_index between 0 and 29),
  salt        text    not null check (length(salt) between 8 and 64),
  hashes      text[]  not null check (cardinality(hashes) between 1 and 10),
  primary key (mission_id, step_index)
);

-- Where each player is in each mission. Written only by the functions.
-- current_step = index of the next step to do (0 = first).
create table if not exists public.mission_progress (
  user_id       uuid   not null references auth.users(id) on delete cascade,
  mission_id    bigint not null references public.missions(id) on delete cascade,
  current_step  integer not null default 0 check (current_step between 0 and 30),
  completed_at  timestamptz,
  updated_at    timestamptz not null default now(),
  primary key (user_id, mission_id)
);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.missions         enable row level security;
alter table public.mission_answers  enable row level security;
alter table public.mission_progress enable row level security;

-- Take back Supabase's broad default rights, then give back only what is needed.
revoke all on public.missions         from anon, authenticated;
revoke all on public.mission_answers  from anon, authenticated;
revoke all on public.mission_progress from anon, authenticated;
grant select, insert, update, delete on public.missions        to authenticated;  -- the policies below decide who
grant select, insert, update, delete on public.mission_answers to authenticated;  -- admins only (policy)
grant select on public.mission_progress to authenticated;

-- Logged-in players see published missions; admins also see drafts.
drop policy if exists missions_read on public.missions;
create policy missions_read on public.missions
  for select to authenticated
  using (published or public.is_admin());

drop policy if exists missions_admin_write on public.missions;
create policy missions_admin_write on public.missions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Answer hashes: admins only (read and write). Players get nothing.
drop policy if exists mission_answers_admin on public.mission_answers;
create policy mission_answers_admin on public.mission_answers
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Players read only their own progress. No write policy: the functions write.
drop policy if exists mission_progress_select_own on public.mission_progress;
create policy mission_progress_select_own on public.mission_progress
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------

-- Keep updated_at current on every change.
create or replace function public.missions_touch()
returns trigger language plpgsql set search_path = public, pg_temp
as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists missions_touch on public.missions;
create trigger missions_touch before update on public.missions
  for each row execute function public.missions_touch();

-- The same clean-up the admin page does before hashing:
-- trim, squeeze inner spaces to one, lower case.
create or replace function public.mission_normalize(p text)
returns text language sql immutable set search_path = public, pg_temp
as $$ select lower(regexp_replace(regexp_replace(coalesce(p, ''), '^\s+|\s+$', '', 'g'), '\s+', ' ', 'g')) $$;

-- Shared start of both step functions: finds the mission and the
-- player's progress row (created on first use) and locks that row.
-- Returns the mission id, its steps and the current step.
create or replace function public.mission_begin(p_slug text, out o_mission bigint, out o_steps jsonb, out o_current integer, out o_done timestamptz)
language plpgsql security definer set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;
  select id, steps into o_mission, o_steps from public.missions where slug = p_slug and published;
  if o_mission is null then raise exception 'mission_not_found' using errcode = 'P0001'; end if;
  insert into public.mission_progress (user_id, mission_id) values (v_uid, o_mission)
  on conflict (user_id, mission_id) do nothing;
  select current_step, completed_at into o_current, o_done
    from public.mission_progress where user_id = v_uid and mission_id = o_mission for update;
end $$;

-- Mark a practice ("task") step as done. The browser checks these.
-- Only the current step can be marked; earlier steps are fine (replays).
-- Returns { current_step, completed, first_completion }.
create or replace function public.mission_step(p_slug text, p_step integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  b record; v_len integer; v_first boolean := false;
begin
  select * into b from public.mission_begin(p_slug);
  v_len := jsonb_array_length(b.o_steps);
  if p_step is null or p_step < 0 or p_step >= v_len or b.o_steps -> p_step ->> 'type' is distinct from 'task' then
    raise exception 'bad_step' using errcode = '22023';
  end if;
  if p_step > b.o_current then raise exception 'step_locked' using errcode = 'P0001'; end if;

  -- At most 60 practice steps a minute per player.
  perform public.check_rate_limit('mission_step', 60, 3000);

  if p_step = b.o_current then
    b.o_current := b.o_current + 1;
    if b.o_current >= v_len and b.o_done is null then b.o_done := now(); v_first := true; end if;
    update public.mission_progress set current_step = b.o_current, completed_at = b.o_done, updated_at = now()
     where user_id = auth.uid() and mission_id = b.o_mission;
  end if;
  return jsonb_build_object('current_step', b.o_current, 'completed', b.o_done is not null, 'first_completion', v_first);
end $$;

-- Check the answer of an "answer" step. A right answer on the current
-- step moves the player on; on an earlier step it only says right/wrong.
-- Returns { correct, current_step, completed, first_completion }.
create or replace function public.mission_answer(p_slug text, p_step integer, p_answer text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  b record; v_len integer; v_ok boolean; v_first boolean := false; a public.mission_answers%rowtype;
begin
  select * into b from public.mission_begin(p_slug);
  v_len := jsonb_array_length(b.o_steps);
  if p_step is null or p_step < 0 or p_step >= v_len or b.o_steps -> p_step ->> 'type' is distinct from 'answer' then
    raise exception 'bad_step' using errcode = '22023';
  end if;
  if p_step > b.o_current then raise exception 'step_locked' using errcode = 'P0001'; end if;
  if p_answer is null or length(p_answer) > 200 then raise exception 'bad_answer' using errcode = '22023'; end if;

  -- At most 10 guesses a minute and 200 a day per player.
  perform public.check_rate_limit('mission_answer', 10, 200);

  select * into a from public.mission_answers where mission_id = b.o_mission and step_index = p_step;
  if a.mission_id is null then raise exception 'answer_missing' using errcode = 'P0001'; end if;

  v_ok := encode(sha256(convert_to(a.salt || public.mission_normalize(p_answer), 'UTF8')), 'hex') = any (a.hashes);

  if v_ok and p_step = b.o_current then
    b.o_current := b.o_current + 1;
    if b.o_current >= v_len and b.o_done is null then b.o_done := now(); v_first := true; end if;
    update public.mission_progress set current_step = b.o_current, completed_at = b.o_done, updated_at = now()
     where user_id = auth.uid() and mission_id = b.o_mission;
  end if;
  return jsonb_build_object('correct', v_ok, 'current_step', b.o_current, 'completed', b.o_done is not null, 'first_completion', v_first);
end $$;

revoke all on function public.missions_touch()                        from public, anon, authenticated;
revoke all on function public.mission_normalize(text)                 from public, anon, authenticated;
revoke all on function public.mission_begin(text)                     from public, anon, authenticated;
revoke all on function public.mission_step(text, integer)             from public, anon, authenticated;
revoke all on function public.mission_answer(text, integer, text)     from public, anon, authenticated;
grant execute on function public.mission_step(text, integer)          to authenticated;
grant execute on function public.mission_answer(text, integer, text)  to authenticated;

commit;

-- ---------------------------------------------------------------------
-- Check it worked (run separately, after the file above):
-- select relname, relrowsecurity from pg_class where relname in ('missions', 'mission_answers', 'mission_progress');
-- select has_table_privilege('authenticated', 'public.mission_answers', 'select') as granted,  -- true, but the policy lets only admins see rows
--        has_function_privilege('anon', 'public.mission_answer(text, integer, text)', 'execute') as anon_can_answer;  -- false
-- ---------------------------------------------------------------------
