import { useEffect, useRef, useState } from 'react'
import Menu from '../components/Menu'
import { createGunShow } from '../game/stand'
import { WEAPONS } from '../game/weapons'
import { LEVELS } from '../game/level'
import { useEscape } from '../hooks/useEscape'
import { getWeapons } from '../services/armory'
import { playGameSound } from '../services/sound'
import { TOUCH } from '../services/touch'
import './Garage.css'

// Las armas que se van abriendo al superar niveles. Elegir una la hace sonar.
export default function Armory({ onBack }) {
  const container = useRef(null)
  const show = useRef(null)
  const [owned] = useState(getWeapons)
  const [seen, setSeen] = useState(WEAPONS[0])
  useEscape(onBack)

  useEffect(() => {
    try {
      show.current = createGunShow(container.current)
    } catch (error) {
      // Sin 3D quedan los datos.
      console.error(error)
    }
    return () => {
      show.current?.dispose()
      show.current = null
    }
  }, [])
  useEffect(() => show.current?.show(seen), [seen])

  const open = owned.includes(seen.id)
  const statusOf = ({ id, level }) => (owned.includes(id) ? 'En tu inventario' : `Supera el nivel ${level}: ${LEVELS[level - 1].name}`)

  return (
    <main className="screen garage">
      <h1 className="panel-title">Armas</h1>
      <div className="garage-room">
        <div className="garage-view" ref={container} data-locked={!open} />
        <div className="garage-card" role="status">
          <h2 className="player-name">{seen.label}</h2>
          <p>{open ? seen.detail : statusOf(seen)}</p>
          <label>Daño<meter min="0" max="4.5" value={seen.damage * seen.pellets} /></label>
          <label>Cadencia<meter min="0" max="10" value={1 / seen.wait} /></label>
          <label>Alcance<meter min="0" max="75" value={seen.range} /></label>
          <p>{seen.magazine} {seen.each ? 'cartuchos' : 'balas'} por carga, y hasta {seen.most} de reserva</p>
          <p className="garage-tip">
            {TOUCH
              ? 'En un nivel, toca el arma en el inventario para sacarla. Con ella en la mano, Truco recarga.'
              : <>En un nivel, sácala con <kbd>1</kbd> a <kbd>4</kbd>, la rueda del ratón o <kbd>C</kbd>, y recarga con <kbd>R</kbd>.</>}
          </p>
        </div>
      </div>
      <Menu
        items={[...WEAPONS.map((weapon) => ({ id: weapon.id, label: weapon.label, detail: statusOf(weapon) })), { id: 'back', label: 'Volver' }]}
        label="Armas"
        onHighlight={(id) => id !== 'back' && setSeen(WEAPONS.find((weapon) => weapon.id === id))}
        onSelect={(id) => {
          if (id === 'back') onBack()
          else playGameSound(id)
        }}
      />
    </main>
  )
}
