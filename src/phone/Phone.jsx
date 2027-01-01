import { useEffect, useRef, useState } from 'react'
import { openPhoneLink } from './phoneLink'
import './Phone.css'

const params = new URLSearchParams(window.location.search)
const code = params.get('sala') ?? ''
const player = Math.max(['1', '2', '3', '4'].indexOf(params.get('jugador')), 0)

const REACH = 56 // píxeles que recorre la palanca
const MESSAGES = {
  connecting: 'Conectando con el juego…',
  offline: 'El juego está cerrado. Ábrelo en el ordenador.',
  missing: 'Esta sala ya no existe. Escanea otra vez el QR.',
  replaced: 'Otro móvil está usando este mando.',
}

const createInput = () => ({
  x: 0, y: 0, lookX: 0, lookY: 0, held: false, counts: { jump: 0, attack: 0, trick: 0, pause: 0, ride: 0 },
})

// Pantalla completa y en horizontal, si el móvil lo permite.
async function goFullscreen() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await window.screen.orientation.lock('landscape')
  } catch {
    // En iPhone no se puede: se juega igual dentro del navegador.
  }
}

// El móvil como mando: palanca a la izquierda; a la derecha, mirar y botones.
export default function Phone() {
  const [{ status, playing }, setState] = useState({ status: 'connecting', playing: false })
  const [started, setStarted] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const input = useRef(createInput())
  const link = useRef(null)
  const stick = useRef(null)
  const stickTouch = useRef(null)
  const lookTouches = useRef(new Map())

  const change = (values) => {
    Object.assign(input.current, values)
    link.current?.send(input.current)
  }

  const moveKnob = (x, y) => {
    stick.current?.style.setProperty('--x', `${x * REACH}px`)
    stick.current?.style.setProperty('--y', `${y * REACH}px`)
  }

  useEffect(() => {
    const current = openPhoneLink({
      code, player, onChange: (changes) => setState((old) => ({ ...old, ...changes })),
    })
    link.current = current
    current.send(input.current)

    // Al cambiar de aplicación no debe quedarse corriendo solo.
    const release = () => {
      stickTouch.current = null
      lookTouches.current.clear()
      Object.assign(input.current, { x: 0, y: 0, held: false })
      moveKnob(0, 0)
      current.send(input.current)
      current.flush()
    }
    const onHide = () => document.hidden && release()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('blur', release)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('blur', release)
      current.close()
    }
  }, [attempt])

  const startStick = (event) => {
    if (stickTouch.current) return
    const area = event.currentTarget.getBoundingClientRect()
    stickTouch.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
    // La palanca aparece donde se apoya el dedo.
    stick.current.style.left = `${event.clientX - area.left}px`
    stick.current.style.top = `${event.clientY - area.top}px`
  }
  const moveStick = (event) => {
    const touch = stickTouch.current
    if (touch?.id !== event.pointerId) return
    const [dx, dy] = [event.clientX - touch.x, event.clientY - touch.y]
    const scale = 1 / Math.max(Math.hypot(dx, dy), REACH)
    moveKnob(dx * scale, dy * scale)
    change({ x: dx * scale, y: dy * scale })
  }
  const endStick = (event) => {
    if (stickTouch.current?.id !== event.pointerId) return
    stickTouch.current = null
    moveKnob(0, 0)
    change({ x: 0, y: 0 })
  }

  // También se mira arrastrando desde un botón, para saltar y girar con el mismo dedo.
  const startLook = (event) => lookTouches.current.set(event.pointerId, [event.clientX, event.clientY])
  const moveLook = (event) => {
    const last = lookTouches.current.get(event.pointerId)
    if (!last) return
    startLook(event)
    const { lookX, lookY } = input.current
    change({ lookX: lookX + event.clientX - last[0], lookY: lookY + event.clientY - last[1] })
  }
  const endLook = (event) => lookTouches.current.delete(event.pointerId)

  const button = (action) => ({
    onPointerDown() {
      const { counts } = input.current
      navigator.vibrate?.(12)
      change({ counts: { ...counts, [action]: counts[action] + 1 }, ...(action === 'jump' && { held: true }) })
    },
    ...(action === 'jump' && {
      onPointerUp: () => change({ held: false }),
      onPointerCancel: () => change({ held: false }),
    }),
  })

  const message = MESSAGES[status]

  return (
    <main className={`phone player-${player + 1}`} onContextMenu={(event) => event.preventDefault()}>
      <div
        className="phone-move" onPointerDown={startStick} onPointerMove={moveStick}
        onPointerUp={endStick} onPointerCancel={endStick}
      >
        <div className="stick" ref={stick}><div className="knob" /></div>
      </div>
      <div
        className="phone-look" onPointerDown={startLook} onPointerMove={moveLook}
        onPointerUp={endLook} onPointerCancel={endLook}
      >
        {playing && <button className="act act-ride" {...button('ride')}>Moto</button>}
        {playing && <button className="act act-trick" {...button('trick')}>Truco</button>}
        {playing && <button className="act act-attack" {...button('attack')}>Atacar</button>}
        <button className="act act-jump" {...button('jump')}>{playing ? 'Saltar' : 'Elegir'}</button>
      </div>
      <header className="phone-top">
        <span className="player-name">Jugador {player + 1}</span>
        <button className="act-pause" {...button('pause')}>{playing ? 'Pausa' : 'Volver'}</button>
      </header>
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
                goFullscreen()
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
