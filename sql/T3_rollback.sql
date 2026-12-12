-- =====================================================================
--  SyntaxSec — Task 3 ROLLBACK ("undo button")
--  Run this ONLY if something breaks after sql/T3_items_and_effects.sql.
--  It puts the streak and reward functions back exactly as they were
--  before Task 3 (copied from the live database on 2026-12-12).
--
--  What it does:
--    1. Restores the 5 original functions: daily_roll_item, daily_grant_item,
--       daily_sync_streak, daily_progress, daily_question_payload.
--    2. Removes the 6 new Task 3 functions, so nothing uses the new logic.
--    3. Retires the useful items (Streak Freeze, Hint, frames), because the
--       old functions don't know about effects and would hand them out as
--       plain items.
--
--  What it does NOT do: it deletes no tables, columns, items or inventory
--  rows. Everything players own stays. Running sql/T3_items_and_effects.sql
--  again later turns Task 3 back on.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. The original functions
-- ---------------------------------------------------------------------
create or replace function public.daily_roll_item(p_min_rarity text default 'common', p_only_rarity text default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_min    smallint;
  v_rarity text;
  v_item   integer;
begin
  select sort_order into v_min from public.reward_rarity_weights where rarity = p_min_rarity;

  select w.rarity into v_rarity
  from public.reward_rarity_weights w
  where w.weight > 0
    and w.sort_order >= coalesce(v_min, 0)
    and (p_only_rarity is null or w.rarity = p_only_rarity)
    and exists (select 1 from public.reward_items i where i.rarity = w.rarity and i.active)
  order by -ln(1.0 - random()) / w.weight
  limit 1;

  select i.id into v_item
  from public.reward_items i
  where i.active and (v_rarity is null or i.rarity = v_rarity)
  order by random()
  limit 1;

  return v_item;
end;
$$;

create or replace function public.daily_grant_item(p_user uuid, p_date date, p_source text,
  p_min_rarity text default 'common', p_only_rarity text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item integer;
  v_json jsonb;
begin
  v_item := public.daily_roll_item(p_min_rarity, p_only_rarity);
  if v_item is null then
    return null;
  end if;

  insert into public.user_inventory (user_id, item_id, source, question_date)
  values (p_user, v_item, p_source, p_date);

  select jsonb_build_object(
           'id', i.id, 'name_en', i.name_en, 'name_az', i.name_az,
           'type', i.type, 'rarity', i.rarity, 'icon', i.icon, 'source', p_source)
    into v_json
  from public.reward_items i where i.id = v_item;

  return v_json;
end;
$$;

create or replace function public.daily_sync_streak(p_user uuid)
returns public.user_streaks
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today   date := public.daily_today();
  v_month   date := date_trunc('month', v_today)::date;
  v_quota   integer;
  v_current integer;
  v_longest integer;
  v_last    date;
  v_row     public.user_streaks;
begin
  select restores_per_month into v_quota from public.progression_settings limit 1;
  v_quota := coalesce(v_quota, 0);

  select c.current_streak, c.longest_streak, c.last_completed
    into v_current, v_longest, v_last
  from public.daily_streak_calc(p_user, v_today) c;

  insert into public.user_streaks as us
    (user_id, current_streak, longest_streak, last_completed_date, restores_remaining, restores_month)
  values (p_user, v_current, v_longest, v_last, v_quota, v_month)
  on conflict (user_id) do update set
    current_streak      = excluded.current_streak,
    longest_streak      = greatest(us.longest_streak, excluded.longest_streak),
    last_completed_date = excluded.last_completed_date,
    restores_remaining  = case when us.restores_month = excluded.restores_month
                               then us.restores_remaining else excluded.restores_remaining end,
    restores_month      = excluded.restores_month,
    updated_at          = now()
  returning us.* into v_row;

  return v_row;
end;
$$;

create or replace function public.daily_progress(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today date := public.daily_today();
  s       public.progression_settings;
  r       public.user_streaks;
  v_new   jsonb;
  v_can   boolean;
begin
  select * into s from public.progression_settings limit 1;
  r := public.daily_sync_streak(p_user);
  v_new := public.daily_unlock_titles(p_user);

  -- A restore is possible only for yesterday, only if yesterday was missed,
  -- and only if it reconnects to a day that was completed the day before.
  v_can := r.restores_remaining > 0
       and not public.daily_day_done(p_user, v_today - 1)
       and public.daily_day_done(p_user, v_today - 2);

  return jsonb_build_object(
    'today', v_today,
    'current_streak', r.current_streak,
    'longest_streak', r.longest_streak,
    'last_completed_date', r.last_completed_date,
    'restores_remaining', r.restores_remaining,
    'restores_per_month', s.restores_per_month,
    'restores_month', r.restores_month,
    'can_restore', v_can,
    'restore_date', v_today - 1,
    'answered_today', exists (select 1 from public.daily_answers a
                              where a.user_id = p_user and a.question_date = v_today),
    'completed_total', (select count(*) from public.daily_answers a where a.user_id = p_user),
    'items_total', (select count(*) from public.user_inventory i where i.user_id = p_user),
    'bonus_roll_streak', s.bonus_roll_streak,
    'guarantee_streak', s.guarantee_streak,
    'guarantee_min_rarity', s.guarantee_min_rarity,
    'archive_start', s.archive_start,
    'selected_title_id', (select p.selected_title_id from public.profiles p where p.id = p_user),
    'titles', (select coalesce(jsonb_agg(jsonb_build_object(
                 'id', t.id, 'name_en', t.name_en, 'name_az', t.name_az,
                 'requirement_type', t.requirement_type, 'requirement_value', t.requirement_value,
                 'unlocked', ut.user_id is not null
               ) order by t.sort_order), '[]'::jsonb)
               from public.titles t
               left join public.user_titles ut on ut.title_id = t.id and ut.user_id = p_user),
    'new_titles', v_new
  );
end;
$$;

create or replace function public.daily_question_payload(p_user uuid, p_date date)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'date', d.question_date,
    'question', jsonb_build_object(
      'id', q.id,
      'category', q.category,
      'difficulty', q.difficulty,
      'prompt_en', q.prompt_en,
      'prompt_az', q.prompt_az,
      'choices_en', to_jsonb(q.choices_en),
      'choices_az', to_jsonb(q.choices_az)
    ),
    'answered', a.user_id is not null,
    'answer', case when a.user_id is null then null else jsonb_build_object(
      'choice_index', a.choice_index,
      'is_correct', a.is_correct,
      'is_archive', a.is_archive,
      'explanation_en', q.explanation_en,
      'explanation_az', q.explanation_az
    ) end
  )
  from public.daily_questions d
  join public.questions q on q.id = d.question_id
  left join public.daily_answers a on a.question_date = d.question_date and a.user_id = p_user
  where d.question_date = p_date;
$$;

-- Same permissions as before: internal only.
revoke all on function public.daily_roll_item(text, text)                    from public, anon, authenticated;
revoke all on function public.daily_grant_item(uuid, date, text, text, text) from public, anon, authenticated;
revoke all on function public.daily_sync_streak(uuid)                        from public, anon, authenticated;
revoke all on function public.daily_progress(uuid)                           from public, anon, authenticated;
revoke all on function public.daily_question_payload(uuid, date)             from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 2. Remove the new Task 3 functions
-- ---------------------------------------------------------------------
drop function if exists public.use_qotd_hint(date, bigint);
drop function if exists public.set_item_lock(bigint, boolean);
drop function if exists public.equip_frame(bigint);
drop function if exists public.grant_milestones(uuid);
drop function if exists public.apply_streak_freezes(uuid);
drop function if exists public.grant_item_copy(uuid, integer, text, date);

-- ---------------------------------------------------------------------
-- 3. Stop useful items from dropping (they are kept, just retired)
-- ---------------------------------------------------------------------
update public.reward_items set active = false where type = 'useful';

commit;
