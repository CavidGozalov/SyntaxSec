-- =====================================================================
--  SyntaxSec — Task 8: Protocol Walkthroughs
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER the earlier files (phase1, phase2, T1, T3, T7).
--  It is safe to run more than once. Nothing is deleted.
--  To undo it: sql/T8_rollback.sql.
--
--  The idea in short:
--    * A walkthrough (DNS lookup, TCP handshake, …) is one row. Its lanes
--      (Client, Server, …) and steps (the packets and their fields) are
--      stored as JSON with English and Azerbaijani text inside.
--    * Admins add walkthroughs through the admin panel (JSON import).
--      Players can only read the published ones.
--    * Finishing a walkthrough is saved through one database function,
--      complete_walkthrough(slug). Players cannot write that table directly.
--    * A walkthrough can belong to a roadmap track, so it can count as a
--      roadmap step.
--
--  What it adds:
--    1. Tables     walkthroughs, user_walkthroughs
--    2. RLS        read published walkthroughs; admins write; own completions only
--    3. Functions  complete_walkthrough(slug), and a trigger that keeps
--                  walkthroughs.updated_at current
--    (No seed data: the 4 starter walkthroughs are in
--     data/samples/protocol-walkthroughs.json, imported in the admin panel.)
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------

-- One row per walkthrough.
--   lanes: [{ "id": "client", "en": "Client", "az": "Müştəri" }, …]   (2 to 4)
--   steps: [{ "from": "client", "to": "server", "label": "SYN", "fields": [ … ], … }, …]
create table if not exists public.walkthroughs (
  id          bigint generated always as identity primary key,
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title_en    text not null check (length(title_en) between 1 and 120),
  title_az    text not null check (length(title_az) between 1 and 120),
  summary_en  text not null default '' check (length(summary_en) <= 500),
  summary_az  text not null default '' check (length(summary_az) <= 500),
  icon        text not null default '📡' check (length(icon) <= 8),
  track       text check (track in ('digital-hygiene', 'web-security', 'network-defense')),
  lanes       jsonb not null check (jsonb_typeof(lanes) = 'array' and jsonb_array_length(lanes) between 2 and 4),
  steps       jsonb not null check (jsonb_typeof(steps) = 'array' and jsonb_array_length(steps) between 1 and 40),
  sort_order  integer not null default 0,
  published   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Keeps one walkthrough from growing huge (about 200 KB of JSON at most).
  constraint walkthroughs_size check (pg_column_size(steps) + pg_column_size(lanes) < 200000)
);
create index if not exists walkthroughs_track_idx on public.walkthroughs (track, sort_order);

-- Who finished which walkthrough. Written only by complete_walkthrough().
-- Deleting a walkthrough also deletes its completions (ON DELETE CASCADE).
create table if not exists public.user_walkthroughs (
  user_id        uuid   not null references auth.users(id) on delete cascade,
  walkthrough_id bigint not null references public.walkthroughs(id) on delete cascade,
  completed_at   timestamptz not null default now(),
  primary key (user_id, walkthrough_id)
);

-- ---------------------------------------------------------------------
-- 2. Row Level Security
-- ---------------------------------------------------------------------
alter table public.walkthroughs      enable row level security;
alter table public.user_walkthroughs enable row level security;

-- Take back Supabase's broad default rights, then give back only what is needed.
revoke all on public.walkthroughs      from anon, authenticated;
revoke all on public.user_walkthroughs from anon, authenticated;
grant select, insert, update, delete on public.walkthroughs to authenticated;  -- the policies below decide who
grant select on public.user_walkthroughs to authenticated;

-- Logged-in players see published walkthroughs; admins also see drafts.
drop policy if exists walkthroughs_read on public.walkthroughs;
create policy walkthroughs_read on public.walkthroughs
  for select to authenticated
  using (published or public.is_admin());

-- Only admins add, change or remove walkthroughs (checked in the database).
drop policy if exists walkthroughs_admin_write on public.walkthroughs;
create policy walkthroughs_admin_write on public.walkthroughs
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- Players read only their own completions. No write policy: the function writes.
drop policy if exists user_walkthroughs_select_own on public.user_walkthroughs;
create policy user_walkthroughs_select_own on public.user_walkthroughs
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. Functions
-- ---------------------------------------------------------------------

-- Keep updated_at current on every change.
create or replace function public.walkthroughs_touch()
returns trigger language plpgsql set search_path = public, pg_temp
as $$ begin new.updated_at := now(); return new; end $$;

drop trigger if exists walkthroughs_touch on public.walkthroughs;
create trigger walkthroughs_touch before update on public.walkthroughs
  for each row execute function public.walkthroughs_touch();

-- Mark a walkthrough as completed for the logged-in player.
-- Returns { completed: true, first_time: true/false, completed_at }.
create or replace function public.complete_walkthrough(p_slug text)
returns jsonb language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_uid  uuid := auth.uid();
  v_id   bigint;
  v_at   timestamptz;
  v_new  boolean := false;
begin
  if v_uid is null then raise exception 'not_logged_in' using errcode = '42501'; end if;

  select id into v_id from public.walkthroughs where slug = p_slug and published;
  if v_id is null then raise exception 'walkthrough_not_found' using errcode = 'P0001'; end if;

  insert into public.user_walkthroughs (user_id, walkthrough_id) values (v_uid, v_id)
  on conflict (user_id, walkthrough_id) do nothing
  returning completed_at into v_at;
  if v_at is not null then v_new := true;
  else select completed_at into v_at from public.user_walkthroughs where user_id = v_uid and walkthrough_id = v_id;
  end if;

  return jsonb_build_object('completed', true, 'first_time', v_new, 'completed_at', v_at);
end $$;

revoke all on function public.walkthroughs_touch()        from public, anon, authenticated;
revoke all on function public.complete_walkthrough(text)  from public, anon, authenticated;
grant execute on function public.complete_walkthrough(text) to authenticated;

commit;
