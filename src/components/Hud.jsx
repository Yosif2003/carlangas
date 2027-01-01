import { SLOTS, WEAPONS } from '../game/weapons'
import { TOUCH } from '../services/touch'
import Hearts from './Hearts'
import WeaponIcon from './WeaponIcon'
import './Hud.css'

const LAYOUTS = ['hud', 'hud hud-duo', 'hud hud-trio', 'hud hud-trio hud-quad']

const Race = ({ label }) => <progress className="route" max="1" value="0" aria-label={`Recorrido de ${label}`} />

// El inventario. Las armas que faltan se ven cerradas, con el nivel que las abre. Con los
// dedos se tocan para sacarlas.
const Arsenal = ({ weapons, keys, onChoose }) => (
  <div className="arsenal">
    <ol>
      {SLOTS.map((id, i) => {
        const weapon = WEAPONS.find((one) => one.id === id)
        const open = !weapon || weapons.includes(id)
        const name = weapon?.label ?? 'Cuchillo'
        return (
          <li key={id}>
            <button
              className="slot" data-slot={id} tabIndex={-1} disabled={!open}
              aria-label={open ? name : `${name}: se abre al superar el nivel ${weapon.level}`}
              onPointerDown={TOUCH ? () => onChoose(id) : undefined}
            >
              <WeaponIcon id={id} />
              {open ? keys && <kbd>{i + 1}</kbd> : <small>Nv {weapon.level}</small>}
            </button>
          </li>
        )
      })}
    </ol>
    <p className="ammo" hidden><strong /><span /></p>
  </div>
)

/**
 * Marcador de una partida. runners: los que juegan en esta pantalla, [{ name, seat, weapons }].
 * everyone: en una partida en red, el nombre de todos, [{ name, seat }]. Los números los
 * escribe createHudWriter, sin repintar React en cada fotograma.
 */
export default function Hud({ hudRef, runners, everyone, boss, hidden, onChoose }) {
  const players = runners.length
  const clock = <p className="clock"><span className="time" /><span className="coins">0</span></p>
  return (
    <div className={LAYOUTS[players - 1]} ref={hudRef} hidden={hidden}>
      {runners.map(({ name, seat, weapons }, i) => (
        <div key={seat} className={`hud-player player-${seat + 1}`}>
          <span className="crosshair" hidden><i className="hit-mark" /></span>
          <div className="corner">
            <div className="race">
              {players > 1 && <span className="player-name">{name}</span>}
              {players % 2 === 0 && <Race label={name} />}
              <Hearts />
            </div>
            <div className="gauge tank" hidden>Moto<progress max="1" value="0" aria-label="Combustible" /></div>
            <div className="gauge foe" hidden>{boss?.name}<progress max="1" value="0" aria-label={`Vida de ${boss?.name}`} /></div>
          </div>
          <p className="game-hint" />
          <Arsenal weapons={weapons} keys={!TOUCH && i === 0} onChoose={(id) => onChoose(i, id)} />
        </div>
      ))}
      {players === 3 ? (
        // El cuarto hueco de la pantalla: el tiempo y por dónde va cada quien.
        <div className="board">
          {clock}
          {runners.map(({ name, seat }) => (
            <div key={seat} className={`standing player-${seat + 1}`}>
              <span className="player-name">{name}</span>
              <Race label={name} />
            </div>
          ))}
        </div>
      ) : clock}
      {everyone && (
        <ol className="ranking" aria-label="Por dónde va cada quien">
          {everyone.map(({ name, seat }) => (
            <li key={seat} className={`player-${seat + 1}`}><span>{name}</span><Race label={name} /></li>
          ))}
        </ol>
      )}
    </div>
  )
}

