import { useEffect, useRef } from 'react'
import './TouchPad.css'

const REACH = 56 // píxeles que recorre la palanca
// Con un arma en la mano, dos botones sirven para otra cosa (ver Hud.css).
const either = (knife, gun) => <><span className="if-knife">{knife}</span><span className="if-gun">{gun}</span></>
const LABELS = { ride: 'Moto', trick: either('Truco', 'Recargar'), swap: 'Arma', attack: either('Atacar', 'Disparar'), jump: 'Saltar' }
// Estos también cuentan mientras se mantienen: saltar más alto o disparar a ráfagas.
const HOLD = { jump: 'held', attack: 'fire' }

/**
 * Controles para los dedos: palanca a la izquierda; a la derecha, mirar arrastrando y los
 * botones de `actions`. inputRef es una referencia con el estado (ver touch.js), que se
 * actualiza aquí; onChange(estado, urgente) avisa de cada cambio.
 */
export default function TouchPad({ inputRef, actions, labels = LABELS, onChange }) {
  const stick = useRef(null)
  const stickTouch = useRef(null)
  const lookTouches = useRef(new Map())

  const change = (values, urgent) => {
    inputRef.current = { ...inputRef.current, ...values }
    onChange?.(inputRef.current, urgent)
  }
  const moveKnob = (x, y) => {
    stick.current?.style.setProperty('--x', `${x * REACH}px`)
    stick.current?.style.setProperty('--y', `${y * REACH}px`)
  }

  // Al cambiar de aplicación, o al quitar los controles, no debe quedarse corriendo solo.
  const release = useRef(null)
  useEffect(() => {
    release.current = () => {
      stickTouch.current = null
      lookTouches.current.clear()
      moveKnob(0, 0)
      change({ x: 0, y: 0, held: false, fire: false }, true)
    }
  })
  useEffect(() => {
    const free = () => release.current()
    const onHide = () => document.hidden && free()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('blur', free)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('blur', free)
      free()
    }
  }, [])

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
    const { lookX, lookY } = inputRef.current
    change({ lookX: lookX + event.clientX - last[0], lookY: lookY + event.clientY - last[1] })
  }
  const endLook = (event) => lookTouches.current.delete(event.pointerId)

  const button = (action) => ({
    onPointerDown() {
      const { counts } = inputRef.current
      navigator.vibrate?.(12)
      change({ counts: { ...counts, [action]: counts[action] + 1 }, ...(HOLD[action] && { [HOLD[action]]: true }) })
    },
    ...(HOLD[action] && {
      onPointerUp: () => change({ [HOLD[action]]: false }),
      onPointerCancel: () => change({ [HOLD[action]]: false }),
    }),
  })

  return (
    <div className="touch-pad" onContextMenu={(event) => event.preventDefault()}>
      <div
        className="touch-move" onPointerDown={startStick} onPointerMove={moveStick}
        onPointerUp={endStick} onPointerCancel={endStick}
      >
        <div className="stick" ref={stick}><div className="knob" /></div>
      </div>
      <div
        className="touch-look" onPointerDown={startLook} onPointerMove={moveLook}
        onPointerUp={endLook} onPointerCancel={endLook}
      >
        {actions.map((action) => <button key={action} className={`act act-${action}`} {...button(action)}>{labels[action]}</button>)}
      </div>
      <button className="act-pause" {...button('pause')}>{labels.pause ?? 'Pausa'}</button>
    </div>
  )
}
