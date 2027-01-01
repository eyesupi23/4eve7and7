import type { ReactNode } from 'react'
import { PixelButton } from '../ui'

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
