const SAMPLE = 60 // fotogramas por medida
const SLOW = 20 // ms: por encima se baja de 50 fotogramas por segundo
const LOWEST = 0.7

/**
 * Ajusta la resolución a lo que aguanta el equipo: la baja mientras eso haga el
 * juego más fluido. Devuelve una función a la que pasarle los ms de cada fotograma.
 */
export function createResolution(ratio, apply) {
  let frames = 0
  let total = 0
  let before = null // medida y resolución anteriores a la última bajada
  let settled = false
  apply(ratio)

  return (elapsed) => {
    if (settled || elapsed <= 0 || elapsed > 250) return
    total += elapsed
    frames += 1
    if (frames < SAMPLE) return
    const mean = total / frames
    frames = total = 0
    if (before && mean > before.mean * 0.95) {
      // No ha servido: el límite no es la gráfica, así que se recupera la nitidez.
      ratio = before.ratio
      apply(ratio)
      settled = true
      return
    }
    before = null
    if (mean < SLOW || ratio <= LOWEST) return
    before = { mean, ratio }
    ratio = Math.max(ratio * 0.85, LOWEST)
    apply(ratio)
  }
}
