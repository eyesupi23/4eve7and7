/**
 * The kids' race (same rules as supabase/race.sql).
 *
 * While a race is on, mini-games pay silver as well as gold (same amount, same caps). Silver is
 * dropped into a kid's room and moves that kid along the track. The admin opens a race; it lasts
 * RACE_HOURS, the first kid to reach the goal wins at once, otherwise the one furthest ahead when
 * time is up (a tie goes to the one that got there first). The crown stays until the next race.
 */
import { CHARACTERS, type CharId } from '../sprites'

export const RACE_GOAL = 100_000
export const RACE_HOURS = 24
/** the admin's try-out race */
export const TEST_RACE = { goal: 100, minutes: 10 }
/** how long the results banner stays in the hall after a race */
export const RESULT_SHOW_HOURS = 24

export interface RaceInfo {
  startedAt: number
  endsAt: number
  goal: number
  /** set when a kid reaches the goal */
  winner: CharId | null
  finishedAt: number | null
}

/** silver in each kid's room, and when the last drop came (breaks a tie) */
export type RaceTotals = Record<CharId, { silver: number; at: number }>

export interface Race {
  info: RaceInfo | null
  totals: RaceTotals
}

export const emptyTotals = (): RaceTotals =>
  Object.fromEntries(CHARACTERS.map((c) => [c.id, { silver: 0, at: 0 }])) as RaceTotals

export type RaceStatus = 'none' | 'live' | 'ended'

export function raceStatus(info: RaceInfo | null, now = Date.now()): RaceStatus {
  if (!info) return 'none'
  return info.winner || now >= info.endsAt ? 'ended' : 'live'
}

/** the winner: whoever reached the goal, or (time up) whoever is ahead; null while it's on / nobody dropped anything */
export function raceWinner(race: Race, now = Date.now()): CharId | null {
  const { info, totals } = race
  if (!info) return null
  if (info.winner) return info.winner
  if (now < info.endsAt) return null
  let best: CharId | null = null
  for (const c of CHARACTERS) {
    const t = totals[c.id]
    if (!t || t.silver <= 0) continue
    const b = best ? totals[best] : null
    if (!b || t.silver > b.silver || (t.silver === b.silver && t.at < b.at)) best = c.id
  }
  return best
}

/** when it ended (reached the goal, or time up) */
export const raceEndedAt = (info: RaceInfo) => info.finishedAt ?? info.endsAt

/** kids by silver, most first */
export const standings = (totals: RaceTotals) =>
  CHARACTERS.map((c) => c.id).sort((a, b) => totals[b].silver - totals[a].silver || totals[a].at - totals[b].at)

/** h:mm:ss left */
export function timeLeft(until: number, now = Date.now()) {
  const s = Math.max(0, Math.ceil((until - now) / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
