/**
 * Character sprites.
 *
 * Every character lives in `src/assets/characters/<id>/`:
 *   placeholder/f0…f8.webp  frames cut from the original GIF (same order for every character)
 *   placeholder/wave.webp   optional waving pose
 *   sprites/<pose>/*.webp   optional hand-made animation for one pose; when a folder has
 *                           images they replace the placeholder frames for that pose
 *
 * Files are found with import.meta.glob, so a missing file never breaks the build:
 * the pose just falls back to the placeholder frames.
 */

const placeholderFiles = import.meta.glob('./assets/characters/*/placeholder/*.{webp,png,gif,jpg,jpeg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>
const poseFiles = import.meta.glob('./assets/characters/*/sprites/*/*.{webp,png,gif,jpg,jpeg}', {
  eager: true,
  import: 'default',
}) as Record<string, string>

export type CharId = 'beni' | 'bb' | 'capi' | 'peachy' | 'benbo' | 'fasol' | 'ryu'
export type Pose = 'idle' | 'run' | 'happy' | 'sleep' | 'fallAsleep' | 'wave' | 'eat' | 'play' | 'refuse' | 'wake'

/** which `sprites/<folder>` feeds each pose */
const POSE_FOLDER: Record<Pose, string> = {
  idle: 'idle',
  run: 'run',
  happy: 'roll',
  sleep: 'sleep',
  /** played once when it's put to bed, before the sleep loop (only characters that have it) */
  fallAsleep: 'fall-asleep',
  wave: 'wave',
  eat: 'hold',
  play: 'swat',
  refuse: 'dizzy',
  wake: 'wake',
}

/** frame indexes inside the original GIF (characters with another frame order set `frameMap`) */
const FALLBACK: Record<Pose, number[]> = {
  idle: [0],
  run: [1, 2, 6, 7, 8],
  happy: [3, 4, 5, 4],
  sleep: [5],
  fallAsleep: [],
  wave: [], // uses placeholder/wave.webp when there is one
  eat: [3, 0],
  play: [3, 4, 5, 4],
  refuse: [0],
  wake: [3, 4, 5, 4],
}

/** frame order of the newer GIFs: 0 stand, 1/4–7 walk, 2–3 happy jump, 8 stand */
const NEW_ORDER: Partial<Record<Pose, number[]>> = {
  idle: [0],
  run: [1, 4, 5, 6, 7],
  happy: [2, 3, 2, 8],
  sleep: [0],
  eat: [2, 0],
  play: [2, 3],
  refuse: [0],
  wake: [2, 3, 2, 8],
}

export interface Character {
  id: CharId
  label: string
  defaultName: string
  /** width / height of the frames */
  ratio: number
  /** theme colours: light, main, dark */
  theme: [string, string, string]
  /** set to false to stop it waving while it stands around (even if it has a wave picture) */
  idleWave?: boolean
  /** never mirror the sprite when it turns around (the art isn't symmetric, e.g. a logo on one side) */
  noFlip?: boolean
  /** this character's GIF frame order, where it differs from FALLBACK */
  frameMap?: Partial<Record<Pose, number[]>>
  /** the mouth is a straight dash: keep it a one-pixel line when shrunk (it swells into a blob otherwise) */
  flatMouth?: boolean
  frames: string[]
  wave: string | null
  poses: Partial<Record<Pose, string[]>>
}

const META: Record<CharId, Omit<Character, 'id' | 'frames' | 'wave' | 'poses'>> = {
  beni: { label: 'BENI DALI · AHEYE', defaultName: 'BENI', ratio: 282 / 240, theme: ['#ff9ab5', '#ff5f88', '#c23a60'], idleWave: false },
  bb: { label: 'BAOBEI · HANNAH', defaultName: 'BB', ratio: 316 / 300, theme: ['#ff8a8a', '#f03a3a', '#b02020'] },
  capi: { label: 'CAPI PURU · FAI', defaultName: 'CAPI', ratio: 290 / 300, theme: ['#cfb2ff', '#a073f0', '#6e45b8'] },
  peachy: { label: 'PEACHY THE OTTER · PUNCH', defaultName: 'PEACHY', ratio: 301 / 300, theme: ['#ffd0a0', '#f5a25a', '#c06d2a'] },
  benbo: { label: 'BENBO ROXIE · TAAOM', defaultName: 'BENBO', ratio: 291 / 300, theme: ['#ffb27a', '#f07a2a', '#b44a14'], frameMap: NEW_ORDER },
  fasol: { label: 'FAH SOL · MIND', defaultName: 'SOL', ratio: 308 / 300, theme: ['#a8dcff', '#4fb0ec', '#2479b8'], frameMap: NEW_ORDER, noFlip: true },
  ryu: { label: 'HUSAWARI RYU · JORIN', defaultName: 'RYU', ratio: 259 / 300, theme: ['#b4c4e6', '#3d64b8', '#243f7a'], frameMap: NEW_ORDER, flatMouth: true },
}

const byName = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true })

function filesIn(files: Record<string, string>, prefix: string) {
  return Object.keys(files)
    .filter((k) => k.startsWith(prefix) && k.slice(prefix.length).indexOf('/') === -1)
    .sort(byName)
    .map((k) => files[k])
}

function build(id: CharId): Character | null {
  const base = `./assets/characters/${id}/`
  const ph = Object.keys(placeholderFiles).filter((k) => k.startsWith(`${base}placeholder/`))
  const frames = ph
    .filter((k) => /\/f\d+\.\w+$/.test(k))
    .sort(byName)
    .map((k) => placeholderFiles[k])
  const waveKey = ph.find((k) => /\/wave\.\w+$/.test(k))
  const poses: Character['poses'] = {}
  ;(Object.keys(POSE_FOLDER) as Pose[]).forEach((pose) => {
    const list = filesIn(poseFiles, `${base}sprites/${POSE_FOLDER[pose]}/`)
    if (list.length) poses[pose] = list
  })
  if (!frames.length && !poses.idle) return null
  return { id, ...META[id], frames, wave: waveKey ? placeholderFiles[waveKey] : null, poses }
}

export const CHARACTERS: Character[] = (Object.keys(META) as CharId[])
  .map(build)
  .filter((c): c is Character => c !== null)

export function getChar(id: string | undefined): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]
}

/** the frames of one pose (never empty while the character has any image) */
export function poseFrames(c: Character, pose: Pose): string[] {
  const own = c.poses[pose]
  if (own?.length) return own
  if (pose === 'wave') return c.wave ? [c.wave] : []
  const list = (c.frameMap?.[pose] ?? FALLBACK[pose]).map((i) => c.frames[i]).filter(Boolean)
  if (list.length) return list
  return c.poses.idle ?? c.frames.slice(0, 1)
}

/** pick the frame for time `t` (seconds) at `fps` */
export function frameAt(c: Character, pose: Pose, t: number, fps = 10): string {
  const list = poseFrames(c, pose)
  if (!list.length) return poseFrames(c, 'idle')[0] ?? ''
  return list[Math.floor(t * fps) % list.length]
}

export function canWave(c: Character) {
  return c.idleWave !== false && poseFrames(c, 'wave').length > 0
}

/** thumbnail for menus */
export function portrait(c: Character) {
  return poseFrames(c, 'idle')[0] ?? ''
}

const loaded = new Set<string>()
export function preload(c?: Character) {
  const list = c ? [c] : CHARACTERS
  list.forEach((ch) => {
    ;[...ch.frames, ...(ch.wave ? [ch.wave] : []), ...Object.values(ch.poses).flat()].forEach((src) => {
      if (!src || loaded.has(src)) return
      loaded.add(src)
      const img = new Image()
      img.src = src
    })
  })
}
