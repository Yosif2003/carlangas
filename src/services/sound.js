// Efectos generados con Web Audio, sin archivos de audio.
import { createVolume, getAudio } from './audio.js'

const volume = createVolume('carlangas:volume', 60)

export const getVolume = volume.get
export const setVolume = volume.set

function beep(from, to, duration) {
  const context = getAudio()
  if (!context || volume.get() === 0) return
  context.resume()
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'square'
  oscillator.frequency.setValueAtTime(from, now)
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration)
  gain.gain.setValueAtTime((volume.get() / 100) * 0.12, now)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
  oscillator.connect(gain).connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + duration)
}

export const playMove = () => beep(330, 390, 0.06)
export const playSelect = () => beep(390, 880, 0.16)
export const playBack = () => beep(440, 220, 0.12)

const GAME_SOUNDS = {
  jump: [260, 520, 0.12],
  climb: [180, 360, 0.2],
  land: [140, 70, 0.08],
  fall: [400, 80, 0.4],
  checkpoint: [520, 1040, 0.25],
  slash: [900, 180, 0.1],
  spin: [500, 760, 0.16],
  toss: [420, 900, 0.2],
  fan: [360, 980, 0.34],
  reverse: [620, 300, 0.22],
  swap: [340, 680, 0.3],
  inspect: [1200, 1500, 0.3],
  backslash: [760, 160, 0.1],
  stab: [300, 1100, 0.09],
  win: [390, 1560, 0.6],
  hit: [240, 70, 0.11],
  kill: [340, 45, 0.35],
  hurt: [200, 85, 0.2],
  down: [480, 60, 0.55],
  growl: [85, 150, 0.22],
  coin: [988, 1319, 0.11],
  heart: [520, 1040, 0.2],
  shot: [1500, 260, 0.13],
  ball: [170, 60, 0.18],
  ride: [70, 320, 0.45],
  park: [300, 70, 0.35],
  empty: [160, 60, 0.5],
  leap: [180, 620, 0.35],
  roar: [110, 75, 0.7],
  beaten: [660, 110, 1],
}

// «¡Siuuu!»: una voz que va de la i a la u moviendo sus dos resonancias, con la grada detrás.
function shout() {
  const context = getAudio()
  if (!context || volume.get() === 0) return
  const now = context.currentTime
  const end = now + 1.25
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime((volume.get() / 100) * 0.75, now + 0.06)
  gain.gain.setValueAtTime((volume.get() / 100) * 0.75, now + 0.75)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  gain.connect(context.destination)
  const voices = [-14, 0, 13].map((detune) => {
    const voice = context.createOscillator()
    voice.type = 'sawtooth'
    voice.detune.value = detune
    voice.frequency.setValueAtTime(190, now)
    voice.frequency.linearRampToValueAtTime(265, now + 0.3)
    voice.frequency.linearRampToValueAtTime(175, end)
    return voice
  })
  for (const [from, to, width, level] of [[300, 340, 5, 0.8], [2300, 760, 7, 0.6]]) {
    const formant = context.createBiquadFilter()
    const amount = context.createGain()
    formant.type = 'bandpass'
    formant.Q.value = width
    formant.frequency.setValueAtTime(from, now + 0.14)
    formant.frequency.exponentialRampToValueAtTime(to, now + 0.42)
    amount.gain.value = level
    for (const voice of voices) voice.connect(formant)
    formant.connect(amount).connect(gain)
  }
  for (const voice of voices) {
    voice.start(now)
    voice.stop(end)
  }
}

// Un truco nuevo sin sonido propio suena como el giro.
export const playGameSound = (name) => (name === 'siu' ? shout() : beep(...(GAME_SOUNDS[name] ?? GAME_SOUNDS.spin)))
