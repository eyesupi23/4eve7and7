import { useEffect, useRef, useState } from 'react'
import { CHARACTERS, portrait, type CharId } from '../../sprites'
import { miniKey, pixelSrc } from '../../pixel'
import { Poop } from '../Icons'
import { GameHud, StartCover, timeLeft } from './parts'

/** 20 seconds: the kids peek out of the boxes, tap them before they hide. Don't tap the poop! */
const DURATION = 20
const HOLES = 9
const POINTS = { kid: 1, poop: -2 }

interface Pop {
  id: number
  hole: number
  kind: CharId | 'poop'
  until: number
  hit?: number // time it was tapped
}

let nextId = 0
const kidSrc = (id: CharId) => {
  const c = CHARACTERS.find((x) => x.id === id)!
  return pixelSrc(miniKey(c)) ?? pixelSrc(portrait(c)) ?? portrait(c)
}

export default function PeekGame({ onEnd, onQuit }: { onEnd: (score: number) => void; onQuit: () => void }) {
  const [phase, setPhase] = useState<'ready' | 'play'>('ready')
  const [, frame] = useState(0)
  const g = useRef({ pops: [] as Pop[], score: 0, clock: 0, spawnIn: 0.4, floats: [] as { id: number; hole: number; text: string; at: number }[] })
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => {
    if (phase !== 'play') return
    const s = g.current
    Object.assign(s, { pops: [], score: 0, clock: 0, spawnIn: 0.4, floats: [] })
    let raf = 0
    let prev = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      s.clock += dt
      const t = s.clock / DURATION
      // pop up a little faster and for less time as it goes on
      s.spawnIn -= dt
      if (s.spawnIn <= 0) {
        s.spawnIn = 0.62 - t * 0.25
        const busy = new Set(s.pops.map((p) => p.hole))
        const free = [...Array(HOLES).keys()].filter((h) => !busy.has(h))
        if (free.length && s.pops.length < 3) {
          const kind = Math.random() < 0.2 ? 'poop' : CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id
          s.pops.push({ id: ++nextId, hole: free[Math.floor(Math.random() * free.length)], kind, until: s.clock + 1.15 - t * 0.4 })
        }
      }
      s.pops = s.pops.filter((p) => !p.hit && s.clock < p.until)
      s.floats = s.floats.filter((f) => s.clock - f.at < 0.7)
      if (s.clock >= DURATION) {
        endRef.current(s.score)
        return
      }
      frame((n) => n + 1)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const tap = (p: Pop) => {
    const s = g.current
    if (p.hit || phase !== 'play') return
    p.hit = s.clock
    // gone the moment it's tapped (only the +1 / −2 stays for a blink)
    s.pops = s.pops.filter((x) => x !== p)
    const pts = p.kind === 'poop' ? POINTS.poop : POINTS.kid
    s.score = Math.max(0, s.score + pts)
    s.floats.push({ id: p.id, hole: p.hole, text: pts > 0 ? `+${pts}` : `${pts}`, at: s.clock })
  }

  const s = g.current
  const left = phase === 'play' ? DURATION - s.clock : DURATION

  return (
    <div className="mx-auto w-full max-w-[480px]">
      <GameHud onQuit={onQuit} middle={`คะแนน ${s.score}`} right={timeLeft(left)} />
      <div className="retro-box relative grid touch-manipulation select-none grid-cols-3 gap-2 bg-[#f6e6cf] p-3 sm:gap-3 sm:p-4">
        {[...Array(HOLES).keys()].map((h) => {
          const p = s.pops.find((x) => x.hole === h)
          const f = s.floats.find((x) => x.hole === h)
          return (
            <div key={h} className="relative aspect-square overflow-hidden">
              {/* back of the box */}
              <div className="absolute inset-x-[6%] bottom-0 h-[46%] border-2 border-ink bg-[#c98f6b]" />
              {p && (
                <button
                  key={p.id}
                  type="button"
                  onPointerDown={() => tap(p)}
                  aria-label={p.kind === 'poop' ? 'อึ อย่าแตะ' : 'แตะลูก'}
                  className="absolute inset-x-[10%] bottom-[24%] top-[2%] flex animate-peek cursor-pointer items-end justify-center"
                >
                  {p.kind === 'poop' ? (
                    <Poop className="w-[70%]" />
                  ) : (
                    <img src={kidSrc(p.kind)} alt="" draggable={false} className="pixelated h-full w-auto max-w-none object-contain" />
                  )}
                </button>
              )}
              {/* front of the box, the kid hides behind it */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] border-2 border-ink bg-[#e0ad84] shadow-[inset_0_-5px_0_#c98f6b]" />
              {f && (
                <span key={f.id} className={`pointer-events-none absolute left-1/2 top-[10%] -translate-x-1/2 animate-float-up text-xl font-bold [text-shadow:2px_2px_0_#fff] ${f.text.startsWith('-') ? 'text-[#b5627a]' : 'text-ink'}`}>
                  {f.text}
                </span>
              )}
            </div>
          )
        })}
        {phase === 'ready' && <StartCover hint="แตะเด็ก ๆ ที่โผล่มา +1 · อย่าแตะอึ −2" onStart={() => setPhase('play')} />}
      </div>
    </div>
  )
}
