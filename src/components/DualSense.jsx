import { useEffect, useState } from 'react'
import PadView from './PadView'
import { getPadOwner, listPads, ownerOf, padName, readPad, setPadOwner } from '../services/gamepad'
import { blockPadMenu } from '../services/padMenu'
import { playMove } from '../services/sound'

const HOLD_TO_LEAVE = 700 // ms con ○ pulsado
const isWindows = /Windows/.test(navigator.userAgent)

const ACTIONS = [
  ['Stick izquierdo', 'correr'],
  ['Stick derecho', 'mirar'],
  ['✕', 'saltar'],
  ['□ o R2', 'atacar o disparar'],
  ['R1', 'cambiar de arma'],
  ['△', 'truco de cuchillo o recargar'],
  ['Options', 'pausa'],
]

const read = () => listPads().map((pad) => ({ index: pad.index, name: padName(pad), state: readPad(pad) }))

// Conectar un mando, comprobar sus botones y elegir quién lo usa.
export default function DualSense({ onBack }) {
  const [pads, setPads] = useState(read)
  const [owner, setOwner] = useState(getPadOwner)

  useEffect(() => {
    // Aquí los botones se prueban: no mueven el menú.
    blockPadMenu(true)
    let frame
    let shown = ''
    let heldSince = null
    const tick = (now) => {
      frame = requestAnimationFrame(tick)
      const next = read()
      const key = JSON.stringify(next)
      if (key !== shown) {
        shown = key
        setPads(next)
      }
      if (!next.some(({ state }) => state.buttons.circle)) heldSince = null
      else if (heldSince === null) heldSince = now
      else if (now - heldSince > HOLD_TO_LEAVE) {
        heldSince = Infinity
        onBack()
      }
    }
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      blockPadMenu(false)
    }
  }, [onBack])

  const changeOwner = (player) => {
    setOwner(player)
    setPadOwner(player)
    playMove()
  }

  return (
    <div className="pads">
      <section>
        <p role="status">
          {pads.length
            ? 'Pulsa los botones para probarlos. Mantén ○ para volver.'
            : 'Ningún mando detectado. Si ya está conectado, pulsa cualquier botón.'}
        </p>
        {pads.map(({ index, name, state }, order) => (
          <figure key={index} className="pad-card">
            <PadView state={state} />
            <figcaption>{name}. Con 2 jugadores, lo usa el jugador {ownerOf(order, 2) + 1}; con 3, el {ownerOf(order, 3) + 1}; con 4, el {ownerOf(order, 4) + 1}</figcaption>
          </figure>
        ))}
        <ul className="controls">
          {ACTIONS.map(([button, action]) => (
            <li key={action}><kbd>{button}</kbd> {action}</li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="section-title">Conectar un DualSense por Bluetooth</h2>
        <ol className="steps">
          <li>Con el mando apagado, mantén <kbd>Create</kbd> y <kbd>PS</kbd> hasta que la luz parpadee rápido.</li>
          <li>
            {isWindows
              ? <>En <a href="ms-settings:bluetooth">Bluetooth de Windows</a>, elige Agregar dispositivo y después Bluetooth.</>
              : 'En los ajustes de Bluetooth del ordenador, busca dispositivos nuevos.'}
          </li>
          <li>Elige <kbd>DualSense Wireless Controller</kbd>.</li>
          <li>Vuelve aquí y pulsa cualquier botón del mando.</li>
        </ol>
        <p>También funciona con cable USB.</p>
        <fieldset className="owners">
          <legend>Con 2 jugadores y un solo mando, lo usa</legend>
          {[0, 1].map((player) => (
            <label key={player}>
              <input
                type="radio" name="owner" checked={owner === player}
                onChange={() => changeOwner(player)}
              />
              Jugador {player + 1}
            </label>
          ))}
        </fieldset>
      </section>
    </div>
  )
}
