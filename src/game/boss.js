// Cabeza de los jefes: qué hacen, a quién siguen y cuándo se les puede golpear. Lo que
// distingue a cada uno está en bosses.js. No depende de three.js: se puede probar sola.
import { BOSSES } from './bosses.js'
import { inReach, pushFrom } from './combat.js'

const REACH = 2.9 // a esta distancia lo alcanza un cuchillo
const LEAP = 3.3 // metros que sube al celebrar
const WAVE = { speed: 9.5, limit: 17, width: 0.5, height: 0.55 }
const WAVE_GAP = 0.62 // segundos entre una onda y la siguiente del mismo grito
const SPIN = { speed: 1.7, reach: 1.7, again: 0.9 }
const DIVE = { depth: 2.25, speed: 7.5, reach: 1.7 }
const PATIENCE = 4 // golpes que aguanta descansando antes de revolverse
/** Segundos que dura cada postura. */
export const BOSS_TIMES = {
  intro: 2.2, chase: 1.5, tackle: 0.5, windup: 0.7, kick: 0.35, crouch: 0.45, leap: 0.95, pose: 2.1, ready: 0.65, rush: 1.15, rest: 1.1,
  spin: 2.3, dive: 1.7,
}

/** Todas las posturas, por el número con el que viajan en una partida en red. */
export const BOSS_STATES = ['wait', 'down', ...Object.keys(BOSS_TIMES)]

const clamp = (value, low, high) => Math.min(Math.max(value, low), high)

/** Jefe `id` en { x, z }, dentro de la plataforma que haya ahí. */
export function createBoss({ id, x, z }, boxes, players) {
  const spec = BOSSES[id]
  const ground = boxes.find(({ kind, min, max }) => kind === 'mesa' && x > min.x && x < max.x && z > min.z && z < max.z)
  // Con más rivales aguanta más.
  const total = spec.health + spec.more * (players - 1)
  return {
    spec, ground, pos: { x, y: ground.max.y, z }, yaw: Math.PI, state: 'wait', time: 0,
    health: total, total, safe: 0, turn: 0, taken: 0, heading: { x: 0, z: 1 }, from: null, to: null, waves: [], sent: 0, shaken: 0, struck: new Map(),
  }
}

export const isAngry = ({ health, total }) => health <= total / 2
const mood = (boss) => (isAngry(boss) ? 'angry' : 'calm')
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
  const moves = boss.spec.moves[mood(boss)]
  enter(boss, moves[boss.turn % moves.length])
  boss.turn += 1
  boss.taken = 0
}

// Hacia dónde sale cada cosa que lanza: en abanico o, si son muchas, todo alrededor.
const spread = (count) => Array.from({ length: count }, (_, i) =>
  (count < 6 ? (i - (count - 1) / 2) * 0.28 : (i / count) * Math.PI * 2))

function sendWave(boss) {
  const { x, y, z } = boss.pos
  boss.waves.push({ id: boss.shaken, x, y, z, radius: 0.5, hit: new Set() })
  boss.sent += 1
  boss.shaken += 1
}

// Daña a quien toca, pero no sin parar: entre un golpe y otro pasa un momento.
function bump(boss, players, reach) {
  return players.flatMap((player, i) => {
    const { pos, time, struck } = boss
    if (time < (struck.get(i) ?? 0) || Math.hypot(player.x - pos.x, player.z - pos.z) > reach || Math.abs(player.y - pos.y) > 1.8) return []
    struck.set(i, time + SPIN.again)
    return [{ hit: i, from: { ...pos } }]
  })
}

/** Las ondas avanzan solas. Devuelve a quién alcanzan: [{ hit: jugador, from, wave: true }]. */
export function stepWaves(boss, players, dt) {
  const hits = []
  for (const wave of boss.waves) {
    wave.radius += WAVE.speed * dt
    players.forEach((player, i) => {
      if (wave.hit.has(i) || !inField(boss, player)) return
      const distance = Math.hypot(player.x - wave.x, player.z - wave.z)
      if (Math.abs(distance - wave.radius) > WAVE.width || player.y - wave.y > WAVE.height) return
      wave.hit.add(i)
      hits.push({ hit: i, from: wave, wave: true })
    })
  }
  boss.waves = boss.waves.filter(({ radius }) => radius < WAVE.limit)
  return hits
}

/**
 * Avanza un instante. players: posiciones. Devuelve lo que pasa: [{ hit: jugador, from },
 * { ball: { kind, from, to, turn } } o { event: nombre }]. El evento 'shout' es su grito.
 */
export function stepBoss(boss, players, dt) {
  const { pos, spec } = boss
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
        const speed = spec.speed[mood(boss)] * dt
        walk(boss, boss.heading.x * speed, boss.heading.z * speed)
      }
      break
    case 'tackle':
      if (!over) break
      players.forEach((player, i) => {
        if (inReach(pos, boss.yaw, player, spec.reach ?? 2.7)) events.push({ hit: i, from: pos })
      })
      enter(boss, 'rest')
      return events
    case 'intro':
    case 'windup':
      if (target) face(boss, target, 6, dt)
      if (!over || boss.state === 'intro') break
      if (target) {
        const ball = { from: { x: pos.x - Math.sin(boss.yaw) * 0.9, y: pos.y + (spec.high ?? 0.5), z: pos.z - Math.cos(boss.yaw) * 0.9 }, to: { x: target.x, y: target.y + 0.9, z: target.z } }
        for (const turn of spread(spec.fan[mood(boss)])) events.push({ ball: { ...ball, kind: spec.shot, turn } })
        events.push({ event: 'ball' })
      }
      enter(boss, 'kick')
      return events
    case 'crouch':
      if (target) face(boss, target, 6, dt)
      if (!over) break
      boss.sent = 0
      if (spec.leaps === false) {
        sendWave(boss)
        enter(boss, 'pose')
        return [...events, { event: 'shout' }]
      }
      {
        // Salta hacia quien tenga más cerca, sin llegar a caerle encima.
        const push = target ? pushFrom(pos, target) : { x: 0, z: 0 }
        const reach = target ? clamp(target.distance - 2.5, 0, 8) : 0
        boss.from = { ...pos }
        walk(boss, push.x * reach, push.z * reach)
        boss.to = { ...pos }
        Object.assign(pos, boss.from)
        boss.spin = boss.yaw
        boss.deep = 0
      }
      enter(boss, 'leap')
      return [...events, { event: 'leap' }]
    case 'leap': {
      const t = Math.min(boss.time / BOSS_TIMES.leap, 1)
      pos.x = boss.from.x + (boss.to.x - boss.from.x) * t
      pos.z = boss.from.z + (boss.to.z - boss.from.z) * t
      // Si viene de estar hundido, sale disparado del suelo.
      pos.y = boss.ground.max.y + 4 * t * (1 - t) * LEAP - boss.deep * (1 - t) ** 5
      if (boss.deep && t < 0.35) events.push(...bump(boss, players, DIVE.reach))
      // Una vuelta en el aire. Con media, cae de espaldas y enseña el número.
      boss.yaw = boss.spin + Math.PI * (spec.half ? 1 : 2) * t
      if (!over) return events
      pos.y = boss.ground.max.y
      sendWave(boss)
      enter(boss, 'pose')
      return [...events, { event: 'shout' }]
    }
    case 'pose':
      if (boss.sent < spec.waves[mood(boss)] && boss.time > boss.sent * WAVE_GAP) {
        sendWave(boss)
        events.push({ event: 'thump' })
      }
      if (boss.taken >= PATIENCE) {
        next(boss)
        return events
      }
      break
    case 'spin':
      if (boss.time <= dt) boss.struck.clear()
      if (target) {
        const push = pushFrom(pos, target)
        const speed = spec.speed[mood(boss)] * SPIN.speed * dt
        face(boss, target, 4, dt)
        // No se para encima: a esa distancia ya toca.
        if (target.distance > 1) walk(boss, push.x * speed, push.z * speed)
      }
      events.push(...bump(boss, players, SPIN.reach))
      if (over) enter(boss, 'rest')
      return events
    case 'dive': {
      if (boss.time <= dt) boss.struck.clear()
      pos.y = boss.ground.max.y - DIVE.depth * Math.min(boss.time / 0.35, 1)
      if (target && target.distance > 0.3) {
        const push = pushFrom(pos, target)
        face(boss, target, 6, dt)
        walk(boss, push.x * DIVE.speed * dt, push.z * DIVE.speed * dt)
      }
      if (!over) return events
      Object.assign(boss, { from: { ...pos }, to: { ...pos }, spin: boss.yaw, deep: DIVE.depth, sent: 0 })
      boss.struck.clear()
      enter(boss, 'leap')
      return [...events, { event: 'leap' }]
    }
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
      if (!walk(boss, boss.heading.x * spec.rush * dt, boss.heading.z * spec.rush * dt) || over) enter(boss, 'rest')
      return events
  }
  if (boss.time > BOSS_TIMES[boss.state]) {
    if (boss.state === 'kick') enter(boss, 'rest')
    else next(boss)
  }
  return events
}

/** La presentación ya ha terminado: empieza la pelea. */
export function endIntro(boss) {
  if (boss.state === 'intro') boss.time = BOSS_TIMES.intro - 0.4
}

/** ¿Le afecta ahora un golpe? Ni en su presentación ni hundido en el suelo. */
export const canHurt = (boss) => isFighting(boss) && boss.state !== 'intro' && boss.state !== 'dive'

/** Encaja un golpe; el cuchillo quita 1. Devuelve 'hit', 'beaten' si se rinde, o null si no le afecta. */
export function hurtBoss(boss, amount) {
  if (!canHurt(boss)) return null
  boss.health -= amount
  boss.taken += amount
  if (boss.health > 0.001) return 'hit'
  surrender(boss)
  return 'beaten'
}

/** Se rinde: se acaba la pelea. */
export function surrender(boss) {
  boss.health = 0
  boss.pos.y = boss.ground.max.y
  boss.waves = []
  enter(boss, 'down')
}

/** ¿Lo alcanza una cuchillada? Entre una y otra pasa un momento. */
export const inStrike = (boss, from, yaw) => canHurt(boss) && boss.safe <= 0 && inReach(from, yaw, boss.pos, REACH)

/** Recibe una cuchillada, si está al alcance. Devuelve lo mismo que hurtBoss. */
export function strikeBoss(boss, from, yaw) {
  if (!inStrike(boss, from, yaw)) return null
  const outcome = hurtBoss(boss, 1)
  if (outcome) boss.safe = 0.28
  return outcome
}

/**
 * Otro jugador pasa a dirigirlo en una partida en red: lo que estuviera a medias en el aire o
 * a la carrera se deja, porque solo sabía terminarlo quien lo empezó.
 */
export function steadyBoss(boss) {
  if (!['leap', 'dive', 'rush'].includes(boss.state)) return
  boss.pos.y = boss.ground.max.y
  enter(boss, 'rest')
}
