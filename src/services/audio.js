// Salida de audio común a los efectos y la música.
let context

/** Devuelve null hasta que el jugador pulsa algo: antes, el navegador no permite sonido. */
export function getAudio() {
  if (!context) {
    if (!navigator.userActivation?.hasBeenActive) return null
    context = new AudioContext()
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) context.suspend()
      else context.resume()
    })
  }
  return context
}

/** Volumen de 0 a 100 que se recuerda entre partidas. */
export function createVolume(key, initial) {
  let volume = initial
  try {
    const saved = localStorage.getItem(key)
    if (saved !== null && Number(saved) >= 0 && Number(saved) <= 100) volume = Number(saved)
  } catch {
    // Sin almacenamiento se usa el valor inicial.
  }
  return {
    get: () => volume,
    set(value) {
      volume = value
      try {
        localStorage.setItem(key, String(value))
      } catch {
        // Sin almacenamiento, el volumen dura lo que dure la pestaña.
      }
    },
  }
}
