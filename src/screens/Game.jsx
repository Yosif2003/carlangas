import { useState } from 'react'
import { LEVELS } from '../game/level'
import { playBack, playSelect } from '../services/sound'
import Characters from './Characters'
import LevelSelect from './LevelSelect'
import Round from './Round'

// Elegir personaje y nivel, y jugarlo.
export default function Game({ players, onBack, onGarage }) {
  const [index, setIndex] = useState(0)
  const [round, setRound] = useState(0) // cuántas veces se ha vuelto a empezar
  const [step, setStep] = useState('characters') // 'characters', 'levels' o 'playing'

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
      key={`${level.id}-${round}`}
      level={level}
      players={players}
      onExit={goTo('levels', playBack)}
      onGarage={onGarage}
      onAgain={() => setRound(round + 1)}
      onNext={index + 1 < LEVELS.length ? () => setIndex(index + 1) : undefined}
    />
  )
}
