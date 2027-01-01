import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBoss, hurtBoss } from './boss.js'
import { LEVELS } from './level.js'
import { follow, glideBoss, hearBoss, packBoss, packPlayer, readPlayer } from './netplay.js'

const wire = (data) => JSON.parse(JSON.stringify(data))
const body = {
  pos: { x: 1.234, y: 2, z: -30.5 }, vel: { x: 0, y: -4, z: -9 }, grounded: false, riding: true, climb: { side: { x: 0, z: -1 }, time: 0.1 },
}

test('un jugador llega igual al otro lado', () => {
  const read = readPlayer(wire(packPlayer(body, { yaw: 1.5, pitch: -0.25 }, { hearts: 3, checkpoint: 2, weapon: 'ak47' })))
  assert.deepEqual(read, {
    pos: { x: 1.23, y: 2, z: -30.5 }, vel: { x: 0, y: -4, z: -9 }, yaw: 1.5, pitch: -0.25, hearts: 3, checkpoint: 2, weapon: 'ak47',
    grounded: false, riding: true, climb: { side: { x: 0, z: -1 }, time: 0 },
  })
})

test('lo que no es un jugador se descarta', () => {
  for (const data of [null, {}, [1, 2], Array(13).fill('a'), [...Array(12).fill(0), null]]) assert.equal(readPlayer(data), null)
  assert.equal(readPlayer([...Array(12).fill(0), 99]).weapon, 'knife')
})

test('quien se ve por la red se acerca sin saltos, y reaparece de golpe', () => {
  const pos = { x: 0, y: 0, z: 0 }
  const still = { x: 0, y: 0, z: 0 }
  follow(pos, { x: 1, y: 0, z: 0 }, still, 0, 1 / 60)
  assert.ok(pos.x > 0 && pos.x < 0.5)
  for (let i = 0; i < 60; i++) follow(pos, { x: 1, y: 0, z: 0 }, still, 0, 1 / 60)
  assert.ok(Math.abs(pos.x - 1) < 0.01)
  follow(pos, { x: 60, y: 5, z: 0 }, still, 0, 1 / 60)
  assert.equal(pos.x, 60)
})

test('el jefe se copia, y una vez rendido no se levanta', () => {
  const level = LEVELS.find(({ boss }) => boss)
  const [lead, copy] = [1, 2].map(() => createBoss(level.boss, level.boxes, 2))
  Object.assign(lead, { state: 'chase', health: 5 })
  lead.pos.x += 3
  lead.waves.push({ id: 1, x: 0, y: 0, z: 0, radius: 2, hit: new Set() })
  hearBoss(copy, wire(packBoss(lead)))
  for (let i = 0; i < 90; i++) glideBoss(copy, 1 / 60)
  assert.equal(copy.state, 'chase')
  assert.equal(copy.health, 5)
  assert.ok(Math.abs(copy.pos.x - lead.pos.x) < 0.02)
  assert.equal(copy.waves.length, 1)
  const old = wire(packBoss(lead))
  copy.state = 'down'
  hearBoss(copy, old)
  assert.equal(copy.state, 'down')
  assert.equal(hurtBoss(copy, 1), null)
})
