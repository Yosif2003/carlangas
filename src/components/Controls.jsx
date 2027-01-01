import { usePads } from '../hooks/usePads'
import { usePhones } from '../hooks/usePhones'
import { ownerOf } from '../services/gamepad'
import { phoneSlots } from '../services/phones'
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
export default function Controls({ players }) {
  const pads = usePads()
  const { connected } = usePhones()
  const devicesOf = (player) => [
    ...pads.filter((_, order) => ownerOf(order, players) === player),
    ...phoneSlots(player, players).filter((slot) => connected[slot]).map(() => 'Móvil'),
  ].map((name) => `${name} conectado`)

  const third = players === 3 ? devicesOf(2) : []

  if (players === 1) {
    return (
      <>
        <Keys rows={SOLO} />
        <Devices names={devicesOf(0)} />
      </>
    )
  }
  return (
    <>
      <div className="controls-duo">
        {DUO.map((rows, i) => (
          <section key={i} className={`player-${i + 1}`}>
            <h2 className="player-name">Jugador {i + 1}</h2>
            <Keys rows={rows} />
            <Devices names={devicesOf(i)} />
          </section>
        ))}
        {players === 3 && (
          <section className="player-3">
            <h2 className="player-name">Jugador 3</h2>
            <p>Juega con un móvil o un DualSense.</p>
            {third.length ? <Devices names={third} /> : <QuickPairing player={2} />}
          </section>
        )}
      </div>
      {players === 2 && !connected.some(Boolean) && <p>Para jugar con el móvil, entra en Mandos desde el menú de inicio.</p>}
    </>
  )
}
