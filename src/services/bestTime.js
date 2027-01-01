// La marca del primer nivel conserva la clave de cuando solo había uno.
const keyOf = (levelId) => (levelId === 'cumbres' ? 'carlangas:best' : `carlangas:best:${levelId}`)

export function getBestTime(levelId) {
  try {
    return Number(localStorage.getItem(keyOf(levelId))) || null
  } catch {
    return null
  }
}

/** Guarda el tiempo si mejora la marca del nivel. Devuelve true si es un récord. */
export function saveTime(levelId, seconds) {
  const best = getBestTime(levelId)
  if (best !== null && best <= seconds) return false
  try {
    localStorage.setItem(keyOf(levelId), String(seconds))
  } catch {
    // Sin almacenamiento no se conserva la marca.
  }
  return true
}

export function formatTime(seconds) {
  const hundredths = Math.floor(seconds * 100)
  const minutes = Math.floor(hundredths / 6000)
  return `${minutes}:${((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')}`
}
