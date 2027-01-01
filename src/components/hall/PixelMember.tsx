import type { CSSProperties } from 'react'
import type { CharId } from '../../sprites'

/** the people who look after the pets: pixel girls hugging their item, sitting in the hall */
export type HairStyle = 'bob' | 'ponytail' | 'twin' | 'long' | 'bun' | 'straight' | 'wavy'
export type ItemName = 'sun' | 'sunflower' | 'dino' | 'rose' | 'banana' | 'peach' | 'bunny'

export type Member = {
  id: string
  name: string
  hairStyle: HairStyle
  hair: string
  /** outfit colour: a muted version of her pet's colour, so the pair look like they belong together */
  outfit: string
  item: ItemName
  /** whose parent she is: the pet she calls for */
  pet: CharId
  skin?: string
}

/** in seat order around the table */
export const members: Member[] = [
  { id: 'MIND', name: 'MIND', hairStyle: 'bob', hair: '#2f292b', outfit: '#9fc0da', item: 'sun', pet: 'fasol' },
  { id: 'JORIN', name: 'JORIN', hairStyle: 'ponytail', hair: '#7d3a38', outfit: '#8f9fc2', item: 'sunflower', pet: 'ryu' },
  { id: 'TAAOM', name: 'TAAOM', hairStyle: 'twin', hair: '#c9644f', outfit: '#e2a57c', item: 'dino', pet: 'benbo' },
  { id: 'HANNAH', name: 'HANNAH', hairStyle: 'long', hair: '#dbb766', outfit: '#e0a09a', item: 'rose', pet: 'bb' },
  { id: 'FAI', name: 'FAI', hairStyle: 'bun', hair: '#2f292b', outfit: '#8aa97f', item: 'banana', pet: 'capi' },
  { id: 'PUNCH', name: 'PUNCH', hairStyle: 'straight', hair: '#2a2527', outfit: '#e6bb8e', item: 'peach', pet: 'peachy' },
  { id: 'AHEYE', name: 'AHEYE', hairStyle: 'wavy', hair: '#352c2f', outfit: '#e3a5b8', item: 'bunny', pet: 'beni' },
]

type ItemArt = { rows: string[]; colors: Record<string, string>; outline: string }

/** each member's 8x8 item */
const items: Record<ItemName, ItemArt> = {
  sun: {
    rows: ['R..RR..R', '.RYYYYR.', '.YYYYYY.', 'RYEYYEYR', 'RYYMMYYR', '.YYYYYY.', '.RYYYYR.', 'R..RR..R'],
    colors: { Y: '#f2c661', R: '#e3955a', E: '#4a3530', M: '#d9786a' },
    outline: '#8a5a32',
  },
  sunflower: {
    rows: ['..PPPP..', '.PpPPpP.', 'PPCCCCPP', 'pPCcCcPp', 'pPcCcCPp', 'PPCCCCPP', '.PpPPpP.', '..PPPP..'],
    colors: { P: '#efc85a', p: '#d6aa3e', C: '#7a5232', c: '#5a3a22' },
    outline: '#6b4a2a',
  },
  dino: {
    rows: ['....GGGG', '..g.GEGG', '.ggGGGGG', 'GgGGGWW.', 'GGGBBG..', '.GGBBGG.', '.GGGGG..', '.GG.GG..'],
    colors: { G: '#86b876', g: '#5f8f55', B: '#dbe6c2', E: '#3b2a2a', W: '#fbf3e4' },
    outline: '#3f5e38',
  },
  rose: {
    rows: ['..RRRR..', '.RrrrRR.', 'RRrRRrRR', 'RRRrrRRR', '.RRRRRR.', '.LLSSLL.', '..LSSL..', '...SS...'],
    colors: { R: '#cc5f6e', r: '#97404f', L: '#86a874', S: '#5f7f50' },
    outline: '#6b2f3a',
  },
  banana: {
    rows: ['........', 'B......B', 'YY....YY', 'YYY..YYY', 'yYYYYYYy', '.yYYYYy.', '..yyyy..', '........'],
    colors: { Y: '#f4da76', y: '#d6b44c', B: '#6f5230' },
    outline: '#8a6a2a',
  },
  peach: {
    rows: ['...SLL..', '.PPpPLL.', 'PhPpPPPP', 'PhPPpPPP', 'PPPPpPPP', 'PPPPPPPp', '.PPPPPp.', '..pppp..'],
    colors: { P: '#f2ae8c', p: '#d9866c', h: '#fad4bf', L: '#86a874', S: '#6f5230' },
    outline: '#9a5444',
  },
  bunny: {
    rows: ['.W....W.', '.WK..KW.', '.WK..KW.', '.WWWWWW.', 'WWEWWEWW', 'WWWKKWWW', 'wWWWWWWw', '.ww..ww.'],
    colors: { W: '#faf5ef', w: '#e2d7cd', K: '#eaaab0', E: '#3b2a2a' },
    outline: '#8a7368',
  },
}

/**
 * sitting girl, 16 wide x 24 tall (top rows leave room for bunny ears / a bun)
 * H hair  h hair highlight  S skin  E eyes  B cheeks  O outfit  K shoes
 */
const base = [
  '................',
  '................',
  '................',
  '................',
  '.....HHHHHH.....',
  '....HHhhHHHH....',
  '...HHhHHHHHHH...',
  '...HHHHHHHHHH...',
  '...HSSSSSSSSH...',
  '...HSESSSSESH...',
  '...HSESSSSESH...',
  '...HBSSSSSSBH...',
  '....SSSSSSSS....',
  '.....SSSSSS.....',
  '....OOOOOOOO....',
  '...OOOOOOOOOO...',
  '...OOOOOOOOOO...',
  '...OOOOOOOOOO...',
  '..OOOOOOOOOOOO..',
  '..OOOOOOOOOOOO..',
  '..OOOOOOOOOOOO..',
  '..OOOOOOOOOOOO..',
  '..SS........SS..',
  '..KK........KK..',
]

/** whole rows replaced per hair style (row number → new 16-wide row) */
const hairOverrides: Record<HairStyle, Record<number, string>> = {
  bob: { 11: '...HBSSSSSSBH...', 12: '...HSSSSSSSSH...', 13: '...HHSSSSSSHH...' },
  ponytail: {
    6: '...HHhHHHHHHHH..', 7: '...HHHHHHHHHHH..', 8: '...HSSSSSSSSHH..', 9: '...HSESSSSESHH..',
    10: '...HSESSSSES.H..', 11: '...HBSSSSSSB.H..', 12: '....SSSSSSSS.H..', 13: '.....SSSSSS..H..',
  },
  twin: {
    6: '..HHHhHHHHHHHH..', 7: '..HHHHHHHHHHHH..', 8: '..HHSSSSSSSSHH..', 9: '..H.SESSSSES.H..',
    10: '..H.SESSSSES.H..', 11: '..HHBSSSSSSBHH..', 12: '..H.SSSSSSSS.H..', 13: '..H..SSSSSS..H..',
  },
  long: {
    12: '...HSSSSSSSSH...', 13: '...HHSSSSSSHH...', 14: '...HOOOOOOOOH...', 15: '..HHOOOOOOOOHH..',
    16: '..HHOOOOOOOOHH..', 17: '...HOOOOOOOOH...',
  },
  bun: { 2: '.......HH.......', 3: '......HHHH......' },
  straight: {
    6: '..HHHhHHHHHHHH..', 7: '..HHHHHHHHHHHH..', 8: '..HHSSSSSSSSHH..', 9: '..HHSESSSSESHH..',
    10: '..HHSESSSSESHH..', 11: '..HHBSSSSSSBHH..', 12: '..HHSSSSSSSSHH..', 13: '..HH.SSSSSS.HH..',
    14: '..HHOOOOOOOOHH..', 15: '..HHOOOOOOOOHH..', 16: '..HHOOOOOOOOHH..', 17: '..HHOOOOOOOOHH..',
  },
  wavy: {
    9: '..HHSESSSSESHH..', 10: '...HSESSSSESH...', 11: '..HHBSSSSSSBHH..', 12: '..HHSSSSSSSSHH..',
    13: '...HHSSSSSSHH...', 14: '..HHOOOOOOOOHH..', 15: '..HHOOOOOOOOHH..', 16: '...HOOOOOOOOH...',
    17: '..HHOOOOOOOOHH..',
  },
}

const ITEM_X = 4
const ITEM_Y = 15

const bunnyEars = ['.....WW..WW.....', '.....WK..KW.....', '.....WK..KW.....', '.....WW..WW.....']

const santaHat = ['...........WW...', '........RRRWW...', '......RRRRrR....', '....RRRRRRRRR...', '...WWWWWWWWWW...']

/** smiling mouth and calling mouth, swapped as an animation */
const smile: [number, number][] = [[6, 12], [9, 12], [7, 13], [8, 13]]
const calling: [number, number][] = [[7, 12], [8, 12], [7, 13], [8, 13]]

function shade(hex: string, amount: number) {
  const n = parseInt(hex.slice(1), 16)
  const ch = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amount > 0 ? (255 - v) * amount : v * amount))))
  return `rgb(${ch(n >> 16)} ${ch((n >> 8) & 0xff)} ${ch(n & 0xff)})`
}

type Pixel = { x: number; y: number; fill: string }

function buildPixels(member: Member, hat: boolean): Pixel[] {
  const rows = [...base]
  for (const [i, row] of Object.entries(hairOverrides[member.hairStyle])) rows[Number(i)] = row
  const skin = member.skin ?? '#efcfb2'
  const palette: Record<string, string> = { H: member.hair, h: shade(member.hair, 0.3), S: skin, E: '#4a3530', B: '#eaa3a0', O: member.outfit, K: '#8a6252' }
  const grid = new Map<string, string>()
  const put = (x: number, y: number, fill: string) => grid.set(`${x},${y}`, fill)

  rows.forEach((row, y) => [...row].forEach((c, x) => palette[c] && put(x, y, palette[c])))

  if (hat) {
    for (const key of [...grid.keys()]) if (Number(key.split(',')[1]) < 4) grid.delete(key)
    const hatColors: Record<string, string> = { R: '#c0605e', r: '#9c4a4a', W: '#fbf7f0' }
    santaHat.forEach((row, y) => [...row].forEach((c, x) => hatColors[c] && put(x, y + 1, hatColors[c])))
  } else if (member.item === 'bunny') {
    const ear: Record<string, string> = { W: '#faf5ef', K: '#eaaab0' }
    bunnyEars.forEach((row, y) => [...row].forEach((c, x) => ear[c] && put(x, y + 1, ear[c])))
  }

  // the item: outline first, then its colours
  const art = items[member.item]
  const cells: Pixel[] = []
  art.rows.forEach((row, y) => [...row].forEach((c, x) => art.colors[c] && cells.push({ x: x + ITEM_X, y: y + ITEM_Y, fill: art.colors[c] })))
  const filled = new Set(cells.map((p) => `${p.x},${p.y}`))
  for (const { x, y } of cells) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!filled.has(`${x + dx},${y + dy}`)) put(x + dx, y + dy, art.outline)
  }
  for (const p of cells) put(p.x, p.y, p.fill)
  // two hands holding it
  put(ITEM_X - 1, ITEM_Y + 4, skin)
  put(ITEM_X + 8, ITEM_Y + 4, skin)

  return [...grid].map(([key, fill]) => {
    const [x, y] = key.split(',').map(Number)
    return { x, y, fill }
  })
}

export function PixelMember({ member, delay = '0s', className = '', hat = false, calling: isCalling = false }: {
  member: Member
  delay?: string
  className?: string
  hat?: boolean
  /** mouth moves while she's calling her pet */
  calling?: boolean
}) {
  const pixels = buildPixels(member, hat)
  const style = { '--sing-delay': delay, animationDelay: delay } as CSSProperties
  return (
    <svg viewBox={`0 1 16 ${base.length - 1}`} shapeRendering="crispEdges" className={`animate-sway overflow-visible ${className}`} style={style} aria-hidden="true">
      {pixels.map((p) => (
        <rect key={`${p.x}-${p.y}`} x={p.x} y={p.y} width="1" height="1" fill={p.fill} />
      ))}
      <rect x="5" y="9" width="0.5" height="0.5" fill="#fff" />
      <rect x="10" y="9" width="0.5" height="0.5" fill="#fff" />
      <g className={isCalling ? 'sing-a' : undefined} fill="#b75d63">
        {smile.map(([x, y]) => <rect key={`s${x}-${y}`} x={x} y={y} width="1" height="1" />)}
      </g>
      {isCalling && (
        <g className="sing-b" fill="#b75d63">
          {calling.map(([x, y]) => <rect key={`o${x}-${y}`} x={x} y={y} width="1" height="1" />)}
        </g>
      )}
    </svg>
  )
}
