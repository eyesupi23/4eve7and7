import { AssetIcon, type AssetIconName } from './Icons'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { CHARACTERS, getChar, portrait, type CharId } from '../sprites'
import type { RoomData } from '../data/backend'
import { inHospital, moodLabel, needText, sulking, topNeed, type Need } from '../data/rules'
import { Coin, Crown } from './Icons'
import { RaceTrack, SilverCount } from './Race'
import { raceStatus, raceWinner, type Race } from '../data/race'
import { Portrait } from './ui'
import { miniKey, pixelSrc } from '../pixel'
import {
  Bunting,
  ChristmasTree,
  CozyWindow,
  FairyLights,
  Frame,
  Garland,
  Holly,
  isChristmas,
  PixelIcon,
  Plant,
  Snowfall,
  Stocking,
  Wreath,
} from './hall/Decor'
import { members, PixelMember } from './hall/PixelMember'
import RetroTV from './RetroTV'
import AdminReset, { useLongPress } from './AdminReset'

interface Props {
  rooms: Record<CharId, RoomData>
  coins: number
  /** race silver (shown while a race is on) */
  silver: number
  race: Race
  onEnter: (room: CharId) => void
  onGames: () => void
  /** open the how-to-play window again */
  onHelp: () => void
  /** no how-to window is open: the hall TV may play (it holds while one is open, then carries on) */
  welcomed: boolean
}

type Slot = CharId | 'games'

/** door colours (muted, warm) */
const DOOR_COLOR: Record<Slot, string> = {
  beni: '#d39a95',
  bb: '#c98a7e',
  capi: '#b5a3c9',
  peachy: '#e0b483',
  benbo: '#d9a17a',
  fasol: '#9fb5c9',
  ryu: '#8f9fbd',
  games: '#a8bf9c',
}

/** per-pet size tweak in the hall (1 = same height as the others) */
const HALL_SCALE: Partial<Record<CharId, number>> = { peachy: 0.92 }

/** sign icon for what the pet needs, the same icons as the room's status bars */
const NEED_ICON: Record<Exclude<Need, null>, AssetIconName> = { hungry: 'eat', sleepy: 'power', lonely: 'heart', dirty: 'clean' }

const UPPER: Slot[] = ['fasol', 'ryu', 'benbo']
const GROUND_LEFT: Slot[] = ['bb', 'capi']
const GROUND_RIGHT: Slot[] = ['peachy', 'beni']

const reduceMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** the front page: a cosy two-floor house hall, one door per room, the pets sitting on the rug */
export default function Lobby({ rooms, coins, silver, race, onEnter, onGames, onHelp, welcomed }: Props) {
  const raceLive = raceStatus(race.info) === 'live'
  const champ = raceWinner(race)
  const [adminOpen, setAdminOpen] = useState(false)
  const adminHold = useLongPress(() => setAdminOpen(true))
  const christmas = isChristmas()
  const hour = new Date().getHours()
  const night = hour < 6 || hour >= 18
  const [opening, setOpening] = useState<Slot | null>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  const go = (slot: Slot) => {
    if (opening) return
    setOpening(slot)
    timer.current = window.setTimeout(() => (slot === 'games' ? onGames() : onEnter(slot)), reduceMotion() ? 0 : 450)
  }

  const door = (slot: Slot, size: 'big' | 'small', lamps: boolean) => (
    <Door key={slot} slot={slot} room={slot === 'games' ? undefined : rooms[slot]} open={opening === slot} size={size} lamps={lamps} crown={slot === champ} onClick={() => go(slot)} />
  )

  return (
    <div className="flex min-h-dvh flex-col bg-[#d9c7ac]">
      {christmas && <Snowfall />}
      <div className="wallpaper relative mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-hidden border-wood-dark text-ink sm:border-x-4">
        {/* ceiling edge */}
        <div aria-hidden="true" className="h-3 bg-wood-dark" />
        <Bunting />

        {/* how to play + mini-games + coins */}
        <div className="absolute top-9 right-3 z-20 flex items-center gap-2 sm:top-10 sm:right-5">
          <button
            type="button"
            onClick={onHelp}
            aria-label="วิธีเล่น"
            title="วิธีเล่น"
            className="px-frame-flat grid size-9 cursor-pointer place-items-center bg-paper text-lg font-bold text-roof transition hover:-translate-y-0.5 sm:size-10 sm:text-xl"
          >
            ?
          </button>
          <button
            type="button"
            onClick={onGames}
            aria-label="เล่นมินิเกมหาเหรียญ"
            title="มินิเกม"
            className="px-frame-flat grid size-9 cursor-pointer place-items-center bg-paper text-roof transition hover:-translate-y-0.5 sm:size-10"
          >
            <AssetIcon name="minigame" className="size-6" />
          </button>
          {/* hidden admin shortcut: hold the coins for 5 seconds */}
          <span
            {...adminHold}
            className="px-frame-flat flex h-9 touch-none items-center gap-1.5 bg-paper px-2.5 text-base font-bold select-none sm:h-10 sm:text-lg"
            aria-label={`มี ${coins} เหรียญ`}
          >
            <Coin className="w-5" /> {coins}
          </span>
          {raceLive && <SilverCount silver={silver} className="px-frame-flat h-9 bg-paper px-2.5 text-base sm:h-10 sm:text-lg" />}
        </div>

        {/* windows + picture frames */}
        <CozyWindow night={night} className="absolute top-28 left-[7%] hidden h-48 w-20 sm:block" />
        <CozyWindow night={night} className="absolute top-28 right-[7%] hidden h-48 w-20 sm:block" />
        <Frame icon="heart" className="absolute top-[13.5rem] left-[22%] hidden -rotate-3 lg:grid" />
        <Frame icon="music" className="absolute top-[12rem] right-[22%] hidden rotate-2 lg:grid" />

        <header className="relative z-10 px-4 pt-24 text-center sm:pt-16">
          <h1 className="flex items-center justify-center gap-2 text-2xl font-bold text-[#d9607e] sm:text-3xl">
            {christmas && <Holly className="w-4" />}
            4EVE HOME
            {christmas && <Holly className="w-4" />}
          </h1>
          <p className="mt-2 text-lg leading-tight font-bold sm:text-2xl">
            ฟีฟ<span className="text-[#d9607e]"> 7 </span> หลาน<span className="text-[#d9607e]"> 7 </span>
          </p>
          <p className="mt-2 text-sm font-semibold opacity-75 sm:text-lg">ช่วยกันดูแลเด็กๆ ตอนฟีฟไม่อยู่หน่อยน้าาาา~</p>
        </header>

        {/* the kids' race (while it's on, and for a while after) */}
        <div className="relative z-10">
          <RaceTrack race={race} />
        </div>

        {/* hall: mezzanine + ground floor */}
        <section aria-label="ประตูห้องต่าง ๆ" className="relative z-10 mt-8 flex flex-1 flex-col justify-end">
          <div className="relative mx-auto w-full sm:w-[72%]">
            <FairyLights className="absolute inset-x-6 -top-2" />
            <div className="flex flex-nowrap items-end justify-center gap-x-1 px-1 pt-4 sm:gap-x-4 sm:px-4">
              {UPPER.map((s) => door(s, 'big', true))}
            </div>
            {/* cream balcony railing (in front of the doors) + mezzanine floor */}
            <div aria-hidden="true" className="pointer-events-none relative -mt-12 sm:-mt-14">
              {christmas ? (
                <>
                  <ChristmasTree gifts={false} className="absolute bottom-[calc(100%-3.6rem)] left-[2%] h-24 sm:bottom-[calc(100%-4.1rem)] sm:h-28" />
                  <ChristmasTree gifts={false} className="absolute right-[2%] bottom-[calc(100%-3.6rem)] h-24 sm:bottom-[calc(100%-4.1rem)] sm:h-28" />
                </>
              ) : (
                <>
                  <Plant className="absolute bottom-[calc(100%-3.6rem)] left-[3%] sm:bottom-[calc(100%-4.1rem)]" />
                  <Plant className="absolute right-[3%] bottom-[calc(100%-3.6rem)] sm:bottom-[calc(100%-4.1rem)]" />
                </>
              )}
              <div className="relative h-2.5 bg-wood-dark">{christmas && <Garland swags={8} className="absolute inset-x-0 top-1.5 z-10" />}</div>
              <div className="relative h-9 bg-[repeating-linear-gradient(90deg,var(--color-paper)_0_6px,transparent_6px_20px)] sm:h-11" />
              <div className="relative h-4 border-b-4 border-wood-dark bg-wood" />
              <div className="h-4 bg-[linear-gradient(180deg,rgb(74_53_48/0.18),transparent)]" />
            </div>
          </div>

          {/* ground floor */}
          <div className="relative mt-6 sm:mt-2">
            {/* wooden lower wall */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[38%] border-t-4 border-wood bg-wood-light/60 bg-[repeating-linear-gradient(90deg,transparent_0_46px,rgb(116_80_56/0.25)_46px_49px)]"
            />
            <Stairs side="left" />
            <Stairs side="right" />
            <div className="relative flex items-end justify-center gap-1 px-1 sm:gap-6 sm:px-3">
              <div className="flex items-end gap-1 sm:gap-3">{GROUND_LEFT.map((s) => door(s, 'small', false))}</div>
              <Fireplace christmas={christmas} />
              <div className="flex items-end gap-1 sm:gap-3">{GROUND_RIGHT.map((s) => door(s, 'small', false))}</div>
            </div>
          </div>
        </section>

        {/* wooden floor + rug + the pets sitting around the table */}
        <Floor rooms={rooms} christmas={christmas} welcomed={welcomed} champ={champ} />
      </div>
      <AdminReset open={adminOpen} onClose={() => setAdminOpen(false)} />
    </div>
  )
}

/* ---------- doors ---------- */

/** wall lamp beside a door */
function WallLamp() {
  return (
    <span aria-hidden="true" className="relative mb-[55%] hidden w-4 flex-col items-center sm:flex">
      <span className="h-1 w-2 bg-wood-dark" />
      <span className="h-4 w-4 bg-butter shadow-[0_0_16px_8px_rgb(243_207_142/0.45)]" />
      <span className="h-1 w-3 bg-wood-dark" />
      <span className="h-3 w-1 bg-wood-dark" />
    </span>
  )
}

function Door({ slot, room, open, size, lamps, crown, onClick }: {
  slot: Slot; room?: RoomData; open: boolean; size: 'big' | 'small'; lamps: boolean; crown: boolean; onClick: () => void
}) {
  const christmas = isChristmas()
  const isGames = slot === 'games'
  const char = isGames ? null : getChar(slot)
  const s = room?.state
  const hosp = !!s && inHospital(s)
  const sulk = !!s && !hosp && sulking(s)
  const asleep = !!s?.asleep && !hosp
  const need = s && !asleep && !hosp && !sulk ? topNeed(s) : null
  const name = isGames ? 'GAME' : char!.defaultName
  const label = isGames
    ? 'เข้า GAME ROOM เล่นมินิเกมหาเหรียญ'
    : hosp
      ? `ห้องของ${name} ปิดอยู่ ${name}พักฟื้นที่โรงพยาบาล`
      : `เข้าห้องของ${name} ตอนนี้${sulk ? 'งอนอยู่' : s ? moodLabel(s) : ''}${need ? ` ${needText(need, name)}` : ''}`
  // status shown on the sign: green fine, pink needs something, purple asleep, red cross in hospital, grey sulking
  const statusColor = isGames ? 'text-roof' : hosp ? 'text-[#d9607e]' : sulk ? 'text-ink/40' : asleep ? 'text-[#8d88b5]' : need ? 'text-[#d9607e]' : 'text-pine'
  const width = size === 'big' ? 'w-[4.6rem] sm:w-28' : 'w-[3.9rem] sm:w-24'

  return (
    <button type="button" onClick={onClick} aria-label={label} className="group flex cursor-pointer flex-col items-center outline-none">
      {/* hanging sign */}
      <span className="relative z-10 mb-2 flex flex-col items-center">
        <span aria-hidden="true" className="flex w-14 justify-between">
          <span className="h-2 w-0.5 bg-wood-dark" />
          <span className="h-2 w-0.5 bg-wood-dark" />
        </span>
        {christmas && <Holly className="absolute -top-0.5 -right-2 z-10 w-5 sm:w-6" />}
        {/* the race winner's crown, on top of its sign */}
        {crown && <Crown className="absolute -top-3 left-1/2 z-10 w-6 -translate-x-1/2 drop-shadow-[1px_1px_0_rgb(74_53_48/0.4)] sm:-top-4 sm:w-8" />}
        <span className="px-frame-flat flex min-h-8 items-center justify-center gap-0.5 bg-paper px-1 py-1 text-center text-[10px] leading-tight font-bold whitespace-nowrap text-ink sm:min-h-9 sm:gap-1.5 sm:px-2.5 sm:text-[15px]">
          <span className={statusColor}>
            {hosp ? (
              // pixel red cross: off at the hospital
              <span aria-hidden="true" className="relative block size-3 animate-twinkle sm:size-4">
                <span className="absolute inset-x-[35%] inset-y-0 bg-current" />
                <span className="absolute inset-y-[35%] inset-x-0 bg-current" />
              </span>
            ) : (
              <AssetIcon name={isGames ? 'minigame' : asleep ? 'sleep' : need ? NEED_ICON[need] : 'heart'} className={`size-3 shrink-0 sm:size-4 ${need ? 'animate-twinkle' : ''}`} />
            )}
          </span>
          {name}
        </span>
      </span>

      <span className="flex items-end gap-1.5 sm:gap-2">
        {lamps && <WallLamp />}

        {/* wooden frame */}
        <span className={`px-arch block ${width} bg-wood-dark p-1.5 group-focus-visible:bg-roof sm:p-2`}>
          <span className="px-arch relative block aspect-[3/5] w-full bg-[#5a423a] [perspective:600px]">
            {/* warm light inside the room */}
            <span className="px-arch absolute inset-1 bg-[radial-gradient(circle_at_50%_70%,var(--color-paper),var(--color-glow)_70%)]" />
            {/* the door itself */}
            <span
              className="px-arch absolute inset-1 origin-left transition-transform duration-300 ease-[steps(4)] group-hover:[transform:rotateY(-62deg)] group-focus-visible:[transform:rotateY(-62deg)]"
              style={{ backgroundColor: DOOR_COLOR[slot], transform: open ? 'rotateY(-80deg)' : undefined }}
            >
              {/* little round window: dark when the pet is asleep */}
              <span
                className={`absolute top-[13%] left-1/2 grid aspect-square w-[38%] -translate-x-1/2 place-items-center rounded-full border-4 border-paper/80 ${
                  asleep ? 'bg-[radial-gradient(circle,#9a97bf,#6f6c97)]' : 'bg-[radial-gradient(circle,var(--color-paper),var(--color-glow))]'
                }`}
              >
                <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-paper/80" />
                <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-paper/80" />
              </span>
              {/* lower panel */}
              <span className="absolute inset-x-[16%] bottom-[8%] h-[34%] border-4 border-white/30" />
              {christmas ? (
                <Wreath className="absolute bottom-[14%] left-1/2 w-[40%] -translate-x-1/2" />
              ) : (
                <span className="absolute bottom-[19%] left-1/2 -translate-x-1/2 text-paper/80">
                  <PixelIcon name="heart" className="size-3 sm:size-4" />
                </span>
              )}
              {/* knob */}
              <span className="absolute top-[56%] right-[11%] size-2.5 rounded-full bg-butter shadow-[1px_1px_0_0_var(--color-wood-dark)] sm:size-3" />
            </span>
          </span>
        </span>

        {lamps && <WallLamp />}
      </span>
      {/* doormat */}
      <span aria-hidden="true" className={`-mt-0.5 block h-2 w-[70%] rounded-[2px] ${christmas ? 'bg-holly/80 shadow-[0_-2px_0_0_var(--color-snow)]' : 'bg-roof-dark/70'}`} />
    </button>
  )
}

/* ---------- ground floor pieces ---------- */

/** steps from the floor up to the mezzanine, with a runner */
function Stairs({ side }: { side: 'left' | 'right' }) {
  const steps = 8
  const pts: string[] = side === 'left' ? ['0% 100%'] : ['100% 100%']
  for (let i = 0; i < steps; i++) {
    const x1 = (i / steps) * 100
    const y = 100 - ((i + 1) / steps) * 100
    const x2 = ((i + 1) / steps) * 100
    if (side === 'left') pts.push(`${x1}% ${y}%`, `${x2}% ${y}%`)
    else pts.push(`${100 - x1}% ${y}%`, `${100 - x2}% ${y}%`)
  }
  pts.push(side === 'left' ? '100% 100%' : '0% 100%')
  return (
    <div
      aria-hidden="true"
      className={`absolute bottom-0 hidden h-full w-[15%] sm:block ${side === 'left' ? 'left-0' : 'right-0'}`}
      style={{
        clipPath: `polygon(${pts.join(',')})`,
        backgroundColor: 'var(--color-wood-light)',
        backgroundImage: 'linear-gradient(var(--color-paper) 4px, var(--color-rug) 4px, var(--color-rug) 9px, transparent 9px)',
        backgroundSize: `100% ${100 / steps}%`,
      }}
    />
  )
}

function Fireplace({ christmas }: { christmas: boolean }) {
  return (
    <div className="flex w-[30%] max-w-52 min-w-20 flex-col items-center self-end" aria-hidden="true">
      {/* mantel: plant + three little candles */}
      <div className="flex w-[112%] items-end justify-evenly px-[6%] pb-0.5">
        <Plant small className="hidden sm:flex" />
        {[0, 0.25, 0.5].map((d) => (
          <span key={d} className="flex flex-col items-center">
            <span className="h-2 w-1 origin-bottom animate-flicker bg-ember" style={{ animationDelay: `${d}s` }} />
            <span className="h-4 w-1.5 bg-paper" />
          </span>
        ))}
      </div>
      <div className="relative z-10 h-3 w-[118%] bg-wood-dark">
        {christmas && (
          <>
            <Garland swags={4} className="absolute inset-x-0 top-1" />
            <div className="absolute inset-x-[12%] top-full flex justify-between">
              <Stocking className="w-3.5 sm:w-5" />
              <Stocking color="#6f8f6a" className="w-3.5 sm:w-5" />
              <Stocking className="w-3.5 sm:w-5" />
            </div>
          </>
        )}
      </div>
      {/* brick body + fire */}
      <div className="bricks w-full p-2 sm:p-3">
        <div className="px-arch relative aspect-[5/4] w-full overflow-hidden bg-[#5a423a]">
          <span className="absolute inset-x-0 bottom-0 h-3/4 bg-[radial-gradient(ellipse_at_50%_100%,rgb(243_207_142/0.6),transparent_70%)]" />
          <span className="absolute bottom-[14%] left-[24%] h-[34%] w-[16%] origin-bottom animate-flicker bg-ember" />
          <span className="absolute bottom-[14%] left-[41%] h-[48%] w-[18%] origin-bottom animate-flicker bg-ember [animation-delay:0.3s]" />
          <span className="absolute bottom-[14%] left-[60%] h-[30%] w-[16%] origin-bottom animate-flicker bg-ember [animation-delay:0.7s]" />
          <span className="absolute bottom-[14%] left-[45%] h-[28%] w-[10%] origin-bottom animate-flicker bg-butter [animation-delay:0.2s]" />
          <span className="absolute bottom-[14%] left-[28%] h-[16%] w-[8%] origin-bottom animate-flicker bg-butter [animation-delay:0.5s]" />
          <span className="absolute inset-x-[16%] bottom-[6%] h-[10%] bg-wood" />
        </div>
      </div>
    </div>
  )
}

/* ---------- floor with the pets ---------- */

/** seats around the table (% of the rug area); the back row is a little smaller */
const SEATS = [
  { x: 28, y: 92, scale: 1 },
  { x: 11, y: 62, scale: 0.93 },
  { x: 30, y: 37, scale: 0.86 },
  { x: 50, y: 34, scale: 0.86 },
  { x: 70, y: 37, scale: 0.86 },
  { x: 89, y: 62, scale: 0.93 },
  { x: 72, y: 92, scale: 1 },
]

/** floating music notes and hearts */
const NOTES = [
  { left: '12%', delay: '0s', drift: '-10px', icon: 'music' as const },
  { left: '30%', delay: '1.2s', drift: '8px', icon: 'heart' as const },
  { left: '50%', delay: '0.6s', drift: '-6px', icon: 'music' as const },
  { left: '68%', delay: '1.8s', drift: '10px', icon: 'heart' as const },
  { left: '86%', delay: '2.6s', drift: '-8px', icon: 'music' as const },
]

const BUBBLE_MS = 3600
/** members calling their children in speech bubbles (switched off for now: set to true to bring them back) */
const SHOW_CALLS = false

/** what a member says when she calls her own child, by how it is doing */
function callLine(pet: string, room: RoomData | undefined, turn: number) {
  if (!room) return `${pet}~`
  const s = room.state
  if (s.asleep) return `ชู่ว… ${pet}หลับอยู่`
  const need = topNeed(s)
  if (need === 'hungry') return `${pet}~ หิวแล้วเหรอลูก?`
  if (need === 'sleepy') return `${pet} ง่วงแล้วเหรอลูก`
  if (need === 'dirty') return `${pet}~ ไปอาบน้ำกันนะลูก`
  if (need === 'lonely') return `${pet} เหงาเหรอ มาเล่นกับแม่มา`
  return [`${pet}~ มาหาแม่มา`, `${pet}ลูกแม่ น่ารักที่สุด`, `${pet}~ คิดถึงจังเลย`, `${pet}ลูกรัก~`][turn % 4]
}

/** members take turns calling their pets; ones whose pet needs something get more turns */
function useCaller() {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), BUBBLE_MS)
    return () => clearInterval(t)
  }, [])
  return tick
}

const bubbleAlign = (x: number) => (x <= 15 ? 'left-0' : x >= 85 ? 'right-0' : 'left-1/2 -translate-x-1/2')
const tailAlign = (x: number) => (x <= 15 ? 'left-4' : x >= 85 ? 'right-4' : 'left-1/2 -translate-x-1/2')

/** each pet's voice clip in src/assets/voice, named after the pet (ซอล's is sol.m4a) */
const VOICES = import.meta.glob('../assets/voice/*.{m4a,mp3,ogg,wav}', { eager: true, import: 'default' }) as Record<string, string>
const VOICE_FILE: Partial<Record<CharId, string>> = { fasol: 'sol' }
const voiceOf = (id: CharId) => {
  const base = VOICE_FILE[id] ?? id
  return Object.entries(VOICES).find(([path]) => path.split('/').pop()!.replace(/\.\w+$/, '') === base)?.[1]
}

/** plays one clip at a time: pressing the same speaker again stops it, another one switches */
function useVoicePlayer() {
  const audio = useRef<HTMLAudioElement | null>(null)
  const [playing, setPlaying] = useState<CharId | null>(null)
  const stop = () => {
    const a = audio.current
    if (a) {
      a.onended = null
      a.pause()
    }
    audio.current = null
    setPlaying(null)
  }
  useEffect(() => stop, [])
  const toggle = (id: CharId, src: string) => {
    const again = playing === id
    stop()
    if (again) return
    const a = new Audio(src)
    audio.current = a
    a.onended = () => audio.current === a && stop()
    setPlaying(id)
    a.play().catch(() => audio.current === a && stop())
  }
  return { playing, toggle }
}

function Floor({ rooms, christmas, welcomed, champ }: { rooms: Record<CharId, RoomData>; christmas: boolean; welcomed: boolean; champ: CharId | null }) {
  const tick = useCaller()
  const voice = useVoicePlayer()
  // a queue that lists members with a needy pet twice, so they speak up more often
  const queue = useMemo(
    () => members.flatMap((m) => {
      const s = rooms[m.pet]?.state
      return s && !s.asleep && topNeed(s) ? [m.id, m.id] : [m.id]
    }),
    [rooms],
  )
  const speaking = queue[tick % queue.length]

  return (
    <div className="wood-floor relative z-10 border-t-4 border-wood-dark px-2 pt-10 pb-12 sm:pt-12 sm:pb-16">
      <div className="relative mx-auto aspect-[2/1] w-full max-w-4xl">
        {/* oval rug with a stitched edge */}
        <div
          aria-hidden="true"
          className="absolute -inset-x-[2%] top-[16%] -bottom-[12%] rounded-[50%] border-4 border-rug-dark bg-rug outline-4 outline-offset-[-14px] outline-paper/60 outline-dashed"
        />
        {NOTES.map((n) => (
          <span
            key={n.left}
            aria-hidden="true"
            className="absolute -top-4 animate-note text-roof"
            style={{ left: n.left, animationDelay: n.delay, '--drift': n.drift } as CSSProperties}
          >
            <PixelIcon name={n.icon} className="size-3.5 sm:size-4" />
          </span>
        ))}
        {christmas && <ChristmasTree className="absolute -top-[10%] left-0 h-[38%] sm:top-[2%] sm:-left-[12%] sm:h-[52%]" />}
        {/* the TV holds while a member's voice plays, then carries on */}
        <TeaTable tvLive={welcomed} tvPaused={voice.playing !== null} />
        <ul aria-label="ผู้เลี้ยงนั่งล้อมวงกับลูก ๆ ในโถง">
          {members.map((m, i) => {
            const char = getChar(m.pet)
            const room = rooms[m.pet]
            const { x, y, scale } = SEATS[i % SEATS.length]
            const s = room?.state
            const away = !!s && inHospital(s) // at the hospital: not sitting here
            const need = s && !s.asleep && !away ? topNeed(s) : null
            const talking = SHOW_CALLS && speaking === m.id
            // the pet sits on the outer side of its parent (inner side at the very edges, so it stays on the rug)
            const petLeft = x <= 15 ? false : x >= 85 ? true : x < 50
            return (
              <li
                key={m.id}
                className="absolute flex flex-col items-center"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  zIndex: talking ? 100 : Math.round(y),
                  transform: `translate(-50%, -100%) scale(${scale})`,
                  transformOrigin: '50% 100%',
                }}
              >
                {talking && (
                  <span role="status" className={`pointer-events-none absolute bottom-[calc(100%+0.5rem)] z-10 w-max max-w-[9rem] sm:max-w-[12rem] ${bubbleAlign(x)}`}>
                    <span key={tick} className="block origin-bottom animate-pop border-2 border-ink bg-paper px-2 py-1 text-center text-[11px] leading-snug font-semibold text-ink shadow-[2px_2px_0_0_rgb(74_53_48/0.3)] sm:border-[3px] sm:text-sm">
                      {callLine(char.defaultName, room, tick)}
                    </span>
                    <span aria-hidden="true" className={`absolute top-full flex flex-col items-center ${tailAlign(x)}`}>
                      <span className="-mt-0.5 h-2 w-4 border-x-2 border-ink bg-paper sm:border-x-[3px]" />
                      <span className="h-1.5 w-2 bg-ink" />
                    </span>
                  </span>
                )}
                {/* just sitting here: rooms are entered through the doors only */}
                <div
                  role="img"
                  aria-label={away ? `${m.name} รอ${char.defaultName}กลับจากโรงพยาบาล` : `${m.name} กับ${char.defaultName} ลูกของเธอ${need ? ` ${needText(need, char.defaultName)}` : s?.asleep ? ' กำลังหลับ' : ''}`}
                  className="relative block"
                >
                  <PixelMember member={m} hat={christmas} calling={talking} delay={`${(i % 3) * 0.18}s`} className="block h-[4.5rem] w-[3.15rem] sm:h-[6.5rem] sm:w-[4.5rem]" />
                  {/* her pet, sitting beside her */}
                  {/* her child, about as big as she is, colours softened to sit with the house */}
                  <span
                    className={`absolute bottom-0 block size-[3.1rem] sm:size-[5.6rem] ${away ? 'invisible' : ''} ${petLeft ? 'right-full -mr-2.5 sm:-mr-4' : 'left-full -ml-2.5 sm:-ml-4'}`}
                    style={{ filter: s?.asleep ? 'saturate(0.6) sepia(0.12) brightness(0.92)' : 'saturate(0.78) sepia(0.1)' }}
                  >
                    {/* sized by height so wide pets (like เบนิ with her ears) aren't shrunk to fit a square */}
                    <img
                      src={pixelSrc(miniKey(char)) ?? pixelSrc(portrait(char)) ?? portrait(char)}
                      alt=""
                      draggable={false}
                      className={`pixelated absolute bottom-0 left-1/2 w-auto max-w-none -translate-x-1/2 ${s?.asleep ? '' : 'animate-sway'}`}
                      // the same little bob as the members, half a beat after its parent (asleep: lies still)
                      style={{ height: `${(HALL_SCALE[m.pet] ?? 1) * 100}%`, animationDelay: `${(i % 3) * 0.18 + 0.8}s` }}
                    />
                    {s?.asleep && <span className="absolute -top-2 right-0 animate-bob text-xs font-bold text-[#7d7aa6] sm:text-sm">z z</span>}
                    {champ === m.pet && (
                      <span className="absolute left-1/2 block w-5 -translate-x-1/2 sm:w-8" style={{ bottom: `${(HALL_SCALE[m.pet] ?? 1) * 100 - 8}%` }}>
                        <Crown className="block w-full" />
                      </span>
                    )}
                    {need && <span className="absolute top-0 right-1 size-2 animate-twinkle bg-[#d9607e] sm:size-3" />}
                  </span>
                </div>
                {/* name tag */}
                <span className="mt-0.5 bg-paper/90 px-1 text-[9px] font-bold leading-tight sm:text-[11px]">{m.name}</span>
                {/* speaker: plays this pet's voice */}
                {voiceOf(m.pet) && (
                  <button
                    type="button"
                    onClick={() => voice.toggle(m.pet, voiceOf(m.pet)!)}
                    aria-label={voice.playing === m.pet ? `หยุดเสียงของ${char.defaultName}` : `ฟังเสียงของ${char.defaultName}`}
                    aria-pressed={voice.playing === m.pet}
                    className={`mt-0.5 grid size-5 cursor-pointer place-items-center border border-wood-dark/40 sm:size-6 ${
                      voice.playing === m.pet ? 'bg-roof text-paper' : 'bg-white text-ink hover:bg-white/80'
                    }`}
                  >
                    <AssetIcon name="sound" className={`size-3.5 sm:size-4 ${voice.playing === m.pet ? 'animate-pulse' : ''}`} />
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** the hall TV's clip (change the link here) */
export const HALL_TV = 'https://youtu.be/K3hdpy6gRRU?si=hhonotowAKJgQWQp'

/** the low table in the middle of the rug, with the hall TV on it */
function TeaTable({ tvLive, tvPaused }: { tvLive: boolean; tvPaused: boolean }) {
  return (
    <div className="absolute top-[64%] left-1/2 flex w-[30%] -translate-x-1/2 -translate-y-[45%] flex-col items-center sm:-translate-y-[70%]" style={{ zIndex: 64 }}>
      <div className="relative z-10 -mb-1.5 w-[78%] sm:-mb-3">
        <RetroTV youtube={HALL_TV} live={tvLive} paused={tvPaused} label="ทีวีในโถง" />
      </div>
      <span aria-hidden="true" className="h-5 w-full rounded-[50%] border-b-4 border-wood-dark bg-wood sm:h-7" />
      <span aria-hidden="true" className="flex w-[70%] justify-between">
        <span className="h-2 w-1.5 bg-wood-dark sm:h-3 sm:w-2" />
        <span className="h-2 w-1.5 bg-wood-dark sm:h-3 sm:w-2" />
      </span>
    </div>
  )
}
