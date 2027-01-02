import playIcon from '../assets/icon/play.svg'
import showerIcon from '../assets/icon/shower.svg'
import sleepIcon from '../assets/icon/sleep.svg'
import minigameIcon from '../assets/icon/minigame.svg'
import eatIcon from '../assets/icon/eat.svg'
import powerIcon from '../assets/icon/power.svg'
import heartIcon from '../assets/icon/heart.svg'
import cleanIcon from '../assets/icon/clean.svg'
import wakeIcon from '../assets/icon/wake.svg'
import soundIcon from '../assets/icon/sound.svg'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { pixelateSvg, pixelSrc } from '../pixel'
import type { FoodId } from '../data/foods'

type P = { className?: string }

/** draws the SVG as pixel art (rasterized once, then cached) */
function Icon({ viewBox, className, children }: { viewBox: string; className?: string; children: ReactNode }) {
  const ref = useRef<SVGSVGElement>(null)
  const [markup, setMarkup] = useState<string | null>(null)
  const [, bump] = useState(0)

  useEffect(() => {
    if (!ref.current) return
    const m = new XMLSerializer().serializeToString(ref.current)
    setMarkup(m)
    if (pixelSrc(m) === undefined) pixelateSvg(m, viewBox).then(() => bump((n) => n + 1))
  }, [viewBox])

  const url = markup ? pixelSrc(markup) : undefined
  return (
    <>
      {/* hidden copy that gets rasterized */}
      <span hidden>
        <svg ref={ref} viewBox={viewBox}>
          {children}
        </svg>
      </span>
      {url ? (
        <img src={url} alt="" aria-hidden draggable={false} className={`${className ?? ''} pixelated`} />
      ) : (
        <span className={`${className ?? ''} block aspect-square`} aria-hidden />
      )}
    </>
  )
}

export const Carrot = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M6 28 L20 10 Q24 8 25 12 Q26 15 22 16 Z" fill="#ff9a3c" stroke="#c4581f" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M12 21l3 1M15 17l3 1M18 13l2 1" stroke="#c4581f" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M22 11q1-6 5-7M23 12q4-3 7-1M21 10q-2-5 0-8" stroke="#4fb35b" strokeWidth="2.4" fill="none" strokeLinecap="round" />
  </Icon>
)

export const Ball = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="16" cy="16" r="13" fill="#ffd36e" stroke="#d99a2b" strokeWidth="1.8" />
    <path d="M4 13q12 6 24 0M5 21q11-5 22 0" stroke="#e08a9a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
  </Icon>
)

export const Moon = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M21 4a12 12 0 1 0 7 19A10 10 0 0 1 21 4z" fill="#ffe08a" stroke="#d9a63a" strokeWidth="1.6" strokeLinejoin="round" />
  </Icon>
)

export const Sun = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="16" cy="16" r="7" fill="#ffd36e" stroke="#e0a02a" strokeWidth="1.6" />
    {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <path key={a} d="M16 3v4" stroke="#e0a02a" strokeWidth="2.2" strokeLinecap="round" transform={`rotate(${a} 16 16)`} />
    ))}
  </Icon>
)

export const Drop = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M16 3C11 11 7 15 7 20a9 9 0 0 0 18 0c0-5-4-9-9-17z" fill="#8fd3ff" stroke="#3f9bd6" strokeWidth="1.6" />
    <path d="M12 20a4 4 0 0 0 3 4" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
  </Icon>
)

export const Heart = ({ className, color = '#e08a9a' }: P & { color?: string }) => (
  <Icon viewBox="0 0 20 18" className={className}>
    <path d="M10 17S1 11 1 5.5A4.5 4.5 0 0 1 10 3a4.5 4.5 0 0 1 9 2.5C19 11 10 17 10 17z" fill={color} />
  </Icon>
)

export const Bolt = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M18 3 6 18h8l-2 11 12-15h-8z" fill="#ffd36e" stroke="#d99a2b" strokeWidth="1.6" strokeLinejoin="round" />
  </Icon>
)

export const Poop = ({ className }: P) => (
  <Icon viewBox="0 0 40 34" className={className}>
    <path d="M6 30h28c4 0 5-6 1-8 2-3 0-7-4-7 1-4-2-7-6-6 0-3-2-6-6-6 2 4-2 6-5 7-4 1-6 4-4 7-4 0-6 4-4 6-5 1-4 7 0 7z" fill="#b98a6a" stroke="#7d553c" strokeWidth="1.8" strokeLinejoin="round" />
    <circle cx="16" cy="21" r="1.6" fill="#4a3530" />
    <circle cx="24" cy="21" r="1.6" fill="#4a3530" />
    <path d="M18 25q2 2 4 0" stroke="#4a3530" strokeWidth="1.4" fill="none" strokeLinecap="round" />
  </Icon>
)

export const Soap = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="12" cy="18" r="8" fill="#e7f6ff" stroke="#6bb7e6" strokeWidth="1.6" />
    <circle cx="23" cy="10" r="5" fill="#e7f6ff" stroke="#6bb7e6" strokeWidth="1.6" />
    <circle cx="24" cy="23" r="4" fill="#e7f6ff" stroke="#6bb7e6" strokeWidth="1.6" />
    <path d="M8 15a4 4 0 0 1 3-3" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" />
  </Icon>
)

export const Coin = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="16" cy="16" r="13" fill="#ffd34d" stroke="#c48a12" strokeWidth="2" />
    <circle cx="16" cy="16" r="8.5" fill="none" stroke="#e7a91e" strokeWidth="2" />
    <rect x="14" y="10" width="4" height="12" rx="1" fill="#fff3b0" />
  </Icon>
)

/** silver coin: for the race, dropped into a kid's room */
export const SilverCoin = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="16" cy="16" r="13" fill="#dfe5ec" stroke="#7c8896" strokeWidth="2" />
    <circle cx="16" cy="16" r="8.5" fill="none" stroke="#a9b4c0" strokeWidth="2" />
    <rect x="14" y="10" width="4" height="12" rx="1" fill="#ffffff" />
  </Icon>
)

/** pixel crown: the race winner */
export const Crown = ({ className, style }: P & { style?: React.CSSProperties }) => (
  <svg viewBox="0 0 18 14" className={className} style={style} aria-hidden="true">
    <path d="M2 5 L5.5 9 L9 3 L12.5 9 L16 5 L15 12.5 H3 Z" fill="#ffd34d" stroke="#8a5a12" strokeWidth="1.2" strokeLinejoin="round" />
    <rect x="3" y="10" width="12" height="2.5" fill="#e7a91e" stroke="#8a5a12" strokeWidth="1.2" />
    <circle cx="2" cy="4" r="1.4" fill="#ffd34d" stroke="#8a5a12" strokeWidth="1" />
    <circle cx="9" cy="2.2" r="1.4" fill="#ffd34d" stroke="#8a5a12" strokeWidth="1" />
    <circle cx="16" cy="4" r="1.4" fill="#ffd34d" stroke="#8a5a12" strokeWidth="1" />
    <rect x="8" y="10.3" width="2" height="1.9" fill="#d9607e" />
  </svg>
)

export const Water = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M8 6h16l-2 21H10z" fill="#eef8ff" stroke="#6f9fc4" strokeWidth="1.8" strokeLinejoin="round" />
    <path d="M9.2 13h13.6l-1.4 13H10.6z" fill="#9fd4f5" />
    <path d="M9.2 13q3.4 2 6.8 0t6.8 0" stroke="#d8f0ff" strokeWidth="1.6" fill="none" />
    <path d="M12 16v7" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
  </Icon>
)

export const Cookie = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <circle cx="16" cy="16" r="12" fill="#e0a564" stroke="#9c6430" strokeWidth="1.8" />
    <circle cx="11" cy="12" r="2" fill="#5a3418" />
    <circle cx="19" cy="11" r="1.6" fill="#5a3418" />
    <circle cx="20" cy="19" r="2" fill="#5a3418" />
    <circle cx="12" cy="20" r="1.6" fill="#5a3418" />
  </Icon>
)

export const Cake = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M5 16h22v11H5z" fill="#fff0d6" stroke="#b07a4a" strokeWidth="1.6" />
    <path d="M5 16q3 4 5.5 0 2.75 4 5.5 0 2.75 4 5.5 0 2.75 4 5.5 0" fill="#ff8fb1" stroke="#d65a86" strokeWidth="1.4" />
    <path d="M5 22h22" stroke="#ff8fb1" strokeWidth="2.4" />
    <circle cx="16" cy="11" r="3.4" fill="#ff3d5e" stroke="#b3202f" strokeWidth="1.2" />
    <path d="M16 8l1-3" stroke="#4fb35b" strokeWidth="1.8" strokeLinecap="round" />
  </Icon>
)

export const Grass = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M6 27q1-9 4-15 0 8 2 15M12 27q0-12 4-20 1 11 0 20M16 27q2-10 7-16-2 9-3 16M20 27q3-7 7-10-3 6-3 10" fill="#7cc56a" stroke="#3f8a3a" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M4 27h24" stroke="#3f8a3a" strokeWidth="2.2" strokeLinecap="round" />
  </Icon>
)

export const Rice = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M7 14q9-9 18 0z" fill="#ffffff" stroke="#b9b2a6" strokeWidth="1.4" />
    <circle cx="12" cy="11" r="1" fill="#e9e3d6" />
    <circle cx="17" cy="9" r="1" fill="#e9e3d6" />
    <circle cx="20" cy="12" r="1" fill="#e9e3d6" />
    <path d="M5 14h22q-1 11-11 12Q6 25 5 14z" fill="#f06a5a" stroke="#a8392e" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M9 18h14" stroke="#ffd6cf" strokeWidth="1.6" strokeLinecap="round" />
  </Icon>
)

export const Ramen = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M22 3l-6 11M26 5l-8 9" stroke="#b07a4a" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M4 14h24" stroke="#e9b04a" strokeWidth="3" strokeLinecap="round" />
    <path d="M9 13q2-3 4 0t4 0 4 0" stroke="#f6d77a" strokeWidth="1.6" fill="none" />
    <circle cx="10" cy="12" r="2.4" fill="#fff6dc" stroke="#d9a84a" strokeWidth="1" />
    <circle cx="10" cy="12" r="1" fill="#f2b33d" />
    <path d="M4 15h24q-1 10-12 11Q5 25 4 15z" fill="#3d64b8" stroke="#243f7a" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M8 19h16" stroke="#ffffff" strokeWidth="1.4" strokeDasharray="2 2" />
  </Icon>
)

export const Salmon = ({ className }: P) => (
  <Icon viewBox="0 0 32 32" className={className}>
    <path d="M5 21q3-10 13-11 7 0 9 5-2 7-11 8-7 1-11-2z" fill="#ff9a6b" stroke="#c4562e" strokeWidth="1.6" strokeLinejoin="round" />
    <path d="M10 15q2 4 0 8M15 12q2 5 0 10M20 12q2 5 0 9" stroke="#ffe2d2" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <path d="M5 23h22" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
  </Icon>
)

export function FoodIcon({ food, className }: P & { food: FoodId }) {
  switch (food) {
    case 'water': return <Water className={className} />
    case 'cookie': return <Cookie className={className} />
    case 'rice': return <Rice className={className} />
    case 'ramen': return <Ramen className={className} />
    case 'cake': return <Cake className={className} />
    case 'salmon': return <Salmon className={className} />
    default: return <Grass className={className} />
  }
}

/* ---------- icons from src/assets/icon (drawn in the current text colour) ---------- */

const ASSET_ICONS = { play: playIcon, shower: showerIcon, sleep: sleepIcon, minigame: minigameIcon, eat: eatIcon, power: powerIcon, heart: heartIcon, clean: cleanIcon, wake: wakeIcon, sound: soundIcon }
export type AssetIconName = keyof typeof ASSET_ICONS

export function AssetIcon({ name, className = 'size-6', color }: { name: AssetIconName; className?: string; color?: string }) {
  const url = `url("${ASSET_ICONS[name]}")`
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{ backgroundColor: color, maskImage: url, WebkitMaskImage: url, maskSize: 'contain', WebkitMaskSize: 'contain', maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat', maskPosition: 'center', WebkitMaskPosition: 'center' }}
    />
  )
}
