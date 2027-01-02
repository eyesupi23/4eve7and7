import { useEffect, useLayoutEffect, useRef, useState, type MutableRefObject } from 'react'
import { canWave, frameAt, getChar, poseFrames, type CharId, type Pose } from '../sprites'
import { pixelSize, pixelSrc, sleepKey, SPRITE_H } from '../pixel'
import { mood, needText, sulkText, sulking, topNeed, type RoomState } from '../data/rules'
import type { FoodId } from '../data/foods'
import { Ball, Crown, FoodIcon, Heart, Poop, Soap } from './Icons'

export type ActionType = 'feed' | 'play' | 'clean'
/** what the buttons ask the pet to act out ('refuse' just shakes its head and says why) */
export interface Action {
  pet: CharId
  type: ActionType | 'refuse'
  food?: FoodId
  say?: string
  id: number
}

/** where a pet stands in the room: feet `bottom`% up from the room's bottom, `h`% of the room tall */
export interface Lane {
  bottom: number
  h: number
}

export interface Metrics {
  w: number
  h: number
}

interface Props {
  room: RoomState
  name: string
  lane: Lane
  /** order in the room, used to spread the pets out at the start */
  slot: number
  metrics: MutableRefObject<Metrics>
  selected: boolean
  /** show the little arrow over the selected pet (not needed when it is alone) */
  marker?: boolean
  /** won the last race: wears a crown */
  crown?: boolean
  action: Action | null
  onDone: (pet: CharId, type: ActionType | 'pet', food?: FoodId) => void
  onSelect: (pet: CharId) => void
}

type Mode = 'wander' | 'idle' | 'goto' | 'eat' | 'play' | 'refuse' | 'clean' | 'happy' | 'sleep' | 'wakeUp'

interface Particle {
  id: number
  kind: 'heart' | 'zzz' | 'crumb' | 'bubble'
  x: number // px
  y: number // px from the room's top
  dx: number
}

interface View {
  x: number
  face: 1 | -1
  src: string
  hop: number
  wob: number
  breathe: number
  carrot: { x: number; bites: number; food: FoodId } | null
  ball: { x: number; y: number } | null
  sweep: number | null
  bubble: string | null
}

/** stepped oval for the floor shadow */
const PIXEL_OVAL =
  'polygon(25% 0, 75% 0, 75% 25%, 92% 25%, 92% 50%, 100% 50%, 100% 75%, 92% 75%, 92% 100%, 8% 100%, 8% 75%, 0 75%, 0 50%, 8% 50%, 8% 25%, 25% 25%)'

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const clampN = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
/** speed of the getting-sleepy frames (sprites/fall-asleep/) */
const FALL_ASLEEP_FPS = 2.2
/** seconds each picture of its own sleep loop (sprites/sleep/) stays up: slow, like breathing */
const SLEEP_FRAME_SEC = 1.2
let pid = 0

/** one pet living in the room: its own behaviour loop, props and effects */
export default function PetActor({ room, name, lane, slot, metrics, selected, marker = true, crown = false, action, onDone, onSelect }: Props) {
  const saveRef = useRef(room)
  saveRef.current = room
  const laneRef = useRef(lane)
  laneRef.current = lane
  const doneRef = useRef(onDone)
  doneRef.current = onDone
  const char = getChar(room.roomId)
  const charRef = useRef(char)
  charRef.current = char
  const reduce = useRef(typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches)

  const pet = useRef({
    x: (0.14 + ((slot * 0.31 + 0.25) % 0.72)) * metrics.current.w,
    face: (Math.random() < 0.5 ? 1 : -1) as 1 | -1,
    mode: 'idle' as Mode,
    t: 0,
    target: 0,
    idleFor: rand(0.5, 3),
    wave: false,
    woke: false,
    /** just put to bed: play the getting-sleepy frames first */
    dozeIn: false,
    hopAt: -1,
    lastZ: 0,
    lastCrumb: 0,
    bubble: null as string | null,
    bubbleUntil: 0,
    nextNeedAt: rand(3, 9),
    clock: 0,
    carrot: null as { x: number; bites: number; food: FoodId } | null,
    ball: null as { x: number; y: number; vx: number; vy: number; lo: number; hi: number } | null,
    sweep: null as number | null,
    pending: null as ActionType | null,
    pendingFood: undefined as FoodId | undefined,
  })

  // the speech bubble's real width, so a long line is pushed back inside the room
  const bubbleRef = useRef<HTMLDivElement>(null)
  const [bubbleW, setBubbleW] = useState(140)
  const [view, setView] = useState<View>({
    x: pet.current.x, face: pet.current.face, src: poseFrames(char, 'idle')[0] ?? '', hop: 0, wob: 0, breathe: 1,
    carrot: null, ball: null, sweep: null, bubble: null,
  })
  const [particles, setParticles] = useState<Particle[]>([])

  /** size helpers that follow the room size */
  const dims = () => {
    const m = metrics.current
    const l = laneRef.current
    let petH = (m.h * l.h) / 100
    // 8-bit: scale by a whole number so every art pixel is the same size on screen
    // half steps keep pixels even enough without big size jumps
    petH = Math.max(1, Math.round(petH / (SPRITE_H / 2))) * (SPRITE_H / 2)
    const floor = m.h * (1 - l.bottom / 100)
    return { m, petH, floor, s: petH / 125, petW: petH * charRef.current.ratio }
  }

  const spawn = (kind: Particle['kind'], x: number, y: number, n = 1, spread = 30) => {
    const born: Particle[] = []
    for (let i = 0; i < n; i++) born.push({ id: ++pid, kind, x, y, dx: rand(-spread, spread) })
    setParticles((p) => [...p.slice(-30), ...born])
    const ids = new Set(born.map((b) => b.id))
    window.setTimeout(() => setParticles((p) => p.filter((q) => !ids.has(q.id))), kind === 'zzz' ? 2500 : 1300)
  }

  const say = (text: string, secs = 2.2) => {
    pet.current.bubble = text
    pet.current.bubbleUntil = pet.current.clock + secs
  }

  const setMode = (m: Mode) => {
    pet.current.mode = m
    pet.current.t = 0
  }

  // start an action requested by the buttons
  useEffect(() => {
    if (!action || action.pet !== room.roomId) return
    const p = pet.current
    const { m, s: k } = dims()
    if (action.type === 'refuse') {
      if (action.say) say(action.say)
      if (p.mode !== 'sleep') setMode('refuse')
      return
    }
    if (saveRef.current.asleep) return
    if (action.type === 'feed') {
      const dir = p.x > m.w / 2 ? -1 : 1
      p.carrot = { x: clampN(p.x + dir * rand(90, 140) * k, 30, m.w - 30), bites: 0, food: action.food ?? 'grass' }
      p.pending = 'feed'
      p.pendingFood = action.food
      setMode('goto')
    } else if (action.type === 'play') {
      const half = 150 * k
      const lo = clampN(p.x - half, 20, m.w - 2 * half - 20)
      const hi = lo + 2 * half
      const fromLeft = p.x > (lo + hi) / 2
      p.ball = { x: fromLeft ? lo + 10 : hi - 10, y: dims().floor - 140 * k, vx: (fromLeft ? 1 : -1) * 125 * k, vy: 0, lo, hi }
      p.pending = 'play'
      setMode('play')
      say('เย้ เล่นบอล!', 1.4)
    } else if (action.type === 'clean') {
      p.sweep = 0
      p.pending = 'clean'
      setMode('clean')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action])

  /** awake: say so and hop for joy */
  const wokeUp = () => {
    const p = pet.current
    say('ตื่นแล้ว!', 1.6)
    p.woke = true
    p.hopAt = p.clock
    setMode('happy')
  }

  // fall asleep / wake up
  const wasAsleep = useRef(room.asleep)
  useEffect(() => {
    const p = pet.current
    // the getting-sleepy frames only when it's put to bed while we watch (not when the room opens on it asleep)
    p.dozeIn = room.asleep && !wasAsleep.current
    wasAsleep.current = room.asleep
    if (room.asleep) {
      p.carrot = null
      p.ball = null
      p.sweep = null
      p.pending = null
      setMode('sleep')
    } else if (p.mode === 'sleep') {
      // has getting-sleepy frames: play them backwards first (gets up), then the happy hop
      if (charRef.current.poses.fallAsleep?.length) setMode('wakeUp')
      else wokeUp()
    }
  }, [room.asleep])

  // the behaviour / animation loop
  useEffect(() => {
    let raf = 0
    let prev = performance.now()
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - prev) / 1000)
      prev = now
      const p = pet.current
      const s = saveRef.current
      const c = charRef.current
      const { m: area, petH, floor, s: k, petW } = dims()
      const minX = petW * 0.55
      const maxX = Math.max(minX, area.w - petW * 0.55)
      p.clock += dt
      p.t += dt
      const md = mood(s.stats)
      const pace = (md < 30 ? 0.55 : md < 55 ? 0.8 : 1) * k
      const at = (pose: Pose, t: number, fps = 10) => frameAt(c, pose, t, fps)
      let src = at('idle', p.clock, 4)
      let wob = 0
      let breathe = 1

      const runTo = (tx: number, speed: number) => {
        const d = tx - p.x
        if (Math.abs(d) < 2) return true
        p.face = d > 0 ? 1 : -1
        p.x += Math.sign(d) * Math.min(Math.abs(d), speed * dt)
        src = at('run', p.clock, 11)
        return false
      }

      switch (p.mode) {
        case 'wander':
          if (runTo(p.target, 72 * pace)) {
            setMode('idle')
            p.idleFor = rand(1.5, 5)
            p.wave = canWave(c) && md > 55 && Math.random() < 0.4
          }
          break
        case 'idle':
          if (p.wave && p.t > 0.6 && p.t < 2.6) {
            src = at('wave', p.t, 6)
            wob = Math.sin(p.clock * 7) * 5
          }
          if (p.t > p.idleFor) {
            p.target = clampN(p.x + rand(-260, 260) * k, minX, maxX)
            setMode('wander')
          }
          break
        case 'goto': {
          const ct = p.carrot
          if (!ct) { setMode('idle'); break }
          const side = p.x < ct.x ? -1 : 1
          if (runTo(clampN(ct.x + side * 46 * k, minX, maxX), 100 * pace)) {
            p.face = ct.x > p.x ? 1 : -1
            setMode('eat')
          }
          break
        }
        case 'eat': {
          const ct = p.carrot
          src = at('eat', p.t, 4)
          if (ct) {
            ct.bites = Math.min(3, Math.floor(p.t / 0.8))
            if (p.t - p.lastCrumb > 0.8) {
              p.lastCrumb = p.t
              spawn('crumb', ct.x, floor - 14 * k, 3, 18)
            }
          }
          if (p.t > 2.5) {
            p.carrot = null
            p.lastCrumb = 0
            say('อร่อยยย', 1.6)
            finish()
          }
          break
        }
        case 'play': {
          const b = p.ball
          if (!b) { setMode('idle'); break }
          const ground = floor - 4 * k
          b.vy += 650 * k * dt
          b.x += b.vx * dt
          b.y = Math.max(floor - petH * 1.6, b.y + b.vy * dt)
          if (b.y > ground) { b.y = ground; b.vy = -rand(240, 300) * k }
          if (b.x < b.lo || b.x > b.hi) { b.vx *= -1; b.x = clampN(b.x, b.lo, b.hi) }
          const near = Math.abs(b.x - p.x) < 34 * k
          if (near && p.hopAt < p.clock - 0.6 && b.y > ground - 50 * k) {
            p.hopAt = p.clock
            b.vx = (b.x > p.x ? 1 : -1) * rand(100, 160) * k
            b.vy = -340 * k
          }
          if (near) src = at('play', p.clock, 9)
          else runTo(clampN(b.x, Math.max(minX, b.lo), Math.min(maxX, b.hi)), 112 * pace)
          if (p.t > 5) {
            p.ball = null
            finish()
          }
          break
        }
        case 'clean':
          p.sweep = Math.min(1, p.t / 1.8)
          src = at('happy', p.clock, 8)
          if (Math.random() < dt * 16) spawn('bubble', p.sweep * area.w + rand(-20, 20), floor - rand(0, petH), 1, 10)
          if (p.t > 2) {
            p.sweep = null
            say(`${name} ตัวหอมแล้วค้าบบ 🌸`, 1.6)
            finish()
          }
          break
        case 'refuse':
          src = at('refuse', p.t, 6)
          p.face = Math.floor(p.t / 0.16) % 2 ? 1 : -1
          if (p.t > 1.2) setMode('idle')
          break
        case 'wakeUp': {
          // the getting-sleepy frames backwards: lying down → sitting up → standing
          const intro = c.poses.fallAsleep ?? []
          const i = Math.floor(p.t * FALL_ASLEEP_FPS)
          if (i < intro.length) src = intro[intro.length - 1 - i]
          else wokeUp()
          break
        }
        case 'happy':
          src = at(p.woke ? 'wake' : 'happy', p.t, 9)
          if (p.t > 1) {
            p.woke = false
            setMode('idle')
            p.idleFor = rand(1, 3)
            p.wave = false
          }
          break
        case 'sleep': {
          // its own sleeping animation (sprites/sleep/, drawn with its own zz), else the
          // standing picture with the eyes shut (or the old sleep frame until that's ready).
          // Just put to bed: first the getting-sleepy frames (sprites/fall-asleep/), once
          const ownSleep = !!c.poses.sleep?.length
          const intro = c.poses.fallAsleep ?? []
          const introAt = Math.floor(p.t * FALL_ASLEEP_FPS)
          if (p.dozeIn && introAt < intro.length) src = intro[introAt]
          else src = ownSleep ? at('sleep', p.clock, 1 / SLEEP_FRAME_SEC) : pixelSrc(sleepKey(c)) ? sleepKey(c) : at('sleep', p.clock, 2)
          breathe = 1 + Math.sin(p.clock * 2.2) * 0.03
          if (!ownSleep && p.clock - p.lastZ > 1.6) {
            p.lastZ = p.clock
            spawn('zzz', p.x + petW * 0.2 * p.face, floor - petH * 0.8, 1, 0)
          }
          break
        }
      }

      p.x = clampN(p.x, minX, maxX)

      // tell the owner what it needs every so often
      if (p.mode !== 'sleep' && p.clock > p.nextNeedAt) {
        const need = topNeed(s)
        if (need && !p.bubble) say(needText(need, name), 2.6)
        p.nextNeedAt = p.clock + rand(9, 15)
      }
      if (p.bubble && p.clock > p.bubbleUntil) p.bubble = null

      let hop = 0
      const ht = p.clock - p.hopAt
      if (ht >= 0 && ht < 0.45) hop = Math.sin((ht / 0.45) * Math.PI) * 14
      if (reduce.current) { hop = 0; wob = 0; breathe = 1 }

      setView({
        x: p.x, face: p.face, src, hop, wob, breathe,
        carrot: p.carrot ? { ...p.carrot } : null,
        ball: p.ball ? { x: p.ball.x, y: p.ball.y } : null,
        sweep: p.sweep,
        bubble: p.bubble,
      })
      raf = requestAnimationFrame(loop)
    }

    const finish = () => {
      const p = pet.current
      const done = p.pending
      const { floor, petH } = dims()
      p.pending = null
      p.hopAt = p.clock
      setMode('happy')
      spawn('heart', p.x, floor - petH * 0.85, 4)
      if (done) doneRef.current(saveRef.current.roomId, done, p.pendingFood)
      p.pendingFood = undefined
    }

    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const tap = () => {
    const p = pet.current
    if (!selected) {
      onSelect(room.roomId)
      return
    }
    if (saveRef.current.asleep) {
      say(`ชู่ว… ${name} หลับอยู่น้า~`, 1.4)
      return
    }
    if (sulking(saveRef.current)) {
      say(sulkText(name), 2)
      return
    }
    if (p.mode === 'eat' || p.mode === 'play' || p.mode === 'clean') return
    const { floor, petH } = dims()
    p.hopAt = p.clock
    setMode('happy')
    spawn('heart', p.x, floor - petH * 0.85, 5)
    doneRef.current(room.roomId, 'pet')
  }

  const { m: area, petH, floor, petW } = dims()
  const z = 100 - Math.round(lane.bottom)
  const isWave = !!char.wave && view.src === char.wave
  // never mirror its own sleeping animation either: the zz drawn in it would read backwards
  const lyingDown = !!char.poses.sleep?.includes(view.src) || !!char.poses.fallAsleep?.includes(view.src)
  const noMirror = !!char.noFlip || lyingDown
  const shown = pixelSrc(view.src) ?? ''
  const px = pixelSize(view.src)
  // in 8-bit the picture keeps its own pixel height (the wave pose is a little shorter)
  const imgH = px ? `${(px.h / SPRITE_H) * 100}%` : isWave ? '95%' : '100%'
  const md = mood(room.stats)
  const accent = char.theme[1]

  useLayoutEffect(() => {
    if (bubbleRef.current) setBubbleW(bubbleRef.current.offsetWidth)
  }, [view.bubble, area.w])

  return (
    <>
      {/* poops */}
      {room.poops.map((x, i) => {
        const gone = view.sweep !== null && (x / 100) * area.w < view.sweep * area.w
        return (
          <div
            key={i}
            className={`pointer-events-none absolute -translate-x-1/2 -translate-y-full transition-all duration-300 ${gone ? 'scale-0 opacity-0' : 'animate-pop'}`}
            style={{ left: (x / 100) * area.w, top: floor + petH * 0.04, width: petH * 0.24, zIndex: z - 1 }}
          >
            <Poop className="w-full" />
          </div>
        )
      })}

      {/* carrot */}
      {view.carrot && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full animate-pop"
          style={{ left: view.carrot.x, top: floor, width: petH * 0.3, zIndex: z }}
        >
          <div style={{ clipPath: `inset(${view.carrot.bites * 26}% 0 0 0)` }}>
            <FoodIcon food={view.carrot.food} className="w-full -rotate-12" />
          </div>
        </div>
      )}

      {/* ball */}
      {view.ball && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full"
          style={{ left: view.ball.x, top: view.ball.y, width: petH * 0.28, zIndex: z + 1 }}
        >
          <Ball className="w-full" />
        </div>
      )}

      {/* shadow on the floor */}
      <div
        className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2"
        style={{
          left: view.x,
          top: floor - petH * 0.03,
          width: petW * 0.6,
          height: petH * 0.08,
          zIndex: z - 1,
          // a stepped (pixel) oval: border-radius is switched off in the 8-bit theme
          clipPath: PIXEL_OVAL,
          // tint it only to tell the selected pet apart when several share a room
          background: selected && marker ? `${accent}88` : 'rgba(80,40,60,0.18)',
        }}
      />

      {/* the pet */}
      <button
        type="button"
        onClick={tap}
        aria-label={selected ? `ลูบหัว${name}` : `เลือก${name}`}
        aria-pressed={selected}
        className="absolute cursor-pointer border-0 bg-transparent p-0"
        style={{
          left: Math.round(view.x),
          top: Math.round(floor - petH),
          height: petH,
          width: petW,
          zIndex: z,
          transform: `translate(-50%, ${-view.hop}%)`,
        }}
      >
        {shown && (
          <img
            src={shown}
            alt=""
            draggable={false}
            className="pointer-events-none absolute bottom-0 max-w-none select-none"
            style={{
              height: imgH,
              width: 'auto',
              left: '50%',
              transformOrigin: '50% 100%',
              transform: `translateX(-50%) scaleX(${noMirror ? 1 : view.face}) rotate(${view.wob * view.face}deg) scaleY(${view.breathe})`,
              filter: md < 30 && !room.asleep ? 'saturate(0.6) brightness(0.97)' : undefined,
            }}
          />
        )}
        {/* the race winner's crown: on its head, lower when it lies down in its own sleeping animation */}
        {crown && shown && (
          <Crown
            className="pointer-events-none absolute left-1/2 -translate-x-1/2"
            style={{ width: Math.max(18, petH * 0.26), bottom: `calc(${imgH} * ${lyingDown ? 0.5 : 0.9})` }}
          />
        )}
      </button>

      {/* selected marker */}
      {selected && marker && !view.bubble && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 animate-bob"
          style={{ left: view.x, top: floor - petH - 22, zIndex: 900 }}
        >
          <svg viewBox="0 0 20 14" width="20" height="14" aria-hidden>
            <path d="M2 2h16l-8 10z" fill={accent} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
          </svg>
        </div>
      )}

      {/* speech bubble */}
      {view.bubble && (
        <div
          key={view.bubble}
          ref={bubbleRef}
          className={`pointer-events-none absolute w-max max-w-[calc(100%-16px)] -translate-x-1/2 -translate-y-full animate-pop rounded-2xl border-2 bg-white px-3 py-1 text-center text-[clamp(12px,3.2vw,15px)] font-semibold text-ink shadow-sm border-ink`}
          style={{
            // keep the whole bubble inside the room, however long the line is
            left: clampN(view.x, bubbleW / 2 + 8, Math.max(bubbleW / 2 + 8, area.w - bubbleW / 2 - 8)),
            top: Math.max(40, floor - petH * 0.92),
            zIndex: 950,
          }}
        >
          {view.bubble}
        </div>
      )}

      {/* soap sweep */}
      {view.sweep !== null && (
        <div
          className="pointer-events-none absolute -translate-x-1/2"
          style={{ left: view.sweep * area.w, top: floor - petH * 1.2, height: petH * 1.3, width: petH * 0.5, zIndex: 940 }}
        >
          <Soap className="absolute top-[10%] w-full" />
          <Soap className="absolute left-[20%] top-[55%] w-[70%]" />
        </div>
      )}

      {/* particles */}
      {particles.map((q) => (
        <div
          key={q.id}
          className={`pointer-events-none absolute ${q.kind === 'zzz' ? 'animate-zzz' : 'animate-float-up'}`}
          style={{ left: q.x, top: q.y, zIndex: 960, ['--dx' as string]: `${q.dx}px` }}
        >
          {q.kind === 'heart' && <Heart className="w-5" />}
          {q.kind === 'crumb' && <span className="block h-2 w-2 rounded-full bg-[#ff9a3c]" />}
          {q.kind === 'bubble' && <span className="block h-3 w-3 rounded-full border-2 border-[#6bb7e6] bg-white/70" />}
          {q.kind === 'zzz' && (
            <span className="text-xl font-bold text-[#8a7fd0] [text-shadow:2px_2px_0_#fff]">Z</span>
          )}
        </div>
      ))}
    </>
  )
}
