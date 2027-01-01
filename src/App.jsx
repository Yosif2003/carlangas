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

const SCREENS = { solo: Game, duo: Game, pads: Pads, options: Options, credits: Credits }

export default function App() {
  const [screen, setScreen] = useState('menu')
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
        ? <Suspense><Screen players={screen === 'duo' ? 2 : 1} onBack={back} /></Suspense>
        : <MainMenu initialItem={lastItem} onSelect={open} />}
    </>
  )
}
