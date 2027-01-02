-- ============================================================================
-- 4EVE HOME: the kids' race (run AFTER schema.sql; safe to run again).
--
-- Mini-games pay gold (buys food, as before) and, only while a race is on, the same amount of
-- silver (same caps: 30 a round, 300 a day). Silver is dropped into a kid's room to push that kid
-- along the track. The admin opens a race with the admin code: it lasts 24 hours, the first kid to
-- reach 100,000 silver wins at once; if nobody gets there, the one furthest ahead when time is up
-- wins (a tie goes to the one that got there first). When a race ends, silver can no longer be
-- earned or dropped; everybody's silver goes back to 0 when the next race opens.
-- The winner keeps its crown until the next race.
-- Same rules as src/data/race.ts.
-- ============================================================================

alter table public.profiles add column if not exists silver       int  not null default 0 check (silver >= 0);
alter table public.profiles add column if not exists silver_today int  not null default 0;
alter table public.profiles add column if not exists silver_day   date not null default current_date;

-- the one race (a single row, id = 1). The goal is a secret: it lives in app_secrets ('race_goal'),
-- which nobody can read; `goal` here stays 0.
create table if not exists public.race (
  id          int primary key default 1 check (id = 1),
  started_at  timestamptz,
  ends_at     timestamptz,
  goal        int not null default 100000,
  winner      text references public.rooms (id),   -- set when a kid reaches the goal
  finished_at timestamptz                           -- when it did
);
insert into public.race (id) values (1) on conflict (id) do nothing;

-- silver dropped into each kid's room in this race
create table if not exists public.race_rooms (
  room_id    text primary key references public.rooms (id) on delete cascade,
  silver     int not null default 0,
  updated_at timestamptz not null default now()   -- last drop: breaks a tie at the end
);
insert into public.race_rooms (room_id) select id from public.rooms on conflict (room_id) do nothing;

-- is a race going on right now?
create or replace function public.race_live(r public.race)
returns boolean language sql stable as $$
  select r.started_at is not null and r.winner is null and now() < r.ends_at
$$;

-- pay out a mini-game: gold always (30 a round, 300 a day), silver the same way while a race is on.
-- Returns {"gold": n, "silver": n}.
drop function if exists public.claim_reward(text, int);
create function public.claim_reward(p_game text, p_score int)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  r public.race;
  v_gold int;
  v_silver int := 0;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  if me.earned_day <> current_date then me.earned_today := 0; end if;
  if me.silver_day <> current_date then me.silver_today := 0; end if;
  v_gold := greatest(0, least(30, p_score, 300 - me.earned_today));
  select * into r from race where id = 1;
  if r.id is not null and race_live(r) then
    v_silver := greatest(0, least(30, p_score, 300 - me.silver_today));
  end if;
  update profiles
    set coins = coins + v_gold, earned_today = me.earned_today + v_gold, earned_day = current_date,
        silver = silver + v_silver, silver_today = me.silver_today + v_silver,
        silver_day = current_date
    where id = me.id;
  insert into game_plays (user_id, game, score, coins) values (me.id, p_game, p_score, v_gold);
  return jsonb_build_object('gold', v_gold, 'silver', v_silver);
end $$;

-- drop silver into a kid's room. Returns the silver you have left.
create or replace function public.donate_silver(p_room text, p_amount int)
returns int language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  r public.race;
  total int;
  v_goal int;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  select * into r from race where id = 1 for update;
  if r.id is null or not race_live(r) then raise exception 'ตอนนี้ไม่มีการแข่งขันน้า'; end if;
  if p_amount is null or p_amount < 1 then raise exception 'จำนวนไม่ถูกต้อง'; end if;
  if me.silver < p_amount then raise exception 'เหรียญเงินไม่พอ'; end if;
  update profiles set silver = silver - p_amount where id = me.id;
  update race_rooms set silver = silver + p_amount, updated_at = now() where room_id = p_room
    returning silver into total;
  if total is null then raise exception 'ไม่มีห้องนี้'; end if;
  select value::int into v_goal from app_secrets where key = 'race_goal';
  v_goal := coalesce(v_goal, 100000);
  if total >= v_goal then
    update race set winner = p_room, finished_at = now() where id = 1;
  end if;
  if p_amount >= 10 or total >= v_goal then
    insert into room_events (room_id, user_id, user_name, text)
      values (p_room, me.id, me.name, 'หยอดเหรียญเงิน ×' || p_amount || case when total >= v_goal then ' ถึงเส้นชัย!' else '' end);
  end if;
  return me.silver - p_amount;
end $$;

-- admin: open a race (the admin code, as admin_reset). Starts again from zero: every kid's silver,
-- everybody's silver, the crown. p_test = a short try-out race (goal 100, 10 minutes).
create or replace function public.start_race(p_code text, p_test boolean default false)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from app_secrets where key = 'admin_code' and value = p_code) then
    raise exception 'รหัสไม่ถูกต้อง';
  end if;
  update profiles set silver = 0, silver_today = 0 where silver <> 0 or silver_today <> 0;
  update race_rooms set silver = 0, updated_at = now() where true;
  insert into app_secrets (key, value) values ('race_goal', case when p_test then '100' else '100000' end)
    on conflict (key) do update set value = excluded.value;
  update race set started_at = now(),
                  ends_at = now() + case when p_test then interval '10 minutes' else interval '24 hours' end,
                  goal = 0,
                  winner = null, finished_at = null
  where id = 1;
end $$;

-- admin: stop the race now / take the crown away. Back to "no race": no winner, every kid's
-- silver and everybody's silver back to 0. A new race can be opened straight after.
create or replace function public.clear_race(p_code text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from app_secrets where key = 'admin_code' and value = p_code) then
    raise exception 'รหัสไม่ถูกต้อง';
  end if;
  update profiles set silver = 0, silver_today = 0 where silver <> 0 or silver_today <> 0;
  update race_rooms set silver = 0, updated_at = now() where true;
  update race set started_at = null, ends_at = null, winner = null, finished_at = null where id = 1;
end $$;

-- ---------------------------------------------------------------- security

alter table public.race       enable row level security;
alter table public.race_rooms enable row level security;
grant select on public.race, public.race_rooms to authenticated;
drop policy if exists "read race" on public.race;
drop policy if exists "read race rooms" on public.race_rooms;
create policy "read race"       on public.race       for select to authenticated using (true);
create policy "read race rooms" on public.race_rooms for select to authenticated using (true);

revoke all on function public.claim_reward, public.donate_silver, public.start_race, public.clear_race from public, anon;
grant execute on function public.claim_reward, public.donate_silver, public.start_race, public.clear_race to authenticated;

-- live updates: the track moves for everyone
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'race') then
    alter publication supabase_realtime add table public.race;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'race_rooms') then
    alter publication supabase_realtime add table public.race_rooms;
  end if;
end $$;
