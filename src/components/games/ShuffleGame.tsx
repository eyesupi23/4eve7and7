import { CHARACTERS, type CharId } from '../../sprites'
import { GameHud, kidSrc, Lives, pickOne, StartCover, useGameState } from './parts'

/**
 * "หลานอยู่ไหน?": a kid hides under one of three boxes, the boxes swap around, tap the right one.
 * Every round has more swaps and faster ones. 5 rounds, 3 lives, +6 for each right guess (30 max).
 */
const ROUNDS = 5
const LIVES = 3
const POINTS = 6
const BOXES = 3

type Phase = 'ready' | 'show' | 'cover' | 'shuffle' | 'pick' | 'reveal'

/** centre of slot 0–2, in % of the field width */
const slotX = (slot: number) => ((slot * 2 + 1) / (BOXES * 2)) * 100

export default function ShuffleGame({ onEnd, onQuit }: { onEnd: (score: number) => void; onQuit: () => void }) {
  const { g, set, wait } = useGameState(() => ({
    phase: 'ready' as Phase,
    round: 1,
    score: 0,
    lives: LIVES,
    kid: CHARACTERS[0].id as CharId,
    kidBox: 0,
    /** pos[box] = the slot the box is standing in */
    pos: [0, 1, 2],
    lifted: true,
    picked: null as number | null,
    /** the two boxes swapping right now (one goes over, one under) */
    swap: null as [number, number] | null,
    /** seconds one swap takes */
    dur: 0.5,
  }))

  const runRound = async (round: number) => {
    set({ round, kid: pickOne(CHARACTERS).id, kidBox: Math.floor(Math.random() * BOXES), picked: null, lifted: true, swap: null, phase: 'show' })
    await wait(1300)
    set({ lifted: false, phase: 'cover' })
    await wait(550)
    // harder every round: 4, 6, 8, 10, 12 swaps, each faster (0.55 s → 0.23 s)
    const swaps = 2 + round * 2
    const dur = Math.max(0.2, 0.55 - (round - 1) * 0.08)
    set({ phase: 'shuffle', dur })
    for (let i = 0; i < swaps; i++) {
      const a = Math.floor(Math.random() * BOXES)
      const b = (a + 1 + Math.floor(Math.random() * (BOXES - 1))) % BOXES
      const pos = [...g.pos]
      ;[pos[a], pos[b]] = [pos[b], pos[a]]
      set({ pos, swap: [a, b] })
      await wait(dur * 1000 + 70)
    }
    set({ swap: null, phase: 'pick' })
  }

  const pick = async (box: number) => {
    if (g.phase !== 'pick') return
    const right = box === g.kidBox
    set({ picked: box, lifted: true, phase: 'reveal', score: g.score + (right ? POINTS : 0), lives: g.lives - (right ? 0 : 1) })
    await wait(1500)
    if (g.lives <= 0 || g.round >= ROUNDS) onEnd(g.score)
    else void runRound(g.round + 1)
  }

  const moving = g.phase === 'shuffle'
  const message = {
    ready: '',
    show: `รอบ ${g.round}/${ROUNDS} · จำไว้นะ หลานอยู่กล่องนี้!`,
    cover: 'ซ่อนแล้ว~',
    shuffle: 'สลับ สลับ สลับ…',
    pick: 'หลานอยู่กล่องไหนเอ่ย?',
    reveal: g.picked === g.kidBox ? `เก่งมาก! +${POINTS}` : 'อุ๊ย ไม่ใช่ อยู่นี่เอง~',
  }[g.phase]

  return (
    <div className="mx-auto w-full max-w-[480px]">
      <GameHud onQuit={onQuit} middle={`คะแนน ${g.score}`} right={<Lives left={g.lives} of={LIVES} />} />
      <div className="retro-box relative h-[15rem] touch-manipulation select-none overflow-hidden bg-[#f6e6cf] sm:h-[17rem]">
        {/* table top */}
        <div className="absolute inset-x-0 bottom-0 h-[28%] border-t-4 border-wood-dark bg-[#d9b48c]" />

        {/* the kid, under its box (moves with it) */}
        <div
          className="absolute bottom-[15%] h-[34%] w-[26%] -translate-x-1/2"
          style={{ left: `${slotX(g.pos[g.kidBox])}%`, transition: moving ? `left ${g.dur}s ease-in-out` : 'none' }}
        >
          <img src={kidSrc(g.kid)} alt="" draggable={false} className="pixelated absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2" />
        </div>

        {/* the boxes */}
        {g.pos.map((slot, box) => {
          const over = g.swap?.[0] === box
          const under = g.swap?.[1] === box
          const y = g.lifted ? -95 : over ? -16 : under ? 8 : 0
          const wrong = g.phase === 'reveal' && g.picked === box && box !== g.kidBox
          const right = g.phase === 'reveal' && box === g.kidBox
          return (
            <button
              key={box}
              type="button"
              onClick={() => pick(box)}
              disabled={g.phase !== 'pick'}
              aria-label={`กล่องที่ ${slot + 1}`}
              className="absolute bottom-[14%] h-[40%] w-[28%] -translate-x-1/2 cursor-pointer disabled:cursor-default"
              style={{ left: `${slotX(slot)}%`, zIndex: over ? 3 : 2, transition: moving ? `left ${g.dur}s ease-in-out` : 'none' }}
            >
              <span
                className={`absolute inset-0 block ${wrong ? 'animate-shake' : ''}`}
                style={{ transform: `translateY(${y}%)`, transition: `transform ${g.lifted || g.phase === 'cover' ? 0.35 : g.dur}s ease-in-out` }}
              >
                {/* cardboard box, open side down */}
                <span className={`absolute inset-0 block border-[3px] bg-[#e0ad84] shadow-[inset_0_-8px_0_#c98f6b] ${right ? 'border-[#5c9a5a]' : wrong ? 'border-[#d9607e]' : 'border-ink'}`} />
                <span className="absolute inset-x-0 top-[22%] block h-[3px] bg-ink/25" />
                <span className="absolute top-0 left-1/2 block h-[22%] w-[18%] -translate-x-1/2 bg-[#f1e3c6]/80" />
                {g.phase === 'pick' && <span className="absolute inset-0 grid place-items-center pt-[18%] text-2xl font-bold text-ink/50">?</span>}
              </span>
            </button>
          )
        })}

        {g.phase === 'reveal' && g.picked === g.kidBox && (
          <span className="pointer-events-none absolute top-[6%] z-10 -translate-x-1/2 animate-float-up text-2xl font-bold [text-shadow:2px_2px_0_#fff]" style={{ left: `${slotX(g.pos[g.kidBox])}%` }}>
            +{POINTS}
          </span>
        )}

        {g.phase === 'ready' && <StartCover hint="จำให้ดีว่าหลานอยู่ใต้กล่องไหน แล้วแตะให้ถูก!" onStart={() => void runRound(1)} />}
      </div>
      <p className="mt-3 min-h-7 text-center text-lg font-bold" aria-live="polite">{message}</p>
    </div>
  )
}
