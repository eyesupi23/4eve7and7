/**
 * The shared online version of the Backend: everybody plays in the same rooms.
 * Tables and server functions are in supabase/schema.sql. Players sign in anonymously
 * (turn on "Allow anonymous sign-ins" in the Supabase dashboard).
 *
 * The screens read from the cache below (synchronous, like the local version); it is loaded once
 * at start (`ready`) and kept up to date with Supabase Realtime, so a change by anyone shows up for
 * everyone. Every write goes through a server function, which checks the rules again.
 */
import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import { CHARACTERS, getChar, type CharId } from '../sprites'
import { FOODS, type FoodId } from './foods'
import { advance, check, refusalText, type RoomState } from './rules'
import type { Backend, Profile, RoomData, RoomEvent, Stock } from './backend'
import { emptyTotals, type Race } from './race'

const MAX_EVENTS = 30

type RoomRow = {
  id: CharId
  fullness: number
  energy: number
  love: number
  clean: number
  asleep: boolean
  poops: number[] | null
  poop_clock: number
  updated_at: string
  hospital_until: string | null
  hospital_for: 'energy' | 'full' | null
  sulk_until: string | null
  slept_at: string | null
}
type StockRow = { room_id: CharId; food_id: FoodId; qty: number }
type EventRow = { id: number; room_id: CharId; user_name: string; text: string; created_at: string }
type ProfileRow = {
  id: string; name: string; coins: number; earned_today: number; earned_day: string
  // from race.sql (missing until it has been run)
  silver?: number; silver_today?: number; silver_day?: string
}
type RaceRow = { id: number; started_at: string | null; ends_at: string | null; goal: number; winner: CharId | null; finished_at: string | null }
type RaceRoomRow = { room_id: CharId; silver: number; updated_at: string }

const ms = (t: string | null) => (t ? Date.parse(t) : null)

function toState(r: RoomRow): RoomState {
  return {
    roomId: r.id,
    stats: { full: r.fullness, energy: r.energy, love: r.love, clean: r.clean },
    asleep: r.asleep,
    poops: Array.isArray(r.poops) ? r.poops.filter(Number.isFinite) : [],
    poopClock: r.poop_clock,
    updatedAt: Date.parse(r.updated_at),
    hospitalUntil: ms(r.hospital_until),
    hospitalFor: r.hospital_for,
    sulkUntil: ms(r.sulk_until),
    sleptAt: ms(r.slept_at),
  }
}
const toEvent = (e: EventRow): RoomEvent => ({ id: String(e.id), userName: e.user_name, text: e.text, at: Date.parse(e.created_at) })
const toProfile = (p: ProfileRow): Profile => ({
  id: p.id, name: p.name, coins: p.coins, earnedToday: p.earned_today, day: p.earned_day,
  silver: p.silver ?? 0, silverToday: p.silver_today ?? 0, silverDay: p.silver_day ?? p.earned_day,
})
const emptyStock = () => Object.fromEntries(FOODS.map((f) => [f.id, 0])) as Stock

export function createSupabaseBackend(url: string, key: string): Backend {
  const sb = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
  const listeners = new Set<() => void>()
  const emit = () => listeners.forEach((fn) => fn())

  let me: Profile = { id: '', name: 'ผู้เลี้ยง', coins: 0, earnedToday: 0, day: '', silver: 0, silverToday: 0, silverDay: '' }
  let race: Race = { info: null, totals: emptyTotals() }
  const putRace = (r: RaceRow) => {
    race = {
      ...race,
      info: r.started_at && r.ends_at
        ? { startedAt: Date.parse(r.started_at), endsAt: Date.parse(r.ends_at), goal: r.goal, winner: r.winner, finishedAt: ms(r.finished_at) }
        : null,
    }
  }
  const putRaceRoom = (r: RaceRoomRow) => {
    if (!race.totals[r.room_id]) return
    race = { ...race, totals: { ...race.totals, [r.room_id]: { silver: r.silver, at: Date.parse(r.updated_at) } } }
  }
  /** the race tables come from race.sql: until it has been run there is simply no race */
  const loadRace = async () => {
    const [{ data: r, error: e1 }, { data: rr, error: e2 }] = await Promise.all([
      sb.from('race').select('*').eq('id', 1).maybeSingle(),
      sb.from('race_rooms').select('*'),
    ])
    if (e1 || e2) return
    if (r) putRace(r as RaceRow)
    for (const x of (rr ?? []) as RaceRoomRow[]) putRaceRoom(x)
  }
  const rooms = {} as Record<CharId, RoomData>
  for (const c of CHARACTERS) {
    rooms[c.id] = {
      state: { roomId: c.id, stats: { full: 70, energy: 80, love: 60, clean: 90 }, asleep: false, poops: [], poopClock: 0, updatedAt: Date.now() },
      stock: emptyStock(),
      events: [],
    }
  }

  const loadProfile = async () => {
    const { data, error } = await sb.from('profiles').select('*').eq('id', me.id).single()
    if (error) throw error
    me = toProfile(data as ProfileRow)
  }
  const loadStock = async (room?: CharId) => {
    let q = sb.from('room_stock').select('*')
    if (room) q = q.eq('room_id', room)
    const { data, error } = await q
    if (error) throw error
    for (const s of (data ?? []) as StockRow[]) if (rooms[s.room_id]) rooms[s.room_id].stock[s.food_id] = s.qty
  }
  const putRoom = (r: RoomRow) => {
    if (rooms[r.id]) rooms[r.id].state = toState(r)
  }

  let channel: RealtimeChannel | null = null
  const ready = (async () => {
    // sign in (anonymous; the session is kept, so a player stays the same person on this device)
    let { data: { session } } = await sb.auth.getSession()
    if (!session) {
      const { data, error } = await sb.auth.signInAnonymously()
      if (error) throw error
      session = data.session
    }
    me.id = session!.user.id
    // the profile row is made by a trigger on sign-up: try a few times in case it's a moment late
    for (let i = 0; ; i++) {
      try {
        await loadProfile()
        break
      } catch (e) {
        if (i >= 4) throw e
        await new Promise((r) => setTimeout(r, 400))
      }
    }
    const [{ data: rs, error: re }, { data: ev, error: ee }] = await Promise.all([
      sb.from('rooms').select('*'),
      sb.from('room_events').select('*').order('created_at', { ascending: false }).limit(CHARACTERS.length * MAX_EVENTS),
    ])
    if (re) throw re
    if (ee) throw ee
    for (const r of (rs ?? []) as RoomRow[]) putRoom(r)
    for (const e of ((ev ?? []) as EventRow[]).reverse()) {
      const room = rooms[e.room_id]
      if (room) room.events = [toEvent(e), ...room.events].slice(0, MAX_EVENTS)
    }
    await loadStock()
    await loadRace()

    // live: anyone's change to a room, its pantry or its log
    channel = sb
      .channel('world')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms' }, (p) => {
        putRoom(p.new as RoomRow)
        emit()
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_stock' }, (p) => {
        const s = p.new as StockRow
        if (s?.room_id && rooms[s.room_id]) {
          rooms[s.room_id].stock[s.food_id] = s.qty
          emit()
        }
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'race' }, (p) => {
        const before = race.info?.startedAt
        putRace(p.new as RaceRow)
        emit()
        // a new race: everybody's silver went back to 0
        if (race.info?.startedAt !== before) loadProfile().then(emit, () => {})
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'race_rooms' }, (p) => {
        putRaceRoom(p.new as RaceRoomRow)
        emit()
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'room_events' }, (p) => {
        const e = p.new as EventRow
        const room = rooms[e.room_id]
        if (room && !room.events.some((x) => x.id === String(e.id))) {
          room.events = [toEvent(e), ...room.events].slice(0, MAX_EVENTS)
          emit()
        }
      })
      .subscribe()
    emit()
  })()

  /** the server's refusal / error, as a message for the player */
  const reason = (e: { message?: string } | null) => e?.message || 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้งน้า'

  return {
    ready,
    profile: () => me,
    rooms: () => rooms,
    subscribe(fn) {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    async rename(name) {
      const { error } = await sb.rpc('rename_me', { p_name: name })
      if (error) return { ok: false, reason: reason(error) }
      me = { ...me, name: name.trim().slice(0, 16) || me.name }
      emit()
      return { ok: true }
    },

    async act(roomId, action) {
      // same check as the server first, so the refusal can use the kid's name
      const cur = advance(rooms[roomId].state)
      const no = check(cur, action)
      if (no) return { ok: false, reason: refusalText(no, getChar(roomId).defaultName, cur) }
      const { data, error } = await sb.rpc('room_act', {
        p_room: roomId,
        p_action: action.type,
        p_food: action.type === 'feed' ? action.food : null,
      })
      if (error) return { ok: false, reason: reason(error) }
      putRoom(data as RoomRow)
      if (action.type === 'feed') {
        const s = rooms[roomId].stock
        s[action.food] = Math.max(0, (s[action.food] ?? 0) - 1)
      }
      emit()
      return { ok: true }
    },

    async buy(roomId, foodId, qty) {
      const { data, error } = await sb.rpc('buy_food', { p_room: roomId, p_food: foodId, p_qty: qty })
      if (error) return { ok: false, reason: reason(error) }
      me = { ...me, coins: Number(data) }
      rooms[roomId].stock[foodId] = (rooms[roomId].stock[foodId] ?? 0) + qty
      emit()
      return { ok: true }
    },

    async reward(game, score) {
      const { data, error } = await sb.rpc('claim_reward', { p_game: game, p_score: Math.max(0, Math.floor(score)) })
      if (error) return { gold: 0, silver: 0 }
      await loadProfile().catch(() => {})
      emit()
      // {gold, silver} since race.sql; a plain number before it
      if (data && typeof data === 'object') {
        const d = data as { gold?: number; silver?: number }
        return { gold: Number(d.gold) || 0, silver: Number(d.silver) || 0 }
      }
      return { gold: Number(data) || 0, silver: 0 }
    },

    race: () => race,

    async donate(roomId, amount) {
      const n = Math.floor(amount)
      const { data, error } = await sb.rpc('donate_silver', { p_room: roomId, p_amount: n })
      if (error) return { ok: false, reason: reason(error) }
      me = { ...me, silver: Number(data) }
      const t = race.totals[roomId]
      // shown straight away; the realtime update brings the real total
      race = { ...race, totals: { ...race.totals, [roomId]: { silver: t.silver + n, at: Date.now() } } }
      await loadRace()
      emit()
      return { ok: true }
    },

    async startRace(code, test = false) {
      const { error } = await sb.rpc('start_race', { p_code: code, p_test: test })
      if (error) return { ok: false, reason: reason(error) }
      race = { info: null, totals: emptyTotals() }
      await Promise.all([loadRace(), loadProfile().catch(() => {})])
      emit()
      return { ok: true }
    },

    async resetAll(code) {
      const { error } = await sb.rpc('admin_reset', { p_code: code })
      if (error) return { ok: false, reason: reason(error) }
      const { data } = await sb.from('rooms').select('*')
      for (const r of (data ?? []) as RoomRow[]) putRoom(r)
      emit()
      return { ok: true }
    },
  }
}
