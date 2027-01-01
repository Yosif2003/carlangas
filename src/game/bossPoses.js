import { BOSS_TIMES } from './boss.js'

// Posturas de los jefes. Por pierna: [cadera, rodilla, abrir]; por brazo: [hombro, codo,
// abrir, girar hacia dentro]. lean inclina el tronco, nod la cabeza y drop baja el cuerpo.

const still = [[0.02, -0.06, 0.16], [0.02, -0.06, 0.16]]

// Con bate: al hombro mientras espera, arriba para coger impulso y abajo al golpear.
const batter = {
  wait: ({ breath }) => ({ arms: [[-0.2, 1.1, 0.7], [0.45, 2.0, 0.75]], legs: still, nod: breath * 0.05 }),
  intro: ({ time }) => ({ arms: [[0.9, 1.4, 0.1, 0.5], [0.8, 1.2 + Math.sin(time * 8) * 0.35, 0.65]], legs: still, lean: 0.04 }),
  tackle: ({ t }) => ({ arms: [[0.8, 0.6, 0.5], [t < 0.55 ? 2.3 : 0.6, t < 0.55 ? 0.6 : 0.1, 0.12]], lean: t < 0.55 ? 0.15 : -0.3 }),
  crouch: () => ({ arms: [[0.6, 0.6, 0.5], [2.4, 0.5, 0.15]], legs: [[0.5, -0.8, 0.2], [0.5, -0.8, 0.2]], lean: 0.12, drop: -0.08 }),
  leap: () => ({ arms: [[1.6, 0.4, 0.5], [2.6, 0.5, 0.15]], lean: 0.15 }),
  pose: () => ({ arms: [[0.6, 0.5, 0.7], [0.5, 0.1, 0.1]], legs: [[0.4, -0.6, 0.3], [0.4, -0.6, 0.3]], lean: -0.3, nod: -0.25, drop: -0.08 }),
}

// Las que son de cada uno. breath va y viene de -1 a 1; t es cuánto lleva, de 0 a 1.
const OWN = {
  abelito: {
    // Un brazo al cielo y el otro en la cadera, como en la pista de baile.
    pose: ({ breath }) => ({ arms: [[-0.25, 1.15, 0.85], [2.6 + breath * 0.1, 0.1, 0.5]], legs: [[0, -0.05, 0.1], [0.15, -0.35, 0.45]], lean: 0.06 }),
    intro: ({ time }) => ({ arms: [[0.9, 1.9, 0.5, 0.4], [2.5 + Math.sin(time * 6) * 0.4, 0.3, 0.5]], legs: [[0.1, -0.2 - Math.max(Math.sin(time * 6), 0) * 0.3, 0.15], [0.1, -0.2 - Math.max(-Math.sin(time * 6), 0) * 0.3, 0.2]], lean: 0.05 }),
    spin: () => ({ arms: [[0.9, 2.2, 0.4, 0.8], [0.9, 2.2, 0.4, 0.8]] }),
    down: bow,
  },
  tengue: {
    // Aporrea su propio parche, por turnos.
    pose: ({ time }) => ({ arms: [0, Math.PI].map((o) => [2.3 + Math.sin(time * 14 + o) * 0.6, 1.0, 0.25]), legs: [[0.3, -0.5, 0.25], [0.3, -0.5, 0.25]], drop: -0.06 - Math.abs(Math.sin(time * 14)) * 0.04 }),
    intro: dance, wait: dance, spin: ({ time }) => ({ arms: [0, Math.PI].map((o) => [1.6 + Math.sin(time * 16 + o) * 0.5, 0.6, 0.9]) }),
    rest: ({ breath }) => ({ arms: [[0.2, 0.3, 0.2], [0.2, 0.3, 0.2]], legs: [[0.3, -0.5, 0.2], [0.3, -0.5, 0.2]], lean: -0.15 + breath * 0.05, drop: -0.05 }),
    down: bow,
  },
  mbappe: {
    // Brazos cruzados y las manos bajo las axilas.
    pose: crossed, intro: crossed, wait: crossed,
  },
  angela: {
    pose: ({ time }) => ({ arms: [[1.1, 0.5, 1.15 + Math.sin(time * 5) * 0.1], [0.95, 2.15, 0.2, 0.55]], lean: 0.14, nod: -0.3 }),
    intro: ({ breath }) => ({ arms: [[0.5, 0.9, 0.9 + breath * 0.08], [0.95, 2.15, 0.2, 0.55]], lean: 0.05 }),
    windup: ({ t }) => ({ arms: [[0.8 + t * 1.2, 1.9 - t * 0.6, 0.3, 0.4], [0.95, 2.15, 0.2, 0.55]], legs: still }),
    kick: () => ({ arms: [[1.55, 0.05, 0.15], [0.95, 2.15, 0.2, 0.55]], legs: still, lean: -0.05 }),
    crouch: () => ({ arms: [[0.5, 1.2, 0.3], [0.95, 2.15, 0.2, 0.55]], legs: still, lean: -0.25, nod: 0.3 }),
    tackle: () => ({ arms: [[1.6, 0.4, 0.9], [1.3, 1.2, 0.4]], lean: -0.05 }),
    spin: () => ({ arms: [[1.3, 0.2, 1.1], [1.3, 0.2, 1.1]], lean: 0 }),
    rest: ({ breath }) => ({ arms: [[0.3, 0.5, 0.3], [0.5, 1.3, 0.2, 0.3]], legs: still, lean: -0.12 + breath * 0.04, nod: 0.25 }),
    down: bow,
  },
  cheems: {
    windup: () => ({ arms: [[0.4, 1.2, 0.3], [2.2, 0.5, 0.2]], legs: still }),
    kick: () => ({ arms: [[0.4, 1.2, 0.3], [0.9, 0.2, 0.1]], legs: still, lean: -0.3 }),
    ...batter,
  },
  tung: {
    windup: () => ({ arms: [[0.5, 0.6, 0.6], [2.3, 0.4, 0.2]], legs: still }),
    kick: () => ({ arms: [[0.3, 0.5, 0.6], [0.9, 0.2, 0.1]], legs: still, lean: -0.25 }),
    ...batter,
    // Tres golpes al suelo, uno por cada onda.
    pose: ({ time }) => ({ arms: [[0.6, 0.5, 0.7], [0.45 + (time < 1.24 ? Math.sin(((time / 0.62) % 1) * Math.PI) * 1.8 : 0), 0.15, 0.12]], legs: [[0.35, -0.55, 0.3], [0.35, -0.55, 0.3]], lean: -0.22, drop: -0.07 }),
    down: bow,
  },
  tralalero: {
    wait: ({ breath }) => ({ arms: fins(0.5 + breath * 0.15), lean: 0 }),
    intro: ({ time }) => ({ arms: fins(0.7 + Math.sin(time * 9) * 0.3), legs: [0, Math.PI, Math.PI / 2].map((o) => [Math.max(Math.sin(time * 9 + o), 0) * 0.6, -Math.max(Math.sin(time * 9 + o), 0) * 0.9, 0.05]), lean: 0.1 }),
    pose: ({ time }) => ({ arms: fins(1.3 + Math.sin(time * 12) * 0.2), legs: [[0.3, -0.5, 0.15], [0.3, -0.5, 0.15], [-0.3, -0.1, 0]], lean: 0.28 }),
    leap: () => ({ arms: fins(1.5), legs: [[-0.5, -0.5, 0.1], [-0.5, -0.5, 0.1], [-0.7, -0.4, 0]], lean: 0.35 }),
    dive: () => ({ arms: fins(0.3), lean: 0 }),
    crouch: () => ({ arms: fins(0.3), legs: [[0.8, -1.3, 0.1], [0.8, -1.3, 0.1], [0.8, -1.3, 0]], drop: -0.15, lean: -0.1 }),
    windup: ({ t }) => ({ arms: fins(0.9), legs: [[0.1, -0.2, 0.05], [-0.8 * t, -1.2, 0.05], [0, -0.1, 0]], lean: 0.05 }),
    kick: () => ({ arms: fins(0.9), legs: [[0, -0.1, 0.05], [1.4, -0.1, 0.05], [-0.2, -0.1, 0]], lean: 0.15 }),
    tackle: () => ({ arms: fins(1.2), lean: -0.25 }),
    ready: () => ({ arms: fins(0.2), legs: [[0.5, -0.9, 0.1], [-0.4, -0.6, 0.1], [-0.5, -0.5, 0]], lean: -0.15, drop: -0.1 }),
    rest: ({ breath }) => ({ arms: fins(0.25), legs: [[0.2, -0.45, 0.15], [0.2, -0.45, 0.15], [0.2, -0.45, 0]], lean: -0.1 + breath * 0.05, drop: -0.05 }),
    down: ({ time }) => ({ arms: fins(0.4 + Math.sin(time * 5) * 0.2), legs: [[0.9, -1.5, 0.2], [0.9, -1.5, 0.2], [0.9, -1.5, 0]], lean: -0.15, drop: -0.3 * Math.min(time * 2, 1) }),
  },
  bunny: {
    pose: ({ breath }) => ({ arms: [[0.9, 0.3, 1.0 + breath * 0.08], [0.9, 0.3, 1.0 - breath * 0.08]], legs: [[0.05, -0.2, 0.3], [0.05, -0.2, 0.3]], lean: 0.2, nod: 0.05 }),
    intro: ({ time }) => ({ arms: [[0.5, 1.5, 0.4, 0.3], [1.5 + Math.sin(time * 5) * 0.15, 0.3, 0.1]], legs: [[0.05, -0.15, 0.2], [0.05, -0.15, 0.2]], lean: 0.08, nod: Math.max(Math.sin(time * 5), 0) * 0.18 }),
  },
  shakira: {
    // Aúlla a la luna.
    pose: ({ breath }) => ({ arms: [[1.5, 0.3, 0.9 + breath * 0.06], [1.15, 2.2, 0.2, 0.5]], legs: [[0.1, -0.3, 0.25], [-0.05, -0.05, 0.2]], lean: 0.22, nod: -0.6 }),
    intro: ({ time }) => ({ arms: [[2.6, 0.9, 0.3, 0.5], [2.6, 0.9, 0.3, 0.5]], legs: [[0.1, -0.25, 0.12], [0.05, -0.1, 0.15]], lean: Math.sin(time * 7) * 0.05 }),
    spin: ({ time }) => ({ arms: [[2.5, 0.8 + Math.sin(time * 9) * 0.2, 0.5, 0.4], [2.5, 0.8 - Math.sin(time * 9) * 0.2, 0.5, 0.4]] }),
    down: bow,
  },
  messi: {
    // Los dos índices al cielo.
    pose: ({ breath }) => ({ arms: [[2.85, 0.12, 0.28], [2.85, 0.12, 0.28]], legs: [[0, -0.05, 0.1], [0, -0.05, 0.1]], lean: 0.1, nod: -0.4 + breath * 0.02 }),
    intro: ({ breath }) => ({ arms: [[0, 0.3, 0.2], [1.5 + breath * 0.03, 0.05, 0.05]], lean: -0.05, nod: 0.05 }),
  },
}

const fins = (open) => [[0.2, 0.2, open], [0.2, 0.2, open]]

// Reverencia para quien gana.
function bow({ time }) {
  const t = Math.min(time * 1.6, 1)
  return { legs: [[0, -0.05, 0.05], [0.05, -0.1, 0.05]], arms: [[0.3, 0.3, 0.9 * t], [0.7 * t, 1.5 * t, 0.2, 0.9]], lean: -0.75 * t, nod: 0.35 * t, drop: 0 }
}

function dance({ time }) {
  const beat = time * 7
  return {
    legs: [0, Math.PI].map((o) => [Math.max(Math.sin(beat + o), 0) * 0.9, -Math.max(Math.sin(beat + o), 0) * 1.3, 0.15]),
    arms: [0, Math.PI].map((o) => [1.3 + Math.sin(beat + o) * 0.9, 0.9, 0.4]), lean: 0.04 + Math.sin(beat * 2) * 0.05, drop: Math.abs(Math.sin(beat)) * 0.05,
  }
}

function crossed({ breath }) {
  return { arms: [[0.72, 1.62, 0.1, 1.28], [0.52, 1.62, 0.1, 1.28]], legs: [[0, -0.04, 0.16], [0, -0.04, 0.16]], lean: 0.1, nod: -0.1 + breath * 0.03 }
}

/** Postura de un jefe. stride: cuánto corre, de 0 a 1; phase: por dónde va la zancada. */
export function poseOf(id, { state, time }, { stride, phase, breath }) {
  const swing = (offset) => Math.sin(phase + offset) * stride
  const run = {
    legs: [0, Math.PI, Math.PI / 2].map((o) => [swing(o) * 0.95 + stride * 0.15, -0.15 - stride * 0.25 - Math.max(Math.cos(phase + o), 0) * stride * 1.5, 0.08]),
    arms: [Math.PI, 0].map((o) => [swing(o) * 0.95, 0.25 + stride * 1.3, 0.22]), lean: -stride * 0.25, nod: 0, drop: 0,
  }
  const t = Math.min(time / (BOSS_TIMES[state] ?? 1), 1)
  const base = () => {
    switch (state) {
      // Brazos en jarra, esperando.
      case 'wait': return { arms: [[-0.25, 1.15, 0.85], [-0.25, 1.15, 0.85]], lean: 0.06, nod: breath * 0.04 }
      // Se señala a sí mismo.
      case 'intro': return { arms: [[0.75 + breath * 0.1, 2.1, 0.15], [0.75 - breath * 0.1, 2.1, 0.15]], lean: 0.1, nod: -0.12 }
      case 'windup': return { legs: [[0.1, -0.25, 0.12], [-1.15 * Math.min(t * 1.5, 1), -1.35, 0.05]], arms: [[0.9, 0.5, 0.8], [-0.7, 0.4, 0.5]], lean: 0.12 }
      case 'kick': return { legs: [[-0.1, -0.2, 0.1], [1.5, -0.1, 0.05]], arms: [[-0.7, 0.3, 0.7], [0.9, 0.3, 0.8]], lean: 0.28 }
      case 'tackle': return { arms: [[1.9, 0.9, 0.7], [1.9, 0.9, 0.7]], lean: 0.15 }
      case 'ready': return { legs: [[1.0, -1.3, 0.08], [-0.55, -0.6, 0.08]], arms: [[-0.9, 1.5, 0.15], [0.9, 1.5, 0.15]], lean: -0.6, nod: 0.5, drop: -0.12 }
      case 'crouch': return { legs: [[0.95, -1.5, 0.15], [0.95, -1.5, 0.15]], arms: [[-0.8, 0.3, 0.3], [-0.8, 0.3, 0.3]], lean: -0.5, nod: 0.3, drop: -0.22 }
      case 'leap': return { legs: [[0.35, -0.75, 0.3], [0.35, -0.75, 0.3]], arms: [[2.7, 0.2, 0.35], [2.7, 0.2, 0.35]], lean: 0.12, nod: -0.25 }
      // Piernas abiertas, brazos estirados hacia abajo y pecho fuera.
      case 'pose': return { legs: [[0.02, -0.06, 0.42], [0.02, -0.06, 0.42]], arms: [[-0.35, 0.05, 0.55], [-0.35, 0.05, 0.55]], lean: 0.18, nod: -0.22 + breath * 0.02, drop: -0.07 }
      case 'spin': return { legs: [[0.1, -0.2, 0.15], [0.1, -0.2, 0.15]], arms: [[1.3, 0.1, 1.2], [1.3, 0.1, 1.2]], lean: 0.05 }
      // Sin aliento, con las manos en las rodillas.
      case 'rest': return { legs: [[0.25, -0.5, 0.14], [0.25, -0.5, 0.14]], arms: [[0.75, 0.15, 0.1], [0.75, 0.15, 0.1]], lean: -0.62 + breath * 0.05, nod: 0.25, drop: -0.05 }
      // Se rinde: sentado en el suelo y aplaudiendo al rival.
      case 'down': return { legs: [[1.45, -0.35, 0.3], [1.5, -0.2, 0.25]], arms: [0, 1].map(() => [1.05, 1.1, -0.2 + Math.max(Math.sin(time * 13), 0) * 0.3]), lean: 0.1, nod: 0.15, drop: -0.72 * Math.min(time * 2, 1) }
      default: return {}
    }
  }
  return { ...run, ...base(), ...OWN[id]?.[state]?.({ time, t, breath }) }
}
