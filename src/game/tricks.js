// Animaciones del cuchillo. t va de 0 a 1.
// left y right: fotogramas clave que se suman a la postura de cada mano.
// knife(t): turn gira el cuchillo sobre el índice, twist lo gira sobre su hoja,
// out lo separa del puño, lift lo lanza hacia arriba y hold lo pasa de la mano
// izquierda (0) a la derecha (1).
const TURN = Math.PI * 2
const clamp = (t) => Math.min(Math.max(t, 0), 1)
export const smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))
const between = (t, from, to) => smooth((t - from) / (to - from))
const arc = (t, from, to) => {
  const k = clamp((t - from) / (to - from))
  return 4 * k * (1 - k)
}

export const TRICKS = {
  // Lo saca de abajo girando. Al empezar cada nivel.
  draw: {
    duration: 0.9,
    left: [{ t: 0, y: -0.3, tilt: -0.5 }, { t: 0.5, x: -0.05, y: 0.08, curl: -0.6 }, { t: 0.75, x: -0.04, y: 0.06 }],
    knife: (t) => ({ turn: between(t, 0.15, 0.85) * TURN * 2, out: arc(t, 0.15, 0.85) * 0.03 }),
  },

  // ---- Trucos
  spin: {
    duration: 0.8,
    left: [{ t: 0.3, x: -0.05, y: 0.06, curl: -0.75 }, { t: 0.7, x: -0.05, y: 0.06, curl: -0.75 }],
    knife: (t) => ({ turn: smooth(t) * TURN * 2, out: Math.sin(Math.PI * t) * 0.04 }),
  },
  toss: {
    duration: 0.95,
    left: [
      { t: 0.1, x: -0.04, y: -0.04 }, { t: 0.25, x: -0.06, y: 0.07, curl: -0.95 },
      { t: 0.75, x: -0.06, y: 0.06, curl: -0.95 }, { t: 0.9, x: -0.03, y: -0.03 },
    ],
    knife: (t) => ({ turn: -clamp((t - 0.14) / 0.72) * TURN * 2, lift: arc(t, 0.14, 0.86) * 0.32 }),
  },
  // Hélice: cuatro vueltas sobre la palma mientras la mano se balancea.
  fan: {
    duration: 1.5,
    left: [
      { t: 0.15, x: -0.07, y: 0.1, roll: -0.6, curl: -1.1 }, { t: 0.38, x: -0.02, y: 0.12, roll: 0.4, curl: -1.1 },
      { t: 0.6, x: -0.1, y: 0.1, roll: -0.7, curl: -1.1 }, { t: 0.82, x: -0.05, y: 0.08, roll: 0.2, curl: -1 },
    ],
    knife: (t) => ({ turn: -between(t, 0.06, 0.94) * TURN * 4, out: between(t, 0, 0.15) * (1 - between(t, 0.85, 1)) * 0.045 }),
  },
  // Lo acerca para mirar la hoja por los dos lados.
  inspect: {
    duration: 2.8,
    left: [
      { t: 0.2, x: -0.14, y: 0.1, z: 0.08, turn: 0.3, roll: -0.2 }, { t: 0.42, x: -0.13, y: 0.12, z: 0.09, turn: 0.1, roll: 0.35 },
      { t: 0.68, x: -0.15, y: 0.1, z: 0.09, turn: 0.5, roll: -0.6 }, { t: 0.82, x: -0.12, y: 0.09, z: 0.07, turn: 0.3, roll: 0 },
    ],
    knife: (t) => ({ twist: Math.sin(between(t, 0.15, 0.85) * TURN) * 1.3 }),
  },
  // Le da la vuelta, clava hacia abajo y lo devuelve a su sitio.
  reverse: {
    duration: 1.5,
    left: [
      { t: 0.15, x: -0.04, y: 0.06, curl: -0.7 }, { t: 0.32, x: -0.06, y: 0.16, tilt: 0.3 },
      { t: 0.5, x: -0.1, y: -0.02, z: -0.06, tilt: -0.5 }, { t: 0.62, x: -0.1, y: 0, z: -0.05, tilt: -0.45 },
      { t: 0.8, x: -0.04, y: 0.07, curl: -0.7 },
    ],
    knife: (t) => ({ turn: -(between(t, 0.05, 0.3) + between(t, 0.66, 0.95)) * Math.PI, out: (arc(t, 0.05, 0.3) + arc(t, 0.66, 0.95)) * 0.03 }),
  },
  // Lo lanza a la mano derecha y vuelve.
  swap: {
    duration: 1.9,
    left: [
      { t: 0.1, x: 0.02, y: -0.03 }, { t: 0.2, x: -0.06, y: 0.07, turn: 0.2, curl: -1 },
      { t: 0.78, x: -0.06, y: 0.05, turn: 0.2, curl: -1 }, { t: 0.9, x: 0, y: -0.02 },
    ],
    right: [
      { t: 0.18, x: -0.05, y: 0.06, roll: 0.75, curl: -0.1 }, { t: 0.36, x: -0.03, y: -0.01, roll: 0.8, curl: 0.85 },
      { t: 0.5, x: -0.05, y: 0.06, roll: 0.5, curl: 0.85 }, { t: 0.62, x: -0.03, y: 0, roll: 0.8, curl: 0.85 },
      { t: 0.72, x: -0.06, y: 0.07, roll: 0.7, curl: -0.1 },
    ],
    knife: (t) => ({
      hold: between(t, 0.14, 0.36) - between(t, 0.64, 0.86),
      lift: (arc(t, 0.14, 0.36) + arc(t, 0.64, 0.86)) * 0.16,
      turn: (between(t, 0.14, 0.36) - between(t, 0.64, 0.86)) * TURN,
    }),
  },

  // ---- Ataques
  slash: {
    duration: 0.46,
    left: [
      { t: 0.24, x: 0.08, y: 0.22, turn: -0.2, roll: -0.5 }, { t: 0.55, x: -0.28, y: 0.02, z: -0.1, turn: 0.5, roll: 0.6 },
      { t: 0.7, x: -0.28, y: -0.02, z: -0.08, turn: 0.5, roll: 0.6 },
    ],
    knife: () => ({}),
  },
  // Revés: de derecha a izquierda.
  backslash: {
    duration: 0.46,
    left: [
      { t: 0.24, x: -0.34, y: 0.1, turn: 0.9, roll: 0.5 }, { t: 0.55, x: 0.1, y: 0.06, z: -0.12, turn: -0.6, roll: -0.3 },
      { t: 0.7, x: 0.12, y: 0.03, z: -0.08, turn: -0.6, roll: -0.3 },
    ],
    knife: () => ({}),
  },
  stab: {
    duration: 0.55,
    left: [
      { t: 0.25, x: -0.05, y: 0.1, z: 0.13, tilt: -0.6 }, { t: 0.48, x: -0.15, y: 0.12, z: -0.24, tilt: -1, turn: 0.1 },
      { t: 0.62, x: -0.15, y: 0.11, z: -0.22, tilt: -1, turn: 0.1 },
    ],
    knife: () => ({}),
  },
}

/** Orden de los trucos y de los golpes seguidos. */
export const FLOURISHES = ['spin', 'toss', 'fan', 'reverse', 'swap', 'inspect']
export const ATTACKS = ['slash', 'backslash', 'stab']

/** Valor de los fotogramas clave en t. Al empezar y al acabar valen 0, salvo que haya uno en t = 0. */
export function sample(keys, t) {
  const all = [...(keys[0]?.t === 0 ? [] : [{ t: 0 }]), ...keys, { t: 1 }]
  const next = Math.max(all.findIndex((key) => key.t >= t), 1)
  const [a, b] = [all[next - 1], all[next]]
  const k = smooth((t - a.t) / (b.t - a.t))
  const pose = {}
  for (const name of ['x', 'y', 'z', 'tilt', 'turn', 'roll', 'curl']) {
    pose[name] = (a[name] ?? 0) * (1 - k) + (b[name] ?? 0) * k
  }
  return pose
}
