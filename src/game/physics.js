// Físicas del parkour. No depende de three.js, así que se puede probar sola.
export const RADIUS = 0.35
export const HEIGHT = 1.7
export const RUN_SPEED = 8

const GRAVITY = 24
const JUMP_SPEED = 9
const GROUND_ACCEL = 60
const AIR_ACCEL = 20
const COYOTE = 0.12 // margen para saltar justo después del borde
const BUFFER = 0.14 // margen para pulsar saltar justo antes de caer
const REACH = 2.1 // altura máxima de un borde al que puede trepar
const CLIMB_TIME = 0.35
const CORNER = 0.5 // cuánto puede pisar un canto y aun así esquivarlo
const SLIP_SPEED = 7

const SIDES = [
  { x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 },
]

export function createPlayer({ x, y, z }) {
  return {
    pos: { x, y, z },
    vel: { x: 0, y: 0, z: 0 },
    grounded: false,
    coyote: 0,
    buffer: 0,
    climb: null,
  }
}

function hitBox(boxes, x, y, z, lift = 0) {
  const e = 1e-4
  return boxes.find(({ min, max }) =>
    x + RADIUS > min.x + e && x - RADIUS < max.x - e &&
    z + RADIUS > min.z + e && z - RADIUS < max.z - e &&
    y + HEIGHT > min.y + e && y + lift < max.y - e)
}

function touchingWalls({ pos }, boxes) {
  return SIDES.flatMap((side) => {
    const box = hitBox(boxes, pos.x + side.x * 0.12, pos.y, pos.z + side.z * 0.12, 0.2)
    return box ? [{ box, side }] : []
  })
}

// Si en el aire roza el canto de un muro, se aparta hacia el lado en vez de engancharse.
function slipPastCorner(p, axis, box, boxes, dt) {
  const across = axis === 'x' ? 'z' : 'x'
  const low = p.pos[across] + RADIUS - box.min[across]
  const high = box.max[across] - p.pos[across] + RADIUS
  const shift = Math.min(low, high, SLIP_SPEED * dt) * (low < high ? -1 : 1)
  if (Math.min(low, high) > CORNER) return false
  const next = { ...p.pos, [across]: p.pos[across] + shift }
  if (hitBox(boxes, next.x, next.y, next.z)) return false
  p.pos = next
  return true
}

/** Mueve en un eje y se para al tocar una caja. Devuelve si la ha tocado. */
export function move(p, axis, distance, boxes, dt) {
  p.pos[axis] += distance
  const box = hitBox(boxes, p.pos.x, p.pos.y, p.pos.z)
  if (!box) return false
  if (axis !== 'y' && !p.grounded) {
    p.pos[axis] -= distance
    if (slipPastCorner(p, axis, box, boxes, dt)) return false
  }
  const before = axis === 'y' ? HEIGHT : RADIUS
  const after = axis === 'y' ? 0 : RADIUS
  p.pos[axis] = distance > 0 ? box.min[axis] - before : box.max[axis] + after
  p.vel[axis] = 0
  return true
}

function tryClimb(p, input, walls, boxes) {
  if (p.vel.y > 4) return false
  for (const { box, side } of walls) {
    const rise = box.max.y - p.pos.y
    const into = input.x * side.x + input.z * side.z
    if (into < 0.5 || rise < 0.2 || rise > REACH) continue
    const to = { x: p.pos.x + side.x * 0.85, y: box.max.y, z: p.pos.z + side.z * 0.85 }
    if (hitBox(boxes, to.x, to.y, to.z)) continue
    p.climb = { time: 0, from: { ...p.pos }, to, side }
    return true
  }
  return false
}

function stepClimb(p, dt) {
  const { from, to, side } = p.climb
  p.climb.time += dt
  const t = Math.min(p.climb.time / CLIMB_TIME, 1)
  const up = Math.min(t / 0.65, 1)
  const forward = Math.max((t - 0.65) / 0.35, 0)
  p.pos.x = from.x + (to.x - from.x) * forward
  p.pos.z = from.z + (to.z - from.z) * forward
  p.pos.y = from.y + (to.y - from.y) * up
  if (t < 1) return
  p.vel = { x: side.x * 5, y: 0, z: side.z * 5 }
  p.climb = null
  p.grounded = true
}

/**
 * Avanza un instante. input: { x, z } dirección deseada en el mundo (largo 0-1),
 * jump (mantenido) y jumpPressed (recién pulsado). Devuelve lo que ha pasado.
 */
export function step(p, input, boxes, dt) {
  if (p.climb) {
    stepClimb(p, dt)
    return null
  }

  let event = null
  p.coyote = p.grounded ? COYOTE : p.coyote - dt
  p.buffer = input.jumpPressed ? BUFFER : p.buffer - dt

  const walls = p.grounded ? [] : touchingWalls(p, boxes)
  if (tryClimb(p, input, walls, boxes)) return 'climb'

  if (p.buffer > 0 && p.coyote > 0) {
    p.vel.y = JUMP_SPEED
    p.coyote = p.buffer = 0
    p.grounded = false
    event = 'jump'
  }

  // Aceleración hacia la dirección deseada.
  const accel = p.grounded ? GROUND_ACCEL : AIR_ACCEL
  const dx = input.x * RUN_SPEED - p.vel.x
  const dz = input.z * RUN_SPEED - p.vel.z
  const gap = Math.hypot(dx, dz)
  const change = Math.min(accel * dt, gap)
  if (gap > 0) {
    p.vel.x += (dx / gap) * change
    p.vel.z += (dz / gap) * change
  }

  let gravity = GRAVITY
  if (p.vel.y > 0 && !input.jump) gravity *= 2 // soltar pronto = salto corto
  p.vel.y = Math.max(p.vel.y - gravity * dt, -30)

  move(p, 'x', p.vel.x * dt, boxes, dt)
  move(p, 'z', p.vel.z * dt, boxes, dt)
  const falling = p.vel.y
  const wasGrounded = p.grounded
  p.grounded = move(p, 'y', p.vel.y * dt, boxes, dt) && falling <= 0
  if (p.grounded && !wasGrounded && falling < -3) event = 'land'
  return event
}
