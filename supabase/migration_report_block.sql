-- Report and block, 2026-12-20. Run once in the Supabase SQL Editor after
-- every earlier migration. Safe to run again.
--
-- Adds blocks and reports, the block_user and report_user functions, and
-- makes friend requests and friend-code search respect a block.

-- Blocking. A row means blocker_id never wants to see blocked_id again:
-- block_user also ends any friendship or request between them, and neither
-- side can send a new request or find the other by friend code.
-- blocked_nickname is kept so the block list still has a name once the
-- profile is no longer visible.
create table if not exists blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  blocked_nickname text not null default '' check (length(blocked_nickname) <= 40),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table blocks enable row level security;

drop policy if exists "blockers read own blocks" on blocks;
create policy "blockers read own blocks" on blocks
  for select using (auth.uid() = blocker_id);
-- Unblocking is a plain delete; adding a block goes through block_user.
drop policy if exists "blockers remove own blocks" on blocks;
create policy "blockers remove own blocks" on blocks
  for delete using (auth.uid() = blocker_id);

-- Whether the caller and p_other have blocked each other, either way. Policies
-- run as the caller, who cannot read the other side's rows, hence definer.
create or replace function blocked_with(p_other uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from blocks b
    where (b.blocker_id = auth.uid() and b.blocked_id = p_other)
       or (b.blocker_id = p_other and b.blocked_id = auth.uid())
  );
$$;
revoke all on function blocked_with(uuid) from public, anon;
grant execute on function blocked_with(uuid) to authenticated;

-- Looking up a stranger works only by knowing their exact friend code.
-- Someone blocked either way is not found.
create or replace function find_profile_by_friend_code(p_code text)
returns table (id uuid, nickname text, my_team text, avatar_url text, friend_code text)
language sql stable security definer set search_path = public
as $$
  select p.id, p.nickname, p.my_team, p.avatar_url, p.friend_code
  from profiles p
  where auth.uid() is not null and p.friend_code = p_code
    and not exists (
      select 1 from blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
         or (b.blocker_id = p.id and b.blocked_id = auth.uid())
    )
  limit 1;
$$;
revoke all on function find_profile_by_friend_code(text) from public, anon;
grant execute on function find_profile_by_friend_code(text) to authenticated;

-- Friend requests: no new request, and no accepting one, across a block.
drop policy if exists "requester creates pending request" on friendships;
drop policy if exists "addressee accepts request" on friendships;
create policy "requester creates pending request" on friendships
  for insert with check (auth.uid() = requester_id and status = 'pending' and not public.blocked_with(addressee_id));
create policy "addressee accepts request" on friendships
  for update using (auth.uid() = addressee_id and status = 'pending' and not public.blocked_with(requester_id))
  with check (auth.uid() = addressee_id and status = 'accepted');

-- Reports. Written only by report_user; the operator reads and resolves them
-- in the Supabase dashboard (Table Editor > reports), so there is no policy.
-- snapshot keeps what was reported, as it was, in case it is edited or
-- deleted afterwards. target_id has no foreign key so a report outlives the
-- reported account.
create table if not exists reports (
  id bigint generated always as identity primary key,
  reporter_id uuid references profiles(id) on delete set null,
  target_id uuid not null,
  log_id text,
  reason text not null check (reason in ('spam', 'abuse', 'sexual', 'privacy', 'other')),
  detail text not null default '' check (length(detail) <= 500),
  snapshot jsonb not null default '{}',
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
create unique index if not exists reports_once on reports (reporter_id, target_id, coalesce(log_id, ''));
alter table reports enable row level security;

-- Block someone the caller is linked with (friend, or a request either way).
-- Ends the friendship or request in the same step.
create or replace function block_user(p_target uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_nickname text;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_target is null or p_target = auth.uid() then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  -- Already blocked: nothing to do (a retry after a dropped response).
  if exists (select 1 from blocks where blocker_id = auth.uid() and blocked_id = p_target) then
    return;
  end if;
  -- Only someone the caller can already see, so a block never reveals a name.
  if not exists (
    select 1 from friendships f
    where (f.requester_id = auth.uid() and f.addressee_id = p_target)
       or (f.addressee_id = auth.uid() and f.requester_id = p_target)
  ) then
    raise exception 'not linked' using errcode = '42501';
  end if;
  select left(coalesce(nickname, ''), 40) into v_nickname from profiles where id = p_target;
  insert into blocks (blocker_id, blocked_id, blocked_nickname)
  values (auth.uid(), p_target, coalesce(v_nickname, ''));
  delete from friendships
   where (requester_id = auth.uid() and addressee_id = p_target)
      or (requester_id = p_target and addressee_id = auth.uid());
end;
$$;
revoke all on function block_user(uuid) from public, anon;
grant execute on function block_user(uuid) to authenticated;

-- Report a user, or one of their diary entries (p_log_id). Only content the
-- caller can see: an accepted friend, or someone who sent the caller a
-- request. At most 20 reports a day; the same thing twice is ignored.
create or replace function report_user(p_target uuid, p_log_id text, p_reason text, p_detail text)
returns void
language plpgsql security definer set search_path = public
as $$
declare
  v_snapshot jsonb;
  v_log jsonb;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  if p_target is null or p_target = auth.uid() then
    raise exception 'invalid target' using errcode = '22023';
  end if;
  if not exists (
    select 1 from friendships f
    where (f.status = 'accepted'
           and ((f.requester_id = auth.uid() and f.addressee_id = p_target)
             or (f.addressee_id = auth.uid() and f.requester_id = p_target)))
       or (f.status = 'pending' and f.addressee_id = auth.uid() and f.requester_id = p_target)
  ) then
    raise exception 'not linked' using errcode = '42501';
  end if;
  if (select count(*) from reports
       where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 20 then
    raise exception 'too many reports' using errcode = '54000';
  end if;

  select jsonb_build_object('nickname', p.nickname, 'my_team', p.my_team, 'avatar_url', p.avatar_url)
    into v_snapshot
    from profiles p where p.id = p_target;
  if p_log_id is not null then
    select to_jsonb(d) into v_log from diary_logs d where d.id = p_log_id and d.user_id = p_target;
    if v_log is null then
      raise exception 'no such entry' using errcode = 'P0002';
    end if;
    v_snapshot := coalesce(v_snapshot, '{}'::jsonb) || jsonb_build_object('log', v_log);
  end if;

  insert into reports (reporter_id, target_id, log_id, reason, detail, snapshot)
  values (auth.uid(), p_target, p_log_id, p_reason, left(coalesce(p_detail, ''), 500), coalesce(v_snapshot, '{}'::jsonb))
  on conflict do nothing;
end;
$$;
revoke all on function report_user(uuid, text, text, text) from public, anon;
grant execute on function report_user(uuid, text, text, text) to authenticated;
