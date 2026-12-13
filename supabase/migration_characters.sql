-- Character and closet (마이페이지 캐릭터 · 옷장).
--
-- Points are earned from the diary and recomputed on the device; this table
-- keeps what cannot be recomputed (chosen animal, items bought and worn,
-- points spent) plus a snapshot of earned points and level for friends.
--
-- Rows are written only through save_character(), which merges with what is
-- already stored: owned items and the purchase ledger are unions and spent
-- points never go down, so two phones (or an old offline copy) cannot erase a
-- purchase, refund points, or have one phone's purchase charged only once.
--
-- Safe to run twice. A second run only replaces save_character(): table and
-- policy changes are skipped when already in place, because ALTER TABLE and
-- CREATE POLICY lock the whole table even when they end up changing nothing,
-- and a busy table then makes the SQL editor time out. If a lock is still
-- needed and something holds it, lock_timeout fails fast instead of hanging.

set lock_timeout = '5s';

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

do $rls$
begin
  if not (select relrowsecurity from pg_class where oid = 'public.characters'::regclass) then
    alter table characters enable row level security;
  end if;
end
$rls$;

-- Reads: yourself and accepted friends (friend profiles show the character).
do $policy$
begin
  if not exists (select 1 from pg_policies
                 where schemaname = 'public' and tablename = 'characters'
                   and policyname = 'owner and friends read character') then
    create policy "owner and friends read character" on characters
      for select using (
        auth.uid() = user_id or exists (
          select 1 from friendships f
          where f.status = 'accepted'
            and ((f.requester_id = auth.uid() and f.addressee_id = characters.user_id)
              or (f.addressee_id = auth.uid() and f.requester_id = characters.user_id))
        )
      );
  end if;
end
$policy$;
-- No insert/update/delete policy: writes go through save_character only.
-- The row is removed with the profile (on delete cascade).

-- Earlier drafts had fewer parameters.
drop function if exists save_character(text, text[], jsonb, integer, integer, integer);
drop function if exists save_character(text, text[], jsonb, jsonb, integer, integer, integer);
drop function if exists save_character(text, text[], jsonb, jsonb, jsonb, integer, integer, integer);

-- Rewarded-ad points: running total and ads watched, plus the day and count for the daily limit (5).
do $columns$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'characters' and column_name = 'marking') then
    alter table characters add column marking jsonb not null default '{"name": "", "number": ""}';
  end if;
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'characters' and column_name = 'ad') then
    alter table characters add column ad jsonb not null default '{"points": 0, "day": "", "count": 0}';
  end if;
  -- Purchase ledger { key: price } (see characterPoints.js).
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'characters' and column_name = 'purchases') then
    alter table characters add column purchases jsonb not null default '{}';
  end if;
end
$columns$;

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
    greatest(coalesce(p_points, 0), 0),
    least(greatest(coalesce(p_level, 1), 1), 99),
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
    -- Ad points never go down; the later day's count wins (same day: the larger).
    ad = jsonb_build_object(
      'points', greatest(coalesce((c.ad->>'points')::integer, 0), (excluded.ad->>'points')::integer),
      'watched', greatest(coalesce((c.ad->>'watched')::integer, 0), (excluded.ad->>'watched')::integer),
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
