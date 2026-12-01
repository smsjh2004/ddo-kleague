-- Security fix: close two holes in the friend permissions.
--
-- 1. Any signed-in user could insert a friendships row already marked
--    'accepted' and then read the other person's diary logs.
-- 2. Every profile (including friend_code) was readable by every user.
--
-- HOW TO RUN: paste into the Supabase SQL Editor and Run. Safe to re-run.
-- Ship it together with the app build that uses find_profile_by_friend_code:
-- older builds cannot search by code or send requests after this runs.

begin;

-- Friendships: only the requester creates a row, always as 'pending'; only the
-- addressee turns it into 'accepted'; either side may delete it.
drop policy if exists "anon full access" on friendships;
drop policy if exists "individuals manage own friendships" on friendships;
drop policy if exists "participants read friendships" on friendships;
drop policy if exists "requester creates pending request" on friendships;
drop policy if exists "addressee accepts request" on friendships;
drop policy if exists "participants delete friendships" on friendships;

create policy "participants read friendships" on friendships
  for select using (auth.uid() = requester_id or auth.uid() = addressee_id);
create policy "requester creates pending request" on friendships
  for insert with check (auth.uid() = requester_id and status = 'pending');
create policy "addressee accepts request" on friendships
  for update using (auth.uid() = addressee_id and status = 'pending')
  with check (auth.uid() = addressee_id and status = 'accepted');
create policy "participants delete friendships" on friendships
  for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- A policy cannot compare old and new rows, so without this the addressee
-- could rewrite requester_id while accepting and "befriend" anyone.
revoke update on friendships from anon, authenticated;
grant update (status, updated_at) on friendships to authenticated;

-- Profiles: readable only by people already linked by a request or friendship.
-- (Your own row is covered by "individuals manage own profile".)
drop policy if exists "profiles are readable by any signed-in user" on profiles;
drop policy if exists "linked users read profiles" on profiles;
create policy "linked users read profiles" on profiles
  for select using (
    exists (
      select 1 from friendships f
      where (f.requester_id = auth.uid() and f.addressee_id = profiles.id)
         or (f.addressee_id = auth.uid() and f.requester_id = profiles.id)
    )
  );

-- Looking up a stranger works only by knowing their exact friend code.
create or replace function find_profile_by_friend_code(p_code text)
returns table (id uuid, nickname text, my_team text, avatar_url text, friend_code text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.nickname, p.my_team, p.avatar_url, p.friend_code
  from profiles p
  where auth.uid() is not null and p.friend_code = p_code
  limit 1;
$$;
revoke all on function find_profile_by_friend_code(text) from public, anon;
grant execute on function find_profile_by_friend_code(text) to authenticated;

commit;

-- Optional audit, run separately. Rows accepted the normal way have
-- updated_at later than created_at; rows inserted straight as 'accepted' by the
-- old hole usually do not (an attacker could have faked the timestamps).
--   select * from friendships where status = 'accepted' and updated_at <= created_at;
