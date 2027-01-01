import { useEffect, useRef, useState } from 'react'
import { CHARACTERS, frameAt, type Character } from '../../sprites'
import { pixelSrc } from '../../pixel'
import { FOODS, type FoodId } from '../../data/foods'
import { FoodIcon } from '../Icons'
import { GameHud, StartCover, timeLeft } from './parts'

/** 25 seconds: a kid thinks of a food, pick the same one from four. Right +2, wrong −1 */
const DURATION = 25
const RIGHT = 2
const WRONG = 1

interface Round {
  kid: Character
  want: FoodId
  choices: FoodId[]
}

const shuffle = <T,>(a: T[]) => [...a].sort(() => Math.random() - 0.5)
function newRound(prev?: Round): Round {
  const kids = CHARACTERS.filter((c) => c.id !== prev?.kid.id)
  const kid = kids[Math.floor(Math.random() * kids.length)]
  const want = shuffle(FOODS.filter((f) => f.id !== prev?.want))[0].id
  const others = shuffle(FOODS.filter((f) => f.id !== want)).slice(0, 3).map((f) => f.id)
  return { kid, want, choices: shuffle([want, ...others]) }
}

export default function FeedGame({ onEnd, onQuit }: { onEnd: (score: number) => void; onQuit: () => void }) {
  const [phase, setPhase] = useState<'ready' | 'play'>('ready')
  const [round, setRound] = useState(() => newRound())
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(DURATION)
  const [mood, setMood] = useState<{ kind: 'yum' | 'nope'; at: number } | null>(null)
  const [clock, setClock] = useState(0)
  const busy = useRef(false)
  const scoreRef = useRef(0)
  const endRef = useRef(onEnd)
  endRef.current = onEnd

  useEffect(() => {
    if (phase !== 'play') return
    const start = performance.now()
    let raf = 0
    const loop = (now: number) => {
      const t = (now - start) / 1000
      setClock(t)
      setLeft(DURATION - t)
      if (t >= DURATION) {
        endRef.current(scoreRef.current)
        return
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [phase])

  const pick = (f: FoodId) => {
    if (busy.current || phase !== 'play') return
    const ok = f === round.want
    scoreRef.current = Math.max(0, scoreRef.current + (ok ? RIGHT : -WRONG))
    setScore(scoreRef.current)
    setMood({ kind: ok ? 'yum' : 'nope', at: clock })
    if (ok) {
      busy.current = true
      window.setTimeout(() => {
        setRound((r) => newRound(r))
        setMood(null)
        busy.current = false
      }, 380)
    }
  }

  const happy = mood?.kind === 'yum'
  const sprite = pixelSrc(frameAt(round.kid, happy ? 'happy' : 'idle', clock, 9)) ?? ''

  return (
    <div className="mx-auto w-full max-w-[480px]">
      <GameHud onQuit={onQuit} middle={`คะแนน ${score}`} right={timeLeft(left)} />
      <div className="retro-box relative bg-[#fbeee0] p-4 select-none">
        {/* the kid and what it wants */}
        <div className="relative mx-auto flex h-48 items-end justify-center sm:h-56">
          <div className="absolute inset-x-[12%] bottom-0 h-3 bg-black/10" />
          <div key={round.kid.id + round.want} className="relative h-[78%] animate-pop">
            <div key={mood?.kind === 'nope' ? mood.at : 'still'} className={`h-full ${mood?.kind === 'nope' ? 'animate-shake' : ''}`}>
              {sprite && <img src={sprite} alt={round.kid.defaultName} draggable={false} className="h-full w-auto max-w-none" />}
            </div>
            {/* thought bubble */}
            <div className="absolute -top-2 left-[78%] flex flex-col items-start">
              <div className="px-frame-flat grid size-16 place-items-center bg-white sm:size-20">
                {happy ? <span className="text-3xl font-bold text-[#d9607e]">♥</span> : <FoodIcon food={round.want} className="w-[70%]" />}
              </div>
              <span className="ml-1 mt-1 size-2.5 border-2 border-ink bg-white" />
              <span className="-ml-0.5 mt-0.5 size-1.5 bg-ink" />
            </div>
          </div>
          {mood?.kind === 'nope' && (
            <span key={mood.at} className="absolute top-2 left-1/2 -translate-x-1/2 animate-float-up text-lg font-bold text-[#b5627a]">ไม่ใช่อันนี้~</span>
          )}
        </div>
        {/* four foods to pick from */}
        <div className="mt-4 grid grid-cols-4 gap-2 sm:gap-3">
          {round.choices.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => pick(f)}
              aria-label={`ให้${FOODS.find((x) => x.id === f)!.name}`}
              className="grid aspect-square cursor-pointer place-items-center border-2 border-ink bg-white shadow-[3px_3px_0_rgba(74,53,48,.3)] transition-transform hover:-translate-y-0.5 active:translate-y-0.5"
            >
              <FoodIcon food={f} className="w-[62%]" />
            </button>
          ))}
        </div>
        {phase === 'ready' && <StartCover hint="ดูว่าเด็ก ๆ อยากกินอะไร แล้วกดให้ตรง · ถูก +2 · ผิด −1" onStart={() => setPhase('play')} />}
      </div>
    </div>
  )
}
