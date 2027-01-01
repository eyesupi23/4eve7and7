/**
 * The 8-bit look: turns the character art and the SVG icons into pixel art in the browser.
 *
 * - every character gets its own small palette (24 colours) picked from all of its frames,
 *   so the colours stay true to the original art
 * - each big pixel takes the colour most of its area has (not the average, which gets muddy);
 *   dark outline / eye colour wins when enough of it is there, so faces and edges stay sharp
 * - a 1-pixel outline in the character's own outline colour closes the silhouette
 *
 * Results are cached as PNG data URLs; if a picture cannot be converted the original is used.
 */
import { portrait, poseFrames, type Character } from './sprites'

/** height in pixels of a converted character frame */
export const SPRITE_H = 72
/** chunkier portrait used in the hall, so the pets' pixels match the pixel people sitting with them */
export const MINI_H = 44
/** key of a character's chunky hall portrait */
export const miniKey = (c: Character) => `mini:${portrait(c)}`
/** the standing picture with the eyes shut, used while asleep */
export const sleepKey = (c: Character) => `sleep:${poseFrames(c, 'idle')[0] ?? ''}`
/** icon pixels per SVG unit */
const ICON_SCALE = 0.45
/** colours per character palette */
const CHAR_COLORS = 32
/** sub-samples per big pixel side */
const K = 8

type RGB = readonly [number, number, number]
interface Palette {
  colors: RGB[]
  /** index of the darkest colour (used for the added outline) */
  dark: number
  /** "ink" colours: the dark ones used for outlines, eyes and mouths */
  ink: boolean[]
  cache: Map<number, number>
}

const luma = ([r, g, b]: RGB) => 0.299 * r + 0.587 * g + 0.114 * b

/** perceptual-ish distance ("redmean") */
function dist(r: number, g: number, b: number, c: RGB) {
  const rm = (r + c[0]) / 2
  const dr = r - c[0], dg = g - c[1], db = b - c[2]
  return (2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db
}

/** pick `k` colours that best describe the opaque pixels of `images` (weighted k-means on a histogram) */
function buildPalette(images: Uint8ClampedArray[], k: number): Palette {
  // 5 bits per channel histogram
  const count = new Map<number, number>()
  const sums = new Map<number, [number, number, number]>()
  for (const d of images) {
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 200) continue
      const key = ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3)
      count.set(key, (count.get(key) ?? 0) + 1)
      const s = sums.get(key)
      if (s) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2] } else sums.set(key, [d[i], d[i + 1], d[i + 2]])
    }
  }
  const buckets = [...count.entries()].map(([key, n]) => {
    const s = sums.get(key)!
    return { c: [s[0] / n, s[1] / n, s[2] / n] as RGB, n }
  })
  if (!buckets.length) return { colors: [[0, 0, 0]], dark: 0, ink: [true], cache: new Map() }

  // deterministic k-means++ style seeding: most common colour, then the one worst described so far
  buckets.sort((a, b) => b.n - a.n)
  const centers: RGB[] = [buckets[0].c]
  const best = buckets.map((b) => dist(b.c[0], b.c[1], b.c[2], centers[0]))
  while (centers.length < Math.min(k, buckets.length)) {
    let pick = -1, score = -1
    buckets.forEach((b, i) => {
      const sc = Math.sqrt(b.n) * best[i]
      if (sc > score) { score = sc; pick = i }
    })
    if (score <= 0) break
    const c = buckets[pick].c
    centers.push(c)
    buckets.forEach((b, i) => (best[i] = Math.min(best[i], dist(b.c[0], b.c[1], b.c[2], c))))
  }

  // a few rounds of weighted k-means
  for (let round = 0; round < 8; round++) {
    const acc = centers.map(() => [0, 0, 0, 0])
    for (const b of buckets) {
      let bi = 0, bd = Infinity
      centers.forEach((c, i) => {
        const dd = dist(b.c[0], b.c[1], b.c[2], c)
        if (dd < bd) { bd = dd; bi = i }
      })
      const a = acc[bi]
      a[0] += b.c[0] * b.n; a[1] += b.c[1] * b.n; a[2] += b.c[2] * b.n; a[3] += b.n
    }
    acc.forEach((a, i) => { if (a[3]) centers[i] = [a[0] / a[3], a[1] / a[3], a[2] / a[3]] })
  }

  const colors = centers.map((c) => [Math.round(c[0]), Math.round(c[1]), Math.round(c[2])] as RGB)
  let dark = 0
  colors.forEach((c, i) => { if (luma(c) < luma(colors[dark])) dark = i })
  // ink = clearly darker than the rest of the art (outline colours differ per character)
  const lumas = colors.map(luma)
  const sorted = [...lumas].sort((a, b) => a - b)
  const median = sorted[Math.floor(sorted.length / 2)]
  const ink = lumas.map((l) => l < Math.min(150, median * 0.7) || l <= lumas[dark] + 12)
  return { colors, dark, ink, cache: new Map() }
}

function nearestIdx(p: Palette, r: number, g: number, b: number) {
  const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2)
  const hit = p.cache.get(key)
  if (hit !== undefined) return hit
  let bi = 0, bd = Infinity
  p.colors.forEach((c, i) => {
    const d = dist(r, g, b, c)
    if (d < bd) { bd = d; bi = i }
  })
  p.cache.set(key, bi)
  return bi
}

function loadImg(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image()
    img.onload = () => res(img)
    img.onerror = () => rej(new Error(`cannot load ${src.slice(0, 60)}`))
    img.src = src
  })
}

/** draw `img` at (w·K)×(h·K) and return its pixels */
function sample(img: CanvasImageSource, w: number, h: number) {
  const big = document.createElement('canvas')
  big.width = w * K
  big.height = h * K
  const bx = big.getContext('2d', { willReadFrequently: true })!
  bx.imageSmoothingQuality = 'high'
  bx.drawImage(img, 0, 0, w * K, h * K)
  return bx.getImageData(0, 0, w * K, h * K).data
}

/** turn sampled pixels into a w×h pixel-art PNG */
function reduce(src: Uint8ClampedArray, w: number, h: number, pal: Palette, outline: boolean, eyesShut = false, flatMouth = false) {
  const out = new ImageData(w, h)
  const d = out.data
  const cell = new Int16Array(w * h).fill(-1)
  const votes = new Uint16Array(pal.colors.length)

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      votes.fill(0)
      let solid = 0
      for (let yy = 0; yy < K; yy++) {
        let i = ((y * K + yy) * w * K + x * K) * 4
        for (let xx = 0; xx < K; xx++, i += 4) {
          if (src[i + 3] < 128) continue
          solid++
          votes[nearestIdx(pal, src[i], src[i + 1], src[i + 2])]++
        }
      }
      if (solid < K * K * 0.4) continue
      let pick = 0
      let inkPick = -1
      let inkVotes = 0
      for (let v = 0; v < votes.length; v++) {
        if (votes[v] > votes[pick]) pick = v
        if (pal.ink[v]) {
          inkVotes += votes[v]
          if (inkPick < 0 || votes[v] > votes[inkPick]) inkPick = v
        }
      }
      // thin dark lines (outlines, eyes, mouth) would vanish in a majority vote: keep them
      if (inkPick >= 0 && inkVotes >= solid * 0.2) pick = inkPick
      cell[y * w + x] = pick
    }
  }

  // drop lone specks (soft edges, motion marks) that would read as noise
  const solidAt = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && cell[y * w + x] !== -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (cell[y * w + x] === -1) continue
      const n = +solidAt(x - 1, y) + +solidAt(x + 1, y) + +solidAt(x, y - 1) + +solidAt(x, y + 1)
      if (n === 0) cell[y * w + x] = -1
    }
  }

  if (flatMouth) flattenMouth(cell, w, h, pal)
  if (eyesShut) closeEyes(cell, w, h, pal)

  if (outline) {
    const orig = cell.slice()
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (orig[y * w + x] !== -1) continue
        const touches = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([nx, ny]) => {
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) return false
          const v = orig[ny * w + nx]
          return v !== -1 && !pal.ink[v]
        })
        if (touches) cell[y * w + x] = pal.dark
      }
    }
  }

  for (let i = 0; i < w * h; i++) {
    if (cell[i] < 0) continue
    const c = pal.colors[cell[i]]
    d[i * 4] = c[0]; d[i * 4 + 1] = c[1]; d[i * 4 + 2] = c[2]; d[i * 4 + 3] = 255
  }
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.putImageData(out, 0, 0)
  return c.toDataURL('image/png')
}

type Blob = { px: number[]; x0: number; x1: number; y0: number; y1: number; cx: number; cy: number }

/** the small dark blobs inside the face (eyes, mouth…) and the best pair of eyes among them */
function findFace(cell: Int16Array, w: number, h: number, pal: Palette) {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? -1 : cell[y * w + x])
  // painted area
  let top = h, bottom = -1, left = w, right = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (at(x, y) !== -1) {
        top = Math.min(top, y); bottom = Math.max(bottom, y)
        left = Math.min(left, x); right = Math.max(right, x)
      }
  if (bottom < 0) return null
  const H = bottom - top + 1
  const W = right - left + 1

  // dark blobs that don't touch the outside (outlines do). Two passes: every dark pixel, then only
  // solid dark spots (part of a 2×2 dark square), which frees an eye that touches a thin hair line
  const isInk = (x: number, y: number) => { const v = at(x, y); return v >= 0 && pal.ink[v] }
  const solid = new Uint8Array(w * h)
  for (let y = 0; y < h - 1; y++)
    for (let x = 0; x < w - 1; x++)
      if (isInk(x, y) && isInk(x + 1, y) && isInk(x, y + 1) && isInk(x + 1, y + 1))
        solid[y * w + x] = solid[y * w + x + 1] = solid[(y + 1) * w + x] = solid[(y + 1) * w + x + 1] = 1
  const blobs: Blob[] = []
  for (const onlySolid of [false, true]) {
  const take = (k: number) => cell[k] >= 0 && pal.ink[cell[k]] && (!onlySolid || solid[k] === 1)
  const seen = new Uint8Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (seen[i] || !take(i)) continue
      const px: number[] = []
      let inside = true
      const stack = [i]
      seen[i] = 1
      while (stack.length) {
        const j = stack.pop()!
        px.push(j)
        const jx = j % w, jy = (j / w) | 0
        for (const [nx, ny] of [[jx - 1, jy], [jx + 1, jy], [jx, jy - 1], [jx, jy + 1]]) {
          const v = at(nx, ny)
          if (v === -1) { inside = false; continue }
          const k = ny * w + nx
          if (!seen[k] && take(k)) { seen[k] = 1; stack.push(k) }
        }
      }
      if (!inside || px.length < 2) continue
      let x0 = w, x1 = 0, y0 = h, y1 = 0, sx = 0, sy = 0
      for (const j of px) {
        const jx = j % w, jy = (j / w) | 0
        x0 = Math.min(x0, jx); x1 = Math.max(x1, jx); y0 = Math.min(y0, jy); y1 = Math.max(y1, jy)
        sx += jx; sy += jy
      }
      const b = { px, x0, x1, y0, y1, cx: sx / px.length, cy: sy / px.length }
      const inFace = b.cy > top + H * 0.1 && b.cy < top + H * 0.72
      const eyeSized = x1 - x0 < W * 0.3 && y1 - y0 < H * 0.22
      if (inFace && eyeSized) blobs.push(b)
    }
  }

  // best side-by-side pair: same height, similar size, a gap between, the bigger and higher the better
  let best: [Blob, Blob] | null = null
  let bestScore = -Infinity
  for (let a = 0; a < blobs.length; a++)
    for (let b = a + 1; b < blobs.length; b++) {
      const A = blobs[a], B = blobs[b]
      const gap = Math.abs(A.cx - B.cx)
      const ratio = Math.max(A.px.length, B.px.length) / Math.min(A.px.length, B.px.length)
      if (Math.abs(A.cy - B.cy) > Math.max(3, H * 0.07) || ratio > 10 || gap < 3 || gap > W * 0.6) continue
      const score = A.px.length + B.px.length - (Math.min(A.cy, B.cy) - top) * 0.3
      if (score > bestScore) { bestScore = score; best = [A, B] }
    }
  return { at, top, H, W, blobs, best }
}

/**
 * find the two eyes (dark blobs inside the face, side by side) and turn them into short lines:
 * the "asleep" face. Leaves the picture alone if it can't find a clear pair.
 */
function closeEyes(cell: Int16Array, w: number, h: number, pal: Palette) {
  const f = findFace(cell, w, h, pal)
  if (!f?.best) return
  const { at, best } = f

  // both closed eyes look the same: same length, same thickness
  const len = Math.max(3, ...best.map((e) => e.x1 - e.x0 + 1))
  const thick = best.some((e) => e.y1 - e.y0 >= 7) ? 2 : 1
  const eyePx = new Set(best.flatMap((e) => e.px))
  const near = (j: number) => {
    const jx = j % w, jy = (j / w) | 0
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const nx = jx + dx, ny = jy + dy
        if (nx >= 0 && ny >= 0 && nx < w && ny < h && eyePx.has(ny * w + nx)) return true
      }
    return false
  }
  for (const e of best) {
    // colour around the eye = the face
    const count = new Map<number, number>()
    const inkCount = new Map<number, number>()
    for (const j of e.px) {
      inkCount.set(cell[j], (inkCount.get(cell[j]) ?? 0) + 1)
      const jx = j % w, jy = (j / w) | 0
      for (const [nx, ny] of [[jx - 1, jy], [jx + 1, jy], [jx, jy - 1], [jx, jy + 1]]) {
        const v = at(nx, ny)
        if (v >= 0 && !pal.ink[v]) count.set(v, (count.get(v) ?? 0) + 1)
      }
    }
    const top1 = (m: Map<number, number>) => [...m.entries()].sort((p, q) => q[1] - p[1])[0]?.[0]
    const face = top1(count)
    const ink = top1(inkCount)
    if (face === undefined || ink === undefined) continue
    // wipe the eye, and the shine dots sitting in it
    for (let y = e.y0 - 1; y <= e.y1 + 1; y++)
      for (let x = e.x0 - 1; x <= e.x1 + 1; x++) {
        const v = at(x, y)
        if (v < 0) continue
        const k = y * w + x
        if (eyePx.has(k) || (!pal.ink[v] && v !== face && near(k))) cell[k] = face
      }
    // the closed eye: a short line across where the eye was, a little below its middle
    const row = Math.min(e.y1, Math.round((e.y0 + e.y1) / 2 + 0.5))
    const x0 = Math.round(e.cx - (len - 1) / 2)
    for (let t = 0; t < thick; t++)
      for (let x = x0; x < x0 + len; x++) if (at(x, row - t) !== -1) cell[(row - t) * w + x] = ink
  }
}

/** colour most often found next to these pixels, ignoring ink: the face colour around a feature */
function faceAround(cell: Int16Array, w: number, h: number, pal: Palette, px: number[]) {
  const count = new Map<number, number>()
  for (const j of px) {
    const jx = j % w, jy = (j / w) | 0
    for (const [nx, ny] of [[jx - 1, jy], [jx + 1, jy], [jx, jy - 1], [jx, jy + 1]]) {
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
      const v = cell[ny * w + nx]
      if (v >= 0 && !pal.ink[v]) count.set(v, (count.get(v) ?? 0) + 1)
    }
  }
  return [...count.entries()].sort((p, q) => q[1] - p[1])[0]?.[0]
}

/**
 * a dash mouth ("-") swells into a round blob when shrunk to a few pixels: find the mouth
 * (the dark blob below the eyes, between them) and redraw it as a one-pixel straight line.
 */
function flattenMouth(cell: Int16Array, w: number, h: number, pal: Palette) {
  const f = findFace(cell, w, h, pal)
  if (!f) return
  let mouth: Blob | null = null
  const pick = (b: Blob) => { if (!mouth || b.px.length > mouth.px.length) mouth = b }
  // eyes sit on the head: a "pair" low down is something else (in a tiny picture, the shirt's pattern)
  const eyes = f.best && f.best.every((e) => e.cy < f.top + f.H * 0.45) ? f.best : null
  if (eyes) {
    // below the eyes, between them
    const [A, B] = eyes
    const eyeY = Math.max(A.cy, B.cy)
    const lo = Math.min(A.cx, B.cx), hi = Math.max(A.cx, B.cx)
    const eyePx = new Set([...A.px, ...B.px])
    for (const b of f.blobs) {
      if (b.px.some((j) => eyePx.has(j))) continue
      if (b.cx > lo && b.cx < hi && b.cy > eyeY + 1 && b.cy <= eyeY + f.H * 0.2) pick(b)
    }
  } else {
    // eyes not found (tiny pictures): the dark blob in the middle of the face, wider than tall
    let left = w, right = -1
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cell[y * w + x] !== -1) { left = Math.min(left, x); right = Math.max(right, x) }
    const mid = (left + right) / 2
    for (const b of f.blobs)
      if (Math.abs(b.cx - mid) < f.W * 0.12 && b.cy > f.top + f.H * 0.2 && b.cy < f.top + f.H * 0.5 && b.x1 - b.x0 >= b.y1 - b.y0) pick(b)
  }
  if (!mouth) return
  const m: Blob = mouth
  const face = faceAround(cell, w, h, pal, m.px)
  const ink = cell[m.px[0]]
  if (face === undefined) return
  for (const j of m.px) cell[j] = face
  // same width as before, on its middle row
  const row = Math.round((m.y0 + m.y1) / 2)
  for (let x = m.x0; x <= m.x1; x++) if (cell[row * w + x] !== -1) cell[row * w + x] = ink
}

const cache = new Map<string, string>()
/** pixel size (w×h) of each converted character picture */
const sizes = new Map<string, { w: number; h: number }>()

export const pixelSize = (key: string) => sizes.get(key)
const jobs = new Map<string, Promise<void>>()

/** the 8-bit version of a picture (by its URL or SVG markup), once it is ready */
export const pixelSrc = (key: string) => cache.get(key)

function job(key: string, make: () => Promise<string>) {
  if (cache.has(key)) return Promise.resolve()
  let p = jobs.get(key)
  if (!p) {
    p = make()
      .then((url) => void cache.set(key, url))
      .catch(() => void cache.set(key, key.startsWith('<') ? '' : key)) // fall back to the original
    jobs.set(key, p)
  }
  return p
}

/** convert every picture of a character: one shared palette and pixel size */
export async function pixelateChar(c: Character) {
  const all = [...new Set([...c.frames, ...(c.wave ? [c.wave] : []), ...Object.values(c.poses).flat()])]
  if (!all.length || all.every((src) => cache.has(src))) return
  const key = `char:${c.id}`
  let p = jobs.get(key)
  if (!p) {
    p = (async () => {
      const imgs = await Promise.all(all.map((src) => loadImg(src).catch(() => null)))
      const first = imgs.find(Boolean)
      if (!first) {
        all.forEach((src) => cache.set(src, src))
        return
      }
      const scale = first.naturalHeight / SPRITE_H
      const samples = imgs.map((img) => {
        if (!img) return null
        const w = Math.max(1, Math.round(img.naturalWidth / scale))
        const h = Math.max(1, Math.round(img.naturalHeight / scale))
        return { w, h, data: sample(img, w, h) }
      })
      const pal = buildPalette(samples.filter(Boolean).map((s) => s!.data), CHAR_COLORS)
      // chunky hall portrait, same palette
      const pi = all.indexOf(portrait(c))
      const pimg = imgs[pi]
      if (pimg) {
        try {
          const ms = pimg.naturalHeight / MINI_H
          const w = Math.max(1, Math.round(pimg.naturalWidth / ms))
          cache.set(miniKey(c), reduce(sample(pimg, w, MINI_H), w, MINI_H, pal, true, false, c.flatMouth))
        } catch {
          /* the hall falls back to the normal portrait */
        }
      }
      samples.forEach((s, i) => {
        try {
          cache.set(all[i], s ? reduce(s.data, s.w, s.h, pal, true, false, c.flatMouth) : all[i])
          if (s) sizes.set(all[i], { w: s.w, h: s.h })
        } catch {
          cache.set(all[i], all[i]) // fall back to the original
        }
      })
      // asleep face: the standing picture with its eyes turned into lines
      const si = all.indexOf(poseFrames(c, 'idle')[0])
      const ss = samples[si]
      if (ss) {
        try {
          cache.set(sleepKey(c), reduce(ss.data, ss.w, ss.h, pal, true, true, c.flatMouth))
          sizes.set(sleepKey(c), { w: ss.w, h: ss.h })
        } catch {
          /* asleep just keeps the open-eyed picture */
        }
      }
    })()
    jobs.set(key, p)
  }
  return p
}

export function pixelateAll(chars: Character[]) {
  return Promise.all(chars.map(pixelateChar))
}

/** convert an inline SVG (its serialized markup), with a palette of its own colours */
export function pixelateSvg(markup: string, viewBox: string) {
  return job(markup, async () => {
    const [, , vw, vh] = viewBox.split(/[\s,]+/).map(Number)
    const w = Math.max(4, Math.round(vw * ICON_SCALE))
    const h = Math.max(4, Math.round(vh * ICON_SCALE))
    const sized = markup.replace('<svg', `<svg width="${w * K}" height="${h * K}"`)
    const img = await loadImg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sized)}`)
    const data = sample(img, w, h)
    return reduce(data, w, h, buildPalette([data], 6), false)
  })
}
