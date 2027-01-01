import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBoss, isFighting, stepBoss, strikeBoss } from './boss.js'
import { LEVELS } from './level.js'

const DT = 1 / 120
const { boxes, boss: place, checkpoints, goal } = LEVELS.at(-1)
const start = checkpoints.at(-1)

// Pasa el tiempo. act(jefe, jugador) mueve al jugador antes de cada instante.
function fight(boss, seconds, act = () => {}) {
  const player = { ...start }
  const events = []
  for (let t = 0; t < seconds; t += DT) {
    act(boss, player)
    events.push(...stepBoss(boss, [player], DT))
  }
  return events
}

test('espera en su campo hasta que llega alguien', () => {
  const boss = createBoss(place, boxes, 1)
  for (let i = 0; i < 600; i++) stepBoss(boss, [{ ...checkpoints[0] }], DT)
  assert.ok(!isFighting(boss))
  const events = fight(boss, 12)
  assert.ok(isFighting(boss))
  for (const name of ['roar', 'ball', 'siu']) assert.ok(events.some(({ event }) => event === name), name)
})

test('la onda da a quien se queda en el suelo y no a quien salta', () => {
  const hits = (height) => {
    const boss = createBoss(place, boxes, 1)
    let count = 0
    fight(boss, 20, (_, player) => {
      // Solo cuentan las ondas: lejos del jefe y sin moverse.
      Object.assign(player, { x: 15, z: -62, y: boss.ground.max.y + (boss.waves.length ? height : 0) })
    }).forEach(({ hit, from }) => { if (hit === 0 && from.radius) count += 1 })
    return count
  }
  assert.ok(hits(0) > 0)
  assert.equal(hits(1), 0)
})

test('no sale del campo y se rinde tras bastantes golpes, más cuantos más jugadores', () => {
  for (const players of [1, 4]) {
    const boss = createBoss(place, boxes, players)
    let landed = 0
    const { min, max } = boss.ground
    for (let t = 0; t < 240 && boss.state !== 'down'; t += DT) {
      // Se pega a su espalda y golpea cada medio segundo.
      const player = { x: boss.pos.x, y: boss.ground.max.y, z: Math.min(boss.pos.z + 1.5, max.z - 0.5) }
      stepBoss(boss, [player], DT)
      assert.ok(boss.pos.x > min.x && boss.pos.x < max.x && boss.pos.z > min.z && boss.pos.z < max.z)
      if (Math.round(t / DT) % 60 === 0 && strikeBoss(boss, player, 0)) landed += 1
    }
    assert.equal(boss.state, 'down')
    assert.equal(landed, boss.total)
  }
  assert.ok(createBoss(place, boxes, 4).total > createBoss(place, boxes, 1).total)
})

test('la bandera queda dentro del campo, lejos de donde se reaparece', () => {
  const { min, max } = createBoss(place, boxes, 1).ground
  assert.ok(goal.z > min.z && start.z < max.z && start.z - goal.z > 20)
})
