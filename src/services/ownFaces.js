// Caras hechas con una foto propia. Se guardan solo en este navegador. En una partida en red
// viajan a los móviles de quienes la juegan, y de ahí no se guardan (ver look.js).
const KEY = 'carlangas:own-faces'
export const MOST_FACES = 12
export const NAME_LENGTH = 12
export const HAIR_STYLES = [
  { id: 'short', label: 'Corto' }, { id: 'quiff', label: 'Hacia arriba' }, { id: 'curtains', label: 'Raya en medio' },
  { id: 'curls', label: 'Rizos largos' }, { id: 'ponytail', label: 'Coleta' }, { id: 'braid', label: 'Trenza' }, { id: 'bun', label: 'Moño' },
]

const isPoint = (point) => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)
const isColor = (color) => /^#[0-9a-f]{6}$/i.test(color)

/** ¿Está completa? Lo guardado puede ser de otra versión o estar a medias. */
export const isFace = (face) => Boolean(face) && typeof face.id === 'string' && typeof face.label === 'string'
  && /^data:image\/(jpeg|png|webp);base64,/.test(face.photo) && isColor(face.skin) && isColor(face.hair)
  && HAIR_STYLES.some(({ id }) => id === face.hairStyle)
  && Boolean(face.points?.width) && face.points.eyes?.length === 2
  && [...face.points.eyes, ...['hairline', 'nose', 'mouth', 'chin'].map((name) => face.points[name])].every(isPoint)
  && ['eyes', 'mouth', 'chin'].every((name) => isPoint(face.points.width[name]) && Math.min(...face.points.width[name]) > 0)

export function readOwnFaces() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(saved) ? saved.filter(isFace) : []
  } catch {
    return []
  }
}

/** Devuelve si han cabido. */
export function writeOwnFaces(faces) {
  try {
    localStorage.setItem(KEY, JSON.stringify(faces))
    return true
  } catch {
    return false
  }
}

const along = ([x, y], [dx, dy], distance) => [x + dx * distance, y + dy * distance]
export const middle = ([a, b], [c, d]) => [(a + c) / 2, (b + d) / 2]

/** Dirección de la línea de los ojos, de izquierda a derecha de la foto, y distancia entre ellos. */
export function eyeLine([left, right]) {
  const distance = Math.max(Math.hypot(right[0] - left[0], right[1] - left[1]), 1)
  return { distance, axis: [(right[0] - left[0]) / distance, (right[1] - left[1]) / distance] }
}

/**
 * Rasgos de una cara (ver faces.js) a partir de cuatro: los dos ojos, la boca y la barbilla.
 * El resto sale de las proporciones normales y se puede retocar después.
 */
export function guessPoints({ eyes, mouth, chin }) {
  const sorted = eyes[0][0] <= eyes[1][0] ? eyes : [eyes[1], eyes[0]]
  const { distance } = eyeLine(sorted)
  const center = middle(...sorted)
  const tall = Math.max(Math.hypot(chin[0] - center[0], chin[1] - center[1]), 1)
  const down = [(chin[0] - center[0]) / tall, (chin[1] - center[1]) / tall]
  return {
    eyes: sorted,
    hairline: along(center, down, -tall * 0.62),
    nose: [center[0] + (mouth[0] - center[0]) * 0.68, center[1] + (mouth[1] - center[1]) * 0.68],
    mouth,
    chin,
    width: { eyes: [distance * 0.98, distance * 0.98], mouth: [distance * 0.77, distance * 0.77], chin: [distance * 0.37, distance * 0.37] },
  }
}

/** Trozo cuadrado de la foto con la cabeza entera y algo de aire: { x, y, side }. */
export function headFrame({ eyes, hairline, chin }, width, height) {
  const tall = Math.hypot(chin[0] - hairline[0], chin[1] - hairline[1])
  const side = Math.min(tall * 1.7, width, height)
  const center = middle(middle(...eyes), middle(hairline, chin))
  const inside = (value, room) => Math.min(Math.max(value - side / 2, 0), room - side)
  return { x: inside(center[0], width), y: inside(center[1], height), side }
}

/** Los mismos rasgos después de recortar y cambiar de tamaño la foto. */
export function movePoints({ width, ...points }, { x, y }, scale) {
  const move = ([a, b]) => [(a - x) * scale, (b - y) * scale]
  const moved = Object.entries(points).map(([name, value]) => [name, name === 'eyes' ? value.map(move) : move(value)])
  const wide = Object.entries(width).map(([name, sides]) => [name, sides.map((value) => value * scale)])
  return { ...Object.fromEntries(moved), width: Object.fromEntries(wide) }
}

const middling = (values) => values.sort((a, b) => a - b)[values.length >> 1]

/** Color típico alrededor de un punto. image: { data, width, height }, como ImageData. Fuera de la foto, null. */
export function colorAt({ data, width, height }, [x, y], radius) {
  const channels = [[], [], []]
  const step = Math.max(Math.round(radius / 8), 1)
  for (let row = Math.max(Math.round(y - radius), 0); row <= Math.min(y + radius, height - 1); row += step) {
    for (let column = Math.max(Math.round(x - radius), 0); column <= Math.min(x + radius, width - 1); column += step) {
      for (let c = 0; c < 3; c++) channels[c].push(data[(row * width + column) * 4 + c])
    }
  }
  if (!channels[0].length) return null
  return `#${channels.map((values) => middling(values).toString(16).padStart(2, '0')).join('')}`
}

/**
 * Cuánto hay que aclarar cada canal por la luz que había. Se mide en el blanco de los ojos,
 * que es casi igual en todo el mundo, así que no cambia el tono de piel de nadie.
 */
export function exposure({ data, width, height }, eyes) {
  const { distance, axis } = eyeLine(eyes)
  const seen = []
  for (const eye of eyes) {
    for (let a = -0.2; a <= 0.2; a += 0.01) {
      for (let b = -0.05; b <= 0.05; b += 0.01) {
        const x = Math.round(eye[0] + (axis[0] * a - axis[1] * b) * distance)
        const y = Math.round(eye[1] + (axis[1] * a + axis[0] * b) * distance)
        if (x < 0 || y < 0 || x >= width || y >= height) continue
        const at = (y * width + x) * 4
        seen.push([data[at], data[at + 1], data[at + 2]])
      }
    }
  }
  if (!seen.length) return [1, 1, 1]
  seen.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2])
  const white = seen[Math.floor(seen.length * 0.93)]
  const mean = (white[0] + white[1] + white[2]) / 3
  // El ojo queda a la sombra de la ceja, así que no llega al blanco ni con buena luz. Y del
  // color de la luz se corrige solo una parte.
  return white.map((value) => Math.min(Math.max(156 / (value * 0.4 + mean * 0.6), 1), 1.7))
}

const LIT = 0.9 // el juego vuelve a iluminar la piel: se guarda algo más oscura que en la foto

/** Color de la piel, en la mejilla más clara, y del pelo, encima de la frente. */
export function guessColors(image, { eyes, hairline, mouth }) {
  const { distance, axis } = eyeLine(eyes)
  const center = middle(...eyes)
  const cheek = middle(center, mouth)
  const cheeks = [-1, 1].map((side) => colorAt(image, along(cheek, axis, side * distance * 0.45), distance * 0.14))
  const light = (color) => [1, 3, 5].reduce((sum, at) => sum + parseInt(color.slice(at, at + 2), 16), 0)
  const gain = exposure(image, eyes)
  const lit = (color) => `#${[1, 3, 5].map((at, c) =>
    Math.min(Math.round(parseInt(color.slice(at, at + 2), 16) * gain[c] * LIT), 255).toString(16).padStart(2, '0')).join('')}`
  const skin = lit(cheeks.filter(Boolean).sort((a, b) => light(b) - light(a))[0] ?? '#c98b67')
  const up = [hairline[0] - center[0], hairline[1] - center[1]]
  // Un poco por encima de la frente y más arriba: si el primero aún es piel, vale el segundo.
  const hair = [0.3, 0.5]
    .map((more) => colorAt(image, [hairline[0] + up[0] * more, hairline[1] + up[1] * more], distance * 0.16))
    .filter(Boolean).sort((a, b) => light(a) - light(b))[0] ?? '#2a1b16'
  return { skin, hair }
}
