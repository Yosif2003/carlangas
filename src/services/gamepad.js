// Mandos, por cable o por Bluetooth. El emparejamiento lo hace el sistema
// operativo; aquí se leen con la API Gamepad del navegador.
const KEY = 'carlangas:pad'
const DEAD_ZONE = 0.16

const STANDARD = [
  'cross', 'circle', 'square', 'triangle', 'l1', 'r1', 'l2', 'r2',
  'create', 'options', 'l3', 'r3', 'up', 'down', 'left', 'right', 'ps', 'touchpad',
]
// Orden de un mando de PlayStation cuando el navegador no lo traduce (Firefox).
const SONY = [
  'square', 'cross', 'circle', 'triangle', 'l1', 'r1', 'l2', 'r2',
  'create', 'options', 'l3', 'r3', 'ps', 'touchpad',
]

const isSony = ({ id }) => /054c|dualsense|dualshock/i.test(id)
const isRaw = (pad) => pad.mapping !== 'standard' && isSony(pad)

export function padName({ id }) {
  if (/dualsense|0ce6|0df2/i.test(id)) return 'DualSense'
  if (/dualshock|05c4|09cc/i.test(id)) return 'DualShock 4'
  return /054c/i.test(id) ? 'Mando de PlayStation' : 'Mando'
}

// Ignora el temblor del centro y reparte el resto del recorrido.
function stick(x = 0, y = 0) {
  const length = Math.hypot(x, y)
  if (length < DEAD_ZONE) return { x: 0, y: 0 }
  const scale = Math.min((length - DEAD_ZONE) / (1 - DEAD_ZONE), 1) / length
  return { x: x * scale, y: y * scale }
}

/** Estado de un mando con nombres de PlayStation, sea cual sea el navegador. */
export function readPad(pad) {
  const raw = isRaw(pad)
  const buttons = Object.fromEntries(STANDARD.map((name) => [name, false]))
  const names = raw ? SONY : STANDARD
  names.forEach((name, i) => {
    const button = pad.buttons[i]
    buttons[name] = Boolean(button && (button.pressed || button.value > 0.4))
  })
  const [lx, ly, rx, ry] = raw ? [0, 1, 2, 5].map((i) => pad.axes[i]) : pad.axes
  if (raw && Math.abs(pad.axes[9] ?? 2) <= 1.01) {
    // La cruceta llega como un eje: 8 posiciones desde arriba, en el sentido del reloj.
    const turn = Math.round((pad.axes[9] + 1) * 3.5)
    buttons.up = [7, 0, 1].includes(turn)
    buttons.right = [1, 2, 3].includes(turn)
    buttons.down = [3, 4, 5].includes(turn)
    buttons.left = [5, 6, 7].includes(turn)
  }
  return { left: stick(lx, ly), right: stick(rx, ry), buttons }
}

export const listPads = () =>
  [...(globalThis.navigator?.getGamepads?.() ?? [])].filter((pad) => pad?.connected)

function readOwner() {
  try {
    return localStorage.getItem(KEY) === '0' ? 0 : 1
  } catch {
    return 1
  }
}

let owner = readOwner()

/** Jugador (0 o 1) que usa el primer mando en el modo de dos. */
export const getPadOwner = () => owner

export function setPadOwner(player) {
  owner = player
  try {
    localStorage.setItem(KEY, String(player))
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la pestaña.
  }
}

/**
 * Jugador al que le toca el mando número `order`. Jugando solo, todos son suyos; con más
 * de dos, los primeros son para el 3 y el 4, que no tienen teclas.
 */
export const ownerOf = (order, players) => {
  if (players === 1) return 0
  return ((players > 2 ? 2 : owner) + order) % players
}

/** Mandos que maneja un jugador. */
export const inputsOf = (player, players) =>
  listPads().filter((_, order) => ownerOf(order, players) === player)

export function vibrate(pad, strength, duration) {
  // No todos los navegadores dejan vibrar el mando por Bluetooth.
  pad.vibrationActuator?.playEffect?.('dual-rumble', {
    duration, strongMagnitude: strength, weakMagnitude: strength * 0.7,
  })?.catch(() => {})
}
