import { usePads } from '../hooks/usePads'
import { usePhones } from '../hooks/usePhones'
import { ownerOf } from '../services/gamepad'
import { phoneSlots } from '../services/phones'
import { TOUCH } from '../services/touch'
import QuickPairing from './QuickPairing'

const SOLO = [
  [['W A S D'], 'correr'],
  [['Ratón', '← → ↑ ↓'], 'mirar'],
  [['Espacio'], 'saltar'],
  [['Clic', 'E'], 'atacar'],
  [['F'], 'truco de cuchillo'],
  [['Esc'], 'pausa'],
]
const DUO = [
  [
    [['W A S D'], 'correr'],
    [['Ratón'], 'mirar'],
    [['Espacio'], 'saltar'],
    [['Clic', 'E'], 'atacar'],
    [['F'], 'truco'],
  ],
  [
    [['↑ ↓'], 'correr'],
    [['← →'], 'girar'],
    [['Enter'], 'saltar'],
    [['I'], 'atacar'],
    [['P'], 'truco'],
    [['O', 'L'], 'mirar arriba o abajo'],
  ],
]

const Keys = ({ rows }) => (
  <ul className="controls">
    {rows.map(([keys, action]) => (
      <li key={action}>
        {keys.map((key, i) => (
          <span key={key}>{i > 0 && ' o '}<kbd>{key}</kbd></span>
        ))}
        {` ${action}`}
      </li>
    ))}
  </ul>
)

// Mandos y móviles conectados que le tocan a un jugador.
const Devices = ({ names }) => names.length > 0 && <p className="devices">{names.join(' y ')}</p>

// Chuleta de controles antes de jugar y en la pausa.
export default function Controls({ players, bike, armed }) {
  const pads = usePads()
  const { connected } = usePhones()
  const devicesOf = (player) => [
    ...pads.filter((_, order) => ownerOf(order, players) === player),
    ...phoneSlots(player, players).filter((slot) => connected[slot]).map(() => 'Móvil'),
  ].map((name) => `${name} conectado`)

  // La moto y las armas solo aparecen cuando ya se tienen.
  const withExtras = (rows, key, swap, reload) => [
    ...rows,
    ...(armed ? [[swap, 'cambiar de arma'], [[reload], 'recargar']] : []),
    ...(bike ? [[[key], 'moto: subir o bajar']] : []),
  ]

  if (TOUCH) {
    return (
      <>
        <p>Con el pulgar izquierdo corres; arrastrando el derecho, miras. Para trepar, salta contra la pared sin dejar de avanzar.</p>
        {armed && <p>Toca un arma del inventario para sacarla: arrastrando apuntas, y el botón de Truco pasa a recargar.</p>}
        {bike && <p>En la moto, mantén Saltar para subir y avanza hacia donde miras. El depósito se llena en el suelo.</p>}
        <p className="upright">Gira el móvil: en horizontal se ve mucho mejor.</p>
        <Devices names={devicesOf(0)} />
      </>
    )
  }
  if (players === 1) {
    return (
      <>
        <Keys rows={withExtras(SOLO, 'Q', ['1 – 4', 'Rueda'], 'R')} />
        {bike && <p>En la moto, mantén <kbd>Espacio</kbd> para subir y avanza hacia donde miras. El depósito se llena en el suelo.</p>}
        <Devices names={devicesOf(0)} />
      </>
    )
  }
  return (
    <>
      <div className={players === 4 ? 'controls-duo controls-quad' : 'controls-duo'}>
        {DUO.map((rows, i) => (
          <section key={i} className={`player-${i + 1}`}>
            <h2 className="player-name">Jugador {i + 1}</h2>
            <Keys rows={withExtras(rows, 'QU'[i], [['1 – 4', 'C'], ['K']][i], 'RP'[i])} />
            <Devices names={devicesOf(i)} />
          </section>
        ))}
        {[2, 3].slice(0, players - 2).map((player) => {
          const devices = devicesOf(player)
          return (
            <section key={player} className={`player-${player + 1}`}>
              <h2 className="player-name">Jugador {player + 1}</h2>
              <p>Juega con un móvil o un DualSense.</p>
              {devices.length ? <Devices names={devices} /> : <QuickPairing player={player} />}
            </section>
          )
        })}
      </div>
      {players === 2 && !connected.some(Boolean) && <p>Para jugar con el móvil, entra en Mandos desde el menú de inicio.</p>}
    </>
  )
}
