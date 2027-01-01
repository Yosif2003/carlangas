import { useState } from 'react'
import Panel from '../components/Panel'
import { LEVELS } from '../game/level'
import { playBack, playSelect } from '../services/sound'
import LevelSelect from './LevelSelect'
import Round from './Round'

// Elegir nivel y jugarlo.
export default function Game({ players, onBack }) {
  const [index, setIndex] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [hasKeyboard] = useState(() => matchMedia('(any-pointer: fine)').matches)

  if (!hasKeyboard) {
    return (
      <Panel title="Jugar" onBack={onBack}>
        <p>De momento, Carlangas se juega con teclado y ratón. Ábrelo en un ordenador.</p>
      </Panel>
    )
  }

  if (!playing) {
    return (
      <LevelSelect
        players={players}
        initialLevel={LEVELS[index].id}
        onBack={onBack}
        onSelect={(id) => {
          playSelect()
          setIndex(LEVELS.findIndex((level) => level.id === id))
          setPlaying(true)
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
      onExit={() => {
        playBack()
        setPlaying(false)
      }}
      onNext={index + 1 < LEVELS.length ? () => setIndex(index + 1) : undefined}
    />
  )
}
