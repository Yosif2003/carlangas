// Cómo viajan por la red un jugador y un jefe, y cómo se copian al otro lado. Son listas de
// números, para que ocupen poco. No depende de three.js, así que se puede probar solo.
import { BOSS_STATES } from './boss.js'
import { SLOTS } from './weapons.js'

const round = (value) => Math.round(value * 100) / 100
const SIDES = [{ x: 1, z: 0 }, { x: -1, z: 0 }, { x: 0, z: 1 }, { x: 0, z: -1 }]
const FLAGS = { grounded: 1, riding: 2 }
const FAR = 6 // metros: más lejos que esto no ha ido corriendo, ha reaparecido
const AHEAD = 0.25 // segundos que se adivina por dónde sigue si no llega nada nuevo

/** player: { pos, vel, grounded, riding, climb }; view: { yaw, pitch }. */
export function packPlayer({ pos, vel, grounded, riding, climb }, { yaw, pitch }, { hearts, checkpoint, weapon }) {
  const side = climb ? SIDES.findIndex(({ x, z }) => x === climb.side.x && z === climb.side.z) + 1 : 0
  return [
    ...[pos.x, pos.y, pos.z, vel.x, vel.y, vel.z, yaw, pitch].map(round),
    (grounded ? FLAGS.grounded : 0) + (riding ? FLAGS.riding : 0), side, hearts, checkpoint, SLOTS.indexOf(weapon),
  ]
}

export function readPlayer(data) {
  if (!Array.isArray(data) || data.length !== 13 || !data.every(Number.isFinite)) return null
  const [x, y, z, vx, vy, vz, yaw, pitch, flags, side, hearts, checkpoint, weapon] = data
  return {
    pos: { x, y, z }, vel: { x: vx, y: vy, z: vz }, yaw, pitch, hearts, checkpoint, weapon: SLOTS[weapon] ?? SLOTS[0],
    grounded: Boolean(flags & FLAGS.grounded), riding: Boolean(flags & FLAGS.riding),
    climb: SIDES[side - 1] ? { side: SIDES[side - 1], time: 0 } : null,
  }
}

/** Mueve `pos` hacia donde debe de estar ya algo que se vio en `told` hace `age` segundos. */
export function follow(pos, told, vel, age, dt) {
  const ahead = Math.min(age, AHEAD)
  const near = 1 - Math.exp(-15 * dt)
  const goal = { x: told.x + vel.x * ahead, y: told.y + vel.y * ahead, z: told.z + vel.z * ahead }
  const gap = Math.hypot(goal.x - pos.x, goal.y - pos.y, goal.z - pos.z)
  for (const axis of ['x', 'y', 'z']) pos[axis] += (goal[axis] - pos[axis]) * (gap > FAR ? 1 : near)
}

export const packBoss = ({ pos, yaw, state, time, health, waves }) => [
  ...[pos.x, pos.y, pos.z, yaw].map(round), BOSS_STATES.indexOf(state), round(time), round(health),
  waves.map(({ id, x, y, z, radius }) => [id, x, y, z, radius].map(round)),
]

/** Copia en `boss` lo que cuenta quien lo dirige. */
export function hearBoss(boss, [x, y, z, yaw, state, time, health, waves]) {
  const next = BOSS_STATES[state] ?? boss.state
  // Una vez rendido, no se levanta por una noticia atrasada.
  if (boss.state === 'down' && next !== 'down') return
  Object.assign(boss, { told: { x, y, z, yaw }, state: next, time, health })
  boss.waves = waves.map(([id, wx, wy, wz, radius]) => {
    const known = boss.waves.find((wave) => wave.id === id)
    // La propia va más fina; solo se corrige si se ha separado.
    if (known) return Math.abs(known.radius - radius) > 1.2 ? Object.assign(known, { radius }) : known
    return { id, x: wx, y: wy, z: wz, radius, hit: new Set() }
  })
}

/** Entre una noticia y la siguiente, el jefe se acerca a donde debe estar. */
export function glideBoss(boss, dt) {
  boss.time += dt
  boss.safe = Math.max(boss.safe - dt, 0)
  const { pos, told } = boss
  if (!told) return
  const near = 1 - Math.exp(-14 * dt)
  for (const axis of ['x', 'y', 'z']) pos[axis] += (told[axis] - pos[axis]) * near
  boss.yaw += Math.atan2(Math.sin(told.yaw - boss.yaw), Math.cos(told.yaw - boss.yaw)) * near
}
