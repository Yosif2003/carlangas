import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createPickups } from './pickups.js'

const level = { coins: [{ x: 0, y: 1, z: 0 }], hearts: [], ammo: [{ x: 5, y: 0, z: 0 }] }
const at = (x, full = {}) => [{ pos: { x, y: 0, z: 0 }, full }]

test('la munición solo sale si alguien tiene armas', () => {
  assert.equal(createPickups(level).items.length, 1)
  assert.equal(createPickups(level, true).items.length, 2)
})

test('la caja de munición vuelve al rato, y la moneda no', () => {
  const pickups = createPickups(level, true)
  assert.deepEqual(pickups.collect(at(5)), [{ kind: 'ammo', index: 1, player: 0 }])
  assert.deepEqual(pickups.collect(at(5), 1), [])
  assert.equal(pickups.collect(at(5), 30).length, 1)
  assert.equal(pickups.collect(at(0)).length, 1)
  assert.deepEqual(pickups.collect(at(0), 30), [])
})

test('con la reserva llena, la caja se queda donde está', () => {
  const pickups = createPickups(level, true)
  assert.deepEqual(pickups.collect(at(5, { ammo: true })), [])
  assert.equal(pickups.collect(at(5)).length, 1)
})
