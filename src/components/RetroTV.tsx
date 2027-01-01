import { useEffect, useRef, useState } from 'react'
import { STATE, hideCaptions, loadYouTubeApi, parseYoutube, type YTPlayer } from '../lib/youtube'

/**
 * A little pixel TV playing a YouTube clip, works like the 4EVE house video screen:
 * - watch only (no controls, can't click the clip), loops at the end, captions off
 * - plays once `live` is on (after the visitor pressed a button, so the browser allows sound)
 * - `paused` holds it for a moment (e.g. while a voice clip plays) and it carries on afterwards
 * - `off` switches it off: dark glass and a red power light; back on carries on where it was
 * - its power button (the little light by the knobs) switches it off and on again
 * - if the browser still blocks sound it plays muted with a "♪ เปิดเสียง" button
 * - unmounting stops it; mounting again starts over
 * The body only: antennas, screen and knobs. Place and stand it where it's used.
 */
export default function RetroTV({ youtube, live, off: forcedOff = false, paused = false, label }: { youtube: string; live: boolean; off?: boolean; paused?: boolean; label: string }) {
  const yt = parseYoutube(youtube)
  const youtubeId = yt.id
  const startAt = yt.t ?? 0

  const hostRef = useRef<HTMLDivElement>(null)
  const playerRef = useRef<YTPlayer | null>(null)
  const readyRef = useRef(false)
  const startedRef = useRef(false)
  const [onAir, setOnAir] = useState(false)
  const [needsTap, setNeedsTap] = useState(false)
  /** switched off with its own power button */
  const [powerOff, setPowerOff] = useState(false)
  const off = forcedOff || powerOff

  const want = live && !off && !paused
  const wantRef = useRef(want)
  wantRef.current = want

  function play() {
    const p = playerRef.current
    if (!p || !wantRef.current) return
    if (!startedRef.current && startAt) p.seekTo(startAt, true)
    startedRef.current = true
    p.playVideo()
    // sound blocked → play muted and offer a tap to turn it on
    window.setTimeout(() => {
      const st = playerRef.current?.getPlayerState()
      if (playerRef.current && wantRef.current && st !== STATE.PLAYING && st !== STATE.BUFFERING) {
        playerRef.current.mute()
        playerRef.current.playVideo()
        setNeedsTap(true)
      }
    }, 1500)
  }

  // get the player ready in the background so it starts the moment it's allowed to
  useEffect(() => {
    if (!youtubeId) return
    let cancelled = false
    loadYouTubeApi().then((YT) => {
      if (cancelled || !hostRef.current) return
      const target = document.createElement('div')
      hostRef.current.appendChild(target)
      playerRef.current = new YT.Player(target, {
        host: 'https://www.youtube-nocookie.com',
        videoId: youtubeId,
        width: '100%',
        height: '100%',
        playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, playsinline: 1, modestbranding: 1, cc_load_policy: 0 },
        events: {
          onReady: () => {
            readyRef.current = true
            play()
          },
          onStateChange: (e) => {
            if (e.data === STATE.PLAYING) {
              hideCaptions(playerRef.current)
              setOnAir(true)
            }
            // loop
            if (e.data === STATE.ENDED) {
              playerRef.current?.seekTo(startAt, true)
              playerRef.current?.playVideo()
            }
          },
        },
      })
    })
    return () => {
      cancelled = true
      playerRef.current?.destroy()
      playerRef.current = null
      readyRef.current = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId])

  // start / hold / carry on
  useEffect(() => {
    if (!readyRef.current) return
    if (want) play()
    else playerRef.current?.pauseVideo()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want])

  const enableSound = () => {
    playerRef.current?.unMute()
    playerRef.current?.playVideo()
    setNeedsTap(false)
  }

  if (!youtubeId) return null

  return (
    <div role="group" aria-label={label}>
      {/* antennas */}
      <div aria-hidden="true" className="relative mx-auto h-3 w-1/3 sm:h-7">
        <span className="absolute bottom-0 left-1/2 h-full w-[3px] origin-bottom -rotate-[28deg] bg-ink" />
        <span className="absolute bottom-0 left-1/2 h-full w-[3px] origin-bottom rotate-[28deg] bg-ink" />
        <span className="absolute -top-1 left-[8%] size-1.5 bg-[#d9607e] sm:size-2" />
        <span className="absolute -top-1 right-[8%] size-1.5 bg-[#d9607e] sm:size-2" />
      </div>
      {/* body */}
      <div className="flex gap-1 border-2 border-ink bg-[#e6bb8e] p-1 shadow-[4px_4px_0_rgba(74,53,48,.25)] sm:gap-2 sm:p-2">
        <div className="relative aspect-video flex-1 overflow-hidden border-2 border-ink bg-ink">
          <div ref={hostRef} className="absolute inset-0 [&_iframe]:block [&_iframe]:size-full" />
          {/* clear cover: watch only */}
          <div aria-hidden="true" className="absolute inset-0" />
          {!onAir && (
            <div aria-hidden="true" className="absolute inset-0 bg-ink bg-cover bg-center" style={{ backgroundImage: `url(https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg)` }} />
          )}
          {/* switched off: dark glass with a little shine */}
          {off && (
            <div aria-label="ทีวีปิดอยู่" className="absolute inset-0 bg-[#2b2430]">
              <span className="absolute top-[12%] left-[10%] h-[18%] w-[6%] bg-white/10" />
              <span className="absolute top-[34%] left-[10%] h-[8%] w-[6%] bg-white/10" />
            </div>
          )}
          {/* old screen lines */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgb(255_255_255/0.05)_0_2px,transparent_2px_4px)]" />
          {needsTap && !off && (
            <button type="button" onClick={enableSound} aria-label="แตะเพื่อเปิดเสียงทีวี" className="px-frame-flat absolute right-1 bottom-1 whitespace-nowrap bg-paper px-1.5 py-0.5 text-[9px] font-bold text-ink sm:px-2 sm:text-xs">
              ♪ เปิดเสียง
            </button>
          )}
        </div>
        {/* knobs */}
        <div className="flex w-[12%] flex-col items-center justify-center gap-0.5 sm:gap-1.5">
          <span aria-hidden="true" className="size-2 border border-ink bg-[#fff3c4] sm:size-3.5 sm:border-2" />
          <span aria-hidden="true" className="size-2 border border-ink bg-[#fff3c4] sm:size-3.5 sm:border-2" />
          {/* power button with its light (a bigger invisible tap area around the small button) */}
          <button
            type="button"
            onClick={() => setPowerOff((v) => !v)}
            disabled={forcedOff}
            aria-pressed={!off}
            aria-label={forcedOff ? 'ทีวีปิดอยู่ (ห้องปิดไฟ)' : off ? 'เปิดทีวี' : 'ปิดทีวี'}
            title={forcedOff ? undefined : off ? 'เปิดทีวี' : 'ปิดทีวี'}
            className="relative grid size-2.5 cursor-pointer place-items-center border-2 border-ink bg-[#fff3c4] transition-transform before:absolute before:-inset-2 active:translate-y-px disabled:cursor-default sm:size-4"
          >
            <span className={`size-1 sm:size-1.5 ${off ? 'bg-[#d9607e]' : 'bg-[#7fd18b]'}`} />
          </button>
          <span aria-hidden="true" className="mt-1 hidden h-1 w-full bg-ink/40 sm:block" />
          <span aria-hidden="true" className="hidden h-1 w-full bg-ink/40 sm:block" />
        </div>
      </div>
    </div>
  )
}
