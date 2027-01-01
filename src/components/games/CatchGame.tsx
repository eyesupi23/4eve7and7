import { useEffect, useRef, useState } from 'react'
import { frameAt, type Character } from '../../sprites'
import { pixelSrc } from '../../pixel'
import { FOODS, type FoodId } from '../../data/foods'
import { Coin, FoodIcon, Poop } from '../Icons'
import { GameHud, StartCover, timeLeft } from './parts'

/** 30-second game: move left/right and catch falling food; coins are worth more, poop costs points */
const DURATION = 30
const PLAYER_W = 16 // % of the field width the pet can catch across

type Kind = FoodId | 'coin' | 'poop'
interface Item {
  id: number
  kind: Kind
  x: number // %
  y: number // % from top
  vy: number // % per second
}

const POINTS: Record<'food' | 'coin' | 'poop', number> = { food: 1, coin: 3, poop: -2 }
let nextId = 0

export default function CatchGame({ char, onEnd, onQuit }: { char: Character; onEnd: (score: number) => void; onQuit: () => void }) {
  const [phase, setPhase] = useState<'ready' | 'play'>('ready')
  const [, frame] = useState(0)
  const g = useRef({
    items: [] as Item[],
    x: 50,
    face: 1 as 1 | -1,
    moving: false,
    keys: { left: false, right: false },
    hold: 0 as -1 | 0 | 1,
    score: 0,
    left: DURATION,
    spawnIn: 0,
    clock: 0,
    pops: [] as { id: number; x: number; text: string; at: number }[],
  })
  const field = useRef<HTMLDivElement>(null)
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => {
    if (phase !== 'play') return
    const s = g.current
    Object.assign(s, { items: [], x: 50, score: 0, left: DURATION, spawnIn: 0, clock: 0, pops: [] })
    let raf = 0
    let prev = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      s.clock += dt
      s.left -= dt
      // keyboard / hold buttons
      const dir = (s.keys.right ? 1 : 0) - (s.keys.left ? 1 : 0) || s.hold
      if (dir) {
        s.x = Math.max(PLAYER_W / 2, Math.min(100 - PLAYER_W / 2, s.x + dir * 75 * dt))
        s.face = dir > 0 ? 1 : -1
      }
      s.moving = !!dir || s.moving
      // spawn, a little faster as time goes on
      s.spawnIn -= dt
      if (s.spawnIn <= 0) {
        const t = s.clock / DURATION
        s.spawnIn = 0.75 - t * 0.35
        const r = Math.random()
        const kind: Kind = r < 0.14 ? 'coin' : r < 0.32 ? 'poop' : FOODS[Math.floor(Math.random() * FOODS.length)].id
        s.items.push({ id: ++nextId, kind, x: 6 + Math.random() * 88, y: -8, vy: 32 + t * 26 + Math.random() * 10 })
      }
      // fall + catch
      s.items = s.items.filter((it) => {
        it.y += it.vy * dt
        if (it.y > 74 && it.y < 90 && Math.abs(it.x - s.x) < PLAYER_W / 2) {
          const pts = it.kind === 'coin' ? POINTS.coin : it.kind === 'poop' ? POINTS.poop : POINTS.food
          s.score = Math.max(0, s.score + pts)
          s.pops.push({ id: it.id, x: it.x, text: pts > 0 ? `+${pts}` : `${pts}`, at: s.clock })
          return false
        }
        return it.y < 105
      })
      s.pops = s.pops.filter((p) => s.clock - p.at < 0.7)
      if (s.left <= 0) {
        endRef.current(s.score)
        return
      }
      frame((n) => n + 1)
      s.moving = false
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    const key = (down: boolean) => (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') s.keys.left = down
      else if (e.key === 'ArrowRight' || e.key === 'd') s.keys.right = down
      else return
      e.preventDefault()
    }
    const kd = key(true)
    const ku = key(false)
    window.addEventListener('keydown', kd)
    window.addEventListener('keyup', ku)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', kd)
      window.removeEventListener('keyup', ku)
    }
  }, [phase])

  // drag / point anywhere on the field to move there
  const pointTo = (clientX: number) => {
    const el = field.current
    if (!el || phase !== 'play') return
    const r = el.getBoundingClientRect()
    const nx = ((clientX - r.left) / r.width) * 100
    const s = g.current
    if (Math.abs(nx - s.x) > 0.5) s.face = nx > s.x ? 1 : -1
    s.x = Math.max(PLAYER_W / 2, Math.min(100 - PLAYER_W / 2, nx))
    s.moving = true
  }

  const s = g.current
  const sprite = pixelSrc(frameAt(char, s.moving ? 'run' : 'idle', s.clock, 10)) ?? ''

  return (
    <div className="mx-auto w-full max-w-[560px]">
      <GameHud onQuit={onQuit} middle={`คะแนน ${s.score}`} right={timeLeft(phase === 'play' ? s.left : DURATION)} />
      <div
        ref={field}
        className="retro-box relative aspect-[4/3] w-full touch-none select-none overflow-hidden bg-[#e9f7ff]"
        onPointerMove={(e) => pointTo(e.clientX)}
        onPointerDown={(e) => pointTo(e.clientX)}
      >
        <div className="absolute inset-x-0 bottom-0 h-[14%] bg-[#cdeccb]" style={{ backgroundImage: 'repeating-conic-gradient(#bfe3bc 0 25%, transparent 0 50%)', backgroundSize: '24px 24px' }} />
        {s.items.map((it) => (
          <div key={it.id} className="pointer-events-none absolute w-[9%] -translate-x-1/2" style={{ left: `${it.x}%`, top: `${it.y}%` }}>
            {it.kind === 'coin' ? <Coin className="w-full" /> : it.kind === 'poop' ? <Poop className="w-full" /> : <FoodIcon food={it.kind} className="w-full" />}
          </div>
        ))}
        {s.pops.map((p) => (
          <span key={p.id} className="pointer-events-none absolute top-[62%] -translate-x-1/2 animate-float-up text-xl font-bold text-ink [text-shadow:2px_2px_0_#fff]" style={{ left: `${p.x}%` }}>
            {p.text}
          </span>
        ))}
        <div className="pointer-events-none absolute bottom-[8%] h-[24%] -translate-x-1/2" style={{ left: `${s.x}%` }}>
          {sprite && <img src={sprite} alt="" className="h-full max-w-none" style={{ transform: `scaleX(${char.noFlip ? 1 : s.face})` }} draggable={false} />}
        </div>
        {phase === 'ready' && <StartCover hint="ลากนิ้วหรือกดลูกศรซ้ายขวา · ของกิน +1 · เหรียญ +3 · อึ −2" onStart={() => setPhase('play')} />}
      </div>
      {/* hold buttons for small screens */}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:hidden">
        {[
          { d: -1 as const, label: '◀ ซ้าย' },
          { d: 1 as const, label: 'ขวา ▶' },
        ].map((b) => (
          <button
            key={b.d}
            type="button"
            className="min-h-14 cursor-pointer border-2 border-ink bg-white text-lg font-bold text-ink select-none"
            onPointerDown={() => (g.current.hold = b.d)}
            onPointerUp={() => (g.current.hold = 0)}
            onPointerLeave={() => (g.current.hold = 0)}
            onPointerCancel={() => (g.current.hold = 0)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </div>
  )
}
