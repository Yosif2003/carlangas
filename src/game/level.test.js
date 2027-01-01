import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LEVELS, startOf } from './level.js'
import { createPlayer, step } from './physics.js'
import { touches } from './pickups.js'

const DT = 1 / 120
const idle = { x: 0, z: 0, jump: false, jumpPressed: false }

const [CUMBRES] = LEVELS

// Ruta del jugador automático en cada nivel: salta al llegar a cada borde.
const ROUTES = {
  cumbres: [
    { x: 0, z: -50 },
    { x: 1.5, z: -58 },
    { x: -1.5, z: -64 },
    { x: 0, z: -75 },
    { x: 0, z: -92 },
    { x: 0, z: -107 },
    { x: 0, z: -113 },
    { x: 2, z: -118.5 },
    { x: -1, z: -124 },
    { x: 0, z: -137 },
  ],
  glaciar: [
    { x: 0, z: -5 },
    { x: -2, z: -12.5 },
    { x: 2, z: -19 },
    { x: -1.5, z: -25.5 },
    { x: 0, z: -41 },
    { x: 0, z: -47.5 },
    { x: 3.5, z: -53 },
    { x: 0, z: -66 },
    { x: 0, z: -78 },
    { x: -2.5, z: -84 },
    { x: -2.5, z: -88.6 },
    { x: 2, z: -94 },
    { x: 2, z: -98.6 },
    { x: 0, z: -112 },
    { x: -3, z: -121 },
    { x: 3, z: -130 },
    { x: 0, z: -136.5 },
    { x: -3, z: -143 },
    { x: 1.5, z: -149 },
    { x: 0, z: -163 },
  ],
}

// En los demás niveles basta con ir de caja en caja, entrando por delante y saliendo por
// detrás de las que son largas.
const routeOf = ({ boxes, goal }) => [
  ...boxes.filter(({ kind }) => kind !== 'rock').slice(0, -1).flatMap(({ min, max }) => {
    const x = (min.x + max.x) / 2
    return max.z - min.z > 4 ? [{ x, z: max.z - 1 }, { x, z: min.z + 1 }] : [{ x, z: (min.z + max.z) / 2 }]
  }),
  { x: goal.x, z: goal.z },
]

function play(level, start, canJump = true) {
  const { boxes, goal: end } = level
  const route = ROUTES[level.id] ?? routeOf(level)
  const p = createPlayer(start)
  const events = []
  const left = new Set(level.coins)
  let target = 0
  for (let t = 0; t < 60; t += DT) {
    while (route[target] && p.pos.z <= route[target].z + 0.3) target++
    const goal = route[target]
    for (const coin of left) if (touches(p.pos, coin)) left.delete(coin)
    if (!goal) return { p, events, left, time: t, won: p.grounded || p.pos.y > end.y - 1 }
    const dx = goal.x - p.pos.x
    const dz = goal.z - p.pos.z
    const length = Math.hypot(dx, dz)
    const dir = { x: dx / length, z: dz / length }
    const ahead = { x: p.pos.x + dir.x * 0.5, z: p.pos.z + dir.z * 0.5 }
    const supported = boxes.some(({ min, max }) =>
      ahead.x > min.x && ahead.x < max.x && ahead.z > min.z && ahead.z < max.z &&
      Math.abs(max.y - p.pos.y) < 0.05)
    const jumpPressed = canJump && p.grounded && !supported
    const event = step(p, { ...dir, jump: true, jumpPressed }, boxes, DT)
    if (event) events.push(event)
    if (p.pos.y < -18) return { p, events, time: t, won: false }
  }
  return { p, events, time: 60, won: false }
}

for (const level of LEVELS) {
  const { name, boxes, checkpoints, goal } = level

  test(`${name}: se puede terminar saltando y trepando`, () => {
    const { p, events, left, time, won } = play(level, checkpoints[0])
    assert.ok(won, `se quedó en ${JSON.stringify(p.pos)} tras ${events.join(', ')}`)
    for (const move of ['jump', 'climb']) assert.ok(events.includes(move), move)
    console.log(`${name}: terminado en ${time.toFixed(1)} s, con ${level.coins.length - left.size} de ${level.coins.length} monedas`)
    // De paso se cogen muchas; las demás piden desviarse un poco.
    assert.ok(left.size < level.coins.length * 0.65, JSON.stringify([...left]))
  })

  test(`${name}: se puede terminar desde cada punto de control`, () => {
    for (const point of checkpoints) assert.ok(play(level, point).won, JSON.stringify(point))
  })

  test(`${name}: sin saltar no se puede terminar`, () => {
    assert.equal(play(level, checkpoints[0], false).won, false)
  })

  test(`${name}: los puntos de control están sobre suelo firme`, () => {
    // A solas y, con más, cada uno en su sitio: hasta ocho, en red.
    const starts = checkpoints.flatMap((point) => [2, 3, 4, 6, 8].flatMap((players) =>
      Array.from({ length: players }, (_, player) => startOf(point, player, players))))
    for (const point of [...starts, goal]) {
      const p = createPlayer(point)
      for (let i = 0; i < 60; i++) step(p, idle, boxes, DT)
      assert.ok(p.grounded && Math.abs(p.pos.y - point.y) < 0.01)
    }
  })

  test(`${name}: hay munición pasado cada punto de control, y se alcanza`, () => {
    assert.ok(level.ammo.length >= checkpoints.length - 1)
    for (const spot of level.ammo) {
      const p = createPlayer(spot)
      for (let i = 0; i < 60; i++) step(p, idle, boxes, DT)
      assert.ok(p.grounded && Math.abs(p.pos.y - spot.y) < 0.01, JSON.stringify(spot))
      assert.ok(touches(p.pos, { ...spot, y: spot.y + 0.5 }))
    }
  })

  test(`${name}: ninguna plataforma cuenta como caída`, () => {
    for (const { min, max } of boxes) {
      const reached = checkpoints.filter((point) => point.z > max.z).at(-1)
      if (reached) assert.ok(max.y > reached.y - 11, JSON.stringify({ min, max }))
    }
  })
}

test('soltar el salto pronto lo hace más bajo', () => {
  const peak = (hold) => {
    const p = createPlayer(CUMBRES.checkpoints[0])
    step(p, idle, CUMBRES.boxes, DT)
    let top = 0
    for (let i = 0; i < 90; i++) {
      step(p, { ...idle, jump: i < hold, jumpPressed: i === 0 }, CUMBRES.boxes, DT)
      top = Math.max(top, p.pos.y)
    }
    return top
  }
  assert.ok(peak(5) < peak(90) - 0.4)
})

test('rozar el canto de una columna no frena al jugador', () => {
  const p = createPlayer({ x: 1.7, y: 3.5, z: -90 })
  p.vel = { x: 0, y: 4, z: -8 }
  for (let i = 0; i < 40; i++) step(p, { x: 0, z: -1, jump: true, jumpPressed: false }, CUMBRES.boxes, DT)
  assert.ok(p.pos.z < -91.5, JSON.stringify(p.pos))
})
