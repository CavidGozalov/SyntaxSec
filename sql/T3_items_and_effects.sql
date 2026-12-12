-- =====================================================================
--  SyntaxSec — Task 3: collectible items, item effects and useful items
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER sql/phase2_daily_progression.sql and sql/T1_security_hardening.sql.
--  It is safe to run more than once. Nothing is deleted.
--  If something goes wrong afterwards, sql/T3_rollback.sql puts the old
--  streak and reward functions back.
--
--  The idea in short:
--    * 6 rarities: common, uncommon, rare, epic, legendary and the new mythic.
--    * Two kinds of item: "collectible" (just for the collection) and
--      "useful" (always has an effect, e.g. Streak Freeze).
--    * An effect can also be attached to a collectible item by an admin.
--      A copy of that item then drops "charged" with a small chance.
--      All such attachments start SWITCHED OFF.
--    * Each copy a player owns remembers its own effect, strength and uses,
--      so changing an item later never changes copies people already own.
--    * Everything that gives, uses or equips an item happens in database
--      functions. The browser only asks.
--
--  What it adds or changes:
--    1. Tables       reward_items, reward_rarity_weights, user_inventory,
--                    profiles, streak_restores, progression_settings (new columns)
--                    item_effect_types, item_effects, effect_strength,
--                    milestones, user_milestones, daily_hints (new tables)
--    2. Storage      bucket "item-images" for item pictures
--    3. RLS          read rules for players, write rules for admins only
--    4. Functions    new: grant_item_copy, grant_milestones, apply_streak_freezes,
--                         use_qotd_hint, set_item_lock, equip_frame
--                    changed: daily_roll_item, daily_grant_item, daily_sync_streak,
--                         daily_question_payload, daily_progress
--    5. Seed data    rarity chances, 17 new items, 8 useful items, lessons,
--                    effects, strengths, milestones, 10 switched-off attachments
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- 1a. Allow the new "mythic" rarity everywhere rarities are listed.
alter table public.reward_rarity_weights drop constraint if exists reward_rarity_weights_rarity_check;
alter table public.reward_rarity_weights add constraint reward_rarity_weights_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'));

alter table public.reward_items drop constraint if exists reward_items_rarity_check;
alter table public.reward_items add constraint reward_items_rarity_check
  check (rarity in ('common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'));

-- 1b. reward_items: item kind, slug, lesson text and picture.
--     "type" was always 'item'; it now says collectible or useful.
alter table public.reward_items drop constraint if exists reward_items_type_check;
update public.reward_items set type = 'collectible' where type = 'item';
alter table public.reward_items alter column type set default 'collectible';
alter table public.reward_items add constraint reward_items_type_check
  check (type in ('collectible', 'useful'));

alter table public.reward_items add column if not exists slug       text;
alter table public.reward_items add column if not exists lesson_en  text not null default '';
alter table public.reward_items add column if not exists lesson_az  text not null default '';
alter table public.reward_items add column if not exists image_path text;
alter table public.reward_items add column if not exists created_at timestamptz not null default now();

-- Give the 20 existing items a stable slug, so this script can find them.
update public.reward_items r set slug = s.slug
from (values
  (1, 'sticky-note-password'), (2, 'ethernet-cable'), (3, 'coffee-mug'), (4, 'usb-stick'),
  (5, 'log-file'), (6, 'ping-packet'), (7, 'spam-filter'), (8, 'rubber-duck'),
  (9, 'password-manager'), (10, 'firewall-rule'), (11, 'vpn-tunnel'), (12, 'security-patch'),
  (13, 'packet-sniffer'), (14, 'hardware-security-key'), (15, 'honeypot'), (16, 'sandbox'),
  (17, 'encrypted-drive'), (18, 'zero-day-report'), (19, 'bug-bounty-trophy'), (20, 'golden-root-shell')
) as s(id, slug)
where r.id = s.id and r.slug is null;
alter table public.reward_items alter column slug set not null;
create unique index if not exists reward_items_slug_key on public.reward_items (slug);

alter table public.reward_items drop constraint if exists reward_items_slug_format;
alter table public.reward_items add constraint reward_items_slug_format
  check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60);
alter table public.reward_items drop constraint if exists reward_items_text_limits;
alter table public.reward_items add constraint reward_items_text_limits
  check (char_length(trim(name_en)) between 1 and 60 and char_length(trim(name_az)) between 1 and 60
     and char_length(lesson_en) <= 300 and char_length(lesson_az) <= 300 and char_length(icon) between 1 and 16);
-- A picture is a file name inside the item-images bucket: only png, jpg or webp.
alter table public.reward_items drop constraint if exists reward_items_image_path_format;
alter table public.reward_items add constraint reward_items_image_path_format
  check (image_path is null or image_path ~ '^[a-z0-9][a-z0-9_-]{0,80}\.(png|jpg|jpeg|webp)$');

-- New items get their id automatically (until now ids were typed by hand).
do $$
begin
  if (select attidentity from pg_attribute
       where attrelid = 'public.reward_items'::regclass and attname = 'id') = '' then
    alter table public.reward_items alter column id add generated by default as identity;
  end if;
  perform setval(pg_get_serial_sequence('public.reward_items', 'id'),
                 greatest((select max(id) from public.reward_items), 1));
end $$;

-- 1c. user_inventory: every copy can carry its own effect.
--     effect_key  which effect this copy has (null = a normal copy)
--     power       strength of the effect (e.g. days a freeze covers)
--     uses_left   uses remaining (null = never used up, like frames; 0 = used)
--     locked      a locked copy is never used automatically or by mistake
alter table public.user_inventory add column if not exists effect_key text;
alter table public.user_inventory add column if not exists power      integer;
alter table public.user_inventory add column if not exists uses_left  integer;
alter table public.user_inventory add column if not exists locked     boolean not null default false;
alter table public.user_inventory drop constraint if exists user_inventory_source_check;
alter table public.user_inventory add constraint user_inventory_source_check
  check (source in ('daily', 'streak_bonus', 'archive', 'milestone'));
alter table public.user_inventory drop constraint if exists user_inventory_uses_check;
alter table public.user_inventory add constraint user_inventory_uses_check
  check ((uses_left is null or uses_left >= 0) and (power is null or power >= 1));
create index if not exists user_inventory_user_effect on public.user_inventory (user_id, effect_key);

-- 1d. profiles: the equipped avatar frame (changed only through equip_frame()).
--     Not added to the column-level update grant, so the browser can't set it.
alter table public.profiles add column if not exists equipped_frame_id bigint;
alter table public.profiles drop constraint if exists profiles_equipped_frame_fkey;
alter table public.profiles add constraint profiles_equipped_frame_fkey
  foreign key (equipped_frame_id) references public.user_inventory (id) on delete set null;

-- 1e. streak_restores: a saved day is either a manual restore or a freeze.
alter table public.streak_restores add column if not exists kind text not null default 'restore';
alter table public.streak_restores drop constraint if exists streak_restores_kind_check;
alter table public.streak_restores add constraint streak_restores_kind_check check (kind in ('restore', 'freeze'));

-- 1f. progression_settings: chances used by the effect system.
--     charge_chance_pct    % chance that a copy of an item with an attached
--                          (switched-on) effect drops charged
--     useful_drop_factor   how likely a useful item drops compared with a
--                          collectible of the same rarity (0.333 = one third)
alter table public.progression_settings add column if not exists charge_chance_pct numeric(5,2) not null default 10;
alter table public.progression_settings add column if not exists useful_drop_factor numeric(4,3) not null default 0.333;
alter table public.progression_settings drop constraint if exists progression_settings_effect_chances;
alter table public.progression_settings add constraint progression_settings_effect_chances
  check (charge_chance_pct between 0 and 100 and useful_drop_factor between 0 and 1);

-- 1g. The effects catalog. One row per KIND of effect.
--     power_unit tells the item code what "power" means for this effect:
--       'amount'  one use, power = how much (a freeze covers N days)
--       'uses'    power = number of uses (a hint with 2 uses)
--       'none'    never used up, no power (a frame)
--     The behaviour of each effect lives in its own function below. A brand-new
--     effect kind needs one new row here plus its function.
create table if not exists public.item_effect_types (
  key            text primary key check (key ~ '^[a-z][a-z0-9_]{1,40}$'),
  name_en        text not null,
  name_az        text not null,
  description_en text not null default '',
  description_az text not null default '',
  kind           text not null check (kind in ('consumable', 'equippable')),
  power_unit     text not null check (power_unit in ('amount', 'uses', 'none')),
  enabled        boolean not null default true,
  sort_order     integer not null default 0
);

alter table public.user_inventory drop constraint if exists user_inventory_effect_fkey;
alter table public.user_inventory add constraint user_inventory_effect_fkey
  foreign key (effect_key) references public.item_effect_types (key);

-- 1h. Which item carries which effect (at most one effect per item).
--     built_in  true for useful items: every copy is charged
--     active    for attached effects on collectibles: switched on or off
create table if not exists public.item_effects (
  item_id    integer primary key references public.reward_items (id) on delete cascade,
  effect_key text not null references public.item_effect_types (key),
  built_in   boolean not null default false,
  active     boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 1i. Effect strength per rarity (rarer copies are stronger).
create table if not exists public.effect_strength (
  effect_key text not null references public.item_effect_types (key) on delete cascade,
  rarity     text not null references public.reward_rarity_weights (rarity),
  power      integer not null check (power between 1 and 30),
  primary key (effect_key, rarity)
);

-- 1j. Milestones: "reach X, get a copy of item Y".
--     streak_every    every N days of the current streak (7, 14, 21 ...)
--     correct_every   every N correct answers (5, 10, 15 ...)
--     completed_at    once, after N answered questions
--     streak_reached  once, when the longest streak reaches N
create table if not exists public.milestones (
  id         integer generated by default as identity primary key,
  kind       text not null check (kind in ('streak_every', 'correct_every', 'completed_at', 'streak_reached')),
  value      integer not null check (value between 1 and 10000),
  item_id    integer not null references public.reward_items (id),
  active     boolean not null default true,
  sort_order integer not null default 0,
  unique (kind, value, item_id)
);

-- Which milestone rewards a user already received, so nothing is given twice.
create table if not exists public.user_milestones (
  user_id      uuid not null references auth.users (id) on delete cascade,
  milestone_id integer not null references public.milestones (id) on delete cascade,
  claim_key    text not null,
  granted_at   timestamptz not null default now(),
  primary key (user_id, milestone_id, claim_key)
);

-- 1k. Hints used on a Question of the Day: which two answers were removed.
create table if not exists public.daily_hints (
  user_id       uuid not null references auth.users (id) on delete cascade,
  question_date date not null references public.daily_questions (question_date) on delete cascade,
  removed       smallint[] not null,
  inventory_id  bigint references public.user_inventory (id) on delete set null,
  used_at       timestamptz not null default now(),
  primary key (user_id, question_date)
);

-- ---------------------------------------------------------------------
-- 2. Storage: item pictures
-- Public bucket: anyone can VIEW a picture by its link. Only admins can
-- upload, replace or delete. The size and file-type limits are enforced by
-- Supabase itself, not just the admin page. SVG is not allowed, because an
-- SVG file can contain scripts.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('item-images', 'item-images', true, 204800, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists item_images_read on storage.objects;
create policy item_images_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'item-images');
drop policy if exists item_images_admin_insert on storage.objects;
create policy item_images_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'item-images' and public.is_admin());
drop policy if exists item_images_admin_update on storage.objects;
create policy item_images_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'item-images' and public.is_admin())
  with check (bucket_id = 'item-images' and public.is_admin());
drop policy if exists item_images_admin_delete on storage.objects;
create policy item_images_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'item-images' and public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Row Level Security and permissions
-- Players: read the catalog and their own rows. Admins: change the catalog.
-- Items are never deleted (only retired with active = false), so there is
-- no delete rule for reward_items.
-- ---------------------------------------------------------------------
alter table public.item_effect_types enable row level security;
alter table public.item_effects      enable row level security;
alter table public.effect_strength   enable row level security;
alter table public.milestones        enable row level security;
alter table public.user_milestones   enable row level security;
alter table public.daily_hints       enable row level security;

revoke all on public.item_effect_types, public.item_effects, public.effect_strength,
              public.milestones, public.user_milestones, public.daily_hints from anon, authenticated;

-- Catalog tables: every signed-in user may read them.
grant select on public.item_effect_types, public.item_effects, public.effect_strength, public.milestones to authenticated;
drop policy if exists item_effect_types_read on public.item_effect_types;
create policy item_effect_types_read on public.item_effect_types for select to authenticated using (true);
drop policy if exists item_effects_read on public.item_effects;
create policy item_effects_read on public.item_effects for select to authenticated using (true);
drop policy if exists effect_strength_read on public.effect_strength;
create policy effect_strength_read on public.effect_strength for select to authenticated using (true);
drop policy if exists milestones_read on public.milestones;
create policy milestones_read on public.milestones for select to authenticated using (true);

-- Own rows only.
grant select on public.user_milestones, public.daily_hints to authenticated;
drop policy if exists user_milestones_select_own on public.user_milestones;
create policy user_milestones_select_own on public.user_milestones for select to authenticated using (user_id = auth.uid());
drop policy if exists daily_hints_select_own on public.daily_hints;
create policy daily_hints_select_own on public.daily_hints for select to authenticated using (user_id = auth.uid());

-- Admin writes. The permission lets the request reach the table; the policy
-- then lets it through only if is_admin() says yes in the database.
grant insert, update on public.reward_items to authenticated;
drop policy if exists reward_items_admin_insert on public.reward_items;
create policy reward_items_admin_insert on public.reward_items for insert to authenticated with check (public.is_admin());
drop policy if exists reward_items_admin_update on public.reward_items;
create policy reward_items_admin_update on public.reward_items for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant insert, update, delete on public.item_effects to authenticated;
drop policy if exists item_effects_admin_write on public.item_effects;
create policy item_effects_admin_write on public.item_effects for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant update on public.item_effect_types to authenticated;
drop policy if exists item_effect_types_admin_update on public.item_effect_types;
create policy item_effect_types_admin_update on public.item_effect_types for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant insert, update on public.effect_strength to authenticated;
drop policy if exists effect_strength_admin_write on public.effect_strength;
create policy effect_strength_admin_write on public.effect_strength for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant insert, update, delete on public.milestones to authenticated;
drop policy if exists milestones_admin_write on public.milestones;
create policy milestones_admin_write on public.milestones for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant update (weight) on public.reward_rarity_weights to authenticated;
drop policy if exists reward_rarity_weights_admin_update on public.reward_rarity_weights;
create policy reward_rarity_weights_admin_update on public.reward_rarity_weights for update to authenticated using (public.is_admin()) with check (public.is_admin());

grant update (charge_chance_pct, useful_drop_factor) on public.progression_settings to authenticated;
drop policy if exists progression_settings_admin_update on public.progression_settings;
create policy progression_settings_admin_update on public.progression_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- 4. Functions
-- ---------------------------------------------------------------------

-- 4a. daily_roll_item (CHANGED): pick a random item.
--     Step 1 picks a rarity by its weight (now including mythic).
--     Step 2 picks an item of that rarity. Retired items never drop.
--     A useful item is less likely than a collectible: its weight is
--     useful_drop_factor (e.g. 1/3) instead of 1.
--     "-ln(1 - random()) / weight" is a standard trick for a weighted
--     random pick: the item with the smallest value wins.
create or replace function public.daily_roll_item(p_min_rarity text default 'common', p_only_rarity text default null)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_min    smallint;
  v_factor numeric;
  v_rarity text;
  v_item   integer;
begin
  select sort_order into v_min from public.reward_rarity_weights where rarity = p_min_rarity;
  select coalesce(useful_drop_factor, 0.333) into v_factor from public.progression_settings limit 1;
  v_factor := coalesce(v_factor, 0.333);

  select w.rarity into v_rarity
  from public.reward_rarity_weights w
  where w.weight > 0
    and w.sort_order >= coalesce(v_min, 0)
    and (p_only_rarity is null or w.rarity = p_only_rarity)
    and exists (select 1 from public.reward_items i
                where i.rarity = w.rarity and i.active
                  and (i.type = 'collectible' or v_factor > 0))
  order by -ln(1.0 - random()) / w.weight
  limit 1;

  select i.id into v_item
  from public.reward_items i
  where i.active
    and (v_rarity is null or i.rarity = v_rarity)
    and (i.type = 'collectible' or v_factor > 0)
  order by -ln(1.0 - random()) / (case when i.type = 'useful' then v_factor else 1 end)
  limit 1;

  return v_item;
end;
$$;

-- 4b. grant_item_copy (NEW, internal): put one copy of an item into a
--     user's inventory and decide whether it is charged.
--     Useful items: always charged. Collectibles with an attached, switched-on
--     effect (and the effect kind switched on): charged with charge_chance_pct.
--     The strength comes from effect_strength for the item's rarity.
create or replace function public.grant_item_copy(p_user uuid, p_item integer, p_source text, p_date date)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item    public.reward_items;
  v_effect  text;
  v_builtin boolean;
  v_unit    text;
  v_pct     numeric;
  v_power   integer;
  v_uses    integer;
  v_charged boolean := false;
  v_id      bigint;
begin
  select * into v_item from public.reward_items where id = p_item;
  if v_item.id is null then
    return null;
  end if;

  select e.effect_key, e.built_in, t.power_unit
    into v_effect, v_builtin, v_unit
  from public.item_effects e
  join public.item_effect_types t on t.key = e.effect_key
  where e.item_id = p_item
    and (e.built_in or (e.active and t.enabled));

  if v_effect is not null then
    if v_builtin then
      v_charged := true;
    else
      select charge_chance_pct into v_pct from public.progression_settings limit 1;
      v_charged := random() * 100 < coalesce(v_pct, 0);
    end if;
  end if;

  if v_charged then
    select s.power into v_power from public.effect_strength s
     where s.effect_key = v_effect and s.rarity = v_item.rarity;
    v_power := coalesce(v_power, 1);
    v_uses := case v_unit when 'uses' then v_power when 'amount' then 1 else null end;
    if v_unit = 'none' then v_power := null; end if;
  else
    v_effect := null; v_power := null; v_uses := null;
  end if;

  insert into public.user_inventory (user_id, item_id, source, question_date, effect_key, power, uses_left)
  values (p_user, p_item, p_source, p_date, v_effect, v_power, v_uses)
  returning id into v_id;

  return jsonb_build_object(
    'id', v_item.id, 'inventory_id', v_id, 'slug', v_item.slug,
    'name_en', v_item.name_en, 'name_az', v_item.name_az,
    'lesson_en', v_item.lesson_en, 'lesson_az', v_item.lesson_az,
    'type', v_item.type, 'rarity', v_item.rarity, 'icon', v_item.icon, 'image_path', v_item.image_path,
    'source', p_source, 'effect_key', v_effect, 'power', v_power, 'uses_left', v_uses);
end;
$$;

-- 4c. daily_grant_item (CHANGED): roll an item, then hand it over through
--     grant_item_copy so it can come charged. Same inputs and output as before.
create or replace function public.daily_grant_item(p_user uuid, p_date date, p_source text,
  p_min_rarity text default 'common', p_only_rarity text default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_item integer;
begin
  v_item := public.daily_roll_item(p_min_rarity, p_only_rarity);
  if v_item is null then
    return null;
  end if;
  return public.grant_item_copy(p_user, v_item, p_source, p_date);
end;
$$;

-- 4d. apply_streak_freezes (NEW, internal): the automatic Streak Freeze.
--     If yesterday was missed, find the last completed day before it and count
--     the missed days in between. If the user's UNLOCKED freeze copies can
--     cover all of them together, use them (least rare and oldest first) and
--     mark those days as saved in streak_restores (kind 'freeze').
--     Monthly manual restores are not touched. Locked copies are never used.
--     If the freezes are not enough for the whole gap, nothing is used.
create or replace function public.apply_streak_freezes(p_user uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_today  date := public.daily_today();
  v_yday   date := public.daily_today() - 1;
  v_last   date;
  v_missed integer;
  v_total  integer := 0;
  v_ids    bigint[] := '{}';
  c        record;
begin
  if public.daily_day_done(p_user, v_yday) then
    return 0;
  end if;
  if not exists (select 1 from public.item_effect_types where key = 'streak_freeze' and enabled) then
    return 0;
  end if;

  -- One run per user at a time, so two open tabs can't use the same freeze twice.
  perform pg_advisory_xact_lock(hashtext('streak_freeze:' || p_user::text));
  if public.daily_day_done(p_user, v_yday) then
    return 0;
  end if;

  select max(d) into v_last from (
    select question_date as d from public.daily_answers
     where user_id = p_user and not is_archive and question_date < v_yday
    union all
    select restored_date from public.streak_restores
     where user_id = p_user and restored_date < v_yday
  ) days;
  if v_last is null then
    return 0;   -- no streak to protect
  end if;
  v_missed := v_yday - v_last;   -- days from v_last + 1 up to yesterday

  for c in
    select i.id, coalesce(i.power, 1) as power
    from public.user_inventory i
    join public.reward_items r on r.id = i.item_id
    join public.reward_rarity_weights w on w.rarity = r.rarity
    where i.user_id = p_user and i.effect_key = 'streak_freeze'
      and coalesce(i.uses_left, 0) > 0 and not i.locked
    order by w.sort_order, i.obtained_at, i.id
  loop
    v_ids := v_ids || c.id;
    v_total := v_total + c.power;
    exit when v_total >= v_missed;
  end loop;

  if v_total < v_missed then
    return 0;
  end if;

  update public.user_inventory set uses_left = 0 where id = any (v_ids);
  insert into public.streak_restores (user_id, restored_date, used_on, kind)
  select p_user, v_last + g, v_today, 'freeze'
  from generate_series(1, v_missed) g
  on conflict (user_id, restored_date) do nothing;

  return v_missed;
end;
$$;

-- 4e. daily_sync_streak (CHANGED): first apply Streak Freezes, then the same
--     calculation as before.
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
  perform public.apply_streak_freezes(p_user);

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

-- 4f. grant_milestones (NEW, internal): give milestone rewards that are due.
--     Each reward is first written to user_milestones with a "claim key"; the
--     primary key makes sure the same reward is never given twice.
--       streak_every   key = streak start date + step (a new streak earns again)
--       correct_every  key = step number (5, 10, 15 correct answers ...)
--       completed_at / streak_reached  key = 'once'
--     Returns the copies given this time (for the reward reveal).
create or replace function public.grant_milestones(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r         public.user_streaks;
  v_start   date;
  v_correct integer;
  v_done    integer;
  v_keys    text[];
  v_key     text;
  v_new     jsonb := '[]'::jsonb;
  v_copy    jsonb;
  m         record;
  k         integer;
begin
  select * into r from public.user_streaks where user_id = p_user;
  v_start := case when coalesce(r.current_streak, 0) > 0
                  then r.last_completed_date - (r.current_streak - 1) end;
  select count(*) filter (where is_correct), count(*) into v_correct, v_done
  from public.daily_answers where user_id = p_user;

  for m in
    select ms.* from public.milestones ms
    join public.reward_items i on i.id = ms.item_id
    where ms.active and i.active
    order by ms.sort_order, ms.id
  loop
    v_keys := '{}';
    if m.kind = 'streak_every' and v_start is not null then
      for k in 1 .. (coalesce(r.current_streak, 0) / m.value) loop
        v_keys := v_keys || ('run:' || v_start || ':' || k);
      end loop;
    elsif m.kind = 'correct_every' then
      for k in 1 .. (v_correct / m.value) loop
        v_keys := v_keys || ('k:' || k);
      end loop;
    elsif m.kind = 'completed_at' and v_done >= m.value then
      v_keys := array['once'];
    elsif m.kind = 'streak_reached' and coalesce(r.longest_streak, 0) >= m.value then
      v_keys := array['once'];
    end if;

    foreach v_key in array v_keys loop
      insert into public.user_milestones (user_id, milestone_id, claim_key)
      values (p_user, m.id, v_key)
      on conflict do nothing;
      if found then
        v_copy := public.grant_item_copy(p_user, m.item_id, 'milestone', public.daily_today());
        if v_copy is not null then v_new := v_new || v_copy; end if;
      end if;
    end loop;
  end loop;

  return v_new;
end;
$$;

-- 4g. daily_progress (CHANGED): same as before, plus milestone rewards and the
--     equipped avatar frame.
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
  v_items jsonb;
  v_can   boolean;
begin
  select * into s from public.progression_settings limit 1;
  r := public.daily_sync_streak(p_user);
  v_items := public.grant_milestones(p_user);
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
    'new_titles', v_new,
    'milestone_items', v_items,
    'equipped_frame', (select jsonb_build_object(
                         'inventory_id', i.id, 'item_id', r2.id, 'rarity', r2.rarity,
                         'name_en', r2.name_en, 'name_az', r2.name_az,
                         'icon', r2.icon, 'image_path', r2.image_path)
                       from public.profiles p
                       join public.user_inventory i on i.id = p.equipped_frame_id and i.user_id = p_user
                       join public.reward_items r2 on r2.id = i.item_id
                       join public.item_effect_types t on t.key = i.effect_key and t.enabled
                       where p.id = p_user and i.effect_key = 'avatar_frame')
  );
end;
$$;

-- 4h. daily_question_payload (CHANGED): same as before, plus "hint_removed":
--     the two answer positions a hint removed (null if no hint was used).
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
    ) end,
    'hint_removed', (select to_jsonb(h.removed) from public.daily_hints h
                     where h.user_id = p_user and h.question_date = d.question_date)
  )
  from public.daily_questions d
  join public.questions q on q.id = d.question_id
  left join public.daily_answers a on a.question_date = d.question_date and a.user_id = p_user
  where d.question_date = p_date;
$$;

-- 4i. use_qotd_hint (NEW, callable by players): remove two wrong answers.
--     Works on today's question and on archive questions, before answering,
--     once per question. The server picks the two wrong answers, so the
--     correct answer never leaves the database.
--     p_inventory_id picks a specific copy; null = the least rare unlocked one.
create or replace function public.use_qotd_hint(p_date date, p_inventory_id bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user    uuid := auth.uid();
  v_today   date := public.daily_today();
  v_q       public.questions;
  v_copy    bigint;
  v_removed smallint[];
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.item_effect_types where key = 'qotd_hint' and enabled) then
    raise exception 'effect_disabled' using errcode = 'P0001';
  end if;
  if p_date is null or p_date > v_today
     or p_date < (select archive_start from public.progression_settings limit 1) then
    raise exception 'invalid_date' using errcode = 'P0001';
  end if;

  select q.* into v_q
  from public.daily_questions d join public.questions q on q.id = d.question_id
  where d.question_date = p_date;
  if v_q.id is null then
    raise exception 'no_questions' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.daily_answers where user_id = v_user and question_date = p_date) then
    raise exception 'already_answered' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.daily_hints where user_id = v_user and question_date = p_date) then
    raise exception 'hint_already_used' using errcode = 'P0001';
  end if;
  if array_length(v_q.choices_en, 1) < 3 then
    raise exception 'hint_not_possible' using errcode = 'P0001';
  end if;

  select i.id into v_copy
  from public.user_inventory i
  join public.reward_items r on r.id = i.item_id
  join public.reward_rarity_weights w on w.rarity = r.rarity
  where i.user_id = v_user and i.effect_key = 'qotd_hint'
    and coalesce(i.uses_left, 0) > 0 and not i.locked
    and (p_inventory_id is null or i.id = p_inventory_id)
  order by w.sort_order, i.obtained_at, i.id
  limit 1
  for update of i;
  if v_copy is null then
    raise exception 'no_hint_available' using errcode = 'P0001';
  end if;

  select array_agg(x order by x) into v_removed
  from (select g::smallint as x
        from generate_series(0, array_length(v_q.choices_en, 1) - 1) g
        where g <> v_q.correct_index
        order by random()
        limit 2) wrong;

  begin
    insert into public.daily_hints (user_id, question_date, removed, inventory_id)
    values (v_user, p_date, v_removed, v_copy);
  exception when unique_violation then
    raise exception 'hint_already_used' using errcode = 'P0001';
  end;
  update public.user_inventory set uses_left = uses_left - 1 where id = v_copy;

  return jsonb_build_object('date', p_date, 'removed', to_jsonb(v_removed), 'inventory_id', v_copy,
    'uses_left', (select uses_left from public.user_inventory where id = v_copy));
end;
$$;

-- 4j. set_item_lock (NEW, callable by players): lock or unlock one of your
--     own charged copies. A locked copy is never used automatically.
create or replace function public.set_item_lock(p_inventory_id bigint, p_locked boolean)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  update public.user_inventory set locked = coalesce(p_locked, false)
   where id = p_inventory_id and user_id = v_user and effect_key is not null;
  if not found then
    raise exception 'item_not_found' using errcode = 'P0001';
  end if;
  return jsonb_build_object('inventory_id', p_inventory_id, 'locked', coalesce(p_locked, false));
end;
$$;

-- 4k. equip_frame (NEW, callable by players): wear one of your own frame
--     copies, or take it off with null.
create or replace function public.equip_frame(p_inventory_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;
  if p_inventory_id is not null then
    if not exists (select 1 from public.item_effect_types where key = 'avatar_frame' and enabled) then
      raise exception 'effect_disabled' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.user_inventory
                   where id = p_inventory_id and user_id = v_user and effect_key = 'avatar_frame') then
      raise exception 'item_not_found' using errcode = 'P0001';
    end if;
  end if;
  update public.profiles set equipped_frame_id = p_inventory_id where id = v_user;
  return public.daily_progress(v_user) -> 'equipped_frame';
end;
$$;

-- 4l. Who may call what. CREATE OR REPLACE keeps the old permissions of the
--     changed functions; new functions start open, so they are closed here.
revoke all on function public.grant_item_copy(uuid, integer, text, date) from public, anon, authenticated;
revoke all on function public.apply_streak_freezes(uuid)                 from public, anon, authenticated;
revoke all on function public.grant_milestones(uuid)                     from public, anon, authenticated;
revoke all on function public.daily_roll_item(text, text)                from public, anon, authenticated;
revoke all on function public.daily_grant_item(uuid, date, text, text, text) from public, anon, authenticated;
revoke all on function public.daily_sync_streak(uuid)                    from public, anon, authenticated;
revoke all on function public.daily_progress(uuid)                       from public, anon, authenticated;
revoke all on function public.daily_question_payload(uuid, date)         from public, anon, authenticated;
revoke all on function public.use_qotd_hint(date, bigint)                from public, anon, authenticated;
revoke all on function public.set_item_lock(bigint, boolean)             from public, anon, authenticated;
revoke all on function public.equip_frame(bigint)                        from public, anon, authenticated;
grant execute on function public.use_qotd_hint(date, bigint)    to authenticated;
grant execute on function public.set_item_lock(bigint, boolean) to authenticated;
grant execute on function public.equip_frame(bigint)            to authenticated;

-- ---------------------------------------------------------------------
-- 5. Seed data (safe to run again: existing rows are not overwritten,
--    except where noted)
-- ---------------------------------------------------------------------

-- 5a. Rarity chances (out of 1000): 49.5 / 27 / 14 / 6 / 2.5 / 1 %.
--     Only set on the first run (while mythic does not exist yet), so later
--     changes made in the admin page are kept if this script runs again.
do $$
begin
  if not exists (select 1 from public.reward_rarity_weights where rarity = 'mythic') then
    update public.reward_rarity_weights set weight = case rarity
      when 'common' then 495 when 'uncommon' then 270 when 'rare' then 140
      when 'epic' then 60 when 'legendary' then 25 else weight end;
    insert into public.reward_rarity_weights (rarity, weight, sort_order) values ('mythic', 10, 6);
  end if;
end $$;

-- 5b. Four existing items move rarity (only if they still have the old one).
update public.reward_items set rarity = 'uncommon' where slug = 'spam-filter'     and rarity = 'common';
update public.reward_items set rarity = 'rare'     where slug = 'vpn-tunnel'      and rarity = 'uncommon';
update public.reward_items set rarity = 'rare'     where slug = 'packet-sniffer'  and rarity = 'uncommon';
update public.reward_items set rarity = 'epic'     where slug = 'encrypted-drive' and rarity = 'rare';

-- 5c. Lessons for the 20 existing items (only where no lesson is set yet).
update public.reward_items r set lesson_en = l.en, lesson_az = l.az
from (values
  ('sticky-note-password', 'Passwords on sticky notes are a classic real-world leak: anyone walking past the desk can read them.',
   'Stikerə yazılmış parollar real həyatda ən çox rast gəlinən sızmalardandır: masanın yanından keçən hər kəs onları oxuya bilər.'),
  ('ethernet-cable', 'A wired connection is harder to eavesdrop on than Wi-Fi, because an attacker needs physical access.',
   'Kabelli bağlantını dinləmək Wi-Fi-dan çətindir, çünki hücumçuya fiziki giriş lazımdır.'),
  ('coffee-mug', 'Never leave your computer unlocked while you grab a coffee: press Win+L (Ctrl+Cmd+Q on a Mac) first.',
   'Qəhvə almağa gedəndə kompüterinizi kilidsiz qoymayın: əvvəlcə Win+L (Mac-da Ctrl+Cmd+Q) basın.'),
  ('usb-stick', 'Never plug in a USB stick you found: attackers drop infected sticks on purpose and wait for someone curious.',
   'Tapdığınız USB yaddaşı heç vaxt kompüterə taxmayın: hücumçular yoluxmuş yaddaşları qəsdən atıb maraqlanan birini gözləyirlər.'),
  ('log-file', 'Logs are a defender''s memory: without them, you can''t tell what happened during an attack.',
   'Loglar müdafiəçinin yaddaşıdır: onlar olmadan hücum zamanı nə baş verdiyini bilmək mümkün deyil.'),
  ('ping-packet', 'Ping checks whether a host is reachable. Many firewalls block it so attackers can''t easily map a network.',
   'Ping hostun əlçatan olub-olmadığını yoxlayır. Bir çox faervol onu bloklayır ki, hücumçular şəbəkənin xəritəsini asanlıqla çıxara bilməsin.'),
  ('spam-filter', 'Spam filters stop most phishing, but not all of it. Always check the sender and the links yourself.',
   'Spam filtrləri fişinqin çoxunu dayandırır, amma hamısını yox. Göndəricini və keçidləri həmişə özünüz yoxlayın.'),
  ('rubber-duck', 'Explaining your code out loud, even to a toy duck, often reveals the bug.',
   'Kodunuzu ucadan izah etmək, hətta oyuncaq ördəyə belə, çox vaxt xətanı üzə çıxarır.'),
  ('password-manager', 'A password manager lets you use a long, unique password everywhere while remembering only one.',
   'Parol meneceri yalnız bir parolu yadda saxlamaqla hər yerdə uzun və təkrarsız parollar istifadə etməyə imkan verir.'),
  ('firewall-rule', 'Good firewalls block everything by default and only allow the traffic that is really needed.',
   'Yaxşı faervol defolt olaraq hər şeyi bloklayır və yalnız həqiqətən lazım olan trafikə icazə verir.'),
  ('vpn-tunnel', 'A VPN encrypts your traffic on untrusted networks, but it doesn''t make you anonymous or stop phishing.',
   'VPN etibarsız şəbəkələrdə trafikinizi şifrələyir, amma sizi anonim etmir və fişinqdən qorumur.'),
  ('security-patch', 'Most successful attacks use known holes that already have a fix. Install updates quickly.',
   'Uğurlu hücumların çoxu artıq düzəlişi olan məlum boşluqlardan istifadə edir. Yeniləmələri tez quraşdırın.'),
  ('packet-sniffer', 'Tools like Wireshark show every packet on a network. That is why unencrypted traffic is never safe.',
   'Wireshark kimi alətlər şəbəkədəki hər paketi göstərir. Elə buna görə şifrələnməmiş trafik heç vaxt təhlükəsiz deyil.'),
  ('hardware-security-key', 'A hardware key only works on the real website, so it stops phishing even if you are tricked.',
   'Aparat açarı yalnız əsl saytda işləyir, ona görə aldadılsanız belə, fişinqin qarşısını alır.'),
  ('honeypot', 'A fake system that lures attackers, so defenders can watch and learn their methods.',
   'Hücumçuları cəlb edən saxta sistemdir ki, müdafiəçilər onların üsullarını izləyib öyrənə bilsin.'),
  ('sandbox', 'A sandbox runs suspicious files in isolation, so malware can be studied without harming real systems.',
   'Sandbox şübhəli faylları təcrid olunmuş mühitdə işlədir ki, zərərli proqram real sistemlərə zərər vermədən öyrənilsin.'),
  ('encrypted-drive', 'Full-disk encryption means a stolen laptop reveals nothing without the key.',
   'Diskin tam şifrələnməsi o deməkdir ki, oğurlanmış noutbuk açar olmadan heç nə açıqlamır.'),
  ('zero-day-report', 'A zero-day is a hole the vendor doesn''t know about yet, so on day zero there is no patch.',
   'Sıfırıncı gün istehsalçının hələ xəbəri olmayan boşluqdur, ona görə ilk gün heç bir yama mövcud olmur.'),
  ('bug-bounty-trophy', 'Bug bounty programs pay ethical hackers to report holes instead of exploiting them.',
   'Bug bounty proqramları etik hakerlərə boşluqlardan istifadə etmək əvəzinə onlar barədə məlumat verdiklərinə görə ödəniş edir.'),
  ('golden-root-shell', 'Root can do anything on a system. That is why everyday work should never run as root.',
   'Root sistemdə hər şeyi edə bilər. Elə buna görə gündəlik iş heç vaxt root kimi aparılmamalıdır.')
) as l(slug, en, az)
where r.slug = l.slug and r.lesson_en = '';

-- 5d. 17 new collectible items + 8 useful items. Existing slugs are skipped.
insert into public.reward_items (slug, name_en, name_az, type, rarity, icon, lesson_en, lesson_az) values
  ('floppy-disk', 'Floppy Disk', 'Disket', 'collectible', 'common', '🗂️',
   'A floppy held just 1.44 MB. One phone photo would not fit today, yet the save icon still looks like one.',
   'Disketə cəmi 1,44 MB sığırdı. Bu gün bir telefon şəkli belə ona sığmaz, amma "Yadda saxla" ikonu hələ də disket formasındadır.'),
  ('mechanical-keyboard', 'Mechanical Keyboard', 'Mexaniki klaviatura', 'collectible', 'common', '⌨️',
   'Keyloggers secretly record every key you press. Watch for strange devices between your keyboard and computer.',
   'Keylogger-lər basdığınız hər düyməni gizlicə qeydə alır. Klaviatura ilə kompüter arasında qəribə cihazlara diqqət edin.'),
  ('helpdesk-headset', 'Helpdesk Headset', 'Dəstək xidməti qulaqlığı', 'collectible', 'common', '🎧',
   'Real IT support will never ask for your password. A caller who does is a social engineer.',
   'Əsl İT dəstəyi heç vaxt parolunuzu soruşmaz. Bunu soruşan zəng edən şəxs sosial mühəndisdir.'),
  ('2fa-code', '2FA Code', '2FA kodu', 'collectible', 'uncommon', '🔢',
   'A one-time code adds a second lock. Never read it out to anyone who calls you.',
   'Birdəfəlik kod ikinci kilid əlavə edir. Onu sizə zəng edən heç kimə deməyin.'),
  ('wifi-router', 'Wi-Fi Router', 'Wi-Fi router', 'collectible', 'uncommon', '📡',
   'Change the default router password and keep its firmware updated: default logins are public knowledge.',
   'Routerin defolt parolunu dəyişin və proqram təminatını yeniləyin: defolt giriş məlumatları hamıya məlumdur.'),
  ('linux-live-usb', 'Linux Live USB', 'Linux Live USB', 'collectible', 'uncommon', '🐧',
   'A live USB starts a clean system without touching the hard drive, which is handy for rescue work.',
   'Live USB sərt diskə toxunmadan təmiz sistem başladır, bu da bərpa işləri üçün əlverişlidir.'),
  ('backup-drive', 'Backup Drive', 'Ehtiyat nüsxə diski', 'collectible', 'uncommon', '🗄️',
   'Follow 3-2-1: three copies of your data, on two kinds of media, with one kept offline or offsite.',
   '3-2-1 qaydasına əməl edin: məlumatın üç nüsxəsi, iki fərqli daşıyıcıda, biri isə oflayn və ya başqa yerdə.'),
  ('home-lab-server', 'Home Lab Server', 'Ev laboratoriyası serveri', 'collectible', 'rare', '🖥️',
   'Practising in your own lab is the legal way to learn attacks. Never test systems you don''t own.',
   'Hücumları öyrənməyin qanuni yolu öz laboratoriyanızda məşq etməkdir. Sizə məxsus olmayan sistemlərdə heç vaxt test aparmayın.'),
  ('ids-sensor', 'IDS Sensor', 'IDS sensoru', 'collectible', 'rare', '🚨',
   'An intrusion detection system watches traffic for known attack patterns and raises the alarm.',
   'Müdaxilə aşkarlama sistemi (IDS) trafikdə məlum hücum nümunələrini izləyir və həyəcan siqnalı verir.'),
  ('soc-dashboard', 'SOC Dashboard', 'SOC paneli', 'collectible', 'epic', '🛰️',
   'A Security Operations Centre watches alerts around the clock and responds to incidents.',
   'Təhlükəsizlik Əməliyyatları Mərkəzi (SOC) xəbərdarlıqları gecə-gündüz izləyir və insidentlərə reaksiya verir.'),
  ('quarantined-malware-sample', 'Quarantined Malware Sample', 'Karantindəki zərərli nümunə', 'collectible', 'epic', '🧬',
   'Analysts keep malware samples in isolated labs to write detection rules without spreading them.',
   'Analitiklər zərərli proqram nümunələrini yaymadan aşkarlama qaydaları yazmaq üçün təcrid olunmuş laboratoriyalarda saxlayırlar.'),
  ('zero-trust-shield', 'Zero Trust Shield', 'Sıfır etibar qalxanı', 'collectible', 'legendary', '🛡️',
   'Zero Trust means "never trust, always verify": every request is checked, even inside the network.',
   'Sıfır etibar "heç vaxt etibar etmə, həmişə yoxla" deməkdir: hər sorğu, hətta şəbəkənin içində belə, yoxlanılır.'),
  ('root-ca-certificate', 'Root CA Certificate', 'Kök sertifikat (Root CA)', 'collectible', 'legendary', '🏛️',
   'Root certificate authorities anchor HTTPS: your browser trusts a site because a trusted CA vouched for it.',
   'Kök sertifikat mərkəzləri HTTPS-in təməlidir: brauzeriniz sayta etibarlı CA ona zəmanət verdiyi üçün etibar edir.'),
  ('quantum-safe-key', 'Quantum-Safe Key', 'Kvanta davamlı açar', 'collectible', 'legendary', '⚛️',
   'Future quantum computers could break today''s public-key crypto, so new quantum-safe algorithms are being rolled out.',
   'Gələcəyin kvant kompüterləri bugünkü açıq açarlı kriptoqrafiyanı sındıra bilər, ona görə yeni kvanta davamlı alqoritmlər tətbiq olunur.'),
  ('first-bug-1947', 'The First Bug (1947)', 'İlk "baq" (1947)', 'collectible', 'mythic', '🪲',
   'In 1947, engineers found a real moth stuck in the Harvard Mark II computer and taped it into the logbook.',
   '1947-ci ildə mühəndislər Harvard Mark II kompüterinin içində ilişib qalmış əsl güvə tapıb onu jurnala yapışdırdılar.'),
  ('ransomware-kill-switch', 'Ransomware Kill Switch', 'Fidyə proqramının söndürmə açarı', 'collectible', 'mythic', '🛑',
   'In 2017, registering one strange domain name stopped the WannaCry ransomware from spreading worldwide.',
   '2017-ci ildə qəribə bir domen adının qeydiyyatı WannaCry fidyə proqramının bütün dünyada yayılmasını dayandırdı.'),
  ('enigma-rotor', 'Enigma Rotor', 'Enigma rotoru', 'collectible', 'mythic', '⚙️',
   'Breaking the WWII Enigma cipher helped shape modern computing, and showed that a secret design is not enough.',
   'İkinci Dünya müharibəsində Enigma şifrəsinin sındırılması müasir hesablamanın formalaşmasına kömək etdi və göstərdi ki, gizli dizayn kifayət deyil.'),
  -- Useful items: their effect is built in (see 5f).
  ('streak-freeze', 'Streak Freeze', 'Seriya dondurucu', 'useful', 'rare', '🧊',
   'Saves your streak automatically if you miss a day. Lock it to keep it for later.',
   'Bir gün buraxsanız, seriyanızı avtomatik qoruyur. Sonraya saxlamaq üçün onu kilidləyin.'),
  ('qotd-hint', 'QotD Hint', 'Günün sualı ipucu', 'useful', 'uncommon', '💡',
   'Removes two wrong answers from a Question of the Day.',
   'Günün sualında iki yanlış cavabı silir.'),
  ('steel-frame', 'Steel Frame', 'Polad çərçivə', 'useful', 'common', '🖼️',
   'A grey ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün boz halqa. Onu inventarınızdan taxın.'),
  ('circuit-frame', 'Circuit Frame', 'Sxem çərçivəsi', 'useful', 'uncommon', '🖼️',
   'A green ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün yaşıl halqa. Onu inventarınızdan taxın.'),
  ('cobalt-frame', 'Cobalt Frame', 'Kobalt çərçivə', 'useful', 'rare', '🖼️',
   'A blue ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün mavi halqa. Onu inventarınızdan taxın.'),
  ('neon-frame', 'Neon Frame', 'Neon çərçivə', 'useful', 'epic', '🖼️',
   'A purple ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün bənövşəyi halqa. Onu inventarınızdan taxın.'),
  ('golden-frame', 'Golden Frame', 'Qızıl çərçivə', 'useful', 'legendary', '🖼️',
   'An orange-gold ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün narıncı-qızılı halqa. Onu inventarınızdan taxın.'),
  ('crimson-frame', 'Crimson Frame', 'Al-qırmızı çərçivə', 'useful', 'mythic', '🖼️',
   'A glowing red ring for your avatar. Equip it from your inventory.',
   'Avatarınız üçün parlayan qırmızı halqa. Onu inventarınızdan taxın.')
on conflict (slug) do nothing;

-- 5e. The effects catalog.
insert into public.item_effect_types (key, name_en, name_az, description_en, description_az, kind, power_unit, sort_order) values
  ('streak_freeze', 'Streak Freeze', 'Seriya dondurucu',
   'Used automatically to save your streak when you miss days. Power = days it can cover.',
   'Gün buraxdıqda seriyanızı qorumaq üçün avtomatik istifadə olunur. Güc = örtə biləcəyi gün sayı.',
   'consumable', 'amount', 1),
  ('qotd_hint', 'QotD Hint', 'Günün sualı ipucu',
   'Removes two wrong answers from a Question of the Day. Power = number of uses.',
   'Günün sualında iki yanlış cavabı silir. Güc = istifadə sayı.',
   'consumable', 'uses', 2),
  ('avatar_frame', 'Avatar frame', 'Avatar çərçivəsi',
   'A ring around your avatar in the item''s rarity colour. Never used up.',
   'Avatarınızın ətrafında əşyanın nadirlik rəngində halqa. Heç vaxt tükənmir.',
   'equippable', 'none', 3)
on conflict (key) do nothing;

-- 5f. Effects on items.
--     Useful items: built in and always on.
--     Collectibles: the 10 suggested attachments, SWITCHED OFF at the start.
insert into public.item_effects (item_id, effect_key, built_in, active)
select i.id, e.effect_key, e.built_in, e.built_in
from (values
  ('streak-freeze', 'streak_freeze', true), ('qotd-hint', 'qotd_hint', true),
  ('steel-frame', 'avatar_frame', true), ('circuit-frame', 'avatar_frame', true),
  ('cobalt-frame', 'avatar_frame', true), ('neon-frame', 'avatar_frame', true),
  ('golden-frame', 'avatar_frame', true), ('crimson-frame', 'avatar_frame', true),
  ('coffee-mug', 'streak_freeze', false), ('backup-drive', 'streak_freeze', false),
  ('encrypted-drive', 'streak_freeze', false),
  ('rubber-duck', 'qotd_hint', false), ('packet-sniffer', 'qotd_hint', false),
  ('zero-day-report', 'qotd_hint', false),
  ('firewall-rule', 'avatar_frame', false), ('bug-bounty-trophy', 'avatar_frame', false),
  ('zero-trust-shield', 'avatar_frame', false), ('first-bug-1947', 'avatar_frame', false)
) as e(slug, effect_key, built_in)
join public.reward_items i on i.slug = e.slug
on conflict (item_id) do nothing;

-- 5g. Effect strength per rarity.
--     Freeze: days it can cover. Hint: number of uses. Frames have no power.
insert into public.effect_strength (effect_key, rarity, power) values
  ('streak_freeze', 'common', 1), ('streak_freeze', 'uncommon', 1), ('streak_freeze', 'rare', 1),
  ('streak_freeze', 'epic', 2), ('streak_freeze', 'legendary', 2), ('streak_freeze', 'mythic', 3),
  ('qotd_hint', 'common', 1), ('qotd_hint', 'uncommon', 1), ('qotd_hint', 'rare', 2),
  ('qotd_hint', 'epic', 2), ('qotd_hint', 'legendary', 3), ('qotd_hint', 'mythic', 3)
on conflict (effect_key, rarity) do nothing;

-- 5h. Milestones (no limit on how many copies a user can hold).
insert into public.milestones (kind, value, item_id, sort_order)
select m.kind, m.value, i.id, m.sort_order
from (values
  ('streak_every', 7, 'streak-freeze', 1),
  ('correct_every', 5, 'qotd-hint', 2),
  ('completed_at', 10, 'cobalt-frame', 3),
  ('streak_reached', 14, 'neon-frame', 4),
  ('streak_reached', 30, 'golden-frame', 5)
) as m(kind, value, slug, sort_order)
join public.reward_items i on i.slug = m.slug
on conflict (kind, value, item_id) do nothing;

commit;

-- =====================================================================
--  Verification (run separately after the script above). Every row
--  should say "true".
-- =====================================================================
-- select 'mythic rarity exists' as check_name, exists (select 1 from public.reward_rarity_weights where rarity = 'mythic') as ok
-- union all select 'chances add up to 1000', (select sum(weight) from public.reward_rarity_weights) = 1000
-- union all select '45 items (20 old + 17 new + 8 useful)', (select count(*) from public.reward_items) >= 45
-- union all select 'every item has a lesson', not exists (select 1 from public.reward_items where lesson_en = '' or lesson_az = '')
-- union all select '3 effect types', (select count(*) from public.item_effect_types) >= 3
-- union all select '8 built-in effects on', (select count(*) from public.item_effects where built_in and active) = 8
-- union all select '10 attached effects start off', (select count(*) from public.item_effects where not built_in and not active) >= 10
-- union all select '5 milestones', (select count(*) from public.milestones) >= 5
-- union all select 'picture bucket exists', exists (select 1 from storage.buckets where id = 'item-images' and file_size_limit = 204800)
-- union all select 'players cannot call grant_item_copy', not has_function_privilege('authenticated', 'public.grant_item_copy(uuid, integer, text, date)', 'execute')
-- union all select 'players can use hints', has_function_privilege('authenticated', 'public.use_qotd_hint(date, bigint)', 'execute')
-- union all select 'players cannot set their frame directly', not has_column_privilege('authenticated', 'public.profiles', 'equipped_frame_id', 'update')
-- union all select 'new tables have RLS', (select bool_and(relrowsecurity) from pg_class where oid in
--   ('public.item_effect_types'::regclass, 'public.item_effects'::regclass, 'public.effect_strength'::regclass,
--    'public.milestones'::regclass, 'public.user_milestones'::regclass, 'public.daily_hints'::regclass));
