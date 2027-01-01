import { useEffect, useState } from 'react'
import Panel from '../components/Panel'
import { useLobby } from '../hooks/useLobby'
import { getPassed } from '../services/armory'
import { getBodySkin, getFace } from '../services/bodySkin'
import { introduce, joinLobby, leaveLobby } from '../services/lobby'
import { playBack, playSelect } from '../services/sound'
import Characters from './Characters'
import Lobby from './Lobby'
import NetRound from './NetRound'

const ENDED = {
  unavailable: 'Este servidor no tiene multijugador. Arráncalo con «npm run lan» o, en Render, como Web Service.',
  removed: 'Te han quitado de la sala.',
  full: 'La sala está llena: caben ocho.',
  replaced: 'Has abierto el juego en otra pestaña y sigue allí.',
}
const invited = new URLSearchParams(window.location.search).get('sala')
const whoAmI = () => ({ name: getFace(0)?.label, body: getBodySkin(0).label, passed: getPassed() })

// Multijugador en la misma red: cada quien en su móvil prepara su personaje, se junta con los
// demás en la sala y juega con su propia pantalla.
export default function Lan({ onBack }) {
  const { status, match } = useLobby()
  const [step, setStep] = useState('characters') // 'characters' o 'lobby'

  useEffect(() => {
    // Se entra ya, para que los demás vean que está eligiendo personaje.
    joinLobby({ ...whoAmI(), ready: false }, invited)
    return leaveLobby
  }, [])

  if (ENDED[status]) return <Panel title="Multijugador" onBack={onBack}><p>{ENDED[status]}</p></Panel>
  if (match) return <NetRound />
  if (step === 'characters') {
    return (
      <Characters
        players={1}
        onBack={onBack}
        onNext={() => {
          playSelect()
          introduce(whoAmI())
          setStep('lobby')
        }}
      />
    )
  }
  return (
    <Lobby
      onBack={onBack}
      onCharacter={() => {
        playBack()
        introduce({ ready: false })
        setStep('characters')
      }}
    />
  )
}
