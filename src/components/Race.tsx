/**
 * The kids' race on screen: the track in the hall, the "drop silver" panel in a room.
 * Rules in src/data/race.ts.
 */
import { useState } from 'react'
import { miniKey, pixelSrc } from '../pixel'
import { CHARACTERS, getChar, portrait, type CharId } from '../sprites'
import { backend, type Profile } from '../data/backend'
import { raceEndedAt, raceStatus, raceWinner, RESULT_SHOW_HOURS, standings, timeLeft, type Race } from '../data/race'
import { Crown, SilverCoin } from './Icons'
import { Panel } from './ui'

const kidPic = (id: CharId) => {
  const c = getChar(id)
  return pixelSrc(miniKey(c)) ?? pixelSrc(portrait(c)) ?? portrait(c)
}
const fmt = (n: number) => n.toLocaleString('en-US')

/** the silver counter, beside the gold one (only while a race is on) */
export function SilverCount({ silver, className = '' }: { silver: number; className?: string }) {
  return (
    <span className={`flex items-center gap-1.5 font-bold ${className}`} aria-label={`มี ${silver} เหรียญเงิน`}>
      <SilverCoin className="w-5" /> {fmt(silver)}
    </span>
  )
}

/** the hall: 7 lanes, each kid runs toward the flag as silver comes in */
export function RaceTrack({ race, now = Date.now() }: { race: Race; now?: number }) {
  const status = raceStatus(race.info, now)
  const info = race.info
  if (!info || status === 'none') return null
  const winner = raceWinner(race, now)
  // after the race the results stay up for a while (the crowns stay until the next race)
  if (status === 'ended' && now - raceEndedAt(info) > RESULT_SHOW_HOURS * 3_600_000) return null
  const order = standings(race.totals)

  return (
    <section aria-label="การแข่งขันของหลาน ๆ" className="retro-box relative mx-auto mt-5 w-[calc(100%-1.5rem)] max-w-2xl bg-paper/95 p-2.5 text-ink sm:p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="text-base font-bold text-[#d9607e] sm:text-lg">🏁 แข่งวิ่งหลาน ๆ</h2>
        {status === 'live' ? (
          <p className="text-xs font-semibold sm:text-sm">
            เหลือเวลา <span className="tabular-nums text-[#d9607e]">{timeLeft(info.endsAt, now)}</span> · เส้นชัย {fmt(info.goal)}
          </p>
        ) : (
          <p className="text-xs font-bold sm:text-sm">{winner ? `${getChar(winner).defaultName} ชนะ!` : 'แข่งจบแล้ว'}</p>
        )}
      </div>

      <ol className="flex flex-col gap-1">
        {CHARACTERS.map((c) => {
          const t = race.totals[c.id]
          const pct = Math.min(100, (t.silver / info.goal) * 100)
          const rank = order.indexOf(c.id) + 1
          const won = winner === c.id
          return (
            <li key={c.id} className="flex items-center gap-2" aria-label={`${c.defaultName} ${fmt(t.silver)} เหรียญเงิน อันดับ ${rank}`}>
              <span className="w-12 shrink-0 truncate text-[10px] font-bold sm:w-16 sm:text-xs">{c.defaultName}</span>
              {/* lane */}
              <span className="relative h-6 min-w-0 flex-1 border-2 border-ink/70 bg-[repeating-linear-gradient(90deg,#e9d8b8_0_14px,#e2cfab_14px_28px)] sm:h-7">
                {/* finish line */}
                <span className="absolute inset-y-0 right-0 w-1.5 bg-[repeating-linear-gradient(180deg,#4a3530_0_4px,#fff_4px_8px)]" />
                {/* how far: a soft trail behind the kid */}
                <span className="absolute inset-y-0 left-0 bg-[#f4c6d2]/70 transition-[width] duration-700" style={{ width: `${pct}%` }} />
                <span
                  className="absolute bottom-0 h-[130%] -translate-x-1/2 transition-[left] duration-700"
                  // keep the whole picture inside the lane at 0% and 100%
                  style={{ left: `clamp(0.9rem, ${pct}%, calc(100% - 0.9rem))` }}
                >
                  {won && <Crown className="absolute -top-2.5 left-1/2 w-4 -translate-x-1/2 sm:w-5" />}
                  <img src={kidPic(c.id)} alt="" draggable={false} className={`pixelated h-full w-auto max-w-none ${status === 'live' && t.silver > 0 ? 'animate-bob' : ''}`} />
                </span>
              </span>
              <span className="w-14 shrink-0 text-right text-[10px] font-bold tabular-nums sm:w-16 sm:text-xs">{fmt(t.silver)}</span>
            </li>
          )
        })}
      </ol>
      {status === 'live' && (
        <p className="mt-2 text-center text-[11px] opacity-70 sm:text-xs">เล่นมินิเกมเก็บเหรียญเงิน แล้วเข้าห้องหลานไปหยอดให้วิ่งถึงเส้นชัย!</p>
      )}
    </section>
  )
}

const STEPS = [1, 10, 50]

/** a kid's room: drop silver to push this kid along (or: how the race went for it) */
export function DonatePanel({ roomId, race, profile, onSay }: { roomId: CharId; race: Race; profile: Profile; onSay: (text: string) => void }) {
  const [busy, setBusy] = useState(false)
  const info = race.info
  const status = raceStatus(info)
  if (!info || status === 'none') return null
  const name = getChar(roomId).defaultName
  const t = race.totals[roomId]
  const pct = Math.min(100, (t.silver / info.goal) * 100)
  const rank = standings(race.totals).indexOf(roomId) + 1
  const winner = raceWinner(race)

  const drop = async (n: number) => {
    if (busy || n < 1) return
    setBusy(true)
    const res = await backend.donate(roomId, n)
    setBusy(false)
    onSay(res.ok ? `หยอดเหรียญเงิน ×${fmt(n)} ให้${name}แล้ว!` : res.reason)
  }

  return (
    <Panel label={`แข่งวิ่ง: หยอดเหรียญเงินให้${name}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-lg font-bold">
          {winner === roomId && <Crown className="w-6" />}
          {status === 'live' ? 'แข่งวิ่ง' : winner === roomId ? 'แชมป์!' : 'แข่งจบแล้ว'}
        </h3>
        <span className="text-xs font-semibold opacity-70">
          {status === 'live' ? <>เหลือ <span className="tabular-nums">{timeLeft(info.endsAt)}</span></> : winner ? `${getChar(winner).defaultName} ชนะ` : ''}
        </span>
      </div>
      <p className="mb-1 flex justify-between text-xs font-semibold">
        <span>{name} · อันดับ {rank}</span>
        <span className="tabular-nums">{fmt(t.silver)} / {fmt(info.goal)}</span>
      </p>
      <div className="retro-bar overflow-hidden bg-black/10">
        <div className="h-full bg-[#a9b4c0] transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>

      {status === 'live' && (
        <>
          <p className="mt-3 mb-2 flex items-center gap-1 text-sm">
            <span className="opacity-70">เหรียญเงินของเรา</span> <SilverCount silver={profile.silver} className="ml-auto" />
          </p>
          <div className="grid grid-cols-4 gap-2">
            {STEPS.map((n) => (
              <button key={n} type="button" disabled={busy || profile.silver < n} onClick={() => drop(n)} className="px-frame-flat cursor-pointer bg-[#eef1f5] py-2 text-sm font-bold transition enabled:hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-40">
                +{n}
              </button>
            ))}
            <button type="button" disabled={busy || profile.silver < 1} onClick={() => drop(profile.silver)} className="px-frame-flat cursor-pointer bg-ink py-2 text-sm font-bold text-white transition enabled:hover:-translate-y-0.5 disabled:cursor-default disabled:opacity-40">
              ทั้งหมด
            </button>
          </div>
          {profile.silver < 1 && <p className="mt-2 text-center text-[11px] opacity-60">ยังไม่มีเหรียญเงิน ไปเล่นมินิเกมเก็บมาก่อนน้า</p>}
        </>
      )}
    </Panel>
  )
}
