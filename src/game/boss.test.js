import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBoss, endIntro, isFighting, stepBoss, strikeBoss } from './boss.js'
import { BOSSES } from './bosses.js'
import { LEVELS } from './level.js'
import { createShots } from './shots.js'

const DT = 1 / 120
const arenas = LEVELS.filter(({ boss }) => boss)

// Pasa el tiempo. act(jefe, jugador) mueve al jugador antes de cada instante.
function fight(boss, start, seconds, act = () => {}) {
  const player = { ...start }
  const events = []
  for (let t = 0; t < seconds; t += DT) {
    act(boss, player)
    events.push(...stepBoss(boss, [player], DT))
  }
  return events
}

test('hay un jefe distinto en cada nivel del 5 al 15', () => {
  assert.equal(LEVELS.length, 15)
  assert.deepEqual(LEVELS.map(({ boss }) => Boolean(boss)), LEVELS.map((_, i) => i >= 4))
  assert.equal(new Set(arenas.map(({ boss }) => boss.id)).size, 11)
  assert.deepEqual(arenas.map(({ boss }) => boss.id), Object.keys(BOSSES))
})

for (const { name, boxes, boss: place, checkpoints, goal } of arenas) {
  const start = checkpoints.at(-1)
  const { spec } = createBoss(place, boxes, 1)

  test(`${spec.name}: espera en su campo y usa todo su repertorio`, () => {
    const boss = createBoss(place, boxes, 1)
    for (let i = 0; i < 600; i++) stepBoss(boss, [{ ...checkpoints[0] }], DT)
    assert.ok(!isFighting(boss))
    const seen = new Set()
    const watch = ({ state }) => seen.add(state)
    const events = fight(boss, start, 30, watch)
    assert.ok(isFighting(boss))
    for (const event of ['roar', 'ball', 'shout']) assert.ok(events.some((one) => one.event === event), event)
    boss.health = 1
    events.push(...fight(boss, start, 30, watch))
    for (const move of [...spec.moves.calm, ...spec.moves.angry]) assert.ok(seen.has(move), move)
    // Lo que vuela es lo suyo, y no cualquier otra cosa.
    const shots = createShots(boxes)
    for (const { ball } of events) if (ball) shots.fire(ball)
    assert.deepEqual([...new Set(shots.list.map(({ kind }) => kind))], [spec.shot])
  })

  test(`${spec.name}: la onda da a quien se queda en el suelo y no a quien salta`, () => {
    const hits = (height) => {
      const boss = createBoss(place, boxes, 1)
      const { min, max } = boss.ground
      let count = 0
      fight(boss, start, 25, (_, player) => {
        // Solo cuentan las ondas: siempre en la esquina más alejada del jefe.
        Object.assign(player, {
          x: boss.pos.x > (min.x + max.x) / 2 ? min.x + 1 : max.x - 1, z: boss.pos.z > (min.z + max.z) / 2 ? min.z + 1 : max.z - 1,
          y: max.y + (boss.waves.length ? height : 0),
        })
      }).forEach(({ hit, from }) => { if (hit === 0 && from.radius) count += 1 })
      return count
    }
    assert.equal(hits(1), 0)
    // En su propio campo siempre hay dónde ponerse para que llegue.
    const boss = createBoss(place, boxes, 1)
    const close = fight(boss, start, 25, (_, player) => {
      Object.assign(player, { x: boss.pos.x, y: boss.ground.max.y, z: Math.min(boss.pos.z + 6, boss.ground.max.z - 1) })
    })
    assert.ok(close.some(({ hit, from }) => hit === 0 && from.radius))
  })

  test(`${spec.name}: no sale del campo y se rinde tras bastantes golpes, más cuantos más jugadores`, () => {
    for (const players of [1, 4]) {
      const boss = createBoss(place, boxes, players)
      let landed = 0
      const { min, max } = boss.ground
      for (let t = 0; t < 400 && boss.state !== 'down'; t += DT) {
        // Se pega a su espalda y golpea cada medio segundo.
        const player = { x: boss.pos.x, y: max.y, z: Math.min(boss.pos.z + 1.5, max.z - 0.5) }
        stepBoss(boss, [player], DT)
        assert.ok(boss.pos.x > min.x && boss.pos.x < max.x && boss.pos.z > min.z && boss.pos.z < max.z)
        if (Math.round(t / DT) % 60 === 0 && strikeBoss(boss, player, 0)) landed += 1
      }
      assert.equal(boss.state, 'down')
      assert.equal(landed, boss.total)
      assert.equal(boss.pos.y, max.y)
    }
    assert.ok(createBoss(place, boxes, 4).total > createBoss(place, boxes, 1).total)
  })

  test(`${name}: la bandera queda dentro del campo, lejos de donde se reaparece`, () => {
    const { ground } = createBoss(place, boxes, 1)
    assert.equal(ground, boxes.at(-1))
    assert.ok(goal.z > ground.min.z && start.z < ground.max.z && start.z - goal.z > 20)
  })
}

test('al acabar la presentación, pelea enseguida', () => {
  const [{ boss: place, boxes, checkpoints }] = arenas
  const boss = createBoss(place, boxes, 1)
  fight(boss, checkpoints.at(-1), 0.1)
  assert.equal(boss.state, 'intro')
  endIntro(boss)
  fight(boss, checkpoints.at(-1), 0.5)
  assert.notEqual(boss.state, 'intro')
})
