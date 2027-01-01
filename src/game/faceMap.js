// Medidas de la cabeza, en metros desde su centro.
export const SKULL = { x: 0.076, y: 0.108, z: 0.094 }
export const EYE = { x: 0.03, y: 0.016 }
/** Zona de la cabeza que cubre la textura de la cara. */
export const FACE = { width: 0.16, bottom: -0.118, top: 0.082 }

// Altura de cada rasgo en la cabeza, de arriba abajo.
const ROWS = { hairline: 0.064, eyes: EYE.y, nose: -0.024, mouth: -0.049, chin: -0.104 }

/** Media anchura de la cabeza a una altura. */
export function halfWidth(y, jaw) {
  const ny = Math.min(Math.max(y / SKULL.y, -1), 1)
  return SKULL.x * Math.sqrt(1 - ny * ny) * (1 - jaw * Math.max(-ny, 0) ** 1.4)
}

// Curva suave que pasa por los puntos [[y, valor], …], con y descendente.
function curve(knots) {
  const slope = (i) => {
    const [a, b] = [knots[Math.max(i - 1, 0)], knots[Math.min(i + 1, knots.length - 1)]]
    return (b[1] - a[1]) / (b[0] - a[0])
  }
  return (y) => {
    const i = Math.min(Math.max(knots.findIndex(([at]) => at < y) - 1, 0), knots.length - 2)
    const index = y < knots.at(-1)[0] ? knots.length - 2 : i
    const [[y0, v0], [y1, v1]] = [knots[index], knots[index + 1]]
    const size = y1 - y0
    const t = (y - y0) / size
    // Fuera de los extremos sigue recto.
    if (t < 0) return v0 + slope(index) * (y - y0)
    if (t > 1) return v1 + slope(index + 1) * (y - y1)
    return v0 * (1 + 2 * t) * (1 - t) ** 2 + slope(index) * size * t * (1 - t) ** 2
      + v1 * t * t * (3 - 2 * t) + slope(index + 1) * size * t * t * (t - 1)
  }
}

/**
 * Empareja la cabeza con una foto de frente. points lleva los rasgos en píxeles y, en
 * width, cuánto hay del centro a cada borde de la cara. Devuelve place(x, y): el punto de
 * la foto que va en ese sitio de la cabeza, y a qué parte del borde queda (side, de -1 a 1).
 */
export function createFaceMap({ eyes: [left, right], width, ...points }, jaw) {
  const distance = Math.hypot(right[0] - left[0], right[1] - left[1])
  const axis = [(right[0] - left[0]) / distance, (right[1] - left[1]) / distance]
  const centers = { ...points, eyes: [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2] }
  const names = Object.keys(ROWS)
  const centerX = curve(names.map((name) => [ROWS[name], centers[name][0]]))
  const centerY = curve(names.map((name) => [ROWS[name], centers[name][1]]))
  const edges = [0, 1].map((i) => curve([
    [ROWS.hairline, width.eyes[i] * 0.86], ...['eyes', 'mouth', 'chin'].map((name) => [ROWS[name], width[name][i]]),
  ]))
  // Reparte el ancho para que los ojos caigan en su sitio.
  const at = EYE.x / halfWidth(EYE.y, jaw)
  const spread = width.eyes.map((edge) => (distance / 2 / edge - at * at) / (at - at * at))

  return (x, y) => {
    const side = -x / Math.max(halfWidth(y, jaw), 0.001)
    const i = side < 0 ? 0 : 1
    const away = Math.min(Math.abs(side), 1)
    const offset = Math.sign(side) * edges[i](y) * (spread[i] * away + (1 - spread[i]) * away * away)
    return { u: centerX(y) + axis[0] * offset, v: centerY(y) + axis[1] * offset, side }
  }
}
