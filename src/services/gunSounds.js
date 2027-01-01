// Disparos y ruidos de cada arma, calculados muestra a muestra: no hay archivos de audio.
// La cuenta no usa el navegador, así que se puede probar sola.
import { getAudio } from './audio.js'

// crack: chasquido; body: el estampido, con su tono y lo que dura; boom: golpe grave, de una
// frecuencia a otra; tail: el eco. after: ruidos mecánicos que vienen detrás.
const SHOTS = {
  desert: { length: 0.9, crack: 0.9, body: [2400, 0.055], boom: [130, 42, 0.13, 1.1], tail: [620, 0.2, 0.32], after: [[0.09, 1500, 0.1]] },
  spas: { length: 1.15, crack: 0.6, body: [1500, 0.1], boom: [98, 30, 0.22, 1.4], tail: [430, 0.27, 0.42], after: [[0.3, 900, 0.3], [0.5, 1300, 0.34]] },
  ak47: { length: 0.5, crack: 1, body: [3200, 0.032], boom: [165, 62, 0.06, 0.8], tail: [900, 0.11, 0.24], after: [[0.05, 2600, 0.13]] },
}
// Ruidos de manejarlas: [segundo, tono, fuerza] de cada golpe de metal.
const HANDLING = {
  'reload-desert': [[0.12, 1100, 0.5], [0.8, 760, 0.8], [1.08, 1500, 0.5], [1.18, 1900, 0.75]],
  'reload-spas': [[0.3, 820, 0.55], [0.34, 1500, 0.35]],
  'shell-spas': [[0.3, 820, 0.55], [0.34, 1500, 0.35]],
  'loaded-spas': [[0.02, 1250, 0.5]],
  'reload-ak47': [[0.3, 950, 0.55], [1.3, 640, 0.9], [1.34, 1200, 0.5], [1.72, 1400, 0.6], [1.84, 1800, 0.85]],
  dry: [[0, 2100, 0.5]],
  draw: [[0.03, 900, 0.3], [0.16, 1700, 0.35]],
  ammo: [[0, 1300, 0.5], [0.07, 1750, 0.45], [0.15, 1050, 0.6]],
}
// Lo que pasa sin ruido propio: el final de la recarga ya suena dentro de ella.
const SILENT = ['loaded-desert', 'loaded-ak47']

// Ruido que se repite igual cada vez.
function createNoise(seed) {
  let state = seed
  return () => {
    state = (state * 16807) % 2147483647
    return (state / 2147483647) * 2 - 1
  }
}
// Filtro que deja pasar lo grave.
function createLow(cut, rate) {
  const near = 1 - Math.exp((-2 * Math.PI * cut) / rate)
  let value = 0
  return (sample) => (value += (sample - value) * near)
}

// Golpe de metal: un chasquido y un par de tonos que se apagan enseguida.
function addClick(out, rate, [at, tone, force], noise) {
  const start = Math.floor(at * rate)
  const low = createLow(tone * 2.2, rate)
  for (let i = 0; i < rate * 0.09 && start + i < out.length; i++) {
    const t = i / rate
    const ring = Math.sin(2 * Math.PI * tone * t) * 0.5 + Math.sin(2 * Math.PI * tone * 2.76 * t) * 0.3
    out[start + i] += force * (low(noise()) * 1.3 * Math.exp(-t / 0.008) + ring * Math.exp(-t / 0.016))
  }
}

/** Muestras de un sonido, entre -1 y 1, o null si no es de un arma. */
export function gunSamples(name, rate) {
  const noise = createNoise(name.length * 7919 + name.charCodeAt(0))
  if (HANDLING[name]) {
    const out = new Float32Array(Math.ceil((HANDLING[name].at(-1)[0] + 0.1) * rate))
    for (const click of HANDLING[name]) addClick(out, rate, click, noise)
    return out.map((sample) => Math.tanh(sample) * 0.6)
  }
  const shot = SHOTS[name]
  if (!shot) return null
  const out = new Float32Array(Math.ceil(shot.length * rate))
  const [cut, hold] = shot.body
  const [from, to, sink, force] = shot.boom
  const [dark, echo, loud] = shot.tail
  const [body, tail, hiss] = [createLow(cut, rate), createLow(dark, rate), createLow(cut, rate)]
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    const raw = noise()
    phase += (2 * Math.PI * (to + (from - to) * Math.exp(-t / (sink * 0.5)))) / rate
    out[i] = shot.crack * (raw - hiss(raw)) * Math.exp(-t / 0.005)
      + 2.4 * body(raw) * Math.exp(-t / hold)
      + force * Math.sin(phase) * Math.exp(-t / sink)
      // El eco llega un poco después, rebotado en las montañas.
      + loud * 3 * tail(raw) * (1 - Math.exp(-t / 0.03)) * Math.exp(-t / echo)
  }
  for (const click of shot.after) addClick(out, rate, click, noise)
  // Satura como un micrófono demasiado cerca y se apaga del todo al final.
  return out.map((sample, i) => Math.tanh(sample * 1.5) * Math.min((out.length - i) / (rate * 0.04), 1))
}

const buffers = new Map()
let output = null

/** Hace sonar un arma. gain: de 0 a 1. Devuelve si ese sonido es de las armas. */
export function playGun(name, gain) {
  if (SILENT.includes(name)) return true
  if (!SHOTS[name] && !HANDLING[name]) return false
  const context = getAudio()
  if (!context || gain < 0.01) return true
  context.resume()
  if (!buffers.has(name)) {
    const samples = gunSamples(name, context.sampleRate)
    const buffer = context.createBuffer(1, samples.length, context.sampleRate)
    buffer.copyToChannel(samples, 0)
    buffers.set(name, buffer)
  }
  if (!output) {
    // Una ráfaga suma muchos disparos a la vez: el compresor evita que chirríe.
    output = context.createDynamicsCompressor()
    output.connect(context.destination)
  }
  const source = context.createBufferSource()
  const volume = context.createGain()
  source.buffer = buffers.get(name)
  // Dos disparos seguidos no suenan idénticos.
  source.playbackRate.value = SHOTS[name] ? 0.96 + Math.random() * 0.08 : 1
  volume.gain.value = gain
  source.connect(volume).connect(output)
  source.start()
  return true
}
