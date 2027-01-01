// Instrumentos de la música, hechos con osciladores y ruido. Cada uno se apaga solo.
const frequency = (note) => 440 * 2 ** ((note - 69) / 12)

const noises = new WeakMap()
function noiseOf(audio) {
  if (!noises.has(audio)) {
    const buffer = audio.createBuffer(1, audio.sampleRate * 1.5, audio.sampleRate)
    buffer.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1 })
    noises.set(audio, buffer)
  }
  return noises.get(audio)
}

/**
 * Mesa de mezclas de un tema: todo sale por `output`, y cada instrumento manda la parte
 * que quiera a la sala (reverberación) y al eco.
 */
export function createMixer(output, echoTime) {
  const audio = output.context
  const gainOf = (value) => {
    const gain = audio.createGain()
    gain.gain.value = value
    return gain
  }
  // Sala: ruido que se apaga, distinto en cada oído.
  const length = Math.floor(audio.sampleRate * 1.9)
  const impulse = audio.createBuffer(2, length, audio.sampleRate)
  for (const channel of [0, 1]) {
    let soft = 0
    impulse.getChannelData(channel).forEach((_, i, data) => {
      soft += (Math.random() * 2 - 1 - soft) * 0.45
      data[i] = soft * (1 - i / length) ** 3.2
    })
  }
  const room = audio.createConvolver()
  room.buffer = impulse
  room.connect(gainOf(0.9)).connect(output)

  const echo = audio.createDelay(1)
  echo.delayTime.value = echoTime
  const damp = audio.createBiquadFilter()
  damp.type = 'lowpass'
  damp.frequency.value = 2400
  const again = gainOf(0.36)
  echo.connect(damp).connect(again).connect(echo)
  damp.connect(output)
  damp.connect(room)

  return { audio, output, room, echo, gainOf }
}

// Salida de una nota: volumen, posición entre los altavoces y cuánto va a la sala y al eco.
function channel({ audio, output, room, echo, gainOf }, { pan = 0, wet = 0, repeat = 0 }) {
  const gain = audio.createGain()
  gain.gain.value = 0
  let last = gain
  if (pan) {
    last = audio.createStereoPanner()
    last.pan.value = pan
    gain.connect(last)
  }
  last.connect(output)
  if (wet) last.connect(gainOf(wet)).connect(room)
  if (repeat) last.connect(gainOf(repeat)).connect(echo)
  return gain
}

function oscillate(audio, target, { type, note, time, until, detune = 0, level = 1 }) {
  const oscillator = audio.createOscillator()
  oscillator.type = type
  oscillator.frequency.value = frequency(note)
  oscillator.detune.value = detune
  if (level === 1) oscillator.connect(target)
  else {
    const gain = audio.createGain()
    gain.gain.value = level
    oscillator.connect(gain).connect(target)
  }
  oscillator.start(time)
  oscillator.stop(until)
  return oscillator
}

function lowpass(audio, target, cutoff, q = 0.7) {
  const filter = audio.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = cutoff
  filter.Q.value = q
  filter.connect(target)
  return filter
}

// Sube en `attack`, se mantiene y se apaga en `release`.
function envelope(gain, { time, length, level, attack, release }) {
  gain.gain.setValueAtTime(0, time)
  gain.gain.linearRampToValueAtTime(level, time + attack)
  gain.gain.setTargetAtTime(level * 0.7, time + attack, length / 2)
  gain.gain.setTargetAtTime(0, time + Math.max(length, attack), release / 4)
  return time + Math.max(length, attack) + release * 1.6
}

// Vibrato que entra cuando la nota ya lleva un rato.
function vibrato(audio, oscillators, time, until, depth) {
  const wobble = audio.createOscillator()
  const amount = audio.createGain()
  wobble.frequency.value = 5.4
  amount.gain.setValueAtTime(0, time)
  amount.gain.linearRampToValueAtTime(depth, time + 0.35)
  wobble.connect(amount)
  for (const { detune } of oscillators) amount.connect(detune)
  wobble.start(time)
  wobble.stop(until)
}

/** Colchón de acordes: dos sierras desafinadas por nota, abiertas en estéreo. */
export function pad(mixer, { notes, time, length, level, bright }) {
  const { audio } = mixer
  for (const side of [-1, 1]) {
    const gain = channel(mixer, { pan: side * 0.65, wet: 0.5 })
    const until = envelope(gain, { time, length, level, attack: length * 0.3, release: length * 0.4 })
    const filter = lowpass(audio, gain, bright * 0.55)
    filter.frequency.setValueAtTime(bright * 0.55, time)
    filter.frequency.linearRampToValueAtTime(bright, time + length * 0.5)
    filter.frequency.linearRampToValueAtTime(bright * 0.6, time + length)
    for (const note of notes) oscillate(audio, filter, { type: 'sawtooth', note, time, until, detune: side * 8 })
  }
}

/** Bajo: una sierra que se cierra rápido sobre una onda grave y limpia. */
export function bass(mixer, { note, time, length, level }) {
  const { audio } = mixer
  const gain = channel(mixer, {})
  const until = envelope(gain, { time, length, level, attack: 0.008, release: 0.09 })
  const filter = lowpass(audio, gain, 900, 2)
  filter.frequency.setValueAtTime(1100, time)
  filter.frequency.exponentialRampToValueAtTime(220, time + Math.min(length, 0.25))
  oscillate(audio, filter, { type: 'sawtooth', note, time, until, level: 0.5 })
  oscillate(audio, gain, { type: 'sine', note, time, until })
}

/** Cuerda pulsada. */
export function pluck(mixer, { note, time, level, pan = 0 }) {
  const { audio } = mixer
  const gain = channel(mixer, { pan, wet: 0.22, repeat: 0.3 })
  gain.gain.setValueAtTime(level, time)
  gain.gain.exponentialRampToValueAtTime(0.0004, time + 0.5)
  const filter = lowpass(audio, gain, 3600, 1.5)
  filter.frequency.setValueAtTime(4200, time)
  filter.frequency.exponentialRampToValueAtTime(500, time + 0.35)
  oscillate(audio, filter, { type: 'triangle', note, time, until: time + 0.52 })
  oscillate(audio, filter, { type: 'sawtooth', note, time, until: time + 0.52, detune: 5, level: 0.3 })
}

const VOICES = {
  flute(mixer, { note, time, length, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.45, repeat: 0.25 })
    const until = envelope(gain, { time, length, level: level * 1.5, attack: 0.045, release: 0.2 })
    const tones = [['sine', 0, 1], ['triangle', 0, 0.45], ['sine', 12, 0.16]]
      .map(([type, up, part]) => oscillate(audio, gain, { type, note: note + up, time, until, level: part * 0.999 }))
    vibrato(audio, tones, time, until, 14)
    // Soplo.
    hit(mixer, { time, length: Math.min(length, 0.2), level: level * 0.12, type: 'bandpass', cutoff: frequency(note) * 2, pan })
  },
  horn(mixer, { note, time, length, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.5 })
    const until = envelope(gain, { time, length, level, attack: 0.06, release: 0.22 })
    const filter = lowpass(audio, gain, 500, 1.2)
    filter.frequency.setValueAtTime(420, time)
    filter.frequency.linearRampToValueAtTime(1900, time + 0.12)
    filter.frequency.setTargetAtTime(1100, time + 0.12, length / 2)
    const tones = [-6, 6].map((detune) => oscillate(audio, filter, { type: 'sawtooth', note: note - 12, time, until, detune, level: 0.6 }))
    tones.push(oscillate(audio, filter, { type: 'square', note, time, until, level: 0.3 }))
    vibrato(audio, tones, time, until, 9)
  },
  synth(mixer, { note, time, length, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.25, repeat: 0.4 })
    const until = envelope(gain, { time, length, level: level * 0.8, attack: 0.012, release: 0.14 })
    const filter = lowpass(audio, gain, 3200, 3)
    filter.frequency.setValueAtTime(5200, time)
    filter.frequency.exponentialRampToValueAtTime(1700, time + 0.3)
    const tones = [['sawtooth', -9], ['sawtooth', 9], ['square', 0]]
      .map(([type, detune]) => oscillate(audio, filter, { type, note, time, until, detune, level: 0.45 }))
    vibrato(audio, tones, time, until, 16)
  },
  // Chirimía: pulso nasal con mucho vibrato.
  reed(mixer, { note, time, length, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.4, repeat: 0.3 })
    const until = envelope(gain, { time, length, level: level * 1.2, attack: 0.025, release: 0.12 })
    const nose = audio.createBiquadFilter()
    nose.type = 'peaking'
    nose.frequency.value = 1500
    nose.gain.value = 9
    nose.connect(lowpass(audio, gain, 3800))
    const tones = [['square', 0, 0.5], ['sawtooth', 4, 0.35]]
      .map(([type, detune, part]) => oscillate(audio, nose, { type, note, time, until, detune, level: part }))
    vibrato(audio, tones, time, until, 26)
  },
  // Campana: un oscilador que hace vibrar a otro.
  bells(mixer, { note, time, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.6, repeat: 0.45 })
    const until = time + 1.7
    gain.gain.setValueAtTime(level * 1.5, time)
    gain.gain.exponentialRampToValueAtTime(0.0004, until)
    const carrier = oscillate(audio, gain, { type: 'sine', note, time, until })
    const modulator = audio.createOscillator()
    const depth = audio.createGain()
    modulator.frequency.value = frequency(note) * 3.5
    depth.gain.setValueAtTime(frequency(note) * 2.2, time)
    depth.gain.exponentialRampToValueAtTime(1, time + 0.6)
    modulator.connect(depth).connect(carrier.frequency)
    modulator.start(time)
    modulator.stop(until)
  },
  // Coro cantando «ah»: sierras a través de las resonancias de la voz.
  choir(mixer, { note, time, length, level, pan }) {
    const { audio } = mixer
    const gain = channel(mixer, { pan, wet: 0.6 })
    const until = envelope(gain, { time, length: length * 1.1, level: level * 2.6, attack: 0.07, release: 0.3 })
    const mouth = audio.createGain()
    for (const [tone, width, part] of [[720, 6, 1], [1150, 8, 0.6], [2700, 9, 0.25]]) {
      const formant = audio.createBiquadFilter()
      formant.type = 'bandpass'
      formant.frequency.value = tone
      formant.Q.value = width
      const amount = audio.createGain()
      amount.gain.value = part
      mouth.connect(formant).connect(amount).connect(gain)
    }
    const tones = [[0, -11], [0, 10], [-12, 3]]
      .map(([up, detune]) => oscillate(audio, mouth, { type: 'sawtooth', note: note + up, time, until, detune, level: 0.6 }))
    vibrato(audio, tones, time, until, 18)
  },
  pluck(mixer, options) {
    pluck(mixer, options)
  },
}

/** Nota de la melodía con el instrumento que se pida. */
export const sing = (mixer, voice, options) => VOICES[voice](mixer, options)

// Golpe de ruido filtrado.
function hit(mixer, { time, length, level, type, cutoff, pan = 0, wet = 0, q = 0.8 }) {
  const { audio } = mixer
  const gain = channel(mixer, { pan, wet })
  const source = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  source.buffer = noiseOf(audio)
  source.loop = true
  filter.type = type
  filter.frequency.value = cutoff
  filter.Q.value = q
  gain.gain.setValueAtTime(Math.max(level, 0.001), time)
  gain.gain.exponentialRampToValueAtTime(0.0004, time + length)
  source.connect(filter).connect(gain)
  source.start(time, Math.random())
  source.stop(time + length)
}

// Parche: un tono que cae.
function skin(mixer, { time, from, to, length, level, pan = 0, wet = 0 }) {
  const { audio } = mixer
  const gain = channel(mixer, { pan, wet })
  const oscillator = audio.createOscillator()
  oscillator.frequency.setValueAtTime(from, time)
  oscillator.frequency.exponentialRampToValueAtTime(to, time + length * 0.55)
  gain.gain.setValueAtTime(level, time)
  gain.gain.exponentialRampToValueAtTime(0.0008, time + length)
  oscillator.connect(gain)
  oscillator.start(time)
  oscillator.stop(time + length)
}

/** Piezas de la batería: (mesa, instante, fuerza de 0 a 1, paso). */
export const DRUMS = {
  kick(mixer, time, force) {
    skin(mixer, { time, from: 155, to: 46, length: 0.26, level: force * 0.62 })
    hit(mixer, { time, length: 0.018, level: force * 0.2, type: 'highpass', cutoff: 2200 })
  },
  snare(mixer, time, force) {
    skin(mixer, { time, from: 235, to: 165, length: 0.12, level: force * 0.2, wet: 0.2 })
    hit(mixer, { time, length: 0.19, level: force * 0.24, type: 'bandpass', cutoff: 2400, wet: 0.3, q: 0.5 })
  },
  clap(mixer, time, force) {
    for (const [late, part] of [[0, 0.5], [0.011, 0.6], [0.024, 1]]) {
      hit(mixer, { time: time + late, length: 0.05 + part * 0.1, level: force * part * 0.34, type: 'bandpass', cutoff: 1500, wet: 0.35, q: 1.2 })
    }
  },
  tom(mixer, time, force, step) {
    const high = step % 4 < 2
    skin(mixer, { time, from: high ? 168 : 122, to: high ? 92 : 66, length: 0.34, level: force * 0.4, pan: high ? -0.35 : 0.35, wet: 0.3 })
  },
  rim(mixer, time, force) {
    hit(mixer, { time, length: 0.03, level: force * 0.2, type: 'bandpass', cutoff: 2100, pan: 0.3, wet: 0.25, q: 5 })
  },
  hat(mixer, time, force, step) {
    hit(mixer, { time, length: step % 16 === 14 ? 0.2 : 0.05, level: force * 0.075, type: 'highpass', cutoff: 7600, pan: 0.25 })
  },
  shaker(mixer, time, force) {
    hit(mixer, { time, length: 0.07, level: force * 0.06, type: 'bandpass', cutoff: 6200, pan: -0.35 })
  },
  crash(mixer, time, force) {
    hit(mixer, { time, length: 1.5, level: force * 0.13, type: 'highpass', cutoff: 4300, pan: -0.15, wet: 0.3 })
  },
}
