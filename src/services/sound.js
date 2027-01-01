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
}

// Un truco nuevo sin sonido propio suena como el giro.
export const playGameSound = (name) => beep(...(GAME_SOUNDS[name] ?? GAME_SOUNDS.spin))
