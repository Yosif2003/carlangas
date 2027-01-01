// La presentación del jefe, como en el cine: tres planos y su grito. Dice dónde va la
// cámara en cada momento; las medidas son metros y los ángulos, alrededor del jefe, con 0
// justo delante. No depende de three.js.
const ease = (t) => t * t * (3 - 2 * t)
const mix = ([from, to], t) => from + (to - from) * t

const SHOTS = [
  // De los pies al pecho, desde un lado.
  { until: 1.5, angle: [0.75, 0.5], distance: [3.5, 3.1], height: [0.3, 1.1], look: [0.35, 0.95], state: 'intro' },
  // Primer plano de la cara.
  { until: 2.9, angle: [-0.5, -0.2], distance: [2.1, 1.55], height: [0.98, 1.02], look: [1, 1], state: 'intro' },
  // Plano entero, con el grito y el cartel.
  { until: 5.4, angle: [0.2, 0.05], distance: [6.3, 5.5], height: [0.3, 0.42], look: [0.98, 0.98], state: 'pose', aside: 1.25, shake: 0.12 },
]

/** Segundos que dura, y cuándo aparece el cartel. Con menos movimiento, solo el último plano. */
export const introTimes = (calm) => (calm
  ? { start: SHOTS[1].until, name: SHOTS[1].until, end: SHOTS[2].until }
  : { start: 0, name: SHOTS[1].until, end: SHOTS[2].until })

/**
 * Cámara y postura en un momento. face es la altura de los ojos del jefe. Devuelve { angle,
 * distance, height, look: a qué altura mira, aside: cuánto deja al jefe a un lado, shake,
 * state y time: postura del jefe y cuánto lleva en ella }.
 */
export function introShot(time, face, calm = false) {
  const index = Math.max(SHOTS.findIndex(({ until }) => time < until), time < SHOTS[2].until ? 0 : 2)
  const shot = SHOTS[index]
  const from = index ? SHOTS[index - 1].until : 0
  const t = calm ? 0.5 : ease(Math.min((time - from) / (shot.until - from), 1))
  return {
    angle: mix(shot.angle, t),
    distance: mix(shot.distance, t),
    height: mix(shot.height, t) * face,
    look: mix(shot.look, t) * face,
    aside: shot.aside ?? 0,
    shake: calm ? 0 : (shot.shake ?? 0) * Math.max(1 - (time - from) * 2.2, 0),
    state: shot.state,
    time: shot.state === 'pose' ? Math.min(time - from, 1.6) : time,
  }
}
