-- ============================================================================
-- 4EVE HOME: Supabase schema. Run the whole file once in the SQL editor of a new project.
--
-- Same rules as src/data/rules.ts. Clients only READ tables directly; every change goes
-- through the security-definer functions at the bottom, so nobody can edit stats, stock or
-- coins by hand. Stats are stored with `updated_at` and advanced on every write; clients
-- advance them locally between writes with the same numbers (rules.ts → advance()).
--
-- Suggested auth: Supabase anonymous sign-in (players can upgrade to email later).
-- Then run supabase/race.sql (the kids' race: silver coins, the track, the crown).
-- ============================================================================

-- ---------------------------------------------------------------- tables

create table public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  name          text not null default 'ผู้เลี้ยง' check (char_length(name) between 1 and 16),
  coins         int  not null default 50 check (coins >= 0),
  earned_today  int  not null default 0,
  earned_day    date not null default current_date,
  created_at    timestamptz not null default now()
);

create table public.foods (
  id          text primary key,
  name        text not null,
  price       int  not null check (price > 0),
  full_gain   real not null default 0,
  energy_gain real not null default 0,
  love_gain   real not null default 0
);

create table public.rooms (
  id             text primary key,               -- character id: beni, bb, capi, ...
  favorite_food  text references public.foods (id),
  fullness           real not null default 70,
  energy         real not null default 80,
  love           real not null default 60,
  clean          real not null default 90,
  asleep         boolean not null default false,
  poops          jsonb not null default '[]',    -- x positions 0–100
  poop_clock     real not null default 0,        -- minutes since the last poop
  hospital_until timestamptz,                    -- passed out (energy / fullness hit 0): closed until then
  hospital_for   text check (hospital_for in ('energy', 'full')),  -- which gauge comes back at 40
  sulk_until     timestamptz,                    -- love hit 0: won't be patted until then
  slept_at       timestamptz,                    -- last put to bed: can't be woken for 15 minutes
  updated_at     timestamptz not null default now()
);

-- each kid's personality (mirror src/data/traits.ts): what runs out faster, what it loves
create table public.traits (
  room_id        text primary key references public.rooms (id) on delete cascade,
  label          text not null,
  full_decay     real not null default 1,   -- multiplies how fast each stat drops
  energy_decay   real not null default 1,
  love_decay     real not null default 1,
  clean_decay    real not null default 1,
  sleep_anytime  boolean not null default false,  -- "loves sleeping": bed under 50 energy (not 30), wakes at 90 (not 50)
  bath_anytime   boolean not null default false,  -- can have a bath even when the bar is full
  feed_full      real not null default 1,   -- multiplies a food's full_gain
  feed_love      real not null default 0,   -- extra love from any food
  play_love      real not null default 12,
  play_energy    real not null default 3,
  pet_love       real not null default 3,
  clean_love     real not null default 0,
  poop_dirt      real not null default 1    -- multiplies the dirt from each poop
);

create table public.room_stock (
  room_id  text references public.rooms (id) on delete cascade,
  food_id  text references public.foods (id) on delete cascade,
  qty      int not null default 0 check (qty >= 0),
  primary key (room_id, food_id)
);

create table public.room_events (
  id          bigint generated always as identity primary key,
  room_id     text not null references public.rooms (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete set null,
  user_name   text not null,
  text        text not null,
  created_at  timestamptz not null default now()
);
create index room_events_room_time on public.room_events (room_id, created_at desc);

create table public.game_plays (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  game        text not null,
  score       int  not null,
  coins       int  not null,
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------- seed data

insert into public.foods (id, name, price, full_gain, energy_gain, love_gain) values
  ('grass',  'หญ้า',     4, 10, 0,  0),
  ('water',  'น้ำเปล่า',  3,  4, 6,  0),
  ('cookie', 'คุกกี้',   12,  6, 0, 10),
  ('rice',   'ข้าว',     10, 22, 2,  0),
  ('ramen',  'ราเมง',   18, 26, 6,  2),
  ('cake',   'เค้ก',     30, 30, 0, 15),
  ('salmon', 'แซลม่อน',40, 35, 2,  4);

insert into public.rooms (id, favorite_food) values
  ('beni', 'cake'), ('bb', 'cookie'), ('capi', 'ramen'), ('peachy', 'cake'),
  ('benbo', 'salmon'), ('fasol', 'salmon'), ('ryu', 'ramen');

insert into public.traits (room_id, label, full_decay, energy_decay, love_decay, clean_decay, sleep_anytime, bath_anytime, feed_full, feed_love, play_love, play_energy, pet_love, clean_love, poop_dirt) values
  ('ryu',    'ขี้เหงา',   1,   1,    1.6, 1, false, false, 1,   0, 15, 3, 5, 0, 1),
  ('fasol',  'ชอบนอน',   1,   1.75, 1,   1, true, false,  1,   0, 12, 3, 3, 0, 1),
  ('beni',   'ชอบเล่น',   1,   1,    1.3, 1, false, false, 1,   0, 18, 2, 3, 0, 1),
  ('capi',   'ชอบกิน',   1.5, 1,    1,   1, false, false, 1.2, 3, 12, 3, 3, 0, 1),
  ('peachy', 'ชอบเล่น',   1,   1,    1.3, 1, false, false, 1,   0, 18, 2, 3, 0, 1),
  ('bb',     'รักสะอาด', 1,   1,    1,   2, false, true, 1,   0, 12, 3, 3, 8, 1.5),
  ('benbo',  'ชอบกิน',   1.5, 1,    1,   1, false, false, 1.2, 3, 12, 3, 3, 0, 1);

insert into public.room_stock (room_id, food_id, qty)
select r.id, f.id,
       (case when f.id = 'grass' then 3 else 0 end) + (case when f.id = r.favorite_food then 2 else 0 end)
from public.rooms r cross join public.foods f;

-- ---------------------------------------------------------------- new player → profile

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name)
  values (new.id, 'ผู้เลี้ยง' || (1000 + floor(random() * 9000))::int);
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------- rules (mirror rules.ts)

-- the room as it is at `at` (10-minute steps, at most 7 days). Stops exactly when energy or
-- ความอิ่ม runs out (→ hospital: 30 min for energy, 20 min for hunger; stats on hold, that gauge back at 40) or ความสุข
-- runs out (→ sulks 15 minutes, then back at 20)
create function public.room_advance(r public.rooms, at timestamptz default now())
returns public.rooms language plpgsql volatile as $$
declare
  cur timestamptz := greatest(r.updated_at, at - interval '7 days');
  left_min double precision := greatest(0, extract(epoch from (at - cur)) / 60);
  m double precision;
  pf double precision; pe double precision; pl double precision; pc double precision;
  out_e double precision; out_f double precision; out_l double precision; first_out double precision;
  n_poops int;
  t public.traits;
begin
  select * into t from traits where room_id = r.id;
  if t.room_id is null then t := row(r.id, '', 1, 1, 1, 1, false, false, 1, 0, 12, 3, 3, 0, 1)::public.traits; end if;
  while left_min > 1e-9 loop
    -- in hospital: everything on hold until it's over
    if r.hospital_until is not null then
      m := least(left_min, greatest(0, extract(epoch from (r.hospital_until - cur)) / 60));
      left_min := left_min - m;
      cur := cur + m * interval '1 minute';
      if cur >= r.hospital_until then
        if r.hospital_for = 'energy' then r.energy := greatest(r.energy, 40);
        elsif r.hospital_for = 'full' then r.fullness := greatest(r.fullness, 40);
        end if;
        r.hospital_until := null;
        r.hospital_for := null;
      end if;
      continue;
    end if;
    if r.sulk_until is not null and cur >= r.sulk_until then
      r.sulk_until := null;
      r.love := greatest(r.love, 20);
    end if;

    m := least(10, left_min);
    if r.sulk_until is not null then m := least(m, extract(epoch from (r.sulk_until - cur)) / 60); end if;
    n_poops := jsonb_array_length(r.poops);
    -- change per minute (personality speeds up losses)
    if r.asleep then
      pf := -3 * t.full_decay / 60;  pe := 120.0 / 60;  pl := -2 * t.love_decay / 60;  pc := -0.5 * t.clean_decay / 60;
    else
      pf := -6 * t.full_decay / 60;  pe := -2 * t.energy_decay / 60;  pl := -5 * t.love_decay / 60;  pc := -1.5 * t.clean_decay / 60;
    end if;
    pc := pc - n_poops * 1.5 * t.poop_dirt / 60;

    -- does something run out inside this step? stop exactly there
    out_e := case when not r.asleep and pe < 0 then r.energy / -pe else 'infinity' end;
    out_f := case when pf < 0 then r.fullness / -pf else 'infinity' end;
    out_l := case when r.sulk_until is null and pl < 0 then r.love / -pl else 'infinity' end;
    first_out := least(out_e, out_f, out_l);
    if first_out <= m then m := first_out; end if;

    r.fullness   := greatest(0, least(100, r.fullness   + pf * m));
    r.energy := greatest(0, least(100, r.energy + pe * m));
    r.love   := greatest(0, least(100, r.love   + pl * m));
    r.clean  := greatest(0, least(100, r.clean  + pc * m));
    left_min := left_min - m;
    cur := cur + m * interval '1 minute';

    if not r.asleep then
      r.poop_clock := r.poop_clock + m;
      if r.poop_clock >= 150 and r.fullness > 25 and n_poops < 3 then
        r.poop_clock := 0;
        r.poops := r.poops || to_jsonb(12 + floor(random() * 77)::int);
      end if;
    end if;

    if first_out <= m + 1e-9 and first_out <> 'infinity' then
      if first_out = out_e or first_out = out_f then
        -- passed out: off to hospital
        if first_out = out_e then r.energy := 0; r.hospital_for := 'energy';
        else r.fullness := 0; r.hospital_for := 'full';
        end if;
        -- no sleep: 30 minutes, hunger: 20 minutes (same as rules.ts HOSPITAL_MIN)
        r.hospital_until := cur + case when r.hospital_for = 'energy' then interval '30 minutes' else interval '20 minutes' end;
        r.asleep := false;
        continue;
      end if;
      -- nobody played with it: sulks
      r.love := 0;
      r.sulk_until := cur + interval '15 minutes';
    end if;
    if r.asleep and r.energy >= 100 then r.asleep := false; end if;
  end loop;
  if r.hospital_until is not null and at >= r.hospital_until then
    if r.hospital_for = 'energy' then r.energy := greatest(r.energy, 40);
    elsif r.hospital_for = 'full' then r.fullness := greatest(r.fullness, 40);
    end if;
    r.hospital_until := null;
    r.hospital_for := null;
  end if;
  if r.sulk_until is not null and at >= r.sulk_until then
    r.sulk_until := null;
    r.love := greatest(r.love, 20);
  end if;
  r.updated_at := at;
  return r;
end $$;

-- feed / play / pet / clean / sleep / wake
create function public.room_act(p_room text, p_action text, p_food text default null)
returns public.rooms language plpgsql security definer set search_path = public as $$
declare
  r public.rooms;
  f public.foods;
  me public.profiles;
  label text;
  t public.traits;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'not signed in'; end if;

  select * into r from rooms where id = p_room for update;
  if r.id is null then raise exception 'no such room'; end if;
  r := room_advance(r, now());
  select * into t from traits where room_id = p_room;
  if t.room_id is null then t := row(p_room, '', 1, 1, 1, 1, false, false, 1, 0, 12, 3, 3, 0, 1)::public.traits; end if;

  -- refusals (same as rules.ts → check())
  if r.hospital_until is not null and now() < r.hospital_until then raise exception 'พักฟื้นอยู่ที่โรงพยาบาลน้า';
  elsif p_action = 'pet' and r.sulk_until is not null and now() < r.sulk_until then raise exception 'งอนอยู่ อย่ามาจับ รอง้อ 15 นาที';
  elsif p_action = 'wake' then
    -- bedtime rules (same as rules.ts SLEEP_RULES / WAKE_MIN)
    if not r.asleep then raise exception 'ตาสว่างอยู่เลยจ้า'; end if;
    if r.energy < (case when t.sleep_anytime then 70 else 50 end) then
      raise exception 'ยังง่วงอยู่เลย ปลุกได้ตอนพลังถึง % %%', (case when t.sleep_anytime then 70 else 50 end);
    end if;
    if r.slept_at is not null and now() < r.slept_at + interval '15 minutes' then
      raise exception 'เพิ่งหลับไป ปลุกได้อีกใน % นาที', ceil(extract(epoch from r.slept_at + interval '15 minutes' - now()) / 60);
    end if;
  elsif r.asleep then raise exception 'ชู่ว… หลับอยู่';
  elsif p_action = 'feed' and r.fullness >= 95 then raise exception 'อิ่มแล้วว';
  elsif p_action = 'play' and r.energy < 15 then raise exception 'เหนื่อยแล้ว ขอนอนก่อน';
  elsif p_action = 'sleep' and r.energy >= (case when t.sleep_anytime then 50 else 30 end) then
    raise exception 'ยังไม่ง่วงเลย พาเข้านอนได้ตอนพลังต่ำกว่า % %%', (case when t.sleep_anytime then 50 else 30 end);
  elsif p_action = 'clean' and r.clean >= 98 and jsonb_array_length(r.poops) = 0 and not t.bath_anytime then raise exception 'สะอาดอยู่แล้วน้า';
  end if;

  case p_action
    when 'feed' then
      select * into f from foods where id = p_food;
      if f.id is null then raise exception 'no such food'; end if;
      update room_stock set qty = qty - 1 where room_id = p_room and food_id = p_food and qty > 0;
      if not found then raise exception '%หมดแล้ว', f.name; end if;
      r.fullness   := least(100, r.fullness + f.full_gain * t.feed_full);
      r.energy := least(100, r.energy + f.energy_gain);
      r.love   := least(100, r.love + f.love_gain + case when r.favorite_food = f.id then 6 else 0 end + t.feed_love);
      label := 'ป้อน' || f.name;
    when 'play' then
      r.love := least(100, r.love + t.play_love);
      r.energy := greatest(0, r.energy - t.play_energy);
      r.fullness := greatest(0, r.fullness - 3);
      label := 'เล่นบอลด้วย';
    when 'pet' then
      r.love := least(100, r.love + t.pet_love);
      label := case when random() < 0.25 then 'ลูบหัว' end;  -- log only now and then
    when 'clean' then
      r.clean := least(100, r.clean + 50);
      r.love  := least(100, r.love + t.clean_love);
      r.poops := '[]';
      r.poop_clock := 0;  -- start the poop timer over, or one drops right after cleaning
      label := 'อาบน้ำให้';
    when 'sleep' then r.asleep := true;  r.slept_at := now(); label := 'พาเข้านอน';
    when 'wake'  then r.asleep := false; label := 'ปลุก';
    else raise exception 'unknown action %', p_action;
  end case;

  update rooms set fullness = r.fullness, energy = r.energy, love = r.love, clean = r.clean, asleep = r.asleep,
                   poops = r.poops, poop_clock = r.poop_clock, hospital_until = r.hospital_until,
                   hospital_for = r.hospital_for, sulk_until = r.sulk_until, slept_at = r.slept_at, updated_at = r.updated_at
  where id = p_room;
  if label is not null then
    insert into room_events (room_id, user_id, user_name, text) values (p_room, me.id, me.name, label);
  end if;
  return r;
end $$;

-- buy food into a room's shared stock with your own coins
create function public.buy_food(p_room text, p_food text, p_qty int default 1)
returns int language plpgsql security definer set search_path = public as $$
declare
  f public.foods;
  me public.profiles;
  n int := greatest(1, least(20, p_qty));
begin
  select * into f from foods where id = p_food;
  if f.id is null then raise exception 'no such food'; end if;
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  if me.coins < f.price * n then raise exception 'เหรียญไม่พอ'; end if;

  update profiles set coins = coins - f.price * n where id = me.id;
  insert into room_stock (room_id, food_id, qty) values (p_room, p_food, n)
    on conflict (room_id, food_id) do update set qty = room_stock.qty + excluded.qty;
  insert into room_events (room_id, user_id, user_name, text)
    values (p_room, me.id, me.name, 'ซื้อ' || f.name || ' ×' || n || ' เข้าคลัง');
  return me.coins - f.price * n;
end $$;

-- pay out a mini-game (30 a round, 300 a day). The score comes from the client: before
-- going public, also check e.g. that a round lasted long enough (store a start token).
create function public.claim_reward(p_game text, p_score int)
returns int language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
  granted int;
begin
  select * into me from profiles where id = auth.uid() for update;
  if me.id is null then raise exception 'not signed in'; end if;
  if me.earned_day <> current_date then
    me.earned_today := 0;
  end if;
  granted := greatest(0, least(30, p_score, 300 - me.earned_today));
  update profiles
    set coins = coins + granted, earned_today = me.earned_today + granted, earned_day = current_date
    where id = me.id;
  insert into game_plays (user_id, game, score, coins) values (me.id, p_game, p_score, granted);
  return granted;
end $$;

create function public.rename_me(p_name text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update profiles set name = left(btrim(p_name), 16) where id = auth.uid() and btrim(p_name) <> '';
end $$;

-- admin: reset every kid to full (the hidden "hold the coins 5 s" window). The code is checked
-- here on the server, against app_secrets, which no player can read (RLS on, no policy).
-- !! After running this file, set your own code (don't keep the placeholder, and don't write the real
-- code in this file, it's in the repository):
--   update public.app_secrets set value = 'your secret code' where key = 'admin_code';
create table public.app_secrets (
  key   text primary key,
  value text not null
);
insert into public.app_secrets (key, value) values ('admin_code', 'CHANGE-ME-' || gen_random_uuid());

create function public.admin_reset(p_code text)
returns void language plpgsql security definer set search_path = public as $$
declare
  me public.profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null then raise exception 'not signed in'; end if;
  if not exists (select 1 from app_secrets where key = 'admin_code' and value = p_code) then
    raise exception 'รหัสไม่ถูกต้อง';
  end if;
  update rooms set fullness = 100, energy = 100, love = 100, clean = 100, asleep = false, poops = '[]',
                   poop_clock = 0, hospital_until = null, hospital_for = null, sulk_until = null,
                   updated_at = now()
  where true;
  insert into room_events (room_id, user_id, user_name, text)
  select id, me.id, me.name, 'แอดมินรีเซ็ตให้เต็มทุกหลอด' from rooms;
end $$;

-- ---------------------------------------------------------------- security

alter table public.profiles    enable row level security;
alter table public.foods       enable row level security;
alter table public.rooms       enable row level security;
alter table public.room_stock  enable row level security;
alter table public.traits      enable row level security;
alter table public.room_events enable row level security;
alter table public.game_plays  enable row level security;
alter table public.app_secrets enable row level security;  -- no policy: nobody reads it directly

-- table access for signed-in players (newer Supabase projects don't grant it by itself);
-- RLS below still limits it to reading, and writes only go through the functions
grant usage on schema public to anon, authenticated;
grant select on public.foods, public.rooms, public.room_stock, public.room_events, public.profiles,
  public.traits, public.game_plays to authenticated;

-- everyone signed in can read the shared world; nobody writes directly (functions only)
create policy "read foods"  on public.foods       for select to authenticated using (true);
create policy "read rooms"  on public.rooms       for select to authenticated using (true);
create policy "read stock"  on public.room_stock  for select to authenticated using (true);
create policy "read traits" on public.traits      for select to authenticated using (true);
create policy "read events" on public.room_events for select to authenticated using (true);
create policy "read names"  on public.profiles    for select to authenticated using (true);
create policy "own plays"   on public.game_plays  for select to authenticated using (user_id = auth.uid());

revoke all on function public.room_act, public.buy_food, public.claim_reward, public.rename_me, public.admin_reset from public, anon;
grant execute on function public.room_act, public.buy_food, public.claim_reward, public.rename_me, public.admin_reset to authenticated;

-- live updates for everyone in a room
alter publication supabase_realtime add table public.rooms, public.room_stock, public.room_events;
