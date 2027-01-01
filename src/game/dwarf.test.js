import assert from 'node:assert/strict'
import { test } from 'node:test'
import { inReach } from './combat.js'
import { createDwarf, hurtDwarf, isAlive, stepDwarf } from './dwarf.js'
import { LEVELS, startOf } from './level.js'
import { createShots } from './shots.js'

const DT = 1 / 120
const platform = [{ kind: 'mesa', min: { x: -5, y: -40, z: -5 }, max: { x: 5, y: 0, z: 5 } }]
const run = (dwarf, players, seconds, boxes = platform) => {
  const events = []
  for (let t = 0; t < seconds; t += DT) {
    const event = stepDwarf(dwarf, players, boxes, DT)
    if (event) events.push(event)
  }
  return events
}

test('un golpe alcanza delante, no detrás, ni lejos, ni a otra altura', () => {
  const me = { x: 0, y: 0, z: 0 }
  assert.ok(inReach(me, 0, { x: 0.3, y: 0, z: -1.8 }))
  assert.ok(!inReach(me, 0, { x: 0, y: 0, z: 1.8 }))
  assert.ok(inReach(me, Math.PI, { x: 0, y: 0, z: 1.8 }))
  assert.ok(!inReach(me, 0, { x: 0, y: 0, z: -3 }))
  assert.ok(!inReach(me, 0, { x: 0, y: 3, z: -1 }))
})

test('persigue al jugador que pisa su plataforma y le da un hachazo', () => {
  const dwarf = createDwarf({ x: 0, z: 0 }, platform)
  const events = run(dwarf, [{ x: 50, y: 0, z: 0 }, { x: 0, y: 0, z: 4 }], 3)
  assert.ok(events.some(({ growl }) => growl))
  assert.ok(events.some(({ hit }) => hit === 1))
})

test('a quien pasa corriendo no le da tiempo a golpearlo', () => {
  const dwarf = createDwarf({ x: 2, z: 0 }, platform)
  const player = { x: -3, y: 0, z: 5 }
  for (let t = 0; t < 1.3; t += DT) {
    player.z -= 8 * DT
    assert.ok(!('hit' in (stepDwarf(dwarf, [player], platform, DT) ?? {})))
  }
})

test('sin nadie cerca no se cae de su plataforma', () => {
  const dwarf = createDwarf({ x: 4, z: -4 }, platform)
  run(dwarf, [{ x: 50, y: 0, z: 0 }], 30)
  assert.ok(dwarf.state === 'patrol' && Math.abs(dwarf.pos.x) < 5 && dwarf.pos.y === 0)
})

test('cae con dos golpes', () => {
  const dwarf = createDwarf({ x: 0, z: 0 }, platform)
  assert.equal(hurtDwarf(dwarf, { x: 0, y: 0, z: 1 }), 'hit')
  run(dwarf, [], 1)
  assert.ok(isAlive(dwarf))
  assert.equal(hurtDwarf(dwarf, { x: 0, y: 0, z: 1 }), 'kill')
  run(dwarf, [], 2)
  assert.ok(dwarf.gone)
})

test('un golpe junto al borde lo tira al vacío', () => {
  const dwarf = createDwarf({ x: 0, z: -4.5 }, platform)
  hurtDwarf(dwarf, { x: 0, y: 0, z: -3 })
  run(dwarf, [], 3)
  assert.ok(dwarf.gone && dwarf.pos.y < -10)
})

for (const { name, boxes, checkpoints, goal, enemies } of LEVELS) {
  test(`${name}: los enanos están sobre suelo firme y lejos de donde se reaparece`, () => {
    assert.ok(enemies.length >= 4)
    for (const enemy of enemies) {
      const dwarf = createDwarf(enemy, boxes)
      run(dwarf, [], 8, boxes)
      assert.ok(!dwarf.gone && dwarf.pos.y === dwarf.home.y, JSON.stringify(enemy))
      for (const point of checkpoints.flatMap((point) => [0, 1, 2, 3].map((player) => startOf(point, player, 4)))) {
        const distance = Math.hypot(point.x - enemy.x, point.z - enemy.z)
        assert.ok(distance > 3.5 || Math.abs(point.y - dwarf.home.y) > 1.8, JSON.stringify(enemy))
      }
      assert.ok(Math.hypot(goal.x - enemy.x, goal.z - enemy.z) > 2)
    }
  })
}

test('el del arco dispara de lejos, y una flecha da a quien se queda quieto', () => {
  const dwarf = createDwarf({ x: 0, z: -4, bow: true }, platform)
  const shots = createShots(platform)
  const hits = (player, move) => {
    shots.reset()
    const found = []
    for (let t = 0; t < 4; t += DT) {
      player.x += move * DT
      const { shot } = stepDwarf(dwarf, [player], platform, DT) ?? {}
      if (shot) shots.fire({ kind: 'arrow', ...shot })
      found.push(...shots.step([player], DT))
    }
    return found
  }
  assert.ok(hits({ x: 0, y: 0, z: 7 }, 0).length > 0)
  assert.equal(hits({ x: -9, y: 0, z: 7 }, 5).length, 0)
  assert.equal(hurtDwarf(dwarf, { x: 0, y: 0, z: 1 }), 'kill')
})

test('una flecha no atraviesa la roca', () => {
  const wall = [...platform, { kind: 'rock', min: { x: -5, y: 0, z: 0 }, max: { x: 5, y: 3, z: 1 } }]
  const dwarf = createDwarf({ x: 0, z: -4, bow: true }, wall)
  assert.ok(!run(dwarf, [{ x: 0, y: 0, z: 4 }], 5, wall).some(({ shot }) => shot))
  const shots = createShots(wall)
  shots.fire({ kind: 'arrow', from: { x: 0, y: 1, z: -3 }, to: { x: 0, y: 1, z: 4 } })
  for (let t = 0; t < 2; t += DT) assert.equal(shots.step([{ x: 0, y: 0, z: 4 }], DT).length, 0)
})
