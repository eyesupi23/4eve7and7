/**
 * Try every case by hand: open the site with `?test` (e.g. http://localhost:5173/?test) and each
 * kid is put into a different situation. Some are already in it, some fall into it within a
 * minute so you can watch it happen. The `?test` is removed from the address afterwards, so a
 * refresh carries on normally; open `?test` again to start over.
 * Only changes this browser's saved rooms (localStorage), nothing else.
 */
import type { CharId } from '../sprites'
import type { RoomState } from './rules'

const MIN = 60000

/** what each kid is set to, `now` = the moment the page opens */
const CASES: Record<CharId, (now: number) => Partial<RoomState>> = {
  // SOL: energy almost gone, awake → passes out in about 50 s, hospital 30 min, back at 40%
  fasol: () => ({ stats: { full: 80, energy: 0.05, love: 80, clean: 80 }, asleep: false }),
  // CAPI: almost starving → passes out in about 40 s, hospital 20 min (the hunger sign)
  capi: () => ({ stats: { full: 0.1, energy: 80, love: 80, clean: 80 }, asleep: false }),
  // RYU: happiness almost gone → sulks in about 35 s; tap him: "งอนอยู่ อย่ามาจับ", 15 min
  ryu: () => ({ stats: { full: 80, energy: 80, love: 0.08, clean: 80 }, asleep: false }),
  // BENBO: already in hospital (energy), 1 minute left → watch the room reopen with energy 40%
  benbo: (now) => ({ stats: { full: 70, energy: 0, love: 70, clean: 70 }, asleep: false, hospitalFor: 'energy', hospitalUntil: now + 1 * MIN }),
  // PEACHY: already sulking, 1 minute left → watch it end, happiness back at 20%
  peachy: (now) => ({ stats: { full: 80, energy: 80, love: 0, clean: 80 }, asleep: false, sulkUntil: now + 1 * MIN }),
  // BB: dirty with 3 poops (pink sign on the door), bath him: happiness +8 (loves being clean)
  bb: () => ({ stats: { full: 80, energy: 80, love: 50, clean: 15 }, asleep: false, poops: [25, 50, 75] }),
  // BENI: asleep, nearly rested → wakes up by herself in about 1.5 min
  beni: () => ({ stats: { full: 80, energy: 97, love: 80, clean: 80 }, asleep: true }),
}

/** rooms with the test cases put in, or null when the address has no `?test` */
export function testCaseRooms<T extends { state: RoomState }>(rooms: Record<CharId, T>): Record<CharId, T> | null {
  if (typeof location === 'undefined' || !new URLSearchParams(location.search).has('test')) return null
  const now = Date.now()
  const out = { ...rooms }
  for (const id of Object.keys(CASES) as CharId[]) {
    if (!out[id]) continue
    out[id] = {
      ...out[id],
      state: {
        ...out[id].state,
        poops: [],
        poopClock: 0,
        hospitalUntil: null,
        hospitalFor: null,
        sulkUntil: null,
        ...CASES[id](now),
        updatedAt: now,
      },
    }
  }
  // take `?test` off the address, so a refresh doesn't reset it again
  const url = new URL(location.href)
  url.searchParams.delete('test')
  history.replaceState(null, '', url.pathname + url.search + url.hash)
  return out
}
