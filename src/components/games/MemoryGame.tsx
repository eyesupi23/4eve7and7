import { useEffect, useRef, useState } from 'react'
import { CHARACTERS, type CharId } from '../../sprites'
import { GAME_COIN_CAP } from '../../data/rules'
import { Portrait } from '../ui'
import { GameHud } from './parts'

/** flip two cards at a time and find the pairs; fewer flips = more coins */
const PAIRS = 6

function deal(): CharId[] {
  const pick = [...CHARACTERS].sort(() => Math.random() - 0.5).slice(0, PAIRS).map((c) => c.id)
  return [...pick, ...pick].sort(() => Math.random() - 0.5)
}

export function memoryScore(moves: number) {
  // a perfect game is PAIRS moves
  return Math.max(5, Math.min(GAME_COIN_CAP, GAME_COIN_CAP - (moves - PAIRS) * 2))
}

export default function MemoryGame({ onEnd, onQuit }: { onEnd: (score: number) => void; onQuit: () => void }) {
  const [cards] = useState(deal)
  const [open, setOpen] = useState<number[]>([])
  const [found, setFound] = useState<Set<CharId>>(new Set())
  const [moves, setMoves] = useState(0)
  const lock = useRef(false)
  const timer = useRef(0)
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => () => window.clearTimeout(timer.current), [])

  useEffect(() => {
    if (found.size === PAIRS) {
      timer.current = window.setTimeout(() => endRef.current(memoryScore(moves)), 700)
    }
  }, [found, moves])

  const flip = (i: number) => {
    if (lock.current || open.includes(i) || found.has(cards[i])) return
    const next = [...open, i]
    setOpen(next)
    if (next.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = next
    if (cards[a] === cards[b]) {
      setFound((f) => new Set(f).add(cards[a]))
      setOpen([])
    } else {
      lock.current = true
      timer.current = window.setTimeout(() => {
        setOpen([])
        lock.current = false
      }, 750)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <GameHud onQuit={onQuit} middle={`เจอแล้ว ${found.size}/${PAIRS}`} right={`เปิด ${moves}`} />
      <div className="grid grid-cols-4 gap-2">
        {cards.map((id, i) => {
          const c = CHARACTERS.find((x) => x.id === id)!
          const shown = open.includes(i) || found.has(id)
          return (
            <button
              key={i}
              type="button"
              onClick={() => flip(i)}
              aria-label={shown ? c.defaultName : `การ์ดใบที่ ${i + 1}`}
              className={`relative grid aspect-square min-w-0 cursor-pointer place-items-center overflow-hidden border-2 border-ink transition-transform ${shown ? '' : 'hover:-translate-y-0.5'} ${found.has(id) ? 'opacity-60' : ''}`}
              style={{
                backgroundColor: shown ? `${c.theme[1]}33` : '#4a3530',
                backgroundImage: shown ? undefined : 'repeating-conic-gradient(#5b2d44 0 25%, transparent 0 50%)',
                backgroundSize: '16px 16px',
              }}
            >
              {shown ? (
                // pinned inside the card so a tall picture (like RYU) can't stretch it
                <span className="absolute inset-0 p-[8%]">
                  <Portrait char={c} size="fill" />
                </span>
              ) : (
                <span className="text-2xl font-bold text-white/70">?</span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
