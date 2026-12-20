-- Security fixes, 2026-12-20. Run once in the Supabase SQL Editor after
-- every earlier migration. Safe to run again.
--
-- 1. Profiles and profile photos: a pending friend request shows the
--    requester to the person asked, not the other way round. Before, sending
--    a request to any user id revealed that user's nickname, team and photo.
-- 2. save_character: the points, level and ad totals the phone sends are
--    capped at what the diary, goods and days since sign-up could earn.

-- 1. Profile visibility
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

-- Profile photos follow profile visibility.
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

-- 2. Character save with caps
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
