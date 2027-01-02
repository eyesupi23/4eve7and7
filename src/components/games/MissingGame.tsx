import { CHARACTERS, getChar, type CharId } from '../../sprites'
import { GameHud, kidSrc, Lives, pickOne, shuffled, StartCover, useGameState } from './parts'

/**
 * "ใครหายไป?": a few kids stand in a row for a moment, the curtain drops, and when it lifts one of
 * them is gone (the rest also swap places). Pick who's missing. More kids and less time each round.
 * 10 rounds, 3 lives, +3 for each right answer.
 */
const ROUNDS = 10
const LIVES = 3
const POINTS = 3
/** kids in the row, per round */
const ROW = [3, 3, 4, 4, 5, 5, 5, 6, 6, 6]

type Phase = 'ready' | 'look' | 'hide' | 'pick' | 'reveal'

export default function MissingGame({ onEnd, onQuit }: { onEnd: (score: number) => void; onQuit: () => void }) {
  const { g, set, wait } = useGameState(() => ({
    phase: 'ready' as Phase,
    round: 1,
    score: 0,
    lives: LIVES,
    /** the row while looking */
    row: [] as CharId[],
    /** the row after the curtain: the same kids moved around, `null` where the missing one was */
    after: [] as (CharId | null)[],
    missing: CHARACTERS[0].id as CharId,
    picked: null as CharId | null,
    /** seconds to look */
    look: 3,
  }))

  const runRound = async (round: number) => {
    const row = shuffled(CHARACTERS.map((c) => c.id)).slice(0, ROW[round - 1])
    const missing = pickOne(row)
    const rest: (CharId | null)[] = shuffled(row.filter((id) => id !== missing))
    rest.splice(Math.floor(Math.random() * row.length), 0, null)
    const look = Math.max(1.6, 3.2 - round * 0.15)
    set({ round, row, after: rest, missing, picked: null, look, phase: 'look' })
    await wait(look * 1000)
    set({ phase: 'hide' })
    await wait(650)
    set({ phase: 'pick' })
  }

  const pick = async (id: CharId) => {
    if (g.phase !== 'pick') return
    const right = id === g.missing
    set({ picked: id, phase: 'reveal', score: g.score + (right ? POINTS : 0), lives: g.lives - (right ? 0 : 1) })
    await wait(1600)
    if (g.lives <= 0 || g.round >= ROUNDS) onEnd(g.score)
    else void runRound(g.round + 1)
  }

  const row = g.phase === 'look' || g.phase === 'hide' ? g.row : g.after
  const right = g.phase === 'reveal' && g.picked === g.missing
  const message = {
    ready: '',
    look: `รอบ ${g.round}/${ROUNDS} · จำให้ดีว่ามีใครบ้าง!`,
    hide: 'ปิดม่าน~',
    pick: 'ใครหายไปเอ่ย?',
    reveal: right ? `ถูกต้อง! +${POINTS}` : `ไม่ใช่น้า ${getChar(g.missing).defaultName} ต่างหาก`,
  }[g.phase]

  return (
    <div className="mx-auto w-full max-w-[520px]">
      <GameHud onQuit={onQuit} middle={`คะแนน ${g.score}`} right={<Lives left={g.lives} of={LIVES} />} />

      {/* the stage */}
      <div className="retro-box relative h-[10.5rem] touch-manipulation select-none overflow-hidden bg-[#f6e6cf] sm:h-[12rem]">
        <div className="absolute inset-x-0 bottom-0 h-[24%] border-t-4 border-wood-dark bg-[#d9b48c]" />
        <ul className="absolute inset-x-2 bottom-[14%] top-[14%] flex items-end justify-center gap-1 sm:gap-2">
          {row.map((id, i) => (
            <li key={`${g.round}-${i}`} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
              {id ? (
                <img src={kidSrc(id)} alt={getChar(id).defaultName} draggable={false} className="pixelated h-[78%] w-auto max-w-full object-contain object-bottom" />
              ) : g.phase === 'reveal' ? (
                // the missing kid comes back
                <img src={kidSrc(g.missing)} alt={getChar(g.missing).defaultName} draggable={false} className="pixelated h-[78%] w-auto max-w-full animate-pop object-contain object-bottom" />
              ) : (
                <span className="grid h-[78%] w-full max-w-16 place-items-center border-2 border-dashed border-ink/40 text-2xl font-bold text-ink/50">?</span>
              )}
            </li>
          ))}
        </ul>

        {/* time to look */}
        {g.phase === 'look' && (
          <span key={g.round} className="absolute inset-x-0 top-0 block h-1.5 origin-left bg-[#d9607e]" style={{ animation: `shrink ${g.look}s linear both` }} />
        )}

        {/* curtain */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 border-b-4 border-[#7a2f3f] bg-[repeating-linear-gradient(90deg,#c0455e_0_18px,#a8394f_18px_26px)]"
          style={{ transform: `translateY(${g.phase === 'hide' ? 0 : -102}%)`, transition: 'transform 0.3s steps(4, end)' }}
        />

        {g.phase === 'ready' && <StartCover hint="จำหลาน ๆ บนเวทีไว้ ปิดม่านแล้วใครหายไป?" onStart={() => void runRound(1)} />}
      </div>

      <p className="my-3 min-h-7 text-center text-lg font-bold" aria-live="polite">{message}</p>

      {/* answers: every kid */}
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
        {CHARACTERS.map((c) => {
          const isAnswer = g.phase === 'reveal' && c.id === g.missing
          const isWrong = g.phase === 'reveal' && g.picked === c.id && !right
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => pick(c.id)}
              disabled={g.phase !== 'pick'}
              className={`px-frame-flat flex min-w-0 cursor-pointer flex-col items-center gap-0.5 bg-paper p-1.5 transition-transform enabled:hover:-translate-y-0.5 disabled:cursor-default ${g.phase === 'pick' ? '' : 'opacity-70'} ${isAnswer ? '!bg-[#dff0d8] !opacity-100' : ''} ${isWrong ? 'animate-shake !bg-[#f6d6dc] !opacity-100' : ''}`}
            >
              <img src={kidSrc(c.id)} alt="" draggable={false} className="pixelated h-10 w-auto max-w-full object-contain sm:h-12" />
              <span className="w-full truncate text-center text-[11px] font-bold">{c.defaultName}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
