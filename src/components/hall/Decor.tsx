import type { CSSProperties } from 'react'

/** pixel decorations for the hall (warm, muted house palette) */

/** December = Christmas decorations */
export const isChristmas = () => new Date().getMonth() === 11

/* ---------- pixel art from string maps ---------- */

/** one character = one pixel, '.' = transparent. characters in `blink` twinkle. */
export function PixelArt({ rows, colors, blink = '', className = '' }: { rows: readonly string[]; colors: Record<string, string>; blink?: string; className?: string }) {
  const w = rows[0].length
  let n = 0
  return (
    <svg viewBox={`0 0 ${w} ${rows.length}`} className={className} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) =>
        [...row].map((c, x) => {
          if (!colors[c]) return null
          const twinkle = blink.includes(c)
          return (
            <rect
              key={`${x}-${y}`}
              x={x}
              y={y}
              width="1"
              height="1"
              fill={colors[c]}
              className={twinkle ? 'animate-twinkle' : undefined}
              style={twinkle ? { animationDelay: `${(n++ % 4) * 0.8}s` } : undefined}
            />
          )
        }),
      )}
    </svg>
  )
}

export type IconName = 'heart' | 'music' | 'game' | 'moon'

const icons: Record<IconName, string[]> = {
  heart: ['.##..##.', '########', '########', '########', '.######.', '..####..', '...##...', '........'],
  music: ['...#####', '...#...#', '...#...#', '...#...#', '.###.###', '####.###', '.##...#.', '........'],
  game: ['........', '.######.', '#.##...#', '#....#.#', '#.##.#.#', '#......#', '.######.', '........'],
  moon: ['...###..', '..##....', '.##.....', '.##.....', '.##.....', '..##....', '...###..', '........'],
}

/** 8x8 pixel icon in the current text colour */
export function PixelIcon({ name, className = 'size-4' }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 8 8" className={className} shapeRendering="crispEdges" aria-hidden="true" fill="currentColor">
      {icons[name].flatMap((row, y) =>
        [...row].map((c, x) => (c === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" /> : null)),
      )}
    </svg>
  )
}

/* ---------- wall ---------- */

const buntingColors = ['var(--color-blush)', 'var(--color-butter)', 'var(--color-sage)', 'var(--color-dusty)']
const xmasBunting = ['var(--color-holly)', 'var(--color-snow)', 'var(--color-pine)', 'var(--color-butter)']

/** triangle flags along the top of the wall */
export function Bunting({ count = 18 }: { count?: number }) {
  const colors = isChristmas() ? xmasBunting : buntingColors
  return (
    <div aria-hidden="true" className="absolute inset-x-0 top-4 flex justify-around px-2">
      <span className="absolute inset-x-0 top-0 h-0.5 bg-wood-dark/60" />
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className={`h-5 w-5 [clip-path:polygon(0_0,100%_0,50%_100%)] sm:h-7 sm:w-6 ${i % 2 ? 'hidden sm:block' : ''}`}
          style={{ backgroundColor: colors[i % colors.length] }}
        />
      ))}
    </div>
  )
}

/** a string of small twinkling lights */
export function FairyLights({ className = '' }: { className?: string }) {
  const xmas = ['bg-holly', 'bg-butter', 'bg-sage', 'bg-dusty']
  const christmas = isChristmas()
  return (
    <div aria-hidden="true" className={`pointer-events-none flex justify-around ${className}`}>
      {Array.from({ length: 14 }, (_, i) => (
        <span
          key={i}
          className={`size-1.5 animate-twinkle shadow-[0_0_8px_3px_rgb(243_207_142/0.6)] sm:size-2 ${christmas ? xmas[i % xmas.length] : 'bg-butter'} ${i % 2 ? 'hidden sm:block' : ''}`}
          style={{ animationDelay: `${(i % 4) * 0.7}s`, marginTop: i % 2 ? 6 : 0 }}
        />
      ))}
    </div>
  )
}

/** potted plant */
export function Plant({ small = false, className = '' }: { small?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`flex flex-col items-center ${small ? 'origin-bottom scale-75' : ''} ${className}`}>
      <span className="relative h-6 w-9">
        <span className="absolute bottom-0 left-0 h-4 w-4 bg-sage" />
        <span className="absolute bottom-1 left-2.5 h-6 w-4 bg-mint-dark" />
        <span className="absolute right-0 bottom-0 h-5 w-4 bg-sage" />
      </span>
      <span className="h-1.5 w-8 bg-brick-dark" />
      <span className="h-4 w-6 bg-brick" />
    </span>
  )
}

/** arched window with curtains: pastel sky by day, snowy night after dark */
export function CozyWindow({ night, className = '' }: { night: boolean; className?: string }) {
  return (
    <div aria-hidden="true" className={className}>
      <div className="relative h-full w-full">
        <div className="px-arch h-full w-full bg-wood-light p-1.5">
          <div
            className={`px-arch relative h-full w-full overflow-hidden ${
              night ? 'bg-[linear-gradient(180deg,var(--color-night),#a9b4c8)]' : 'bg-[linear-gradient(180deg,var(--color-skysoft),#f2d7c4)]'
            }`}
          >
            {night ? (
              <>
                {['18% 22%', '62% 16%', '34% 44%', '76% 52%', '22% 66%', '58% 74%'].map((pos) => {
                  const [l, t] = pos.split(' ')
                  return <span key={pos} className="absolute size-1 bg-snow" style={{ left: l, top: t }} />
                })}
                {isChristmas() && <span className="absolute inset-x-0 bottom-0 h-2 bg-snow" />}
              </>
            ) : (
              <>
                <span className="absolute top-[30%] left-[16%] h-2 w-8 bg-paper/90" />
                <span className="absolute top-[26%] left-[24%] h-2 w-4 bg-paper/90" />
                <span className="absolute top-[56%] right-[10%] h-2 w-6 bg-paper/80" />
              </>
            )}
            <span className="absolute inset-y-0 left-1/2 w-1 -translate-x-1/2 bg-wood-light" />
            <span className="absolute inset-x-0 top-1/2 h-1 bg-wood-light" />
          </div>
        </div>
        <span className="absolute top-0 -left-3 h-[85%] w-5 bg-blush [clip-path:polygon(0_0,100%_0,100%_55%,40%_70%,60%_100%,0_100%)]" />
        <span className="absolute top-0 -right-3 h-[85%] w-5 bg-blush [clip-path:polygon(0_0,100%_0,100%_100%,40%_100%,60%_70%,0_55%)]" />
        <span className="absolute -inset-x-4 -top-1 h-2 bg-wood-dark" />
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2">
          <Plant small />
        </span>
      </div>
    </div>
  )
}

/** little picture frame on the wall */
export function Frame({ icon, className = '' }: { icon: IconName; className?: string }) {
  return (
    <div aria-hidden="true" className={`size-10 place-items-center bg-wood-light p-1 sm:size-12 ${className}`}>
      <span className="grid size-full place-items-center bg-paper text-roof">
        <PixelIcon name={icon} className="size-4 sm:size-5" />
      </span>
    </div>
  )
}

/* ---------- Christmas ---------- */

const pine = { G: '#6f8f6a', g: '#56735a' }

const treeRows = [
  '.......S.......',
  '......SSS......',
  '.......S.......',
  '......GGG......',
  '.....GGRGG.....',
  '....GgGGGLG....',
  '...GGGGgGGGG...',
  '.....GGGGG.....',
  '....GLGGGgG....',
  '...GGgGRGGGG...',
  '..GgGBGGGGLGG..',
  '.GGGGGGgGGGGRG.',
  '....GGGGGGG....',
  '...GGRGGGgGG...',
  '..GGgGGGLGGGG..',
  '.GBGGGgGGGGRGG.',
  'GGGGLGGGBGGGgGG',
  '......TTT......',
  '......TTT......',
]

export function ChristmasTree({ className = '', gifts = true }: { className?: string; gifts?: boolean }) {
  return (
    <span aria-hidden="true" className={`inline-block aspect-[15/19] ${className}`}>
      <span className="relative block h-full">
        <PixelArt rows={treeRows} colors={{ ...pine, S: '#f3cf8e', R: '#c0605e', B: '#a9bccd', L: '#f6e3a8', T: '#745038' }} blink="LS" className="block h-full w-full" />
        {gifts && (
          <>
            <Gift color="#c0605e" ribbon="#f0da9e" className="absolute bottom-0 -left-[18%] w-[30%]" />
            <Gift color="#a9bccd" ribbon="#fbf3e4" className="absolute -right-[14%] bottom-0 w-[24%]" />
          </>
        )}
      </span>
    </span>
  )
}

export function Gift({ color, ribbon, className = '' }: { color: string; ribbon: string; className?: string }) {
  return <PixelArt rows={['.r...r.', '..r.r..', 'XXXrXXX', 'XXXrXXX', 'rrrrrrr', 'XXXrXXX', 'XXXrXXX']} colors={{ X: color, r: ribbon }} className={className} />
}

export function Wreath({ className = '' }: { className?: string }) {
  return (
    <PixelArt
      rows={['..GGGG..', '.GRGGgG.', 'GG....GG', 'Gg....GR', 'RG....gG', 'GG....GG', '.GgRRGG.', '..R..R..']}
      colors={{ ...pine, R: '#c0605e' }}
      className={className}
    />
  )
}

export function Stocking({ color = '#c0605e', className = '' }: { color?: string; className?: string }) {
  return <PixelArt rows={['WWWW..', 'XXXX..', 'XXXX..', 'XdXX..', 'XXXXXX', 'XXXXdX', '.XXXX.']} colors={{ W: '#fbf7f0', X: color, d: '#f0da9e' }} className={className} />
}

export function Holly({ className = '' }: { className?: string }) {
  return <PixelArt rows={['GG....GG', 'GGG..GGG', '.GGRRGG.', '...RR...']} colors={{ G: '#6f8f6a', R: '#c0605e' }} className={className} />
}

const baubles = ['var(--color-holly)', 'var(--color-butter)', 'var(--color-dusty)']

/** pine garland hanging in swags, with baubles */
export function Garland({ swags = 6, className = '' }: { swags?: number; className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none flex ${className}`}>
      {Array.from({ length: swags }, (_, i) => (
        <span key={i} className="relative h-4 flex-1 rounded-b-[50%] border-b-[6px] border-pine sm:h-5">
          {i < swags - 1 && (
            <span className="absolute top-0 -right-1.5 size-3 shadow-[1px_1px_0_0_rgb(74_53_48/0.35)]" style={{ backgroundColor: baubles[i % baubles.length] }} />
          )}
        </span>
      ))}
    </div>
  )
}

const flakes = Array.from({ length: 26 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  size: i % 3 === 0 ? 4 : 3,
  delay: `${-((i * 1.7) % 11).toFixed(1)}s`,
  duration: `${9 + (i % 5) * 1.5}s`,
  drift: `${i % 2 ? 14 : -14}px`,
  opacity: 0.55 + (i % 4) * 0.1,
}))

/** snow falling over the whole screen (never blocks clicks) */
export function Snowfall() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {flakes.map((f, i) => (
        <span
          key={i}
          className="absolute -top-3 animate-snow bg-snow"
          style={{ left: f.left, width: f.size, height: f.size, opacity: f.opacity, animationDelay: f.delay, animationDuration: f.duration, '--drift': f.drift } as CSSProperties}
        />
      ))}
    </div>
  )
}
