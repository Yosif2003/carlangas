import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import Scenery from './components/Scenery'
import Credits from './screens/Credits'
import MainMenu from './screens/MainMenu'
import Options from './screens/Options'
import Pads from './screens/Pads'
import { playMusic } from './services/music'
import { startPadMenu } from './services/padMenu'
import { resumePhones } from './services/phones'
import { playBack, playSelect } from './services/sound'
import './App.css'

// El 3D pesa bastante: se descarga solo al pulsar Jugar.
const Game = lazy(() => import('./screens/Game'))
const Lan = lazy(() => import('./screens/Lan'))
const Garage = lazy(() => import('./screens/Garage'))
const Armory = lazy(() => import('./screens/Armory'))

const SCREENS = {
  solo: Game, duo: Game, trio: Game, quad: Game, lan: Lan, garage: Garage, armory: Armory, pads: Pads, options: Options, credits: Credits,
}
const PLAYERS = { solo: 1, duo: 2, trio: 3, quad: 4 }

// El QR de una sala abre el juego directamente en ella.
const invited = new URLSearchParams(window.location.search).has('sala')

export default function App() {
  const [screen, setScreen] = useState(invited ? 'lan' : 'menu')
  const [lastItem, setLastItem] = useState('solo')

  useEffect(() => {
    playMusic('menu')
    startPadMenu()
    resumePhones()
  }, [])

  const open = (id) => {
    playSelect()
    setLastItem(id)
    setScreen(id)
  }

  const back = useCallback(() => {
    playBack()
    setScreen('menu')
  }, [])

  const Screen = SCREENS[screen]

  return (
    <>
      <Scenery />
      {Screen
        ? <Suspense><Screen players={PLAYERS[screen]} onBack={back} onGarage={() => open('garage')} /></Suspense>
        : <MainMenu initialItem={lastItem} onSelect={open} />}
    </>
  )
}
