import { useEffect, useState } from 'react'
import Lobby from './components/Lobby'
import Loading from './components/Loading'
import Welcome, { WELCOME_SEEN, WelcomedContext } from './components/Welcome'
import RoomView from './components/RoomView'
import GamesHub from './components/games/GamesHub'
import { Coin, Crown } from './components/Icons'
import { RacePage, SilverCount } from './components/Race'
import { raceStatus, raceWinner } from './data/race'
import { PixelButton } from './components/ui'
import { backend, useBackend } from './data/backend'
import { CHARACTERS, getChar, preload, type CharId } from './sprites'
import { pixelateAll } from './pixel'
import { features } from './config/features'

/** screens live in the URL hash, so the back button works and a room can be linked to */
type Screen = { name: 'lobby' } | { name: 'room'; room: CharId } | { name: 'games' } | { name: 'race' }

function readHash(): Screen {
  const [, a, b] = window.location.hash.split('/')
  if (a === 'room' && CHARACTERS.some((c) => c.id === b)) return { name: 'room', room: b as CharId }
  if (a === 'games') return { name: 'games' }
  if (a === 'race') return { name: 'race' }
  return { name: 'lobby' }
}

const go = (hash: string) => {
  window.location.hash = hash
}

export default function App() {
  const { profile, rooms, race } = useBackend()
  const raceLive = raceStatus(race.info) === 'live'
  const champ = raceWinner(race)
  const [screen, setScreen] = useState<Screen>(readHash)
  const [lastRoom, setLastRoom] = useState<CharId>('beni')
  const [ready, setReady] = useState(false)
  /** couldn't reach the online rooms */
  const [loadError, setLoadError] = useState(false)
  /** the welcome / how-to window: only the first time the hall is opened on this device, never on other pages */
  const [welcomed, setWelcomed] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_SEEN) === '1'
    } catch {
      return false
    }
  })
  const showWelcome = ready && !welcomed && screen.name === 'lobby'
  /** opened again from the ? button in the hall */
  const [helpOpen, setHelpOpen] = useState(false)
  const closeWelcome = () => {
    try {
      localStorage.setItem(WELCOME_SEEN, '1')
    } catch {
      /* private mode: it just comes up again next time */
    }
    setWelcomed(true)
    setHelpOpen(false)
  }
  const [editing, setEditing] = useState(false)

  useEffect(() => {
    const on = () => setScreen(readHash())
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  // build the 8-bit versions of every character before showing them
  useEffect(() => {
    preload()
    // the 8-bit pictures, and the shared data (online: sign in + fetch the rooms)
    Promise.all([pixelateAll(CHARACTERS), backend.ready])
      .then(() => setReady(true))
      .catch((e) => {
        console.error(e)
        setLoadError(true)
      })
  }, [])

  useEffect(() => {
    if (screen.name === 'room') setLastRoom(screen.room)
    window.scrollTo(0, 0)
  }, [screen])

  return (
    <main data-retro="" className={`flex min-h-dvh flex-col text-ink ${screen.name === 'lobby' ? '' : 'gap-4 p-3 sm:p-4'}`}>
      {/* top bar (the hall draws its own coin counter instead) */}
      {screen.name !== 'lobby' && (
      <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <PixelButton onClick={() => go('#/')} label="กลับไปโถงบ้าน">
            ◀ กลับ
          </PixelButton>
          <h1 className="flex items-center gap-2 text-[clamp(22px,4vw,30px)] font-bold leading-none">
            {screen.name === 'room' && champ === screen.room && <Crown className="w-7" />}
            {screen.name === 'room' ? `${getChar(screen.room).defaultName}'S ROOM` : screen.name === 'race' ? 'RACE' : 'GAME ROOM'}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex min-h-11 items-center gap-2 border-2 border-ink bg-white px-3 font-bold shadow-[3px_3px_0_#4a3530]" aria-label={`มี ${profile.coins} เหรียญ`}>
            <Coin className="w-5" /> {profile.coins}
          </span>
          {raceLive && <SilverCount silver={profile.silver} className="min-h-11 border-2 border-ink bg-white px-3 shadow-[3px_3px_0_#4a3530]" />}
          {!features.playerName ? null : editing ? (
            <input
              aria-label="ชื่อของเรา"
              autoFocus
              defaultValue={profile.name}
              maxLength={16}
              className="min-h-11 w-40 border-2 border-ink bg-white px-2 font-semibold"
              onBlur={(e) => {
                backend.rename(e.target.value)
                setEditing(false)
              }}
              onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
            />
          ) : (
            <PixelButton onClick={() => setEditing(true)} label="แก้ชื่อของเรา">
              {profile.name} ✎
            </PixelButton>
          )}
          {features.gamesButton && screen.name !== 'games' && (
            <PixelButton tone="dark" onClick={() => go('#/games')}>
              มินิเกม
            </PixelButton>
          )}
        </div>
      </header>
      )}

      <WelcomedContext.Provider value={!showWelcome}>
      {!ready ? (
        <Loading text={loadError ? 'เชื่อมต่อบ้านไม่ได้ ลองรีเฟรชอีกครั้งน้า' : undefined} />
      ) : screen.name === 'room' ? (
        <RoomView key={screen.room} roomId={screen.room} room={rooms[screen.room]} profile={profile} race={race} />
      ) : screen.name === 'race' ? (
        <RacePage race={race} onRoom={(id) => go(`#/room/${id}`)} />
      ) : screen.name === 'games' ? (
        <GamesHub profile={profile} char={lastRoom} raceLive={raceLive} />
      ) : (
        <Lobby rooms={rooms} coins={profile.coins} silver={profile.silver} race={race} onRace={() => go('#/race')} onEnter={(id) => go(`#/room/${id}`)} onGames={() => go('#/games')} onHelp={() => setHelpOpen(true)} welcomed={!showWelcome && !helpOpen} />
      )}
      </WelcomedContext.Provider>
      <Welcome open={showWelcome || helpOpen} again={helpOpen && !showWelcome} onEnter={closeWelcome} />
    </main>
  )
}
