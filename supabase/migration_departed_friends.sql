-- "탈퇴한 사용자입니다" in the friend list, 2026-12-26. Run once in the Supabase
-- SQL Editor after every earlier migration. Safe to run again.

-- Friends who deleted their account. Everything about them is gone by then, so
-- a row says only that owner_id had a friend who left, and when: no id, name
-- or photo of the person is kept.
create table if not exists departed_friends (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  left_at date not null default current_date
);
create index if not exists departed_friends_owner on departed_friends (owner_id);

alter table departed_friends enable row level security;

drop policy if exists "owners read departed friends" on departed_friends;
create policy "owners read departed friends" on departed_friends
  for select using (auth.uid() = owner_id);
drop policy if exists "owners clear departed friends" on departed_friends;
create policy "owners clear departed friends" on departed_friends
  for delete using (auth.uid() = owner_id);
-- Rows are written only by the trigger below.
revoke all on departed_friends from anon, authenticated;
grant select, delete on departed_friends to authenticated;

-- Runs before the friendships cascade away, whether the account went through
-- the delete-account function or the app deleted the profile itself.
create or replace function note_departed_friend()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  v_friend uuid;
begin
  for v_friend in
    select distinct case when f.requester_id = old.id then f.addressee_id else f.requester_id end
    from friendships f
    where f.status = 'accepted' and old.id in (f.requester_id, f.addressee_id)
  loop
    begin
      insert into departed_friends (owner_id) values (v_friend);
    exception when foreign_key_violation then
      null; -- that friend is leaving at the same moment; never stop the deletion
    end;
  end loop;
  return old;
end;
$$;
revoke all on function note_departed_friend() from public, anon, authenticated;

drop trigger if exists profiles_note_departed_friend on profiles;
create trigger profiles_note_departed_friend
  before delete on profiles
  for each row execute function note_departed_friend();
