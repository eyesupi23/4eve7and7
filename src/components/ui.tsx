import type { ReactNode } from 'react'
import { pixelSrc } from '../pixel'
import { portrait, type Character } from '../sprites'
import type { Stats, StatKey } from '../data/rules'
import { AssetIcon } from './Icons'

export const STATS: { key: StatKey; label: string; icon: ReactNode; color: string }[] = [
  { key: 'full', label: 'อิ่ม', icon: <AssetIcon name="eat" className="size-5" color="#d98a4e" />, color: '#eba66e' },
  { key: 'energy', label: 'พลัง', icon: <AssetIcon name="power" className="size-5" color="#d1a83f" />, color: '#e3c062' },
  { key: 'love', label: 'ความสุข', icon: <AssetIcon name="heart" className="size-5" color="#d9708a" />, color: '#e08a9a' },
  { key: 'clean', label: 'สะอาด', icon: <AssetIcon name="clean" className="size-5" color="#5f9bc9" />, color: '#82b3d9' },
]

/** a white 8-bit box with a thick border and a hard shadow */
export function Panel({ className = '', children, label }: { className?: string; children: ReactNode; label?: string }) {
  return (
    <section aria-label={label} className={`retro-box bg-white/95 p-4 text-ink ${className}`}>
      {children}
    </section>
  )
}

export function StatBars({ stats, compact = false }: { stats: Stats; compact?: boolean }) {
  return (
    <ul className={`grid grid-cols-2 ${compact ? 'gap-x-3 gap-y-1' : 'gap-x-4 gap-y-2'}`}>
      {STATS.map((s) => {
        const v = Math.round(stats[s.key])
        return (
          <li key={s.key} className="flex items-center gap-2">
            {!compact && <span className="shrink-0">{s.icon}</span>}
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-xs font-semibold">
                <span>{s.label}</span>
                <span className={v < 30 ? 'text-hat-dark' : 'opacity-70'}>{v}%</span>
              </div>
              <div className={`retro-bar mt-0.5 overflow-hidden bg-black/10 ${compact ? '!h-3' : ''}`}>
                <div className={`h-full transition-[width] duration-700 ${v < 30 ? 'animate-pulse' : ''}`} style={{ width: `${v}%`, background: s.color }} />
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

/** the character's 8-bit portrait at a whole-number size (48px art) */
export function Portrait({ char, size = 48, thumb = false, className = '' }: { char: Character; size?: number | 'fill'; thumb?: boolean; className?: string }) {
  const src = pixelSrc(portrait(char))
  const fill = size === 'fill'
  return (
    <span className={`grid shrink-0 place-items-center ${fill ? 'h-full w-full' : ''} ${className}`} style={fill ? undefined : { width: size, height: size }}>
      {src && <img src={src} alt="" draggable={false} className={`h-full w-full object-contain ${thumb ? 'thumb' : ''}`} />}
    </span>
  )
}

export function PixelButton({
  onClick, disabled, children, tone = 'light', className = '', label,
}: {
  onClick?: () => void
  disabled?: boolean
  children: ReactNode
  tone?: 'light' | 'dark' | 'accent'
  className?: string
  label?: string
}) {
  const tones = {
    light: 'bg-white text-ink',
    dark: 'bg-ink text-white',
    accent: 'bg-hat text-white',
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`min-h-11 cursor-pointer border-2 border-ink px-3 font-semibold shadow-[3px_3px_0_#4a3530] transition-transform enabled:hover:-translate-y-0.5 enabled:active:translate-x-[2px] enabled:active:translate-y-[2px] enabled:active:shadow-none disabled:cursor-not-allowed disabled:opacity-45 ${tones[tone]} ${className}`}
    >
      {children}
    </button>
  )
}
