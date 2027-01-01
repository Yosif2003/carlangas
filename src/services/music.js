import { createVolume, getAudio } from './audio.js'
import { bass, createMixer, DRUMS, pad, pluck, sing } from './instruments.js'
import { TRACKS } from './tracks.js'

const AHEAD = 0.3 // segundos de música programados por adelantado
const FADE = 0.5
const DUCKED = 0.4 // volumen relativo en pausa

const volume = createVolume('carlangas:music', 50)

let wanted = null
let current = null // { id, output, mixer, step, next }
let master
let ducked = false

/** Duración de un paso (semicorchea), en segundos. */
export const stepLength = (id) => 60 / TRACKS[id].bpm / 4

const FORCE = { X: 1, x: 0.75, o: 0.4 }
// Redoble que cierra cada parte.
const FILL = { tom: '........x.xxxxxx', snare: '........x...x.XX', kick: 'X.......x.......' }
/** Compases que dura un tema antes de volver a empezar. */
export const BARS = 32

// Cómo crece el tema: entrada, a, b, respiro y a otra vez con todo.
function sectionOf(bar) {
  if (bar < 4) return { part: 'a', from: 0, bars: 4, drums: 0.5 }
  if (bar < 12) return { part: 'a', from: 4, bars: 8, drums: 1, melody: true }
  if (bar < 20) return { part: 'b', from: 12, bars: 8, drums: 1, melody: true, harmony: true }
  if (bar < 24) return { part: 'b', from: 20, bars: 4, drums: 0 }
  return { part: 'a', from: 24, bars: 8, drums: 1, melody: true, harmony: true, full: true }
}

// Lleva el bajo a su registro, del la grave a la quinta siguiente.
const deep = (note) => {
  while (note > 45) note -= 12
  return note < 33 ? note + 12 : note
}

/** Programa un paso del tema. Se exporta para poder comprobar cómo suena sin altavoces. */
export function scheduleStep(mixer, id, step, time) {
  const track = TRACKS[id]
  const length = stepLength(id)
  const position = step % 16
  const bar = Math.floor(step / 16) % BARS
  const { part, from, bars, drums, melody, harmony, full } = sectionOf(bar)
  const { chords, lead } = track[part]
  const chord = chords[bar % 4]
  const last = bar === from + bars - 1

  if (position === 0) {
    // En el respiro el colchón se queda casi solo: suena más.
    const level = drums ? 0.022 : 0.034
    pad(mixer, { notes: chord.slice(1), time, length: length * 16, level, bright: full ? 1700 : 1200 })
    if (bar === from && drums === 1) DRUMS.crash(mixer, time, 1)
  }
  const index = track.arp[position]
  if (index !== '.') {
    pluck(mixer, { note: chord[index] + 12, time, level: melody ? 0.075 : 0.1, pan: position % 4 < 2 ? -0.4 : 0.4 })
  }
  if (FORCE[track.bass[position]] && (drums || position === 0)) {
    bass(mixer, { note: deep(chord[0]), time, length: length * 1.7, level: FORCE[track.bass[position]] * 0.3 })
  }

  if (melody && position % 2 === 0) {
    const line = lead[bar % 4]
    const at = position / 2
    if (line[at]) {
      // La nota dura hasta la siguiente, como mucho media nota.
      let held = 1
      while (held < 4 && at + held < 8 && !line[at + held]) held += 1
      const options = { note: line[at], time, length: held * length * 1.8, pan: 0 }
      sing(mixer, track.voice, { ...options, level: 0.1 })
      if (full) sing(mixer, track.second, { ...options, note: line[at] - 12, level: 0.045, pan: 0.45 })
    }
  }
  // Segunda voz: notas largas del acorde, por encima.
  if (harmony && position % 8 === 0) {
    const note = chord[position ? 2 : 3] + (chord[3] < 64 ? 12 : 0)
    sing(mixer, track.second, { note, time, length: length * 7, level: 0.04, pan: -0.45 })
  }

  // En el respiro solo quedan los parches, que van creciendo.
  const pattern = last && drums ? { ...track.drums, ...FILL } : track.drums
  for (const [name, steps] of Object.entries(pattern)) {
    const force = FORCE[steps[position]]
    if (!force) continue
    if (drums) DRUMS[name](mixer, time, drums === 1 || name !== 'snare' ? force * (0.5 + drums / 2) : 0, step)
    else if (name === 'tom' || name === 'shaker') DRUMS[name](mixer, time, force * (0.4 + (bar - from) * 0.15), step)
  }
}

const level = () => (volume.get() / 100) * (ducked ? DUCKED : 1)

function applyLevel() {
  master?.gain.setTargetAtTime(level(), master.context.currentTime, 0.1)
}

function tick() {
  const audio = getAudio()
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime
  if (!master) {
    master = audio.createGain()
    master.gain.value = level()
    const limiter = audio.createDynamicsCompressor()
    limiter.threshold.value = -14
    limiter.ratio.value = 5
    master.connect(limiter).connect(audio.destination)
  }
  if (current?.id !== wanted) {
    if (current) {
      const { output } = current
      output.gain.setTargetAtTime(0, now, FADE / 3)
      setTimeout(() => output.disconnect(), FADE * 2000)
    }
    const output = audio.createGain()
    output.connect(master)
    // El eco cae en la corchea con puntillo.
    current = { id: wanted, output, mixer: createMixer(output, stepLength(wanted) * 3), step: 0, next: now + 0.1 }
    // La pelea final no espera: entra con todo.
    if (TRACKS[wanted].urgent) current.step = 4 * 16
  }
  // Tras un parón se sigue desde ahora, sin amontonar notas atrasadas.
  current.next = Math.max(current.next, now)
  while (current.next < now + AHEAD) {
    scheduleStep(current.mixer, current.id, current.step, current.next)
    current.step += 1
    current.next += stepLength(current.id)
  }
}

let timer

/** Cambia al tema indicado. Empieza a sonar en cuanto el navegador lo permite. */
export function playMusic(id) {
  wanted = id
  timer ??= setInterval(tick, 60)
}

/** Baja la música mientras el juego está en pausa. */
export function duckMusic(value) {
  ducked = value
  applyLevel()
}

export const getMusicVolume = volume.get

export function setMusicVolume(value) {
  volume.set(value)
  applyLevel()
}
