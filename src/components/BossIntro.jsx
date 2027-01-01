import { TOUCH } from '../services/touch'
import PlayerFace from './PlayerFace'
import './BossIntro.css'

// Cartel de la presentación del jefe, sobre los planos que hace la cámara del juego.
// named: ya toca enseñar su nombre y las caras de quienes se enfrentan a él.
export default function BossIntro({ boss, level, players, named }) {
  return (
    <div className="boss-intro" data-named={named}>
      <div className="boss-bar" />
      {named ? (
        <>
          <div className="boss-lines" />
          <div className="boss-flash" />
          <div className="duelists" data-count={players}>
            {Array.from({ length: players }, (_, player) => <PlayerFace key={player} player={player} />)}
          </div>
          <p className="versus" aria-hidden="true">VS</p>
          <div className="boss-name" role="status">
            <h2>{boss.name}</h2>
            <p>{boss.title}</p>
          </div>
        </>
      ) : <p className="boss-level">{level.name}</p>}
      <div className="boss-bar boss-bar-low"><small>{TOUCH ? 'Toca para omitirlo' : 'Salta para omitirlo'}</small></div>
    </div>
  )
}
