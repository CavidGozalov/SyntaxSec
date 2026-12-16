-- =====================================================================
--  SyntaxSec — Task 9: "What Would You Do?" branching scenarios
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1, T3, T7, T8).
--  It is safe to run more than once. Nothing is deleted.
--  To undo it: sql/T9_rollback.sql.
--
--  The idea in short:
--    * A scenario (USB stick in the car park, ransomware note, …) is one
--      row. Its story is stored as JSON "nodes": named steps with English
--      and Azerbaijani text. Each step has 2–4 choices that lead to the
--      next step, and an ending step says "good", "ok" or "bad".
--    * Admins add scenarios through the admin panel (JSON import).
--      Players can only read the published ones.
--    * When a player finishes, the page sends ONLY the list of choices they
--      clicked. The database function finish_scenario() walks the story
--      itself, checks every choice was really possible, works out the
--      ending, saves the run and unlocks titles. The browser never decides
--      the ending, so it cannot fake a good one.
--
--  What it adds:
--    1. Tables     scenarios, scenario_runs
--    2. RLS        read published scenarios; admins write; own runs only
--    3. Functions  finish_scenario(slug, path), my_scenario_results(),
--                  and a trigger that keeps scenarios.updated_at current
--    4. Titles     requirement type 'scenario' (good endings in different
--                  scenarios) and two titles: Level Head (1), Incident
--                  Responder (3)
--    (No seed data: the 3 starter scenarios are in
--     data/samples/scenarios.json, imported in the admin panel.)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- One row per scenario.
--   nodes: { "start": { "text": {en,az}, "choices": [ { "label": {en,az},
--            "consequence": {en,az}, "explain": {en,az}, "next": "n2" }, … ] },
--            "end_good": { "ending": "good", "text": {en,az}, "lesson": {en,az} }, … }
--   terms: glossary slugs shown with the scenario.
--   spot_the_fake: show a "Practise with Spot the Fake" button.
create table if not exists public.scenarios (
  id             bigint generated always as identity primary key,
  slug           text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title_en       text not null check (length(title_en) between 1 and 120),
  title_az       text not null check (length(title_az) between 1 and 120),
  summary_en     text not null default '' check (length(summary_en) <= 500),
  summary_az     text not null default '' check (length(summary_az) <= 500),
  icon           text not null default '🧭' check (length(icon) <= 8),
  topic_id       uuid references public.topics(id) on delete set null,
  nodes          jsonb not null check (jsonb_typeof(nodes) = 'object' and nodes ? 'start'),
  terms          text[] not null default '{}' check (cardinality(terms) <= 12),
  spot_the_fake  boolean not null default false,
  sort_order     integer not null default 0,
  published      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  -- Keeps one scenario from growing huge (about 200 KB of JSON at most).
  constraint scenarios_size check (pg_column_size(nodes) < 200000)
);
create index if not exists scenarios_topic_idx on public.scenarios (topic_id, sort_order);

-- Every finished play-through. Written only by finish_scenario().
-- path_taken = the index of the choice picked at each step (0 = first).
-- Deleting a scenario also deletes its runs (ON DELETE CASCADE).
create table if not exists public.scenario_runs (
  id            bigint generated always as identity primary key,
  user_id       uuid   not null references auth.users(id) on delete cascade,
  scenario_id   bigint not null references public.scenarios(id) on delete cascade,
  path_taken    integer[] not null check (cardinality(path_taken) between 1 and 30),
  ending        text not null check (ending in ('good', 'ok', 'bad')),
  completed_at  timestamptz not null default now()
);
create index if not exists scenario_runs_user_idx on public.scenario_runs (user_id, scenario_id);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.scenarios     enable row level security;
alter table public.scenario_runs enable row level security;

-- Take back Supabase's broad default rights, then give back only what is needed.
revoke all on public.scenarios     from anon, authenticated;
revoke all on public.scenario_runs from anon, authenticated;
grant select, insert, update, delete on public.scenarios to authenticated;  -- the policies below decide who
grant select on public.scenario_runs to authenticated;

-- Logged-in players see published scenarios; admins also see drafts.
drop policy if exists scenarios_read on public.scenarios;
create policy scenarios_read on public.scenarios
  for select to authenticated
  using (published or public.is_admin());

-- Only admins add, change or remove scenarios (checked in the database).
drop policy if exists scenarios_admin_write on public.scenarios;
create policy scenarios_admin_write on public.scenarios
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Players read only their own runs. No write policy: the function writes.
drop policy if exists scenario_runs_select_own on public.scenario_runs;
create policy scenario_runs_select_own on public.scenario_runs
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------

-- Keep updated_at current on every change.
create or replace function public.scenarios_touch()
returns trigger language plpgsql set search_path = public, pg_temp
as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists scenarios_touch on public.scenarios;
create trigger scenarios_touch before update on public.scenarios
  for each row execute function public.scenarios_touch();

-- Finish a scenario. p_path = the choice picked at each step, e.g. {1,0,2}.
-- The database walks the story from "start" following these choices.
-- Every choice must exist, and the walk must stop exactly on an ending.
-- Returns { ending, run_id, good_scenarios, new_titles: [ {id,name_en,name_az} ] }.
create or replace function public.finish_scenario(p_slug text, p_path integer[])
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid     uuid := auth.uid();
  v_sc      public.scenarios%rowtype;
  v_key     text := 'start';
  v_node    jsonb;
  v_choices jsonb;
  v_pick    integer;
  v_ending  text;
  v_run     bigint;
  v_good    integer;
  v_new     jsonb := '[]'::jsonb;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;

  select * into v_sc from public.scenarios where slug = p_slug and published;
  if v_sc.id is null then raise exception 'scenario_not_found' using errcode = 'P0001'; end if;

  if p_path is null or cardinality(p_path) < 1 or cardinality(p_path) > 30 then
    raise exception 'bad_path' using errcode = '22023';
  end if;

  -- At most 10 finished runs a minute and 300 a day per player.
  perform public.check_rate_limit('scenario_finish', 10, 300);

  -- Walk the story. Any impossible step stops everything (nothing is saved).
  foreach v_pick in array p_path loop
    v_node := v_sc.nodes -> v_key;
    if v_node is null or v_node ? 'ending' then raise exception 'bad_path' using errcode = '22023'; end if;
    v_choices := v_node -> 'choices';
    if jsonb_typeof(v_choices) is distinct from 'array'
       or v_pick is null or v_pick < 0 or v_pick >= jsonb_array_length(v_choices) then
      raise exception 'bad_path' using errcode = '22023';
    end if;
    v_key := v_choices -> v_pick ->> 'next';
  end loop;

  -- The last choice must land on an ending step.
  v_node := v_sc.nodes -> v_key;
  v_ending := v_node ->> 'ending';
  if v_ending is null or v_ending not in ('good', 'ok', 'bad') then
    raise exception 'bad_path' using errcode = '22023';
  end if;

  insert into public.scenario_runs (user_id, scenario_id, path_taken, ending)
  values (v_uid, v_sc.id, p_path, v_ending)
  returning id into v_run;

  -- How many different scenarios this player has finished with a good ending.
  select count(distinct scenario_id) into v_good
    from public.scenario_runs where user_id = v_uid and ending = 'good';

  -- Unlock any Scenario titles that count now reaches.
  with ins as (
    insert into public.user_titles (user_id, title_id)
    select v_uid, t.id from public.titles t
    where t.requirement_type = 'scenario' and v_good >= t.requirement_value
    on conflict (user_id, title_id) do nothing
    returning title_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name_en', t.name_en, 'name_az', t.name_az) order by t.sort_order), '[]'::jsonb)
    into v_new from ins join public.titles t on t.id = ins.title_id;

  return jsonb_build_object('ending', v_ending, 'run_id', v_run, 'good_scenarios', v_good, 'new_titles', v_new);
end $$;

-- Your best ending per scenario (good > ok > bad) and how many times you played.
-- Returns [ { scenario_id, best, runs, last_at }, … ].
create or replace function public.my_scenario_results()
returns jsonb language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'scenario_id', r.scenario_id, 'best', r.best, 'runs', r.runs, 'last_at', r.last_at)), '[]'::jsonb)
  from (
    select scenario_id,
           case max(case ending when 'good' then 3 when 'ok' then 2 else 1 end)
             when 3 then 'good' when 2 then 'ok' else 'bad' end as best,
           count(*) as runs, max(completed_at) as last_at
    from public.scenario_runs
    where user_id = auth.uid()
    group by scenario_id
  ) r;
$$;

revoke all on function public.scenarios_touch()                   from public, anon, authenticated;
revoke all on function public.finish_scenario(text, integer[])   from public, anon, authenticated;
revoke all on function public.my_scenario_results()              from public, anon, authenticated;
grant execute on function public.finish_scenario(text, integer[]) to authenticated;
grant execute on function public.my_scenario_results()            to authenticated;

-- ---------------------------------------------------------------------
-- 4. Titles
-- ---------------------------------------------------------------------

-- Allow the new requirement type (the old four stay allowed).
alter table public.titles drop constraint if exists titles_requirement_type_check;
alter table public.titles add constraint titles_requirement_type_check
  check (requirement_type in ('streak', 'completed', 'items', 'subnet', 'scenario'));

-- Add the two titles only if they are not there yet. titles.id has no
-- automatic numbering, so the next free number is used.
insert into public.titles (id, name_en, name_az, requirement_type, requirement_value, is_default, sort_order)
select (select coalesce(max(id), 0) + 1 from public.titles), 'Level Head', 'Soyuqqanlı', 'scenario', 1, false,
       (select coalesce(max(sort_order), 0) + 1 from public.titles)
where not exists (select 1 from public.titles where requirement_type = 'scenario' and requirement_value = 1);

insert into public.titles (id, name_en, name_az, requirement_type, requirement_value, is_default, sort_order)
select (select coalesce(max(id), 0) + 1 from public.titles), 'Incident Responder', 'İnsidentə cavab verən', 'scenario', 3, false,
       (select coalesce(max(sort_order), 0) + 1 from public.titles)
where not exists (select 1 from public.titles where requirement_type = 'scenario' and requirement_value = 3);

commit;

-- ---------------------------------------------------------------------
-- Check it worked (run separately, after the file above):
-- select relname, relrowsecurity from pg_class where relname in ('scenarios', 'scenario_runs');
-- select id, name_en, requirement_type, requirement_value from public.titles where requirement_type = 'scenario';
-- select has_function_privilege('anon', 'public.finish_scenario(text, integer[])', 'execute') as anon_can_finish;  -- false
-- ---------------------------------------------------------------------
