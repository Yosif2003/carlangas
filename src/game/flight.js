// Vuelo de la moto. No depende de three.js, así que se puede probar solo.
import { move } from './physics.js'

const ACCEL = 24
const LIFT = 6.5 // metros por segundo al mantener el salto
const SINK = 2 // lo que baja si no se hace nada
const REFILL = 4 // segundos de combustible que recupera por segundo en el suelo

/** ¿Queda combustible para despegar? */
export const canRide = ({ fuel }) => fuel > 0.4

/**
 * Avanza un instante montado en la moto. input: { x, z } dirección deseada (largo 0-1), jump
 * para subir y climb, de -1 a 1, cuánto apunta hacia arriba el avance. bounds limita por
 * dónde se vuela. Devuelve 'empty' si se acaba el combustible.
 */
export function fly(p, input, boxes, dt, bike, bounds) {
  const { vel, pos } = p
  const idle = !input.x && !input.z && !input.jump
  const wanted = {
    x: input.x * bike.speed, z: input.z * bike.speed,
    y: input.jump ? LIFT : input.climb * bike.speed - (idle ? SINK : 0),
  }
  for (const axis of ['x', 'y', 'z']) {
    const change = wanted[axis] - vel[axis]
    vel[axis] += Math.sign(change) * Math.min(Math.abs(change), ACCEL * dt)
  }
  p.grounded = false
  let touched = false
  for (const axis of ['x', 'z', 'y']) {
    const falling = axis === 'y' && vel.y <= 0
    if (move(p, axis, vel[axis] * dt, boxes, dt) && falling) touched = true
  }
  p.grounded = touched
  for (const axis of ['x', 'y', 'z']) {
    const [low, high] = bounds[axis]
    if (pos[axis] >= low && pos[axis] <= high) continue
    pos[axis] = Math.min(Math.max(pos[axis], low), high)
    vel[axis] = 0
  }
  p.fuel = touched ? Math.min(p.fuel + REFILL * dt, bike.fuel) : p.fuel - dt
  if (p.fuel > 0) return null
  p.fuel = 0
  return 'empty'
}

/** Hasta dónde se puede volar en un nivel: cerca del recorrido y no mucho más alto. */
export function flightBounds({ boxes, goal }) {
  const wide = Math.max(...boxes.map(({ min, max }) => Math.max(-min.x, max.x)))
  const high = Math.max(...boxes.map(({ max }) => max.y))
  return { x: [-wide - 9, wide + 9], y: [-60, high + 14], z: [goal.z - 9, 24] }
}
