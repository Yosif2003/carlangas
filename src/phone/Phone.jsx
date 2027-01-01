import { useEffect, useRef, useState } from 'react'
import TouchPad from '../components/TouchPad'
import { createTouchInput, enterFullscreen } from '../services/touch'
import { openPhoneLink } from './phoneLink'
import './Phone.css'

const params = new URLSearchParams(window.location.search)
const code = params.get('sala') ?? ''
const player = Math.max(['1', '2', '3', '4'].indexOf(params.get('jugador')), 0)

const MESSAGES = {
  connecting: 'Conectando con el juego…',
  offline: 'El juego está cerrado. Ábrelo en el ordenador.',
  missing: 'Esta sala ya no existe. Escanea otra vez el QR.',
  replaced: 'Otro móvil está usando este mando.',
}
const PLAYING = ['ride', 'swap', 'trick', 'attack', 'jump']
// El mando no sabe qué arma lleva su jugador: el botón dice las dos cosas.
const TRICK = <span>Truco<small>Recargar</small></span>
const PLAY_LABELS = { ride: 'Moto', swap: 'Arma', trick: TRICK, attack: 'Atacar', jump: 'Saltar' }
const MENU_LABELS = { jump: 'Elegir', pause: 'Volver' }

// El móvil como mando de un juego que se ve en otra pantalla.
export default function Phone() {
  const [{ status, playing }, setState] = useState({ status: 'connecting', playing: false })
  const [started, setStarted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const input = useRef(createTouchInput())
  const link = useRef(null)

  useEffect(() => {
    const current = openPhoneLink({
      code, player, onChange: (changes) => setState((old) => ({ ...old, ...changes })),
    })
    link.current = current
    current.send(input.current)
    return () => current.close()
  }, [attempt])

  const send = (state, urgent) => {
    link.current?.send(state)
    if (urgent) link.current?.flush()
  }

  const message = MESSAGES[status]

  return (
    <main className={`phone player-${player + 1}`}>
      <TouchPad
        inputRef={input} actions={playing ? PLAYING : ['jump']}
        labels={playing ? PLAY_LABELS : MENU_LABELS} onChange={send}
      />
      <header className="phone-top"><span className="player-name">Jugador {player + 1}</span></header>
      {(message || !started) && (
        <div className="phone-cover">
          <p className="player-name">Jugador {player + 1}</p>
          <p role="status">{message ?? 'Conectado. Sujeta el móvil en horizontal.'}</p>
          {status === 'replaced' && (
            <button className="menu-item" onClick={() => setAttempt(attempt + 1)}>Recuperarlo</button>
          )}
          {!message && (
            <button
              className="menu-item"
              onClick={() => {
                enterFullscreen()
                setStarted(true)
              }}
            >
              Usar como mando
            </button>
          )}
        </div>
      )}
    </main>
  )
}
