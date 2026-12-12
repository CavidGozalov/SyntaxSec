-- =====================================================================
--  SyntaxSec — Task 7: Subnet Trainer ranked rounds, stats and titles
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1, T3).
--  It is safe to run more than once. Nothing is deleted except finished
--  practice rounds older than one day (they hold no lasting data).
--  To undo it: sql/T7_rollback.sql.
--
--  The idea in short:
--    * A ranked round lasts 60 seconds.
--    * The DATABASE makes every question and keeps the right answer hidden
--      in a table the browser cannot read. The browser only sends the
--      number of the option it picked; the database checks it and counts.
--    * The 60-second limit is checked here with the database clock, so
--      changing the timer in the browser does nothing.
--    * Every answer updates your stats right away (so closing the tab
--      mid-round loses nothing) and can unlock the two Subnet titles.
--
--  What it adds or changes:
--    1. Tables     subnet_stats  (your best score, answers, accuracy)
--                  subnet_rounds (running rounds + the hidden answer)
--    2. RLS        subnet_stats: you can READ only your own row.
--                  subnet_rounds: nobody can read or write it directly.
--    3. Helpers    subnet_rand, subnet_mask, subnet_ip_text, subnet_random_ip,
--                  subnet_pick, subnet_make_question   (internal only)
--    4. Functions  subnet_round_start(), subnet_round_answer(round, choice),
--                  subnet_my_stats()        (logged-in users only)
--    5. Titles     requirement type 'subnet' allowed; 2 new titles:
--                  Subnet Apprentice (best score 10), Subnet Master (20).
--
--  Honest limit: the question text is visible (it has to be, so you can
--  answer it). A program that does subnet maths could still answer for
--  someone. What this stops is the easy cheat: typing a fake score.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- One row per player. Written only by the functions below.
create table if not exists public.subnet_stats (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  best_score     integer not null default 0 check (best_score >= 0),
  total_answered integer not null default 0 check (total_answered >= 0),
  correct        integer not null default 0 check (correct >= 0),
  rounds_played  integer not null default 0 check (rounds_played >= 0),
  updated_at     timestamptz not null default now()
);

-- One row per round. q_answer is the secret: the browser never sees it
-- until after it has answered.
create table if not exists public.subnet_rounds (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  started_at  timestamptz not null default now(),
  ends_at     timestamptz not null,
  score       integer not null default 0,
  answered    integer not null default 0,
  finished    boolean not null default false,
  q_question  jsonb,                 -- { type, params, options } shown to the player
  q_answer    integer,               -- index of the right option (hidden)
  q_shown_at  timestamptz            -- when this question was handed out
);
create index if not exists subnet_rounds_user_idx    on public.subnet_rounds (user_id);
create index if not exists subnet_rounds_started_idx on public.subnet_rounds (started_at);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.subnet_stats  enable row level security;
alter table public.subnet_rounds enable row level security;

-- Supabase gives new tables broad rights by default; take them back and
-- give back only what is needed.
revoke all on public.subnet_stats  from anon, authenticated;
revoke all on public.subnet_rounds from anon, authenticated;
grant select on public.subnet_stats to authenticated;

drop policy if exists subnet_stats_select_own on public.subnet_stats;
create policy subnet_stats_select_own on public.subnet_stats
  for select to authenticated
  using (user_id = (select auth.uid()));
-- subnet_rounds has NO policies on purpose: with RLS on, that means no
-- direct access at all. Only the SECURITY DEFINER functions touch it.

-- ---------------------------------------------------------------------
-- 3. Helpers (maths). IPv4 addresses are kept as bigint 0 … 4294967295.
-- ---------------------------------------------------------------------

-- Random whole number from lo to hi (both included).
create or replace function public.subnet_rand(lo bigint, hi bigint)
returns bigint language sql volatile set search_path = public, pg_temp
as $$ select lo + floor(random() * (hi - lo + 1))::bigint $$;

-- Subnet mask of a prefix as a number. /26 → 4294967232 (255.255.255.192).
create or replace function public.subnet_mask(p integer)
returns bigint language sql immutable set search_path = public, pg_temp
as $$ select 4294967295::bigint - ((1::bigint << (32 - p)) - 1) $$;

-- Number → dotted text. 3232235777 → '192.168.1.1'.
create or replace function public.subnet_ip_text(n bigint)
returns text language sql immutable set search_path = public, pg_temp
as $$ select format('%s.%s.%s.%s', (n >> 24) & 255, (n >> 16) & 255, (n >> 8) & 255, n & 255) $$;

-- Random address, mostly from private ranges so it looks like a real network.
create or replace function public.subnet_random_ip()
returns bigint language plpgsql volatile set search_path = public, pg_temp
as $$
begin
  case public.subnet_rand(0, 3)
    when 0 then return 167772160  + public.subnet_rand(0, 16777215);   -- 10.0.0.0/8
    when 1 then return 2886729728 + public.subnet_rand(0, 1048575);    -- 172.16.0.0/12
    when 2 then return 3232235520 + public.subnet_rand(0, 65535);      -- 192.168.0.0/16
    else        return public.subnet_rand(1, 223) * 16777216 + public.subnet_rand(0, 16777215);
  end case;
end $$;

-- Up to 4 different options (the right one + wrong ones), shuffled.
-- Returns { options: [...], answer: index of the right one }.
create or replace function public.subnet_pick(p_correct jsonb, p_wrongs jsonb)
returns jsonb language plpgsql volatile set search_path = public, pg_temp
as $$
declare
  v_list jsonb := jsonb_build_array(p_correct);
  v_mix  jsonb;
  w      jsonb;
begin
  for w in select e.value from jsonb_array_elements(p_wrongs) with ordinality e(value, ord) order by e.ord loop
    exit when jsonb_array_length(v_list) >= 4;
    if w <> 'null'::jsonb and not v_list @> jsonb_build_array(w) then
      v_list := v_list || jsonb_build_array(w);
    end if;
  end loop;
  select jsonb_agg(e.value order by random()) into v_mix from jsonb_array_elements(v_list) e;
  return jsonb_build_object(
    'options', v_mix,
    'answer', (select e.ord - 1 from jsonb_array_elements(v_mix) with ordinality e(value, ord) where e.value = p_correct limit 1));
end $$;

-- One random question of the 5 kinds. Same shape as the page's own
-- practice questions: { type, params, options, answer }.
create or replace function public.subnet_make_question()
returns jsonb language plpgsql volatile set search_path = public, pg_temp
as $$
declare
  v_type  integer := public.subnet_rand(0, 4);
  p       integer;
  v_ip    bigint;
  v_net   bigint;
  v_total bigint;
  v_bc    bigint;
  v_step  bigint;
  v_in    boolean;
  c       jsonb;
begin
  if v_type = 0 then
    -- Is IP X in network Y?
    p := public.subnet_rand(16, 29);
    v_total := 1::bigint << (32 - p);
    v_net := public.subnet_random_ip() & public.subnet_mask(p);
    v_bc := v_net + v_total - 1;
    if random() < 0.5 then
      v_ip := v_net + public.subnet_rand(1, greatest(1, v_total - 2));
    else
      v_step := public.subnet_rand(1, greatest(1, v_total / 2));
      if (random() < 0.5 and v_bc + v_step <= 4294967295) or v_net - v_step < 0
        then v_ip := v_bc + v_step; else v_ip := v_net - v_step; end if;
    end if;
    v_in := (v_ip & public.subnet_mask(p)) = v_net;
    return jsonb_build_object('type', 'inNet',
      'params', jsonb_build_object('ip', public.subnet_ip_text(v_ip), 'net', public.subnet_ip_text(v_net) || '/' || p),
      'options', jsonb_build_array('yes', 'no'), 'answer', case when v_in then 0 else 1 end);

  elsif v_type = 1 then
    -- How many usable hosts in a /p?
    p := public.subnet_rand(16, 30);
    v_total := 1::bigint << (32 - p);
    c := public.subnet_pick(to_jsonb(v_total - 2),
           jsonb_build_array(v_total, v_total / 2 - 2, v_total * 2 - 2, v_total - 1));
    return jsonb_build_object('type', 'hosts', 'params', jsonb_build_object('p', p)) || c;

  elsif v_type = 2 then
    -- What is the mask of /p?
    p := public.subnet_rand(8, 30);
    c := public.subnet_pick(to_jsonb(public.subnet_ip_text(public.subnet_mask(p))),
           (select jsonb_agg(to_jsonb(public.subnet_ip_text(public.subnet_mask(x))) order by o)
              from unnest(array[p + 1, p - 1, p + 8, p - 8, p + 2]) with ordinality u(x, o) where x between 1 and 32));
    return jsonb_build_object('type', 'mask', 'params', jsonb_build_object('p', p)) || c;

  elsif v_type = 3 then
    -- What is the network address of X/p?
    p := public.subnet_rand(8, 30);
    v_ip := public.subnet_random_ip();
    v_total := 1::bigint << (32 - p);
    v_net := v_ip & public.subnet_mask(p);
    v_bc := v_net + v_total - 1;
    c := public.subnet_pick(to_jsonb(public.subnet_ip_text(v_net)), jsonb_build_array(
           public.subnet_ip_text(v_bc),
           public.subnet_ip_text((v_net + v_total) % 4294967296),
           case when v_net >= v_total then public.subnet_ip_text(v_net - v_total) end,
           public.subnet_ip_text(v_net + 1),
           public.subnet_ip_text(v_ip)));
    return jsonb_build_object('type', 'network',
      'params', jsonb_build_object('ip', public.subnet_ip_text(v_ip), 'p', p)) || c;

  else
    -- Which prefix matches this mask?
    p := public.subnet_rand(8, 30);
    c := public.subnet_pick(to_jsonb('/' || p),
           (select jsonb_agg(to_jsonb('/' || x) order by o)
              from unnest(array[p + 1, p - 1, p + 2, p - 2, p + 8]) with ordinality u(x, o) where x between 1 and 32));
    return jsonb_build_object('type', 'prefix',
      'params', jsonb_build_object('mask', public.subnet_ip_text(public.subnet_mask(p)))) || c;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 4. Functions the page calls
-- ---------------------------------------------------------------------

-- Start a 60-second ranked round. Returns the first question WITHOUT its answer.
create or replace function public.subnet_round_start()
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  q     jsonb;
  v_id  uuid;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;

  -- Tidy up: rounds older than a day are useless, and only one round runs at a time.
  delete from public.subnet_rounds where started_at < now() - interval '1 day';
  update public.subnet_rounds set finished = true where user_id = v_uid and not finished;

  -- No more than 20 rounds started per player per hour.
  if (select count(*) from public.subnet_rounds where user_id = v_uid and started_at > now() - interval '1 hour') >= 20 then
    raise exception 'too_many_rounds' using errcode = 'P0001';
  end if;

  q := public.subnet_make_question();
  insert into public.subnet_rounds (user_id, ends_at, q_question, q_answer, q_shown_at)
  values (v_uid, now() + interval '60 seconds', q - 'answer', (q ->> 'answer')::integer, clock_timestamp())
  returning id into v_id;

  insert into public.subnet_stats (user_id, rounds_played) values (v_uid, 1)
  on conflict (user_id) do update set rounds_played = public.subnet_stats.rounds_played + 1, updated_at = now();

  return jsonb_build_object('round_id', v_id, 'seconds', 60, 'score', 0, 'answered', 0, 'question', q - 'answer');
end $$;

-- Answer the current question of a round with the number of the option picked
-- (0, 1, 2 or 3). The database checks it, counts it and hands out the next one.
create or replace function public.subnet_round_answer(p_round uuid, p_choice integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid   uuid := auth.uid();
  r       public.subnet_rounds;
  v_ok    boolean;
  v_best  integer;
  v_new   jsonb := '[]'::jsonb;
  q       jsonb;
  v_left  numeric;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;

  -- FOR UPDATE: two fast clicks are handled one after the other, never twice at once.
  select * into r from public.subnet_rounds where id = p_round and user_id = v_uid for update;
  if not found then raise exception 'round_not_found' using errcode = 'P0001'; end if;

  -- Time is up (2 seconds of grace for a slow connection): the answer does not count.
  if r.finished or clock_timestamp() > r.ends_at + interval '2 seconds' then
    update public.subnet_rounds set finished = true where id = r.id;
    return jsonb_build_object('done', true, 'late', true, 'score', r.score, 'answered', r.answered,
      'best', (select best_score from public.subnet_stats where user_id = v_uid));
  end if;

  if p_choice is null or p_choice < 0 or p_choice >= jsonb_array_length(r.q_question -> 'options') then
    raise exception 'bad_choice' using errcode = '22023';
  end if;

  -- Nobody can read a question and answer it in under 0.3 seconds: that is a bot.
  if clock_timestamp() - r.q_shown_at < interval '300 milliseconds' then
    raise exception 'too_fast' using errcode = 'P0001';
  end if;

  v_ok := p_choice = r.q_answer;
  r.score := r.score + case when v_ok then 1 else 0 end;
  r.answered := r.answered + 1;

  -- Save stats now, so leaving the page mid-round loses nothing.
  insert into public.subnet_stats (user_id, best_score, total_answered, correct)
  values (v_uid, r.score, 1, case when v_ok then 1 else 0 end)
  on conflict (user_id) do update set
    best_score     = greatest(public.subnet_stats.best_score, excluded.best_score),
    total_answered = public.subnet_stats.total_answered + 1,
    correct        = public.subnet_stats.correct + excluded.correct,
    updated_at     = now()
  returning best_score into v_best;

  -- Unlock any Subnet titles the best score now reaches.
  with ins as (
    insert into public.user_titles (user_id, title_id)
    select v_uid, t.id from public.titles t
    where t.requirement_type = 'subnet' and v_best >= t.requirement_value
    on conflict (user_id, title_id) do nothing
    returning title_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'name_en', t.name_en, 'name_az', t.name_az) order by t.sort_order), '[]'::jsonb)
    into v_new from ins join public.titles t on t.id = ins.title_id;

  v_left := extract(epoch from (r.ends_at - clock_timestamp()));
  if v_left > 0 then
    q := public.subnet_make_question();
    update public.subnet_rounds
       set score = r.score, answered = r.answered,
           q_question = q - 'answer', q_answer = (q ->> 'answer')::integer, q_shown_at = clock_timestamp()
     where id = r.id;
  else
    update public.subnet_rounds set score = r.score, answered = r.answered, finished = true, q_answer = null where id = r.id;
  end if;

  return jsonb_build_object(
    'correct', v_ok, 'answer', r.q_answer,
    'score', r.score, 'answered', r.answered, 'best', v_best,
    'seconds_left', greatest(0, round(v_left, 1)),
    'done', q is null,
    'question', case when q is null then null else q - 'answer' end,
    'new_titles', v_new);
end $$;

-- Your stats plus the Subnet titles (and whether you have them).
create or replace function public.subnet_my_stats()
returns jsonb language plpgsql stable security definer set search_path = public, pg_temp
as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;
  return jsonb_build_object(
    'best_score',     coalesce((select best_score     from public.subnet_stats where user_id = v_uid), 0),
    'total_answered', coalesce((select total_answered from public.subnet_stats where user_id = v_uid), 0),
    'correct',        coalesce((select correct        from public.subnet_stats where user_id = v_uid), 0),
    'rounds_played',  coalesce((select rounds_played  from public.subnet_stats where user_id = v_uid), 0),
    'titles', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', t.id, 'name_en', t.name_en, 'name_az', t.name_az,
                 'requirement_value', t.requirement_value, 'unlocked', ut.user_id is not null
               ) order by t.requirement_value), '[]'::jsonb)
               from public.titles t
               left join public.user_titles ut on ut.title_id = t.id and ut.user_id = v_uid
               where t.requirement_type = 'subnet'));
end $$;

-- Who may call what: helpers nobody, the three page functions logged-in users only.
revoke all on function public.subnet_rand(bigint, bigint)      from public, anon, authenticated;
revoke all on function public.subnet_mask(integer)             from public, anon, authenticated;
revoke all on function public.subnet_ip_text(bigint)           from public, anon, authenticated;
revoke all on function public.subnet_random_ip()               from public, anon, authenticated;
revoke all on function public.subnet_pick(jsonb, jsonb)        from public, anon, authenticated;
revoke all on function public.subnet_make_question()           from public, anon, authenticated;
revoke all on function public.subnet_round_start()             from public, anon, authenticated;
revoke all on function public.subnet_round_answer(uuid, integer) from public, anon, authenticated;
revoke all on function public.subnet_my_stats()                from public, anon, authenticated;
grant execute on function public.subnet_round_start()             to authenticated;
grant execute on function public.subnet_round_answer(uuid, integer) to authenticated;
grant execute on function public.subnet_my_stats()                to authenticated;

-- ---------------------------------------------------------------------
-- 5. Titles
-- ---------------------------------------------------------------------

-- Allow the new requirement type (the old three stay allowed).
alter table public.titles drop constraint if exists titles_requirement_type_check;
alter table public.titles add constraint titles_requirement_type_check
  check (requirement_type in ('streak', 'completed', 'items', 'subnet'));

-- Add the two titles only if they are not there yet. titles.id has no
-- automatic numbering, so the next free number is used.
insert into public.titles (id, name_en, name_az, requirement_type, requirement_value, is_default, sort_order)
select (select coalesce(max(id), 0) + 1 from public.titles), 'Subnet Apprentice', 'Alt şəbəkə şagirdi', 'subnet', 10, false,
       (select coalesce(max(sort_order), 0) + 1 from public.titles)
where not exists (select 1 from public.titles where requirement_type = 'subnet' and requirement_value = 10);

insert into public.titles (id, name_en, name_az, requirement_type, requirement_value, is_default, sort_order)
select (select coalesce(max(id), 0) + 1 from public.titles), 'Subnet Master', 'Alt şəbəkə ustası', 'subnet', 20, false,
       (select coalesce(max(sort_order), 0) + 1 from public.titles)
where not exists (select 1 from public.titles where requirement_type = 'subnet' and requirement_value = 20);

commit;
