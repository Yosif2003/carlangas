// Cabeza de un enano vikingo: por dónde anda, a quién persigue y cuándo golpea.
// No depende de three.js, así que se puede probar sola.
import { inReach, pushFrom } from './combat.js'
import { blockedView } from './shots.js'

const HEALTH = { axe: 2, bow: 1 }
const SIGHT = 6.5
const WALK = 1.1
const CHASE = 3.3 // un jugador corre a 8: se le puede esquivar
const AXE_REACH = 1.75
const RADIUS = 0.35
const TALL = 1.1
const FRICTION = 14
const BOW = { sight: 17, drop: 7, shy: 4.5, back: 1.7 } // hasta dónde dispara y cuándo se aparta
const ABYSS = 14 // metros que cae antes de desaparecer
/** Todas las posturas, por el número con el que viajan en una partida en red. */
export const STATES = ['patrol', 'chase', 'windup', 'recover', 'stunned', 'dying', 'falling', 'aim', 'reload']
/** Segundos que dura cada postura. */
export const TIMES = { windup: 0.5, recover: 0.7, stunned: 0.45, dying: 1.3, aim: 1, reload: 1.5 }

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)
const inside = ({ min, max }, x, z) => x > min.x && x < max.x && z > min.z && z < max.z

const blocked = (boxes, { x, y, z }) => boxes.some(({ min, max }) =>
  x + RADIUS > min.x && x - RADIUS < max.x && z + RADIUS > min.z && z - RADIUS < max.z &&
  y + TALL > min.y && y + 0.05 < max.y)

/** Enano que guarda la plataforma que hay en { x, z }. Con `bow`, dispara flechas. */
export function createDwarf({ x, z, bow = false }, boxes) {
  const ground = boxes.filter((box) => box.kind !== 'rock' && inside(box, x, z))
    .reduce((best, box) => (!best || box.max.y > best.max.y ? box : best), null)
  const home = { x, y: ground.max.y, z }
  return {
    ground, home, pos: { ...home }, vel: { x: 0, y: 0, z: 0 }, yaw: Math.PI, state: 'patrol', time: 0,
    bow, health: bow ? HEALTH.bow : HEALTH.axe, heading: 1, gone: false,
  }
}

const enter = (dwarf, state) => {
  dwarf.state = state
  dwarf.time = 0
}

export const isAlive = ({ state }) => state !== 'dying' && state !== 'falling'

// Se mueve sin meterse en la roca. `free` deja que salga de su plataforma.
function slide(dwarf, dx, dz, boxes, free) {
  const { pos, ground: { min, max } } = dwarf
  for (const [axis, distance] of [['x', dx], ['z', dz]]) {
    const before = pos[axis]
    const next = before + distance
    pos[axis] = free ? next : clamp(next, Math.min(min[axis] + 0.45, before), Math.max(max[axis] - 0.45, before))
    if (blocked(boxes, pos)) {
      pos[axis] = before
      dwarf.vel[axis] = 0
    }
  }
}

function face(dwarf, { x, z }, speed, dt) {
  const wanted = Math.atan2(dwarf.pos.x - x, dwarf.pos.z - z)
  const turn = Math.atan2(Math.sin(wanted - dwarf.yaw), Math.cos(wanted - dwarf.yaw))
  dwarf.yaw += clamp(turn, -speed * dt, speed * dt)
}

// El jugador más cercano que esté en su plataforma o a punto de pisarla.
function nearest({ pos, ground: { min, max } }, players) {
  let best = null
  players.forEach((player, index) => {
    const distance = Math.hypot(player.x - pos.x, player.z - pos.z)
    const close = player.x > min.x - 1 && player.x < max.x + 1 && player.z > min.z - 1 && player.z < max.z + 1
    if (close && distance < (best?.distance ?? SIGHT) && Math.abs(player.y - pos.y) < 1.8) best = { index, distance, player }
  })
  return best
}

// El jugador más cercano que tenga a tiro, sin roca por medio.
function inSight({ pos }, players, boxes) {
  const eyes = { x: pos.x, y: pos.y + 0.9, z: pos.z }
  let best = null
  players.forEach((player) => {
    const distance = Math.hypot(player.x - pos.x, player.z - pos.z)
    if (distance > (best?.distance ?? BOW.sight) || Math.abs(player.y - pos.y) > BOW.drop) return
    if (!blockedView(boxes, eyes, { x: player.x, y: player.y + 1, z: player.z })) best = { distance, player }
  })
  return best
}

// Los del arco no persiguen: apuntan, disparan y, si se les acercan, se apartan.
function stepArcher(dwarf, players, boxes, dt) {
  const { pos } = dwarf
  const target = inSight(dwarf, players, boxes)
  if (target) face(dwarf, target.player, 6, dt)
  if (dwarf.state === 'aim') {
    if (!target) enter(dwarf, 'patrol')
    if (dwarf.time < TIMES.aim || !target) return null
    enter(dwarf, 'reload')
    const { x, y, z } = target.player
    return { shot: { from: { x: pos.x - Math.sin(dwarf.yaw) * 0.5, y: pos.y + 0.8, z: pos.z - Math.cos(dwarf.yaw) * 0.5 }, to: { x, y: y + 1, z } } }
  }
  if (dwarf.state === 'reload') {
    if (target?.distance < BOW.shy) {
      const push = pushFrom(target.player, pos)
      slide(dwarf, push.x * BOW.back * dt, push.z * BOW.back * dt, boxes)
    }
    if (dwarf.time > TIMES.reload) enter(dwarf, 'patrol')
    return null
  }
  if (!target) return undefined
  enter(dwarf, 'aim')
  return { growl: true }
}

/**
 * Avanza un instante. players: posiciones. Devuelve { hit: jugador }, { growl: true },
 * { shot: { from, to } } o null.
 */
export function stepDwarf(dwarf, players, boxes, dt) {
  if (dwarf.gone) return null
  dwarf.time += dt
  const { pos, vel, ground } = dwarf

  if (dwarf.state === 'falling') {
    vel.y -= 24 * dt
    for (const axis of ['x', 'y', 'z']) pos[axis] += vel[axis] * dt
    dwarf.gone = pos.y < dwarf.home.y - ABYSS
    return null
  }

  const speed = Math.hypot(vel.x, vel.z)
  if (speed > 0) {
    const slower = Math.max(speed - FRICTION * dt, 0) / speed
    vel.x *= slower
    vel.z *= slower
    slide(dwarf, vel.x * dt, vel.z * dt, boxes, true)
    if (!inside(ground, pos.x, pos.z)) {
      enter(dwarf, 'falling')
      return null
    }
  }
  if (dwarf.state === 'dying') {
    dwarf.gone = dwarf.time > TIMES.dying
    return null
  }
  if (dwarf.state === 'stunned' || dwarf.state === 'recover') {
    if (dwarf.time > TIMES[dwarf.state]) enter(dwarf, 'patrol')
    return null
  }

  if (dwarf.bow) {
    const event = stepArcher(dwarf, players, boxes, dt)
    if (event !== undefined) return event
  }
  const target = dwarf.bow ? null : nearest(dwarf, players)
  if (dwarf.state === 'windup') {
    if (target) face(dwarf, target.player, 2.5, dt)
    if (dwarf.time < TIMES.windup) return null
    enter(dwarf, 'recover')
    const hit = players.findIndex((player) => inReach(pos, dwarf.yaw, player, AXE_REACH))
    return hit < 0 ? null : { hit }
  }

  if (target) {
    const surprised = dwarf.state !== 'chase'
    if (surprised) enter(dwarf, 'chase')
    face(dwarf, target.player, 7, dt)
    if (target.distance < AXE_REACH - 0.3) enter(dwarf, 'windup')
    else {
      const push = pushFrom(pos, target.player)
      slide(dwarf, push.x * CHASE * dt, push.z * CHASE * dt, boxes)
    }
    return surprised ? { growl: true } : null
  }

  // Sin nadie cerca, pasea de lado a lado delante de su sitio y vuelve si se alejó.
  if (dwarf.state !== 'patrol') enter(dwarf, 'patrol')
  const goal = { x: dwarf.home.x + dwarf.heading * 1.5, z: dwarf.home.z }
  goal.x = clamp(goal.x, ground.min.x + 0.6, ground.max.x - 0.6)
  const left = Math.hypot(goal.x - pos.x, goal.z - pos.z)
  const before = { ...pos }
  if (left > 0.1) {
    face(dwarf, goal, 5, dt)
    const push = pushFrom(pos, goal)
    slide(dwarf, push.x * WALK * dt, push.z * WALK * dt, boxes)
  }
  if (left <= 0.1 || Math.hypot(pos.x - before.x, pos.z - before.z) < WALK * dt * 0.2) dwarf.heading *= -1
  return null
}

/** Recibe un golpe desde `from`; el cuchillo quita 1. Devuelve 'kill' si es el último, o 'hit'. */
export function hurtDwarf(dwarf, from, amount = 1) {
  dwarf.health -= amount
  const push = pushFrom(from, dwarf.pos)
  const force = dwarf.health > 0 ? 6.2 : 7.5
  Object.assign(dwarf.vel, { x: push.x * force, y: 2, z: push.z * force })
  enter(dwarf, dwarf.health > 0 ? 'stunned' : 'dying')
  return dwarf.health > 0 ? 'hit' : 'kill'
}

/** Separa a los enanos que se pisan. */
export function spread(dwarves, boxes) {
  for (const [i, a] of dwarves.entries()) {
    for (const b of dwarves.slice(i + 1)) {
      if (!isAlive(a) || !isAlive(b) || Math.abs(a.pos.y - b.pos.y) > 1) continue
      const distance = Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z)
      if (distance > 0.8) continue
      const push = pushFrom(a.pos, b.pos)
      const half = (0.8 - distance) / 2
      slide(a, -push.x * half, -push.z * half, boxes)
      slide(b, push.x * half, push.z * half, boxes)
    }
  }
}
