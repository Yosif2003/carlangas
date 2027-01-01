// Lo que el móvil le cuenta al juego. Todo es acumulado (cuánto se ha girado y
// cuántas veces se ha pulsado cada botón), así no se pierde nada aunque varios
// mensajes lleguen juntos.
export const PHONE_ACTIONS = ['jump', 'attack', 'trick', 'pause', 'ride']

/** input: { x, y, lookX, lookY, held: saltar mantenido, counts: { jump, attack… } } */
export const encodeInput = ({ x, y, lookX, lookY, held, counts }) => [
  Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(lookX), Math.round(lookY),
  held ? 1 : 0, ...PHONE_ACTIONS.map((action) => counts[action]),
]

const clamp = (value) => Math.min(Math.max(value, -1), 1)

/** Deshace encodeInput. Devuelve null si lo recibido no es válido. */
export function decodeInput(data) {
  if (!Array.isArray(data) || data.length !== 5 + PHONE_ACTIONS.length || !data.every(Number.isFinite)) return null
  const [x, y, lookX, lookY, held, ...counts] = data
  return {
    x: clamp(x), y: clamp(y), lookX, lookY, held: held === 1,
    counts: Object.fromEntries(PHONE_ACTIONS.map((action, i) => [action, counts[i]])),
  }
}

/** Convierte los acumulados en lo que ha cambiado desde la última lectura. */
export function createPhoneReader() {
  let before = null
  return {
    /** Olvida lo anterior: lo que ya estuviera pulsado no cuenta como nuevo. */
    skip(input) {
      before = input
    },
    read(input) {
      if (!input) {
        before = null
        return null
      }
      // Al volver a emparejarse, el móvil empieza a contar desde cero.
      const last = before && before.session === input.session ? before : input
      before = input
      return {
        x: input.x,
        y: input.y,
        lookX: input.lookX - last.lookX,
        lookY: input.lookY - last.lookY,
        held: input.held,
        pressed: PHONE_ACTIONS.filter((action) => input.counts[action] > last.counts[action]),
      }
    },
  }
}
