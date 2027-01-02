import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CHARACTERS, portrait, type CharId } from '../../sprites'
import { miniKey, pixelSrc } from '../../pixel'
import { PixelButton } from '../ui'

/** a kid's small 8-bit picture (the hall one), falling back to the normal portrait */
export const kidSrc = (id: CharId) => {
  const c = CHARACTERS.find((x) => x.id === id)!
  return pixelSrc(miniKey(c)) ?? pixelSrc(portrait(c)) ?? portrait(c)
}

/** hearts left, e.g. ♥♥♡ */
export function Lives({ left, of }: { left: number; of: number }) {
  return (
    <span className="tracking-wider text-[#d9607e]" aria-label={`เหลือ ${left} ชีวิต`}>
      {'♥'.repeat(Math.max(0, left))}
      <span className="opacity-30">{'♥'.repeat(Math.max(0, of - left))}</span>
    </span>
  )
}

/**
 * Game state kept in a ref (read by timers without going stale) plus a re-render on every change.
 * `wait` resolves after `ms`, or never once the game is closed, so a running round just stops.
 */
export function useGameState<T extends object>(init: () => T) {
  const ref = useRef<T | null>(null)
  if (!ref.current) ref.current = init()
  const [, rerender] = useState(0)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])
  const set = (patch: Partial<T>) => {
    Object.assign(ref.current!, patch)
    rerender((n) => n + 1)
  }
  const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(() => alive.current && done(), ms))
  return { g: ref.current, set, wait }
}

export const pickOne = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]
/** a fairly shuffled copy (Fisher–Yates; sorting with a random compare favours the old order) */
export const shuffled = <T,>(list: readonly T[]) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** top row of every game: quit on the left, score in the middle, time (or anything) on the right */
export function GameHud({ onQuit, middle, right }: { onQuit: () => void; middle: ReactNode; right: ReactNode }) {
  return (
    <div className="mb-3 grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <button type="button" onClick={onQuit} aria-label="ออกจากเกม (ไม่ได้เหรียญ)" className="px-frame-flat grid size-10 cursor-pointer place-items-center bg-paper text-lg font-bold">
        ✕
      </button>
      <span className="justify-self-center px-frame-flat bg-paper px-4 py-1 text-lg font-bold" aria-live="polite">{middle}</span>
      <span className="px-frame-flat min-w-16 bg-paper px-3 py-1 text-center text-lg font-bold tabular-nums">{right}</span>
    </div>
  )
}

/** seconds left, turning pink near the end */
export const timeLeft = (left: number) => {
  const n = Math.max(0, Math.ceil(left))
  return <span className={n <= 5 ? 'text-[#d9607e]' : ''} role="timer" aria-label={`เหลือ ${n} วินาที`}>⏱ {n}</span>
}

/** the "ready?" cover over a game field: one line of how to play and a big start button */
export function StartCover({ hint, onStart }: { hint: string; onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-10 grid place-items-center bg-paper/80 p-4 text-center">
      <div>
        <p className="mb-3 text-sm font-semibold">{hint}</p>
        <PixelButton tone="dark" onClick={onStart} className="min-w-32 text-lg">
          เริ่ม!
        </PixelButton>
      </div>
    </div>
  )
}

/** chunky pixel star for the results */
export function PixelStar({ on, className = 'size-10' }: { on: boolean; className?: string }) {
  const rows = ['....##....', '....##....', '...####...', '##########', '.########.', '..######..', '..######..', '.###..###.', '.##....##.', '##......##']
  return (
    <svg viewBox="0 0 10 10" className={className} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((r, y) =>
        [...r].map((ch, x) => (ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={on ? (y < 4 ? '#ffe08a' : '#f2c14e') : '#d9ccb8'} /> : null)),
      )}
    </svg>
  )
}
