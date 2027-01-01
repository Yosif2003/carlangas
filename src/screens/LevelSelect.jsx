import Menu from '../components/Menu'
import { LEVELS } from '../game/level'
import { useEscape } from '../hooks/useEscape'
import { formatTime, getBestTime } from '../services/bestTime'

export default function LevelSelect({ players, initialLevel, onSelect, onBack }) {
  useEscape(onBack)

  const items = LEVELS.map(({ id, name, detail }, i) => {
    // Las marcas son de una persona sola: en una carrera no se muestran.
    const best = players === 1 && getBestTime(id)
    return {
      id,
      label: `${i + 1}. ${name}`,
      detail: best ? `${detail}. Mejor marca: ${formatTime(best)}` : detail,
    }
  })

  return (
    <main className="screen levels">
      <h1 className="panel-title">Niveles</h1>
      <Menu
        items={[...items, { id: 'back', label: 'Volver' }]}
        label="Niveles"
        initialItem={initialLevel}
        onSelect={(id) => (id === 'back' ? onBack() : onSelect(id))}
      />
    </main>
  )
}
