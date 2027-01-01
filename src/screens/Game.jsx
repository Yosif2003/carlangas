import { useState } from 'react'
import Panel from '../components/Panel'
import { LEVELS } from '../game/level'
import { playBack, playSelect } from '../services/sound'
import { TOUCH } from '../services/touch'
import Characters from './Characters'
import LevelSelect from './LevelSelect'
import Round from './Round'

// Elegir personaje y nivel, y jugarlo.
export default function Game({ players, onBack, onGarage }) {
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState('characters') // 'characters', 'levels' o 'playing'

  if (TOUCH && players > 1) {
    return (
      <Panel title={`${players} jugadores`} onBack={onBack}>
        <p>En el móvil se juega con 1 jugador.</p>
        <p>Para jugar entre varios, abre Carlangas en un ordenador: ahí cada móvil se conecta como mando escaneando un QR.</p>
      </Panel>
    )
  }

  const goTo = (next, sound) => () => {
    sound()
    setStep(next)
  }

  if (step === 'characters') {
    return <Characters players={players} onNext={goTo('levels', playSelect)} onBack={onBack} />
  }

  if (step === 'levels') {
    return (
      <LevelSelect
        players={players}
        initialLevel={LEVELS[index].id}
        onBack={goTo('characters', playBack)}
        onSelect={(id) => {
          playSelect()
          setIndex(LEVELS.findIndex((level) => level.id === id))
          setStep('playing')
        }}
      />
    )
  }

  const level = LEVELS[index]
  return (
    <Round
      key={level.id}
      level={level}
      players={players}
      onExit={goTo('levels', playBack)}
      onGarage={onGarage}
      onNext={index + 1 < LEVELS.length ? () => setIndex(index + 1) : undefined}
    />
  )
}
