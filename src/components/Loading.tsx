import { useEffect, useState } from 'react'
import { CHARACTERS, portrait } from '../sprites'
import { pixelSrc } from '../pixel'

/** one hop, and how far along the row the wave is spread (all seven are always moving) */
const HOP_S = 0.9
const STEP_S = HOP_S / 7

/** loading screen: the seven kids in a row, hopping one after another like a wave */
export default function Loading({ text = 'กำลังเตรียมห้อง…' }: { text?: string }) {
  // the 8-bit pictures are made while this shows: swap each kid to its pixel version as soon as it's ready
  const [, tick] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 300)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div className="grid min-h-[70dvh] place-items-center px-3" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-5">
        <div className="flex items-end gap-1 sm:gap-3">
          {CHARACTERS.map((c, i) => {
            const pixel = pixelSrc(portrait(c))
            return (
              <div key={c.id} className="flex flex-col items-center">
                <img
                  src={pixel || portrait(c)}
                  alt=""
                  draggable={false}
                  className={`h-11 w-auto max-w-none animate-hop sm:h-16 ${pixel ? 'pixelated' : ''}`}
                  style={{ animationDelay: `${-(CHARACTERS.length - i) * STEP_S}s` }}
                />
                {/* little shadow that shrinks while the kid is in the air */}
                <span className="mt-0.5 h-1.5 w-7 animate-hop-shadow bg-black/15 sm:w-10" style={{ animationDelay: `${-(CHARACTERS.length - i) * STEP_S}s` }} />
              </div>
            )
          })}
        </div>
        <p className="text-lg font-semibold">{text}</p>
      </div>
    </div>
  )
}
