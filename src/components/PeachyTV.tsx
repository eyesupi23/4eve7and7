import { useContext, useEffect, useRef, useState } from 'react'
import lion from '../assets/lion.jpeg'
import RetroTV from './RetroTV'
import { PixelButton } from './ui'
import { WelcomedContext } from './Welcome'

/** PEACHY's room extra: a TV playing this clip (change the link here) */
export const PEACHY_TV = {
  youtube: 'https://youtu.be/7fP50yzOdxA?si=O9CO4Pw0o4f-v3ZX',
  /** picture on the welcome window shown before it plays */
  poster: lion,
}

/**
 * The TV standing in PEACHY's room:
 * - every time you enter, a window with the picture and an "ตกลง" button comes up first
 *   (pressing it is what lets the browser play with sound), then the clip plays
 * - lights out (PEACHY asleep) switches the TV off too; waking her up turns it back on
 */
export default function PeachyTV({ off = false }: { off?: boolean }) {
  const gateRef = useRef<HTMLDialogElement>(null)
  const [entered, setEntered] = useState(false)
  const welcomed = useContext(WelcomedContext)

  // the window opens on entering the room (after the site's welcome window); Esc can't close it, only the button
  useEffect(() => {
    const d = gateRef.current
    if (!d || !welcomed) return
    if (!entered && !d.open) {
      d.showModal()
      d.focus() // the window, not the button: no pink focus frame when it opens
    }
    if (entered && d.open) d.close()
  }, [entered, welcomed])

  return (
    <>
      {/* the TV on its little cabinet */}
      <div className="absolute right-[4%] bottom-[36%] w-[34%] sm:right-[6%] sm:w-[min(28%,280px)]" style={{ zIndex: 5 }}>
        <RetroTV youtube={PEACHY_TV.youtube} live={entered} off={off} label="ทีวีในห้องของ PEACHY" />
        <div aria-hidden="true" className="mx-[6%] h-3 border-2 border-t-0 border-ink bg-[#a87b57] sm:h-4" />
        <div aria-hidden="true" className="mx-[10%] flex justify-between">
          <span className="h-3 w-1.5 bg-ink sm:h-4 sm:w-2" />
          <span className="h-3 w-1.5 bg-ink sm:h-4 sm:w-2" />
        </div>
      </div>

      <dialog
        ref={gateRef}
        aria-label="ห้องของ PEACHY มีทีวีเปิดอยู่"
        tabIndex={-1}
        onCancel={(e) => e.preventDefault()}
        className="retro-box m-auto outline-none w-[calc(100%-2rem)] max-w-xs bg-paper p-0 text-ink backdrop:bg-[#4a3530]/70"
      >
        <div className="flex flex-col items-center p-4 text-center">
          <img src={PEACHY_TV.poster} alt="" className="block w-full border-2 border-ink" draggable={false} />
          <PixelButton tone="dark" onClick={() => setEntered(true)} className="mt-4 w-full max-w-48 text-lg">
            ตกลง
          </PixelButton>
          <p className="mt-2 text-xs opacity-60">♪ ในห้องมีทีวีเปิดเสียงอยู่น้า ♪</p>
        </div>
      </dialog>
    </>
  )
}
