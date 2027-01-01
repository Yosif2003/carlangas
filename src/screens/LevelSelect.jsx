import Menu from '../components/Menu'
import { BOSSES } from '../game/bosses'
import { LEVELS } from '../game/level'
import { useEscape } from '../hooks/useEscape'
import { formatTime, getBestTime } from '../services/bestTime'

export default function LevelSelect({ players, initialLevel, onSelect, onBack }) {
  useEscape(onBack)

  const items = LEVELS.map(({ id, name, detail, boss }, i) => {
    // Las marcas son de una persona sola: en una carrera no se muestran.
    const best = players === 1 && getBestTime(id)
    const about = boss ? `Jefe: ${BOSSES[boss.id].name}` : detail
    return {
      id,
      label: `${i + 1}. ${name}`,
      detail: best ? `${about}. ${formatTime(best)}` : about,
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
