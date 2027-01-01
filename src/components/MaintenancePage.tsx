import { useEffect, useState } from 'react'
import { maintenance } from '../config/maintenance'
import { CHARACTERS, getChar, portrait } from '../sprites'
import { miniKey, pixelateAll, pixelSrc } from '../pixel'
import { Bunting, CozyWindow, FairyLights, Garland, Holly, isChristmas, Plant, Snowfall } from './hall/Decor'
import { members, PixelMember } from './hall/PixelMember'

/** members who have a line (in member order) */
const speakers = members
  .map((m, i) => ({ id: m.id, line: maintenance.lines[i]?.trim() }))
  .filter((s): s is { id: string; line: string } => Boolean(s.line))

/** one member speaks at a time, round and round */
function useRotatingSpeaker() {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (speakers.length < 2) return
    const t = window.setInterval(() => setIndex((i) => (i + 1) % speakers.length), maintenance.lineIntervalMs)
    return () => window.clearInterval(t)
  }, [])
  return speakers[index]
}

/**
 * The "closed" page: an empty hall, the seven members standing in a row on the wooden floor, each
 * with her kid, taking turns to talk. Turned on / off in src/config/maintenance.ts.
 */
export default function MaintenancePage() {
  const christmas = isChristmas()
  const hour = new Date().getHours()
  const night = hour < 6 || hour >= 18
  const speaking = useRotatingSpeaker()
  // the kids' 8-bit pictures: show them as soon as they're made
  const [, setPixReady] = useState(false)
  useEffect(() => {
    pixelateAll(CHARACTERS).then(() => setPixReady(true))
  }, [])

  return (
    <div className="flex min-h-dvh flex-col bg-[#d9c7ac]">
      {christmas && <Snowfall />}
      <main className="wallpaper relative mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-hidden border-wood-dark text-ink sm:border-x-4">
        <div aria-hidden="true" className="h-3 bg-wood-dark" />
        <Bunting />
        {christmas && <Garland swags={8} className="absolute inset-x-0 top-3" />}

        <CozyWindow night={night} className="absolute top-28 left-[5%] hidden h-48 w-20 lg:block" />
        <CozyWindow night={night} className="absolute top-28 right-[5%] hidden h-48 w-20 lg:block" />

        {/* sign hanging on the wall */}
        <div className="relative z-10 flex flex-col items-center px-4 pt-12 sm:pt-14">
          <span aria-hidden="true" className="flex w-28 justify-between">
            <span className="h-4 w-0.5 bg-wood-dark" />
            <span className="h-4 w-0.5 bg-wood-dark" />
          </span>
          <div className="px-frame relative bg-paper px-5 py-2 text-center">
            {christmas && <Holly className="absolute -top-2 -left-3 w-6" />}
            <h1 className="text-2xl leading-tight font-bold sm:text-3xl">{maintenance.title}</h1>
          </div>
          <p className="mt-4 max-w-lg text-center text-sm whitespace-pre-line text-ink/70 sm:text-base">{maintenance.message}</p>
        </div>

        <FairyLights className="relative mx-auto mt-5 w-full max-w-md px-6" />

        {/* empty wall + wood panelling, the members and their kids standing on the edge of the floor */}
        <div className="relative z-10 flex flex-1 flex-col justify-end px-1 pt-24 sm:pt-28">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 h-[45%] border-t-4 border-wood bg-wood-light/60 bg-[repeating-linear-gradient(90deg,transparent_0_46px,rgb(116_80_56/0.25)_46px_49px)]"
          />
          <ul aria-label="เมมเบอร์กับหลาน ๆ ยืนรออยู่ในบ้าน" className="relative mx-auto flex max-w-full flex-wrap items-end justify-center gap-x-2 gap-y-9 sm:flex-nowrap sm:gap-3">
            {members.map((m, i) => {
              const char = getChar(m.pet)
              const talking = speaking?.id === m.id
              const align = i === 0 ? 'left-0' : i === members.length - 1 ? 'right-0' : 'left-1/2 -translate-x-1/2'
              return (
                <li key={m.id} title={`${m.name} กับ ${char.defaultName}`} className="relative flex flex-col items-center">
                  {talking && (
                    <span aria-hidden="true" className={`pointer-events-none absolute bottom-[calc(100%+0.4rem)] z-10 w-max max-w-[8rem] sm:max-w-[12rem] ${align}`}>
                      <span key={speaking.line} className="block origin-bottom animate-pop border-2 border-ink bg-paper px-2 py-1 text-center text-[11px] leading-snug font-semibold text-ink shadow-[2px_2px_0_0_rgb(74_53_48/0.3)] sm:border-[3px] sm:text-sm">
                        {speaking.line}
                      </span>
                    </span>
                  )}
                  <div className="flex items-end">
                    <PixelMember member={m} hat={christmas} calling={talking} delay={`${(i % 3) * 0.18}s`} className="block h-[3.6rem] w-[2.5rem] sm:h-[7rem] sm:w-[4.9rem]" />
                    {/* her kid beside her */}
                    <span className="relative -ml-1 block h-[2.4rem] w-[1.9rem] sm:-ml-3 sm:h-[4.8rem] sm:w-[3.8rem]" style={{ filter: 'saturate(0.78) sepia(0.1)' }}>
                      <img
                        src={pixelSrc(miniKey(char)) ?? pixelSrc(portrait(char)) ?? portrait(char)}
                        alt=""
                        draggable={false}
                        className="pixelated absolute bottom-0 left-1/2 h-full w-auto max-w-none -translate-x-1/2 animate-sway"
                        style={{ animationDelay: `${(i % 3) * 0.18 + 0.8}s` }}
                      />
                    </span>
                  </div>
                  <span className="mt-0.5 bg-paper/90 px-1 text-[8px] font-bold leading-tight sm:text-[11px]">{m.name}</span>
                </li>
              )
            })}
          </ul>
        </div>

        {/* wooden floor */}
        <div className="wood-floor relative flex items-start justify-between border-t-4 border-wood-dark px-4 pt-4 pb-16 sm:pb-12">
          <Plant small className="hidden sm:flex" />
          <Plant small className="hidden sm:flex" />
        </div>
      </main>
    </div>
  )
}
