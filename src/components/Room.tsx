import { useLayoutEffect, useRef, useState } from 'react'
import type { RoomState } from '../data/rules'
import type { FoodId } from '../data/foods'
import type { CharId } from '../sprites'
import PeachyTV from './PeachyTV'
import PetActor, { type Action, type ActionType, type Lane, type Metrics } from './PetActor'

/** depth slots, one per pet (front ones are lower and bigger) */
const LANES: Lane[] = [
  { bottom: 10, h: 30 },
  { bottom: 22, h: 25 },
  { bottom: 5, h: 32 },
  { bottom: 27, h: 23 },
  { bottom: 15, h: 28 },
  { bottom: 31, h: 21 },
]
/** photos in src/assets named after each pet (ซอล's file is sol.jpg) */
const PHOTOS = import.meta.glob('../assets/*.{jpg,jpeg,png,webp}', { eager: true, import: 'default' }) as Record<string, string>
const PHOTO_FILE: Partial<Record<CharId, string>> = { fasol: 'sol' }
const photoOf = (id: CharId) => {
  const base = PHOTO_FILE[id] ?? id
  return Object.entries(PHOTOS).find(([path]) => path.split('/').pop()!.replace(/\.\w+$/, '') === base)?.[1]
}

/** a pet alone in its room stands in the middle, big */
const SOLO: Lane = { bottom: 12, h: 44 }

export interface RoomPet {
  room: RoomState
  name: string
  /** won the last race */
  crown?: boolean
}

interface Props {
  pets: RoomPet[]
  active: CharId
  /** wall / rug colours: light, main, dark */
  theme: [string, string, string]
  action: Action | null
  onDone: (pet: CharId, type: ActionType | 'pet', food?: FoodId) => void
  onSelect: (pet: CharId) => void
}

/** blend a theme color towards warm cream, with the saturation pulled down (pastel, like the hall) */
const mix = (hex: string, white: number) => {
  const n = parseInt(hex.slice(1), 16)
  const rgb = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  const grey = (rgb[0] + rgb[1] + rgb[2]) / 3
  const cream = [246, 236, 218]
  return `rgb(${rgb.map((v, i) => Math.round((v * 0.65 + grey * 0.35) * (1 - white) + cream[i] * white)).join(',')})`
}

export default function Room({ pets, active, theme, action, onDone, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const metrics = useRef<Metrics>({ w: 800, h: 480 })
  const [, setSize] = useState(0)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => {
      const w = el.clientWidth || 800
      const h = el.clientHeight || 480
      if (w === metrics.current.w && h === metrics.current.h) return
      metrics.current = { w, h }
      setSize((n) => n + 1)
    }
    measure()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    ro?.observe(el)
    // backup for browsers that miss a resize (rotation, late font load)
    window.addEventListener('resize', measure)
    const id = window.setInterval(measure, 1000)
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', measure)
      window.clearInterval(id)
    }
  }, [])

  const night = pets.length > 0 && pets.every((p) => p.room.asleep)
  const [light, main] = theme
  const wall = night ? '#545178' : mix(light, 0.75)
  const wallLine = night ? '#5e5b84' : mix(light, 0.55)
  const floorA = night ? '#48466a' : '#e9d3b8'
  const floorB = night ? '#424063' : '#dfc3a4'
  const solo = pets.length === 1

  return (
    <div
      ref={box}
      className="absolute inset-0 overflow-hidden transition-colors duration-700"
      style={{ background: wall }}
      role="group"
      aria-label={night ? 'ห้องตอนกลางคืน น้องหลับอยู่' : 'ห้องของน้อง'}
    >
      {/* wallpaper */}
      <div
        className="absolute inset-x-0 top-0 h-[60%]"
        style={{ backgroundImage: `repeating-linear-gradient(90deg, ${wallLine} 0 16px, transparent 16px 48px)` }}
      />
      {/* window */}
      <div className="absolute left-[8%] top-[10%] h-[30%] w-[min(26%,260px)] border-[8px] border-white shadow-sm">
        <div
          className="relative h-full w-full overflow-hidden transition-colors duration-700"
          style={{ background: night ? 'linear-gradient(#3c3a5c, #3a2f6e)' : 'linear-gradient(#bfe6ff, #e9f7ff)' }}
        >
          {night ? (
            <>
              <span className="absolute right-[14%] top-[14%] aspect-square h-[34%] bg-[#f6e3b0]" />
              {[[12, 20], [30, 60], [50, 26], [22, 78], [70, 70]].map(([x, y], i) => (
                <span key={i} className="absolute h-1.5 w-1.5 bg-white/90" style={{ left: `${x}%`, top: `${y}%` }} />
              ))}
            </>
          ) : (
            <>
              <span className="absolute left-[10%] top-[22%] h-[22%] w-[40%] bg-white" />
              <span className="absolute left-[18%] top-[12%] h-[24%] w-[20%] bg-white" />
              <span className="absolute right-[8%] top-[56%] h-[16%] w-[34%] bg-white/90" />
            </>
          )}
          <span className="absolute inset-y-0 left-1/2 w-[6px] -translate-x-1/2 bg-white" />
          <span className="absolute inset-x-0 top-1/2 h-[6px] -translate-y-1/2 bg-white" />
        </div>
      </div>
      {/* framed photo of this room's pet */}
      {photoOf(active) && (
        <div className="absolute left-[37%] top-[8%] w-[33%] border-2 border-ink bg-[#b07a52] p-1 sm:left-[42%] sm:w-[min(22%,230px)] sm:p-[6px] shadow-[3px_3px_0_rgba(74,53,48,.25)]">
          <div className="border-2 border-[#8a5a3a] bg-[#fffaf1] p-[3px]">
            <img
              src={photoOf(active)}
              alt="รูปของลูกในห้องนี้"
              draggable={false}
              className="block aspect-[4/3] w-full object-cover transition-[filter] duration-700"
              style={{ filter: night ? 'brightness(0.55) saturate(0.7)' : 'saturate(0.9) sepia(0.08)' }}
            />
          </div>
          {/* hanging string */}
          <span aria-hidden="true" className="absolute -top-4 left-1/2 h-4 w-[2px] -translate-x-1/2 bg-[#8a5a3a]" />
          <span aria-hidden="true" className="absolute -top-5 left-1/2 size-2 -translate-x-1/2 bg-[#8a5a3a]" />
        </div>
      )}
      {/* shelf with a plant (PEACHY's room has her TV there instead) */}
      <div className={`absolute right-[8%] top-[22%] w-[min(20%,200px)] ${active === 'peachy' ? 'hidden' : ''}`}>
        <div className="relative mx-auto -mb-1 h-10 w-10">
          <span className="absolute bottom-0 left-1/2 h-5 w-7 -translate-x-1/2 bg-[#e58a6c]" />
          <span className="absolute bottom-4 left-1 h-6 w-4 bg-[#7cc47f]" />
          <span className="absolute bottom-4 right-1 h-6 w-4 bg-[#64b46a]" />
          <span className="absolute bottom-5 left-1/2 h-7 w-4 -translate-x-1/2 bg-[#86d189]" />
        </div>
        <div className="h-3 bg-[#c98f6b] shadow-sm" />
      </div>
      {/* skirting + floor */}
      <div className="absolute inset-x-0 top-[60%] h-[2.5%] min-h-2 transition-colors duration-700" style={{ background: night ? '#625f8c' : '#fffaf1' }} />
      <div
        className="absolute inset-x-0 bottom-0 h-[38%] transition-colors duration-700"
        style={{
          backgroundColor: floorA,
          backgroundImage: `repeating-conic-gradient(${floorB} 0 25%, transparent 0 50%)`,
          backgroundSize: '32px 32px',
        }}
      />
      {/* PEACHY's room extra: a TV playing a clip */}
      {active === 'peachy' && <PeachyTV off={night} />}
      {/* rug in the room's colour */}
      <div
        className="absolute bottom-[6%] left-1/2 h-[22%] w-[min(70%,760px)] -translate-x-1/2 border-[6px] border-dashed opacity-90 transition-colors duration-700"
        style={{ background: night ? '#57547e' : mix(main, 0.55), borderColor: night ? '#6a6794' : mix(main, 0.8) }}
      />

      {pets.map((p, i) => (
        <PetActor
          key={p.room.roomId}
          room={p.room}
          name={p.name}
          lane={solo ? SOLO : LANES[i % LANES.length]}
          slot={i}
          metrics={metrics}
          selected={p.room.roomId === active}
          marker={!solo}
          crown={p.crown}
          action={action}
          onDone={onDone}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}
