/**
 * Where shared data lives. The UI only talks to the `Backend` interface, so the local version
 * below can later be swapped for Supabase (tables + RPC functions in supabase/schema.sql)
 * without touching the screens.
 *
 * Local version: everything is kept in localStorage. Other tabs of the same browser see changes
 * straight away (storage event), which is a handy way to try "two people in one room".
 */
import { useEffect, useState } from 'react'
import { CHARACTERS, getChar, type CharId } from '../sprites'
import { FAVORITE, food, FOODS, type FoodId } from './foods'
import {
  advance, apply, check, DAILY_COIN_CAP, GAME_COIN_CAP, newRoom, refusalText, START_COINS,
  type PetAction, type RoomState,
} from './rules'
import { testCaseRooms } from './testCases'
import { emptyTotals, raceStatus, RACE_GOAL, RACE_HOURS, TEST_RACE, type Race } from './race'
import { createSupabaseBackend } from './supabaseBackend'

export interface Profile {
  id: string
  name: string
  coins: number
  /** coins earned from games on `day` */
  earnedToday: number
  day: string
  /** silver for the race: only earned while a race is on, reset when the next one opens */
  silver: number
  /** silver earned from games on `silverDay` (same daily cap as gold) */
  silverToday: number
  silverDay: string
}

/** the day the daily caps count by (UTC, the same as the server's current_date) */
export const capDay = () => new Date().toISOString().slice(0, 10)
/** a daily count that still belongs to today (a count from an earlier day is 0) */
export const countToday = (n: number, day: string) => (day === capDay() ? n : 0)

/** what a mini-game paid */
export interface Reward {
  gold: number
  silver: number
}

export interface RoomEvent {
  id: string
  userName: string
  text: string
  at: number
}

export type Stock = Record<FoodId, number>

export interface RoomData {
  state: RoomState
  stock: Stock
  events: RoomEvent[]
}

export type Result = { ok: true } | { ok: false; reason: string }

export interface Backend {
  /** resolves once the data is loaded (online: signed in and fetched); rejects if it can't connect */
  ready: Promise<void>
  /** current data; call `subscribe` to hear about changes (yours, other tabs, other people) */
  profile(): Profile
  rooms(): Record<CharId, RoomData>
  subscribe(fn: () => void): () => void
  rename(name: string): Promise<Result>
  act(room: CharId, action: PetAction): Promise<Result>
  buy(room: CharId, food: FoodId, qty: number): Promise<Result>
  /** pay out a mini-game; returns the gold (and, in a race, silver) actually granted (daily caps) */
  reward(game: string, score: number): Promise<Reward>
  /** admin only: every kid back to full (100 on every gauge), awake, clean, no hospital / sulking */
  resetAll(code: string): Promise<Result>
  /** the race (see race.ts) */
  race(): Race
  /** drop your silver into a kid's room (only while a race is on) */
  donate(room: CharId, amount: number): Promise<Result>
  /** admin only: open a race (everything starts from 0); `test` = a short try-out race */
  startRace(code: string, test?: boolean): Promise<Result>
}

/**
 * Admin code for resetAll in the LOCAL (offline) version only, from .env.local:
 *   VITE_LOCAL_ADMIN_CODE=...
 * (not set = the admin reset is off offline). Online, the server checks the code instead
 * (public.app_secrets in Supabase), so it never sits in the page or in the repository.
 */
const ADMIN_CODE = (import.meta.env.VITE_LOCAL_ADMIN_CODE as string | undefined) || ''

// ---------------------------------------------------------------- local backend

const ROOMS_KEY = 'pet-rooms-v1'
const PROFILE_KEY = 'pet-profile-v1'
const RACE_KEY = 'pet-race-v1'
const MAX_EVENTS = 30

const today = capDay
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7)

function emptyStock(): Stock {
  return Object.fromEntries(FOODS.map((f) => [f.id, 0])) as Stock
}

function freshRoom(id: CharId): RoomData {
  const stock = emptyStock()
  stock.grass = 3
  stock[FAVORITE[id]] += 2
  return { state: newRoom(id), stock, events: [] }
}

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJSON(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    /* storage full or blocked: keep going in memory */
  }
}

/** make stored data safe to use (missing rooms, foods added later, hand edits) */
function fixRooms(raw: Partial<Record<CharId, Partial<RoomData>>> | null): Record<CharId, RoomData> {
  const out = {} as Record<CharId, RoomData>
  for (const c of CHARACTERS) {
    const r = raw?.[c.id]
    const base = freshRoom(c.id)
    if (!r || !r.state || !r.state.stats) {
      out[c.id] = base
      continue
    }
    const stock = emptyStock()
    for (const f of FOODS) stock[f.id] = Math.max(0, Math.floor(Number(r.stock?.[f.id]) || 0))
    // saves from before the menu changed: carry similar food over so nobody loses what they bought
    const old = (r.stock ?? {}) as Record<string, number>
    if (!('grass' in old) && ('carrot' in old || 'apple' in old)) {
      const n = (k: string) => Math.max(0, Math.floor(Number(old[k]) || 0))
      stock.grass += n('carrot') + n('apple')
      stock.rice += n('milk')
      stock.salmon += n('fish')
    }
    // bananas left from before water replaced them
    if (!('water' in old) && 'banana' in old) stock.water += Math.max(0, Math.floor(Number(old.banana) || 0))
    const st = r.state
    out[c.id] = {
      state: {
        ...base.state,
        ...st,
        roomId: c.id,
        stats: { ...base.state.stats, ...st.stats },
        poops: Array.isArray(st.poops) ? st.poops.filter(Number.isFinite) : [],
        updatedAt: Number(st.updatedAt) || Date.now(),
      },
      stock,
      events: Array.isArray(r.events) ? r.events.slice(0, MAX_EVENTS) : [],
    }
  }
  return out
}

function fixProfile(p: Partial<Profile> | null): Profile {
  const d = today()
  const base: Profile = {
    id: uid(),
    name: `ผู้เลี้ยง${Math.floor(1000 + Math.random() * 9000)}`,
    coins: START_COINS,
    earnedToday: 0,
    day: d,
    silver: 0,
    silverToday: 0,
    silverDay: d,
  }
  if (!p) return base
  const out: Profile = {
    id: typeof p.id === 'string' && p.id ? p.id : base.id,
    name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 16) : base.name,
    coins: Math.max(0, Math.floor(Number(p.coins) || 0)),
    earnedToday: Math.max(0, Number(p.earnedToday) || 0),
    day: typeof p.day === 'string' ? p.day : d,
    silver: Math.max(0, Math.floor(Number(p.silver) || 0)),
    silverToday: Math.max(0, Number(p.silverToday) || 0),
    silverDay: typeof p.silverDay === 'string' ? p.silverDay : d,
  }
  if (out.day !== d) {
    out.day = d
    out.earnedToday = 0
  }
  if (out.silverDay !== d) {
    out.silverDay = d
    out.silverToday = 0
  }
  return out
}

function fixRace(raw: Partial<Race> | null): Race {
  const totals = emptyTotals()
  for (const id of Object.keys(totals) as CharId[]) {
    const t = raw?.totals?.[id]
    if (t) totals[id] = { silver: Math.max(0, Math.floor(Number(t.silver) || 0)), at: Number(t.at) || 0 }
  }
  const i = raw?.info
  const info = i && Number.isFinite(i.startedAt) && Number.isFinite(i.endsAt)
    ? { startedAt: i.startedAt, endsAt: i.endsAt, goal: Number(i.goal) || RACE_GOAL, winner: i.winner ?? null, finishedAt: i.finishedAt ?? null }
    : null
  return { info, totals }
}

const ACTION_TEXT: Record<PetAction['type'], string> = {
  feed: 'ป้อน',
  play: 'เล่นบอลด้วย',
  pet: 'ลูบหัว',
  clean: 'อาบน้ำให้',
  sleep: 'พาเข้านอน',
  wake: 'ปลุก',
}

export function createLocalBackend(): Backend {
  let rooms = fixRooms(readJSON(ROOMS_KEY))
  // ?test in the address: put every kid into a different case to try by hand (see testCases.ts)
  const tested = testCaseRooms(rooms)
  if (tested) {
    rooms = tested
    writeJSON(ROOMS_KEY, rooms)
  }
  let profile = fixProfile(readJSON(PROFILE_KEY))
  writeJSON(PROFILE_KEY, profile)
  let race = fixRace(readJSON(RACE_KEY))
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((fn) => fn())

  // other tabs changed something
  window.addEventListener('storage', (e) => {
    if (e.key === ROOMS_KEY) rooms = fixRooms(readJSON(ROOMS_KEY))
    else if (e.key === PROFILE_KEY) profile = fixProfile(readJSON(PROFILE_KEY))
    else if (e.key === RACE_KEY) race = fixRace(readJSON(RACE_KEY))
    else return
    emit()
  })

  /** read-modify-write on the freshest copy, like a database transaction */
  const updateRooms = (fn: (r: Record<CharId, RoomData>) => Result): Result => {
    rooms = fixRooms(readJSON(ROOMS_KEY) ?? rooms)
    const res = fn(rooms)
    if (res.ok) {
      writeJSON(ROOMS_KEY, rooms)
      emit()
    }
    return res
  }
  const updateProfile = (fn: (p: Profile) => Result): Result => {
    profile = fixProfile(readJSON(PROFILE_KEY) ?? profile)
    const res = fn(profile)
    if (res.ok) {
      writeJSON(PROFILE_KEY, profile)
      emit()
    }
    return res
  }
  const updateRace = (fn: (r: Race) => Result): Result => {
    race = fixRace(readJSON(RACE_KEY) ?? race)
    const res = fn(race)
    if (res.ok) {
      writeJSON(RACE_KEY, race)
      emit()
    }
    return res
  }
  const log = (r: RoomData, text: string) => {
    r.events = [{ id: uid(), userName: profile.name, text, at: Date.now() }, ...r.events].slice(0, MAX_EVENTS)
  }

  return {
    ready: Promise.resolve(),
    profile: () => profile,
    rooms: () => rooms,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    async rename(name) {
      const v = name.trim().slice(0, 16)
      if (!v) return { ok: false, reason: 'ชื่อว่างไม่ได้' }
      return updateProfile((p) => {
        p.name = v
        return { ok: true }
      })
    },

    async act(roomId, action) {
      return updateRooms((all) => {
        const r = all[roomId]
        const now = Date.now()
        const cur = advance(r.state, now)
        const no = check(cur, action)
        if (no) return { ok: false, reason: refusalText(no, getChar(roomId).defaultName, cur) }
        if (action.type === 'feed') {
          if ((r.stock[action.food] ?? 0) < 1) return { ok: false, reason: `${food(action.food).name}หมดแล้ว` }
          r.stock[action.food] -= 1
        }
        r.state = apply(cur, action)
        // petting happens a lot: only log it now and then
        if (action.type !== 'pet' || Math.random() < 0.25) {
          log(r, action.type === 'feed' ? `ป้อน${food(action.food).name}` : ACTION_TEXT[action.type])
        }
        return { ok: true }
      })
    },

    async resetAll(code) {
      if (!ADMIN_CODE || code !== ADMIN_CODE) return { ok: false, reason: '❌️❌️❌️❌️❌️❌️❌️' }
      return updateRooms((all) => {
        const now = Date.now()
        for (const id of Object.keys(all) as CharId[]) {
          all[id].state = {
            ...newRoom(id, now),
            stats: { full: 100, energy: 100, love: 100, clean: 100 },
            hospitalUntil: null,
            hospitalFor: null,
            sulkUntil: null,
          }
          log(all[id], 'แอดมินรีเซ็ตให้เต็มทุกหลอด')
        }
        return { ok: true }
      })
    },

    async buy(roomId, foodId, qty) {
      const f = food(foodId)
      const n = Math.max(1, Math.min(20, Math.floor(qty)))
      const cost = f.price * n
      const paid = updateProfile((p) => {
        if (p.coins < cost) return { ok: false, reason: 'เหรียญไม่พอ' }
        p.coins -= cost
        return { ok: true }
      })
      if (!paid.ok) return paid
      return updateRooms((all) => {
        all[roomId].stock[foodId] += n
        log(all[roomId], `ซื้อ${f.name} ×${n} เข้าคลัง`)
        return { ok: true }
      })
    },

    async reward(_game, score) {
      const out = { gold: 0, silver: 0 }
      race = fixRace(readJSON(RACE_KEY) ?? race)
      const live = raceStatus(race.info) === 'live'
      updateProfile((p) => {
        out.gold = Math.max(0, Math.min(GAME_COIN_CAP, Math.floor(score), DAILY_COIN_CAP - p.earnedToday))
        p.coins += out.gold
        p.earnedToday += out.gold
        // silver only while a race is on
        if (live) {
          out.silver = Math.max(0, Math.min(GAME_COIN_CAP, Math.floor(score), DAILY_COIN_CAP - p.silverToday))
          p.silver += out.silver
          p.silverToday += out.silver
        }
        return { ok: true }
      })
      return out
    },

    race: () => race,

    async donate(roomId, amount) {
      const n = Math.floor(amount)
      race = fixRace(readJSON(RACE_KEY) ?? race)
      if (raceStatus(race.info) !== 'live') return { ok: false, reason: 'ตอนนี้ไม่มีการแข่งขันน้า' }
      if (!(n >= 1)) return { ok: false, reason: 'จำนวนไม่ถูกต้อง' }
      const paid = updateProfile((p) => {
        if (p.silver < n) return { ok: false, reason: 'เหรียญเงินไม่พอ' }
        p.silver -= n
        return { ok: true }
      })
      if (!paid.ok) return paid
      let total = 0
      updateRace((r) => {
        const t = r.totals[roomId]
        t.silver += n
        t.at = Date.now()
        total = t.silver
        if (r.info && total >= r.info.goal && !r.info.winner) {
          r.info.winner = roomId
          r.info.finishedAt = Date.now()
        }
        return { ok: true }
      })
      const goal = race.info?.goal ?? RACE_GOAL
      if (n >= 10 || total >= goal) {
        updateRooms((all) => {
          log(all[roomId], `หยอดเหรียญเงิน ×${n}${total >= goal ? ' ถึงเส้นชัย!' : ''}`)
          return { ok: true }
        })
      }
      return { ok: true }
    },

    async startRace(code, test = false) {
      if (!ADMIN_CODE || code !== ADMIN_CODE) return { ok: false, reason: '❌️❌️❌️❌️❌️❌️❌️' }
      // offline there is only this player: their silver starts from 0 too
      updateProfile((p) => {
        p.silver = 0
        p.silverToday = 0
        return { ok: true }
      })
      const now = Date.now()
      return updateRace((r) => {
        r.totals = emptyTotals()
        r.info = {
          startedAt: now,
          endsAt: now + (test ? TEST_RACE.minutes * 60_000 : RACE_HOURS * 3_600_000),
          goal: test ? TEST_RACE.goal : RACE_GOAL,
          winner: null,
          finishedAt: null,
        }
        return { ok: true }
      })
    },
  }
}

/**
 * Online (Supabase) when the keys are set in .env.local / the host's settings:
 *   VITE_SUPABASE_URL=https://xxxx.supabase.co
 *   VITE_SUPABASE_ANON_KEY=eyJ...   (the public "anon" / publishable key, never the service key)
 * otherwise the local version, kept in this browser only.
 */
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined
export const ONLINE = !!(SUPABASE_URL && SUPABASE_KEY)
export const backend: Backend = ONLINE ? createSupabaseBackend(SUPABASE_URL!, SUPABASE_KEY!) : createLocalBackend()

/** re-render on every backend change and once a second (stats are worked out from the clock) */
export function useBackend(tickMs = 1000) {
  const [, setN] = useState(0)
  useEffect(() => {
    const off = backend.subscribe(() => setN((n) => n + 1))
    const id = window.setInterval(() => setN((n) => n + 1), tickMs)
    return () => {
      off()
      window.clearInterval(id)
    }
  }, [tickMs])
  const now = Date.now()
  const raw = backend.rooms()
  const rooms = Object.fromEntries(
    (Object.keys(raw) as CharId[]).map((id) => [id, { ...raw[id], state: advance(raw[id].state, now) }]),
  ) as Record<CharId, RoomData>
  return { profile: backend.profile(), rooms, race: backend.race() }
}
