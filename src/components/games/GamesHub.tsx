import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { CHARACTERS, frameAt, getChar, type CharId } from '../../sprites'
import { pixelSrc } from '../../pixel'
import { backend, countToday, type Profile } from '../../data/backend'
import { DAILY_COIN_CAP, GAME_COIN_CAP } from '../../data/rules'
import { Coin, FoodIcon, SilverCoin } from '../Icons'
import { PixelButton } from '../ui'
import CatchGame from './CatchGame'
import MemoryGame from './MemoryGame'
import PeekGame from './PeekGame'
import FeedGame from './FeedGame'
import ShuffleGame from './ShuffleGame'
import MissingGame from './MissingGame'
import { PixelStar } from './parts'

type GameId = 'catch' | 'memory' | 'peek' | 'feed' | 'shuffle' | 'missing'

const GAMES: { id: GameId; name: string; text: string; time: string; color: string; icon: ReactNode }[] = [
  {
    id: 'catch', name: 'รับของกิน', text: 'ขยับหลานเลื่อนรับของกินที่ตกลงมา ระวังอึนะ!', time: '30 วิ', color: '#e9f3fb',
    icon: <span className="relative block size-full"><FoodIcon food="cake" className="absolute top-0 left-[8%] w-[56%]" /><Coin className="absolute right-[4%] bottom-[4%] w-[44%]" /></span>,
  },
  {
    id: 'memory', name: 'จับคู่การ์ด', text: 'เปิดการ์ดหาคู่ให้ครบ', time: '1–2 นาที', color: '#f1e9f8',
    icon: <span className="flex size-full items-center justify-center gap-[8%]">{[0, 1].map((i) => <span key={i} className="grid h-[78%] w-[40%] place-items-center border-2 border-ink bg-ink text-xl font-bold text-white/80" style={{ rotate: i ? '8deg' : '-8deg' }}>?</span>)}</span>,
  },
  {
    id: 'peek', name: 'จ๊ะเอ๋', text: 'แตะหลานๆ ที่โผล่จากกล่อง ระวังอึนะ!', time: '20 วิ', color: '#fbefe0',
    icon: <span className="relative block size-full"><span className="absolute inset-x-[10%] bottom-[8%] h-[40%] border-2 border-ink bg-[#e0ad84] shadow-[inset_0_-5px_0_#c98f6b]" /><span className="absolute top-[4%] left-1/2 -translate-x-1/2 text-3xl font-bold text-[#d9607e]">!</span></span>,
  },
  {
    id: 'feed', name: 'ป้อนให้ถูก', text: 'เลือกให้ตรง ว่าหลานอยากกินอะไร', time: '25 วิ', color: '#eef5e6',
    icon: <span className="relative block size-full"><span className="px-frame-flat absolute top-0 right-0 grid size-[64%] place-items-center bg-white"><FoodIcon food="ramen" className="w-[72%]" /></span><span className="absolute bottom-[6%] left-[10%] size-2.5 border-2 border-ink bg-white" /></span>,
  },
  {
    id: 'shuffle', name: 'หลานอยู่ไหน?', text: 'จำกล่องที่หลานซ่อน กล่องสลับแล้วแตะให้ถูก', time: '30 วิ', color: '#fdf0e6',
    icon: <span className="flex size-full items-end justify-center gap-[6%] pb-[10%]">{[0, 1, 2].map((i) => <span key={i} className="grid h-[52%] w-[28%] place-items-center border-2 border-ink bg-[#e0ad84] text-sm font-bold text-ink/60" style={{ translate: i === 1 ? '0 -18%' : undefined }}>?</span>)}</span>,
  },
  {
    id: 'missing', name: 'ใครหายไป?', text: 'จำหลานบนเวที ปิดม่านแล้วใครหายไป', time: '1 นาที', color: '#f8e7ea',
    icon: <span className="relative block size-full"><span className="absolute inset-x-[4%] top-[4%] h-[30%] border-2 border-ink bg-[repeating-linear-gradient(90deg,#c0455e_0_6px,#a8394f_6px_9px)]" /><span className="absolute inset-x-[4%] bottom-[8%] flex items-end justify-center gap-[6%]">{[0, 1, 2].map((i) => <span key={i} className={`grid h-9 w-[26%] place-items-center border-2 text-sm font-bold ${i === 1 ? 'border-dashed border-ink/50 text-ink/60' : 'border-ink bg-[#f4c6d2]'}`}>{i === 1 ? '?' : ''}</span>)}</span></span>,
  },
]

/** a different kid each round (not the same one twice in a row) */
const randomKid = (not?: CharId) => {
  const pool = CHARACTERS.filter((c) => c.id !== not)
  return pool[Math.floor(Math.random() * pool.length)].id
}

export default function GamesHub({ profile, raceLive = false }: { profile: Profile; char?: CharId; raceLive?: boolean }) {
  const [game, setGame] = useState<GameId | null>(null)
  // the kid who plays the catch game and cheers on the results, picked again every round
  const [char, setChar] = useState<CharId>(() => randomKid())
  const [round, setRound] = useState(0)
  const [result, setResult] = useState<{ score: number; gold: number; silver: number } | null>(null)
  // a count from an earlier day is 0 (the server only resets it at the next payout)
  const goldLeft = Math.max(0, DAILY_COIN_CAP - countToday(profile.earnedToday, profile.day))
  // silver: only while a race is on, with its own daily cap
  const silverLeft = raceLive ? Math.max(0, DAILY_COIN_CAP - countToday(profile.silverToday, profile.silverDay)) : 0
  const left = Math.max(goldLeft, silverLeft)

  const end = useCallback(async (score: number) => {
    const r = await backend.reward(game ?? 'game', score)
    setResult({ score, ...r })
  }, [game])

  const play = (id: GameId) => {
    setResult(null)
    setChar((c) => randomKid(c))
    setGame(id)
    setRound((r) => r + 1)
  }
  const back = () => {
    setGame(null)
    setResult(null)
  }

  // while a game (or its results) is open it covers the whole screen, top bar included
  useEffect(() => {
    if (!game) return
    window.scrollTo(0, 0)
    const html = document.documentElement
    const was = html.style.overflow
    html.style.overflow = 'hidden'
    return () => void (html.style.overflow = was)
  }, [game])

  return (
    <div className="mx-auto w-full max-w-3xl">
      {/* coins left today */}
      <p className="mb-4 flex flex-wrap items-center justify-center gap-x-2 text-center text-sm font-semibold">
        <Coin className="w-4" /> เก็บสะสมได้สูงสุด {GAME_COIN_CAP} เหรียญต่อรอบ · วันนี้เก็บได้อีก {goldLeft}
      </p>
      {raceLive && (
        <p className="-mt-2 mb-4 flex flex-wrap items-center justify-center gap-x-2 text-center text-sm font-semibold">
          <SilverCoin className="w-4" /> ช่วงแข่ง: ได้เหรียญเงินเท่าเหรียญทอง · วันนี้เก็บได้อีก {silverLeft}
        </p>
      )}

      <ul className="grid grid-cols-2 gap-3 sm:gap-5">
        {GAMES.map((g) => (
          <li key={g.id}>
            <button
              type="button"
              onClick={() => play(g.id)}
              disabled={left <= 0}
              className="retro-box group flex h-full w-full cursor-pointer flex-col items-center gap-2 p-3 text-center transition-transform enabled:hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-50 sm:p-5"
              style={{ background: g.color }}
            >
              <span className="block size-16 transition-transform group-enabled:group-hover:rotate-[-4deg] sm:size-20">{g.icon}</span>
              <span className="text-lg font-bold leading-tight sm:text-2xl">{g.name}</span>
              <span className="text-xs opacity-75 sm:text-sm">{g.text}</span>
              <span className="mt-auto bg-white/80 px-2 py-0.5 text-xs font-bold">{left > 0 ? `⏱ ${g.time}` : 'วันนี้เหรียญครบแล้ว'}</span>
            </button>
          </li>
        ))}
      </ul>

      {game && (
        <div className="wallpaper fixed inset-0 z-50 overflow-y-auto bg-[#f1e5d1]">
          <div className="mx-auto flex min-h-full w-full max-w-xl flex-col p-3 sm:p-6">
            {!result ? (
              <>
                {game === 'catch' && <CatchGame key={round} char={getChar(char)} onEnd={end} onQuit={back} />}
                {game === 'memory' && <MemoryGame key={round} onEnd={end} onQuit={back} />}
                {game === 'peek' && <PeekGame key={round} onEnd={end} onQuit={back} />}
                {game === 'feed' && <FeedGame key={round} onEnd={end} onQuit={back} />}
                {game === 'shuffle' && <ShuffleGame key={round} onEnd={end} onQuit={back} />}
                {game === 'missing' && <MissingGame key={round} onEnd={end} onQuit={back} />}
              </>
            ) : (
              <Results score={result.score} coins={result.gold} silver={raceLive || result.silver > 0 ? result.silver : null} char={char} capped={result.gold < Math.min(GAME_COIN_CAP, result.score)} canPlay={left > 0} onAgain={() => play(game)} onBack={back} />
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const CONFETTI_COLORS = ['#f2c14e', '#e9a0b4', '#9fc0da', '#a8bf9c', '#c9a6e0', '#f0a77a']

function Results({ score, coins, silver, char, capped, canPlay, onAgain, onBack }: {
  /** silver: null when there is no race */
  score: number; coins: number; silver: number | null; char: CharId; capped: boolean; canPlay: boolean; onAgain: () => void; onBack: () => void
}) {
  const stars = score >= 20 ? 3 : score >= 10 ? 2 : score > 0 ? 1 : 0
  const line = ['ไม่เป็นไรน้า ลองใหม่!', 'เกือบแล้ว อีกนิดเดียว~', 'เยี่ยมไปเลย~', 'เก่งที่สุดเลย!'][stars]
  const c = getChar(char)
  const [t, setT] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setT((n) => n + 0.1), 100)
    return () => window.clearInterval(id)
  }, [])
  const sprite = pixelSrc(frameAt(c, stars >= 2 ? 'happy' : 'idle', t, 8)) ?? ''
  const confetti = useMemo(
    () => [...Array(stars >= 2 ? 26 : 10)].map((_, i) => ({
      left: `${Math.random() * 100}%`,
      delay: `${-Math.random() * 2.8}s`,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      drift: `${Math.round(Math.random() * 60 - 30)}px`,
      size: Math.random() < 0.5 ? 8 : 12,
    })),
    [stars],
  )

  return (
    <div className="relative">
      {/* confetti */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {confetti.map((p, i) => (
          <span key={i} className="absolute top-0 animate-confetti" style={{ left: p.left, width: p.size, height: p.size, background: p.color, animationDelay: p.delay, '--drift': p.drift } as CSSProperties} />
        ))}
      </div>

      <div className="retro-box relative mx-auto w-full max-w-sm bg-paper px-5 pt-6 pb-5 text-center">
        {/* stars */}
        <div className="mb-1 flex items-end justify-center gap-2" role="img" aria-label={`ได้ ${stars} ดาว`}>
          {[0, 1, 2].map((i) => (
            <span key={i} className="animate-star" style={{ animationDelay: `${0.15 + i * 0.2}s` }}>
              <PixelStar on={i < stars} className={i === 1 ? 'size-14' : 'size-11'} />
            </span>
          ))}
        </div>
        <p className="text-2xl font-bold text-roof">{line}</p>

        {/* the kid cheering */}
        <div className="relative mx-auto my-2 h-28 w-28">
          <span className="absolute inset-x-4 bottom-0 h-2 bg-black/10" />
          {sprite && <img src={sprite} alt={c.defaultName} draggable={false} className={`absolute bottom-1 left-1/2 h-24 w-auto max-w-none -translate-x-1/2 ${stars >= 2 ? 'animate-bob' : ''}`} />}
          {stars >= 2 && <span className="absolute top-0 right-0 animate-twinkle text-xl text-[#d9607e]">♥</span>}
        </div>

        <div className={`mx-auto mb-4 grid gap-2 ${silver === null ? 'max-w-[16rem] grid-cols-2' : 'max-w-[20rem] grid-cols-3'}`}>
          <div className="px-frame-flat bg-white py-2">
            <p className="text-xs font-semibold opacity-70">คะแนน</p>
            <p className="text-3xl font-bold leading-none">{score}</p>
          </div>
          <div className="px-frame-flat bg-[#fff3c4] py-2">
            <p className="text-xs font-semibold opacity-70">ได้เหรียญ</p>
            <p className="flex items-center justify-center gap-1 text-3xl font-bold leading-none">
              <Coin className="w-6 animate-pop" /> {coins}
            </p>
          </div>
          {silver !== null && (
            <div className="px-frame-flat bg-[#eef1f5] py-2">
              <p className="text-xs font-semibold opacity-70">เหรียญเงิน</p>
              <p className="flex items-center justify-center gap-1 text-3xl font-bold leading-none">
                <SilverCoin className="w-6 animate-pop" /> {silver}
              </p>
            </div>
          )}
        </div>
        {capped && <p className="mb-3 text-xs opacity-70">เก็บเหรียญครบโควตาวันนี้แล้ว พรุ่งนี้มาใหม่นะ</p>}

        <div className="flex justify-center gap-2">
          <PixelButton tone="dark" onClick={onAgain} disabled={!canPlay}>เล่นอีกรอบ</PixelButton>
          <PixelButton onClick={onBack}>เลือกเกม</PixelButton>
        </div>
      </div>
    </div>
  )
}
