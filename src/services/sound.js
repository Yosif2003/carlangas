// Efectos generados con Web Audio, sin archivos de audio.
import { createVolume, getAudio } from './audio.js'
import { playGun } from './gunSounds.js'

const volume = createVolume('carlangas:volume', 60)

export const getVolume = volume.get
export const setVolume = volume.set

function beep(from, to, duration, loud = 1) {
  const context = getAudio()
  if (!context || volume.get() === 0 || loud < 0.02) return
  context.resume()
  const now = context.currentTime
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  oscillator.type = 'square'
  oscillator.frequency.setValueAtTime(from, now)
  oscillator.frequency.exponentialRampToValueAtTime(to, now + duration)
  gain.gain.setValueAtTime((volume.get() / 100) * 0.12 * loud, now)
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
  thump: [130, 40, 0.25],
  impact: [150, 32, 0.9],
  beaten: [660, 110, 1],
}

// Resonancias de cada vocal, y de la eme con la boca cerrada: [grave, aguda, volumen].
const VOWELS = { a: [760, 1280, 1], e: [480, 1900, 0.95], i: [300, 2300, 0.9], o: [500, 900, 1], u: [335, 750, 1], m: [260, 1000, 0.45] }
const SYLLABLE = 0.27 // segundos

// Canta unas vocales seguidas y alarga la última, moviendo las dos resonancias de la voz.
function sing(vowels, pitch) {
  const context = getAudio()
  if (!context) return
  const now = context.currentTime
  const level = (volume.get() / 100) * 0.75
  const sounds = [...vowels].map((letter) => VOWELS[letter])
  const last = now + (sounds.length - 1) * SYLLABLE
  const end = last + 0.95
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(level * sounds[0][2], now + 0.06)
  sounds.forEach(([, , force], i) => {
    if (!i) return
    const at = now + i * SYLLABLE
    // Dos vocales iguales seguidas se separan con un golpe de voz.
    if (vowels[i] === vowels[i - 1]) {
      gain.gain.setValueAtTime(level * force, at - 0.07)
      gain.gain.linearRampToValueAtTime(level * 0.08, at - 0.01)
    }
    gain.gain.linearRampToValueAtTime(level * force, at + 0.05)
  })
  gain.gain.setValueAtTime(level * sounds.at(-1)[2], last + 0.45)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)
  gain.connect(context.destination)
  const base = 190 * pitch
  const voices = [-14, 0, 13].map((detune) => {
    const voice = context.createOscillator()
    voice.type = 'sawtooth'
    voice.detune.value = detune
    voice.frequency.setValueAtTime(base, now)
    voice.frequency.linearRampToValueAtTime(base * 1.4, now + (last - now) * 0.6 + 0.15)
    voice.frequency.linearRampToValueAtTime(base * 0.92, end)
    return voice
  })
  for (const [band, width, amount] of [[0, 5, 0.8], [1, 7, 0.6]]) {
    const formant = context.createBiquadFilter()
    const out = context.createGain()
    formant.type = 'bandpass'
    formant.Q.value = width
    formant.frequency.setValueAtTime(sounds[0][band], now)
    for (let i = 1; i < sounds.length; i++) {
      formant.frequency.setValueAtTime(sounds[i - 1][band], now + i * SYLLABLE - 0.1)
      formant.frequency.exponentialRampToValueAtTime(sounds[i][band], now + i * SYLLABLE + 0.1)
    }
    out.gain.value = amount
    for (const voice of voices) voice.connect(formant)
    formant.connect(out).connect(gain)
  }
  for (const voice of voices) {
    voice.start(now)
    voice.stop(end)
  }
}

// Voz en español del propio equipo, si la hay. Es la misma para todos y solo cambia el tono:
// no imita la de nadie. Las voces que necesitan internet no se usan.
const speech = globalThis.speechSynthesis
const RANK = ['es-MX', 'es-US', 'es-419', 'es-ES']
// Las voces no dicen si son de mujer: se reconocen por el nombre que les da cada sistema.
const FEMALE = /sabina|helena|laura|paulina|m[oó]nica|dalia|elvira|marisol|female/i
function spanishVoice(female) {
  const voices = (speech?.getVoices() ?? []).filter(({ lang, localService }) => localService && lang.replace('_', '-').startsWith('es'))
  const rank = ({ lang, name }) => (FEMALE.test(name) === Boolean(female) ? 0 : 10)
    + (RANK.indexOf(lang.replace('_', '-')) + RANK.length + 1) % (RANK.length + 1)
  return voices.sort((a, b) => rank(a) - rank(b))[0]
}
speech?.getVoices() // el navegador las carga la primera vez que se piden

/** El grito de un jefe (ver bosses.js): dicho, o cantado si no hay voz en español. */
export function playShout({ say, says, female, pitch = 1, rate = 1 }) {
  if (volume.get() === 0) return
  const voice = say && spanishVoice(female)
  if (!voice) {
    sing(says, pitch)
    return
  }
  const words = new SpeechSynthesisUtterance(say)
  Object.assign(words, { voice, lang: voice.lang, pitch, rate, volume: volume.get() / 100 })
  speech.cancel()
  speech.speak(words)
}

/** loud: de 0 a 1, según lo lejos que pase. */
export function playGameSound(name, loud = 1) {
  if (playGun(name, (volume.get() / 100) * 0.55 * loud)) return
  // Un truco nuevo sin sonido propio suena como el giro.
  beep(...(GAME_SOUNDS[name] ?? GAME_SOUNDS.spin), loud)
}
