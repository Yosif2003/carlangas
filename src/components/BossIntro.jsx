import { TOUCH } from '../services/touch'
import PlayerFace from './PlayerFace'
import './BossIntro.css'

// Cartel de la presentación del jefe, sobre los planos que hace la cámara del juego.
// named: ya toca enseñar su nombre y las caras de quienes se enfrentan a él, [{ face, name }].
// En red no se puede omitir: la pelea empieza a la vez para todos.
export default function BossIntro({ boss, level, faces, named, skippable }) {
  return (
    <div className="boss-intro" data-named={named}>
      <div className="boss-bar" />
      {named ? (
        <>
          <div className="boss-lines" />
          <div className="boss-flash" />
          <div className="duelists" data-count={faces.length}>
            {faces.map(({ face, name }, seat) => <PlayerFace key={seat} face={face} name={name} seat={seat} />)}
          </div>
          <p className="versus" aria-hidden="true">VS</p>
          <div className="boss-name" role="status">
            <h2>{boss.name}</h2>
            <p>{boss.title}</p>
          </div>
        </>
      ) : <p className="boss-level">{level.name}</p>}
      <div className="boss-bar boss-bar-low">{skippable && <small>{TOUCH ? 'Toca para omitirlo' : 'Salta para omitirlo'}</small>}</div>
    </div>
  )
}
