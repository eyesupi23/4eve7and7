/**
 * Game rules shared by everyone in a room. Pure functions only, so the same rules can run on
 * the server (see supabase/schema.sql, which mirrors these numbers).
 *
 * A room stores its stats together with `updatedAt`; the current values are always worked out
 * from the time that has passed, so pets keep living while nobody has the page open.
 */
import type { CharId } from '../sprites'
import { FAVORITE, FAVORITE_BONUS, food, type FoodId } from './foods'
import { traitOf } from './traits'

export type StatKey = 'full' | 'energy' | 'love' | 'clean'
export type Stats = Record<StatKey, number>

export interface RoomState {
  roomId: CharId
  stats: Stats
  asleep: boolean
  /** x position (0–100) of each poop */
  poops: number[]
  /** minutes since the last poop */
  poopClock: number
  /** ms timestamp the stats above are true for */
  updatedAt: number
  /** passed out (energy or ความอิ่ม hit 0): the room is closed until this time (ms), stats on hold */
  hospitalUntil?: number | null
  /** which gauge ran out, it comes back at RECOVER_TO */
  hospitalFor?: 'energy' | 'full' | null
  /** ความสุข hit 0: won't be patted until this time (ms) */
  sulkUntil?: number | null
  /** when it was last put to bed (ms), for the WAKE_MIN wait */
  sleptAt?: number | null
}

/** change per hour: slow on purpose, a room is looked after by many people */
export const RATES: Record<'awake' | 'asleep', Stats> = {
  awake: { full: -6, energy: -2, love: -5, clean: -1.5 },
  asleep: { full: -3, energy: 120, love: -2, clean: -0.5 },
}
export const POOP_EVERY_MIN = 150
export const MAX_POOPS = 3
/** extra clean lost per hour for each poop on the floor */
export const POOP_DIRT = 1.5
/** minutes in hospital after a gauge runs out (energy: passed out from no sleep, full: fainted from hunger) */
export const HOSPITAL_MIN: Record<'energy' | 'full', number> = { energy: 30, full: 20 }
/** where that gauge comes back after the hospital */
export const RECOVER_TO = 40
/** minutes of sulking after ความสุข runs out, and where it comes back */
export const SULK_MIN = 15
export const SULK_RECOVER_TO = 20
/** bedtime rules (so players don't keep waking / tucking in each other's kid):
 *  can be put to bed only below `sleepBelow` energy, woken only at `wakeAt` or more AND after WAKE_MIN */
export const SLEEP_RULES = { normal: { sleepBelow: 30, wakeAt: 50 }, sleepy: { sleepBelow: 50, wakeAt: 90 } }
export const WAKE_MIN = 15
export const sleepRules = (roomId: CharId) => SLEEP_RULES[traitOf(roomId).sleepy ? 'sleepy' : 'normal']
/** minutes until it may be woken (0 = now), Infinity while energy is still under wakeAt */
export function wakeWait(s: RoomState, now = Date.now()) {
  const lock = s.sleptAt ? Math.max(0, (s.sleptAt + WAKE_MIN * 60000 - now) / 60000) : 0
  return s.stats.energy < sleepRules(s.roomId).wakeAt ? Infinity : lock
}

/** longest gap that is simulated (older rooms just stay at the bottom) */
const MAX_GAP_MIN = 7 * 24 * 60

export const clamp = (n: number) => Math.max(0, Math.min(100, n))
const round1 = (n: number) => Math.round(n * 10) / 10

export function newRoom(roomId: CharId, now = Date.now()): RoomState {
  return {
    roomId,
    stats: { full: 70, energy: 80, love: 60, clean: 90 },
    asleep: false,
    poops: [],
    poopClock: 0,
    updatedAt: now,
  }
}

/** small deterministic random number 0–1, so every client and the server agree */
function hash01(seed: string) {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return ((h >>> 0) % 10000) / 10000
}

/** the room as it is at `now` */
export function advance(s: RoomState, now = Date.now()): RoomState {
  let left = Math.min(MAX_GAP_MIN, Math.max(0, (now - s.updatedAt) / 60000))
  if (left <= 0) return s
  const stats = { ...s.stats }
  let { asleep, poopClock } = s
  let poops = s.poops
  let hospitalUntil = s.hospitalUntil ?? null
  let hospitalFor = s.hospitalFor ?? null
  let sulkUntil = s.sulkUntil ?? null
  let t = s.updatedAt
  const tr = traitOf(s.roomId)
  // after a long gap (capped above) start from the oldest simulated moment
  if (now - t > left * 60000) t = now - left * 60000

  while (left > 1e-9) {
    // in hospital: everything is on hold until it's over, then the gauge that ran out comes back
    if (hospitalUntil !== null) {
      const m = Math.min(left, Math.max(0, (hospitalUntil - t) / 60000))
      left -= m
      t += m * 60000
      if (t >= hospitalUntil - 1) {
        if (hospitalFor) stats[hospitalFor] = Math.max(stats[hospitalFor], RECOVER_TO)
        hospitalUntil = null
        hospitalFor = null
      }
      continue
    }
    // sulking is over: cheer up a little (so it doesn't start sulking again right away)
    if (sulkUntil !== null && t >= sulkUntil - 1) {
      sulkUntil = null
      stats.love = Math.max(stats.love, SULK_RECOVER_TO)
    }

    let m = Math.min(10, left)
    if (sulkUntil !== null) m = Math.min(m, (sulkUntil - t) / 60000)
    const rate = asleep ? RATES.asleep : RATES.awake
    // personality: some stats run out faster (only losses are sped up, not sleep's energy gain)
    const per: Stats = { full: 0, energy: 0, love: 0, clean: 0 }
    ;(Object.keys(per) as StatKey[]).forEach((k) => (per[k] = (rate[k] < 0 ? rate[k] * (tr.decay?.[k] ?? 1) : rate[k]) / 60))
    per.clean -= (poops.length * POOP_DIRT * (tr.poopDirt ?? 1)) / 60

    // does energy / ความอิ่ม / ความสุข run out inside this step? stop exactly there
    const zeroIn = (k: StatKey) => (per[k] < 0 ? stats[k] / -per[k] : Infinity)
    const outE = !asleep ? zeroIn('energy') : Infinity
    const outF = zeroIn('full')
    const outL = sulkUntil === null ? zeroIn('love') : Infinity
    const first = Math.min(outE, outF, outL)
    if (first <= m) m = first

    ;(Object.keys(stats) as StatKey[]).forEach((k) => (stats[k] = clamp(stats[k] + per[k] * m)))
    left -= m
    t += m * 60000

    if (!asleep) {
      poopClock += m
      if (poopClock >= POOP_EVERY_MIN && stats.full > 25 && poops.length < MAX_POOPS) {
        poopClock = 0
        poops = [...poops, Math.round(12 + hash01(`${s.roomId}:${Math.round(t)}`) * 76)]
      }
    }

    if (first <= m + 1e-9 && first !== Infinity) {
      if (first === outE || first === outF) {
        // passed out: off to hospital
        const k = first === outE ? 'energy' : 'full'
        stats[k] = 0
        hospitalFor = k
        hospitalUntil = t + HOSPITAL_MIN[k] * 60000
        asleep = false
        continue
      }
      // nobody played with it: sulks
      stats.love = 0
      sulkUntil = t + SULK_MIN * 60000
    }
    if (asleep && stats.energy >= 100) asleep = false
  }
  if (hospitalUntil !== null && now >= hospitalUntil) {
    if (hospitalFor) stats[hospitalFor] = Math.max(stats[hospitalFor], RECOVER_TO)
    hospitalUntil = null
    hospitalFor = null
  }
  if (sulkUntil !== null && now >= sulkUntil) {
    sulkUntil = null
    stats.love = Math.max(stats.love, SULK_RECOVER_TO)
  }
  ;(Object.keys(stats) as StatKey[]).forEach((k) => (stats[k] = round1(stats[k])))
  return { ...s, stats, asleep, poops, poopClock: round1(poopClock), hospitalUntil, hospitalFor, sulkUntil, updatedAt: now }
}

/** closed for a hospital stay right now? */
export const inHospital = (s: RoomState, now = Date.now()) => !!s.hospitalUntil && now < s.hospitalUntil
/** sulking right now (can't be patted)? */
export const sulking = (s: RoomState, now = Date.now()) => !!s.sulkUntil && now < s.sulkUntil
/** minutes left, rounded up (for the signs) */
export const minutesLeft = (until: number | null | undefined, now = Date.now()) => Math.max(0, Math.ceil(((until ?? 0) - now) / 60000))

export type PetAction =
  | { type: 'feed'; food: FoodId }
  | { type: 'play' }
  | { type: 'pet' }
  | { type: 'clean' }
  | { type: 'sleep' }
  | { type: 'wake' }

export type Refusal = 'asleep' | 'full' | 'tired' | 'awake' | 'notSleepy' | 'stillSleepy' | 'clean' | 'hospital' | 'sulk'

/** what the pet says when it won't do something; `name` is the pet's name (e.g. เบนิ), `s` its room (for the bedtime numbers) */
export const refusalText = (no: Refusal, name: string, s?: RoomState, now = Date.now()): string =>
  ({
    asleep: `ชู่ว… ${name} หลับอยู่น้า~`,
    full: `${name} อิ่มแย้ววว`,
    tired: `${name} เหนื่อยแล้ว เล่นม่ายหวาย (っ˕ -｡)ᶻ 𝗓 𐰁`,
    awake: `${name} ตาสว่างอยู่เลยจ้า`,
    notSleepy: `${name} ยังไม่ง่วงเลย พาเข้านอนได้ตอนพลังต่ำกว่า ${s ? sleepRules(s.roomId).sleepBelow : 30}%`,
    stillSleepy: s ? stillSleepyText(name, s, now) : `${name} ยังง่วงอยู่เลย ขอนอนต่ออีกหน่อยน้า`,
    clean: `${name} ยังตัวหอมอยู่เลย 🫧⋆｡˚`,
    hospital: `${name} พักฟื้นอยู่ที่โรงพยาบาลน้า`,
    sulk: sulkText(name),
  })[no]

/** the closed room's sign: why it passed out */
export const hospitalText = (name: string, why: RoomState['hospitalFor']) =>
  why === 'full'
    ? `${name} สลบอยู่ เนื่องจากหิวจนหมดแรง ต้องการใช้เวลาพักฟื้นที่โรงพยาบาลสักครู่`
    : `${name} สลบอยู่ เนื่องจากพักผ่อนไม่เพียงพอ ต้องการใช้เวลาพักฟื้นที่โรงพยาบาลสักครู่`
/** why it can't be woken yet */
function stillSleepyText(name: string, s: RoomState, now: number) {
  const { wakeAt } = sleepRules(s.roomId)
  if (s.stats.energy < wakeAt) return `${name} ยังง่วงอยู่เลย ปลุกได้ตอนพลังถึง ${wakeAt}% ขอนอนต่ออีกหน่อยน้า`
  return `${name} เพิ่งหลับไป ปลุกได้อีกใน ${Math.ceil(wakeWait(s, now))} นาที`
}
/** the hint under the bed button: what's needed to press it */
export function bedHint(s: RoomState, now = Date.now()) {
  const { sleepBelow, wakeAt } = sleepRules(s.roomId)
  if (!s.asleep) return s.stats.energy < sleepBelow ? '' : `พาเข้านอนได้เมื่อพลังต่ำกว่า ${sleepBelow}%`
  const w = wakeWait(s, now)
  if (w === 0) return ''
  if (s.stats.energy < wakeAt) {
    const lockLeft = s.sleptAt ? Math.ceil((s.sleptAt + WAKE_MIN * 60000 - now) / 60000) : 0
    return `ปลุกได้เมื่อพลังถึง ${wakeAt}%` + (lockLeft > 0 ? ` และนอนครบ ${WAKE_MIN} นาที` : '')
  }
  return `ปลุกได้อีกใน ${Math.ceil(w)} นาที`
}
/** what a sulking pet says when touched */
export const sulkText = (name: string) => `${name} งอนอยู่ อย่ามาจับ รอง้อ ${SULK_MIN} นาที`

/** can the pet do this right now? (checked before the animation starts and again when it is saved) */
export function check(s: RoomState, a: PetAction, now = Date.now()): Refusal | null {
  if (inHospital(s, now)) return 'hospital'
  if (a.type === 'pet' && sulking(s, now)) return 'sulk'
  if (a.type === 'wake') return !s.asleep ? 'awake' : wakeWait(s, now) > 0 ? 'stillSleepy' : null
  if (s.asleep) return 'asleep'
  if (a.type === 'feed' && s.stats.full >= 95) return 'full'
  if (a.type === 'play' && s.stats.energy < 15) return 'tired'
  if (a.type === 'sleep' && s.stats.energy >= sleepRules(s.roomId).sleepBelow) return 'notSleepy'
  if (a.type === 'clean' && s.stats.clean >= 98 && !s.poops.length && !traitOf(s.roomId).bathAnytime) return 'clean'
  return null
}

/** apply one action to an up-to-date room */
export function apply(s: RoomState, a: PetAction): RoomState {
  const stats = { ...s.stats }
  const bump = (k: StatKey, n: number) => (stats[k] = clamp(round1(stats[k] + n)))
  let { poops, asleep, poopClock, sleptAt } = s
  const tr = traitOf(s.roomId)
  switch (a.type) {
    case 'feed': {
      const f = food(a.food)
      bump('full', f.full * (tr.feedFull ?? 1))
      bump('energy', f.energy)
      bump('love', f.love + (FAVORITE[s.roomId] === f.id ? FAVORITE_BONUS : 0) + (tr.feedLove ?? 0))
      break
    }
    case 'play':
      bump('love', tr.playLove ?? 12)
      bump('energy', -(tr.playEnergy ?? 8))
      bump('full', -3)
      break
    case 'pet':
      bump('love', tr.petLove ?? 3)
      break
    case 'clean':
      bump('clean', 50)
      bump('love', tr.cleanLove ?? 0)
      poops = []
      // start the poop timer over: it kept running while the floor was full, and would drop one right away
      poopClock = 0
      break
    case 'sleep':
      asleep = true
      sleptAt = s.updatedAt
      break
    case 'wake':
      asleep = false
      break
  }
  return { ...s, stats, poops, asleep, poopClock, sleptAt }
}

export function mood(stats: Stats) {
  return (stats.full + stats.energy + stats.love + stats.clean) / 4
}

export function moodLabel(s: RoomState) {
  if (inHospital(s)) return 'พักฟื้นที่โรงพยาบาล'
  if (sulking(s)) return 'งอนอยู่'
  if (s.asleep) return 'หลับปุ๋ย'
  const m = mood(s.stats)
  return m > 75 ? 'มีความสุขมาก' : m > 55 ? 'อารมณ์ดี' : m > 35 ? 'เฉย ๆ' : 'ไม่ค่อยสบายใจ'
}

export type Need = 'hungry' | 'sleepy' | 'dirty' | 'lonely' | null
export function topNeed(s: RoomState): Need {
  const { full, energy, clean, love } = s.stats
  const list: [Need, number][] = [
    ['hungry', full],
    ['sleepy', energy],
    ['dirty', s.poops.length ? Math.min(clean, 30) : clean],
    ['lonely', love],
  ]
  list.sort((a, b) => a[1] - b[1])
  return list[0][1] < 35 ? list[0][0] : null
}

/** what the pet says when it needs something; `name` is the pet's name (e.g. เบนิ) */
export const needText = (need: Exclude<Need, null>, name: string): string =>
  ({
    hungry: `${name} หิวจังเลย ( •̯́ ₃ •̯̀)`,
    sleepy: `${name} ง่วงแล้วว (っ˕ -｡)ᶻ 𝗓 𐰁`,
    dirty: 'Ewww เหม็น เหม็น เหม็น',
    lonely: `เล่นกับ ${name} หน่อยน้า~`,
  })[need]

/** coins a player may earn from mini-games each day (the server enforces the same) */
export const DAILY_COIN_CAP = 300
export const GAME_COIN_CAP = 30
export const START_COINS = 50
