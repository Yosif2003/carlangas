import { createVolume, getAudio } from './audio.js'
import { TRACKS } from './tracks.js'

const AHEAD = 0.3 // segundos de música programados por adelantado
const FADE = 0.5
const DUCKED = 0.4 // volumen relativo en pausa

const volume = createVolume('carlangas:music', 50)
const frequency = (note) => 440 * 2 ** ((note - 69) / 12)

let wanted = null
let current = null // { id, output, step, next }
let master
let ducked = false
let noise

/** Duración de un paso (semicorchea), en segundos. */
export const stepLength = (id) => 60 / TRACKS[id].bpm / 4

function tone(output, { type, note, time, length, level, cutoff, attack = 0.01 }) {
  const audio = output.context
  const oscillator = audio.createOscillator()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  oscillator.type = type
  oscillator.frequency.value = frequency(note)
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  gain.gain.setValueAtTime(0, time)
  gain.gain.linearRampToValueAtTime(level, time + attack)
  gain.gain.setTargetAtTime(0, time + attack, length / 3)
  oscillator.connect(filter).connect(gain).connect(output)
  oscillator.start(time)
  oscillator.stop(time + length * 2)
}

function kick(output, time) {
  const oscillator = output.context.createOscillator()
  const gain = output.context.createGain()
  oscillator.frequency.setValueAtTime(130, time)
  oscillator.frequency.exponentialRampToValueAtTime(45, time + 0.12)
  gain.gain.setValueAtTime(0.5, time)
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2)
  oscillator.connect(gain).connect(output)
  oscillator.start(time)
  oscillator.stop(time + 0.21)
}

function hiss(output, time, length, level, cutoff) {
  const audio = output.context
  if (noise?.sampleRate !== audio.sampleRate) {
    noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate)
    noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1 })
  }
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()
  source.buffer = noise
  filter.type = 'highpass'
  filter.frequency.value = cutoff
  gain.gain.setValueAtTime(level, time)
  gain.gain.exponentialRampToValueAtTime(0.0005, time + length)
  source.connect(filter).connect(gain).connect(output)
  source.start(time)
  source.stop(time + length)
}

/** Programa un paso del tema. Se exporta para poder comprobar cómo suena sin altavoces. */
export function scheduleStep(output, id, step, time) {
  const track = TRACKS[id]
  const length = stepLength(id)
  const position = step % 16
  const bar = Math.floor(step / 16)
  const chord = track.chords[bar % track.chords.length]
  // Cada 16 compases: 4 de entrada, 8 con melodía y 4 de respiro sin batería.
  const section = bar % 16
  const drums = section < 12

  if (position === 0) {
    for (const note of chord.slice(1)) {
      tone(output, { type: 'sawtooth', note, time, length: length * 15, level: 0.03, cutoff: 900, attack: 0.25 })
    }
  }
  if (track.arp[position] !== '') {
    tone(output, { type: 'triangle', note: chord[track.arp[position]] + 12, time, length: 0.28, level: 0.11, cutoff: 3500 })
  }
  if (track.bass.includes(position)) {
    tone(output, { type: 'triangle', note: chord[0] - 12, time, length: length * 2, level: 0.26, cutoff: 500 })
  }
  if (section >= 4 && drums && position % 2 === 0) {
    const note = track.lead[bar % track.lead.length][position / 2]
    if (note) tone(output, { type: 'square', note, time, length: 0.35, level: 0.055, cutoff: 2200 })
  }
  if (drums && track.kick.includes(position)) kick(output, time)
  if (drums && track.snare.includes(position)) hiss(output, time, 0.14, 0.14, 1500)
  if (track.hat.includes(position)) hiss(output, time, 0.04, 0.05, 7000)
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
    master.connect(audio.createDynamicsCompressor()).connect(audio.destination)
  }
  if (current?.id !== wanted) {
    if (current) {
      const { output } = current
      output.gain.setTargetAtTime(0, now, FADE / 3)
      setTimeout(() => output.disconnect(), FADE * 2000)
    }
    const output = audio.createGain()
    output.connect(master)
    current = { id: wanted, output, step: 0, next: now + 0.1 }
  }
  // Tras un parón se sigue desde ahora, sin amontonar notas atrasadas.
  current.next = Math.max(current.next, now)
  while (current.next < now + AHEAD) {
    scheduleStep(current.output, current.id, current.step, current.next)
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
