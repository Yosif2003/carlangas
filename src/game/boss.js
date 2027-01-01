// Cabeza del Bicho, el jefe final: qué hace, a quién sigue y cuándo se le puede golpear.
// No depende de three.js, así que se puede probar sola.
import { inReach, pushFrom } from './combat.js'

const HEALTH = { alone: 20, more: 7 } // golpes que aguanta, y cuántos más por cada rival extra
const REACH = 2.9 // a esta distancia lo alcanza un cuchillo
const SPEED = { calm: 3.3, angry: 4.5 }
const RUSH = 11.5
const LEAP = 3.3 // metros que sube al celebrar
const WAVE = { speed: 9.5, limit: 17, width: 0.5, height: 0.55 }
const PATIENCE = 4 // golpes que aguanta descansando antes de revolverse
/** Segundos que dura cada postura. */
export const BOSS_TIMES = {
  intro: 2.2, chase: 1.5, tackle: 0.5, windup: 0.7, kick: 0.35, crouch: 0.45, leap: 0.95, pose: 2.1, ready: 0.65, rush: 1.15, rest: 1.1,
}
// Lo que va haciendo, en orden. Con media vida menos añade las carreras y más balones.
const CALM = ['chase', 'windup', 'chase', 'crouch']
const ANGRY = ['ready', 'windup', 'crouch', 'chase', 'windup', 'crouch']

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)

export function createBoss({ x, z }, boxes, players) {
  const ground = boxes.find(({ kind, min, max }) => kind === 'mesa' && x > min.x && x < max.x && z > min.z && z < max.z)
  const total = HEALTH.alone + HEALTH.more * (players - 1)
  return {
    ground, pos: { x, y: ground.max.y, z }, yaw: Math.PI, state: 'wait', time: 0,
    health: total, total, safe: 0, turn: 0, taken: 0, heading: { x: 0, z: 1 }, from: null, to: null, waves: [],
  }
}

export const isAngry = ({ health, total }) => health <= total / 2
/** ¿Hay pelea? Ni antes de que empiece ni cuando ya se ha rendido. */
export const isFighting = ({ state }) => state !== 'wait' && state !== 'down'

const enter = (boss, state) => {
  boss.state = state
  boss.time = 0
}

const inField = ({ pos, ground: { min, max } }, player) =>
  player.x > min.x && player.x < max.x && player.z > min.z && player.z < max.z && player.y > pos.y - 1

function walk(boss, dx, dz) {
  const { pos, ground: { min, max } } = boss
  const [x, z] = [clamp(pos.x + dx, min.x + 1.2, max.x - 1.2), clamp(pos.z + dz, min.z + 1.2, max.z - 1.2)]
  const free = Math.abs(x - pos.x - dx) < 1e-6 && Math.abs(z - pos.z - dz) < 1e-6
  Object.assign(pos, { x, z })
  return free
}

function face(boss, { x, z }, speed, dt) {
  const wanted = Math.atan2(boss.pos.x - x, boss.pos.z - z)
  const turn = Math.atan2(Math.sin(wanted - boss.yaw), Math.cos(wanted - boss.yaw))
  boss.yaw += clamp(turn, -speed * dt, speed * dt)
}

// Pasa a lo siguiente de su repertorio.
function next(boss) {
  const moves = isAngry(boss) ? ANGRY : CALM
  enter(boss, moves[boss.turn % moves.length])
  boss.turn += 1
  boss.taken = 0
}

function stepWaves(boss, players, dt) {
  const hits = []
  for (const wave of boss.waves) {
    wave.radius += WAVE.speed * dt
    players.forEach((player, i) => {
      if (wave.hit.has(i) || !inField(boss, player)) return
      const distance = Math.hypot(player.x - wave.x, player.z - wave.z)
      if (Math.abs(distance - wave.radius) > WAVE.width || player.y - wave.y > WAVE.height) return
      wave.hit.add(i)
      hits.push({ hit: i, from: wave })
    })
  }
  boss.waves = boss.waves.filter(({ radius }) => radius < WAVE.limit)
  return hits
}

/**
 * Avanza un instante. players: posiciones. Devuelve lo que pasa: [{ hit: jugador, from },
 * { ball: { from, to, turn } } o { event: nombre }].
 */
export function stepBoss(boss, players, dt) {
  const { pos } = boss
  const events = stepWaves(boss, players, dt)
  boss.time += dt
  boss.safe = Math.max(boss.safe - dt, 0)
  if (boss.state === 'down') return events

  let target = null
  players.forEach((player) => {
    const distance = Math.hypot(player.x - pos.x, player.z - pos.z)
    if (inField(boss, player) && distance < (target?.distance ?? Infinity)) target = { ...player, distance }
  })
  if (boss.state === 'wait') {
    if (!target) return events
    enter(boss, 'intro')
    return [...events, { event: 'roar' }]
  }

  const over = boss.time > BOSS_TIMES[boss.state]
  switch (boss.state) {
    case 'chase':
      if (!target) break
      face(boss, target, 5, dt)
      if (target.distance < 2) {
        enter(boss, 'tackle')
        return events
      }
      boss.heading = pushFrom(pos, target)
      {
        const speed = (isAngry(boss) ? SPEED.angry : SPEED.calm) * dt
        walk(boss, boss.heading.x * speed, boss.heading.z * speed)
      }
      break
    case 'tackle':
      if (!over) break
      players.forEach((player, i) => {
        if (inReach(pos, boss.yaw, player, 2.7)) events.push({ hit: i, from: pos })
      })
      enter(boss, 'rest')
      return events
    case 'intro':
    case 'windup':
      if (target) face(boss, target, 6, dt)
      if (!over || boss.state === 'intro') break
      if (target) {
        const ball = { from: { x: pos.x - Math.sin(boss.yaw) * 0.9, y: pos.y + 0.5, z: pos.z - Math.cos(boss.yaw) * 0.9 }, to: { x: target.x, y: target.y + 0.9, z: target.z } }
        for (const turn of isAngry(boss) ? [-0.28, 0, 0.28] : [0]) events.push({ ball: { ...ball, turn } })
        events.push({ event: 'ball' })
      }
      enter(boss, 'kick')
      return events
    case 'crouch':
      if (target) face(boss, target, 6, dt)
      if (!over) break
      {
        // Salta hacia quien tenga más cerca, sin llegar a caerle encima.
        const push = target ? pushFrom(pos, target) : { x: 0, z: 0 }
        const reach = target ? clamp(target.distance - 2.5, 0, 8) : 0
        boss.from = { ...pos }
        walk(boss, push.x * reach, push.z * reach)
        boss.to = { ...pos }
        Object.assign(pos, boss.from)
        boss.spin = boss.yaw
      }
      enter(boss, 'leap')
      return [...events, { event: 'leap' }]
    case 'leap': {
      const t = Math.min(boss.time / BOSS_TIMES.leap, 1)
      pos.x = boss.from.x + (boss.to.x - boss.from.x) * t
      pos.z = boss.from.z + (boss.to.z - boss.from.z) * t
      pos.y = boss.ground.max.y + 4 * t * (1 - t) * LEAP
      // Medio giro en el aire: cae de espaldas, enseñando el número.
      boss.yaw = boss.spin + Math.PI * t
      if (!over) return events
      pos.y = boss.ground.max.y
      boss.waves.push({ x: pos.x, y: pos.y, z: pos.z, radius: 0.5, hit: new Set() })
      enter(boss, 'pose')
      return [...events, { event: 'siu' }]
    }
    case 'pose':
      if (boss.taken >= PATIENCE) {
        next(boss)
        return events
      }
      break
    case 'ready':
      if (target) {
        face(boss, target, 8, dt)
        boss.heading = pushFrom(pos, target)
      }
      if (!over) break
      boss.rushed = new Set()
      enter(boss, 'rush')
      return events
    case 'rush':
      players.forEach((player, i) => {
        if (boss.rushed.has(i) || Math.hypot(player.x - pos.x, player.z - pos.z) > 1.3 || player.y - pos.y > 1.8) return
        boss.rushed.add(i)
        events.push({ hit: i, from: { ...pos } })
      })
      if (!walk(boss, boss.heading.x * RUSH * dt, boss.heading.z * RUSH * dt) || over) enter(boss, 'rest')
      return events
  }
  if (boss.time > BOSS_TIMES[boss.state]) {
    if (boss.state === 'kick') enter(boss, 'rest')
    else next(boss)
  }
  return events
}

/** Recibe una cuchillada. Devuelve 'hit', 'beaten' si se rinde, o null si no le afecta. */
export function strikeBoss(boss, from, yaw) {
  if (!isFighting(boss) || boss.state === 'intro' || boss.safe > 0 || !inReach(from, yaw, boss.pos, REACH)) return null
  boss.health -= 1
  boss.safe = 0.28
  boss.taken += 1
  if (boss.health > 0) return 'hit'
  boss.pos.y = boss.ground.max.y
  boss.waves = []
  enter(boss, 'down')
  return 'beaten'
}
