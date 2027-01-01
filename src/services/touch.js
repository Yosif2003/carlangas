import { getBike } from './garage.js'
import { PHONE_ACTIONS } from './phoneInput.js'

// Jugar en la propia pantalla del móvil o la tableta, sin teclado ni ratón.

/** ¿Se maneja con los dedos? Un portátil con pantalla táctil sigue siendo un ordenador. */
export const TOUCH = globalThis.matchMedia?.('(pointer: coarse)').matches ?? false

/** Estado inicial de los controles táctiles (ver phoneInput.js). */
export const createTouchInput = () => ({
  x: 0, y: 0, lookX: 0, lookY: 0, held: false, fire: false,
  counts: Object.fromEntries(PHONE_ACTIONS.map((action) => [action, 0])),
})

// Lo que se toca encima del juego. controls.js lo lee igual que a un móvil emparejado.
const input = { current: createTouchInput() }
export const touchInput = input
export const getTouchInput = () => (TOUCH ? input.current : null)
/** Pulsa y suelta una acción, como si se tocara su botón. */
export function tapTouch(action) {
  const { counts } = input.current
  input.current = { ...input.current, counts: { ...counts, [action]: counts[action] + 1 } }
}
/** Botones que hacen falta: el de la moto, solo cuando hay moto. */
export const touchActions = () => (getBike() ? ['ride', 'trick', 'attack', 'jump'] : ['trick', 'attack', 'jump'])

/** No deja que se apague la pantalla. Devuelve cómo dejar de hacerlo. */
export function keepAwake() {
  let lock = null
  let over = false
  const ask = async () => {
    if (document.hidden || over) return
    try {
      lock = await navigator.wakeLock?.request('screen')
      if (over) lock?.release()
    } catch {
      // Sin https o con poca batería no se puede: la pantalla se apaga como siempre.
    }
  }
  // El navegador la suelta al cambiar de aplicación: se vuelve a pedir al regresar.
  document.addEventListener('visibilitychange', ask)
  ask()
  return () => {
    over = true
    document.removeEventListener('visibilitychange', ask)
    lock?.release()
  }
}

/** Pantalla completa y en horizontal, si el móvil lo permite. */
export async function enterFullscreen() {
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    await window.screen.orientation.lock('landscape')
  } catch {
    // En iPhone no se puede: se juega igual dentro del navegador.
  }
}

export function leaveFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
}
