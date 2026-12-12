-- =====================================================================
--  SyntaxSec — Task 1: security hardening (database part)
--  Paste this whole file into Supabase Dashboard → SQL Editor → Run.
--  Run it AFTER supabase-setup.sql, sql/phase1_account_basics.sql and
--  sql/phase2_daily_progression.sql. It is safe to run more than once.
--
--  What it does:
--    1. Deletes three old, unused tables (articles, comments, reactions).
--    2. Removes table permissions the browser never needs.
--    3. Adds rate limiting for blog comments and reactions.
--    4. Stops the browser from calling trigger-only functions directly.
--
--  Nothing else is changed. Login, profiles, progress, Question of the Day,
--  streaks, titles, inventory and the admin panel keep working as before.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. Old tables
-- !!! WARNING: THIS DELETES THE TABLES public.reactions, public.comments
-- !!! AND public.articles. THEY HAD 0 ROWS WHEN THIS WAS WRITTEN AND NO
-- !!! CODE ON THE SITE USES THEM (the blog uses blogs / blog_comments /
-- !!! blog_reactions). Their policies let ANYONE, even logged-out
-- !!! visitors, insert and update rows, so they were an open door.
-- reactions and comments point at articles, so they are dropped first.
-- ---------------------------------------------------------------------
drop table if exists public.reactions;
drop table if exists public.comments;
drop table if exists public.articles;

-- ---------------------------------------------------------------------
-- 2. Remove permissions nobody needs (defence in depth)
-- Row Level Security already blocks these actions. Taking the permission
-- away as well means a future policy mistake cannot open them again.
-- ---------------------------------------------------------------------

-- 2a. Logged-out visitors (anon) only ever READ topics, terms and blogs.
--     They lose every write permission on every table.
revoke insert, update, delete on all tables in schema public from anon;

-- 2b. Nobody using the website needs TRUNCATE (empty a whole table),
--     TRIGGER, REFERENCES or MAINTAIN. TRUNCATE is the dangerous one:
--     it is not checked by Row Level Security.
revoke truncate, trigger, references, maintain on all tables in schema public from anon, authenticated;

-- 2c. Blog comments cannot be edited (there is no update policy), so the
--     update permission is removed too.
revoke update on public.blog_comments from authenticated;

-- ---------------------------------------------------------------------
-- 3. Rate limiting for comments and reactions
-- ---------------------------------------------------------------------

-- 3a. A log of "who did what, when". Only the functions below use it.
--     RLS is on with NO policies and every permission is revoked, so the
--     browser can neither read nor change it.
create table if not exists public.rate_limit_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  action     text not null,
  created_at timestamptz not null default now()
);
create index if not exists rate_limit_events_lookup
  on public.rate_limit_events (user_id, action, created_at);
alter table public.rate_limit_events enable row level security;
revoke all on public.rate_limit_events from anon, authenticated;

-- 3b. check_rate_limit: counts the user's recent events for one action.
--     Over the limit → stop with the error "rate_limited".
--     Under the limit → record this event and carry on.
--     SECURITY DEFINER = it runs with the owner's rights, so it can use the
--     hidden table. The browser is NOT allowed to call it (see the revoke).
create or replace function public.check_rate_limit(p_action text, p_per_minute integer, p_per_day integer)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  -- Inserts made from the SQL Editor or by the server (no logged-in user)
  -- are not limited.
  if v_user is null then
    return;
  end if;

  -- Handle one request per user and action at a time, so many requests
  -- sent at the same moment cannot all slip under the limit together.
  perform pg_advisory_xact_lock(hashtext(v_user::text || ':' || p_action));

  -- Keep the table small: forget this user's events older than a day.
  delete from public.rate_limit_events
   where user_id = v_user and action = p_action
     and created_at < now() - interval '1 day';

  if p_per_minute is not null and (
       select count(*) from public.rate_limit_events
        where user_id = v_user and action = p_action
          and created_at > now() - interval '1 minute') >= p_per_minute then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  if p_per_day is not null and (
       select count(*) from public.rate_limit_events
        where user_id = v_user and action = p_action
          and created_at > now() - interval '1 day') >= p_per_day then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;

  insert into public.rate_limit_events (user_id, action) values (v_user, p_action);
end;
$$;
revoke execute on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;

-- 3c. Comments: at most 5 per minute and 50 per day per user.
create or replace function public.limit_blog_comments()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.check_rate_limit('blog_comment', 5, 50);
  return new;
end;
$$;
revoke execute on function public.limit_blog_comments() from public, anon, authenticated;

drop trigger if exists blog_comments_rate_limit on public.blog_comments;
create trigger blog_comments_rate_limit
  before insert on public.blog_comments
  for each row execute function public.limit_blog_comments();

-- 3d. Reactions: at most 20 per minute per user.
--     The site saves a reaction with an "upsert" (insert, or change the
--     existing one). Every upsert starts as an insert, so this trigger runs
--     once for every new or changed reaction.
create or replace function public.limit_blog_reactions()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform public.check_rate_limit('blog_reaction', 20, null);
  return new;
end;
$$;
revoke execute on function public.limit_blog_reactions() from public, anon, authenticated;

drop trigger if exists blog_reactions_rate_limit on public.blog_reactions;
create trigger blog_reactions_rate_limit
  before insert on public.blog_reactions
  for each row execute function public.limit_blog_reactions();

-- ---------------------------------------------------------------------
-- 4. Trigger-only functions
-- These run automatically as triggers (new sign-up, new comment). The
-- browser never needs to call them, so it loses the right to. They keep
-- working as triggers.
-- ---------------------------------------------------------------------
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.set_comment_author() from public, anon, authenticated;

commit;

-- =====================================================================
--  Verification (run separately after the script above). Every row
--  should say "true".
-- =====================================================================
-- select 'old tables gone' as check_name,
--        to_regclass('public.articles') is null and to_regclass('public.comments') is null
--        and to_regclass('public.reactions') is null as ok
-- union all
-- select 'anon cannot write terms', not has_table_privilege('anon', 'public.terms', 'insert')
-- union all
-- select 'nobody can truncate terms', not has_table_privilege('authenticated', 'public.terms', 'truncate')
-- union all
-- select 'rate_limit_events has RLS', (select relrowsecurity from pg_class where oid = 'public.rate_limit_events'::regclass)
-- union all
-- select 'browser cannot read rate_limit_events', not has_table_privilege('authenticated', 'public.rate_limit_events', 'select')
-- union all
-- select 'comment trigger exists', exists (select 1 from pg_trigger where tgname = 'blog_comments_rate_limit')
-- union all
-- select 'reaction trigger exists', exists (select 1 from pg_trigger where tgname = 'blog_reactions_rate_limit')
-- union all
-- select 'browser cannot call check_rate_limit', not has_function_privilege('authenticated', 'public.check_rate_limit(text, integer, integer)', 'execute');
