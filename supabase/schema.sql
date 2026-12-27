-- 또직관 - full backend schema (consolidated)
--
-- HOW TO RUN:
-- 1. Create a project at https://supabase.com/dashboard
-- 2. Open the SQL Editor for that project and paste this whole file in, then Run.
--    Safe to re-run any time (every statement is idempotent: "if not exists" /
--    "if exists") - this is the single source of truth for the current schema,
--    replacing the older one-off migration_*.sql files in this folder (kept
--    around only as history of how the schema got here).
-- 3. Copy the Project URL and anon public key (Project Settings -> API)
--    into expo-app/constants/supabaseConfig.js.
-- 4. Authentication -> Providers -> enable Kakao (see utils/auth.js for the
--    redirect flow) so auth.uid() exists for the RLS policies below.
--
-- AUTH MODEL: profiles.id is a real Supabase Auth user (Kakao login via
-- utils/auth.js), so every RLS policy below enforces auth.uid() = <owner
-- column> - a signed-in user can only ever read/write their own rows.

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text not null,
  my_team text,
  avatar_url text,
  friend_code text unique,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table profiles drop column if exists second_team;
alter table profiles drop column if exists third_team;

create table if not exists diary_logs (
  id text primary key, -- matches the client-generated Date.now().toString() ids
  user_id uuid not null references profiles(id) on delete cascade,
  home_team text not null,
  away_team text not null,
  home_score int,
  away_score int,
  match_date date not null,
  stadium text,
  rating int check (rating between 1 and 5),
  photo_url text, -- cover photo (first of photo_urls), kept for backward compat
  photo_urls text[], -- up to 5 photos, in display order
  review text,
  companion text,
  companion_friend_ids uuid[], -- profiles picked as companions (see FriendsScreen)
  weather text,
  referee_score int check (referee_score between 0 and 100), -- null: 평가 안 함
  referee_name text check (char_length(referee_name) <= 20),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
alter table diary_logs add column if not exists photo_urls text[];
alter table diary_logs add column if not exists companion_friend_ids uuid[];
alter table diary_logs drop column if exists companion_friend_id; -- superseded by companion_friend_ids

-- goods: a collectible item the user owns (jersey, muffler, etc), and which
-- diary_logs entries it was worn to (for a per-item win rate on My Page).
-- Defined before expenses since expenses.goods_id references it.
create table if not exists goods (
  id text primary key, -- client-generated 'goods-<timestamp>' id
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  category text, -- 'jersey' | 'muffler' | 'etc'
  photo_url text,
  created_at timestamptz default now()
);

create table if not exists goods_logs (
  goods_id text not null references goods(id) on delete cascade,
  diary_log_id text not null references diary_logs(id) on delete cascade,
  primary key (goods_id, diary_log_id)
);

create table if not exists expenses (
  id text primary key, -- matches the client-generated 'exp-<timestamp>-<n>' ids
  user_id uuid not null references profiles(id) on delete cascade,
  match_id text references diary_logs(id) on delete cascade,
  match_title text,
  expense_date date not null,
  category text check (category in ('ticket', 'food', 'transport', 'goods', 'etc')),
  amount numeric not null,
  memo text,
  goods_id text references goods(id) on delete set null,
  created_at timestamptz default now()
);
alter table expenses add column if not exists goods_id text references goods(id) on delete set null;
-- widen an older category constraint that predates the 'etc' category
alter table expenses drop constraint if exists expenses_category_check;
alter table expenses add constraint expenses_category_check
  check (category in ('ticket', 'food', 'transport', 'goods', 'etc'));

-- friendships: requester -> addressee direction with a status. Created as
-- 'pending', flips to 'accepted' once the addressee accepts.
create table if not exists friendships (
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

alter table profiles enable row level security;
alter table diary_logs enable row level security;
alter table expenses enable row level security;
alter table goods enable row level security;
alter table goods_logs enable row level security;
alter table friendships enable row level security;

drop policy if exists "anon full access" on profiles;
drop policy if exists "individuals manage own profile" on profiles;
create policy "individuals manage own profile" on profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
-- Profiles: readable only by people already linked by a request or friendship.
-- (Your own row is covered by "individuals manage own profile".)
drop policy if exists "profiles are readable by any signed-in user" on profiles;
drop policy if exists "linked users read profiles" on profiles;
-- Accepted friends read each other. A pending request shows the requester
-- to the person asked, never the other way round: sending a request must not
-- reveal a stranger's profile (their id can show up in a friend's diary).
create policy "linked users read profiles" on profiles
  for select using (
    exists (
      select 1 from friendships f
      where (f.status = 'accepted'
             and ((f.requester_id = auth.uid() and f.addressee_id = profiles.id)
               or (f.addressee_id = auth.uid() and f.requester_id = profiles.id)))
         or (f.status = 'pending' and f.addressee_id = auth.uid() and f.requester_id = profiles.id)
    )
  );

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

drop policy if exists "anon full access" on diary_logs;
drop policy if exists "individuals manage own diary logs" on diary_logs;
create policy "individuals manage own diary logs" on diary_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- friends can read each other's logs for the friend feed / head-to-head stats
drop policy if exists "friends can read diary logs" on diary_logs;
create policy "friends can read diary logs" on diary_logs
  for select using (
    auth.uid() = user_id or exists (
      select 1 from friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = diary_logs.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = diary_logs.user_id))
    )
  );

drop policy if exists "anon full access" on expenses;
drop policy if exists "individuals manage own expenses" on expenses;
create policy "individuals manage own expenses" on expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "individuals manage own goods" on goods;
create policy "individuals manage own goods" on goods
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "individuals manage own goods_logs" on goods_logs;
create policy "individuals manage own goods_logs" on goods_logs
  for all using (
    exists (select 1 from goods g where g.id = goods_logs.goods_id and g.user_id = auth.uid())
  ) with check (
    exists (select 1 from goods g where g.id = goods_logs.goods_id and g.user_id = auth.uid())
  );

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
  for insert with check (auth.uid() = requester_id and status = 'pending' and not public.blocked_with(addressee_id));
create policy "addressee accepts request" on friendships
  for update using (auth.uid() = addressee_id and status = 'pending' and not public.blocked_with(requester_id))
  with check (auth.uid() = addressee_id and status = 'accepted');
create policy "participants delete friendships" on friendships
  for delete using (auth.uid() = requester_id or auth.uid() = addressee_id);

-- A policy cannot compare old and new rows, so without this the addressee
-- could rewrite requester_id while accepting and "befriend" anyone.
revoke update on friendships from anon, authenticated;
grant update (status, updated_at) on friendships to authenticated;

-- Private photo bucket (see migration_photo_storage.sql).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update
  set public = false, file_size_limit = 5242880, allowed_mime_types = array['image/jpeg'];

-- Paths are <userId>/logs/..., <userId>/goods/... and <userId>/avatar/...
drop policy if exists "photos: owner manages own folder" on storage.objects;
create policy "photos: owner manages own folder" on storage.objects
  for all to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

-- Accepted friends see match photos, matching who can read the diary itself.
drop policy if exists "photos: friends read match photos" on storage.objects;
create policy "photos: friends read match photos" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos' and (storage.foldername(name))[2] = 'logs' and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id::text = (storage.foldername(name))[1])
          or (f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1]))
    )
  );

-- Profile photos follow profile visibility (see "linked users read profiles").
drop policy if exists "photos: linked users read avatars" on storage.objects;
create policy "photos: linked users read avatars" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'photos' and (storage.foldername(name))[2] = 'avatar' and exists (
      select 1 from public.friendships f
      where (f.status = 'accepted'
             and ((f.requester_id = auth.uid() and f.addressee_id::text = (storage.foldername(name))[1])
               or (f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1])))
         or (f.status = 'pending' and f.addressee_id = auth.uid() and f.requester_id::text = (storage.foldername(name))[1])
    )
  );

-- Character and closet (see migration_characters.sql for the reasoning).
create table if not exists characters (
  user_id uuid primary key references profiles(id) on delete cascade,
  animal text,
  owned text[] not null default '{jersey_home}',
  equipped jsonb not null default '{"jersey": "jersey_home", "scarf": null, "hat": null, "cheer": null, "bg": null}',
  marking jsonb not null default '{"name": "", "number": ""}', -- 최애 선수 이름(6자)·등번호
  spent integer not null default 0 check (spent >= 0),
  points integer not null default 0 check (points >= 0),
  level integer not null default 1 check (level between 1 and 99),
  updated_at timestamptz not null default now()
);

alter table characters enable row level security;

-- Reads: yourself and accepted friends (friend profiles show the character).
drop policy if exists "owner and friends read character" on characters;
create policy "owner and friends read character" on characters
  for select using (
    auth.uid() = user_id or exists (
      select 1 from friendships f
      where f.status = 'accepted'
        and ((f.requester_id = auth.uid() and f.addressee_id = characters.user_id)
          or (f.addressee_id = auth.uid() and f.requester_id = characters.user_id))
    )
  );
-- No insert/update/delete policy: writes go through save_character only.
-- The row is removed with the profile (on delete cascade).

-- Earlier drafts had fewer parameters.
drop function if exists save_character(text, text[], jsonb, integer, integer, integer);
drop function if exists save_character(text, text[], jsonb, jsonb, integer, integer, integer);
drop function if exists save_character(text, text[], jsonb, jsonb, jsonb, integer, integer, integer);

alter table characters add column if not exists marking jsonb not null default '{"name": "", "number": ""}';
-- Rewarded-ad points: running total and ads watched, plus the day and count for the daily limit (5).
alter table characters add column if not exists ad jsonb not null default '{"points": 0, "day": "", "count": 0}';
-- Purchase ledger { key: price } (see characterPoints.js).
alter table characters add column if not exists purchases jsonb not null default '{}';

create or replace function save_character(
  p_animal text,
  p_owned text[],
  p_equipped jsonb,
  p_marking jsonb,
  p_ad jsonb,
  p_spent integer,
  p_points integer,
  p_level integer,
  -- Purchase ledger { key: price }; older app builds leave it out.
  p_purchases jsonb default '{}'::jsonb
)
returns characters
language plpgsql security definer set search_path = public
as $$
declare
  result characters;
  v_saved jsonb;
  v_ad jsonb;
  v_purchases jsonb;
  v_purchased integer;
  v_day text;
  v_old_ad jsonb;
  v_days integer;
  v_watched integer;
  v_ad_points integer;
  v_logs integer;
  v_goods integer;
  v_max_points integer;
  v_max_level integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;

  -- Paid markings (newest first, kept for good): at most 50, each name 6 / number 2 chars.
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', left(coalesce(e->>'name', ''), 6),
           'number', left(coalesce(e->>'number', ''), 2)) order by i), '[]'::jsonb)
    into v_saved
    from jsonb_array_elements(
           case when jsonb_typeof(p_marking->'saved') = 'array' then p_marking->'saved' else '[]'::jsonb end
         ) with ordinality as t(e, i)
   where i <= 50;

  v_day := case when coalesce(p_ad->>'day', '') ~ '^\d{4}-\d{2}-\d{2}$' then p_ad->>'day' else '' end;
  v_ad := jsonb_build_object(
    'points', case when coalesce(p_ad->>'points', '') ~ '^\d{1,9}$' then (p_ad->>'points')::integer else 0 end,
    'watched', case when coalesce(p_ad->>'watched', '') ~ '^\d{1,6}$' then (p_ad->>'watched')::integer else 0 end,
    'day', v_day,
    'count', case when v_day <> '' and coalesce(p_ad->>'count', '') ~ '^\d{1,3}$' then least((p_ad->>'count')::integer, 5) else 0 end
  );

  -- Points and level are worked out on the phone, so the server only stops
  -- values no real use could reach. Ads: at most 5 a day since the account
  -- was made, at most 100 points each (AD_REWARD, AD_DAILY_LIMIT). The sign-up
  -- date comes from auth.users: profiles.created_at is the owner's to edit.
  select ad into v_old_ad from characters where user_id = auth.uid();
  select greatest(current_date - p.created_at::date + 1, 1) into v_days from auth.users p where p.id = auth.uid();
  v_watched := least(
    greatest((v_ad->>'watched')::integer, coalesce((v_old_ad->>'watched')::integer, 0)),
    5 * coalesce(v_days, 1));
  v_ad_points := least(
    greatest((v_ad->>'points')::integer, coalesce((v_old_ad->>'points')::integer, 0)),
    v_watched * 100);
  v_ad := v_ad || jsonb_build_object('watched', v_watched, 'points', v_ad_points);

  -- Earned points (utils/characterPoints.js POINTS): per diary entry at most
  -- 100 + 30 for detail + 100 for a new stadium; 50 per goods item; at most
  -- 100 achievements x 50 and 36 bingo lines x 200; plus ad points.
  -- Level follows the diary count (LEVELS).
  select count(*) into v_logs from diary_logs where user_id = auth.uid();
  select count(*) into v_goods from goods where user_id = auth.uid();
  v_max_points := v_logs * 230 + v_goods * 50 + 100 * 50 + 36 * 200 + v_ad_points;
  select max(l) into v_max_level
    from (values (1, 0), (2, 1), (3, 3), (4, 5), (5, 8), (6, 12), (7, 17), (8, 23), (9, 30), (10, 40)) t(l, xp)
   where xp <= v_logs;

  -- Purchase ledger: keys up to 40 chars, whole prices 1..100000, at most 500.
  select coalesce(jsonb_object_agg(key, least(floor((value #>> '{}')::numeric), 100000)::integer), '{}'::jsonb)
    into v_purchases
    from (
      select key, value
        from jsonb_each(case when jsonb_typeof(p_purchases) = 'object' then p_purchases else '{}'::jsonb end)
       where length(key) between 1 and 40
         and jsonb_typeof(value) = 'number'
         and (value #>> '{}')::numeric >= 1
       limit 500
    ) t;
  select coalesce(sum((value #>> '{}')::integer), 0) into v_purchased from jsonb_each(v_purchases);

  insert into characters as c (user_id, animal, owned, equipped, marking, ad, purchases, spent, points, level, updated_at)
  values (
    auth.uid(),
    p_animal,
    array(select distinct unnest(array_append(coalesce(p_owned, '{}'), 'jersey_home'))),
    coalesce(p_equipped, '{}'::jsonb),
    jsonb_build_object(
      'name', left(coalesce(p_marking->>'name', ''), 6),
      'number', left(coalesce(p_marking->>'number', ''), 2),
      'saved', v_saved
    ),
    v_ad,
    v_purchases,
    greatest(coalesce(p_spent, 0), 0, v_purchased),
    least(greatest(coalesce(p_points, 0), 0), v_max_points),
    least(greatest(coalesce(p_level, 1), 1), v_max_level),
    now()
  )
  on conflict (user_id) do update set
    animal = coalesce(excluded.animal, c.animal),
    owned = array(select distinct unnest(c.owned || excluded.owned)),
    equipped = excluded.equipped,
    -- The worn marking follows the latest save; paid markings are a union
    -- (newest first, at most 50), so a stale phone cannot drop one.
    marking = jsonb_build_object(
      'name', excluded.marking->>'name',
      'number', excluded.marking->>'number',
      'saved', (
        select coalesce(jsonb_agg(e order by first_at), '[]'::jsonb)
        from (
          select e, min(ord) as first_at
          from (
            select e, ord from jsonb_array_elements(excluded.marking->'saved') with ordinality as a(e, ord)
            union all
            select e, ord + 1000 from jsonb_array_elements(coalesce(c.marking->'saved', '[]'::jsonb)) with ordinality as b(e, ord)
          ) both_lists
          group by e
          order by first_at
          limit 50
        ) merged
      )
    ),
    -- Ad points never go down below what was saved, up to the cap above; the
    -- later day's count wins (same day: the larger).
    ad = jsonb_build_object(
      'points', v_ad_points,
      'watched', v_watched,
      'day', greatest(coalesce(c.ad->>'day', ''), excluded.ad->>'day'),
      'count', case
        when coalesce(c.ad->>'day', '') = excluded.ad->>'day' then greatest(coalesce((c.ad->>'count')::integer, 0), (excluded.ad->>'count')::integer)
        when excluded.ad->>'day' > coalesce(c.ad->>'day', '') then (excluded.ad->>'count')::integer
        else coalesce((c.ad->>'count')::integer, 0)
      end
    ),
    -- Each purchase is kept once (union by key), and points spent are at
    -- least the sum of the merged ledger: two phones that bought different
    -- things offline are both charged.
    purchases = (select coalesce(jsonb_object_agg(key, price), '{}'::jsonb) from (
          select key, max((value #>> '{}')::integer) as price
          from (
            select key, value from jsonb_each(c.purchases)
            union all
            select key, value from jsonb_each(excluded.purchases)
          ) both_ledgers
          group by key
        ) merged),
    spent = greatest(c.spent, excluded.spent, (select coalesce(sum(price), 0) from (
          select key, max((value #>> '{}')::integer) as price
          from (
            select key, value from jsonb_each(c.purchases)
            union all
            select key, value from jsonb_each(excluded.purchases)
          ) both_ledgers
          group by key
        ) merged)),
    points = excluded.points,
    level = excluded.level,
    updated_at = now()
  returning * into result;
  return result;
end;
$$;
revoke all on function save_character(text, text[], jsonb, jsonb, jsonb, integer, integer, integer, jsonb) from public, anon;
grant execute on function save_character(text, text[], jsonb, jsonb, jsonb, integer, integer, integer, jsonb) to authenticated;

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
