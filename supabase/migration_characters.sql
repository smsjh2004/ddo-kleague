-- Character and closet (마이페이지 캐릭터 · 옷장).
--
-- Points are earned from the diary and recomputed on the device; this table
-- keeps what cannot be recomputed (chosen animal, items bought and worn,
-- points spent) plus a snapshot of earned points and level for friends.
--
-- Rows are written only through save_character(), which merges with what is
-- already stored: owned items are a union and spent points never go down, so
-- two phones (or an old offline copy) cannot erase a purchase or refund points.
--
-- Safe to run twice.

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

-- Earlier drafts had no marking parameter.
drop function if exists save_character(text, text[], jsonb, integer, integer, integer);

alter table characters add column if not exists marking jsonb not null default '{"name": "", "number": ""}';

create or replace function save_character(
  p_animal text,
  p_owned text[],
  p_equipped jsonb,
  p_marking jsonb,
  p_spent integer,
  p_points integer,
  p_level integer
)
returns characters
language plpgsql security definer set search_path = public
as $$
declare
  result characters;
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  insert into characters as c (user_id, animal, owned, equipped, marking, spent, points, level, updated_at)
  values (
    auth.uid(),
    p_animal,
    array(select distinct unnest(array_append(coalesce(p_owned, '{}'), 'jersey_home'))),
    coalesce(p_equipped, '{}'::jsonb),
    jsonb_build_object(
      'name', left(coalesce(p_marking->>'name', ''), 6),
      'number', left(coalesce(p_marking->>'number', ''), 2)
    ),
    greatest(coalesce(p_spent, 0), 0),
    greatest(coalesce(p_points, 0), 0),
    least(greatest(coalesce(p_level, 1), 1), 99),
    now()
  )
  on conflict (user_id) do update set
    animal = coalesce(excluded.animal, c.animal),
    owned = array(select distinct unnest(c.owned || excluded.owned)),
    equipped = excluded.equipped,
    marking = excluded.marking,
    spent = greatest(c.spent, excluded.spent),
    points = excluded.points,
    level = excluded.level,
    updated_at = now()
  returning * into result;
  return result;
end;
$$;
revoke all on function save_character(text, text[], jsonb, jsonb, integer, integer, integer) from public, anon;
grant execute on function save_character(text, text[], jsonb, jsonb, integer, integer, integer) to authenticated;
